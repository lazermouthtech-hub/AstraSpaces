import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export interface RealisticLandscapeRig {
  group: THREE.Group;
  windMaterials: Array<{ userData: { windUniform?: { value: number } } }>;
  dispose: () => void;
}

const TREE_TEX_CACHE = new Map<string, THREE.CanvasTexture>();

function getCachedTreeTex(key: string, factory: () => THREE.CanvasTexture): THREE.CanvasTexture {
  const existing = TREE_TEX_CACHE.get(key);
  if (existing) return existing;
  const created = factory();
  created.userData.__cachedProcedural = true;
  TREE_TEX_CACHE.set(key, created);
  return created;
}

// Deterministic seeded PRNG so landscape framing is art-directed every mount
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Safely merge geometries by normalizing all inputs to non-indexed with matching attributes
function safeMergeGeometries(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const normalized = geos.map((g) => {
    const nonIdx = g.index ? g.toNonIndexed() : g.clone();
    if (!nonIdx.attributes.normal) nonIdx.computeVertexNormals();
    if (!nonIdx.attributes.uv) {
      const count = nonIdx.attributes.position.count;
      nonIdx.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    }
    return nonIdx;
  });
  const merged = mergeGeometries(normalized, false);
  normalized.forEach((g) => g.dispose());
  if (!merged) {
    return new THREE.BoxGeometry(0.1, 0.1, 0.1);
  }
  merged.computeBoundingSphere();
  return merged;
}

function createFurrowedBarkMaps(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const w = 256;
  const h = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = w;
  colorCanvas.height = h;
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = w;
  bumpCanvas.height = h;

  const ctx = colorCanvas.getContext('2d');
  const bctx = bumpCanvas.getContext('2d');

  if (ctx && bctx) {
    const rand = mulberry32(101);
    ctx.fillStyle = '#4a382c';
    ctx.fillRect(0, 0, w, h);
    bctx.fillStyle = '#808080';
    bctx.fillRect(0, 0, w, h);

    // Deep vertical bark furrows & scaly sunlit ridges
    for (let i = 0; i < 520; i++) {
      const x = rand() * w;
      const y = rand() * h;
      const rw = 1.4 + rand() * 4.8;
      const rh = 22 + rand() * 98;
      const isFissure = rand() > 0.44;
      const alpha = 0.28 + rand() * 0.45;
      ctx.fillStyle = isFissure
        ? `rgba(28, 19, 14, ${alpha})`
        : `rgba(122, 99, 79, ${alpha * 0.72})`;
      ctx.fillRect(x, y, rw, rh);

      bctx.fillStyle = isFissure
        ? `rgba(24, 24, 24, ${alpha})`
        : `rgba(224, 224, 224, ${alpha * 0.85})`;
      bctx.fillRect(x, y, rw, rh);
    }

    // Lichen & subtle mossy crevices
    for (let i = 0; i < 75; i++) {
      const x = rand() * w;
      const y = rand() * h;
      ctx.fillStyle = `rgba(82, 97, 62, ${0.14 + rand() * 0.18})`;
      ctx.beginPath();
      ctx.ellipse(x, y, 4 + rand() * 9, 6 + rand() * 14, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 4);
  map.anisotropy = Math.min(8, maxAnisotropy || 1);

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(2, 4);
  bumpMap.anisotropy = Math.min(8, maxAnisotropy || 1);

  return { map, bumpMap };
}

function createBroadleafSprayTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.clearRect(0, 0, size, size);
    const rand = mulberry32(4242);

    // Rich botanical branchlet skeleton
    const twigs = [
      { x1: 256, y1: 492, x2: 256, y2: 118, w: 6.5 },
      { x1: 256, y1: 392, x2: 122, y2: 224, w: 4.5 },
      { x1: 256, y1: 372, x2: 392, y2: 205, w: 4.5 },
      { x1: 256, y1: 286, x2: 132, y2: 120, w: 3.4 },
      { x1: 256, y1: 266, x2: 382, y2: 108, w: 3.4 },
      { x1: 184, y1: 302, x2: 88, y2: 178, w: 2.6 },
      { x1: 328, y1: 288, x2: 428, y2: 162, w: 2.6 },
      { x1: 256, y1: 196, x2: 192, y2: 76, w: 2.2 },
      { x1: 256, y1: 186, x2: 320, y2: 72, w: 2.2 },
    ];

    ctx.lineCap = 'round';
    twigs.forEach((tw) => {
      ctx.strokeStyle = '#3b2b1e';
      ctx.lineWidth = tw.w;
      ctx.beginPath();
      ctx.moveTo(tw.x1, tw.y1);
      ctx.quadraticCurveTo(
        (tw.x1 + tw.x2) / 2 + (rand() - 0.5) * 18,
        (tw.y1 + tw.y2) / 2,
        tw.x2,
        tw.y2
      );
      ctx.stroke();
    });

    const drawBotanicalLeaf = (
      cx: number,
      cy: number,
      angle: number,
      len: number,
      width: number,
      layerDepth: number
    ) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angle);

      // Petiole stem
      ctx.strokeStyle = '#4f5d32';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-4, 0);
      ctx.lineTo(2, 0);
      ctx.stroke();

      // Natural leaf gradient kept bright for clean vertex/instance tinting
      const grad = ctx.createLinearGradient(0, -width * 0.5, len, width * 0.5);
      const base = Math.round(126 + layerDepth * 58);
      const tip = Math.min(248, Math.round(176 + layerDepth * 60));
      grad.addColorStop(0, `rgb(${Math.round(base * 0.56)}, ${base}, ${Math.round(base * 0.44)})`);
      grad.addColorStop(0.55, `rgb(${Math.round(tip * 0.62)}, ${tip}, ${Math.round(tip * 0.46)})`);
      grad.addColorStop(1, `rgb(${Math.round(tip * 0.78)}, ${Math.min(255, tip + 12)}, ${Math.round(tip * 0.5)})`);

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(len * 0.22, -width * 0.92, len * 0.68, -width * 0.64, len, 0);
      ctx.bezierCurveTo(len * 0.68, width * 0.64, len * 0.22, width * 0.92, 0, 0);
      ctx.closePath();
      ctx.fill();

      // Leaf blade crease + crisp lateral veins
      ctx.strokeStyle = 'rgba(34, 62, 26, 0.38)';
      ctx.lineWidth = 0.9;
      ctx.stroke();

      ctx.strokeStyle = 'rgba(225, 244, 188, 0.48)';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(2, 0);
      ctx.lineTo(len * 0.88, 0);
      for (let v = 1; v <= 3; v++) {
        const vx = len * (v * 0.22);
        const vy = width * (0.48 - v * 0.08);
        ctx.moveTo(vx, 0);
        ctx.lineTo(vx + len * 0.12, -vy);
        ctx.moveTo(vx, 0);
        ctx.lineTo(vx + len * 0.12, vy);
      }
      ctx.stroke();
      ctx.restore();
    };

    // Draw dark occluded interior leaves first, then bright outer sunlit leaves
    for (let pass = 0; pass < 2; pass++) {
      const count = pass === 0 ? 95 : 130;
      for (let i = 0; i < count; i++) {
        const tw = twigs[i % twigs.length];
        const t = 0.14 + rand() * 0.94;
        const spread = pass === 0 ? 52 : 76;
        const lx = THREE.MathUtils.lerp(tw.x1, tw.x2, t) + (rand() - 0.5) * spread;
        const ly = THREE.MathUtils.lerp(tw.y1, tw.y2, t) + (rand() - 0.5) * spread;
        const dx = lx - 256;
        const dy = ly - 242;
        if (dx * dx + dy * dy > 224 * 224) continue;

        const radialAngle = Math.atan2(dy, dx);
        const angle = radialAngle + (rand() - 0.5) * 1.1;
        const len = (pass === 0 ? 28 : 24) + rand() * 28;
        const width = len * (0.34 + rand() * 0.14);
        const depthVal = pass === 0 ? rand() * 0.35 : 0.55 + rand() * 0.45;
        drawBotanicalLeaf(lx, ly, angle, len, width, depthVal);
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy || 1);
  return tex;
}

function createConiferNeedleTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, size, size);
    const rand = mulberry32(8881);

    const boughs = 11;
    for (let b = 0; b < boughs; b++) {
      const a = -Math.PI * 0.92 + (b / (boughs - 1)) * Math.PI * 0.84;
      const len = 175 + rand() * 170;
      const x1 = 256;
      const y1 = 452;
      const x2 = x1 + Math.cos(a) * len;
      const y2 = y1 + Math.sin(a) * len;

      ctx.strokeStyle = '#3d2a1c';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      const needleCount = 84;
      for (let n = 0; n < needleCount; n++) {
        const nt = 0.08 + (n / needleCount) * 0.92;
        const bx = THREE.MathUtils.lerp(x1, x2, nt);
        const by = THREE.MathUtils.lerp(y1, y2, nt);
        if (bx < 18 || bx > 494 || by < 18 || by > 494) continue;

        const side = n % 2 === 0 ? 1 : -1;
        const na = a + side * (0.4 + rand() * 0.48);
        const nLen = 20 + rand() * 26;
        const shade = Math.round(115 + nt * 75 + rand() * 28);
        ctx.strokeStyle = `rgb(${Math.round(shade * 0.5)}, ${shade}, ${Math.round(shade * 0.46)})`;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(bx + Math.cos(na) * nLen, by + Math.sin(na) * nLen);
        ctx.stroke();
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy || 1);
  return tex;
}

function createSoftShadowDiscTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 64);
    grad.addColorStop(0, 'rgba(15, 23, 42, 0.34)');
    grad.addColorStop(0.55, 'rgba(15, 23, 42, 0.14)');
    grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createTaperedBranchGeometry(
  points: THREE.Vector3[],
  rStart: number,
  rEnd: number,
  tubularSegs = 10,
  radialSegs = 7
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points);
  const geo = new THREE.TubeGeometry(curve, tubularSegs, 1, radialSegs, false);
  const pos = geo.attributes.position;
  const center = new THREE.Vector3();
  const vert = new THREE.Vector3();

  for (let i = 0; i <= tubularSegs; i++) {
    const t = i / tubularSegs;
    curve.getPointAt(t, center);
    const rootFlare = i === 0 ? 1.2 : 1.0;
    const radius = THREE.MathUtils.lerp(rStart, rEnd, Math.pow(t, 0.84)) * rootFlare;
    for (let j = 0; j <= radialSegs; j++) {
      const idx = i * (radialSegs + 1) + j;
      if (idx >= pos.count) continue;
      vert.fromBufferAttribute(pos, idx);
      vert.sub(center).multiplyScalar(radius).add(center);
      pos.setXYZ(idx, vert.x, vert.y, vert.z);
    }
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function buildBroadleafSkeletonAndCrown(rand: () => number): {
  skeletonGeo: THREE.BufferGeometry;
  foliageGeo: THREE.BufferGeometry;
} {
  // Grounded tapered trunk + buttress surface roots
  const trunkTop = new THREE.Vector3(0.08, 2.38, -0.05);
  const trunk = createTaperedBranchGeometry(
    [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(-0.04, 0.78, 0.04),
      new THREE.Vector3(0.05, 1.58, -0.02),
      trunkTop,
    ],
    0.23,
    0.095,
    12,
    8
  );

  const rootFlangeA = createTaperedBranchGeometry(
    [new THREE.Vector3(0, 0.36, 0), new THREE.Vector3(0.24, 0.08, 0.14), new THREE.Vector3(0.45, 0.0, 0.26)],
    0.1,
    0.022,
    6,
    6
  );
  const rootFlangeB = createTaperedBranchGeometry(
    [new THREE.Vector3(0, 0.34, 0), new THREE.Vector3(-0.22, 0.08, 0.16), new THREE.Vector3(-0.4, 0.0, 0.3)],
    0.095,
    0.022,
    6,
    6
  );
  const rootFlangeC = createTaperedBranchGeometry(
    [new THREE.Vector3(0, 0.34, 0), new THREE.Vector3(0.02, 0.08, -0.26), new THREE.Vector3(0.05, 0.0, -0.44)],
    0.1,
    0.022,
    6,
    6
  );

  const limbSpecs = [
    {
      start: new THREE.Vector3(0.03, 1.85, 0.0),
      mid: new THREE.Vector3(0.78, 2.55, 0.54),
      end: new THREE.Vector3(1.42, 3.18, 0.96),
    },
    {
      start: new THREE.Vector3(0.02, 1.95, -0.02),
      mid: new THREE.Vector3(-0.82, 2.65, 0.5),
      end: new THREE.Vector3(-1.46, 3.28, 0.88),
    },
    {
      start: new THREE.Vector3(0.05, 2.05, -0.04),
      mid: new THREE.Vector3(0.62, 2.82, -0.78),
      end: new THREE.Vector3(1.22, 3.5, -1.3),
    },
    {
      start: new THREE.Vector3(0.04, 2.15, -0.04),
      mid: new THREE.Vector3(-0.66, 2.9, -0.72),
      end: new THREE.Vector3(-1.2, 3.58, -1.24),
    },
    {
      start: trunkTop,
      mid: new THREE.Vector3(0.12, 3.38, 0.08),
      end: new THREE.Vector3(0.04, 4.22, 0.02),
    },
  ];

  // Primary scaffold limbs + delicate bifurcating secondary sub-branches
  const branchGeos: THREE.BufferGeometry[] = [];
  const subBranchTips: THREE.Vector3[] = [];
  limbSpecs.forEach((spec, idx) => {
    branchGeos.push(
      createTaperedBranchGeometry([spec.start, spec.mid, spec.end], 0.088, 0.022, 8, 6)
    );
    const sideDir = idx % 2 === 0 ? 1 : -1;
    const subTip = new THREE.Vector3(
      spec.mid.x + sideDir * 0.48,
      spec.mid.y + 0.62,
      spec.mid.z + (idx < 2 ? 0.36 : -0.36)
    );
    subBranchTips.push(subTip);
    branchGeos.push(
      createTaperedBranchGeometry([spec.mid, subTip], 0.046, 0.015, 5, 5)
    );
  });

  const skeletonGeo = safeMergeGeometries([
    trunk,
    rootFlangeA,
    rootFlangeB,
    rootFlangeC,
    ...branchGeos,
  ]);
  trunk.dispose();
  rootFlangeA.dispose();
  rootFlangeB.dispose();
  rootFlangeC.dispose();
  branchGeos.forEach((g) => g.dispose());

  // Rich 360-degree volumetric foliage clusters with spherized normals (smooth ambient canopy wrap)
  const clusterCenters = [
    ...limbSpecs.map((s) => s.end),
    ...limbSpecs.map((s) => s.mid.clone().add(new THREE.Vector3(0, 0.42, 0))),
    ...subBranchTips,
    new THREE.Vector3(0, 3.45, 0),
    new THREE.Vector3(0.55, 3.85, 0.35),
    new THREE.Vector3(-0.55, 3.9, -0.32),
  ];

  const cardGeos: THREE.BufferGeometry[] = [];
  const dummy = new THREE.Object3D();
  const crownCenter = new THREE.Vector3(0, 3.3, 0);

  const createCurvedQuad = (size: number) => {
    const q = new THREE.PlaneGeometry(size, size, 2, 2);
    const p = q.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const px = p.getX(i);
      const py = p.getY(i);
      const distSq = (px * px + py * py) / (size * size);
      p.setZ(i, -distSq * 0.32 * size);
    }
    p.needsUpdate = true;
    q.computeVertexNormals();
    return q;
  };

  clusterCenters.forEach((center, cIdx) => {
    const cardsInCluster = cIdx < limbSpecs.length ? 3 : 2;
    for (let k = 0; k < cardsInCluster; k++) {
      const size = 1.55 + rand() * 0.65;
      const card = createCurvedQuad(size);
      dummy.position.set(
        center.x + (rand() - 0.5) * 0.48,
        center.y + (rand() - 0.5) * 0.4,
        center.z + (rand() - 0.5) * 0.48
      );
      dummy.rotation.set(
        (rand() - 0.5) * 0.92,
        (k * Math.PI) / cardsInCluster + rand() * 0.95,
        (rand() - 0.5) * 0.85
      );
      dummy.updateMatrix();
      card.applyMatrix4(dummy.matrix);
      cardGeos.push(card);
    }
  });

  const foliageGeo = safeMergeGeometries(cardGeos);
  cardGeos.forEach((g) => g.dispose());

  // Spherize foliage vertex normals slightly outward from the crown center so sunlit leaf canopy wraps organically
  const norm = foliageGeo.attributes.normal;
  const pos = foliageGeo.attributes.position;
  const vPos = new THREE.Vector3();
  const vNorm = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    vPos.fromBufferAttribute(pos, i).sub(crownCenter).normalize();
    vNorm.fromBufferAttribute(norm, i).lerp(vPos, 0.72).normalize();
    norm.setXYZ(i, vNorm.x, vNorm.y, vNorm.z);
  }
  norm.needsUpdate = true;

  return { skeletonGeo, foliageGeo };
}

function buildEvergreenSkylineTree(rand: () => number): {
  trunkGeo: THREE.BufferGeometry;
  boughGeo: THREE.BufferGeometry;
} {
  const trunkGeo = createTaperedBranchGeometry(
    [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.03, 2.2, -0.02),
      new THREE.Vector3(-0.02, 4.4, 0.02),
      new THREE.Vector3(0, 6.2, 0),
    ],
    0.2,
    0.032,
    10,
    7
  );

  const boughCards: THREE.BufferGeometry[] = [];
  const dummy = new THREE.Object3D();
  const tiers = 8;

  for (let tier = 0; tier < tiers; tier++) {
    const t = tier / (tiers - 1);
    const y = THREE.MathUtils.lerp(1.45, 5.85, t);
    const tierRadius = THREE.MathUtils.lerp(2.05, 0.62, Math.pow(t, 0.82));
    const cardsInTier = tier < 4 ? 6 : 4;

    for (let j = 0; j < cardsInTier; j++) {
      const ang = (j / cardsInTier) * Math.PI * 2 + tier * 0.68 + (rand() - 0.5) * 0.22;
      const card = new THREE.PlaneGeometry(tierRadius * 1.18, tierRadius * 1.18, 2, 2);
      const pos = card.attributes.position;
      for (let vi = 0; vi < pos.count; vi++) {
        const vy = pos.getY(vi);
        pos.setZ(vi, -Math.abs(vy) * 0.16);
      }
      pos.needsUpdate = true;
      card.computeVertexNormals();

      dummy.position.set(
        Math.cos(ang) * tierRadius * 0.34,
        y,
        Math.sin(ang) * tierRadius * 0.34
      );
      dummy.rotation.set(
        -0.54 - rand() * 0.25,
        -ang + Math.PI / 2,
        (rand() - 0.5) * 0.28
      );
      dummy.updateMatrix();
      card.applyMatrix4(dummy.matrix);
      boughCards.push(card);
    }
  }

  const boughGeo = safeMergeGeometries(boughCards);
  boughCards.forEach((g) => g.dispose());
  return { trunkGeo, boughGeo };
}

function attachWindSwayShader(
  material: THREE.MeshStandardMaterial,
  windUniform: { value: number },
  swayScale = 0.055
) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = windUniform;
    shader.vertexShader =
      `uniform float uWindTime;\n` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        float windHeightFactor = clamp((position.y) * 0.28, 0.0, 1.45);
        #ifdef USE_INSTANCING
          vec3 instPos = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
          float phase = instPos.x * 0.45 + instPos.z * 0.35 + position.x * 0.7;
        #else
          float phase = position.x * 0.7 + position.z * 0.5;
        #endif
        float gust = sin(uWindTime * 1.45 + phase) * 0.65 + sin(uWindTime * 2.7 + phase * 1.8) * 0.35;
        transformed.x += gust * windHeightFactor * ${swayScale.toFixed(4)};
        transformed.z += cos(uWindTime * 1.15 + phase) * windHeightFactor * ${(swayScale * 0.65).toFixed(4)};
        `
      );
  };
  material.customProgramCacheKey = () => `wind_sway_${swayScale.toFixed(3)}`;
}

export function buildRealisticArchitecturalLandscape(
  isSoftwareGl: boolean,
  maxAnisotropy: number
): RealisticLandscapeRig {
  const group = new THREE.Group();
  const rand = mulberry32(202611);
  const windUniform = { value: 0 };

  let barkTex = TREE_TEX_CACHE.get('bark-map');
  let barkBumpTex = TREE_TEX_CACHE.get('bark-bump');
  if (!barkTex || !barkBumpTex) {
    const maps = createFurrowedBarkMaps(maxAnisotropy);
    maps.map.userData.__cachedProcedural = true;
    maps.bumpMap.userData.__cachedProcedural = true;
    TREE_TEX_CACHE.set('bark-map', maps.map);
    TREE_TEX_CACHE.set('bark-bump', maps.bumpMap);
    barkTex = maps.map;
    barkBumpTex = maps.bumpMap;
  }
  const broadleafTex = getCachedTreeTex('broadleaf-spray', () => createBroadleafSprayTexture(maxAnisotropy));
  const coniferTex = getCachedTreeTex('conifer-needle', () => createConiferNeedleTexture(maxAnisotropy));
  const treeShadowTex = getCachedTreeTex('tree-shadow-disc', () => createSoftShadowDiscTexture());

  const barkMat = new THREE.MeshStandardMaterial({
    map: barkTex,
    bumpMap: barkBumpTex,
    bumpScale: 0.045,
    color: '#917d6c',
    roughness: 0.94,
    metalness: 0.0,
  });

  const broadleafMat = new THREE.MeshStandardMaterial({
    map: broadleafTex,
    alphaTest: 0.38,
    side: THREE.DoubleSide,
    roughness: 0.68,
    metalness: 0.02,
  });
  attachWindSwayShader(broadleafMat, windUniform, 0.055);
  broadleafMat.userData.windUniform = windUniform;

  const coniferMat = new THREE.MeshStandardMaterial({
    map: coniferTex,
    alphaTest: 0.36,
    side: THREE.DoubleSide,
    roughness: 0.76,
    metalness: 0.02,
  });
  attachWindSwayShader(coniferMat, windUniform, 0.042);
  coniferMat.userData.windUniform = windUniform;

  const treeShadowGeo = new THREE.PlaneGeometry(3.8, 3.8);
  treeShadowGeo.rotateX(-Math.PI / 2);
  const treeShadowMat = new THREE.MeshBasicMaterial({
    map: treeShadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.72,
  });

  // 1. Broadleaf Foreground/Midground Perimeter Grove (12 botanical trees with grounded shadows)
  const broadleafCount = 12;
  const { skeletonGeo, foliageGeo } = buildBroadleafSkeletonAndCrown(rand);
  const broadleafTrunks = new THREE.InstancedMesh(skeletonGeo, barkMat, broadleafCount);
  const broadleafCrowns = new THREE.InstancedMesh(foliageGeo, broadleafMat, broadleafCount);
  const broadleafShadows = new THREE.InstancedMesh(treeShadowGeo, treeShadowMat, broadleafCount);

  broadleafTrunks.castShadow = !isSoftwareGl;
  broadleafTrunks.receiveShadow = true;
  broadleafCrowns.castShadow = !isSoftwareGl;
  broadleafCrowns.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const shadowDummy = new THREE.Object3D();
  const tint = new THREE.Color();
  const broadleafTints = [0x8eb172, 0x7aa163, 0x99b879, 0x709459, 0xa3bd7c];

  for (let i = 0; i < broadleafCount; i++) {
    const sideSpread = i / (broadleafCount - 1);
    const angle = THREE.MathUtils.lerp(-Math.PI * 0.14, Math.PI * 1.14, sideSpread);
    const radius = 10.6 + rand() * 8.5;
    const x = Math.cos(angle) * radius * 1.18;
    const z = -Math.abs(Math.sin(angle)) * radius - 3.2 - rand() * 2.5;
    const scale = 0.86 + rand() * 0.35;

    dummy.position.set(x, -0.05, z);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.set(scale, scale * (0.94 + rand() * 0.16), scale);
    dummy.updateMatrix();

    broadleafTrunks.setMatrixAt(i, dummy.matrix);
    broadleafCrowns.setMatrixAt(i, dummy.matrix);

    shadowDummy.position.set(x, -0.044, z);
    shadowDummy.rotation.set(0, 0, 0);
    shadowDummy.scale.set(scale, 1, scale);
    shadowDummy.updateMatrix();
    broadleafShadows.setMatrixAt(i, shadowDummy.matrix);

    tint.setHex(broadleafTints[i % broadleafTints.length]);
    broadleafCrowns.setColorAt(i, tint);
  }
  broadleafTrunks.instanceMatrix.needsUpdate = true;
  broadleafCrowns.instanceMatrix.needsUpdate = true;
  broadleafShadows.instanceMatrix.needsUpdate = true;
  if (broadleafCrowns.instanceColor) broadleafCrowns.instanceColor.needsUpdate = true;
  broadleafTrunks.computeBoundingSphere();
  broadleafCrowns.computeBoundingSphere();
  broadleafShadows.computeBoundingSphere();
  group.add(broadleafShadows, broadleafTrunks, broadleafCrowns);

  // 2. Tall Evergreen Architectural Backdrop Pines along outer ridge (10 stately conifers)
  const pineCount = 10;
  const { trunkGeo: pineTrunkGeo, boughGeo: pineBoughGeo } = buildEvergreenSkylineTree(rand);
  const pineTrunks = new THREE.InstancedMesh(pineTrunkGeo, barkMat, pineCount);
  const pineBoughs = new THREE.InstancedMesh(pineBoughGeo, coniferMat, pineCount);
  pineTrunks.castShadow = !isSoftwareGl;
  pineBoughs.castShadow = !isSoftwareGl;
  pineBoughs.receiveShadow = true;

  const pineTints = [0x6e8f60, 0x5c7d52, 0x7c9c6b, 0x54734b];
  for (let i = 0; i < pineCount; i++) {
    const spread = i / (pineCount - 1);
    const angle = THREE.MathUtils.lerp(Math.PI * 0.04, Math.PI * 0.96, spread);
    const radius = 16.5 + rand() * 9.5;
    const x = Math.cos(angle) * radius * 1.25;
    const z = -Math.sin(angle) * radius - 4.8;
    const scale = 0.92 + rand() * 0.36;

    dummy.position.set(x, -0.06, z);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.set(scale, scale * (0.95 + rand() * 0.2), scale);
    dummy.updateMatrix();

    pineTrunks.setMatrixAt(i, dummy.matrix);
    pineBoughs.setMatrixAt(i, dummy.matrix);

    tint.setHex(pineTints[i % pineTints.length]);
    pineBoughs.setColorAt(i, tint);
  }
  pineTrunks.instanceMatrix.needsUpdate = true;
  pineBoughs.instanceMatrix.needsUpdate = true;
  if (pineBoughs.instanceColor) pineBoughs.instanceColor.needsUpdate = true;
  pineTrunks.computeBoundingSphere();
  pineBoughs.computeBoundingSphere();
  group.add(pineTrunks, pineBoughs);

  // 3. Sculpted Landscape Boulders & Ornamental Grass Tufts around plinth perimeter
  const grassBladeGeo = new THREE.ConeGeometry(0.032, 0.44, 4);
  grassBladeGeo.translate(0, 0.22, 0);
  const clusterBlades: THREE.BufferGeometry[] = [];
  for (let b = 0; b < 7; b++) {
    const blade = grassBladeGeo.clone();
    dummy.position.set((rand() - 0.5) * 0.22, 0, (rand() - 0.5) * 0.22);
    dummy.rotation.set((rand() - 0.5) * 0.45, rand() * Math.PI * 2, (rand() - 0.5) * 0.45);
    dummy.scale.set(1, 0.75 + rand() * 0.55, 1);
    dummy.updateMatrix();
    blade.applyMatrix4(dummy.matrix);
    clusterBlades.push(blade);
  }
  grassBladeGeo.dispose();
  const grassTuftGeo = safeMergeGeometries(clusterBlades);
  clusterBlades.forEach((g) => g.dispose());

  const grassMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.85,
    metalness: 0.0,
  });
  attachWindSwayShader(grassMat, windUniform, 0.03);
  grassMat.userData.windUniform = windUniform;

  const tuftCount = 64;
  const grassInst = new THREE.InstancedMesh(grassTuftGeo, grassMat, tuftCount);
  grassInst.receiveShadow = true;
  const grassTints = [0x678c4f, 0x7b9e5c, 0x5c7f47, 0x89a867];

  for (let i = 0; i < tuftCount; i++) {
    const a = rand() * Math.PI * 2;
    const isNearPlinth = i < 24;
    const rx = isNearPlinth ? 8.1 + rand() * 1.4 : 10.5 + rand() * 11;
    const rz = isNearPlinth ? 5.8 + rand() * 1.2 : 7.5 + rand() * 9;
    const px = Math.cos(a) * rx;
    const pz = Math.sin(a) * rz;
    if (pz > 6.8 && Math.abs(px) < 6) {
      dummy.position.set(px + (px >= 0 ? 7 : -7), -0.05, -Math.abs(pz));
    } else {
      dummy.position.set(px, -0.05, pz);
    }
    const sc = 0.85 + rand() * 0.45;
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    grassInst.setMatrixAt(i, dummy.matrix);
    tint.setHex(grassTints[i % grassTints.length]);
    grassInst.setColorAt(i, tint);
  }
  grassInst.instanceMatrix.needsUpdate = true;
  if (grassInst.instanceColor) grassInst.instanceColor.needsUpdate = true;
  grassInst.computeBoundingSphere();
  group.add(grassInst);

  // Subtle architectural garden boulders
  const rockGeo = new THREE.IcosahedronGeometry(0.42, 1);
  const rockPos = rockGeo.attributes.position;
  for (let vi = 0; vi < rockPos.count; vi++) {
    const vx = rockPos.getX(vi);
    const vy = rockPos.getY(vi);
    const vz = rockPos.getZ(vi);
    const jitter = 0.82 + 0.3 * Math.sin(vx * 5.2 + vz * 4.1);
    rockPos.setXYZ(vi, vx * jitter, Math.max(-0.18, vy * 0.65 * jitter), vz * jitter);
  }
  rockPos.needsUpdate = true;
  rockGeo.computeVertexNormals();

  const rockMat = new THREE.MeshStandardMaterial({
    color: '#9ca3af',
    roughness: 0.92,
    metalness: 0.04,
  });
  const boulderCount = 14;
  const boulderInst = new THREE.InstancedMesh(rockGeo, rockMat, boulderCount);
  boulderInst.castShadow = !isSoftwareGl;
  boulderInst.receiveShadow = true;

  for (let i = 0; i < boulderCount; i++) {
    const side = i % 2 === 0 ? 1 : -1;
    const px = side * (8.2 + rand() * 3.5);
    const pz = -4.2 + rand() * 8.2;
    const sx = 0.65 + rand() * 0.9;
    dummy.position.set(px, 0.02, pz);
    dummy.rotation.set(rand() * 0.2, rand() * Math.PI * 2, rand() * 0.2);
    dummy.scale.set(sx, sx * (0.55 + rand() * 0.3), sx * 0.85);
    dummy.updateMatrix();
    boulderInst.setMatrixAt(i, dummy.matrix);
  }
  boulderInst.instanceMatrix.needsUpdate = true;
  boulderInst.computeBoundingSphere();
  group.add(boulderInst);

  const dispose = () => {
    skeletonGeo.dispose();
    foliageGeo.dispose();
    pineTrunkGeo.dispose();
    pineBoughGeo.dispose();
    treeShadowGeo.dispose();
    grassTuftGeo.dispose();
    rockGeo.dispose();
    barkMat.dispose();
    broadleafMat.dispose();
    coniferMat.dispose();
    treeShadowMat.dispose();
    grassMat.dispose();
    rockMat.dispose();
  };

  return {
    group,
    windMaterials: [broadleafMat, coniferMat, grassMat],
    dispose,
  };
}
