import * as THREE from 'three';
import { CustomizationState, ModelSpecification } from '../types';
import { createMaterialLibrary, MaterialLibrary } from '../components/3d/materials';
import { buildHomeModel } from '../components/3d/modelBuilder';

const STUDIO_BG_HEX = '#f4f6fa';
const RENDER_WIDTH_HW = 540;
const RENDER_HEIGHT_HW = 338;
const RENDER_WIDTH_SW = 420;
const RENDER_HEIGHT_SW = 262;
const SESSION_CACHE_PREFIX = '10apples_model_snap_v2_';

// Scratch math vectors/boxes (zero per-model heap churn)
const _corner = new THREE.Vector3();
const _rel = new THREE.Vector3();
const _camRight = new THREE.Vector3();
const _camUp = new THREE.Vector3();
const _viewDir = new THREE.Vector3();
const _target = new THREE.Vector3();
const _worldUp = new THREE.Vector3(0, 1, 0);
const _meshBox = new THREE.Box3();
const _modelBox = new THREE.Box3();
const _boxCenter = new THREE.Vector3();
const _boxSize = new THREE.Vector3();

const snapshotCache = new Map<string, string>();
const inflightMap = new Map<string, Promise<string | null>>();

interface QueueJob {
  cacheKey: string;
  modelSpec: ModelSpecification;
  resolve: (dataUrl: string | null) => void;
}

const jobQueue: QueueJob[] = [];
let isProcessingQueue = false;
let cachedSoftwareGl: boolean | null = null;

function isSoftwareRendererContext(gl: WebGLRenderingContext | WebGL2RenderingContext | null): boolean {
  if (cachedSoftwareGl !== null) return cachedSoftwareGl;
  if (!gl) {
    cachedSoftwareGl = true;
    return true;
  }
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    cachedSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    return cachedSoftwareGl;
  } catch {
    cachedSoftwareGl = true;
    return true;
  }
}

function readSessionCache(cacheKey: string): string | undefined {
  try {
    const stored = window.sessionStorage.getItem(`${SESSION_CACHE_PREFIX}${cacheKey}`);
    if (stored && stored.startsWith('data:image/')) {
      return stored;
    }
  } catch {
    // Ignore storage access errors
  }
  return undefined;
}

function writeSessionCache(cacheKey: string, dataUrl: string): void {
  try {
    window.sessionStorage.setItem(`${SESSION_CACHE_PREFIX}${cacheKey}`, dataUrl);
  } catch {
    // Ignore quota / privacy mode errors
  }
}

export function getModelSnapshotKey(
  model: Pick<ModelSpecification, 'id' | 'series' | 'dimensions'>
): string {
  const dims = model.dimensions;
  return `${model.id}|${model.series || ''}|${dims?.lengthFt || 0}x${dims?.widthFt || 0}x${dims?.heightFt || 0}`;
}

export function getCachedModelSnapshot(
  model: Pick<ModelSpecification, 'id' | 'series' | 'dimensions'>
): string | undefined {
  const key = getModelSnapshotKey(model);
  const mem = snapshotCache.get(key);
  if (mem) return mem;
  const session = readSessionCache(key);
  if (session) {
    snapshotCache.set(key, session);
    return session;
  }
  return undefined;
}

function buildCanonicalModelState(modelId: string): CustomizationState {
  const isContainer = modelId.includes('shipping-container');
  return {
    modelId,
    wallCladding: isContainer ? 'brand-10apples-lime' : 'fluoro-white',
    interiorWall: 'bamboo-charcoal-offwhite',
    floorPlan: isContainer ? 'container-base-shell' : modelId === 'expandable-10ft' ? '10ft-1bed' : '2-bed-1-bath',
    bedroomLayout: isContainer ? 'base-shell' : '2-bedroom',
    glazing: 'broken-bridge-sliding-door',
    windowStyle: 'sliding-window',
    interiorDoor: 'room-solid-flush-oak',
    bathroomDoor: 'bath-wpc-waterproof-white',
    lightingPackage: 'standard-recessed',
    electricalTier: 'standard-100a',
    flooring: 'spc-nordic-oak',
    roofOption: 'standard-parapet',
    cabinetry: 'matte-black',
    hasKitchenetteModule: true,
    hasLuxuryBathPod: true,
    hasLuxuryBedSuite: false,
    hasLivingSofa: false,
    hasRelaxationChair: false,
    hasCurtains: false,
    curtainStyle: 'sheer-linen-curtain',
    venetianBlindColor: 'natural-oak',
    hasHvacMiniSplit: false,
    hasAirConditionerUnit: false,
    hasSolarBattery3kw: false,
    hasSolarBattery6kw: false,
    hasSolarBattery10kw: false,
    hasExteriorPergolaDeck: false,
    hasPatioDeck: false,
    hasBioDigester: false,
    hasSmartDoorLock: false,
    hasElectricBlinds: false,
    hasSatelliteInternet: false,
    hasWardrobe: false,
    hasTvConsole: false,
    isFoldedTransportMode: false,
  };
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(128, 128, 18, 128, 128, 124);
    grad.addColorStop(0, 'rgba(15, 23, 42, 0.24)');
    grad.addColorStop(0.55, 'rgba(15, 23, 42, 0.11)');
    grad.addColorStop(0.84, 'rgba(15, 23, 42, 0.03)');
    grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function computeVisibleBoundingBox(root: THREE.Object3D, outBox: THREE.Box3): THREE.Box3 {
  outBox.makeEmpty();
  root.updateMatrixWorld(true);
  root.traverse((obj) => {
    if (!obj.visible) return;
    let p: THREE.Object3D | null = obj.parent;
    while (p) {
      if (!p.visible) return;
      p = p.parent;
    }
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || !mesh.geometry) return;
    if (!mesh.geometry.boundingBox) {
      mesh.geometry.computeBoundingBox();
    }
    if (mesh.geometry.boundingBox && !mesh.geometry.boundingBox.isEmpty()) {
      _meshBox.copy(mesh.geometry.boundingBox).applyMatrix4(mesh.matrixWorld);
      outBox.union(_meshBox);
    }
  });
  return outBox;
}

function frameStudioCamera(
  camera: THREE.PerspectiveCamera,
  box: THREE.Box3,
  azimuthDeg: number,
  elevationDeg: number
) {
  box.getCenter(_boxCenter);
  box.getSize(_boxSize);

  _target.set(_boxCenter.x, box.min.y + _boxSize.y * 0.48, _boxCenter.z);

  const azRad = THREE.MathUtils.degToRad(azimuthDeg);
  const elRad = THREE.MathUtils.degToRad(elevationDeg);
  const cosEl = Math.cos(elRad);

  _viewDir
    .set(Math.sin(azRad) * cosEl, Math.sin(elRad), Math.cos(azRad) * cosEl)
    .normalize();
  _camRight.crossVectors(_worldUp, _viewDir).normalize();
  _camUp.crossVectors(_viewDir, _camRight).normalize();

  const halfFovY = THREE.MathUtils.degToRad(camera.fov * 0.5);
  const tanHalfFovY = Math.tan(halfFovY);
  const tanHalfFovX = tanHalfFovY * camera.aspect;

  const fillX = 0.85;
  const fillY = 0.77;

  const xs = [box.min.x, box.max.x];
  const ys = [box.min.y, box.max.y];
  const zs = [box.min.z, box.max.z];

  let requiredDist = Math.max(_boxSize.length() * 1.1, 4.0);
  for (let ix = 0; ix < 2; ix++) {
    for (let iy = 0; iy < 2; iy++) {
      for (let iz = 0; iz < 2; iz++) {
        _corner.set(xs[ix], ys[iy], zs[iz]);
        _rel.subVectors(_corner, _target);
        const rx = _rel.dot(_camRight);
        const ry = _rel.dot(_camUp);
        const rz = _rel.dot(_viewDir);
        const dX = rz + Math.abs(rx) / (tanHalfFovX * fillX);
        const dY = rz + Math.abs(ry) / (tanHalfFovY * fillY);
        if (dX > requiredDist) requiredDist = dX;
        if (dY > requiredDist) requiredDist = dY;
      }
    }
  }

  camera.position.copy(_target).addScaledVector(_viewDir, requiredDist);
  camera.near = Math.max(0.1, requiredDist * 0.05);
  camera.far = Math.max(80, requiredDist * 4);
  camera.updateProjectionMatrix();
  camera.lookAt(_target);
}

function disposeObjectTree(root: THREE.Object3D, protectedMaterials: Set<THREE.Material>) {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    const mat = mesh.material;
    if (Array.isArray(mat)) {
      mat.forEach((m) => {
        if (m && !protectedMaterials.has(m)) m.dispose();
      });
    } else if (mat && !protectedMaterials.has(mat)) {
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

function collectProtectedMaterials(materials: MaterialLibrary): Set<THREE.Material> {
  const set = new Set<THREE.Material>();
  Object.values(materials).forEach((entry) => {
    const mat = entry as THREE.Material | undefined;
    if (mat && typeof mat.dispose === 'function') {
      set.add(mat);
    }
  });
  return set;
}

function renderFallbackArchitecturalPreview(modelSpec: ModelSpecification): string | null {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 400;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.fillStyle = STUDIO_BG_HEX;
    ctx.fillRect(0, 0, 640, 400);

    // Soft studio ground shadow
    const shadow = ctx.createRadialGradient(320, 298, 28, 320, 298, 220);
    shadow.addColorStop(0, 'rgba(15, 23, 42, 0.20)');
    shadow.addColorStop(0.6, 'rgba(15, 23, 42, 0.08)');
    shadow.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = shadow;
    ctx.fillRect(80, 250, 480, 100);

    const series = modelSpec.series || 'expandable';
    const isCapsule = series === 'space-capsule' || String(modelSpec.id).startsWith('space-capsule');
    const isCabin = series === 'apple-cabin' || ['studio', 'one-bedroom', 'two-bedroom'].includes(modelSpec.id);

    const isContainer =
      modelSpec.series === 'shipping-container' ||
      modelSpec.id.includes('shipping-container');
    if (isContainer) {
      // Corrugated ISO Corten steel shipping container fallback elevation
      ctx.fillStyle = '#8f3822';
      ctx.fillRect(96, 118, 448, 166);
      ctx.strokeStyle = '#3b150b';
      ctx.lineWidth = 4;
      ctx.strokeRect(96, 118, 448, 166);

      // Vertical corrugation ribs
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      for (let x = 116; x < 436; x += 18) {
        ctx.fillRect(x, 128, 7, 146);
      }

      // Twin cargo doors on right (+X) end
      ctx.fillStyle = '#732917';
      ctx.fillRect(438, 124, 98, 154);
      ctx.strokeStyle = '#1f2937';
      ctx.lineWidth = 2;
      ctx.strokeRect(438, 124, 98, 154);
      ctx.beginPath();
      ctx.moveTo(487, 124);
      ctx.lineTo(487, 278);
      ctx.stroke();

      // Locking cam bars + ISO corner castings
      ctx.fillStyle = '#cbd5e1';
      [456, 474, 500, 518].forEach((bx) => ctx.fillRect(bx, 128, 4, 146));
      ctx.fillStyle = '#1f2937';
      [
        [92, 114],
        [534, 114],
        [92, 274],
        [534, 274],
      ].forEach(([cx, cy]) => ctx.fillRect(cx, cy, 14, 14));
    } else if (isCapsule) {
      // Aerodynamic capsule elevation
      ctx.fillStyle = '#e2e8f0';
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(145, 118, 350, 162, 48);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.roundRect(175, 146, 200, 102, 22);
      ctx.fill();

      ctx.fillStyle = '#93c5fd';
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      ctx.roundRect(184, 154, 182, 86, 16);
      ctx.fill();
      ctx.globalAlpha = 1;
    } else if (isCabin) {
      // Rounded architectural Apple Cabin elevation
      ctx.fillStyle = '#f8fafc';
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.roundRect(130, 114, 380, 170, 28);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.roundRect(170, 142, 265, 126, 10);
      ctx.fill();

      ctx.fillStyle = '#bae6fd';
      ctx.fillRect(180, 152, 118, 108);
      ctx.fillRect(306, 152, 118, 108);
    } else {
      // Expandable / folding steel modular elevation
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(110, 106, 420, 18); // Roof parapet

      // Left wing
      ctx.fillStyle = '#eef2f6';
      ctx.fillRect(116, 124, 128, 160);
      // Center core
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(244, 124, 152, 160);
      // Right wing
      ctx.fillStyle = '#eef2f6';
      ctx.fillRect(396, 124, 128, 160);

      // Chassis beam
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(110, 280, 420, 12);

      // Glazing & steel frames
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 4;
      ctx.strokeRect(116, 124, 408, 160);

      ctx.fillStyle = '#0f172a';
      ctx.fillRect(268, 148, 104, 132);
      ctx.fillStyle = '#bae6fd';
      ctx.fillRect(274, 154, 44, 120);
      ctx.fillRect(322, 154, 44, 120);

      // Side wing windows
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(148, 154, 62, 66);
      ctx.fillRect(430, 154, 62, 66);
      ctx.fillStyle = '#bae6fd';
      ctx.fillRect(154, 160, 50, 54);
      ctx.fillRect(436, 160, 50, 54);
    }

    // Subtle spec footer tag
    ctx.fillStyle = '#ea580c';
    ctx.fillRect(28, 350, 8, 22);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 16px system-ui, -apple-system, sans-serif';
    ctx.fillText(modelSpec.name || modelSpec.id, 46, 367);

    return canvas.toDataURL('image/png');
  } catch {
    return null;
  }
}

function yieldForPaint(ms = 16): Promise<void> {
  return new Promise((resolve) => {
    window.requestAnimationFrame(() => {
      window.setTimeout(resolve, ms);
    });
  });
}

function yieldMs(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

async function processSnapshotQueue() {
  if (isProcessingQueue) return;
  isProcessingQueue = true;

  // Allow above-the-fold Hero 3D stage to paint first
  await yieldMs(320);

  let renderer: THREE.WebGLRenderer | null = null;
  let sharedMaterials: MaterialLibrary | null = null;
  let sharedContainerMaterials: MaterialLibrary | null = null;
  let shadowMesh: THREE.Mesh | null = null;
  let shadowGeo: THREE.PlaneGeometry | null = null;
  let shadowMat: THREE.MeshBasicMaterial | null = null;
  let shadowTex: THREE.CanvasTexture | null = null;

  try {
    const offscreenCanvas = document.createElement('canvas');
    renderer = new THREE.WebGLRenderer({
      canvas: offscreenCanvas,
      antialias: true,
      alpha: false,
      preserveDrawingBuffer: true,
      powerPreference: 'default',
    });

    const gl = renderer.getContext();
    const isSoftwareGl = isSoftwareRendererContext(gl);
    const width = isSoftwareGl ? RENDER_WIDTH_SW : RENDER_WIDTH_HW;
    const height = isSoftwareGl ? RENDER_HEIGHT_SW : RENDER_HEIGHT_HW;

    renderer.setPixelRatio(1);
    renderer.setSize(width, height, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = false;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(STUDIO_BG_HEX);

    // Fast 4-light studio rig (zero PMREM render targets, zero per-model shader recompilation)
    const ambient = new THREE.AmbientLight('#ffffff', 0.62);
    scene.add(ambient);

    const hemi = new THREE.HemisphereLight('#ffffff', '#cbd5e1', 0.95);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#fffcf5', 1.75);
    keyLight.position.set(12, 15, 14);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight('#e0eaff', 0.68);
    fillLight.position.set(-14, 9, 8);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight('#ffffff', 0.50);
    rimLight.position.set(-6, 11, -14);
    scene.add(rimLight);

    // Soft studio contact grounding shadow beneath each model
    shadowGeo = new THREE.PlaneGeometry(1, 1);
    shadowTex = createContactShadowTexture();
    shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.9,
    });
    shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
    shadowMesh.rotation.x = -Math.PI / 2;
    scene.add(shadowMesh);

    const camera = new THREE.PerspectiveCamera(31, width / height, 0.2, 150);

    // Shared material library across all jobs
    const baseState = buildCanonicalModelState('expandable-20ft');
    sharedMaterials = createMaterialLibrary(baseState, 'daylight', null);
    if (sharedMaterials.glassMaterial) {
      const gm = sharedMaterials.glassMaterial;
      gm.transmission = 0;
      gm.transparent = true;
      gm.opacity = 0.44;
      gm.color.set('#b8d9f2');
      gm.roughness = 0.08;
      gm.metalness = 0.14;
      gm.clearcoat = 0.65;
      gm.clearcoatRoughness = 0.05;
      gm.reflectivity = 0.92;
      gm.needsUpdate = true;
    }
    sharedMaterials.wallMaterial.clearcoat = Math.max(sharedMaterials.wallMaterial.clearcoat || 0, 0.22);
    sharedMaterials.wallMaterial.clearcoatRoughness = 0.32;

    const protectedMaterials = collectProtectedMaterials(sharedMaterials);

    while (jobQueue.length > 0) {
      const job = jobQueue.shift()!;
      const already = getCachedModelSnapshot(job.modelSpec);
      if (already) {
        job.resolve(already);
        continue;
      }

      if (gl && gl.isContextLost()) {
        const fallback = renderFallbackArchitecturalPreview(job.modelSpec);
        if (fallback) {
          snapshotCache.set(job.cacheKey, fallback);
        }
        job.resolve(fallback);
        continue;
      }

      let dataUrl: string | null = null;
      let builtRoot: THREE.Object3D | null = null;
      let activeProtectedMaterials = protectedMaterials;

      try {
        const modelState = buildCanonicalModelState(job.modelSpec.id);
        const isContainerJob =
          job.modelSpec.series === 'shipping-container' ||
          String(job.modelSpec.id).includes('shipping-container');
        let jobMaterials = sharedMaterials;
        if (isContainerJob) {
          if (!sharedContainerMaterials) {
            sharedContainerMaterials = createMaterialLibrary(
              buildCanonicalModelState('shipping-container-20ft'),
              'daylight',
              null
            );
            if (sharedContainerMaterials.glassMaterial) {
              const cgm = sharedContainerMaterials.glassMaterial;
              cgm.transmission = 0;
              cgm.transparent = true;
              cgm.opacity = 0.44;
              cgm.color.set('#b8d9f2');
              cgm.roughness = 0.08;
              cgm.metalness = 0.14;
              cgm.clearcoat = 0.65;
              cgm.clearcoatRoughness = 0.05;
              cgm.reflectivity = 0.92;
              cgm.needsUpdate = true;
            }
            const containerProtected = collectProtectedMaterials(sharedContainerMaterials);
            containerProtected.forEach((m) => protectedMaterials.add(m));
          }
          jobMaterials = sharedContainerMaterials;
        }
        const built = buildHomeModel(modelState, jobMaterials, 'daylight', job.modelSpec);
        builtRoot = built.rootGroup;

        // Strip dynamic interior PointLights during daylight exterior studio snaps so Three.js
        // keeps a constant light count across all 18 models and compiles PBR shaders only once.
        if (built.interiorLights && built.interiorLights.length > 0) {
          built.interiorLights.forEach((ptLight) => {
            ptLight.parent?.remove(ptLight);
          });
        }

        built.roofGroup.visible = true;
        built.roofGroup.position.y = 0;
        built.frontWallGroup.visible = true;
        built.frontWallGroup.position.z = 0;

        scene.add(built.rootGroup);
        computeVisibleBoundingBox(built.rootGroup, _modelBox);

        if (!_modelBox.isEmpty()) {
          _modelBox.getCenter(_boxCenter);
          _modelBox.getSize(_boxSize);

          shadowMesh.visible = true;
          shadowMesh.position.set(_boxCenter.x, _modelBox.min.y - 0.004, _boxCenter.z);
          shadowMesh.scale.set(
            Math.max(3.5, _boxSize.x * 1.44),
            Math.max(3.5, _boxSize.z * 1.54),
            1
          );

          const isCapsule =
            job.modelSpec.series === 'space-capsule' ||
            String(job.modelSpec.id).startsWith('space-capsule');
          const azimuth = isCapsule ? 39 : 34;
          const elevation = 15.5;
          frameStudioCamera(camera, _modelBox, azimuth, elevation);
        } else {
          shadowMesh.visible = false;
        }

        renderer.render(scene, camera);

        if (!gl || !gl.isContextLost()) {
          const webpUrl = offscreenCanvas.toDataURL('image/webp', 0.90);
          dataUrl =
            webpUrl && webpUrl.startsWith('data:image/webp')
              ? webpUrl
              : offscreenCanvas.toDataURL('image/png');
        }

        if (!dataUrl || dataUrl.length < 128) {
          dataUrl = renderFallbackArchitecturalPreview(job.modelSpec);
        }

        if (dataUrl) {
          snapshotCache.set(job.cacheKey, dataUrl);
          writeSessionCache(job.cacheKey, dataUrl);
        }
      } catch (err) {
        console.warn('Model snapshot render failed for', job.modelSpec.id, err);
        dataUrl = renderFallbackArchitecturalPreview(job.modelSpec);
        if (dataUrl) {
          snapshotCache.set(job.cacheKey, dataUrl);
        }
      } finally {
        if (builtRoot) {
          scene.remove(builtRoot);
          disposeObjectTree(builtRoot, activeProtectedMaterials);
        }
      }

      job.resolve(dataUrl);
      // Let browser commit & paint the completed card image before starting the next model
      await yieldForPaint(isSoftwareGl ? 42 : 24);
    }
  } catch (fatalErr) {
    console.warn('Offscreen snapshot renderer unavailable:', fatalErr);
    while (jobQueue.length > 0) {
      const j = jobQueue.shift()!;
      const fallback = renderFallbackArchitecturalPreview(j.modelSpec);
      if (fallback) {
        snapshotCache.set(j.cacheKey, fallback);
      }
      j.resolve(fallback);
    }
  } finally {
    if (sharedMaterials) {
      disposeMaterialLibrary(sharedMaterials);
      sharedMaterials = null;
    }
    if (sharedContainerMaterials) {
      disposeMaterialLibrary(sharedContainerMaterials);
      sharedContainerMaterials = null;
    }
    if (shadowGeo) shadowGeo.dispose();
    if (shadowTex) shadowTex.dispose();
    if (shadowMat) shadowMat.dispose();
    if (renderer) {
      const gl = renderer.getContext();
      renderer.dispose();
      gl?.getExtension('WEBGL_lose_context')?.loseContext();
    }
    isProcessingQueue = false;
  }
}

export function requestModelSnapshot(modelSpec: ModelSpecification): Promise<string | null> {
  const cacheKey = getModelSnapshotKey(modelSpec);
  const cached = getCachedModelSnapshot(modelSpec);
  if (cached) {
    return Promise.resolve(cached);
  }

  const inflight = inflightMap.get(cacheKey);
  if (inflight) {
    return inflight;
  }

  const promise = new Promise<string | null>((resolve) => {
    let settled = false;
    const finish = (result: string | null) => {
      if (settled) return;
      settled = true;
      inflightMap.delete(cacheKey);
      resolve(result);
    };

    // Safety guard so no model card spinner can ever remain stuck indefinitely
    window.setTimeout(() => {
      if (!settled) {
        const cachedNow = getCachedModelSnapshot(modelSpec);
        finish(cachedNow || renderFallbackArchitecturalPreview(modelSpec));
      }
    }, 20000);

    jobQueue.push({
      cacheKey,
      modelSpec,
      resolve: finish,
    });
    void processSnapshotQueue();
  });

  inflightMap.set(cacheKey, promise);
  return promise;
}
