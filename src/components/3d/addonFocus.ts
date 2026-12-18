import * as THREE from 'three';
import { CustomizationState } from '../../types';
import { resolveContainerWindowsConfig } from '../../data/options';
import { BuiltHomeModel } from './modelBuilder';
import { getExpandableDimensions } from './expandableNavigation';

export interface AddonCameraFocusResult {
  camPos: THREE.Vector3;
  lookAt: THREE.Vector3;
  requiresCutaway: boolean;
  requiresRoofVisible: boolean;
  requiresRoofOpen?: boolean;
}

export interface AddonSubgroupBounds {
  solar?: THREE.Box3 | null;
  satellite?: THREE.Box3 | null;
  pergola?: THREE.Box3 | null;
  terrace?: THREE.Box3 | null;
}

export interface AddonStateSnapshot {
  modelId: string;
  floorPlan?: string;
  isFoldedTransportMode: boolean;
  curtainStyle: string;
  venetianBlindColor: string;
  flags: Record<string, boolean>;
}

export const KNOWN_ADDON_KEYS: string[] = [
  'hasKitchenetteModule',
  'hasLuxuryBathPod',
  'hasLuxuryBedSuite',
  'hasLivingSofa',
  'hasRelaxationChair',
  'hasWardrobe',
  'hasTvConsole',
  'hasCurtains',
  'hasElectricBlinds',
  'hasHvacMiniSplit',
  'hasAirConditionerUnit',
  'hasSolarBattery3kw',
  'hasSolarBattery6kw',
  'hasSolarBattery10kw',
  'hasExteriorPergolaDeck',
  'hasPatioDeck',
  'hasBioDigester',
  'hasSmartDoorLock',
  'hasSatelliteInternet',
  'hasSmartControlPanel',
  'hasSoundSystem',
  'hasBreakfastBar',
  'hasFreshAirSystem',
  'hasUnderfloorHeating',
  'hasSkylight',
  'hasProjectionScreen',
];

function collectTrackedAddonKeys(catalogAddons?: any[]): string[] {
  const keys = new Set<string>(KNOWN_ADDON_KEYS);
  if (Array.isArray(catalogAddons)) {
    for (let i = 0; i < catalogAddons.length; i++) {
      const id = catalogAddons[i]?.id;
      if (typeof id === 'string' && id.length > 0) {
        keys.add(id);
      }
    }
  }
  return Array.from(keys);
}

export function createAddonStateSnapshot(
  state: CustomizationState,
  catalogAddons?: any[]
): AddonStateSnapshot {
  const keys = collectTrackedAddonKeys(catalogAddons);
  const flags: Record<string, boolean> = {};
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i];
    flags[k] = Boolean(state[k]);
  }
  return {
    modelId: state.modelId,
    floorPlan: state.floorPlan ? String(state.floorPlan) : undefined,
    isFoldedTransportMode: Boolean(state.isFoldedTransportMode),
    curtainStyle: String(state.curtainStyle || 'sheer-linen-curtain'),
    venetianBlindColor: String(state.venetianBlindColor || 'natural-oak'),
    flags,
  };
}

export function detectNewlyAddedAddon(
  prev: AddonStateSnapshot | null,
  nextState: CustomizationState,
  catalogAddons?: any[]
): string | null {
  if (!prev) return null;
  if (prev.modelId !== nextState.modelId) return null;
  if ((prev.floorPlan || '') !== (nextState.floorPlan ? String(nextState.floorPlan) : '')) {
    return null;
  }

  const keys = collectTrackedAddonKeys(catalogAddons);
  for (let i = 0; i < keys.length; i++) {
    const key = keys[i];
    if (!prev.flags[key] && Boolean(nextState[key])) {
      return key;
    }
  }

  // Changing curtain type or Venetian blind finish while curtains are active also focuses on the curtains
  const nextCurtainStyle = String(nextState.curtainStyle || 'sheer-linen-curtain');
  const nextVenetianColor = String(nextState.venetianBlindColor || 'natural-oak');
  if (
    Boolean(nextState.hasCurtains) &&
    (prev.curtainStyle !== nextCurtainStyle || prev.venetianBlindColor !== nextVenetianColor)
  ) {
    return 'hasCurtains';
  }

  return null;
}

export function measureSubgroupBounds(homeModel: BuiltHomeModel): AddonSubgroupBounds {
  homeModel.rootGroup.updateMatrixWorld(true);
  const measure = (group: THREE.Group | undefined): THREE.Box3 | null => {
    if (!group || group.children.length === 0) return null;
    const box = new THREE.Box3().setFromObject(group);
    if (box.isEmpty()) return null;
    return box;
  };
  return {
    solar: measure(homeModel.solarGroup),
    satellite: measure(homeModel.satelliteGroup),
    pergola: measure(homeModel.pergolaGroup),
    terrace: measure(homeModel.terraceGroup),
  };
}

function finalizeFocus(
  camPos: THREE.Vector3,
  lookAt: THREE.Vector3,
  options: {
    requiresCutaway: boolean;
    requiresRoofVisible: boolean;
    requiresRoofOpen?: boolean;
  }
): AddonCameraFocusResult {
  // Keep camera cleanly above lookAt horizon so OrbitControls maxPolarAngle never clamps target tilt
  if (camPos.y < lookAt.y + 0.18) {
    camPos.y = lookAt.y + 0.18;
  }
  if (camPos.distanceToSquared(lookAt) < 1.2) {
    camPos.z += 1.8;
    camPos.y = Math.max(camPos.y, lookAt.y + 0.35);
  }
  return {
    camPos,
    lookAt,
    requiresCutaway: options.requiresCutaway,
    requiresRoofVisible: options.requiresRoofVisible,
    requiresRoofOpen: Boolean(options.requiresRoofOpen),
  };
}

function resolveCatalogSemanticKey(addonKey: string, catalogAddons?: any[]): string {
  if (KNOWN_ADDON_KEYS.includes(addonKey)) return addonKey;
  const item = Array.isArray(catalogAddons)
    ? catalogAddons.find((a) => a?.id === addonKey)
    : null;
  const text = `${addonKey} ${item?.name || ''} ${item?.category || ''}`.toLowerCase();
  if (/satellite|starlink|vsat|dish/.test(text)) return 'hasSatelliteInternet';
  if (/solar|battery|photovoltaic|\bpv\b/.test(text)) return 'hasSolarBattery6kw';
  if (/pergola|canopy/.test(text)) return 'hasExteriorPergolaDeck';
  if (/patio|deck|terrace/.test(text)) return 'hasPatioDeck';
  if (/bio.?digester|septic/.test(text)) return 'hasBioDigester';
  if (/door.?lock|biometric|keypad/.test(text)) return 'hasSmartDoorLock';
  if (/skylight|starlight/.test(text)) return 'hasSkylight';
  if (/curtain|venetian|blind|drapery|shade/.test(text)) return 'hasCurtains';
  if (/hvac|mini.?split|air.?condition|\bac\b/.test(text)) return 'hasHvacMiniSplit';
  if (/wardrobe|closet/.test(text)) return 'hasWardrobe';
  if (/tv|television|media.?console/.test(text)) return 'hasTvConsole';
  if (/relaxation.?chair|armchair|cocoon|lounge.?chair/.test(text)) return 'hasRelaxationChair';
  if (/sofa|couch|sectional/.test(text)) return 'hasLivingSofa';
  if (/bed|sleeping.?suite|mattress/.test(text)) return 'hasLuxuryBedSuite';
  if (/bath|shower|toilet|vanity|restroom/.test(text)) return 'hasLuxuryBathPod';
  if (/kitchen|cooktop|breakfast.?bar|island/.test(text)) return 'hasKitchenetteModule';
  return addonKey;
}

export function computeAddonCameraFocus(
  rawAddonKey: string,
  state: CustomizationState,
  homeModel: BuiltHomeModel,
  modelSpec?: any,
  subgroupBounds?: AddonSubgroupBounds,
  catalogAddons?: any[]
): AddonCameraFocusResult {
  const addonKey = resolveCatalogSemanticKey(rawAddonKey, catalogAddons);

  // Determine series & metric envelope matching modelBuilder.ts
  const modelId = state.modelId || '';
  const series: 'expandable' | 'space-capsule' | 'folding' | 'apple-cabin' | 'shipping-container' =
    modelSpec?.series ||
    (modelId.startsWith('expandable')
      ? 'expandable'
      : modelId.startsWith('shipping-container')
      ? 'shipping-container'
      : modelId.startsWith('space-capsule')
      ? 'space-capsule'
      : modelId.startsWith('folding') || modelId.startsWith('fast-assembly')
      ? 'folding'
      : 'apple-cabin');

  let length = 5.8;
  let depth = 2.4;
  let height = 2.5;
  if (modelSpec?.dimensions?.lengthFt) {
    length = Number((modelSpec.dimensions.lengthFt * 0.3048).toFixed(2));
    depth = Number((modelSpec.dimensions.widthFt * 0.3048).toFixed(2));
    height = Number((modelSpec.dimensions.heightFt * 0.3048).toFixed(2));
  }
  if (series === 'apple-cabin') {
    if (modelId === 'studio' || modelId === 'apple-cabin-ac01') {
      length = 5.8;
      depth = 2.2;
      height = 2.48;
    } else if (modelId === 'one-bedroom' || modelId === 'apple-cabin-ac02') {
      length = 10.0;
      depth = 3.5;
      height = 3.2;
    } else if (modelId === 'apple-cabin-ac03') {
      length = 8.5;
      depth = 2.2;
      height = 2.48;
    } else if (modelId === 'two-bedroom' || modelId === 'apple-cabin-ac04') {
      length = 11.8;
      depth = 2.2;
      height = 2.48;
    }
  }
  const isDuplex = modelId === 'apple-cabin-ad01' || modelId === 'apple-cabin-ad03';
  const expDims = getExpandableDimensions(modelId);
  const effectiveDepth = expDims.isExpandable ? expDims.houseDepth : depth;
  const effectiveLength = expDims.isExpandable ? expDims.deployedWidth : length;

  // =========================================================================
  // 1. EXTERIOR / ROOFTOP GROUP-BOUNDED ADD-ONS (Exact Box3 Tight Framing)
  // =========================================================================
  if (addonKey === 'hasSatelliteInternet') {
    const box = subgroupBounds?.satellite;
    if (box) {
      const center = box.getCenter(new THREE.Vector3());
      const sphere = box.getBoundingSphere(new THREE.Sphere());
      const r = Math.max(0.55, sphere.radius);
      const cam = new THREE.Vector3(center.x + r * 1.45, center.y + r * 1.05, center.z + r * 1.75);
      return finalizeFocus(cam, center, { requiresCutaway: false, requiresRoofVisible: true });
    }
    const target = new THREE.Vector3(0.4, height + 0.55, effectiveDepth * 0.2);
    return finalizeFocus(
      new THREE.Vector3(target.x + 1.4, target.y + 1.0, target.z + 1.7),
      target,
      { requiresCutaway: false, requiresRoofVisible: true }
    );
  }

  if (
    addonKey === 'hasSolarBattery3kw' ||
    addonKey === 'hasSolarBattery6kw' ||
    addonKey === 'hasSolarBattery10kw'
  ) {
    const box = subgroupBounds?.solar;
    if (box) {
      const center = box.getCenter(new THREE.Vector3());
      const sphere = box.getBoundingSphere(new THREE.Sphere());
      const d = THREE.MathUtils.clamp(sphere.radius * 1.65, 2.8, 6.2);
      const cam = new THREE.Vector3(center.x + d * 0.65, center.y + d * 0.72, center.z + d * 0.78);
      return finalizeFocus(cam, center, { requiresCutaway: false, requiresRoofVisible: true });
    }
    const target = new THREE.Vector3(0, height + 0.35, 0);
    return finalizeFocus(
      new THREE.Vector3(2.8, height + 2.6, 3.2),
      target,
      { requiresCutaway: false, requiresRoofVisible: true }
    );
  }

  if (addonKey === 'hasPatioDeck' || addonKey === 'hasExteriorPergolaDeck') {
    const box = subgroupBounds?.pergola;
    if (box) {
      const center = box.getCenter(new THREE.Vector3());
      const size = box.getSize(new THREE.Vector3());
      const sphere = box.getBoundingSphere(new THREE.Sphere());
      const dist = THREE.MathUtils.clamp(sphere.radius * 1.55, 3.2, 6.8);
      const isPergola = addonKey === 'hasExteriorPergolaDeck';
      const look = new THREE.Vector3(
        center.x,
        isPergola ? Math.max(1.25, center.y + 0.15) : Math.max(0.45, box.min.y + size.y * 0.35),
        center.z
      );
      const cam = new THREE.Vector3(
        center.x + dist * 0.48,
        isPergola ? look.y + dist * 0.38 : look.y + dist * 0.44,
        center.z + dist * 0.88
      );
      return finalizeFocus(cam, look, { requiresCutaway: false, requiresRoofVisible: true });
    }
    const frontZ = effectiveDepth / 2 + 1.3;
    return finalizeFocus(
      new THREE.Vector3(2.4, 2.6, frontZ + 3.4),
      new THREE.Vector3(0, addonKey === 'hasExteriorPergolaDeck' ? 1.4 : 0.55, frontZ),
      { requiresCutaway: false, requiresRoofVisible: true }
    );
  }

  if (addonKey === 'hasBioDigester') {
    const bioX = -effectiveLength / 2 + 1.2;
    const bioZ = -effectiveDepth / 2 - 1.2;
    const target = new THREE.Vector3(bioX - 0.15, 0.55, bioZ);
    const cam = new THREE.Vector3(bioX - 1.9, 1.85, bioZ - 2.35);
    return finalizeFocus(cam, target, { requiresCutaway: false, requiresRoofVisible: true });
  }

  if (addonKey === 'hasSkylight') {
    const target = new THREE.Vector3(series === 'space-capsule' ? length * 0.06 : 0, height + 0.20, 0);
    const cam = new THREE.Vector3(target.x + 1.7, height + 2.35, 2.25);
    return finalizeFocus(cam, target, { requiresCutaway: false, requiresRoofVisible: true });
  }

  if (addonKey === 'hasSmartDoorLock') {
    const doorZ = effectiveDepth / 2;
    const doorX =
      series === 'shipping-container'
        ? modelId.includes('40ft')
          ? -0.10
          : 0.30
        : series === 'space-capsule'
        ? -length * 0.22
        : series === 'folding'
        ? -0.9
        : 0;
    const lockY = series === 'shipping-container' ? 1.40 : 1.25;
    const target = new THREE.Vector3(doorX + 0.08, lockY, doorZ + 0.02);
    const cam = new THREE.Vector3(doorX + 0.45, lockY + 0.14, doorZ + 1.75);
    return finalizeFocus(cam, target, { requiresCutaway: false, requiresRoofVisible: true });
  }

  // =========================================================================
  // 2. SHIPPING CONTAINER SERIES (20FT & 40FT)
  // =========================================================================
  if (series === 'shipping-container') {
    const is40ft = modelId.includes('40ft');
    const cFloorY = 0.18;
    const cWallT = 0.115;
    const cRearZ = -depth / 2 + cWallT;
    const cFrontZ = depth / 2 - cWallT;
    const cLeftX = -length / 2 + cWallT;
    const cRightX = length / 2 - cWallT;
    const rawPlan = String(state.floorPlan || 'container-base-shell');
    const plan = !is40ft && rawPlan === 'container-2bed-split' ? 'container-1bed-studio' : rawPlan;
    const partX = is40ft ? -2.75 : -0.58;
    const westPartX = -2.75;
    const eastPartX = 2.75;
    const closeFrontCamZ = cFrontZ + 1.95;

    if (addonKey === 'hasLuxuryBathPod') {
      const bathW = is40ft ? 1.30 : 1.24;
      const bathX =
        plan === 'container-base-shell'
          ? cLeftX + bathW / 2
          : (plan === 'container-2bed-split' ? westPartX + 0.66 : partX + bathW / 2 + 0.01);
      const bathZ = plan === 'container-base-shell' ? -0.51 : cRearZ + 0.61;
      return finalizeFocus(
        new THREE.Vector3(bathX + 0.25, 1.54, closeFrontCamZ),
        new THREE.Vector3(bathX, 1.02, bathZ),
        { requiresCutaway: true, requiresRoofVisible: false }
      );
    }

    if (addonKey === 'hasKitchenetteModule' || addonKey === 'hasBreakfastBar') {
      const kX =
        plan === 'container-base-shell'
          ? (is40ft ? -3.15 : -1.02)
          : plan === 'container-2bed-split'
          ? -0.42
          : is40ft
          ? -0.42
          : 2.06;
      return finalizeFocus(
        new THREE.Vector3(kX + 0.22, 1.50, closeFrontCamZ + 0.10),
        new THREE.Vector3(kX, 1.00, -0.35),
        { requiresCutaway: true, requiresRoofVisible: false }
      );
    }

    if (addonKey === 'hasLuxuryBedSuite') {
      const bedX =
        plan === 'container-base-shell'
          ? (is40ft ? cRightX - 1.56 : cRightX - 1.52)
          : cLeftX + (is40ft ? 1.02 : 0.96);
      const bedZ = plan === 'container-base-shell' ? -0.30 : cRearZ + 0.72;
      return finalizeFocus(
        new THREE.Vector3(bedX + 0.28, 1.52, closeFrontCamZ + 0.15),
        new THREE.Vector3(bedX, 0.72, bedZ),
        { requiresCutaway: true, requiresRoofVisible: false }
      );
    }

    if (addonKey === 'hasWardrobe') {
      if (plan === 'container-base-shell') {
        const cw = resolveContainerWindowsConfig(state);
        const hasBathWanted = state.hasLuxuryBathPod !== false;
        const hasKitchenWanted = state.hasKitchenetteModule !== false;
        const bathW = is40ft ? 1.30 : 1.24;
        const bathOuterRightX = cLeftX + bathW + cWallT / 2;
        const contKitchenEndX = !hasKitchenWanted
          ? bathOuterRightX
          : is40ft
          ? (hasBathWanted ? bathOuterRightX + 0.008 + 2.42 : -3.18)
          : (hasBathWanted ? bathOuterRightX + 0.008 + 1.78 : -0.95);

        if (hasBathWanted) {
          if (cw.sideLeft === 'none' || (!is40ft && Boolean(state.hasLuxuryBedSuite))) {
            const target = new THREE.Vector3(cLeftX + 0.19, 1.12, 0.65);
            return finalizeFocus(
              new THREE.Vector3(cLeftX + 1.85, 1.48, cFrontZ + 1.55),
              target,
              { requiresCutaway: true, requiresRoofVisible: false }
            );
          }
          const wrX = is40ft ? contKitchenEndX + 0.65 : contKitchenEndX + 0.56;
          const target = new THREE.Vector3(wrX, 1.12, cRearZ + 0.20);
          return finalizeFocus(
            new THREE.Vector3(wrX + 0.22, 1.50, closeFrontCamZ),
            target,
            { requiresCutaway: true, requiresRoofVisible: false }
          );
        }
        const target = new THREE.Vector3(cLeftX + 0.20, 1.12, cRearZ + 0.58);
        return finalizeFocus(
          new THREE.Vector3(cLeftX + 1.85, 1.48, cFrontZ + 1.55),
          target,
          { requiresCutaway: true, requiresRoofVisible: false }
        );
      }

      const wrX = (plan === 'container-2bed-split' ? westPartX : partX) - cWallT / 2 - 0.195;
      const wrZ = cRearZ + 0.52;
      return finalizeFocus(
        new THREE.Vector3(wrX - 1.05, 1.50, closeFrontCamZ),
        new THREE.Vector3(wrX, 1.12, wrZ),
        { requiresCutaway: true, requiresRoofVisible: false }
      );
    }

    if (addonKey === 'hasLivingSofa') {
      const sofaX =
        plan === 'container-2bed-split'
          ? 1.15
          : plan === 'container-base-shell'
          ? (is40ft ? 1.85 : 2.12)
          : is40ft
          ? 3.15
          : 2.05;
      const sofaZ = plan === 'container-2bed-split' ? 0.18 : 0.42;
      return finalizeFocus(
        new THREE.Vector3(sofaX + 0.35, 1.48, closeFrontCamZ + 0.15),
        new THREE.Vector3(sofaX, 0.72, sofaZ),
        { requiresCutaway: true, requiresRoofVisible: false }
      );
    }

    if (addonKey === 'hasTvConsole') {
      if (plan === 'container-base-shell') {
        const tvX = is40ft ? 1.85 : state.hasLuxuryBedSuite ? 2.47 : 2.05;
        const target = new THREE.Vector3(tvX, 1.08, cRearZ + 0.12);
        return finalizeFocus(
          new THREE.Vector3(tvX + 0.22, 1.46, cFrontZ + 1.65),
          target,
          { requiresCutaway: true, requiresRoofVisible: false }
        );
      }
      if (plan === 'container-2bed-split') {
        const target = new THREE.Vector3(eastPartX - cWallT / 2 - 0.12, 1.14, -0.39);
        const cam = new THREE.Vector3(1.10, 1.48, cFrontZ + 1.75);
        return finalizeFocus(cam, target, { requiresCutaway: true, requiresRoofVisible: false });
      }
      if (is40ft && (plan === 'container-1bed-studio' || plan === 'container-1bed-lounge')) {
        const target = new THREE.Vector3(2.95, 1.14, cRearZ + 0.18);
        return finalizeFocus(
          new THREE.Vector3(2.95, 1.46, closeFrontCamZ),
          target,
          { requiresCutaway: true, requiresRoofVisible: false }
        );
      }
      const hasBathWanted = state.hasLuxuryBathPod !== false;
      const tvMountX = hasBathWanted ? partX + 1.24 + cWallT / 2 : partX + cWallT / 2;
      const target = new THREE.Vector3(tvMountX + 0.12, 1.12, -0.44);
      return finalizeFocus(
        new THREE.Vector3(tvMountX + 1.35, 1.46, cFrontZ + 1.65),
        target,
        { requiresCutaway: true, requiresRoofVisible: false }
      );
    }

    if (addonKey === 'hasRelaxationChair') {
      let chairX = cRightX - 0.42;
      let chairZ = cRearZ + 0.42;
      if (plan === 'container-2bed-split') {
        chairX = 1.88;
        chairZ = cRearZ + 0.44;
      } else if (plan === 'container-base-shell') {
        chairX = is40ft
          ? state.hasLuxuryBedSuite
            ? cRightX - 2.98
            : cRightX - 0.44
          : state.hasTvConsole && !state.hasLuxuryBedSuite
          ? 1.12
          : cRightX - 0.42;
        chairZ =
          !is40ft && state.hasTvConsole && state.hasLuxuryBedSuite
            ? cRearZ + 0.96
            : cRearZ + 0.42;
      } else if (is40ft) {
        chairX = cRightX - 0.56;
        chairZ = cRearZ + 0.52;
      } else {
        chairX = cLeftX + 0.46;
        chairZ = cFrontZ - 0.46;
      }
      return finalizeFocus(
        new THREE.Vector3(chairX + 0.25, 1.42, cFrontZ + 1.65),
        new THREE.Vector3(chairX, 0.68, chairZ),
        { requiresCutaway: true, requiresRoofVisible: false }
      );
    }

    if (addonKey === 'hasCurtains' || addonKey === 'hasElectricBlinds') {
      const cw = resolveContainerWindowsConfig(state);
      // Prefer rear windows (visible cleanly with front cutaway open!)
      if (cw.backRight !== 'none') {
        const winX = is40ft ? 4.45 : 2.05;
        return finalizeFocus(
          new THREE.Vector3(winX + 0.20, 1.48, cFrontZ + 1.55),
          new THREE.Vector3(winX, 1.38, cRearZ),
          { requiresCutaway: true, requiresRoofVisible: false }
        );
      }
      if (cw.backLeft !== 'none') {
        const winX = is40ft ? -4.35 : -1.90;
        return finalizeFocus(
          new THREE.Vector3(winX + 0.20, 1.48, cFrontZ + 1.55),
          new THREE.Vector3(winX, 1.38, cRearZ),
          { requiresCutaway: true, requiresRoofVisible: false }
        );
      }
      if (cw.sideRight !== 'none') {
        return finalizeFocus(
          new THREE.Vector3(cRightX - 1.85, 1.45, cFrontZ + 1.40),
          new THREE.Vector3(cRightX, 1.32, 0),
          { requiresCutaway: true, requiresRoofVisible: false }
        );
      }
      // Fallback: front window seen from just outside
      const frontWinX = is40ft ? 4.45 : 2.05;
      return finalizeFocus(
        new THREE.Vector3(frontWinX, 1.48, depth / 2 + 1.95),
        new THREE.Vector3(frontWinX, 1.36, cFrontZ),
        { requiresCutaway: false, requiresRoofVisible: true }
      );
    }

    if (addonKey === 'hasHvacMiniSplit' || addonKey === 'hasAirConditionerUnit') {
      const acX = is40ft ? 1.45 : 0;
      const acY = cFloorY + height - 0.34;
      return finalizeFocus(
        new THREE.Vector3(acX + 0.25, 1.65, cFrontZ + 1.75),
        new THREE.Vector3(acX, acY - 0.08, cRearZ + 0.12),
        { requiresCutaway: true, requiresRoofVisible: false }
      );
    }

    // Other Shipping Container interior add-ons (Smart Control Panel, Sound, Fresh Air, Underfloor, etc.)
    const focusX = plan === 'container-2bed-split' ? 1.45 : is40ft ? 2.2 : 1.1;
    return finalizeFocus(
      new THREE.Vector3(focusX + 0.3, 1.52, cFrontZ + 2.05),
      new THREE.Vector3(focusX, 1.05, 0),
      { requiresCutaway: true, requiresRoofVisible: false }
    );
  }

  // =========================================================================
  // 3. DOUBLE-WING EXPANDABLE SERIES (10FT, 20FT, 30FT, 40FT)
  // =========================================================================
  if (series === 'expandable') {
    const {
      is10ft,
      is30ft,
      is40ft,
      deployedWidth,
      houseDepth,
      coreWidth,
      wingWidth,
    } = expDims;
    const wallT = 0.12;
    const zRear = -houseDepth / 2 + wallT;
    const zFront = houseDepth / 2 - wallT;
    const rightWallX = deployedWidth / 2 - wallT;
    const leftWingCenterX = -(coreWidth / 2 + wingWidth / 2);
    const rightWingCenterX = coreWidth / 2 + wingWidth / 2;
    const plan = String(state.floorPlan || (is10ft ? '10ft-1bed' : '2-bed-1-bath'));

    if (addonKey === 'hasRelaxationChair') {
      const target = new THREE.Vector3(coreWidth / 2 - 0.46, 0.62, zFront - 0.56);
      const cam = new THREE.Vector3(0.15, 1.52, zFront + 1.65);
      return finalizeFocus(cam, target, { requiresCutaway: true, requiresRoofVisible: false });
    }

    if (addonKey === 'hasLuxuryBathPod') {
      const target = new THREE.Vector3(0, 1.10, zRear + 0.72);
      const cam = new THREE.Vector3(-0.95, 3.05, zRear + 2.55);
      return finalizeFocus(cam, target, {
        requiresCutaway: true,
        requiresRoofVisible: false,
        requiresRoofOpen: true,
      });
    }

    if (addonKey === 'hasKitchenetteModule' || addonKey === 'hasBreakfastBar') {
      const target =
        plan === '3-bed-kitchen-lounge' && is40ft
          ? new THREE.Vector3(leftWingCenterX, 1.05, -0.35)
          : new THREE.Vector3(leftWingCenterX, 1.05, zRear + 0.75);
      const cam = new THREE.Vector3(target.x + 1.15, 2.85, target.z + 2.35);
      return finalizeFocus(cam, target, {
        requiresCutaway: true,
        requiresRoofVisible: false,
        requiresRoofOpen: true,
      });
    }

    if (addonKey === 'hasLuxuryBedSuite' || addonKey === 'hasWardrobe') {
      const isWr = addonKey === 'hasWardrobe';
      const target = is10ft
        ? new THREE.Vector3(isWr ? rightWallX - 0.28 : rightWingCenterX, isWr ? 1.15 : 0.72, isWr ? 0.75 : zRear + 1.05)
        : new THREE.Vector3(isWr ? rightWallX - 0.28 : rightWingCenterX, isWr ? 1.15 : 0.72, zFront - 1.02);
      const cam = new THREE.Vector3(target.x - 1.45, 3.05, target.z + 2.15);
      return finalizeFocus(cam, target, {
        requiresCutaway: true,
        requiresRoofVisible: false,
        requiresRoofOpen: true,
      });
    }

    if (addonKey === 'hasLivingSofa' || addonKey === 'hasTvConsole') {
      let lx = leftWingCenterX;
      let lz = is40ft ? 4.20 : is30ft ? 2.30 : 1.90;
      if (is10ft) {
        lx = leftWingCenterX;
        lz = 0.10;
      } else if (plan === '3-bed-split-1-bath' || plan === '4-bed-quad-suite') {
        lz = is40ft ? 0.96 : 0.85;
      } else if (plan === '1-bed-grand-dining') {
        lx = rightWingCenterX;
        lz = 1.10;
      }
      const look =
        addonKey === 'hasTvConsole'
          ? new THREE.Vector3(coreWidth / 2, 1.15, lz)
          : new THREE.Vector3(lx, 0.78, lz);
      const cam = new THREE.Vector3(lx + 0.35, 2.55, lz + 2.35);
      return finalizeFocus(cam, look, {
        requiresCutaway: true,
        requiresRoofVisible: false,
        requiresRoofOpen: true,
      });
    }

    if (addonKey === 'hasCurtains' || addonKey === 'hasElectricBlinds') {
      // Rear left wing window sits in rootGroup (never hidden by cutaway), cleanly framed when roof is open
      const winX = leftWingCenterX;
      const winZ = zRear;
      const cam = new THREE.Vector3(winX + 0.65, 2.25, winZ + 2.45);
      return finalizeFocus(
        cam,
        new THREE.Vector3(winX, 1.85, winZ),
        { requiresCutaway: true, requiresRoofVisible: false, requiresRoofOpen: true }
      );
    }

    if (addonKey === 'hasHvacMiniSplit' || addonKey === 'hasAirConditionerUnit') {
      const target = new THREE.Vector3(leftWingCenterX, 2.18, zFront - 0.15);
      return finalizeFocus(
        new THREE.Vector3(leftWingCenterX + 0.85, 2.55, zFront + 2.20),
        target,
        { requiresCutaway: true, requiresRoofVisible: false, requiresRoofOpen: true }
      );
    }

    // Smart control panel, underfloor heating, sound system, fresh air, projection screen
    const target =
      addonKey === 'hasSmartControlPanel'
        ? new THREE.Vector3(coreWidth / 2 - 0.15, 1.38, zFront - 0.20)
        : new THREE.Vector3(0, 1.0, zFront - 1.1);
    return finalizeFocus(
      new THREE.Vector3(target.x - 0.65, 2.35, zFront + 2.20),
      target,
      { requiresCutaway: true, requiresRoofVisible: false, requiresRoofOpen: addonKey !== 'hasSmartControlPanel' }
    );
  }

  // =========================================================================
  // 4. APPLE CABIN, SPACE CAPSULE & FOLDING HOUSES
  // =========================================================================
  const frontZ = depth / 2;
  const bathX = series === 'space-capsule' ? -length / 2 + 1.25 : -length / 2 + 0.95;

  if (addonKey === 'hasCurtains' || addonKey === 'hasElectricBlinds') {
    // Curtains are attached inside frontWallGroup glass spans -> keep frontWallGroup visible and zoom through clear glass
    const winX = series === 'folding' ? 0.9 : series === 'space-capsule' ? length * 0.14 : -0.15;
    return finalizeFocus(
      new THREE.Vector3(winX + 0.25, 1.50, frontZ + 2.35),
      new THREE.Vector3(winX, 1.36, frontZ - 0.05),
      { requiresCutaway: false, requiresRoofVisible: true }
    );
  }

  if (addonKey === 'hasLuxuryBathPod') {
    return finalizeFocus(
      new THREE.Vector3(bathX + 0.35, 1.52, frontZ + 2.15),
      new THREE.Vector3(bathX, 1.08, -depth / 4),
      { requiresCutaway: true, requiresRoofVisible: false }
    );
  }

  if (addonKey === 'hasKitchenetteModule' || addonKey === 'hasBreakfastBar') {
    const kX = Math.min(length / 2 - 1.6, bathX + 1.75);
    return finalizeFocus(
      new THREE.Vector3(kX + 0.25, 1.50, frontZ + 2.10),
      new THREE.Vector3(kX, 1.05, -depth / 2 + 0.45),
      { requiresCutaway: true, requiresRoofVisible: false }
    );
  }

  if (addonKey === 'hasLuxuryBedSuite' || addonKey === 'hasWardrobe') {
    const bedX = isDuplex
      ? 1.0
      : series === 'space-capsule'
      ? length / 2 - 1.45
      : modelId === 'one-bedroom' || modelId === 'apple-cabin-ac02'
      ? length / 2 - 1.85
      : length / 2 - 1.40;
    const bedY = isDuplex ? 2.66 + 0.45 : 0.72;
    const bedZ = isDuplex || series === 'space-capsule' || modelId === 'one-bedroom' || modelId === 'apple-cabin-ac02' ? 0 : -depth / 4;
    return finalizeFocus(
      new THREE.Vector3(bedX - 0.85, bedY + 1.05, frontZ + 2.25),
      new THREE.Vector3(bedX, bedY, bedZ),
      { requiresCutaway: true, requiresRoofVisible: false }
    );
  }

  if (addonKey === 'hasLivingSofa' || addonKey === 'hasTvConsole') {
    const sofaX = modelId === 'one-bedroom' || modelId === 'apple-cabin-ac02' ? -0.85 : 0;
    const isTv = addonKey === 'hasTvConsole';
    const look = isTv
      ? new THREE.Vector3(sofaX, 1.15, depth / 2 - 0.20)
      : new THREE.Vector3(sofaX, 0.78, 0.15);
    return finalizeFocus(
      new THREE.Vector3(sofaX + (isTv ? 1.35 : 0.35), 1.56, frontZ + 2.15),
      look,
      { requiresCutaway: true, requiresRoofVisible: false }
    );
  }

  if (addonKey === 'hasRelaxationChair') {
    const cX = length * 0.20;
    const cZ = depth / 2 - 0.60;
    return finalizeFocus(
      new THREE.Vector3(cX + 0.35, 1.45, frontZ + 1.85),
      new THREE.Vector3(cX, 0.68, cZ),
      { requiresCutaway: true, requiresRoofVisible: false }
    );
  }

  if (addonKey === 'hasHvacMiniSplit' || addonKey === 'hasAirConditionerUnit') {
    const hvacX = length * 0.25;
    return finalizeFocus(
      new THREE.Vector3(hvacX + 0.30, 1.68, frontZ + 1.95),
      new THREE.Vector3(hvacX, height - 0.28, -depth / 2 + 0.22),
      { requiresCutaway: true, requiresRoofVisible: false }
    );
  }

  // Fallback interior electronics / comfort items
  return finalizeFocus(
    new THREE.Vector3(0.45, 1.52, frontZ + 2.25),
    new THREE.Vector3(0, 1.05, 0),
    { requiresCutaway: true, requiresRoofVisible: false }
  );
}
