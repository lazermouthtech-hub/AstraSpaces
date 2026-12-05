import React, { useEffect, useRef, useState, useMemo, useCallback } from 'react';
import { Link } from 'react-router-dom';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  ArrowRight,
  ArrowDown,
  BedDouble,
  Box,
} from 'lucide-react';
import { CustomizationState, FloorPlanId, HomeModelId } from '../../types';
import { BASE_MODELS } from '../../data/models';
import { FLOOR_PLAN_OPTIONS } from '../../data/options';
import { createMaterialLibrary, MaterialLibrary } from './materials';
import { buildHomeModel, BuiltHomeModel } from './modelBuilder';

export type HouseElementId =
  | 'steel-chassis'
  | 'thermal-envelope'
  | 'interior-core'
  | 'solar-roof';

export interface HouseElementSpec {
  id: HouseElementId;
  indexLabel: string;
  title: string;
  shortTitle: string;
  summary: string;
  metrics: { label: string; value: string }[];
  explodeDefaults: { roofY: number; solarY: number; wallZ: number; xray: boolean };
  camPos: [number, number, number];
  lookAt: [number, number, number];
  configSection: string;
}

export const HOUSE_ELEMENTS: HouseElementSpec[] = [
  {
    id: 'steel-chassis',
    indexLabel: '01',
    title: 'Q235 Galvanized Steel Chassis',
    shortTitle: 'Steel Frame',
    summary:
      'Hot-dipped Q235 structural tubular chassis resists corrosion, termites, and warping. Engineered to Seismic Zone 4 and 150 mph wind loads with ISO corner lift pockets.',
    metrics: [
      { label: 'Steel Grade', value: 'Q235B HDG' },
      { label: 'Seismic Rating', value: 'Zone 4' },
      { label: 'Design Lifespan', value: '50+ Years' },
    ],
    explodeDefaults: { roofY: 0.9, solarY: 1.5, wallZ: 0, xray: true },
    camPos: [7.8, 3.3, 8.2],
    lookAt: [0, 0.9, 0],
    configSection: 'model',
  },
  {
    id: 'thermal-envelope',
    indexLabel: '02',
    title: 'R-30 Insulated Wall & Low-E Glass',
    shortTitle: 'Wall Envelope',
    summary:
      '75mm eco-friendly high-density Rockwool core clad in fluorocarbon aluminum-steel panels paired with 6+12A+6 double-tempered Low-E acoustic sliding glass.',
    metrics: [
      { label: 'Core Insulation', value: 'R-30 Rockwool' },
      { label: 'Glazing Spec', value: '6+12A+6 Low-E' },
      { label: 'Acoustic Loss', value: '-38 dB' },
    ],
    explodeDefaults: { roofY: 0.45, solarY: 0.95, wallZ: 1.85, xray: false },
    camPos: [2.2, 2.35, 9.1],
    lookAt: [0, 1.25, 0.5],
    configSection: 'walls',
  },
  {
    id: 'interior-core',
    indexLabel: '03',
    title: 'Plug-and-Play Interior & Utility Core',
    shortTitle: 'Interior Suite',
    summary:
      'Factory-finished SPC waterproof lock flooring, 100A/200A circuit panel, pre-plumbed PEX manifolds, quartz galley kitchen, and spa bath pod ready for <2 hr hookup.',
    metrics: [
      { label: 'Service Panel', value: '100A / 200A' },
      { label: 'Site Hookup', value: '< 2 Hours' },
      { label: 'Tolerance', value: '±1.5 mm' },
    ],
    explodeDefaults: { roofY: 2.35, solarY: 2.95, wallZ: 0, xray: false },
    camPos: [4.9, 5.1, 6.2],
    lookAt: [0, 0.9, 0],
    configSection: 'flooring',
  },
  {
    id: 'solar-roof',
    indexLabel: '04',
    title: 'Parapet Roof Deck & Crane Rigging',
    shortTitle: 'Roof Deck',
    summary:
      'Reinforced waterproof parapet roof assembly engineered with thermal insulation, rainwater scuppers, and 4 corner crane lifting lugs.',
    metrics: [
      { label: 'Waterproofing', value: 'EPDM Sealed' },
      { label: 'Crane Setup', value: '15–30 Min' },
      { label: 'Snow Load', value: '1.8 kN/m²' },
    ],
    explodeDefaults: { roofY: 1.45, solarY: 0, wallZ: 0, xray: false },
    camPos: [6.8, 5.8, 6.6],
    lookAt: [0, 2.2, 0],
    configSection: 'roof',
  },
];

const DEFAULT_EXPLORER_MODEL_IDS: HomeModelId[] = [
  'expandable-10ft',
  'expandable-20ft',
  'expandable-30ft',
  'expandable-40ft',
];

function formatExplorerModelLabel(model: any): string {
  const id = String(model?.id || '');
  if (id === 'expandable-10ft') return '10FT House';
  if (id === 'expandable-20ft') return '20FT House';
  if (id === 'expandable-30ft') return '30FT House';
  if (id === 'expandable-40ft') return '40FT House';
  if (id === 'studio') return 'Apple Cabin AC01';
  if (id === 'space-capsule-d2') return 'Capsule D2';
  return String(model?.name || id)
    .replace(/\s*Double-Wing Expandable House/i, ' House')
    .trim();
}

let cachedSoftwareGlFlag: boolean | null = null;

function detectSoftwareWebGL(): boolean {
  if (cachedSoftwareGlFlag !== null) return cachedSoftwareGlFlag;
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) {
      cachedSoftwareGlFlag = true;
      return true;
    }
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    cachedSoftwareGlFlag = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    return cachedSoftwareGlFlag;
  } catch {
    cachedSoftwareGlFlag = true;
    return true;
  }
}

function disposeObjectTree(root: THREE.Object3D, protectedMaterials?: Set<THREE.Material>) {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    const mat = mesh.material;
    if (Array.isArray(mat)) {
      mat.forEach((m) => {
        if (!protectedMaterials?.has(m)) m.dispose();
      });
    } else if (mat && !protectedMaterials?.has(mat)) {
      mat.dispose();
    }
  });
}

function disposeMaterialLibrary(materials: MaterialLibrary) {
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

interface CachedExplorerModel {
  built: BuiltHomeModel;
  xrayGroup: THREE.Group;
  roofXrayGroup: THREE.Group;
}

function isDescendantOf(obj: THREE.Object3D, ancestor: THREE.Object3D): boolean {
  let cur: THREE.Object3D | null = obj;
  while (cur) {
    if (cur === ancestor) return true;
    cur = cur.parent;
  }
  return false;
}


function mergeStaticHouseMeshes(built: BuiltHomeModel) {
  built.rootGroup.position.set(0, 0, 0);
  built.roofGroup.position.set(0, 0, 0);
  built.solarGroup.position.set(0, 0, 0);
  built.frontWallGroup.position.set(0, 0, 0);
  built.rootGroup.updateMatrixWorld(true);

  interface MergeBucket {
    material: THREE.Material;
    renderOrder: number;
    meshes: THREE.Mesh[];
    geos: THREE.BufferGeometry[];
  }
  const buckets = new Map<string, MergeBucket>();

  built.rootGroup.traverse((child) => {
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
    if (
      isDescendantOf(mesh, built.roofGroup) ||
      isDescendantOf(mesh, built.solarGroup) ||
      isDescendantOf(mesh, built.frontWallGroup)
    ) {
      return;
    }
    let parent: THREE.Object3D | null = mesh.parent;
    while (parent && parent !== built.rootGroup) {
      if (!parent.visible) return;
      parent = parent.parent;
    }

    const cloned = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
    cloned.morphAttributes = {};
    cloned.applyMatrix4(mesh.matrixWorld);
    const attrKey = Object.keys(cloned.attributes)
      .sort()
      .map((k) => `${k}:${cloned.attributes[k].itemSize}`)
      .join(',');
    const key = `${mesh.material.uuid}|${mesh.renderOrder}|${attrKey}`;

    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = {
        material: mesh.material,
        renderOrder: mesh.renderOrder,
        meshes: [],
        geos: [],
      };
      buckets.set(key, bucket);
    }
    bucket.meshes.push(mesh);
    bucket.geos.push(cloned);
  });

  const mergedGroup = new THREE.Group();
  mergedGroup.name = 'ExplorerMergedStaticGroup';

  buckets.forEach((bucket) => {
    if (bucket.meshes.length < 2) {
      bucket.geos.forEach((g) => g.dispose());
      return;
    }
    const mergedGeo = mergeGeometries(bucket.geos, false);
    bucket.geos.forEach((g) => g.dispose());
    if (!mergedGeo) return;

    const mergedMesh = new THREE.Mesh(mergedGeo, bucket.material);
    mergedMesh.renderOrder = bucket.renderOrder;
    mergedGroup.add(mergedMesh);

    bucket.meshes.forEach((m) => {
      m.parent?.remove(m);
      m.geometry.dispose();
    });
  });

  if (mergedGroup.children.length > 0) {
    built.rootGroup.add(mergedGroup);
  }
}

// Pre-allocated scratch math for exact aerial Box3 camera fitting (zero per-frame heap churn)
const _aeBox = new THREE.Box3();
const _aeMeshBox = new THREE.Box3();
const _aeCenter = new THREE.Vector3();
const _aeSize = new THREE.Vector3();
const _aeCorner = new THREE.Vector3();
const _aeRel = new THREE.Vector3();
const _aeViewDir = new THREE.Vector3(0, 0.94, 0.34).normalize();
const _aeWorldUp = new THREE.Vector3(0, 1, 0);
const _aeRight = new THREE.Vector3().crossVectors(_aeWorldUp, _aeViewDir).normalize();
const _aeUp = new THREE.Vector3().crossVectors(_aeViewDir, _aeRight).normalize();

function computeAerialCameraFit(
  root: THREE.Object3D,
  camera: THREE.PerspectiveCamera,
  outCamPos: THREE.Vector3,
  outTarget: THREE.Vector3
) {
  _aeBox.makeEmpty();
  root.updateMatrixWorld(true);
  root.traverse((obj) => {
    if (!obj.visible) return;
    let parent: THREE.Object3D | null = obj.parent;
    while (parent) {
      if (!parent.visible) return;
      parent = parent.parent;
    }
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || !mesh.geometry) return;
    if (!mesh.geometry.boundingBox) {
      mesh.geometry.computeBoundingBox();
    }
    if (mesh.geometry.boundingBox && !mesh.geometry.boundingBox.isEmpty()) {
      _aeMeshBox.copy(mesh.geometry.boundingBox).applyMatrix4(mesh.matrixWorld);
      _aeBox.union(_aeMeshBox);
    }
  });

  if (_aeBox.isEmpty()) return;

  _aeBox.getCenter(_aeCenter);
  _aeBox.getSize(_aeSize);
  outTarget.set(_aeCenter.x, _aeBox.min.y + _aeSize.y * 0.42, _aeCenter.z);

  const halfFovY = THREE.MathUtils.degToRad(camera.fov * 0.5);
  const tanHalfFovY = Math.tan(halfFovY);
  const tanHalfFovX = tanHalfFovY * Math.max(camera.aspect, 0.4);

  // Maintain >=12% breathing room inside all 4 canvas edges so no corner or wall touches border
  const fillX = 0.76;
  const fillY = 0.76;

  const xs = [_aeBox.min.x, _aeBox.max.x];
  const ys = [_aeBox.min.y, _aeBox.max.y];
  const zs = [_aeBox.min.z, _aeBox.max.z];

  let requiredDist = Math.max(_aeSize.length() * 1.15, 6.0);
  for (let ix = 0; ix < 2; ix++) {
    for (let iy = 0; iy < 2; iy++) {
      for (let iz = 0; iz < 2; iz++) {
        _aeCorner.set(xs[ix], ys[iy], zs[iz]);
        _aeRel.subVectors(_aeCorner, outTarget);
        const rx = _aeRel.dot(_aeRight);
        const ry = _aeRel.dot(_aeUp);
        const rz = _aeRel.dot(_aeViewDir);
        const dX = rz + Math.abs(rx) / (tanHalfFovX * fillX);
        const dY = rz + Math.abs(ry) / (tanHalfFovY * fillY);
        if (dX > requiredDist) requiredDist = dX;
        if (dY > requiredDist) requiredDist = dY;
      }
    }
  }

  outCamPos.copy(outTarget).addScaledVector(_aeViewDir, requiredDist);
}

interface HouseElementExplorerWebGLProps {
  config: any;
  publicModels: any[];
  activeElementId: HouseElementId;
  onSelectElement: (id: HouseElementId) => void;
  selectedModelId: HomeModelId;
  onSelectModel: (id: HomeModelId) => void;
  onJumpToSection?: (sectionId: string) => void;
}

export const HouseElementExplorerWebGL: React.FC<HouseElementExplorerWebGLProps> = React.memo(({
  config,
  publicModels,
  onSelectElement,
  selectedModelId,
  onSelectModel,
  onJumpToSection,
}) => {

  const explorerModels = useMemo(() => {
    const list = publicModels && publicModels.length > 0 ? publicModels : BASE_MODELS;
    const expandableOrdered = DEFAULT_EXPLORER_MODEL_IDS
      .map((id) => list.find((m: any) => m.id === id))
      .filter(Boolean);
    const resolved = expandableOrdered.length > 0 ? expandableOrdered : list.slice(0, 4);
    return resolved.map((m: any) => ({
      ...m,
      id: m.id as HomeModelId,
      label: formatExplorerModelLabel(m),
    }));
  }, [publicModels]);

  const [selectedBedrooms, setSelectedBedrooms] = useState<1 | 2 | 3 | 4>(2);
  const [selectedFloorPlanByBeds, setSelectedFloorPlanByBeds] = useState<
    Record<1 | 2 | 3 | 4, FloorPlanId>
  >({
    1: '1-bed-studio-suite',
    2: '2-bed-1-bath',
    3: '3-bed-split-1-bath',
    4: '4-bed-quad-suite',
  });
  const [includeBedSuite, setIncludeBedSuite] = useState<boolean>(true);
  const [includeBathPod, setIncludeBathPod] = useState<boolean>(true);
  const [includeKitchenette, setIncludeKitchenette] = useState<boolean>(true);
  const [webglReady, setWebglReady] = useState<boolean>(true);
  const [canBuildModel, setCanBuildModel] = useState<boolean>(false);
  const [isModelReady, setIsModelReady] = useState<boolean>(false);

  const is10ftSelected = selectedModelId === 'expandable-10ft';
  const activeBedrooms: 1 | 2 | 3 | 4 = is10ftSelected ? 1 : selectedBedrooms;
  const activeFloorPlanId: FloorPlanId = is10ftSelected
    ? '10ft-1bed'
    : selectedFloorPlanByBeds[activeBedrooms] || '2-bed-1-bath';

  const activeFloorPlanSpec = useMemo(() => {
    const plans =
      config?.floorPlanOptions && config.floorPlanOptions.length > 0
        ? config.floorPlanOptions
        : FLOOR_PLAN_OPTIONS;
    return (
      plans.find((p: any) => p.id === activeFloorPlanId) ||
      FLOOR_PLAN_OPTIONS.find((p) => p.id === activeFloorPlanId) ||
      FLOOR_PLAN_OPTIONS[1]
    );
  }, [config?.floorPlanOptions, activeFloorPlanId]);

  const availablePlansForBedCount = useMemo(() => {
    if (is10ftSelected) {
      return FLOOR_PLAN_OPTIONS.filter((p) => p.id === '10ft-1bed');
    }
    const plans =
      config?.floorPlanOptions && config.floorPlanOptions.length > 0
        ? config.floorPlanOptions
        : FLOOR_PLAN_OPTIONS;
    return plans.filter(
      (p: any) => p.id !== '10ft-1bed' && Number(p.bedrooms) === activeBedrooms
    );
  }, [is10ftSelected, config?.floorPlanOptions, activeBedrooms]);

  const activeModelSpec = useMemo(() => {
    return (
      (config?.models || []).find((m: any) => m.id === selectedModelId) ||
      BASE_MODELS.find((m) => m.id === selectedModelId) ||
      BASE_MODELS[1]
    );
  }, [config?.models, selectedModelId]);

  const effectiveKitchenette =
    !is10ftSelected && activeFloorPlanId === '4-bed-quad-suite' && selectedModelId !== 'expandable-40ft'
      ? false
      : includeKitchenette;

  const stableModelKey = useMemo(() => {
    const dims = activeModelSpec?.dimensions;
    return `${selectedModelId || 'expandable-20ft'}|${dims?.lengthFt || 0}x${dims?.widthFt || 0}x${dims?.heightFt || 0}|${activeModelSpec?.series || ''}|${activeFloorPlanId}|${includeBedSuite ? 1 : 0}|${includeBathPod ? 1 : 0}|${effectiveKitchenette ? 1 : 0}`;
  }, [
    selectedModelId,
    activeModelSpec,
    activeFloorPlanId,
    includeBedSuite,
    includeBathPod,
    effectiveKitchenette,
  ]);

  const modelState: CustomizationState = useMemo(
    () => ({
      modelId: selectedModelId || 'expandable-20ft',
      wallCladding: 'fluoro-white',
      floorPlan: activeFloorPlanId,
      bedroomLayout: `${activeBedrooms}-bedroom` as CustomizationState['bedroomLayout'],
      glazing: 'broken-bridge-sliding-door',
      windowStyle: 'sliding-window',
      interiorDoor: 'room-solid-flush-oak',
      bathroomDoor: 'bath-wpc-waterproof-white',
      lightingPackage: 'architectural-halo',
      electricalTier: 'standard-100a',
      flooring: 'spc-nordic-oak',
      roofOption: 'standard-parapet',
      cabinetry: 'matte-black',
      hasKitchenetteModule: effectiveKitchenette,
      hasLuxuryBathPod: includeBathPod,
      hasLuxuryBedSuite: includeBedSuite,
      hasLivingSofa: true,
      hasHvacMiniSplit: true,
      hasSolarBattery3kw: false,
      hasExteriorPergolaDeck: false,
      hasPatioDeck: false,
      isFoldedTransportMode: false,
    }),
    [
      selectedModelId,
      activeFloorPlanId,
      activeBedrooms,
      effectiveKitchenette,
      includeBathPod,
      includeBedSuite,
    ]
  );

  // Refs for persistent Three.js context & coalesced demand rendering
  const containerRef = useRef<HTMLDivElement>(null);
  const mountRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const builtHomeRef = useRef<BuiltHomeModel | null>(null);
  const xrayGroupRef = useRef<THREE.Group | null>(null);
  const roofXrayGroupRef = useRef<THREE.Group | null>(null);
  const materialsCacheRef = useRef<MaterialLibrary | null>(null);
  const sharedMaterialsSetRef = useRef<Set<THREE.Material>>(new Set());
  const edgeMaterialRef = useRef<THREE.LineBasicMaterial | null>(null);
  const modelCacheRef = useRef<Map<string, CachedExplorerModel>>(new Map());
  const shadowDirtyRef = useRef<boolean>(true);
  const compiledOnceRef = useRef<boolean>(false);
  const showRoofRef = useRef<boolean>(false);
  const xrayEnabledRef = useRef<boolean>(false);
  const requestRenderRef = useRef<() => void>(() => {});
  const isSoftwareGlRef = useRef<boolean>(false);
  const modelStateRef = useRef<CustomizationState>(modelState);
  modelStateRef.current = modelState;
  const activeModelSpecRef = useRef<any>(activeModelSpec);
  activeModelSpecRef.current = activeModelSpec;

  // Ensure selectedModelId stays synced with visible explorer models
  useEffect(() => {
    if (explorerModels.length > 0 && !explorerModels.some((m) => m.id === selectedModelId)) {
      onSelectModel(explorerModels[0].id);
    }
  }, [explorerModels, selectedModelId, onSelectModel]);

  // Aerial overhead assembly targets (roof off, walls flush, top-down floorplan angle)
  const targetsRef = useRef({
    roofY: 0,
    solarY: 0,
    wallZ: 0,
    camPos: new THREE.Vector3(0, 10.1, 1.42),
    lookAt: new THREE.Vector3(0, 0.65, 0),
    camGliding: false,
  });
  const currentRef = useRef({
    roofY: 0,
    solarY: 0,
    wallZ: 0,
  });

  // Sync selected model -> trigger immediate aerial fit on current built root
  useEffect(() => {
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    const built = builtHomeRef.current;
    if (!camera || !controls || !built) return;
    computeAerialCameraFit(
      built.rootGroup,
      camera,
      targetsRef.current.camPos,
      targetsRef.current.lookAt
    );
    camera.position.copy(targetsRef.current.camPos);
    controls.target.copy(targetsRef.current.lookAt);
    targetsRef.current.camGliding = false;
    controls.update();
    requestRenderRef.current();
  }, [selectedModelId]);

  const [shouldInitWebGL, setShouldInitWebGL] = useState<boolean>(false);

  // Only initialize this WebGL context when the section approaches the viewport
  useEffect(() => {
    const container = containerRef.current;
    if (!container || shouldInitWebGL) return;
    const rect = container.getBoundingClientRect();
    if (rect.top < window.innerHeight + 450) {
      setShouldInitWebGL(true);
      setCanBuildModel(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setShouldInitWebGL(true);
          setCanBuildModel(true);
          io.disconnect();
        }
      },
      { rootMargin: '450px 0px', threshold: 0.01 }
    );
    io.observe(container);
    return () => io.disconnect();
  }, [shouldInitWebGL]);

  // Initialize Three.js WebGL stage once when near viewport
  useEffect(() => {
    if (!shouldInitWebGL) return;
    const container = containerRef.current;
    const mountEl = mountRef.current;
    if (!container || !mountEl) return;

    const isSoftwareGl = detectSoftwareWebGL();
    isSoftwareGlRef.current = isSoftwareGl;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        alpha: true,
      });
    } catch {
      setWebglReady(false);
      return;
    }

    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setClearColor(0x000000, 0);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 1.5));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = false;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'none';
    mountEl.innerHTML = '';
    mountEl.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.8, 90);
    camera.position.set(0, 12.5, 3.2);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.22;
    controls.rotateSpeed = 1.35;
    controls.panSpeed = 1.25;
    controls.enableRotate = true;
    controls.enablePan = true;
    controls.screenSpacePanning = true;
    controls.enableZoom = false; // Keep vertical page scroll frictionless
    controls.minDistance = 4.5;
    controls.maxDistance = 32;
    controls.minPolarAngle = 0.08;
    controls.maxPolarAngle = Math.PI / 2 - 0.04;
    controls.target.set(0, 0.65, 0);
    controls.update();
    controlsRef.current = controls;

    // Clean balanced studio lighting rig for floating transparent 3D model
    const hemi = new THREE.HemisphereLight(0xe2e8f0, 0x1e293b, 0.95);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff7ed, 2.2);
    keyLight.position.set(10, 14, 9);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xf97316, 0.75);
    rimLight.position.set(-10, 6, -8);
    scene.add(rimLight);

    // Coalesced On-Demand Render Loop gated by IntersectionObserver
    let isDisposed = false;
    let isInView = false;
    let isDragging = false;
    let rafPending = false;
    let timerId = 0;
    let lastTime = performance.now();

    function scheduleTick() {
      if (isDisposed || !isInView || rafPending) return;
      rafPending = true;
      if (isSoftwareGl) {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        if (!gl || typeof gl.fenceSync !== 'function') {
          timerId = window.setTimeout(tick, isDragging ? 0 : 16);
        } else {
          const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
          gl.flush();
          const poll = () => {
            if (isDisposed || !isInView) {
              if (sync) gl.deleteSync(sync);
              rafPending = false;
              return;
            }
            const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
            if (state === gl.UNSIGNALED) {
              timerId = window.setTimeout(poll, 4);
            } else {
              if (sync) gl.deleteSync(sync);
              timerId = window.setTimeout(tick, isDragging ? 0 : 16);
            }
          };
          timerId = window.setTimeout(poll, 2);
        }
      } else {
        timerId = requestAnimationFrame(tick);
      }
    }

    const requestRender = () => {
      if (isDisposed) return;
      lastTime = performance.now();
      scheduleTick();
    };
    requestRenderRef.current = requestRender;

    const tick = () => {
      rafPending = false;
      if (isDisposed || !isInView) return;

      const now = performance.now();
      const delta = Math.min((now - lastTime) / 1000, 0.1);
      lastTime = now;

      let needsMoreFrames = false;
      let assemblyMoved = false;
      const t = targetsRef.current;
      const c = currentRef.current;

      // Damped exploded displacement
      if (Math.abs(c.roofY - t.roofY) > 0.003) {
        c.roofY = THREE.MathUtils.damp(c.roofY, t.roofY, 8, delta);
        needsMoreFrames = true;
        assemblyMoved = true;
      } else {
        c.roofY = t.roofY;
      }
      if (Math.abs(c.solarY - t.solarY) > 0.003) {
        c.solarY = THREE.MathUtils.damp(c.solarY, t.solarY, 8, delta);
        needsMoreFrames = true;
        assemblyMoved = true;
      } else {
        c.solarY = t.solarY;
      }
      if (Math.abs(c.wallZ - t.wallZ) > 0.003) {
        c.wallZ = THREE.MathUtils.damp(c.wallZ, t.wallZ, 8, delta);
        needsMoreFrames = true;
        assemblyMoved = true;
      } else {
        c.wallZ = t.wallZ;
      }

      if (builtHomeRef.current) {
        builtHomeRef.current.roofGroup.position.y = c.roofY;
        builtHomeRef.current.solarGroup.position.y = Math.max(0, c.solarY - c.roofY * 0.35);
        builtHomeRef.current.frontWallGroup.position.z = c.wallZ;
      }
      if (roofXrayGroupRef.current) {
        roofXrayGroupRef.current.position.y = c.roofY;
      }

      if (t.camGliding) {
        const alpha = 1 - Math.exp(-7 * delta);
        camera.position.lerp(t.camPos, alpha);
        controls.target.lerp(t.lookAt, alpha);
        if (
          camera.position.distanceTo(t.camPos) < 0.03 &&
          controls.target.distanceTo(t.lookAt) < 0.03
        ) {
          camera.position.copy(t.camPos);
          controls.target.copy(t.lookAt);
          t.camGliding = false;
        } else {
          needsMoreFrames = true;
        }
      }

      if (controls.update()) {
        needsMoreFrames = true;
      }

      if (renderer.shadowMap.enabled && (shadowDirtyRef.current || assemblyMoved)) {
        renderer.shadowMap.needsUpdate = true;
        shadowDirtyRef.current = false;
      }

      renderer.render(scene, camera);

      if (needsMoreFrames) {
        scheduleTick();
      }
    };

    const handleControlStart = () => {
      isDragging = true;
      targetsRef.current.camGliding = false;
      requestRender();
    };
    const handleControlEnd = () => {
      isDragging = false;
      requestRender();
    };
    const handleControlChange = () => {
      requestRender();
    };
    controls.addEventListener('start', handleControlStart);
    controls.addEventListener('end', handleControlEnd);
    controls.addEventListener('change', handleControlChange);

    const resizeObserver = new ResizeObserver(() => {
      if (!container || !rendererRef.current || !cameraRef.current) return;
      const w = Math.max(container.clientWidth, 1);
      const h = Math.max(container.clientHeight, 1);
      cameraRef.current.aspect = w / h;
      cameraRef.current.updateProjectionMatrix();
      rendererRef.current.setSize(w, h);
      if (builtHomeRef.current && controlsRef.current) {
        computeAerialCameraFit(
          builtHomeRef.current.rootGroup,
          cameraRef.current,
          targetsRef.current.camPos,
          targetsRef.current.lookAt
        );
        cameraRef.current.position.copy(targetsRef.current.camPos);
        controlsRef.current.target.copy(targetsRef.current.lookAt);
        targetsRef.current.camGliding = false;
        controlsRef.current.update();
      }
      requestRender();
    });
    resizeObserver.observe(container);

    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        const visible = entries.some((e) => e.isIntersecting);
        isInView = visible;
        if (visible) {
          setCanBuildModel(true);
          requestRender();
        } else {
          rafPending = false;
          cancelAnimationFrame(timerId);
          clearTimeout(timerId);
        }
      },
      { rootMargin: '450px 0px', threshold: 0.01 }
    );
    intersectionObserver.observe(container);

    return () => {
      isDisposed = true;
      rafPending = false;
      cancelAnimationFrame(timerId);
      clearTimeout(timerId);
      intersectionObserver.disconnect();
      resizeObserver.disconnect();
      controls.removeEventListener('start', handleControlStart);
      controls.removeEventListener('end', handleControlEnd);
      controls.removeEventListener('change', handleControlChange);
      controls.dispose();

      // Dispose all cached models cleanly
      if (builtHomeRef.current) {
        scene.remove(builtHomeRef.current.rootGroup);
        builtHomeRef.current = null;
      }
      modelCacheRef.current.forEach((cached) => {
        disposeObjectTree(cached.built.rootGroup, sharedMaterialsSetRef.current);
      });
      modelCacheRef.current.clear();

      if (materialsCacheRef.current) {
        disposeMaterialLibrary(materialsCacheRef.current);
        materialsCacheRef.current = null;
      }
      sharedMaterialsSetRef.current.clear();

      if (edgeMaterialRef.current) {
        edgeMaterialRef.current.dispose();
        edgeMaterialRef.current = null;
      }

      xrayGroupRef.current = null;
      roofXrayGroupRef.current = null;
      envTarget.dispose();
      renderer.dispose();
      sceneRef.current = null;
      cameraRef.current = null;
      rendererRef.current = null;
      controlsRef.current = null;
    };
  }, [shouldInitWebGL]);

  // Build or swap cached 3D assembly cleanly with shared materials & pre-warmed shaders
  useEffect(() => {
    if (!canBuildModel) return;
    const scene = sceneRef.current;
    const renderer = rendererRef.current;
    const camera = cameraRef.current;
    if (!scene || !renderer || !camera) return;

    if (builtHomeRef.current) {
      scene.remove(builtHomeRef.current.rootGroup);
      builtHomeRef.current = null;
      xrayGroupRef.current = null;
      roofXrayGroupRef.current = null;
    }

    let entry = modelCacheRef.current.get(stableModelKey);

    if (!entry) {
      const currentState = modelStateRef.current;
      const currentSpec = activeModelSpecRef.current;
      // Build and optimize shared MaterialLibrary ONCE per mount
      if (!materialsCacheRef.current) {
        const mats = createMaterialLibrary(currentState, 'night-ambient');
        // Disable expensive dual-pass refraction transmission while keeping crisp reflective glass
        mats.glassMaterial.transmission = 0;
        mats.glassMaterial.thickness = 0;
        mats.glassMaterial.opacity = 0.36;
        mats.glassMaterial.transparent = true;
        mats.glassMaterial.roughness = 0.05;
        mats.glassMaterial.clearcoat = 0.65;
        mats.glassMaterial.needsUpdate = true;

        materialsCacheRef.current = mats;
        const matSet = new Set<THREE.Material>();
        Object.values(mats).forEach((m) => {
          if (m && typeof (m as THREE.Material).dispose === 'function') {
            matSet.add(m as THREE.Material);
          }
        });
        sharedMaterialsSetRef.current = matSet;
      }

      if (!edgeMaterialRef.current) {
        edgeMaterialRef.current = new THREE.LineBasicMaterial({
          color: '#fb923c',
          transparent: true,
          opacity: 0.45,
        });
      }

      const built = buildHomeModel(
        currentState,
        materialsCacheRef.current,
        'night-ambient',
        currentSpec
      );

      // Keep exactly 1 normalized warm interior PointLight across all models so WebGL shader
      // light counts stay invariant and compile once instead of recompiling per model
      if (built.interiorLights.length > 0) {
        const primaryLight = built.interiorLights[0];
        primaryLight.position.set(0, 2.05, 0);
        primaryLight.intensity = 3.0;
        primaryLight.distance = 14;
        primaryLight.decay = 1.1;
        for (let i = 1; i < built.interiorLights.length; i++) {
          const extra = built.interiorLights[i];
          extra.parent?.remove(extra);
          extra.dispose();
        }
        built.interiorLights.splice(1);
      }

      // Interior furniture/props don't need expensive directional shadow casting
      built.interiorGroup.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          child.castShadow = false;
        }
      });

      // Merge static architectural meshes by material/attributes so rotating/orbiting uses ~20 draw calls instead of 200+
      mergeStaticHouseMeshes(built);

      const xrayGroup = new THREE.Group();
      const roofXrayGroup = new THREE.Group();
      built.rootGroup.add(xrayGroup, roofXrayGroup);
      built.rootGroup.position.y = 0.02;

      entry = { built, xrayGroup, roofXrayGroup };
      if (modelCacheRef.current.size >= 10) {
        const oldestKey = modelCacheRef.current.keys().next().value;
        if (oldestKey && oldestKey !== stableModelKey) {
          const oldest = modelCacheRef.current.get(oldestKey);
          if (oldest) {
            disposeObjectTree(oldest.built.rootGroup, sharedMaterialsSetRef.current);
          }
          modelCacheRef.current.delete(oldestKey);
        }
      }
      modelCacheRef.current.set(stableModelKey, entry);
    }

    const { built, xrayGroup, roofXrayGroup } = entry;
    built.roofGroup.position.y = currentRef.current.roofY;
    built.roofGroup.visible = showRoofRef.current;
    built.solarGroup.position.y = Math.max(
      0,
      currentRef.current.solarY - currentRef.current.roofY * 0.35
    );
    built.frontWallGroup.position.z = currentRef.current.wallZ;

    xrayGroup.visible = xrayEnabledRef.current;
    roofXrayGroup.visible = xrayEnabledRef.current && showRoofRef.current;
    roofXrayGroup.position.y = currentRef.current.roofY;

    builtHomeRef.current = built;
    xrayGroupRef.current = xrayGroup;
    roofXrayGroupRef.current = roofXrayGroup;
    scene.add(built.rootGroup);
    shadowDirtyRef.current = true;

    // Sync live viewport aspect ratio & fit aerial camera around the active visible model
    const cw = Math.max(containerRef.current?.clientWidth || 1, 1);
    const ch = Math.max(containerRef.current?.clientHeight || 1, 1);
    if (Math.abs(camera.aspect - cw / ch) > 0.001) {
      camera.aspect = cw / ch;
      camera.updateProjectionMatrix();
      renderer.setSize(cw, ch);
    }
    computeAerialCameraFit(
      built.rootGroup,
      camera,
      targetsRef.current.camPos,
      targetsRef.current.lookAt
    );
    camera.position.copy(targetsRef.current.camPos);
    if (controlsRef.current) {
      controlsRef.current.target.copy(targetsRef.current.lookAt);
      controlsRef.current.update();
    }
    targetsRef.current.camGliding = false;

    // Pre-compile WebGL shaders & upload initial frame so scrolling into view is instantaneous
    if (!isSoftwareGlRef.current && !compiledOnceRef.current) {
      compiledOnceRef.current = true;
      renderer.compile(scene, camera);
      if (renderer.shadowMap.enabled) {
        renderer.shadowMap.needsUpdate = true;
        shadowDirtyRef.current = false;
      }
      renderer.render(scene, camera);
    }

    setIsModelReady(true);
    requestRenderRef.current();
  }, [shouldInitWebGL, canBuildModel, stableModelKey]);

  const handleSelectBedroomCount = useCallback(
    (beds: 1 | 2 | 3 | 4) => {
      if (selectedModelId === 'expandable-10ft' && beds > 1) {
        onSelectModel('expandable-20ft');
      }
      setSelectedBedrooms(beds);
      onSelectElement('interior-core');
    },
    [selectedModelId, onSelectModel, onSelectElement]
  );

  const handleSelectFloorPlan = useCallback(
    (beds: 1 | 2 | 3 | 4, planId: FloorPlanId) => {
      setSelectedFloorPlanByBeds((prev) => ({
        ...prev,
        [beds]: planId,
      }));
      onSelectElement('interior-core');
    },
    [onSelectElement]
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
      {/* Left: Floating Transparent 3D Aerial Floorplan Viewport */}
      <div className="lg:col-span-7 flex flex-col">
        {/* 3D Viewport Area (Transparent Background, Mouse Drag Rotate/Pan) */}
        <div
          ref={containerRef}
          className="relative w-full flex-1 min-h-[420px] sm:min-h-[480px] lg:min-h-[540px] select-none cursor-grab active:cursor-grabbing"
        >
          <div
            ref={mountRef}
            className={`absolute inset-0 w-full h-full transition-opacity duration-200 ${
              isModelReady || !webglReady ? 'opacity-100' : 'opacity-0'
            }`}
            aria-label="Aerial 3D Floorplan Viewer"
          />

          {!webglReady && (
            <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center text-slate-300">
              <Box className="w-10 h-10 text-orange-500 mb-3" />
              <p className="text-sm font-bold text-white">Aerial Floorplan Preview</p>
              <p className="text-xs text-slate-400 mt-1 max-w-sm">
                Select a house size and bed layout on the right to inspect the aerial floorplan and bedroom allocation.
              </p>
            </div>
          )}

          {/* Minimal Corner Legend */}
          <div className="pointer-events-none absolute top-2 left-2 text-[11px] font-mono text-slate-400">
            AERIAL VIEW · {activeModelSpec?.dimensions?.lengthFt || 21}′×{activeModelSpec?.dimensions?.widthFt || 19.4}′ · {activeBedrooms} BED
          </div>
          <div className="pointer-events-none absolute top-2 right-2 text-[11px] font-mono text-slate-400">
            Drag to rotate · Right-drag to move
          </div>
        </div>
      </div>

      {/* Right: 4 Size Selector Buttons + Live Bed Space Configurator */}
      <div className="lg:col-span-5 flex flex-col justify-between gap-4">
        {/* 4 House Size Buttons (10FT, 20FT, 30FT, 40FT) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2.5">
          {explorerModels.slice(0, 4).map((m: any) => {
            const isSelected = m.id === selectedModelId;
            const sizeTag = m.id.includes('10ft')
              ? '10FT'
              : m.id.includes('20ft')
              ? '20FT'
              : m.id.includes('30ft')
              ? '30FT'
              : m.id.includes('40ft')
              ? '40FT'
              : m.label;
            const bedCapacityLabel = m.id.includes('10ft')
              ? 'Fixed 1 Bed'
              : '1–4 Beds Custom';
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => onSelectModel(m.id)}
                className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer flex items-center gap-3.5 ${
                  isSelected
                    ? 'bg-slate-800/95 border-orange-500 shadow-lg ring-1 ring-orange-500/40'
                    : 'bg-slate-900/70 border-slate-800 hover:border-slate-700 hover:bg-slate-800/60'
                }`}
              >
                <span
                  className={`w-12 h-10 rounded-xl flex items-center justify-center text-xs font-black font-mono shrink-0 ${
                    isSelected
                      ? 'bg-orange-600 text-white'
                      : 'bg-slate-800 text-orange-400'
                  }`}
                >
                  {sizeTag}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-extrabold text-white truncate">
                      {m.name || m.label}
                    </h3>
                    {isSelected && (
                      <span className="w-2 h-2 rounded-full bg-orange-500 shrink-0" />
                    )}
                  </div>
                  <p className="text-xs text-slate-400 mt-0.5 truncate">
                    {m.sqft} sq ft ({m.areaM2} m²) · {m.dimensions?.lengthFt}′ × {m.dimensions?.widthFt}′ ·{' '}
                    <span className="text-slate-300 font-semibold">{bedCapacityLabel}</span>
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Bed Space Configurator */}
        <div className="p-5 rounded-3xl bg-slate-950/80 border border-slate-800 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="inline-flex items-center gap-2 text-xs font-bold text-orange-400">
              <BedDouble className="w-4 h-4" />
              <span>Bed Space Configurator</span>
            </div>
            <span className="text-[11px] font-mono text-slate-300 bg-slate-900 px-2.5 py-0.5 rounded-lg border border-slate-800">
              {is10ftSelected ? '1 Bed Fixed Suite' : `${activeBedrooms} Bedroom${activeBedrooms > 1 ? 's' : ''}`}
            </span>
          </div>

          {/* Bedroom Count Selector (1-4 Beds) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-slate-400 font-semibold">Select Bedroom Capacity</span>
              <span className="font-mono text-slate-300">
                {activeModelSpec?.dimensions?.lengthFt}′ × {activeModelSpec?.dimensions?.widthFt}′
              </span>
            </div>
            <div className="grid grid-cols-4 gap-2">
              {([1, 2, 3, 4] as const).map((beds) => {
                const isActive = activeBedrooms === beds;
                const isMultiDisabledOn10ft = is10ftSelected && beds > 1;
                return (
                  <button
                    key={beds}
                    type="button"
                    onClick={() => handleSelectBedroomCount(beds)}
                    title={
                      isMultiDisabledOn10ft
                        ? `Switch to 20FT+ for ${beds} bedrooms`
                        : `${beds} Bedroom layout`
                    }
                    className={`py-2 px-2 rounded-xl text-xs font-extrabold border transition-all cursor-pointer ${
                      isActive
                        ? 'bg-orange-600 border-orange-500 text-white shadow-sm'
                        : isMultiDisabledOn10ft
                        ? 'bg-slate-900/40 border-slate-800/70 text-slate-500 hover:border-slate-700 hover:text-slate-300'
                        : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-600 hover:text-white'
                    }`}
                  >
                    {beds} Bed{beds > 1 ? 's' : ''}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Floor Plan Variants for Selected Bedroom Count */}
          {availablePlansForBedCount.length > 1 && (
            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold text-slate-400">
                Bed &amp; Living Layout Style
              </div>
              <div className="grid grid-cols-2 gap-2">
                {availablePlansForBedCount.map((plan: any) => {
                  const isPlanActive = plan.id === activeFloorPlanId;
                  return (
                    <button
                      key={plan.id}
                      type="button"
                      onClick={() => handleSelectFloorPlan(activeBedrooms, plan.id)}
                      className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                        isPlanActive
                          ? 'bg-slate-800 border-orange-500 text-white'
                          : 'bg-slate-900/70 border-slate-800 text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      <div className="text-xs font-extrabold truncate">
                        {plan.badge || plan.name}
                      </div>
                      <div className="text-[10px] text-slate-400 truncate mt-0.5">
                        {plan.tagline}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Interior Bed & Core Furnishings Toggles */}
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => setIncludeBedSuite((v) => !v)}
              className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                includeBedSuite
                  ? 'bg-slate-800/90 border-orange-500/70 text-white'
                  : 'bg-slate-900/60 border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Bed Suites
              </div>
              <div className="text-xs font-black font-mono mt-0.5 text-white">
                {includeBedSuite ? `${activeBedrooms} Included` : 'Empty Shell'}
              </div>
            </button>

            <button
              type="button"
              onClick={() => setIncludeBathPod((v) => !v)}
              className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                includeBathPod
                  ? 'bg-slate-800/90 border-orange-500/70 text-white'
                  : 'bg-slate-900/60 border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Bath Pod
              </div>
              <div className="text-xs font-black font-mono mt-0.5 text-white">
                {includeBathPod ? '1 Full Bath' : 'Omitted'}
              </div>
            </button>

            <button
              type="button"
              onClick={() => setIncludeKitchenette((v) => !v)}
              className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                effectiveKitchenette
                  ? 'bg-slate-800/90 border-orange-500/70 text-white'
                  : 'bg-slate-900/60 border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Kitchen
              </div>
              <div className="text-xs font-black font-mono mt-0.5 text-white">
                {effectiveKitchenette ? 'Galley Set' : 'Open Bay'}
              </div>
            </button>
          </div>

          <p className="text-[11px] text-slate-400 leading-relaxed line-clamp-2">
            {activeFloorPlanSpec?.description}
          </p>

          <div className="pt-2 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2.5">
            <button
              type="button"
              onClick={() =>
                onJumpToSection
                  ? onJumpToSection('estimator')
                  : document.getElementById('estimator')?.scrollIntoView({ behavior: 'smooth' })
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-bold text-slate-200 transition-colors cursor-pointer"
            >
              <span>Estimate Build Cost</span>
              <ArrowDown className="w-3.5 h-3.5 text-orange-400" />
            </button>

            <Link
              to={`/configurator?model=${encodeURIComponent(selectedModelId)}&bedrooms=${activeBedrooms}&bath=${includeBathPod ? '1' : '0'}&kitchen=${effectiveKitchenette ? '1' : '0'}`}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-extrabold transition-colors"
            >
              <span>Customize {activeBedrooms}-Bed Layout</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
});
