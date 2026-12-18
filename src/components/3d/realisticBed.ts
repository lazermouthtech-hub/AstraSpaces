import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { MaterialLibrary } from './materials';

export interface RealisticBedOptions {
  /** World X center of the bed footprint */
  cx: number;
  /** Floor elevation Y */
  floorY: number;
  /** World Z center of the bed footprint */
  cz: number;
  /** Mattress-side width (across sleepers) in meters */
  bedW: number;
  /** Head-to-foot length in meters */
  bedL: number;
  /** Direction the foot of the bed points toward: east (+X), west (-X), south (+Z), north (-Z) */
  facing: 'east' | 'west' | 'south' | 'north';
  /** Render nightstand + lamp on local left (-X in local bed frame) */
  nightstandLeft?: boolean;
  /** Render nightstand + lamp on local right (+X in local bed frame) */
  nightstandRight?: boolean;
  /** Optional override for nightstand size when compartment clearance is tight */
  nightstandSize?: number;
  /** Optional nightstand resting height mode ('floating' attached near mattress vs 'standing' on floor) */
  nightstandStyle?: 'floating' | 'standing';
  /** Optional headboard height override */
  headboardHeight?: number;
}

/**
 * Generates an organic feather-down sculpted pillow BufferGeometry with
 * pinched gusset seams, puffed down crown, subtle corner ears, and gentle cloth creases.
 */
function createPlumpPillowGeometry(w: number, h: number, d: number, seed = 0): THREE.BufferGeometry {
  const geo = new THREE.BoxGeometry(w, h, d, 18, 6, 14);
  const pos = geo.attributes.position;
  const halfW = w / 2;
  const halfH = h / 2;
  const halfD = d / 2;

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    const u = Math.max(-1, Math.min(1, x / halfW)); // -1..1
    const v = Math.max(-1, Math.min(1, z / halfD)); // -1..1
    const yNorm = y / halfH; // -1..1

    const edgeR = Math.max(Math.abs(u), Math.abs(v));
    const uSq = u * u;
    const vSq = v * v;

    // Pinched seam edge collapse toward perimeter + slight corner ear flare
    const pinchFactor = 1.0 - 0.72 * Math.pow(edgeR, 2.2);
    const crownDome = Math.cos(u * Math.PI * 0.48) * Math.cos(v * Math.PI * 0.48);

    // Gentle fabric wrinkle / loft variation + soft center depression
    const crease =
      Math.sin(u * 6.5 + seed * 1.7) * Math.cos(v * 5.2 - seed * 1.1) * 0.0045 +
      Math.sin((u + v) * 9.0 + seed) * 0.0022;
    const centerRest = -0.006 * Math.exp(-(uSq + vSq) * 3.2);

    // Slight pillow gusset waist curve (subtle corner ears)
    const cornerPinch = uSq * vSq;
    x *= 1.0 + 0.045 * cornerPinch - 0.025 * (1 - vSq) * Math.abs(u);
    z *= 1.0 + 0.045 * cornerPinch - 0.025 * (1 - uSq) * Math.abs(v);

    const targetHalfH = halfH * (0.28 + 0.88 * crownDome) * pinchFactor;
    y = yNorm * targetHalfH + (yNorm > 0 ? crease + centerRest : -crease * 0.35);

    pos.setXYZ(i, x, y, z);
  }

  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a continuous 3D stitched piping welt around a pillow perimeter.
 */
function createPillowPipingGeometry(w: number, d: number, radius = 0.0045): THREE.BufferGeometry {
  const hw = w * 0.495;
  const hd = d * 0.495;
  const pts = [
    new THREE.Vector3(-hw * 0.96, 0, -hd * 0.96),
    new THREE.Vector3(0, 0, -hd * 0.92),
    new THREE.Vector3(hw * 0.96, 0, -hd * 0.96),
    new THREE.Vector3(hw * 0.92, 0, 0),
    new THREE.Vector3(hw * 0.96, 0, hd * 0.96),
    new THREE.Vector3(0, 0, hd * 0.92),
    new THREE.Vector3(-hw * 0.96, 0, hd * 0.96),
    new THREE.Vector3(-hw * 0.92, 0, 0),
  ];
  const curve = new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.35);
  return new THREE.TubeGeometry(curve, 44, radius, 6, true);
}

/**
 * Sculpted quilted pillow-top crown with subtle tufted box dimples & rounded bevel edge.
 */
function createQuiltedPillowTopGeometry(w: number, h: number, d: number): THREE.BufferGeometry {
  const geo = new THREE.BoxGeometry(w, h, d, 24, 3, 28);
  const pos = geo.attributes.position;
  const hw = w / 2;
  const hh = h / 2;
  const hd = d / 2;

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    const u = Math.max(-1, Math.min(1, x / hw));
    const v = Math.max(-1, Math.min(1, z / hd));
    const edgeFalloff = Math.cos(u * Math.PI * 0.44) * Math.cos(v * Math.PI * 0.44);

    if (y > 0) {
      // Soft loft crown + crisp quilted box-stitch puff pattern
      const quiltPuff = Math.abs(Math.sin(u * Math.PI * 3.0)) * Math.abs(Math.sin(v * Math.PI * 4.0));
      y = hh * (0.25 + 0.85 * edgeFalloff) + quiltPuff * 0.0085 * edgeFalloff;
    } else {
      y = -hh * (0.45 + 0.55 * edgeFalloff);
    }

    // Subtle rounded corner contour
    const rFactor = Math.max(0, Math.abs(u) - 0.85) * Math.max(0, Math.abs(v) - 0.85);
    if (rFactor > 0) {
      x *= 1 - rFactor * 1.4;
      z *= 1 - rFactor * 1.4;
    }
    pos.setXYZ(i, x, y, z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates an organic draped duvet shell with top cloth wrinkles, quilted baffle boxes,
 * and continuous gravity-curved overhangs down the left, right, and foot edges.
 */
function createDrapedDuvetGeometry(
  bedTopW: number,
  duvetL: number,
  sideDrop = 0.145,
  footDrop = 0.115
): THREE.BufferGeometry {
  const totalW = bedTopW + 0.095;
  const totalL = duvetL + 0.065;
  const thick = 0.048;
  const geo = new THREE.BoxGeometry(totalW, thick, totalL, 30, 3, 28);
  const pos = geo.attributes.position;

  const halfMatW = bedTopW / 2;
  const halfTotW = totalW / 2;
  const overhangW = Math.max(0.02, halfTotW - halfMatW);

  const halfMatL = duvetL / 2;
  const halfTotL = totalL / 2;
  const overhangL = Math.max(0.02, halfTotL - halfMatL);

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    const absX = Math.abs(x);
    const excessX = Math.max(0, absX - halfMatW);
    const nx = Math.min(1, excessX / overhangW); // 0 inside mattress, 1 at outer hem

    // Foot overhang applies on +Z side (beyond duvet foot)
    const excessFootZ = Math.max(0, z - halfMatL);
    const nzFoot = Math.min(1, excessFootZ / overhangL);

    // Smooth waterfall drop along sides & foot
    const dropSideY = sideDrop * Math.pow(nx, 1.35);
    const dropFootY = footDrop * Math.pow(nzFoot, 1.45);
    const totalDrop = Math.max(dropSideY, dropFootY) + Math.min(dropSideY, dropFootY) * 0.25;

    // Pull draped outer skirt slightly inward toward mattress flanks so fabric hangs vertically
    if (nx > 0) {
      x -= Math.sign(x) * overhangW * 0.42 * Math.pow(nx, 1.5);
    }
    if (nzFoot > 0) {
      z -= overhangL * 0.40 * Math.pow(nzFoot, 1.5);
    }

    const u = x / halfTotW;
    const v = z / halfTotL;

    // Baffle box quilting + gentle natural asymmetrical diagonal cloth ripples
    const baffle =
      Math.abs(Math.sin(u * Math.PI * 3.0)) * Math.abs(Math.sin(v * Math.PI * 3.0)) * 0.0085 * (1 - nx);
    const foldWave =
      (Math.sin(u * 4.5 + v * 3.2) * 0.007 + Math.cos(u * 7.8 - v * 5.0) * 0.004) * (1 - nx * 0.4);
    const hemRipple =
      (nx > 0.15 ? Math.sin(z * 16.0) * 0.006 * nx : 0) +
      (nzFoot > 0.15 ? Math.cos(x * 15.0) * 0.005 * nzFoot : 0);

    // Taper bottom thickness slightly at edges
    const pinch = 1.0 - 0.35 * Math.max(nx, nzFoot);
    const isTop = y > 0;
    y = y * pinch - totalDrop + (isTop ? baffle + foldWave : 0) + hemRipple * 0.45;
    if (nx > 0.2) {
      x += Math.sign(x) * Math.sin(z * 16.0) * 0.007 * nx;
    }

    pos.setXYZ(i, x, y, z);
  }

  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates a draped textured foot throw blanket hugging the duvet with woven edge ripples.
 */
function createDrapedThrowGeometry(
  bedTopW: number,
  throwL: number,
  sideDrop = 0.175
): THREE.BufferGeometry {
  const totalW = bedTopW + 0.12;
  const thick = 0.022;
  const geo = new THREE.BoxGeometry(totalW, thick, throwL, 28, 2, 14);
  const pos = geo.attributes.position;

  const halfMatW = bedTopW / 2 + 0.025;
  const halfTotW = totalW / 2;
  const overhangW = Math.max(0.02, halfTotW - halfMatW);

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    const z = pos.getZ(i);

    const absX = Math.abs(x);
    const excessX = Math.max(0, absX - halfMatW);
    const nx = Math.min(1, excessX / overhangW);

    const dropY = sideDrop * Math.pow(nx, 1.32);
    if (nx > 0) {
      x -= Math.sign(x) * overhangW * 0.45 * Math.pow(nx, 1.5);
    }

    const u = x / halfTotW;
    const v = z / (throwL / 2);
    // Crisp ribbed knit texture wave + organic soft fold across top
    const rib = Math.sin(z * 54.0) * 0.0022;
    const drapeRipple = Math.sin(u * 6.0 + v * 2.5) * 0.0055 * (1 - nx * 0.35);
    const skirtFold = nx > 0.15 ? Math.sin(z * 22.0) * 0.0055 * nx : 0;

    y = y * (1 - 0.25 * nx) - dropY + (y > 0 ? rib + drapeRipple : 0);
    if (nx > 0.2) {
      x += Math.sign(x) * skirtFold;
    }
    pos.setXYZ(i, x, y, z);
  }

  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a turned sculpted bedside table lamp with fluted ceramic amphora body,
 * brushed brass neck ring & stem, translucent glowing drum shade, and finial.
 */
function buildSculptedCeramicLamp(materials: MaterialLibrary): THREE.Group {
  const lamp = new THREE.Group();
  const brassMat = materials.brassHandleMaterial || materials.metalTrimMaterial;
  const ceramicMat = materials.ceramicVesselMaterial || materials.whiteInteriorWallMaterial;

  // 1. Turned amphora ceramic base via LatheGeometry
  const amphoraProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.036, 0.0),
    new THREE.Vector2(0.042, 0.015),
    new THREE.Vector2(0.052, 0.048),
    new THREE.Vector2(0.048, 0.085),
    new THREE.Vector2(0.030, 0.118),
    new THREE.Vector2(0.022, 0.132),
    new THREE.Vector2(0.0, 0.134),
  ];
  const baseMesh = new THREE.Mesh(new THREE.LatheGeometry(amphoraProfile, 24), ceramicMat);
  baseMesh.castShadow = true;
  baseMesh.receiveShadow = true;

  // 2. Brushed brass base foot ring & collar stem
  const footRing = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.040, 0.008, 20), brassMat);
  footRing.position.y = 0.004;

  const neckCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.026, 0.014, 18), brassMat);
  neckCollar.position.y = 0.136;

  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.042, 12), brassMat);
  stem.position.y = 0.16;

  // 3. Tapered linen drum shade (open hollow profile with glowing diffuser inside)
  const shadeProfile = [
    new THREE.Vector2(0.072, 0.0),
    new THREE.Vector2(0.056, 0.125),
  ];
  const outerShadeGeo = new THREE.LatheGeometry(shadeProfile, 28);
  const shadeMat = materials.sofaBoucleMaterial
    ? materials.sofaBoucleMaterial.clone()
    : materials.lampGlowMaterial.clone();
  shadeMat.side = THREE.DoubleSide;
  if ('emissive' in shadeMat) {
    (shadeMat as THREE.MeshStandardMaterial).emissive = new THREE.Color('#fef3c7');
    (shadeMat as THREE.MeshStandardMaterial).emissiveIntensity = 0.34;
  }
  const outerShade = new THREE.Mesh(outerShadeGeo, shadeMat);
  outerShade.position.y = 0.168;
  outerShade.castShadow = true;

  // Inner warm glowing diffuser core
  const innerGlow = new THREE.Mesh(
    new THREE.CylinderGeometry(0.036, 0.048, 0.095, 18),
    materials.lampGlowMaterial
  );
  innerGlow.position.y = 0.222;

  // Top & bottom brass shade trim rings + top finial
  const topRim = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.0025, 8, 28), brassMat);
  topRim.rotation.x = Math.PI / 2;
  topRim.position.y = 0.293;

  const botRim = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.0025, 8, 28), brassMat);
  botRim.rotation.x = Math.PI / 2;
  botRim.position.y = 0.168;

  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.009, 12, 10), brassMat);
  finial.position.y = 0.304;

  lamp.add(baseMesh, footRing, neckCollar, stem, outerShade, innerGlow, topRim, botRim, finial);
  return lamp;
}

/**
 * Builds a complete, Blender Cycles ArchViz-detailed bed suite (frame, sculpted mattress,
 * baffled draped duvet, turned-down sheet cuff, fringed throw blanket, 5 tiered sculpted
 * pillows, channel-tufted timber-framed headboard with sconces, and detailed nightstands).
 */
export function buildRealisticBed(
  target: THREE.Group,
  materials: MaterialLibrary,
  opts: RealisticBedOptions
): THREE.Group {
  const grp = new THREE.Group();
  grp.position.set(opts.cx, opts.floorY, opts.cz);
  grp.rotation.y =
    opts.facing === 'east'
      ? Math.PI / 2
      : opts.facing === 'west'
      ? -Math.PI / 2
      : opts.facing === 'north'
      ? Math.PI
      : 0;

  const bedW = opts.bedW;
  const bedL = opts.bedL;
  const woodMat = materials.nightstandWoodMaterial || materials.sofaWoodFrameMaterial || materials.chassisMaterial;
  const legMat = materials.sofaLegMaterial || materials.chassisMaterial;
  const brassMat = materials.brassHandleMaterial || materials.metalTrimMaterial;
  const cushionMat = materials.sofaBoucleMaterial || materials.bedLinenMaterial;
  const linenMat = materials.bedLinenMaterial;
  const duvetMat = materials.bedDuvetMaterial;
  const throwMat = materials.bedAccentThrowMaterial || materials.sofaThrowBlanketMaterial;
  const darkGrooveMat = materials.chassisMaterial;

  // =========================================================================
  // 1. FLOATING RECESSED PLINTH, TAPERED LEGS WITH BRASS FERRULES & UNDERGLOW
  // =========================================================================
  const legH = 0.115;
  const plinthBox = new THREE.Mesh(
    new RoundedBoxGeometry(bedW - 0.24, 0.048, bedL - 0.22, 2, 0.012),
    legMat
  );
  plinthBox.position.set(0, 0.105, 0.01);
  plinthBox.castShadow = true;
  plinthBox.receiveShadow = true;
  grp.add(plinthBox);

  // Subtle warm under-bed floor halo LED strip recessed beneath platform
  const underLed = new THREE.Mesh(
    new THREE.BoxGeometry(bedW - 0.34, 0.008, bedL - 0.32),
    materials.ledStripMaterial
  );
  underLed.position.set(0, 0.082, 0.01);
  grp.add(underLed);

  // 4 outward-splayed solid tapered corner feet with spun brass ferrule tips
  const legX = bedW / 2 - 0.13;
  const legZRear = -bedL / 2 + 0.14;
  const legZFront = bedL / 2 - 0.13;
  [
    [-legX, legZRear, -1, -1],
    [legX, legZRear, 1, -1],
    [-legX, legZFront, -1, 1],
    [legX, legZFront, 1, 1],
  ].forEach(([lx, lz, sx, sz]) => {
    const legAssembly = new THREE.Group();
    legAssembly.position.set(lx, 0, lz);
    legAssembly.rotation.z = -sx * 0.07;
    legAssembly.rotation.x = sz * 0.07;

    const legShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.015, legH, 14), woodMat);
    legShaft.position.y = legH / 2;
    legShaft.castShadow = true;

    const brassTip = new THREE.Mesh(new THREE.CylinderGeometry(0.0165, 0.0145, 0.026, 14), brassMat);
    brassTip.position.y = 0.013;

    legAssembly.add(legShaft, brassTip);
    grp.add(legAssembly);
  });

  // =========================================================================
  // 2. MITERED BEVELED TIMBER PLATFORM + UPHOLSTERED SIDE RAIL INLAY
  // =========================================================================
  const platformH = 0.108;
  const platformBottomY = 0.125;
  const platformTopY = platformBottomY + platformH; // 0.233
  const platformCenterY = platformBottomY + platformH / 2;

  const platform = new THREE.Mesh(
    new RoundedBoxGeometry(bedW, platformH, bedL, 3, 0.018),
    woodMat
  );
  platform.position.set(0, platformCenterY, 0);
  platform.castShadow = true;
  platform.receiveShadow = true;
  grp.add(platform);

  // Softly upholstered inset trim collar wrapped around timber platform
  const railBand = new THREE.Mesh(
    new RoundedBoxGeometry(bedW + 0.016, 0.044, bedL + 0.014, 3, 0.014),
    cushionMat
  );
  railBand.position.set(0, platformTopY - 0.028, 0.004);
  railBand.castShadow = true;
  railBand.receiveShadow = true;
  grp.add(railBand);

  // =========================================================================
  // 3. ARCHITECTURAL CHANNEL-TUFTED HEADBOARD + TIMBER SURROUND + SCONCES
  // =========================================================================
  const headZ = -bedL / 2 + 0.036;
  const hbHeight = opts.headboardHeight || 0.96;
  const hbBottomY = platformBottomY + 0.01;
  const hbCenterY = hbBottomY + hbHeight / 2;
  const hbOuterW = bedW + 0.08;

  // Beveled hardwood headboard backing surround
  const hbFrame = new THREE.Mesh(
    new RoundedBoxGeometry(hbOuterW, hbHeight, 0.056, 3, 0.014),
    woodMat
  );
  hbFrame.position.set(0, hbCenterY, headZ);
  hbFrame.castShadow = true;
  hbFrame.receiveShadow = true;
  grp.add(hbFrame);

  // Recessed dark reveal frame + brushed brass upper inlay bar
  const hbInsetTopTrim = new THREE.Mesh(
    new THREE.BoxGeometry(hbOuterW - 0.04, 0.012, 0.012),
    brassMat
  );
  hbInsetTopTrim.position.set(0, hbBottomY + hbHeight - 0.028, headZ + 0.028);
  grp.add(hbInsetTopTrim);

  // Warm concealed overhead backlight glow strip tucked along headboard crest
  const hbGlowStrip = new THREE.Mesh(
    new THREE.BoxGeometry(hbOuterW - 0.14, 0.010, 0.010),
    materials.ledStripMaterial
  );
  hbGlowStrip.position.set(0, hbBottomY + hbHeight - 0.008, headZ - 0.026);
  grp.add(hbGlowStrip);

  // Vertical channel-tufted plush bouclé upholstered panels with crisp deep seams
  const channelCount = bedW >= 1.50 ? 8 : 6;
  const channelAreaW = hbOuterW - 0.068;
  const channelGap = 0.009;
  const channelW = (channelAreaW - channelGap * (channelCount + 1)) / channelCount;
  const channelH = hbHeight - 0.24;
  const channelCenterY = hbBottomY + 0.20 + channelH / 2;

  for (let ci = 0; ci < channelCount; ci++) {
    const cxOff = -channelAreaW / 2 + channelGap + channelW / 2 + ci * (channelW + channelGap);
    const channelPanel = new THREE.Mesh(
      new RoundedBoxGeometry(channelW, channelH, 0.052, 3, 0.018),
      cushionMat
    );
    channelPanel.position.set(cxOff, channelCenterY, headZ + 0.036);
    channelPanel.castShadow = true;
    channelPanel.receiveShadow = true;
    grp.add(channelPanel);

    if (ci < channelCount - 1) {
      const seam = new THREE.Mesh(
        new THREE.BoxGeometry(channelGap * 0.85, channelH - 0.02, 0.022),
        darkGrooveMat
      );
      seam.position.set(cxOff + channelW / 2 + channelGap / 2, channelCenterY, headZ + 0.030);
      grp.add(seam);
    }
  }

  // Twin articulated brushed-brass architectural bedside reading sconces mounted on headboard stiles
  [-hbOuterW * 0.44, hbOuterW * 0.44].forEach((sx) => {
    const sconce = new THREE.Group();
    sconce.position.set(sx, hbBottomY + hbHeight - 0.16, headZ + 0.052);

    const backplate = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.012, 16), darkGrooveMat);
    backplate.rotation.x = Math.PI / 2;

    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.042, 10), brassMat);
    arm.rotation.x = Math.PI / 2;
    arm.position.set(0, 0, 0.022);

    const spotHood = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.019, 0.054, 16), brassMat);
    spotHood.rotation.x = 0.52;
    spotHood.position.set(0, -0.012, 0.042);

    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.008, 14), materials.lampGlowMaterial);
    lens.rotation.x = 0.52;
    lens.position.set(0, -0.032, 0.054);

    sconce.add(backplate, arm, spotHood, lens);
    grp.add(sconce);
  });

  // =========================================================================
  // 4. ORTHOPEDIC PILLOW-TOP MATTRESS + PIPED WELT SEAMS
  // =========================================================================
  const matW = bedW - 0.06;
  const matL = bedL - 0.095;
  const matZ = 0.022;
  const matH = 0.165;
  const matCenterY = platformTopY + matH / 2 - 0.004;
  const matTopBaseY = matCenterY + matH / 2; // ~0.394

  const mattress = new THREE.Mesh(
    new RoundedBoxGeometry(matW, matH, matL, 4, 0.032),
    linenMat
  );
  mattress.position.set(0, matCenterY, matZ);
  mattress.castShadow = true;
  mattress.receiveShadow = true;
  grp.add(mattress);

  // Subtle side quilted tape-edge piping cord framing mattress pillow-top seam
  const seamRim = new THREE.Mesh(
    new RoundedBoxGeometry(matW + 0.008, 0.010, matL + 0.008, 2, 0.004),
    duvetMat
  );
  seamRim.position.set(0, matTopBaseY - 0.006, matZ);
  grp.add(seamRim);

  // Sculpted quilted pillow-top crown resting on main mattress
  const ptGeo = createQuiltedPillowTopGeometry(matW - 0.016, 0.042, matL - 0.016);
  const pillowTop = new THREE.Mesh(ptGeo, linenMat);
  pillowTop.position.set(0, matTopBaseY + 0.018, matZ);
  pillowTop.castShadow = true;
  pillowTop.receiveShadow = true;
  grp.add(pillowTop);

  const mattressDeckY = matTopBaseY + 0.038; // Top surface where bedding sits (~0.432 above floorY)

  // =========================================================================
  // 5. SCULPTED BAFFLE-BOX DRAPED DUVET + TURNED-DOWN LINEN CUFF + THROW
  // =========================================================================
  const duvetL = matL * 0.66;
  const duvetCenterZ = matZ + (matL / 2 - duvetL / 2) + 0.008;

  const duvetGeo = createDrapedDuvetGeometry(matW, duvetL, 0.145, 0.115);
  const duvet = new THREE.Mesh(duvetGeo, duvetMat);
  duvet.position.set(0, mattressDeckY + 0.022, duvetCenterZ);
  duvet.castShadow = true;
  duvet.receiveShadow = true;
  grp.add(duvet);

  // Turned-down crisp white linen sheet collar with folded cuff pleats along the duvet fold
  const cuffGeo = createDrapedDuvetGeometry(matW + 0.01, 0.18, 0.125, 0.0);
  const turnOverCuff = new THREE.Mesh(cuffGeo, linenMat);
  turnOverCuff.position.set(0, mattressDeckY + 0.034, duvetCenterZ - duvetL / 2 + 0.065);
  turnOverCuff.castShadow = true;
  turnOverCuff.receiveShadow = true;
  grp.add(turnOverCuff);

  // Sculpted textured accent throw blanket draped across foot of duvet + woven fringe tassels
  const throwL = Math.max(0.32, matL * 0.23);
  const throwZ = matZ + matL / 2 - throwL / 2 - 0.06;
  const throwGeo = createDrapedThrowGeometry(matW, throwL, 0.175);
  const throwBlanket = new THREE.Mesh(throwGeo, throwMat);
  throwBlanket.position.set(0, mattressDeckY + 0.050, throwZ);
  throwBlanket.castShadow = true;
  throwBlanket.receiveShadow = true;
  grp.add(throwBlanket);

  // Delicate woven tassel fringe knots hanging along left & right draped throw hems
  const tasselCount = 5;
  [-1, 1].forEach((sideX) => {
    for (let ti = 0; ti < tasselCount; ti++) {
      const tz = throwZ - throwL / 2 + 0.035 + (ti / (tasselCount - 1)) * (throwL - 0.07);
      const tassel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0045, 0.0065, 0.036, 6),
        linenMat
      );
      tassel.position.set(sideX * (matW / 2 + 0.044), mattressDeckY - 0.132, tz);
      grp.add(tassel);
    }
  });

  // =========================================================================
  // 6. TIERED SCULPTED FEATHER PILLOWS + PIPING + CENTRAL LUMBAR CUSHION
  // =========================================================================
  const euroSpreadX = bedW * 0.235;
  const euroW = Math.min(0.56, bedW * 0.41);
  const euroGeoL = createPlumpPillowGeometry(euroW, 0.13, 0.38, 1.1);
  const euroGeoR = createPlumpPillowGeometry(euroW, 0.13, 0.38, 2.4);
  const euroPipeGeo = createPillowPipingGeometry(euroW, 0.38, 0.004);

  [-1, 1].forEach((side, idx) => {
    // 6A. Euro Sham Cushions leaning against channel headboard
    const shamGrp = new THREE.Group();
    shamGrp.position.set(side * euroSpreadX, mattressDeckY + 0.135, headZ + 0.165);
    shamGrp.rotation.x = 1.12;
    shamGrp.rotation.y = side * -0.04;
    const sham = new THREE.Mesh(idx === 0 ? euroGeoL : euroGeoR, duvetMat);
    sham.castShadow = true;
    sham.receiveShadow = true;
    const shamPipe = new THREE.Mesh(euroPipeGeo, linenMat);
    shamGrp.add(sham, shamPipe);
    grp.add(shamGrp);

    // 6B. Plush White Down Sleeping Pillows with crisp pinched seams & subtle tilt
    const sleepW = Math.min(0.54, bedW * 0.39);
    const sleepGeo = createPlumpPillowGeometry(sleepW, 0.125, 0.34, idx * 3.1 + 0.5);
    const sleepPipeGeo = createPillowPipingGeometry(sleepW, 0.34, 0.0038);
    const sleepGrp = new THREE.Group();
    sleepGrp.position.set(side * euroSpreadX, mattressDeckY + 0.068, headZ + 0.295);
    sleepGrp.rotation.x = 0.24;
    sleepGrp.rotation.z = side * 0.025;
    const pillow = new THREE.Mesh(sleepGeo, linenMat);
    pillow.castShadow = true;
    pillow.receiveShadow = true;
    const pipe = new THREE.Mesh(sleepPipeGeo, duvetMat);
    sleepGrp.add(pillow, pipe);
    grp.add(sleepGrp);
  });

  // 6C. Sculpted Tailored Center Accent Lumbar Cushion with Twin Tufted Buttons
  const lumbarW = Math.min(0.52, bedW * 0.42);
  const lumbarGeo = createPlumpPillowGeometry(lumbarW, 0.115, 0.22, 4.7);
  const lumbarPipeGeo = createPillowPipingGeometry(lumbarW, 0.22, 0.0042);
  const lumbarGrp = new THREE.Group();
  lumbarGrp.position.set(0, mattressDeckY + 0.088, headZ + 0.435);
  lumbarGrp.rotation.x = 0.58;

  const lumbarBody = new THREE.Mesh(lumbarGeo, throwMat);
  lumbarBody.castShadow = true;
  lumbarBody.receiveShadow = true;
  const lumbarPipe = new THREE.Mesh(lumbarPipeGeo, cushionMat);
  lumbarGrp.add(lumbarBody, lumbarPipe);

  [-lumbarW * 0.18, lumbarW * 0.18].forEach((bx) => {
    const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.010, 0.012, 12), cushionMat);
    btn.position.set(bx, 0.036, 0);
    lumbarGrp.add(btn);
  });
  grp.add(lumbarGrp);

  // =========================================================================
  // 7. BEVELED NIGHTSTANDS + TURNED CERAMIC LAMPS + HARDCOVER BOOKS + MUG
  // =========================================================================
  const nsSize = opts.nightstandSize || 0.30;
  const isStandingNs = opts.nightstandStyle === 'standing';
  const nsTopY = isStandingNs ? 0.385 : 0.375;

  const buildNightstand = (side: -1 | 1) => {
    const nsX = side * (bedW / 2 + nsSize / 2 + 0.055);
    const nsZ = headZ + nsSize / 2 + 0.065;
    const nsGrp = new THREE.Group();
    nsGrp.position.set(nsX, 0, nsZ);

    const bodyH = isStandingNs ? 0.28 : 0.145;
    const bodyCenterY = nsTopY - bodyH / 2;

    if (isStandingNs) {
      [-nsSize * 0.34, nsSize * 0.34].forEach((lx) => {
        [-nsSize * 0.34, nsSize * 0.34].forEach((lz) => {
          const nsLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.008, nsTopY - bodyH, 10), legMat);
          nsLeg.position.set(lx, (nsTopY - bodyH) / 2, lz);
          nsLeg.castShadow = true;
          nsGrp.add(nsLeg);
        });
      });
    }

    // Beveled mitered timber cabinet carcass
    const carcass = new THREE.Mesh(
      new RoundedBoxGeometry(nsSize, bodyH, nsSize, 3, 0.012),
      woodMat
    );
    carcass.position.y = bodyCenterY;
    carcass.castShadow = true;
    carcass.receiveShadow = true;
    nsGrp.add(carcass);

    // Inset drawer face + recessed shadow reveal + sleek brushed-brass drawer pull
    const drawerFace = new THREE.Mesh(
      new RoundedBoxGeometry(nsSize - 0.024, bodyH * 0.70, 0.012, 2, 0.005),
      cushionMat
    );
    drawerFace.position.set(0, bodyCenterY, nsSize / 2 + 0.003);
    nsGrp.add(drawerFace);

    const drawerPull = new THREE.Mesh(
      new THREE.BoxGeometry(nsSize * 0.36, 0.009, 0.014),
      brassMat
    );
    drawerPull.position.set(0, bodyCenterY + bodyH * 0.12, nsSize / 2 + 0.012);
    nsGrp.add(drawerPull);

    // Turned Ceramic Amphora Table Lamp with translucent glow drum shade
    const lamp = buildSculptedCeramicLamp(materials);
    lamp.position.set(-side * nsSize * 0.10, nsTopY, -nsSize * 0.12);
    lamp.scale.setScalar(nsSize < 0.27 ? 0.84 : 1.0);
    nsGrp.add(lamp);

    // Stack of 2 architectural hardcover books + tiny espresso ceramic tumbler
    const bk1 = new THREE.Mesh(
      new RoundedBoxGeometry(nsSize * 0.42, 0.018, nsSize * 0.50, 2, 0.003),
      duvetMat
    );
    bk1.position.set(side * nsSize * 0.18, nsTopY + 0.009, nsSize * 0.16);
    bk1.rotation.y = side * 0.14;
    bk1.castShadow = true;

    const bk2 = new THREE.Mesh(
      new RoundedBoxGeometry(nsSize * 0.36, 0.015, nsSize * 0.44, 2, 0.003),
      linenMat
    );
    bk2.position.set(side * nsSize * 0.18, nsTopY + 0.025, nsSize * 0.16);
    bk2.rotation.y = side * -0.08;
    bk2.castShadow = true;

    const mug = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.015, 0.040, 14),
      materials.ceramicVesselMaterial || linenMat
    );
    mug.position.set(-side * nsSize * 0.22, nsTopY + 0.020, nsSize * 0.22);
    mug.castShadow = true;

    nsGrp.add(bk1, bk2, mug);
    grp.add(nsGrp);
  };

  if (opts.nightstandLeft) buildNightstand(-1);
  if (opts.nightstandRight) buildNightstand(1);

  target.add(grp);
  return grp;
}
