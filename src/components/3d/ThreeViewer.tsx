import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { CustomizationState, LightingMode, ViewPerspective } from '../../types';
import { BASE_MODELS } from '../../data/models';
import { FLOORING_OPTIONS, VENETIAN_BLIND_COLORS } from '../../data/options';
import { createMaterialLibrary, MaterialLibrary } from './materials';
import { buildHomeModel, BuiltHomeModel } from './modelBuilder';
import {
  getExpandableHouseMeta,
  getExpandableDimensions,
  clampToExpandableInterior,
  findNearestWaypointId,
  ExpandableRoomWaypoint,
} from './expandableNavigation';
import {
  AddonStateSnapshot,
  createAddonStateSnapshot,
  detectNewlyAddedAddon,
  measureSubgroupBounds,
  computeAddonCameraFocus,
} from './addonFocus';
import {
  Sun,
  Sunset,
  Moon,
  Eye,
  Layers,
  RotateCw,
  Compass,
  Maximize2,
  Minimize2,
  ZoomIn,
  Sparkles,
  Check,
  Home,
  Box,
  X,
  Sliders,
  Info,
  Zap,
  ChevronUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Footprints,
  DoorOpen,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  RotateCcw,
  Move,
} from 'lucide-react';

// Pre-allocated scratch helpers outside React/render loop to ensure zero GC pressure
const _walkForward = new THREE.Vector3();
const _walkRight = new THREE.Vector3();
const _walkDelta = new THREE.Vector3();
const _lookOffset = new THREE.Vector3();
const _desiredDir = new THREE.Vector3();
const _prevCamPos = new THREE.Vector3();
const _floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.15);
const _floorRaycaster = new THREE.Raycaster();
const _pointerNdc = new THREE.Vector2();
const _floorHit = new THREE.Vector3();
const _yAxis = new THREE.Vector3(0, 1, 0);

function disposeObjectTree(root: THREE.Object3D) {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    const mat = mesh.material;
    if (Array.isArray(mat)) {
      mat.forEach((m) => {
        if (m && typeof m.dispose === 'function') m.dispose();
      });
    } else if (mat && typeof mat.dispose === 'function') {
      mat.dispose();
    }
  });
}

function disposeMaterialLibrarySafe(materials: MaterialLibrary | null) {
  if (!materials) return;
  const disposedTextures = new Set<THREE.Texture>();
  Object.values(materials).forEach((entry) => {
    const mat = entry as THREE.Material | undefined;
    if (!mat || typeof mat.dispose !== 'function') return;
    Object.values(mat).forEach((val) => {
      if (
        val &&
        (val as THREE.Texture).isTexture &&
        !(val as THREE.Texture).userData?.__cachedProcedural &&
        !disposedTextures.has(val as THREE.Texture)
      ) {
        disposedTextures.add(val as THREE.Texture);
        (val as THREE.Texture).dispose();
      }
    });
    mat.dispose();
  });
}

function isDescendantOf(obj: THREE.Object3D, ancestor: THREE.Object3D): boolean {
  let cur: THREE.Object3D | null = obj;
  while (cur) {
    if (cur === ancestor) return true;
    cur = cur.parent;
  }
  return false;
}

const _invGroupMatrix = new THREE.Matrix4();
const _localTransformMatrix = new THREE.Matrix4();

function mergeStaticMeshesInGroup(
  group: THREE.Object3D,
  excludedSubgroups: THREE.Object3D[] = []
) {
  group.updateMatrixWorld(true);
  _invGroupMatrix.copy(group.matrixWorld).invert();

  interface MergeBucket {
    material: THREE.Material;
    castShadow: boolean;
    receiveShadow: boolean;
    renderOrder: number;
    meshes: THREE.Mesh[];
    geos: THREE.BufferGeometry[];
  }
  const buckets = new Map<string, MergeBucket>();

  group.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (
      !mesh.isMesh ||
      (mesh as any).isInstancedMesh ||
      (mesh as any).isSkinnedMesh ||
      !mesh.visible ||
      !mesh.geometry?.attributes?.position ||
      !mesh.material ||
      Array.isArray(mesh.material)
    ) {
      return;
    }
    for (let i = 0; i < excludedSubgroups.length; i++) {
      if (isDescendantOf(mesh, excludedSubgroups[i])) return;
    }
    let parent: THREE.Object3D | null = mesh.parent;
    while (parent && parent !== group) {
      if (!parent.visible) return;
      parent = parent.parent;
    }

    const cloned = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
    cloned.morphAttributes = {};
    _localTransformMatrix.multiplyMatrices(_invGroupMatrix, mesh.matrixWorld);
    cloned.applyMatrix4(_localTransformMatrix);

    const attrKey = Object.keys(cloned.attributes)
      .sort()
      .map((k) => `${k}:${cloned.attributes[k].itemSize}`)
      .join(',');
    const key = `${mesh.material.uuid}|${mesh.castShadow ? 1 : 0}|${mesh.receiveShadow ? 1 : 0}|${mesh.renderOrder}|${attrKey}`;

    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = {
        material: mesh.material,
        castShadow: mesh.castShadow,
        receiveShadow: mesh.receiveShadow,
        renderOrder: mesh.renderOrder,
        meshes: [],
        geos: [],
      };
      buckets.set(key, bucket);
    }
    bucket.meshes.push(mesh);
    bucket.geos.push(cloned);
  });

  buckets.forEach((bucket) => {
    if (bucket.meshes.length < 2) {
      bucket.geos.forEach((g) => g.dispose());
      return;
    }
    const mergedGeo = mergeGeometries(bucket.geos, false);
    bucket.geos.forEach((g) => g.dispose());
    if (!mergedGeo) return;

    const mergedMesh = new THREE.Mesh(mergedGeo, bucket.material);
    mergedMesh.castShadow = bucket.castShadow;
    mergedMesh.receiveShadow = bucket.receiveShadow;
    mergedMesh.renderOrder = bucket.renderOrder;
    group.add(mergedMesh);

    bucket.meshes.forEach((m) => {
      m.parent?.remove(m);
      m.geometry.dispose();
    });
  });
}

function deduplicateInlineMaterials(
  root: THREE.Object3D,
  protectedMaterials: Set<THREE.Material>
) {
  const canonicalMap = new Map<string, THREE.MeshStandardMaterial>();
  const replaced = new Set<THREE.Material>();

  root.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh || !mesh.material || Array.isArray(mesh.material)) return;
    const mat = mesh.material as THREE.MeshStandardMaterial;
    if (
      protectedMaterials.has(mat) ||
      mat.type !== 'MeshStandardMaterial' ||
      mat.map ||
      mat.normalMap ||
      mat.bumpMap ||
      mat.roughnessMap ||
      mat.metalnessMap ||
      mat.aoMap ||
      mat.emissiveMap ||
      mat.alphaMap
    ) {
      return;
    }

    const key = `${mat.color.getHexString()}|${mat.roughness.toFixed(2)}|${mat.metalness.toFixed(2)}|${mat.emissive.getHexString()}|${mat.emissiveIntensity.toFixed(2)}|${mat.transparent ? 1 : 0}|${mat.opacity.toFixed(2)}|${mat.side}|${mat.depthWrite ? 1 : 0}`;
    const existing = canonicalMap.get(key);
    if (existing) {
      if (existing !== mat) {
        mesh.material = existing;
        replaced.add(mat);
      }
    } else {
      canonicalMap.set(key, mat);
    }
  });

  replaced.forEach((mat) => {
    if (!protectedMaterials.has(mat)) {
      mat.dispose();
    }
  });
}

function optimizeBuiltHomeModelForViewer(
  homeModel: BuiltHomeModel,
  materials?: MaterialLibrary | null
) {
  // Enable crisp architectural shadow receiving & casting for substantial interior furniture/millwork
  // while keeping glass, emissive strips, and micro-hardware exempt from shadow-map draw cost
  homeModel.interiorGroup.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    const stdMat = mat as THREE.MeshStandardMaterial | undefined;
    const isTransparentOrEmissive =
      Boolean(stdMat?.transparent) ||
      Boolean(stdMat?.emissiveIntensity && stdMat.emissiveIntensity > 0.25);

    if (!mesh.geometry.boundingSphere) {
      mesh.geometry.computeBoundingSphere();
    }
    const radius = mesh.geometry.boundingSphere?.radius ?? 0;

    if (isTransparentOrEmissive || radius < 0.085) {
      mesh.castShadow = false;
      mesh.receiveShadow = !Boolean(stdMat?.transparent);
    } else {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    }
  });

  // Cap interior PointLights to up to 3 evenly spaced fixtures for full-length interior warmth without shader stalls
  if (homeModel.interiorLights.length > 3) {
    const midIdx = Math.floor(homeModel.interiorLights.length / 2);
    const keepIndices = new Set([0, midIdx, homeModel.interiorLights.length - 1]);
    homeModel.interiorLights.forEach((light, idx) => {
      if (keepIndices.has(idx)) {
        light.intensity *= 1.25;
      } else {
        light.parent?.remove(light);
      }
    });
  } else if (homeModel.interiorLights.length > 0) {
    homeModel.interiorLights.forEach((light) => {
      light.intensity *= 1.2;
    });
  }

  // Deduplicate identical inline materials so loop-generated subparts collapse into shared batches
  const protectedSet = new Set<THREE.Material>();
  if (materials) {
    Object.values(materials).forEach((m) => {
      if (m && (m as THREE.Material).isMaterial) {
        protectedSet.add(m as THREE.Material);
      }
    });
  }
  deduplicateInlineMaterials(homeModel.rootGroup, protectedSet);

  // Batch static geometry into minimal draw calls while keeping roof & front wall independently transformable
  mergeStaticMeshesInGroup(homeModel.rootGroup, [homeModel.roofGroup, homeModel.frontWallGroup]);
  mergeStaticMeshesInGroup(homeModel.roofGroup);
  mergeStaticMeshesInGroup(homeModel.frontWallGroup);
}

type WalkPadAction = 'forward' | 'backward' | 'left' | 'right' | 'turnLeft' | 'turnRight' | null;

interface ThreeViewerProps {
  state: CustomizationState;
  onStateChange?: (updater: (prev: CustomizationState) => CustomizationState) => void;
  lightingMode: LightingMode;
  onLightingModeChange: (mode: LightingMode) => void;
  onSelectCategory: (categoryId: string) => void;
  roofLiftPercent: number;
  onRoofLiftChange: (val: number) => void;
  roofRemoved?: boolean;
  onRoofRemovedToggle?: () => void;
  cutawayMode: boolean;
  onCutawayModeToggle: (explicit?: boolean) => void;
  currentPerspective: ViewPerspective;
  onPerspectiveChange: (p: ViewPerspective) => void;
  config?: any;
  isAdvancedMode?: boolean;
  onToggleAdvancedMode?: () => void;
}

export const ThreeViewer: React.FC<ThreeViewerProps> = React.memo(({
  state,
  onStateChange,
  lightingMode,
  onLightingModeChange,
  onSelectCategory,
  roofLiftPercent,
  onRoofLiftChange,
  roofRemoved,
  onRoofRemovedToggle,
  cutawayMode,
  onCutawayModeToggle,
  currentPerspective,
  onPerspectiveChange,
  config,
  isAdvancedMode = false,
  onToggleAdvancedMode,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [localRoofRemoved, setLocalRoofRemoved] = useState(false);
  const isRoofRemoved = roofRemoved !== undefined ? roofRemoved : localRoofRemoved;

  const handleToggleRoof = () => {
    const nextRemoved = !isRoofRemoved;

    // Immediately apply visibility change directly to Three.js roof group & its children
    if (homeModelRef.current?.roofGroup) {
      homeModelRef.current.roofGroup.visible = !nextRemoved;
      homeModelRef.current.roofGroup.traverse((child) => {
        child.visible = !nextRemoved;
      });
      if (!nextRemoved) {
        const liftY = (roofLiftPercent / 100) * 2.5;
        homeModelRef.current.roofGroup.position.y = liftY;
      }
    }

    // If removing the roof and current perspective was rooftop-observatory, switch to clean top-down floorplan
    if (nextRemoved && currentPerspective === 'rooftop-observatory') {
      onPerspectiveChange('top-down-floorplan');
    }

      if (onRoofRemovedToggle) {
        onRoofRemovedToggle();
      } else {
        setLocalRoofRemoved(nextRemoved);
      }
      shadowDirtyRef.current = true;
      requestRenderRef.current();
    };

    const handleToggleFrontSide = () => {
      const nextCutaway = !cutawayMode;

      // Immediately toggle visibility on Three.js frontWallGroup directly
      if (homeModelRef.current?.frontWallGroup) {
        homeModelRef.current.frontWallGroup.visible = !nextCutaway;
        homeModelRef.current.frontWallGroup.traverse((child) => {
          child.visible = !nextCutaway;
        });
        homeModelRef.current.frontWallGroup.position.y = nextCutaway ? -2.2 : 0;
      }

      if (onCutawayModeToggle) {
        onCutawayModeToggle();
      }
      shadowDirtyRef.current = true;
      requestRenderRef.current();
    };

    const [autoRotate, setAutoRotate] = useState(false);
    const [dragMode, setDragMode] = useState<'rotate' | 'pan'>('rotate');
    const [isFullscreen, setIsFullscreen] = useState(false);
  const [showHotspots, setShowHotspots] = useState(true);
  const [viewerFlooringSubFilter, setViewerFlooringSubFilter] = useState<string>('all');
  const [isFlooringOverlayOpen, setIsFlooringOverlayOpen] = useState(true);
  const [activeVerticalMenu, setActiveVerticalMenu] = useState<'quick' | 'info' | 'structure' | 'views' | 'addons' | 'hotspots' | 'mode' | 'lighting' | null>(null);
  const [isControlsDropdownOpen, setIsControlsDropdownOpen] = useState(false);
  const controlsDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (controlsDropdownRef.current && !controlsDropdownRef.current.contains(event.target as Node)) {
        setIsControlsDropdownOpen(false);
      }
    };
    if (isControlsDropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isControlsDropdownOpen]);

  const flooringList = config?.flooringOptions?.length ? config.flooringOptions : FLOORING_OPTIONS;
  const activeFloorOpt = flooringList.find((f: any) => f.id === state.flooring) || flooringList[0];
  const activeFlooringList = flooringList.filter((f: any) => {
    if (viewerFlooringSubFilter === 'all') return true;
    return f.category === viewerFlooringSubFilter;
  });
  const activeVenetianColorOpt =
    VENETIAN_BLIND_COLORS.find((v) => v.id === (state.venetianBlindColor || 'natural-oak')) ||
    VENETIAN_BLIND_COLORS[0];

  // References to Three.js objects
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const homeModelRef = useRef<BuiltHomeModel | null>(null);
  const materialsRef = useRef<MaterialLibrary | null>(null);
  const dirLightRef = useRef<THREE.DirectionalLight | null>(null);
  const hemiLightRef = useRef<THREE.HemisphereLight | null>(null);
  const reqIdRef = useRef<number | null>(null);

  // Initial canvas loading state: show animated 10Apples logo until the 3D house renders
  const [isCanvasReady, setIsCanvasReady] = useState(false);
  const [showLogoLoader, setShowLogoLoader] = useState(true);
  const [logoLoadError, setLogoLoadError] = useState(false);
  const canvasMountTimeRef = useRef<number>(0);
  const firstFrameReadyRef = useRef<boolean>(false);
  const revealTimeoutRef = useRef<number | null>(null);

  // Target camera positions for smooth interpolation
  const targetCamPosRef = useRef<THREE.Vector3>(new THREE.Vector3(8, 5, 8));
  const targetLookAtRef = useRef<THREE.Vector3>(new THREE.Vector3(0, 1.2, 0));
  const isTransitioningRef = useRef<boolean>(false);

  // Seamless Expandable House Interior Navigation state & live refs for animation loop
  const expandableMeta = useMemo(() => getExpandableHouseMeta(state), [state]);
  const isInsidePerspective =
    currentPerspective === 'interior-walkthrough' ||
    currentPerspective === 'bedroom-suite' ||
    currentPerspective === 'living-lounge';
  const isExpandableInsideWalk =
    expandableMeta.isExpandable && !state.isFoldedTransportMode && isInsidePerspective;

  const [activeRoomId, setActiveRoomId] = useState<string>('entrance');
  const [showWalkPad, setShowWalkPad] = useState<boolean>(false);

  const expandableMetaRef = useRef(expandableMeta);
  expandableMetaRef.current = expandableMeta;
  const isExpandableInsideWalkRef = useRef(isExpandableInsideWalk);
  isExpandableInsideWalkRef.current = isExpandableInsideWalk;
  const autoRotateRef = useRef(autoRotate);
  autoRotateRef.current = autoRotate;
  const dragModeRef = useRef(dragMode);
  dragModeRef.current = dragMode;
  const isSoftwareGlRef = useRef<boolean>(false);
  const shadowDirtyRef = useRef<boolean>(true);
  const requestRenderRef = useRef<() => void>(() => {});
  const activeRoomIdRef = useRef(activeRoomId);
  activeRoomIdRef.current = activeRoomId;
  const pendingWaypointIdRef = useRef<string | null>(null);
  const pressedKeysRef = useRef<Set<string>>(new Set());
  const padActionRef = useRef<WalkPadAction>(null);
  const prevAddonSnapshotRef = useRef<AddonStateSnapshot | null>(null);
  const skipNextPerspectiveSnapRef = useRef<boolean>(false);
  const latestCutawayRef = useRef<boolean>(cutawayMode);
  latestCutawayRef.current = cutawayMode;
  const latestRoofRemovedRef = useRef<boolean>(isRoofRemoved);
  latestRoofRemovedRef.current = isRoofRemoved;
  const latestRoofLiftRef = useRef<number>(roofLiftPercent);
  latestRoofLiftRef.current = roofLiftPercent;

  const applyWaypointTarget = useCallback((wp: ExpandableRoomWaypoint) => {
    setActiveRoomId(wp.id);
    activeRoomIdRef.current = wp.id;
    targetCamPosRef.current.set(wp.pos[0], wp.pos[1], wp.pos[2]);
    _desiredDir
      .set(wp.lookAt[0] - wp.pos[0], wp.lookAt[1] - wp.pos[1], wp.lookAt[2] - wp.pos[2])
      .normalize();
    targetLookAtRef.current
      .copy(targetCamPosRef.current)
      .addScaledVector(_desiredDir, 0.25);
    isTransitioningRef.current = true;
    requestRenderRef.current();
  }, []);

  const flyToRoomWaypoint = useCallback(
    (wp: ExpandableRoomWaypoint) => {
      if (state.isFoldedTransportMode && onStateChange) {
        pendingWaypointIdRef.current = wp.id;
        onStateChange((prev) => ({ ...prev, isFoldedTransportMode: false }));
        if (!isInsidePerspective) {
          onPerspectiveChange('interior-walkthrough');
        }
        return;
      }
      if (!isInsidePerspective) {
        pendingWaypointIdRef.current = wp.id;
        onPerspectiveChange('interior-walkthrough');
        return;
      }
      applyWaypointTarget(wp);
    },
    [state.isFoldedTransportMode, onStateChange, isInsidePerspective, onPerspectiveChange, applyWaypointTarget]
  );

  const handleStepRoom = useCallback(
    (dir: -1 | 1) => {
      const wps = expandableMeta.waypoints;
      if (!wps.length) return;
      const curIdx = Math.max(0, wps.findIndex((w) => w.id === activeRoomId));
      const nextIdx = (curIdx + dir + wps.length) % wps.length;
      flyToRoomWaypoint(wps[nextIdx]);
    },
    [expandableMeta.waypoints, activeRoomId, flyToRoomWaypoint]
  );

  // Update target camera based on perspective, model, and floor plan
  useEffect(() => {
    if (skipNextPerspectiveSnapRef.current) {
      skipNextPerspectiveSnapRef.current = false;
      requestRenderRef.current();
      return;
    }
    isTransitioningRef.current = true;
    let length = 5.8;
    let depth = 2.4;
    let height = 2.5;

    const modelSpec = config?.models?.find((m: any) => m.id === state.modelId) || BASE_MODELS.find((m) => m.id === state.modelId);
    if (modelSpec?.dimensions?.lengthFt) {
      length = modelSpec.dimensions.lengthFt * 0.3048;
      depth = modelSpec.dimensions.widthFt * 0.3048;
      height = modelSpec.dimensions.heightFt * 0.3048;
    }
    const maxDim = Math.max(length, depth);
    const dist = Math.max(9.5, maxDim * 1.35);

    // Ensure exterior camera presets always show intact front walls, doors, and windows
    const exteriorViews: ViewPerspective[] = [
      'exterior-iso',
      'front-3-4',
      'rear-3-4',
      'side-elevation',
      'front-elevation',
    ];
    if (exteriorViews.includes(currentPerspective) && cutawayMode && onCutawayModeToggle) {
      onCutawayModeToggle(false);
    }

    if (state.modelId === 'studio' && currentPerspective === 'living-lounge') {
      onPerspectiveChange('bedroom-suite');
      return;
    }

    const expDims = getExpandableDimensions(state.modelId);

    // Seamless Expandable Inside Room Camera Routing
    if (expDims.isExpandable && !state.isFoldedTransportMode && isInsidePerspective) {
      const wps = expandableMeta.waypoints;
      if (wps.length > 0) {
        let chosen: ExpandableRoomWaypoint | undefined;
        if (pendingWaypointIdRef.current) {
          chosen = wps.find((w) => w.id === pendingWaypointIdRef.current);
          pendingWaypointIdRef.current = null;
        }
        if (!chosen && currentPerspective === 'bedroom-suite') {
          chosen = wps.find((w) => w.category === 'bedroom');
        } else if (!chosen && currentPerspective === 'living-lounge') {
          chosen = wps.find((w) => w.category === 'living') || wps.find((w) => w.category === 'kitchen');
        }
        const finalWp = chosen || wps[0];
        applyWaypointTarget(finalWp);
        return;
      }
    }

    switch (currentPerspective) {
      case 'front-3-4':
      case 'exterior-iso':
        targetCamPosRef.current.set(dist * 0.75, dist * 0.52, dist * 0.85);
        targetLookAtRef.current.set(0, height * 0.45, 0);
        break;
      case 'rear-3-4':
      case 'back-patio':
        targetCamPosRef.current.set(-dist * 0.72, dist * 0.48, -dist * 0.85);
        targetLookAtRef.current.set(0, height * 0.45, 0);
        break;
      case 'side-elevation':
        targetCamPosRef.current.set(dist * 1.05, height * 0.5, 0);
        targetLookAtRef.current.set(0, height * 0.5, 0);
        break;
      case 'top-down-floorplan':
        targetCamPosRef.current.set(0.1, dist * 1.25, 0.1);
        targetLookAtRef.current.set(0, 0, 0);
        break;
      case 'floor-inspection': {
        const expD = expDims.isExpandable ? expDims.houseDepth : depth;
        const expW = expDims.isExpandable ? expDims.deployedWidth : length;
        const distVal = Math.max(expW, expD);
        targetCamPosRef.current.set(expW * 0.72, distVal * 0.76, expD * 0.70);
        targetLookAtRef.current.set(0, 0.15, 0);
        break;
      }
      case 'interior-walkthrough': {
        const isExp = expDims.isExpandable;
        const expD = expDims.houseDepth;
        targetCamPosRef.current.set(
          isExp ? 0.0 : (state.modelId === 'studio' ? 0.6 : (state.modelId === 'one-bedroom' ? 0.8 : 1.1)),
          1.42,
          isExp ? expD / 2 - 0.6 : Math.min(1.8, depth * 0.35)
        );
        targetLookAtRef.current.set(
          isExp ? -0.2 : (state.modelId === 'studio' ? -0.5 : (state.modelId === 'one-bedroom' ? -1.3 : -1.8)),
          1.05,
          isExp ? 0.2 : -depth * 0.25
        );
        break;
      }
      case 'sectional-cutaway':
        targetCamPosRef.current.set(dist * 0.45, dist * 0.65, dist * 0.75);
        targetLookAtRef.current.set(0, 0.8, 0);
        break;
      case 'front-elevation': {
        const isExp = expDims.isExpandable;
        const frontZVal = isExp ? expDims.houseDepth / 2 : depth / 2;
        // Eye-level close-up perspective framing the entrance door and wing windows in crisp detail
        targetCamPosRef.current.set(0, 1.45, frontZVal + 4.6);
        targetLookAtRef.current.set(0, 1.35, frontZVal);
        break;
      }
      case 'bedroom-suite': {
        const isCapsule = state.modelId.startsWith('space-capsule');
        const isExp = expDims.isExpandable;
        const isDuplex = state.modelId === 'apple-cabin-ad01' || state.modelId === 'apple-cabin-ad03';
        const expW = expDims.deployedWidth;
        const expD = expDims.houseDepth;
        const targetBedX = isDuplex ? 1.0 : (isCapsule ? length / 2 - 1.45 : (isExp ? (2.2 / 2 + (expW - 2.2) / 4) : length / 2 - 1.5));
        const targetBedZ = isDuplex ? 0 : (isCapsule ? 0 : (isExp ? -expD / 2 + 1.1 : (depth > 4 ? 0.4 : -depth / 4)));
        const targetBedY = isDuplex ? 2.48 + 0.5 : 0.85;
        targetCamPosRef.current.set(
          isExp ? targetBedX - 1.0 : targetBedX - (isCapsule ? 1.6 : 1.8),
          isDuplex ? 2.48 + 1.2 : 1.45,
          isExp ? targetBedZ + 1.5 : targetBedZ + 1.2
        );
        targetLookAtRef.current.set(
          targetBedX,
          targetBedY,
          targetBedZ
        );
        break;
      }
      case 'living-lounge': {
        const isExp = expDims.isExpandable;
        const is40 = expDims.is40ft;
        const expD = expDims.houseDepth;
        targetCamPosRef.current.set(
          isExp ? 0.35 : 1.6,
          1.40,
          isExp ? (is40 ? 4.9 : (expD > 7 ? 3.6 : 2.8)) : Math.min(2.0, depth * 0.45)
        );
        targetLookAtRef.current.set(
          isExp ? -0.1 : 0,
          0.70,
          isExp ? (is40 ? 3.45 : (expD > 7 ? 2.3 : 1.9)) : 0.35
        );
        break;
      }
      case 'rooftop-observatory':
      case 'rooftop-terrace': {
        const deckElev = state.modelId === 'apple-cabin-ac03' ? 2.48 : height;
        targetCamPosRef.current.set(
          -length * 0.42,
          deckElev + 1.8,
          depth * 0.65 + 1.8
        );
        targetLookAtRef.current.set(
          0.05,
          deckElev + 0.45,
          0.0
        );
        break;
      }
    }
    requestRenderRef.current();
  }, [currentPerspective, state.modelId, state.floorPlan, state.isFoldedTransportMode, expandableMeta.waypoints, isInsidePerspective, applyWaypointTarget]);

  // Handle Fullscreen
  const toggleFullscreen = useCallback(() => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen().then(() => setIsFullscreen(true)).catch(() => {});
    } else {
      document.exitFullscreen().then(() => setIsFullscreen(false)).catch(() => {});
    }
  }, []);

  // Initialize Three.js Scene
  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    canvasMountTimeRef.current = performance.now();
    firstFrameReadyRef.current = false;

    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);

    // Scene
    const scene = new THREE.Scene();
    sceneRef.current = scene;

    // Background color based on lighting mode
    scene.background = new THREE.Color('#f8fafc');

    // Camera
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(8, 5, 8);
    cameraRef.current = camera;

    // Software WebGL guard probe
    const isSoftwareGl = (() => {
      try {
        const probeCanvas = document.createElement('canvas');
        const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param) || '');
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();
    isSoftwareGlRef.current = isSoftwareGl;

    // Renderer (No logarithmicDepthBuffer overhead, clean DPR cap)
    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
      alpha: false,
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 1.5));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    rendererRef.current = renderer;

    // Subtle Studio IBL Reflections calibrated so metallic/quartz/glass catch crisp highlights without shifting canvas colors
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    pmremGenerator.compileEquirectangularShader();
    const envRenderTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRenderTarget.texture;
    scene.environmentIntensity = 0.24;
    pmremGenerator.dispose();

    // Orbit Controls (Crisp, Low-Latency Rotate + Screen-Space Pan/Move)
    const controls = new OrbitControls(camera, canvas);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.28;
    controls.enablePan = true;
    controls.screenSpacePanning = true;
    controls.rotateSpeed = 2.0;
    controls.panSpeed = 1.4;
    controls.zoomSpeed = 1.35;
    controls.minDistance = 0.5;
    controls.maxDistance = 32;
    controls.maxPolarAngle = Math.PI / 2 - 0.02;
    controls.mouseButtons.LEFT =
      dragModeRef.current === 'pan' ? THREE.MOUSE.PAN : THREE.MOUSE.ROTATE;
    controls.mouseButtons.RIGHT = THREE.MOUSE.PAN;
    controls.touches.ONE =
      dragModeRef.current === 'pan' ? THREE.TOUCH.PAN : THREE.TOUCH.ROTATE;
    controls.touches.TWO = THREE.TOUCH.DOLLY_PAN;
    controls.target.set(0, 1.2, 0);
    _prevCamPos.copy(camera.position);
    controlsRef.current = controls;

    // Global Daylight Illumination (preserves exact initial crisp palette) + 2048px Soft Shadows
    const hemiLight = new THREE.HemisphereLight(0xe0f2fe, 0xf1f5f9, 0.82);
    hemiLight.position.set(0, 20, 0);
    scene.add(hemiLight);
    hemiLightRef.current = hemiLight;

    const dirLight = new THREE.DirectionalLight(0xfffaed, 2.15);
    dirLight.position.set(12, 18, 10);
    dirLight.castShadow = !isSoftwareGl;
    const shadowRes = isSoftwareGl ? 1024 : 2048;
    dirLight.shadow.mapSize.width = shadowRes;
    dirLight.shadow.mapSize.height = shadowRes;
    dirLight.shadow.camera.near = 0.5;
    dirLight.shadow.camera.far = 40;
    const d = 12;
    dirLight.shadow.camera.left = -d;
    dirLight.shadow.camera.right = d;
    dirLight.shadow.camera.top = d;
    dirLight.shadow.camera.bottom = -d;
    dirLight.shadow.bias = -0.00025;
    dirLight.shadow.normalBias = 0.02;
    dirLight.shadow.radius = 2.2;
    scene.add(dirLight);
    dirLightRef.current = dirLight;

    // Cool sky fill light
    const fillLight = new THREE.DirectionalLight(0xbfdbfe, 0.68);
    fillLight.position.set(-10, 12, -8);
    scene.add(fillLight);

    // Subtle neutral silhouette rim light
    const rimLight = new THREE.DirectionalLight(0xf8fafc, 0.25);
    rimLight.position.set(-10, 9, -14);
    scene.add(rimLight);

    // Architectural Ground Grid & Shadow Receiver
    const groundGeo = new THREE.PlaneGeometry(60, 60);
    const groundMat = new THREE.MeshStandardMaterial({
      color: '#f8fafc',
      roughness: 0.95,
      metalness: 0.05,
    });
    const groundMesh = new THREE.Mesh(groundGeo, groundMat);
    groundMesh.rotation.x = -Math.PI / 2;
    groundMesh.position.y = -0.041;
    groundMesh.receiveShadow = true;
    scene.add(groundMesh);

    // Elegant architectural boundary grid
    const gridHelper = new THREE.GridHelper(30, 30, 0x94a3b8, 0xe2e8f0);
    gridHelper.position.y = 0.002;
    scene.add(gridHelper);

    // Concrete patio podium under cabin
    const podiumGeo = new THREE.BoxGeometry(16, 0.04, 12);
    const podiumMat = new THREE.MeshStandardMaterial({
      color: '#e2e8f0',
      roughness: 0.85,
    });
    const podium = new THREE.Mesh(podiumGeo, podiumMat);
    podium.position.set(0, -0.02, 0.8);
    podium.receiveShadow = true;
    scene.add(podium);

    // Coalesced On-Demand Animation Loop (0% idle GPU usage, zero frame queuing on software WebGL)
    let isDisposed = false;
    let isInView = true;
    let renderBusy = false;
    let renderDirty = false;
    let isPointerActive = false;
    let timerId = 0;
    let lastTime = performance.now();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        timerId = window.setTimeout(cb, isPointerActive ? 0 : 16);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (isDisposed || !isInView) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (status === gl.UNSIGNALED) {
          timerId = window.setTimeout(poll, 4);
        } else {
          if (sync) gl.deleteSync(sync);
          timerId = window.setTimeout(cb, isPointerActive ? 0 : 16);
        }
      };
      timerId = window.setTimeout(poll, 4);
    }

    const requestRender = () => {
      if (isDisposed || !isInView) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      reqIdRef.current = requestAnimationFrame(() => {
        if (isDisposed || !isInView) {
          renderBusy = false;
          return;
        }
        renderDirty = false;
        const shouldContinue = animate();
        const done = () => {
          renderBusy = false;
          if (!isDisposed && isInView && (renderDirty || shouldContinue)) {
            requestRender();
          }
        };
        if (isSoftwareGl) {
          afterDraw(done);
        } else {
          done();
        }
      });
    };
    requestRenderRef.current = requestRender;

    const handleControlStart = () => {
      isPointerActive = true;
      isTransitioningRef.current = false;
      if (!isExpandableInsideWalkRef.current && autoRotateRef.current) {
        autoRotateRef.current = false;
        controls.autoRotate = false;
        setAutoRotate(false);
      }
      requestRender();
    };
    const handleControlEnd = () => {
      isPointerActive = false;
      requestRender();
    };
    const handleControlChange = () => {
      requestRender();
    };
    controls.addEventListener('start', handleControlStart);
    controls.addEventListener('end', handleControlEnd);
    controls.addEventListener('change', handleControlChange);

    const animate = (): boolean => {
      if (isDisposed || !isInView) return false;

      const now = performance.now();
      const delta = Math.min((now - lastTime) / 1000, 0.1);
      lastTime = now;

      const insideActive = isExpandableInsideWalkRef.current;

      // Smoothly damp lens FOV (wider natural interior view vs exterior architectural lens)
      const targetFov = insideActive ? 62 : 42;
      const fovDiff = Math.abs(camera.fov - targetFov);
      if (fovDiff > 0.05) {
        camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 7, delta);
        camera.updateProjectionMatrix();
      }

      // Smooth camera interpolation towards target perspective or room waypoint
      if (isTransitioningRef.current) {
        const lerpAlpha = 1 - Math.exp(-7.5 * delta);
        camera.position.lerp(targetCamPosRef.current, lerpAlpha);
        controls.target.lerp(targetLookAtRef.current, lerpAlpha);

        if (
          camera.position.distanceTo(targetCamPosRef.current) < 0.02 &&
          controls.target.distanceTo(targetLookAtRef.current) < 0.02
        ) {
          camera.position.copy(targetCamPosRef.current);
          controls.target.copy(targetLookAtRef.current);
          isTransitioningRef.current = false;
        }
      }

      // Continuous WASD / Arrow / On-Screen Walk Pad movement inside expandable homes
      let walkActive = false;
      if (insideActive) {
        const keys = pressedKeysRef.current;
        const pad = padActionRef.current;
        const moveF =
          (keys.has('KeyW') || keys.has('ArrowUp') || pad === 'forward' ? 1 : 0) -
          (keys.has('KeyS') || keys.has('ArrowDown') || pad === 'backward' ? 1 : 0);
        const moveR =
          (keys.has('KeyD') || pad === 'right' ? 1 : 0) -
          (keys.has('KeyA') || pad === 'left' ? 1 : 0);
        const turnDir =
          (keys.has('ArrowLeft') || pad === 'turnLeft' ? 1 : 0) -
          (keys.has('ArrowRight') || pad === 'turnRight' ? 1 : 0);

        walkActive = moveF !== 0 || moveR !== 0 || turnDir !== 0;

        if (turnDir !== 0) {
          isTransitioningRef.current = false;
          const turnAngle = turnDir * 1.85 * delta;
          _lookOffset.copy(controls.target).sub(camera.position).applyAxisAngle(_yAxis, turnAngle);
          controls.target.copy(camera.position).add(_lookOffset);
          targetLookAtRef.current.copy(controls.target);
        }

        if (moveF !== 0 || moveR !== 0) {
          isTransitioningRef.current = false;
          _walkForward.copy(controls.target).sub(camera.position);
          _walkForward.y = 0;
          if (_walkForward.lengthSq() < 1e-5) {
            _walkForward.set(0, 0, -1);
          } else {
            _walkForward.normalize();
          }
          _walkRight.crossVectors(_walkForward, _yAxis).normalize();

          _walkDelta
            .set(0, 0, 0)
            .addScaledVector(_walkForward, moveF)
            .addScaledVector(_walkRight, moveR);

          if (_walkDelta.lengthSq() > 0) {
            _walkDelta.normalize().multiplyScalar(2.6 * delta);
            const prevX = camera.position.x;
            const prevZ = camera.position.z;
            camera.position.add(_walkDelta);
            clampToExpandableInterior(camera.position, expandableMetaRef.current.bounds);

            const appliedDx = camera.position.x - prevX;
            const appliedDz = camera.position.z - prevZ;
            controls.target.x += appliedDx;
            controls.target.z += appliedDz;
            targetCamPosRef.current.copy(camera.position);
            targetLookAtRef.current.copy(controls.target);

            const nearestId = findNearestWaypointId(
              camera.position,
              expandableMetaRef.current.waypoints
            );
            if (nearestId && nearestId !== activeRoomIdRef.current) {
              activeRoomIdRef.current = nearestId;
              setActiveRoomId(nearestId);
            }
          }
        }
      }

      controls.autoRotate = !insideActive && autoRotateRef.current && !isSoftwareGl;
      controls.autoRotateSpeed = 1.0;
      controls.update();

      const camTravel = camera.position.distanceTo(_prevCamPos);
      _prevCamPos.copy(camera.position);

      if (shadowDirtyRef.current && renderer.shadowMap.enabled) {
        renderer.shadowMap.needsUpdate = true;
        shadowDirtyRef.current = false;
      }

      renderer.render(scene, camera);

      if (!firstFrameReadyRef.current && homeModelRef.current) {
        firstFrameReadyRef.current = true;
        const elapsed = performance.now() - canvasMountTimeRef.current;
        const remainingDelay = Math.max(0, 450 - elapsed);
        if (revealTimeoutRef.current !== null) {
          window.clearTimeout(revealTimeoutRef.current);
        }
        revealTimeoutRef.current = window.setTimeout(() => {
          setIsCanvasReady(true);
        }, remainingDelay);
      }

      return (
        isTransitioningRef.current ||
        fovDiff > 0.05 ||
        camTravel > 0.00025 ||
        (!insideActive && autoRotateRef.current && !isSoftwareGl) ||
        walkActive
      );
    };

    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        const visible = entries.some((e) => e.isIntersecting);
        if (visible && !isInView) {
          isInView = true;
          lastTime = performance.now();
          requestRender();
        } else if (!visible) {
          isInView = false;
          renderBusy = false;
          renderDirty = false;
          if (reqIdRef.current) cancelAnimationFrame(reqIdRef.current);
          clearTimeout(timerId);
        }
      },
      { threshold: 0.02 }
    );
    intersectionObserver.observe(container);

    requestRender();

    // Resize observer
    const handleResize = () => {
      if (!container || !renderer || !camera) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w <= 0 || h <= 0) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    };

    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);
    const initialResizeRaf = requestAnimationFrame(handleResize);

    let downX = 0;
    let downY = 0;
    const handlePointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
      isTransitioningRef.current = false;
      requestRender();
    };

    // Click/tap anywhere on interior floor to glide smoothly to that spot
    const handlePointerUp = (e: PointerEvent) => {
      if (!isExpandableInsideWalkRef.current || e.button !== 0) return;
      const moveDist = Math.hypot(e.clientX - downX, e.clientY - downY);
      if (moveDist > 6) return;

      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      _pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      _floorRaycaster.setFromCamera(_pointerNdc, camera);
      if (_floorRaycaster.ray.direction.y >= -0.05) return; // Ignore clicks aimed above horizon
      const hit = _floorRaycaster.ray.intersectPlane(_floorPlane, _floorHit);
      if (!hit) return;

      const { bounds, waypoints } = expandableMetaRef.current;
      if (
        hit.x < bounds.minX - 0.15 ||
        hit.x > bounds.maxX + 0.15 ||
        hit.z < bounds.minZ - 0.15 ||
        hit.z > bounds.maxZ + 0.15
      ) {
        return;
      }

      const distFromCam = Math.hypot(hit.x - camera.position.x, hit.z - camera.position.z);
      if (distFromCam < 0.35 || distFromCam > 14) return;

      targetCamPosRef.current.set(hit.x, bounds.eyeY, hit.z);
      clampToExpandableInterior(targetCamPosRef.current, bounds);

      _lookOffset.copy(controls.target).sub(camera.position);
      if (_lookOffset.lengthSq() < 1e-5) {
        _lookOffset.set(0, 0, -0.25);
      } else {
        _lookOffset.normalize().multiplyScalar(0.25);
      }
      targetLookAtRef.current.copy(targetCamPosRef.current).add(_lookOffset);
      isTransitioningRef.current = true;
      requestRender();

      const nearestId = findNearestWaypointId(targetCamPosRef.current, waypoints);
      if (nearestId && nearestId !== activeRoomIdRef.current) {
        activeRoomIdRef.current = nearestId;
        setActiveRoomId(nearestId);
      }
    };

    // Mouse-wheel smooth walk forward/backward while inside expandable houses
    const handleWheel = (e: WheelEvent) => {
      if (!isExpandableInsideWalkRef.current) return;
      e.preventDefault();
      isTransitioningRef.current = false;

      _walkForward.copy(controls.target).sub(camera.position);
      _walkForward.y = 0;
      if (_walkForward.lengthSq() < 1e-5) {
        _walkForward.set(0, 0, -1);
      } else {
        _walkForward.normalize();
      }

      const step = -Math.sign(e.deltaY) * 0.42;
      const prevX = camera.position.x;
      const prevZ = camera.position.z;
      camera.position.addScaledVector(_walkForward, step);
      clampToExpandableInterior(camera.position, expandableMetaRef.current.bounds);

      controls.target.x += camera.position.x - prevX;
      controls.target.z += camera.position.z - prevZ;
      targetCamPosRef.current.copy(camera.position);
      targetLookAtRef.current.copy(controls.target);
      requestRender();

      const nearestId = findNearestWaypointId(
        camera.position,
        expandableMetaRef.current.waypoints
      );
      if (nearestId && nearestId !== activeRoomIdRef.current) {
        activeRoomIdRef.current = nearestId;
        setActiveRoomId(nearestId);
      }
    };

    canvas.addEventListener('pointerdown', handlePointerDown);
    canvas.addEventListener('pointerup', handlePointerUp);
    canvas.addEventListener('wheel', handleWheel, { passive: false });
    window.addEventListener('threeviewer-request-render', requestRender);

    const safetyRevealTimer = window.setTimeout(() => {
      if (!firstFrameReadyRef.current) {
        firstFrameReadyRef.current = true;
        setIsCanvasReady(true);
      }
    }, 3500);

    return () => {
      isDisposed = true;
      renderBusy = false;
      renderDirty = false;
      window.clearTimeout(safetyRevealTimer);
      window.clearTimeout(timerId);
      if (revealTimeoutRef.current !== null) {
        window.clearTimeout(revealTimeoutRef.current);
        revealTimeoutRef.current = null;
      }
      cancelAnimationFrame(initialResizeRaf);
      if (reqIdRef.current) cancelAnimationFrame(reqIdRef.current);
      intersectionObserver.disconnect();
      resizeObserver.disconnect();
      window.removeEventListener('threeviewer-request-render', requestRender);
      canvas.removeEventListener('pointerdown', handlePointerDown);
      canvas.removeEventListener('pointerup', handlePointerUp);
      canvas.removeEventListener('wheel', handleWheel);
      controls.removeEventListener('start', handleControlStart);
      controls.removeEventListener('end', handleControlEnd);
      controls.removeEventListener('change', handleControlChange);
      if (homeModelRef.current) {
        scene.remove(homeModelRef.current.rootGroup);
        disposeObjectTree(homeModelRef.current.rootGroup);
        homeModelRef.current = null;
      }
      disposeMaterialLibrarySafe(materialsRef.current);
      materialsRef.current = null;
      groundGeo.dispose();
      groundMat.dispose();
      podiumGeo.dispose();
      podiumMat.dispose();
      gridHelper.dispose();
      controls.dispose();
      scene.environment = null;
      envRenderTarget.dispose();
      renderer.dispose();
      sceneRef.current = null;
      cameraRef.current = null;
      rendererRef.current = null;
      controlsRef.current = null;
    };
  }, []);

  // Unmount loading overlay cleanly after its fade-out transition completes
  useEffect(() => {
    if (!isCanvasReady) return;
    const unmountTimer = window.setTimeout(() => {
      setShowLogoLoader(false);
    }, 520);
    return () => window.clearTimeout(unmountTimer);
  }, [isCanvasReady]);

  // Trigger render when autoRotate state changes
  useEffect(() => {
    requestRenderRef.current();
  }, [autoRotate]);

  // Configure OrbitControls tuning dynamically for close-pivot 360 interior look vs exterior orbit/pan
  useEffect(() => {
    const controls = controlsRef.current;
    const camera = cameraRef.current;
    if (!controls || !camera) return;

    if (isExpandableInsideWalk) {
      controls.enablePan = false;
      controls.enableZoom = false;
      controls.minDistance = 0.20;
      controls.maxDistance = 0.30;
      controls.rotateSpeed = 1.05;
      controls.minPolarAngle = Math.PI * 0.18;
      controls.maxPolarAngle = Math.PI * 0.82;
      controls.mouseButtons.LEFT = THREE.MOUSE.ROTATE;
      controls.touches.ONE = THREE.TOUCH.ROTATE;
      camera.near = 0.04;
      camera.updateProjectionMatrix();
    } else {
      controls.enablePan = true;
      controls.screenSpacePanning = true;
      controls.enableZoom = true;
      controls.minDistance = 0.5;
      controls.maxDistance = 32;
      controls.rotateSpeed = 2.0;
      controls.panSpeed = 1.4;
      controls.zoomSpeed = 1.35;
      controls.minPolarAngle = 0;
      controls.maxPolarAngle = Math.PI / 2 - 0.02;
      controls.mouseButtons.LEFT =
        dragMode === 'pan' ? THREE.MOUSE.PAN : THREE.MOUSE.ROTATE;
      controls.mouseButtons.RIGHT = THREE.MOUSE.PAN;
      controls.touches.ONE =
        dragMode === 'pan' ? THREE.TOUCH.PAN : THREE.TOUCH.ROTATE;
      controls.touches.TWO = THREE.TOUCH.DOLLY_PAN;
      camera.near = 0.1;
      camera.updateProjectionMatrix();
    }
    requestRenderRef.current();
  }, [isExpandableInsideWalk, dragMode]);

  // Keyboard WASD / Arrow walk navigation & Esc exit inside expandable homes
  useEffect(() => {
    if (!isExpandableInsideWalk) {
      pressedKeysRef.current.clear();
      padActionRef.current = null;
      return;
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.key === 'Escape') {
        onPerspectiveChange('exterior-iso');
        return;
      }

      if (
        e.code === 'KeyW' ||
        e.code === 'KeyA' ||
        e.code === 'KeyS' ||
        e.code === 'KeyD' ||
        e.code === 'ArrowUp' ||
        e.code === 'ArrowDown' ||
        e.code === 'ArrowLeft' ||
        e.code === 'ArrowRight'
      ) {
        if (e.code.startsWith('Arrow')) e.preventDefault();
        pressedKeysRef.current.add(e.code);
        requestRenderRef.current();
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      pressedKeysRef.current.delete(e.code);
    };

    const handleBlur = () => {
      pressedKeysRef.current.clear();
      padActionRef.current = null;
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
      pressedKeysRef.current.clear();
    };
  }, [isExpandableInsideWalk, onPerspectiveChange]);

  // Update Environment Lighting when lightingMode changes
  useEffect(() => {
    const scene = sceneRef.current;
    const dirLight = dirLightRef.current;
    const hemiLight = hemiLightRef.current;
    if (!scene || !dirLight || !hemiLight) return;

    if (lightingMode === 'daylight') {
      scene.background = new THREE.Color('#f8fafc');
      scene.environmentIntensity = 0.24;
      hemiLight.color.setHex(0xe0f2fe);
      hemiLight.groundColor.setHex(0xf1f5f9);
      hemiLight.intensity = 0.85;

      dirLight.color.setHex(0xfffbeb);
      dirLight.intensity = 2.15;
      dirLight.position.set(12, 18, 10);
    } else if (lightingMode === 'golden-hour') {
      scene.background = new THREE.Color('#fef3c7');
      scene.environmentIntensity = 0.20;
      hemiLight.color.setHex(0xfde68a);
      hemiLight.groundColor.setHex(0xfef08a);
      hemiLight.intensity = 0.78;

      dirLight.color.setHex(0xf97316);
      dirLight.intensity = 2.75;
      dirLight.position.set(18, 7, 12);
    } else if (lightingMode === 'night-ambient') {
      scene.background = new THREE.Color('#0b1120');
      scene.environmentIntensity = 0.12;
      hemiLight.color.setHex(0x1e293b);
      hemiLight.groundColor.setHex(0x0f172a);
      hemiLight.intensity = 0.35;

      dirLight.color.setHex(0x38bdf8);
      dirLight.intensity = 0.5;
      dirLight.position.set(6, 12, 8);
    }
    shadowDirtyRef.current = true;
    requestRenderRef.current();
  }, [lightingMode]);

  // Rebuild 3D model whenever state or lighting changes
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;

    // Remove & dispose existing model and non-shared materials cleanly
    if (homeModelRef.current) {
      scene.remove(homeModelRef.current.rootGroup);
      disposeObjectTree(homeModelRef.current.rootGroup);
      homeModelRef.current = null;
    }
    if (materialsRef.current) {
      disposeMaterialLibrarySafe(materialsRef.current);
      materialsRef.current = null;
    }

    const activeOptions = config ? {
      wallOpt: config.wallOptions.find((o: any) => o.id === state.wallCladding) || config.wallOptions[0],
      interiorWallOpt: (config.interiorWallOptions || []).find((o: any) => o.id === state.interiorWall) ||
        (config.interiorWallOptions || [])[0],
      glassOpt: config.glazingOptions.find((o: any) => o.id === state.glazing) || config.glazingOptions[0],
      lightOpt: config.lightingOptions.find((o: any) => o.id === state.lightingPackage) || config.lightingOptions[0],
      floorOpt: config.flooringOptions.find((o: any) => o.id === state.flooring) || config.flooringOptions[0],
      cabOpt: config.cabinetryOptions.find((o: any) => o.id === state.cabinetry) || config.cabinetryOptions[0],
    } : null;

    const materials = createMaterialLibrary(state, lightingMode, activeOptions);
    // Avoid full-scene dual-pass transmission overhead while keeping reflective clear architectural glass
    if (materials.glassMaterial) {
      materials.glassMaterial.transmission = 0;
      materials.glassMaterial.thickness = 0;
      materials.glassMaterial.transparent = true;
      materials.glassMaterial.opacity = Math.min(materials.glassMaterial.opacity, 0.44);
      materials.glassMaterial.roughness = Math.max(materials.glassMaterial.roughness, 0.04);
      materials.glassMaterial.clearcoat = 0.85;
      materials.glassMaterial.needsUpdate = true;
    }
    materialsRef.current = materials;

    const currentModelSpec =
      config?.models?.find((m: any) => m.id === state.modelId) ||
      BASE_MODELS.find((m) => m.id === state.modelId) ||
      BASE_MODELS[0];

    const hasActiveSatelliteAddon = Boolean(
      state.hasSatelliteInternet ||
        (config?.addons || []).some(
          (a: any) =>
            a.isAvailable !== false &&
            a.isActive !== false &&
            /satellite|starlink|vsat|dish/i.test(`${a.id || ''} ${a.name || ''}`) &&
            Boolean(state[a.id])
        )
    );

    const modelState: CustomizationState = {
      ...state,
      hasSatelliteInternet: hasActiveSatelliteAddon,
    };

    const homeModel = buildHomeModel(modelState, materials, lightingMode, currentModelSpec);

    // Detect if a new add-on (or curtain style/color) was just selected & added
    const newlyAddedAddonKey = detectNewlyAddedAddon(
      prevAddonSnapshotRef.current,
      modelState,
      config?.addons
    );
    prevAddonSnapshotRef.current = createAddonStateSnapshot(modelState, config?.addons);

    let effectiveRoofRemoved = latestRoofRemovedRef.current;
    let effectiveRoofLift = latestRoofLiftRef.current;
    let effectiveCutaway = latestCutawayRef.current;

    if (newlyAddedAddonKey) {
      const subgroupBounds = measureSubgroupBounds(homeModel);
      const focus = computeAddonCameraFocus(
        newlyAddedAddonKey,
        modelState,
        homeModel,
        currentModelSpec,
        subgroupBounds,
        config?.addons
      );

      // Ensure roof visibility matches what the focused add-on needs
      if (focus.requiresRoofVisible) {
        if (effectiveRoofRemoved) {
          effectiveRoofRemoved = false;
          if (onRoofRemovedToggle) {
            onRoofRemovedToggle();
          } else {
            setLocalRoofRemoved(false);
          }
        }
        if (effectiveRoofLift > 0) {
          effectiveRoofLift = 0;
          onRoofLiftChange(0);
        }
      } else if (focus.requiresRoofOpen && !effectiveRoofRemoved) {
        effectiveRoofRemoved = true;
        if (onRoofRemovedToggle) {
          onRoofRemovedToggle();
        } else {
          setLocalRoofRemoved(true);
        }
      }

      // Ensure front cutaway state reveals interior add-ons or keeps exterior front fixtures intact
      if (focus.requiresCutaway && !effectiveCutaway) {
        effectiveCutaway = true;
        onCutawayModeToggle?.(true);
      } else if (!focus.requiresCutaway && effectiveCutaway) {
        effectiveCutaway = false;
        onCutawayModeToggle?.(false);
      }

      // If inside Expandable first-person walkthrough (maxDistance clamped to 0.30), exit cleanly so OrbitControls zooms freely to item
      if (isExpandableInsideWalkRef.current) {
        skipNextPerspectiveSnapRef.current = true;
        onPerspectiveChange(focus.requiresCutaway ? 'sectional-cutaway' : 'exterior-iso');
      }

      if (autoRotateRef.current) {
        autoRotateRef.current = false;
        if (controlsRef.current) {
          controlsRef.current.autoRotate = false;
        }
        setAutoRotate(false);
      }

      targetCamPosRef.current.copy(focus.camPos);
      targetLookAtRef.current.copy(focus.lookAt);
      isTransitioningRef.current = true;
    }

    optimizeBuiltHomeModelForViewer(homeModel, materials);
    // Apply current roof and cutaway states immediately upon building
    homeModel.roofGroup.visible = !effectiveRoofRemoved;
    homeModel.roofGroup.traverse((child) => {
      child.visible = !effectiveRoofRemoved;
    });
    if (!effectiveRoofRemoved) {
      homeModel.roofGroup.position.y = (effectiveRoofLift / 100) * 2.5;
    }
    if (effectiveCutaway) {
      homeModel.frontWallGroup.position.y = -2.2;
      homeModel.frontWallGroup.visible = false;
    }

    homeModelRef.current = homeModel;
    scene.add(homeModel.rootGroup);
    if (!isSoftwareGlRef.current && rendererRef.current && cameraRef.current) {
      rendererRef.current.compile(scene, cameraRef.current);
    }
    shadowDirtyRef.current = true;
    requestRenderRef.current();
  }, [state, lightingMode, config]);

  // Update dynamic transforms: Roof Lift & Cutaway Mode & Roof Visibility
  useEffect(() => {
    if (!homeModelRef.current) return;
    const { roofGroup, frontWallGroup } = homeModelRef.current;

    // Totally remove roof or put it back
    roofGroup.visible = !isRoofRemoved;
    roofGroup.traverse((child) => {
      child.visible = !isRoofRemoved;
    });
    if (!isRoofRemoved) {
      // Roof lift height: 0 to 2.5 meters
      const liftY = (roofLiftPercent / 100) * 2.5;
      roofGroup.position.y = liftY;
    }

    // Cutaway mode lowers front wall or restores it
    if (frontWallGroup) {
      frontWallGroup.visible = !cutawayMode;
      frontWallGroup.traverse((child) => {
        child.visible = !cutawayMode;
      });
      frontWallGroup.position.y = cutawayMode ? -2.2 : 0;
    }
    shadowDirtyRef.current = true;
    requestRenderRef.current();
  }, [roofLiftPercent, cutawayMode, isRoofRemoved]);

  const currentModel =
    config?.models?.find((m: any) => m.id === state.modelId) ||
    BASE_MODELS.find((m) => m.id === state.modelId) ||
    BASE_MODELS[0];

  const isPubliclyAvailable =
    currentModel.isAvailable !== false && currentModel.isActive !== false;

  const handleZoom = (delta: number) => {
    if (!controlsRef.current || !cameraRef.current) return;
    const controls = controlsRef.current;
    const camera = cameraRef.current;

    if (isExpandableInsideWalkRef.current) {
      isTransitioningRef.current = false;
      _walkForward.copy(controls.target).sub(camera.position);
      _walkForward.y = 0;
      if (_walkForward.lengthSq() < 1e-5) {
        _walkForward.set(0, 0, -1);
      } else {
        _walkForward.normalize();
      }
      const step = delta > 0 ? 0.65 : -0.65;
      const prevX = camera.position.x;
      const prevZ = camera.position.z;
      camera.position.addScaledVector(_walkForward, step);
      clampToExpandableInterior(camera.position, expandableMetaRef.current.bounds);
      controls.target.x += camera.position.x - prevX;
      controls.target.z += camera.position.z - prevZ;
      targetCamPosRef.current.copy(camera.position);
      targetLookAtRef.current.copy(controls.target);
      controls.update();
      requestRenderRef.current();
      return;
    }

    if (delta > 0) {
      controls.dollyIn(1.2);
    } else {
      controls.dollyOut(1.2);
    }
    controls.update();
    requestRenderRef.current();
  };

  return (
    <div
      ref={containerRef}
      id="three-viewer-container"
      className="relative w-full h-full min-h-[220px] sm:min-h-[260px] lg:min-h-[440px] landscape:min-h-0 landscape:h-full bg-gradient-to-br from-blue-50/40 via-white to-gray-50/80 flex flex-col justify-between overflow-hidden select-none"
    >
      {/* Three.js Canvas */}
      <canvas
        ref={canvasRef}
        className={`absolute inset-0 z-0 w-full h-full block outline-none touch-none transition-opacity duration-300 select-none ${
          dragMode === 'pan' && !isExpandableInsideWalk
            ? 'cursor-move'
            : 'cursor-grab active:cursor-grabbing'
        } ${isCanvasReady ? 'opacity-100' : 'opacity-0'}`}
      />

      {/* Animated 10Apples Logo Loading Stage inside Canvas Container */}
      {showLogoLoader && (
        <div
          aria-hidden={isCanvasReady}
          className={`absolute inset-0 z-40 flex flex-col items-center justify-center overflow-hidden transition-all duration-500 ease-out ${
            lightingMode === 'night-ambient'
              ? 'bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950'
              : lightingMode === 'golden-hour'
              ? 'bg-gradient-to-br from-amber-50 via-white to-orange-50/70'
              : 'bg-gradient-to-br from-slate-50 via-white to-orange-50/40'
          } ${
            isCanvasReady
              ? 'opacity-0 scale-105 pointer-events-none'
              : 'opacity-100 scale-100 pointer-events-auto'
          }`}
        >
          {/* Subtle architectural blueprint grid */}
          <div
            className="absolute inset-0 pointer-events-none opacity-[0.35]"
            style={{
              backgroundImage:
                lightingMode === 'night-ambient'
                  ? 'linear-gradient(to right, rgba(148,163,184,0.12) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,163,184,0.12) 1px, transparent 1px)'
                  : 'linear-gradient(to right, rgba(203,213,225,0.45) 1px, transparent 1px), linear-gradient(to bottom, rgba(203,213,225,0.45) 1px, transparent 1px)',
              backgroundSize: '32px 32px',
            }}
          />

          <div className="relative flex flex-col items-center gap-5 px-6">
            {/* Orbital ring & floating 10Apples brand mark */}
            <div className="relative flex items-center justify-center px-8 py-6">
              <div
                className={`absolute inset-0 rounded-3xl border ${
                  lightingMode === 'night-ambient'
                    ? 'border-orange-500/20 bg-white/[0.03]'
                    : 'border-orange-200/70 bg-white/95 shadow-[0_20px_50px_-15px_rgba(234,88,12,0.16)]'
                }`}
              />
              <div
                className="animate-tenapples-orbit absolute -inset-1.5 rounded-[28px] border border-dashed border-orange-400/35 pointer-events-none"
              />
              <div className="animate-tenapples-logo relative z-10 flex items-center justify-center">
                {!logoLoadError ? (
                  <img
                    src="https://res.cloudinary.com/ddaxljfgp/image/upload/v1791201844/10apples_logo_main_eqm9wf.png"
                    alt="10Apples"
                    onError={() => setLogoLoadError(true)}
                    className="h-10 sm:h-12 landscape:h-9 w-auto object-contain select-none"
                    draggable={false}
                  />
                ) : (
                  <span className="text-2xl sm:text-3xl font-extrabold tracking-tight text-orange-600 select-none">
                    <span className="text-lime-600">10</span>apples
                  </span>
                )}
              </div>
            </div>

            {/* Sleek architectural progress bar */}
            <div
              className={`w-36 sm:w-44 h-1 rounded-full overflow-hidden ${
                lightingMode === 'night-ambient' ? 'bg-slate-800' : 'bg-gray-200/80'
              }`}
            >
              <div className="animate-tenapples-shimmer h-full w-1/2 rounded-full bg-gradient-to-r from-lime-500 via-orange-500 to-orange-600" />
            </div>
          </div>
        </div>
      )}

      {/* Vertical Icon Menu Layer - Placed on the Left side with icons only, revealing words on select to keep canvas completely clear (Mobile Only) */}
      <div className="lg:hidden absolute top-2 sm:top-3 landscape:top-1.5 left-2 sm:left-3 landscape:left-2 z-20 pointer-events-none flex flex-col items-start max-h-[calc(100%-12px)]">
        {/* Transparent Dismiss Backdrop when flyout is open */}
        {activeVerticalMenu && (
          <div
            className="fixed inset-0 z-20 pointer-events-auto bg-black/25 sm:bg-transparent"
            onClick={() => setActiveVerticalMenu(null)}
          />
        )}

        <div className="relative pointer-events-auto flex items-start gap-2">
          {/* Vertical Icon Rail */}
          <div className={`${!isFullscreen ? 'mobile-landscape-rail ' : ''}bg-white p-1 sm:p-1.5 landscape:p-1 rounded-2xl border border-gray-200/90 shadow-lg flex flex-col items-center gap-1 sm:gap-1.5 landscape:gap-1 ring-1 ring-black/5 z-30 lg:hidden max-h-[calc(100dvh-200px)] overflow-y-auto overscroll-contain touch-pan-y [-webkit-overflow-scrolling:touch] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden`}>
            {/* 0. Quick House Controls (All Essential Features in One Place) */}
            <button
              type="button"
              onClick={() => setActiveVerticalMenu(activeVerticalMenu === 'quick' ? null : 'quick')}
              className={`w-8.5 h-8.5 sm:w-9 sm:h-9 landscape:w-7 landscape:h-7 rounded-xl landscape:rounded-lg shrink-0 flex items-center justify-center transition-all cursor-pointer relative ${
                activeVerticalMenu === 'quick'
                  ? 'bg-orange-600 text-white shadow-xs ring-2 ring-orange-500/40'
                  : 'text-orange-600 bg-orange-50/90 hover:bg-orange-100 hover:text-orange-700 border border-orange-200/90'
              }`}
              title="⚡ Quick House Controls (Views, Roof, Front Wall, Add-ons & Tools)"
            >
              <Zap className="w-4 h-4 landscape:w-3.5 landscape:h-3.5 fill-current" />
            </button>

            {/* 1. Model / Viewport Info Icon */}
            <button
              type="button"
              onClick={() => setActiveVerticalMenu(activeVerticalMenu === 'info' ? null : 'info')}
              className={`w-8.5 h-8.5 sm:w-9 sm:h-9 landscape:w-7 landscape:h-7 rounded-xl landscape:rounded-lg shrink-0 flex items-center justify-center transition-all cursor-pointer relative ${
                activeVerticalMenu === 'info'
                  ? 'bg-orange-600 text-white shadow-xs'
                  : 'text-gray-700 hover:bg-gray-100 hover:text-gray-900'
              }`}
              title="House Specifications & Live Viewport Info"
            >
              <Info className="w-4 h-4 landscape:w-3.5 landscape:h-3.5" />
              <span className="absolute top-1.5 right-1.5 landscape:top-1 landscape:right-1 w-1.5 h-1.5 rounded-full bg-emerald-500" />
            </button>

            {/* 2. 3D Views Icon */}
            <button
              type="button"
              onClick={() => setActiveVerticalMenu(activeVerticalMenu === 'views' ? null : 'views')}
              className={`w-8.5 h-8.5 sm:w-9 sm:h-9 landscape:w-7 landscape:h-7 rounded-xl landscape:rounded-lg shrink-0 flex items-center justify-center transition-all cursor-pointer ${
                activeVerticalMenu === 'views'
                  ? 'bg-orange-600 text-white shadow-xs'
                  : 'text-gray-700 hover:bg-gray-100 hover:text-gray-900'
              }`}
              title="3D Views (Exterior, Top Plan, Inside View, Camera)"
            >
              <Eye className="w-4 h-4 landscape:w-3.5 landscape:h-3.5" />
            </button>

            {/* 3. Structure (Roof & Walls) Toggle Icon */}
            <button
              type="button"
              onClick={() => setActiveVerticalMenu(activeVerticalMenu === 'structure' ? null : 'structure')}
              className={`w-8.5 h-8.5 sm:w-9 sm:h-9 landscape:w-7 landscape:h-7 rounded-xl landscape:rounded-lg shrink-0 flex items-center justify-center transition-all cursor-pointer relative ${
                activeVerticalMenu === 'structure'
                  ? 'bg-orange-600 text-white shadow-xs ring-2 ring-orange-500/40'
                  : (cutawayMode || isRoofRemoved)
                  ? 'bg-orange-50 text-orange-600 border border-orange-200'
                  : 'text-gray-700 hover:bg-gray-100 hover:text-gray-900'
              }`}
              title="Structure: Cover/Remove Front Wall & Roof"
            >
              <Home className="w-4 h-4 landscape:w-3.5 landscape:h-3.5" />
            </button>

            {/* 4. Furniture & Add-ons Icon */}
            <button
              type="button"
              onClick={() => setActiveVerticalMenu(activeVerticalMenu === 'addons' ? null : 'addons')}
              className={`w-8.5 h-8.5 sm:w-9 sm:h-9 landscape:w-7 landscape:h-7 rounded-xl landscape:rounded-lg shrink-0 flex items-center justify-center transition-all cursor-pointer relative ${
                activeVerticalMenu === 'addons'
                  ? 'bg-orange-600 text-white shadow-xs'
                  : (Boolean(state.hasLuxuryBedSuite) || Boolean(state.hasLivingSofa) || Boolean(state.hasRelaxationChair) || Boolean(state.hasCurtains) || Boolean(state.hasPatioDeck) || Boolean(state.hasExteriorPergolaDeck))
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : 'text-gray-700 hover:bg-gray-100 hover:text-gray-900'
              }`}
              title="Add-ons & Furniture (Bed, Sofa, Chair, Curtains, Patio, Pergola)"
            >
              <Sparkles className="w-4 h-4 landscape:w-3.5 landscape:h-3.5" />
            </button>

            {/* 5. Hotspots & Architectural Components (Inspect & Focus) */}
            <button
              type="button"
              onClick={() => setActiveVerticalMenu(activeVerticalMenu === 'hotspots' ? null : 'hotspots')}
              className={`w-8.5 h-8.5 sm:w-9 sm:h-9 landscape:w-7 landscape:h-7 rounded-xl landscape:rounded-lg shrink-0 flex items-center justify-center transition-all cursor-pointer relative ${
                activeVerticalMenu === 'hotspots'
                  ? 'bg-orange-600 text-white shadow-xs'
                  : 'text-gray-700 hover:bg-gray-100 hover:text-gray-900'
              }`}
              title="Architectural Hotspots & Components"
            >
              <Compass className="w-4 h-4 landscape:w-3.5 landscape:h-3.5" />
            </button>

            {/* 6. Lighting Mode (Daylight / Sunset / Night) */}
            <button
              type="button"
              onClick={() => setActiveVerticalMenu(activeVerticalMenu === 'lighting' ? null : 'lighting')}
              className={`w-8.5 h-8.5 sm:w-9 sm:h-9 landscape:w-7 landscape:h-7 rounded-xl landscape:rounded-lg shrink-0 flex items-center justify-center transition-all cursor-pointer ${
                activeVerticalMenu === 'lighting'
                  ? 'bg-orange-600 text-white shadow-xs'
                  : lightingMode === 'night-ambient'
                  ? 'bg-slate-900 text-amber-300'
                  : 'text-gray-700 hover:bg-gray-100 hover:text-gray-900'
              }`}
              title="Lighting & Sun Ambiance"
            >
              {lightingMode === 'night-ambient' ? (
                <Moon className="w-4 h-4 landscape:w-3.5 landscape:h-3.5" />
              ) : lightingMode === 'golden-hour' ? (
                <Sunset className="w-4 h-4 landscape:w-3.5 landscape:h-3.5 text-amber-600" />
              ) : (
                <Sun className="w-4 h-4 landscape:w-3.5 landscape:h-3.5 text-amber-500" />
              )}
            </button>

            {/* 7. Mode Switcher (Basic vs Advanced Pro) */}
            <button
              type="button"
              onClick={() => setActiveVerticalMenu(activeVerticalMenu === 'mode' ? null : 'mode')}
              className={`w-8.5 h-8.5 sm:w-9 sm:h-9 landscape:w-7 landscape:h-7 rounded-xl landscape:rounded-lg shrink-0 flex items-center justify-center transition-all cursor-pointer ${
                activeVerticalMenu === 'mode'
                  ? 'bg-orange-600 text-white shadow-xs'
                  : isAdvancedMode
                  ? 'bg-black text-white'
                  : 'text-gray-700 hover:bg-gray-100 hover:text-gray-900'
              }`}
              title="Tools & Workspace Mode (Basic vs Advanced Pro)"
            >
              {isAdvancedMode ? <Sliders className="w-4 h-4 landscape:w-3.5 landscape:h-3.5 text-orange-400" /> : <Box className="w-4 h-4 landscape:w-3.5 landscape:h-3.5" />}
            </button>

            {/* 8. Fullscreen Toggle */}
            <button
              type="button"
              onClick={() => {
                toggleFullscreen();
                setActiveVerticalMenu(null);
              }}
              className="w-8.5 h-8.5 sm:w-9 sm:h-9 landscape:w-7 landscape:h-7 rounded-xl landscape:rounded-lg shrink-0 flex items-center justify-center text-gray-600 hover:text-gray-900 hover:bg-gray-100 transition-colors cursor-pointer"
              title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen 3D Viewer'}
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4 landscape:w-3.5 landscape:h-3.5" /> : <Maximize2 className="w-4 h-4 landscape:w-3.5 landscape:h-3.5" />}
            </button>
          </div>

          {/* Reveal Words & Options Flyout Card when any icon is selected */}
          {activeVerticalMenu && (
            <div className={`${!isFullscreen ? 'mobile-landscape-flyout ' : ''}z-30 w-[calc(100vw-64px)] max-w-xs sm:w-80 landscape:w-72 bg-white/95 rounded-2xl border border-gray-200/90 shadow-2xl p-3 sm:p-3.5 landscape:p-2.5 space-y-3 landscape:space-y-2 animate-in fade-in slide-in-from-left-2 duration-150 ring-1 ring-black/5 pointer-events-auto max-h-[calc(100dvh-200px)] sm:max-h-[75vh] ${isFullscreen ? 'landscape:max-h-[calc(100dvh-24px)]' : ''} flex flex-col overflow-y-auto overscroll-contain touch-pan-y [-webkit-overflow-scrolling:touch]`}>
              {/* Header with Title and Close Button */}
              <div className="flex items-center justify-between pb-2 border-b border-gray-100 shrink-0">
                <span className="text-[11px] font-black uppercase tracking-wider text-gray-500">
                  {activeVerticalMenu === 'quick' && '⚡ Quick House Controls'}
                  {activeVerticalMenu === 'info' && 'House Specifications'}
                  {activeVerticalMenu === 'views' && '3D Camera Views'}
                  {activeVerticalMenu === 'structure' && 'Structure: Roof & Walls'}
                  {activeVerticalMenu === 'addons' && 'Furniture & Add-ons'}
                  {activeVerticalMenu === 'hotspots' && 'Architectural Hotspots'}
                  {activeVerticalMenu === 'lighting' && 'Lighting & Sun Ambiance'}
                  {activeVerticalMenu === 'mode' && 'Workspace Mode'}
                </span>
                <button
                  type="button"
                  onClick={() => setActiveVerticalMenu(null)}
                  className="p-1 rounded-lg text-gray-400 hover:text-gray-800 hover:bg-gray-100 transition-colors cursor-pointer"
                  title="Close Menu"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Reveal Words: QUICK HOUSE CONTROLS (All essential features consolidated in one clean card) */}
              {activeVerticalMenu === 'quick' && (
                <div className="space-y-3">
                  {/* Model Quick Summary Header */}
                  <div className="flex items-center justify-between p-2 rounded-xl bg-orange-50/70 border border-orange-200/80">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-black text-gray-950 truncate">{currentModel.name}</span>
                        <span className="text-[9px] font-mono font-bold uppercase text-orange-800 bg-white px-1.5 py-0.2 rounded border border-orange-200">
                          {currentModel.series || 'PREFAB'}
                        </span>
                      </div>
                      <div className="text-[10px] text-gray-600 font-medium">
                        {currentModel.sqft} sq ft · {currentModel.bedrooms} Bed · {currentModel.bathrooms} Bath
                      </div>
                    </div>
                  </div>

                  {/* 1. 3D Views */}
                  <div className="space-y-1.5">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-gray-400 block">
                      3D Views:
                    </span>
                    <div className="grid grid-cols-3 gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          if (cutawayMode && onCutawayModeToggle) onCutawayModeToggle(false);
                          onPerspectiveChange('exterior-iso');
                        }}
                        className={`py-2 px-1.5 rounded-xl text-xs font-bold text-center transition-all cursor-pointer ${
                          currentPerspective === 'exterior-iso' || currentPerspective === 'front-3-4'
                            ? 'bg-black text-white shadow-2xs font-black'
                            : 'bg-gray-50 text-gray-700 hover:bg-gray-100 border border-gray-200/80'
                        }`}
                      >
                        <div>🏡</div>
                        <div className="text-[10px] mt-0.5 truncate">3D Exterior</div>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          onPerspectiveChange('top-down-floorplan');
                          if (!isRoofRemoved) handleToggleRoof();
                        }}
                        className={`py-2 px-1.5 rounded-xl text-xs font-bold text-center transition-all cursor-pointer ${
                          currentPerspective === 'top-down-floorplan'
                            ? 'bg-black text-white shadow-2xs font-black'
                            : 'bg-gray-50 text-gray-700 hover:bg-gray-100 border border-gray-200/80'
                        }`}
                      >
                        <div>📐</div>
                        <div className="text-[10px] mt-0.5 truncate">Top Plan</div>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          onPerspectiveChange('interior-walkthrough');
                        }}
                        className={`py-2 px-1.5 rounded-xl text-xs font-bold text-center transition-all cursor-pointer ${
                          currentPerspective === 'interior-walkthrough' || currentPerspective === 'bedroom-suite'
                            ? 'bg-black text-white shadow-2xs font-black'
                            : 'bg-gray-50 text-gray-700 hover:bg-gray-100 border border-gray-200/80'
                        }`}
                      >
                        <div>🛋️</div>
                        <div className="text-[10px] mt-0.5 truncate">Inside View</div>
                      </button>
                    </div>
                  </div>

                  {/* 2. Structure (Roof & Front Wall) */}
                  <div className="space-y-1.5 pt-2 border-t border-gray-100">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-gray-400 block">
                      Structure Enclosure:
                    </span>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={handleToggleRoof}
                        className={`py-2 px-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                          isRoofRemoved
                            ? 'bg-orange-600 text-white shadow-2xs font-black ring-1 ring-orange-500/50'
                            : 'bg-gray-50 text-gray-800 hover:bg-gray-100 border border-gray-200/80'
                        }`}
                      >
                        <Layers className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{isRoofRemoved ? 'Put Roof Back' : 'Remove Roof'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleToggleFrontSide}
                        className={`py-2 px-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                          cutawayMode
                            ? 'bg-orange-600 text-white shadow-2xs font-black ring-1 ring-orange-500/50'
                            : 'bg-gray-50 text-gray-800 hover:bg-gray-100 border border-gray-200/80'
                        }`}
                      >
                        <Eye className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{cutawayMode ? 'Cover Front' : 'Remove Front'}</span>
                      </button>
                    </div>
                  </div>

                  {/* 3. Furniture & Add-ons */}
                  <div className="space-y-1.5 pt-2 border-t border-gray-100">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-gray-400">
                        Add-ons &amp; Furniture:
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          onSelectCategory('Add-ons');
                          setActiveVerticalMenu(null);
                        }}
                        className="text-[10px] font-bold text-orange-600 hover:underline cursor-pointer"
                      >
                        Open Panel →
                      </button>
                    </div>

                    <div className="space-y-1">
                      {/* Bed Suite */}
                      <button
                        type="button"
                        onClick={() => {
                          if (onStateChange) {
                            onStateChange((prev) => ({
                              ...prev,
                              hasLuxuryBedSuite: !prev.hasLuxuryBedSuite,
                            }));
                          }
                        }}
                        className={`w-full py-1.5 px-2.5 rounded-lg text-xs font-bold flex items-center justify-between transition-all cursor-pointer ${
                          state.hasLuxuryBedSuite
                            ? 'bg-emerald-50 border border-emerald-300 text-emerald-950 font-black'
                            : 'bg-gray-50 text-gray-700 hover:bg-gray-100 border border-gray-200/80'
                        }`}
                      >
                        <span className="flex items-center gap-1.5">
                          <span>🛏️</span>
                          <span>Bed Suite</span>
                        </span>
                        <span className={`text-[10px] px-1.5 py-0.2 rounded font-bold ${
                          state.hasLuxuryBedSuite ? 'bg-emerald-600 text-white' : 'bg-gray-200 text-gray-600'
                        }`}>
                          {state.hasLuxuryBedSuite ? '✓ Added' : '+ Add'}
                        </span>
                      </button>

                      {/* Living Sofa */}
                      <button
                        type="button"
                        onClick={() => {
                          if (onStateChange) {
                            onStateChange((prev) => ({
                              ...prev,
                              hasLivingSofa: !prev.hasLivingSofa,
                            }));
                          }
                        }}
                        className={`w-full py-1.5 px-2.5 rounded-lg text-xs font-bold flex items-center justify-between transition-all cursor-pointer ${
                          state.hasLivingSofa
                            ? 'bg-emerald-50 border border-emerald-300 text-emerald-950 font-black'
                            : 'bg-gray-50 text-gray-700 hover:bg-gray-100 border border-gray-200/80'
                        }`}
                      >
                        <span className="flex items-center gap-1.5">
                          <span>🛋️</span>
                          <span>Living Sofa</span>
                        </span>
                        <span className={`text-[10px] px-1.5 py-0.2 rounded font-bold ${
                          state.hasLivingSofa ? 'bg-emerald-600 text-white' : 'bg-gray-200 text-gray-600'
                        }`}>
                          {state.hasLivingSofa ? '✓ Added' : '+ Add'}
                        </span>
                      </button>

                      {/* Relaxation Chair */}
                      <button
                        type="button"
                        onClick={() => {
                          if (onStateChange) {
                            onStateChange((prev) => ({
                              ...prev,
                              hasRelaxationChair: !prev.hasRelaxationChair,
                            }));
                          }
                        }}
                        className={`w-full py-1.5 px-2.5 rounded-lg text-xs font-bold flex items-center justify-between transition-all cursor-pointer ${
                          state.hasRelaxationChair
                            ? 'bg-emerald-50 border border-emerald-300 text-emerald-950 font-black'
                            : 'bg-gray-50 text-gray-700 hover:bg-gray-100 border border-gray-200/80'
                        }`}
                      >
                        <span className="flex items-center gap-1.5">
                          <span>🪑</span>
                          <span>Relaxation Chair</span>
                        </span>
                        <span className={`text-[10px] px-1.5 py-0.2 rounded font-bold ${
                          state.hasRelaxationChair ? 'bg-emerald-600 text-white' : 'bg-gray-200 text-gray-600'
                        }`}>
                          {state.hasRelaxationChair ? '✓ Added' : '+ Add'}
                        </span>
                      </button>

                      {/* Curtains & Venetian Blinds */}
                      <button
                        type="button"
                        onClick={() => {
                          if (onStateChange) {
                            onStateChange((prev) => ({
                              ...prev,
                              hasCurtains: !prev.hasCurtains,
                            }));
                          }
                        }}
                        className={`w-full py-1.5 px-2.5 rounded-lg text-xs font-bold flex items-center justify-between transition-all cursor-pointer ${
                          state.hasCurtains
                            ? 'bg-teal-50 border border-teal-300 text-teal-950 font-black'
                            : 'bg-gray-50 text-gray-700 hover:bg-gray-100 border border-gray-200/80'
                        }`}
                      >
                        <span className="flex items-center gap-1.5 truncate">
                          <span>🪟</span>
                          <span className="truncate">
                            {state.hasCurtains && state.curtainStyle === 'venetian-blind'
                              ? `${activeVenetianColorOpt.name} Venetian Blind`
                              : 'Window Curtains'}
                          </span>
                        </span>
                        <span className={`text-[10px] px-1.5 py-0.2 rounded font-bold shrink-0 ${
                          state.hasCurtains ? 'bg-teal-600 text-white' : 'bg-gray-200 text-gray-600'
                        }`}>
                          {state.hasCurtains ? '✓ Added' : '+ Add'}
                        </span>
                      </button>

                      {/* Patio Deck */}
                      <button
                        type="button"
                        onClick={() => {
                          if (onStateChange) {
                            onStateChange((prev) => ({
                              ...prev,
                              hasPatioDeck: !prev.hasPatioDeck,
                            }));
                          }
                        }}
                        className={`w-full py-1.5 px-2.5 rounded-lg text-xs font-bold flex items-center justify-between transition-all cursor-pointer ${
                          state.hasPatioDeck
                            ? 'bg-emerald-50 border border-emerald-300 text-emerald-950 font-black'
                            : 'bg-gray-50 text-gray-700 hover:bg-gray-100 border border-gray-200/80'
                        }`}
                      >
                        <span className="flex items-center gap-1.5">
                          <span>🪵</span>
                          <span>Patio Deck</span>
                        </span>
                        <span className={`text-[10px] px-1.5 py-0.2 rounded font-bold ${
                          state.hasPatioDeck ? 'bg-emerald-600 text-white' : 'bg-gray-200 text-gray-600'
                        }`}>
                          {state.hasPatioDeck ? '✓ Installed' : '+ Add'}
                        </span>
                      </button>

                      {/* Aluminum Pergola */}
                      <button
                        type="button"
                        onClick={() => {
                          if (onStateChange) {
                            onStateChange((prev) => ({
                              ...prev,
                              hasExteriorPergolaDeck: !prev.hasExteriorPergolaDeck,
                            }));
                          }
                        }}
                        className={`w-full py-1.5 px-2.5 rounded-lg text-xs font-bold flex items-center justify-between transition-all cursor-pointer ${
                          state.hasExteriorPergolaDeck
                            ? 'bg-emerald-50 border border-emerald-300 text-emerald-950 font-black'
                            : 'bg-gray-50 text-gray-700 hover:bg-gray-100 border border-gray-200/80'
                        }`}
                      >
                        <span className="flex items-center gap-1.5">
                          <span>🌿</span>
                          <span>Aluminum Pergola</span>
                        </span>
                        <span className={`text-[10px] px-1.5 py-0.2 rounded font-bold ${
                          state.hasExteriorPergolaDeck ? 'bg-emerald-600 text-white' : 'bg-gray-200 text-gray-600'
                        }`}>
                          {state.hasExteriorPergolaDeck ? '✓ Installed' : '+ Add'}
                        </span>
                      </button>
                    </div>
                  </div>

                  {/* 4. Tools Mode (Basic vs Advanced) */}
                  <div className="pt-2 border-t border-gray-100 flex items-center justify-between gap-2">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-gray-400">
                      Mode:
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        if (onToggleAdvancedMode) onToggleAdvancedMode();
                      }}
                      className={`px-2.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                        isAdvancedMode
                          ? 'bg-black text-white shadow-2xs font-black'
                          : 'bg-orange-50 text-orange-900 border border-orange-200 hover:bg-orange-100'
                      }`}
                    >
                      <Sliders className="w-3.5 h-3.5 text-orange-400" />
                      <span>{isAdvancedMode ? 'Advanced Pro Active' : 'Switch to Advanced Pro'}</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Reveal Words: 3D VIEWS */}
              {activeVerticalMenu === 'views' && (
                <div className="space-y-2">
                  <p className="text-xs text-gray-600 font-medium">
                    Select a camera angle to inspect the house:
                  </p>
                  
                  {/* 3 Core Essential Views */}
                  <div className="space-y-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        onPerspectiveChange('exterior-iso');
                        setActiveVerticalMenu(null);
                      }}
                      className={`w-full py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-between transition-all cursor-pointer ${
                        currentPerspective === 'exterior-iso' || currentPerspective === 'front-3-4'
                          ? 'bg-black text-white shadow-2xs font-black'
                          : 'bg-gray-50 text-gray-700 hover:bg-gray-100 border border-gray-200/80'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span>🏡</span>
                        <span>3D Exterior View</span>
                      </div>
                      {(currentPerspective === 'exterior-iso' || currentPerspective === 'front-3-4') && (
                        <Check className="w-4 h-4 text-white" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        onPerspectiveChange('top-down-floorplan');
                        if (!isRoofRemoved) handleToggleRoof();
                        setActiveVerticalMenu(null);
                      }}
                      className={`w-full py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-between transition-all cursor-pointer ${
                        currentPerspective === 'top-down-floorplan'
                          ? 'bg-black text-white shadow-2xs font-black'
                          : 'bg-gray-50 text-gray-700 hover:bg-gray-100 border border-gray-200/80'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span>📐</span>
                        <span>Top Plan (Open Floor Plan)</span>
                      </div>
                      {currentPerspective === 'top-down-floorplan' && (
                        <Check className="w-4 h-4 text-white" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        onPerspectiveChange('interior-walkthrough');
                        setActiveVerticalMenu(null);
                      }}
                      className={`w-full py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-between transition-all cursor-pointer ${
                        currentPerspective === 'interior-walkthrough' || currentPerspective === 'bedroom-suite'
                          ? 'bg-black text-white shadow-2xs font-black'
                          : 'bg-gray-50 text-gray-700 hover:bg-gray-100 border border-gray-200/80'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span>🛋️</span>
                        <span>Inside Walkthrough View</span>
                      </div>
                      {(currentPerspective === 'interior-walkthrough' || currentPerspective === 'bedroom-suite') && (
                        <Check className="w-4 h-4 text-white" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        onPerspectiveChange('front-elevation');
                        setActiveVerticalMenu(null);
                      }}
                      className={`w-full py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-between transition-all cursor-pointer ${
                        currentPerspective === 'front-elevation'
                          ? 'bg-black text-white shadow-2xs font-black'
                          : 'bg-gray-50 text-gray-700 hover:bg-gray-100 border border-gray-200/80'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span>🚪</span>
                        <span>Front Facade Elevation</span>
                      </div>
                      {currentPerspective === 'front-elevation' && (
                        <Check className="w-4 h-4 text-white" />
                      )}
                    </button>
                  </div>

                  {/* Turntable and Zoom Controls */}
                  <div className="pt-2 border-t border-gray-100 space-y-2">
                    <button
                      type="button"
                      onClick={() => setAutoRotate(!autoRotate)}
                      className={`w-full py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-between transition-all cursor-pointer ${
                        autoRotate
                          ? 'bg-orange-600 text-white shadow-2xs font-black'
                          : 'bg-gray-50 text-gray-700 hover:bg-gray-100 border border-gray-200/80'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <RotateCw className={`w-4 h-4 ${autoRotate ? 'animate-spin' : ''}`} />
                        <span>{autoRotate ? 'Stop Rotation' : 'Auto 360° Orbit'}</span>
                      </div>
                      {autoRotate && <span className="text-[10px] font-mono bg-white/20 px-1.5 py-0.5 rounded">ON</span>}
                    </button>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => handleZoom(1)}
                        className="py-1.5 px-3 rounded-xl text-xs font-bold bg-gray-50 hover:bg-gray-100 text-gray-800 border border-gray-200/80 flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                      >
                        <span className="text-base font-black">+</span>
                        <span>Zoom In</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleZoom(-1)}
                        className="py-1.5 px-3 rounded-xl text-xs font-bold bg-gray-50 hover:bg-gray-100 text-gray-800 border border-gray-200/80 flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                      >
                        <span className="text-base font-black">-</span>
                        <span>Zoom Out</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Reveal Words: STRUCTURE (ROOF & WALLS) */}
              {activeVerticalMenu === 'structure' && (
                <div className="space-y-2.5">
                  <p className="text-xs text-gray-600 font-medium">
                    Cover or remove components to see interior or exterior:
                  </p>

                  {/* Front Wall Enclosure */}
                  <div className="space-y-1.5">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-gray-400 block">
                      Front Wall:
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        if (cutawayMode) handleToggleFrontSide();
                      }}
                      className={`w-full py-2 px-2.5 rounded-xl text-xs font-bold flex items-center justify-between transition-all cursor-pointer ${
                        !cutawayMode
                          ? 'bg-orange-600 text-white shadow-2xs font-black'
                          : 'bg-gray-50 text-gray-700 hover:bg-gray-100 border border-gray-200/80'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <Home className="w-4 h-4 shrink-0" />
                        <span>+ Cover / Add Front Side</span>
                      </div>
                      {!cutawayMode && <Check className="w-3.5 h-3.5 text-white" />}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        if (!cutawayMode) handleToggleFrontSide();
                      }}
                      className={`w-full py-2 px-2.5 rounded-xl text-xs font-bold flex items-center justify-between transition-all cursor-pointer ${
                        cutawayMode
                          ? 'bg-orange-600 text-white shadow-2xs font-black'
                          : 'bg-gray-50 text-gray-700 hover:bg-gray-100 border border-gray-200/80'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <Eye className="w-4 h-4 shrink-0" />
                        <span>Remove Front Side (See Inside)</span>
                      </div>
                      {cutawayMode && <Check className="w-3.5 h-3.5 text-white" />}
                    </button>
                  </div>

                  {/* Roof Enclosure */}
                  <div className="space-y-1.5 pt-2 border-t border-gray-100">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-gray-400 block">
                      Roof Structure:
                    </span>
                    <button
                      type="button"
                      onClick={handleToggleRoof}
                      className={`w-full py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-between transition-all cursor-pointer ${
                        isRoofRemoved
                          ? 'bg-orange-600 text-white shadow-2xs font-black ring-2 ring-orange-500/40'
                          : 'bg-gray-50 text-gray-800 hover:bg-gray-100 border border-gray-200/80'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <Layers className="w-4 h-4 shrink-0" />
                        <span>{isRoofRemoved ? 'Put Roof Back' : 'Remove Roof (Open Interior)'}</span>
                      </div>
                      {isRoofRemoved && <span className="text-[10px] font-mono bg-white/20 px-1.5 py-0.5 rounded">REMOVED</span>}
                    </button>
                  </div>
                </div>
              )}

              {/* Reveal Words: FURNITURE & ADD-ONS */}
              {activeVerticalMenu === 'addons' && (
                <div className="space-y-2.5">
                  <p className="text-xs text-gray-600 font-medium">
                    Customize interior furniture & outdoor modules:
                  </p>

                  <div className="space-y-1.5">
                    {/* Bed Suite */}
                    <button
                      type="button"
                      onClick={() => {
                        if (onStateChange) {
                          onStateChange((prev) => ({
                            ...prev,
                            hasLuxuryBedSuite: !prev.hasLuxuryBedSuite,
                          }));
                        }
                      }}
                      className={`w-full py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-between transition-all cursor-pointer ${
                        state.hasLuxuryBedSuite
                          ? 'bg-emerald-50 border border-emerald-300 text-emerald-950 font-black'
                          : 'bg-gray-50 text-gray-700 hover:bg-gray-100 border border-gray-200/80'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span>🛏️</span>
                        <span>Luxury Bed Suite</span>
                      </div>
                      <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                        state.hasLuxuryBedSuite ? 'bg-emerald-600 text-white' : 'bg-gray-200 text-gray-600'
                      }`}>
                        {state.hasLuxuryBedSuite ? '✓ Added' : '+ Add'}
                      </span>
                    </button>

                    {/* Living Sofa */}
                    <button
                      type="button"
                      onClick={() => {
                        if (onStateChange) {
                          onStateChange((prev) => ({
                            ...prev,
                            hasLivingSofa: !prev.hasLivingSofa,
                          }));
                        }
                      }}
                      className={`w-full py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-between transition-all cursor-pointer ${
                        state.hasLivingSofa
                          ? 'bg-emerald-50 border border-emerald-300 text-emerald-950 font-black'
                          : 'bg-gray-50 text-gray-700 hover:bg-gray-100 border border-gray-200/80'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span>🛋️</span>
                        <span>Living Lounge Sofa</span>
                      </div>
                      <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                        state.hasLivingSofa ? 'bg-emerald-600 text-white' : 'bg-gray-200 text-gray-600'
                      }`}>
                        {state.hasLivingSofa ? '✓ Added' : '+ Add'}
                      </span>
                    </button>

                    {/* Relaxation Chair */}
                    <button
                      type="button"
                      onClick={() => {
                        if (onStateChange) {
                          onStateChange((prev) => ({
                            ...prev,
                            hasRelaxationChair: !prev.hasRelaxationChair,
                          }));
                        }
                      }}
                      className={`w-full py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-between transition-all cursor-pointer ${
                        state.hasRelaxationChair
                          ? 'bg-emerald-50 border border-emerald-300 text-emerald-950 font-black'
                          : 'bg-gray-50 text-gray-700 hover:bg-gray-100 border border-gray-200/80'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span>🪑</span>
                        <span>Relaxation Chair</span>
                      </div>
                      <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                        state.hasRelaxationChair ? 'bg-emerald-600 text-white' : 'bg-gray-200 text-gray-600'
                      }`}>
                        {state.hasRelaxationChair ? '✓ Added' : '+ Add'}
                      </span>
                    </button>

                    {/* Window Curtains & Venetian Blinds */}
                    <button
                      type="button"
                      onClick={() => {
                        if (onStateChange) {
                          onStateChange((prev) => ({
                            ...prev,
                            hasCurtains: !prev.hasCurtains,
                          }));
                        }
                      }}
                      className={`w-full py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-between transition-all cursor-pointer ${
                        state.hasCurtains
                          ? 'bg-teal-50 border border-teal-300 text-teal-950 font-black'
                          : 'bg-gray-50 text-gray-700 hover:bg-gray-100 border border-gray-200/80'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span>🪟</span>
                        <span>
                          {state.hasCurtains && state.curtainStyle === 'venetian-blind'
                            ? `${activeVenetianColorOpt.name} Venetian Blinds`
                            : 'Curtains & Blinds'}
                        </span>
                      </div>
                      <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                        state.hasCurtains ? 'bg-teal-600 text-white' : 'bg-gray-200 text-gray-600'
                      }`}>
                        {state.hasCurtains ? '✓ Added' : '+ Add'}
                      </span>
                    </button>

                    {/* Patio Deck */}
                    <button
                      type="button"
                      onClick={() => {
                        if (onStateChange) {
                          onStateChange((prev) => ({
                            ...prev,
                            hasPatioDeck: !prev.hasPatioDeck,
                          }));
                        }
                      }}
                      className={`w-full py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-between transition-all cursor-pointer ${
                        state.hasPatioDeck
                          ? 'bg-emerald-50 border border-emerald-300 text-emerald-950 font-black'
                          : 'bg-gray-50 text-gray-700 hover:bg-gray-100 border border-gray-200/80'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span>🪵</span>
                        <span>Outdoor Patio Deck</span>
                      </div>
                      <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                        state.hasPatioDeck ? 'bg-emerald-600 text-white' : 'bg-gray-200 text-gray-600'
                      }`}>
                        {state.hasPatioDeck ? '✓ Installed' : '+ Add'}
                      </span>
                    </button>

                    {/* Aluminum Pergola */}
                    <button
                      type="button"
                      onClick={() => {
                        if (onStateChange) {
                          onStateChange((prev) => ({
                            ...prev,
                            hasExteriorPergolaDeck: !prev.hasExteriorPergolaDeck,
                          }));
                        }
                      }}
                      className={`w-full py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-between transition-all cursor-pointer ${
                        state.hasExteriorPergolaDeck
                          ? 'bg-emerald-50 border border-emerald-300 text-emerald-950 font-black'
                          : 'bg-gray-50 text-gray-700 hover:bg-gray-100 border border-gray-200/80'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span>🌿</span>
                        <span>Aluminum Louvered Pergola</span>
                      </div>
                      <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                        state.hasExteriorPergolaDeck ? 'bg-emerald-600 text-white' : 'bg-gray-200 text-gray-600'
                      }`}>
                        {state.hasExteriorPergolaDeck ? '✓ Installed' : '+ Add'}
                      </span>
                    </button>
                  </div>

                  <div className="pt-2 border-t border-gray-100">
                    <button
                      type="button"
                      onClick={() => {
                        onSelectCategory('Add-ons');
                        setActiveVerticalMenu(null);
                      }}
                      className="w-full py-2 px-3 rounded-xl text-xs font-bold bg-orange-600 text-white shadow-2xs hover:bg-orange-700 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Open Full Add-ons Manager</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Reveal Words: ARCHITECTURAL HOTSPOTS & COMPONENTS */}
              {activeVerticalMenu === 'hotspots' && (
                <div className="space-y-2.5">
                  <p className="text-xs text-gray-600 font-medium">
                    Quick-focus camera and inspect architectural components:
                  </p>
                  
                  <div className="space-y-1.5 max-h-[50vh] overflow-y-auto overscroll-contain touch-pan-y [-webkit-overflow-scrolling:touch] pr-1 scrollbar-thin">
                    {/* 1. Exterior Walls */}
                    <button
                      type="button"
                      onClick={() => {
                        onSelectCategory('Wall Panels');
                        onPerspectiveChange('exterior-iso');
                        if (cutawayMode) onCutawayModeToggle();
                        setActiveVerticalMenu(null);
                      }}
                      className="w-full py-2 px-2.5 rounded-xl text-xs font-bold bg-gray-50 hover:bg-gray-100 border border-gray-200/80 text-gray-800 flex items-center justify-between transition-all cursor-pointer"
                    >
                      <div className="flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-orange-600 shrink-0" />
                        <span>Exterior Walls</span>
                      </div>
                      <span className="text-[10px] text-gray-400 font-medium">Exterior</span>
                    </button>

                    {/* 2. Interior Walls */}
                    <button
                      type="button"
                      onClick={() => {
                        onSelectCategory('Wall Panels');
                        onPerspectiveChange('interior-walkthrough');
                        if (!cutawayMode) onCutawayModeToggle();
                        if (roofLiftPercent < 30) onRoofLiftChange(50);
                        setActiveVerticalMenu(null);
                      }}
                      className="w-full py-2 px-2.5 rounded-xl text-xs font-bold bg-gray-50 hover:bg-gray-100 border border-gray-200/80 text-gray-800 flex items-center justify-between transition-all cursor-pointer"
                    >
                      <div className="flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />
                        <span>Interior Walls</span>
                      </div>
                      <span className="text-[10px] text-gray-400 font-medium">Cutaway</span>
                    </button>

                    {/* 3. Glazing */}
                    <button
                      type="button"
                      onClick={() => {
                        onSelectCategory('Glazing & Windows');
                        setActiveVerticalMenu(null);
                      }}
                      className="w-full py-2 px-2.5 rounded-xl text-xs font-bold bg-gray-50 hover:bg-gray-100 border border-gray-200/80 text-gray-800 flex items-center justify-between transition-all cursor-pointer"
                    >
                      <div className="flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-blue-500 shrink-0" />
                        <span>Glazing & Windows</span>
                      </div>
                      <span className="text-[10px] text-gray-400 font-medium">Windows</span>
                    </button>

                    {/* 4. Lighting */}
                    <button
                      type="button"
                      onClick={() => {
                        onSelectCategory('Lighting System');
                        setActiveVerticalMenu(null);
                      }}
                      className="w-full py-2 px-2.5 rounded-xl text-xs font-bold bg-gray-50 hover:bg-gray-100 border border-gray-200/80 text-gray-800 flex items-center justify-between transition-all cursor-pointer"
                    >
                      <div className="flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-amber-400 shrink-0" />
                        <span>Lighting System</span>
                      </div>
                      <span className="text-[10px] text-gray-400 font-medium">Illumination</span>
                    </button>

                    {/* 5. Roof & Observatory */}
                    <button
                      type="button"
                      onClick={() => {
                        onSelectCategory('Roof & Energy');
                        if (cutawayMode) onCutawayModeToggle();
                        if (roofLiftPercent > 0) onRoofLiftChange(0);
                        onPerspectiveChange('rooftop-observatory');
                        setActiveVerticalMenu(null);
                      }}
                      className="w-full py-2 px-2.5 rounded-xl text-xs font-bold bg-gray-50 hover:bg-gray-100 border border-gray-200/80 text-gray-800 flex items-center justify-between transition-all cursor-pointer"
                    >
                      <div className="flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                        <span>Roof & Observatory</span>
                      </div>
                      <span className="text-[10px] text-gray-400 font-medium">Deck/Roof</span>
                    </button>

                    {/* 6. Cabinetry */}
                    <button
                      type="button"
                      onClick={() => {
                        onSelectCategory('Cabinetry');
                        if (!cutawayMode) onCutawayModeToggle();
                        onPerspectiveChange('interior-walkthrough');
                        setActiveVerticalMenu(null);
                      }}
                      className="w-full py-2 px-2.5 rounded-xl text-xs font-bold bg-gray-50 hover:bg-gray-100 border border-gray-200/80 text-gray-800 flex items-center justify-between transition-all cursor-pointer"
                    >
                      <div className="flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-slate-800 shrink-0" />
                        <span>Cabinetry</span>
                      </div>
                      <span className="text-[10px] text-gray-400 font-medium">Interior</span>
                    </button>

                    {/* 7. Pods & Modules */}
                    <button
                      type="button"
                      onClick={() => {
                        onSelectCategory('Interior Modules');
                        setActiveVerticalMenu(null);
                      }}
                      className="w-full py-2 px-2.5 rounded-xl text-xs font-bold bg-gray-50 hover:bg-gray-100 border border-gray-200/80 text-gray-800 flex items-center justify-between transition-all cursor-pointer"
                    >
                      <div className="flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-purple-500 shrink-0" />
                        <span>Pods & Modules</span>
                      </div>
                      <span className="text-[10px] text-gray-400 font-medium">Modular</span>
                    </button>

                    {/* 8. Bed Suite */}
                    <button
                      type="button"
                      onClick={() => {
                        onSelectCategory('Interior Modules');
                        if (!cutawayMode) onCutawayModeToggle();
                        onPerspectiveChange('bedroom-suite');
                        setActiveVerticalMenu(null);
                      }}
                      className="w-full py-2 px-2.5 rounded-xl text-xs font-bold bg-gray-50 hover:bg-gray-100 border border-gray-200/80 text-gray-800 flex items-center justify-between transition-all cursor-pointer"
                    >
                      <div className="flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-indigo-500 shrink-0" />
                        <span>Bed Suite</span>
                      </div>
                      <span className="text-[10px] text-gray-400 font-medium">Bedroom</span>
                    </button>

                    {/* 9. Flooring */}
                    <button
                      type="button"
                      onClick={() => {
                        onSelectCategory('Flooring');
                        onPerspectiveChange('floor-inspection');
                        if (roofLiftPercent < 30) onRoofLiftChange(75);
                        setIsFlooringOverlayOpen(true);
                        setActiveVerticalMenu(null);
                      }}
                      className="w-full py-2 px-2.5 rounded-xl text-xs font-bold bg-gray-50 hover:bg-gray-100 border border-gray-200/80 text-gray-800 flex items-center justify-between transition-all cursor-pointer"
                    >
                      <div className="flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-amber-600 shrink-0" />
                        <span>Flooring ({flooringList.length} Finishes)</span>
                      </div>
                      <span className="text-[10px] text-gray-400 font-medium">Flooring</span>
                    </button>

                    {/* 10. Living Lounge */}
                    {state.modelId !== 'studio' && (
                      <button
                        type="button"
                        onClick={() => {
                          onSelectCategory('Interior Modules');
                          if (!cutawayMode) onCutawayModeToggle();
                          onPerspectiveChange('living-lounge');
                          setActiveVerticalMenu(null);
                        }}
                        className="w-full py-2 px-2.5 rounded-xl text-xs font-bold bg-gray-50 hover:bg-gray-100 border border-gray-200/80 text-gray-800 flex items-center justify-between transition-all cursor-pointer"
                      >
                        <div className="flex items-center gap-2">
                          <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />
                          <span>Living Lounge</span>
                        </div>
                        <span className="text-[10px] text-gray-400 font-medium">Lounge</span>
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Reveal Words: MODE SWITCHER */}
              {activeVerticalMenu === 'mode' && (
                <div className="space-y-2">
                  <p className="text-xs text-gray-600 font-medium">
                    Choose your editing experience:
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      if (isAdvancedMode && onToggleAdvancedMode) onToggleAdvancedMode();
                      setActiveVerticalMenu(null);
                    }}
                    className={`w-full py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-between transition-all cursor-pointer ${
                      !isAdvancedMode
                        ? 'bg-orange-600 text-white shadow-2xs font-black'
                        : 'bg-gray-50 text-gray-700 hover:bg-gray-100 border border-gray-200/80'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <Sparkles className="w-4 h-4 shrink-0" />
                      <div className="text-left">
                        <div className="font-bold">Basic Tools</div>
                        <div className="text-[10px] opacity-80 font-normal">Clean default essential tools</div>
                      </div>
                    </div>
                    {!isAdvancedMode && <Check className="w-4 h-4 text-white shrink-0" />}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      if (!isAdvancedMode && onToggleAdvancedMode) onToggleAdvancedMode();
                      setActiveVerticalMenu(null);
                    }}
                    className={`w-full py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-between transition-all cursor-pointer ${
                      isAdvancedMode
                        ? 'bg-black text-white shadow-2xs font-black'
                        : 'bg-gray-50 text-gray-700 hover:bg-gray-100 border border-gray-200/80'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <Sliders className="w-4 h-4 text-orange-400 shrink-0" />
                      <div className="text-left">
                        <div className="flex items-center gap-1.5 font-bold">
                          <span>Advanced Pro</span>
                          <span className="px-1.5 py-0.2 rounded-full text-[9px] font-mono bg-orange-500 text-white font-bold">PRO</span>
                        </div>
                        <div className="text-[10px] opacity-80 font-normal">Technical elevations, sliders & telemetry</div>
                      </div>
                    </div>
                    {isAdvancedMode && <Check className="w-4 h-4 text-white shrink-0" />}
                  </button>
                </div>
              )}

              {/* Reveal Words: LIGHTING MODE */}
              {activeVerticalMenu === 'lighting' && (
                <div className="space-y-2">
                  <p className="text-xs text-gray-600 font-medium">
                    Select natural daylight or ambient scene:
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      onLightingModeChange('daylight');
                      setActiveVerticalMenu(null);
                    }}
                    className={`w-full py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-between transition-all cursor-pointer ${
                      lightingMode === 'daylight'
                        ? 'bg-orange-600 text-white shadow-2xs font-black'
                        : 'bg-gray-50 text-gray-700 hover:bg-gray-100 border border-gray-200/80'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <Sun className="w-4 h-4 text-amber-400 shrink-0" />
                      <div className="text-left">
                        <div className="font-bold">Daylight (5500K)</div>
                        <div className="text-[10px] opacity-80 font-normal">Natural high daylight illumination</div>
                      </div>
                    </div>
                    {lightingMode === 'daylight' && <Check className="w-4 h-4 text-white shrink-0" />}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onLightingModeChange('golden-hour');
                      setActiveVerticalMenu(null);
                    }}
                    className={`w-full py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-between transition-all cursor-pointer ${
                      lightingMode === 'golden-hour'
                        ? 'bg-orange-600 text-white shadow-2xs font-black'
                        : 'bg-gray-50 text-gray-700 hover:bg-gray-100 border border-gray-200/80'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <Sunset className="w-4 h-4 text-amber-500 shrink-0" />
                      <div className="text-left">
                        <div className="font-bold">Golden Hour Sunset</div>
                        <div className="text-[10px] opacity-80 font-normal">Warm dusk architectural horizon</div>
                      </div>
                    </div>
                    {lightingMode === 'golden-hour' && <Check className="w-4 h-4 text-white shrink-0" />}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onLightingModeChange('night-ambient');
                      setActiveVerticalMenu(null);
                    }}
                    className={`w-full py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-between transition-all cursor-pointer ${
                      lightingMode === 'night-ambient'
                        ? 'bg-black text-white shadow-2xs font-black'
                        : 'bg-gray-50 text-gray-700 hover:bg-gray-100 border border-gray-200/80'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <Moon className="w-4 h-4 text-blue-300 shrink-0" />
                      <div className="text-left">
                        <div className="font-bold">Night LED Glow</div>
                        <div className="text-[10px] opacity-80 font-normal">Architectural night accent lighting</div>
                      </div>
                    </div>
                    {lightingMode === 'night-ambient' && <Check className="w-4 h-4 text-white shrink-0" />}
                  </button>
                </div>
              )}

              {/* Reveal Words: MODEL INFO */}
              {activeVerticalMenu === 'info' && (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-gray-950">{currentModel.name}</span>
                    <span className="text-[9px] font-mono font-bold uppercase text-orange-800 bg-orange-50 px-1.5 py-0.5 rounded border border-orange-200">
                      {currentModel.series || 'PREFAB'}
                    </span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-gray-50 border border-gray-200/70 space-y-1.5 text-xs text-gray-600">
                    <div className="flex justify-between">
                      <span className="text-gray-500">Living Area:</span>
                      <span className="font-bold text-gray-900">{currentModel.sqft} sq ft</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-500">Layout:</span>
                      <span className="font-bold text-gray-900">{currentModel.bedrooms} Bed · {currentModel.bathrooms} Bath</span>
                    </div>
                    {currentModel.dimensions?.lengthFt && (
                      <div className="flex justify-between">
                        <span className="text-gray-500">Dimensions:</span>
                        <span className="font-mono font-semibold text-gray-800">{currentModel.dimensions.lengthFt}ft × {currentModel.dimensions.widthFt}ft</span>
                      </div>
                    )}
                    {isPubliclyAvailable && (
                      <div className="flex justify-between items-center pt-1 border-t border-gray-200/60">
                        <span className="text-gray-500">Availability:</span>
                        <span className="text-[10px] font-extrabold text-emerald-700 bg-emerald-50 px-1.5 py-0.2 rounded border border-emerald-200 flex items-center gap-1">
                          <Check className="w-2.5 h-2.5" />
                          Publicly Available
                        </span>
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 text-[10px] text-emerald-700 font-bold bg-emerald-50 px-2.5 py-1.5 rounded-xl border border-emerald-200">
                    <span>Real-time Interactive 3D Canvas Active</span>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Architectural Hotspots and Component Inspection are consolidated in the Left Vertical Menu */}

      {/* Selected features, flooring, and tools are consolidated cleanly into the top-right unified dropdown menu to prevent canvas crowding */}

      {/* Bento Floating Top Controls Bar - Controls drop downward clearly without overlapping */}
      <div className="flex order-first relative z-20 px-2 sm:px-4 pt-2 sm:pt-3 pb-1 landscape:pt-1.5 landscape:px-2 items-center justify-between gap-2 pointer-events-none">
        {/* Architectural Telemetry (Shown in Advanced Mode) */}
        {isAdvancedMode ? (
          <div className="flex items-center gap-1.5 sm:gap-3 flex-wrap pointer-events-auto">
            {/* Orientation Telemetry (Shown in Advanced Mode) */}
            <div className="text-left hidden lg:block bg-white/95 px-2.5 py-1 rounded-xl border border-gray-200/90 shadow-2xs">
              <p className="text-[9px] text-gray-400 uppercase tracking-widest font-bold leading-none">
                Orientation
              </p>
              <p className="text-xs font-semibold text-gray-900 leading-none mt-0.5">
                {currentPerspective === 'front-elevation'
                  ? 'Front Facade'
                  : currentPerspective === 'top-down-floorplan'
                  ? 'Top Plan'
                  : currentPerspective === 'floor-inspection'
                  ? 'Floor Inspection'
                  : currentPerspective === 'rooftop-observatory' || currentPerspective === 'rooftop-terrace'
                  ? 'Rooftop Observatory'
                  : currentPerspective === 'interior-walkthrough'
                  ? 'Kitchen Suite'
                  : currentPerspective === 'bedroom-suite'
                  ? 'Master Bedroom'
                  : currentPerspective === 'living-lounge'
                  ? 'Living Lounge'
                  : 'South-Facing'}
              </p>
            </div>

            {/* Daylight Factor (Shown in Advanced Mode) */}
            <div className="text-left hidden xl:block bg-white/95 px-2.5 py-1 rounded-xl border border-gray-200/90 shadow-2xs">
              <p className="text-[9px] text-gray-400 uppercase tracking-widest font-bold leading-none">
                Daylight
              </p>
              <p className="text-xs font-semibold text-gray-900 leading-none mt-0.5">
                {lightingMode === 'night-ambient'
                  ? '18% (Night)'
                  : lightingMode === 'golden-hour'
                  ? '64% (Sunset)'
                  : '92% (High)'}
              </p>
            </div>
          </div>
        ) : (
          <div />
        )}

        {/* Right Controls: Direct Rotate/Move/Reset Quick Cluster + Controls Dropdown */}
        <div className="flex items-center gap-1.5 sm:gap-2 ml-auto pointer-events-auto">
          {!isExpandableInsideWalk && (
            <div className="inline-flex items-center gap-0.5 bg-white/95 p-0.5 sm:p-1 rounded-xl border border-gray-200/90 shadow-xs select-none">
              <button
                type="button"
                onClick={() => setDragMode('rotate')}
                title="Drag to rotate 360° (Right-drag moves)"
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                  dragMode === 'rotate'
                    ? 'bg-orange-600 text-white'
                    : 'text-gray-700 hover:bg-gray-100'
                }`}
              >
                <RotateCw className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Rotate</span>
              </button>
              <button
                type="button"
                onClick={() => setDragMode('pan')}
                title="Drag anywhere to move/reposition the house"
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                  dragMode === 'pan'
                    ? 'bg-orange-600 text-white'
                    : 'text-gray-700 hover:bg-gray-100'
                }`}
              >
                <Move className="w-3.5 h-3.5" />
                <span>Move</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onPerspectiveChange('exterior-iso');
                  requestRenderRef.current();
                }}
                title="Center & Reset Camera"
                aria-label="Center and Reset Camera"
                className="p-1.5 rounded-lg text-gray-600 hover:text-orange-600 hover:bg-orange-50 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

        {/* UNIFIED CONTROLS & FEATURES DROPDOWN (Clean, compact, non-intrusive) */}
        <div ref={controlsDropdownRef} className="relative pointer-events-auto">
          {/* Dropdown Menu Trigger Button */}
          <button
            type="button"
            onClick={() => setIsControlsDropdownOpen(!isControlsDropdownOpen)}
            className={`flex items-center gap-1.5 sm:gap-2 px-2.5 py-1 sm:px-3.5 sm:py-2 landscape:px-2.5 landscape:py-1 rounded-xl text-xs font-bold transition-all cursor-pointer shadow-xs border select-none ${
              isControlsDropdownOpen
                ? 'bg-zinc-950 text-white border-zinc-900 shadow-md ring-2 ring-zinc-900/20'
                : 'bg-white/95 text-gray-800 border-gray-200/90 hover:border-gray-300 hover:bg-white'
            }`}
            title="Open 3D views, structure enclosure, modular add-ons & tools"
          >
            <div className="flex items-center gap-1.5">
              <Sliders className="w-3.5 h-3.5 text-orange-500" />
              <span>{isAdvancedMode ? 'Controls & Features' : 'Controls & Views'}</span>
            </div>
            {isAdvancedMode && (
              <span className="text-[9px] font-mono font-bold px-1.5 py-0.2 rounded bg-orange-100 text-orange-800 border border-orange-200">
                PRO
              </span>
            )}
            <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-md border hidden sm:inline-block ${
              isControlsDropdownOpen
                ? 'bg-zinc-800 text-gray-200 border-zinc-700'
                : 'bg-gray-100 text-gray-700 border-gray-200/80'
            }`}>
              {currentPerspective === 'top-down-floorplan'
                ? '📐 Top Plan'
                : currentPerspective === 'floor-inspection'
                ? '🪵 Floor'
                : currentPerspective === 'front-elevation'
                ? '🚪 Facade'
                : currentPerspective === 'interior-walkthrough' || currentPerspective === 'bedroom-suite' || currentPerspective === 'living-lounge'
                ? '🛋️ Inside'
                : currentPerspective === 'sectional-cutaway'
                ? '✂️ Cutaway'
                : '🏡 3D View'}
            </span>
            <ChevronDown className={`w-3.5 h-3.5 text-gray-400 transition-transform duration-200 ${isControlsDropdownOpen ? 'rotate-180' : ''}`} />
          </button>

          {/* The Unified Dropdown Menu (Drops Downwards cleanly into open canvas viewport) */}
          {isControlsDropdownOpen && (
            <div className={`${!isFullscreen ? 'mobile-landscape-dropdown ' : ''}absolute top-full right-0 mt-2 w-80 max-w-[calc(100vw-24px)] sm:w-96 landscape:w-80 bg-white/98 rounded-2xl border border-gray-200/90 shadow-2xl p-3 sm:p-3.5 landscape:p-2.5 space-y-3 landscape:space-y-2 z-50 animate-in fade-in slide-in-from-top-2 duration-150 ring-1 ring-black/5 select-none pointer-events-auto ${isFullscreen ? 'max-h-[calc(100dvh-64px)]' : 'max-h-[calc(100dvh-230px)] sm:max-h-[calc(100dvh-220px)] lg:max-h-[min(540px,calc(100dvh-185px))]'} overflow-y-auto overscroll-contain touch-pan-y [-webkit-overflow-scrolling:touch] scrollbar-thin scrollbar-thumb-gray-200`}>
              {/* Header with Title and Close button */}
              <div className="flex items-center justify-between pb-2 border-b border-gray-100">
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-black uppercase tracking-wider text-gray-900">
                    {isAdvancedMode ? 'Advanced Studio Controls' : 'Viewer Controls'}
                  </span>
                  {isAdvancedMode && (
                    <span className="text-[9px] font-mono font-bold px-1.5 py-0.2 rounded bg-orange-100 text-orange-800 border border-orange-200">
                      Pro Unlocked
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setIsControlsDropdownOpen(false)}
                  className="w-6 h-6 rounded-lg hover:bg-gray-100 flex items-center justify-center text-gray-400 hover:text-gray-700 cursor-pointer transition-colors"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              {!isAdvancedMode ? (
                /* -----------------------------------------------------------------
                   BASIC MODE CONTENT
                   ----------------------------------------------------------------- */
                <>
                  {/* 1. Core Essential 3D Views */}
                  <div className="space-y-1.5">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-gray-400 block">
                      Perspective &amp; View
                    </span>
                    <div className="grid grid-cols-3 gap-1 bg-gray-100/90 p-1 rounded-xl border border-gray-200/80">
                      <button
                        type="button"
                        onClick={() => {
                          onPerspectiveChange('exterior-iso');
                          setIsControlsDropdownOpen(false);
                        }}
                        className={`py-1.5 px-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer text-center truncate ${
                          currentPerspective === 'exterior-iso' || currentPerspective === 'front-3-4'
                            ? 'bg-black text-white shadow-xs font-black'
                            : 'text-gray-700 hover:text-gray-950 hover:bg-white/80'
                        }`}
                        title="3D Exterior Angle View"
                      >
                        🏡 Exterior
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          onPerspectiveChange('top-down-floorplan');
                          if (!isRoofRemoved) handleToggleRoof();
                          setIsControlsDropdownOpen(false);
                        }}
                        className={`py-1.5 px-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer text-center truncate ${
                          currentPerspective === 'top-down-floorplan'
                            ? 'bg-black text-white shadow-xs font-black'
                            : 'text-gray-700 hover:text-gray-950 hover:bg-white/80'
                        }`}
                        title="Top-Down Aerial Floor Plan"
                      >
                        📐 Top Plan
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          onPerspectiveChange('interior-walkthrough');
                          setIsControlsDropdownOpen(false);
                        }}
                        className={`py-1.5 px-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer text-center truncate ${
                          currentPerspective === 'interior-walkthrough' || currentPerspective === 'bedroom-suite' || currentPerspective === 'living-lounge'
                            ? 'bg-black text-white shadow-xs font-black'
                            : 'text-gray-700 hover:text-gray-950 hover:bg-white/80'
                        }`}
                        title="Step inside the living room / bedroom interior"
                      >
                        🛋️ Inside
                      </button>
                    </div>
                  </div>

                  {/* 2. Structure Enclosure Toggles */}
                  <div className="space-y-1.5 pt-2 border-t border-gray-100">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-gray-400 block">
                      Structure Enclosure
                    </span>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={handleToggleRoof}
                        className={`py-2 px-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                          isRoofRemoved
                            ? 'bg-orange-600 text-white shadow-2xs font-black ring-1 ring-orange-500/50'
                            : 'bg-gray-50 text-gray-800 hover:bg-gray-100 border border-gray-200/80'
                        }`}
                      >
                        <Layers className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{isRoofRemoved ? 'Put Roof Back' : 'Remove Roof'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleToggleFrontSide}
                        className={`py-2 px-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                          cutawayMode
                            ? 'bg-orange-600 text-white shadow-2xs font-black ring-1 ring-orange-500/50'
                            : 'bg-gray-50 text-gray-800 hover:bg-gray-100 border border-gray-200/80'
                        }`}
                      >
                        <Eye className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{cutawayMode ? 'Cover Front' : 'Remove Front'}</span>
                      </button>
                    </div>
                  </div>

                  {/* 3. Quick Manage Add-ons & Furniture */}
                  <div className="space-y-1.5 pt-2 border-t border-gray-100">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-gray-400">
                        Add-ons &amp; Furniture
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          onSelectCategory('Add-ons');
                          setIsControlsDropdownOpen(false);
                        }}
                        className="text-[10px] font-bold text-orange-600 hover:underline cursor-pointer"
                      >
                        Manage →
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectCategory('Add-ons');
                        setIsControlsDropdownOpen(false);
                      }}
                      className="w-full py-2 px-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer bg-orange-50 hover:bg-orange-100 text-orange-900 border border-orange-200/90 flex items-center justify-between"
                    >
                      <div className="flex items-center gap-1.5 truncate">
                        <Sparkles className="w-3.5 h-3.5 text-orange-600 shrink-0" />
                        <span className="truncate">Modular Furniture &amp; Deck</span>
                      </div>
                      <span className={`text-[9px] font-mono px-1.5 py-0.5 rounded-full font-bold shrink-0 ${
                        (Boolean(state.hasLuxuryBedSuite) || Boolean(state.hasLivingSofa))
                          ? 'bg-emerald-600 text-white'
                          : 'bg-white text-orange-800 border border-orange-200'
                      }`}>
                        {Boolean(state.hasLuxuryBedSuite) && Boolean(state.hasLivingSofa)
                          ? 'Bed + Sofa'
                          : Boolean(state.hasLuxuryBedSuite)
                          ? 'Bed'
                          : Boolean(state.hasLivingSofa)
                          ? 'Sofa'
                          : '+ Add'}
                      </span>
                    </button>
                  </div>

                  {/* 4. Advanced Studio Mode Toggle */}
                  <div className="pt-2 border-t border-gray-100">
                    <button
                      type="button"
                      onClick={() => {
                        if (onToggleAdvancedMode) onToggleAdvancedMode();
                        setIsControlsDropdownOpen(false);
                      }}
                      className="w-full py-2 px-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer bg-white text-gray-700 hover:text-black hover:bg-gray-50 border border-gray-200 hover:border-gray-300 shadow-2xs flex items-center justify-between group"
                    >
                      <div className="flex items-center gap-2">
                        <Sliders className="w-3.5 h-3.5 text-orange-600 group-hover:rotate-45 transition-transform" />
                        <span>Unlock Advanced Pro Tools</span>
                      </div>
                      <span className="px-1.5 py-0.2 rounded-full text-[9px] font-mono font-bold bg-orange-100 text-orange-800">
                        Pro
                      </span>
                    </button>
                  </div>
                </>
              ) : (
                /* -----------------------------------------------------------------
                   ADVANCED MODE CONTENT: All Selected Features & Tools in One Compact Menu
                   ----------------------------------------------------------------- */
                <>
                  {/* Status Strip: Active Configuration Badges */}
                  <div className="flex items-center gap-1.5 flex-wrap p-2 rounded-xl bg-gray-50 border border-gray-200/70 text-[10px]">
                    <span className="font-bold text-gray-900 truncate">
                      {currentModel.name}
                    </span>
                    <span className="text-gray-300">·</span>
                    <span className={`px-1.5 py-0.2 rounded font-mono font-bold ${
                      isRoofRemoved ? 'bg-orange-100 text-orange-800' : 'bg-emerald-100 text-emerald-800'
                    }`}>
                      {isRoofRemoved ? 'Roof Off' : 'Roof On'}
                    </span>
                    <span className={`px-1.5 py-0.2 rounded font-mono font-bold ${
                      cutawayMode ? 'bg-orange-100 text-orange-800' : 'bg-blue-100 text-blue-800'
                    }`}>
                      {cutawayMode ? 'Cutaway Open' : 'Front Wall Intact'}
                    </span>
                    {state.hasPatioDeck && (
                      <span className="px-1.5 py-0.2 rounded font-mono font-bold bg-emerald-100 text-emerald-800">
                        Patio
                      </span>
                    )}
                    {state.hasExteriorPergolaDeck && (
                      <span className="px-1.5 py-0.2 rounded font-mono font-bold bg-emerald-100 text-emerald-800">
                        Pergola
                      </span>
                    )}
                    {state.hasLuxuryBedSuite && (
                      <span className="px-1.5 py-0.2 rounded font-mono font-bold bg-indigo-100 text-indigo-800">
                        Bed Suite
                      </span>
                    )}
                    {state.hasLivingSofa && (
                      <span className="px-1.5 py-0.2 rounded font-mono font-bold bg-amber-100 text-amber-800">
                        Sofa
                      </span>
                    )}
                    {state.hasRelaxationChair && (
                      <span className="px-1.5 py-0.2 rounded font-mono font-bold bg-rose-100 text-rose-800">
                        Chair
                      </span>
                    )}
                    {state.hasCurtains && (
                      <span className="px-1.5 py-0.2 rounded font-mono font-bold bg-teal-100 text-teal-800">
                        {state.curtainStyle === 'venetian-blind'
                          ? `${activeVenetianColorOpt.name} Venetian Blind`
                          : 'Curtains'}
                      </span>
                    )}
                  </div>

                  {/* 1. All 8 Architectural Perspectives (Compact 4x2 Grid) */}
                  <div className="space-y-1.5">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-gray-400 block">
                      Architectural Perspectives (8 Catalog Views)
                    </span>
                    <div className="grid grid-cols-4 gap-1 bg-gray-100/90 p-1 rounded-xl border border-gray-200/80 text-[11px]">
                      <button
                        type="button"
                        onClick={() => onPerspectiveChange('front-elevation')}
                        className={`py-1.5 px-1 rounded-lg font-bold transition-all cursor-pointer text-center truncate ${
                          currentPerspective === 'front-elevation'
                            ? 'bg-black text-white shadow-xs font-black'
                            : 'text-gray-700 hover:text-gray-950 hover:bg-white/80'
                        }`}
                        title="Front Facade Elevation"
                      >
                        🚪 Facade
                      </button>
                      <button
                        type="button"
                        onClick={() => onPerspectiveChange('front-3-4')}
                        className={`py-1.5 px-1 rounded-lg font-bold transition-all cursor-pointer text-center truncate ${
                          currentPerspective === 'front-3-4' || currentPerspective === 'exterior-iso'
                            ? 'bg-black text-white shadow-xs font-black'
                            : 'text-gray-700 hover:text-gray-950 hover:bg-white/80'
                        }`}
                        title="View 1: Front 3/4 Exterior Angle"
                      >
                        🏡 Front 3/4
                      </button>
                      <button
                        type="button"
                        onClick={() => onPerspectiveChange('rear-3-4')}
                        className={`py-1.5 px-1 rounded-lg font-bold transition-all cursor-pointer text-center truncate ${
                          currentPerspective === 'rear-3-4' || currentPerspective === 'back-patio'
                            ? 'bg-black text-white shadow-xs font-black'
                            : 'text-gray-700 hover:text-gray-950 hover:bg-white/80'
                        }`}
                        title="View 2: Rear 3/4 Exterior Angle"
                      >
                        🔄 Rear 3/4
                      </button>
                      <button
                        type="button"
                        onClick={() => onPerspectiveChange('side-elevation')}
                        className={`py-1.5 px-1 rounded-lg font-bold transition-all cursor-pointer text-center truncate ${
                          currentPerspective === 'side-elevation'
                            ? 'bg-black text-white shadow-xs font-black'
                            : 'text-gray-700 hover:text-gray-950 hover:bg-white/80'
                        }`}
                        title="View 3: Side Elevation"
                      >
                        📐 Side
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onPerspectiveChange('top-down-floorplan');
                          if (!isRoofRemoved) handleToggleRoof();
                        }}
                        className={`py-1.5 px-1 rounded-lg font-bold transition-all cursor-pointer text-center truncate ${
                          currentPerspective === 'top-down-floorplan'
                            ? 'bg-black text-white shadow-xs font-black'
                            : 'text-gray-700 hover:text-gray-950 hover:bg-white/80'
                        }`}
                        title="View 4: Top-Down Aerial Floor Plan"
                      >
                        🗺️ Top Plan
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onPerspectiveChange('floor-inspection');
                          if (roofLiftPercent < 30) onRoofLiftChange(75);
                        }}
                        className={`py-1.5 px-1 rounded-lg font-bold transition-all cursor-pointer text-center truncate ${
                          currentPerspective === 'floor-inspection'
                            ? 'bg-orange-600 text-white shadow-xs font-black'
                            : 'text-gray-700 hover:text-gray-950 hover:bg-white/80'
                        }`}
                        title="Inspect Flooring: 45° Elevated Isometric View"
                      >
                        🪵 Floor View
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onPerspectiveChange('interior-walkthrough');
                          if (!cutawayMode) onCutawayModeToggle();
                        }}
                        className={`py-1.5 px-1 rounded-lg font-bold transition-all cursor-pointer text-center truncate ${
                          currentPerspective === 'interior-walkthrough' || currentPerspective === 'bedroom-suite' || currentPerspective === 'living-lounge'
                            ? 'bg-black text-white shadow-xs font-black'
                            : 'text-gray-700 hover:text-gray-950 hover:bg-white/80'
                        }`}
                        title="View 5: Interior Walkthrough"
                      >
                        🛋️ Interior
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onPerspectiveChange('sectional-cutaway');
                          if (!cutawayMode) onCutawayModeToggle();
                        }}
                        className={`py-1.5 px-1 rounded-lg font-bold transition-all cursor-pointer text-center truncate ${
                          currentPerspective === 'sectional-cutaway'
                            ? 'bg-black text-white shadow-xs font-black'
                            : 'text-gray-700 hover:text-gray-950 hover:bg-white/80'
                        }`}
                        title="View 6: Cross-Sectional Cutaway"
                      >
                        ✂️ Cutaway
                      </button>
                    </div>
                  </div>

                  {/* 2. Structure Enclosure & Roof Lift Slider */}
                  <div className="space-y-2 pt-2 border-t border-gray-100">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-gray-400 block">
                      Structure &amp; Cutaway Enclosure
                    </span>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={handleToggleRoof}
                        className={`py-1.5 px-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                          isRoofRemoved
                            ? 'bg-orange-600 text-white shadow-2xs ring-1 ring-orange-500/50'
                            : 'bg-gray-50 text-gray-800 hover:bg-gray-100 border border-gray-200/80'
                        }`}
                      >
                        <Layers className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{isRoofRemoved ? 'Put Roof Back' : 'Remove Roof'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleToggleFrontSide}
                        className={`py-1.5 px-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                          cutawayMode
                            ? 'bg-orange-600 text-white shadow-2xs ring-1 ring-orange-500/50'
                            : 'bg-gray-50 text-gray-800 hover:bg-gray-100 border border-gray-200/80'
                        }`}
                      >
                        <Eye className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{cutawayMode ? 'Cover Front' : 'Remove Front'}</span>
                      </button>
                    </div>

                    {/* Continuous Roof Lift Slider */}
                    <div className="flex items-center justify-between gap-2 p-2 rounded-xl bg-gray-50 border border-gray-200/70 text-xs">
                      <span className="text-[10px] font-bold text-gray-600 uppercase tracking-wider shrink-0">
                        Roof Elevation:
                      </span>
                      <input
                        type="range"
                        min="0"
                        max="100"
                        value={isRoofRemoved ? 0 : roofLiftPercent}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          if (isRoofRemoved) handleToggleRoof();
                          onRoofLiftChange(val);
                        }}
                        className="flex-1 accent-orange-600 cursor-pointer h-1.5 bg-gray-200 rounded-lg"
                        title="Continuous architectural roof lift slider"
                      />
                      <span className="font-mono text-xs font-black text-gray-900 w-10 text-right shrink-0">
                        {isRoofRemoved ? 'Off' : `${roofLiftPercent}%`}
                      </span>
                    </div>
                  </div>

                  {/* 3. Expandable Transport & Duplex Sectional View (Conditional) */}
                  {(currentModel.series === 'expandable' || state.modelId.startsWith('expandable') || state.modelId.includes('apple-cabin-ad')) && (
                    <div className="space-y-1.5 pt-2 border-t border-gray-100">
                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-gray-400 block">
                        Deployment &amp; Spatial Modes
                      </span>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {(currentModel.series === 'expandable' || state.modelId.startsWith('expandable')) && (
                          <button
                            type="button"
                            onClick={() => {
                              if (onStateChange) {
                                onStateChange((prev) => ({
                                  ...prev,
                                  isFoldedTransportMode: !prev.isFoldedTransportMode,
                                }));
                              }
                            }}
                            className={`flex-1 py-1.5 px-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                              state.isFoldedTransportMode
                                ? 'bg-orange-600 text-white shadow-xs'
                                : 'bg-orange-50 text-orange-950 border border-orange-200 hover:bg-orange-100'
                            }`}
                            title="Toggle between deployed living width and 2.2m transport shipping profile"
                          >
                            <span>{state.isFoldedTransportMode ? '📦 Folded Transport (2.2m)' : '🏡 Fully Deployed Wing'}</span>
                          </button>
                        )}
                        {(state.modelId === 'apple-cabin-ad01' || state.modelId === 'apple-cabin-ad03') && (
                          <button
                            type="button"
                            onClick={() => {
                              if (onStateChange) {
                                onStateChange((prev) => ({
                                  ...prev,
                                  duplexLevelView: prev.duplexLevelView === 'upper' ? 'ground' : prev.duplexLevelView === 'ground' ? 'both' : 'upper',
                                }));
                              }
                            }}
                            className="flex-1 py-1.5 px-2 rounded-xl bg-blue-50 text-blue-900 border border-blue-200 text-xs font-bold cursor-pointer hover:bg-blue-100 truncate"
                          >
                            🏢 Duplex: {state.duplexLevelView === 'upper' ? 'Upper' : state.duplexLevelView === 'ground' ? 'Ground' : '2-Storey'}
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  {/* 4. Selected Features & Modular Add-ons */}
                  <div className="space-y-1.5 pt-2 border-t border-gray-100">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-gray-400">
                        Selected Modular Features
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          onSelectCategory('Add-ons');
                          setIsControlsDropdownOpen(false);
                        }}
                        className="text-[10px] font-bold text-orange-600 hover:underline cursor-pointer"
                      >
                        All Catalog Add-ons →
                      </button>
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {/* Bed Suite */}
                      <button
                        type="button"
                        onClick={() => {
                          if (onStateChange) {
                            onStateChange((prev) => ({
                              ...prev,
                              hasLuxuryBedSuite: !prev.hasLuxuryBedSuite,
                            }));
                          }
                        }}
                        className={`p-2 rounded-xl text-left border transition-all cursor-pointer ${
                          state.hasLuxuryBedSuite
                            ? 'bg-indigo-50/80 border-indigo-300 ring-1 ring-indigo-400/30'
                            : 'bg-gray-50 border-gray-200 hover:bg-gray-100'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-sm">🛏️</span>
                          <span className={`text-[8px] font-mono font-bold px-1 py-0.2 rounded ${
                            state.hasLuxuryBedSuite ? 'bg-indigo-600 text-white' : 'bg-gray-200 text-gray-600'
                          }`}>
                            {state.hasLuxuryBedSuite ? '✓ ON' : '+ ADD'}
                          </span>
                        </div>
                        <span className="text-[10px] font-bold text-gray-900 block truncate mt-1">Bed Suite</span>
                      </button>

                      {/* Living Room Sofa */}
                      <button
                        type="button"
                        onClick={() => {
                          if (onStateChange) {
                            onStateChange((prev) => ({
                              ...prev,
                              hasLivingSofa: !prev.hasLivingSofa,
                            }));
                          }
                        }}
                        className={`p-2 rounded-xl text-left border transition-all cursor-pointer ${
                          state.hasLivingSofa
                            ? 'bg-amber-50/80 border-amber-300 ring-1 ring-amber-400/30'
                            : 'bg-gray-50 border-gray-200 hover:bg-gray-100'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-sm">🛋️</span>
                          <span className={`text-[8px] font-mono font-bold px-1 py-0.2 rounded ${
                            state.hasLivingSofa ? 'bg-amber-600 text-white' : 'bg-gray-200 text-gray-600'
                          }`}>
                            {state.hasLivingSofa ? '✓ ON' : '+ ADD'}
                          </span>
                        </div>
                        <span className="text-[10px] font-bold text-gray-900 block truncate mt-1">Living Sofa</span>
                      </button>

                      {/* Relaxation Chair */}
                      <button
                        type="button"
                        onClick={() => {
                          if (onStateChange) {
                            onStateChange((prev) => ({
                              ...prev,
                              hasRelaxationChair: !prev.hasRelaxationChair,
                            }));
                          }
                        }}
                        className={`p-2 rounded-xl text-left border transition-all cursor-pointer ${
                          state.hasRelaxationChair
                            ? 'bg-rose-50/80 border-rose-300 ring-1 ring-rose-400/30'
                            : 'bg-gray-50 border-gray-200 hover:bg-gray-100'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-sm">🪑</span>
                          <span className={`text-[8px] font-mono font-bold px-1 py-0.2 rounded ${
                            state.hasRelaxationChair ? 'bg-rose-600 text-white' : 'bg-gray-200 text-gray-600'
                          }`}>
                            {state.hasRelaxationChair ? '✓ ON' : '+ ADD'}
                          </span>
                        </div>
                        <span className="text-[10px] font-bold text-gray-900 block truncate mt-1">Lounge Chair</span>
                      </button>

                      {/* Curtains / Venetian Blinds */}
                      <button
                        type="button"
                        onClick={() => {
                          if (onStateChange) {
                            onStateChange((prev) => ({
                              ...prev,
                              hasCurtains: !prev.hasCurtains,
                            }));
                          }
                        }}
                        className={`p-2 rounded-xl text-left border transition-all cursor-pointer ${
                          state.hasCurtains
                            ? 'bg-teal-50/80 border-teal-300 ring-1 ring-teal-400/30'
                            : 'bg-gray-50 border-gray-200 hover:bg-gray-100'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-sm">🪟</span>
                          <span className={`text-[8px] font-mono font-bold px-1 py-0.2 rounded ${
                            state.hasCurtains ? 'bg-teal-600 text-white' : 'bg-gray-200 text-gray-600'
                          }`}>
                            {state.hasCurtains ? '✓ ON' : '+ ADD'}
                          </span>
                        </div>
                        <span className="text-[10px] font-bold text-gray-900 block truncate mt-1">
                          {state.curtainStyle === 'venetian-blind'
                            ? `${activeVenetianColorOpt.name} Venetian`
                            : 'Curtains'}
                        </span>
                      </button>

                      {/* Composite Patio Deck */}
                      <button
                        type="button"
                        onClick={() => {
                          if (onStateChange) {
                            onStateChange((prev) => ({
                              ...prev,
                              hasPatioDeck: !prev.hasPatioDeck,
                            }));
                          }
                        }}
                        className={`p-2 rounded-xl text-left border transition-all cursor-pointer ${
                          state.hasPatioDeck
                            ? 'bg-emerald-50/80 border-emerald-300 ring-1 ring-emerald-400/30'
                            : 'bg-gray-50 border-gray-200 hover:bg-gray-100'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-sm">🪵</span>
                          <span className={`text-[8px] font-mono font-bold px-1 py-0.2 rounded ${
                            state.hasPatioDeck ? 'bg-emerald-600 text-white' : 'bg-gray-200 text-gray-600'
                          }`}>
                            {state.hasPatioDeck ? '✓ ON' : '+ ADD'}
                          </span>
                        </div>
                        <span className="text-[10px] font-bold text-gray-900 block truncate mt-1">Patio Deck</span>
                      </button>

                      {/* Louvered Aluminum Pergola */}
                      <button
                        type="button"
                        onClick={() => {
                          if (onStateChange) {
                            onStateChange((prev) => ({
                              ...prev,
                              hasExteriorPergolaDeck: !prev.hasExteriorPergolaDeck,
                            }));
                          }
                        }}
                        className={`p-2 rounded-xl text-left border transition-all cursor-pointer ${
                          state.hasExteriorPergolaDeck
                            ? 'bg-emerald-50/80 border-emerald-300 ring-1 ring-emerald-400/30'
                            : 'bg-gray-50 border-gray-200 hover:bg-gray-100'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-sm">🌿</span>
                          <span className={`text-[8px] font-mono font-bold px-1 py-0.2 rounded ${
                            state.hasExteriorPergolaDeck ? 'bg-emerald-600 text-white' : 'bg-gray-200 text-gray-600'
                          }`}>
                            {state.hasExteriorPergolaDeck ? '✓ ON' : '+ ADD'}
                          </span>
                        </div>
                        <span className="text-[10px] font-bold text-gray-900 block truncate mt-1">Pergola</span>
                      </button>
                    </div>
                  </div>

                  {/* 5. Selected Flooring Finish & Quick Swatches */}
                  <div className="space-y-1.5 pt-2 border-t border-gray-100">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-gray-400">
                        Selected Flooring Finish
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          onSelectCategory('Flooring');
                          setIsControlsDropdownOpen(false);
                        }}
                        className="text-[10px] font-bold text-orange-600 hover:underline cursor-pointer"
                      >
                        24 SPC Catalog →
                      </button>
                    </div>
                    <div className="p-2 rounded-xl bg-gray-50 border border-gray-200/80 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-5 h-5 rounded-md border border-black/20 shadow-2xs shrink-0"
                          style={{ backgroundColor: activeFloorOpt?.color || '#d6c4a8' }}
                        />
                        <div className="min-w-0">
                          <span className="text-xs font-bold text-gray-950 truncate block">
                            {activeFloorOpt?.name || 'Acoustic SPC Flooring'}
                          </span>
                          <span className="text-[10px] text-gray-500 font-mono truncate block">
                            {activeFloorOpt?.category || 'Collection'}
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onPerspectiveChange('floor-inspection');
                          if (roofLiftPercent < 30) onRoofLiftChange(75);
                        }}
                        className="px-2 py-1 rounded-lg text-[10px] font-bold bg-white border border-gray-200 text-gray-800 hover:bg-orange-50 hover:text-orange-900 shrink-0 cursor-pointer"
                      >
                        👁️ View Floor
                      </button>
                    </div>
                  </div>

                  {/* 6. Sun Ambiance & Lighting Mode */}
                  <div className="space-y-1.5 pt-2 border-t border-gray-100">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-gray-400 block">
                      Sun Position &amp; Ambiance
                    </span>
                    <div className="grid grid-cols-3 gap-1 bg-gray-100/90 p-1 rounded-xl border border-gray-200/80 text-xs font-bold">
                      <button
                        type="button"
                        onClick={() => onLightingModeChange('daylight')}
                        className={`py-1.5 rounded-lg flex items-center justify-center gap-1 transition-all cursor-pointer ${
                          lightingMode === 'daylight'
                            ? 'bg-white text-gray-950 shadow-xs'
                            : 'text-gray-600 hover:text-gray-900'
                        }`}
                      >
                        <Sun className="w-3.5 h-3.5 text-amber-500" />
                        <span>Daylight</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onLightingModeChange('golden-hour')}
                        className={`py-1.5 rounded-lg flex items-center justify-center gap-1 transition-all cursor-pointer ${
                          lightingMode === 'golden-hour'
                            ? 'bg-white text-gray-950 shadow-xs'
                            : 'text-gray-600 hover:text-gray-900'
                        }`}
                      >
                        <Sunset className="w-3.5 h-3.5 text-amber-600" />
                        <span>Sunset</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onLightingModeChange('night-ambient')}
                        className={`py-1.5 rounded-lg flex items-center justify-center gap-1 transition-all cursor-pointer ${
                          lightingMode === 'night-ambient'
                            ? 'bg-slate-900 text-amber-300 shadow-xs'
                            : 'text-gray-600 hover:text-gray-900'
                        }`}
                      >
                        <Moon className="w-3.5 h-3.5 text-amber-300" />
                        <span>Night</span>
                      </button>
                    </div>
                  </div>

                  {/* 7. Switch back to Basic View */}
                  <div className="pt-2 border-t border-gray-100">
                    <button
                      type="button"
                      onClick={() => {
                        if (onToggleAdvancedMode) onToggleAdvancedMode();
                        setIsControlsDropdownOpen(false);
                      }}
                      className="w-full py-2 px-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer bg-white text-gray-700 hover:text-black hover:bg-gray-50 border border-gray-200 hover:border-gray-300 shadow-2xs flex items-center justify-between"
                    >
                      <div className="flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-orange-500" />
                        <span>Switch to Basic View</span>
                      </div>
                      <span className="text-[10px] text-gray-400">Default Clean Mode →</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
        </div>
      </div>

      {/* Bottom Dock: Seamless Expandable & Container House Room Tour & Walkthrough Bar */}
      {(expandableMeta.isExpandable || expandableMeta.waypoints.length > 0) && (
        <div className="relative z-20 px-2 sm:px-4 pb-2 sm:pb-3 landscape:pb-1.5 flex flex-col items-center gap-1.5 pointer-events-none">
          {state.isFoldedTransportMode ? (
            <div className="pointer-events-auto flex items-center gap-2 bg-zinc-950/95 text-white px-3 py-1.5 rounded-xl border border-zinc-800 shadow-lg text-xs">
              <span className="font-medium text-zinc-300 hidden sm:inline">
                Transport Profile (2.2m)
              </span>
              <button
                type="button"
                onClick={() => {
                  if (onStateChange) {
                    onStateChange((prev) => ({ ...prev, isFoldedTransportMode: false }));
                  }
                  onPerspectiveChange('interior-walkthrough');
                }}
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-orange-600 hover:bg-orange-500 text-white font-bold transition-colors cursor-pointer"
              >
                <DoorOpen className="w-3.5 h-3.5" />
                <span>Unfold &amp; Step Inside</span>
              </button>
            </div>
          ) : !isExpandableInsideWalk ? (
            <div className="pointer-events-auto flex items-center gap-1.5 bg-zinc-950/95 text-white p-1 sm:p-1.5 rounded-xl border border-zinc-800 shadow-lg text-xs">
              <button
                type="button"
                onClick={() => {
                  const entryWp = expandableMeta.waypoints[0];
                  if (entryWp) {
                    flyToRoomWaypoint(entryWp);
                  } else {
                    onPerspectiveChange('interior-walkthrough');
                  }
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 landscape:py-1 rounded-lg bg-orange-600 hover:bg-orange-500 text-white font-bold transition-colors cursor-pointer"
              >
                <DoorOpen className="w-3.5 h-3.5 shrink-0" />
                <span>Step Inside</span>
                <span className="text-[10px] font-mono text-orange-100 hidden sm:inline">
                  · {expandableMeta.waypoints.length} Rooms
                </span>
              </button>
              {expandableMeta.waypoints
                .filter((w) => w.category === 'living' || w.category === 'bedroom')
                .slice(0, 2)
                .map((wp) => (
                  <button
                    key={wp.id}
                    type="button"
                    onClick={() => flyToRoomWaypoint(wp)}
                    className="hidden sm:flex items-center px-2.5 py-1.5 rounded-lg text-zinc-200 hover:text-white hover:bg-zinc-800 font-semibold transition-colors cursor-pointer"
                  >
                    {wp.shortLabel}
                  </button>
                ))}
            </div>
          ) : (
            <div className="pointer-events-auto flex flex-col items-center gap-1.5 w-full max-w-3xl">
              {/* Collapsible Touch & Mouse Directional Walk Pad */}
              {showWalkPad && (
                <div className="bg-zinc-950/95 text-white px-2.5 py-2 rounded-xl border border-zinc-800 shadow-xl flex items-center gap-2 sm:gap-3">
                  <div className="grid grid-cols-3 gap-1">
                    <button
                      type="button"
                      onPointerDown={() => {
                        padActionRef.current = 'turnLeft';
                        requestRenderRef.current();
                      }}
                      onPointerUp={() => {
                        padActionRef.current = null;
                      }}
                      onPointerLeave={() => {
                        padActionRef.current = null;
                      }}
                      onPointerCancel={() => {
                        padActionRef.current = null;
                      }}
                      className="w-8 h-8 rounded-lg bg-zinc-800 hover:bg-zinc-700 active:bg-orange-600 flex items-center justify-center cursor-pointer"
                      title="Look Left (ArrowLeft)"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onPointerDown={() => {
                        padActionRef.current = 'forward';
                        requestRenderRef.current();
                      }}
                      onPointerUp={() => {
                        padActionRef.current = null;
                      }}
                      onPointerLeave={() => {
                        padActionRef.current = null;
                      }}
                      onPointerCancel={() => {
                        padActionRef.current = null;
                      }}
                      className="w-8 h-8 rounded-lg bg-orange-600 hover:bg-orange-500 active:bg-orange-400 flex items-center justify-center cursor-pointer"
                      title="Walk Forward (W / ArrowUp)"
                    >
                      <ArrowUp className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onPointerDown={() => {
                        padActionRef.current = 'turnRight';
                        requestRenderRef.current();
                      }}
                      onPointerUp={() => {
                        padActionRef.current = null;
                      }}
                      onPointerLeave={() => {
                        padActionRef.current = null;
                      }}
                      onPointerCancel={() => {
                        padActionRef.current = null;
                      }}
                      className="w-8 h-8 rounded-lg bg-zinc-800 hover:bg-zinc-700 active:bg-orange-600 flex items-center justify-center cursor-pointer"
                      title="Look Right (ArrowRight)"
                    >
                      <RotateCw className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onPointerDown={() => {
                        padActionRef.current = 'left';
                        requestRenderRef.current();
                      }}
                      onPointerUp={() => {
                        padActionRef.current = null;
                      }}
                      onPointerLeave={() => {
                        padActionRef.current = null;
                      }}
                      onPointerCancel={() => {
                        padActionRef.current = null;
                      }}
                      className="w-8 h-8 rounded-lg bg-zinc-800 hover:bg-zinc-700 active:bg-orange-600 flex items-center justify-center cursor-pointer"
                      title="Strafe Left (A)"
                    >
                      <ArrowLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onPointerDown={() => {
                        padActionRef.current = 'backward';
                        requestRenderRef.current();
                      }}
                      onPointerUp={() => {
                        padActionRef.current = null;
                      }}
                      onPointerLeave={() => {
                        padActionRef.current = null;
                      }}
                      onPointerCancel={() => {
                        padActionRef.current = null;
                      }}
                      className="w-8 h-8 rounded-lg bg-zinc-800 hover:bg-zinc-700 active:bg-orange-600 flex items-center justify-center cursor-pointer"
                      title="Walk Back (S / ArrowDown)"
                    >
                      <ArrowDown className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onPointerDown={() => {
                        padActionRef.current = 'right';
                        requestRenderRef.current();
                      }}
                      onPointerUp={() => {
                        padActionRef.current = null;
                      }}
                      onPointerLeave={() => {
                        padActionRef.current = null;
                      }}
                      onPointerCancel={() => {
                        padActionRef.current = null;
                      }}
                      className="w-8 h-8 rounded-lg bg-zinc-800 hover:bg-zinc-700 active:bg-orange-600 flex items-center justify-center cursor-pointer"
                      title="Strafe Right (D)"
                    >
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="hidden sm:flex flex-col text-[10px] text-zinc-400 leading-snug pr-1">
                    <span className="font-bold text-zinc-200">Walk Controls</span>
                    <span>Hold arrows to move</span>
                    <span>Drag canvas to look 360°</span>
                  </div>
                </div>
              )}

              {/* Room-to-Room Tour Dock */}
              <div className="w-full bg-zinc-950/95 text-white p-1 sm:p-1.5 rounded-xl border border-zinc-800 shadow-xl flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => handleStepRoom(-1)}
                  className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-200 flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                  title="Previous Room"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>

                <div className="flex-1 flex items-center gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden touch-pan-x px-0.5">
                  {expandableMeta.waypoints.map((wp) => {
                    const isActive = wp.id === activeRoomId;
                    return (
                      <button
                        key={wp.id}
                        type="button"
                        onClick={() => flyToRoomWaypoint(wp)}
                        className={`px-2.5 py-1.5 landscape:py-1 rounded-lg text-[11px] sm:text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                          isActive
                            ? 'bg-orange-600 text-white shadow-xs'
                            : 'text-zinc-300 hover:text-white hover:bg-zinc-800'
                        }`}
                        title={wp.label}
                      >
                        {wp.shortLabel}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => handleStepRoom(1)}
                  className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-200 flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                  title="Next Room"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>

                <div className="w-px h-5 bg-zinc-800 mx-0.5 shrink-0" />

                <button
                  type="button"
                  onClick={() => setShowWalkPad((prev) => !prev)}
                  className={`h-7 sm:h-8 px-2 rounded-lg text-[11px] font-bold flex items-center gap-1 shrink-0 cursor-pointer transition-colors ${
                    showWalkPad
                      ? 'bg-orange-600 text-white'
                      : 'bg-zinc-900 hover:bg-zinc-800 text-zinc-200'
                  }`}
                  title="Toggle Walk & Look Pad"
                >
                  <Footprints className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Walk</span>
                </button>

                <button
                  type="button"
                  onClick={handleToggleRoof}
                  className={`h-7 sm:h-8 px-2 rounded-lg text-[11px] font-bold flex items-center gap-1 shrink-0 cursor-pointer transition-colors ${
                    isRoofRemoved
                      ? 'bg-orange-600 text-white'
                      : 'bg-zinc-900 hover:bg-zinc-800 text-zinc-200'
                  }`}
                  title={isRoofRemoved ? 'Put Roof Back' : 'Open Roof for Dollhouse View'}
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span className="hidden md:inline">{isRoofRemoved ? 'Roof On' : 'Open Roof'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => onPerspectiveChange('exterior-iso')}
                  className="h-7 sm:h-8 px-2.5 rounded-lg bg-white text-zinc-950 hover:bg-zinc-200 text-[11px] font-extrabold shrink-0 cursor-pointer transition-colors"
                  title="Return to Exterior View (Esc)"
                >
                  Outside
                </button>
              </div>

              {!showWalkPad && (
                <div className="hidden md:block text-[10px] font-medium text-zinc-700 bg-white/95 px-2.5 py-0.5 rounded-md border border-zinc-200/80 shadow-xs">
                  Drag to look 360° · Click floor or scroll to walk · WASD / Arrows to move · Esc to exit
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
});
