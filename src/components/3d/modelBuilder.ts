import * as THREE from 'three';
import { CustomizationState, LightingMode, ModelSpecification, FloorPlanId, ContainerWindowSize, CurtainStyleId, VenetianBlindColorId } from '../../types';
import { MaterialLibrary } from './materials';
import {
  CONTAINER_WINDOW_SIZE_OPTIONS,
  hasActiveContainerWindows,
  resolveContainerWindowsConfig,
} from '../../data/options';

const MODEL_BUILDER_TEX_CACHE = new Map<string, THREE.CanvasTexture>();

function getCachedModelBuilderTexture(
  key: string,
  createFn: () => THREE.CanvasTexture | null
): THREE.CanvasTexture | null {
  const cached = MODEL_BUILDER_TEX_CACHE.get(key);
  if (cached) return cached;
  const tex = createFn();
  if (tex) {
    tex.userData.__cachedProcedural = true;
    MODEL_BUILDER_TEX_CACHE.set(key, tex);
  }
  return tex;
}

export interface BuiltHomeModel {
  rootGroup: THREE.Group;
  roofGroup: THREE.Group;
  frontWallGroup: THREE.Group;
  interiorGroup: THREE.Group;
  solarGroup: THREE.Group;
  terraceGroup: THREE.Group;
  pergolaGroup: THREE.Group;
  satelliteGroup: THREE.Group;
  interiorLights: THREE.PointLight[];
  hotspotPositions: {
    walls: THREE.Vector3;
    glazing: THREE.Vector3;
    lighting: THREE.Vector3;
    flooring: THREE.Vector3;
    roof: THREE.Vector3;
    kitchenette: THREE.Vector3;
    bath: THREE.Vector3;
    bedroom: THREE.Vector3;
    living: THREE.Vector3;
  };
}

export function buildHomeModel(
  state: CustomizationState,
  materials: MaterialLibrary,
  lightingMode: LightingMode,
  currentModelSpec?: ModelSpecification | any
): BuiltHomeModel {
  const rootGroup = new THREE.Group();
  const roofGroup = new THREE.Group();
  const frontWallGroup = new THREE.Group();
  const interiorGroup = new THREE.Group();
  const solarGroup = new THREE.Group();
  const terraceGroup = new THREE.Group();
  const pergolaGroup = new THREE.Group();
  const satelliteGroup = new THREE.Group();
  const interiorLights: THREE.PointLight[] = [];

  // Determine Architectural Series
  const modelSeries: 'expandable' | 'space-capsule' | 'folding' | 'apple-cabin' | 'shipping-container' =
    currentModelSpec?.series ||
    (state.modelId.startsWith('expandable')
      ? 'expandable'
      : state.modelId.startsWith('shipping-container')
      ? 'shipping-container'
      : state.modelId.startsWith('space-capsule')
      ? 'space-capsule'
      : state.modelId.startsWith('folding') || state.modelId.startsWith('fast-assembly')
      ? 'folding'
      : 'apple-cabin');

  // Exact catalog-specified metric dimensions (Scale: 1 unit = 1 meter)
  let length = 5.8;
  let depth = 2.4;
  let height = 2.5;

  if (currentModelSpec?.dimensions?.lengthFt) {
    length = Number((currentModelSpec.dimensions.lengthFt * 0.3048).toFixed(2));
    depth = Number((currentModelSpec.dimensions.widthFt * 0.3048).toFixed(2));
    height = Number((currentModelSpec.dimensions.heightFt * 0.3048).toFixed(2));
  } else if (state.modelId === 'one-bedroom') {
    length = 10.0;
    depth = 3.5;
    height = 3.2;
  } else if (state.modelId === 'two-bedroom') {
    length = 11.8;
    depth = 2.2;
    height = 2.48;
  }

  // Model-specific hard catalog constraints
  const isAppleCabin = modelSeries === 'apple-cabin';
  const isShippingContainer = modelSeries === 'shipping-container';
  const isAC01 = state.modelId === 'studio' || state.modelId === 'apple-cabin-ac01';
  const isAC02 = state.modelId === 'one-bedroom' || state.modelId === 'apple-cabin-ac02';
  const isAC03 = state.modelId === 'apple-cabin-ac03';
  const isAC04 = state.modelId === 'two-bedroom' || state.modelId === 'apple-cabin-ac04';
  const isAD01 = state.modelId === 'apple-cabin-ad01';
  const isAD03 = state.modelId === 'apple-cabin-ad03';
  const isDuplex = isAD01 || isAD03;

  // Strict metric constraints for Wanhai Apple Cabin Architectural Series
  if (isAppleCabin) {
    if (isAC01) {
      length = 5.8;
      depth = 2.2;
      height = 2.48;
    } else if (isAC02) {
      length = 10.0;
      depth = 3.5;
      height = 3.2;
    } else if (isAC03) {
      length = 8.5;
      depth = 2.2;
      height = 2.48; // Cabin height: 2,480mm; total height with rooftop terrace railing: 3,360mm
    } else if (isAC04) {
      length = 11.8;
      depth = 2.2;
      height = 2.48;
    } else if (isAD01) {
      length = 5.8;
      depth = 2.2;
      height = 4.98; // Total height 4,980mm (two-storey modular duplex)
    } else if (isAD03) {
      length = 5.8;
      depth = 2.2;
      height = 4.96; // Total height 4,960mm (two-storey modular duplex)
    }
  } else if (isShippingContainer) {
    // Authentic High-Cube ISO Container Dimensions (8ft wide × 9.5ft tall)
    const is40Container = state.modelId.includes('40ft');
    length = is40Container ? 12.19 : 6.06;
    depth = 2.44;
    height = 2.90;
  }

  const isExpandable = modelSeries === 'expandable';
  const is10ft = state.modelId.includes('10ft');
  const is20ft = state.modelId.includes('20ft') || (!is10ft && !state.modelId.includes('30ft') && !state.modelId.includes('40ft') && isExpandable);
  const is30ft = state.modelId.includes('30ft');
  const is40ft = state.modelId.includes('40ft');
  const isFoldedMode = isExpandable && !!state.isFoldedTransportMode;

  // Rigid 2.2 m central transport core (Catalog constraint)
  const coreWidth = 2.2;
  // Deployed width across front elevation: 10FT: 5.9m; 20FT: 5.9m; 30FT: 6.4m; 40FT: 6.4m
  const deployedWidth = (is10ft || is20ft) ? 5.9 : 6.4;
  const expandableWidth = isFoldedMode ? coreWidth : deployedWidth;
  const wingWidth = (deployedWidth - coreWidth) / 2; // 1.85m for 10FT & 20FT, 2.1m for 30FT/40FT
  // House depth along container spine: 10FT: 3.1m; 20FT: 6.4m; 30FT: 9.0m; 40FT: 11.8m
  const houseDepth = is10ft ? 3.1 : (is20ft ? 6.4 : (is30ft ? 9.0 : 11.8));

  const spineWidth = 2.2; // Rigid 2.2 m central transport core
  const effectiveDepth = isFoldedMode ? spineWidth : depth;
  const wingDepth = Math.max(0.8, (depth - spineWidth) / 2);

  const wallThickness = 0.12;
  const chassisBeamSize = 0.14;
  const isNight = lightingMode === 'night-ambient';
  const isGolden = lightingMode === 'golden-hour';

  // Helper: ISO 1161 Standard Corner Casting Block (Cast steel corner lock with oval holes)
  const createIsoCornerCasting = (x: number, y: number, z: number, size = 0.16) => {
    const castingGroup = new THREE.Group();
    const boxMesh = new THREE.Mesh(
      new THREE.BoxGeometry(size, size, size),
      materials.isoCornerCastingMaterial || materials.q235SteelMaterial || materials.chassisMaterial
    );
    boxMesh.position.set(x, y, z);
    boxMesh.castShadow = true;
    castingGroup.add(boxMesh);

    // Oval apertures
    const apZ = new THREE.Mesh(
      new THREE.CylinderGeometry(size * 0.22, size * 0.22, 0.015, 12),
      materials.chassisMaterial
    );
    apZ.rotation.x = Math.PI / 2;
    apZ.position.set(x, y, z + (z > 0 ? size / 2 + 0.005 : -size / 2 - 0.005));
    castingGroup.add(apZ);

    return castingGroup;
  };

  // Helper: Detailed Powder-Coated White Indoor Mini-Split Evaporator Head
  const createDetailedIndoorAcUnit = (
    x: number,
    y: number,
    z: number,
    rotY = 0
  ) => {
    const indoorGroup = new THREE.Group();
    const inW = 0.88;
    const inH = 0.28;
    const inD = 0.19;

    const whiteBody = materials.acWhiteCasingMaterial || materials.countertopMaterial;
    const whiteTrim = materials.acWhiteTrimMaterial || materials.countertopMaterial;
    const darkAccent = materials.acShroudCavityMaterial || materials.chassisMaterial;

    // Main curved/stepped appliance-white body
    const casing = new THREE.Mesh(new THREE.BoxGeometry(inW, inH, inD), whiteBody);
    casing.castShadow = true;

    // Front decorative chamfered fascia plate
    const frontFace = new THREE.Mesh(
      new THREE.BoxGeometry(inW - 0.01, inH - 0.025, 0.014),
      whiteTrim
    );
    frontFace.position.set(0, 0.005, inD / 2 + 0.005);

    // Subtle horizontal chrome/silver accent pinstripe
    const trimLine = new THREE.Mesh(
      new THREE.BoxGeometry(inW - 0.04, 0.006, 0.018),
      materials.metalTrimMaterial
    );
    trimLine.position.set(0, -inH * 0.24, inD / 2 + 0.006);

    // Top recessed air intake louver slots
    const intakeGrille = new THREE.Mesh(
      new THREE.BoxGeometry(inW - 0.08, 0.016, inD - 0.05),
      darkAccent
    );
    intakeGrille.position.set(0, inH / 2 - 0.004, -0.005);

    // Bottom dark discharge channel + motorized white airflow vane
    const dischargeWell = new THREE.Mesh(
      new THREE.BoxGeometry(inW - 0.08, 0.032, 0.035),
      darkAccent
    );
    dischargeWell.position.set(0, -inH / 2 + 0.018, inD / 2 - 0.02);

    const airLouver = new THREE.Mesh(
      new THREE.BoxGeometry(inW - 0.07, 0.026, 0.038),
      whiteTrim
    );
    airLouver.rotation.x = 0.28;
    airLouver.position.set(0, -inH / 2 + 0.016, inD / 2 - 0.006);

    // Front digital temperature display & status LED
    const ledWindow = new THREE.Mesh(
      new THREE.BoxGeometry(0.085, 0.032, 0.005),
      darkAccent
    );
    ledWindow.position.set(inW * 0.30, 0.005, inD / 2 + 0.012);

    const ledDisplay = new THREE.Mesh(
      new THREE.BoxGeometry(0.055, 0.014, 0.004),
      materials.capsuleGlowMaterial || materials.ledStripMaterial
    );
    ledDisplay.position.set(inW * 0.30, 0.005, inD / 2 + 0.014);

    indoorGroup.add(
      casing,
      frontFace,
      trimLine,
      intakeGrille,
      dischargeWell,
      airLouver,
      ledWindow,
      ledDisplay
    );
    indoorGroup.position.set(x, y, z);
    indoorGroup.rotation.y = rotY;
    return indoorGroup;
  };

  // Helper: Detailed Powder-Coated White Outdoor Inverter AC Condenser Unit
  const createDetailedOutdoorAcUnit = (
    outX: number,
    outY: number,
    wallOuterZ: number,
    outW = 0.88,
    outH = 0.66,
    outD = 0.34,
    wallGap = 0.09
  ) => {
    const acGroup = new THREE.Group();
    const whiteMat = materials.acWhiteCasingMaterial || materials.countertopMaterial;
    const whiteTrim = materials.acWhiteTrimMaterial || materials.countertopMaterial;
    const darkCavity = materials.acShroudCavityMaterial || materials.chassisMaterial;
    const metalTrim = materials.metalTrimMaterial;
    const finMat = materials.acCoilFinsMaterial || materials.metalTrimMaterial;
    const copperMat = materials.acCopperMaterial || materials.brassHandleMaterial;
    const brassMat = materials.acBrassMaterial || materials.solarDecalMaterial;
    const rubberMat = materials.acRubberPadMaterial || materials.windowGasketMaterial;

    const fanX = -outW * 0.14;
    const fanY = 0.01;
    const fanR = 0.22;

    // 1. Rear & core appliance-white cabinet body (inset slightly from front fascia for deep fan well)
    const coreBodyD = outD - 0.065;
    const coreBody = new THREE.Mesh(
      new THREE.BoxGeometry(outW - 0.016, outH - 0.03, coreBodyD),
      whiteMat
    );
    coreBody.position.set(0, 0, -outD / 2 + coreBodyD / 2);
    coreBody.castShadow = true;
    coreBody.receiveShadow = true;
    acGroup.add(coreBody);

    // White right-side electrical bay filler extending flush to the front fascia
    const elecBayW = outW * 0.33;
    const elecBayBlock = new THREE.Mesh(
      new THREE.BoxGeometry(elecBayW, outH - 0.03, 0.045),
      whiteMat
    );
    elecBayBlock.position.set(outW / 2 - elecBayW / 2 - 0.008, 0, outD / 2 - 0.045);
    elecBayBlock.castShadow = true;
    acGroup.add(elecBayBlock);

    // 2. Extruded Powder-Coated White Front Fascia Panel with true circular fan cutout
    const frontShape = new THREE.Shape();
    const hw = outW / 2;
    const hh = outH / 2 - 0.012;
    const cr = 0.016;
    frontShape.moveTo(-hw + cr, -hh);
    frontShape.lineTo(hw - cr, -hh);
    frontShape.quadraticCurveTo(hw, -hh, hw, -hh + cr);
    frontShape.lineTo(hw, hh - cr);
    frontShape.quadraticCurveTo(hw, hh, hw - cr, hh);
    frontShape.lineTo(-hw + cr, hh);
    frontShape.quadraticCurveTo(-hw, hh, -hw, hh - cr);
    frontShape.lineTo(-hw, -hh + cr);
    frontShape.quadraticCurveTo(-hw, -hh, -hw + cr, -hh);

    const fanCutout = new THREE.Path();
    fanCutout.absarc(fanX, fanY, fanR, 0, Math.PI * 2, true);
    frontShape.holes.push(fanCutout);

    const frontPanelGeo = new THREE.ExtrudeGeometry(frontShape, {
      depth: 0.022,
      bevelEnabled: true,
      bevelThickness: 0.006,
      bevelSize: 0.006,
      bevelSegments: 2,
      curveSegments: 32,
    });
    const frontPanel = new THREE.Mesh(frontPanelGeo, whiteMat);
    frontPanel.position.set(0, 0, outD / 2 - 0.028);
    frontPanel.castShadow = true;
    frontPanel.receiveShadow = true;
    acGroup.add(frontPanel);

    // 3. Top Stamped White Overhanging Rain Hood + Recessed Shadow-Line Trim
    const topShadowGap = new THREE.Mesh(
      new THREE.BoxGeometry(outW - 0.004, 0.007, outD - 0.004),
      darkCavity
    );
    topShadowGap.position.set(0, outH / 2 - 0.012, 0);
    acGroup.add(topShadowGap);

    const topHood = new THREE.Mesh(
      new THREE.BoxGeometry(outW + 0.024, 0.024, outD + 0.02),
      whiteTrim
    );
    topHood.position.set(0, outH / 2 + 0.002, 0.002);
    topHood.castShadow = true;
    topHood.receiveShadow = true;
    acGroup.add(topHood);

    // 4. Stamped White Rolled Bottom Base Pan
    const baseTray = new THREE.Mesh(
      new THREE.BoxGeometry(outW + 0.012, 0.028, outD + 0.014),
      whiteTrim
    );
    baseTray.position.set(0, -outH / 2 + 0.002, 0);
    baseTray.castShadow = true;
    acGroup.add(baseTray);

    // 5. Deep Circular Fan Shroud Cavity + Swept Axial Impeller Blades + Molded White Venturi Ring
    const shroudWall = new THREE.Mesh(
      new THREE.CylinderGeometry(fanR + 0.016, fanR + 0.016, 0.048, 32, 1, true),
      darkCavity
    );
    shroudWall.rotation.x = Math.PI / 2;
    shroudWall.position.set(fanX, fanY, outD / 2 - 0.044);
    acGroup.add(shroudWall);

    const shroudBackDisk = new THREE.Mesh(
      new THREE.CircleGeometry(fanR + 0.018, 32),
      darkCavity
    );
    shroudBackDisk.position.set(fanX, fanY, outD / 2 - 0.066);
    acGroup.add(shroudBackDisk);

    // Motor rotor hub + stainless nut
    const motorHub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.052, 0.058, 0.028, 20),
      materials.chassisMaterial
    );
    motorHub.rotation.x = Math.PI / 2;
    motorHub.position.set(fanX, fanY, outD / 2 - 0.042);
    acGroup.add(motorHub);

    const spinnerCap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.02, 0.032, 0.012, 16),
      metalTrim
    );
    spinnerCap.rotation.x = Math.PI / 2;
    spinnerCap.position.set(fanX, fanY, outD / 2 - 0.026);
    acGroup.add(spinnerCap);

    // 3 Swept Pitched Condenser Fan Blades
    const fanBladeMat = materials.stairTreadMaterial || materials.chassisMaterial;
    for (let b = 0; b < 3; b++) {
      const bladePivot = new THREE.Group();
      bladePivot.position.set(fanX, fanY, outD / 2 - 0.042);
      bladePivot.rotation.z = (b * Math.PI * 2) / 3 + 0.35;

      const blade = new THREE.Mesh(
        new THREE.BoxGeometry(0.088, 0.165, 0.008),
        fanBladeMat
      );
      blade.position.set(0.015, 0.115, 0);
      blade.rotation.y = 0.42; // Aerodynamic pitch angle
      blade.rotation.z = -0.18; // Swept crescent tilt
      bladePivot.add(blade);
      acGroup.add(bladePivot);
    }

    // Stepped White Outer Venturi Rim framing circular exhaust opening
    const venturiRim = new THREE.Mesh(
      new THREE.TorusGeometry(fanR + 0.006, 0.012, 14, 36),
      whiteTrim
    );
    venturiRim.position.set(fanX, fanY, outD / 2 + 0.002);
    venturiRim.castShadow = true;
    acGroup.add(venturiRim);

    // Protective Concentric Wire Fan Guard (5 rings + 4 radial ribs + center medallion)
    const guardWireMat = materials.chassisMaterial;
    [0.068, 0.106, 0.144, 0.182, 0.216].forEach((r) => {
      const wireRing = new THREE.Mesh(
        new THREE.TorusGeometry(r, 0.0036, 8, 32),
        guardWireMat
      );
      wireRing.position.set(fanX, fanY, outD / 2 + 0.01);
      acGroup.add(wireRing);
    });

    [0, Math.PI / 2, Math.PI / 4, -Math.PI / 4].forEach((angle) => {
      const rib = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0035, 0.0035, fanR * 2 + 0.012, 6),
        guardWireMat
      );
      rib.position.set(fanX, fanY, outD / 2 + 0.009);
      rib.rotation.z = angle;
      acGroup.add(rib);
    });

    const centerBadge = new THREE.Mesh(
      new THREE.CylinderGeometry(0.034, 0.034, 0.007, 18),
      whiteTrim
    );
    centerBadge.rotation.x = Math.PI / 2;
    centerBadge.position.set(fanX, fanY, outD / 2 + 0.012);
    acGroup.add(centerBadge);

    // 6. Right-Side Stamped White Electrical Panel, Brand Nameplate & Indicator LED
    const seamStrip = new THREE.Mesh(
      new THREE.BoxGeometry(0.005, outH - 0.04, 0.005),
      darkCavity
    );
    seamStrip.position.set(outW * 0.125, 0, outD / 2 + 0.001);
    acGroup.add(seamStrip);

    const specPlate = new THREE.Mesh(
      new THREE.BoxGeometry(0.145, 0.042, 0.006),
      materials.acBadgeMaterial || darkCavity
    );
    specPlate.position.set(outW * 0.30, outH * 0.28, outD / 2 + 0.003);
    acGroup.add(specPlate);

    const statusLed = new THREE.Mesh(
      new THREE.SphereGeometry(0.006, 8, 8),
      materials.solarStatusLedMaterial || materials.ledStripMaterial
    );
    statusLed.position.set(outW * 0.40, outH * 0.28, outD / 2 + 0.004);
    acGroup.add(statusLed);

    // Stamped right-side access hatch + corner screws
    const accessDoor = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.24, 0.008),
      whiteTrim
    );
    accessDoor.position.set(outW * 0.30, -outH * 0.04, outD / 2 + 0.001);
    acGroup.add(accessDoor);

    [
      [outW * 0.22, outH * 0.06],
      [outW * 0.38, outH * 0.06],
      [outW * 0.22, -outH * 0.14],
      [outW * 0.38, -outH * 0.14],
    ].forEach(([sx, sy]) => {
      const screw = new THREE.Mesh(
        new THREE.CylinderGeometry(0.004, 0.004, 0.004, 8),
        metalTrim
      );
      screw.rotation.x = Math.PI / 2;
      screw.position.set(sx, sy, outD / 2 + 0.006);
      acGroup.add(screw);
    });

    // 7. Exposed Aluminum Condenser Coil Fins (Rear & Left Air-Intake) + Protective White Louvers
    const rearCoilFins = new THREE.Mesh(
      new THREE.BoxGeometry(outW - 0.14, outH - 0.08, 0.014),
      finMat
    );
    rearCoilFins.position.set(-0.04, 0, -outD / 2 - 0.002);
    acGroup.add(rearCoilFins);

    // Protective rear wire guard bars over the exposed aluminum fins
    [-0.18, 0, 0.18].forEach((ry) => {
      const rearWire = new THREE.Mesh(
        new THREE.CylinderGeometry(0.004, 0.004, outW - 0.12, 8),
        whiteTrim
      );
      rearWire.rotation.z = Math.PI / 2;
      rearWire.position.set(-0.04, ry, -outD / 2 - 0.012);
      acGroup.add(rearWire);
    });

    // Left intake coil core + stamped white louver slats
    const leftCoilFins = new THREE.Mesh(
      new THREE.BoxGeometry(0.012, outH - 0.10, outD - 0.10),
      finMat
    );
    leftCoilFins.position.set(-outW / 2 - 0.002, 0, -0.015);
    acGroup.add(leftCoilFins);

    for (let s = -4; s <= 4; s++) {
      const slat = new THREE.Mesh(
        new THREE.BoxGeometry(0.014, 0.01, outD - 0.09),
        whiteTrim
      );
      slat.position.set(-outW / 2 - 0.008, s * 0.052, -0.015);
      slat.rotation.z = -0.35;
      acGroup.add(slat);
    }

    // Recessed right & left side carry grips
    [-outW / 2 - 0.002, outW / 2 + 0.002].forEach((gx) => {
      const grip = new THREE.Mesh(
        new THREE.BoxGeometry(0.01, 0.045, 0.10),
        darkCavity
      );
      grip.position.set(gx, outH * 0.30, 0.02);
      acGroup.add(grip);
    });

    // 8. Right-Side Brass Service Valves, Bare Copper Stubs & White Insulated Line-Set Conduit
    const valveBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.042, 0.22, 0.14),
      whiteTrim
    );
    valveBox.position.set(outW / 2 + 0.016, -outH * 0.18, -0.04);
    valveBox.castShadow = true;
    acGroup.add(valveBox);

    [-0.14, -0.22].forEach((vy) => {
      const valve = new THREE.Mesh(
        new THREE.CylinderGeometry(0.016, 0.016, 0.036, 12),
        brassMat
      );
      valve.rotation.z = Math.PI / 2;
      valve.position.set(outW / 2 + 0.04, vy, -0.02);
      acGroup.add(valve);

      const copperStub = new THREE.Mesh(
        new THREE.CylinderGeometry(0.008, 0.008, 0.055, 10),
        copperMat
      );
      copperStub.rotation.z = Math.PI / 2;
      copperStub.position.set(outW / 2 + 0.055, vy, -0.02);
      acGroup.add(copperStub);
    });

    // Smooth curved twin insulated white refrigerant lines routing directly into wall gland flange
    const wallLocalZ = -(outD / 2 + wallGap);
    [0.018, -0.018].forEach((zOff, idx) => {
      const yOff = idx === 0 ? -0.14 : -0.22;
      const lineCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(outW / 2 + 0.075, yOff, -0.02 + zOff * 0.5),
        new THREE.Vector3(outW / 2 + 0.095, yOff + 0.05, -outD * 0.22 + zOff * 0.4),
        new THREE.Vector3(outW / 2 + 0.045, yOff + 0.22, wallLocalZ + 0.04),
        new THREE.Vector3(outW * 0.36, 0.14, wallLocalZ),
      ]);
      const lineTube = new THREE.Mesh(
        new THREE.TubeGeometry(lineCurve, 18, 0.014, 10, false),
        whiteTrim
      );
      lineTube.castShadow = true;
      acGroup.add(lineTube);
    });

    // Weatherproof white wall penetration gland collar flush against exterior wall
    const wallGland = new THREE.Mesh(
      new THREE.CylinderGeometry(0.044, 0.048, 0.032, 16),
      whiteTrim
    );
    wallGland.rotation.x = Math.PI / 2;
    wallGland.position.set(outW * 0.36, 0.14, wallLocalZ + 0.014);
    acGroup.add(wallGland);

    // Grey flexible condensate drain elbow exiting downward
    const drainCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(outW * 0.32, -outH / 2 - 0.01, -0.04),
      new THREE.Vector3(outW * 0.32, -outH / 2 - 0.10, -0.05),
      new THREE.Vector3(outW * 0.34, -outH / 2 - 0.16, -0.09),
    ]);
    const drainHose = new THREE.Mesh(
      new THREE.TubeGeometry(drainCurve, 10, 0.011, 8, false),
      metalTrim
    );
    acGroup.add(drainHose);

    // 9. Stamped White Condenser Feet + Powder-Coated White Heavy-Duty L-Brackets & Black Rubber Pads
    [-outW * 0.34, outW * 0.34].forEach((bx) => {
      // Condenser mounting foot
      const unitFoot = new THREE.Mesh(
        new THREE.BoxGeometry(0.068, 0.022, outD + 0.05),
        whiteTrim
      );
      unitFoot.position.set(bx, -outH / 2 - 0.018, 0);
      unitFoot.castShadow = true;
      acGroup.add(unitFoot);

      // Black EPDM rubber isolator pads + stainless hex bolts
      [-outD * 0.34, outD * 0.34].forEach((pz) => {
        const pad = new THREE.Mesh(
          new THREE.BoxGeometry(0.048, 0.014, 0.048),
          rubberMat
        );
        pad.position.set(bx, -outH / 2 - 0.036, pz);
        acGroup.add(pad);

        const bolt = new THREE.Mesh(
          new THREE.CylinderGeometry(0.007, 0.007, 0.016, 6),
          materials.windowHardwareMaterial || metalTrim
        );
        bolt.position.set(bx, -outH / 2 - 0.006, pz);
        acGroup.add(bolt);
      });

      // Horizontal bracket arm
      const hArm = new THREE.Mesh(
        new THREE.BoxGeometry(0.048, 0.034, outD + wallGap + 0.02),
        whiteMat
      );
      hArm.position.set(bx, -outH / 2 - 0.058, -wallGap / 2 - 0.01);
      hArm.castShadow = true;
      acGroup.add(hArm);

      // Vertical wall-mounted bracket plate flush on wallOuterZ
      const vArm = new THREE.Mesh(
        new THREE.BoxGeometry(0.052, 0.36, 0.026),
        whiteMat
      );
      vArm.position.set(bx, -outH / 2 - 0.18, wallLocalZ + 0.013);
      vArm.castShadow = true;
      acGroup.add(vArm);

      // Angled structural diagonal brace
      const brace = new THREE.Mesh(
        new THREE.BoxGeometry(0.032, 0.026, 0.28),
        whiteMat
      );
      brace.position.set(bx, -outH / 2 - 0.16, wallLocalZ + 0.11);
      brace.rotation.x = Math.PI / 4;
      acGroup.add(brace);
    });

    acGroup.position.set(outX, outY, wallOuterZ - outD / 2 - wallGap);
    acGroup.rotation.y = Math.PI;
    return acGroup;
  };

  // Helper: Mechanical Folding Leveling Jack Leg (for expanded wings)
  const createSupportJackLeg = (x: number, z: number, groundY = 0, floorY = 0.15) => {
    const legGroup = new THREE.Group();
    const legH = floorY - groundY;

    // Telescopic threaded screw post
    const postMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.045, legH, 12),
      materials.q235SteelMaterial || materials.chassisMaterial
    );
    postMesh.position.set(x, groundY + legH / 2, z);
    postMesh.castShadow = true;
    legGroup.add(postMesh);

    // Wide circular anti-sink foundation footpad
    const padMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.22, 0.035, 16),
      materials.isoCornerCastingMaterial || materials.chassisMaterial
    );
    padMesh.position.set(x, groundY + 0.018, z);
    padMesh.receiveShadow = true;
    legGroup.add(padMesh);

    // Manual mechanical adjustment crank pin
    const crankPin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.012, 0.16, 8),
      materials.metalTrimMaterial || materials.chassisMaterial
    );
    crankPin.rotation.z = Math.PI / 2;
    crankPin.position.set(x, groundY + legH * 0.65, z);
    legGroup.add(crankPin);

    return legGroup;
  };


  // =========================================================================
  // HELPER: ULTRA-DETAILED BROKEN-BRIDGE ARCHITECTURAL WINDOW UNIT
  // Features:
  // 1. True 4-sided hollow master frame in broken-bridge aluminum with projecting profile.
  // 2. Extruded projecting sub-sill with sloped drip overhang.
  // 3. Jet-black EPDM weatherstrip gasket seal border for crystal-clear visual frame-glass distinction.
  // 4. True hollow sash stiles & rails (NO solid boxes occluding glass!).
  // 5. High-clarity double-glazing insulated glass unit (IGU) centered in sash openings.
  // 6. Stainless steel hardware (cam latches, friction stay arms, flush slider pulls).
  // 7. Interior casing surround, interior stool apron, and sheer roller blind.
  // =========================================================================
  const createWindowTreatmentGroup = (params: {
    width: number;
    height: number;
    inZ: number;
    style: CurtainStyleId;
    venetianColor?: VenetianBlindColorId;
    dropBelow?: number;
  }) => {
    const grp = new THREE.Group();
    grp.name = `window-treatment-${params.style}`;
    const w = params.width;
    const h = params.height;
    const inZ = params.inZ;
    const dropBelow = params.dropBelow ?? 0.14;
    const daylightW = Math.max(0.24, w - 0.096);
    const daylightH = Math.max(0.24, h - 0.096);

    const rodMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.34,
      metalness: 0.72,
    });

    if (params.style === 'venetian-blind') {
      const venetianPalette =
        params.venetianColor === 'white'
          ? { slat: 0xf8fafc, rail: 0xffffff, cord: 0xe2e8f0, wand: 0xf1f5f9 }
          : params.venetianColor === 'walnut'
          ? { slat: 0x6f4a2e, rail: 0x452b18, cord: 0x334155, wand: 0x27272a }
          : params.venetianColor === 'charcoal'
          ? { slat: 0x27272a, rail: 0x18181b, cord: 0x52525b, wand: 0x18181b }
          : { slat: 0xd7b68d, rail: 0x735032, cord: 0x475569, wand: 0x1e293b };

      const isWhiteBlind = params.venetianColor === 'white';
      const slatMat = new THREE.MeshStandardMaterial({
        color: venetianPalette.slat,
        roughness: isWhiteBlind ? 0.36 : 0.52,
        metalness: 0.04,
      });
      const railWoodMat = new THREE.MeshStandardMaterial({
        color: venetianPalette.rail,
        roughness: isWhiteBlind ? 0.32 : 0.48,
        metalness: 0.06,
      });
      const cordMat = new THREE.MeshStandardMaterial({
        color: venetianPalette.cord,
        roughness: 0.65,
        metalness: 0.1,
      });
      const wandMat = new THREE.MeshStandardMaterial({
        color: venetianPalette.wand,
        roughness: 0.34,
        metalness: isWhiteBlind ? 0.12 : 0.45,
      });

      const blindW = Math.max(0.20, w - 0.07);
      const blindZ = inZ - 0.014;
      const headY = h / 2 - 0.032;

      // Top headrail cassette
      const headrail = new THREE.Mesh(
        new THREE.BoxGeometry(blindW, 0.034, 0.034),
        railWoodMat
      );
      headrail.position.set(0, headY, blindZ);
      headrail.castShadow = true;
      grp.add(headrail);

      // Horizontal tilting Venetian slats covering upper ~74% of window height
      const coverH = Math.max(0.18, daylightH * 0.74);
      const slatPitch = 0.034;
      const slatCount = Math.max(5, Math.floor(coverH / slatPitch));
      const slatGeo = new THREE.BoxGeometry(blindW - 0.012, 0.0036, 0.024);
      const startY = headY - 0.034;
      const endY = startY - (slatCount - 1) * slatPitch;

      for (let i = 0; i < slatCount; i++) {
        const sy = startY - i * slatPitch;
        const slat = new THREE.Mesh(slatGeo, slatMat);
        slat.position.set(0, sy, blindZ);
        slat.rotation.x = 0.42; // Crisp architectural tilt (~24°)
        slat.castShadow = true;
        grp.add(slat);
      }

      // Weighted bottom rail bar
      const bottomRail = new THREE.Mesh(
        new THREE.BoxGeometry(blindW, 0.016, 0.028),
        railWoodMat
      );
      bottomRail.position.set(0, endY - 0.018, blindZ);
      grp.add(bottomRail);

      // Vertical braided ladder cords
      const cordSpanH = headY - (endY - 0.018);
      const cordMidY = (headY + (endY - 0.018)) / 2;
      const cordXOffset = (blindW - 0.04) * 0.34;
      [-cordXOffset, cordXOffset].forEach((cx) => {
        [-0.010, 0.010].forEach((dz) => {
          const cord = new THREE.Mesh(
            new THREE.BoxGeometry(0.0028, cordSpanH, 0.0028),
            cordMat
          );
          cord.position.set(cx, cordMidY, blindZ + dz);
          grp.add(cord);
        });
      });

      // Right-hand tilt wand
      const wandLen = Math.min(0.58, coverH * 0.76);
      const wand = new THREE.Mesh(
        new THREE.CylinderGeometry(0.004, 0.004, wandLen, 8),
        wandMat
      );
      wand.position.set(blindW / 2 - 0.024, headY - 0.018 - wandLen / 2, blindZ - 0.018);
      grp.add(wand);

      return grp;
    }

    if (params.style === 'roman-linen-shade') {
      const shadeMat = new THREE.MeshStandardMaterial({
        color: 0xece6da, // Tailored oatmeal linen
        roughness: 0.9,
        metalness: 0.01,
      });
      const foldLineMat = new THREE.MeshStandardMaterial({
        color: 0xb6aea2,
        roughness: 0.88,
      });
      const hemMat = new THREE.MeshStandardMaterial({
        color: 0x78716c,
        roughness: 0.55,
      });

      const shadeW = Math.max(0.22, w - 0.068);
      const shadeZ = inZ - 0.016;
      const topY = h / 2 - 0.024;
      const dropH = Math.max(0.20, daylightH * 0.54);
      const numFolds = 5;
      const foldH = dropH / numFolds;

      const cassette = new THREE.Mesh(
        new THREE.BoxGeometry(shadeW, 0.032, 0.030),
        rodMat
      );
      cassette.position.set(0, topY, shadeZ);
      grp.add(cassette);

      for (let i = 0; i < numFolds; i++) {
        const fy = topY - 0.016 - (i + 0.5) * foldH;
        const zStep = -0.002 * i;
        const fold = new THREE.Mesh(
          new THREE.BoxGeometry(shadeW, foldH - 0.004, 0.014),
          shadeMat
        );
        fold.position.set(0, fy, shadeZ + zStep);
        fold.castShadow = true;
        grp.add(fold);

        const crease = new THREE.Mesh(
          new THREE.BoxGeometry(shadeW, 0.004, 0.017),
          foldLineMat
        );
        crease.position.set(0, fy - foldH / 2 + 0.002, shadeZ + zStep - 0.002);
        grp.add(crease);
      }

      const hemBar = new THREE.Mesh(
        new THREE.BoxGeometry(shadeW, 0.014, 0.020),
        hemMat
      );
      hemBar.position.set(0, topY - 0.016 - dropH, shadeZ - 0.008);
      grp.add(hemBar);
      return grp;
    }

    // Track-mounted Drapery Systems (Sheer Linen, Blackout Thermal, or Dual-Track Sheer + Blackout)
    const rodOverhang = Math.min(0.06, w * 0.08);
    const rodLen = w + rodOverhang * 2;
    const rodY = h / 2 + 0.040;
    const botY = -h / 2 - dropBelow;
    const curtainH = Math.max(0.32, rodY - botY - 0.015);
    const curtainMidY = (rodY + botY) / 2 - 0.005;

    const addArchitecturalRod = (rodZ: number, radius = 0.010) => {
      const rod = new THREE.Mesh(
        new THREE.CylinderGeometry(radius, radius, rodLen, 12),
        rodMat
      );
      rod.rotation.z = Math.PI / 2;
      rod.position.set(0, rodY, rodZ);
      grp.add(rod);

      // End brackets & decorative finials
      [-1, 1].forEach((dir) => {
        const finial = new THREE.Mesh(
          new THREE.CylinderGeometry(radius * 1.45, radius * 1.45, 0.018, 12),
          rodMat
        );
        finial.rotation.z = Math.PI / 2;
        finial.position.set(dir * (rodLen / 2 + 0.009), rodY, rodZ);

        const bracket = new THREE.Mesh(
          new THREE.BoxGeometry(0.014, 0.022, Math.abs(inZ - rodZ) + 0.012),
          rodMat
        );
        bracket.position.set(dir * (w / 2 + 0.012), rodY, (inZ + rodZ) / 2);
        grp.add(finial, bracket);
      });
    };

    const addPleatedPanel = (
      xStart: number,
      panelWidth: number,
      zCenter: number,
      pleatCount: number,
      mat: THREE.Material,
      pleatAmp = 0.011
    ) => {
      const stripW = panelWidth / pleatCount;
      const stripGeo = new THREE.BoxGeometry(stripW * 1.06, curtainH, 0.008);
      for (let i = 0; i < pleatCount; i++) {
        const px = xStart + (i + 0.5) * stripW;
        const zOff = (i % 2 === 0 ? 1 : -1) * pleatAmp;
        const strip = new THREE.Mesh(stripGeo, mat);
        strip.position.set(px, curtainMidY, zCenter + zOff);
        strip.rotation.y = (i % 2 === 0 ? 1 : -1) * 0.24;
        strip.castShadow = true;
        grp.add(strip);

        // Track ring
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(0.013, 0.0025, 6, 12),
          rodMat
        );
        ring.rotation.y = Math.PI / 2;
        ring.position.set(px, rodY, zCenter);
        grp.add(ring);
      }
    };

    if (params.style === 'dual-sheer-blackout') {
      const innerRodZ = inZ - 0.020;
      const outerRodZ = inZ - 0.042;
      addArchitecturalRod(innerRodZ, 0.008);
      addArchitecturalRod(outerRodZ, 0.010);

      const sheerMat = new THREE.MeshStandardMaterial({
        color: 0xfbf8f1,
        roughness: 0.92,
        metalness: 0.01,
        transparent: true,
        opacity: 0.58,
        side: THREE.DoubleSide,
      });
      const outerDrapeMat = new THREE.MeshStandardMaterial({
        color: 0x625a50, // Warm taupe-slate blackout outer stacks
        roughness: 0.88,
        metalness: 0.02,
        side: THREE.DoubleSide,
      });

      const innerSpanW = w * 0.86;
      const innerPleats = Math.max(8, Math.round(innerSpanW * 12));
      addPleatedPanel(-innerSpanW / 2, innerSpanW, innerRodZ, innerPleats, sheerMat, 0.006);

      const outerPanelW = Math.max(0.12, Math.min(0.30, w * 0.22));
      const outerPleats = Math.max(4, Math.round(outerPanelW * 24));
      addPleatedPanel(-w / 2 - rodOverhang * 0.35, outerPanelW, outerRodZ, outerPleats, outerDrapeMat, 0.010);
      addPleatedPanel(w / 2 + rodOverhang * 0.35 - outerPanelW, outerPanelW, outerRodZ, outerPleats, outerDrapeMat, 0.010);
      return grp;
    }

    const isBlackout = params.style === 'blackout-drapery';
    const rodZ = inZ - (isBlackout ? 0.036 : 0.032);
    addArchitecturalRod(rodZ, 0.010);

    const fabricMat = isBlackout
      ? new THREE.MeshStandardMaterial({
          color: 0x334155, // Tailored slate blackout fabric
          roughness: 0.88,
          metalness: 0.02,
          side: THREE.DoubleSide,
        })
      : new THREE.MeshStandardMaterial({
          color: 0xfaf6ee, // Translucent warm ivory Belgian sheer linen
          roughness: 0.92,
          metalness: 0.01,
          transparent: true,
          opacity: 0.76,
          side: THREE.DoubleSide,
        });

    const panelW = Math.max(0.14, Math.min(0.40, w * 0.27));
    const pleatsPerSide = Math.max(4, Math.round(panelW * 22));
    addPleatedPanel(-w / 2 - rodOverhang * 0.45, panelW, rodZ, pleatsPerSide, fabricMat, 0.011);
    addPleatedPanel(w / 2 + rodOverhang * 0.45 - panelW, panelW, rodZ, pleatsPerSide, fabricMat, 0.011);

    if (isBlackout) {
      // Subtle tailored tieback cinch collar
      const tieMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.75 });
      const tieY = curtainMidY - curtainH * 0.16;
      [-w / 2 - rodOverhang * 0.45 + panelW / 2, w / 2 + rodOverhang * 0.45 - panelW / 2].forEach((tx) => {
        const tie = new THREE.Mesh(new THREE.BoxGeometry(panelW + 0.012, 0.032, 0.028), tieMat);
        tie.position.set(tx, tieY, rodZ);
        grp.add(tie);
      });
    }

    return grp;
  };

  const createArchitecturalWindowUnit = (params: {
    type?: 'sliding' | 'casement' | 'tophanging' | 'overhanging';
    width?: number;
    height?: number;
    wallThickness?: number;
    isWhiteFrame?: boolean;
    hasBlinds?: boolean;
    curtainStyle?: CurtainStyleId;
    venetianColor?: VenetianBlindColorId;
    dropBelow?: number;
  }) => {
    const winGroup = new THREE.Group();
    const w = params.width ?? 0.92;
    const h = params.height ?? 0.92;
    const wallT = params.wallThickness ?? 0.075;
    const frameMat = params.isWhiteFrame
      ? materials.whiteDoorFrameMaterial
      : (materials.windowFrameMaterial || materials.darkDoorFrameMaterial || materials.q235SteelMaterial);
    const gasketMat = materials.windowGasketMaterial;
    const sillMat = params.isWhiteFrame
      ? materials.whiteDoorFrameMaterial
      : (materials.windowSillMaterial || materials.metalTrimMaterial);
    const glassMat = materials.glassMaterial;
    const hwMat = materials.windowHardwareMaterial || materials.metalTrimMaterial;

    const frameFace = 0.048; // 48mm broken-bridge profile face width
    const frameDepth = 0.084; // 84mm depth (projects ~22mm proud of exterior wall)
    const daylightW = w - 2 * frameFace; // ~0.824m
    const daylightH = h - 2 * frameFace; // ~0.824m

    // --- 1. Master Perimeter Frame (Hollow 4-Piece System) ---
    // Top lintel
    const topLintel = new THREE.Mesh(new THREE.BoxGeometry(w, frameFace, frameDepth), frameMat);
    topLintel.position.set(0, h / 2 - frameFace / 2, 0.006);
    topLintel.castShadow = true;

    // Bottom rail
    const bottomRail = new THREE.Mesh(new THREE.BoxGeometry(w, frameFace, frameDepth), frameMat);
    bottomRail.position.set(0, -h / 2 + frameFace / 2, 0.006);
    bottomRail.castShadow = true;

    // Left jamb
    const leftJamb = new THREE.Mesh(new THREE.BoxGeometry(frameFace, daylightH, frameDepth), frameMat);
    leftJamb.position.set(-w / 2 + frameFace / 2, 0, 0.006);
    leftJamb.castShadow = true;

    // Right jamb
    const rightJamb = new THREE.Mesh(new THREE.BoxGeometry(frameFace, daylightH, frameDepth), frameMat);
    rightJamb.position.set(w / 2 - frameFace / 2, 0, 0.006);
    rightJamb.castShadow = true;

    winGroup.add(topLintel, bottomRail, leftJamb, rightJamb);

    // --- 2. Extruded Architectural Sub-Sill (Sloped Drip Nose) ---
    const subSill = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.10, 0.038, 0.13),
      sillMat
    );
    subSill.position.set(0, -h / 2 - 0.016, 0.032);
    subSill.castShadow = true;
    winGroup.add(subSill);

    // --- 3. Master Frame EPDM Black Gasket Seal Border ---
    const gT = new THREE.Mesh(new THREE.BoxGeometry(daylightW, 0.007, 0.024), gasketMat);
    gT.position.set(0, daylightH / 2 - 0.0035, 0.016);
    const gB = new THREE.Mesh(new THREE.BoxGeometry(daylightW, 0.007, 0.024), gasketMat);
    gB.position.set(0, -daylightH / 2 + 0.0035, 0.016);
    const gL = new THREE.Mesh(new THREE.BoxGeometry(0.007, daylightH - 0.014, 0.024), gasketMat);
    gL.position.set(-daylightW / 2 + 0.0035, 0, 0.016);
    const gR = new THREE.Mesh(new THREE.BoxGeometry(0.007, daylightH - 0.014, 0.024), gasketMat);
    gR.position.set(daylightW / 2 - 0.0035, 0, 0.016);
    winGroup.add(gT, gB, gL, gR);

    // --- 4. Sashes & Insulated Glazing Units ---
    const winType = params.type || 'sliding';

    if (winType === 'casement') {
      // CASEMENT WINDOW (Center vertical mullion, fixed right sash, openable left sash)
      const cMullion = new THREE.Mesh(new THREE.BoxGeometry(0.038, daylightH, 0.055), frameMat);
      cMullion.position.set(0, 0, 0.008);
      winGroup.add(cMullion);

      const bayW = (daylightW - 0.038) / 2; // ~0.393m
      const bayH = daylightH - 0.012; // ~0.812m
      const pFace = 0.034;
      const pDepth = 0.028;

      // Right Bay (Fixed / Closed Sash)
      const rCenterX = 0.019 + bayW / 2;
      const rTop = new THREE.Mesh(new THREE.BoxGeometry(bayW, pFace, pDepth), frameMat);
      rTop.position.set(rCenterX, bayH / 2 - pFace / 2, 0.008);
      const rBottom = new THREE.Mesh(new THREE.BoxGeometry(bayW, pFace, pDepth), frameMat);
      rBottom.position.set(rCenterX, -bayH / 2 + pFace / 2, 0.008);
      const rLeft = new THREE.Mesh(new THREE.BoxGeometry(pFace, bayH - 2 * pFace, pDepth), frameMat);
      rLeft.position.set(rCenterX - bayW / 2 + pFace / 2, 0, 0.008);
      const rRight = new THREE.Mesh(new THREE.BoxGeometry(pFace, bayH - 2 * pFace, pDepth), frameMat);
      rRight.position.set(rCenterX + bayW / 2 - pFace / 2, 0, 0.008);

      const rGlassW = bayW - 2 * pFace - 0.006;
      const rGlassH = bayH - 2 * pFace - 0.006;
      const rGlass = new THREE.Mesh(new THREE.BoxGeometry(rGlassW, rGlassH, 0.014), glassMat);
      rGlass.position.set(rCenterX, 0, 0.008);
      rGlass.castShadow = true;

      // Gaskets for right sash
      const rGTop = new THREE.Mesh(new THREE.BoxGeometry(rGlassW, 0.005, 0.016), gasketMat);
      rGTop.position.set(rCenterX, rGlassH / 2 + 0.0025, 0.008);
      const rGBot = new THREE.Mesh(new THREE.BoxGeometry(rGlassW, 0.005, 0.016), gasketMat);
      rGBot.position.set(rCenterX, -rGlassH / 2 - 0.0025, 0.008);
      const rGL = new THREE.Mesh(new THREE.BoxGeometry(0.005, rGlassH, 0.016), gasketMat);
      rGL.position.set(rCenterX - rGlassW / 2 - 0.0025, 0, 0.008);
      const rGR = new THREE.Mesh(new THREE.BoxGeometry(0.005, rGlassH, 0.016), gasketMat);
      rGR.position.set(rCenterX + rGlassW / 2 + 0.0025, 0, 0.008);

      winGroup.add(rTop, rBottom, rLeft, rRight, rGlass, rGTop, rGBot, rGL, rGR);

      // Left Bay (Operable Casement Sash opened outward at ~26 degrees)
      const openAngle = (Math.PI / 180) * 26;
      const pivotX = -daylightW / 2 + 0.005;
      const leftSashGroup = new THREE.Group();
      leftSashGroup.position.set(pivotX, 0, 0.018);
      leftSashGroup.rotation.y = -openAngle;

      const lSashTop = new THREE.Mesh(new THREE.BoxGeometry(bayW, pFace, pDepth), frameMat);
      lSashTop.position.set(bayW / 2, bayH / 2 - pFace / 2, 0);
      const lSashBot = new THREE.Mesh(new THREE.BoxGeometry(bayW, pFace, pDepth), frameMat);
      lSashBot.position.set(bayW / 2, -bayH / 2 + pFace / 2, 0);
      const lSashLeft = new THREE.Mesh(new THREE.BoxGeometry(pFace, bayH - 2 * pFace, pDepth), frameMat);
      lSashLeft.position.set(pFace / 2, 0, 0);
      const lSashRight = new THREE.Mesh(new THREE.BoxGeometry(pFace, bayH - 2 * pFace, pDepth), frameMat);
      lSashRight.position.set(bayW - pFace / 2, 0, 0);

      const lGlass = new THREE.Mesh(new THREE.BoxGeometry(rGlassW, rGlassH, 0.014), glassMat);
      lGlass.position.set(bayW / 2, 0, 0);
      lGlass.castShadow = true;

      const lGTop = new THREE.Mesh(new THREE.BoxGeometry(rGlassW, 0.005, 0.016), gasketMat);
      lGTop.position.set(bayW / 2, rGlassH / 2 + 0.0025, 0);
      const lGBot = new THREE.Mesh(new THREE.BoxGeometry(rGlassW, 0.005, 0.016), gasketMat);
      lGBot.position.set(bayW / 2, -rGlassH / 2 - 0.0025, 0);
      const lGL = new THREE.Mesh(new THREE.BoxGeometry(0.005, rGlassH, 0.016), gasketMat);
      lGL.position.set(pFace + 0.0025, 0, 0);
      const lGR = new THREE.Mesh(new THREE.BoxGeometry(0.005, rGlassH, 0.016), gasketMat);
      lGR.position.set(bayW - pFace - 0.0025, 0, 0);

      // Ergonomic cam latch handle
      const camHandle = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.08, 0.03), hwMat);
      camHandle.position.set(bayW - 0.02, 0, 0.025);

      leftSashGroup.add(lSashTop, lSashBot, lSashLeft, lSashRight, lGlass, lGTop, lGBot, lGL, lGR, camHandle);
      winGroup.add(leftSashGroup);

      // Stainless steel friction stay arms (top and bottom)
      [bayH / 2 - 0.03, -bayH / 2 + 0.03].forEach((armY) => {
        const stayArm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.008, 0.008), hwMat);
        stayArm.rotation.y = -openAngle / 2;
        stayArm.position.set(pivotX + 0.08, armY, 0.035);
        winGroup.add(stayArm);
      });
    } else if (winType === 'tophanging') {
      // TOPHANGING (AWNING) WINDOW
      const openAngle = (Math.PI / 180) * 18;
      const aW = daylightW - 0.016;
      const aH = daylightH - 0.016;
      const pFace = 0.036;
      const pDepth = 0.028;
      const pivotY = daylightH / 2 - 0.008;

      const awningGroup = new THREE.Group();
      awningGroup.position.set(0, pivotY, 0.016);
      awningGroup.rotation.x = -openAngle;

      const aTop = new THREE.Mesh(new THREE.BoxGeometry(aW, pFace, pDepth), frameMat);
      aTop.position.set(0, -pFace / 2, 0);
      const aBot = new THREE.Mesh(new THREE.BoxGeometry(aW, pFace, pDepth), frameMat);
      aBot.position.set(0, -aH + pFace / 2, 0);
      const aLeft = new THREE.Mesh(new THREE.BoxGeometry(pFace, aH - 2 * pFace, pDepth), frameMat);
      aLeft.position.set(-aW / 2 + pFace / 2, -aH / 2, 0);
      const aRight = new THREE.Mesh(new THREE.BoxGeometry(pFace, aH - 2 * pFace, pDepth), frameMat);
      aRight.position.set(aW / 2 - pFace / 2, -aH / 2, 0);

      const aGlassW = aW - 2 * pFace - 0.006;
      const aGlassH = aH - 2 * pFace - 0.006;
      const aGlass = new THREE.Mesh(new THREE.BoxGeometry(aGlassW, aGlassH, 0.014), glassMat);
      aGlass.position.set(0, -aH / 2, 0);
      aGlass.castShadow = true;

      // Operator push bar
      const pushBar = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.022, 0.028), hwMat);
      pushBar.position.set(0, -aH + 0.035, 0.025);

      awningGroup.add(aTop, aBot, aLeft, aRight, aGlass, pushBar);
      winGroup.add(awningGroup);

      // Side scissor stay arms
      [-aW / 2 + 0.02, aW / 2 - 0.02].forEach((sX) => {
        const stay = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.16, 0.008), hwMat);
        stay.position.set(sX, -0.06, 0.035);
        stay.rotation.x = openAngle / 2;
        winGroup.add(stay);
      });
    } else if (winType === 'overhanging') {
      // OVERHANGING (HOPPER) WINDOW
      const openAngle = (Math.PI / 180) * 18;
      const hW = daylightW - 0.016;
      const hH = daylightH - 0.016;
      const pFace = 0.036;
      const pDepth = 0.028;
      const pivotY = -daylightH / 2 + 0.008;

      const hopperGroup = new THREE.Group();
      hopperGroup.position.set(0, pivotY, 0.016);
      hopperGroup.rotation.x = openAngle;

      const hpTop = new THREE.Mesh(new THREE.BoxGeometry(hW, pFace, pDepth), frameMat);
      hpTop.position.set(0, hH - pFace / 2, 0);
      const hpBot = new THREE.Mesh(new THREE.BoxGeometry(hW, pFace, pDepth), frameMat);
      hpBot.position.set(0, pFace / 2, 0);
      const hpLeft = new THREE.Mesh(new THREE.BoxGeometry(pFace, hH - 2 * pFace, pDepth), frameMat);
      hpLeft.position.set(-hW / 2 + pFace / 2, hH / 2, 0);
      const hpRight = new THREE.Mesh(new THREE.BoxGeometry(pFace, hH - 2 * pFace, pDepth), frameMat);
      hpRight.position.set(hW / 2 - pFace / 2, hH / 2, 0);

      const hpGlassW = hW - 2 * pFace - 0.006;
      const hpGlassH = hH - 2 * pFace - 0.006;
      const hpGlass = new THREE.Mesh(new THREE.BoxGeometry(hpGlassW, hpGlassH, 0.014), glassMat);
      hpGlass.position.set(0, hH / 2, 0);
      hpGlass.castShadow = true;

      const topLatch = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.022, 0.028), hwMat);
      topLatch.position.set(0, hH - 0.035, 0.025);

      hopperGroup.add(hpTop, hpBot, hpLeft, hpRight, hpGlass, topLatch);
      winGroup.add(hopperGroup);
    } else {
      // SLIDING WINDOW (High-Precision Dual Bypass Sashes)
      const sashW = daylightW / 2 + 0.02; // ~0.432m
      const sashH = daylightH - 0.014; // ~0.81m
      const pFace = 0.036;
      const pDepth = 0.024;
      const glassW = sashW - 2 * pFace - 0.006;
      const glassH = sashH - 2 * pFace - 0.006;

      // Left Sash (Inner Track at Z = -0.008)
      const leftCenterX = -daylightW / 4 + 0.005;
      const lTop = new THREE.Mesh(new THREE.BoxGeometry(sashW, pFace, pDepth), frameMat);
      lTop.position.set(leftCenterX, sashH / 2 - pFace / 2, -0.008);
      const lBot = new THREE.Mesh(new THREE.BoxGeometry(sashW, pFace, pDepth), frameMat);
      lBot.position.set(leftCenterX, -sashH / 2 + pFace / 2, -0.008);
      const lLeft = new THREE.Mesh(new THREE.BoxGeometry(pFace, sashH - 2 * pFace, pDepth), frameMat);
      lLeft.position.set(leftCenterX - sashW / 2 + pFace / 2, 0, -0.008);
      const lRight = new THREE.Mesh(new THREE.BoxGeometry(pFace, sashH - 2 * pFace, pDepth), frameMat);
      lRight.position.set(leftCenterX + sashW / 2 - pFace / 2, 0, -0.008);

      const lGlass = new THREE.Mesh(new THREE.BoxGeometry(glassW, glassH, 0.014), glassMat);
      lGlass.position.set(leftCenterX, 0, -0.008);
      lGlass.castShadow = true;

      // Gaskets for left sash
      const lGTop = new THREE.Mesh(new THREE.BoxGeometry(glassW, 0.005, 0.016), gasketMat);
      lGTop.position.set(leftCenterX, glassH / 2 + 0.0025, -0.008);
      const lGBot = new THREE.Mesh(new THREE.BoxGeometry(glassW, 0.005, 0.016), gasketMat);
      lGBot.position.set(leftCenterX, -glassH / 2 - 0.0025, -0.008);
      const lGL = new THREE.Mesh(new THREE.BoxGeometry(0.005, glassH, 0.016), gasketMat);
      lGL.position.set(leftCenterX - glassW / 2 - 0.0025, 0, -0.008);
      const lGR = new THREE.Mesh(new THREE.BoxGeometry(0.005, glassH, 0.016), gasketMat);
      lGR.position.set(leftCenterX + glassW / 2 + 0.0025, 0, -0.008);

      // Flush finger latch on left sash
      const fLatch = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.07, 0.008), hwMat);
      fLatch.position.set(leftCenterX + sashW / 2 - pFace - 0.015, 0, 0.006);

      winGroup.add(lTop, lBot, lLeft, lRight, lGlass, lGTop, lGBot, lGL, lGR, fLatch);

      // Right Sash (Outer Track at Z = +0.018)
      const rightCenterX = daylightW / 4 - 0.005;
      const rTop = new THREE.Mesh(new THREE.BoxGeometry(sashW, pFace, pDepth), frameMat);
      rTop.position.set(rightCenterX, sashH / 2 - pFace / 2, 0.018);
      const rBot = new THREE.Mesh(new THREE.BoxGeometry(sashW, pFace, pDepth), frameMat);
      rBot.position.set(rightCenterX, -sashH / 2 + pFace / 2, 0.018);
      const rLeft = new THREE.Mesh(new THREE.BoxGeometry(pFace, sashH - 2 * pFace, pDepth), frameMat);
      rLeft.position.set(rightCenterX - sashW / 2 + pFace / 2, 0, 0.018);
      const rRight = new THREE.Mesh(new THREE.BoxGeometry(pFace, sashH - 2 * pFace, pDepth), frameMat);
      rRight.position.set(rightCenterX + sashW / 2 - pFace / 2, 0, 0.018);

      const rGlass = new THREE.Mesh(new THREE.BoxGeometry(glassW, glassH, 0.014), glassMat);
      rGlass.position.set(rightCenterX, 0, 0.018);
      rGlass.castShadow = true;

      const rGTop = new THREE.Mesh(new THREE.BoxGeometry(glassW, 0.005, 0.016), gasketMat);
      rGTop.position.set(rightCenterX, glassH / 2 + 0.0025, 0.018);
      const rGBot = new THREE.Mesh(new THREE.BoxGeometry(glassW, 0.005, 0.016), gasketMat);
      rGBot.position.set(rightCenterX, -glassH / 2 - 0.0025, 0.018);
      const rGL = new THREE.Mesh(new THREE.BoxGeometry(0.005, glassH, 0.016), gasketMat);
      rGL.position.set(rightCenterX - glassW / 2 - 0.0025, 0, 0.018);
      const rGR = new THREE.Mesh(new THREE.BoxGeometry(0.005, glassH, 0.016), gasketMat);
      rGR.position.set(rightCenterX + glassW / 2 + 0.0025, 0, 0.018);

      // Interlocking meeting stile
      const interlock = new THREE.Mesh(new THREE.BoxGeometry(0.024, sashH, 0.038), frameMat);
      interlock.position.set(0, 0, 0.005);

      winGroup.add(rTop, rBot, rLeft, rRight, rGlass, rGTop, rGBot, rGL, rGR, interlock);
    }

    // --- 5. Interior Architectural Casing & Apron Trim ---
    const inZ = -wallT / 2 - 0.006;
    const trimFace = 0.032;
    const inTop = new THREE.Mesh(new THREE.BoxGeometry(w + 0.02, trimFace, 0.014), frameMat);
    inTop.position.set(0, h / 2 - trimFace / 2, inZ);
    const inBot = new THREE.Mesh(new THREE.BoxGeometry(w + 0.02, trimFace, 0.014), frameMat);
    inBot.position.set(0, -h / 2 + trimFace / 2, inZ);
    const inLeft = new THREE.Mesh(new THREE.BoxGeometry(trimFace, h - 2 * trimFace, 0.014), frameMat);
    inLeft.position.set(-w / 2 + trimFace / 2, 0, inZ);
    const inRight = new THREE.Mesh(new THREE.BoxGeometry(trimFace, h - 2 * trimFace, 0.014), frameMat);
    inRight.position.set(w / 2 - trimFace / 2, 0, inZ);

    const inApron = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.02, 0.045), sillMat);
    inApron.position.set(0, -h / 2 - 0.01, inZ - 0.015);

    winGroup.add(inTop, inBot, inLeft, inRight, inApron);

    // --- 6. Interior Curtains, Venetian Blinds & Roller Pelmets ---
    if (params.curtainStyle) {
      const treatment = createWindowTreatmentGroup({
        width: w,
        height: h,
        inZ,
        style: params.curtainStyle,
        venetianColor: params.venetianColor,
        dropBelow: params.dropBelow,
      });
      winGroup.add(treatment);
    } else if (params.hasBlinds !== false) {
      const rollerTube = new THREE.Mesh(
        new THREE.CylinderGeometry(0.012, 0.012, w - 0.08, 12),
        materials.metalTrimMaterial
      );
      rollerTube.rotation.z = Math.PI / 2;
      rollerTube.position.set(0, h / 2 - 0.035, inZ - 0.01);

      const blindFabric = new THREE.Mesh(
        new THREE.BoxGeometry(w - 0.10, 0.16, 0.003),
        materials.bedLinenMaterial
      );
      blindFabric.position.set(0, h / 2 - 0.115, inZ - 0.01);

      winGroup.add(rollerTube, blindFabric);
    }

    return winGroup;
  };

  // =========================================================================
  // 1. BASE SUBFLOOR & DUAL-MATERIAL FLOOR SYSTEM
  // =========================================================================
  if (isExpandable) {
    // Heavy-duty Q235 galvanized steel subfloor chassis (0..0.138m)
    const subfloorMesh = new THREE.Mesh(
      new THREE.BoxGeometry(expandableWidth, 0.138, houseDepth),
      materials.q235SteelMaterial || materials.chassisMaterial
    );
    subfloorMesh.position.y = 0.069;
    subfloorMesh.receiveShadow = true;
    rootGroup.add(subfloorMesh);

    // 2. Subfloor Substrates & Architectural Surface Flooring (20FT, 30FT, 40FT)
    // 18mm fireproof glass-magnesium (MGO) substrate board in central transport core (0.144m)
    const coreFloorSub = new THREE.Mesh(
      new THREE.PlaneGeometry(coreWidth - 0.02, houseDepth - 0.04),
      materials.mgoBoardMaterial
    );
    coreFloorSub.rotation.x = -Math.PI / 2;
    coreFloorSub.position.set(0, 0.144, 0);
    coreFloorSub.receiveShadow = true;
    rootGroup.add(coreFloorSub);

    if (!isFoldedMode) {
      // 18mm bamboo plywood subfloor substrates in side wings (0.144m)
      [-1, 1].forEach((dir) => {
        const wingCenter = dir * (coreWidth / 2 + wingWidth / 2);
        const wingFloorSub = new THREE.Mesh(
          new THREE.PlaneGeometry(wingWidth - 0.02, houseDepth - 0.04),
          materials.bambooPlywoodMaterial
        );
        wingFloorSub.rotation.x = -Math.PI / 2;
        wingFloorSub.position.set(wingCenter, 0.144, 0);
        wingFloorSub.receiveShadow = true;
        rootGroup.add(wingFloorSub);
      });

      // Selected Surface Flooring Finish (0.152m, cleanly 8mm above substrates and 14mm above chassis)
      const floorL = expandableWidth - 0.08;
      const floorD = houseDepth - 0.08;
      const finishFloor = new THREE.Mesh(
        new THREE.PlaneGeometry(floorL, floorD),
        materials.floorMaterial
      );
      finishFloor.rotation.x = -Math.PI / 2;
      finishFloor.position.set(0, 0.152, 0);
      finishFloor.receiveShadow = true;
      rootGroup.add(finishFloor);

      // Clean galvanized steel threshold transition seam strips where wing floor meets central core
      [-1, 1].forEach((dir) => {
        const seamStrip = new THREE.Mesh(
          new THREE.BoxGeometry(0.04, 0.004, floorD),
          materials.metalTrimMaterial || materials.q235SteelMaterial
        );
        seamStrip.position.set(dir * (coreWidth / 2), 0.154, 0);
        rootGroup.add(seamStrip);
      });
    } else {
      // Folded mode - single core floor finish
      const floorL = coreWidth - 0.08;
      const floorD = houseDepth - 0.08;
      const finishFloor = new THREE.Mesh(
        new THREE.PlaneGeometry(floorL, floorD),
        materials.floorMaterial
      );
      finishFloor.rotation.x = -Math.PI / 2;
      finishFloor.position.set(0, 0.152, 0);
      finishFloor.receiveShadow = true;
      rootGroup.add(finishFloor);
    }
  } else if (isAppleCabin) {
    // Apple Cabin Flooring Material Zoning (Catalog Specification):
    // 1. Primary Q235 galvanized steel chassis skeleton
    const subfloorMesh = new THREE.Mesh(
      new THREE.BoxGeometry(length, 0.138, depth),
      materials.q235SteelMaterial
    );
    subfloorMesh.position.y = 0.069;
    subfloorMesh.receiveShadow = true;
    rootGroup.add(subfloorMesh);

    // 2. 18mm fireproof glass-magnesium (MGO) board subfloor
    const mgoSubfloor = new THREE.Mesh(
      new THREE.PlaneGeometry(length - 0.04, depth - 0.04),
      materials.mgoBoardMaterial
    );
    mgoSubfloor.rotation.x = -Math.PI / 2;
    mgoSubfloor.position.set(0, 0.145, 0);
    mgoSubfloor.receiveShadow = true;
    rootGroup.add(mgoSubfloor);

    // 3. High-grade waterproof composite wood flooring or 2.0mm PVC surface
    const floorInnerL = length - 0.08;
    const floorInnerD = depth - 0.08;
    const finishFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(floorInnerL, floorInnerD),
      materials.compositeWoodFloorMaterial || materials.floorMaterial
    );
    finishFloor.rotation.x = -Math.PI / 2;
    finishFloor.position.set(0, 0.170, 0);
    finishFloor.receiveShadow = true;
    rootGroup.add(finishFloor);
  } else if (isShippingContainer) {
    // Traditional ISO Shipping Container structural steel floor chassis + forklift pockets + SPC finish floor
    const containerShellMat = materials.corrugatedContainerMaterial || materials.wallMaterial;
    const containerFrameMat = materials.containerFrameMaterial || containerShellMat;
    const steelChassisMat = materials.isoCornerCastingMaterial || materials.chassisMaterial;

    // Main lower side rails & structural cross-members (0..0.145m)
    const underChassis = new THREE.Mesh(
      new THREE.BoxGeometry(length - 0.04, 0.135, depth - 0.04),
      steelChassisMat
    );
    underChassis.position.y = 0.068;
    underChassis.receiveShadow = true;
    rootGroup.add(underChassis);

    // Side bottom I-beam rails along length (smooth painted structural steel framing)
    [-depth / 2 + 0.055, depth / 2 - 0.055].forEach((rz) => {
      const sideRail = new THREE.Mesh(
        new THREE.BoxGeometry(length - 0.24, 0.155, 0.11),
        containerFrameMat
      );
      sideRail.position.set(0, 0.078, rz);
      sideRail.castShadow = true;
      sideRail.receiveShadow = true;
      rootGroup.add(sideRail);
    });

    // End bottom sill beams (-X & +X)
    [-length / 2 + 0.055, length / 2 - 0.055].forEach((rx) => {
      const endRail = new THREE.Mesh(
        new THREE.BoxGeometry(0.11, 0.155, depth - 0.24),
        containerFrameMat
      );
      endRail.position.set(rx, 0.078, 0);
      endRail.castShadow = true;
      rootGroup.add(endRail);
    });

    // Authentic 20ft ISO Forklift Pockets (recessed dark sleeves near center on bottom side rails)
    if (!is40ft) {
      [-1.02, 1.02].forEach((fx) => {
        const pocket = new THREE.Mesh(
          new THREE.BoxGeometry(0.36, 0.095, depth + 0.015),
          steelChassisMat
        );
        pocket.position.set(fx, 0.062, 0);
        rootGroup.add(pocket);
      });
    }

    // Interior Surface Flooring Finish (marine Apitong or any of the 24 SPC options)
    const finishFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(length - 0.18, depth - 0.18),
      materials.floorMaterial
    );
    finishFloor.rotation.x = -Math.PI / 2;
    finishFloor.position.set(0, 0.152, 0);
    finishFloor.receiveShadow = true;
    rootGroup.add(finishFloor);
  } else {
    const subfloorMesh = new THREE.Mesh(
      new THREE.BoxGeometry(length, 0.138, effectiveDepth),
      materials.q235SteelMaterial || materials.chassisMaterial
    );
    subfloorMesh.position.y = 0.069;
    subfloorMesh.receiveShadow = true;
    rootGroup.add(subfloorMesh);

    const floorInnerL = length - wallThickness * 2;
    const floorInnerD = effectiveDepth - wallThickness * 2;
    const floorMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(floorInnerL, floorInnerD),
      materials.floorMaterial
    );
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.set(0, 0.152, 0);
    floorMesh.receiveShadow = true;
    rootGroup.add(floorMesh);
  }

  // =========================================================================
  // 2. STRUCTURAL ENVELOPE (STRICT CATALOG ARCHITECTURE)
  // =========================================================================
  const roofThickness = 0.22;
  const roofBaseY = height + 0.15 + roofThickness;

  if (modelSeries === 'expandable') {
    // ---------------------------------------------------------------------
    // A. EXPANDABLE CONTAINER HOUSE (20FT, 30FT, 40FT)
    // ---------------------------------------------------------------------
    // Structural Specifications from Wanhai Catalog:
    // Main columns: 150x210x3.0mm profile in Q235 galvanized steel
    const colW = 0.15;
    const colD = 0.21;
    const colGeo = new THREE.BoxGeometry(colW, height, colD);

    // Top beams: 80x140x3.5mm profile in Q235 galvanized steel
    const beamW = 0.08;
    const beamH = 0.14;
    const topBeamLongGeo = new THREE.BoxGeometry(beamW, beamH, houseDepth);
    const topBeamTransGeo = new THREE.BoxGeometry(coreWidth, beamH, beamW);

    // 1. Central Container Spine Structure (2.2m rigid transport core)
    // 4 Corner Columns of the 2.2m central transport core
    [-coreWidth / 2 + colW / 2, coreWidth / 2 - colW / 2].forEach((cx) => {
      [-houseDepth / 2 + colD / 2, houseDepth / 2 - colD / 2].forEach((cz) => {
        const isFront = cz > 0;
        const colZ = isFront ? cz + 0.003 : cz - 0.003;
        const col = new THREE.Mesh(colGeo, materials.q235SteelMaterial);
        col.position.set(cx, height / 2 + 0.15, colZ);
        col.castShadow = true;
        rootGroup.add(col);

        // ISO 1161 container corner castings positioned flush with column exterior
        rootGroup.add(createIsoCornerCasting(cx, 0.08, colZ));
        rootGroup.add(createIsoCornerCasting(cx, height + 0.15 - 0.08, colZ));
      });
    });

    // Intermediate columns along container depth for 30FT / 40FT models
    if (is30ft) {
      [-coreWidth / 2 + colW / 2, coreWidth / 2 - colW / 2].forEach((cx) => {
        const midCol = new THREE.Mesh(colGeo, materials.q235SteelMaterial);
        midCol.position.set(cx, height / 2 + 0.15, 0);
        midCol.castShadow = true;
        rootGroup.add(midCol);
      });
    } else if (is40ft) {
      [-coreWidth / 2 + colW / 2, coreWidth / 2 - colW / 2].forEach((cx) => {
        [-houseDepth / 6, houseDepth / 6].forEach((mz) => {
          const midCol = new THREE.Mesh(colGeo, materials.q235SteelMaterial);
          midCol.position.set(cx, height / 2 + 0.15, mz);
          midCol.castShadow = true;
          rootGroup.add(midCol);
        });
      });
    }

    // Top longitudinal Q235 galvanized beams (80x140x3.5mm) running full depth of central core
    [-coreWidth / 2 + beamW / 2, coreWidth / 2 - beamW / 2].forEach((bx) => {
      const longBeam = new THREE.Mesh(topBeamLongGeo, materials.q235SteelMaterial);
      longBeam.position.set(bx, height + 0.15 - beamH / 2, 0);
      rootGroup.add(longBeam);
    });

    // Transverse top beams at front and rear of 2.2m central core (3mm proud of wall panels)
    [-houseDepth / 2 + beamW / 2, houseDepth / 2 - beamW / 2].forEach((bz) => {
      const isFront = bz > 0;
      const beamZ = isFront ? bz + 0.003 : bz - 0.003;
      const transBeam = new THREE.Mesh(topBeamTransGeo, materials.q235SteelMaterial);
      transBeam.position.set(0, height + 0.15 - beamH / 2, beamZ);
      rootGroup.add(transBeam);
    });

    // Architectural Wall Mesh with Dual-Sided Materials:
    // Exterior face receives materials.wallMaterial (the selected exterior cladding),
    // while the interior face remains strictly materials.whiteInteriorWallMaterial (crisp architectural white)
    // for all 20ft, 30ft, and 40ft models, even when the exterior cladding is changed.
    const createDualSidedWall = (
      geo: THREE.BoxGeometry,
      interiorFace: 'posX' | 'negX' | 'posZ' | 'negZ'
    ): THREE.Mesh => {
      const ext = materials.wallMaterial;
      const int = materials.whiteInteriorWallMaterial;
      // BoxGeometry face groups:
      // 0: +X, 1: -X, 2: +Y (top), 3: -Y (bottom), 4: +Z, 5: -Z
      const mats: THREE.Material[] = [
        interiorFace === 'posX' ? int : (interiorFace === 'negX' ? ext : int), // 0: +X
        interiorFace === 'negX' ? int : (interiorFace === 'posX' ? ext : int), // 1: -X
        int, // 2: +Y (top edge)
        int, // 3: -Y (bottom edge)
        interiorFace === 'posZ' ? int : (interiorFace === 'negZ' ? ext : int), // 4: +Z
        interiorFace === 'negZ' ? int : (interiorFace === 'posZ' ? ext : int), // 5: -Z
      ];
      const mesh = new THREE.Mesh(geo, mats);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      return mesh;
    };

    if (isFoldedMode) {
      // -------------------------------------------------------------------
      // TRANSPORT / FOLDED CONFIGURATION (Strictly 2.2m transport width)
      // -------------------------------------------------------------------
      // Side wings folded vertically against the 2.2m spine
      [-coreWidth / 2 - 0.04, coreWidth / 2 + 0.04].forEach((fx) => {
        const isRight = fx > 0;
        const foldedWingPanel = createDualSidedWall(
          new THREE.BoxGeometry(0.075, height - 0.1, houseDepth - 0.1),
          isRight ? 'negX' : 'posX'
        );
        foldedWingPanel.position.set(fx, height / 2 + 0.15, 0);
        foldedWingPanel.castShadow = true;
        rootGroup.add(foldedWingPanel);

        // Transport safety locking bars
        for (let i = -2; i <= 2; i++) {
          const lockBar = new THREE.Mesh(
            new THREE.BoxGeometry(0.09, 0.12, 0.05),
            materials.q235SteelMaterial
          );
          lockBar.position.set(fx + (fx > 0 ? 0.04 : -0.04), height * 0.5, (i * (houseDepth - 0.6)) / 5);
          rootGroup.add(lockBar);
        }
      });

      // Front & Rear End Core Enclosures (75mm bamboo-wood-fiber wall)
      [-houseDepth / 2 + 0.075 / 2, houseDepth / 2 - 0.075 / 2].forEach((ez) => {
        const coreEnd = createDualSidedWall(
          new THREE.BoxGeometry(coreWidth, height, 0.075),
          ez < 0 ? 'posZ' : 'negZ'
        );
        coreEnd.position.set(0, height / 2 + 0.15, ez);
        coreEnd.castShadow = true;
        rootGroup.add(coreEnd);
      });

      // Central core roof (dark external roof for expandable series)
      const spineRoof = new THREE.Mesh(
        new THREE.BoxGeometry(coreWidth + 0.1, 0.16, houseDepth + 0.1),
        materials.expandableRoofMaterial
      );
      spineRoof.position.set(0, height + 0.15 + 0.08, 0);
      roofGroup.add(spineRoof);

    } else {
      // -------------------------------------------------------------------
      // FULLY DEPLOYED EXPANDED CONFIGURATION (5.9m / 6.4m Expanded Width)
      // -------------------------------------------------------------------
      // 1. Outer Deployed Wing Columns (150x210x3.0mm Q235 galvanized steel)
      // Positioned 3mm proud of the infill wall panels to frame the exterior without co-planar Z-fighting
      [-expandableWidth / 2 + colW / 2, expandableWidth / 2 - colW / 2].forEach((ox) => {
        const isRightSide = ox > 0;
        const colOutX = isRightSide ? ox + 0.003 : ox - 0.003;

        [-houseDepth / 2 + colD / 2, houseDepth / 2 - colD / 2].forEach((oz) => {
          const isFront = oz > 0;
          const colOutZ = isFront ? oz + 0.003 : oz - 0.003;
          const wingCol = new THREE.Mesh(colGeo, materials.q235SteelMaterial);
          wingCol.position.set(colOutX, height / 2 + 0.15, colOutZ);
          wingCol.castShadow = true;
          rootGroup.add(wingCol);
        });

        if (is30ft) {
          const midWingCol = new THREE.Mesh(colGeo, materials.q235SteelMaterial);
          midWingCol.position.set(colOutX, height / 2 + 0.15, 0);
          midWingCol.castShadow = true;
          rootGroup.add(midWingCol);
        } else if (is40ft) {
          [-houseDepth / 6, houseDepth / 6].forEach((mz) => {
            const midWingCol = new THREE.Mesh(colGeo, materials.q235SteelMaterial);
            midWingCol.position.set(colOutX, height / 2 + 0.15, mz);
            midWingCol.castShadow = true;
            rootGroup.add(midWingCol);
          });
        }
      });

      // 2. Mechanical Support Leveling Jack Legs (4 under outer corners + intermediate perimeter jacks)
      [-expandableWidth / 2 + 0.25, expandableWidth / 2 - 0.25].forEach((jx) => {
        [-houseDepth / 2 + 0.35, houseDepth / 2 - 0.35].forEach((jz) => {
          rootGroup.add(createSupportJackLeg(jx, jz, 0, 0.15));
        });
        if (houseDepth > 6.0) {
          rootGroup.add(createSupportJackLeg(jx, 0, 0, 0.15));
        }
      });


      // 3. Exterior Walls (75mm bamboo-wood-fiber board) with Architectural Window Openings
      const wallT = 0.075; // 75mm bamboo-wood-fiber insulation board
      const winW = 0.92;
      const winH = 0.92;
      const doorH = 2.22;
      const doorTopY = 0.15 + doorH; // 2.37m
      const winCenterY = doorTopY - winH / 2; // 1.91m
      const winBottomY = doorTopY - winH; // 1.45m
      const winTopY = doorTopY; // 2.37m
      const wallBelowH = winBottomY - 0.15; // 1.30m
      const headerH = height + 0.15 - winTopY; // ~0.28m
      // The 40ft expandable house has 3 windows on each side (6 side windows total),
      // 20ft/30ft have 2 windows on each side (4 side windows total),
      // and 10ft has 1 window on each side (2 side windows total).
      const numSideWindows = is40ft ? 3 : is10ft ? 1 : 2;
      // Doors and windows come in sleek architectural black by default:
      const isWhiteWin = false;
      const activeWindowStyle =
        state.windowStyle ||
        (state.glazing === 'casement-window' ||
        state.glazing === 'sliding-window' ||
        state.glazing === 'tophanging-window' ||
        state.glazing === 'overhanging-window'
          ? state.glazing
          : 'sliding-window');
      const winType: 'sliding' | 'casement' | 'tophanging' | 'overhanging' =
        activeWindowStyle === 'casement-window'
          ? 'casement'
          : activeWindowStyle === 'tophanging-window'
          ? 'tophanging'
          : activeWindowStyle === 'overhanging-window'
          ? 'overhanging'
          : 'sliding';

      // --- Outer Side Walls (Left & Right) with Architectural Aperture Cuts ---
      // For 40ft: 3 windows on each side (rear bay, middle bay, front bay)
      // For 20ft/30ft: 2 windows on each side (rear bay, front bay)
      // For 10ft: 1 centered window on each side
      const sideDepth = houseDepth - wallT * 2;

      [-expandableWidth / 2 + wallT / 2, expandableWidth / 2 - wallT / 2].forEach((sx) => {
        const isRightSide = sx > 0;

        // Continuous lower wall below all side windows
        const sideWallBelow = createDualSidedWall(
          new THREE.BoxGeometry(wallT, wallBelowH, sideDepth),
          isRightSide ? 'negX' : 'posX'
        );
        sideWallBelow.position.set(sx, 0.15 + wallBelowH / 2, 0);
        rootGroup.add(sideWallBelow);

        // Continuous upper wall header above all side windows (tucked 4mm into wing roof soffit for zero gap)
        const sideHeaderH = headerH + 0.004;
        const sideWallAbove = createDualSidedWall(
          new THREE.BoxGeometry(wallT, sideHeaderH, sideDepth),
          isRightSide ? 'negX' : 'posX'
        );
        sideWallAbove.position.set(sx, winTopY + sideHeaderH / 2, 0);
        rootGroup.add(sideWallAbove);

        // Window band wall segments along Z between openings:
        // 40ft model (11.8m depth): 3 evenly spaced windows per side in rear (-11.8/3), center (0), and front (+11.8/3)
        // 20ft (6.4m) & 30ft (9.0m) models: 2 windows per side at -houseDepth * 0.25 and +houseDepth * 0.25
        // 10ft (3.1m) model: 1 window centered per side at 0
        const zSplits: number[] = [-sideDepth / 2];
        const windowCentersZ: number[] = is40ft
          ? [-houseDepth / 3, 0, houseDepth / 3]
          : is10ft
          ? [0]
          : [-houseDepth * 0.25, houseDepth * 0.25];

        windowCentersZ.forEach((wz) => {
          zSplits.push(wz - winW / 2, wz + winW / 2);
        });
        zSplits.push(sideDepth / 2);

        // Solid wall segments between window openings
        for (let i = 0; i < zSplits.length - 1; i += 2) {
          const zStart = zSplits[i];
          const zEnd = zSplits[i + 1];
          const segLen = zEnd - zStart;
          if (segLen > 0.001) {
            const segWall = createDualSidedWall(
              new THREE.BoxGeometry(wallT, winH, segLen),
              isRightSide ? 'negX' : 'posX'
            );
            segWall.position.set(sx, winCenterY, (zStart + zEnd) / 2);
            rootGroup.add(segWall);
          }
        }

        // Install High-Precision Architectural Window Units in each side aperture
        windowCentersZ.forEach((wz) => {
          const hasWindowTreatment = Boolean(state.hasCurtains) || Boolean(state.hasElectricBlinds);
          const winUnit = createArchitecturalWindowUnit({
            type: winType,
            width: winW,
            height: winH,
            wallThickness: wallT,
            isWhiteFrame: isWhiteWin,
            hasBlinds: true,
            curtainStyle: hasWindowTreatment ? (state.curtainStyle || 'sheer-linen-curtain') : undefined,
            venetianColor: state.venetianBlindColor,
            dropBelow: 0.16,
          });
          // Local Z faces outward from house:
          // For right wall (sx > 0), local +Z faces +X -> rotation.y = Math.PI / 2
          // For left wall (sx < 0), local +Z faces -X -> rotation.y = -Math.PI / 2
          winUnit.rotation.y = isRightSide ? Math.PI / 2 : -Math.PI / 2;
          winUnit.position.set(sx, winCenterY, wz);
          rootGroup.add(winUnit);
        });
      });

      // --- Rear Wall (at -houseDepth/2) with Architectural Aperture Cuts ---
      const rearZ = -houseDepth / 2 + wallT / 2;
      const rx1 = -expandableWidth / 3;
      const rx2 = expandableWidth / 3;

      // Lower wall below rear windows
      const rearWallBelow = createDualSidedWall(
        new THREE.BoxGeometry(expandableWidth, wallBelowH, wallT),
        'posZ'
      );
      rearWallBelow.position.set(0, 0.15 + wallBelowH / 2, rearZ);
      rootGroup.add(rearWallBelow);

      const wingRoofThickness = 0.09;
      const wingRoofSlope = 0.025;
      const wingRoofDrop = Math.sin(wingRoofSlope) * (wingWidth / 2);
      const wingRoofCenterY = height + 0.15 + wingRoofThickness / 2 + wingRoofDrop;
      const getWingRoofBottomY = (absX: number) => {
        const wingCenterAbsX = coreWidth / 2 + wingWidth / 2 + 0.025;
        return (
          wingRoofCenterY +
          (-wingRoofThickness / 2 - (absX - wingCenterAbsX) * Math.sin(wingRoofSlope)) /
            Math.cos(wingRoofSlope)
        );
      };
      const createWingRoofWedgeWall = (
        dir: -1 | 1,
        zPos: number,
        interiorFace: 'posZ' | 'negZ'
      ) => {
        const xCenter = dir * (coreWidth / 2 + wingWidth / 2);
        const wedgeGeo = new THREE.BoxGeometry(wingWidth, 1, wallT);
        const posAttr = wedgeGeo.attributes.position as THREE.BufferAttribute;
        const wallTopY = height + 0.15;
        for (let i = 0; i < posAttr.count; i++) {
          const vx = posAttr.getX(i);
          const vy = posAttr.getY(i);
          if (vy < 0) {
            posAttr.setY(i, wallTopY - 0.002);
          } else {
            const absX = Math.abs(xCenter + vx);
            posAttr.setY(i, getWingRoofBottomY(absX) + 0.006);
          }
        }
        posAttr.needsUpdate = true;
        wedgeGeo.computeVertexNormals();
        wedgeGeo.computeBoundingBox();
        wedgeGeo.computeBoundingSphere();

        const ext = materials.wallMaterial;
        const int = materials.whiteInteriorWallMaterial;
        const wedgeMesh = new THREE.Mesh(wedgeGeo, [
          ext,
          ext,
          ext,
          ext,
          interiorFace === 'posZ' ? int : ext,
          interiorFace === 'negZ' ? int : ext,
        ]);
        wedgeMesh.castShadow = true;
        wedgeMesh.receiveShadow = true;
        wedgeMesh.position.set(xCenter, 0, zPos);
        return wedgeMesh;
      };

      // Upper wall above rear windows + sloped wing spandrels sealing the roof watershed gap
      const rearWallAbove = createDualSidedWall(
        new THREE.BoxGeometry(expandableWidth, headerH, wallT),
        'posZ'
      );
      rearWallAbove.position.set(0, winTopY + headerH / 2, rearZ);
      rootGroup.add(rearWallAbove);
      [-1, 1].forEach((dir) => {
        rootGroup.add(createWingRoofWedgeWall(dir as -1 | 1, rearZ, 'posZ'));
      });

      // Window band wall segments along X
      // Left corner wall segment
      const leftSegW = rx1 - winW / 2 - (-expandableWidth / 2);
      if (leftSegW > 0.001) {
        const leftWall = createDualSidedWall(
          new THREE.BoxGeometry(leftSegW, winH, wallT),
          'posZ'
        );
        leftWall.position.set(-expandableWidth / 2 + leftSegW / 2, winCenterY, rearZ);
        rootGroup.add(leftWall);
      }

      // Center wall segment between the two rear windows
      const centerSegW = rx2 - winW / 2 - (rx1 + winW / 2);
      if (centerSegW > 0.001) {
        const centerWall = createDualSidedWall(
          new THREE.BoxGeometry(centerSegW, winH, wallT),
          'posZ'
        );
        centerWall.position.set(0, winCenterY, rearZ);
        rootGroup.add(centerWall);
      }

      // Right corner wall segment
      const rightSegW = expandableWidth / 2 - (rx2 + winW / 2);
      if (rightSegW > 0.001) {
        const rightWall = createDualSidedWall(
          new THREE.BoxGeometry(rightSegW, winH, wallT),
          'posZ'
        );
        rightWall.position.set(expandableWidth / 2 - rightSegW / 2, winCenterY, rearZ);
        rootGroup.add(rightWall);
      }

      // Install High-Precision Architectural Window Units in rear apertures
      [rx1, rx2].forEach((rx) => {
        const hasWindowTreatment = Boolean(state.hasCurtains) || Boolean(state.hasElectricBlinds);
        const rearWinUnit = createArchitecturalWindowUnit({
          type: winType,
          width: winW,
          height: winH,
          wallThickness: wallT,
          isWhiteFrame: isWhiteWin,
          hasBlinds: true,
          curtainStyle: hasWindowTreatment ? (state.curtainStyle || 'sheer-linen-curtain') : undefined,
          venetianColor: state.venetianBlindColor,
          dropBelow: 0.16,
        });
        // Local Z points outward to -Z -> rotation.y = Math.PI
        rearWinUnit.rotation.y = Math.PI;
        rearWinUnit.position.set(rx, winCenterY, rearZ);
        rootGroup.add(rearWinUnit);
      });

      // 4. FRONT FAÇADE (Main Entrance & Flanking Windows)
      // Front Z plane
      const frontZ = houseDepth / 2 - wallT / 2;

      // =======================================================================
      // MAIN ENTRANCE: 1880x2220mm High-Detail Architectural Entrance Door
      // Exactly centered on the front-facing elevation of the rigid 2.2m central transport core
      // Features true hollow aperture framing, projecting sill & drip canopy, and distinct hardware
      // =======================================================================
      const doorW = 1.88;
      const doorCenterY = 0.15 + doorH / 2; // 1.26m
      const frameThick = 0.06; // 60mm broken-bridge aluminum frame profile

      const isDoubleDoor =
        state.glazing === 'broken-bridge-double-door' ||
        state.glazing === 'aluminum-alloy-double-door' ||
        state.glazing === 'kfc-double-door';
      // Doors come in sleek architectural black by default as requested:
      const isWhiteDoor = false;
      const isKfcCommercial = state.glazing === 'kfc-double-door';
      const hasDoorGrilles =
        state.glazing === 'broken-bridge-grille-door' ||
        state.glazing === 'aluminum-alloy-double-door';

      // Broken-bridge doors come in sleek architectural black by default:
      const doorFrameMat = isWhiteDoor
        ? materials.whiteDoorFrameMaterial
        : materials.darkDoorFrameMaterial;

      // --- 1. Master Perimeter Frame (Hollow 4-Piece Jamb System) ---
      const clearApertureW = doorW - frameThick * 2; // ~1.76m
      const clearApertureH = doorH - frameThick - 0.035; // ~2.125m
      const leafW = clearApertureW / 2; // ~0.88m per door leaf
      const jambH = clearApertureH;
      const jambCenterY = 0.15 + 0.035 + jambH / 2;

      // Left outer jamb (rests flush on threshold, terminates cleanly at lintel)
      const leftDoorJamb = new THREE.Mesh(
        new THREE.BoxGeometry(frameThick, jambH, 0.09),
        doorFrameMat
      );
      leftDoorJamb.position.set(-doorW / 2 + frameThick / 2, jambCenterY, frontZ + 0.01);
      leftDoorJamb.castShadow = true;

      // Right outer jamb (rests flush on threshold, terminates cleanly at lintel)
      const rightDoorJamb = new THREE.Mesh(
        new THREE.BoxGeometry(frameThick, jambH, 0.09),
        doorFrameMat
      );
      rightDoorJamb.position.set(doorW / 2 - frameThick / 2, jambCenterY, frontZ + 0.01);
      rightDoorJamb.castShadow = true;

      // Top lintel / header (spans full door width above the vertical jambs)
      const topDoorLintel = new THREE.Mesh(
        new THREE.BoxGeometry(doorW, frameThick, 0.09),
        doorFrameMat
      );
      topDoorLintel.position.set(0, doorTopY - frameThick / 2, frontZ + 0.01);
      topDoorLintel.castShadow = true;

      // Extruded heavy-duty aluminum sill / threshold (sits on subfloor with beveled front edge)
      const doorThreshold = new THREE.Mesh(
        new THREE.BoxGeometry(doorW + 0.06, 0.035, 0.13),
        materials.metalTrimMaterial
      );
      doorThreshold.position.set(0, 0.15 + 0.0175, frontZ + 0.03);
      doorThreshold.castShadow = true;

      // Projecting top weather drip hood / canopy cap above the door
      const doorCanopyCap = new THREE.Mesh(
        new THREE.BoxGeometry(doorW + 0.14, 0.03, 0.12),
        doorFrameMat
      );
      doorCanopyCap.position.set(0, doorTopY + 0.015, frontZ + 0.05);
      doorCanopyCap.castShadow = true;

      frontWallGroup.add(leftDoorJamb, rightDoorJamb, topDoorLintel, doorThreshold, doorCanopyCap);

      // --- 2. Inner Door Panels & Operating Hardware ---

      if (isDoubleDoor) {
        // --- FRENCH & COMMERCIAL DOUBLE SWING DOORS ---
        // Center meeting astragal weatherstrip profile
        const centerAstragal = new THREE.Mesh(
          new THREE.BoxGeometry(0.04, clearApertureH, 0.045),
          doorFrameMat
        );
        centerAstragal.position.set(0, doorCenterY - 0.0175, frontZ + 0.015);
        frontWallGroup.add(centerAstragal);

        // Build Left and Right operable door leaves
        [-1, 1].forEach((dir) => {
          const leafCenterX = dir * (leafW / 2);
          const leafGroup = new THREE.Group();

          // Door leaf sash frame (outer stiles & rails)
          const sashRailW = leafW - 0.01;
          const sashTopRail = new THREE.Mesh(
            new THREE.BoxGeometry(sashRailW, 0.065, 0.04),
            doorFrameMat
          );
          sashTopRail.position.set(leafCenterX, doorTopY - frameThick - 0.0325, frontZ + 0.01);

          const sashBottomRailH = isKfcCommercial ? 0.22 : 0.09; // KFC doors have tall commercial bottom rails
          const sashBottomRail = new THREE.Mesh(
            new THREE.BoxGeometry(sashRailW, sashBottomRailH, 0.04),
            doorFrameMat
          );
          sashBottomRail.position.set(leafCenterX, 0.15 + 0.035 + sashBottomRailH / 2, frontZ + 0.01);

          const sashStileH = clearApertureH - 0.065 - sashBottomRailH;
          const sashStileCenterY = 0.15 + 0.035 + sashBottomRailH + sashStileH / 2;
          const sashLeftStile = new THREE.Mesh(
            new THREE.BoxGeometry(0.055, sashStileH, 0.04),
            doorFrameMat
          );
          sashLeftStile.position.set(leafCenterX - sashRailW / 2 + 0.0275, sashStileCenterY, frontZ + 0.01);

          const sashRightStile = new THREE.Mesh(
            new THREE.BoxGeometry(0.055, sashStileH, 0.04),
            doorFrameMat
          );
          sashRightStile.position.set(leafCenterX + sashRailW / 2 - 0.0275, sashStileCenterY, frontZ + 0.01);

          // Clear Low-E tempered glass pane inside sash
          const glassW = sashRailW - 0.11;
          const glassH = sashStileH;
          const doorGlass = new THREE.Mesh(
            new THREE.BoxGeometry(glassW, glassH, 0.018),
            materials.glassMaterial
          );
          doorGlass.position.set(leafCenterX, sashStileCenterY, frontZ + 0.01);
          doorGlass.castShadow = true;

          leafGroup.add(sashTopRail, sashBottomRail, sashLeftStile, sashRightStile, doorGlass);

          // 3 Stainless Steel Butt Hinges on outer jamb
          const hingeX = dir * (doorW / 2 - frameThick / 2 - 0.005);
          [0.45, 1.25, 2.05].forEach((hY) => {
            const hingeKnuckle = new THREE.Mesh(
              new THREE.CylinderGeometry(0.01, 0.01, 0.09, 12),
              materials.metalTrimMaterial
            );
            hingeKnuckle.position.set(hingeX, hY, frontZ + 0.045);
            leafGroup.add(hingeKnuckle);
          });

          if (isKfcCommercial) {
            // Stainless steel protective kickplate on bottom rail
            const kickplate = new THREE.Mesh(
              new THREE.BoxGeometry(sashRailW, 0.22, 0.006),
              materials.metalTrimMaterial
            );
            kickplate.position.set(leafCenterX, 0.15 + 0.035 + 0.11, frontZ + 0.032);
            leafGroup.add(kickplate);

            // Full-length vertical stainless steel tubular push/pull bar (32mm dia x 1.25m tall)
            const handleX = dir * (leafW - 0.10);
            const pullBar = new THREE.Mesh(
              new THREE.CylinderGeometry(0.016, 0.016, 1.25, 16),
              materials.metalTrimMaterial
            );
            pullBar.position.set(handleX, 1.22, frontZ + 0.075);
            // Stanchion brackets connecting bar to door
            [-0.50, 0.50].forEach((sY) => {
              const stanchion = new THREE.Mesh(
                new THREE.CylinderGeometry(0.012, 0.012, 0.05, 12),
                materials.metalTrimMaterial
              );
              stanchion.rotation.x = Math.PI / 2;
              stanchion.position.set(handleX, 1.22 + sY, frontZ + 0.045);
              leafGroup.add(stanchion);
            });
            leafGroup.add(pullBar);
          } else {
            // Architectural French lever handle with escutcheon backplate & keyhole
            const handleX = dir * 0.08;
            const escutcheon = new THREE.Mesh(
              new THREE.BoxGeometry(0.03, 0.18, 0.015),
              materials.metalTrimMaterial
            );
            escutcheon.position.set(handleX, 1.12, frontZ + 0.035);

            const leverHandle = new THREE.Mesh(
              new THREE.BoxGeometry(0.12, 0.02, 0.02),
              materials.metalTrimMaterial
            );
            leverHandle.position.set(handleX + dir * 0.05, 1.12, frontZ + 0.055);
            leafGroup.add(escutcheon, leverHandle);
          }

          // Architectural divided lite grilles / muntin bars
          if (hasDoorGrilles) {
            // Vertical center muntin bar
            const vMuntin = new THREE.Mesh(
              new THREE.BoxGeometry(0.018, glassH, 0.012),
              doorFrameMat
            );
            vMuntin.position.set(leafCenterX, sashStileCenterY, frontZ + 0.021);
            leafGroup.add(vMuntin);

            // 3 Horizontal crossbars dividing into 8 crisp architectural lites (offset 1mm in Z from vertical muntin)
            [-0.45, 0, 0.45].forEach((hOff) => {
              const hMuntin = new THREE.Mesh(
                new THREE.BoxGeometry(glassW, 0.018, 0.010),
                doorFrameMat
              );
              hMuntin.position.set(leafCenterX, sashStileCenterY + hOff, frontZ + 0.020);
              leafGroup.add(hMuntin);
            });
          }

          frontWallGroup.add(leafGroup);
        });

        if (isKfcCommercial) {
          // Overhead commercial hydraulic door closer boxes with articulated arms
          [-0.42, 0.42].forEach((closerX) => {
            const closerBox = new THREE.Mesh(
              new THREE.BoxGeometry(0.28, 0.065, 0.07),
              materials.darkDoorFrameMaterial || materials.metalTrimMaterial
            );
            closerBox.position.set(closerX, doorTopY - 0.04, frontZ + 0.045);

            const armBar = new THREE.Mesh(
              new THREE.BoxGeometry(0.18, 0.012, 0.012),
              materials.metalTrimMaterial
            );
            armBar.position.set(closerX + 0.06, doorTopY - 0.06, frontZ + 0.065);
            frontWallGroup.add(closerBox, armBar);
          });
        }
      } else {
        // --- BROKEN BRIDGE SLIDING PATIO ENTRANCE DOORS ---
        // Staggered dual sliding panels on twin tracks
        const panelW = clearApertureW / 2 + 0.03; // Slight overlap at center
        const panelH = clearApertureH - 0.02;

        // Left Panel (recessed track at z = frontZ - 0.015)
        const leftPanelGroup = new THREE.Group();
        const leftPanelCenterX = -panelW / 2 + 0.015;
        const leftSashTop = new THREE.Mesh(new THREE.BoxGeometry(panelW, 0.06, 0.035), doorFrameMat);
        leftSashTop.position.set(leftPanelCenterX, doorTopY - frameThick - 0.03, frontZ - 0.015);
        const leftSashBottom = new THREE.Mesh(new THREE.BoxGeometry(panelW, 0.08, 0.035), doorFrameMat);
        leftSashBottom.position.set(leftPanelCenterX, 0.15 + 0.035 + 0.04, frontZ - 0.015);
        const leftSashLeft = new THREE.Mesh(new THREE.BoxGeometry(0.05, panelH - 0.14, 0.035), doorFrameMat);
        leftSashLeft.position.set(leftPanelCenterX - panelW / 2 + 0.025, doorCenterY, frontZ - 0.015);
        const leftSashRight = new THREE.Mesh(new THREE.BoxGeometry(0.05, panelH - 0.14, 0.035), doorFrameMat);
        leftSashRight.position.set(leftPanelCenterX + panelW / 2 - 0.025, doorCenterY, frontZ - 0.015);

        const leftGlass = new THREE.Mesh(
          new THREE.BoxGeometry(panelW - 0.112, panelH - 0.152, 0.016),
          materials.glassMaterial
        );
        leftGlass.position.set(leftPanelCenterX, doorCenterY, frontZ - 0.015);
        leftGlass.castShadow = true;

        // Perimeter black gasket seal for left door panel
        const lGTop = new THREE.Mesh(new THREE.BoxGeometry(panelW - 0.10, 0.006, 0.02), materials.windowGasketMaterial);
        lGTop.position.set(leftPanelCenterX, doorCenterY + (panelH - 0.14) / 2 - 0.003, frontZ - 0.015);
        const lGBot = new THREE.Mesh(new THREE.BoxGeometry(panelW - 0.10, 0.006, 0.02), materials.windowGasketMaterial);
        lGBot.position.set(leftPanelCenterX, doorCenterY - (panelH - 0.14) / 2 + 0.003, frontZ - 0.015);
        const lGL = new THREE.Mesh(new THREE.BoxGeometry(0.006, panelH - 0.14, 0.02), materials.windowGasketMaterial);
        lGL.position.set(leftPanelCenterX - (panelW - 0.10) / 2 + 0.003, doorCenterY, frontZ - 0.015);
        const lGR = new THREE.Mesh(new THREE.BoxGeometry(0.006, panelH - 0.14, 0.02), materials.windowGasketMaterial);
        lGR.position.set(leftPanelCenterX + (panelW - 0.10) / 2 - 0.003, doorCenterY, frontZ - 0.015);

        leftPanelGroup.add(leftSashTop, leftSashBottom, leftSashLeft, leftSashRight, leftGlass, lGTop, lGBot, lGL, lGR);

        // Right Panel (front track at z = frontZ + 0.018)
        const rightPanelGroup = new THREE.Group();
        const rightPanelCenterX = panelW / 2 - 0.015;
        const rightSashTop = new THREE.Mesh(new THREE.BoxGeometry(panelW, 0.06, 0.035), doorFrameMat);
        rightSashTop.position.set(rightPanelCenterX, doorTopY - frameThick - 0.03, frontZ + 0.018);
        const rightSashBottom = new THREE.Mesh(new THREE.BoxGeometry(panelW, 0.08, 0.035), doorFrameMat);
        rightSashBottom.position.set(rightPanelCenterX, 0.15 + 0.035 + 0.04, frontZ + 0.018);
        const rightSashLeft = new THREE.Mesh(new THREE.BoxGeometry(0.05, panelH - 0.14, 0.035), doorFrameMat);
        rightSashLeft.position.set(rightPanelCenterX - panelW / 2 + 0.025, doorCenterY, frontZ + 0.018);
        const rightSashRight = new THREE.Mesh(new THREE.BoxGeometry(0.05, panelH - 0.14, 0.035), doorFrameMat);
        rightSashRight.position.set(rightPanelCenterX + panelW / 2 - 0.025, doorCenterY, frontZ + 0.018);

        const rightGlass = new THREE.Mesh(
          new THREE.BoxGeometry(panelW - 0.112, panelH - 0.152, 0.016),
          materials.glassMaterial
        );
        rightGlass.position.set(rightPanelCenterX, doorCenterY, frontZ + 0.018);
        rightGlass.castShadow = true;

        // Perimeter black gasket seal for right door panel
        const rGTop = new THREE.Mesh(new THREE.BoxGeometry(panelW - 0.10, 0.006, 0.02), materials.windowGasketMaterial);
        rGTop.position.set(rightPanelCenterX, doorCenterY + (panelH - 0.14) / 2 - 0.003, frontZ + 0.018);
        const rGBot = new THREE.Mesh(new THREE.BoxGeometry(panelW - 0.10, 0.006, 0.02), materials.windowGasketMaterial);
        rGBot.position.set(rightPanelCenterX, doorCenterY - (panelH - 0.14) / 2 + 0.003, frontZ + 0.018);
        const rGL = new THREE.Mesh(new THREE.BoxGeometry(0.006, panelH - 0.14, 0.02), materials.windowGasketMaterial);
        rGL.position.set(rightPanelCenterX - (panelW - 0.10) / 2 + 0.003, doorCenterY, frontZ + 0.018);
        const rGR = new THREE.Mesh(new THREE.BoxGeometry(0.006, panelH - 0.14, 0.02), materials.windowGasketMaterial);
        rGR.position.set(rightPanelCenterX + (panelW - 0.10) / 2 - 0.003, doorCenterY, frontZ + 0.018);

        rightPanelGroup.add(rightSashTop, rightSashBottom, rightSashLeft, rightSashRight, rightGlass, rGTop, rGBot, rGL, rGR);

        // Center meeting interlocking stile
        const centerInterlock = new THREE.Mesh(
          new THREE.BoxGeometry(0.04, panelH, 0.034),
          doorFrameMat
        );
        centerInterlock.position.set(0, doorCenterY, frontZ + 0.002);

        // Stainless steel ergonomic vertical D-pull handle
        const dHandle = new THREE.Mesh(
          new THREE.CylinderGeometry(0.014, 0.014, 0.70, 16),
          materials.metalTrimMaterial
        );
        dHandle.position.set(0.06, 1.15, frontZ + 0.065);
        // Handle standoff mounts
        [-0.30, 0.30].forEach((mY) => {
          const mount = new THREE.Mesh(
            new THREE.CylinderGeometry(0.012, 0.012, 0.04, 12),
            materials.metalTrimMaterial
          );
          mount.rotation.x = Math.PI / 2;
          mount.position.set(0.06, 1.15 + mY, frontZ + 0.045);
          frontWallGroup.add(mount);
        });

        frontWallGroup.add(leftPanelGroup, rightPanelGroup, centerInterlock, dHandle);

        // Security Grilles if selected
        if (hasDoorGrilles) {
          [-panelW / 2 + 0.015, panelW / 2 - 0.015].forEach((pX, idx) => {
            const zP = idx === 0 ? frontZ - 0.015 : frontZ + 0.018;
            [-0.20, 0, 0.20].forEach((gX) => {
              const vGrille = new THREE.Mesh(
                new THREE.BoxGeometry(0.015, panelH - 0.14, 0.015),
                doorFrameMat
              );
              vGrille.position.set(pX + gX, doorCenterY, zP + 0.015);
              frontWallGroup.add(vGrille);
            });
          });
        }
      }

      if (state.hasSmartDoorLock) {
        // High-tech illuminated biometric access lock keypad
        const keypad = new THREE.Mesh(
          new THREE.BoxGeometry(0.075, 0.24, 0.035),
          materials.ledStripMaterial
        );
        keypad.position.set(0.12, 1.25, frontZ + 0.06);
        frontWallGroup.add(keypad);
      }

      // Front Header Panel above entrance door (75mm thermal board)
      // Terminates cleanly at the underside of the top transverse structural steel beam to prevent Z-fighting
      const beamBottomY = height + 0.15 - beamH;
      const frontHeaderH = Math.max(0.04, beamBottomY - doorTopY);
      const frontHeader = createDualSidedWall(
        new THREE.BoxGeometry(coreWidth, frontHeaderH, wallT),
        'negZ'
      );
      frontHeader.position.set(0, doorTopY + frontHeaderH / 2, frontZ);
      frontWallGroup.add(frontHeader);

      // =======================================================================
      // WING WINDOWS: 920x920mm High-Detail Architectural Windows
      // Horizontally centered within each deployed wing's front wall panel
      // Features hollow frames, projecting sloped sills, and realistic operable sashes
      // Supports Casement (with open sash & stay arm!), Sliding, Tophanging, and Overhanging
      // =======================================================================
      // Wing front wall panels & centered windows
      [-1, 1].forEach((dir) => {
        const wingCenterX = dir * (coreWidth / 2 + wingWidth / 2);

        // Solid wall below window (from Y = 0.15 to Y = 1.45, height = 1.30m)
        const wallBelowH = winBottomY - 0.15;
        const wallBelow = createDualSidedWall(
          new THREE.BoxGeometry(wingWidth, wallBelowH, wallT),
          'negZ'
        );
        wallBelow.position.set(wingCenterX, 0.15 + wallBelowH / 2, frontZ);
        frontWallGroup.add(wallBelow);

        // Solid wall above window (from Y = 2.37 to Y = 2.65, height = 0.28m) + sloped roof wedge infill
        const wallAbove = createDualSidedWall(
          new THREE.BoxGeometry(wingWidth, headerH, wallT),
          'negZ'
        );
        wallAbove.position.set(wingCenterX, doorTopY + headerH / 2, frontZ);
        frontWallGroup.add(wallAbove);
        frontWallGroup.add(createWingRoofWedgeWall(dir as -1 | 1, frontZ, 'negZ'));

        // Side wall jambs to the left and right of the 920mm window
        const jambW = (wingWidth - winW) / 2;
        [-1, 1].forEach((jDir) => {
          const jamb = createDualSidedWall(
            new THREE.BoxGeometry(jambW, winH, wallT),
            'negZ'
          );
          jamb.position.set(wingCenterX + jDir * (winW / 2 + jambW / 2), winCenterY, frontZ);
          frontWallGroup.add(jamb);
        });

        // Install High-Precision Architectural Window Unit in front wing opening
        const hasWindowTreatment = Boolean(state.hasCurtains) || Boolean(state.hasElectricBlinds);
        const frontWinUnit = createArchitecturalWindowUnit({
          type: winType,
          width: winW,
          height: winH,
          wallThickness: wallT,
          isWhiteFrame: isWhiteWin,
          hasBlinds: true,
          curtainStyle: hasWindowTreatment ? (state.curtainStyle || 'sheer-linen-curtain') : undefined,
          venetianColor: state.venetianBlindColor,
          dropBelow: 0.16,
        });
        frontWinUnit.position.set(wingCenterX, winCenterY, frontZ);
        frontWallGroup.add(frontWinUnit);
      });

      // =======================================================================
      // ROOF ASSEMBLY:
      // Central core roof with protective overhang.
      // Expanded wing roof panels sit perfectly flush under central core overhang
      // without clipping through the 80x140mm top beams.
      // =======================================================================
      const coreRoofThickness = 0.16;
      const coreRoofOverhangX = 0.08; // 80mm overhang extending past X = ±1.1m
      const coreRoofOverhangZ = 0.10; // 100mm overhang extending past front/rear

      // Central core roof (dark external roof for expandable houses)
      const spineRoof = new THREE.Mesh(
        new THREE.BoxGeometry(coreWidth + coreRoofOverhangX * 2, coreRoofThickness, houseDepth + coreRoofOverhangZ * 2),
        materials.expandableRoofMaterial
      );
      spineRoof.position.set(0, height + 0.15 + coreRoofThickness / 2, 0);
      spineRoof.castShadow = true;
      roofGroup.add(spineRoof);

      // Central core white interior ceiling panel
      const coreCeiling = new THREE.Mesh(
        new THREE.BoxGeometry(coreWidth - 0.02, 0.015, houseDepth - 0.04),
        materials.whiteCeilingMaterial
      );
      coreCeiling.position.set(0, height + 0.15 - 0.005, 0);
      roofGroup.add(coreCeiling);

      // Expanded wing roof panels (dark external roof for expandable houses)
      [-1, 1].forEach((dir) => {
        // Tucks directly under the core overhang at X = ±1.1m and seats flush on outer wall top (2.65m)
        const wingRoofW = wingWidth + 0.05;
        const wingRoofD = houseDepth + coreRoofOverhangZ * 2;
        const wingRoof = new THREE.Mesh(
          new THREE.BoxGeometry(wingRoofW, wingRoofThickness, wingRoofD),
          materials.expandableRoofMaterial
        );
        const wingRoofCenterX = dir * (coreWidth / 2 + wingWidth / 2 + 0.025);
        wingRoof.position.set(
          wingRoofCenterX,
          wingRoofCenterY,
          0
        );
        // Rain watershed slope: sloped slightly outward (away from core)
        wingRoof.rotation.z = -dir * wingRoofSlope;
        wingRoof.castShadow = true;
        roofGroup.add(wingRoof);

        // Expanded wing white interior ceiling panel (strictly inside front, rear, and outer walls)
        const ceilingInsetX = 0.025 + wallT / 2;
        const wingCeiling = new THREE.Mesh(
          new THREE.BoxGeometry(wingWidth - wallT - 0.01, 0.015, sideDepth - 0.01),
          materials.whiteCeilingMaterial
        );
        wingCeiling.position.set(
          dir * (coreWidth / 2 + wingWidth / 2 - wallT / 2),
          wingRoofCenterY - wingRoofThickness / 2 - 0.0075 + Math.sin(wingRoofSlope) * ceilingInsetX,
          0
        );
        wingCeiling.rotation.z = -dir * wingRoofSlope;
        roofGroup.add(wingCeiling);

        // Waterproof joint flashing bridging core-to-wing roof transition cleanly
        const flashing = new THREE.Mesh(
          new THREE.BoxGeometry(0.06, 0.065, wingRoofD),
          materials.expandableRoofMaterial
        );
        flashing.position.set(dir * (coreWidth / 2 + 0.02), height + 0.15 + 0.0325, 0);
        roofGroup.add(flashing);
      });
    }

  } else if (modelSeries === 'space-capsule') {
    // ---------------------------------------------------------------------
    // B. SPACE CAPSULE HOUSE (D2, D5, D7, D8, D9)
    // ---------------------------------------------------------------------
    const isD9 = state.modelId === 'space-capsule-d9';

    // 1. Elevated Chassis Landing Struts
    const skidCount = length > 9.5 ? 6 : 4;
    const skidSpacing = (length - 1.8) / (skidCount / 2 - 1);
    for (let s = 0; s < skidCount / 2; s++) {
      const sx = -length / 2 + 0.9 + s * skidSpacing;
      [-depth / 2 + 0.35, depth / 2 - 0.35].forEach((sz) => {
        const strut = new THREE.Mesh(
          new THREE.CylinderGeometry(0.06, 0.08, 0.28, 16),
          materials.q235SteelMaterial || materials.chassisMaterial
        );
        strut.position.set(sx, 0.14, sz);
        strut.castShadow = true;
        rootGroup.add(strut);

        const pad = new THREE.Mesh(
          new THREE.CylinderGeometry(0.24, 0.28, 0.04, 20),
          materials.isoCornerCastingMaterial || materials.chassisMaterial
        );
        pad.position.set(sx, 0.02, sz);
        pad.receiveShadow = true;
        rootGroup.add(pad);
      });
    }

    // 2. Aerodynamic Monocoque Fuselage Shell (Aluminum Alloy + Fluorocarbon)
    // Segmented shell keeping cockpit (+X), front panoramic glazing, and entrance doorway open & unoccluded
    const cockpitRadius = depth / 2 - 0.05;
    const fuselageL = Math.max(2.4, length - cockpitRadius);
    const fuselageCX = -cockpitRadius / 2;
    const capWallT = 0.08;
    const frontZCap = depth / 2 - capWallT / 2;

    // Floor & upper ceiling decks spanning fuselage
    const capFloor = new THREE.Mesh(
      new THREE.BoxGeometry(fuselageL, 0.08, depth),
      materials.wallMaterial
    );
    capFloor.position.set(fuselageCX, 0.15 + 0.04, 0);
    capFloor.receiveShadow = true;
    rootGroup.add(capFloor);

    const capCeilingDeck = new THREE.Mesh(
      new THREE.BoxGeometry(fuselageL, 0.08, depth),
      materials.wallMaterial
    );
    capCeilingDeck.position.set(fuselageCX, height + 0.15 - 0.04, 0);
    capCeilingDeck.castShadow = true;
    rootGroup.add(capCeilingDeck);

    // Solid Rear Fuselage Wall (-Z) & West End Wall (-X)
    const capBackWall = new THREE.Mesh(
      new THREE.BoxGeometry(fuselageL, height, capWallT),
      materials.wallMaterial
    );
    capBackWall.position.set(fuselageCX, height / 2 + 0.15, -depth / 2 + capWallT / 2);
    capBackWall.castShadow = true;
    rootGroup.add(capBackWall);

    const capLeftWall = new THREE.Mesh(
      new THREE.BoxGeometry(capWallT, height, depth - capWallT * 2),
      materials.wallMaterial
    );
    capLeftWall.position.set(-length / 2 + capWallT / 2, height / 2 + 0.15, 0);
    capLeftWall.castShadow = true;
    rootGroup.add(capLeftWall);

    // 3. Dual Horizontal Cyan LED Accent Channels Along Fuselage
    [-depth / 2 - 0.015, depth / 2 + 0.015].forEach((glowZ) => {
      [height * 0.28, height * 0.92].forEach((glowY) => {
        const cyanStrip = new THREE.Mesh(
          new THREE.BoxGeometry(length * 0.84, 0.035, 0.02),
          materials.capsuleGlowMaterial || materials.ledStripMaterial
        );
        cyanStrip.position.set(-length * 0.06, glowY, glowZ);
        rootGroup.add(cyanStrip);
      });
    });

    // 4. Wraparound Curved Panoramic Glazing (6mm + 18A + 6mm Low-E Glass)
    const cockpitX = length / 2;
    const cockpitGeo = new THREE.CylinderGeometry(
      cockpitRadius,
      cockpitRadius,
      height - 0.18,
      32,
      1,
      false,
      -Math.PI / 2,
      Math.PI
    );
    const cockpitGlass = new THREE.Mesh(cockpitGeo, materials.glassMaterial);
    cockpitGlass.position.set(cockpitX - cockpitRadius, height / 2 + 0.15, 0);
    frontWallGroup.add(cockpitGlass);

    // Top & bottom curved nose fascia rings framing cockpit glazing
    const noseCapGeo = new THREE.CylinderGeometry(cockpitRadius + 0.05, cockpitRadius + 0.05, 0.09, 28, 1, false, -Math.PI / 2, Math.PI);
    const noseBotCap = new THREE.Mesh(noseCapGeo, materials.chassisMaterial);
    noseBotCap.position.set(cockpitX - cockpitRadius, 0.15 + 0.045, 0);
    const noseTopCap = new THREE.Mesh(noseCapGeo, materials.roofMaterial);
    noseTopCap.position.set(cockpitX - cockpitRadius, height + 0.15 - 0.045, 0);
    frontWallGroup.add(noseBotCap, noseTopCap);

    // Aerospace canopy structural mullions
    [-Math.PI / 3, 0, Math.PI / 3].forEach((angle) => {
      const mullion = new THREE.Mesh(
        new THREE.CylinderGeometry(0.025, 0.025, height - 0.12, 8),
        materials.q235SteelMaterial || materials.chassisMaterial
      );
      mullion.position.set(
        cockpitX - cockpitRadius + Math.cos(angle) * cockpitRadius,
        height / 2 + 0.15,
        Math.sin(angle) * cockpitRadius
      );
      frontWallGroup.add(mullion);
    });

    // 5. Intelligent Biometric Access Entrance Door (-X end) + Segmented Front Facade (+Z)
    const fuselageRightX = -length / 2 + fuselageL;
    const doorX = -length / 2 + 1.25;
    const doorW = 0.96;
    const doorH = height - 0.28;
    const doorLeftEdge = doorX - doorW / 2;
    const doorRightEdge = doorX + doorW / 2;

    // Wall left of door & above door
    const leftDoorPierW = Math.max(0.08, doorLeftEdge - (-length / 2));
    const capFrontLeftPier = new THREE.Mesh(
      new THREE.BoxGeometry(leftDoorPierW, height, capWallT),
      materials.wallMaterial
    );
    capFrontLeftPier.position.set(-length / 2 + leftDoorPierW / 2, height / 2 + 0.15, frontZCap);
    frontWallGroup.add(capFrontLeftPier);

    const doorHdrH = height - doorH;
    if (doorHdrH > 0.02) {
      const doorHdr = new THREE.Mesh(
        new THREE.BoxGeometry(doorW, doorHdrH, capWallT),
        materials.wallMaterial
      );
      doorHdr.position.set(doorX, 0.15 + doorH + doorHdrH / 2, frontZCap);
      frontWallGroup.add(doorHdr);
    }

    // Dark door perimeter jambs + brushed door leaf + vertical handle + biometric keypad
    const dFrameMat = materials.darkDoorFrameMaterial || materials.chassisMaterial;
    const dLJamb = new THREE.Mesh(new THREE.BoxGeometry(0.05, doorH, 0.095), dFrameMat);
    dLJamb.position.set(doorLeftEdge + 0.025, 0.15 + doorH / 2, frontZCap + 0.005);
    const dRJamb = new THREE.Mesh(new THREE.BoxGeometry(0.05, doorH, 0.095), dFrameMat);
    dRJamb.position.set(doorRightEdge - 0.025, 0.15 + doorH / 2, frontZCap + 0.005);
    const dTopJamb = new THREE.Mesh(new THREE.BoxGeometry(doorW, 0.05, 0.095), dFrameMat);
    dTopJamb.position.set(doorX, 0.15 + doorH - 0.025, frontZCap + 0.005);
    const bioDoor = new THREE.Mesh(
      new THREE.BoxGeometry(doorW - 0.10, doorH - 0.05, 0.055),
      materials.q235SteelMaterial || materials.chassisMaterial
    );
    bioDoor.position.set(doorX, 0.15 + (doorH - 0.05) / 2, frontZCap + 0.005);
    const bioVisionGlass = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, doorH * 0.56, 0.062),
      materials.glassMaterial
    );
    bioVisionGlass.position.set(doorX - 0.12, 0.15 + doorH * 0.56, frontZCap + 0.008);
    const bioHandle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.014, 0.014, 0.72, 10),
      materials.metalTrimMaterial
    );
    bioHandle.position.set(doorX + 0.24, 0.15 + 1.08, frontZCap + 0.052);
    frontWallGroup.add(dLJamb, dRJamb, dTopJamb, bioDoor, bioVisionGlass, bioHandle);

    const keypad = new THREE.Mesh(
      new THREE.BoxGeometry(0.075, 0.22, 0.03),
      materials.capsuleGlowMaterial || materials.ledStripMaterial
    );
    keypad.position.set(doorX + 0.36, 1.35, frontZCap + 0.052);
    frontWallGroup.add(keypad);

    // Front Panoramic Low-E Window Panel with Hollow Perimeter Frame & Mullion
    const winSpanAvail = Math.max(0.4, fuselageRightX - (doorRightEdge + 0.25));
    const frontGlassW = Math.min(length - 2.6, winSpanAvail - 0.16);
    if (frontGlassW > 0.6) {
      const fWinCX = doorRightEdge + 0.25 + frontGlassW / 2;
      const centerPierW = Math.max(0.06, (fWinCX - frontGlassW / 2) - doorRightEdge);
      const centerPier = new THREE.Mesh(
        new THREE.BoxGeometry(centerPierW, height, capWallT),
        materials.wallMaterial
      );
      centerPier.position.set(doorRightEdge + centerPierW / 2, height / 2 + 0.15, frontZCap);
      frontWallGroup.add(centerPier);

      const fWinBotH = 0.28;
      const fWinTopH = 0.22;
      const fWinH = height - fWinBotH - fWinTopH;
      const fWinCY = 0.15 + fWinBotH + fWinH / 2;

      const fApron = new THREE.Mesh(new THREE.BoxGeometry(frontGlassW, fWinBotH, capWallT), materials.wallMaterial);
      fApron.position.set(fWinCX, 0.15 + fWinBotH / 2, frontZCap);
      const fHeader = new THREE.Mesh(new THREE.BoxGeometry(frontGlassW, fWinTopH, capWallT), materials.wallMaterial);
      fHeader.position.set(fWinCX, height + 0.15 - fWinTopH / 2, frontZCap);
      frontWallGroup.add(fApron, fHeader);

      const rightTailW = Math.max(0.05, fuselageRightX - (fWinCX + frontGlassW / 2));
      const rightTail = new THREE.Mesh(new THREE.BoxGeometry(rightTailW, height, capWallT), materials.wallMaterial);
      rightTail.position.set(fWinCX + frontGlassW / 2 + rightTailW / 2, height / 2 + 0.15, frontZCap);
      frontWallGroup.add(rightTail);

      const frontGlass = new THREE.Mesh(
        new THREE.BoxGeometry(frontGlassW - 0.08, fWinH - 0.08, 0.026),
        materials.glassMaterial
      );
      frontGlass.position.set(fWinCX, fWinCY, frontZCap);
      frontWallGroup.add(frontGlass);

      // 4-piece hollow window frame + center vertical mullion
      const wFT = 0.05;
      const wTopF = new THREE.Mesh(new THREE.BoxGeometry(frontGlassW, wFT, 0.095), dFrameMat);
      wTopF.position.set(fWinCX, fWinCY + fWinH / 2 - wFT / 2, frontZCap);
      const wBotF = new THREE.Mesh(new THREE.BoxGeometry(frontGlassW, wFT, 0.095), dFrameMat);
      wBotF.position.set(fWinCX, fWinCY - fWinH / 2 + wFT / 2, frontZCap);
      const wLF = new THREE.Mesh(new THREE.BoxGeometry(wFT, fWinH - wFT * 2, 0.095), dFrameMat);
      wLF.position.set(fWinCX - frontGlassW / 2 + wFT / 2, fWinCY, frontZCap);
      const wRF = new THREE.Mesh(new THREE.BoxGeometry(wFT, fWinH - wFT * 2, 0.095), dFrameMat);
      wRF.position.set(fWinCX + frontGlassW / 2 - wFT / 2, fWinCY, frontZCap);
      const wMul = new THREE.Mesh(new THREE.BoxGeometry(0.04, fWinH - wFT * 2, 0.075), dFrameMat);
      wMul.position.set(fWinCX, fWinCY, frontZCap);
      frontWallGroup.add(wTopF, wBotF, wLF, wRF, wMul);

      if (Boolean(state.hasCurtains) || Boolean(state.hasElectricBlinds)) {
        const capCurtain = createWindowTreatmentGroup({
          width: frontGlassW,
          height: fWinH,
          inZ: -capWallT / 2 - 0.008,
          style: state.curtainStyle || 'sheer-linen-curtain',
          venetianColor: state.venetianBlindColor,
          dropBelow: 0.12,
        });
        capCurtain.position.set(fWinCX, fWinCY, frontZCap);
        frontWallGroup.add(capCurtain);
      }
    }

    // 6. Motorized Panoramic Ceiling Starlight Skylight & Dark Aerodynamic Roof Cap
    const capsuleRoofCap = new THREE.Mesh(
      new THREE.BoxGeometry(fuselageL * 0.94, 0.03, depth * 0.88),
      materials.roofMaterial
    );
    capsuleRoofCap.position.set(fuselageCX, height + 0.15 + 0.015, 0);
    roofGroup.add(capsuleRoofCap);

    const skyX = length * 0.06;
    const skyW = 1.8;
    const skyD = 0.9;
    const skyY = height + 0.15 + roofThickness / 2;
    const skylightMesh = new THREE.Mesh(new THREE.BoxGeometry(skyW, 0.05, skyD), materials.glassMaterial);
    skylightMesh.position.set(skyX, skyY, 0);
    roofGroup.add(skylightMesh);

    // 4-piece hollow skylight perimeter frame (keeps glass completely clear & unoccluded)
    const sfT = 0.06;
    const sfN = new THREE.Mesh(new THREE.BoxGeometry(skyW + sfT * 2, 0.07, sfT), materials.chassisMaterial);
    sfN.position.set(skyX, skyY, -skyD / 2 - sfT / 2);
    const sfS = new THREE.Mesh(new THREE.BoxGeometry(skyW + sfT * 2, 0.07, sfT), materials.chassisMaterial);
    sfS.position.set(skyX, skyY, skyD / 2 + sfT / 2);
    const sfW = new THREE.Mesh(new THREE.BoxGeometry(sfT, 0.07, skyD), materials.chassisMaterial);
    sfW.position.set(skyX - skyW / 2 - sfT / 2, skyY, 0);
    const sfE = new THREE.Mesh(new THREE.BoxGeometry(sfT, 0.07, skyD), materials.chassisMaterial);
    sfE.position.set(skyX + skyW / 2 + sfT / 2, skyY, 0);
    roofGroup.add(sfN, sfS, sfW, sfE);

    // 7. D9 Special Recessed Outdoor Observation Sky Balcony
    if (isD9) {
      const balcW = 2.4;
      const balcD = depth * 0.85;
      const balcX = length / 2 - balcW / 2;
      const balcFloor = new THREE.Mesh(new THREE.BoxGeometry(balcW, 0.04, balcD), materials.woodDeckMaterial);
      balcFloor.position.set(balcX, 0.18, 0);
      rootGroup.add(balcFloor);

      const balcRail = new THREE.Mesh(new THREE.BoxGeometry(balcW, 0.95, 0.02), materials.glassMaterial);
      balcRail.position.set(balcX, 0.18 + 0.48, balcD / 2);
      rootGroup.add(balcRail);
    }

  } else if (modelSeries === 'folding') {
    // ---------------------------------------------------------------------
    // C. FOLDING & FAST-ASSEMBLY CONTAINER HOUSES
    // ---------------------------------------------------------------------
    const isFastAssembly = state.modelId === 'fast-assembly-20ft';
    const isXType = state.modelId === 'folding-x-type-20ft';

    // 1. ISO Standard Container Corner Castings on all 8 corners
    [-length / 2 + 0.08, length / 2 - 0.08].forEach((cx) => {
      [-depth / 2 + 0.08, depth / 2 - 0.08].forEach((cz) => {
        rootGroup.add(createIsoCornerCasting(cx, 0.08, cz));
        rootGroup.add(createIsoCornerCasting(cx, height + 0.15 - 0.08, cz));

        const col = new THREE.Mesh(
          new THREE.BoxGeometry(chassisBeamSize, height, chassisBeamSize),
          materials.q235SteelMaterial || materials.chassisMaterial
        );
        col.position.set(cx, height / 2 + 0.15, cz);
        col.castShadow = true;
        rootGroup.add(col);

        // Crane lifting eye lugs on fast-assembly model
        if (isFastAssembly) {
          const lug = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.018, 8, 16), materials.q235SteelMaterial);
          lug.position.set(cx, height + 0.15 + 0.08, cz);
          lug.rotation.x = Math.PI / 2;
          roofGroup.add(lug);
        }
      });
    });

    // 2. Rock Wool Sandwich Panels (50mm / 75mm Grade-A Fireproof)
    const backWall = new THREE.Mesh(
      new THREE.BoxGeometry(length, height, wallThickness),
      materials.corrugatedPanelMaterial || materials.wallMaterial
    );
    backWall.position.set(0, height / 2 + 0.15, -depth / 2 + wallThickness / 2);
    backWall.castShadow = true;
    rootGroup.add(backWall);

    [-length / 2 + wallThickness / 2, length / 2 - wallThickness / 2].forEach((sx) => {
      const sideWall = new THREE.Mesh(
        new THREE.BoxGeometry(wallThickness, height, depth - wallThickness),
        materials.corrugatedPanelMaterial || materials.wallMaterial
      );
      sideWall.position.set(sx, height / 2 + 0.15, 0);
      sideWall.castShadow = true;
      rootGroup.add(sideWall);

      // Scissor folding mechanism for X-Type model
      if (isXType) {
        const armLen = Math.hypot(depth * 0.7, height * 0.8);
        const angle = Math.atan2(height * 0.8, depth * 0.7);

        const arm1 = new THREE.Mesh(new THREE.BoxGeometry(0.04, armLen, 0.02), materials.q235SteelMaterial);
        arm1.position.set(sx + (sx > 0 ? 0.08 : -0.08), height / 2 + 0.15, 0);
        arm1.rotation.x = angle;
        rootGroup.add(arm1);

        const arm2 = new THREE.Mesh(new THREE.BoxGeometry(0.04, armLen, 0.02), materials.q235SteelMaterial);
        arm2.position.set(sx + (sx > 0 ? 0.08 : -0.08), height / 2 + 0.15, 0);
        arm2.rotation.x = -angle;
        rootGroup.add(arm2);

        // Center pivot pin
        const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.06, 12), materials.metalTrimMaterial);
        pin.position.set(sx + (sx > 0 ? 0.08 : -0.08), height / 2 + 0.15, 0);
        pin.rotation.z = Math.PI / 2;
        rootGroup.add(pin);
      }
    });

    // Z-Type Horizontal Folding Hinge Beams at Mid-Height
    if (!isFastAssembly && !isXType) {
      [-depth / 2, depth / 2].forEach((fz) => {
        const foldHinge = new THREE.Mesh(
          new THREE.BoxGeometry(length, 0.06, 0.08),
          materials.q235SteelMaterial || materials.chassisMaterial
        );
        foldHinge.position.set(0, height / 2 + 0.15, fz);
        rootGroup.add(foldHinge);
      });
    }

    // Segmented Front Wall (+Z) framing Steel Sandwich Door (900x2000mm) + Architectural Sliding Window
    const doorX = -length / 2 + 1.35;
    const doorW = 0.90;
    const doorH = 2.00;
    const winX = length / 4;
    const winW = 1.20;
    const winH = 0.93;
    const winBottomY = 1.12;
    const winCenterY = winBottomY + winH / 2;
    const winTopY = winBottomY + winH;
    const frontFoldZ = depth / 2 - wallThickness / 2;
    const foldWallMat = materials.corrugatedPanelMaterial || materials.wallMaterial;

    // Door Frame & Leaf (recessed with proud frame & lever handle)
    const fDoorFrameMat = materials.darkDoorFrameMaterial || materials.chassisMaterial;
    const dJambL = new THREE.Mesh(new THREE.BoxGeometry(0.05, doorH, wallThickness + 0.018), fDoorFrameMat);
    dJambL.position.set(doorX - doorW / 2 + 0.025, 0.15 + doorH / 2, frontFoldZ);
    const dJambR = new THREE.Mesh(new THREE.BoxGeometry(0.05, doorH, wallThickness + 0.018), fDoorFrameMat);
    dJambR.position.set(doorX + doorW / 2 - 0.025, 0.15 + doorH / 2, frontFoldZ);
    const dLintel = new THREE.Mesh(new THREE.BoxGeometry(doorW, 0.05, wallThickness + 0.018), fDoorFrameMat);
    dLintel.position.set(doorX, 0.15 + doorH - 0.025, frontFoldZ);
    const dSill = new THREE.Mesh(new THREE.BoxGeometry(doorW + 0.04, 0.03, wallThickness + 0.04), materials.metalTrimMaterial);
    dSill.position.set(doorX, 0.15 + 0.015, frontFoldZ + 0.01);
    const steelDoor = new THREE.Mesh(
      new THREE.BoxGeometry(doorW - 0.10, doorH - 0.06, 0.055),
      materials.wallMaterial
    );
    steelDoor.position.set(doorX, 0.15 + (doorH - 0.06) / 2 + 0.015, frontFoldZ);
    const steelDoorVision = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.72, 0.062),
      materials.glassMaterial
    );
    steelDoorVision.position.set(doorX, 0.15 + 1.38, frontFoldZ);
    frontWallGroup.add(dJambL, dJambR, dLintel, dSill, steelDoor, steelDoorVision);

    const doorLever = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.012, 0.15, 8),
      materials.metalTrimMaterial
    );
    doorLever.position.set(doorX + 0.30, 1.08, depth / 2 + 0.022);
    doorLever.rotation.z = Math.PI / 2;
    frontWallGroup.add(doorLever);

    // Architectural Sliding Window + protective security bars
    const hasFoldCurtains = Boolean(state.hasCurtains) || Boolean(state.hasElectricBlinds);
    const foldWinUnit = createArchitecturalWindowUnit({
      type: 'sliding',
      width: winW,
      height: winH,
      wallThickness,
      isWhiteFrame: false,
      hasBlinds: hasFoldCurtains,
      curtainStyle: hasFoldCurtains ? (state.curtainStyle || 'sheer-linen-curtain') : undefined,
      venetianColor: state.venetianBlindColor,
      dropBelow: 0.14,
    });
    foldWinUnit.position.set(winX, winCenterY, frontFoldZ);
    frontWallGroup.add(foldWinUnit);

    for (let b = -4; b <= 4; b++) {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, winH - 0.06, 8), materials.metalTrimMaterial);
      bar.position.set(winX + (b * (winW - 0.12)) / 10, winCenterY, depth / 2 + 0.012);
      frontWallGroup.add(bar);
    }

    // Exact non-overlapping Front Wall Enclosures around Door & Window Openings
    const leftSecW = Math.max(0.05, doorX - doorW / 2 - (-length / 2));
    const fPanel1 = new THREE.Mesh(
      new THREE.BoxGeometry(leftSecW, height, wallThickness),
      foldWallMat
    );
    fPanel1.position.set(-length / 2 + leftSecW / 2, height / 2 + 0.15, frontFoldZ);
    frontWallGroup.add(fPanel1);

    const foldDoorHdrH = height - doorH;
    if (foldDoorHdrH > 0.02) {
      const fDoorHdr = new THREE.Mesh(
        new THREE.BoxGeometry(doorW, foldDoorHdrH, wallThickness),
        foldWallMat
      );
      fDoorHdr.position.set(doorX, 0.15 + doorH + foldDoorHdrH / 2, frontFoldZ);
      frontWallGroup.add(fDoorHdr);
    }

    const midPierStart = doorX + doorW / 2;
    const midPierEnd = winX - winW / 2;
    const midPierW = Math.max(0.05, midPierEnd - midPierStart);
    const fPanelMid = new THREE.Mesh(
      new THREE.BoxGeometry(midPierW, height, wallThickness),
      foldWallMat
    );
    fPanelMid.position.set(midPierStart + midPierW / 2, height / 2 + 0.15, frontFoldZ);
    frontWallGroup.add(fPanelMid);

    const fWinApronH = winBottomY - 0.15;
    if (fWinApronH > 0.02) {
      const fWinApron = new THREE.Mesh(
        new THREE.BoxGeometry(winW, fWinApronH, wallThickness),
        foldWallMat
      );
      fWinApron.position.set(winX, 0.15 + fWinApronH / 2, frontFoldZ);
      frontWallGroup.add(fWinApron);
    }
    const fWinHdrH = (height + 0.15) - winTopY;
    if (fWinHdrH > 0.02) {
      const fWinHdr = new THREE.Mesh(
        new THREE.BoxGeometry(winW, fWinHdrH, wallThickness),
        foldWallMat
      );
      fWinHdr.position.set(winX, winTopY + fWinHdrH / 2, frontFoldZ);
      frontWallGroup.add(fWinHdr);
    }

    const rightSecW = Math.max(0.05, length / 2 - (winX + winW / 2));
    const fPanelRight = new THREE.Mesh(
      new THREE.BoxGeometry(rightSecW, height, wallThickness),
      foldWallMat
    );
    fPanelRight.position.set(length / 2 - rightSecW / 2, height / 2 + 0.15, frontFoldZ);
    frontWallGroup.add(fPanelRight);

    const cRoof = new THREE.Mesh(new THREE.BoxGeometry(length + 0.1, roofThickness, depth + 0.1), materials.roofMaterial);
    cRoof.position.set(0, height + 0.15 + roofThickness / 2, 0);
    roofGroup.add(cRoof);

  } else if (modelSeries !== 'shipping-container') {
    // ---------------------------------------------------------------------
    // D. APPLE CABIN ARCHITECTURAL SERIES (AC01, AC02, AC03, AC04, AD01, AD03)
    // ---------------------------------------------------------------------
    const cabinBaseH = isDuplex ? 2.48 : height;

    // 1. Signature Rounded Capsule Corners & Seamless Tubular Profile
    // Catalog constraint: Rounded radius geometry applied to all vertical columns
    // and horizontal roof/floor edge caps. Seamless capsule profile.
    const cornerRadius = 0.22; // 220mm rounded capsule corner radius
    const cornerHeight = cabinBaseH;

    // 4 vertical corner columns with smooth rounded capsule radius
    const cornerOffsets = [
      { x: -length / 2 + cornerRadius, z: -depth / 2 + cornerRadius, angle: Math.PI },
      { x: length / 2 - cornerRadius, z: -depth / 2 + cornerRadius, angle: -Math.PI / 2 },
      { x: -length / 2 + cornerRadius, z: depth / 2 - cornerRadius, angle: Math.PI / 2 },
      { x: length / 2 - cornerRadius, z: depth / 2 - cornerRadius, angle: 0 },
    ];

    cornerOffsets.forEach(({ x, z, angle }) => {
      // Rounded corner column: smooth quarter-cylinder profile
      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(cornerRadius, cornerRadius, cornerHeight, 20, 1, false, angle, Math.PI / 2),
        materials.q235SteelMaterial
      );
      post.position.set(x, cornerHeight / 2 + 0.15, z);
      post.castShadow = true;
      post.receiveShadow = true;
      rootGroup.add(post);

      // Primary internal load-bearing skeleton: 100x100x2.5mm galvanized steel box column
      const internalSteelCol = new THREE.Mesh(
        new THREE.BoxGeometry(0.10, cornerHeight, 0.10),
        materials.q235SteelMaterial
      );
      internalSteelCol.position.set(x, cornerHeight / 2 + 0.15, z);
      rootGroup.add(internalSteelCol);
    });

    // Horizontal rounded edge caps along top and bottom perimeter (seamless tubular profile)
    const capGeoX = new THREE.CylinderGeometry(cornerRadius, cornerRadius, length - cornerRadius * 2, 16, 1, false, 0, Math.PI);
    const topCapFront = new THREE.Mesh(capGeoX, materials.q235SteelMaterial);
    topCapFront.rotation.z = Math.PI / 2;
    topCapFront.rotation.x = -Math.PI / 2;
    topCapFront.position.set(0, cabinBaseH + 0.15 - cornerRadius, depth / 2 - cornerRadius);
    rootGroup.add(topCapFront);

    const botCapFront = new THREE.Mesh(capGeoX, materials.q235SteelMaterial);
    botCapFront.rotation.z = Math.PI / 2;
    botCapFront.rotation.x = Math.PI / 2;
    botCapFront.position.set(0, 0.15 + cornerRadius, depth / 2 - cornerRadius);
    rootGroup.add(botCapFront);

    const topCapRear = new THREE.Mesh(capGeoX, materials.q235SteelMaterial);
    topCapRear.rotation.z = Math.PI / 2;
    topCapRear.rotation.x = Math.PI / 2;
    topCapRear.position.set(0, cabinBaseH + 0.15 - cornerRadius, -depth / 2 + cornerRadius);
    rootGroup.add(topCapRear);

    const botCapRear = new THREE.Mesh(capGeoX, materials.q235SteelMaterial);
    botCapRear.rotation.z = Math.PI / 2;
    botCapRear.rotation.x = -Math.PI / 2;
    botCapRear.position.set(0, 0.15 + cornerRadius, -depth / 2 + cornerRadius);
    rootGroup.add(botCapRear);

    const capGeoZ = new THREE.CylinderGeometry(cornerRadius, cornerRadius, depth - cornerRadius * 2, 16, 1, false, 0, Math.PI);
    [-length / 2 + cornerRadius, length / 2 - cornerRadius].forEach((sx, idx) => {
      const rotY = idx === 0 ? Math.PI : 0;
      const topSideCap = new THREE.Mesh(capGeoZ, materials.q235SteelMaterial);
      topSideCap.rotation.x = Math.PI / 2;
      topSideCap.rotation.y = rotY;
      topSideCap.position.set(sx, cabinBaseH + 0.15 - cornerRadius, 0);
      rootGroup.add(topSideCap);

      const botSideCap = new THREE.Mesh(capGeoZ, materials.q235SteelMaterial);
      botSideCap.rotation.x = Math.PI / 2;
      botSideCap.rotation.y = rotY + Math.PI;
      botSideCap.position.set(sx, 0.15 + cornerRadius, 0);
      rootGroup.add(botSideCap);
    });

    // Spherical elbow nodes at all 8 capsule vertices for seamless tubular transition
    cornerOffsets.forEach(({ x, z }) => {
      [0.15 + cornerRadius, cabinBaseH + 0.15 - cornerRadius].forEach((yNode) => {
        const sphereCap = new THREE.Mesh(
          new THREE.SphereGeometry(cornerRadius, 14, 14),
          materials.q235SteelMaterial
        );
        sphereCap.position.set(x, yNode, z);
        rootGroup.add(sphereCap);
      });
    });

    // 2. Solid Wall Assembly: 50mm Bamboo Wood Fiber Graphene Insulation Boards
    const wallTGraphene = 0.05; // 50mm integrated board thickness
    const solidBackW = length - cornerRadius * 2;
    const solidBackH = cabinBaseH - cornerRadius * 2;

    const backWallGraphene = new THREE.Mesh(
      new THREE.BoxGeometry(solidBackW, solidBackH, wallTGraphene),
      materials.bambooGrapheneWallMaterial
    );
    backWallGraphene.position.set(0, cabinBaseH / 2 + 0.15, -depth / 2 + wallTGraphene / 2);
    backWallGraphene.castShadow = true;
    backWallGraphene.receiveShadow = true;
    rootGroup.add(backWallGraphene);

    // Solid side walls
    const solidSideW = depth - cornerRadius * 2;
    [-length / 2 + wallTGraphene / 2, length / 2 - wallTGraphene / 2].forEach((sx, sIdx) => {
      const hasPicWin = (isAC02 || isAC04) && sIdx === 1;

      if (!hasPicWin) {
        const sideWall = new THREE.Mesh(
          new THREE.BoxGeometry(wallTGraphene, solidBackH, solidSideW),
          materials.bambooGrapheneWallMaterial
        );
        sideWall.position.set(sx, cabinBaseH / 2 + 0.15, 0);
        sideWall.castShadow = true;
        rootGroup.add(sideWall);
      } else {
        const picWinW = 1.30;
        const picWinH = 1.20;
        const winY = 1.55;
        const wallBottomH = Math.max(0.1, winY - picWinH / 2 - (0.15 + cornerRadius));
        const wallTopH = Math.max(0.1, (cabinBaseH + 0.15 - cornerRadius) - (winY + picWinH / 2));
        const flankW = Math.max(0.1, (solidSideW - picWinW) / 2);

        // Lower wall below window
        const wallBelow = new THREE.Mesh(
          new THREE.BoxGeometry(wallTGraphene, wallBottomH, solidSideW),
          materials.bambooGrapheneWallMaterial
        );
        wallBelow.position.set(sx, 0.15 + cornerRadius + wallBottomH / 2, 0);
        wallBelow.castShadow = true;
        rootGroup.add(wallBelow);

        // Upper wall above window
        const wallAbove = new THREE.Mesh(
          new THREE.BoxGeometry(wallTGraphene, wallTopH, solidSideW),
          materials.bambooGrapheneWallMaterial
        );
        wallAbove.position.set(sx, cabinBaseH + 0.15 - cornerRadius - wallTopH / 2, 0);
        wallAbove.castShadow = true;
        rootGroup.add(wallAbove);

        // Flanking wall segments
        [-1, 1].forEach((fDir) => {
          const flankWall = new THREE.Mesh(
            new THREE.BoxGeometry(wallTGraphene, picWinH, flankW),
            materials.bambooGrapheneWallMaterial
          );
          flankWall.position.set(sx, winY, fDir * (picWinW / 2 + flankW / 2));
          flankWall.castShadow = true;
          rootGroup.add(flankWall);
        });

        // Side picture window with hollow 4-piece broken-bridge aluminum frame
        const picWinGlass = new THREE.Mesh(
          new THREE.BoxGeometry(0.036, picWinH - 0.04, picWinW - 0.04),
          materials.glassMaterial
        );
        picWinGlass.position.set(sx, winY, 0);
        rootGroup.add(picWinGlass);

        const pFT = 0.05;
        const pTop = new THREE.Mesh(new THREE.BoxGeometry(0.07, pFT, picWinW + 0.06), materials.chassisMaterial);
        pTop.position.set(sx, winY + picWinH / 2 + pFT / 2 - 0.02, 0);
        const pBot = new THREE.Mesh(new THREE.BoxGeometry(0.07, pFT, picWinW + 0.06), materials.chassisMaterial);
        pBot.position.set(sx, winY - picWinH / 2 - pFT / 2 + 0.02, 0);
        const pLeft = new THREE.Mesh(new THREE.BoxGeometry(0.07, picWinH, pFT), materials.chassisMaterial);
        pLeft.position.set(sx, winY, -picWinW / 2 - pFT / 2 + 0.02);
        const pRight = new THREE.Mesh(new THREE.BoxGeometry(0.07, picWinH, pFT), materials.chassisMaterial);
        pRight.position.set(sx, winY, picWinW / 2 + pFT / 2 - 0.02);
        rootGroup.add(pTop, pBot, pLeft, pRight);
      }

      // Model-specific exterior wood-grain aluminum decorative slats for AC02
      if (isAC02) {
        const numSlats = 16;
        for (let sl = 0; sl < numSlats; sl++) {
          const slatY = 0.15 + cornerRadius + (sl * (solidBackH / numSlats));
          const slat = new THREE.Mesh(
            new THREE.BoxGeometry(0.02, 0.04, solidSideW - 0.1),
            materials.woodgrainSteelMaterial || materials.cabinetWoodNicheMaterial
          );
          slat.position.set(sx + (sIdx === 0 ? -0.015 : 0.015), slatY, 0);
          rootGroup.add(slat);
        }
      }
    });

    // 3. Continuous Floor-to-Ceiling Panoramic Double Glazing Front Facade
    // Continuous curtain wall enclosed in broken-bridge aluminum frames (6+12A+6 Low-E)
    // Completely unobstructed by opaque structural cross-bracing!
    const frontOpenW = length - cornerRadius * 2;
    const frontOpenH = cabinBaseH - cornerRadius * 2;
    const frontGlassCenterY = cabinBaseH / 2 + 0.15;
    const frontElevationZ = depth / 2 - 0.04;

    // Slender broken-bridge aluminum perimeter frame
    const curtainFrameTop = new THREE.Mesh(
      new THREE.BoxGeometry(frontOpenW, 0.05, 0.07),
      materials.chassisMaterial
    );
    curtainFrameTop.position.set(0, cabinBaseH + 0.15 - cornerRadius - 0.025, frontElevationZ);
    frontWallGroup.add(curtainFrameTop);

    const curtainFrameBot = new THREE.Mesh(
      new THREE.BoxGeometry(frontOpenW, 0.05, 0.07),
      materials.chassisMaterial
    );
    curtainFrameBot.position.set(0, 0.15 + cornerRadius + 0.025, frontElevationZ);
    frontWallGroup.add(curtainFrameBot);

    // Integrated Broken-Bridge Aluminum Double Glass Entrance Door
    const isSmallCabin = isAC01 || isDuplex;
    const glassDoorW = isSmallCabin ? 1.10 : 1.88;
    const glassDoorH = frontOpenH - 0.04;
    const doorXPos = isSmallCabin ? -frontOpenW / 2 + glassDoorW / 2 + 0.45 : 0;

    // Door perimeter frame (broken-bridge aluminum) - hollow 4-piece jamb system to keep glass opening clear
    const frameT = 0.055;
    const dTop = new THREE.Mesh(new THREE.BoxGeometry(glassDoorW, frameT, 0.065), materials.chassisMaterial);
    dTop.position.set(doorXPos, frontGlassCenterY + glassDoorH / 2 - frameT / 2, frontElevationZ);
    const dBot = new THREE.Mesh(new THREE.BoxGeometry(glassDoorW, frameT, 0.065), materials.chassisMaterial);
    dBot.position.set(doorXPos, frontGlassCenterY - glassDoorH / 2 + frameT / 2, frontElevationZ);
    const dLeft = new THREE.Mesh(new THREE.BoxGeometry(frameT, glassDoorH - frameT * 2, 0.065), materials.chassisMaterial);
    dLeft.position.set(doorXPos - glassDoorW / 2 + frameT / 2, frontGlassCenterY, frontElevationZ);
    const dRight = new THREE.Mesh(new THREE.BoxGeometry(frameT, glassDoorH - frameT * 2, 0.065), materials.chassisMaterial);
    dRight.position.set(doorXPos + glassDoorW / 2 - frameT / 2, frontGlassCenterY, frontElevationZ);
    frontWallGroup.add(dTop, dBot, dLeft, dRight);

    // Double glass door panels (respects state.glazing Main Entrance Door style)
    const isCabinDouble =
      state.glazing === 'broken-bridge-double-door' ||
      state.glazing === 'aluminum-alloy-double-door' ||
      state.glazing === 'kfc-double-door';
    const isCabinGrille =
      state.glazing === 'broken-bridge-grille-door' ||
      state.glazing === 'aluminum-alloy-double-door';

    if (glassDoorW > 1.5) {
      const halfDoorW = glassDoorW / 2 - 0.02;
      const doorPaneL = new THREE.Mesh(
        new THREE.BoxGeometry(halfDoorW, glassDoorH - 0.08, 0.024),
        materials.glassMaterial
      );
      doorPaneL.position.set(doorXPos - halfDoorW / 2 + 0.01, frontGlassCenterY, frontElevationZ + (isCabinDouble ? 0 : -0.012));

      const doorPaneR = new THREE.Mesh(
        new THREE.BoxGeometry(halfDoorW, glassDoorH - 0.08, 0.024),
        materials.glassMaterial
      );
      doorPaneR.position.set(doorXPos + halfDoorW / 2 - 0.01, frontGlassCenterY, frontElevationZ + (isCabinDouble ? 0 : 0.012));
      frontWallGroup.add(doorPaneL, doorPaneR);

      if (isCabinDouble) {
        const centerAstragal = new THREE.Mesh(
          new THREE.BoxGeometry(0.04, glassDoorH - 0.06, 0.045),
          materials.chassisMaterial
        );
        centerAstragal.position.set(doorXPos, frontGlassCenterY, frontElevationZ + 0.01);
        frontWallGroup.add(centerAstragal);
      }

      if (isCabinGrille) {
        for (let gx = -glassDoorW / 2 + 0.22; gx <= glassDoorW / 2 - 0.22; gx += 0.24) {
          const bar = new THREE.Mesh(
            new THREE.BoxGeometry(0.018, glassDoorH - 0.12, 0.018),
            materials.chassisMaterial
          );
          bar.position.set(doorXPos + gx, frontGlassCenterY, frontElevationZ + 0.025);
          frontWallGroup.add(bar);
        }
      }
    } else {
      // Single full-vision swing patio door
      const singlePane = new THREE.Mesh(
        new THREE.BoxGeometry(glassDoorW - 0.08, glassDoorH - 0.08, 0.024),
        materials.glassMaterial
      );
      singlePane.position.set(doorXPos, frontGlassCenterY, frontElevationZ);
      frontWallGroup.add(singlePane);
    }

    // Vertical stainless steel architectural pull handle(s)
    if (state.glazing === 'kfc-double-door' || isCabinDouble) {
      [-0.08, 0.08].forEach((hx) => {
        const pull = new THREE.Mesh(
          new THREE.CylinderGeometry(0.014, 0.014, state.glazing === 'kfc-double-door' ? 1.1 : 0.75, 12),
          materials.metalTrimMaterial
        );
        pull.position.set(doorXPos + hx, frontGlassCenterY - 0.05, frontElevationZ + 0.048);
        frontWallGroup.add(pull);
      });
    } else {
      const pullHandle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.014, 0.014, 0.75, 12),
        materials.metalTrimMaterial
      );
      pullHandle.position.set(doorXPos + (glassDoorW > 1.5 ? 0.06 : glassDoorW / 2 - 0.08), frontGlassCenterY - 0.1, frontElevationZ + 0.045);
      frontWallGroup.add(pullHandle);
    }

    if (state.hasSmartDoorLock) {
      const lockKeypad = new THREE.Mesh(
        new THREE.BoxGeometry(0.065, 0.22, 0.035),
        materials.ledStripMaterial
      );
      lockKeypad.position.set(doorXPos + (glassDoorW > 1.5 ? 0.14 : glassDoorW / 2 + 0.04), frontGlassCenterY, frontElevationZ + 0.045);
      frontWallGroup.add(lockKeypad);
    }

    // Panoramic fixed double glass curtain wall panes (Left & Right Spans)
    // Left span
    const leftCurtainW = (doorXPos - glassDoorW / 2) - (-frontOpenW / 2);
    if (leftCurtainW > 0.15) {
      const leftGlass = new THREE.Mesh(
        new THREE.BoxGeometry(leftCurtainW, frontOpenH - 0.04, 0.028),
        materials.glassMaterial
      );
      leftGlass.position.set(-frontOpenW / 2 + leftCurtainW / 2, frontGlassCenterY, frontElevationZ);
      frontWallGroup.add(leftGlass);

      const numLeftMullions = Math.max(0, Math.floor(leftCurtainW / 1.7));
      for (let lm = 1; lm <= numLeftMullions; lm++) {
        const mul = new THREE.Mesh(
          new THREE.BoxGeometry(0.045, frontOpenH, 0.07),
          materials.chassisMaterial
        );
        mul.position.set(-frontOpenW / 2 + (lm * leftCurtainW) / (numLeftMullions + 1), frontGlassCenterY, frontElevationZ);
        frontWallGroup.add(mul);
      }
    }

    // Right span
    const rightCurtainW = frontOpenW / 2 - (doorXPos + glassDoorW / 2);
    if (rightCurtainW > 0.15) {
      const rightGlass = new THREE.Mesh(
        new THREE.BoxGeometry(rightCurtainW, frontOpenH - 0.04, 0.028),
        materials.glassMaterial
      );
      rightGlass.position.set(doorXPos + glassDoorW / 2 + rightCurtainW / 2, frontGlassCenterY, frontElevationZ);
      frontWallGroup.add(rightGlass);

      const numRightMullions = Math.max(0, Math.floor(rightCurtainW / 1.7));
      for (let rm = 1; rm <= numRightMullions; rm++) {
        const mul = new THREE.Mesh(
          new THREE.BoxGeometry(0.045, frontOpenH, 0.07),
          materials.chassisMaterial
        );
        mul.position.set(doorXPos + glassDoorW / 2 + (rm * rightCurtainW) / (numRightMullions + 1), frontGlassCenterY, frontElevationZ);
        frontWallGroup.add(mul);
      }
    }

    if (Boolean(state.hasCurtains) || Boolean(state.hasElectricBlinds)) {
      const activeCurtainStyle = state.curtainStyle || 'sheer-linen-curtain';
      if (leftCurtainW > 0.35) {
        const leftTreat = createWindowTreatmentGroup({
          width: leftCurtainW,
          height: frontOpenH - 0.12,
          inZ: -0.045,
          style: activeCurtainStyle,
          venetianColor: state.venetianBlindColor,
          dropBelow: 0.04,
        });
        leftTreat.position.set(-frontOpenW / 2 + leftCurtainW / 2, frontGlassCenterY, frontElevationZ);
        frontWallGroup.add(leftTreat);
      }
      if (rightCurtainW > 0.35) {
        const rightTreat = createWindowTreatmentGroup({
          width: rightCurtainW,
          height: frontOpenH - 0.12,
          inZ: -0.045,
          style: activeCurtainStyle,
          venetianColor: state.venetianBlindColor,
          dropBelow: 0.04,
        });
        rightTreat.position.set(doorXPos + glassDoorW / 2 + rightCurtainW / 2, frontGlassCenterY, frontElevationZ);
        frontWallGroup.add(rightTreat);
      }
    }

    // Ground roof slab
    const roofSlab = new THREE.Mesh(
      new THREE.BoxGeometry(length, roofThickness, depth),
      materials.roofMaterial
    );
    roofSlab.position.set(0, cabinBaseH + 0.15 + roofThickness / 2, 0);
    roofSlab.castShadow = true;
    roofGroup.add(roofSlab);

    // 4. AC03 Model-Specific: Exactly 18.7 m² Rooftop Terrace Deck & Exterior Flight Stairs
    if (isAC03) {
      // Catalog constraint: Exactly 18.7 m² walkable observation deck (8,500mm x 2,200mm = 18.7 m²)
      const deckW = 8.5; // 8,500mm
      const deckD = 2.2; // 2,200mm
      const deckY = cabinBaseH + 0.15 + roofThickness; // Deck floor level (2.48m from ground)
      const deckFloorThick = 0.04;

      // Walkable composite wood decking
      const terraceDeck = new THREE.Mesh(
        new THREE.BoxGeometry(deckW, deckFloorThick, deckD),
        materials.woodDeckMaterial
      );
      terraceDeck.position.set(0, deckY + deckFloorThick / 2, 0);
      terraceDeck.receiveShadow = true;
      terraceGroup.add(terraceDeck);

      // Secure Perimeter Glass Railing:
      // Total height with railing reads EXACTLY 3,360mm (3.36m from ground):
      // deckY + deckFloorThick + railH = 3.36m => railH = 3.36 - (2.48 + 0.04) = 0.84m (840mm)
      const railH = 3.36 - (deckY + deckFloorThick);
      const railCenterY = deckY + deckFloorThick + railH / 2;

      // Front & Rear safety glass railings
      [-deckD / 2 + 0.02, deckD / 2 - 0.02].forEach((rz) => {
        const railGlass = new THREE.Mesh(
          new THREE.BoxGeometry(deckW, railH - 0.04, 0.016),
          materials.glassMaterial
        );
        railGlass.position.set(0, railCenterY, rz);
        terraceGroup.add(railGlass);

        // Top handrail (stainless steel / broken-bridge aluminum)
        const handrail = new THREE.Mesh(
          new THREE.BoxGeometry(deckW, 0.04, 0.04),
          materials.metalTrimMaterial
        );
        handrail.position.set(0, 3.36 - 0.02, rz);
        terraceGroup.add(handrail);
      });

      // Right end safety glass railing
      const rightRail = new THREE.Mesh(
        new THREE.BoxGeometry(0.016, railH - 0.04, deckD - 0.04),
        materials.glassMaterial
      );
      rightRail.position.set(deckW / 2 - 0.02, railCenterY, 0);
      terraceGroup.add(rightRail);

      const rightHandrail = new THREE.Mesh(
        new THREE.BoxGeometry(0.04, 0.04, deckD),
        materials.metalTrimMaterial
      );
      rightHandrail.position.set(deckW / 2 - 0.02, 3.36 - 0.02, 0);
      terraceGroup.add(rightHandrail);

      // Left end safety railing (with opening for stairs gate)
      const stairLandingGateW = 0.85;
      const leftRailW = (deckD - stairLandingGateW) / 2;
      [-deckD / 2 + leftRailW / 2, deckD / 2 - leftRailW / 2].forEach((lz) => {
        const leftRail = new THREE.Mesh(
          new THREE.BoxGeometry(0.016, railH - 0.04, leftRailW),
          materials.glassMaterial
        );
        leftRail.position.set(-deckW / 2 + 0.02, railCenterY, lz);
        terraceGroup.add(leftRail);

        const lHandrail = new THREE.Mesh(
          new THREE.BoxGeometry(0.04, 0.04, leftRailW),
          materials.metalTrimMaterial
        );
        lHandrail.position.set(-deckW / 2 + 0.02, 3.36 - 0.02, lz);
        terraceGroup.add(lHandrail);
      });

      // External Heavy-Duty Steel Flight Staircase (leading up to rooftop terrace):
      // Positioned on exterior solid side (-X end, dock to chassis beam and terrace deck)
      // Zero clipping through front panoramic glass!
      const stairX = -deckW / 2 - 0.58;
      const stairSteps = 14;
      const stairRise = (deckY + deckFloorThick) / stairSteps;
      const stairTreadD = 0.26;
      const stairTreadW = 0.82;
      const stairTotalD = stairSteps * stairTreadD;

      const acStairsGroup = new THREE.Group();
      for (let st = 0; st < stairSteps; st++) {
        const stepY = st * stairRise + stairRise / 2;
        const stepZ = -stairTotalD / 2 + st * stairTreadD + stairTreadD / 2;
        const tread = new THREE.Mesh(
          new THREE.BoxGeometry(stairTreadW, 0.035, stairTreadD - 0.02),
          materials.stairTreadMaterial
        );
        tread.position.set(stairX, stepY, stepZ);
        tread.castShadow = true;
        acStairsGroup.add(tread);
      }

      // Q235 galvanized steel channel stringers
      const stringerLen = Math.hypot(deckY + deckFloorThick, stairTotalD);
      const stringerAng = Math.atan2(deckY + deckFloorThick, stairTotalD);
      [-stairTreadW / 2, stairTreadW / 2].forEach((sxOffset) => {
        const str = new THREE.Mesh(
          new THREE.BoxGeometry(0.04, 0.16, stringerLen + 0.15),
          materials.q235SteelMaterial
        );
        str.position.set(stairX + sxOffset, (deckY + deckFloorThick) / 2, 0);
        str.rotation.x = -stringerAng;
        acStairsGroup.add(str);

        // Safety handrail along staircase
        const railBar = new THREE.Mesh(
          new THREE.CylinderGeometry(0.02, 0.02, stringerLen, 8),
          materials.metalTrimMaterial
        );
        railBar.position.set(stairX + sxOffset, (deckY + deckFloorThick) / 2 + 0.85, 0);
        railBar.rotation.x = -stringerAng;
        acStairsGroup.add(railBar);
      });

      // Structural steel docking brackets connecting stairs cleanly to cabin frame
      const dockBase = new THREE.Mesh(
        new THREE.BoxGeometry(0.58, 0.08, 0.12),
        materials.q235SteelMaterial
      );
      dockBase.position.set(-deckW / 2 - 0.29, 0.15, -stairTotalD / 2 + 0.2);
      acStairsGroup.add(dockBase);

      const dockTop = new THREE.Mesh(
        new THREE.BoxGeometry(0.58, 0.08, 0.12),
        materials.q235SteelMaterial
      );
      dockTop.position.set(-deckW / 2 - 0.29, deckY + deckFloorThick - 0.04, stairTotalD / 2 - 0.2);
      acStairsGroup.add(dockTop);

      rootGroup.add(acStairsGroup);
    }

    // 5. AD Series Model-Specific: Two-Storey Modular Duplex Configurations (AD01 & AD03)
    if (isDuplex) {
      // Catalog constraint: Total height of 4.96m (AD03) or 4.98m (AD01)
      const totalDuplexH = isAD01 ? 4.98 : 4.96;
      const groundH = 2.48;
      const upperH = totalDuplexH - groundH; // 2.50m for AD01, 2.48m for AD03
      const upperBaseY = groundH; // Elevation where upper floor begins

      // Upper floor cantilever module
      // Upper floor is cantilevered, extending outward beyond base footprint
      const upperModuleL = 5.8;
      const upperModuleD = 2.2;
      const cantileverShiftX = 1.85; // 1.85m outward cantilever beyond base at +X
      const upperCenterX = cantileverShiftX / 2; // Center of upper module

      const duplexUpperGroup = new THREE.Group();

      // Inter-storey structural Q235 galvanized steel box beams (150x210x3.0mm)
      const interBeamL = upperModuleL + 0.1;
      [-upperModuleD / 2 + 0.1, upperModuleD / 2 - 0.1].forEach((bz) => {
        const beam = new THREE.Mesh(
          new THREE.BoxGeometry(interBeamL, 0.18, 0.15),
          materials.q235SteelMaterial
        );
        beam.position.set(upperCenterX, upperBaseY + 0.09, bz);
        beam.castShadow = true;
        duplexUpperGroup.add(beam);
      });

      // Upper floor 18mm MGO board subfloor & waterproof composite wood flooring
      const upperFloor = new THREE.Mesh(
        new THREE.PlaneGeometry(upperModuleL - 0.04, upperModuleD - 0.04),
        materials.compositeWoodFloorMaterial || materials.floorMaterial
      );
      upperFloor.rotation.x = -Math.PI / 2;
      upperFloor.position.set(upperCenterX, upperBaseY + 0.182, 0);
      upperFloor.receiveShadow = true;
      duplexUpperGroup.add(upperFloor);

      // Upper floor master bedroom module & rounded capsule corners
      const upperSuiteL = 4.2; // Conditioned master suite length
      const upperSuiteCenterX = upperCenterX - (upperModuleL - upperSuiteL) / 2;
      const upperSuiteCornerR = 0.20;

      // Upper suite corner columns with rounded radius
      [
        { x: upperSuiteCenterX - upperSuiteL / 2 + upperSuiteCornerR, z: -upperModuleD / 2 + upperSuiteCornerR },
        { x: upperSuiteCenterX + upperSuiteL / 2 - upperSuiteCornerR, z: -upperModuleD / 2 + upperSuiteCornerR },
        { x: upperSuiteCenterX - upperSuiteL / 2 + upperSuiteCornerR, z: upperModuleD / 2 - upperSuiteCornerR },
        { x: upperSuiteCenterX + upperSuiteL / 2 - upperSuiteCornerR, z: upperModuleD / 2 - upperSuiteCornerR },
      ].forEach(({ x, z }) => {
        const uPost = new THREE.Mesh(
          new THREE.CylinderGeometry(upperSuiteCornerR, upperSuiteCornerR, upperH - 0.18, 16),
          materials.q235SteelMaterial
        );
        uPost.position.set(x, upperBaseY + 0.18 + (upperH - 0.18) / 2, z);
        duplexUpperGroup.add(uPost);
      });

      // Upper floor rear solid wall (50mm bamboo wood fiber graphene insulation)
      const uBackWall = new THREE.Mesh(
        new THREE.BoxGeometry(upperSuiteL - upperSuiteCornerR * 2, upperH - 0.22, 0.05),
        materials.bambooGrapheneWallMaterial
      );
      uBackWall.position.set(upperSuiteCenterX, upperBaseY + 0.18 + (upperH - 0.22) / 2, -upperModuleD / 2 + 0.025);
      duplexUpperGroup.add(uBackWall);

      // Upper floor front panoramic double glazing curtain wall in hollow broken-bridge aluminum frame
      const uGlassW = upperSuiteL - upperSuiteCornerR * 2;
      const uGlassH = upperH - 0.26;
      const uGlassCY = upperBaseY + 0.18 + uGlassH / 2 + 0.02;
      const uGlassZ = upperModuleD / 2 - 0.035;
      const uFrontGlass = new THREE.Mesh(
        new THREE.BoxGeometry(uGlassW - 0.06, uGlassH - 0.06, 0.025),
        materials.glassMaterial
      );
      uFrontGlass.position.set(upperSuiteCenterX, uGlassCY, uGlassZ);
      duplexUpperGroup.add(uFrontGlass);

      const uFT = 0.055;
      const uFTop = new THREE.Mesh(new THREE.BoxGeometry(uGlassW + 0.04, uFT, 0.07), materials.chassisMaterial);
      uFTop.position.set(upperSuiteCenterX, uGlassCY + uGlassH / 2 - uFT / 2 + 0.01, uGlassZ);
      const uFBot = new THREE.Mesh(new THREE.BoxGeometry(uGlassW + 0.04, uFT, 0.07), materials.chassisMaterial);
      uFBot.position.set(upperSuiteCenterX, uGlassCY - uGlassH / 2 + uFT / 2 - 0.01, uGlassZ);
      const uFL = new THREE.Mesh(new THREE.BoxGeometry(uFT, uGlassH, 0.07), materials.chassisMaterial);
      uFL.position.set(upperSuiteCenterX - uGlassW / 2 - uFT / 2 + 0.02, uGlassCY, uGlassZ);
      const uFR = new THREE.Mesh(new THREE.BoxGeometry(uFT, uGlassH, 0.07), materials.chassisMaterial);
      uFR.position.set(upperSuiteCenterX + uGlassW / 2 + uFT / 2 - 0.02, uGlassCY, uGlassZ);
      const uFMul = new THREE.Mesh(new THREE.BoxGeometry(0.045, uGlassH - 0.06, 0.06), materials.chassisMaterial);
      uFMul.position.set(upperSuiteCenterX, uGlassCY, uGlassZ);
      duplexUpperGroup.add(uFTop, uFBot, uFL, uFR, uFMul);

      // Upper floor cantilever observation balcony deck (extending past upper suite)
      const balcDeckW = upperModuleL - upperSuiteL;
      const balcCenterX = upperCenterX + upperModuleL / 2 - balcDeckW / 2;
      const balcDeck = new THREE.Mesh(
        new THREE.BoxGeometry(balcDeckW, 0.04, upperModuleD),
        materials.woodDeckMaterial
      );
      balcDeck.position.set(balcCenterX, upperBaseY + 0.18 + 0.02, 0);
      duplexUpperGroup.add(balcDeck);

      // Cantilever balcony perimeter safety glass railing (height 0.95m)
      const balcRailH = 0.95;
      const balcFrontRail = new THREE.Mesh(
        new THREE.BoxGeometry(balcDeckW, balcRailH, 0.016),
        materials.glassMaterial
      );
      balcFrontRail.position.set(balcCenterX, upperBaseY + 0.20 + balcRailH / 2, upperModuleD / 2 - 0.02);
      duplexUpperGroup.add(balcFrontRail);

      const balcEndRail = new THREE.Mesh(
        new THREE.BoxGeometry(0.016, balcRailH, upperModuleD),
        materials.glassMaterial
      );
      balcEndRail.position.set(upperCenterX + upperModuleL / 2 - 0.02, upperBaseY + 0.20 + balcRailH / 2, 0);
      duplexUpperGroup.add(balcEndRail);

      // Upper floor roof slab with rounded capsule edge trims
      const upperRoof = new THREE.Mesh(
        new THREE.BoxGeometry(upperModuleL, 0.14, upperModuleD),
        materials.roofMaterial
      );
      upperRoof.position.set(upperCenterX, totalDuplexH - 0.07, 0);
      upperRoof.castShadow = true;
      roofGroup.add(upperRoof);

      // Catalog constraint: V-shaped or vertical structural Q235 galvanized steel pillars
      // supporting the cantilevered upper floor
      const pillarGroundY = 0.0;
      const pillarTopY = upperBaseY;
      const pillarSpanH = pillarTopY - pillarGroundY;
      const cantileverAnchorX = length / 2 + cantileverShiftX * 0.55;

      [-upperModuleD / 2 + 0.25, upperModuleD / 2 - 0.25].forEach((pz) => {
        // V-shaped galvanized steel pillar struts
        const vSpread = 0.55;
        const vLen = Math.hypot(vSpread, pillarSpanH);
        const vAng = Math.atan2(vSpread, pillarSpanH);

        const vStrutL = new THREE.Mesh(
          new THREE.CylinderGeometry(0.055, 0.055, vLen, 12),
          materials.q235SteelMaterial
        );
        vStrutL.position.set(cantileverAnchorX - vSpread / 2, pillarSpanH / 2, pz);
        vStrutL.rotation.z = -vAng;
        duplexUpperGroup.add(vStrutL);

        const vStrutR = new THREE.Mesh(
          new THREE.CylinderGeometry(0.055, 0.055, vLen, 12),
          materials.q235SteelMaterial
        );
        vStrutR.position.set(cantileverAnchorX + vSpread / 2, pillarSpanH / 2, pz);
        vStrutR.rotation.z = vAng;
        duplexUpperGroup.add(vStrutR);

        // Ground concrete/steel foundation footpads
        const padMesh = new THREE.Mesh(
          new THREE.BoxGeometry(0.40, 0.08, 0.40),
          materials.isoCornerCastingMaterial || materials.q235SteelMaterial
        );
        padMesh.position.set(cantileverAnchorX, 0.04, pz);
        duplexUpperGroup.add(padMesh);
      });

      // External Connecting Staircase for AD Duplex:
      // Connects ground level to upper cantilever floor (cleanly docked to structural frame)
      const adStairsGroup = new THREE.Group();
      const adStairX = -length / 2 - 0.60;
      const adSteps = 15;
      const adRise = upperBaseY / adSteps;
      const adTreadD = 0.26;
      const adTreadW = 0.82;
      const adTotalD = adSteps * adTreadD;

      for (let s = 0; s < adSteps; s++) {
        const stepY = s * adRise + adRise / 2;
        const stepZ = -adTotalD / 2 + s * adTreadD + adTreadD / 2;
        const tread = new THREE.Mesh(
          new THREE.BoxGeometry(adTreadW, 0.035, adTreadD - 0.02),
          materials.stairTreadMaterial
        );
        tread.position.set(adStairX, stepY, stepZ);
        tread.castShadow = true;
        adStairsGroup.add(tread);
      }

      const adStringerLen = Math.hypot(upperBaseY, adTotalD);
      const adStringerAng = Math.atan2(upperBaseY, adTotalD);
      [-adTreadW / 2, adTreadW / 2].forEach((sxOffset) => {
        const str = new THREE.Mesh(
          new THREE.BoxGeometry(0.04, 0.16, adStringerLen + 0.15),
          materials.q235SteelMaterial
        );
        str.position.set(adStairX + sxOffset, upperBaseY / 2, 0);
        str.rotation.x = -adStringerAng;
        adStairsGroup.add(str);

        const railBar = new THREE.Mesh(
          new THREE.CylinderGeometry(0.02, 0.02, adStringerLen, 8),
          materials.metalTrimMaterial
        );
        railBar.position.set(adStairX + sxOffset, upperBaseY / 2 + 0.85, 0);
        railBar.rotation.x = -adStringerAng;
        adStairsGroup.add(railBar);
      });

      // Structural steel docking brackets connecting duplex stairs to cabin chassis
      const adDockBase = new THREE.Mesh(
        new THREE.BoxGeometry(0.60, 0.08, 0.12),
        materials.q235SteelMaterial
      );
      adDockBase.position.set(-length / 2 - 0.30, 0.15, -adTotalD / 2 + 0.2);
      adStairsGroup.add(adDockBase);

      const adDockTop = new THREE.Mesh(
        new THREE.BoxGeometry(0.60, 0.08, 0.12),
        materials.q235SteelMaterial
      );
      adDockTop.position.set(-length / 2 - 0.30, upperBaseY - 0.04, adTotalD / 2 - 0.2);
      adStairsGroup.add(adDockTop);

      duplexUpperGroup.add(adStairsGroup);
      rootGroup.add(duplexUpperGroup);
    }
  } else if (modelSeries === 'shipping-container') {
    // ---------------------------------------------------------------------
    // E. TRADITIONAL ISO SHIPPING CONTAINER (20FT & 40FT HIGH CUBE)
    // ---------------------------------------------------------------------
    const cShellMat = materials.corrugatedContainerMaterial || materials.wallMaterial;
    const cFrameMat = materials.containerFrameMaterial || cShellMat;
    const cIntMat = materials.interiorWallMaterial || materials.bambooCharcoalWallMaterial;
    const cCastMat = materials.isoCornerCastingMaterial || materials.chassisMaterial;
    const cWallT = 0.085;
    const cFloorY = 0.15;
    const cTopY = cFloorY + height;
    const cWallH = height;
    const cWallCenterY = cFloorY + cWallH / 2;

    // Unified global ISO corrugation pitch (0.24m) & full vertical bounds (floor rail to top rail)
    const ribPitch = 0.24;
    const ribWidth = 0.108;
    const ribDepth = 0.032;
    const ribMinY = cFloorY + 0.005;
    const ribMaxY = cTopY - 0.020;
    const ribCountX = Math.floor((length - 0.46) / ribPitch) + 1;
    const firstRibX = -((ribCountX - 1) * ribPitch) / 2;
    const ribCountZ = Math.floor((depth - 0.46) / ribPitch) + 1;
    const firstRibZ = -((ribCountZ - 1) * ribPitch) / 2;

    const isBrandWrap = state.wallCladding === 'brand-10apples-lime';

    const applyContainerWorldUVs = (
      geo: THREE.BoxGeometry,
      cx: number,
      cy: number,
      cz: number,
      ribAxis?: 'long' | 'end'
    ) => {
      const pos = geo.attributes.position;
      const norm = geo.attributes.normal;
      const uv = geo.attributes.uv;
      if (!pos || !norm || !uv) return;

      if (isBrandWrap) {
        const panelSpanX = is40ft ? length / 2 : length;
        const endAspectScale = 0.48; // Matches 2.438m width against 5.14m (16:9 @ 2.89m height) with zero distortion
        for (let i = 0; i < pos.count; i++) {
          const wx = cx + pos.getX(i);
          const wy = cy + pos.getY(i);
          const wz = cz + pos.getZ(i);
          const nx = norm.getX(i);
          const ny = norm.getY(i);
          const nz = norm.getZ(i);
          const v = THREE.MathUtils.clamp((wy - cFloorY) / cWallH, 0.002, 0.998);

          // Top/bottom caps & tiny 32mm side cheeks of extruded 3D ribs sample solid lime (#7fff00)
          if (Math.abs(ny) > 0.5 || (ribAxis === 'long' && Math.abs(nx) > 0.5) || (ribAxis === 'end' && Math.abs(nz) > 0.5)) {
            uv.setXY(i, 0.78, 0.78);
            continue;
          }

          if (Math.abs(nx) > 0.5) {
            // West End (-X): left is -depth/2, right is +depth/2; East Cargo (+X): left is +depth/2, right is -depth/2
            const uFrac = nx < 0 ? (wz + depth / 2) / depth : (depth / 2 - wz) / depth;
            uv.setXY(i, THREE.MathUtils.clamp(uFrac * endAspectScale, 0.002, 0.998), v);
          } else {
            // Front (+Z): left is -length/2; Back (-Z): left is +length/2 so wordmark reads upright
            const uRaw = nz >= 0 ? (wx + length / 2) / panelSpanX : (length / 2 - wx) / panelSpanX;
            uv.setXY(i, uRaw, v);
          }
        }
        uv.needsUpdate = true;
        return;
      }

      const worldSpanU = 24 * ribPitch; // 5.76m per UV 1.0 -> 24 texture stripes = exact 0.24m pitch
      const worldSpanV = 2.88;
      const phaseShift = 0.28 / 24; // Centers crest flat (0.05..0.51) on each 3D rib centerline
      for (let i = 0; i < pos.count; i++) {
        const wx = cx + pos.getX(i);
        const wy = cy + pos.getY(i);
        const wz = cz + pos.getZ(i);
        const nx = norm.getX(i);
        const ny = norm.getY(i);
        if (Math.abs(nx) > 0.5) {
          uv.setXY(i, (wz - firstRibZ) / worldSpanU + phaseShift, wy / worldSpanV);
        } else if (Math.abs(ny) > 0.5) {
          uv.setXY(i, (wx - firstRibX) / worldSpanU + phaseShift, wz / worldSpanV);
        } else {
          uv.setXY(i, (wx - firstRibX) / worldSpanU + phaseShift, wy / worldSpanV);
        }
      }
      uv.needsUpdate = true;
    };

    const addContainerRib = (
      targetGroup: THREE.Group,
      cx: number,
      minY: number,
      maxY: number,
      cz: number,
      wx: number,
      wz: number
    ) => {
      const h = maxY - minY;
      if (h < 0.03 || wx < 0.02 || wz < 0.02) return;
      const cy = (minY + maxY) / 2;
      const geo = new THREE.BoxGeometry(wx, h, wz);
      applyContainerWorldUVs(geo, cx, cy, cz, wx < 0.04 ? 'end' : 'long');
      const rib = new THREE.Mesh(geo, cShellMat);
      rib.position.set(cx, cy, cz);
      rib.castShadow = true;
      rib.receiveShadow = true;
      targetGroup.add(rib);
    };

    const containerPlan: FloorPlanId = (state.floorPlan as FloorPlanId) || 'container-base-shell';
    const hasInteriorBuildOut =
      containerPlan !== 'container-base-shell' ||
      Boolean(
        state.hasKitchenetteModule ||
        state.hasLuxuryBathPod ||
        state.hasLuxuryBedSuite ||
        state.hasLivingSofa ||
        state.hasRelaxationChair ||
        state.hasWardrobe ||
        state.hasTvConsole
      );
    const resolvedCW = resolveContainerWindowsConfig(state);
    const hasCustomSideGlazing = true;

    const createContainerDualWall = (
      geo: THREE.BoxGeometry,
      interiorFace: 'posX' | 'negX' | 'posZ' | 'negZ',
      cx = 0,
      cy = 0,
      cz = 0
    ) => {
      applyContainerWorldUVs(geo, cx, cy, cz);
      const ext = cShellMat;
      const int = cIntMat;
      const mesh = new THREE.Mesh(geo, [
        interiorFace === 'posX' ? int : ext,
        interiorFace === 'negX' ? int : ext,
        ext,
        ext,
        interiorFace === 'posZ' ? int : ext,
        interiorFace === 'negZ' ? int : ext,
      ]);
      mesh.position.set(cx, cy, cz);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      return mesh;
    };

    // 1. 8× ISO 1161 Corner Castings + Heavy Tubular Corner Posts + Top Side Rails
    const postSize = 0.155;
    [-length / 2 + postSize / 2, length / 2 - postSize / 2].forEach((cx) => {
      [-depth / 2 + postSize / 2, depth / 2 - postSize / 2].forEach((cz) => {
        // Bottom & top ISO corner casting blocks
        rootGroup.add(createIsoCornerCasting(cx, 0.085, cz, 0.175));
        roofGroup.add(createIsoCornerCasting(cx, cTopY + 0.04, cz, 0.175));

        // Vertical corner steel post (smooth painted structural tubular column)
        const cornerPost = new THREE.Mesh(
          new THREE.BoxGeometry(postSize, cWallH, postSize),
          cFrameMat
        );
        cornerPost.position.set(cx, cWallCenterY, cz);
        cornerPost.castShadow = true;
        rootGroup.add(cornerPost);
      });
    });

    // Top side header rails running along length (-Z & +Z)
    [-depth / 2 + 0.055, depth / 2 - 0.055].forEach((rz) => {
      const topSideRail = new THREE.Mesh(
        new THREE.BoxGeometry(length - 0.24, 0.12, 0.11),
        cFrameMat
      );
      topSideRail.position.set(0, cTopY + 0.04, rz);
      topSideRail.castShadow = true;
      roofGroup.add(topSideRail);
    });

    // Top left header rail (-X) & top cargo door header (+X)
    [-length / 2 + 0.055, length / 2 - 0.055].forEach((rx) => {
      const topEndHeader = new THREE.Mesh(
        new THREE.BoxGeometry(0.11, 0.13, depth - 0.24),
        cFrameMat
      );
      topEndHeader.position.set(rx, cTopY + 0.04, 0);
      topEndHeader.castShadow = true;
      roofGroup.add(topEndHeader);
    });

    // 2. Corrugated Roof Deck with 3D Structural Roof Ribs + Insulated Interior Ceiling
    const roofDeck = new THREE.Mesh(
      new THREE.BoxGeometry(length - 0.14, 0.075, depth - 0.14),
      cFrameMat
    );
    roofDeck.position.set(0, cTopY + 0.065, 0);
    roofDeck.castShadow = true;
    roofDeck.receiveShadow = true;
    roofGroup.add(roofDeck);

    // Corrugated steel roof ribs (distinctive ISO transverse roof stampings aligned to X rib grid)
    const roofRibGeo = new THREE.BoxGeometry(0.11, 0.035, depth - 0.24);
    for (let i = 0; i < ribCountX; i++) {
      const rx = firstRibX + i * ribPitch;
      const rib = new THREE.Mesh(roofRibGeo, cFrameMat);
      rib.position.set(rx, cTopY + 0.11, 0);
      rib.castShadow = true;
      roofGroup.add(rib);
    }

    // Interior finished ceiling underside (visible inside walkthrough / when looking up)
    const containerCeiling = new THREE.Mesh(
      new THREE.PlaneGeometry(length - 0.20, depth - 0.20),
      materials.whiteCeilingMaterial
    );
    containerCeiling.rotation.x = Math.PI / 2;
    containerCeiling.position.set(0, cTopY - 0.004, 0);
    roofGroup.add(containerCeiling);

    // Resolve active architectural window style & frame color
    const selectedWinStyle = state.windowStyle || state.glazing || 'sliding-window';
    const winType: 'sliding' | 'casement' | 'tophanging' | 'overhanging' =
      selectedWinStyle === 'casement-window'
        ? 'casement'
        : selectedWinStyle === 'tophanging-window'
        ? 'tophanging'
        : selectedWinStyle === 'overhanging-window'
        ? 'overhanging'
        : 'sliding';
    const isWhiteWin = true;

    const entryDoorH = 2.22;
    const entryTopY = cFloorY + entryDoorH;
    const headerH = cTopY - entryTopY;

    const getContWinDims = (
      size: ContainerWindowSize | undefined,
      maxWidth: number,
      minBottomOffset = 0.90,
      widthScale = 1
    ) => {
      if (!size || size === 'none') return null;
      const spec = CONTAINER_WINDOW_SIZE_OPTIONS.find((s) => s.id === size);
      if (!spec || spec.widthM <= 0 || spec.heightM <= 0) return null;
      const w = Math.min(spec.widthM * widthScale, maxWidth);
      const bottomOffset = Math.max(spec.bottomOffset, minBottomOffset);
      const h = Math.min(spec.heightM, entryDoorH - bottomOffset - 0.04);
      if (h <= 0.20) return null;
      const winBottomY = cFloorY + bottomOffset;
      const winTopY = winBottomY + h;
      const winCenterY = winBottomY + h / 2;
      return { w, h, winBottomY, winTopY, winCenterY };
    };

    // Helper: Segmented corrugated long-side wall (+Z or -Z) with uniform top-to-bottom 3D ribs
    const buildLongWallWithOpenings = (
      targetGroup: THREE.Group,
      wallZ: number,
      ribExtZ: number,
      interiorFace: 'negZ' | 'posZ',
      winRotY: number,
      openings: Array<{
        x: number;
        w: number;
        isDoor?: boolean;
        h?: number;
        winCenterY?: number;
        winBottomY?: number;
        winTopY?: number;
      }>
    ) => {
      if (headerH > 0.02) {
        const hdr = createContainerDualWall(
          new THREE.BoxGeometry(length - 0.18, headerH, cWallT),
          interiorFace,
          0,
          entryTopY + headerH / 2,
          wallZ
        );
        targetGroup.add(hdr);
      }

      const sorted = [...openings].sort((a, b) => a.x - b.x);
      let cursorX = -length / 2 + 0.09;
      const endWallX = length / 2 - 0.09;

      const addColumn = (startX: number, endX: number) => {
        const segW = endX - startX;
        if (segW <= 0.04) return;
        const cx = (startX + endX) / 2;
        const seg = createContainerDualWall(
          new THREE.BoxGeometry(segW, entryDoorH, cWallT),
          interiorFace,
          cx,
          cFloorY + entryDoorH / 2,
          wallZ
        );
        targetGroup.add(seg);
      };

      sorted.forEach((op) => {
        const leftEdge = op.x - op.w / 2;
        const rightEdge = op.x + op.w / 2;
        addColumn(cursorX, leftEdge);
        if (!op.isDoor && op.h && op.winBottomY !== undefined && op.winTopY !== undefined && op.winCenterY !== undefined) {
          const belowH = op.winBottomY - cFloorY;
          if (belowH > 0.02) {
            const belowSeg = createContainerDualWall(
              new THREE.BoxGeometry(op.w, belowH, cWallT),
              interiorFace,
              op.x,
              cFloorY + belowH / 2,
              wallZ
            );
            targetGroup.add(belowSeg);
          }
          const aboveWinH = entryTopY - op.winTopY;
          if (aboveWinH > 0.01) {
            const aboveSeg = createContainerDualWall(
              new THREE.BoxGeometry(op.w, aboveWinH, cWallT),
              interiorFace,
              op.x,
              op.winTopY + aboveWinH / 2,
              wallZ
            );
            targetGroup.add(aboveSeg);
          }

          const winBottomAboveFloor = op.winBottomY - cFloorY;
          const winDropBelow =
            winBottomAboveFloor < 0.45
              ? Math.max(0.04, winBottomAboveFloor - 0.10)
              : winBottomAboveFloor >= 0.90
              ? 0.09
              : 0.14;
          const hasContCurtains = Boolean(state.hasCurtains) || Boolean(state.hasElectricBlinds);
          const winUnit = createArchitecturalWindowUnit({
            type: winType,
            width: op.w,
            height: op.h,
            wallThickness: cWallT,
            isWhiteFrame: isWhiteWin,
            hasBlinds: hasContCurtains,
            curtainStyle: hasContCurtains ? (state.curtainStyle || 'sheer-linen-curtain') : undefined,
            venetianColor: state.venetianBlindColor,
            dropBelow: winDropBelow,
          });
          winUnit.rotation.y = winRotY;
          winUnit.position.set(op.x, op.winCenterY, wallZ);
          targetGroup.add(winUnit);
        } else if (op.isDoor) {
          // Glazed Entry Door Frame + Leaves (white architectural frame for traditional containers)
          const doorFrameMat = materials.whiteDoorFrameMaterial;
          const ft = 0.055;
          const clrW = op.w - ft * 2;
          const clrH = entryDoorH - ft - 0.035;
          const jambCy = cFloorY + 0.035 + clrH / 2;

          const lJ = new THREE.Mesh(new THREE.BoxGeometry(ft, clrH, 0.09), doorFrameMat);
          lJ.position.set(op.x - op.w / 2 + ft / 2, jambCy, wallZ + 0.01);
          const rJ = new THREE.Mesh(new THREE.BoxGeometry(ft, clrH, 0.09), doorFrameMat);
          rJ.position.set(op.x + op.w / 2 - ft / 2, jambCy, wallZ + 0.01);
          const tL = new THREE.Mesh(new THREE.BoxGeometry(op.w, ft, 0.09), doorFrameMat);
          tL.position.set(op.x, entryTopY - ft / 2, wallZ + 0.01);
          const sill = new THREE.Mesh(new THREE.BoxGeometry(op.w + 0.06, 0.035, 0.13), materials.whiteDoorFrameMaterial);
          sill.position.set(op.x, cFloorY + 0.0175, wallZ + 0.03);
          targetGroup.add(lJ, rJ, tL, sill);

          const isDbl =
            state.glazing === 'broken-bridge-double-door' ||
            state.glazing === 'aluminum-alloy-double-door' ||
            state.glazing === 'kfc-double-door';
          const leafW = clrW / 2;
          [-1, 1].forEach((dir) => {
            const lx = op.x + dir * (leafW / 2);
            const stH = clrH - 0.12;
            const stCy = cFloorY + 0.035 + 0.06 + stH / 2;
            const zOff = isDbl ? 0.01 : dir < 0 ? -0.014 : 0.018;
            const gMesh = new THREE.Mesh(
              new THREE.BoxGeometry(leafW - 0.09, stH, 0.016),
              materials.glassMaterial
            );
            gMesh.position.set(lx, stCy, wallZ + zOff);
            const stileL = new THREE.Mesh(new THREE.BoxGeometry(0.045, clrH, 0.036), doorFrameMat);
            stileL.position.set(lx - leafW / 2 + 0.022, jambCy, wallZ + zOff);
            const stileR = new THREE.Mesh(new THREE.BoxGeometry(0.045, clrH, 0.036), doorFrameMat);
            stileR.position.set(lx + leafW / 2 - 0.022, jambCy, wallZ + zOff);
            const railTop = new THREE.Mesh(new THREE.BoxGeometry(leafW - 0.09, 0.06, 0.036), doorFrameMat);
            railTop.position.set(lx, cFloorY + 0.035 + clrH - 0.03, wallZ + zOff);
            const railBot = new THREE.Mesh(new THREE.BoxGeometry(leafW - 0.09, 0.06, 0.036), doorFrameMat);
            railBot.position.set(lx, cFloorY + 0.035 + 0.03, wallZ + zOff);
            const hdl = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.18, 0.03), materials.metalTrimMaterial);
            hdl.position.set(op.x + dir * 0.08, cFloorY + 1.08, wallZ + zOff + 0.032);
            targetGroup.add(gMesh, stileL, stileR, railTop, railBot, hdl);
          });
        }
        cursorX = rightEdge;
      });
      addColumn(cursorX, endWallX);

      // Single continuous global-pitch vertical corrugation rib pass from ribMinY to ribMaxY
      // Aligns piers, upper headers (above doors & windows), and window aprons on exact 0.24m grid
      for (let i = 0; i < ribCountX; i++) {
        const rx = firstRibX + i * ribPitch;
        const ribL = rx - ribWidth / 2;
        const ribR = rx + ribWidth / 2;
        const hitOp = sorted.find(
          (op) => ribR > op.x - op.w / 2 - 0.008 && ribL < op.x + op.w / 2 + 0.008
        );

        if (!hitOp) {
          addContainerRib(targetGroup, rx, ribMinY, ribMaxY, ribExtZ, ribWidth, ribDepth);
          continue;
        }

        const opL = hitOp.x - hitOp.w / 2;
        const opR = hitOp.x + hitOp.w / 2;
        const cutTopY = hitOp.isDoor
          ? entryTopY + 0.010
          : (hitOp.winTopY ?? entryTopY) + 0.012;

        // Continuous upper corrugation across full rib width above door/window up to top side rail
        addContainerRib(targetGroup, rx, cutTopY, ribMaxY, ribExtZ, ribWidth, ribDepth);

        // Clean pier sliver on left side if rib straddles jamb without overlapping jamb
        const leftPierEnd = opL - 0.008;
        if (ribL < leftPierEnd - 0.022) {
          const wL = leftPierEnd - ribL;
          addContainerRib(targetGroup, ribL + wL / 2, ribMinY, cutTopY, ribExtZ, wL, ribDepth);
        }

        // Clean pier sliver on right side if rib straddles jamb without overlapping jamb
        const rightPierStart = opR + 0.008;
        if (ribR > rightPierStart + 0.022) {
          const wR = ribR - rightPierStart;
          addContainerRib(targetGroup, rightPierStart + wR / 2, ribMinY, cutTopY, ribExtZ, wR, ribDepth);
        }

        // Window apron corrugation directly below sill
        if (!hitOp.isDoor && hitOp.winBottomY !== undefined) {
          const midL = Math.max(ribL, opL + 0.006);
          const midR = Math.min(ribR, opR - 0.006);
          const wMid = midR - midL;
          const apronMaxY = hitOp.winBottomY - 0.036;
          if (wMid >= 0.024 && apronMaxY - ribMinY > 0.04) {
            addContainerRib(targetGroup, (midL + midR) / 2, ribMinY, apronMaxY, ribExtZ, wMid, ribDepth);
          }
        }
      }
    };

    // 3. Rear Side Wall (-Z) with Customizable Per-Window Sizes
    const rearWallZ = -depth / 2 + cWallT / 2;
    const hasKitchenInRear = state.hasKitchenetteModule !== false;
    const hasBathRearWest = containerPlan === 'container-base-shell' && state.hasLuxuryBathPod !== false;

    const rearCandidateSlots = is40ft
      ? [
          { x: hasBathRearWest ? -5.36 : -4.35, size: resolvedCW.backLeft, maxW: hasBathRearWest ? 1.02 : 1.60, minY: hasBathRearWest ? 1.56 : 0.92 },
          { x: 1.45, size: resolvedCW.backCenter, maxW: 1.60, minY: hasKitchenInRear && !hasBathRearWest ? 1.12 : 0.92 },
          { x: 4.45, size: resolvedCW.backRight, maxW: 1.60, minY: 0.92 },
        ]
      : [
          { x: hasBathRearWest ? -2.32 : -1.90, size: resolvedCW.backLeft, maxW: hasBathRearWest ? 0.96 : 1.42, minY: hasBathRearWest ? 1.56 : 0.92 },
          { x: 2.05, size: resolvedCW.backRight, maxW: 1.42, minY: hasKitchenInRear && !hasBathRearWest ? 1.12 : 0.92 },
        ];

    const rearOpenings = rearCandidateSlots
      .map((slot) => {
        const dims = getContWinDims(slot.size, slot.maxW, slot.minY);
        return dims ? { x: slot.x, isDoor: false, ...dims } : null;
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));

    if (rearOpenings.length === 0) {
      const rearWallPanel = createContainerDualWall(
        new THREE.BoxGeometry(length - 0.18, cWallH - 0.02, cWallT),
        'posZ',
        0,
        cFloorY + (cWallH - 0.02) / 2,
        rearWallZ
      );
      rootGroup.add(rearWallPanel);

      for (let i = 0; i < ribCountX; i++) {
        addContainerRib(rootGroup, firstRibX + i * ribPitch, ribMinY, ribMaxY, -depth / 2 - 0.008, ribWidth, ribDepth);
      }
    } else {
      buildLongWallWithOpenings(rootGroup, rearWallZ, -depth / 2 - 0.008, 'posZ', Math.PI, rearOpenings);
    }

    // 3B. Left Side End Wall (-X) with Optional Custom Window
    const leftEndX = -length / 2 + cWallT / 2;
    const leftEndRibX = -length / 2 - 0.008;
    const leftEndWinDims = getContWinDims(
      resolvedCW.sideLeft,
      1.60,
      hasInteriorBuildOut ? 0.98 : 0.90
    );

    if (!leftEndWinDims) {
      const leftEndWall = createContainerDualWall(
        new THREE.BoxGeometry(cWallT, cWallH - 0.02, depth - 0.18),
        'posX',
        leftEndX,
        cFloorY + (cWallH - 0.02) / 2,
        0
      );
      rootGroup.add(leftEndWall);

      for (let i = 0; i < ribCountZ; i++) {
        addContainerRib(rootGroup, leftEndRibX, ribMinY, ribMaxY, firstRibZ + i * ribPitch, ribDepth, ribWidth);
      }
    } else {
      const sideHalfSpan = (depth - 0.18) / 2;
      if (headerH > 0.02) {
        const endHdr = createContainerDualWall(
          new THREE.BoxGeometry(cWallT, headerH, depth - 0.18),
          'posX',
          leftEndX,
          entryTopY + headerH / 2,
          0
        );
        rootGroup.add(endHdr);
      }
      const colW = sideHalfSpan - leftEndWinDims.w / 2;
      [-1, 1].forEach((dirZ) => {
        if (colW > 0.04) {
          const cz = dirZ * (leftEndWinDims.w / 2 + colW / 2);
          const colMesh = createContainerDualWall(
            new THREE.BoxGeometry(cWallT, entryDoorH, colW),
            'posX',
            leftEndX,
            cFloorY + entryDoorH / 2,
            cz
          );
          rootGroup.add(colMesh);
        }
      });
      const belowSideH = leftEndWinDims.winBottomY - cFloorY;
      if (belowSideH > 0.02) {
        const belowEnd = createContainerDualWall(
          new THREE.BoxGeometry(cWallT, belowSideH, leftEndWinDims.w),
          'posX',
          leftEndX,
          cFloorY + belowSideH / 2,
          0
        );
        rootGroup.add(belowEnd);
      }
      const aboveSideH = entryTopY - leftEndWinDims.winTopY;
      if (aboveSideH > 0.01) {
        const aboveEnd = createContainerDualWall(
          new THREE.BoxGeometry(cWallT, aboveSideH, leftEndWinDims.w),
          'posX',
          leftEndX,
          leftEndWinDims.winTopY + aboveSideH / 2,
          0
        );
        rootGroup.add(aboveEnd);
      }
      const winHalfZ = leftEndWinDims.w / 2;
      const winTopCutY = leftEndWinDims.winTopY + 0.012;
      const winBotCutY = leftEndWinDims.winBottomY - 0.036;
      for (let i = 0; i < ribCountZ; i++) {
        const rz = firstRibZ + i * ribPitch;
        const rL = rz - ribWidth / 2;
        const rR = rz + ribWidth / 2;
        if (rR <= -winHalfZ - 0.008 || rL >= winHalfZ + 0.008) {
          addContainerRib(rootGroup, leftEndRibX, ribMinY, ribMaxY, rz, ribDepth, ribWidth);
        } else {
          addContainerRib(rootGroup, leftEndRibX, winTopCutY, ribMaxY, rz, ribDepth, ribWidth);
          if (rL < -winHalfZ - 0.008 - 0.022) {
            const wL = -winHalfZ - 0.008 - rL;
            addContainerRib(rootGroup, leftEndRibX, ribMinY, winTopCutY, rL + wL / 2, ribDepth, wL);
          }
          if (rR > winHalfZ + 0.008 + 0.022) {
            const wR = rR - (winHalfZ + 0.008);
            addContainerRib(rootGroup, leftEndRibX, ribMinY, winTopCutY, winHalfZ + 0.008 + wR / 2, ribDepth, wR);
          }
          const midL = Math.max(rL, -winHalfZ + 0.006);
          const midR = Math.min(rR, winHalfZ - 0.006);
          if (midR - midL >= 0.024 && winBotCutY - ribMinY > 0.04) {
            addContainerRib(rootGroup, leftEndRibX, ribMinY, winBotCutY, (midL + midR) / 2, ribDepth, midR - midL);
          }
        }
      }
      const leftBottomAboveFloor = leftEndWinDims.winBottomY - cFloorY;
      const leftDropBelow =
        leftBottomAboveFloor < 0.45
          ? Math.max(0.04, leftBottomAboveFloor - 0.10)
          : leftBottomAboveFloor >= 0.90
          ? 0.09
          : 0.14;
      const hasLeftCurtains = Boolean(state.hasCurtains) || Boolean(state.hasElectricBlinds);
      const leftWinUnit = createArchitecturalWindowUnit({
        type: winType,
        width: leftEndWinDims.w,
        height: leftEndWinDims.h,
        wallThickness: cWallT,
        isWhiteFrame: isWhiteWin,
        hasBlinds: hasLeftCurtains,
        curtainStyle: hasLeftCurtains ? (state.curtainStyle || 'sheer-linen-curtain') : undefined,
        venetianColor: state.venetianBlindColor,
        dropBelow: leftDropBelow,
      });
      leftWinUnit.rotation.y = -Math.PI / 2;
      leftWinUnit.position.set(leftEndX, leftEndWinDims.winCenterY, 0);
      rootGroup.add(leftWinUnit);
    }

    // 4. East End (+X): Traditional Twin Lockable Cargo End-Doors + Optional Glazed End Window
    const doorEndX = length / 2 - cWallT / 2;
    const cDoorGroup = new THREE.Group();
    const cargoSpanZ = depth - 0.30;
    const cargoLeafW = cargoSpanZ / 2 - 0.012;
    const cargoLeafH = cWallH - 0.16;
    const rightEndWinDims =
      resolvedCW.sideRight === 'panoramic'
        ? (() => {
            const w = Math.min(1.94, depth - 0.50);
            const bottomOffset = 0.24;
            const h = Math.min(1.94, entryDoorH - bottomOffset - 0.04);
            const winBottomY = cFloorY + bottomOffset;
            const winTopY = winBottomY + h;
            return { w, h, winBottomY, winTopY, winCenterY: winBottomY + h / 2 };
          })()
        : getContWinDims(resolvedCW.sideRight, 1.56, 0.92);

    if (!rightEndWinDims) {
      [-1, 1].forEach((dirZ) => {
        const leafCenterZ = dirZ * (cargoLeafW / 2 + 0.012);
        const leafGeo = new THREE.BoxGeometry(0.055, cargoLeafH, cargoLeafW);
        applyContainerWorldUVs(leafGeo, doorEndX, cWallCenterY, leafCenterZ);
        const leafOuterMat = isBrandWrap ? cShellMat : cFrameMat;
        const leafPanel = new THREE.Mesh(leafGeo, [
          leafOuterMat,
          cIntMat,
          cFrameMat,
          cFrameMat,
          cFrameMat,
          cFrameMat,
        ]);
        leafPanel.position.set(doorEndX, cWallCenterY, leafCenterZ);
        leafPanel.castShadow = true;
        leafPanel.receiveShadow = true;
        cDoorGroup.add(leafPanel);

        // EPDM rubber weather gasket framing each door leaf
        const leafGasket = new THREE.Mesh(
          new THREE.BoxGeometry(0.062, cargoLeafH + 0.02, 0.022),
          materials.windowGasketMaterial
        );
        leafGasket.position.set(doorEndX + 0.004, cWallCenterY, dirZ * 0.012);
        cDoorGroup.add(leafGasket);

        // Horizontal pressed cargo door ribs (4 per leaf)
        [-0.82, -0.28, 0.28, 0.82].forEach((ribYOff) => {
          const dRib = new THREE.Mesh(
            new THREE.BoxGeometry(0.025, 0.14, cargoLeafW - 0.16),
            cFrameMat
          );
          dRib.position.set(doorEndX + 0.028, cWallCenterY + ribYOff, leafCenterZ);
          dRib.castShadow = true;
          cDoorGroup.add(dRib);
        });

        // 4 forged hinge straps anchoring leaf to corner post
        [-0.95, -0.32, 0.32, 0.95].forEach((hYOff) => {
          const strap = new THREE.Mesh(
            new THREE.BoxGeometry(0.022, 0.065, 0.24),
            cCastMat
          );
          strap.position.set(doorEndX + 0.036, cWallCenterY + hYOff, dirZ * (cargoSpanZ / 2 - 0.08));
          cDoorGroup.add(strap);
        });

        // 2 Vertical Galvanized Locking Cam Rods + Waist Latch Handles per Cargo Door Leaf
        [leafCenterZ - 0.22, leafCenterZ + 0.22].forEach((rodZ) => {
          const lockRod = new THREE.Mesh(
            new THREE.CylinderGeometry(0.016, 0.016, cargoLeafH - 0.06, 10),
            materials.windowHardwareMaterial || materials.metalTrimMaterial
          );
          lockRod.position.set(doorEndX + 0.048, cWallCenterY, rodZ);
          lockRod.castShadow = true;
          cDoorGroup.add(lockRod);

          [-cargoLeafH / 2 + 0.08, cargoLeafH / 2 - 0.08].forEach((kyOff) => {
            const camKeep = new THREE.Mesh(
              new THREE.BoxGeometry(0.045, 0.075, 0.055),
              cCastMat
            );
            camKeep.position.set(doorEndX + 0.042, cWallCenterY + kyOff, rodZ);
            cDoorGroup.add(camKeep);
          });

          const handleLever = new THREE.Mesh(
            new THREE.BoxGeometry(0.026, 0.038, 0.28),
            materials.windowHardwareMaterial || materials.metalTrimMaterial
          );
          handleLever.position.set(doorEndX + 0.062, cFloorY + 1.08, rodZ - dirZ * 0.12);
          cDoorGroup.add(handleLever);

          const rubberGrip = new THREE.Mesh(
            new THREE.BoxGeometry(0.032, 0.044, 0.11),
            materials.windowGasketMaterial
          );
          rubberGrip.position.set(doorEndX + 0.064, cFloorY + 1.08, rodZ - dirZ * 0.21);
          cDoorGroup.add(rubberGrip);
        });
      });

      const dataPlate = new THREE.Mesh(
        new THREE.BoxGeometry(0.012, 0.36, 0.48),
        materials.containerDataPlateMaterial
      );
      dataPlate.position.set(doorEndX + 0.045, cFloorY + height * 0.68, cargoLeafW * 0.56);
      cDoorGroup.add(dataPlate);
    } else {
      // Twin Cargo End-Doors framing an architectural glazed window opening
      const endHalfSpan = (depth - 0.18) / 2;
      const topCargoH = cTopY - rightEndWinDims.winTopY;
      if (topCargoH > 0.02) {
        const hdr = createContainerDualWall(
          new THREE.BoxGeometry(cWallT, topCargoH, depth - 0.18),
          'negX',
          doorEndX,
          rightEndWinDims.winTopY + topCargoH / 2,
          0
        );
        cDoorGroup.add(hdr);
      }
      const botCargoH = rightEndWinDims.winBottomY - cFloorY;
      if (botCargoH > 0.02) {
        const apron = createContainerDualWall(
          new THREE.BoxGeometry(cWallT, botCargoH, rightEndWinDims.w),
          'negX',
          doorEndX,
          cFloorY + botCargoH / 2,
          0
        );
        cDoorGroup.add(apron);
      }
      const cargoColW = endHalfSpan - rightEndWinDims.w / 2;
      [-1, 1].forEach((dirZ) => {
        if (cargoColW > 0.04) {
          const cz = dirZ * (rightEndWinDims.w / 2 + cargoColW / 2);
          const colMesh = createContainerDualWall(
            new THREE.BoxGeometry(cWallT, rightEndWinDims.winTopY - cFloorY, cargoColW),
            'negX',
            doorEndX,
            cFloorY + (rightEndWinDims.winTopY - cFloorY) / 2,
            cz
          );
          cDoorGroup.add(colMesh);
        }
        // Forged hinge straps anchoring outer cargo door stiles to corner posts
        [-0.95, -0.32, 0.32, 0.95].forEach((hYOff) => {
          const strap = new THREE.Mesh(
            new THREE.BoxGeometry(0.022, 0.065, Math.min(0.14, Math.max(0.08, cargoColW * 0.8))),
            cCastMat
          );
          strap.position.set(doorEndX + 0.036, cWallCenterY + hYOff, dirZ * (cargoSpanZ / 2 - 0.06));
          cDoorGroup.add(strap);
        });
        // Outer galvanized cam locking rod, cam keeps & handle lever framing the window opening
        const outerRodZ = dirZ * (rightEndWinDims.w / 2 + Math.max(0.045, cargoColW * 0.42));
        const lockRod = new THREE.Mesh(
          new THREE.CylinderGeometry(0.014, 0.014, cargoLeafH - 0.06, 10),
          materials.windowHardwareMaterial || materials.metalTrimMaterial
        );
        lockRod.position.set(doorEndX + 0.044, cWallCenterY, outerRodZ);
        lockRod.castShadow = true;
        cDoorGroup.add(lockRod);

        [-cargoLeafH / 2 + 0.08, cargoLeafH / 2 - 0.08].forEach((kyOff) => {
          const camKeep = new THREE.Mesh(
            new THREE.BoxGeometry(0.04, 0.068, 0.048),
            cCastMat
          );
          camKeep.position.set(doorEndX + 0.038, cWallCenterY + kyOff, outerRodZ);
          cDoorGroup.add(camKeep);
        });
      });

      const rightBottomAboveFloor = rightEndWinDims.winBottomY - cFloorY;
      const rightDropBelow =
        rightBottomAboveFloor < 0.45
          ? Math.max(0.04, rightBottomAboveFloor - 0.10)
          : rightBottomAboveFloor >= 0.90
          ? 0.09
          : 0.14;
      const hasRightCurtains = Boolean(state.hasCurtains) || Boolean(state.hasElectricBlinds);
      const rightWinUnit = createArchitecturalWindowUnit({
        type: winType,
        width: rightEndWinDims.w,
        height: rightEndWinDims.h,
        wallThickness: cWallT,
        isWhiteFrame: isWhiteWin,
        hasBlinds: hasRightCurtains,
        curtainStyle: hasRightCurtains ? (state.curtainStyle || 'sheer-linen-curtain') : undefined,
        venetianColor: state.venetianBlindColor,
        dropBelow: rightDropBelow,
      });
      // Center vertical mullion & architectural transom rail for full-height panoramic cargo glazing
      if (rightEndWinDims.h >= 1.55) {
        const mullionMat = isWhiteWin
          ? materials.whiteDoorFrameMaterial
          : (materials.windowFrameMaterial || materials.darkDoorFrameMaterial);
        const transomY = cFloorY + 0.94 - rightEndWinDims.winCenterY;
        const transomBar = new THREE.Mesh(
          new THREE.BoxGeometry(rightEndWinDims.w - 0.08, 0.042, 0.068),
          mullionMat
        );
        transomBar.position.set(0, transomY, 0.006);
        const centerMullion = new THREE.Mesh(
          new THREE.BoxGeometry(0.044, rightEndWinDims.h - 0.08, 0.068),
          mullionMat
        );
        centerMullion.position.set(0, 0, 0.006);
        rightWinUnit.add(transomBar, centerMullion);
      }
      rightWinUnit.rotation.y = Math.PI / 2;
      rightWinUnit.position.set(doorEndX, rightEndWinDims.winCenterY, 0);
      cDoorGroup.add(rightWinUnit);
    }
    rootGroup.add(cDoorGroup);

    // 5. Front Side Wall (+Z) placed inside frontWallGroup (supports 3D Cutaway & Glazing Customization)
    const frontWallZ = depth / 2 - cWallT / 2;
    const hasFrontEntryDoor = true;
    const frontSlots = is40ft
      ? [
          { x: -4.35, size: resolvedCW.frontLeft, maxW: 1.60, minY: 0.24, widthScale: 0.5 },
          { x: 1.85, size: resolvedCW.frontCenter, maxW: 1.60, minY: 0.24, widthScale: 0.5 },
          { x: 4.45, size: resolvedCW.frontRight, maxW: 1.60, minY: 0.24, widthScale: 0.5 },
        ]
      : [
          { x: -1.78, size: resolvedCW.frontLeft, maxW: 1.44, minY: 0.24, widthScale: 0.5 },
          { x: 2.05, size: resolvedCW.frontRight, maxW: 1.44, minY: 0.24, widthScale: 0.5 },
        ];
    const frontWindowOpenings = frontSlots
      .map((slot) => {
        const dims = getContWinDims(slot.size, slot.maxW, slot.minY, slot.widthScale);
        return dims ? { x: slot.x, isDoor: false, ...dims } : null;
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));

    if (!hasCustomSideGlazing || (!hasFrontEntryDoor && frontWindowOpenings.length === 0)) {
      const solidFront = createContainerDualWall(
        new THREE.BoxGeometry(length - 0.18, cWallH - 0.02, cWallT),
        'negZ',
        0,
        cFloorY + (cWallH - 0.02) / 2,
        frontWallZ
      );
      frontWallGroup.add(solidFront);

      for (let i = 0; i < ribCountX; i++) {
        addContainerRib(frontWallGroup, firstRibX + i * ribPitch, ribMinY, ribMaxY, depth / 2 + 0.008, ribWidth, ribDepth);
      }
    } else {
      const entryDoorW = is40ft ? 1.80 : 1.50;
      const entryDoorX = is40ft ? -0.10 : 0.30;
      const frontOpenings = [
        ...(hasFrontEntryDoor ? [{ x: entryDoorX, w: entryDoorW, isDoor: true }] : []),
        ...frontWindowOpenings,
      ];
      buildLongWallWithOpenings(frontWallGroup, frontWallZ, depth / 2 + 0.008, 'negZ', 0, frontOpenings);
    }
  }

  rootGroup.add(frontWallGroup);

  // Soffit LED Strip
  if (state.lightingPackage === 'halo-strip-ambient' || state.lightingPackage === 'architectural-luxe-smart') {
    const soffit = new THREE.Mesh(new THREE.BoxGeometry(length + 0.1, 0.03, 0.04), materials.ledStripMaterial);
    soffit.position.set(0, height + 0.13, effectiveDepth / 2 + 0.06);
    roofGroup.add(soffit);
  }

  // =========================================================================
  // 3. ROOFTOP OPTIONS (AC03 OBSERVATION DECK & SOLAR ARRAYS)
  // =========================================================================
  const createDetailedSolarArray = (count: number, cx: number, cz: number) => {
    const group = new THREE.Group();
    const panelW = 1.08;
    const panelL = 1.72;
    const tilt = 0.18;
    const spacingX = panelW + 0.06;
    const totalW = (count - 1) * spacingX + panelW;

    const rail = new THREE.Mesh(new THREE.BoxGeometry(totalW + 0.2, 0.04, 0.04), materials.solarRailMaterial);
    rail.position.set(cx, roofBaseY + 0.05, cz + 0.4);
    group.add(rail);

    const railRear = new THREE.Mesh(new THREE.BoxGeometry(totalW + 0.2, 0.04, 0.04), materials.solarRailMaterial);
    railRear.position.set(cx, roofBaseY + 0.35, cz - 0.4);
    group.add(railRear);

    for (let i = 0; i < count; i++) {
      const px = cx - totalW / 2 + panelW / 2 + i * spacingX;
      const panel = new THREE.Mesh(new THREE.BoxGeometry(panelW, 0.03, panelL), materials.solarMaterial);
      panel.position.set(px, roofBaseY + 0.2, cz);
      panel.rotation.x = tilt;
      panel.castShadow = true;
      group.add(panel);
    }
    return group;
  };

  const createRooftopTerrace = (deckW: number, deckD: number, cx: number, cz: number) => {
    const group = new THREE.Group();
    const floor = new THREE.Mesh(new THREE.BoxGeometry(deckW, 0.04, deckD), materials.woodDeckMaterial);
    floor.position.set(cx, roofBaseY + 0.02, cz);
    floor.receiveShadow = true;
    group.add(floor);

    const railH = 0.95;
    const rf = new THREE.Mesh(new THREE.BoxGeometry(deckW, railH, 0.018), materials.glassMaterial);
    rf.position.set(cx, roofBaseY + 0.04 + railH / 2, cz + deckD / 2);
    group.add(rf);

    const rr = new THREE.Mesh(new THREE.BoxGeometry(deckW, railH, 0.018), materials.glassMaterial);
    rr.position.set(cx, roofBaseY + 0.04 + railH / 2, cz - deckD / 2);
    group.add(rr);

    const rs = new THREE.Mesh(new THREE.BoxGeometry(0.018, railH, deckD), materials.glassMaterial);
    rs.position.set(cx + deckW / 2, roofBaseY + 0.04 + railH / 2, cz);
    group.add(rs);

    return group;
  };

  const createSideFlightStairs = (stairX: number, stairZ: number, targetDeckY: number) => {
    const stairGroup = new THREE.Group();
    const steps = 14;
    const stepRise = targetDeckY / steps;
    const stepDepth = 0.28;
    const stepW = 0.85;

    for (let s = 0; s < steps; s++) {
      const stepY = s * stepRise + stepRise / 2;
      const stepZ = stairZ + (s - steps / 2) * stepDepth;
      const tread = new THREE.Mesh(new THREE.BoxGeometry(stepW, 0.04, stepDepth), materials.stairTreadMaterial);
      tread.position.set(stairX, stepY, stepZ);
      tread.castShadow = true;
      stairGroup.add(tread);
    }

    const stringer = new THREE.Mesh(
      new THREE.BoxGeometry(0.04, 0.15, steps * stepDepth + 0.2),
      materials.q235SteelMaterial || materials.chassisMaterial
    );
    stringer.position.set(stairX - stepW / 2, targetDeckY / 2, stairZ);
    stringer.rotation.x = Math.atan2(targetDeckY, steps * stepDepth);
    stairGroup.add(stringer);

    return stairGroup;
  };

  if (state.roofOption === 'pitched-roof' || state.roofOption === 'pitched-terrace-combo') {
    const pitchGroup = new THREE.Group();
    const isPitchedCombo = state.roofOption === 'pitched-terrace-combo';
    const pitchLength = isPitchedCombo ? length * 0.52 : length + 0.2;
    const pitchShiftX = isPitchedCombo ? -length * 0.22 : 0;
    const pitchD = effectiveDepth + 0.25;
    const pitchH = 0.55;

    // Dual-sloped dark architectural gable roof panels
    const halfHypot = Math.hypot(pitchD / 2, pitchH);
    const slopeAngle = Math.atan2(pitchH, pitchD / 2);

    [-1, 1].forEach((dir) => {
      const slope = new THREE.Mesh(
        new THREE.BoxGeometry(pitchLength, 0.05, halfHypot),
        materials.roofMaterial
      );
      slope.position.set(pitchShiftX, roofBaseY + pitchH / 2 + 0.02, dir * (pitchD / 4));
      slope.rotation.x = dir * slopeAngle;
      slope.castShadow = true;
      pitchGroup.add(slope);
    });

    // Dark architectural ridge cap running along the roof peak
    const ridgeCap = new THREE.Mesh(
      new THREE.BoxGeometry(pitchLength + 0.04, 0.06, 0.14),
      materials.roofMaterial
    );
    ridgeCap.position.set(pitchShiftX, roofBaseY + pitchH + 0.03, 0);
    pitchGroup.add(ridgeCap);

    roofGroup.add(pitchGroup);
  }

  const hasAddonSolar = Boolean(
    state.hasSolarBattery3kw || state.hasSolarBattery6kw || state.hasSolarBattery10kw
  );
  if (state.roofOption === 'solar-array-3kw' || state.roofOption === 'solar-deck-combo' || hasAddonSolar) {
    const solarCount = state.hasSolarBattery10kw
      ? (length > 9 ? 8 : length > 6 ? 6 : 4)
      : state.hasSolarBattery6kw
      ? (length > 9 ? 6 : length > 6 ? 5 : 3)
      : (length > 9 ? 6 : length > 6 ? 4 : 2);
    const solarArray = createDetailedSolarArray(solarCount, state.roofOption === 'solar-deck-combo' ? -length * 0.22 : 0, 0);
    solarGroup.add(solarArray);
  }

  if (!isAC03 && !isDuplex && (state.roofOption === 'rooftop-terrace-deck' || state.roofOption === 'solar-deck-combo')) {
    // Rooftop observation deck for general models
    const deckW = state.roofOption === 'solar-deck-combo' ? length * 0.44 : length * 0.82;
    const deckD = effectiveDepth * 0.82;
    const deckCenterX = state.roofOption === 'solar-deck-combo' ? length * 0.22 : 0;
    const terrace = createRooftopTerrace(deckW, deckD, deckCenterX, 0);
    terraceGroup.add(terrace);

    const stairX = -length / 2 - 0.65;
    const stairs = createSideFlightStairs(stairX, 0, roofBaseY);
    rootGroup.add(stairs);
  }

  // -------------------------------------------------------------------------
  // ROOFTOP STARLINK SATELLITE TERMINAL (RECTANGULAR PHASED ARRAY + X-BASE)
  // -------------------------------------------------------------------------
  const createRooftopSatelliteDish = (
    mountX: number,
    mountRoofTopY: number,
    mountZ: number,
    mastHeight = 0.36
  ) => {
    const satRoot = new THREE.Group();
    satRoot.position.set(mountX, mountRoofTopY, mountZ);

    // Distinct PBR materials per Three.js material contrast guidelines
    const radomeWhiteMat = new THREE.MeshStandardMaterial({
      color: '#f8fafc',
      roughness: 0.62,
      metalness: 0.04,
    });
    const backShellMat = new THREE.MeshStandardMaterial({
      color: '#e2e8f0',
      roughness: 0.44,
      metalness: 0.12,
    });
    const edgeTrimMat = new THREE.MeshStandardMaterial({
      color: '#64748b',
      roughness: 0.36,
      metalness: 0.45,
    });
    const xBaseAlloyMat = new THREE.MeshStandardMaterial({
      color: '#7c828a',
      roughness: 0.48,
      metalness: 0.38,
    });
    const mastShaftMat = new THREE.MeshStandardMaterial({
      color: '#6b7280',
      roughness: 0.32,
      metalness: 0.58,
    });
    const darkSealMat = new THREE.MeshStandardMaterial({
      color: '#1e293b',
      roughness: 0.72,
      metalness: 0.15,
    });

    // 1. Sculpted 4-Legged Splayed X-Frame Roof Base (flush at Y = 0)
    const hubSocket = new THREE.Mesh(
      new THREE.CylinderGeometry(0.044, 0.058, 0.095, 20),
      xBaseAlloyMat
    );
    hubSocket.position.set(0, 0.068, 0);
    hubSocket.castShadow = true;
    hubSocket.receiveShadow = true;
    satRoot.add(hubSocket);

    // Lower hub release detent collar detail
    const latchCollar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.036, 0.038, 0.022, 16),
      darkSealMat
    );
    latchCollar.position.set(0, 0.118, 0);
    satRoot.add(latchCollar);

    // Tapered leg side profile extruded cleanly so outer tips touch Y = 0
    const legShape = new THREE.Shape();
    legShape.moveTo(0.02, 0.035);
    legShape.lineTo(0.28, 0.0);
    legShape.lineTo(0.35, 0.0);
    legShape.lineTo(0.35, 0.015);
    legShape.lineTo(0.035, 0.092);
    legShape.closePath();

    const legGeo = new THREE.ExtrudeGeometry(legShape, {
      depth: 0.026,
      bevelEnabled: true,
      bevelThickness: 0.005,
      bevelSize: 0.004,
      bevelSegments: 2,
    });
    legGeo.translate(0, 0, -0.013);

    for (let i = 0; i < 4; i++) {
      const legHolder = new THREE.Group();
      legHolder.rotation.y = Math.PI / 4 + (i * Math.PI) / 2;

      const legMesh = new THREE.Mesh(legGeo, xBaseAlloyMat);
      legMesh.position.y = 0.004;
      legMesh.castShadow = true;
      legMesh.receiveShadow = true;
      legHolder.add(legMesh);

      // Stainless roof anchor fastener seated in each outer foot tip eyelet
      const anchorBolt = new THREE.Mesh(
        new THREE.CylinderGeometry(0.008, 0.008, 0.018, 8),
        darkSealMat
      );
      anchorBolt.position.set(0.325, 0.01, 0);
      legHolder.add(anchorBolt);

      satRoot.add(legHolder);
    }

    // Compact waterproof coax cable gland neatly tucked beside center mast
    const coaxGland = new THREE.Mesh(
      new THREE.CylinderGeometry(0.016, 0.02, 0.024, 12),
      darkSealMat
    );
    coaxGland.position.set(-0.085, 0.012, -0.07);
    satRoot.add(coaxGland);

    // 2. Vertical Anodized Mast Pole
    const mastStartY = 0.095;
    const mastMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.027, mastHeight, 20),
      mastShaftMat
    );
    mastMesh.position.set(0, mastStartY + mastHeight / 2, 0);
    mastMesh.castShadow = true;
    satRoot.add(mastMesh);

    const mastTopY = mastStartY + mastHeight;

    // 3. Rectangular Phased-Array Dish Assembly (Sleek 5:3 White Face + Tapered Rear Spine)
    const dishPivot = new THREE.Group();
    dishPivot.position.set(0, mastTopY + 0.015, 0);
    dishPivot.rotation.order = 'YXZ';
    // Orient tilted face skyward & angled toward front-right exterior camera
    dishPivot.rotation.y = Math.PI * 0.2;
    dishPivot.rotation.x = 0.64; // ~37 deg architectural tilt matching Starlink profile

    const dishW = 0.46; // Width along local X
    const dishL = 0.76; // Length along local Z
    const cornerR = 0.036;

    const createRoundedRectShape = (w: number, l: number, r: number) => {
      const s = new THREE.Shape();
      const hw = w / 2;
      const hl = l / 2;
      s.moveTo(-hw + r, -hl);
      s.lineTo(hw - r, -hl);
      s.quadraticCurveTo(hw, -hl, hw, -hl + r);
      s.lineTo(hw, hl - r);
      s.quadraticCurveTo(hw, hl, hw - r, hl);
      s.lineTo(-hw + r, hl);
      s.quadraticCurveTo(-hw, hl, -hw, hl - r);
      s.lineTo(-hw, -hl + r);
      s.quadraticCurveTo(-hw, -hl, -hw + r, -hl);
      return s;
    };

    // Main matte-white top phased-array radome plate
    const topPlateGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(dishW, dishL, cornerR),
      {
        depth: 0.012,
        bevelEnabled: true,
        bevelThickness: 0.004,
        bevelSize: 0.004,
        bevelSegments: 2,
      }
    );
    topPlateGeo.rotateX(-Math.PI / 2);
    const topPlate = new THREE.Mesh(topPlateGeo, radomeWhiteMat);
    topPlate.position.set(0, 0.014, 0);
    topPlate.castShadow = true;
    topPlate.receiveShadow = true;
    dishPivot.add(topPlate);

    // Subtle dark hairline gasket trim band along outer perimeter edge
    const trimPlateGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(dishW + 0.006, dishL + 0.006, cornerR + 0.002),
      {
        depth: 0.006,
        bevelEnabled: false,
      }
    );
    trimPlateGeo.rotateX(-Math.PI / 2);
    const trimPlate = new THREE.Mesh(trimPlateGeo, edgeTrimMat);
    trimPlate.position.set(0, 0.008, 0);
    dishPivot.add(trimPlate);

    // Sculpted Tapered Rear Housing Pan underneath white top face
    const backPanGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(dishW * 0.88, dishL * 0.88, cornerR * 0.8),
      {
        depth: 0.018,
        bevelEnabled: true,
        bevelThickness: 0.01,
        bevelSize: 0.016,
        bevelSegments: 2,
      }
    );
    backPanGeo.rotateX(-Math.PI / 2);
    const backPan = new THREE.Mesh(backPanGeo, backShellMat);
    backPan.position.set(0, -0.01, 0);
    backPan.castShadow = true;
    dishPivot.add(backPan);

    // Central Underside Spine Rib & Motorized Mast Socket Coupling
    const spineGeo = new THREE.ExtrudeGeometry(
      createRoundedRectShape(0.11, dishL * 0.56, 0.03),
      {
        depth: 0.034,
        bevelEnabled: true,
        bevelThickness: 0.012,
        bevelSize: 0.014,
        bevelSegments: 2,
      }
    );
    spineGeo.rotateX(-Math.PI / 2);
    const spineMesh = new THREE.Mesh(spineGeo, backShellMat);
    spineMesh.position.set(0, -0.044, -0.02);
    spineMesh.castShadow = true;
    dishPivot.add(spineMesh);

    // Tilted neck barrel connecting mast to underside spine
    const neckBarrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.029, 0.033, 0.075, 16),
      mastShaftMat
    );
    neckBarrel.position.set(0, -0.055, -0.04);
    neckBarrel.rotation.x = -0.32;
    dishPivot.add(neckBarrel);

    satRoot.add(dishPivot);
    return satRoot;
  };

  if (state.hasSatelliteInternet) {
    let satX = 0;
    let satY = roofBaseY;
    let satZ = 0;
    let satMastH = 0.44;

    if (state.roofOption === 'pitched-roof' || state.roofOption === 'pitched-terrace-combo') {
      // Mount squarely atop the pitched gable roof ridge cap
      satY = roofBaseY + 0.55 + 0.06;
      satX = state.roofOption === 'pitched-terrace-combo' ? -length * 0.36 : length * 0.34;
      satZ = 0;
      satMastH = 0.42;
    } else if (modelSeries === 'expandable') {
      // Mount on the rigid 2.2m central core roof (works in both expanded and 2.2m folded modes)
      satY = height + 0.15 + 0.16;
      satX = 0.55;
      satZ = houseDepth / 2 - 0.55;
      if (state.roofOption === 'rooftop-terrace-deck' || state.roofOption === 'solar-deck-combo') {
        satZ = houseDepth / 2 - 0.28;
        satMastH = 1.05;
      }
    } else if (modelSeries === 'space-capsule') {
      // Capsule aerodynamic roof cap height (clear of central skylight & solar panels)
      satY = height + 0.15 + 0.03;
      satX = -length * 0.38;
      satZ = depth * 0.28;
    } else if (modelSeries === 'folding') {
      satY = roofBaseY;
      satX = length * 0.36;
      satZ = depth * 0.28;
    } else if (isAC03) {
      // AC03 walkable terrace: mount at rear-right corner rising cleanly above the 0.84m glass rail
      satY = roofBaseY + 0.04;
      satX = length / 2 - 0.34;
      satZ = -depth / 2 + 0.28;
      satMastH = 1.02;
    } else if (isDuplex) {
      // Two-storey duplex upper roof top surface
      const upperDeckTopY = isAD01 ? 4.98 : 4.96;
      const upperCenterX = 1.85 / 2;
      satY = upperDeckTopY;
      satX = upperCenterX + 5.8 * 0.34;
      satZ = 2.2 * 0.26;
    } else {
      // Standard Apple Cabin (AC01, AC02, AC04)
      satY = roofBaseY;
      satX = -length * 0.38;
      satZ = depth * 0.28;
      if (state.roofOption === 'rooftop-terrace-deck' || state.roofOption === 'solar-deck-combo') {
        satMastH = 1.05;
      }
    }

    satelliteGroup.add(createRooftopSatelliteDish(satX, satY, satZ, satMastH));
  }

  roofGroup.add(solarGroup);
  roofGroup.add(terraceGroup);
  roofGroup.add(satelliteGroup);
  rootGroup.add(roofGroup);

  // =========================================================================
  // 4. INTERIOR FITOUT & COLLISION-FREE ZONING (ZERO OVERLAP)
  // =========================================================================
  // =========================================================================
  // 4. INTERIOR FITOUT & COLLISION-FREE ZONING (ZERO OVERLAP)
  // =========================================================================
  if (!isFoldedMode) {
    // Procedural Veined Quartz Countertop Material (Calacatta White with Soft Grey Mineral Veins)
    const createQuartzCounterMaterial = () => {
      if (typeof document === 'undefined') return materials.countertopMaterial;
      const tex = getCachedModelBuilderTexture('quartz-counter', () => {
        const canvas = document.createElement('canvas');
        canvas.width = 256;
        canvas.height = 256;
        const ctx = canvas.getContext('2d');
        if (!ctx) return null;

        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(0, 0, 256, 256);

        ctx.strokeStyle = 'rgba(148, 163, 184, 0.24)';
        ctx.lineCap = 'round';
        for (let i = 0; i < 8; i++) {
          ctx.lineWidth = 1.2 + (i % 3) * 0.9;
          ctx.beginPath();
          let x = (i * 37) % 256;
          let y = 0;
          ctx.moveTo(x, y);
          for (let step = 1; step <= 6; step++) {
            x += Math.sin(step * 1.4 + i) * 26;
            y = step * 44;
            ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
        ctx.fillStyle = 'rgba(100, 116, 139, 0.12)';
        for (let f = 0; f < 65; f++) {
          const fx = (f * 73) % 256;
          const fy = (f * 139) % 256;
          ctx.fillRect(fx, fy, 1.5, 1.5);
        }

        const created = new THREE.CanvasTexture(canvas);
        created.wrapS = THREE.RepeatWrapping;
        created.wrapT = THREE.RepeatWrapping;
        created.repeat.set(2, 2);
        created.colorSpace = THREE.SRGBColorSpace;
        return created;
      });
      if (!tex) return materials.countertopMaterial;

      return new THREE.MeshStandardMaterial({
        map: tex,
        color: 0xffffff,
        roughness: 0.16,
        metalness: 0.05,
      });
    };

    // Shared Sculpted Rounded Single-Seater Swivel Relaxation Chair (10-Part Composite Group)
    const buildRelaxationChair = (
      target: THREE.Group,
      cx: number,
      floorY: number,
      cz: number,
      yaw = 0
    ) => {
      const chairGrp = new THREE.Group();
      const chairFabricMat =
        materials.sofaBoucleMaterial ||
        materials.furnitureFabricMaterial ||
        new THREE.MeshStandardMaterial({ color: 0xeae5dc, roughness: 0.88, metalness: 0.02 });
      const pillowAccentMat =
        materials.sofaCushionAccent1 ||
        materials.cabinetWoodNicheMaterial ||
        new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.78, metalness: 0.02 });
      const swivelMetalMat =
        materials.chassisMaterial ||
        materials.metalTrimMaterial ||
        new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.30, metalness: 0.82 });
      const ringTrimMat =
        materials.brassHandleMaterial ||
        materials.metalTrimMaterial ||
        new THREE.MeshStandardMaterial({ color: 0xb8860b, roughness: 0.24, metalness: 0.88 });

      const plinthDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.23, 0.016, 28), swivelMetalMat);
      plinthDisc.position.y = 0.008;
      plinthDisc.receiveShadow = true;

      const plinthRim = new THREE.Mesh(new THREE.TorusGeometry(0.214, 0.007, 10, 28), ringTrimMat);
      plinthRim.rotation.x = Math.PI / 2;
      plinthRim.position.y = 0.014;

      const swivelCol = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.044, 0.135, 16), swivelMetalMat);
      swivelCol.position.y = 0.083;

      const spiderPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.075, 0.024, 18), swivelMetalMat);
      spiderPlate.position.y = 0.155;

      const underDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.302, 0.250, 0.105, 32), chairFabricMat);
      underDrum.position.y = 0.210;
      underDrum.castShadow = true;
      underDrum.receiveShadow = true;

      const seatBase = new THREE.Mesh(new THREE.CylinderGeometry(0.228, 0.220, 0.115, 28), chairFabricMat);
      seatBase.position.y = 0.285;
      seatBase.castShadow = true;
      seatBase.receiveShadow = true;

      const seatCrown = new THREE.Mesh(
        new THREE.SphereGeometry(0.228, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.36),
        chairFabricMat
      );
      seatCrown.scale.set(1, 0.22, 1);
      seatCrown.position.y = 0.326;
      seatCrown.castShadow = true;

      const outerR = 0.295;
      const innerR = 0.215;
      const midR = (outerR + innerR) / 2;
      const capR = (outerR - innerR) / 2;

      const buildArcShape = (startA: number, endA: number) => {
        const sh = new THREE.Shape();
        sh.moveTo(outerR * Math.cos(startA), outerR * Math.sin(startA));
        sh.absarc(0, 0, outerR, startA, endA, false);
        sh.absarc(midR * Math.cos(endA), midR * Math.sin(endA), capR, endA, endA + Math.PI, false);
        sh.absarc(0, 0, innerR, endA, startA, true);
        sh.absarc(midR * Math.cos(startA), midR * Math.sin(startA), capR, startA + Math.PI, startA + Math.PI * 2, false);
        sh.closePath();
        return sh;
      };

      const tubGeo = new THREE.ExtrudeGeometry(buildArcShape(-0.22 * Math.PI, 1.22 * Math.PI), {
        depth: 0.29,
        curveSegments: 24,
        bevelEnabled: true,
        bevelThickness: 0.030,
        bevelSize: 0.022,
        bevelSegments: 4,
      });
      tubGeo.rotateX(-Math.PI / 2);
      const tubMesh = new THREE.Mesh(tubGeo, chairFabricMat);
      tubMesh.position.y = 0.255;
      tubMesh.castShadow = true;
      tubMesh.receiveShadow = true;

      const crestGeo = new THREE.ExtrudeGeometry(buildArcShape(0.08 * Math.PI, 0.92 * Math.PI), {
        depth: 0.135,
        curveSegments: 20,
        bevelEnabled: true,
        bevelThickness: 0.028,
        bevelSize: 0.018,
        bevelSegments: 4,
      });
      crestGeo.rotateX(-Math.PI / 2);
      const crestMesh = new THREE.Mesh(crestGeo, chairFabricMat);
      crestMesh.position.y = 0.545;
      crestMesh.castShadow = true;
      crestMesh.receiveShadow = true;

      const pillowMesh = new THREE.Mesh(new THREE.SphereGeometry(0.115, 20, 14), pillowAccentMat);
      pillowMesh.scale.set(1.22, 0.88, 0.42);
      pillowMesh.position.set(0, 0.46, -0.145);
      pillowMesh.rotation.x = 0.25;
      pillowMesh.castShadow = true;

      chairGrp.add(
        plinthDisc,
        plinthRim,
        swivelCol,
        spiderPlate,
        underDrum,
        seatBase,
        seatCrown,
        tubMesh,
        crestMesh,
        pillowMesh
      );
      chairGrp.position.set(cx, floorY, cz);
      chairGrp.rotation.y = yaw;
      target.add(chairGrp);
    };

    // Shared Ultra-Detailed L-Shaped Architectural Kitchenette Builder
    // Used identically by Expandable Houses and Traditional Shipping Containers
    const buildDetailedLShapedKitchen = (
      target: THREE.Group,
      cfg: {
        startX: number;
        armXEnd: number;
        kitchenRearZ: number;
        armZ: number;
        kD?: number;
        kH?: number;
        sinkAlignX: number;
        returnSide?: 'right' | 'left';
        hasRearWindow?: boolean;
        hasReturnWallBacksplash?: boolean;
        rearLowUpstandOnly?: boolean;
        alwaysIncludeOven?: boolean;
        includeWallCupboard?: boolean;
        dinerExtensionLength?: number;
        cooktopOnOven?: boolean;
      }
    ) => {
      if (state.hasKitchenetteModule === false) return;
      const kGroup = new THREE.Group();
      const kD = cfg.kD ?? 0.58;
      const kH = cfg.kH ?? 0.90;
      const toeKickH = 0.085;
      const counterThick = 0.048;
      const overhang = 0.022;
      const returnSide = cfg.returnSide ?? 'right';
      const isRightReturn = returnSide === 'right';

      const startX = cfg.startX;
      const armXEnd = cfg.armXEnd;
      const kitchenRearZ = cfg.kitchenRearZ;
      const armX = armXEnd - startX;
      const armZ = Math.max(0.96, cfg.armZ);
      const returnRunZ = armZ - kD;
      const dinerLen = Math.max(0, Math.min(returnRunZ - 0.36, cfg.dinerExtensionLength ?? 0));
      const hasDinerExt = dinerLen >= 0.28;
      const cabReturnRunZ = hasDinerExt ? returnRunZ - dinerLen : returnRunZ;
      const dinerStartZ = kitchenRearZ + kD + cabReturnRunZ;

      const rearExposedStartX = isRightReturn ? startX : startX + kD;
      const rearExposedEndX = isRightReturn ? armXEnd - kD : armXEnd;
      const rearRunW = Math.max(0.45, rearExposedEndX - rearExposedStartX);
      const returnCabCenterX = isRightReturn ? armXEnd - kD / 2 : startX + kD / 2;
      const returnInnerEdgeX = isRightReturn ? armXEnd - kD : startX + kD;
      const returnOuterWallX = isRightReturn ? armXEnd : startX;

      const quartzMat = createQuartzCounterMaterial();
      const toeKickMat =
        materials.sofaLegMaterial ||
        new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.65, metalness: 0.15 });
      const stainlessMat =
        materials.metalTrimMaterial ||
        new THREE.MeshStandardMaterial({ color: 0xd4d4d8, roughness: 0.25, metalness: 0.88 });
      const gunmetalSinkMat = new THREE.MeshStandardMaterial({ color: 0x3f3f46, roughness: 0.32, metalness: 0.78 });
      const woodBoardMat =
        materials.woodDeckMaterial ||
        new THREE.MeshStandardMaterial({ color: 0xb07d4f, roughness: 0.52, metalness: 0.04 });
      const handleMat = materials.brassHandleMaterial || materials.metalTrimMaterial;

      const bodyH = kH - counterThick - toeKickH;
      const bodyCenterY = 0.15 + toeKickH + bodyH / 2;
      const counterBottomY = 0.15 + kH - counterThick;
      const counterTopY = 0.15 + kH;

      // 1. Recessed Architectural Toe-Kick Plinths
      const rearKick = new THREE.Mesh(
        new THREE.BoxGeometry(armX - 0.02, toeKickH, kD - 0.05),
        toeKickMat
      );
      rearKick.position.set(startX + armX / 2, 0.15 + toeKickH / 2, kitchenRearZ + (kD - 0.05) / 2);

      const retKickW = kD - 0.05;
      const retKickX = isRightReturn
        ? returnInnerEdgeX + 0.04 + retKickW / 2
        : startX + 0.01 + retKickW / 2;
      const returnKick = new THREE.Mesh(
        new THREE.BoxGeometry(retKickW, toeKickH, cabReturnRunZ),
        toeKickMat
      );
      returnKick.position.set(retKickX, 0.15 + toeKickH / 2, kitchenRearZ + kD + cabReturnRunZ / 2);
      kGroup.add(rearKick, returnKick);

      // 2. Integrated "L"-Shaped Base Cabinet Carcasses
      const rearBaseCab = new THREE.Mesh(
        new THREE.BoxGeometry(armX, bodyH, kD),
        materials.cabinetMaterial
      );
      rearBaseCab.position.set(startX + armX / 2, bodyCenterY, kitchenRearZ + kD / 2);
      rearBaseCab.castShadow = true;
      rearBaseCab.receiveShadow = true;

      const returnBaseCab = new THREE.Mesh(
        new THREE.BoxGeometry(kD, bodyH, cabReturnRunZ),
        materials.cabinetMaterial
      );
      returnBaseCab.position.set(returnCabCenterX, bodyCenterY, kitchenRearZ + kD + cabReturnRunZ / 2);
      returnBaseCab.castShadow = true;
      returnBaseCab.receiveShadow = true;
      kGroup.add(rearBaseCab, returnBaseCab);

      // 3. Architectural Cabinet Doors, Built-In Oven & 3-Tier Soft-Close Drawer Bank
      const frontThick = 0.018;
      const rearDoorFaceZ = kitchenRearZ + kD + frontThick / 2 + 0.002;

      const cooktopOnOven = Boolean(cfg.cooktopOnOven);
      const doorCountRear = rearRunW >= 1.25 ? 3 : 2;
      const doorGap = 0.008;
      const bayW = (rearRunW - doorGap * (doorCountRear + 1)) / doorCountRear;
      const ovenBayIdx = isRightReturn ? 0 : doorCountRear - 1;
      const showOven = (doorCountRear === 3 || Boolean(cfg.alwaysIncludeOven)) && bayW >= 0.42;
      const ovenBayX = rearExposedStartX + doorGap + bayW / 2 + ovenBayIdx * (bayW + doorGap);
      const sinkBayIdx = isRightReturn ? 1 : doorCountRear === 3 ? 1 : 0;
      const sinkBayX = rearExposedStartX + doorGap + bayW / 2 + sinkBayIdx * (bayW + doorGap);

      const sinkW =
        cooktopOnOven && showOven
          ? Math.min(0.50, Math.max(0.38, bayW - 0.10))
          : Math.min(0.56, Math.max(0.42, rearRunW * 0.44));
      const sinkX =
        cooktopOnOven && showOven
          ? sinkBayX
          : Math.max(
              rearExposedStartX + sinkW / 2 + 0.06,
              Math.min(rearExposedEndX - sinkW / 2 - 0.06, cfg.sinkAlignX)
            );

      for (let bi = 0; bi < doorCountRear; bi++) {
        const bx = rearExposedStartX + doorGap + bayW / 2 + bi * (bayW + doorGap);

        if (showOven && bi === ovenBayIdx) {
          const lowerDrawerH = bodyH * 0.28;
          const ovenH = bodyH - lowerDrawerH - 0.025;
          const ovenY = 0.15 + toeKickH + lowerDrawerH + 0.015 + ovenH / 2;

          const panDrawer = new THREE.Mesh(
            new THREE.BoxGeometry(bayW, lowerDrawerH, frontThick),
            materials.cabinetMaterial
          );
          panDrawer.position.set(bx, 0.15 + toeKickH + lowerDrawerH / 2 + 0.005, rearDoorFaceZ);
          const panHandle = new THREE.Mesh(
            new THREE.BoxGeometry(bayW * 0.48, 0.012, 0.022),
            handleMat
          );
          panHandle.position.set(bx, 0.15 + toeKickH + lowerDrawerH - 0.045, rearDoorFaceZ + 0.016);

          const ovenFrame = new THREE.Mesh(
            new THREE.BoxGeometry(bayW, ovenH, frontThick + 0.004),
            stainlessMat
          );
          ovenFrame.position.set(bx, ovenY, rearDoorFaceZ);
          const ovenCavity = new THREE.Mesh(
            new THREE.BoxGeometry(bayW - 0.075, ovenH * 0.56, 0.006),
            toeKickMat
          );
          ovenCavity.position.set(bx, ovenY - ovenH * 0.10, rearDoorFaceZ + 0.007);
          const ovenRack = new THREE.Mesh(
            new THREE.BoxGeometry(bayW - 0.10, 0.006, 0.008),
            stainlessMat
          );
          ovenRack.position.set(bx, ovenY - ovenH * 0.14, rearDoorFaceZ + 0.009);
          const ovenGlass = new THREE.Mesh(
            new THREE.BoxGeometry(bayW - 0.045, ovenH * 0.62, 0.008),
            materials.applianceGlassMaterial
          );
          ovenGlass.position.set(bx, ovenY - ovenH * 0.10, rearDoorFaceZ + 0.013);
          const ovenPull = new THREE.Mesh(
            new THREE.CylinderGeometry(0.007, 0.007, bayW - 0.07, 10),
            stainlessMat
          );
          ovenPull.rotation.z = Math.PI / 2;
          ovenPull.position.set(bx, ovenY + ovenH * 0.15, rearDoorFaceZ + 0.032);
          const ledClock = new THREE.Mesh(
            new THREE.BoxGeometry(0.09, 0.018, 0.006),
            materials.ledStripMaterial
          );
          ledClock.position.set(bx, ovenY + ovenH * 0.36, rearDoorFaceZ + 0.014);
          [-0.12, 0.12].forEach((kx) => {
            const knob = new THREE.Mesh(
              new THREE.CylinderGeometry(0.013, 0.013, 0.016, 12),
              stainlessMat
            );
            knob.rotation.x = Math.PI / 2;
            knob.position.set(bx + kx, ovenY + ovenH * 0.36, rearDoorFaceZ + 0.018);
            kGroup.add(knob);
          });

          kGroup.add(panDrawer, panHandle, ovenFrame, ovenCavity, ovenRack, ovenGlass, ovenPull, ledClock);
        } else {
          const doorPanel = new THREE.Mesh(
            new THREE.BoxGeometry(bayW, bodyH - 0.012, frontThick),
            materials.cabinetMaterial
          );
          doorPanel.position.set(bx, bodyCenterY, rearDoorFaceZ);
          doorPanel.castShadow = true;

          const hBar = new THREE.Mesh(
            new THREE.BoxGeometry(0.012, 0.18, 0.016),
            handleMat
          );
          const handleSide = bi % 2 === 0 ? bayW * 0.36 : -bayW * 0.36;
          hBar.position.set(bx + handleSide, bodyCenterY + bodyH * 0.24, rearDoorFaceZ + 0.018);
          kGroup.add(doorPanel, hBar);
        }
      }

      // L-Return Wing Inner Face: 3-Tier Soft-Close Drawer Bank
      const innerDir = isRightReturn ? -1 : 1;
      const drawerFaceX = returnInnerEdgeX + innerDir * (frontThick / 2 + 0.002);
      const drawerSpanZ = cabReturnRunZ - 0.03;
      const tierHeights = [bodyH * 0.21, bodyH * 0.36, bodyH * 0.38];
      let curY = 0.15 + toeKickH + 0.006;

      tierHeights.forEach((dh) => {
        const dPanel = new THREE.Mesh(
          new THREE.BoxGeometry(frontThick, dh, drawerSpanZ),
          materials.cabinetMaterial
        );
        dPanel.position.set(drawerFaceX, curY + dh / 2, kitchenRearZ + kD + cabReturnRunZ / 2 - 0.005);
        dPanel.castShadow = true;

        const dPull = new THREE.Mesh(
          new THREE.BoxGeometry(0.018, 0.012, Math.min(0.32, drawerSpanZ * 0.45)),
          handleMat
        );
        dPull.position.set(
          drawerFaceX + innerDir * 0.018,
          curY + dh - 0.042,
          kitchenRearZ + kD + cabReturnRunZ / 2 - 0.005
        );
        kGroup.add(dPanel, dPull);
        curY += dh + 0.012;
      });

      // 4. Seamless Veined Quartz Countertop with Real Sink Cutout & Waterfall Leg
      const sinkD = 0.40;
      const sinkCenterZ = kitchenRearZ + kD / 2 + 0.02;
      const sinkMinX = sinkX - sinkW / 2;
      const sinkMaxX = sinkX + sinkW / 2;
      const sinkMinZ = sinkCenterZ - sinkD / 2;
      const sinkMaxZ = sinkCenterZ + sinkD / 2;

      const rearFrontEdgeZ = kitchenRearZ + kD + overhang;
      const rearTotalD = kD + overhang;
      const counterCenterY = counterBottomY + counterThick / 2;

      const leftSlabW = Math.max(0.05, sinkMinX - startX);
      const leftSlab = new THREE.Mesh(
        new THREE.BoxGeometry(leftSlabW, counterThick, rearTotalD),
        quartzMat
      );
      leftSlab.position.set(startX + leftSlabW / 2, counterCenterY, kitchenRearZ + rearTotalD / 2);
      leftSlab.castShadow = true;
      leftSlab.receiveShadow = true;

      const rightSlabW = Math.max(0.05, armXEnd - sinkMaxX);
      const rightSlab = new THREE.Mesh(
        new THREE.BoxGeometry(rightSlabW, counterThick, rearTotalD),
        quartzMat
      );
      rightSlab.position.set(sinkMaxX + rightSlabW / 2, counterCenterY, kitchenRearZ + rearTotalD / 2);
      rightSlab.castShadow = true;
      rightSlab.receiveShadow = true;

      const backStripD = Math.max(0.06, sinkMinZ - kitchenRearZ);
      const backStrip = new THREE.Mesh(
        new THREE.BoxGeometry(sinkW, counterThick, backStripD),
        quartzMat
      );
      backStrip.position.set(sinkX, counterCenterY, kitchenRearZ + backStripD / 2);
      backStrip.receiveShadow = true;

      const frontStripD = Math.max(0.04, rearFrontEdgeZ - sinkMaxZ);
      const frontStrip = new THREE.Mesh(
        new THREE.BoxGeometry(sinkW, counterThick, frontStripD),
        quartzMat
      );
      frontStrip.position.set(sinkX, counterCenterY, sinkMaxZ + frontStripD / 2);
      frontStrip.castShadow = true;
      frontStrip.receiveShadow = true;

      const retSlabTotalW = kD + overhang;
      const retSlabCenterX = isRightReturn
        ? armXEnd - retSlabTotalW / 2
        : startX + retSlabTotalW / 2;
      const retSlabZStart = kitchenRearZ + rearTotalD;
      const retSlabD = Math.max(0.25, kitchenRearZ + armZ - retSlabZStart);
      const retSlab = new THREE.Mesh(
        new THREE.BoxGeometry(retSlabTotalW, counterThick, retSlabD),
        quartzMat
      );
      retSlab.position.set(retSlabCenterX, counterCenterY, retSlabZStart + retSlabD / 2);
      retSlab.castShadow = true;
      retSlab.receiveShadow = true;

      const waterfallEnd = new THREE.Mesh(
        new THREE.BoxGeometry(retSlabTotalW, kH, 0.036),
        quartzMat
      );
      waterfallEnd.position.set(
        retSlabCenterX,
        0.15 + kH / 2,
        kitchenRearZ + armZ + 0.018
      );
      waterfallEnd.castShadow = true;
      waterfallEnd.receiveShadow = true;

      const underLedRear = new THREE.Mesh(
        new THREE.BoxGeometry(Math.max(0.4, rearRunW - 0.08), 0.008, 0.010),
        materials.ledStripMaterial
      );
      underLedRear.position.set(
        rearExposedStartX + rearRunW / 2,
        counterBottomY - 0.004,
        kitchenRearZ + kD + 0.006
      );

      const underLedReturn = new THREE.Mesh(
        new THREE.BoxGeometry(0.010, 0.008, Math.max(0.3, cabReturnRunZ - 0.06)),
        materials.ledStripMaterial
      );
      underLedReturn.position.set(
        returnInnerEdgeX + innerDir * 0.006,
        counterBottomY - 0.004,
        kitchenRearZ + kD + cabReturnRunZ / 2
      );

      kGroup.add(leftSlab, rightSlab, backStrip, frontStrip, retSlab, waterfallEnd, underLedRear, underLedReturn);

      // 4B. Peninsula Diner Extension (Flush Bed-Side Privacy Backing, Knee Recess, Stools & Place Settings)
      if (hasDinerExt) {
        const modestyH = toeKickH + bodyH;
        const modestyPanel = new THREE.Mesh(
          new THREE.BoxGeometry(0.036, modestyH, dinerLen),
          materials.cabinetMaterial
        );
        modestyPanel.position.set(
          returnOuterWallX + innerDir * 0.018,
          0.15 + modestyH / 2,
          dinerStartZ + dinerLen / 2
        );
        modestyPanel.castShadow = true;
        modestyPanel.receiveShadow = true;

        const dinerLed = new THREE.Mesh(
          new THREE.BoxGeometry(0.008, 0.008, Math.max(0.2, dinerLen - 0.06)),
          materials.ledStripMaterial
        );
        dinerLed.position.set(
          returnOuterWallX + innerDir * 0.042,
          counterBottomY - 0.005,
          dinerStartZ + dinerLen / 2
        );
        kGroup.add(modestyPanel, dinerLed);

        // Two counter-height diner barstools tucked cleanly under the open inner overhang (-X)
        const stoolOffsets = dinerLen >= 0.50 ? [0.23, 0.77] : [0.5];
        const stoolX = returnInnerEdgeX + innerDir * 0.14;
        const seatPadMat = materials.sofaBoucleMaterial || materials.furnitureFabricMaterial;
        stoolOffsets.forEach((frac) => {
          const sz = dinerStartZ + dinerLen * frac;
          const legCol = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.021, 0.56, 12), toeKickMat);
          legCol.position.set(stoolX, 0.15 + 0.28, sz);
          const baseFoot = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.118, 0.016, 18), stainlessMat);
          baseFoot.position.set(stoolX, 0.15 + 0.008, sz);
          const footRing = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.007, 8, 20), stainlessMat);
          footRing.rotation.x = Math.PI / 2;
          footRing.position.set(stoolX, 0.15 + 0.20, sz);
          const seatCushion = new THREE.Mesh(new THREE.CylinderGeometry(0.122, 0.116, 0.055, 18), seatPadMat);
          seatCushion.position.set(stoolX, 0.15 + 0.585, sz);
          seatCushion.castShadow = true;
          kGroup.add(legCol, baseFoot, footRing, seatCushion);

          // Matte stoneware plate & drinking tumbler on the diner bar aligned with each stool
          const plate = new THREE.Mesh(
            new THREE.CylinderGeometry(0.095, 0.072, 0.012, 20),
            materials.ceramicVesselMaterial || quartzMat
          );
          plate.position.set(retSlabCenterX + innerDir * 0.05, counterTopY + 0.006, sz);
          const glass = new THREE.Mesh(
            new THREE.CylinderGeometry(0.024, 0.020, 0.075, 14),
            materials.glassMaterial
          );
          glass.position.set(retSlabCenterX - innerDir * 0.08, counterTopY + 0.038, sz - 0.05);
          kGroup.add(plate, glass);
        });
      }

      // 5. Quartz Backsplash, Duplex Power Outlet & Mounted Brushed Utensil Rail
      const rearSplashH = cfg.rearLowUpstandOnly ? 0.095 : cfg.hasRearWindow ? 0.18 : 0.48;
      const rearBacksplash = new THREE.Mesh(
        new THREE.BoxGeometry(armX, rearSplashH, 0.018),
        quartzMat
      );
      rearBacksplash.position.set(startX + armX / 2, counterTopY + rearSplashH / 2, kitchenRearZ + 0.009);
      kGroup.add(rearBacksplash);

      if (cfg.hasReturnWallBacksplash) {
        const splashH = 0.48;
        const sideBacksplash = new THREE.Mesh(
          new THREE.BoxGeometry(0.016, splashH, armZ),
          quartzMat
        );
        sideBacksplash.position.set(
          returnOuterWallX + innerDir * 0.008,
          counterTopY + splashH / 2,
          kitchenRearZ + armZ / 2
        );
        sideBacksplash.receiveShadow = true;

        const outletPlate = new THREE.Mesh(
          new THREE.BoxGeometry(0.010, 0.075, 0.115),
          stainlessMat
        );
        outletPlate.position.set(
          returnOuterWallX + innerDir * 0.018,
          counterTopY + 0.24,
          kitchenRearZ + kD + 0.22
        );

        const railLen = Math.min(0.65, armZ * 0.50);
        const railZ = kitchenRearZ + kD + Math.min(0.45, returnRunZ * 0.58);
        const utensilRail = new THREE.Mesh(
          new THREE.CylinderGeometry(0.006, 0.006, railLen, 10),
          handleMat
        );
        utensilRail.rotation.x = Math.PI / 2;
        utensilRail.position.set(returnOuterWallX + innerDir * 0.036, counterTopY + 0.38, railZ);
        [-railLen * 0.42, railLen * 0.42].forEach((rz) => {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.025, 8), handleMat);
          post.rotation.z = Math.PI / 2;
          post.position.set(returnOuterWallX + innerDir * 0.024, counterTopY + 0.38, railZ + rz);
          kGroup.add(post);
        });
        kGroup.add(sideBacksplash, outletPlate, utensilRail);
      } else {
        // Container open peninsula: mount outlet & utensil rail on full-height rear backsplash wall
        const outletX =
          cooktopOnOven && showOven
            ? isRightReturn
              ? armXEnd - kD * 0.36
              : startX + kD * 0.36
            : rearExposedStartX + (isRightReturn ? rearRunW * 0.22 : rearRunW * 0.78);
        const outletPlate = new THREE.Mesh(
          new THREE.BoxGeometry(0.115, 0.075, 0.010),
          stainlessMat
        );
        outletPlate.position.set(
          outletX,
          counterTopY + (cfg.hasRearWindow ? 0.10 : 0.24),
          kitchenRearZ + 0.020
        );
        kGroup.add(outletPlate);

        if (!cfg.hasRearWindow) {
          const railLen =
            cooktopOnOven && showOven
              ? Math.min(0.42, bayW * 0.70)
              : Math.min(0.68, armX * 0.36);
          const railX =
            cooktopOnOven && showOven
              ? ovenBayX
              : isRightReturn
              ? Math.max(startX + 0.42, sinkMaxX + 0.34)
              : Math.min(armXEnd - 0.42, sinkMinX - 0.34);
          const railY = cooktopOnOven && showOven ? counterTopY + 0.32 : counterTopY + 0.36;
          if (railX - railLen / 2 > startX + 0.06 && railX + railLen / 2 < armXEnd - 0.06) {
            const rearRail = new THREE.Mesh(
              new THREE.CylinderGeometry(0.006, 0.006, railLen, 10),
              handleMat
            );
            rearRail.rotation.z = Math.PI / 2;
            rearRail.position.set(railX, railY, kitchenRearZ + 0.036);
            [-railLen * 0.42, railLen * 0.42].forEach((rxOff) => {
              const post = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.025, 8), handleMat);
              post.rotation.x = Math.PI / 2;
              post.position.set(railX + rxOff, railY, kitchenRearZ + 0.024);
              kGroup.add(post);
            });
            kGroup.add(rearRail);
          }
        }
      }

      // 6. Recessed Workstation Sink, Drain Basket, Prep Board & Pull-Down Faucet
      const basinDepth = 0.18;
      const rimT = 0.012;
      const rimLip = 0.016;
      const sinkRimF = new THREE.Mesh(new THREE.BoxGeometry(sinkW + rimLip * 2, 0.006, rimLip), stainlessMat);
      sinkRimF.position.set(sinkX, counterTopY + 0.003, sinkMaxZ + rimLip / 2 - 0.004);
      const sinkRimB = new THREE.Mesh(new THREE.BoxGeometry(sinkW + rimLip * 2, 0.006, rimLip), stainlessMat);
      sinkRimB.position.set(sinkX, counterTopY + 0.003, sinkMinZ - rimLip / 2 + 0.004);
      const sinkRimL = new THREE.Mesh(new THREE.BoxGeometry(rimLip, 0.006, sinkD), stainlessMat);
      sinkRimL.position.set(sinkMinX - rimLip / 2 + 0.004, counterTopY + 0.003, sinkCenterZ);
      const sinkRimR = new THREE.Mesh(new THREE.BoxGeometry(rimLip, 0.006, sinkD), stainlessMat);
      sinkRimR.position.set(sinkMaxX + rimLip / 2 - 0.004, counterTopY + 0.003, sinkCenterZ);

      const basinBot = new THREE.Mesh(new THREE.BoxGeometry(sinkW, 0.012, sinkD), gunmetalSinkMat);
      basinBot.position.set(sinkX, counterTopY - basinDepth, sinkCenterZ);
      const basinWallB = new THREE.Mesh(new THREE.BoxGeometry(sinkW, basinDepth, rimT), gunmetalSinkMat);
      basinWallB.position.set(sinkX, counterTopY - basinDepth / 2, sinkMinZ + rimT / 2);
      const basinWallF = new THREE.Mesh(new THREE.BoxGeometry(sinkW, basinDepth, rimT), gunmetalSinkMat);
      basinWallF.position.set(sinkX, counterTopY - basinDepth / 2, sinkMaxZ - rimT / 2);
      const basinWallL = new THREE.Mesh(new THREE.BoxGeometry(rimT, basinDepth, sinkD), gunmetalSinkMat);
      basinWallL.position.set(sinkMinX + rimT / 2, counterTopY - basinDepth / 2, sinkCenterZ);
      const basinWallR = new THREE.Mesh(new THREE.BoxGeometry(rimT, basinDepth, sinkD), gunmetalSinkMat);
      basinWallR.position.set(sinkMaxX - rimT / 2, counterTopY - basinDepth / 2, sinkCenterZ);

      const drainRing = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.006, 16), stainlessMat);
      drainRing.position.set(sinkX, counterTopY - basinDepth + 0.009, sinkCenterZ);

      const sinkBoard = new THREE.Mesh(
        new THREE.BoxGeometry(sinkW * 0.30, 0.014, sinkD - 0.02),
        woodBoardMat
      );
      sinkBoard.position.set(sinkMaxX - sinkW * 0.16, counterTopY + 0.007, sinkCenterZ);

      const faucetZ = kitchenRearZ + backStripD * 0.48;
      const faucetBase = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 0.012, 16), handleMat);
      faucetBase.position.set(sinkX, counterTopY + 0.006, faucetZ);
      const faucetStem = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.013, 0.18, 12), handleMat);
      faucetStem.position.set(sinkX, counterTopY + 0.095, faucetZ);
      const faucetArch = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.010, 10, 20, Math.PI), handleMat);
      faucetArch.rotation.y = Math.PI / 2;
      faucetArch.position.set(sinkX, counterTopY + 0.185, faucetZ + 0.075);
      const sprayNozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.017, 0.055, 12), handleMat);
      sprayNozzle.position.set(sinkX, counterTopY + 0.16, faucetZ + 0.15);
      const mixerLever = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.055, 8), stainlessMat);
      mixerLever.rotation.z = -Math.PI / 3;
      mixerLever.position.set(sinkX + 0.032, counterTopY + 0.055, faucetZ);

      const soapNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.012, 0.035, 10), stainlessMat);
      soapNeck.position.set(sinkX + 0.14, counterTopY + 0.018, faucetZ + 0.01);
      const soapSpout = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.006, 0.042), stainlessMat);
      soapSpout.position.set(sinkX + 0.14, counterTopY + 0.038, faucetZ + 0.026);

      kGroup.add(
        sinkRimF, sinkRimB, sinkRimL, sinkRimR,
        basinBot, basinWallB, basinWallF, basinWallL, basinWallR,
        drainRing, sinkBoard,
        faucetBase, faucetStem, faucetArch, sprayNozzle, mixerLever,
        soapNeck, soapSpout
      );

      // 7. Detailed Glass-Ceramic Induction Cooktop (either stacked cleanly above Oven or on L-Return Wing)
      if (cooktopOnOven && showOven) {
        const cookX = ovenBayX;
        const cookZ = kitchenRearZ + 0.018 + (kD + overhang - 0.018) * 0.50;
        const hobW = Math.min(0.48, bayW - 0.10);
        const hobL = Math.min(0.39, kD - 0.13);

        const hobBezel = new THREE.Mesh(
          new THREE.BoxGeometry(hobW + 0.016, 0.008, hobL + 0.016),
          stainlessMat
        );
        hobBezel.position.set(cookX, counterTopY + 0.004, cookZ);

        const cooktop = new THREE.Mesh(
          new THREE.BoxGeometry(hobW, 0.011, hobL),
          materials.applianceGlassMaterial
        );
        cooktop.position.set(cookX, counterTopY + 0.007, cookZ);

        [-hobW * 0.23, hobW * 0.22].forEach((ox, idx) => {
          const outerR = idx === 0 ? 0.072 : 0.060;
          const outerRing = new THREE.Mesh(
            new THREE.RingGeometry(outerR - 0.008, outerR, 24),
            materials.ledStripMaterial
          );
          outerRing.rotation.x = -Math.PI / 2;
          outerRing.position.set(cookX + ox, counterTopY + 0.0135, cookZ - 0.012);

          const innerRing = new THREE.Mesh(
            new THREE.RingGeometry(outerR * 0.48, outerR * 0.56, 20),
            materials.ledStripMaterial
          );
          innerRing.rotation.x = -Math.PI / 2;
          innerRing.position.set(cookX + ox, counterTopY + 0.0135, cookZ - 0.012);
          kGroup.add(outerRing, innerRing);
        });

        const touchBar = new THREE.Mesh(
          new THREE.BoxGeometry(0.15, 0.003, 0.014),
          materials.ledStripMaterial
        );
        touchBar.position.set(cookX, counterTopY + 0.0135, cookZ + hobL * 0.36);

        const panX = cookX - hobW * 0.23;
        const panZ = cookZ - 0.012;
        const panBody = new THREE.Mesh(
          new THREE.CylinderGeometry(0.082, 0.072, 0.048, 20),
          stainlessMat
        );
        panBody.position.set(panX, counterTopY + 0.036, panZ);
        panBody.castShadow = true;
        const panHandle = new THREE.Mesh(
          new THREE.BoxGeometry(0.11, 0.010, 0.016),
          handleMat
        );
        panHandle.position.set(panX + 0.12, counterTopY + 0.052, panZ);

        kGroup.add(hobBezel, cooktop, touchBar, panBody, panHandle);
      } else {
        const cookX = returnCabCenterX + innerDir * 0.01;
        const cookZ = kitchenRearZ + kD + cabReturnRunZ * 0.52;
        const hobW = 0.34;
        const hobL = Math.min(0.50, cabReturnRunZ * 0.72);

        const hobBezel = new THREE.Mesh(
          new THREE.BoxGeometry(hobW + 0.016, 0.008, hobL + 0.016),
          stainlessMat
        );
        hobBezel.position.set(cookX, counterTopY + 0.004, cookZ);

        const cooktop = new THREE.Mesh(
          new THREE.BoxGeometry(hobW, 0.011, hobL),
          materials.applianceGlassMaterial
        );
        cooktop.position.set(cookX, counterTopY + 0.007, cookZ);

        [-hobL * 0.24, hobL * 0.22].forEach((oz, idx) => {
          const outerR = idx === 0 ? 0.075 : 0.062;
          const outerRing = new THREE.Mesh(
            new THREE.RingGeometry(outerR - 0.008, outerR, 24),
            materials.ledStripMaterial
          );
          outerRing.rotation.x = -Math.PI / 2;
          outerRing.position.set(cookX, counterTopY + 0.0135, cookZ + oz);

          const innerRing = new THREE.Mesh(
            new THREE.RingGeometry(outerR * 0.48, outerR * 0.56, 20),
            materials.ledStripMaterial
          );
          innerRing.rotation.x = -Math.PI / 2;
          innerRing.position.set(cookX, counterTopY + 0.0135, cookZ + oz);
          kGroup.add(outerRing, innerRing);
        });

        const touchBar = new THREE.Mesh(
          new THREE.BoxGeometry(0.014, 0.003, 0.14),
          materials.ledStripMaterial
        );
        touchBar.position.set(cookX + innerDir * (hobW * 0.36), counterTopY + 0.0135, cookZ);

        const panBody = new THREE.Mesh(
          new THREE.CylinderGeometry(0.088, 0.078, 0.048, 20),
          stainlessMat
        );
        panBody.position.set(cookX, counterTopY + 0.036, cookZ - hobL * 0.24);
        panBody.castShadow = true;
        const panHandle = new THREE.Mesh(
          new THREE.BoxGeometry(0.11, 0.010, 0.016),
          handleMat
        );
        panHandle.position.set(cookX + innerDir * 0.125, counterTopY + 0.052, cookZ - hobL * 0.24);

        kGroup.add(hobBezel, cooktop, touchBar, panBody, panHandle);
      }

      // 8. Architectural Countertop Styling (Prep Board, Ceramic Mug, Canister & Herb Planter)
      if (cooktopOnOven && showOven) {
        if (cabReturnRunZ >= 0.36) {
          const prepZ = kitchenRearZ + kD + cabReturnRunZ * 0.48;
          const prepBoard = new THREE.Mesh(
            new THREE.BoxGeometry(0.24, 0.016, 0.28),
            woodBoardMat
          );
          prepBoard.position.set(returnCabCenterX + innerDir * 0.06, counterTopY + 0.008, prepZ);
          prepBoard.castShadow = true;

          const mug = new THREE.Mesh(
            new THREE.CylinderGeometry(0.036, 0.032, 0.085, 14),
            materials.ceramicVesselMaterial || quartzMat
          );
          mug.position.set(returnCabCenterX - innerDir * 0.15, counterTopY + 0.045, prepZ - 0.06);
          kGroup.add(prepBoard, mug);
        }

        const canisterX = returnCabCenterX + innerDir * 0.11;
        const canisterZ = kitchenRearZ + 0.15;
        const canister = new THREE.Mesh(
          new THREE.CylinderGeometry(0.048, 0.048, 0.135, 16),
          materials.ceramicVesselMaterial || quartzMat
        );
        canister.position.set(canisterX, counterTopY + 0.068, canisterZ);
        const canisterLid = new THREE.Mesh(
          new THREE.CylinderGeometry(0.049, 0.049, 0.014, 16),
          woodBoardMat
        );
        canisterLid.position.set(canisterX, counterTopY + 0.14, canisterZ);

        const cornerX = returnCabCenterX - innerDir * 0.10;
        const cornerZ = kitchenRearZ + 0.22;
        const pot = new THREE.Mesh(
          new THREE.CylinderGeometry(0.052, 0.042, 0.09, 14),
          materials.ceramicVesselMaterial || quartzMat
        );
        pot.position.set(cornerX, counterTopY + 0.045, cornerZ);
        const foliage = new THREE.Mesh(
          new THREE.DodecahedronGeometry(0.058, 1),
          new THREE.MeshStandardMaterial({ color: 0x3f6212, roughness: 0.72 })
        );
        foliage.position.set(cornerX, counterTopY + 0.115, cornerZ);

        // Sleek brushed stainless & matte gooseneck electric kettle near rear corner
        const kettleX = returnCabCenterX + innerDir * 0.08;
        const kettleZ = kitchenRearZ + 0.36;
        const kettleBody = new THREE.Mesh(
          new THREE.CylinderGeometry(0.048, 0.058, 0.145, 18),
          stainlessMat
        );
        kettleBody.position.set(kettleX, counterTopY + 0.074, kettleZ);
        const kettleLid = new THREE.Mesh(
          new THREE.CylinderGeometry(0.044, 0.048, 0.012, 16),
          toeKickMat
        );
        kettleLid.position.set(kettleX, counterTopY + 0.15, kettleZ);
        const kettleHandle = new THREE.Mesh(
          new THREE.BoxGeometry(0.014, 0.09, 0.022),
          toeKickMat
        );
        kettleHandle.position.set(kettleX - innerDir * 0.058, counterTopY + 0.085, kettleZ);
        kGroup.add(canister, canisterLid, pot, foliage, kettleBody, kettleLid, kettleHandle);
      } else {
        if (leftSlabW >= 0.30) {
          const prepX = startX + Math.min(0.24, leftSlabW * 0.45);
          const prepBoard = new THREE.Mesh(
            new THREE.BoxGeometry(0.22, 0.016, 0.30),
            woodBoardMat
          );
          prepBoard.position.set(prepX, counterTopY + 0.008, kitchenRearZ + kD * 0.56);
          prepBoard.castShadow = true;

          const mug = new THREE.Mesh(
            new THREE.CylinderGeometry(0.036, 0.032, 0.085, 14),
            materials.ceramicVesselMaterial || quartzMat
          );
          mug.position.set(prepX + 0.04, counterTopY + 0.058, kitchenRearZ + kD * 0.52);

          const canister = new THREE.Mesh(
            new THREE.CylinderGeometry(0.048, 0.048, 0.135, 16),
            materials.ceramicVesselMaterial || quartzMat
          );
          canister.position.set(startX + 0.11, counterTopY + 0.068, kitchenRearZ + 0.14);
          const canisterLid = new THREE.Mesh(
            new THREE.CylinderGeometry(0.049, 0.049, 0.014, 16),
            woodBoardMat
          );
          canisterLid.position.set(startX + 0.11, counterTopY + 0.14, kitchenRearZ + 0.14);
          kGroup.add(prepBoard, mug, canister, canisterLid);
        }

        const cornerX = returnCabCenterX + innerDir * 0.01;
        const cornerZ = kitchenRearZ + kD * 0.42;
        const pot = new THREE.Mesh(
          new THREE.CylinderGeometry(0.052, 0.042, 0.09, 14),
          materials.ceramicVesselMaterial || quartzMat
        );
        pot.position.set(cornerX, counterTopY + 0.045, cornerZ);
        const foliage = new THREE.Mesh(
          new THREE.DodecahedronGeometry(0.058, 0),
          new THREE.MeshStandardMaterial({ color: 0x3f6212, roughness: 0.78 })
        );
        foliage.position.set(cornerX, counterTopY + 0.115, cornerZ);
        kGroup.add(pot, foliage);
      }

      // 9. Suspended Architectural Overhead Wall Cupboard (for Container Kitchenettes)
      if (cfg.includeWallCupboard && !cfg.hasRearWindow) {
        const cupH = 0.72;
        const cupD = 0.34;
        const cupBottomY = counterTopY + 0.54;
        const cupCenterY = cupBottomY + cupH / 2;
        const cupCenterZ = kitchenRearZ + cupD / 2;
        const cupW = armX;
        const cupCenterX = startX + cupW / 2;

        // Concealed upper cleat mounting rail + carcass
        const cleatRail = new THREE.Mesh(
          new THREE.BoxGeometry(cupW - 0.04, 0.032, 0.014),
          stainlessMat
        );
        cleatRail.position.set(cupCenterX, cupBottomY + cupH - 0.03, kitchenRearZ + 0.007);

        const cupBody = new THREE.Mesh(
          new THREE.BoxGeometry(cupW, cupH, cupD),
          materials.cabinetMaterial
        );
        cupBody.position.set(cupCenterX, cupCenterY, cupCenterZ);
        cupBody.castShadow = true;
        cupBody.receiveShadow = true;

        // Bottom recessed shadow light-valance channel & warm LED task strip
        const valanceTrim = new THREE.Mesh(
          new THREE.BoxGeometry(cupW - 0.006, 0.016, cupD + 0.008),
          materials.cabinetWoodNicheMaterial || materials.cabinetMaterial
        );
        valanceTrim.position.set(cupCenterX, cupBottomY + 0.008, cupCenterZ + 0.004);

        const hasRangeHood = cooktopOnOven && showOven;
        const hoodW = Math.min(0.56, bayW - 0.02);
        const ledSpanW = hasRangeHood ? Math.max(0.30, cupW - hoodW - 0.10) : Math.max(0.36, cupW - 0.08);
        const ledSpanX = hasRangeHood
          ? isRightReturn
            ? armXEnd - 0.04 - ledSpanW / 2
            : startX + 0.04 + ledSpanW / 2
          : cupCenterX;
        const cupLedStrip = new THREE.Mesh(
          new THREE.BoxGeometry(ledSpanW, 0.007, 0.012),
          materials.ledStripMaterial
        );
        cupLedStrip.position.set(ledSpanX, cupBottomY - 0.002, kitchenRearZ + cupD - 0.045);

        kGroup.add(cleatRail, cupBody, valanceTrim, cupLedStrip);

        if (hasRangeHood) {
          const hoodD = 0.38;
          const hoodH = 0.032;
          const hoodHousing = new THREE.Mesh(
            new THREE.BoxGeometry(hoodW, hoodH, hoodD),
            stainlessMat
          );
          hoodHousing.position.set(ovenBayX, cupBottomY - hoodH / 2, kitchenRearZ + hoodD / 2);
          hoodHousing.castShadow = true;

          const hoodFilter = new THREE.Mesh(
            new THREE.BoxGeometry(hoodW - 0.08, 0.004, hoodD - 0.08),
            gunmetalSinkMat
          );
          hoodFilter.position.set(ovenBayX, cupBottomY - hoodH - 0.001, kitchenRearZ + hoodD / 2);

          const hoodLed = new THREE.Mesh(
            new THREE.BoxGeometry(0.10, 0.005, 0.006),
            materials.ledStripMaterial
          );
          hoodLed.position.set(ovenBayX, cupBottomY - hoodH / 2, kitchenRearZ + hoodD + 0.002);
          kGroup.add(hoodHousing, hoodFilter, hoodLed);
        }

        // Multi-bay flush architectural cupboard doors + edge pulls
        const cupDoorCount = cupW >= 2.0 ? 4 : cupW >= 1.35 ? 3 : 2;
        const cupDoorGap = 0.007;
        const cupBayW = (cupW - cupDoorGap * (cupDoorCount + 1)) / cupDoorCount;
        const cupDoorZ = kitchenRearZ + cupD + frontThick / 2 + 0.002;
        for (let ci = 0; ci < cupDoorCount; ci++) {
          const cx = startX + cupDoorGap + cupBayW / 2 + ci * (cupBayW + cupDoorGap);
          const cupDoor = new THREE.Mesh(
            new THREE.BoxGeometry(cupBayW, cupH - 0.012, frontThick),
            materials.cabinetMaterial
          );
          cupDoor.position.set(cx, cupCenterY, cupDoorZ);
          cupDoor.castShadow = true;
          cupDoor.receiveShadow = true;

          // Subtle recessed outer bevel reveal stripe around upper door front
          const cupPull = new THREE.Mesh(
            new THREE.BoxGeometry(0.012, 0.14, 0.018),
            handleMat
          );
          const pullSideX = ci % 2 === 0 ? cx + cupBayW / 2 - 0.026 : cx - cupBayW / 2 + 0.026;
          cupPull.position.set(pullSideX, cupBottomY + 0.12, cupDoorZ + frontThick / 2 + 0.009);
          kGroup.add(cupDoor, cupPull);
        }
      }

      target.add(kGroup);
    };

    if (modelSeries === 'expandable') {
      // =====================================================================
      // ARCHITECTURAL INTERIOR FITOUT: DOUBLE-WING EXPANDABLE HOUSE
      // Metric Coordinates & Catalog Specification (Wanhai 20FT/30FT/40FT)
      // Core Width: 2.2m (X: [-1.1m, +1.1m])
      // Total Width: 5.9m (20FT) or 6.4m (30FT/40FT)
      // Left Wing: [-expandableWidth/2, -1.1m] (Kitchenette & Bedroom 2)
      // Right Wing: [+1.1m, +expandableWidth/2] (Master Bedroom Suite)
      // Central Core: [ -1.1m, +1.1m ] (Living Lounge, Dining, & Central Bath Pod)
      // =====================================================================
      const intWallT = 0.075;
      const zRear = -houseDepth / 2 + wallThickness;
      const zFront = houseDepth / 2 - wallThickness;
      const leftWallX = -expandableWidth / 2 + wallThickness;
      const rightWallX = expandableWidth / 2 - wallThickness;
      const leftWingCenterX = -(coreWidth / 2 + wingWidth / 2);
      const rightWingCenterX = coreWidth / 2 + wingWidth / 2;

      // ---------------------------------------------------------------------
      // FLOOR PLAN SPECIFICATION: DYNAMIC LAYOUT GENERATION
      // Authentic Factory Options: 2-Bed Standard, 3-Bed Split, 3-Bed Lounge,
      // 1-Bed Grand Dining, 1-Bed Studio Suite, and 4-Bed Quad Suite
      // ---------------------------------------------------------------------
      const activeFloorPlan: FloorPlanId = (state.floorPlan as FloorPlanId) || '2-bed-1-bath';

      // Reusable Helper: Partition Wall with Optional Doorway
      const addWallSegment = (
        target: THREE.Group,
        x: number,
        y: number,
        z: number,
        w: number,
        h: number,
        d: number
      ) => {
        const wall = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), materials.bambooCharcoalWallMaterial);
        wall.position.set(x, y, z);
        wall.castShadow = true;
        target.add(wall);
        return wall;
      };

      const addDoorOpening = (
        target: THREE.Group,
        doorX: number,
        doorZ: number,
        doorW = 0.82,
        doorH = 2.10,
        isAlongZ = true,
        addDoorLeaf = true
      ) => {
        const roomStyle = state.interiorDoor || 'room-solid-flush-oak';
        const headerH = height - doorH;
        const isFrameless = roomStyle === 'room-invisible-flush-wall';
        const isBarn = roomStyle === 'room-barn-sliding-black';
        const isPocket = roomStyle === 'room-pocket-sliding-oak';
        const isGlassLoft = roomStyle === 'room-glass-inlay-loft';

        const frameMat = isFrameless
          ? materials.bambooCharcoalWallMaterial
          : new THREE.MeshStandardMaterial({
              color: roomStyle === 'room-modern-grooved-white' ? 0xe2e8f0 : 0x18181b,
              roughness: 0.45,
              metalness: 0.25,
            });

        const getRoomDoorMaterial = () => {
          switch (roomStyle) {
            case 'room-modern-grooved-white':
              return new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35, metalness: 0.05 });
            case 'room-matte-black-shaker':
              return new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.5, metalness: 0.15 });
            case 'room-walnut-vertical-slat':
              return new THREE.MeshStandardMaterial({ color: 0x5c3c24, roughness: 0.45, metalness: 0.08 });
            case 'room-steel-wood-armored':
              return new THREE.MeshStandardMaterial({ color: 0x7c5338, roughness: 0.4, metalness: 0.25 });
            case 'room-glass-inlay-loft':
              return new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.45 });
            case 'room-barn-sliding-black':
              return new THREE.MeshStandardMaterial({ color: 0x92623a, roughness: 0.5, metalness: 0.08 });
            case 'room-pocket-sliding-oak':
              return new THREE.MeshStandardMaterial({ color: 0xb08960, roughness: 0.45, metalness: 0.05 });
            case 'room-invisible-flush-wall':
              return materials.bambooCharcoalWallMaterial;
            case 'room-solid-hardwood-teak':
              return new THREE.MeshStandardMaterial({ color: 0x6b4226, roughness: 0.38, metalness: 0.08 });
            case 'room-solid-flush-oak':
            default:
              return materials.woodDeckMaterial || materials.cabinetMaterial;
          }
        };

        const leafMat = getRoomDoorMaterial();
        const darkHandleMat =
          roomStyle === 'room-walnut-vertical-slat' || roomStyle === 'room-solid-hardwood-teak'
            ? materials.brassHandleMaterial || materials.metalTrimMaterial
            : new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.35, metalness: 0.7 });

        if (isAlongZ) {
          const header = new THREE.Mesh(new THREE.BoxGeometry(intWallT, headerH, doorW), materials.bambooCharcoalWallMaterial);
          header.position.set(doorX, 0.15 + doorH + headerH / 2, doorZ);
          target.add(header);

          if (!isFrameless) {
            const f1 = new THREE.Mesh(new THREE.BoxGeometry(intWallT + 0.02, doorH, 0.045), frameMat);
            f1.position.set(doorX, 0.15 + doorH / 2, doorZ - doorW / 2);
            const f2 = new THREE.Mesh(new THREE.BoxGeometry(intWallT + 0.02, doorH, 0.045), frameMat);
            f2.position.set(doorX, 0.15 + doorH / 2, doorZ + doorW / 2);
            target.add(f1, f2);
          }

          if (addDoorLeaf) {
            const doorThick = 0.036;
            const swingDir = doorX > 0 ? 1 : -1;

            if (isBarn || isPocket) {
              // Sliding leaf (either outside track or half-retracted pocket)
              const offsetSide = isBarn ? swingDir * (intWallT / 2 + 0.032) : 0;
              if (isBarn) {
                const rail = new THREE.Mesh(
                  new THREE.BoxGeometry(0.022, 0.04, doorW * 1.9),
                  new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.35, metalness: 0.75 })
                );
                rail.position.set(doorX + offsetSide, 0.15 + doorH + 0.07, doorZ + doorW * 0.32);
                target.add(rail);
              }
              const leafZ = doorZ + doorW * (isPocket ? 0.56 : 0.44);
              const doorLeaf = new THREE.Mesh(
                new THREE.BoxGeometry(doorThick, doorH - 0.03, doorW - 0.02),
                leafMat
              );
              doorLeaf.position.set(doorX + offsetSide, 0.15 + (doorH - 0.03) / 2, leafZ);
              target.add(doorLeaf);

              const pullBar = new THREE.Mesh(
                new THREE.BoxGeometry(0.015, 0.24, 0.025),
                darkHandleMat
              );
              pullBar.position.set(
                doorLeaf.position.x + swingDir * 0.024,
                0.15 + 1.05,
                leafZ - doorW * 0.32
              );
              target.add(pullBar);
            } else {
              const doorGroup = new THREE.Group();
              const leafLength = doorW - 0.02;
              const leafHeight = doorH - 0.03;
              doorGroup.position.set(doorX, 0.15 + leafHeight / 2, doorZ - doorW / 2 + 0.01);
              doorGroup.rotation.y = swingDir * -0.78;

              if (isGlassLoft) {
                // Perimeter black frame + frosted tempered glass panel
                const stileMat = frameMat;
                const sTop = new THREE.Mesh(new THREE.BoxGeometry(doorThick, 0.06, leafLength), stileMat);
                sTop.position.set(0, leafHeight / 2 - 0.03, leafLength / 2);
                const sBot = new THREE.Mesh(new THREE.BoxGeometry(doorThick, 0.08, leafLength), stileMat);
                sBot.position.set(0, -leafHeight / 2 + 0.04, leafLength / 2);
                const sL = new THREE.Mesh(new THREE.BoxGeometry(doorThick, leafHeight, 0.055), stileMat);
                sL.position.set(0, 0, 0.028);
                const sR = new THREE.Mesh(new THREE.BoxGeometry(doorThick, leafHeight, 0.055), stileMat);
                sR.position.set(0, 0, leafLength - 0.028);
                const frostedPane = new THREE.Mesh(
                  new THREE.BoxGeometry(0.012, leafHeight - 0.14, leafLength - 0.11),
                  new THREE.MeshPhysicalMaterial({
                    color: 0xe2e8f0,
                    roughness: 0.42,
                    metalness: 0.05,
                    clearcoat: 0.65,
                    transparent: true,
                    opacity: 0.68,
                  })
                );
                frostedPane.position.set(0, -0.01, leafLength / 2);
                doorGroup.add(sTop, sBot, sL, sR, frostedPane);
              } else {
                const doorLeaf = new THREE.Mesh(
                  new THREE.BoxGeometry(doorThick, leafHeight, leafLength),
                  leafMat
                );
                doorLeaf.position.set(0, 0, leafLength / 2);
                doorLeaf.castShadow = true;
                doorGroup.add(doorLeaf);

                if (roomStyle === 'room-modern-grooved-white') {
                  [-0.48, -0.16, 0.16, 0.48].forEach((gy) => {
                    const g = new THREE.Mesh(
                      new THREE.BoxGeometry(doorThick + 0.004, 0.012, leafLength - 0.1),
                      new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.5 })
                    );
                    g.position.set(0, gy, leafLength / 2);
                    doorGroup.add(g);
                  });
                } else if (roomStyle === 'room-matte-black-shaker') {
                  [-0.55, 0, 0.55].forEach((py) => {
                    const panel = new THREE.Mesh(
                      new THREE.BoxGeometry(doorThick + 0.005, 0.42, leafLength - 0.18),
                      new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.55 })
                    );
                    panel.position.set(0, py, leafLength / 2);
                    doorGroup.add(panel);
                  });
                } else if (roomStyle === 'room-walnut-vertical-slat') {
                  const brassLine = new THREE.Mesh(
                    new THREE.BoxGeometry(doorThick + 0.005, leafHeight - 0.08, 0.014),
                    materials.brassHandleMaterial || materials.metalTrimMaterial
                  );
                  brassLine.position.set(0, 0, leafLength - 0.14);
                  doorGroup.add(brassLine);
                }
              }

              const handle = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.022, 0.11), darkHandleMat);
              handle.position.set(0, -leafHeight / 2 + 1.0, leafLength - 0.1);
              doorGroup.add(handle);
              target.add(doorGroup);
            }
          }
        } else {
          // Door along Z axis (wall runs along X)
          const header = new THREE.Mesh(new THREE.BoxGeometry(doorW, headerH, intWallT), materials.bambooCharcoalWallMaterial);
          header.position.set(doorX, 0.15 + doorH + headerH / 2, doorZ);
          target.add(header);

          if (!isFrameless) {
            const f1 = new THREE.Mesh(new THREE.BoxGeometry(0.045, doorH, intWallT + 0.02), frameMat);
            f1.position.set(doorX - doorW / 2, 0.15 + doorH / 2, doorZ);
            const f2 = new THREE.Mesh(new THREE.BoxGeometry(0.045, doorH, intWallT + 0.02), frameMat);
            f2.position.set(doorX + doorW / 2, 0.15 + doorH / 2, doorZ);
            target.add(f1, f2);
          }

          if (addDoorLeaf) {
            const doorThick = 0.036;
            const doorLeaf = new THREE.Mesh(
              new THREE.BoxGeometry(doorW - 0.02, doorH - 0.03, doorThick),
              leafMat
            );
            doorLeaf.rotation.y = 0.78;
            doorLeaf.position.set(doorX - doorW / 4, 0.15 + (doorH - 0.03) / 2, doorZ + 0.25);
            target.add(doorLeaf);
          }
        }
      };

      // Reusable Helper: Bedroom Suite (Bed, Mattress, Duvet, Pillows, Nightstands, Lamps, Wardrobes)
      const buildBedSuite = (
        target: THREE.Group,
        opts: {
          x: number;
          z: number;
          headZ?: number;
          bedW?: number;
          bedL?: number;
          dirZ?: number; // 1 = headboard facing rear (at min Z), -1 = headboard facing front (at max Z)
          hasNightstands?: boolean;
          hasWardrobe?: boolean;
          wardrobeX?: number;
          wardrobeZ?: number;
          wardrobeW?: number;
          wardrobeD?: number;
          isWardrobeAlongZ?: boolean;
        }
      ) => {
        const bedGroup = new THREE.Group();
        const bW = opts.bedW || 1.25;
        const bL = opts.bedL || 1.85;
        const dir = opts.dirZ || 1;
        const headZ = opts.headZ !== undefined ? opts.headZ : opts.z - (dir * bL) / 2;
        const centerZ = opts.headZ !== undefined ? headZ + (dir * bL) / 2 : opts.z;

        // Architectural Bed Suite is ONLY rendered if the user adds it via the Add-on Manager:
        if (Boolean(state.hasLuxuryBedSuite)) {
          // Padded Headboard
          const hbH = 1.05;
          const headboard = new THREE.Mesh(new THREE.BoxGeometry(bW + 0.08, hbH, 0.08), materials.sofaBoucleMaterial);
          headboard.position.set(opts.x, 0.15 + hbH / 2, headZ);
          headboard.castShadow = true;
          bedGroup.add(headboard);

          // Bed frame plinth & platform
          const frameH = 0.22;
          const bedFrame = new THREE.Mesh(new THREE.BoxGeometry(bW, frameH, bL), materials.sofaWoodFrameMaterial);
          bedFrame.position.set(opts.x, 0.15 + frameH / 2, centerZ);
          bedFrame.castShadow = true;
          bedGroup.add(bedFrame);

          // Mattress with pillow-top feel
          const matH = 0.22;
          const mattress = new THREE.Mesh(new THREE.BoxGeometry(bW - 0.04, matH, bL - 0.04), materials.bedLinenMaterial);
          mattress.position.set(opts.x, 0.15 + frameH + matH / 2, centerZ);
          bedGroup.add(mattress);

          // Layered Duvet / Comforter
          const duvetL = bL * 0.64;
          const duvetZ = centerZ + dir * ((bL - duvetL) / 4);
          const duvet = new THREE.Mesh(new THREE.BoxGeometry(bW - 0.02, 0.12, duvetL), materials.bedDuvetMaterial);
          duvet.position.set(opts.x, 0.15 + frameH + matH + 0.06, duvetZ);
          bedGroup.add(duvet);

          // Bed runner accent throw blanket at foot of bed
          const runnerL = 0.38;
          const runnerZ = centerZ + dir * (bL / 2 - runnerL / 2 - 0.06);
          const runner = new THREE.Mesh(new THREE.BoxGeometry(bW + 0.02, 0.015, runnerL), materials.bedAccentThrowMaterial || materials.sofaBoucleMaterial);
          runner.position.set(opts.x, 0.15 + frameH + matH + 0.125, runnerZ);
          bedGroup.add(runner);

          // Pillows (4 pillows: 2 back upright, 2 front angled)
          const pillowZ = headZ + dir * 0.24;
          [-bW * 0.24, bW * 0.24].forEach((px) => {
            const pillowBack = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.12, 0.30), materials.bedLinenMaterial);
            pillowBack.position.set(opts.x + px, 0.15 + frameH + matH + 0.06, pillowZ);
            const pillowFront = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.10, 0.26), materials.bedAccentThrowMaterial || materials.bedLinenMaterial);
            pillowFront.position.set(opts.x + px, 0.15 + frameH + matH + 0.08, pillowZ + dir * 0.14);
            bedGroup.add(pillowBack, pillowFront);
          });

          // Bedside Nightstands & Warm Ambient Table Lamps (Proportionally fitted with zero wall clipping)
          if (opts.hasNightstands !== false) {
            const standW = 0.20;
            const standH = 0.38;
            const standD = 0.28;
            [-bW / 2 - standW / 2 - 0.02, bW / 2 + standW / 2 + 0.02].forEach((nx) => {
              const stand = new THREE.Mesh(new THREE.BoxGeometry(standW, standH, standD), materials.nightstandWoodMaterial);
              stand.position.set(opts.x + nx, 0.15 + standH / 2, pillowZ);
              stand.castShadow = true;

              // Brass drawer knob
              const knob = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 8), materials.brassHandleMaterial || materials.metalTrimMaterial);
              knob.position.set(opts.x + nx, 0.15 + standH * 0.65, pillowZ + dir * (standD / 2 + 0.015));

              // Table Lamp: Ceramic base + Glowing shade
              const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.07, 12), materials.ceramicVesselMaterial || materials.metalTrimMaterial);
              lampBase.position.set(opts.x + nx, 0.15 + standH + 0.035, pillowZ);
              const lampShade = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.14, 16), materials.lampGlowMaterial);
              lampShade.position.set(opts.x + nx, 0.15 + standH + 0.13, pillowZ);

              bedGroup.add(stand, knob, lampBase, lampShade);
            });
          }
        }

        // Full-Height Wardrobe Closet with Panel Seams & Vertical Handles (Turnkey / Layout Furniture)
        const shouldRenderWardrobe = opts.hasWardrobe === true || (opts.hasWardrobe !== false && Boolean(state.hasWardrobe));
        if (shouldRenderWardrobe && opts.wardrobeX !== undefined && opts.wardrobeZ !== undefined) {
          const wH = 2.22;
          const wD = opts.wardrobeD || 0.52;
          const wW = opts.wardrobeW || 1.10;
          const isZ = opts.isWardrobeAlongZ !== false;

          const wardrobeBody = new THREE.Mesh(
            new THREE.BoxGeometry(isZ ? wD : wW, wH, isZ ? wW : wD),
            materials.cabinetMaterial
          );
          wardrobeBody.position.set(opts.wardrobeX, 0.15 + wH / 2, opts.wardrobeZ);
          wardrobeBody.castShadow = true;

          // Double door split groove
          const split = new THREE.Mesh(
            new THREE.BoxGeometry(isZ ? 0.01 : wW, wH - 0.1, isZ ? 0.01 : 0.01),
            materials.metalTrimMaterial
          );
          split.position.set(
            opts.wardrobeX + (isZ ? -wD / 2 - 0.005 : 0),
            0.15 + wH / 2,
            opts.wardrobeZ + (isZ ? 0 : -wD / 2 - 0.005)
          );

          // Vertical brushed metal bar handles
          const handle1 = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.28, 0.02), materials.brassHandleMaterial || materials.metalTrimMaterial);
          const handle2 = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.28, 0.02), materials.brassHandleMaterial || materials.metalTrimMaterial);
          if (isZ) {
            handle1.position.set(opts.wardrobeX - wD / 2 - 0.015, 0.15 + 1.15, opts.wardrobeZ - 0.04);
            handle2.position.set(opts.wardrobeX - wD / 2 - 0.015, 0.15 + 1.15, opts.wardrobeZ + 0.04);
          } else {
            handle1.position.set(opts.wardrobeX - 0.04, 0.15 + 1.15, opts.wardrobeZ + wD / 2 + 0.015);
            handle2.position.set(opts.wardrobeX + 0.04, 0.15 + 1.15, opts.wardrobeZ + wD / 2 + 0.015);
          }

          bedGroup.add(wardrobeBody, split, handle1, handle2);
        }

        target.add(bedGroup);
      };

      // Reusable Helper: Single Integrated "L"-Shaped Kitchenette Module
      // Engineered as ONLY ONE continuous, seamless L-shaped kitchenette unit for 20ft, 30ft, and 40ft models:
      // - Single integrated base carcass & quartz waterfall countertop forming an authentic 'L' in the rear-left corner
      // - Rear run: spans along rear wall with undermount double sink & designer gooseneck faucet centered directly under the rear window
      // - Left return run: extends along left wall with 2-burner ceramic induction cooktop with glowing amber/red burner rings
      // - Strict Open Architecture: ZERO separate cabinets next to it, ZERO overhead wall cabinets, and ZERO heat extractor
      // - 100% unobstructed daylight and views through both windows
      // - Exactly ONE L-shaped kitchenette in the entire residence for 20ft, 30ft, and 40ft
      const buildKitchen = (target: THREE.Group, _kX?: number, _kZ?: number, _kLen = 1.85, _hasFridge = false) => {
        if (state.hasKitchenetteModule === false) return;
        const startX = leftWallX + 0.03;
        const kitchenRearZ = zRear + 0.03;
        const armXEnd = -coreWidth / 2 - 0.025;
        const targetArmZ = is40ft ? 1.52 : is30ft ? 1.46 : is10ft ? 1.12 : 1.38;
        buildDetailedLShapedKitchen(target, {
          startX,
          armXEnd,
          kitchenRearZ,
          armZ: Math.max(0.96, targetArmZ),
          kD: 0.58,
          kH: 0.90,
          sinkAlignX: -expandableWidth / 3,
          returnSide: 'right',
          hasRearWindow: false,
          hasReturnWallBacksplash: true,
          rearLowUpstandOnly: true,
        });
      };

      // Reusable Helper: Designer Living Room Lounge (Configurable Facing: East, South, etc.)
      const buildLiving = (
        target: THREE.Group,
        opts: {
          sX: number;
          sZ: number;
          sW?: number;
          facing?: 'east' | 'south'; // 'east' = sofa against left wall facing center; 'south' = sofa facing front
          tvOnWall?: boolean;
          tvWallX?: number;
          tvWallZ?: number;
          mediaWallLength?: number;
          hasExistingWall?: boolean;
        }
      ) => {
        const lGroup = new THREE.Group();
        const sW = opts.sW || 1.95;
        const sD = 0.84;
        const isFacingEast = opts.facing === 'east';

        if (isFacingEast) {
          // =================================================================
          // 1. SOFA: SCANDINAVIAN / ITALIAN LUXURY MODULAR SOFA (Facing East)
          // Only rendered if user adds Designer Living Room Sofa Suite via Add-on Manager
          // =================================================================
          if (Boolean(state.hasLivingSofa)) {
            // Sofa rests against the LEFT exterior wall (X = leftWallX), facing EAST (+X)
            const sofaX = leftWallX + sD / 2 + 0.08;
            const sofaZ = opts.sZ;
            const armW = 0.16;
            const usableSeatW = sW - armW * 2;
            const numCushions = sW >= 2.0 ? 3 : 2;
            const cushionW = (usableSeatW - 0.03 * (numCushions - 1)) / numCushions;

          // A. Architectural Tapered Metal Legs & Recessed Walnut Plinth
          const legH = 0.08;
          const plinthH = 0.05;
          const plinthD = sD - 0.08;
          const plinthW = sW - 0.08;

          // Solid American walnut plinth base
          const plinth = new THREE.Mesh(
            new THREE.BoxGeometry(plinthD, plinthH, plinthW),
            materials.sofaWoodFrameMaterial || materials.cabinetWoodNicheMaterial
          );
          plinth.position.set(sofaX, 0.15 + legH + plinthH / 2, sofaZ);
          plinth.castShadow = true;
          lGroup.add(plinth);

          // 4 Tapered brushed brass / matte black furniture legs at 4 corners
          const legOffsetsX = [-plinthD / 2 + 0.05, plinthD / 2 - 0.05];
          const legOffsetsZ = [-plinthW / 2 + 0.06, plinthW / 2 - 0.06];
          legOffsetsX.forEach((lx) => {
            legOffsetsZ.forEach((lz) => {
              const leg = new THREE.Mesh(
                new THREE.CylinderGeometry(0.016, 0.010, legH, 12),
                materials.brassHandleMaterial || materials.metalTrimMaterial
              );
              leg.position.set(sofaX + lx, 0.15 + legH / 2, sofaZ + lz);
              leg.castShadow = true;
              lGroup.add(leg);
            });
          });

          // B. Deep Upholstered Sprung Base Chassis
          const baseH = 0.22;
          const baseY = 0.15 + legH + plinthH + baseH / 2;
          const sofaBase = new THREE.Mesh(
            new THREE.BoxGeometry(sD, baseH, sW),
            materials.sofaBoucleMaterial
          );
          sofaBase.position.set(sofaX, baseY, sofaZ);
          sofaBase.castShadow = true;

          // Subtle tailored piping welt along base edge
          const welt = new THREE.Mesh(
            new THREE.BoxGeometry(sD + 0.01, 0.012, sW + 0.01),
            materials.sofaBoucleMaterial
          );
          welt.position.set(sofaX, baseY + baseH / 2, sofaZ);
          lGroup.add(sofaBase, welt);

          // C. Segmented Plush Feather-Down Seat Cushions
          const seatCushionH = 0.14;
          const seatCushionD = sD - 0.18;
          const seatCushionY = 0.15 + legH + plinthH + baseH + seatCushionH / 2;
          const seatCenterX = sofaX + 0.07;

          for (let i = 0; i < numCushions; i++) {
            const cz = sofaZ - usableSeatW / 2 + cushionW / 2 + i * (cushionW + 0.03);
            const cushion = new THREE.Mesh(
              new THREE.BoxGeometry(seatCushionD, seatCushionH, cushionW),
              materials.sofaBoucleMaterial
            );
            cushion.position.set(seatCenterX, seatCushionY, cz);
            cushion.castShadow = true;

            // Crowned pillow top layer
            const crown = new THREE.Mesh(
              new THREE.BoxGeometry(seatCushionD - 0.04, 0.025, cushionW - 0.04),
              materials.sofaBoucleMaterial
            );
            crown.position.set(seatCenterX, seatCushionY + seatCushionH / 2 + 0.01, cz);

            lGroup.add(cushion, crown);
          }

          // D. Sculpted Ergonomic Backrest Frame & Individual Back Cushions
          const backFrameH = 0.44;
          const backFrameD = 0.18;
          const backFrameX = sofaX - sD / 2 + backFrameD / 2;
          const backFrameY = 0.15 + legH + plinthH + baseH + backFrameH / 2;

          const backFrame = new THREE.Mesh(
            new THREE.BoxGeometry(backFrameD, backFrameH, sW),
            materials.sofaBoucleMaterial
          );
          backFrame.position.set(backFrameX, backFrameY, sofaZ);
          backFrame.castShadow = true;
          lGroup.add(backFrame);

          // Individual plush back pillows tilted slightly back (~7 deg) for ergonomic comfort
          const backCushionH = 0.40;
          const backCushionD = 0.14;
          const backCushionY = seatCushionY + seatCushionH / 2 + backCushionH / 2 - 0.02;
          const backCushionX = backFrameX + backFrameD / 2 + 0.04;

          for (let i = 0; i < numCushions; i++) {
            const cz = sofaZ - usableSeatW / 2 + cushionW / 2 + i * (cushionW + 0.03);
            const bCushion = new THREE.Mesh(
              new THREE.BoxGeometry(backCushionD, backCushionH, cushionW - 0.02),
              materials.sofaBoucleMaterial
            );
            bCushion.position.set(backCushionX, backCushionY, cz);
            bCushion.rotation.z = 0.12; // Reclined comfortably back against frame
            bCushion.castShadow = true;

            // Horizontal tufting detail groove
            const tuft = new THREE.Mesh(
              new THREE.BoxGeometry(0.01, 0.012, cushionW - 0.08),
              materials.chassisMaterial
            );
            tuft.position.set(backCushionX + backCushionD / 2 - 0.01, backCushionY, cz);
            tuft.rotation.z = 0.12;

            lGroup.add(bCushion, tuft);
          }

          // E. Wide Sculpted Track Armrests on Both Ends
          const armH = 0.28;
          const armY = 0.15 + legH + plinthH + baseH + armH / 2;
          [-sW / 2 + armW / 2, sW / 2 - armW / 2].forEach((az) => {
            const arm = new THREE.Mesh(
              new THREE.BoxGeometry(sD, armH, armW),
              materials.sofaBoucleMaterial
            );
            arm.position.set(sofaX, armY, sofaZ + az);
            arm.castShadow = true;

            // Padded armrest top cap
            const armCap = new THREE.Mesh(
              new THREE.BoxGeometry(sD - 0.04, 0.025, armW - 0.02),
              materials.sofaBoucleMaterial
            );
            armCap.position.set(sofaX, armY + armH / 2 + 0.01, sofaZ + az);

            lGroup.add(arm, armCap);
          });

          // F. Designer Multi-Textured Accent Pillows
          // Pair of square textured bouclé pillows
          [-usableSeatW * 0.35, usableSeatW * 0.35].forEach((pz, idx) => {
            const pillow = new THREE.Mesh(
              new THREE.BoxGeometry(0.12, 0.32, 0.32),
              idx === 0 ? materials.sofaCushionAccent1 : materials.sofaCushionAccent2
            );
            pillow.position.set(backCushionX + 0.06, seatCushionY + 0.14, sofaZ + pz);
            pillow.rotation.y = idx === 0 ? 0.24 : -0.24;
            pillow.rotation.z = 0.15;
            pillow.castShadow = true;
            lGroup.add(pillow);
          });

          // Velvet / Terracotta Lumbar Throw Cushion tucked in center/corner
          const lumbarPillow = new THREE.Mesh(
            new THREE.BoxGeometry(0.10, 0.20, 0.36),
            materials.bedAccentThrowMaterial || materials.sofaCushionAccent2
          );
          lumbarPillow.position.set(backCushionX + 0.08, seatCushionY + 0.10, sofaZ - 0.12);
          lumbarPillow.rotation.y = 0.08;
          lumbarPillow.rotation.z = 0.12;
          lGroup.add(lumbarPillow);

          // G. Draped Cashmere / Wool Throw Blanket casually draped over front armrest
          const blanketArmZ = sofaZ + sW / 2 - armW / 2;
          const throwBlanket = new THREE.Mesh(
            new THREE.BoxGeometry(sD * 0.55, 0.015, armW + 0.08),
            materials.bedAccentThrowMaterial || materials.furnitureFabricMaterial
          );
          throwBlanket.position.set(sofaX + 0.06, armY + armH / 2 + 0.025, blanketArmZ);

          const blanketCascade = new THREE.Mesh(
            new THREE.BoxGeometry(0.015, 0.28, armW + 0.06),
            materials.bedAccentThrowMaterial || materials.furnitureFabricMaterial
          );
          blanketCascade.position.set(sofaX + sD * 0.28, armY + armH / 2 - 0.12, blanketArmZ);
          lGroup.add(throwBlanket, blanketCascade);

          // =================================================================
          // 2. COFFEE TABLE & AREA RUG
          // =================================================================
          const tableX = leftWingCenterX + 0.05;
          const tableZ = sofaZ;

          // High-pile luxury designer area rug centered under sofa and table (clamped strictly inside exterior walls)
          const rugThickness = 0.012; // 12mm true 3D pile depth
          const rugBaseY = 0.153; // Elevated 1mm above floor plane to ensure bottom face never touches floor
          const rugTopY = rugBaseY + rugThickness;
          const minRugX = Math.max(leftWallX + 0.02, sofaX - sD / 2 - 0.04);
          const maxRugX = Math.min(rightWallX - 0.02, tableX + 0.54);
          const rugW = Math.max(0.8, maxRugX - minRugX);
          const rugCenterX = (minRugX + maxRugX) / 2;
          const rawRugL = sW + 0.55;
          const minRugZ = Math.max(zRear + 0.02, sofaZ - rawRugL / 2);
          const maxRugZ = Math.min(zFront - 0.02, sofaZ + rawRugL / 2);
          const rugL = Math.max(0.8, maxRugZ - minRugZ);
          const rugCenterZ = (minRugZ + maxRugZ) / 2;
          const rug = new THREE.Mesh(
            new THREE.BoxGeometry(rugW, rugThickness, rugL),
            materials.rugMaterial || materials.furnitureFabricMaterial
          );
          rug.position.set(rugCenterX, rugBaseY + rugThickness / 2, rugCenterZ);
          rug.receiveShadow = true;
          rug.castShadow = true;
          lGroup.add(rug);

          // Travertine Stone Coffee Table with rounded chamfered profile resting cleanly on rug
          const tbl = new THREE.Mesh(
            new THREE.BoxGeometry(0.52, 0.32, 0.95),
            materials.travertineTableMaterial
          );
          tbl.position.set(tableX, rugTopY + 0.16, tableZ);
          tbl.castShadow = true;

          // Wood serving tray with artisan ceramic vase & books
          const tray = new THREE.Mesh(
            new THREE.BoxGeometry(0.26, 0.02, 0.38),
            materials.sofaWoodFrameMaterial
          );
          tray.position.set(tableX, rugTopY + 0.32 + 0.01, tableZ - 0.12);

          const vase = new THREE.Mesh(
            new THREE.CylinderGeometry(0.045, 0.06, 0.14, 16),
            materials.ceramicVesselMaterial
          );
          vase.position.set(tableX, rugTopY + 0.32 + 0.09, tableZ - 0.12);

          const book1 = new THREE.Mesh(
            new THREE.BoxGeometry(0.18, 0.02, 0.24),
            materials.chassisMaterial
          );
          book1.position.set(tableX + 0.02, rugTopY + 0.32 + 0.01, tableZ + 0.18);
          const book2 = new THREE.Mesh(
            new THREE.BoxGeometry(0.16, 0.018, 0.22),
            materials.sofaCushionAccent1
          );
          book2.position.set(tableX + 0.02, rugTopY + 0.32 + 0.03, tableZ + 0.18);
          book2.rotation.y = 0.15;

          lGroup.add(tbl, tray, vase, book1, book2);

          // Modern Architectural Floor Lamp next to the sofa corner
          const lampX = sofaX - sD / 2 + 0.12;
          const lampZ = sofaZ - sW / 2 - 0.24;
          const lampBase = new THREE.Mesh(
            new THREE.CylinderGeometry(0.14, 0.14, 0.025, 16),
            materials.countertopMaterial || materials.metalTrimMaterial
          );
          lampBase.position.set(lampX, rugTopY + 0.0125, lampZ);

          const lampStem = new THREE.Mesh(
            new THREE.CylinderGeometry(0.010, 0.010, 1.45, 12),
            materials.brassHandleMaterial || materials.metalTrimMaterial
          );
          lampStem.position.set(lampX, rugTopY + 1.45 / 2, lampZ);

          const lampShade = new THREE.Mesh(
            new THREE.CylinderGeometry(0.14, 0.18, 0.26, 16),
            materials.candleGlowMaterial || materials.bedLinenMaterial
          );
          lampShade.position.set(lampX, rugTopY + 1.38, lampZ);

          const lampBulb = new THREE.Mesh(
            new THREE.SphereGeometry(0.04, 12, 12),
            materials.candleGlowMaterial
          );
          lampBulb.position.set(lampX, rugTopY + 1.35, lampZ);

          lGroup.add(lampBase, lampStem, lampShade, lampBulb);
        }

          // =================================================================
          // 3. ARCHITECTURAL FEATURE MEDIA WALL & WALL-MOUNTED 65" 4K OLED TV
          // Optional Add-on: Only rendered if selected in Add-ons section
          // =================================================================
          if (opts.tvOnWall !== false && Boolean(state.hasTvConsole)) {
            // Wall position along central corridor spine:
            // Right side of walkway is at X = coreWidth / 2 (+1.10m), facing West (-X) into walkway & living room
            const tvWallX = opts.tvWallX !== undefined ? opts.tvWallX : coreWidth / 2;
            let tvZ = opts.tvWallZ !== undefined ? opts.tvWallZ : opts.sZ;

            // In 40ft flagship expandable (depth 11.8m), ensure TV media console never obstructs or covers any room door:
            // - Front bedroom door (Bay 3) is at Z = 2.55m (ends at 2.96m + casing = 3.00m); safe console placement is Z = 4.20m (clearance > 35cm).
            // - Middle bedroom door (Bay 2) is at Z = -0.50m (ends at -0.09m + casing = -0.05m); safe console placement is Z = 0.96m (clearance > 20cm).
            if (is40ft && tvWallX > 0) {
              if (tvZ >= 2.0 && tvZ <= 3.8) {
                tvZ = 4.20;
              } else if (tvZ >= -0.8 && tvZ <= 0.6) {
                tvZ = 0.96;
              }
            }

            const mediaWallLength = opts.mediaWallLength || 1.70;
            const mediaWallH = 2.30;
            const isRightWall = tvWallX > 0;
            const hasExistingWall = opts.hasExistingWall !== undefined ? opts.hasExistingWall : isRightWall;

            // A. Structural Solid Media Partition Wall (only if not already an existing corridor wall)
            if (!hasExistingWall) {
              const mediaWall = new THREE.Mesh(
                new THREE.BoxGeometry(intWallT, mediaWallH, mediaWallLength),
                materials.bambooCharcoalWallMaterial
              );
              mediaWall.position.set(tvWallX + intWallT / 2, 0.15 + mediaWallH / 2, tvZ);
              mediaWall.castShadow = true;
              lGroup.add(mediaWall);
            }

            // B. Decorative Acoustic Wood Slat Feature Accent Panel
            // Mounted on living room / walkway side of wall (facing -X)
            const panelW = mediaWallLength - 0.10;
            const panelH = mediaWallH - 0.12;
            const panelX = isRightWall ? tvWallX - intWallT / 2 - 0.005 : tvWallX - 0.008;

            // Dark acoustic felt backer
            const acousticFelt = new THREE.Mesh(
              new THREE.BoxGeometry(0.008, panelH, panelW),
              materials.chassisMaterial
            );
            acousticFelt.position.set(panelX, 0.15 + panelH / 2 + 0.06, tvZ);
            lGroup.add(acousticFelt);

            // Floor-to-ceiling vertical fluted timber slats
            const numSlats = 16;
            const slatSpacing = panelW / (numSlats + 1);
            for (let s = 1; s <= numSlats; s++) {
              const slatZ = tvZ - panelW / 2 + s * slatSpacing;
              const slat = new THREE.Mesh(
                new THREE.BoxGeometry(0.015, panelH, 0.035),
                materials.cabinetWoodNicheMaterial || materials.sofaWoodFrameMaterial
              );
              slat.position.set(panelX - 0.01, 0.15 + panelH / 2 + 0.06, slatZ);
              lGroup.add(slat);
            }

            // Warm Ambient Perimeter LED Back-Glow washing the acoustic slats
            const ledTop = new THREE.Mesh(
              new THREE.BoxGeometry(0.01, 0.015, panelW),
              materials.ledStripMaterial
            );
            ledTop.position.set(panelX - 0.02, 0.15 + panelH + 0.05, tvZ);
            lGroup.add(ledTop);

            // C. Wall-Mounted 65" 4K OLED Smart TV
            const tvScreenW = 1.45;
            const tvScreenH = 0.82;
            const tvY = 0.15 + 1.28;
            const tvScreenX = panelX - 0.035;

            // Heavy-duty slim wall-mount bracket attached to the wall
            const wallBracket = new THREE.Mesh(
              new THREE.BoxGeometry(0.035, 0.40, 0.50),
              materials.chassisMaterial
            );
            wallBracket.position.set(panelX - 0.018, tvY, tvZ);

            // Ultra-slim OLED TV metal chassis & frame
            const tvChassis = new THREE.Mesh(
              new THREE.BoxGeometry(0.025, tvScreenH, tvScreenW),
              materials.chassisMaterial
            );
            tvChassis.position.set(tvScreenX, tvY, tvZ);
            tvChassis.castShadow = true;

            // Glossy black 4K display face with cinematic reflection
            const tvGlass = new THREE.Mesh(
              new THREE.BoxGeometry(0.005, tvScreenH - 0.03, tvScreenW - 0.03),
              materials.applianceGlassMaterial
            );
            tvGlass.position.set(tvScreenX - 0.013, tvY, tvZ);

            // Subtle Ambilight glow behind TV casting soft warm light onto wood slats
            const tvGlow = new THREE.Mesh(
              new THREE.BoxGeometry(0.008, tvScreenH + 0.04, tvScreenW + 0.04),
              materials.ledStripMaterial
            );
            tvGlow.position.set(tvScreenX + 0.015, tvY, tvZ);

            // Metallic micro-bezel frame edge
            const tvBezel = new THREE.Mesh(
              new THREE.BoxGeometry(0.028, tvScreenH, 0.008),
              materials.metalTrimMaterial
            );
            tvBezel.position.set(tvScreenX, tvY, tvZ - tvScreenW / 2);
            const tvBezelR = new THREE.Mesh(
              new THREE.BoxGeometry(0.028, tvScreenH, 0.008),
              materials.metalTrimMaterial
            );
            tvBezelR.position.set(tvScreenX, tvY, tvZ + tvScreenW / 2);

            // D. Cinema Hi-Fi Soundbar Mounted directly under TV
            const soundbarW = 1.05;
            const soundbarH = 0.06;
            const soundbarD = 0.08;
            const soundbarY = tvY - tvScreenH / 2 - 0.08;
            const soundbar = new THREE.Mesh(
              new THREE.BoxGeometry(soundbarD, soundbarH, soundbarW),
              materials.chassisMaterial
            );
            soundbar.position.set(panelX - 0.04, soundbarY, tvZ);
            soundbar.castShadow = true;

            // Soundbar mesh grill & metallic end trim
            const soundbarTrim = new THREE.Mesh(
              new THREE.BoxGeometry(soundbarD + 0.005, 0.008, soundbarW),
              materials.metalTrimMaterial
            );
            soundbarTrim.position.set(panelX - 0.04, soundbarY + soundbarH / 2, tvZ);

            // E. Floating Fluted Oak Media Credenza Console
            const credenzaW = 1.60;
            const credenzaH = 0.28;
            const credenzaD = 0.30;
            const credenzaY = 0.15 + 0.42;
            const credenzaX = panelX - credenzaD / 2;

            const credenza = new THREE.Mesh(
              new THREE.BoxGeometry(credenzaD, credenzaH, credenzaW),
              materials.cabinetWoodNicheMaterial || materials.sofaWoodFrameMaterial
            );
            credenza.position.set(credenzaX, credenzaY, tvZ);
            credenza.castShadow = true;

            // Calacatta quartz top plate on media credenza
            const credenzaTop = new THREE.Mesh(
              new THREE.BoxGeometry(credenzaD + 0.02, 0.025, credenzaW + 0.02),
              materials.countertopMaterial || materials.chassisMaterial
            );
            credenzaTop.position.set(credenzaX, credenzaY + credenzaH / 2 + 0.0125, tvZ);

            // Dual tambour fluted drawer lines & brushed brass handles
            [-0.42, 0.42].forEach((cz) => {
              const handle = new THREE.Mesh(
                new THREE.BoxGeometry(0.018, 0.015, 0.18),
                materials.brassHandleMaterial || materials.metalTrimMaterial
              );
              handle.position.set(credenzaX - credenzaD / 2 - 0.01, credenzaY + 0.04, tvZ + cz);
              lGroup.add(handle);
            });

            // Styling decor on credenza top: sculptural ceramic bowl
            const bowl = new THREE.Mesh(
              new THREE.CylinderGeometry(0.09, 0.05, 0.04, 16),
              materials.ceramicVesselMaterial
            );
            bowl.position.set(credenzaX, credenzaY + credenzaH / 2 + 0.045, tvZ + 0.52);

            lGroup.add(
              wallBracket,
              tvChassis,
              tvGlass,
              tvGlow,
              tvBezel,
              tvBezelR,
              soundbar,
              soundbarTrim,
              credenza,
              credenzaTop,
              bowl
            );
          }
        } else {
          // =================================================================
          // SOUTH-FACING SOFA CONFIGURATION (With detailed cushions & plinth)
          // Only rendered if user adds Designer Living Room Sofa Suite via Add-on Manager
          // =================================================================
          if (Boolean(state.hasLivingSofa)) {
            const sX = opts.sX;
            const sZ = opts.sZ;
            const armW = 0.16;
            const usableSeatW = sW - armW * 2;
            const numCushions = sW >= 2.0 ? 3 : 2;
            const cushionW = (usableSeatW - 0.03 * (numCushions - 1)) / numCushions;

          // A. Walnut Plinth Base & Metal Legs
          const legH = 0.08;
          const plinthH = 0.05;
          const plinthW = sW - 0.08;
          const plinthD = sD - 0.08;

          const plinth = new THREE.Mesh(
            new THREE.BoxGeometry(plinthW, plinthH, plinthD),
            materials.sofaWoodFrameMaterial || materials.cabinetWoodNicheMaterial
          );
          plinth.position.set(sX, 0.15 + legH + plinthH / 2, sZ);
          plinth.castShadow = true;
          lGroup.add(plinth);

          [-plinthW / 2 + 0.06, plinthW / 2 - 0.06].forEach((lx) => {
            [-plinthD / 2 + 0.05, plinthD / 2 - 0.05].forEach((lz) => {
              const leg = new THREE.Mesh(
                new THREE.CylinderGeometry(0.016, 0.010, legH, 12),
                materials.brassHandleMaterial || materials.metalTrimMaterial
              );
              leg.position.set(sX + lx, 0.15 + legH / 2, sZ + lz);
              lGroup.add(leg);
            });
          });

          // B. Upholstered Base Chassis
          const baseH = 0.22;
          const baseY = 0.15 + legH + plinthH + baseH / 2;
          const sofaBase = new THREE.Mesh(
            new THREE.BoxGeometry(sW, baseH, sD),
            materials.sofaBoucleMaterial
          );
          sofaBase.position.set(sX, baseY, sZ);
          sofaBase.castShadow = true;
          lGroup.add(sofaBase);

          // C. Segmented Seat Cushions
          const seatCushionH = 0.14;
          const seatCushionD = sD - 0.18;
          const seatCushionY = 0.15 + legH + plinthH + baseH + seatCushionH / 2;
          const seatCenterZ = sZ + 0.07;

          for (let i = 0; i < numCushions; i++) {
            const cx = sX - usableSeatW / 2 + cushionW / 2 + i * (cushionW + 0.03);
            const cushion = new THREE.Mesh(
              new THREE.BoxGeometry(cushionW, seatCushionH, seatCushionD),
              materials.sofaBoucleMaterial
            );
            cushion.position.set(cx, seatCushionY, seatCenterZ);
            cushion.castShadow = true;
            lGroup.add(cushion);
          }

          // D. Backrest Frame & Reclined Back Cushions
          const backFrameH = 0.44;
          const backFrameD = 0.18;
          const backFrameZ = sZ - sD / 2 + backFrameD / 2;
          const backFrameY = 0.15 + legH + plinthH + baseH + backFrameH / 2;

          const backFrame = new THREE.Mesh(
            new THREE.BoxGeometry(sW, backFrameH, backFrameD),
            materials.sofaBoucleMaterial
          );
          backFrame.position.set(sX, backFrameY, backFrameZ);
          backFrame.castShadow = true;
          lGroup.add(backFrame);

          for (let i = 0; i < numCushions; i++) {
            const cx = sX - usableSeatW / 2 + cushionW / 2 + i * (cushionW + 0.03);
            const bCushion = new THREE.Mesh(
              new THREE.BoxGeometry(cushionW - 0.02, 0.40, 0.14),
              materials.sofaBoucleMaterial
            );
            bCushion.position.set(cx, seatCushionY + 0.18, backFrameZ + backFrameD / 2 + 0.04);
            bCushion.rotation.x = -0.12;
            bCushion.castShadow = true;
            lGroup.add(bCushion);
          }

          // E. Armrests
          const armH = 0.28;
          const armY = 0.15 + legH + plinthH + baseH + armH / 2;
          [-sW / 2 + armW / 2, sW / 2 - armW / 2].forEach((ax) => {
            const arm = new THREE.Mesh(
              new THREE.BoxGeometry(armW, armH, sD),
              materials.sofaBoucleMaterial
            );
            arm.position.set(sX + ax, armY, sZ);
            arm.castShadow = true;
            lGroup.add(arm);
          });

          // F. Accent Pillows & Draped Blanket
          [-usableSeatW * 0.35, usableSeatW * 0.35].forEach((px, idx) => {
            const pillow = new THREE.Mesh(
              new THREE.BoxGeometry(0.32, 0.32, 0.12),
              idx === 0 ? materials.sofaCushionAccent1 : materials.sofaCushionAccent2
            );
            pillow.position.set(sX + px, seatCushionY + 0.14, backFrameZ + 0.16);
            pillow.rotation.y = idx === 0 ? -0.24 : 0.24;
            pillow.rotation.x = -0.15;
            lGroup.add(pillow);
          });

          const blanketArmX = sX + sW / 2 - armW / 2;
          const throwBlanket = new THREE.Mesh(
            new THREE.BoxGeometry(armW + 0.08, 0.015, sD * 0.55),
            materials.bedAccentThrowMaterial || materials.furnitureFabricMaterial
          );
          throwBlanket.position.set(blanketArmX, armY + armH / 2 + 0.025, sZ + 0.06);
          lGroup.add(throwBlanket);

          // Table & Rug
          const rugThickness = 0.012;
          const rugBaseY = 0.153;
          const rugTopY = rugBaseY + rugThickness;
          const tbl = new THREE.Mesh(
            new THREE.BoxGeometry(sW * 0.55, 0.32, 0.48),
            materials.travertineTableMaterial
          );
          tbl.position.set(sX, rugTopY + 0.16, sZ + 0.65);
          tbl.castShadow = true;

          const southMinRugX = Math.max(leftWallX + 0.02, sX - (sW + 0.55) / 2);
          const southMaxRugX = Math.min(rightWallX - 0.02, sX + (sW + 0.55) / 2);
          const southMinRugZ = Math.max(zRear + 0.02, sZ + 0.35 - 1.75 / 2);
          const southMaxRugZ = Math.min(zFront - 0.02, sZ + 0.35 + 1.75 / 2);
          const rug = new THREE.Mesh(
            new THREE.BoxGeometry(
              Math.max(0.8, southMaxRugX - southMinRugX),
              rugThickness,
              Math.max(0.8, southMaxRugZ - southMinRugZ)
            ),
            materials.rugMaterial || materials.furnitureFabricMaterial
          );
          rug.position.set(
            (southMinRugX + southMaxRugX) / 2,
            rugBaseY + rugThickness / 2,
            (southMinRugZ + southMaxRugZ) / 2
          );
          rug.receiveShadow = true;
          rug.castShadow = true;

          lGroup.add(tbl, rug);
          }
        }

        target.add(lGroup);
      };

      // Reusable Helper: Dining Table with Ergonomic Padded Chairs & Table Runner
      const buildDining = (target: THREE.Group, tX: number, tZ: number, seats = 4) => {
        const dGroup = new THREE.Group();
        const is8 = seats === 8;
        const tW = is8 ? 1.75 : 1.15;
        const tD = is8 ? 0.95 : 0.72;
        const tH = 0.75;

        // Solid Wood Dining Table Top with chamfered edge
        const tableTop = new THREE.Mesh(new THREE.BoxGeometry(tW, 0.04, tD), materials.sofaWoodFrameMaterial);
        tableTop.position.set(tX, 0.15 + tH, tZ);
        tableTop.castShadow = true;

        // Table Legs
        [-tW / 2 + 0.06, tW / 2 - 0.06].forEach((lx) => {
          [-tD / 2 + 0.06, tD / 2 - 0.06].forEach((lz) => {
            const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.018, tH, 12), materials.sofaWoodFrameMaterial);
            leg.position.set(tX + lx, 0.15 + tH / 2, tZ + lz);
            dGroup.add(leg);
          });
        });

        // Fabric Table Runner for Banquet Dining
        if (is8) {
          const runner = new THREE.Mesh(new THREE.BoxGeometry(tW + 0.04, 0.005, 0.34), materials.bedAccentThrowMaterial || materials.sofaBoucleMaterial);
          runner.position.set(tX, 0.15 + tH + 0.022, tZ);
          dGroup.add(runner);
        }

        // Padded Dining Chairs (Seat + Backrest)
        const chairsPerSide = is8 ? 3 : 2;
        const spacing = tW / (chairsPerSide + 1);
        for (let i = 1; i <= chairsPerSide; i++) {
          const cX = tX - tW / 2 + i * spacing;
          // Front chair (+Z)
          const seatF = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.045, 0.36), materials.sofaBoucleMaterial);
          seatF.position.set(cX, 0.15 + 0.45, tZ + tD / 2 + 0.22);
          const backF = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.34, 0.03), materials.sofaBoucleMaterial);
          backF.position.set(cX, 0.15 + 0.64, tZ + tD / 2 + 0.38);

          // Rear chair (-Z)
          const seatR = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.045, 0.36), materials.sofaBoucleMaterial);
          seatR.position.set(cX, 0.15 + 0.45, tZ - tD / 2 - 0.22);
          const backR = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.34, 0.03), materials.sofaBoucleMaterial);
          backR.position.set(cX, 0.15 + 0.64, tZ - tD / 2 - 0.38);

          dGroup.add(seatF, backF, seatR, backR);
        }

        // End chairs for 8-person banquet
        if (is8) {
          [-tW / 2 - 0.22, tW / 2 + 0.22].forEach((endX, idx) => {
            const endSeat = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.045, 0.36), materials.sofaBoucleMaterial);
            endSeat.position.set(tX + endX, 0.15 + 0.45, tZ);
            const endBack = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.34, 0.36), materials.sofaBoucleMaterial);
            endBack.position.set(tX + endX + (idx === 0 ? -0.16 : 0.16), 0.15 + 0.64, tZ);
            dGroup.add(endSeat, endBack);
          });
        }

        dGroup.add(tableTop);
        target.add(dGroup);
      };

      // 1. Central Integrated Bathroom Pod (Plumbed in Central Spine in All 6 Plans)
      if (state.hasLuxuryBathPod) {
        const bathGroup = new THREE.Group();
        const bWidth = coreWidth; // 2.20m across X: perfectly flush with spine partition boundaries [-coreWidth / 2, +coreWidth / 2]
        const bDepth = is10ft ? 1.30 : 1.50; // 1.30m along Z for 10ft micro, 1.50m for 20ft/30ft/40ft
        const bHeight = 2.30;
        const bCenterZ = zRear + bDepth / 2;
        const floorSurfaceY = 0.15 + 0.025; // Top surface of bathroom floor slab (0.175m)
        const rearWallInnerZ = zRear + intWallT;
        const leftWallInnerX = -bWidth / 2 + intWallT;
        const rightWallInnerX = bWidth / 2 - intWallT;

        // ===================================================================
        // BATHROOM PROCEDURAL ARCHITECTURAL MATERIALS
        // ===================================================================
        const createBathTileMaterial = (isWetFeature = false) => {
          if (typeof document === 'undefined') return materials.countertopMaterial;
          const tex = getCachedModelBuilderTexture(isWetFeature ? 'bath-tile-wet' : 'bath-tile-floor', () => {
            const canvas = document.createElement('canvas');
            canvas.width = 256;
            canvas.height = 256;
            const ctx = canvas.getContext('2d');
            if (!ctx) return null;

            // Warm architectural honed porcelain / limestone base
            ctx.fillStyle = isWetFeature ? '#e5e9ef' : '#eff2f5';
            ctx.fillRect(0, 0, 256, 256);

            // Soft stone mineral clouding & speckles
            for (let i = 0; i < 420; i++) {
              const sx = (i * 53) % 256;
              const sy = (i * 97) % 256;
              ctx.fillStyle = i % 3 === 0 ? 'rgba(148, 163, 184, 0.12)' : 'rgba(255, 255, 255, 0.22)';
              ctx.fillRect(sx, sy, 4, 2);
            }

            // Subtle diagonal marble veining
            ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
            ctx.lineWidth = 1.4;
            for (let v = 0; v < 4; v++) {
              ctx.beginPath();
              ctx.moveTo(0, (v * 64 + 18) % 256);
              ctx.bezierCurveTo(85, (v * 64 + 40) % 256, 170, (v * 64 + 5) % 256, 256, (v * 64 + 34) % 256);
              ctx.stroke();
            }

            // Crisp architectural tile grout grid
            ctx.strokeStyle = isWetFeature ? 'rgba(100, 116, 139, 0.34)' : 'rgba(148, 163, 184, 0.36)';
            ctx.lineWidth = 2;
            if (isWetFeature) {
              for (let y = 0; y <= 256; y += 64) {
                ctx.beginPath();
                ctx.moveTo(0, y);
                ctx.lineTo(256, y);
                ctx.stroke();
              }
              for (let x = 0; x <= 256; x += 128) {
                ctx.beginPath();
                ctx.moveTo(x, 0);
                ctx.lineTo(x, 256);
                ctx.stroke();
              }
            } else {
              for (let g = 0; g <= 256; g += 128) {
                ctx.beginPath();
                ctx.moveTo(g, 0);
                ctx.lineTo(g, 256);
                ctx.stroke();
                ctx.beginPath();
                ctx.moveTo(0, g);
                ctx.lineTo(256, g);
                ctx.stroke();
              }
            }

            const created = new THREE.CanvasTexture(canvas);
            created.wrapS = THREE.RepeatWrapping;
            created.wrapT = THREE.RepeatWrapping;
            created.repeat.set(isWetFeature ? 2 : 3, isWetFeature ? 3 : 2);
            created.colorSpace = THREE.SRGBColorSpace;
            return created;
          });
          if (!tex) return materials.countertopMaterial;

          return new THREE.MeshStandardMaterial({
            map: tex,
            color: 0xffffff,
            roughness: isWetFeature ? 0.32 : 0.28,
            metalness: 0.04,
          });
        };

        const createShowerSlateMaterial = () => {
          if (typeof document === 'undefined') return materials.chassisMaterial;
          const tex = getCachedModelBuilderTexture('shower-slate', () => {
            const canvas = document.createElement('canvas');
            canvas.width = 256;
            canvas.height = 256;
            const ctx = canvas.getContext('2d');
            if (!ctx) return null;

            ctx.fillStyle = '#334155';
            ctx.fillRect(0, 0, 256, 256);
            for (let i = 0; i < 650; i++) {
              const x = (i * 61) % 256;
              const y = (i * 113) % 256;
              ctx.fillStyle = i % 2 === 0 ? 'rgba(148, 163, 184, 0.16)' : 'rgba(15, 23, 42, 0.28)';
              ctx.fillRect(x, y, 2, 2);
            }
            const created = new THREE.CanvasTexture(canvas);
            created.wrapS = THREE.RepeatWrapping;
            created.wrapT = THREE.RepeatWrapping;
            created.colorSpace = THREE.SRGBColorSpace;
            return created;
          });
          if (!tex) return materials.chassisMaterial;
          return new THREE.MeshStandardMaterial({
            map: tex,
            color: 0xffffff,
            roughness: 0.62,
            metalness: 0.06,
          });
        };

        const createSilverMirrorMaterial = () => {
          if (typeof document === 'undefined') return materials.metalTrimMaterial;
          const tex = getCachedModelBuilderTexture('silver-mirror', () => {
            const canvas = document.createElement('canvas');
            canvas.width = 256;
            canvas.height = 256;
            const ctx = canvas.getContext('2d');
            if (!ctx) return null;

            // Bright silvered architectural reflection gradient with soft diagonal studio glint
            const grad = ctx.createLinearGradient(0, 0, 256, 256);
            grad.addColorStop(0.0, '#cbd5e1');
            grad.addColorStop(0.28, '#e2e8f0');
            grad.addColorStop(0.44, '#f8fafc');
            grad.addColorStop(0.54, '#e2e8f0');
            grad.addColorStop(0.78, '#cbd5e1');
            grad.addColorStop(1.0, '#94a3b8');
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, 256, 256);

            // Crisp architectural highlight bands
            ctx.save();
            ctx.translate(128, 128);
            ctx.rotate(-0.45);
            ctx.fillStyle = 'rgba(255, 255, 255, 0.36)';
            ctx.fillRect(-180, -34, 360, 28);
            ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
            ctx.fillRect(-180, 12, 360, 12);
            ctx.restore();

            // Subtle inner perimeter anti-fog frame hint
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
            ctx.lineWidth = 4;
            ctx.strokeRect(10, 10, 236, 236);

            const created = new THREE.CanvasTexture(canvas);
            created.colorSpace = THREE.SRGBColorSpace;
            return created;
          });
          if (!tex) return materials.metalTrimMaterial;
          return new THREE.MeshPhysicalMaterial({
            map: tex,
            color: 0xffffff,
            emissive: 0x475569,
            emissiveIntensity: 0.22,
            roughness: 0.06,
            metalness: 0.35,
            clearcoat: 1.0,
            clearcoatRoughness: 0.03,
          });
        };

        const bathFloorTileMat = createBathTileMaterial(false);
        const wetWallTileMat = createBathTileMaterial(true);
        const quartzMat = createQuartzCounterMaterial();
        const showerSlateMat = createShowerSlateMaterial();
        const mirrorGlassMat = createSilverMirrorMaterial();

        const porcelainMat = new THREE.MeshPhysicalMaterial({
          color: 0xf8fafc,
          roughness: 0.14,
          metalness: 0.04,
          clearcoat: 0.9,
          clearcoatRoughness: 0.08,
        });
        const chromeMat = new THREE.MeshStandardMaterial({
          color: 0xe2e8f0,
          roughness: 0.18,
          metalness: 0.58,
        });
        const smoothBlackVanityMat = new THREE.MeshStandardMaterial({
          color: 0x16181d,
          roughness: 0.36,
          metalness: 0.08,
        });
        const brushedBrassMat = new THREE.MeshStandardMaterial({
          color: 0xc29b61,
          roughness: 0.26,
          metalness: 0.84,
        });
        const gunmetalMat = new THREE.MeshStandardMaterial({
          color: 0x334155,
          roughness: 0.34,
          metalness: 0.72,
        });
        const flutedOakMat = smoothBlackVanityMat;
        const walnutTrimMat = smoothBlackVanityMat;
        const showerGlassMat = new THREE.MeshPhysicalMaterial({
          color: 0xdbeafe,
          transparent: true,
          opacity: 0.34,
          roughness: 0.06,
          metalness: 0.12,
          clearcoat: 1.0,
          clearcoatRoughness: 0.04,
          depthWrite: false,
          side: THREE.DoubleSide,
        });

        // Dedicated Porcelain Stoneware Bathroom Floor Slab
        const bathFloor = new THREE.Mesh(
          new THREE.BoxGeometry(bWidth - 0.02, 0.025, bDepth - 0.02),
          bathFloorTileMat
        );
        bathFloor.position.set(0, 0.15 + 0.0125, bCenterZ);
        bathFloor.receiveShadow = true;
        bathGroup.add(bathFloor);

        // Moisture-Resistant Interior Rear Wall Panel
        const rearWallPanel = new THREE.Mesh(
          new THREE.BoxGeometry(bWidth, bHeight, intWallT),
          materials.bambooCharcoalWallMaterial
        );
        rearWallPanel.position.set(0, 0.15 + bHeight / 2, zRear + intWallT / 2);
        rearWallPanel.castShadow = true;
        bathGroup.add(rearWallPanel);

        // Side Enclosure Partition Walls (intWallT = 0.075m)
        [-bWidth / 2 + intWallT / 2, bWidth / 2 - intWallT / 2].forEach((bx) => {
          const bSide = new THREE.Mesh(new THREE.BoxGeometry(intWallT, bHeight, bDepth), materials.bambooCharcoalWallMaterial);
          bSide.position.set(bx, 0.15 + bHeight / 2, bCenterZ);
          bSide.castShadow = true;
          bathGroup.add(bSide);
        });

        // Wet-Zone & Vanity Porcelain Feature Wall Cladding + Recessed Upper Cove LED Accent
        const wallTileThick = 0.008;
        const rearTilePanel = new THREE.Mesh(
          new THREE.BoxGeometry(bWidth - intWallT * 2, bHeight - 0.06, wallTileThick),
          wetWallTileMat
        );
        rearTilePanel.position.set(0, floorSurfaceY + (bHeight - 0.06) / 2, rearWallInnerZ + wallTileThick / 2);
        rearTilePanel.receiveShadow = true;

        const leftShowerTileW = is10ft ? 0.90 : 0.96;
        const leftShowerTile = new THREE.Mesh(
          new THREE.BoxGeometry(wallTileThick, bHeight - 0.06, leftShowerTileW),
          wetWallTileMat
        );
        leftShowerTile.position.set(leftWallInnerX + wallTileThick / 2, floorSurfaceY + (bHeight - 0.06) / 2, rearWallInnerZ + leftShowerTileW / 2);
        leftShowerTile.receiveShadow = true;

        const rightVanityTilePanel = new THREE.Mesh(
          new THREE.BoxGeometry(wallTileThick, bHeight - 0.06, bDepth - intWallT * 2),
          wetWallTileMat
        );
        rightVanityTilePanel.position.set(rightWallInnerX - wallTileThick / 2, floorSurfaceY + (bHeight - 0.06) / 2, bCenterZ);
        rightVanityTilePanel.receiveShadow = true;

        // Top ambient architectural LED wash trim along rear feature wall
        const rearCoveLed = new THREE.Mesh(
          new THREE.BoxGeometry(bWidth - intWallT * 2 - 0.08, 0.014, 0.018),
          materials.ledStripMaterial
        );
        rearCoveLed.position.set(0, 0.15 + bHeight - 0.08, rearWallInnerZ + 0.018);

        bathGroup.add(rearTilePanel, leftShowerTile, rightVanityTilePanel, rearCoveLed);

        // ===================================================================
        // ENTRANCE ACCESS DOORWAY & FRONT PARTITION WALL (At Z = zRear + bDepth - intWallT / 2)
        // ===================================================================
        const bDoorW = is10ft ? 0.72 : 0.80;
        const bDoorH = 2.10;
        const doorOpeningX = is10ft ? -0.25 : -0.20;
        const frontWallZ = zRear + bDepth - intWallT / 2;

        const leftFrontW = Math.abs((-bWidth / 2) - (doorOpeningX - bDoorW / 2));
        const leftFrontX = -bWidth / 2 + leftFrontW / 2;
        const leftFrontWall = new THREE.Mesh(
          new THREE.BoxGeometry(leftFrontW, bHeight, intWallT),
          materials.bambooCharcoalWallMaterial
        );
        leftFrontWall.position.set(leftFrontX, 0.15 + bHeight / 2, frontWallZ);
        leftFrontWall.castShadow = true;
        bathGroup.add(leftFrontWall);

        const rightFrontW = bWidth / 2 - (doorOpeningX + bDoorW / 2);
        const rightFrontX = bWidth / 2 - rightFrontW / 2;
        const rightFrontWall = new THREE.Mesh(
          new THREE.BoxGeometry(rightFrontW, bHeight, intWallT),
          materials.bambooCharcoalWallMaterial
        );
        rightFrontWall.position.set(rightFrontX, 0.15 + bHeight / 2, frontWallZ);
        rightFrontWall.castShadow = true;
        bathGroup.add(rightFrontWall);

        // Header wall segment above the entrance door
        const doorHeaderH = bHeight - bDoorH;
        if (doorHeaderH > 0.01) {
          const doorHeader = new THREE.Mesh(
            new THREE.BoxGeometry(bDoorW, doorHeaderH, intWallT),
            materials.bambooCharcoalWallMaterial
          );
          doorHeader.position.set(doorOpeningX, 0.15 + bDoorH + doorHeaderH / 2, frontWallZ);
          doorHeader.castShadow = true;
          bathGroup.add(doorHeader);
        }

        // Architectural Door Jambs & Casing
        const jambT = 0.04;
        [-bDoorW / 2, bDoorW / 2].forEach((jx) => {
          const jamb = new THREE.Mesh(new THREE.BoxGeometry(jambT, bDoorH, intWallT + 0.02), materials.metalTrimMaterial);
          jamb.position.set(doorOpeningX + jx, 0.15 + bDoorH / 2, frontWallZ);
          bathGroup.add(jamb);
        });
        const headerJamb = new THREE.Mesh(new THREE.BoxGeometry(bDoorW + jambT * 2, 0.04, intWallT + 0.02), materials.metalTrimMaterial);
        headerJamb.position.set(doorOpeningX, 0.15 + bDoorH - 0.02, frontWallZ);
        const threshold = new THREE.Mesh(new THREE.BoxGeometry(bDoorW, 0.015, 0.10), chromeMat);
        threshold.position.set(doorOpeningX, floorSurfaceY + 0.004, frontWallZ);
        bathGroup.add(headerJamb, threshold);

        // Entrance Access Door Leaf: Reflects selected state.bathroomDoor style
        const bathDoorStyle = state.bathroomDoor || 'bath-wpc-waterproof-white';
        const doorThick = 0.038;
        const doorLeafW = bDoorW - 0.02;
        const doorLeafH = bDoorH - 0.03;
        const doorHingeX = doorOpeningX - bDoorW / 2 + 0.015;
        const isBathPocket = bathDoorStyle === 'bath-pocket-sliding-wetroom';
        const doorSwingAngle = isBathPocket ? 0 : 0.38;

        const doorGroup = new THREE.Group();
        doorGroup.position.set(
          isBathPocket ? doorHingeX - doorLeafW * 0.42 : doorHingeX,
          0.15 + doorLeafH / 2,
          isBathPocket ? frontWallZ - 0.02 : frontWallZ
        );
        doorGroup.rotation.y = -doorSwingAngle;

        if (isBathPocket) {
          const pocketRail = new THREE.Mesh(
            new THREE.BoxGeometry(bDoorW * 1.4, 0.03, 0.04),
            materials.metalTrimMaterial
          );
          pocketRail.position.set(doorOpeningX - doorLeafW * 0.15, 0.15 + bDoorH + 0.015, frontWallZ - 0.02);
          bathGroup.add(pocketRail);
        }

        const isGlassBathDoor =
          bathDoorStyle === 'bath-alu-frosted-glass' ||
          bathDoorStyle === 'bath-titanium-magnesium-alloy' ||
          bathDoorStyle === 'bath-fluted-reeded-glass' ||
          bathDoorStyle === 'bath-pocket-sliding-wetroom' ||
          bathDoorStyle === 'bath-pdlc-smart-privacy';

        if (isGlassBathDoor) {
          const bezelColor =
            bathDoorStyle === 'bath-titanium-magnesium-alloy'
              ? 0x3f3f46
              : bathDoorStyle === 'bath-pocket-sliding-wetroom'
              ? 0x475569
              : 0x09090b;
          const bezelMat = new THREE.MeshStandardMaterial({
            color: bezelColor,
            roughness: 0.35,
            metalness: 0.6,
          });
          const frameW = bathDoorStyle === 'bath-fluted-reeded-glass' ? 0.035 : 0.055;
          const topBar = new THREE.Mesh(new THREE.BoxGeometry(doorLeafW, frameW, doorThick), bezelMat);
          topBar.position.set(doorLeafW / 2, doorLeafH / 2 - frameW / 2, 0);
          const botBar = new THREE.Mesh(new THREE.BoxGeometry(doorLeafW, frameW, doorThick), bezelMat);
          botBar.position.set(doorLeafW / 2, -doorLeafH / 2 + frameW / 2, 0);
          const leftBar = new THREE.Mesh(new THREE.BoxGeometry(frameW, doorLeafH, doorThick), bezelMat);
          leftBar.position.set(frameW / 2, 0, 0);
          const rightBar = new THREE.Mesh(new THREE.BoxGeometry(frameW, doorLeafH, doorThick), bezelMat);
          rightBar.position.set(doorLeafW - frameW / 2, 0, 0);

          const glassTint =
            bathDoorStyle === 'bath-titanium-magnesium-alloy'
              ? 0x475569
              : bathDoorStyle === 'bath-pdlc-smart-privacy'
              ? 0xcbd5e1
              : 0xe2e8f0;
          const glassMat = new THREE.MeshPhysicalMaterial({
            color: glassTint,
            roughness: bathDoorStyle === 'bath-titanium-magnesium-alloy' ? 0.2 : 0.42,
            metalness: 0.05,
            clearcoat: 0.6,
            transparent: true,
            opacity: bathDoorStyle === 'bath-pdlc-smart-privacy' ? 0.78 : 0.64,
          });
          const glassPane = new THREE.Mesh(
            new THREE.BoxGeometry(doorLeafW - frameW * 2, doorLeafH - frameW * 2, 0.014),
            glassMat
          );
          glassPane.position.set(doorLeafW / 2, 0, 0);
          doorGroup.add(topBar, botBar, leftBar, rightBar, glassPane);

          if (bathDoorStyle === 'bath-fluted-reeded-glass') {
            for (let rx = frameW + 0.05; rx < doorLeafW - frameW - 0.03; rx += 0.055) {
              const reed = new THREE.Mesh(
                new THREE.BoxGeometry(0.008, doorLeafH - frameW * 2.2, 0.022),
                new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.25, transparent: true, opacity: 0.55 })
              );
              reed.position.set(rx, 0, 0);
              doorGroup.add(reed);
            }
          }
        } else {
          const wpcColor =
            bathDoorStyle === 'bath-recessed-morandi-grey'
              ? 0x64748b
              : bathDoorStyle === 'bath-wpc-louver-vent'
              ? 0xe2e8f0
              : 0xf8fafc;
          const doorPanel = new THREE.Mesh(
            new THREE.BoxGeometry(doorLeafW, doorLeafH, doorThick),
            new THREE.MeshStandardMaterial({ color: wpcColor, roughness: 0.38, metalness: 0.05 })
          );
          doorPanel.position.set(doorLeafW / 2, 0, 0);
          doorPanel.castShadow = true;
          doorGroup.add(doorPanel);

          if (bathDoorStyle === 'bath-wpc-louver-vent') {
            for (let ly = -doorLeafH / 2 + 0.14; ly <= -doorLeafH / 2 + 0.46; ly += 0.045) {
              const louver = new THREE.Mesh(
                new THREE.BoxGeometry(doorLeafW - 0.18, 0.018, doorThick + 0.008),
                new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.4 })
              );
              louver.position.set(doorLeafW / 2, ly, 0);
              doorGroup.add(louver);
            }
          } else {
            const grooveMat = new THREE.MeshStandardMaterial({
              color: bathDoorStyle === 'bath-recessed-morandi-grey' ? 0x475569 : 0xcbd5e1,
              roughness: 0.45,
            });
            [-0.50, -0.15, 0.20, 0.55].forEach((gy) => {
              const groove = new THREE.Mesh(new THREE.BoxGeometry(doorLeafW - 0.08, 0.008, 0.005), grooveMat);
              groove.position.set(doorLeafW / 2, gy, doorThick / 2 + 0.002);
              const grooveBack = new THREE.Mesh(new THREE.BoxGeometry(doorLeafW - 0.08, 0.008, 0.005), grooveMat);
              grooveBack.position.set(doorLeafW / 2, gy, -doorThick / 2 - 0.002);
              doorGroup.add(groove, grooveBack);
            });
          }
        }

        // Matte black / brushed hardware lever handles & occupancy indicator
        const hwMat =
          bathDoorStyle === 'bath-alu-frosted-glass' || bathDoorStyle === 'bath-pdlc-smart-privacy'
            ? brushedBrassMat
            : new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.3, metalness: 0.75 });
        const handleX = doorLeafW - 0.08;
        const handleY = 0.15 + 1.02 - (0.15 + doorLeafH / 2);
        [-1, 1].forEach((dir) => {
          const escutcheon = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.14, 0.006), hwMat);
          escutcheon.position.set(handleX, handleY, dir * (doorThick / 2 + 0.003));
          const leverStem = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.035, 8), hwMat);
          leverStem.rotation.x = Math.PI / 2;
          leverStem.position.set(handleX, handleY + 0.02, dir * (doorThick / 2 + 0.02));
          const leverArm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.015, 0.015), hwMat);
          leverArm.position.set(handleX - 0.05, handleY + 0.02, dir * (doorThick / 2 + 0.035));
          doorGroup.add(escutcheon, leverStem, leverArm);
        });
        const indicator = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.008, 12), chromeMat);
        indicator.rotation.x = Math.PI / 2;
        indicator.position.set(handleX, handleY - 0.035, doorThick / 2 + 0.004);
        const thumbturn = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.008, 0.016), hwMat);
        thumbturn.position.set(handleX, handleY - 0.035, -doorThick / 2 - 0.008);
        doorGroup.add(indicator, thumbturn);
        bathGroup.add(doorGroup);

        // ===================================================================
        // FIXTURE A: ARCHITECTURAL WALK-IN RAINFALL BATHING POD (Left Zone)
        // ===================================================================
        const showerWallX = leftWallInnerX + wallTileThick;
        const showerBackZ = rearWallInnerZ + wallTileThick;
        const showerTrayW = is10ft ? 0.78 : 0.86;
        const showerTrayD = is10ft ? 0.84 : 0.92;
        const showerCenterX = showerWallX + showerTrayW / 2;
        const showerCenterZ = showerBackZ + showerTrayD / 2;

        // 1. Honed Slate Walk-In Shower Base with Perimeter Curb & Slotted Linear Drain
        const trayBaseH = 0.032;
        const showerTrayBase = new THREE.Mesh(
          new THREE.BoxGeometry(showerTrayW, trayBaseH, showerTrayD),
          showerSlateMat
        );
        showerTrayBase.position.set(showerCenterX, floorSurfaceY + trayBaseH / 2, showerCenterZ);
        showerTrayBase.receiveShadow = true;

        // Raised stone resin perimeter retaining curb around the shower floor
        const curbT = 0.028;
        const curbH = 0.014;
        const trayTopY = floorSurfaceY + trayBaseH;
        const frontCurb = new THREE.Mesh(
          new THREE.BoxGeometry(showerTrayW, curbH, curbT),
          showerSlateMat
        );
        frontCurb.position.set(showerCenterX, trayTopY + curbH / 2, showerBackZ + showerTrayD - curbT / 2);
        const rightCurb = new THREE.Mesh(
          new THREE.BoxGeometry(curbT, curbH, showerTrayD),
          showerSlateMat
        );
        rightCurb.position.set(showerWallX + showerTrayW - curbT / 2, trayTopY + curbH / 2, showerCenterZ);

        // Anti-slip teak/slate deck slats inside shower floor
        for (let ds = 0; ds < 5; ds++) {
          const dz = showerBackZ + 0.19 + ds * ((showerTrayD - 0.28) / 4);
          const groove = new THREE.Mesh(
            new THREE.BoxGeometry(showerTrayW - 0.14, 0.004, 0.016),
            gunmetalMat
          );
          groove.position.set(showerCenterX - 0.01, trayTopY + 0.002, dz);
          bathGroup.add(groove);
        }

        // Slotted brushed stainless steel linear trench drain
        const drainW = showerTrayW - 0.14;
        const drainHousing = new THREE.Mesh(
          new THREE.BoxGeometry(drainW, 0.006, 0.068),
          gunmetalMat
        );
        drainHousing.position.set(showerCenterX - 0.01, trayTopY + 0.003, showerBackZ + 0.065);
        const drainCover = new THREE.Mesh(
          new THREE.BoxGeometry(drainW - 0.012, 0.008, 0.048),
          chromeMat
        );
        drainCover.position.set(showerCenterX - 0.01, trayTopY + 0.004, showerBackZ + 0.065);
        bathGroup.add(showerTrayBase, frontCurb, rightCurb, drainHousing, drainCover);

        // 2. Frameless Architectural Tempered Glass Screen + Wall Clamps & Stabilizer Bar
        const glassScreenX = showerWallX + showerTrayW - curbT / 2;
        const glassScreenD = showerTrayD;
        const glassCenterZ = showerBackZ + glassScreenD / 2;
        const glassHeight = 2.04;
        const glassBotY = trayTopY + curbH;

        const showerGlass = new THREE.Mesh(
          new THREE.BoxGeometry(0.01, glassHeight, glassScreenD),
          showerGlassMat
        );
        showerGlass.position.set(glassScreenX, glassBotY + glassHeight / 2, glassCenterZ);

        // Slim anodized bottom & rear sealing U-channels + precision patch clamps
        const glassChannelBottom = new THREE.Mesh(
          new THREE.BoxGeometry(0.018, 0.018, glassScreenD),
          chromeMat
        );
        glassChannelBottom.position.set(glassScreenX, glassBotY + 0.009, glassCenterZ);

        const glassChannelWall = new THREE.Mesh(
          new THREE.BoxGeometry(0.018, glassHeight, 0.018),
          chromeMat
        );
        glassChannelWall.position.set(glassScreenX, glassBotY + glassHeight / 2, showerBackZ + 0.009);

        [0.35, 1.05, 1.75].forEach((cy) => {
          const patchClamp = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.042, 0.036), chromeMat);
          patchClamp.position.set(glassScreenX, glassBotY + cy, showerBackZ + 0.018);
          bathGroup.add(patchClamp);
        });

        // Tubular stainless overhead stabilizer bar with glass bracket & wall rosette
        const stabY = glassBotY + glassHeight - 0.025;
        const stabZ = showerBackZ + glassScreenD - 0.055;
        const stabilizerBar = new THREE.Mesh(
          new THREE.CylinderGeometry(0.011, 0.011, showerTrayW - curbT / 2, 12),
          chromeMat
        );
        stabilizerBar.rotation.z = Math.PI / 2;
        stabilizerBar.position.set(showerWallX + (showerTrayW - curbT / 2) / 2, stabY, stabZ);
        const stabWallFlange = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.012, 16), chromeMat);
        stabWallFlange.rotation.z = Math.PI / 2;
        stabWallFlange.position.set(showerWallX + 0.006, stabY, stabZ);
        const stabGlassClamp = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.036, 0.036), chromeMat);
        stabGlassClamp.position.set(glassScreenX, stabY, stabZ);

        // 3. Slim Multi-Nozzle Rainfall Showerhead + Curved Gooseneck Arm
        const headY = floorSurfaceY + 2.06;
        const rainHeadBezel = new THREE.Mesh(
          new THREE.BoxGeometry(0.25, 0.012, 0.25),
          chromeMat
        );
        rainHeadBezel.position.set(showerCenterX, headY, showerCenterZ);
        const rainNozzleFace = new THREE.Mesh(
          new THREE.BoxGeometry(0.22, 0.006, 0.22),
          gunmetalMat
        );
        rainNozzleFace.position.set(showerCenterX, headY - 0.005, showerCenterZ);
        const headBallJoint = new THREE.Mesh(
          new THREE.CylinderGeometry(0.016, 0.022, 0.036, 12),
          chromeMat
        );
        headBallJoint.position.set(showerCenterX, headY + 0.022, showerCenterZ);

        // Curved shower feed arm from rear wet wall to overhead rainfall head
        const armCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(showerCenterX, headY + 0.035, showerCenterZ),
          new THREE.Vector3(showerCenterX, headY + 0.11, showerCenterZ - 0.02),
          new THREE.Vector3(showerCenterX, headY + 0.13, showerCenterZ - 0.16),
          new THREE.Vector3(showerCenterX, headY + 0.13, showerBackZ + 0.006),
        ]);
        const showerArmTube = new THREE.Mesh(new THREE.TubeGeometry(armCurve, 18, 0.011, 10, false), chromeMat);
        const armEscutcheon = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.01, 16), chromeMat);
        armEscutcheon.rotation.x = Math.PI / 2;
        armEscutcheon.position.set(showerCenterX, headY + 0.13, showerBackZ + 0.005);

        // 4. Thermostatic Bar Mixer with Digital Display + Handshower Rail + Curved Flex Hose
        const mixerX = showerWallX + 0.035;
        const mixerY = floorSurfaceY + 1.05;
        const mixerPlate = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.056, 0.28), chromeMat);
        mixerPlate.position.set(showerWallX + 0.008, mixerY, showerCenterZ);
        const mixerBody = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.24, 16), chromeMat);
        mixerBody.rotation.x = Math.PI / 2;
        mixerBody.position.set(mixerX, mixerY, showerCenterZ);
        const mixerDigitalFace = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.024, 0.055), materials.applianceGlassMaterial);
        mixerDigitalFace.position.set(mixerX + 0.018, mixerY, showerCenterZ);
        const mixerGlowBar = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.008, 0.032), materials.ledStripMaterial);
        mixerGlowBar.position.set(mixerX + 0.022, mixerY, showerCenterZ);

        [-0.105, 0.105].forEach((dz) => {
          const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.03, 18), gunmetalMat);
          dial.rotation.x = Math.PI / 2;
          dial.position.set(mixerX + 0.004, mixerY, showerCenterZ + dz);
          const dialCap = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.034, 16), chromeMat);
          dialCap.rotation.x = Math.PI / 2;
          dialCap.position.set(mixerX + 0.004, mixerY, showerCenterZ + dz);
          bathGroup.add(dial, dialCap);
        });

        // Handshower vertical riser rail + sliding cradle + contoured wand + curved flexible hose
        const railZ = showerCenterZ + 0.14;
        const sliderRail = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.72, 12), chromeMat);
        sliderRail.position.set(showerWallX + 0.042, floorSurfaceY + 1.44, railZ);
        [floorSurfaceY + 1.12, floorSurfaceY + 1.76].forEach((ry) => {
          const standoff = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.042, 12), chromeMat);
          standoff.rotation.z = Math.PI / 2;
          standoff.position.set(showerWallX + 0.021, ry, railZ);
          bathGroup.add(standoff);
        });

        const wandCradle = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.048, 0.036), gunmetalMat);
        wandCradle.position.set(showerWallX + 0.052, floorSurfaceY + 1.48, railZ);
        const wandHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.009, 0.16, 12), chromeMat);
        wandHandle.position.set(showerWallX + 0.072, floorSurfaceY + 1.48, railZ);
        wandHandle.rotation.z = -0.22;
        const wandHead = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.032, 0.016, 18), chromeMat);
        wandHead.rotation.z = Math.PI / 2 - 0.45;
        wandHead.position.set(showerWallX + 0.095, floorSurfaceY + 1.565, railZ);
        const wandFace = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.031, 0.006, 18), gunmetalMat);
        wandFace.rotation.z = Math.PI / 2 - 0.45;
        wandFace.position.set(showerWallX + 0.10, floorSurfaceY + 1.561, railZ);

        // Flexible curved stainless shower hose from mixer bar to hand wand
        const showerHoseCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(mixerX, mixerY - 0.022, showerCenterZ - 0.04),
          new THREE.Vector3(mixerX + 0.04, floorSurfaceY + 0.72, showerCenterZ + 0.04),
          new THREE.Vector3(mixerX + 0.05, floorSurfaceY + 0.96, railZ + 0.03),
          new THREE.Vector3(showerWallX + 0.06, floorSurfaceY + 1.40, railZ),
        ]);
        const showerHoseMesh = new THREE.Mesh(
          new THREE.TubeGeometry(showerHoseCurve, 22, 0.007, 8, false),
          chromeMat
        );

        // 5. Recessed LED-Lit Architectural Shower Niche with 3 Bath Bottles
        const nicheW = is10ft ? 0.36 : 0.42;
        const nicheH = 0.28;
        const nicheD = 0.065;
        const nicheY = floorSurfaceY + 1.38;
        const nicheZ = showerBackZ + nicheD / 2;

        const nicheBack = new THREE.Mesh(new THREE.BoxGeometry(nicheW, nicheH, 0.01), showerSlateMat);
        nicheBack.position.set(showerCenterX, nicheY, showerBackZ + 0.006);
        const nicheTop = new THREE.Mesh(new THREE.BoxGeometry(nicheW + 0.024, 0.016, nicheD), quartzMat);
        nicheTop.position.set(showerCenterX, nicheY + nicheH / 2 + 0.008, nicheZ);
        const nicheBot = new THREE.Mesh(new THREE.BoxGeometry(nicheW + 0.024, 0.018, nicheD + 0.01), quartzMat);
        nicheBot.position.set(showerCenterX, nicheY - nicheH / 2 - 0.009, nicheZ + 0.004);
        const nicheLeft = new THREE.Mesh(new THREE.BoxGeometry(0.016, nicheH, nicheD), quartzMat);
        nicheLeft.position.set(showerCenterX - nicheW / 2 - 0.008, nicheY, nicheZ);
        const nicheRight = new THREE.Mesh(new THREE.BoxGeometry(0.016, nicheH, nicheD), quartzMat);
        nicheRight.position.set(showerCenterX + nicheW / 2 + 0.008, nicheY, nicheZ);
        const nicheLed = new THREE.Mesh(new THREE.BoxGeometry(nicheW - 0.04, 0.008, 0.01), materials.ledStripMaterial);
        nicheLed.position.set(showerCenterX, nicheY + nicheH / 2 - 0.008, showerBackZ + 0.032);

        // 3 Toiletries seated neatly on bottom shelf of niche
        const bottleShelfY = nicheY - nicheH / 2;
        const shampooMat = new THREE.MeshStandardMaterial({ color: 0x3f6212, roughness: 0.32, metalness: 0.08 });
        const shampooBottle = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.13, 14), shampooMat);
        shampooBottle.position.set(showerCenterX - 0.10, bottleShelfY + 0.065, showerBackZ + 0.036);
        const shampooPump = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.007, 0.028, 8), gunmetalMat);
        shampooPump.position.set(showerCenterX - 0.10, bottleShelfY + 0.144, showerBackZ + 0.036);

        const condMat = new THREE.MeshStandardMaterial({ color: 0xd6d3d1, roughness: 0.4, metalness: 0.04 });
        const condBottle = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.025, 0.115, 14), condMat);
        condBottle.position.set(showerCenterX, bottleShelfY + 0.058, showerBackZ + 0.036);
        const condCap = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.013, 0.018, 10), gunmetalMat);
        condCap.position.set(showerCenterX, bottleShelfY + 0.124, showerBackZ + 0.036);

        const scrubJarMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.25, metalness: 0.1 });
        const scrubJar = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.026, 0.052, 14), scrubJarMat);
        scrubJar.position.set(showerCenterX + 0.10, bottleShelfY + 0.026, showerBackZ + 0.036);
        const scrubLid = new THREE.Mesh(new THREE.CylinderGeometry(0.029, 0.029, 0.012, 14), gunmetalMat);
        scrubLid.position.set(showerCenterX + 0.10, bottleShelfY + 0.058, showerBackZ + 0.036);

        bathGroup.add(
          showerGlass,
          glassChannelBottom,
          glassChannelWall,
          stabilizerBar,
          stabWallFlange,
          stabGlassClamp,
          rainHeadBezel,
          rainNozzleFace,
          headBallJoint,
          showerArmTube,
          armEscutcheon,
          mixerPlate,
          mixerBody,
          mixerDigitalFace,
          mixerGlowBar,
          sliderRail,
          wandCradle,
          wandHandle,
          wandHead,
          wandFace,
          showerHoseMesh,
          nicheBack,
          nicheTop,
          nicheBot,
          nicheLeft,
          nicheRight,
          nicheLed,
          shampooBottle,
          shampooPump,
          condBottle,
          condCap,
          scrubJar,
          scrubLid
        );

        // ===================================================================
        // FIXTURE B: SCULPTED ARCHITECTURAL PORCELAIN WC (Rear-Right Zone)
        // ===================================================================
        const toiletX = is10ft ? 0.34 : 0.38;
        const toiletRearZ = showerBackZ;
        const bowlScaleZ = is10ft ? 1.32 : 1.44; // Elongated architectural bowl factor along Z
        const bowlCenterZ = toiletRearZ + 0.295;

        // 1. Continuous Sculpted Vitreous China Toilet Bowl via LatheGeometry
        // Closed profile forming base skirt, curved waist, flared rim lip, and concave inner bowl!
        const wcProfilePoints = [
          new THREE.Vector2(0.0, 0.0),
          new THREE.Vector2(0.112, 0.0),
          new THREE.Vector2(0.116, 0.045),
          new THREE.Vector2(0.102, 0.13),
          new THREE.Vector2(0.128, 0.23),
          new THREE.Vector2(0.166, 0.335),
          new THREE.Vector2(0.175, 0.375),
          new THREE.Vector2(0.17, 0.392),
          new THREE.Vector2(0.136, 0.392),
          new THREE.Vector2(0.122, 0.335),
          new THREE.Vector2(0.092, 0.245),
          new THREE.Vector2(0.052, 0.185),
          new THREE.Vector2(0.0, 0.18),
        ];
        const sculptedBowlGeo = new THREE.LatheGeometry(wcProfilePoints, 32);
        const tSculptedBowl = new THREE.Mesh(sculptedBowlGeo, porcelainMat);
        tSculptedBowl.scale.set(1.0, 1.0, bowlScaleZ);
        tSculptedBowl.position.set(toiletX, floorSurfaceY, bowlCenterZ);
        tSculptedBowl.castShadow = true;
        tSculptedBowl.receiveShadow = true;

        // Seamless rear porcelain shroud enclosing plumbing to rear wall
        const shroudShape = new THREE.Shape();
        const sw = 0.155;
        shroudShape.moveTo(-sw, 0);
        shroudShape.lineTo(sw, 0);
        shroudShape.lineTo(sw, 0.365);
        shroudShape.quadraticCurveTo(sw, 0.39, sw - 0.03, 0.39);
        shroudShape.lineTo(-sw + 0.03, 0.39);
        shroudShape.quadraticCurveTo(-sw, 0.39, -sw, 0.365);
        shroudShape.closePath();

        const shroudGeo = new THREE.ExtrudeGeometry(shroudShape, {
          depth: 0.24,
          bevelEnabled: true,
          bevelThickness: 0.012,
          bevelSize: 0.01,
          bevelSegments: 2,
        });
        const tRearShroud = new THREE.Mesh(shroudGeo, porcelainMat);
        tRearShroud.position.set(toiletX, floorSurfaceY, toiletRearZ);
        tRearShroud.castShadow = true;

        // 2. Slim Contoured Soft-Close Seat & Wrap-Over Lid + Chrome Hinges
        const seatShape = new THREE.Shape();
        const seatRx = 0.172;
        const seatRz = 0.172 * bowlScaleZ;
        seatShape.absellipse(0, 0, seatRx, seatRz, 0, Math.PI * 2, false, 0);
        const seatInnerHole = new THREE.Path();
        seatInnerHole.absellipse(0, 0.01, 0.116, 0.116 * bowlScaleZ, 0, Math.PI * 2, true, 0);
        seatShape.holes.push(seatInnerHole);

        const tSeatGeo = new THREE.ExtrudeGeometry(seatShape, {
          depth: 0.016,
          bevelEnabled: true,
          bevelThickness: 0.005,
          bevelSize: 0.005,
          bevelSegments: 2,
          curveSegments: 28,
        });
        const tSeat = new THREE.Mesh(tSeatGeo, porcelainMat);
        tSeat.rotation.x = Math.PI / 2;
        tSeat.position.set(toiletX, floorSurfaceY + 0.408, bowlCenterZ);

        // Flush wrap-over soft-close toilet lid
        const lidShape = new THREE.Shape();
        lidShape.absellipse(0, 0, 0.176, 0.176 * bowlScaleZ, 0, Math.PI * 2, false, 0);
        const tLidGeo = new THREE.ExtrudeGeometry(lidShape, {
          depth: 0.014,
          bevelEnabled: true,
          bevelThickness: 0.007,
          bevelSize: 0.006,
          bevelSegments: 3,
          curveSegments: 28,
        });
        const tLid = new THREE.Mesh(tLidGeo, porcelainMat);
        tLid.rotation.x = Math.PI / 2;
        tLid.position.set(toiletX, floorSurfaceY + 0.428, bowlCenterZ);
        tLid.castShadow = true;

        // Dual polished chrome quick-release hinge caps
        [-0.078, 0.078].forEach((hx) => {
          const hingePin = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.022, 12), chromeMat);
          hingePin.position.set(toiletX + hx, floorSurfaceY + 0.422, toiletRearZ + 0.085);
          bathGroup.add(hingePin);
        });

        // 3. Concealed In-Wall Cistern Glass & Chrome Dual-Flush Actuator Plate
        const flushY = floorSurfaceY + 1.06;
        const flushOuterPlate = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.155, 0.012), chromeMat);
        flushOuterPlate.position.set(toiletX, flushY, toiletRearZ + 0.006);
        const flushGlassFace = new THREE.Mesh(new THREE.BoxGeometry(0.224, 0.138, 0.006), porcelainMat);
        flushGlassFace.position.set(toiletX, flushY, toiletRearZ + 0.012);
        const flushLargeBtn = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.008, 20), chromeMat);
        flushLargeBtn.rotation.x = Math.PI / 2;
        flushLargeBtn.position.set(toiletX - 0.044, flushY, toiletRearZ + 0.016);
        const flushSmallBtn = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.008, 20), chromeMat);
        flushSmallBtn.rotation.x = Math.PI / 2;
        flushSmallBtn.position.set(toiletX + 0.046, flushY, toiletRearZ + 0.016);

        // 4. Compact Wall Bidet / Shattaf Sprayer + Coiled Chrome Flex Hose (Left of WC)
        const bidetX = toiletX - 0.24;
        const bidetVal = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.028, 12), chromeMat);
        bidetVal.rotation.x = Math.PI / 2;
        bidetVal.position.set(bidetX, floorSurfaceY + 0.46, toiletRearZ + 0.014);
        const bidetWand = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.009, 0.12, 12), chromeMat);
        bidetWand.position.set(bidetX, floorSurfaceY + 0.49, toiletRearZ + 0.034);
        const bidetHoseCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(bidetX, floorSurfaceY + 0.44, toiletRearZ + 0.026),
          new THREE.Vector3(bidetX - 0.015, floorSurfaceY + 0.30, toiletRearZ + 0.055),
          new THREE.Vector3(bidetX, floorSurfaceY + 0.43, toiletRearZ + 0.034),
        ]);
        const bidetHose = new THREE.Mesh(new THREE.TubeGeometry(bidetHoseCurve, 14, 0.005, 8, false), chromeMat);

        // 5. Wall-Mounted Hooded Chrome Toilet Roll Holder on Right Wall beside WC
        const tpWallX = rightWallInnerX - wallTileThick;
        const tpZ = toiletRearZ + 0.36;
        const tpRosette = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.014, 16), chromeMat);
        tpRosette.rotation.z = Math.PI / 2;
        tpRosette.position.set(tpWallX - 0.007, floorSurfaceY + 0.66, tpZ + 0.075);
        const tpArm = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.075, 10), chromeMat);
        tpArm.rotation.z = Math.PI / 2;
        tpArm.position.set(tpWallX - 0.045, floorSurfaceY + 0.66, tpZ + 0.075);
        const tpSpindle = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.145, 10), chromeMat);
        tpSpindle.rotation.x = Math.PI / 2;
        tpSpindle.position.set(tpWallX - 0.078, floorSurfaceY + 0.66, tpZ);
        const tpHood = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.006, 0.135), chromeMat);
        tpHood.position.set(tpWallX - 0.068, floorSurfaceY + 0.725, tpZ);
        tpHood.rotation.z = 0.18;
        const tpRoll = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.054, 0.105, 20), materials.bedLinenMaterial);
        tpRoll.rotation.x = Math.PI / 2;
        tpRoll.position.set(tpWallX - 0.078, floorSurfaceY + 0.66, tpZ);
        const tpCore = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.108, 12), flutedOakMat);
        tpCore.rotation.x = Math.PI / 2;
        tpCore.position.set(tpWallX - 0.078, floorSurfaceY + 0.66, tpZ);

        // Minimalist ceramic toilet brush caddy tucked cleanly behind right of WC
        const brushCup = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.044, 0.15, 16), porcelainMat);
        brushCup.position.set(toiletX + 0.28, floorSurfaceY + 0.075, toiletRearZ + 0.10);
        const brushHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.22, 10), chromeMat);
        brushHandle.position.set(toiletX + 0.28, floorSurfaceY + 0.22, toiletRearZ + 0.10);

        bathGroup.add(
          tSculptedBowl,
          tRearShroud,
          tSeat,
          tLid,
          flushOuterPlate,
          flushGlassFace,
          flushLargeBtn,
          flushSmallBtn,
          bidetVal,
          bidetWand,
          bidetHose,
          tpRosette,
          tpArm,
          tpSpindle,
          tpHood,
          tpRoll,
          tpCore,
          brushCup,
          brushHandle
        );

        // ===================================================================
        // FIXTURE C: ARCHITECTURAL FLOATING VANITY, HOLLOW VESSEL BASIN & BRIGHT SMART MIRROR
        // ===================================================================
        const vW = is10ft ? 0.48 : 0.68; // Length along Z
        const vD = is10ft ? 0.36 : 0.40; // Depth along X
        const vH = 0.45;
        const vanityRightX = rightWallInnerX - wallTileThick;
        const vanityX = vanityRightX - vD / 2;
        const frontWallInnerZ = frontWallZ - intWallT / 2;
        const vanityFrontClearance = is10ft ? 0.075 : 0.06;
        const vanityZ = is10ft
          ? frontWallInnerZ - vanityFrontClearance - vW / 2
          : zRear + intWallT + 0.98;
        const cabBottomY = floorSurfaceY + 0.34;
        const cabTopY = cabBottomY + vH;

        // 1. Smooth Minimalist Matte Black Floating Vanity Closet (Pattern-Free)
        const vanityBody = new THREE.Mesh(
          new THREE.BoxGeometry(vD - 0.016, vH, vW - 0.012),
          smoothBlackVanityMat
        );
        vanityBody.position.set(vanityX + 0.008, cabBottomY + vH / 2, vanityZ);
        vanityBody.castShadow = true;
        vanityBody.receiveShadow = true;

        // Smooth flat flush drawer fronts separated by a crisp recessed horizontal shadow reveal (no ribs or patterns)
        const drawerFrontX = vanityX - vD / 2 + 0.009;
        const halfDrawerH = (vH - 0.016) / 2;
        [
          cabBottomY + halfDrawerH / 2 + 0.003,
          cabBottomY + vH - halfDrawerH / 2 - 0.003,
        ].forEach((dy) => {
          const dSlab = new THREE.Mesh(
            new THREE.BoxGeometry(0.018, halfDrawerH, vW - 0.014),
            smoothBlackVanityMat
          );
          dSlab.position.set(drawerFrontX, dy, vanityZ);
          dSlab.castShadow = true;
          dSlab.receiveShadow = true;
          bathGroup.add(dSlab);
        });

        // Floating under-cabinet warm LED wash strip
        const vanityUnderLed = new THREE.Mesh(
          new THREE.BoxGeometry(0.014, 0.008, vW - 0.08),
          materials.ledStripMaterial
        );
        vanityUnderLed.position.set(vanityX, cabBottomY - 0.004, vanityZ);

        // Smooth matte black lower floating shelf with folded luxury towels & charcoal storage basket
        const lowerShelfY = floorSurfaceY + 0.16;
        const lowerShelf = new THREE.Mesh(
          new THREE.BoxGeometry(vD - 0.05, 0.018, vW - 0.04),
          smoothBlackVanityMat
        );
        lowerShelf.position.set(vanityX + 0.01, lowerShelfY, vanityZ);
        bathGroup.add(vanityBody, vanityUnderLed, lowerShelf);

        // Stacked folded plush towels + woven storage basket on lower shelf
        const towelFoldZ = vanityZ - (is10ft ? 0.08 : 0.14);
        const towelTaupeMat = new THREE.MeshStandardMaterial({ color: 0xd6d3d1, roughness: 0.88 });
        [0, 1].forEach((layer) => {
          const foldedTowel = new THREE.Mesh(
            new THREE.BoxGeometry(vD - 0.12, 0.036, is10ft ? 0.16 : 0.22),
            layer === 0 ? towelTaupeMat : materials.bedLinenMaterial
          );
          foldedTowel.position.set(vanityX + 0.01, lowerShelfY + 0.028 + layer * 0.038, towelFoldZ);
          bathGroup.add(foldedTowel);
        });
        const basketZ = vanityZ + (is10ft ? 0.10 : 0.16);
        const weaveBasket = new THREE.Mesh(
          new THREE.BoxGeometry(vD - 0.13, 0.095, is10ft ? 0.15 : 0.20),
          gunmetalMat
        );
        weaveBasket.position.set(vanityX + 0.01, lowerShelfY + 0.056, basketZ);
        bathGroup.add(weaveBasket);

        // 2. Veined Calacatta Quartz Countertop Slab & Matching Backsplash
        const counterH = 0.036;
        const counterTopY = cabTopY + counterH;
        const vCounter = new THREE.Mesh(
          new THREE.BoxGeometry(vD + 0.016, counterH, vW + 0.016),
          quartzMat
        );
        vCounter.position.set(vanityX - 0.004, cabTopY + counterH / 2, vanityZ);
        vCounter.castShadow = true;
        vCounter.receiveShadow = true;

        const splashback = new THREE.Mesh(
          new THREE.BoxGeometry(0.018, 0.085, vW + 0.012),
          quartzMat
        );
        splashback.position.set(vanityRightX - 0.009, counterTopY + 0.0425, vanityZ);
        bathGroup.add(vCounter, splashback);

        // 3. Authentic Hollowed-Out Sculpted Porcelain Vessel Basin (Real cavity & drain!)
        const basinW = is10ft ? 0.32 : 0.44; // Along Z
        const basinD = is10ft ? 0.23 : 0.28; // Along X
        const basinH = is10ft ? 0.105 : 0.118;
        const basinX = vanityRightX - (is10ft ? 0.075 : 0.085) - basinD / 2;

        // Outer sculpted stadium-rounded perimeter walls via ExtrudeGeometry with real central hole
        const bOuter = new THREE.Shape();
        const bHx = basinD / 2;
        const bHz = basinW / 2;
        const bCr = 0.042;
        bOuter.moveTo(-bHx + bCr, -bHz);
        bOuter.lineTo(bHx - bCr, -bHz);
        bOuter.quadraticCurveTo(bHx, -bHz, bHx, -bHz + bCr);
        bOuter.lineTo(bHx, bHz - bCr);
        bOuter.quadraticCurveTo(bHx, bHz, bHx - bCr, bHz);
        bOuter.lineTo(-bHx + bCr, bHz);
        bOuter.quadraticCurveTo(-bHx, bHz, -bHx, bHz - bCr);
        bOuter.lineTo(-bHx, -bHz + bCr);
        bOuter.quadraticCurveTo(-bHx, -bHz, -bHx + bCr, -bHz);

        const wallThick = 0.022;
        const bIx = bHx - wallThick;
        const bIz = bHz - wallThick;
        const bIcr = 0.028;
        const bInnerHole = new THREE.Path();
        bInnerHole.moveTo(-bIx + bIcr, -bIz);
        bInnerHole.lineTo(bIx - bIcr, -bIz);
        bInnerHole.quadraticCurveTo(bIx, -bIz, bIx, -bIz + bIcr);
        bInnerHole.lineTo(bIx, bIz - bIcr);
        bInnerHole.quadraticCurveTo(bIx, bIz, bIx - bIcr, bIz);
        bInnerHole.lineTo(-bIx + bIcr, bIz);
        bInnerHole.quadraticCurveTo(-bIx, bIz, -bIx, bIz - bIcr);
        bInnerHole.lineTo(-bIx, -bIz + bIcr);
        bInnerHole.quadraticCurveTo(-bIx, -bIz, -bIx + bIcr, -bIz);
        bOuter.holes.push(bInnerHole);

        const vesselRimGeo = new THREE.ExtrudeGeometry(bOuter, {
          depth: basinH - 0.014,
          bevelEnabled: true,
          bevelThickness: 0.007,
          bevelSize: 0.006,
          bevelSegments: 3,
          curveSegments: 20,
        });
        const vesselBasinRim = new THREE.Mesh(vesselRimGeo, porcelainMat);
        vesselBasinRim.rotation.x = -Math.PI / 2;
        vesselBasinRim.position.set(basinX, counterTopY + 0.007, vanityZ);
        vesselBasinRim.castShadow = true;
        vesselBasinRim.receiveShadow = true;

        // Glazed white porcelain concave basin floor seated flush inside the cutout
        const basinFloorShape = new THREE.Shape();
        basinFloorShape.moveTo(-bIx + bIcr, -bIz);
        basinFloorShape.lineTo(bIx - bIcr, -bIz);
        basinFloorShape.quadraticCurveTo(bIx, -bIz, bIx, -bIz + bIcr);
        basinFloorShape.lineTo(bIx, bIz - bIcr);
        basinFloorShape.quadraticCurveTo(bIx, bIz, bIx - bIcr, bIz);
        basinFloorShape.lineTo(-bIx + bIcr, bIz);
        basinFloorShape.quadraticCurveTo(-bIx, bIz, -bIx, bIz - bIcr);
        basinFloorShape.lineTo(-bIx, -bIz + bIcr);
        basinFloorShape.quadraticCurveTo(-bIx, -bIz, -bIx + bIcr, -bIz);

        const basinFloorMesh = new THREE.Mesh(
          new THREE.ExtrudeGeometry(basinFloorShape, {
            depth: 0.022,
            bevelEnabled: false,
            curveSegments: 16,
          }),
          porcelainMat
        );
        basinFloorMesh.rotation.x = -Math.PI / 2;
        basinFloorMesh.position.set(basinX, counterTopY, vanityZ);
        basinFloorMesh.receiveShadow = true;

        // Chrome mushroom pop-up waste drain & inner overflow bezel ring
        const drainCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.006, 20), chromeMat);
        drainCollar.position.set(basinX, counterTopY + 0.023, vanityZ);
        const drainCap = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.018, 0.009, 20), chromeMat);
        drainCap.position.set(basinX, counterTopY + 0.03, vanityZ);
        const overflowRing = new THREE.Mesh(new THREE.TorusGeometry(0.009, 0.0025, 8, 16), chromeMat);
        overflowRing.rotation.y = Math.PI / 2;
        overflowRing.position.set(basinX + bIx - 0.002, counterTopY + basinH - 0.032, vanityZ);

        // 4. ONE Single Clean Architectural Chrome Mixer Tap (No duplicate stems, cleanly below mirror)
        const faucetX = vanityRightX - 0.05;
        const faucetCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.024, 0.012, 18), chromeMat);
        faucetCollar.position.set(faucetX, counterTopY + 0.006, vanityZ);
        const faucetRiser = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.015, 0.132, 16), chromeMat);
        faucetRiser.position.set(faucetX, counterTopY + 0.072, vanityZ);

        // Single sleek forward-projecting horizontal spout reaching cleanly over the basin
        const spoutLen = Math.max(0.11, faucetX - (basinX + 0.015));
        const faucetSpout = new THREE.Mesh(
          new THREE.CylinderGeometry(0.0095, 0.011, spoutLen, 14),
          chromeMat
        );
        faucetSpout.rotation.z = Math.PI / 2;
        faucetSpout.position.set(faucetX - spoutLen / 2, counterTopY + 0.132, vanityZ);

        const faucetAerator = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.009, 0.018, 14), chromeMat);
        faucetAerator.position.set(faucetX - spoutLen + 0.006, counterTopY + 0.123, vanityZ);

        // Single minimal inline top mixer lever handle
        const leverBlade = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.006, 0.016), chromeMat);
        leverBlade.position.set(faucetX - 0.014, counterTopY + 0.145, vanityZ);

        // 5. Compact Matte Soap Bottle & Ceramic Toothbrush Tumbler (Well clear of tap area)
        const soapZ = vanityZ - (is10ft ? 0.19 : 0.27);
        const soapBodyMat = new THREE.MeshPhysicalMaterial({
          color: 0xf8fafc,
          roughness: 0.24,
          metalness: 0.04,
          clearcoat: 0.6,
        });
        const soapBottle = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.026, 0.072, 16), soapBodyMat);
        soapBottle.position.set(vanityX - 0.02, counterTopY + 0.036, soapZ);
        const soapCap = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.012, 0.016, 12), smoothBlackVanityMat);
        soapCap.position.set(vanityX - 0.02, counterTopY + 0.08, soapZ);

        if (!is10ft) {
          const cupZ = vanityZ + 0.255;
          const tumblerCup = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.023, 0.085, 16), porcelainMat);
          tumblerCup.position.set(vanityX + 0.02, counterTopY + 0.0425, cupZ);
          const brush1 = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0035, 0.13, 8), porcelainMat);
          brush1.rotation.z = 0.16;
          brush1.position.set(vanityX + 0.025, counterTopY + 0.085, cupZ - 0.007);
          const brush2 = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0035, 0.125, 8), smoothBlackVanityMat);
          brush2.rotation.z = -0.14;
          brush2.position.set(vanityX + 0.014, counterTopY + 0.082, cupZ + 0.007);
          bathGroup.add(tumblerCup, brush1, brush2);
        }

        // 6. Bright Silvered Pill-Shaped Smart LED Backlit Mirror (Flush on Right Wall, cleanly above tap)
        const mirrorW = is10ft ? 0.42 : 0.56; // Along Z
        const mirrorH = is10ft ? 0.68 : 0.78; // Along Y
        const mirrorY = floorSurfaceY + (is10ft ? 1.44 : 1.48);
        const mirrorWallX = vanityRightX - 0.004;

        const makeRoundedRectShape = (w: number, h: number, radius: number) => {
          const s = new THREE.Shape();
          const hw = w / 2;
          const hh = h / 2;
          const r = Math.min(radius, hw - 0.005, hh - 0.005);
          s.moveTo(-hw + r, -hh);
          s.lineTo(hw - r, -hh);
          s.quadraticCurveTo(hw, -hh, hw, -hh + r);
          s.lineTo(hw, hh - r);
          s.quadraticCurveTo(hw, hh, hw - r, hh);
          s.lineTo(-hw + r, hh);
          s.quadraticCurveTo(-hw, hh, -hw, hh - r);
          s.lineTo(-hw, -hh + r);
          s.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
          return s;
        };

        const mCornerR = 0.075;
        // Backlit LED halo diffuser pad behind the mirror casting golden edge aura onto wet wall
        const haloShape = makeRoundedRectShape(mirrorW + 0.044, mirrorH + 0.044, mCornerR + 0.015);
        const mirrorGlow = new THREE.Mesh(
          new THREE.ExtrudeGeometry(haloShape, { depth: 0.008, bevelEnabled: false, curveSegments: 20 }),
          materials.ledStripMaterial
        );
        mirrorGlow.rotation.y = -Math.PI / 2;
        mirrorGlow.position.set(mirrorWallX, mirrorY, vanityZ);

        // Sleek smooth matte black perimeter bezel frame matching vanity cabinet
        const bezelOuter = makeRoundedRectShape(mirrorW, mirrorH, mCornerR);
        const bezelInnerHole = new THREE.Path();
        const biw = mirrorW / 2 - 0.012;
        const bih = mirrorH / 2 - 0.012;
        const bir = mCornerR - 0.01;
        bezelInnerHole.moveTo(-biw + bir, -bih);
        bezelInnerHole.lineTo(biw - bir, -bih);
        bezelInnerHole.quadraticCurveTo(biw, -bih, biw, -bih + bir);
        bezelInnerHole.lineTo(biw, bih - bir);
        bezelInnerHole.quadraticCurveTo(biw, bih, biw - bir, bih);
        bezelInnerHole.lineTo(-biw + bir, bih);
        bezelInnerHole.quadraticCurveTo(-biw, bih, -biw, bih - bir);
        bezelInnerHole.lineTo(-biw, -bih + bir);
        bezelInnerHole.quadraticCurveTo(-biw, -bih, -biw + bir, -bih);
        bezelOuter.holes.push(bezelInnerHole);

        const mirrorBezel = new THREE.Mesh(
          new THREE.ExtrudeGeometry(bezelOuter, {
            depth: 0.018,
            bevelEnabled: true,
            bevelThickness: 0.003,
            bevelSize: 0.003,
            bevelSegments: 2,
            curveSegments: 20,
          }),
          smoothBlackVanityMat
        );
        mirrorBezel.rotation.y = -Math.PI / 2;
        mirrorBezel.position.set(mirrorWallX - 0.008, mirrorY, vanityZ);

        // Bright silvered architectural mirror glass face (facing -X into bathroom)
        const glassShape = makeRoundedRectShape(mirrorW - 0.022, mirrorH - 0.022, mCornerR - 0.01);
        const mirrorGlass = new THREE.Mesh(
          new THREE.ExtrudeGeometry(glassShape, { depth: 0.006, bevelEnabled: false, curveSegments: 20 }),
          mirrorGlassMat
        );
        mirrorGlass.rotation.y = -Math.PI / 2;
        mirrorGlass.position.set(mirrorWallX - 0.018, mirrorY, vanityZ);

        // Frosted inner perimeter light ring + capacitive anti-fog touch icon
        const touchIcon = new THREE.Mesh(new THREE.RingGeometry(0.013, 0.018, 20), materials.ledStripMaterial);
        touchIcon.rotation.y = -Math.PI / 2;
        touchIcon.position.set(mirrorWallX - 0.026, mirrorY - mirrorH / 2 + 0.075, vanityZ);

        const defogBadge = new THREE.Mesh(new THREE.BoxGeometry(0.002, 0.022, 0.068), materials.applianceGlassMaterial);
        defogBadge.position.set(mirrorWallX - 0.025, mirrorY + mirrorH / 2 - 0.07, vanityZ);

        bathGroup.add(
          vesselBasinRim,
          basinFloorMesh,
          drainCollar,
          drainCap,
          overflowRing,
          faucetCollar,
          faucetRiser,
          faucetSpout,
          faucetAerator,
          leverBlade,
          soapBottle,
          soapCap,
          mirrorGlow,
          mirrorBezel,
          mirrorGlass,
          touchIcon,
          defogBadge
        );

        interiorGroup.add(bathGroup);
      }

      // 2. Dynamic Layout Construction Based on Active Floor Plan
      const partGroup = new THREE.Group();
      const rightDividerZ = 0.10;
      const leftDividerZ = 0.10;
      if (is10ft) {
        // =================================================================
        // 10FT DUAL-WING EXPANDABLE: DEDICATED 1-BEDROOM ARCHITECTURE
        // =================================================================
        // Right Wing: Open-Concept Master Bedroom Suite (No dividing wall, no door access)
        // The room flows directly into the central living space without restrictive interior doors
        const wardrobeZ = 0.75;

        // Right Wing Furniture: 1 Luxury Bedroom Suite
        buildBedSuite(interiorGroup, {
          x: rightWingCenterX,
          z: zRear + 0.10 + 1.85 / 2,
          headZ: zRear + 0.10,
          bedW: 1.35,
          bedL: 1.85,
          dirZ: 1,
          hasNightstands: true,
          hasWardrobe: Boolean(state.hasWardrobe),
          wardrobeX: rightWallX - 0.26,
          wardrobeZ: wardrobeZ,
          wardrobeW: 0.75,
          wardrobeD: 0.45,
          isWardrobeAlongZ: true,
        });

        // Left Wing: Optional "L"-Shaped Kitchenette & Open Studio Space
        if (state.hasKitchenetteModule) {
          buildKitchen(interiorGroup, undefined, undefined, 1.45, true);
        } else {
          // Open living studio lounge when kitchenette is omitted
          buildLiving(interiorGroup, {
            sX: leftWingCenterX,
            sZ: 0.10,
            sW: 1.85,
            facing: 'east',
            tvOnWall: true,
            tvWallX: -coreWidth / 2,
          });
        }
      } else {
        switch (activeFloorPlan) {
        case '2-bed-1-bath': {
          // =================================================================
          // PLAN 1: 2 BEDROOMS, 1 RESTROOM, 1 LIVING ROOM (EXECUTIVE FAMILY)
          // =================================================================
          // Right Wing: Split into Master Bedroom (Rear) & Bedroom 2 (Front)
          const rightWingWidth = rightWallX - coreWidth / 2;
          const rightDividerX = coreWidth / 2 + rightWingWidth / 2;
          addWallSegment(partGroup, rightDividerX, height / 2 + 0.15, rightDividerZ, rightWingWidth, height, intWallT);

          // Corridor partition wall along X = coreWidth / 2 with 2 private doors
          // Positioned near central divider wall so doors open into open foyer walkway (never overlapping beds)
          const rearDoorZ = rightDividerZ - 0.55;
          const frontDoorZ = rightDividerZ + 0.55;
          addWallSegment(partGroup, coreWidth / 2, height / 2 + 0.15, (zRear + rearDoorZ - 0.41) / 2, intWallT, height, (rearDoorZ - 0.41) - zRear);
          addDoorOpening(partGroup, coreWidth / 2, rearDoorZ, 0.82, 2.10, true, true);
          addWallSegment(partGroup, coreWidth / 2, height / 2 + 0.15, (rearDoorZ + 0.41 + rightDividerZ) / 2, intWallT, height, rightDividerZ - (rearDoorZ + 0.41));
          addDoorOpening(partGroup, coreWidth / 2, frontDoorZ, 0.82, 2.10, true, true);
          addWallSegment(partGroup, coreWidth / 2, height / 2 + 0.15, (frontDoorZ + 0.41 + zFront) / 2, intWallT, height, zFront - (frontDoorZ + 0.41));

          // Right Wing Furniture:
          // Master Bedroom Suite (Rear-Right): Bed headboard against rear wall, entrance door in front of bed
          buildBedSuite(interiorGroup, {
            x: rightWingCenterX,
            z: zRear + 0.08 + 1.85 / 2,
            headZ: zRear + 0.08,
            bedW: 1.25,
            bedL: 1.85,
            dirZ: 1,
            hasNightstands: true,
            hasWardrobe: Boolean(state.hasWardrobe),
            wardrobeX: rightWallX - 0.26,
            wardrobeZ: rearDoorZ,
            wardrobeW: 0.80,
            wardrobeD: 0.50,
            isWardrobeAlongZ: true,
          });

          // Bedroom 2 (Front-Right): Bed headboard against front wall, entrance door in front of bed
          buildBedSuite(interiorGroup, {
            x: rightWingCenterX,
            z: zFront - 0.08 - 1.85 / 2,
            headZ: zFront - 0.08,
            bedW: 1.25,
            bedL: 1.85,
            dirZ: -1,
            hasNightstands: true,
            hasWardrobe: Boolean(state.hasWardrobe),
            wardrobeX: rightWallX - 0.26,
            wardrobeZ: frontDoorZ,
            wardrobeW: 0.80,
            wardrobeD: 0.50,
            isWardrobeAlongZ: true,
          });

          // Left Wing Furniture (Matches Initial Floor Plan Diagram Exactly):
          // Rear-Left: Kitchenette with continuous quartz counter, sink, cooktop, upper cabinets & tall fridge along rear wall
          buildKitchen(interiorGroup, undefined, undefined, 1.85, true);

          // Front-Left: Living Room Lounge with detailed sofa against LEFT wall facing EAST (+X),
          // coffee table in center, area rug, and TV console mounted on the wall of the RIGHT side of the walkway (X = coreWidth / 2)
          // just before the entrance of the first room on your right (Bedroom 2, frontDoorZ = 0.65m)
          // In the 40ft flagship expandable (depth 11.8m), positioned with generous room door clearance (tvWallZ = 4.20m)
          // so it sits proudly on the solid right walkway corridor wall with >40cm clearance from the bedroom door
          const tvWallZ = is40ft ? 4.20 : (is30ft ? 2.30 : 1.90);
          buildLiving(interiorGroup, {
            sX: leftWingCenterX,
            sZ: tvWallZ,
            sW: is40ft ? 2.10 : 1.95,
            facing: 'east',
            tvOnWall: true,
            tvWallX: coreWidth / 2, // Right side of walkway (+1.10m)
            tvWallZ: tvWallZ,
            mediaWallLength: 1.70,
            hasExistingWall: true,
          });
          break;
        }

        case '3-bed-split-1-bath': {
          // =================================================================
          // PLAN 2: 3 BEDROOMS, 1 RESTROOM, 1 LIVING ROOM (SPLIT-WING)
          // =================================================================
          if (is40ft) {
            // -----------------------------------------------------------------
            // 40FT FLAGSHIP 3-BEDROOM EXPANDABLE LAYOUT (11.8m Length, 3 Bays)
            // - Right Wing: 3 Private Enclosed Bedroom Suites (Rear, Mid, Front)
            //   separated at structural column posts Z = -1.97m and Z = +1.97m.
            //   Each bedroom has its own private door and dedicated side window!
            // - Left Wing: 11.8m Great Room with Chef's Kitchen, Dining Table,
            //   Living Room Lounge with 3-seater sofa & 65" TV, and Executive Study
            // - Central Spine: Bathroom Pod + Central Corridor + Main Patio Entry
            // -----------------------------------------------------------------
            const rightWingWidth = rightWallX - coreWidth / 2;
            const rightDividerX = coreWidth / 2 + rightWingWidth / 2;

            // 1. Two Transverse Divider Walls on Right Wing at Structural Posts Z = -1.97m & Z = +1.97m
            addWallSegment(partGroup, rightDividerX, height / 2 + 0.15, -1.97, rightWingWidth, height, intWallT);
            addWallSegment(partGroup, rightDividerX, height / 2 + 0.15, 1.97, rightWingWidth, height, intWallT);

            // 2. Right Corridor Partition along X = coreWidth / 2 with 3 Private Bedroom Doors
            const b1DoorZ = -2.55;
            const b2DoorZ = -0.50;
            const b3DoorZ = 2.55;

            // Segment 1: from rear wall (-5.90) to Bed 1 Door
            addWallSegment(partGroup, coreWidth / 2, height / 2 + 0.15, (zRear + (b1DoorZ - 0.41)) / 2, intWallT, height, (b1DoorZ - 0.41) - zRear);
            addDoorOpening(partGroup, coreWidth / 2, b1DoorZ, 0.82, 2.10, true, true);

            // Segment 2: between Bed 1 Door and Post 1 (-1.97) to Bed 2 Door
            addWallSegment(partGroup, coreWidth / 2, height / 2 + 0.15, (b1DoorZ + 0.41 + (b2DoorZ - 0.41)) / 2, intWallT, height, (b2DoorZ - 0.41) - (b1DoorZ + 0.41));
            addDoorOpening(partGroup, coreWidth / 2, b2DoorZ, 0.82, 2.10, true, true);

            // Segment 3: between Bed 2 Door and Bed 3 Door
            addWallSegment(partGroup, coreWidth / 2, height / 2 + 0.15, (b2DoorZ + 0.41 + (b3DoorZ - 0.41)) / 2, intWallT, height, (b3DoorZ - 0.41) - (b2DoorZ + 0.41));
            addDoorOpening(partGroup, coreWidth / 2, b3DoorZ, 0.82, 2.10, true, true);

            // Segment 4: from Bed 3 Door to front wall (+5.90)
            addWallSegment(partGroup, coreWidth / 2, height / 2 + 0.15, (b3DoorZ + 0.41 + zFront) / 2, intWallT, height, zFront - (b3DoorZ + 0.41));

            // 3. Right Wing Bedroom Suites (3 Bedrooms aligned with the 3 side windows)
            // Bedroom 1 (Master Bedroom, Rear-Right, Bay 1):
            buildBedSuite(interiorGroup, {
              x: rightWingCenterX,
              z: -4.80,
              headZ: zRear + 0.08,
              bedW: 1.35,
              bedL: 1.95,
              dirZ: 1,
              hasNightstands: true,
              hasWardrobe: Boolean(state.hasWardrobe),
              wardrobeX: rightWallX - 0.26,
              wardrobeZ: -3.30,
              wardrobeW: 0.80,
              wardrobeD: 0.50,
              isWardrobeAlongZ: true,
            });

            // Bedroom 2 (Middle-Right, Bay 2):
            buildBedSuite(interiorGroup, {
              x: rightWingCenterX,
              z: -0.90,
              headZ: -1.97 + 0.08,
              bedW: 1.30,
              bedL: 1.90,
              dirZ: 1,
              hasNightstands: true,
              hasWardrobe: Boolean(state.hasWardrobe),
              wardrobeX: rightWallX - 0.26,
              wardrobeZ: 0.85,
              wardrobeW: 0.80,
              wardrobeD: 0.50,
              isWardrobeAlongZ: true,
            });

            // Bedroom 3 (Front-Right, Bay 3):
            buildBedSuite(interiorGroup, {
              x: rightWingCenterX,
              z: 4.80,
              headZ: zFront - 0.08,
              bedW: 1.30,
              bedL: 1.90,
              dirZ: -1,
              hasNightstands: true,
              hasWardrobe: Boolean(state.hasWardrobe),
              wardrobeX: rightWallX - 0.26,
              wardrobeZ: 3.30,
              wardrobeW: 0.80,
              wardrobeD: 0.50,
              isWardrobeAlongZ: true,
            });

            // 4. Left Wing 11.8m Great Room:
            // Top: Chef's Kitchen & Dining
            buildKitchen(interiorGroup, undefined, undefined, 1.80, true);
            buildDining(interiorGroup, leftWingCenterX, -3.20, 6);

            // Middle: Living Room Lounge with 3-Seater Sofa & 65" TV (Positioned clear of Bedroom 2 door at Z = -0.50m)
            const tvZ_3bed = 0.96;
            buildLiving(interiorGroup, {
              sX: leftWingCenterX,
              sZ: tvZ_3bed,
              sW: 2.15,
              facing: 'east',
              tvOnWall: true,
              tvWallX: coreWidth / 2,
              tvWallZ: tvZ_3bed,
              mediaWallLength: 1.70,
              hasExistingWall: true,
            });

            // Front: Executive Study & Foyer
            const deskGeo = new THREE.BoxGeometry(1.30, 0.76, 0.60);
            const deskMesh = new THREE.Mesh(deskGeo, materials.cabinetMaterial);
            deskMesh.position.set(leftWingCenterX, 0.15 + 0.76 / 2, 3.80);
            deskMesh.castShadow = true;
            const chairGeo = new THREE.BoxGeometry(0.50, 0.85, 0.50);
            const chairMesh = new THREE.Mesh(chairGeo, materials.chassisMaterial);
            chairMesh.position.set(leftWingCenterX, 0.15 + 0.85 / 2, 4.30);
            chairMesh.castShadow = true;
            interiorGroup.add(deskMesh, chairMesh);
          } else {
            // Standard 20ft / 30ft Left Wing: Kitchen/Dining (Rear-Left), Divider Wall, Bedroom 1 (Front-Left)
            const leftWingWidth = Math.abs(leftWallX - (-coreWidth / 2));
            const leftDividerX = (-coreWidth / 2 + leftWallX) / 2;
            addWallSegment(partGroup, leftDividerX, height / 2 + 0.15, leftDividerZ, leftWingWidth, height, intWallT);

            // Corridor partition along X = -coreWidth / 2 with private door to Bed 1
            const b1DoorZ = leftDividerZ + 0.55;
            addWallSegment(partGroup, -coreWidth / 2, height / 2 + 0.15, (leftDividerZ + b1DoorZ - 0.41) / 2, intWallT, height, (b1DoorZ - 0.41) - leftDividerZ);
            addDoorOpening(partGroup, -coreWidth / 2, b1DoorZ, 0.82, 2.10, true, true);
            addWallSegment(partGroup, -coreWidth / 2, height / 2 + 0.15, (b1DoorZ + 0.41 + zFront) / 2, intWallT, height, zFront - (b1DoorZ + 0.41));

            // Right Wing: Divider Wall with Bed 2 (Rear) & Bed 3 (Front)
            const rightWingWidth = rightWallX - coreWidth / 2;
            const rightDividerX = coreWidth / 2 + rightWingWidth / 2;
            addWallSegment(partGroup, rightDividerX, height / 2 + 0.15, rightDividerZ, rightWingWidth, height, intWallT);

            const rDoor1Z = rightDividerZ - 0.55;
            const rDoor2Z = rightDividerZ + 0.55;
            addWallSegment(partGroup, coreWidth / 2, height / 2 + 0.15, (zRear + rDoor1Z - 0.41) / 2, intWallT, height, (rDoor1Z - 0.41) - zRear);
            addDoorOpening(partGroup, coreWidth / 2, rDoor1Z, 0.82, 2.10, true, true);
            addWallSegment(partGroup, coreWidth / 2, height / 2 + 0.15, (rDoor1Z + 0.41 + rightDividerZ) / 2, intWallT, height, rightDividerZ - (rDoor1Z + 0.41));
            addDoorOpening(partGroup, coreWidth / 2, rDoor2Z, 0.82, 2.10, true, true);
            addWallSegment(partGroup, coreWidth / 2, height / 2 + 0.15, (rDoor2Z + 0.41 + zFront) / 2, intWallT, height, zFront - (rDoor2Z + 0.41));

            // Furniture:
            buildKitchen(interiorGroup, undefined, undefined, 1.45, true);
            buildDining(interiorGroup, leftWingCenterX, -0.65, 4);

            // Bottom-Left Bedroom 1: Bed headboard against front wall, doorway into open foyer
            buildBedSuite(interiorGroup, {
              x: leftWingCenterX,
              z: zFront - 0.08 - 1.85 / 2,
              headZ: zFront - 0.08,
              bedW: 1.25,
              bedL: 1.85,
              dirZ: -1,
              hasNightstands: true,
              hasWardrobe: Boolean(state.hasWardrobe),
              wardrobeX: leftWallX + 0.26,
              wardrobeZ: b1DoorZ,
              wardrobeW: 0.80,
              wardrobeD: 0.50,
              isWardrobeAlongZ: true,
            });

            // Top-Right Bedroom 2: Bed headboard against rear wall, doorway into open foyer
            buildBedSuite(interiorGroup, {
              x: rightWingCenterX,
              z: zRear + 0.08 + 1.85 / 2,
              headZ: zRear + 0.08,
              bedW: 1.25,
              bedL: 1.85,
              dirZ: 1,
              hasNightstands: true,
              hasWardrobe: Boolean(state.hasWardrobe),
              wardrobeX: rightWallX - 0.26,
              wardrobeZ: rDoor1Z,
              wardrobeW: 0.80,
              wardrobeD: 0.50,
              isWardrobeAlongZ: true,
            });

            // Bottom-Right Bedroom 3: Bed headboard against front wall, doorway into open foyer
            buildBedSuite(interiorGroup, {
              x: rightWingCenterX,
              z: zFront - 0.08 - 1.85 / 2,
              headZ: zFront - 0.08,
              bedW: 1.25,
              bedL: 1.85,
              dirZ: -1,
              hasNightstands: true,
              hasWardrobe: Boolean(state.hasWardrobe),
              wardrobeX: rightWallX - 0.26,
              wardrobeZ: rDoor2Z,
              wardrobeW: 0.80,
              wardrobeD: 0.50,
              isWardrobeAlongZ: true,
            });
          }
          break;
        }

        case '3-bed-kitchen-lounge': {
          // =================================================================
          // PLAN 3: 3 BEDROOMS, 1 RESTROOM, 1 LIVING (PENINSULA KITCHEN)
          // =================================================================
          if (is40ft) {
            // 40FT Dual-Wing 3-Bedroom Suite:
            // - Master Bedroom 1 in Rear-Left Bay (Z = -5.90 to -1.97)
            // - Peninsula Bar & Dining in Mid-Left Bay (Z = -1.97 to +1.97)
            // - Front Living Room Lounge in Front-Left Bay (Z = +1.97 to +5.90)
            // - Bedroom 2 (Rear-Right) & Bedroom 3 (Front-Right)
            // - Mid-Right Bay: Media Study & Work Nook
            const leftWingWidth = Math.abs(leftWallX - (-coreWidth / 2));
            const leftDividerX = (-coreWidth / 2 + leftWallX) / 2;
            const rightWingWidth = rightWallX - coreWidth / 2;
            const rightDividerX = coreWidth / 2 + rightWingWidth / 2;

            // Master Suite Wall on Left Wing at Post 1 (Z = -1.97m)
            addWallSegment(partGroup, leftDividerX, height / 2 + 0.15, -1.97, leftWingWidth, height, intWallT);
            const mDoorZ = -2.55;
            addWallSegment(partGroup, -coreWidth / 2, height / 2 + 0.15, (zRear + (mDoorZ - 0.41)) / 2, intWallT, height, (mDoorZ - 0.41) - zRear);
            addDoorOpening(partGroup, -coreWidth / 2, mDoorZ, 0.82, 2.10, true, true);
            addWallSegment(partGroup, -coreWidth / 2, height / 2 + 0.15, (mDoorZ + 0.41 + -1.97) / 2, intWallT, height, -1.97 - (mDoorZ + 0.41));

            // Right Wing Dividers at Posts Z = -1.97m and Z = +1.97m
            addWallSegment(partGroup, rightDividerX, height / 2 + 0.15, -1.97, rightWingWidth, height, intWallT);
            addWallSegment(partGroup, rightDividerX, height / 2 + 0.15, 1.97, rightWingWidth, height, intWallT);

            const rDoor1Z = -2.55;
            const rDoor3Z = 2.55;
            addWallSegment(partGroup, coreWidth / 2, height / 2 + 0.15, (zRear + (rDoor1Z - 0.41)) / 2, intWallT, height, (rDoor1Z - 0.41) - zRear);
            addDoorOpening(partGroup, coreWidth / 2, rDoor1Z, 0.82, 2.10, true, true);
            addWallSegment(partGroup, coreWidth / 2, height / 2 + 0.15, (rDoor1Z + 0.41 + (rDoor3Z - 0.41)) / 2, intWallT, height, (rDoor3Z - 0.41) - (rDoor1Z + 0.41));
            addDoorOpening(partGroup, coreWidth / 2, rDoor3Z, 0.82, 2.10, true, true);
            addWallSegment(partGroup, coreWidth / 2, height / 2 + 0.15, (rDoor3Z + 0.41 + zFront) / 2, intWallT, height, zFront - (rDoor3Z + 0.41));

            // Furniture:
            // Master Bedroom 1 (Rear-Left):
            buildBedSuite(interiorGroup, {
              x: leftWingCenterX,
              z: -4.80,
              headZ: zRear + 0.08,
              bedW: 1.35,
              bedL: 1.95,
              dirZ: 1,
              hasNightstands: true,
              hasWardrobe: Boolean(state.hasWardrobe),
              wardrobeX: leftWallX + 0.26,
              wardrobeZ: -3.30,
              wardrobeW: 0.80,
              wardrobeD: 0.50,
              isWardrobeAlongZ: true,
            });

            // Kitchen Peninsula in Middle-Left Bay
            const pWidth = leftWingWidth - 0.35;
            const pCounter = new THREE.Mesh(new THREE.BoxGeometry(pWidth, 0.88, 0.54), materials.countertopMaterial);
            pCounter.position.set(leftDividerX - 0.08, 0.15 + 0.44, -0.20);
            pCounter.castShadow = true;
            [-0.22, 0.08].forEach((px) => {
              const ring = new THREE.Mesh(new THREE.RingGeometry(0.065, 0.08, 16), materials.ledStripMaterial);
              ring.rotation.x = -Math.PI / 2;
              ring.position.set(leftDividerX - 0.08 + px, 0.15 + 0.88 + 0.015, -0.20);
              interiorGroup.add(ring);
            });
            interiorGroup.add(pCounter);

            // Front Living Room Lounge (Positioned at Z = 4.20m with >40cm clearance from Bedroom 3 door at Z = 2.55m)
            const tvZ_lounge = 4.20;
            buildLiving(interiorGroup, {
              sX: leftWingCenterX,
              sZ: tvZ_lounge,
              sW: 2.10,
              facing: 'east',
              tvOnWall: true,
              tvWallX: coreWidth / 2,
              tvWallZ: tvZ_lounge,
              mediaWallLength: 1.70,
              hasExistingWall: true,
            });

            // Bedroom 2 (Rear-Right):
            buildBedSuite(interiorGroup, {
              x: rightWingCenterX,
              z: -4.80,
              headZ: zRear + 0.08,
              bedW: 1.35,
              bedL: 1.95,
              dirZ: 1,
              hasNightstands: true,
              hasWardrobe: Boolean(state.hasWardrobe),
              wardrobeX: rightWallX - 0.26,
              wardrobeZ: -3.30,
              wardrobeW: 0.80,
              wardrobeD: 0.50,
              isWardrobeAlongZ: true,
            });

            // Mid-Right Work Desk / Media Nook
            const nookDesk = new THREE.Mesh(new THREE.BoxGeometry(1.40, 0.76, 0.60), materials.cabinetMaterial);
            nookDesk.position.set(rightWingCenterX, 0.15 + 0.76 / 2, 0.00);
            interiorGroup.add(nookDesk);

            // Bedroom 3 (Front-Right):
            buildBedSuite(interiorGroup, {
              x: rightWingCenterX,
              z: 4.80,
              headZ: zFront - 0.08,
              bedW: 1.35,
              bedL: 1.90,
              dirZ: -1,
              hasNightstands: true,
              hasWardrobe: Boolean(state.hasWardrobe),
              wardrobeX: rightWallX - 0.26,
              wardrobeZ: 3.30,
              wardrobeW: 0.80,
              wardrobeD: 0.50,
              isWardrobeAlongZ: true,
            });
          } else {
            // Standard 20ft / 30ft Left Wing: Bedroom 1 (Rear), Kitchen Peninsula divider in middle, Living Lounge (Front)
            const leftWingWidth = Math.abs(leftWallX - (-coreWidth / 2));
            const leftDividerX = (-coreWidth / 2 + leftWallX) / 2;
            const kDivZ = -0.32;
            addWallSegment(partGroup, leftDividerX, height / 2 + 0.15, kDivZ, leftWingWidth, height, intWallT);

            // Corridor partition with door to Bedroom 1 (near divider wall so it never overlaps bed)
            const b1DoorZ = kDivZ - 0.55;
            addWallSegment(partGroup, -coreWidth / 2, height / 2 + 0.15, (zRear + b1DoorZ - 0.41) / 2, intWallT, height, (b1DoorZ - 0.41) - zRear);
            addDoorOpening(partGroup, -coreWidth / 2, b1DoorZ, 0.82, 2.10, true, true);
            addWallSegment(partGroup, -coreWidth / 2, height / 2 + 0.15, (b1DoorZ + 0.41 + kDivZ) / 2, intWallT, height, kDivZ - (b1DoorZ + 0.41));

            // Right Wing: Divider Wall with Bed 2 (Rear) & Bed 3 (Front)
            const rightWingWidth = rightWallX - coreWidth / 2;
            const rightDividerX = coreWidth / 2 + rightWingWidth / 2;
            addWallSegment(partGroup, rightDividerX, height / 2 + 0.15, rightDividerZ, rightWingWidth, height, intWallT);

            const rDoor1Z = rightDividerZ - 0.55;
            const rDoor2Z = rightDividerZ + 0.55;
            addWallSegment(partGroup, coreWidth / 2, height / 2 + 0.15, (zRear + rDoor1Z - 0.41) / 2, intWallT, height, (rDoor1Z - 0.41) - zRear);
            addDoorOpening(partGroup, coreWidth / 2, rDoor1Z, 0.82, 2.10, true, true);
            addWallSegment(partGroup, coreWidth / 2, height / 2 + 0.15, (rDoor1Z + 0.41 + rightDividerZ) / 2, intWallT, height, rightDividerZ - (rDoor1Z + 0.41));
            addDoorOpening(partGroup, coreWidth / 2, rDoor2Z, 0.82, 2.10, true, true);
            addWallSegment(partGroup, coreWidth / 2, height / 2 + 0.15, (rDoor2Z + 0.41 + zFront) / 2, intWallT, height, zFront - (rDoor2Z + 0.41));

            // Furniture:
            buildBedSuite(interiorGroup, {
              x: leftWingCenterX,
              z: zRear + 0.08 + 1.85 / 2,
              headZ: zRear + 0.08,
              bedW: 1.25,
              bedL: 1.85,
              dirZ: 1,
              hasNightstands: true,
              hasWardrobe: Boolean(state.hasWardrobe),
              wardrobeX: leftWallX + 0.26,
              wardrobeZ: b1DoorZ,
              wardrobeW: 0.80,
              wardrobeD: 0.50,
              isWardrobeAlongZ: true,
            });

            // Kitchen Peninsula Counter with Induction Burners & Bar Stools
            const pWidth = leftWingWidth - 0.35;
            const pCounter = new THREE.Mesh(new THREE.BoxGeometry(pWidth, 0.88, 0.54), materials.countertopMaterial);
            pCounter.position.set(leftDividerX - 0.08, 0.15 + 0.44, kDivZ + 0.32);
            pCounter.castShadow = true;
            [-0.22, 0.08].forEach((px) => {
              const ring = new THREE.Mesh(new THREE.RingGeometry(0.065, 0.08, 16), materials.ledStripMaterial);
              ring.rotation.x = -Math.PI / 2;
              ring.position.set(leftDividerX - 0.08 + px, 0.15 + 0.88 + 0.015, kDivZ + 0.32);
              interiorGroup.add(ring);
            });
            interiorGroup.add(pCounter);

            // Front-Left Living Lounge: Sofa against left exterior wall facing EAST (+X), coffee table, rug,
            // and TV console mounted on the wall of the RIGHT side of the walkway just before Bedroom 3 entrance
            const tvWallZ = is30ft ? 2.30 : 1.90;
            buildLiving(interiorGroup, {
              sX: leftWingCenterX,
              sZ: tvWallZ,
              sW: 1.65,
              facing: 'east',
              tvOnWall: true,
              tvWallX: coreWidth / 2,
              tvWallZ: tvWallZ,
              mediaWallLength: 1.70,
              hasExistingWall: true,
            });

            // Bedroom 2 (Rear-Right) & Bedroom 3 (Front-Right): Headboards at end walls, doors never overlap beds
            buildBedSuite(interiorGroup, {
              x: rightWingCenterX,
              z: zRear + 0.08 + 1.85 / 2,
              headZ: zRear + 0.08,
              bedW: 1.25,
              bedL: 1.85,
              dirZ: 1,
              hasNightstands: true,
              hasWardrobe: Boolean(state.hasWardrobe),
              wardrobeX: rightWallX - 0.26,
              wardrobeZ: rDoor1Z,
              wardrobeW: 0.80,
              wardrobeD: 0.50,
              isWardrobeAlongZ: true,
            });
            buildBedSuite(interiorGroup, {
              x: rightWingCenterX,
              z: zFront - 0.08 - 1.85 / 2,
              headZ: zFront - 0.08,
              bedW: 1.25,
              bedL: 1.85,
              dirZ: -1,
              hasNightstands: true,
              hasWardrobe: Boolean(state.hasWardrobe),
              wardrobeX: rightWallX - 0.26,
              wardrobeZ: rDoor2Z,
              wardrobeW: 0.80,
              wardrobeD: 0.50,
              isWardrobeAlongZ: true,
            });
          }
          break;
        }

        case '1-bed-grand-dining': {
          // =================================================================
          // PLAN 4: 1 BEDROOM, 1 RESTROOM, 1 LIVING ROOM (GRAND DINING)
          // =================================================================
          // Right Wing: Partition enclosing Master Suite at Rear-Right
          const rightWingWidth = rightWallX - coreWidth / 2;
          const rightDividerX = coreWidth / 2 + rightWingWidth / 2;
          const masterZEnd = -0.32;
          addWallSegment(partGroup, rightDividerX, height / 2 + 0.15, masterZEnd, rightWingWidth, height, intWallT);

          // Corridor wall enclosing master suite with private door near masterZEnd (never overlapping bed)
          const mDoorZ = masterZEnd - 0.55;
          addWallSegment(partGroup, coreWidth / 2, height / 2 + 0.15, (zRear + mDoorZ - 0.41) / 2, intWallT, height, (mDoorZ - 0.41) - zRear);
          addDoorOpening(partGroup, coreWidth / 2, mDoorZ, 0.82, 2.10, true, true);
          addWallSegment(partGroup, coreWidth / 2, height / 2 + 0.15, (mDoorZ + 0.41 + masterZEnd) / 2, intWallT, height, masterZEnd - (mDoorZ + 0.41));

          // Master Bed Suite (Rear-Right): King bed at rear wall, dual nightstands, wardrobe
          buildBedSuite(interiorGroup, {
            x: rightWingCenterX,
            z: zRear + 0.08 + 1.95 / 2,
            headZ: zRear + 0.08,
            bedW: 1.50,
            bedL: 1.95,
            dirZ: 1,
            hasNightstands: true,
            hasWardrobe: Boolean(state.hasWardrobe),
            wardrobeX: rightWallX - 0.26,
            wardrobeZ: mDoorZ,
            wardrobeW: 0.80,
            wardrobeD: 0.50,
            isWardrobeAlongZ: true,
          });

          // Left Wing: Extended Linear Gourmet Kitchen with full array of cabinets, sink, cooktop, fridge along rear wall
          buildKitchen(interiorGroup, undefined, undefined, 1.85, true);

          // Center Spine / Great Hall: Grand 8-Person Banquet Dining Table with 8 chairs & runner
          buildDining(interiorGroup, 0, 0.65, 8);

          // Front-Right Wing: Open Sunlit Living Lounge with sofa, coffee table, and area rug
          buildLiving(interiorGroup, {
            sX: rightWingCenterX,
            sZ: 1.20,
            sW: 1.75,
            facing: 'south',
            tvOnWall: false,
          });
          break;
        }

        case '1-bed-studio-suite': {
          // =================================================================
          // PLAN 5: 1 BEDROOM, 1 RESTROOM, 1 LIVING ROOM (EXECUTIVE STUDIO)
          // =================================================================
          // Right Wing: Dedicated Enclosed Master Suite & Executive Office
          const rightWingWidth = rightWallX - coreWidth / 2;
          const mDoorZ = -0.45;
          addWallSegment(partGroup, coreWidth / 2, height / 2 + 0.15, (zRear + mDoorZ - 0.45) / 2, intWallT, height, mDoorZ - 0.45 - zRear);
          addDoorOpening(partGroup, coreWidth / 2, mDoorZ, 0.90, 2.10, true, true);
          addWallSegment(partGroup, coreWidth / 2, height / 2 + 0.15, (mDoorZ + 0.45 + zFront) / 2, intWallT, height, zFront - (mDoorZ + 0.45));

          // Right Wing Furniture:
          // King Bed at rear with headboard against rear wall
          buildBedSuite(interiorGroup, {
            x: rightWingCenterX,
            z: zRear + 0.08 + 1.95 / 2,
            headZ: zRear + 0.08,
            bedW: 1.50,
            bedL: 1.95,
            dirZ: 1,
            hasNightstands: true,
            hasWardrobe: Boolean(state.hasWardrobe),
            wardrobeX: rightWallX - 0.26,
            wardrobeZ: 0.10,
            wardrobeW: 0.90,
            wardrobeD: 0.50,
            isWardrobeAlongZ: true,
          });

          // Executive Work Desk & Ergonomic Swivel Chair overlooking the front window
          const desk = new THREE.Mesh(new THREE.BoxGeometry(1.20, 0.04, 0.58), materials.sofaWoodFrameMaterial);
          desk.position.set(rightWingCenterX, 0.15 + 0.74, zFront - 0.65);
          desk.castShadow = true;

          // Laptop on desk
          const laptopBase = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.01, 0.20), materials.metalTrimMaterial);
          laptopBase.position.set(rightWingCenterX, 0.15 + 0.765, zFront - 0.65);
          const laptopScreen = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.18, 0.01), materials.applianceGlassMaterial);
          laptopScreen.position.set(rightWingCenterX, 0.15 + 0.85, zFront - 0.74);
          laptopScreen.rotation.x = -0.18;

          // Ergonomic Swivel Chair
          const chairSeat = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.06, 0.44), materials.sofaBoucleMaterial);
          chairSeat.position.set(rightWingCenterX, 0.15 + 0.46, zFront - 1.10);
          const chairBack = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.42, 0.04), materials.sofaBoucleMaterial);
          chairBack.position.set(rightWingCenterX, 0.15 + 0.68, zFront - 1.30);
          const chairBase = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.24, 0.42, 12), materials.metalTrimMaterial);
          chairBase.position.set(rightWingCenterX, 0.15 + 0.21, zFront - 1.10);

          interiorGroup.add(desk, laptopBase, laptopScreen, chairSeat, chairBack, chairBase);

          // Left Wing: Chef's Kitchen (Rear) + 4-Person Dining Nook (Front)
          buildKitchen(interiorGroup, undefined, undefined, 1.80, true);
          buildDining(interiorGroup, leftWingCenterX, 1.15, 4);

          // Wall-mounted TV Credenza on corridor partition (Optional Add-on)
          if (Boolean(state.hasTvConsole)) {
            const tvX = -coreWidth / 2 + 0.03;
            const tvScreen = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.72, 1.20), materials.applianceGlassMaterial);
            tvScreen.position.set(tvX, 0.15 + 1.30, 0.65);
            const credenza = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.28, 1.30), materials.cabinetMaterial);
            credenza.position.set(tvX + 0.12, 0.15 + 0.42, 0.65);
            interiorGroup.add(tvScreen, credenza);
          }
          break;
        }

        case '4-bed-quad-suite': {
          // =================================================================
          // PLAN 6: 4 BEDROOMS, 1 RESTROOM (QUAD-SUITE)
          // =================================================================
          if (is40ft) {
            // -----------------------------------------------------------------
            // 40FT FLAGSHIP 4-BEDROOM EXPANDABLE LAYOUT (11.8m Length, 3 Bays)
            // - Right Wing: 3 Private Enclosed Bedroom Suites (Rear, Mid, Front)
            //   separated at structural column posts Z = -1.97m and Z = +1.97m.
            //   Each bedroom has its own private door and dedicated side window!
            // - Left Wing:
            //   * Rear Bay (Bay 1): Chef's Kitchen & 4-Person Dining Table
            //   * Middle Bay (Bay 2): Living Room Lounge with 3-Seater Sofa & 65" TV
            //   * Front Bay (Bay 3): Enclosed 4th Bedroom Suite with private door,
            //     queen bed, wardrobe, and dedicated side window
            // - Central Spine: Bathroom Pod + Central Corridor + Main Patio Entry
            // -----------------------------------------------------------------
            const rightWingWidth = rightWallX - coreWidth / 2;
            const rightDividerX = coreWidth / 2 + rightWingWidth / 2;

            // 1. Two Transverse Divider Walls on Right Wing at Structural Posts Z = -1.97m & Z = +1.97m
            addWallSegment(partGroup, rightDividerX, height / 2 + 0.15, -1.97, rightWingWidth, height, intWallT);
            addWallSegment(partGroup, rightDividerX, height / 2 + 0.15, 1.97, rightWingWidth, height, intWallT);

            // 2. Right Corridor Partition along X = coreWidth / 2 with 3 Private Bedroom Doors
            const b1DoorZ = -2.55;
            const b2DoorZ = -0.50;
            const b3DoorZ = 2.55;

            // Segment 1: from rear wall (-5.90) to Bed 1 Door
            addWallSegment(partGroup, coreWidth / 2, height / 2 + 0.15, (zRear + (b1DoorZ - 0.41)) / 2, intWallT, height, (b1DoorZ - 0.41) - zRear);
            addDoorOpening(partGroup, coreWidth / 2, b1DoorZ, 0.82, 2.10, true, true);

            // Segment 2: between Bed 1 Door and Bed 2 Door
            addWallSegment(partGroup, coreWidth / 2, height / 2 + 0.15, (b1DoorZ + 0.41 + (b2DoorZ - 0.41)) / 2, intWallT, height, (b2DoorZ - 0.41) - (b1DoorZ + 0.41));
            addDoorOpening(partGroup, coreWidth / 2, b2DoorZ, 0.82, 2.10, true, true);

            // Segment 3: between Bed 2 Door and Bed 3 Door
            addWallSegment(partGroup, coreWidth / 2, height / 2 + 0.15, (b2DoorZ + 0.41 + (b3DoorZ - 0.41)) / 2, intWallT, height, (b3DoorZ - 0.41) - (b2DoorZ + 0.41));
            addDoorOpening(partGroup, coreWidth / 2, b3DoorZ, 0.82, 2.10, true, true);

            // Segment 4: from Bed 3 Door to front wall (+5.90)
            addWallSegment(partGroup, coreWidth / 2, height / 2 + 0.15, (b3DoorZ + 0.41 + zFront) / 2, intWallT, height, zFront - (b3DoorZ + 0.41));

            // 3. Right Wing Bedroom Suites (3 Bedrooms aligned with the 3 side windows)
            // Bedroom 1 (Master Bedroom, Rear-Right, Bay 1):
            buildBedSuite(interiorGroup, {
              x: rightWingCenterX,
              z: -4.80,
              headZ: zRear + 0.08,
              bedW: 1.35,
              bedL: 1.95,
              dirZ: 1,
              hasNightstands: true,
              hasWardrobe: Boolean(state.hasWardrobe),
              wardrobeX: rightWallX - 0.26,
              wardrobeZ: -3.30,
              wardrobeW: 0.80,
              wardrobeD: 0.50,
              isWardrobeAlongZ: true,
            });

            // Bedroom 2 (Middle-Right, Bay 2):
            buildBedSuite(interiorGroup, {
              x: rightWingCenterX,
              z: -0.90,
              headZ: -1.97 + 0.08,
              bedW: 1.30,
              bedL: 1.90,
              dirZ: 1,
              hasNightstands: true,
              hasWardrobe: Boolean(state.hasWardrobe),
              wardrobeX: rightWallX - 0.26,
              wardrobeZ: 0.85,
              wardrobeW: 0.80,
              wardrobeD: 0.50,
              isWardrobeAlongZ: true,
            });

            // Bedroom 3 (Front-Right, Bay 3):
            buildBedSuite(interiorGroup, {
              x: rightWingCenterX,
              z: 4.80,
              headZ: zFront - 0.08,
              bedW: 1.30,
              bedL: 1.90,
              dirZ: -1,
              hasNightstands: true,
              hasWardrobe: Boolean(state.hasWardrobe),
              wardrobeX: rightWallX - 0.26,
              wardrobeZ: 3.30,
              wardrobeW: 0.80,
              wardrobeD: 0.50,
              isWardrobeAlongZ: true,
            });

            // 4. Left Wing:
            const leftWingWidth = Math.abs(leftWallX - (-coreWidth / 2));
            const leftDividerX = (-coreWidth / 2 + leftWallX) / 2;

            // Partition Wall enclosing Bedroom 4 in Bay 3 (Z = 1.97m)
            addWallSegment(partGroup, leftDividerX, height / 2 + 0.15, 1.97, leftWingWidth, height, intWallT);

            // Corridor Partition Wall along X = -coreWidth / 2 for Bedroom 4 Door
            const b4DoorZ = 2.55;
            addWallSegment(partGroup, -coreWidth / 2, height / 2 + 0.15, (1.97 + (b4DoorZ - 0.41)) / 2, intWallT, height, (b4DoorZ - 0.41) - 1.97);
            addDoorOpening(partGroup, -coreWidth / 2, b4DoorZ, 0.82, 2.10, true, true);
            addWallSegment(partGroup, -coreWidth / 2, height / 2 + 0.15, (b4DoorZ + 0.41 + zFront) / 2, intWallT, height, zFront - (b4DoorZ + 0.41));

            // Bedroom 4 (Front-Left Suite, Bay 3):
            buildBedSuite(interiorGroup, {
              x: leftWingCenterX,
              z: 4.80,
              headZ: zFront - 0.08,
              bedW: 1.30,
              bedL: 1.90,
              dirZ: -1,
              hasNightstands: true,
              hasWardrobe: Boolean(state.hasWardrobe),
              wardrobeX: leftWallX + 0.26,
              wardrobeZ: 3.30,
              wardrobeW: 0.80,
              wardrobeD: 0.50,
              isWardrobeAlongZ: true,
            });

            // Rear Bay: Chef's Kitchen & 4-Person Dining
            buildKitchen(interiorGroup, undefined, undefined, 1.80, true);
            buildDining(interiorGroup, leftWingCenterX, -3.20, 4);

            // Middle Bay: Living Room Lounge with 3-Seater Sofa & 65" TV (Positioned at Z = 0.96m to cleanly clear Bedroom 2 door at Z = -0.50m)
            const tvZ_4bed = 0.96;
            buildLiving(interiorGroup, {
              sX: leftWingCenterX,
              sZ: tvZ_4bed,
              sW: 2.15,
              facing: 'east',
              tvOnWall: true,
              tvWallX: coreWidth / 2,
              tvWallZ: tvZ_4bed,
              mediaWallLength: 1.70,
              hasExistingWall: true,
            });
          } else {
            // Standard 20ft / 30ft Quad Dormitory Plan
            // Left Wing: Divider Wall separating Bed 1 (Rear) from Bed 2 (Front)
            const leftWingWidth = Math.abs(leftWallX - (-coreWidth / 2));
            const leftDividerX = (-coreWidth / 2 + leftWallX) / 2;
            addWallSegment(partGroup, leftDividerX, height / 2 + 0.15, leftDividerZ, leftWingWidth, height, intWallT);

            // Left corridor wall with 2 private doors near divider wall (never overlapping beds)
            const lDoor1Z = leftDividerZ - 0.55;
            const lDoor2Z = leftDividerZ + 0.55;
            addWallSegment(partGroup, -coreWidth / 2, height / 2 + 0.15, (zRear + lDoor1Z - 0.41) / 2, intWallT, height, (lDoor1Z - 0.41) - zRear);
            addDoorOpening(partGroup, -coreWidth / 2, lDoor1Z, 0.82, 2.10, true, true);
            addWallSegment(partGroup, -coreWidth / 2, height / 2 + 0.15, (lDoor1Z + 0.41 + leftDividerZ) / 2, intWallT, height, leftDividerZ - (lDoor1Z + 0.41));
            addDoorOpening(partGroup, -coreWidth / 2, lDoor2Z, 0.82, 2.10, true, true);
            addWallSegment(partGroup, -coreWidth / 2, height / 2 + 0.15, (lDoor2Z + 0.41 + zFront) / 2, intWallT, height, zFront - (lDoor2Z + 0.41));

            // Right Wing: Divider Wall separating Bed 3 (Rear) from Bed 4 (Front)
            const rightWingWidth = rightWallX - coreWidth / 2;
            const rightDividerX = coreWidth / 2 + rightWingWidth / 2;
            addWallSegment(partGroup, rightDividerX, height / 2 + 0.15, rightDividerZ, rightWingWidth, height, intWallT);

            // Right corridor wall with 2 private doors near divider wall (never overlapping beds)
            const rDoor1Z = rightDividerZ - 0.55;
            const rDoor2Z = rightDividerZ + 0.55;
            addWallSegment(partGroup, coreWidth / 2, height / 2 + 0.15, (zRear + rDoor1Z - 0.41) / 2, intWallT, height, (rDoor1Z - 0.41) - zRear);
            addDoorOpening(partGroup, coreWidth / 2, rDoor1Z, 0.82, 2.10, true, true);
            addWallSegment(partGroup, coreWidth / 2, height / 2 + 0.15, (rDoor1Z + 0.41 + rightDividerZ) / 2, intWallT, height, rightDividerZ - (rDoor1Z + 0.41));
            addDoorOpening(partGroup, coreWidth / 2, rDoor2Z, 0.82, 2.10, true, true);
            addWallSegment(partGroup, coreWidth / 2, height / 2 + 0.15, (rDoor2Z + 0.41 + zFront) / 2, intWallT, height, zFront - (rDoor2Z + 0.41));

            // Bed 1: Rear-Left Bedroom (headboard against rear wall)
            buildBedSuite(interiorGroup, {
              x: leftWingCenterX,
              z: zRear + 0.08 + 1.85 / 2,
              headZ: zRear + 0.08,
              bedW: 1.25,
              bedL: 1.85,
              dirZ: 1,
              hasNightstands: true,
              hasWardrobe: Boolean(state.hasWardrobe),
              wardrobeX: leftWallX + 0.26,
              wardrobeZ: lDoor1Z,
              wardrobeW: 0.80,
              wardrobeD: 0.50,
              isWardrobeAlongZ: true,
            });

            // Bed 2: Front-Left Bedroom (headboard against front wall)
            buildBedSuite(interiorGroup, {
              x: leftWingCenterX,
              z: zFront - 0.08 - 1.85 / 2,
              headZ: zFront - 0.08,
              bedW: 1.25,
              bedL: 1.85,
              dirZ: -1,
              hasNightstands: true,
              hasWardrobe: Boolean(state.hasWardrobe),
              wardrobeX: leftWallX + 0.26,
              wardrobeZ: lDoor2Z,
              wardrobeW: 0.80,
              wardrobeD: 0.50,
              isWardrobeAlongZ: true,
            });

            // Bed 3: Rear-Right Bedroom (headboard against rear wall)
            buildBedSuite(interiorGroup, {
              x: rightWingCenterX,
              z: zRear + 0.08 + 1.85 / 2,
              headZ: zRear + 0.08,
              bedW: 1.25,
              bedL: 1.85,
              dirZ: 1,
              hasNightstands: true,
              hasWardrobe: Boolean(state.hasWardrobe),
              wardrobeX: rightWallX - 0.26,
              wardrobeZ: rDoor1Z,
              wardrobeW: 0.80,
              wardrobeD: 0.50,
              isWardrobeAlongZ: true,
            });

            // Bed 4: Front-Right Bedroom (headboard against front wall)
            buildBedSuite(interiorGroup, {
              x: rightWingCenterX,
              z: zFront - 0.08 - 1.85 / 2,
              headZ: zFront - 0.08,
              bedW: 1.25,
              bedL: 1.85,
              dirZ: -1,
              hasNightstands: true,
              hasWardrobe: Boolean(state.hasWardrobe),
              wardrobeX: rightWallX - 0.26,
              wardrobeZ: rDoor2Z,
              wardrobeW: 0.80,
              wardrobeD: 0.50,
              isWardrobeAlongZ: true,
            });
          }
          break;
        }
      }
      }

      interiorGroup.add(partGroup);

      if (Boolean(state.hasRelaxationChair)) {
        buildRelaxationChair(interiorGroup, coreWidth / 2 - 0.46, 0.15, zFront - 0.56, -Math.PI * 0.72);
      }

      // ---------------------------------------------------------------------
      // 7. HVAC MINI-SPLIT & SMART HOME AUTOMATION
      // ---------------------------------------------------------------------
      if (Boolean(state.hasHvacMiniSplit) || Boolean(state.hasAirConditionerUnit)) {
        // =====================================================================
        // HVAC MINI-SPLIT SYSTEM (User Add-on: White Indoor Head + Detailed White Outdoor Unit)
        // =====================================================================
        const inD = 0.19;
        const inX = leftWingCenterX;
        const inY = 0.15 + height - 0.35; // ~2.22m, mounted cleanly below ceiling
        const inZ = zFront - inD / 2 - 0.01;

        const indoorHead = createDetailedIndoorAcUnit(inX, inY, inZ, Math.PI);
        interiorGroup.add(indoorHead);

        const outdoorAc = createDetailedOutdoorAcUnit(
          leftWingCenterX,
          0.56,
          -houseDepth / 2,
          0.88,
          0.66,
          0.34,
          0.09
        );
        rootGroup.add(outdoorAc);
      }

      // Smart digital home automation pad by entrance door
      const smartPad = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.28, 0.02), materials.capsuleGlowMaterial || materials.ledStripMaterial);
      smartPad.position.set(coreWidth / 2 - 0.15, 0.15 + 1.25, zFront - 0.20);
      interiorGroup.add(smartPad);

      // ---------------------------------------------------------------------
      // 8. ARCHITECTURAL RECESSED LED DOWNLIGHTS
      // ---------------------------------------------------------------------
      const downlightCoords = [
        // Central Great Room downlights
        { x: 0, z: 1.5 },
        { x: 0, z: -0.4 },
        { x: 0, z: 0.5 },
        // Kitchenette downlights
        { x: leftWingCenterX, z: 1.2 },
        // Bedroom 2 downlight
        { x: leftWingCenterX, z: -houseDepth / 4 },
        // Master Bedroom downlights
        { x: rightWingCenterX, z: -houseDepth / 4 },
        { x: rightWingCenterX, z: 0.8 },
      ];

      downlightCoords.forEach((pt, idx) => {
        const fixture = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.02, 12), materials.downlightMaterial);
        fixture.position.set(pt.x, height + 0.14, pt.z);
        interiorGroup.add(fixture);

        // Populate interior point lights for illumination modes
        if (idx < 5) {
          const ptLight = new THREE.PointLight(
            state.lightingPackage === 'halo-strip-ambient' ? 0xffaa44 : 0xfff4e6,
            isNight ? 7.5 : isGolden ? 5.0 : 2.5,
            5.5,
            1.5
          );
          ptLight.position.set(pt.x, height - 0.15, pt.z);
          interiorLights.push(ptLight);
          interiorGroup.add(ptLight);
        }
      });

    } else if (isShippingContainer) {
      // =====================================================================
      // TRADITIONAL SHIPPING CONTAINER INTERIOR FITOUT (BASE SHELL OR CUSTOM)
      // Interior Envelope: 2.24m Clear Width (-1.12m..+1.12m), 5.88m (20ft) / 12.01m (40ft)
      // =====================================================================
      const cFloorY = 0.15;
      const cRearZ = -depth / 2 + 0.10;
      const cFrontZ = depth / 2 - 0.10;
      const cLeftX = -length / 2 + 0.10;
      const cRightX = length / 2 - 0.10;
      const cPlan: FloorPlanId = (state.floorPlan as FloorPlanId) || 'container-base-shell';
      const intWallMat = materials.bambooCharcoalWallMaterial || materials.interiorWallMaterial;
      const partH = height - 0.08;
      const partCY = cFloorY + partH / 2;
      const cWallT = 0.065;

      const addContWall = (cx: number, cz: number, w: number, d: number) => {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, partH, d), intWallMat);
        mesh.position.set(cx, partCY, cz);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        interiorGroup.add(mesh);
      };

      const addContDoorPanel = (dx: number, dz: number, isBathDoor = false) => {
        const doorW = 0.72;
        const doorH = 2.08;
        const frameMat = materials.whiteDoorFrameMaterial;
        const leafColor = isBathDoor ? 0xf8fafc : state.interiorDoor === 'room-matte-black-shaker' ? 0x18181b : 0xa47551;
        const leafMat = new THREE.MeshStandardMaterial({ color: leafColor, roughness: 0.42 });
        const topHdr = new THREE.Mesh(new THREE.BoxGeometry(cWallT + 0.01, partH - doorH, doorW + 0.06), intWallMat);
        topHdr.position.set(dx, cFloorY + doorH + (partH - doorH) / 2, dz);
        const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.036, doorH - 0.02, doorW - 0.04), leafMat);
        leaf.position.set(dx, cFloorY + doorH / 2, dz);
        const jambL = new THREE.Mesh(new THREE.BoxGeometry(cWallT + 0.015, doorH, 0.03), frameMat);
        jambL.position.set(dx, cFloorY + doorH / 2, dz - doorW / 2);
        const jambR = new THREE.Mesh(new THREE.BoxGeometry(cWallT + 0.015, doorH, 0.03), frameMat);
        jambR.position.set(dx, cFloorY + doorH / 2, dz + doorW / 2);
        const jambTop = new THREE.Mesh(new THREE.BoxGeometry(cWallT + 0.015, 0.03, doorW + 0.03), frameMat);
        jambTop.position.set(dx, cFloorY + doorH - 0.015, dz);
        interiorGroup.add(topHdr, leaf, jambL, jambR, jambTop);
      };

      const buildCompactContBed = (cx: number, cz: number, bedW: number, bedL: number, facing: 'east' | 'west') => {
        const grp = new THREE.Group();
        const dirX = facing === 'east' ? 1 : -1;
        const woodMat = materials.nightstandWoodMaterial || materials.sofaWoodFrameMaterial;
        const metalLegMat = materials.sofaLegMaterial || materials.chassisMaterial;
        const cushionMat = materials.sofaBoucleMaterial || materials.bedLinenMaterial;

        // 1. Recessed shadow-gap plinth & tapered legs
        const plinth = new THREE.Mesh(new THREE.BoxGeometry(bedL - 0.18, 0.09, bedW - 0.18), metalLegMat);
        plinth.position.set(cx, cFloorY + 0.045, cz);
        plinth.castShadow = true;

        // 2. Floating timber bed frame platform + perimeter trim lip
        const frame = new THREE.Mesh(new THREE.BoxGeometry(bedL, 0.13, bedW), woodMat);
        frame.position.set(cx, cFloorY + 0.155, cz);
        frame.castShadow = true;
        frame.receiveShadow = true;

        // 3. Layered orthopedic mattress + pillow-top crown
        const matW = bedW - 0.06;
        const matL = bedL - 0.07;
        const mattress = new THREE.Mesh(new THREE.BoxGeometry(matL, 0.19, matW), materials.bedLinenMaterial);
        mattress.position.set(cx + dirX * 0.015, cFloorY + 0.315, cz);
        mattress.castShadow = true;
        mattress.receiveShadow = true;
        const pillowTop = new THREE.Mesh(new THREE.BoxGeometry(matL - 0.04, 0.04, matW - 0.04), materials.bedLinenMaterial);
        pillowTop.position.set(cx + dirX * 0.015, cFloorY + 0.425, cz);

        // 4. Crisp folded sheet turnover + Draped soft duvet + Chunky knit foot throw
        const duvetL = matL * 0.68;
        const duvetCX = cx + dirX * (matL / 2 - duvetL / 2 + 0.02);
        const turnoverBand = new THREE.Mesh(
          new THREE.BoxGeometry(0.14, 0.085, matW + 0.015),
          materials.bedLinenMaterial
        );
        turnoverBand.position.set(duvetCX - dirX * (duvetL / 2 - 0.05), cFloorY + 0.455, cz);

        const duvet = new THREE.Mesh(
          new THREE.BoxGeometry(duvetL, 0.08, matW + 0.02),
          materials.bedDuvetMaterial
        );
        duvet.position.set(duvetCX, cFloorY + 0.455, cz);
        duvet.castShadow = true;
        duvet.receiveShadow = true;

        // Wrapped duvet side overhangs
        [-1, 1].forEach((sideZ) => {
          const drape = new THREE.Mesh(
            new THREE.BoxGeometry(duvetL - 0.04, 0.12, 0.022),
            materials.bedDuvetMaterial
          );
          drape.position.set(duvetCX, cFloorY + 0.40, cz + sideZ * (matW / 2 + 0.01));
          grp.add(drape);
        });

        // Folded accent throw blanket near foot of bed
        const throwL = matL * 0.25;
        const throwX = cx + dirX * (matL / 2 - throwL / 2 - 0.04);
        const throwTop = new THREE.Mesh(
          new THREE.BoxGeometry(throwL, 0.028, matW + 0.04),
          materials.bedAccentThrowMaterial
        );
        throwTop.position.set(throwX, cFloorY + 0.50, cz);
        throwTop.castShadow = true;
        [-1, 1].forEach((sideZ) => {
          const throwSide = new THREE.Mesh(
            new THREE.BoxGeometry(throwL - 0.01, 0.14, 0.024),
            materials.bedAccentThrowMaterial
          );
          throwSide.position.set(throwX, cFloorY + 0.43, cz + sideZ * (matW / 2 + 0.02));
          grp.add(throwSide);
        });

        // 5. Channel-tufted upholstered headboard + timber frame + warm reading sconces
        const headX = cx - dirX * (bedL / 2 - 0.035);
        const headboard = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.96, bedW + 0.06), woodMat);
        headboard.position.set(headX, cFloorY + 0.50, cz);
        headboard.castShadow = true;
        headboard.receiveShadow = true;

        const panelCount = 4;
        const panelGap = 0.012;
        const panelW = (bedW - panelGap * (panelCount + 1)) / panelCount;
        for (let pi = 0; pi < panelCount; pi++) {
          const pz = cz - bedW / 2 + panelGap + panelW / 2 + pi * (panelW + panelGap);
          const tuft = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.58, panelW), cushionMat);
          tuft.position.set(headX + dirX * 0.042, cFloorY + 0.66, pz);
          tuft.castShadow = true;
          grp.add(tuft);
        }

        // Architectural bedside reading LED sconces mounted on headboard wing
        [-bedW * 0.44, bedW * 0.44].forEach((sz) => {
          const sconceBar = new THREE.Mesh(
            new THREE.BoxGeometry(0.022, 0.14, 0.024),
            materials.lampGlowMaterial
          );
          sconceBar.position.set(headX + dirX * 0.048, cFloorY + 0.82, cz + sz);
          grp.add(sconceBar);
        });

        // 6. Tiered Plush Pillows + Sham Cushions + Central Lumbar Bolster
        [-bedW * 0.24, bedW * 0.24].forEach((pz) => {
          const backSham = new THREE.Mesh(
            new THREE.BoxGeometry(0.28, 0.24, 0.44),
            materials.bedDuvetMaterial
          );
          backSham.position.set(headX + dirX * 0.15, cFloorY + 0.55, cz + pz);
          backSham.rotation.z = -dirX * 0.28;
          backSham.castShadow = true;

          const frontPillow = new THREE.Mesh(
            new THREE.BoxGeometry(0.30, 0.12, 0.42),
            materials.bedLinenMaterial
          );
          frontPillow.position.set(headX + dirX * 0.28, cFloorY + 0.49, cz + pz);
          frontPillow.rotation.z = -dirX * 0.14;
          frontPillow.castShadow = true;
          grp.add(backSham, frontPillow);
        });

        const bolster = new THREE.Mesh(
          new THREE.CylinderGeometry(0.065, 0.065, bedW * 0.44, 14),
          materials.bedAccentThrowMaterial
        );
        bolster.rotation.x = Math.PI / 2;
        bolster.position.set(headX + dirX * 0.44, cFloorY + 0.49, cz);
        bolster.castShadow = true;

        // 7. Compact floating nightstand + warm globe bedside lamp when front clearance allows
        if (cz + bedW / 2 + 0.34 < cFrontZ - 0.12) {
          const nsX = headX + dirX * 0.18;
          const nsZ = cz + bedW / 2 + 0.16;
          const nightStand = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.11, 0.24), woodMat);
          nightStand.position.set(nsX, cFloorY + 0.36, nsZ);
          nightStand.castShadow = true;
          nightStand.receiveShadow = true;
          const lampStem = new THREE.Mesh(
            new THREE.CylinderGeometry(0.036, 0.044, 0.08, 14),
            materials.ceramicVesselMaterial
          );
          lampStem.position.set(nsX, cFloorY + 0.455, nsZ);
          const lampShade = new THREE.Mesh(
            new THREE.SphereGeometry(0.068, 16, 12),
            materials.lampGlowMaterial
          );
          lampShade.position.set(nsX, cFloorY + 0.54, nsZ);
          grp.add(nightStand, lampStem, lampShade);
        }

        grp.add(plinth, frame, mattress, pillowTop, turnoverBand, duvet, throwTop, headboard, bolster);
        interiorGroup.add(grp);
      };

      const buildCompactContBath = (bx: number, bz: number, bw: number, bd: number) => {
        const bathGrp = new THREE.Group();
        const bathLeft = bx - bw / 2;
        const bathRight = bx + bw / 2;
        const bathRear = bz - bd / 2;
        const bathFront = bz + bd / 2;
        const rightWallInnerX = bathRight - cWallT / 2;
        const rearWallInnerZ = bathRear + 0.014;

        // Shared luxury PBR fixture materials
        const quartzMat = createQuartzCounterMaterial();
        const porcelainMat =
          materials.ceramicVesselMaterial ||
          new THREE.MeshPhysicalMaterial({
            color: 0xffffff,
            roughness: 0.1,
            metalness: 0.02,
            clearcoat: 1.0,
            clearcoatRoughness: 0.06,
          });
        const chromeMat = new THREE.MeshStandardMaterial({
          color: 0xf1f5f9,
          roughness: 0.14,
          metalness: 0.94,
        });
        const gunmetalMat = new THREE.MeshStandardMaterial({
          color: 0x3f3f46,
          roughness: 0.34,
          metalness: 0.82,
        });
        const matteBlackVanityMat = new THREE.MeshStandardMaterial({
          color: 0x18181b,
          roughness: 0.44,
          metalness: 0.08,
        });
        const showerSlateMat = new THREE.MeshStandardMaterial({
          color: 0x475569,
          roughness: 0.78,
          metalness: 0.05,
        });
        const showerGlassMat = new THREE.MeshPhysicalMaterial({
          color: 0xe0f2fe,
          transparent: true,
          opacity: 0.28,
          roughness: 0.06,
          metalness: 0.04,
          reflectivity: 0.9,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        const brushedBrassMat = materials.brassHandleMaterial || chromeMat;

        // Wet-room large-format porcelain tile floor pad + low waterproof wainscot backing
        const tileFloorH = 0.016;
        const floorSurfaceY = cFloorY + tileFloorH;
        const tileFloor = new THREE.Mesh(
          new THREE.BoxGeometry(bw, tileFloorH, bd),
          new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.38, metalness: 0.04 })
        );
        tileFloor.position.set(bx, cFloorY + tileFloorH / 2, bz);
        tileFloor.receiveShadow = true;
        bathGrp.add(tileFloor);

        // Low-profile porcelain wet-wall wainscot cladding (stays below 1.71m rear bathroom vent sill)
        const wainscotH = 1.48;
        const rearTileClad = new THREE.Mesh(
          new THREE.BoxGeometry(bw - cWallT, wainscotH, 0.014),
          showerSlateMat
        );
        rearTileClad.position.set(bx - cWallT / 4, floorSurfaceY + wainscotH / 2, bathRear + 0.007);
        rearTileClad.receiveShadow = true;
        bathGrp.add(rearTileClad);

        // Enclosed bath partition walls: Right wall (+X) and Front wall (+Z) with compact door opening
        addContWall(bathRight, bz, cWallT, bd);
        const doorW = Math.min(0.68, Math.max(0.58, bw * 0.52));
        const doorH = 2.04;
        const doorCX = bx + Math.min(0.14, bw * 0.08);
        const leftStubW = Math.max(0.16, doorCX - doorW / 2 - bathLeft);
        addContWall(bathLeft + leftStubW / 2, bathFront, leftStubW, cWallT);
        const rightStubW = Math.max(0.14, bathRight - (doorCX + doorW / 2));
        addContWall(bathRight - rightStubW / 2, bathFront, rightStubW, cWallT);

        const doorHeaderH = partH - doorH;
        if (doorHeaderH > 0.02) {
          const dHeader = new THREE.Mesh(
            new THREE.BoxGeometry(doorW + 0.04, doorHeaderH, cWallT),
            intWallMat
          );
          dHeader.position.set(doorCX, cFloorY + doorH + doorHeaderH / 2, bathFront);
          bathGrp.add(dHeader);
        }

        // Architectural bathroom door frame + recessed grooved WPC leaf + lever handle & lock indicator
        const jambMat = materials.whiteDoorFrameMaterial;
        const dJambL = new THREE.Mesh(new THREE.BoxGeometry(0.032, doorH, cWallT + 0.014), jambMat);
        dJambL.position.set(doorCX - doorW / 2 + 0.016, cFloorY + doorH / 2, bathFront);
        const dJambR = new THREE.Mesh(new THREE.BoxGeometry(0.032, doorH, cWallT + 0.014), jambMat);
        dJambR.position.set(doorCX + doorW / 2 - 0.016, cFloorY + doorH / 2, bathFront);
        const dJambTop = new THREE.Mesh(new THREE.BoxGeometry(doorW, 0.032, cWallT + 0.014), jambMat);
        dJambTop.position.set(doorCX, cFloorY + doorH - 0.016, bathFront);
        const dLeaf = new THREE.Mesh(
          new THREE.BoxGeometry(doorW - 0.064, doorH - 0.025, 0.036),
          materials.whiteDoorFrameMaterial || porcelainMat
        );
        dLeaf.position.set(doorCX, cFloorY + doorH / 2, bathFront - 0.008);
        dLeaf.castShadow = true;
        bathGrp.add(dJambL, dJambR, dJambTop, dLeaf);

        [-0.38, 0.02, 0.42].forEach((gy) => {
          const groove = new THREE.Mesh(new THREE.BoxGeometry(doorW - 0.14, 0.007, 0.006), gunmetalMat);
          groove.position.set(doorCX, cFloorY + doorH / 2 + gy, bathFront + 0.012);
          const grooveIn = new THREE.Mesh(new THREE.BoxGeometry(doorW - 0.14, 0.007, 0.006), gunmetalMat);
          grooveIn.position.set(doorCX, cFloorY + doorH / 2 + gy, bathFront - 0.028);
          bathGrp.add(groove, grooveIn);
        });
        [-1, 1].forEach((dirZ) => {
          const esc = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.13, 0.006), gunmetalMat);
          esc.position.set(doorCX - doorW / 2 + 0.09, cFloorY + 1.02, bathFront - 0.008 + dirZ * 0.021);
          const lever = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.014, 0.014), gunmetalMat);
          lever.position.set(doorCX - doorW / 2 + 0.13, cFloorY + 1.04, bathFront - 0.008 + dirZ * 0.034);
          bathGrp.add(esc, lever);
        });

        // Bath ceiling recessed warm LED downlight + subtle ventilation fan grille
        const bathLight = new THREE.Mesh(
          new THREE.CylinderGeometry(0.055, 0.055, 0.018, 16),
          materials.downlightMaterial
        );
        bathLight.position.set(bx, cFloorY + partH - 0.01, bz + 0.10);
        const ventGrille = new THREE.Mesh(
          new THREE.BoxGeometry(0.18, 0.014, 0.18),
          porcelainMat
        );
        ventGrille.position.set(Math.max(bathLeft + 0.16, bx - 0.26), cFloorY + partH - 0.008, bz + 0.18);
        bathGrp.add(bathLight, ventGrille);

        // ===================================================================
        // ZONE 1: WALK-IN RAINFALL SHOWER POD (Left-Rear)
        // ===================================================================
        const showerW = Math.min(0.66, Math.max(0.45, bw * 0.37));
        const showerD = Math.min(0.74, bd * 0.605);
        const showerLeftEdge = bathLeft + 0.028;
        const showerCenterX = showerLeftEdge + showerW / 2;
        const showerCenterZ = rearWallInnerZ + showerD / 2;

        // 1. Honed Slate Walk-In Shower Base with Perimeter Curb, Anti-Slip Slats & Slotted Drain
        const trayBaseH = 0.03;
        const trayTopY = floorSurfaceY + trayBaseH;
        const showerTray = new THREE.Mesh(
          new THREE.BoxGeometry(showerW, trayBaseH, showerD),
          showerSlateMat
        );
        showerTray.position.set(showerCenterX, floorSurfaceY + trayBaseH / 2, showerCenterZ);
        showerTray.receiveShadow = true;

        const curbT = 0.024;
        const curbH = 0.014;
        const frontCurb = new THREE.Mesh(
          new THREE.BoxGeometry(showerW, curbH, curbT),
          showerSlateMat
        );
        frontCurb.position.set(showerCenterX, trayTopY + curbH / 2, rearWallInnerZ + showerD - curbT / 2);
        const rightCurb = new THREE.Mesh(
          new THREE.BoxGeometry(curbT, curbH, showerD),
          showerSlateMat
        );
        rightCurb.position.set(showerLeftEdge + showerW - curbT / 2, trayTopY + curbH / 2, showerCenterZ);

        for (let ds = 0; ds < 4; ds++) {
          const dz = rearWallInnerZ + 0.18 + ds * ((showerD - 0.25) / 3);
          const groove = new THREE.Mesh(new THREE.BoxGeometry(showerW - 0.12, 0.004, 0.014), gunmetalMat);
          groove.position.set(showerCenterX - 0.01, trayTopY + 0.002, dz);
          bathGrp.add(groove);
        }

        const drainW = showerW - 0.12;
        const drainHousing = new THREE.Mesh(new THREE.BoxGeometry(drainW, 0.006, 0.058), gunmetalMat);
        drainHousing.position.set(showerCenterX - 0.01, trayTopY + 0.003, rearWallInnerZ + 0.058);
        const drainCover = new THREE.Mesh(new THREE.BoxGeometry(drainW - 0.012, 0.008, 0.04), chromeMat);
        drainCover.position.set(showerCenterX - 0.01, trayTopY + 0.004, rearWallInnerZ + 0.058);
        bathGrp.add(showerTray, frontCurb, rightCurb, drainHousing, drainCover);

        // 2. Frameless Tempered Glass Screen + Anodized U-Channels + Wall Clamps & Stabilizer Bar
        const glassScreenX = showerLeftEdge + showerW - curbT / 2;
        const glassBotY = trayTopY + curbH;
        const glassHeight = 1.94;
        const showerGlass = new THREE.Mesh(
          new THREE.BoxGeometry(0.01, glassHeight, showerD),
          showerGlassMat
        );
        showerGlass.position.set(glassScreenX, glassBotY + glassHeight / 2, showerCenterZ);

        const glassChannelBottom = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.016, showerD), chromeMat);
        glassChannelBottom.position.set(glassScreenX, glassBotY + 0.008, showerCenterZ);
        const glassChannelWall = new THREE.Mesh(new THREE.BoxGeometry(0.018, glassHeight, 0.018), chromeMat);
        glassChannelWall.position.set(glassScreenX, glassBotY + glassHeight / 2, rearWallInnerZ + 0.009);

        [0.34, 1.02, 1.68].forEach((cy) => {
          const patchClamp = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.038, 0.034), chromeMat);
          patchClamp.position.set(glassScreenX, glassBotY + cy, rearWallInnerZ + 0.018);
          bathGrp.add(patchClamp);
        });

        const stabY = glassBotY + glassHeight - 0.025;
        const stabZ = rearWallInnerZ + showerD - 0.055;
        const stabilizerBar = new THREE.Mesh(
          new THREE.CylinderGeometry(0.01, 0.01, showerW - curbT / 2, 12),
          chromeMat
        );
        stabilizerBar.rotation.z = Math.PI / 2;
        stabilizerBar.position.set(showerLeftEdge + (showerW - curbT / 2) / 2, stabY, stabZ);
        const stabGlassClamp = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.034, 0.034), chromeMat);
        stabGlassClamp.position.set(glassScreenX, stabY, stabZ);

        // 3. Slim Rainfall Showerhead + Curved Gooseneck Tube Arm
        const headY = floorSurfaceY + 2.04;
        const rainHeadBezel = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.012, 0.22), chromeMat);
        rainHeadBezel.position.set(showerCenterX, headY, showerCenterZ - 0.02);
        const rainNozzleFace = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.006, 0.19), gunmetalMat);
        rainNozzleFace.position.set(showerCenterX, headY - 0.005, showerCenterZ - 0.02);
        const headBallJoint = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.02, 0.032, 12), chromeMat);
        headBallJoint.position.set(showerCenterX, headY + 0.02, showerCenterZ - 0.02);

        const armCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(showerCenterX, headY + 0.03, showerCenterZ - 0.02),
          new THREE.Vector3(showerCenterX, headY + 0.10, showerCenterZ - 0.04),
          new THREE.Vector3(showerCenterX, headY + 0.115, rearWallInnerZ + 0.12),
          new THREE.Vector3(showerCenterX, headY + 0.115, rearWallInnerZ + 0.005),
        ]);
        const showerArmTube = new THREE.Mesh(new THREE.TubeGeometry(armCurve, 16, 0.01, 10, false), chromeMat);
        const armEscutcheon = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.01, 16), chromeMat);
        armEscutcheon.rotation.x = Math.PI / 2;
        armEscutcheon.position.set(showerCenterX, headY + 0.115, rearWallInnerZ + 0.005);

        // 4. Thermostatic Bar Mixer with Digital Display + Handshower Slider Rail & Curved Flex Hose
        const mixerY = floorSurfaceY + 1.02;
        const mixerWallX = showerLeftEdge + 0.032;
        const mixerPlate = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.052, 0.24), chromeMat);
        mixerPlate.position.set(showerLeftEdge + 0.007, mixerY, showerCenterZ);
        const mixerBody = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.21, 16), chromeMat);
        mixerBody.rotation.x = Math.PI / 2;
        mixerBody.position.set(mixerWallX, mixerY, showerCenterZ);
        const mixerDisplay = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.022, 0.048), materials.applianceGlassMaterial);
        mixerDisplay.position.set(mixerWallX + 0.016, mixerY, showerCenterZ);
        const mixerGlow = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.007, 0.028), materials.ledStripMaterial);
        mixerGlow.position.set(mixerWallX + 0.02, mixerY, showerCenterZ);

        [-0.09, 0.09].forEach((dz) => {
          const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.028, 16), gunmetalMat);
          dial.rotation.x = Math.PI / 2;
          dial.position.set(mixerWallX + 0.004, mixerY, showerCenterZ + dz);
          const dialCap = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.032, 16), chromeMat);
          dialCap.rotation.x = Math.PI / 2;
          dialCap.position.set(mixerWallX + 0.004, mixerY, showerCenterZ + dz);
          bathGrp.add(dial, dialCap);
        });

        const railZ = showerCenterZ + 0.13;
        const sliderRail = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.68, 12), chromeMat);
        sliderRail.position.set(showerLeftEdge + 0.038, floorSurfaceY + 1.40, railZ);
        [floorSurfaceY + 1.10, floorSurfaceY + 1.70].forEach((ry) => {
          const standoff = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.015, 0.038, 12), chromeMat);
          standoff.rotation.z = Math.PI / 2;
          standoff.position.set(showerLeftEdge + 0.019, ry, railZ);
          bathGrp.add(standoff);
        });
        const wandCradle = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.044, 0.032), gunmetalMat);
        wandCradle.position.set(showerLeftEdge + 0.048, floorSurfaceY + 1.44, railZ);
        const wandHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.008, 0.15, 12), chromeMat);
        wandHandle.position.set(showerLeftEdge + 0.066, floorSurfaceY + 1.44, railZ);
        wandHandle.rotation.z = -0.22;
        const wandHead = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.028, 0.015, 16), chromeMat);
        wandHead.rotation.z = Math.PI / 2 - 0.45;
        wandHead.position.set(showerLeftEdge + 0.086, floorSurfaceY + 1.52, railZ);
        const wandFace = new THREE.Mesh(new THREE.CylinderGeometry(0.027, 0.027, 0.005, 16), gunmetalMat);
        wandFace.rotation.z = Math.PI / 2 - 0.45;
        wandFace.position.set(showerLeftEdge + 0.091, floorSurfaceY + 1.516, railZ);

        const showerHoseCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(mixerWallX, mixerY - 0.02, showerCenterZ - 0.03),
          new THREE.Vector3(mixerWallX + 0.035, floorSurfaceY + 0.72, showerCenterZ + 0.04),
          new THREE.Vector3(mixerWallX + 0.045, floorSurfaceY + 0.94, railZ + 0.02),
          new THREE.Vector3(showerLeftEdge + 0.056, floorSurfaceY + 1.37, railZ),
        ]);
        const showerHose = new THREE.Mesh(new THREE.TubeGeometry(showerHoseCurve, 20, 0.006, 8, false), chromeMat);

        // 5. Recessed LED-Lit Shower Niche (Sits cleanly below 1.70m window zone) with 3 Bottles
        const nicheW = 0.34;
        const nicheH = 0.24;
        const nicheD = 0.055;
        const nicheY = floorSurfaceY + 1.28;
        const nicheZ = rearWallInnerZ + nicheD / 2;
        const nicheBack = new THREE.Mesh(new THREE.BoxGeometry(nicheW, nicheH, 0.01), showerSlateMat);
        nicheBack.position.set(showerCenterX, nicheY, rearWallInnerZ + 0.006);
        const nicheTop = new THREE.Mesh(new THREE.BoxGeometry(nicheW + 0.02, 0.014, nicheD), quartzMat);
        nicheTop.position.set(showerCenterX, nicheY + nicheH / 2 + 0.007, nicheZ);
        const nicheBot = new THREE.Mesh(new THREE.BoxGeometry(nicheW + 0.02, 0.016, nicheD + 0.008), quartzMat);
        nicheBot.position.set(showerCenterX, nicheY - nicheH / 2 - 0.008, nicheZ + 0.004);
        const nicheL = new THREE.Mesh(new THREE.BoxGeometry(0.014, nicheH, nicheD), quartzMat);
        nicheL.position.set(showerCenterX - nicheW / 2 - 0.007, nicheY, nicheZ);
        const nicheR = new THREE.Mesh(new THREE.BoxGeometry(0.014, nicheH, nicheD), quartzMat);
        nicheR.position.set(showerCenterX + nicheW / 2 + 0.007, nicheY, nicheZ);
        const nicheLed = new THREE.Mesh(new THREE.BoxGeometry(nicheW - 0.04, 0.007, 0.008), materials.ledStripMaterial);
        nicheLed.position.set(showerCenterX, nicheY + nicheH / 2 - 0.007, rearWallInnerZ + 0.028);

        const bottleShelfY = nicheY - nicheH / 2;
        const shampooBottle = new THREE.Mesh(
          new THREE.CylinderGeometry(0.021, 0.021, 0.115, 14),
          new THREE.MeshStandardMaterial({ color: 0x3f6212, roughness: 0.32, metalness: 0.08 })
        );
        shampooBottle.position.set(showerCenterX - 0.085, bottleShelfY + 0.058, rearWallInnerZ + 0.032);
        const shampooPump = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.006, 0.024, 8), gunmetalMat);
        shampooPump.position.set(showerCenterX - 0.085, bottleShelfY + 0.128, rearWallInnerZ + 0.032);
        const condBottle = new THREE.Mesh(
          new THREE.CylinderGeometry(0.02, 0.022, 0.10, 14),
          new THREE.MeshStandardMaterial({ color: 0xd6d3d1, roughness: 0.4 })
        );
        condBottle.position.set(showerCenterX, bottleShelfY + 0.05, rearWallInnerZ + 0.032);
        const scrubJar = new THREE.Mesh(
          new THREE.CylinderGeometry(0.024, 0.022, 0.046, 14),
          new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.25, metalness: 0.1 })
        );
        scrubJar.position.set(showerCenterX + 0.085, bottleShelfY + 0.023, rearWallInnerZ + 0.032);

        bathGrp.add(
          showerGlass,
          glassChannelBottom,
          glassChannelWall,
          stabilizerBar,
          stabGlassClamp,
          rainHeadBezel,
          rainNozzleFace,
          headBallJoint,
          showerArmTube,
          armEscutcheon,
          mixerPlate,
          mixerBody,
          mixerDisplay,
          mixerGlow,
          sliderRail,
          wandCradle,
          wandHandle,
          wandHead,
          wandFace,
          showerHose,
          nicheBack,
          nicheTop,
          nicheBot,
          nicheL,
          nicheR,
          nicheLed,
          shampooBottle,
          shampooPump,
          condBottle,
          scrubJar
        );

        // ===================================================================
        // ZONE 2: FLOATING VANITY, HOLLOW VESSEL BASIN & SMART MIRROR (Center)
        // ===================================================================
        const availAfterShower = rightWallInnerX - glassScreenX;
        const vanityW = Math.min(0.46, Math.max(0.28, availAfterShower - 0.43));
        const vanityD = 0.36;
        const vanityH = 0.44;
        const vanityX = glassScreenX + 0.03 + vanityW / 2;
        const vanityZ = rearWallInnerZ + vanityD / 2;
        const cabBotY = floorSurfaceY + 0.33;
        const cabTopY = cabBotY + vanityH;

        const vanityBody = new THREE.Mesh(
          new THREE.BoxGeometry(vanityW - 0.012, vanityH, vanityD - 0.016),
          matteBlackVanityMat
        );
        vanityBody.position.set(vanityX, cabBotY + vanityH / 2, vanityZ - 0.008);
        vanityBody.castShadow = true;
        vanityBody.receiveShadow = true;

        // Twin flush horizontal drawers facing +Z with brushed brass/chrome edge pulls
        const halfDH = (vanityH - 0.014) / 2;
        const dFrontZ = vanityZ + vanityD / 2 - 0.009;
        [cabBotY + halfDH / 2 + 0.003, cabBotY + vanityH - halfDH / 2 - 0.003].forEach((dy) => {
          const dSlab = new THREE.Mesh(new THREE.BoxGeometry(vanityW - 0.014, halfDH, 0.016), matteBlackVanityMat);
          dSlab.position.set(vanityX, dy, dFrontZ);
          dSlab.castShadow = true;
          const dPull = new THREE.Mesh(new THREE.BoxGeometry(vanityW * 0.42, 0.009, 0.016), brushedBrassMat);
          dPull.position.set(vanityX, dy + halfDH / 2 - 0.022, dFrontZ + 0.012);
          bathGrp.add(dSlab, dPull);
        });

        // Under-vanity warm LED wash + lower towel shelf with stacked plush bath towels
        const vanityUnderLed = new THREE.Mesh(
          new THREE.BoxGeometry(vanityW - 0.06, 0.008, 0.014),
          materials.ledStripMaterial
        );
        vanityUnderLed.position.set(vanityX, cabBotY - 0.004, vanityZ);
        const lowerShelfY = floorSurfaceY + 0.15;
        const lowerShelf = new THREE.Mesh(
          new THREE.BoxGeometry(vanityW - 0.03, 0.016, vanityD - 0.05),
          matteBlackVanityMat
        );
        lowerShelf.position.set(vanityX, lowerShelfY, vanityZ - 0.01);
        const towelTaupeMat = new THREE.MeshStandardMaterial({ color: 0xd6d3d1, roughness: 0.88 });
        [0, 1].forEach((layer) => {
          const foldedTowel = new THREE.Mesh(
            new THREE.BoxGeometry(vanityW * 0.44, 0.032, vanityD - 0.12),
            layer === 0 ? towelTaupeMat : materials.bedLinenMaterial
          );
          foldedTowel.position.set(vanityX - vanityW * 0.16, lowerShelfY + 0.024 + layer * 0.034, vanityZ);
          bathGrp.add(foldedTowel);
        });
        bathGrp.add(vanityBody, vanityUnderLed, lowerShelf);

        // Veined Calacatta quartz countertop slab & low backsplash
        const counterH = 0.034;
        const counterTopY = cabTopY + counterH;
        const vCounter = new THREE.Mesh(new THREE.BoxGeometry(vanityW + 0.014, counterH, vanityD + 0.014), quartzMat);
        vCounter.position.set(vanityX, cabTopY + counterH / 2, vanityZ + 0.004);
        vCounter.castShadow = true;
        vCounter.receiveShadow = true;
        const vSplash = new THREE.Mesh(new THREE.BoxGeometry(vanityW + 0.01, 0.075, 0.016), quartzMat);
        vSplash.position.set(vanityX, counterTopY + 0.0375, rearWallInnerZ + 0.008);
        bathGrp.add(vCounter, vSplash);

        // Hollowed-out sculpted oval porcelain vessel basin facing south (+Z)
        const basinW = vanityW * 0.78;
        const basinD = vanityD * 0.66;
        const basinH = 0.098;
        const basinCenterZ = rearWallInnerZ + 0.08 + basinD / 2;
        const bHx = basinW / 2;
        const bHz = basinD / 2;
        const bCr = 0.038;
        const bOuter = new THREE.Shape();
        bOuter.moveTo(-bHx + bCr, -bHz);
        bOuter.lineTo(bHx - bCr, -bHz);
        bOuter.quadraticCurveTo(bHx, -bHz, bHx, -bHz + bCr);
        bOuter.lineTo(bHx, bHz - bCr);
        bOuter.quadraticCurveTo(bHx, bHz, bHx - bCr, bHz);
        bOuter.lineTo(-bHx + bCr, bHz);
        bOuter.quadraticCurveTo(-bHx, bHz, -bHx, bHz - bCr);
        bOuter.lineTo(-bHx, -bHz + bCr);
        bOuter.quadraticCurveTo(-bHx, -bHz, -bHx + bCr, -bHz);

        const bWall = 0.02;
        const bIx = bHx - bWall;
        const bIz = bHz - bWall;
        const bIcr = 0.024;
        const bInner = new THREE.Path();
        bInner.moveTo(-bIx + bIcr, -bIz);
        bInner.lineTo(bIx - bIcr, -bIz);
        bInner.quadraticCurveTo(bIx, -bIz, bIx, -bIz + bIcr);
        bInner.lineTo(bIx, bIz - bIcr);
        bInner.quadraticCurveTo(bIx, bIz, bIx - bIcr, bIz);
        bInner.lineTo(-bIx + bIcr, bIz);
        bInner.quadraticCurveTo(-bIx, bIz, -bIx, bIz - bIcr);
        bInner.lineTo(-bIx, -bIz + bIcr);
        bInner.quadraticCurveTo(-bIx, -bIz, -bIx + bIcr, -bIz);
        bOuter.holes.push(bInner);

        const vesselRim = new THREE.Mesh(
          new THREE.ExtrudeGeometry(bOuter, {
            depth: basinH - 0.012,
            bevelEnabled: true,
            bevelThickness: 0.006,
            bevelSize: 0.005,
            bevelSegments: 2,
            curveSegments: 18,
          }),
          porcelainMat
        );
        vesselRim.rotation.x = -Math.PI / 2;
        vesselRim.position.set(vanityX, counterTopY + 0.006, basinCenterZ);
        vesselRim.castShadow = true;

        const basinFloorShape = new THREE.Shape();
        basinFloorShape.moveTo(-bIx + bIcr, -bIz);
        basinFloorShape.lineTo(bIx - bIcr, -bIz);
        basinFloorShape.quadraticCurveTo(bIx, -bIz, bIx, -bIz + bIcr);
        basinFloorShape.lineTo(bIx, bIz - bIcr);
        basinFloorShape.quadraticCurveTo(bIx, bIz, bIx - bIcr, bIz);
        basinFloorShape.lineTo(-bIx + bIcr, bIz);
        basinFloorShape.quadraticCurveTo(-bIx, bIz, -bIx, bIz - bIcr);
        basinFloorShape.lineTo(-bIx, -bIz + bIcr);
        basinFloorShape.quadraticCurveTo(-bIx, -bIz, -bIx + bIcr, -bIz);
        const basinFloor = new THREE.Mesh(
          new THREE.ExtrudeGeometry(basinFloorShape, { depth: 0.02, bevelEnabled: false, curveSegments: 14 }),
          porcelainMat
        );
        basinFloor.rotation.x = -Math.PI / 2;
        basinFloor.position.set(vanityX, counterTopY, basinCenterZ);

        const vDrainCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.005, 16), chromeMat);
        vDrainCollar.position.set(vanityX, counterTopY + 0.021, basinCenterZ);
        const vDrainCap = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.015, 0.008, 16), chromeMat);
        vDrainCap.position.set(vanityX, counterTopY + 0.027, basinCenterZ);

        // Single architectural deck mixer tap (collar, riser, projecting spout + lever handle)
        const tapZ = rearWallInnerZ + 0.048;
        const tapCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.022, 0.01, 16), chromeMat);
        tapCollar.position.set(vanityX, counterTopY + 0.005, tapZ);
        const tapRiser = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.013, 0.125, 14), chromeMat);
        tapRiser.position.set(vanityX, counterTopY + 0.068, tapZ);
        const spoutLen = Math.max(0.095, basinCenterZ - tapZ);
        const tapSpout = new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.01, spoutLen, 12), chromeMat);
        tapSpout.rotation.x = Math.PI / 2;
        tapSpout.position.set(vanityX, counterTopY + 0.124, tapZ + spoutLen / 2);
        const tapAerator = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.008, 0.016, 12), chromeMat);
        tapAerator.position.set(vanityX, counterTopY + 0.116, tapZ + spoutLen - 0.006);
        const tapLever = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.006, 0.044), chromeMat);
        tapLever.position.set(vanityX, counterTopY + 0.136, tapZ + 0.014);

        // Soap bottle tucked on right corner of vanity deck
        const soapBottle = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.023, 0.065, 14), porcelainMat);
        soapBottle.position.set(vanityX + vanityW * 0.36, counterTopY + 0.0325, rearWallInnerZ + 0.055);
        const soapPump = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.01, 0.015, 10), matteBlackVanityMat);
        soapPump.position.set(vanityX + vanityW * 0.36, counterTopY + 0.072, rearWallInnerZ + 0.055);

        // Pill-shaped backlit smart LED mirror (clear below 1.71m rear bathroom vent window sill)
        const mirrorW = vanityW * 0.88;
        const mirrorH = 0.48;
        const mirrorY = floorSurfaceY + 1.26;
        const makeRoundedRectShape = (w: number, h: number, radius: number) => {
          const s = new THREE.Shape();
          const hw = w / 2;
          const hh = h / 2;
          const r = Math.min(radius, hw - 0.005, hh - 0.005);
          s.moveTo(-hw + r, -hh);
          s.lineTo(hw - r, -hh);
          s.quadraticCurveTo(hw, -hh, hw, -hh + r);
          s.lineTo(hw, hh - r);
          s.quadraticCurveTo(hw, hh, hw - r, hh);
          s.lineTo(-hw + r, hh);
          s.quadraticCurveTo(-hw, hh, -hw, hh - r);
          s.lineTo(-hw, -hh + r);
          s.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
          return s;
        };
        const mCornerR = 0.065;
        const mirrorGlow = new THREE.Mesh(
          new THREE.ExtrudeGeometry(makeRoundedRectShape(mirrorW + 0.038, mirrorH + 0.038, mCornerR + 0.012), {
            depth: 0.008,
            bevelEnabled: false,
            curveSegments: 16,
          }),
          materials.ledStripMaterial
        );
        mirrorGlow.position.set(vanityX, mirrorY, rearWallInnerZ + 0.004);
        const mirrorBezel = new THREE.Mesh(
          new THREE.ExtrudeGeometry(makeRoundedRectShape(mirrorW, mirrorH, mCornerR), {
            depth: 0.012,
            bevelEnabled: false,
            curveSegments: 16,
          }),
          matteBlackVanityMat
        );
        mirrorBezel.position.set(vanityX, mirrorY, rearWallInnerZ + 0.01);
        const mirrorGlass = new THREE.Mesh(
          new THREE.ExtrudeGeometry(makeRoundedRectShape(mirrorW - 0.022, mirrorH - 0.022, mCornerR - 0.01), {
            depth: 0.006,
            bevelEnabled: false,
            curveSegments: 16,
          }),
          new THREE.MeshPhysicalMaterial({
            color: 0xf8fafc,
            metalness: 0.92,
            roughness: 0.04,
            clearcoat: 1.0,
          })
        );
        mirrorGlass.position.set(vanityX, mirrorY, rearWallInnerZ + 0.02);

        bathGrp.add(
          vesselRim,
          basinFloor,
          vDrainCollar,
          vDrainCap,
          tapCollar,
          tapRiser,
          tapSpout,
          tapAerator,
          tapLever,
          soapBottle,
          soapPump,
          mirrorGlow,
          mirrorBezel,
          mirrorGlass
        );

        // ===================================================================
        // ZONE 3: SCULPTED VITREOUS CHINA WC, CONCEALED FLUSH & BIDET (Right-Rear)
        // ===================================================================
        const wcMinX = vanityX + vanityW / 2 + 0.185;
        const wcMaxX = rightWallInnerX - 0.19;
        const wcX = Math.max(wcMinX, Math.min(wcMaxX, rightWallInnerX - 0.22));
        const wcRearZ = rearWallInnerZ;
        const bowlScaleZ = 1.36;
        const bowlCenterZ = wcRearZ + 0.285;

        // 1. Sculpted Ceramic Toilet Bowl via LatheGeometry
        const wcProfilePoints = [
          new THREE.Vector2(0.0, 0.0),
          new THREE.Vector2(0.104, 0.0),
          new THREE.Vector2(0.108, 0.042),
          new THREE.Vector2(0.095, 0.125),
          new THREE.Vector2(0.12, 0.22),
          new THREE.Vector2(0.156, 0.32),
          new THREE.Vector2(0.165, 0.36),
          new THREE.Vector2(0.16, 0.376),
          new THREE.Vector2(0.128, 0.376),
          new THREE.Vector2(0.114, 0.32),
          new THREE.Vector2(0.086, 0.235),
          new THREE.Vector2(0.048, 0.178),
          new THREE.Vector2(0.0, 0.172),
        ];
        const sculptedBowl = new THREE.Mesh(new THREE.LatheGeometry(wcProfilePoints, 28), porcelainMat);
        sculptedBowl.scale.set(1.0, 1.0, bowlScaleZ);
        sculptedBowl.position.set(wcX, floorSurfaceY, bowlCenterZ);
        sculptedBowl.castShadow = true;
        sculptedBowl.receiveShadow = true;

        // Seamless cantilevered rear porcelain shroud concealing cistern piping flush against wall
        const shroudShape = new THREE.Shape();
        const sw = 0.145;
        shroudShape.moveTo(-sw, 0);
        shroudShape.lineTo(sw, 0);
        shroudShape.lineTo(sw, 0.35);
        shroudShape.quadraticCurveTo(sw, 0.374, sw - 0.028, 0.374);
        shroudShape.lineTo(-sw + 0.028, 0.374);
        shroudShape.quadraticCurveTo(-sw, 0.374, -sw, 0.35);
        shroudShape.closePath();
        const wcShroud = new THREE.Mesh(
          new THREE.ExtrudeGeometry(shroudShape, {
            depth: 0.23,
            bevelEnabled: true,
            bevelThickness: 0.01,
            bevelSize: 0.008,
            bevelSegments: 2,
          }),
          porcelainMat
        );
        wcShroud.position.set(wcX, floorSurfaceY, wcRearZ);
        wcShroud.castShadow = true;

        // 2. Slim Contoured Soft-Close Toilet Seat & Flush Wrap-Over Lid + Chrome Hinge Pins
        const seatShape = new THREE.Shape();
        seatShape.absellipse(0, 0, 0.162, 0.162 * bowlScaleZ, 0, Math.PI * 2, false, 0);
        const seatInner = new THREE.Path();
        seatInner.absellipse(0, 0.01, 0.108, 0.108 * bowlScaleZ, 0, Math.PI * 2, true, 0);
        seatShape.holes.push(seatInner);
        const wcSeat = new THREE.Mesh(
          new THREE.ExtrudeGeometry(seatShape, {
            depth: 0.015,
            bevelEnabled: true,
            bevelThickness: 0.004,
            bevelSize: 0.004,
            bevelSegments: 2,
            curveSegments: 24,
          }),
          porcelainMat
        );
        wcSeat.rotation.x = Math.PI / 2;
        wcSeat.position.set(wcX, floorSurfaceY + 0.392, bowlCenterZ);

        const lidShape = new THREE.Shape();
        lidShape.absellipse(0, 0, 0.166, 0.166 * bowlScaleZ, 0, Math.PI * 2, false, 0);
        const wcLid = new THREE.Mesh(
          new THREE.ExtrudeGeometry(lidShape, {
            depth: 0.013,
            bevelEnabled: true,
            bevelThickness: 0.006,
            bevelSize: 0.005,
            bevelSegments: 2,
            curveSegments: 24,
          }),
          porcelainMat
        );
        wcLid.rotation.x = Math.PI / 2;
        wcLid.position.set(wcX, floorSurfaceY + 0.41, bowlCenterZ);
        wcLid.castShadow = true;

        [-0.072, 0.072].forEach((hx) => {
          const hingePin = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.02, 10), chromeMat);
          hingePin.position.set(wcX + hx, floorSurfaceY + 0.405, wcRearZ + 0.08);
          bathGrp.add(hingePin);
        });

        // 3. Low Architectural Flush Plate + In-Wall Cistern Actuator Buttons (cleanly below rear window sill)
        const flushY = floorSurfaceY + 0.98;
        const flushOuterPlate = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.012), chromeMat);
        flushOuterPlate.position.set(wcX, flushY, wcRearZ + 0.006);
        const flushGlassFace = new THREE.Mesh(new THREE.BoxGeometry(0.204, 0.124, 0.006), porcelainMat);
        flushGlassFace.position.set(wcX, flushY, wcRearZ + 0.012);
        const flushLargeBtn = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.008, 18), chromeMat);
        flushLargeBtn.rotation.x = Math.PI / 2;
        flushLargeBtn.position.set(wcX - 0.04, flushY, wcRearZ + 0.016);
        const flushSmallBtn = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.008, 18), chromeMat);
        flushSmallBtn.rotation.x = Math.PI / 2;
        flushSmallBtn.position.set(wcX + 0.042, flushY, wcRearZ + 0.016);

        // 4. Compact Wall Bidet / Shattaf Sprayer + Curved Flex Hose (Left of WC)
        const bidetX = Math.max(vanityX + vanityW / 2 + 0.022, wcX - 0.185);
        const bidetVal = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.026, 12), chromeMat);
        bidetVal.rotation.x = Math.PI / 2;
        bidetVal.position.set(bidetX, floorSurfaceY + 0.45, wcRearZ + 0.013);
        const bidetWand = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.008, 0.11, 12), chromeMat);
        bidetWand.position.set(bidetX, floorSurfaceY + 0.48, wcRearZ + 0.032);
        const bidetHoseCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(bidetX, floorSurfaceY + 0.43, wcRearZ + 0.024),
          new THREE.Vector3(bidetX - 0.012, floorSurfaceY + 0.29, wcRearZ + 0.052),
          new THREE.Vector3(bidetX, floorSurfaceY + 0.42, wcRearZ + 0.032),
        ]);
        const bidetHose = new THREE.Mesh(new THREE.TubeGeometry(bidetHoseCurve, 12, 0.0045, 8, false), chromeMat);

        // 5. Hooded Chrome Toilet Paper Roll Holder & Ceramic Brush Caddy on Right Wall beside WC
        const tpZ = wcRearZ + 0.34;
        const tpRosette = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.012, 14), chromeMat);
        tpRosette.rotation.z = Math.PI / 2;
        tpRosette.position.set(rightWallInnerX - 0.006, floorSurfaceY + 0.64, tpZ + 0.07);
        const tpArm = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.068, 10), chromeMat);
        tpArm.rotation.z = Math.PI / 2;
        tpArm.position.set(rightWallInnerX - 0.04, floorSurfaceY + 0.64, tpZ + 0.07);
        const tpSpindle = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.135, 10), chromeMat);
        tpSpindle.rotation.x = Math.PI / 2;
        tpSpindle.position.set(rightWallInnerX - 0.07, floorSurfaceY + 0.64, tpZ);
        const tpHood = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.006, 0.125), chromeMat);
        tpHood.position.set(rightWallInnerX - 0.062, floorSurfaceY + 0.70, tpZ);
        tpHood.rotation.z = 0.18;
        const tpRoll = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.098, 18), materials.bedLinenMaterial);
        tpRoll.rotation.x = Math.PI / 2;
        tpRoll.position.set(rightWallInnerX - 0.07, floorSurfaceY + 0.64, tpZ);

        // Ceramic brush caddy tucked neatly beside WC shroud + Heated Towel Rail on front-right inner wall
        const brushCup = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.04, 0.14, 14), porcelainMat);
        brushCup.position.set(Math.min(rightWallInnerX - 0.05, wcX + 0.19), floorSurfaceY + 0.07, wcRearZ + 0.09);
        const brushHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.2, 8), chromeMat);
        brushHandle.position.set(Math.min(rightWallInnerX - 0.05, wcX + 0.19), floorSurfaceY + 0.20, wcRearZ + 0.09);

        // Slim Heated Towel Bar mounted forward on Right Bath Wall (well clear of WC)
        const towelBarZ = bathFront - 0.34;
        [0.92, 1.18].forEach((ty) => {
          const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.36, 10), gunmetalMat);
          bar.rotation.x = Math.PI / 2;
          bar.position.set(rightWallInnerX - 0.045, floorSurfaceY + ty, towelBarZ);
          bathGrp.add(bar);
        });
        [-0.16, 0.16].forEach((tz) => {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.36, 10), gunmetalMat);
          post.position.set(rightWallInnerX - 0.045, floorSurfaceY + 1.05, towelBarZ + tz);
          bathGrp.add(post);
        });
        const hangingTowel = new THREE.Mesh(
          new THREE.BoxGeometry(0.022, 0.34, 0.24),
          towelTaupeMat
        );
        hangingTowel.position.set(rightWallInnerX - 0.045, floorSurfaceY + 1.04, towelBarZ);

        bathGrp.add(
          sculptedBowl,
          wcShroud,
          wcSeat,
          wcLid,
          flushOuterPlate,
          flushGlassFace,
          flushLargeBtn,
          flushSmallBtn,
          bidetVal,
          bidetWand,
          bidetHose,
          tpRosette,
          tpArm,
          tpSpindle,
          tpHood,
          tpRoll,
          brushCup,
          brushHandle,
          hangingTowel
        );

        interiorGroup.add(bathGrp);
      };

      const buildCompactContKitchen = (
        startX: number,
        armXEnd: number,
        hasRearWin = false,
        opts?: {
          returnSide?: 'right' | 'left';
          sinkAlignX?: number;
          hasReturnWallBacksplash?: boolean;
          kD?: number;
          armZ?: number;
          dinerExtensionLength?: number;
        }
      ) => {
        buildDetailedLShapedKitchen(interiorGroup, {
          startX,
          armXEnd,
          kitchenRearZ: cRearZ + 0.025,
          armZ: opts?.armZ ?? (is40ft ? 1.24 : 1.18),
          kD: opts?.kD ?? (is40ft ? 0.56 : 0.54),
          kH: 0.90,
          sinkAlignX: opts?.sinkAlignX ?? (startX + armXEnd) / 2,
          returnSide: opts?.returnSide ?? 'right',
          hasRearWindow: hasRearWin,
          hasReturnWallBacksplash: Boolean(opts?.hasReturnWallBacksplash),
          rearLowUpstandOnly: false,
          alwaysIncludeOven: true,
          includeWallCupboard: !hasRearWin,
          dinerExtensionLength: opts?.dinerExtensionLength ?? 0,
          cooktopOnOven: true,
        });
      };

      const buildCompactContSofa = (
        sx: number,
        sofaW: number,
        facing: 'south' | 'north' | 'east' | 'west' = 'south',
        withCoffeeTable = true,
        zOverride?: number
      ) => {
        const fabricMat = materials.sofaBoucleMaterial || materials.furnitureFabricMaterial;
        const woodMat = materials.sofaWoodFrameMaterial || materials.nightstandWoodMaterial;
        const legMat = materials.sofaLegMaterial || materials.chassisMaterial;
        const isNorth = facing === 'north';
        const isEast = facing === 'east';
        const isWest = facing === 'west';
        const sz =
          zOverride !== undefined
            ? zOverride
            : isNorth
            ? cFrontZ - 0.38
            : isEast || isWest
            ? 0.14
            : cRearZ + 0.44;
        const sofaGrp = new THREE.Group();
        // Local +Z always points out from backrest toward the front facing direction
        sofaGrp.position.set(sx, 0, sz);
        sofaGrp.rotation.y = isNorth ? Math.PI : isEast ? Math.PI / 2 : isWest ? -Math.PI / 2 : 0;

        // 4 tapered metal legs
        [-sofaW / 2 + 0.10, sofaW / 2 - 0.10].forEach((lx) => {
          [-0.24, 0.24].forEach((lz) => {
            const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.012, 0.12, 10), legMat);
            leg.position.set(lx, cFloorY + 0.06, lz);
            sofaGrp.add(leg);
          });
        });

        // Timber plinth
        const plinth = new THREE.Mesh(new THREE.BoxGeometry(sofaW, 0.05, 0.66), woodMat);
        plinth.position.set(0, cFloorY + 0.145, 0);
        plinth.castShadow = true;
        plinth.receiveShadow = true;
        sofaGrp.add(plinth);

        // Track armrests + outer wood trim
        const armW = 0.10;
        const seatSpanW = sofaW - armW * 2;
        [-1, 1].forEach((side) => {
          const arm = new THREE.Mesh(new THREE.BoxGeometry(armW, 0.38, 0.66), fabricMat);
          arm.position.set(side * (sofaW / 2 - armW / 2), cFloorY + 0.36, 0);
          arm.castShadow = true;
          arm.receiveShadow = true;
          sofaGrp.add(arm);
        });

        // Segmented bouclé seat & reclined backrest cushions
        const cushCount = seatSpanW >= 1.45 ? 3 : 2;
        const cushGap = 0.015;
        const cushW = (seatSpanW - cushGap * (cushCount + 1)) / cushCount;
        for (let ci = 0; ci < cushCount; ci++) {
          const cxOff = -seatSpanW / 2 + cushGap + cushW / 2 + ci * (cushW + cushGap);
          const seat = new THREE.Mesh(new THREE.BoxGeometry(cushW, 0.15, 0.56), fabricMat);
          seat.position.set(cxOff, cFloorY + 0.245, 0.04);
          seat.castShadow = true;
          seat.receiveShadow = true;

          const backCush = new THREE.Mesh(new THREE.BoxGeometry(cushW, 0.36, 0.13), fabricMat);
          backCush.position.set(cxOff, cFloorY + 0.46, -0.22);
          backCush.rotation.x = -0.11;
          backCush.castShadow = true;
          sofaGrp.add(seat, backCush);
        }

        // Solid upholstered back frame shell
        const backShell = new THREE.Mesh(new THREE.BoxGeometry(sofaW, 0.42, 0.09), fabricMat);
        backShell.position.set(0, cFloorY + 0.38, -0.295);
        backShell.castShadow = true;

        // Dual architectural accent cushions + draped throw blanket
        const pilL = new THREE.Mesh(
          new THREE.BoxGeometry(0.28, 0.26, 0.10),
          materials.sofaCushionAccent1 || fabricMat
        );
        pilL.position.set(-seatSpanW * 0.34, cFloorY + 0.43, -0.10);
        pilL.rotation.y = 0.38;
        pilL.rotation.x = -0.22;

        const pilR = new THREE.Mesh(
          new THREE.BoxGeometry(0.26, 0.24, 0.09),
          materials.sofaCushionAccent2 || fabricMat
        );
        pilR.position.set(seatSpanW * 0.33, cFloorY + 0.42, -0.10);
        pilR.rotation.y = -0.35;
        pilR.rotation.x = -0.20;

        const drapeThrow = new THREE.Mesh(
          new THREE.BoxGeometry(0.32, 0.20, 0.42),
          materials.sofaThrowBlanketMaterial || materials.bedAccentThrowMaterial
        );
        drapeThrow.position.set(sofaW / 2 - armW / 2 - 0.02, cFloorY + 0.42, 0.04);

        sofaGrp.add(backShell, pilL, pilR, drapeThrow);

        if (withCoffeeTable) {
          const tblW = Math.min(0.82, sofaW * 0.54);
          const tblZ = isEast || isWest ? 0.61 : 0.58;
          const tblTop = new THREE.Mesh(
            new THREE.BoxGeometry(tblW, 0.036, 0.38),
            materials.travertineTableMaterial
          );
          tblTop.position.set(0, cFloorY + 0.28, tblZ);
          tblTop.castShadow = true;
          tblTop.receiveShadow = true;

          [-tblW * 0.28, tblW * 0.28].forEach((px) => {
            const leg = new THREE.Mesh(
              new THREE.CylinderGeometry(0.06, 0.075, 0.265, 16),
              materials.travertineTableMaterial
            );
            leg.position.set(px, cFloorY + 0.1325, tblZ);
            leg.castShadow = true;
            sofaGrp.add(leg);
          });

          // Architectural candle & ceramic vessel tray styling
          const tray = new THREE.Mesh(
            new THREE.CylinderGeometry(0.11, 0.10, 0.012, 18),
            materials.ceramicVesselMaterial
          );
          tray.position.set(-tblW * 0.14, cFloorY + 0.304, tblZ);
          const vase = new THREE.Mesh(
            new THREE.CylinderGeometry(0.032, 0.044, 0.095, 14),
            materials.ceramicVesselMaterial
          );
          vase.position.set(tblW * 0.16, cFloorY + 0.345, tblZ - 0.03);
          sofaGrp.add(tblTop, tray, vase);
        }

        interiorGroup.add(sofaGrp);
      };

      const buildCompactContTvConsole = (
        mountX: number,
        mountZ: number,
        facing: 'west' | 'east' | 'south',
        consoleLen = 1.06,
        credenzaDepth = 0.24
      ) => {
        const tvGrp = new THREE.Group();
        const isWest = facing === 'west';
        const isEast = facing === 'east';
        tvGrp.position.set(mountX, cFloorY, mountZ);
        tvGrp.rotation.y = isWest ? -Math.PI / 2 : isEast ? Math.PI / 2 : 0;

        const woodMat =
          materials.cabinetWoodNicheMaterial ||
          materials.sofaWoodFrameMaterial ||
          materials.nightstandWoodMaterial;
        const bodyMat = materials.chassisMaterial;
        const quartzMat = materials.countertopMaterial || materials.travertineTableMaterial;
        const trimMat = materials.metalTrimMaterial;
        const bowlMat = materials.ceramicVesselMaterial;

        // 1. Acoustic Slatted Feature Backer Panel
        const panelW = consoleLen - 0.04;
        const panelH = 1.28;
        const panelBack = new THREE.Mesh(
          new THREE.BoxGeometry(panelW, panelH, 0.012),
          bodyMat
        );
        panelBack.position.set(0, 0.34 + panelH / 2, 0.006);
        panelBack.castShadow = true;
        panelBack.receiveShadow = true;
        tvGrp.add(panelBack);

        const slatCount = 12;
        const slatStep = panelW / (slatCount + 1);
        for (let si = 1; si <= slatCount; si++) {
          const sxOff = -panelW / 2 + si * slatStep;
          const slat = new THREE.Mesh(
            new THREE.BoxGeometry(0.028, panelH - 0.04, 0.014),
            woodMat
          );
          slat.position.set(sxOff, 0.34 + panelH / 2, 0.015);
          tvGrp.add(slat);
        }

        // 2. Floating Fluted Timber & Quartz Media Credenza Console
        const credH = 0.22;
        const credY = 0.45;
        const credBody = new THREE.Mesh(
          new THREE.BoxGeometry(consoleLen, credH, credenzaDepth),
          woodMat
        );
        credBody.position.set(0, credY, credenzaDepth / 2 + 0.012);
        credBody.castShadow = true;
        credBody.receiveShadow = true;

        const credTop = new THREE.Mesh(
          new THREE.BoxGeometry(consoleLen + 0.02, 0.024, credenzaDepth + 0.015),
          quartzMat
        );
        credTop.position.set(0, credY + credH / 2 + 0.012, credenzaDepth / 2 + 0.012);
        credTop.castShadow = true;
        credTop.receiveShadow = true;

        const drawerGap = new THREE.Mesh(
          new THREE.BoxGeometry(0.006, credH - 0.03, 0.006),
          bodyMat
        );
        drawerGap.position.set(0, credY, credenzaDepth + 0.013);
        [-consoleLen * 0.25, consoleLen * 0.25].forEach((hx) => {
          const pull = new THREE.Mesh(
            new THREE.BoxGeometry(0.14, 0.012, 0.016),
            materials.brassHandleMaterial || trimMat
          );
          pull.position.set(hx, credY + 0.04, credenzaDepth + 0.018);
          tvGrp.add(pull);
        });

        const underLed = new THREE.Mesh(
          new THREE.BoxGeometry(consoleLen - 0.08, 0.01, 0.012),
          materials.ledStripMaterial
        );
        underLed.position.set(0, credY - credH / 2 - 0.004, credenzaDepth * 0.45 + 0.012);

        const vase = new THREE.Mesh(
          new THREE.CylinderGeometry(0.032, 0.044, 0.11, 14),
          bowlMat
        );
        vase.position.set(consoleLen * 0.34, credY + credH / 2 + 0.024 + 0.055, credenzaDepth * 0.55 + 0.012);
        vase.castShadow = true;

        const bookStack = new THREE.Mesh(
          new THREE.BoxGeometry(0.20, 0.034, 0.14),
          materials.sofaCushionAccent1 || trimMat
        );
        bookStack.position.set(-consoleLen * 0.30, credY + credH / 2 + 0.024 + 0.017, credenzaDepth * 0.55 + 0.012);
        bookStack.castShadow = true;

        // 3. Cinema Hi-Fi Soundbar
        const sbW = Math.min(0.76, consoleLen * 0.72);
        const sbH = 0.052;
        const sbD = 0.07;
        const sbY = 0.76;
        const soundbar = new THREE.Mesh(
          new THREE.BoxGeometry(sbW, sbH, sbD),
          bodyMat
        );
        soundbar.position.set(0, sbY, 0.022 + sbD / 2);
        soundbar.castShadow = true;
        const sbTrim = new THREE.Mesh(
          new THREE.BoxGeometry(sbW, 0.006, sbD + 0.004),
          trimMat
        );
        sbTrim.position.set(0, sbY + sbH / 2, 0.022 + sbD / 2);

        // 4. Wall-Mounted 4K OLED Smart TV
        const tvW = Math.min(0.96, consoleLen - 0.08);
        const tvH = 0.55;
        const tvY = 1.16;
        const bracket = new THREE.Mesh(
          new THREE.BoxGeometry(0.36, 0.26, 0.026),
          bodyMat
        );
        bracket.position.set(0, tvY, 0.032);

        const tvChassis = new THREE.Mesh(
          new THREE.BoxGeometry(tvW, tvH, 0.024),
          bodyMat
        );
        tvChassis.position.set(0, tvY, 0.052);
        tvChassis.castShadow = true;

        const tvGlass = new THREE.Mesh(
          new THREE.BoxGeometry(tvW - 0.024, tvH - 0.024, 0.005),
          materials.applianceGlassMaterial
        );
        tvGlass.position.set(0, tvY, 0.065);

        const tvGlow = new THREE.Mesh(
          new THREE.BoxGeometry(tvW + 0.03, tvH + 0.03, 0.008),
          materials.ledStripMaterial
        );
        tvGlow.position.set(0, tvY, 0.035);

        [-tvW / 2, tvW / 2].forEach((bx) => {
          const bezel = new THREE.Mesh(
            new THREE.BoxGeometry(0.008, tvH, 0.026),
            trimMat
          );
          bezel.position.set(bx, tvY, 0.052);
          tvGrp.add(bezel);
        });

        tvGrp.add(
          credBody,
          credTop,
          drawerGap,
          underLed,
          vase,
          bookStack,
          soundbar,
          sbTrim,
          bracket,
          tvChassis,
          tvGlass,
          tvGlow
        );
        interiorGroup.add(tvGrp);
      };

      const buildCompactContBistro = (bx: number) => {
        const bTop = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.036, 0.42), materials.countertopMaterial);
        bTop.position.set(bx, cFloorY + 0.74, cFrontZ - 0.25);
        const bLegL = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.72, 0.36), materials.metalTrimMaterial);
        bLegL.position.set(bx - 0.38, cFloorY + 0.36, cFrontZ - 0.25);
        const bLegR = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.72, 0.36), materials.metalTrimMaterial);
        bLegR.position.set(bx + 0.38, cFloorY + 0.36, cFrontZ - 0.25);
        interiorGroup.add(bTop, bLegL, bLegR);
        [-0.24, 0.24].forEach((sxOff) => {
          const stoolSeat = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.04, 14), materials.cabinetMaterial);
          stoolSeat.position.set(bx + sxOff, cFloorY + 0.48, cFrontZ - 0.44);
          const stoolLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.08, 0.46, 10), materials.metalTrimMaterial);
          stoolLeg.position.set(bx + sxOff, cFloorY + 0.23, cFrontZ - 0.44);
          interiorGroup.add(stoolSeat, stoolLeg);
        });
      };

      const effectiveContPlan: FloorPlanId =
        !is40ft && cPlan === 'container-2bed-split' ? 'container-1bed-studio' : cPlan;
      const cwResolved = resolveContainerWindowsConfig(state);
      const hasRearKitchenWindow = is40ft
        ? cwResolved.backCenter !== 'none'
        : cwResolved.backRight !== 'none';

      const buildContainerMepCore = (mepX: number, outletXs: number[]) => {
        const mepGrp = new THREE.Group();
        const mepZ = cRearZ + 0.008;
        // Ultra-slim flush-recessed 100A/200A distribution breaker hatch (plumbing & conduits concealed in wall cavity)
        const trimMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.35, metalness: 0.25 });
        const doorMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.28, metalness: 0.15 });
        const panelTrim = new THREE.Mesh(
          new THREE.BoxGeometry(0.28, 0.38, 0.012),
          trimMat
        );
        panelTrim.position.set(mepX, cFloorY + 1.58, mepZ);
        const panelDoor = new THREE.Mesh(
          new THREE.BoxGeometry(0.23, 0.32, 0.014),
          doorMat
        );
        panelDoor.position.set(mepX, cFloorY + 1.58, mepZ + 0.004);
        const flushLatch = new THREE.Mesh(
          new THREE.BoxGeometry(0.014, 0.036, 0.016),
          materials.chassisMaterial
        );
        flushLatch.position.set(mepX + 0.085, cFloorY + 1.58, mepZ + 0.006);
        mepGrp.add(panelTrim, panelDoor, flushLatch);

        // Architectural wall duplex electrical outlets / switches along rear studio wall
        outletXs.forEach((ox) => {
          const plate = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.12, 0.012), doorMat);
          plate.position.set(ox, cFloorY + 0.42, cRearZ + 0.008);
          mepGrp.add(plate);
        });
        interiorGroup.add(mepGrp);
      };

      // Partition layouts per FloorPlanId
      const hasBathWanted = effectiveContPlan !== 'container-base-shell' || state.hasLuxuryBathPod !== false;
      const hasKitchenWanted = effectiveContPlan !== 'container-base-shell' || state.hasKitchenetteModule !== false;

      if (effectiveContPlan === 'container-base-shell') {
        // Turnkey Base Option: compact bath pod (~1.24m/1.30m) + L-shaped kitchenette flush against bath wall for a spacious East sleeping zone
        const bathW = is40ft ? 1.30 : 1.24;
        const bathCenterX = cLeftX + bathW / 2;
        if (hasBathWanted) {
          buildCompactContBath(bathCenterX, -0.51, bathW, 1.22);
        }
        const bathOuterRightX = bathCenterX + bathW / 2 + cWallT / 2;
        buildContainerMepCore(
          is40ft ? 5.38 : 2.68,
          is40ft ? [-0.6, 2.2, 4.8] : [1.45, 2.45]
        );
        let contKitchenEndX = bathOuterRightX;
        if (hasKitchenWanted) {
          if (is40ft) {
            const kStartX = hasBathWanted ? bathOuterRightX + 0.008 : -5.60;
            const kEndX = hasBathWanted ? kStartX + 2.42 : -3.18;
            contKitchenEndX = kEndX;
            buildCompactContKitchen(
              kStartX,
              kEndX,
              !hasBathWanted && cwResolved.backLeft !== 'none',
              {
                returnSide: 'right',
                sinkAlignX: (kStartX + kEndX - 0.56) / 2,
                armZ: 1.76,
                dinerExtensionLength: 0.56,
              }
            );
          } else {
            const kStartX = hasBathWanted ? bathOuterRightX + 0.008 : -2.75;
            const kEndX = hasBathWanted ? kStartX + 1.78 : -0.95;
            contKitchenEndX = kEndX;
            buildCompactContKitchen(
              kStartX,
              kEndX,
              !hasBathWanted && cwResolved.backLeft !== 'none',
              {
                returnSide: 'right',
                sinkAlignX: (kStartX + kEndX - 0.54) / 2,
                armZ: 1.70,
                dinerExtensionLength: 0.56,
              }
            );
          }
        }
        if (state.hasLivingSofa) {
          buildCompactContSofa(
            is40ft ? 1.85 : 2.12,
            is40ft ? 1.75 : 1.40,
            'north',
            is40ft || !state.hasLuxuryBedSuite
          );
        }
        if (state.hasLuxuryBedSuite) {
          const bedL = 1.88;
          const bedX = is40ft
            ? cRightX - 1.56
            : hasKitchenWanted
            ? contKitchenEndX + 0.04 + bedL / 2
            : cRightX - 1.52;
          const bedZ = state.hasLivingSofa ? (is40ft ? -0.36 : -0.39) : -0.20;
          buildCompactContBed(bedX, bedZ, 1.38, bedL, 'east');
        }
        if (state.hasRelaxationChair) {
          const chairX = is40ft
            ? state.hasLuxuryBedSuite
              ? cRightX - 2.98
              : cRightX - 0.44
            : cRightX - 0.42;
          buildRelaxationChair(interiorGroup, chairX, cFloorY, cRearZ + 0.42, -Math.PI * 0.28);
        }
      } else if (effectiveContPlan === 'container-1bed-studio' || effectiveContPlan === 'container-1bed-lounge') {
        // Enclosed Left Master Bedroom + Central Compact Enclosed Toilet & Bath + Right L-Shaped Kitchen & Lounge
        const partX = is40ft ? -2.75 : -0.58;
        const doorZ = cFrontZ - 0.42;
        addContWall(partX, (cRearZ + doorZ - 0.36) / 2, cWallT, doorZ - 0.36 - cRearZ);
        addContDoorPanel(partX, doorZ);
        addContWall(partX, (doorZ + 0.36 + cFrontZ) / 2, cWallT, cFrontZ - (doorZ + 0.36));

        if (Boolean(state.hasLuxuryBedSuite)) {
          const bedL = is40ft ? 1.96 : 1.84;
          const bedW = is40ft ? 1.44 : 1.36;
          buildCompactContBed(cLeftX + bedL / 2 + 0.04, cRearZ + bedW / 2 + 0.04, bedW, bedL, 'east');
        }

        if (state.hasWardrobe) {
          const wr = new THREE.Mesh(new THREE.BoxGeometry(0.40, 2.05, 0.94), materials.cabinetMaterial);
          wr.position.set(partX - 0.24, cFloorY + 1.025, cRearZ + 0.52);
          interiorGroup.add(wr);
        }

        const bathW = is40ft ? 1.30 : 1.24;
        const bathD = 1.22;
        const bathCenterX = partX + bathW / 2 + 0.01;
        if (hasBathWanted) {
          buildCompactContBath(bathCenterX, cRearZ + bathD / 2, bathW, bathD);
        }

        const bathOuterRightX = hasBathWanted
          ? bathCenterX + bathW / 2 + cWallT / 2
          : partX + cWallT / 2;

        if (hasKitchenWanted) {
          if (is40ft) {
            const kStartX = bathOuterRightX + 0.008;
            const kEndX = kStartX + 2.02;
            buildCompactContKitchen(kStartX, kEndX, false, {
              returnSide: 'right',
              sinkAlignX: (kStartX + kEndX - 0.36) / 2,
              armZ: 1.56,
              dinerExtensionLength: 0.42,
            });
          } else {
            buildCompactContKitchen(1.22, 2.90, hasRearKitchenWindow, {
              returnSide: 'left',
              sinkAlignX: 2.15,
              hasReturnWallBacksplash: hasBathWanted,
            });
          }
        }

        if (effectiveContPlan === 'container-1bed-lounge' || state.hasLivingSofa) {
          if (is40ft) {
            buildCompactContSofa(3.15, 1.95, 'north', true);
          } else {
            buildCompactContSofa(2.05, 1.38, 'north', false);
          }
        } else {
          buildCompactContBistro(is40ft ? 2.45 : 2.05);
        }

        if (state.hasTvConsole) {
          if (is40ft) {
            buildCompactContTvConsole(2.95, cRearZ, 'south', 1.12, 0.25);
          } else {
            const tvMountX = hasBathWanted ? bathCenterX + bathW / 2 + cWallT / 2 : partX + cWallT / 2;
            buildCompactContTvConsole(tvMountX, -0.44, 'east', 0.96, 0.20);
          }
        }

        if (state.hasRelaxationChair) {
          if (is40ft) {
            buildRelaxationChair(interiorGroup, cRightX - 0.56, cFloorY, cRearZ + 0.52, -Math.PI * 0.28);
          } else {
            buildRelaxationChair(interiorGroup, cLeftX + 0.46, cFloorY, cFrontZ - 0.46, Math.PI * 0.72);
          }
        }
      } else if (effectiveContPlan === 'container-2bed-split') {
        // Dual-End Private Bedrooms Flanking Central Compact Toilet/Bath, Kitchenette beside Bath Pod & Lounge (40FT)
        const westPartX = -2.75;
        const eastPartX = 2.75;
        const doorZ = cFrontZ - 0.42;

        [westPartX, eastPartX].forEach((px) => {
          addContWall(px, (cRearZ + doorZ - 0.36) / 2, cWallT, doorZ - 0.36 - cRearZ);
          addContDoorPanel(px, doorZ);
          addContWall(px, (doorZ + 0.36 + cFrontZ) / 2, cWallT, cFrontZ - (doorZ + 0.36));
        });

        if (Boolean(state.hasLuxuryBedSuite)) {
          buildCompactContBed(cLeftX + 1.00, cRearZ + 0.72, 1.34, 1.88, 'east');
          buildCompactContBed(eastPartX + 1.00, cRearZ + 0.72, 1.34, 1.88, 'east');
        }

        if (state.hasWardrobe) {
          const wr = new THREE.Mesh(new THREE.BoxGeometry(0.40, 2.05, 0.94), materials.cabinetMaterial);
          wr.position.set(westPartX - 0.24, cFloorY + 1.025, cRearZ + 0.52);
          interiorGroup.add(wr);
        }

        const bathW = 1.30;
        const bathCenterX = westPartX + 0.66;
        if (hasBathWanted) {
          buildCompactContBath(bathCenterX, cRearZ + 0.61, bathW, 1.22);
        }
        const bathOuterRightX = hasBathWanted
          ? bathCenterX + bathW / 2 + cWallT / 2
          : westPartX + cWallT / 2;
        if (hasKitchenWanted) {
          const kStartX = bathOuterRightX + 0.008;
          const kEndX = kStartX + 2.02;
          buildCompactContKitchen(kStartX, kEndX, false, {
            returnSide: 'right',
            sinkAlignX: (kStartX + kEndX - 0.36) / 2,
            armZ: 1.56,
            dinerExtensionLength: 0.42,
          });
        }
        if (state.hasLivingSofa) {
          buildCompactContSofa(1.00, 1.24, 'east', true, 0.18);
        }
        if (Boolean(state.hasTvConsole)) {
          buildCompactContTvConsole(eastPartX - cWallT / 2, -0.39, 'west', 1.06, 0.24);
        }
        if (state.hasRelaxationChair) {
          buildRelaxationChair(interiorGroup, 1.88, cFloorY, cRearZ + 0.44, -Math.PI * 0.12);
        }
      }

      // Optional HVAC Mini-Split System (Indoor Head + Exterior Condenser)
      if (Boolean(state.hasHvacMiniSplit) || Boolean(state.hasAirConditionerUnit)) {
        const acX = is40ft ? 1.45 : 0;
        const indoorAc = createDetailedIndoorAcUnit(acX, cFloorY + height - 0.34, cRearZ + 0.12, 0);
        interiorGroup.add(indoorAc);
        const outdoorAc = createDetailedOutdoorAcUnit(acX, 0.56, -depth / 2, 0.86, 0.65, 0.34, 0.08);
        rootGroup.add(outdoorAc);
      }

      // Architectural Shadow-Gap Skirting Trim along Shipping Container Rear & Side Walls
      const skirtMat = materials.sofaLegMaterial || materials.chassisMaterial;
      const rearSkirt = new THREE.Mesh(new THREE.BoxGeometry(length - 0.24, 0.055, 0.012), skirtMat);
      rearSkirt.position.set(0, cFloorY + 0.0275, cRearZ + 0.006);
      const leftSkirt = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.055, depth - 0.24), skirtMat);
      leftSkirt.position.set(cLeftX + 0.006, cFloorY + 0.0275, 0);
      interiorGroup.add(rearSkirt, leftSkirt);

      // Interior LED Recessed Ceiling Downlights + Warm/Day PointLights
      const cLights = is40ft ? 5 : 3;
      const cStep = (length - 1.4) / (cLights + 1);
      for (let i = 1; i <= cLights; i++) {
        const lx = -length / 2 + 0.7 + i * cStep;
        const fix = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.02, 12), materials.downlightMaterial);
        fix.position.set(lx, cFloorY + height - 0.02, 0);
        interiorGroup.add(fix);

        const ptLight = new THREE.PointLight(
          state.lightingPackage === 'halo-strip-ambient' ? 0xffaa44 : 0xfff4e6,
          isNight ? 9.0 : isGolden ? 6.0 : 3.2,
          5.8,
          1.5
        );
        ptLight.position.set(lx, cFloorY + height - 0.18, 0);
        interiorLights.push(ptLight);
        interiorGroup.add(ptLight);
      }

    } else {
      let bathPodW = 1.45;
      let bathPodD = Math.min(1.8, isExpandable ? houseDepth * 0.35 : effectiveDepth * 0.5);
      let bathX = -length / 2 + bathPodW / 2 + 0.15;
      let bathZ = -effectiveDepth / 2 + bathPodD / 2 + 0.15;

      if (modelSeries === 'space-capsule') {
        bathX = -length / 2 + 1.25;
        bathZ = -effectiveDepth / 2 + bathPodD / 2 + 0.2;
      } else if (isAppleCabin) {
        // In Apple Cabin (depth 2.2m or 3.5m for AC02):
        // Push bathroom pod strictly against solid rear wall (-Z) and solid side wall (-X)
        // Constrain pod depth so front wall maintains absolute physical clearance (>0.94m aisle)
        // from front panoramic double glass curtain wall.
        const podD = depth > 3.0 ? 1.40 : 1.10;
        bathPodW = 1.40;
        bathPodD = podD;
        bathX = -length / 2 + wallThickness + bathPodW / 2 + 0.12;
        bathZ = -depth / 2 + wallThickness + bathPodD / 2;
      }

      // A. Integrated Luxury Bathroom Pod
      if (state.hasLuxuryBathPod) {
        const bathPodGroup = new THREE.Group();

        const bathWallMat = materials.bambooCharcoalWallMaterial || materials.interiorWallMaterial;
        const bathWallT = isAppleCabin ? 0.05 : 0.08;

        const partWallSide = new THREE.Mesh(
          new THREE.BoxGeometry(bathWallT, height - 0.1, bathPodD),
          bathWallMat
        );
        partWallSide.position.set(bathX + bathPodW / 2, (height - 0.1) / 2 + 0.15, bathZ);
        partWallSide.castShadow = true;
        bathPodGroup.add(partWallSide);

        const doorGap = 0.74;
        const frontWallW = bathPodW - doorGap;
        const partWallFront = new THREE.Mesh(
          new THREE.BoxGeometry(frontWallW, height - 0.1, bathWallT),
          bathWallMat
        );
        partWallFront.position.set(bathX - doorGap / 2, (height - 0.1) / 2 + 0.15, bathZ + bathPodD / 2);
        bathPodGroup.add(partWallFront);

        // Access Door with Frame, Lever Handle and Privacy Latch (reflects state.bathroomDoor)
        const podBathStyle = state.bathroomDoor || 'bath-wpc-waterproof-white';
        const doorLeafW = doorGap - 0.02;
        const doorLeafH = height - 0.22;
        const podDoorMat =
          podBathStyle === 'bath-recessed-morandi-grey'
            ? new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.4 })
            : podBathStyle === 'bath-alu-frosted-glass' ||
              podBathStyle === 'bath-fluted-reeded-glass' ||
              podBathStyle === 'bath-pdlc-smart-privacy' ||
              podBathStyle === 'bath-titanium-magnesium-alloy'
            ? new THREE.MeshPhysicalMaterial({
                color: podBathStyle === 'bath-titanium-magnesium-alloy' ? 0x475569 : 0xdbeafe,
                roughness: 0.36,
                clearcoat: 0.6,
                transparent: true,
                opacity: 0.66,
              })
            : new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 });
        const doorLeaf = new THREE.Mesh(
          new THREE.BoxGeometry(doorLeafW, doorLeafH, 0.035),
          podDoorMat
        );
        doorLeaf.position.set(bathX + frontWallW / 2 + 0.06, 0.15 + doorLeafH / 2, bathZ + bathPodD / 2 - 0.06);
        doorLeaf.rotation.y = podBathStyle === 'bath-pocket-sliding-wetroom' ? 0 : -0.32;

        const doorHandle = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.02, 0.04), materials.brassHandleMaterial || materials.metalTrimMaterial);
        doorHandle.position.set(bathX + frontWallW / 2 + doorLeafW * 0.4, 0.15 + 1.02, bathZ + bathPodD / 2);

        bathPodGroup.add(doorLeaf, doorHandle);

        // Shower Enclosure
        const showerTray = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.05, 0.8), materials.chassisMaterial);
        showerTray.position.set(bathX - bathPodW / 2 + 0.45, 0.175, bathZ - bathPodD / 2 + 0.45);
        bathPodGroup.add(showerTray);

        const showerGlass = new THREE.Mesh(new THREE.BoxGeometry(0.8, height - 0.4, 0.018), materials.glassMaterial);
        showerGlass.position.set(bathX - bathPodW / 2 + 0.45, height / 2 + 0.1, bathZ - bathPodD / 2 + 0.85);
        bathPodGroup.add(showerGlass);

        const showerHead = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.02, 16), materials.metalTrimMaterial);
        showerHead.position.set(bathX - bathPodW / 2 + 0.45, height - 0.25, bathZ - bathPodD / 2 + 0.45);
        const showerArm = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 0.35), materials.metalTrimMaterial);
        showerArm.position.set(bathX - bathPodW / 2 + 0.45, height - 0.20, bathZ - bathPodD / 2 + 0.30);
        bathPodGroup.add(showerHead, showerArm);

        // Upgraded Porcelain Toilet (WC)
        const tBase = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.40, 0.52), materials.ceramicVesselMaterial || materials.countertopMaterial);
        tBase.position.set(bathX + 0.25, 0.15 + 0.20, bathZ - bathPodD / 2 + 0.32);
        const tSeat = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.03, 0.46), materials.ceramicVesselMaterial || materials.countertopMaterial);
        tSeat.position.set(bathX + 0.25, 0.15 + 0.415, bathZ - bathPodD / 2 + 0.34);
        const tTank = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.38, 0.18), materials.ceramicVesselMaterial || materials.countertopMaterial);
        tTank.position.set(bathX + 0.25, 0.15 + 0.59, bathZ - bathPodD / 2 + 0.10);
        const flushPlate = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.015), materials.metalTrimMaterial);
        flushPlate.position.set(bathX + 0.25, 0.15 + 1.15, bathZ - bathPodD / 2 + 0.01);
        bathPodGroup.add(tBase, tSeat, tTank, flushPlate);

        // Upgraded Floating Vanity with Vessel Basin, Faucet & Backlit Mirror
        const vanity = new THREE.Mesh(
          new THREE.BoxGeometry(0.55, 0.44, 0.42),
          materials.cabinetWoodNicheMaterial || materials.sofaWoodFrameMaterial
        );
        vanity.position.set(bathX + 0.25, 0.15 + 0.55, bathZ + 0.35);
        vanity.castShadow = true;

        const vTop = new THREE.Mesh(new THREE.BoxGeometry(0.57, 0.03, 0.44), materials.countertopMaterial);
        vTop.position.set(bathX + 0.25, 0.15 + 0.785, bathZ + 0.35);

        const basin = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.32), materials.ceramicVesselMaterial || materials.countertopMaterial);
        basin.position.set(bathX + 0.25, 0.15 + 0.86, bathZ + 0.35);

        const faucet = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.18, 12), materials.brassHandleMaterial || materials.metalTrimMaterial);
        faucet.position.set(bathX + 0.42, 0.15 + 0.89, bathZ + 0.35);
        const spout = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.015, 0.015), materials.brassHandleMaterial || materials.metalTrimMaterial);
        spout.position.set(bathX + 0.36, 0.15 + 0.96, bathZ + 0.35);

        const mirrorGlow = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.78, 0.015), materials.ledStripMaterial);
        mirrorGlow.position.set(bathX + 0.25, 0.15 + 1.45, bathZ + 0.35);
        const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.74, 0.02), materials.glassMaterial);
        mirror.position.set(bathX + 0.25, 0.15 + 1.45, bathZ + 0.35 - 0.01);

        bathPodGroup.add(vanity, vTop, basin, faucet, spout, mirrorGlow, mirror);

        interiorGroup.add(bathPodGroup);
      }

      // B. Gourmet Kitchenette Module
      if (state.hasKitchenetteModule) {
        const kitchenGroup = new THREE.Group();
        const kitchenLength = Math.min(2.8, Math.max(1.8, length * 0.28));
        const kDepth = 0.54;
        const kHeight = 0.88;

        const rearWallZ = isAppleCabin ? -depth / 2 : -effectiveDepth / 2;
        const kitchenRearZ = rearWallZ + wallThickness + 0.05;
        const kitchenZ = kitchenRearZ + kDepth / 2;

        let kitchenX = Math.min(length / 2 - kitchenLength / 2 - 1.2, (state.hasLuxuryBathPod ? bathX + bathPodW / 2 + 0.25 : -length / 2 + 0.8) + kitchenLength / 2);
        if (isAppleCabin) {
          kitchenX = state.hasLuxuryBathPod
            ? bathX + bathPodW / 2 + 0.25 + kitchenLength / 2
            : -length / 2 + wallThickness + kitchenLength / 2 + 0.2;
        }

        const lowerCab = new THREE.Mesh(new THREE.BoxGeometry(kitchenLength, kHeight, kDepth), materials.cabinetMaterial);
        lowerCab.position.set(kitchenX, 0.15 + kHeight / 2, kitchenZ);
        lowerCab.castShadow = true;
        kitchenGroup.add(lowerCab);

        const counter = new THREE.Mesh(new THREE.BoxGeometry(kitchenLength + 0.04, 0.04, kDepth + 0.03), materials.countertopMaterial);
        counter.position.set(kitchenX, 0.15 + kHeight + 0.02, kitchenZ + 0.01);
        counter.castShadow = true;
        kitchenGroup.add(counter);

        const sinkX = kitchenX - kitchenLength / 4;
        const sinkMesh = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.12, 0.36), materials.chassisMaterial);
        sinkMesh.position.set(sinkX, 0.15 + kHeight - 0.04, kitchenZ);
        kitchenGroup.add(sinkMesh);

        const faucet = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.012, 8, 16, Math.PI), materials.metalTrimMaterial);
        faucet.position.set(sinkX, 0.15 + kHeight + 0.14, kitchenZ - 0.12);
        kitchenGroup.add(faucet);

        const cookX = kitchenX + kitchenLength / 4;
        const cooktop = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.01, 0.38), materials.chassisMaterial);
        cooktop.position.set(cookX, 0.15 + kHeight + 0.025, kitchenZ);
        kitchenGroup.add(cooktop);

        const upperH = 0.62;
        const upperD = 0.32;
        const upperCab = new THREE.Mesh(new THREE.BoxGeometry(kitchenLength, upperH, upperD), materials.cabinetMaterial);
        upperCab.position.set(
          kitchenX,
          0.15 + kHeight + 0.65 + upperH / 2,
          kitchenRearZ + upperD / 2
        );
        upperCab.castShadow = true;
        kitchenGroup.add(upperCab);

        const ledStrip = new THREE.Mesh(new THREE.BoxGeometry(kitchenLength - 0.1, 0.015, 0.02), materials.ledStripMaterial);
        ledStrip.position.set(
          kitchenX,
          0.15 + kHeight + 0.64,
          kitchenRearZ + upperD - 0.02
        );
        kitchenGroup.add(ledStrip);

        interiorGroup.add(kitchenGroup);
      }

      // C. Luxury Bedroom Suite
      if (state.hasLuxuryBedSuite) {
        const bedGroup = new THREE.Group();
        const bedW = length > 8 ? 1.65 : 1.45;
        const bedL = 2.0;

        let bedX = length / 2 - bedL / 2 - 0.45;
        let bedZ = -effectiveDepth / 2 + bedW / 2 + 0.25;
        let bedY = 0.15;
        let bedRotationY = 0;

        if (modelSeries === 'space-capsule') {
          // Space Capsule: positioned inside the 270° panoramic observation cockpit
          bedX = length / 2 - 1.45;
          bedZ = 0;
          bedRotationY = Math.PI / 2;
        } else if (isDuplex) {
          // AD Duplex: master bedroom suite is elevated on the upper cantilever level
          bedX = 1.0;
          bedZ = -depth / 2 + bedW / 2 + 0.22;
          bedY = 2.48 + 0.18; // Upper floor elevation
          bedRotationY = 0;
        } else if (isAC02) {
          bedX = length / 2 - 1.85;
          bedZ = 0;
          bedRotationY = Math.PI / 2;
        } else if (isAppleCabin) {
          // AC01, AC03, AC04: pushed against solid rear wall on opposite end (+X)
          bedX = length / 2 - bedL / 2 - 0.35;
          bedZ = -depth / 2 + bedW / 2 + 0.20;
          bedRotationY = 0;
        }

        const frame = new THREE.Mesh(new THREE.BoxGeometry(bedL, 0.22, bedW), materials.sofaWoodFrameMaterial || materials.chassisMaterial);
        frame.position.set(bedX, bedY + 0.11, bedZ);
        frame.rotation.y = bedRotationY;
        frame.castShadow = true;
        bedGroup.add(frame);

        const mattress = new THREE.Mesh(new THREE.BoxGeometry(bedL - 0.06, 0.24, bedW - 0.06), materials.bedLinenMaterial);
        mattress.position.set(bedX, bedY + 0.22 + 0.12, bedZ);
        mattress.rotation.y = bedRotationY;
        bedGroup.add(mattress);

        const duvet = new THREE.Mesh(new THREE.BoxGeometry((bedL - 0.06) * 0.72, 0.14, bedW - 0.04), materials.bedDuvetMaterial);
        duvet.position.set(bedX + (bedRotationY === 0 ? 0.25 : 0), bedY + 0.35 + 0.07, bedZ + (bedRotationY === Math.PI / 2 ? 0.25 : 0));
        duvet.rotation.y = bedRotationY;
        bedGroup.add(duvet);

        [-bedW * 0.25, bedW * 0.25].forEach((pz) => {
          const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.12, 0.52), materials.bedLinenMaterial);
          pillow.position.set(bedX - (bedRotationY === 0 ? bedL / 2 - 0.3 : 0), bedY + 0.46 + 0.06, bedZ + (bedRotationY === 0 ? pz : 0));
          pillow.rotation.y = bedRotationY;
          bedGroup.add(pillow);
        });

        [-bedW / 2 - 0.28, bedW / 2 + 0.28].forEach((nz) => {
          const stand = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.28, 0.42), materials.nightstandWoodMaterial || materials.cabinetMaterial);
          stand.position.set(bedX - (bedRotationY === 0 ? bedL / 2 - 0.25 : 0), bedY + 0.14, bedZ + (bedRotationY === 0 ? nz : 0));
          bedGroup.add(stand);

          const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.18, 12), materials.lampGlowMaterial || materials.ledStripMaterial);
          lamp.position.set(bedX - (bedRotationY === 0 ? bedL / 2 - 0.25 : 0), bedY + 0.37, bedZ + (bedRotationY === 0 ? nz : 0));
          bedGroup.add(lamp);
        });

        interiorGroup.add(bedGroup);
      }

      // D. Designer Living Room Lounge
      const hasSpaceForLounge = length > 6.2 || modelSeries === 'space-capsule';
      if (hasSpaceForLounge && Boolean(state.hasLivingSofa)) {
        const loungeGroup = new THREE.Group();
        let sofaX = 0;
        let sofaZ = 0.2;
        let sofaW = Math.min(2.2, Math.max(1.6, length * 0.28));

        if (state.modelId === 'one-bedroom') {
          sofaX = -0.85;
          sofaZ = 0.15;
        } else if (state.modelId === 'two-bedroom') {
          sofaX = 0;
          sofaZ = 0.2;
        } else if (modelSeries === 'space-capsule') {
          sofaX = 0;
          sofaZ = 0.1;
        }

        const sofaD = 0.82;
        const armW = 0.15;
        const usableW = sofaW - armW * 2;
        const legH = 0.07;
        const plinthH = 0.04;

        // Plinth & Legs
        const plinth = new THREE.Mesh(
          new THREE.BoxGeometry(sofaW - 0.06, plinthH, sofaD - 0.06),
          materials.sofaWoodFrameMaterial || materials.cabinetMaterial
        );
        plinth.position.set(sofaX, 0.15 + legH + plinthH / 2, sofaZ);
        loungeGroup.add(plinth);

        [-sofaW / 2 + 0.10, sofaW / 2 - 0.10].forEach((lx) => {
          [-sofaD / 2 + 0.08, sofaD / 2 - 0.08].forEach((lz) => {
            const leg = new THREE.Mesh(
              new THREE.CylinderGeometry(0.015, 0.010, legH, 10),
              materials.brassHandleMaterial || materials.metalTrimMaterial
            );
            leg.position.set(sofaX + lx, 0.15 + legH / 2, sofaZ + lz);
            loungeGroup.add(leg);
          });
        });

        // Upholstered Base
        const baseH = 0.20;
        const sofaBase = new THREE.Mesh(
          new THREE.BoxGeometry(sofaW, baseH, sofaD),
          materials.sofaBoucleMaterial || materials.furnitureFabricMaterial
        );
        sofaBase.position.set(sofaX, 0.15 + legH + plinthH + baseH / 2, sofaZ);
        sofaBase.castShadow = true;
        loungeGroup.add(sofaBase);

        // Segmented Dual Cushions
        const cushionW = (usableW - 0.02) / 2;
        [-usableW / 4 - 0.01, usableW / 4 + 0.01].forEach((cx) => {
          const cushion = new THREE.Mesh(
            new THREE.BoxGeometry(cushionW, 0.13, sofaD - 0.16),
            materials.sofaBoucleMaterial || materials.furnitureFabricMaterial
          );
          cushion.position.set(sofaX + cx, 0.15 + legH + plinthH + baseH + 0.065, sofaZ + 0.06);
          cushion.castShadow = true;
          loungeGroup.add(cushion);
        });

        // Backrest Frame & Cushions
        const backFrameH = 0.42;
        const sofaBack = new THREE.Mesh(
          new THREE.BoxGeometry(sofaW, backFrameH, 0.16),
          materials.sofaBoucleMaterial || materials.furnitureFabricMaterial
        );
        sofaBack.position.set(sofaX, 0.15 + legH + plinthH + baseH + backFrameH / 2, sofaZ - sofaD / 2 + 0.08);
        sofaBack.castShadow = true;
        loungeGroup.add(sofaBack);

        // Sculpted Armrests
        [-sofaW / 2 + armW / 2, sofaW / 2 - armW / 2].forEach((ax) => {
          const arm = new THREE.Mesh(
            new THREE.BoxGeometry(armW, 0.26, sofaD),
            materials.sofaBoucleMaterial || materials.furnitureFabricMaterial
          );
          arm.position.set(sofaX + ax, 0.15 + legH + plinthH + baseH + 0.13, sofaZ);
          loungeGroup.add(arm);
        });

        // Accent Pillows
        [-usableW * 0.32, usableW * 0.32].forEach((px, idx) => {
          const pillow = new THREE.Mesh(
            new THREE.BoxGeometry(0.28, 0.28, 0.10),
            idx === 0 ? materials.sofaCushionAccent1 : materials.sofaCushionAccent2
          );
          pillow.position.set(sofaX + px, 0.15 + legH + plinthH + baseH + 0.20, sofaZ - sofaD / 2 + 0.18);
          pillow.rotation.y = idx === 0 ? -0.22 : 0.22;
          pillow.rotation.x = -0.15;
          loungeGroup.add(pillow);
        });

        // Coffee Table
        const tableW = Math.min(1.0, sofaW * 0.58);
        const tableD = 0.45;
        const maxTableZ = effectiveDepth / 2 - wallThickness - tableD / 2 - 0.15;
        const tableZ = Math.min(maxTableZ, sofaZ + sofaD / 2 + 0.35 + tableD / 2);

        // Area Rug with true 3D pile depth
        const rugD = Math.min(1.6, effectiveDepth - 0.6);
        const rugThickness = 0.012;
        const rugBaseY = 0.153;
        const rugTopY = rugBaseY + rugThickness;
        const rug = new THREE.Mesh(
          new THREE.BoxGeometry(sofaW + 0.4, rugThickness, rugD),
          materials.rugMaterial || materials.furnitureFabricMaterial
        );
        rug.position.set(sofaX, rugBaseY + rugThickness / 2, (sofaZ + tableZ) / 2);
        rug.receiveShadow = true;
        rug.castShadow = true;
        loungeGroup.add(rug);

        const table = new THREE.Mesh(new THREE.BoxGeometry(tableW, 0.30, tableD), materials.travertineTableMaterial || materials.cabinetMaterial);
        table.position.set(sofaX, rugTopY + 0.15, tableZ);
        table.castShadow = true;
        loungeGroup.add(table);

        // Wall-Mounted TV on Front Wall (Optional Add-on)
        if (Boolean(state.hasTvConsole)) {
          const tvWallZ = effectiveDepth / 2 - wallThickness;
          const tvY = 0.15 + 1.25;
          const tvScreen = new THREE.Mesh(new THREE.BoxGeometry(Math.min(1.35, sofaW * 0.85), 0.76, 0.025), materials.chassisMaterial);
          tvScreen.position.set(sofaX, tvY, tvWallZ - 0.02);
          const tvGlass = new THREE.Mesh(new THREE.BoxGeometry(Math.min(1.32, sofaW * 0.85 - 0.03), 0.73, 0.005), materials.applianceGlassMaterial);
          tvGlass.position.set(sofaX, tvY, tvWallZ - 0.035);
          const tvGlow = new THREE.Mesh(new THREE.BoxGeometry(Math.min(1.36, sofaW * 0.85 + 0.04), 0.78, 0.008), materials.ledStripMaterial);
          tvGlow.position.set(sofaX, tvY, tvWallZ - 0.005);

          // Floating media shelf under TV
          const mediaShelf = new THREE.Mesh(new THREE.BoxGeometry(Math.min(1.45, sofaW * 0.9), 0.18, 0.22), materials.cabinetMaterial);
          mediaShelf.position.set(sofaX, 0.15 + 0.50, tvWallZ - 0.11);
          loungeGroup.add(tvScreen, tvGlass, tvGlow, mediaShelf);
        }

        interiorGroup.add(loungeGroup);
      }

      if (Boolean(state.hasRelaxationChair)) {
        buildRelaxationChair(
          interiorGroup,
          length * 0.20,
          0.15,
          effectiveDepth / 2 - wallThickness - 0.48,
          -Math.PI * 0.75
        );
      }

      // E. HVAC Mini-Split / Air Conditioner (White Indoor Head & Detailed White Outdoor Unit)
      if (state.hasHvacMiniSplit || state.hasAirConditionerUnit) {
        const hvacX = length * 0.25;
        const rearWallZ = isAppleCabin ? -depth / 2 : -effectiveDepth / 2;
        const indoorHvac = createDetailedIndoorAcUnit(
          hvacX,
          height - 0.22,
          rearWallZ + 0.1 + wallThickness,
          0
        );
        interiorGroup.add(indoorHvac);

        const outdoorAc = createDetailedOutdoorAcUnit(
          hvacX,
          0.56,
          rearWallZ,
          0.86,
          0.65,
          0.34,
          0.08
        );
        rootGroup.add(outdoorAc);
      }

      // F. Smart Control Panel
      const smartPanel = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.28, 0.02),
        materials.capsuleGlowMaterial || materials.ledStripMaterial
      );
      smartPanel.position.set(bathX + bathPodW / 2 + 0.05, 1.35, bathZ + bathPodD / 2);
      interiorGroup.add(smartPanel);

      // G. Interior Point Lights
      const lightCount = length > 9 ? 6 : length > 6 ? 4 : 2;
      const lightSpacing = (length - 1.8) / (lightCount + 1);

      for (let i = 1; i <= lightCount; i++) {
        const spotPos = -length / 2 + 0.9 + i * lightSpacing;
        const spotX = spotPos;
        const spotZ = 0;
        const spotFixture = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.02, 12), materials.downlightMaterial);
        spotFixture.position.set(spotX, height + 0.14, spotZ);
        interiorGroup.add(spotFixture);

        const ptLight = new THREE.PointLight(
          state.lightingPackage === 'halo-strip-ambient' ? 0xffaa44 : 0xfff4e6,
          isNight ? 10.0 : isGolden ? 6.5 : 3.5,
          6.0,
          1.5
        );
        ptLight.position.set(spotX, height - 0.12, spotZ);
        interiorLights.push(ptLight);
        interiorGroup.add(ptLight);
      }
    }
  }

  rootGroup.add(interiorGroup);

  // =========================================================================
  // 5. EXTERIOR PERGOLA & PATIO DECK (User-Selectable Independently)
  // =========================================================================
  const showPatioDeck = Boolean(state.hasPatioDeck);
  const showPergolaCanopy = Boolean(state.hasExteriorPergolaDeck);

  if ((showPatioDeck || showPergolaCanopy) && !isFoldedMode) {
    // -----------------------------------------------------------------------
    // A. Proportions & Structural Dimensions Tailored to Each House Size
    // -----------------------------------------------------------------------
    const deckDepth = is10ft ? 2.3 : is20ft ? 2.7 : is30ft ? 3.1 : 3.4;
    const deckWidth = isExpandable
      ? (is10ft ? 5.2 : is20ft ? 6.0 : is30ft ? 6.6 : 6.8)
      : length + 0.6;
    const frontZ = (isExpandable ? houseDepth : effectiveDepth) / 2;
    const deckCenterZ = frontZ + deckDepth / 2;
    const deckSurfaceY = showPatioDeck ? 0.15 : 0.04; // Flush with interior subfloor when Patio Deck is installed, or ground slab height when Pergola stands directly on grade
    const plankThick = 0.024;
    const joistH = 0.096;
    const pierH = 0.03;

    // High-fidelity materials
    const darkFasciaMat = materials.chassisMaterial; // Powdercoated matte graphite
    const deckPlankMat = materials.woodDeckMaterial;
    const aluminumBeamMat = materials.chassisMaterial;
    const postMat = materials.q235SteelMaterial || materials.chassisMaterial;
    const hardwareMat = materials.metalTrimMaterial;
    const glassRailMat = materials.glassMaterial;
    const ledMat = materials.ledStripMaterial;
    const outdoorFabricMat = materials.furnitureFabricMaterial;
    const planterMat = new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.35 });
    const foliageMat = new THREE.MeshStandardMaterial({ color: '#274e13', roughness: 0.65 });
    const tableTopMat = new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.3, metalness: 0.2 });

    // -----------------------------------------------------------------------
    // B. Substructure: Foundation Leveling Footings & Perimeter Rim Joists
    // -----------------------------------------------------------------------
    if (showPatioDeck) {
    // 1. Concrete leveling pads with steel screw-jack collars
    const pierGeo = new THREE.CylinderGeometry(0.08, 0.09, pierH, 16);
    const pierMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.9 });
    const pierJackGeo = new THREE.CylinderGeometry(0.03, 0.03, 0.02, 12);

    const pierCols = is10ft ? 3 : is20ft ? 4 : is30ft ? 5 : 6;
    const pierRows = 3;
    for (let c = 0; c < pierCols; c++) {
      const px = -deckWidth / 2 + 0.25 + (c / (pierCols - 1)) * (deckWidth - 0.5);
      for (let r = 0; r < pierRows; r++) {
        const pz = frontZ + 0.25 + (r / (pierRows - 1)) * (deckDepth - 0.5);
        const pier = new THREE.Mesh(pierGeo, pierMat);
        pier.position.set(px, pierH / 2, pz);
        pier.receiveShadow = true;
        pergolaGroup.add(pier);

        const jack = new THREE.Mesh(pierJackGeo, hardwareMat);
        jack.position.set(px, pierH + 0.01, pz);
        pergolaGroup.add(jack);
      }
    }

    // 2. Perimeter Structural Rim Joists
    const rimJoistY = pierH + joistH / 2;
    const rimThick = 0.05;
    // Front & rear rim joists
    const rimFront = new THREE.Mesh(new THREE.BoxGeometry(deckWidth, joistH, rimThick), darkFasciaMat);
    rimFront.position.set(0, rimJoistY, deckCenterZ + deckDepth / 2 - rimThick / 2);
    const rimRear = new THREE.Mesh(new THREE.BoxGeometry(deckWidth, joistH, rimThick), darkFasciaMat);
    rimRear.position.set(0, rimJoistY, frontZ + rimThick / 2);
    // Left & right rim joists
    const rimLeft = new THREE.Mesh(new THREE.BoxGeometry(rimThick, joistH, deckDepth), darkFasciaMat);
    rimLeft.position.set(-deckWidth / 2 + rimThick / 2, rimJoistY, deckCenterZ);
    const rimRight = new THREE.Mesh(new THREE.BoxGeometry(rimThick, joistH, deckDepth), darkFasciaMat);
    rimRight.position.set(deckWidth / 2 - rimThick / 2, rimJoistY, deckCenterZ);
    pergolaGroup.add(rimFront, rimRear, rimLeft, rimRight);

    // -----------------------------------------------------------------------
    // C. Realistic WPC Composite Decking Planks with Physical Shadow Grooves
    // -----------------------------------------------------------------------
    // 1. Outer Picture-Frame Border (Fascia Nosing)
    const borderW = 0.14;
    const borderY = deckSurfaceY - plankThick / 2;
    const borderFront = new THREE.Mesh(new THREE.BoxGeometry(deckWidth, plankThick, borderW), darkFasciaMat);
    borderFront.position.set(0, borderY, deckCenterZ + deckDepth / 2 - borderW / 2);
    const borderRear = new THREE.Mesh(new THREE.BoxGeometry(deckWidth, plankThick, borderW), darkFasciaMat);
    borderRear.position.set(0, borderY, frontZ + borderW / 2);
    const innerL = deckDepth - borderW * 2;
    const borderLeft = new THREE.Mesh(new THREE.BoxGeometry(borderW, plankThick, innerL), darkFasciaMat);
    borderLeft.position.set(-deckWidth / 2 + borderW / 2, borderY, deckCenterZ);
    const borderRight = new THREE.Mesh(new THREE.BoxGeometry(borderW, plankThick, innerL), darkFasciaMat);
    borderRight.position.set(deckWidth / 2 - borderW / 2, borderY, deckCenterZ);
    pergolaGroup.add(borderFront, borderRear, borderLeft, borderRight);

    // 2. Individual Composite Deck Boards spanning along X with shadow reveals
    const plankW = 0.135;
    const plankGap = 0.005;
    const innerDepth = deckDepth - borderW * 2;
    const numPlanks = Math.floor(innerDepth / (plankW + plankGap));
    const fieldZStart = frontZ + borderW + plankW / 2;
    const fieldWidth = deckWidth - borderW * 2;

    const plankGeo = new THREE.BoxGeometry(fieldWidth, plankThick, plankW);
    for (let p = 0; p < numPlanks; p++) {
      const pz = fieldZStart + p * (plankW + plankGap);
      const plank = new THREE.Mesh(plankGeo, deckPlankMat);
      plank.position.set(0, borderY, pz);
      plank.receiveShadow = true;
      pergolaGroup.add(plank);
    }

    // -----------------------------------------------------------------------
    // D. Low-Rise Front Entrance Access Steps with Step Nosing Trim
    // -----------------------------------------------------------------------
    const stepW = is10ft ? 2.0 : is20ft ? 2.2 : is30ft ? 2.6 : 3.0;
    const step1D = 0.36;
    const step1H = 0.075;
    const step1Z = deckCenterZ + deckDepth / 2 + step1D / 2;
    const step1 = new THREE.Mesh(new THREE.BoxGeometry(stepW, step1H, step1D), deckPlankMat);
    step1.position.set(0, step1H / 2 + 0.02, step1Z);
    step1.receiveShadow = true;
    const step1Trim = new THREE.Mesh(new THREE.BoxGeometry(stepW + 0.04, 0.015, 0.03), darkFasciaMat);
    step1Trim.position.set(0, step1H + 0.012, step1Z + step1D / 2 - 0.015);
    pergolaGroup.add(step1, step1Trim);

    const step2D = 0.36;
    const step2H = 0.035;
    const step2Z = step1Z + step1D / 2 + step2D / 2;
    const step2 = new THREE.Mesh(new THREE.BoxGeometry(stepW + 0.2, step2H, step2D), darkFasciaMat);
    step2.position.set(0, step2H / 2, step2Z);
    step2.receiveShadow = true;
    pergolaGroup.add(step2);
    }

    // -----------------------------------------------------------------------
    // E. Heavy-Duty Aluminum Pergola Posts with Base Plinths & Moment Brackets
    // -----------------------------------------------------------------------
    if (showPergolaCanopy) {
    const postW = 0.12;
    const colHeight = height + 0.22 + (showPatioDeck ? 0 : 0.11);
    const colCenterY = deckSurfaceY + colHeight / 2;
    const postGeo = new THREE.BoxGeometry(postW, colHeight, postW);
    const plinthGeo = new THREE.BoxGeometry(0.18, 0.025, 0.18);
    const boltGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.015, 8);

    // Structural columns count and distribution:
    // 10ft: 4 posts (2 front, 2 rear)
    // 20ft: 4 main posts + rear anchor
    // 30ft: 6 posts (3 front, 3 rear)
    // 40ft: 8 posts (4 front, 4 rear)
    const postPositions: [number, number][] = [];
    if (is10ft) {
      [-deckWidth / 2 + 0.18, deckWidth / 2 - 0.18].forEach((px) => {
        postPositions.push([px, frontZ + 0.18]);
        postPositions.push([px, deckCenterZ + deckDepth / 2 - 0.18]);
      });
    } else if (is20ft) {
      [-deckWidth / 2 + 0.18, deckWidth / 2 - 0.18].forEach((px) => {
        postPositions.push([px, frontZ + 0.18]);
        postPositions.push([px, deckCenterZ + deckDepth / 2 - 0.18]);
      });
      postPositions.push([0, frontZ + 0.18]);
    } else if (is30ft) {
      [-deckWidth / 2 + 0.18, 0, deckWidth / 2 - 0.18].forEach((px) => {
        postPositions.push([px, frontZ + 0.18]);
        postPositions.push([px, deckCenterZ + deckDepth / 2 - 0.18]);
      });
    } else {
      // 40ft executive model: 4 columns front and 4 columns rear
      [-deckWidth / 2 + 0.18, -deckWidth / 6, deckWidth / 6, deckWidth / 2 - 0.18].forEach((px) => {
        postPositions.push([px, frontZ + 0.18]);
        postPositions.push([px, deckCenterZ + deckDepth / 2 - 0.18]);
      });
    }

    // Build each column with base flange and corner moment brackets
    postPositions.forEach(([px, pz]) => {
      const col = new THREE.Mesh(postGeo, postMat);
      col.position.set(px, colCenterY, pz);
      col.castShadow = true;
      pergolaGroup.add(col);

      // Base plinth plate
      const plinth = new THREE.Mesh(plinthGeo, hardwareMat);
      plinth.position.set(px, deckSurfaceY + 0.0125, pz);
      pergolaGroup.add(plinth);

      // 4 stainless bolt caps
      [-0.065, 0.065].forEach((bx) => {
        [-0.065, 0.065].forEach((bz) => {
          const bolt = new THREE.Mesh(boltGeo, hardwareMat);
          bolt.position.set(px + bx, deckSurfaceY + 0.025 + 0.0075, pz + bz);
          pergolaGroup.add(bolt);
        });
      });

      // Top corner gusset stiffeners (moment bracket connection)
      const gussetY = deckSurfaceY + colHeight - 0.12;
      const isFrontPost = pz > deckCenterZ;
      const gussetDirZ = isFrontPost ? -1 : 1;
      const gussetZ = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.16, 0.04), hardwareMat);
      gussetZ.position.set(px, gussetY, pz + gussetDirZ * 0.08);
      gussetZ.rotation.x = (gussetDirZ * Math.PI) / 4;
      pergolaGroup.add(gussetZ);
    });

    // -----------------------------------------------------------------------
    // F. Complete 4-Sided Overhead Box-Beam Header System & Divider Rafters
    // -----------------------------------------------------------------------
    const beamY = deckSurfaceY + colHeight + 0.06;
    const beamH = 0.14;
    const beamW = 0.08;

    // Front carrying beam (spans full deckWidth + 0.12m cantilever)
    const beamFront = new THREE.Mesh(new THREE.BoxGeometry(deckWidth + 0.12, beamH, beamW), aluminumBeamMat);
    beamFront.position.set(0, beamY, deckCenterZ + deckDepth / 2 - 0.18);
    beamFront.castShadow = true;
    pergolaGroup.add(beamFront);

    // Rear carrying beam (spans full deckWidth along house front wall)
    const beamRear = new THREE.Mesh(new THREE.BoxGeometry(deckWidth + 0.12, beamH, beamW), aluminumBeamMat);
    beamRear.position.set(0, beamY, frontZ + 0.18);
    beamRear.castShadow = true;
    pergolaGroup.add(beamRear);

    // Left and Right transverse rafter beams
    const rafterLen = deckDepth - 0.18 * 2 + beamW;
    const rafterLeft = new THREE.Mesh(new THREE.BoxGeometry(beamW, beamH, rafterLen), aluminumBeamMat);
    rafterLeft.position.set(-deckWidth / 2 + 0.18, beamY, deckCenterZ);
    const rafterRight = new THREE.Mesh(new THREE.BoxGeometry(beamW, beamH, rafterLen), aluminumBeamMat);
    rafterRight.position.set(deckWidth / 2 - 0.18, beamY, deckCenterZ);
    pergolaGroup.add(rafterLeft, rafterRight);

    // Intermediate divider rafters for multi-bay structures
    const dividerXList: number[] = [];
    if (is20ft || is30ft) {
      dividerXList.push(0);
    } else if (is40ft) {
      dividerXList.push(-deckWidth / 6, deckWidth / 6);
    }
    dividerXList.forEach((dx) => {
      const midRafter = new THREE.Mesh(new THREE.BoxGeometry(beamW, beamH, rafterLen), aluminumBeamMat);
      midRafter.position.set(dx, beamY, deckCenterZ);
      midRafter.castShadow = true;
      pergolaGroup.add(midRafter);
    });

    // Concealed Perimeter Warm LED Ambient Glow
    const ledH = 0.015;
    const ledFront = new THREE.Mesh(new THREE.BoxGeometry(deckWidth - 0.4, ledH, 0.02), ledMat);
    ledFront.position.set(0, beamY - beamH / 2 + 0.01, deckCenterZ + deckDepth / 2 - 0.18 - beamW / 2);
    const ledRear = new THREE.Mesh(new THREE.BoxGeometry(deckWidth - 0.4, ledH, 0.02), ledMat);
    ledRear.position.set(0, beamY - beamH / 2 + 0.01, frontZ + 0.18 + beamW / 2);
    pergolaGroup.add(ledFront, ledRear);

    // -----------------------------------------------------------------------
    // G. Aerodynamic Sun-Shading Louvers with Pivot Linkage Rods
    // -----------------------------------------------------------------------
    const louverBladeW = 0.085;
    const louverBladeH = 0.018;
    const louverBladeLen = rafterLen - beamW;
    const louverSpacing = is10ft ? 0.24 : is20ft ? 0.22 : 0.23;
    const louverTilt = 0.62; // ~35.5° sun shading angle
    const louverY = beamY + beamH / 2 + 0.02;

    // Louver bays based on divider rafters
    const bayBoundaries = [-deckWidth / 2 + 0.18, ...dividerXList, deckWidth / 2 - 0.18];
    for (let b = 0; b < bayBoundaries.length - 1; b++) {
      const bayLeft = bayBoundaries[b] + beamW / 2 + 0.08;
      const bayRight = bayBoundaries[b + 1] - beamW / 2 - 0.08;
      const baySpan = bayRight - bayLeft;
      const numBayLouvers = Math.floor(baySpan / louverSpacing);

      for (let l = 0; l <= numBayLouvers; l++) {
        const lx = bayLeft + (l / numBayLouvers) * baySpan;
        const louver = new THREE.Mesh(
          new THREE.BoxGeometry(louverBladeW, louverBladeH, louverBladeLen),
          aluminumBeamMat
        );
        louver.position.set(lx, louverY, deckCenterZ);
        louver.rotation.z = louverTilt;
        louver.castShadow = true;
        louver.receiveShadow = true;
        pergolaGroup.add(louver);
      }

      // Motorized tilt linkage rod running across the louvers
      const linkageRod = new THREE.Mesh(new THREE.BoxGeometry(baySpan, 0.015, 0.015), hardwareMat);
      linkageRod.position.set((bayLeft + bayRight) / 2, louverY + 0.035, deckCenterZ);
      pergolaGroup.add(linkageRod);
    }
    }

    // -----------------------------------------------------------------------
    // H. Architectural Safety Glass Balustrade with Open Entryway
    // -----------------------------------------------------------------------
    if (showPatioDeck) {
    const railH = 0.95;
    const railThick = 0.016;
    const glassCenterY = deckSurfaceY + railH / 2;
    const sideGlassLen = deckDepth - 0.36;

    // Left and Right side glass balustrades
    const leftGlass = new THREE.Mesh(new THREE.BoxGeometry(railThick, railH, sideGlassLen), glassRailMat);
    leftGlass.position.set(-deckWidth / 2 + 0.10, glassCenterY, deckCenterZ);
    const rightGlass = new THREE.Mesh(new THREE.BoxGeometry(railThick, railH, sideGlassLen), glassRailMat);
    rightGlass.position.set(deckWidth / 2 - 0.10, glassCenterY, deckCenterZ);
    pergolaGroup.add(leftGlass, rightGlass);

    // Slim top capping handrails for side glass
    const capGeo = new THREE.BoxGeometry(0.03, 0.02, sideGlassLen);
    const leftCap = new THREE.Mesh(capGeo, darkFasciaMat);
    leftCap.position.set(-deckWidth / 2 + 0.10, deckSurfaceY + railH + 0.01, deckCenterZ);
    const rightCap = new THREE.Mesh(capGeo, darkFasciaMat);
    rightCap.position.set(deckWidth / 2 - 0.10, deckSurfaceY + railH + 0.01, deckCenterZ);
    pergolaGroup.add(leftCap, rightCap);

    // Front glass balustrade split with OPEN central entry corridor
    const entryGap = is10ft ? 1.8 : is20ft ? 2.0 : is30ft ? 2.4 : 2.6;
    const frontGlassSegW = (deckWidth - entryGap - 0.20) / 2;
    const frontGlassZ = deckCenterZ + deckDepth / 2 - 0.10;

    if (frontGlassSegW > 0.4) {
      // Left front glass panel
      const leftFrontX = -deckWidth / 2 + 0.10 + frontGlassSegW / 2;
      const leftFrontGlass = new THREE.Mesh(new THREE.BoxGeometry(frontGlassSegW, railH, railThick), glassRailMat);
      leftFrontGlass.position.set(leftFrontX, glassCenterY, frontGlassZ);
      const leftFrontCap = new THREE.Mesh(new THREE.BoxGeometry(frontGlassSegW, 0.02, 0.03), darkFasciaMat);
      leftFrontCap.position.set(leftFrontX, deckSurfaceY + railH + 0.01, frontGlassZ);
      pergolaGroup.add(leftFrontGlass, leftFrontCap);

      // Right front glass panel
      const rightFrontX = deckWidth / 2 - 0.10 - frontGlassSegW / 2;
      const rightFrontGlass = new THREE.Mesh(new THREE.BoxGeometry(frontGlassSegW, railH, railThick), glassRailMat);
      rightFrontGlass.position.set(rightFrontX, glassCenterY, frontGlassZ);
      const rightFrontCap = new THREE.Mesh(new THREE.BoxGeometry(frontGlassSegW, 0.02, 0.03), darkFasciaMat);
      rightFrontCap.position.set(rightFrontX, deckSurfaceY + railH + 0.01, frontGlassZ);
      pergolaGroup.add(rightFrontGlass, rightFrontCap);
    }

    // Floor mounting spigots (clamping brackets)
    const spigotGeo = new THREE.BoxGeometry(0.04, 0.12, 0.04);
    [-deckWidth / 2 + 0.10, deckWidth / 2 - 0.10].forEach((sx) => {
      [deckCenterZ - sideGlassLen / 3, deckCenterZ + sideGlassLen / 3].forEach((sz) => {
        const spigot = new THREE.Mesh(spigotGeo, darkFasciaMat);
        spigot.position.set(sx, deckSurfaceY + 0.06, sz);
        pergolaGroup.add(spigot);
      });
    });

    // -----------------------------------------------------------------------
    // I. Luxury Outdoor Living Furnishings Tailored to Footprint
    // -----------------------------------------------------------------------
    const loungeSideX = (deckWidth / 4);

    // Helper: Modern Low-Slung Outdoor Armchair
    const createOutdoorChair = (cx: number, cz: number, rotY: number) => {
      const chairGroup = new THREE.Group();
      // Aluminum leg frame
      const legGeo = new THREE.BoxGeometry(0.03, 0.28, 0.03);
      [-0.32, 0.32].forEach((lx) => {
        [-0.32, 0.32].forEach((lz) => {
          const leg = new THREE.Mesh(legGeo, darkFasciaMat);
          leg.position.set(lx, 0.14, lz);
          chairGroup.add(leg);
        });
      });
      // Seat cushion
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.70, 0.12, 0.70), outdoorFabricMat);
      seat.position.set(0, 0.32, 0);
      chairGroup.add(seat);
      // Backrest cushion
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.70, 0.38, 0.10), outdoorFabricMat);
      back.position.set(0, 0.52, -0.30);
      chairGroup.add(back);
      // Armrests
      [-0.35, 0.35].forEach((ax) => {
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.03, 0.65), darkFasciaMat);
        arm.position.set(ax, 0.44, 0);
        chairGroup.add(arm);
      });
      chairGroup.position.set(cx, deckSurfaceY, cz);
      chairGroup.rotation.y = rotY;
      return chairGroup;
    };

    // Coffee Table
    const tableW = is10ft ? 0.65 : 0.90;
    const tableD = is10ft ? 0.45 : 0.55;
    const table = new THREE.Mesh(new THREE.BoxGeometry(tableW, 0.03, tableD), tableTopMat);
    table.position.set(loungeSideX, deckSurfaceY + 0.32, deckCenterZ);
    const tableLegs = new THREE.Mesh(new THREE.BoxGeometry(tableW - 0.1, 0.30, tableD - 0.1), darkFasciaMat);
    tableLegs.position.set(loungeSideX, deckSurfaceY + 0.15, deckCenterZ);
    // Ceramic coffee mugs on table
    const mugGeo = new THREE.CylinderGeometry(0.04, 0.035, 0.08, 12);
    const mugMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.2 });
    const mug1 = new THREE.Mesh(mugGeo, mugMat);
    mug1.position.set(loungeSideX - 0.12, deckSurfaceY + 0.38, deckCenterZ);
    const mug2 = new THREE.Mesh(mugGeo, mugMat);
    mug2.position.set(loungeSideX + 0.10, deckSurfaceY + 0.38, deckCenterZ + 0.05);
    pergolaGroup.add(table, tableLegs, mug1, mug2);

    // Arrange chairs depending on model size
    if (is10ft) {
      // 1 compact cozy club chair for 10ft micro
      pergolaGroup.add(createOutdoorChair(loungeSideX, deckCenterZ - 0.50, 0));
    } else if (is20ft) {
      // Twin club chairs flanking table
      pergolaGroup.add(createOutdoorChair(loungeSideX, deckCenterZ - 0.65, 0));
      pergolaGroup.add(createOutdoorChair(loungeSideX, deckCenterZ + 0.65, Math.PI));
    } else {
      // 30ft & 40ft: Twin club chairs + 2-seater outdoor sofa bench
      pergolaGroup.add(createOutdoorChair(loungeSideX - 0.50, deckCenterZ - 0.70, 0.3));
      pergolaGroup.add(createOutdoorChair(loungeSideX + 0.50, deckCenterZ - 0.70, -0.3));
      // 2-Seater outdoor sofa on opposite side
      const sofaGroup = new THREE.Group();
      const sSeat = new THREE.Mesh(new THREE.BoxGeometry(1.40, 0.12, 0.65), outdoorFabricMat);
      sSeat.position.set(0, 0.32, 0);
      const sBack = new THREE.Mesh(new THREE.BoxGeometry(1.40, 0.38, 0.10), outdoorFabricMat);
      sBack.position.set(0, 0.52, 0.28);
      sofaGroup.add(sSeat, sBack);
      sofaGroup.position.set(loungeSideX, deckSurfaceY, deckCenterZ + 0.80);
      sofaGroup.rotation.y = Math.PI;
      pergolaGroup.add(sofaGroup);
    }

    // Architectural Fluted Planter with Lush Green Foliage
    const planterX = -deckWidth / 2 + 0.55;
    const planterZ = deckCenterZ + deckDepth / 4;
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.16, 0.45, 16), planterMat);
    pot.position.set(planterX, deckSurfaceY + 0.225, planterZ);
    pergolaGroup.add(pot);
    // Multi-tier foliage fronds
    const frond1 = new THREE.Mesh(new THREE.SphereGeometry(0.26, 8, 8), foliageMat);
    frond1.scale.set(1.2, 0.7, 1.2);
    frond1.position.set(planterX, deckSurfaceY + 0.55, planterZ);
    const frond2 = new THREE.Mesh(new THREE.SphereGeometry(0.20, 8, 8), foliageMat);
    frond2.scale.set(1.1, 0.6, 1.1);
    frond2.position.set(planterX + 0.05, deckSurfaceY + 0.70, planterZ - 0.04);
    pergolaGroup.add(frond1, frond2);

    if (is30ft || is40ft) {
      // Second planter on opposite side for luxury symmetry
      const p2X = deckWidth / 2 - 0.55;
      const p2Z = frontZ + 0.45;
      const pot2 = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.16, 0.45, 16), planterMat);
      pot2.position.set(p2X, deckSurfaceY + 0.225, p2Z);
      const f1 = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), foliageMat);
      f1.scale.set(1.2, 0.7, 1.2);
      f1.position.set(p2X, deckSurfaceY + 0.55, p2Z);
      pergolaGroup.add(pot2, f1);
    }
    }

    rootGroup.add(pergolaGroup);
  }

  // =========================================================================
  // 6. BIO-DIGESTER / SEPTIC SYSTEM
  // =========================================================================
  if (state.hasBioDigester) {
    const bioGroup = new THREE.Group();
    const bioX = -(isExpandable ? expandableWidth : length) / 2 + 1.2;
    const bioZ = -(isExpandable ? houseDepth : effectiveDepth) / 2 - 1.2;

    const tankHatch = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.12, 16), materials.chassisMaterial);
    tankHatch.position.set(bioX, 0.06, bioZ);
    bioGroup.add(tankHatch);

    const ventPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.8, 12), materials.chassisMaterial);
    ventPipe.position.set(bioX - 0.4, 0.9, bioZ);
    bioGroup.add(ventPipe);

    rootGroup.add(bioGroup);
  }

  // =========================================================================
  // 7. PRECISE 3D HOTSPOT COORDINATES
  // =========================================================================
  const hotspotPositions = {
    walls: new THREE.Vector3(isExpandable ? -expandableWidth / 2 : -length / 2, height * 0.6, 0),
    glazing: new THREE.Vector3(0, 1.26, isExpandable ? houseDepth / 2 + 0.1 : effectiveDepth / 2 + 0.1),
    lighting: new THREE.Vector3(0, height + 0.1, 0),
    flooring: new THREE.Vector3(0, 0.2, 0.4),
    roof: new THREE.Vector3(0, height + roofThickness + 0.3, 0),
    kitchenette: new THREE.Vector3(
      isExpandable ? -expandableWidth / 2 + 0.65 : isShippingContainer ? 0.5 : 0,
      1.1,
      isExpandable ? 1.15 : -effectiveDepth / 2 + 0.65
    ),
    bath: new THREE.Vector3(
      isExpandable ? 0 : -length / 2 + 1.2,
      1.3,
      isExpandable ? -houseDepth / 2 + 0.95 : -effectiveDepth / 2 + 1.0
    ),
    bedroom: new THREE.Vector3(
      isDuplex
        ? 1.0
        : isExpandable
        ? coreWidth / 2 + wingWidth / 2
        : isShippingContainer
        ? -length / 2 + 1.2
        : modelSeries === 'space-capsule'
        ? length / 2 - 1.2
        : length / 2 - 1.4,
      isDuplex ? 3.2 : 1.1,
      isDuplex ? 0 : isExpandable ? -houseDepth / 2 + 1.1 : modelSeries === 'space-capsule' ? 0 : depth > 4 ? 0.4 : -effectiveDepth / 4
    ),
    living: new THREE.Vector3(
      isExpandable
        ? -0.10
        : isShippingContainer && state.floorPlan === 'container-2bed-split'
        ? 1.50
        : 0,
      0.8,
      isExpandable
        ? 1.45
        : isShippingContainer && state.floorPlan === 'container-2bed-split'
        ? 0.08
        : 0.45
    ),
  };

  return {
    rootGroup,
    roofGroup,
    frontWallGroup,
    interiorGroup,
    solarGroup,
    terraceGroup,
    pergolaGroup,
    satelliteGroup,
    interiorLights,
    hotspotPositions,
  };
}
