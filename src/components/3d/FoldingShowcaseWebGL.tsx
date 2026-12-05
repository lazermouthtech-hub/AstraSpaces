import React, { useEffect, useRef, useState, useMemo } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Truck } from 'lucide-react';
import { CustomizationState, HomeModelId } from '../../types';
import { createMaterialLibrary, MaterialLibrary } from './materials';

// Pre-allocated math helpers outside render loop (zero GC)
const _camTargetPos = new THREE.Vector3();
const _camTargetLook = new THREE.Vector3();

export type FoldableModelSpec = {
  id: HomeModelId;
  label: string;
  lengthM: number;
  foldedWidthM: number;
  deployedWidthM: number;
  foldedSqft: number;
  deployedSqft: number;
  minutesTotal: number;
};

export const FOLDABLE_SPECS: FoldableModelSpec[] = [
  {
    id: 'expandable-10ft',
    label: '10FT Expandable',
    lengthM: 3.1,
    foldedWidthM: 2.2,
    deployedWidthM: 5.9,
    foldedSqft: 73,
    deployedSqft: 195,
    minutesTotal: 12,
  },
  {
    id: 'expandable-20ft',
    label: '20FT Expandable',
    lengthM: 6.4,
    foldedWidthM: 2.2,
    deployedWidthM: 5.9,
    foldedSqft: 150,
    deployedSqft: 409,
    minutesTotal: 18,
  },
  {
    id: 'expandable-30ft',
    label: '30FT Expandable',
    lengthM: 9.0,
    foldedWidthM: 2.2,
    deployedWidthM: 6.4,
    foldedSqft: 215,
    deployedSqft: 580,
    minutesTotal: 24,
  },
  {
    id: 'expandable-40ft',
    label: '40FT Expandable',
    lengthM: 11.8,
    foldedWidthM: 2.2,
    deployedWidthM: 6.4,
    foldedSqft: 280,
    deployedSqft: 807,
    minutesTotal: 30,
  },
];

interface KinematicRig {
  root: THREE.Group;
  leftRoofPivot: THREE.Group;
  rightRoofPivot: THREE.Group;
  leftRoofBridge: THREE.Group;
  rightRoofBridge: THREE.Group;
  leftRoofTransomPivot: THREE.Group;
  rightRoofTransomPivot: THREE.Group;
  leftFrontUpperGable: THREE.Group | null;
  rightFrontUpperGable: THREE.Group | null;
  leftRearUpperGable: THREE.Group | null;
  rightRearUpperGable: THREE.Group | null;
  leftFloorPivot: THREE.Group;
  rightFloorPivot: THREE.Group;
  leftOuterWallPivot: THREE.Group;
  rightOuterWallPivot: THREE.Group;
  frontLeftWingWall: THREE.Group;
  frontRightWingWall: THREE.Group;
  rearLeftWingWall: THREE.Group;
  rearRightWingWall: THREE.Group;
  leftJacks: THREE.Group[];
  rightJacks: THREE.Group[];
  wingInteriorGroups: THREE.Group[];
  wingFurnitureMats: THREE.Material[];
  interiorLights: THREE.PointLight[];
  shellMats: THREE.Material[];
  xrayLines: THREE.LineSegments[];
  wingWidth: number;
  wingFloorLen: number;
  wingRoomBaseY: number;
  wallLowerH: number;
  wallClearH: number;
  wallT: number;
  colW: number;
  houseDepth: number;
  dispose: () => void;
}

function disposeObjectTree(root: THREE.Object3D) {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) mesh.geometry.dispose();
    const mat = mesh.material;
    if (Array.isArray(mat)) {
      mat.forEach((m) => m.dispose());
    } else if (mat) {
      mat.dispose();
    }
  });
}

function buildDetailedKinematicHome(
  spec: FoldableModelSpec,
  wallCladdingId: string,
  isSoftwareGl: boolean
): KinematicRig {
  const root = new THREE.Group();
  const coreWidth = spec.foldedWidthM; // 2.2m
  const wingWidth = (spec.deployedWidthM - coreWidth) / 2; // 1.85m or 2.1m
  const houseDepth = spec.lengthM;
  const height = 2.52;
  const baseElevation = 0.22; // Sits atop foundation chassis piers cleanly
  const isCompact10ft = houseDepth < 5.0;
  const wallT = isCompact10ft ? 0.068 : 0.075;
  const beamW = 0.08;
  const beamH = 0.14;
  const colW = 0.15;
  const colD = 0.21;

  const customState: CustomizationState = {
    modelId: spec.id,
    wallCladding: wallCladdingId,
    glazing: 'broken-bridge-sliding-door',
    windowStyle: 'sliding-window',
    interiorDoor: 'room-solid-flush-oak',
    bathroomDoor: 'bath-wpc-waterproof-white',
    lightingPackage: 'architectural-halo',
    electricalTier: 'standard-100a',
    flooring: 'spc-nordic-oak',
    roofOption: 'standard-parapet',
    cabinetry: 'matte-black',
    hasKitchenetteModule: true,
    hasLuxuryBathPod: true,
    hasLuxuryBedSuite: true,
    hasLivingSofa: true,
    hasHvacMiniSplit: true,
    hasSolarBattery3kw: false,
    hasExteriorPergolaDeck: false,
    hasPatioDeck: false,
    hasBioDigester: true,
    hasSmartDoorLock: true,
    hasElectricBlinds: false,
    isFoldedTransportMode: false,
  };

  const materials: MaterialLibrary = createMaterialLibrary(customState, 'daylight', null);

  // Accent hinge & mechanical steel materials for crystal-clear articulation readability
  const hingeOrangeMat = new THREE.MeshStandardMaterial({
    color: '#ea580c',
    roughness: 0.34,
    metalness: 0.55,
  });
  const warmCoveMat = new THREE.MeshStandardMaterial({
    color: '#fef3c7',
    emissive: new THREE.Color('#fbbf24'),
    emissiveIntensity: 0,
    roughness: 0.3,
  });

  // Dual-sided architectural wall panel helper (matches Hero showcase exact finish split)
  const createDualSidedWall = (
    geo: THREE.BoxGeometry,
    interiorFace: 'posX' | 'negX' | 'posZ' | 'negZ'
  ): THREE.Mesh => {
    const ext = materials.wallMaterial;
    const int = materials.whiteInteriorWallMaterial;
    const mats: THREE.Material[] = [
      interiorFace === 'posX' ? int : interiorFace === 'negX' ? ext : int,
      interiorFace === 'negX' ? int : interiorFace === 'posX' ? ext : int,
      int,
      int,
      interiorFace === 'posZ' ? int : interiorFace === 'negZ' ? ext : int,
      interiorFace === 'negZ' ? int : interiorFace === 'posZ' ? ext : int,
    ];
    const mesh = new THREE.Mesh(geo, mats);
    mesh.castShadow = !isSoftwareGl;
    mesh.receiveShadow = true;
    return mesh;
  };

  // High-precision Broken-Bridge Architectural Sliding Window Unit (matches modelBuilder.ts)
  const createDetailedWindowUnit = (w = 0.92, h = 0.92) => {
    const winGroup = new THREE.Group();
    const frameMat = materials.darkDoorFrameMaterial || materials.q235SteelMaterial;
    const gasketMat = materials.windowGasketMaterial;
    const sillMat = materials.windowSillMaterial || materials.metalTrimMaterial;
    const glassMat = materials.glassMaterial;
    const frameFace = 0.048;
    const frameDepth = 0.084;
    const daylightW = w - frameFace * 2;
    const daylightH = h - frameFace * 2;

    // 4-sided hollow outer master frame
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(w, frameFace, frameDepth), frameMat);
    topBar.position.set(0, h / 2 - frameFace / 2, 0.006);
    const botBar = new THREE.Mesh(new THREE.BoxGeometry(w, frameFace, frameDepth), frameMat);
    botBar.position.set(0, -h / 2 + frameFace / 2, 0.006);
    const leftBar = new THREE.Mesh(new THREE.BoxGeometry(frameFace, daylightH, frameDepth), frameMat);
    leftBar.position.set(-w / 2 + frameFace / 2, 0, 0.006);
    const rightBar = new THREE.Mesh(new THREE.BoxGeometry(frameFace, daylightH, frameDepth), frameMat);
    rightBar.position.set(w / 2 - frameFace / 2, 0, 0.006);
    winGroup.add(topBar, botBar, leftBar, rightBar);

    // Extruded drip sub-sill
    const sill = new THREE.Mesh(new THREE.BoxGeometry(w + 0.09, 0.036, 0.12), sillMat);
    sill.position.set(0, -h / 2 - 0.015, 0.03);
    winGroup.add(sill);

    // EPDM black gasket perimeter + center meeting stile
    const midMullion = new THREE.Mesh(new THREE.BoxGeometry(0.032, daylightH, 0.044), frameMat);
    midMullion.position.set(0, 0, 0.008);
    winGroup.add(midMullion);

    const gT = new THREE.Mesh(new THREE.BoxGeometry(daylightW, 0.008, 0.025), gasketMat);
    gT.position.set(0, daylightH / 2 - 0.004, 0.016);
    const gB = new THREE.Mesh(new THREE.BoxGeometry(daylightW, 0.008, 0.025), gasketMat);
    gB.position.set(0, -daylightH / 2 + 0.004, 0.016);
    winGroup.add(gT, gB);

    // Dual glazed panes + interior sheer blind header
    const glass = new THREE.Mesh(new THREE.BoxGeometry(daylightW, daylightH, 0.016), glassMat);
    glass.position.set(0, 0, 0.008);
    winGroup.add(glass);

    const blindPelmet = new THREE.Mesh(
      new THREE.BoxGeometry(daylightW - 0.02, 0.14, 0.018),
      materials.whiteInteriorWallMaterial
    );
    blindPelmet.position.set(0, daylightH / 2 - 0.08, -0.025);
    winGroup.add(blindPelmet);

    return winGroup;
  };

  // Detailed Support Screw-Jack Leg (matches createSupportJackLeg)
  const createSupportJack = (x: number, yTop: number, z: number) => {
    const legGroup = new THREE.Group();
    const legH = yTop;
    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.045, legH, 12),
      materials.q235SteelMaterial
    );
    post.position.set(0, -legH / 2, 0);
    post.castShadow = !isSoftwareGl;

    const pad = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.2, 0.035, 16),
      materials.isoCornerCastingMaterial || materials.q235SteelMaterial
    );
    pad.position.set(0, -legH + 0.018, 0);

    const crank = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.012, 0.15, 8),
      materials.metalTrimMaterial
    );
    crank.rotation.z = Math.PI / 2;
    crank.position.set(0, -legH * 0.45, 0);

    legGroup.add(post, pad, crank);
    legGroup.position.set(x, 0, z);
    return legGroup;
  };

  // Helper to build a wall segment with centered architectural window opening starting cleanly at local y=0
  const wallClearH = height - 0.1275; // 2.3925m exact floor-to-ceiling clearance
  const buildWindowedWallBand = (
    totalW: number,
    numWins: number,
    interiorFace: 'posX' | 'negX' | 'posZ' | 'negZ',
    axis: 'x' | 'z',
    panelH = wallClearH
  ) => {
    const grp = new THREE.Group();
    const winW = Math.min(0.92, totalW * 0.62);
    const winH = panelH < 1.55 ? 0.62 : panelH < 2.05 ? 0.80 : 0.90;
    const winBottom = panelH < 1.55 ? 0.48 : panelH < 2.05 ? 0.68 : 0.98;
    const winTop = winBottom + winH;
    const belowH = winBottom;
    const headerH = Math.max(0.08, panelH - winTop);
    const winCenterY = winBottom + winH / 2;

    const belowGeo =
      axis === 'x'
        ? new THREE.BoxGeometry(totalW, belowH, wallT)
        : new THREE.BoxGeometry(wallT, belowH, totalW);
    const belowWall = createDualSidedWall(belowGeo, interiorFace);
    belowWall.position.y = belowH / 2;
    grp.add(belowWall);

    const headerGeo =
      axis === 'x'
        ? new THREE.BoxGeometry(totalW, headerH, wallT)
        : new THREE.BoxGeometry(wallT, headerH, totalW);
    const headerWall = createDualSidedWall(headerGeo, interiorFace);
    headerWall.position.y = winTop + headerH / 2;
    grp.add(headerWall);

    const winCenters =
      numWins === 3
        ? [-totalW / 3, 0, totalW / 3]
        : numWins === 2
        ? [-totalW * 0.25, totalW * 0.25]
        : [0];

    const splits: number[] = [-totalW / 2];
    winCenters.forEach((wc) => {
      splits.push(wc - winW / 2, wc + winW / 2);
    });
    splits.push(totalW / 2);

    for (let i = 0; i < splits.length - 1; i += 2) {
      const len = splits[i + 1] - splits[i];
      if (len > 0.01) {
        const segGeo =
          axis === 'x'
            ? new THREE.BoxGeometry(len, winH, wallT)
            : new THREE.BoxGeometry(wallT, winH, len);
        const segWall = createDualSidedWall(segGeo, interiorFace);
        segWall.position.y = winCenterY;
        if (axis === 'x') segWall.position.x = (splits[i] + splits[i + 1]) / 2;
        else segWall.position.z = (splits[i] + splits[i + 1]) / 2;
        grp.add(segWall);
      }
    }

    winCenters.forEach((wc) => {
      const winUnit = createDetailedWindowUnit(winW, winH);
      winUnit.position.y = winCenterY;
      if (axis === 'x') {
        winUnit.position.x = wc;
        winUnit.rotation.y = interiorFace === 'negZ' ? 0 : Math.PI;
      } else {
        winUnit.position.z = wc;
        winUnit.rotation.y = interiorFace === 'negX' ? Math.PI / 2 : -Math.PI / 2;
      }
      grp.add(winUnit);
    });

    return grp;
  };

  // =========================================================================
  // 1. RIGID 2.2m CENTRAL TRANSPORT SPINE (Q235 Steel + ISO Castings + Entrance + Core)
  // =========================================================================
  const spineGroup = new THREE.Group();
  root.add(spineGroup);

  // Chassis corner leveling feet directly under the central spine
  const pierMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.72, metalness: 0.25 });
  const pierGeo = new THREE.BoxGeometry(0.32, baseElevation, 0.32);
  [-coreWidth / 2 + 0.22, coreWidth / 2 - 0.22].forEach((px) => {
    [-houseDepth / 2 + 0.35, 0, houseDepth / 2 - 0.35].forEach((pz) => {
      const pier = new THREE.Mesh(pierGeo, pierMat);
      pier.position.set(px, baseElevation / 2, pz);
      pier.receiveShadow = true;
      spineGroup.add(pier);
    });
  });

  // Spine steel subfloor + SPC Nordic Oak surface
  const spineChassis = new THREE.Mesh(
    new THREE.BoxGeometry(coreWidth, 0.14, houseDepth),
    materials.q235SteelMaterial
  );
  spineChassis.position.set(0, baseElevation + 0.07, 0);
  spineChassis.castShadow = !isSoftwareGl;
  spineChassis.receiveShadow = true;
  spineGroup.add(spineChassis);

  const spineOakFloor = new THREE.Mesh(
    new THREE.BoxGeometry(coreWidth - 0.12, 0.02, houseDepth - 0.12),
    materials.floorMaterial
  );
  spineOakFloor.position.set(0, baseElevation + 0.15, 0);
  spineOakFloor.receiveShadow = true;
  spineGroup.add(spineOakFloor);

  // 4+ Central Q235 Columns + ISO 1161 Corner Castings (at |x|∈[0.85, 0.95] so folded walls & floors have full air clearance!)
  const spineColW = 0.10;
  const spineColD = 0.14;
  const spineColCx = coreWidth / 2 - 0.20; // ±0.90 -> |x|∈[0.85, 0.95]
  const colGeo = new THREE.BoxGeometry(spineColW, height, spineColD);
  const isoGeo = new THREE.BoxGeometry(0.10, 0.16, 0.14);
  [-spineColCx, spineColCx].forEach((cx) => {
    [-houseDepth / 2 + spineColD / 2, houseDepth / 2 - spineColD / 2].forEach((cz) => {
      const col = new THREE.Mesh(colGeo, materials.q235SteelMaterial);
      col.position.set(cx, baseElevation + height / 2, cz);
      col.castShadow = !isSoftwareGl;
      spineGroup.add(col);

      const topIso = new THREE.Mesh(isoGeo, hingeOrangeMat);
      topIso.position.set(cx, baseElevation + height - 0.07, cz);
      const botIso = new THREE.Mesh(isoGeo, hingeOrangeMat);
      botIso.position.set(cx, baseElevation + 0.08, cz);
      spineGroup.add(topIso, botIso);
    });
  });

  // Top Q235 longitudinal + transverse spine beams (aligned cleanly with spine columns)
  [-spineColCx, spineColCx].forEach((bx) => {
    const beam = new THREE.Mesh(
      new THREE.BoxGeometry(beamW, beamH, houseDepth),
      materials.q235SteelMaterial
    );
    beam.position.set(bx, baseElevation + height - beamH / 2, 0);
    spineGroup.add(beam);
  });
  [-houseDepth / 2 + beamW / 2, houseDepth / 2 - beamW / 2].forEach((bz) => {
    const tBeam = new THREE.Mesh(
      new THREE.BoxGeometry(spineColCx * 2 + spineColW, beamH, beamW),
      materials.q235SteelMaterial
    );
    tBeam.position.set(0, baseElevation + height - beamH / 2, bz);
    spineGroup.add(tBeam);
  });

  // Central Spine Roof with Flush Folding Overhang & White Interior Ceiling
  const coreRoofThick = 0.16;
  const spineRoof = new THREE.Mesh(
    new THREE.BoxGeometry(coreWidth + 0.16, coreRoofThick, houseDepth + 0.16),
    materials.expandableRoofMaterial
  );
  spineRoof.position.set(0, baseElevation + height + coreRoofThick / 2, 0);
  spineRoof.castShadow = !isSoftwareGl;
  spineGroup.add(spineRoof);

  const spineCeiling = new THREE.Mesh(
    new THREE.BoxGeometry(coreWidth - 0.22, 0.015, houseDepth - 0.08),
    materials.whiteCeilingMaterial
  );
  spineCeiling.position.set(0, baseElevation + height - 0.01, 0);
  spineGroup.add(spineCeiling);

  // Warm Cove LED Bar + Point Light inside Spine
  const coveLed = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.025, houseDepth - 0.6),
    warmCoveMat
  );
  coveLed.position.set(0, baseElevation + height - 0.025, 0);
  spineGroup.add(coveLed);

  const centerLight = new THREE.PointLight('#fde68a', 0.65, 9.5, 1.4);
  centerLight.position.set(0, baseElevation + height - 0.35, 0);
  spineGroup.add(centerLight);

  // Spine Front Entrance: 1.68m x 2.18m Broken-Bridge Sliding Glass Patio Doors (fits cleanly between ±0.85 inner column faces!)
  const frontZ = houseDepth / 2 - 0.04;
  const clearBayW = (spineColCx - spineColW / 2) * 2; // 1.70m clear width between front columns
  const doorW = 1.68;
  const doorH = 2.18;
  const doorFloorY = baseElevation + 0.14; // 0.36m
  const doorTopY = doorFloorY + doorH; // 2.54m
  const beamBottomY = baseElevation + height - beamH; // 2.60m
  const frameThick = 0.06;
  const doorFrameMat = materials.darkDoorFrameMaterial || materials.q235SteelMaterial;

  // Front header panel strictly fits between front steel columns and below top transverse beam
  const frontHeaderH = Math.max(0.04, beamBottomY - doorTopY);
  const frontHeader = createDualSidedWall(
    new THREE.BoxGeometry(clearBayW, frontHeaderH, wallT),
    'negZ'
  );
  frontHeader.position.set(0, doorTopY + frontHeaderH / 2, frontZ);
  spineGroup.add(frontHeader);

  // Side closure strips between column inner edge (±0.85) and outer door jamb (±0.84)
  [-1, 1].forEach((dir) => {
    const gapW = Math.max(0.01, (clearBayW - doorW) / 2);
    const sideShim = new THREE.Mesh(
      new THREE.BoxGeometry(gapW, doorH, wallT),
      doorFrameMat
    );
    sideShim.position.set(dir * (doorW / 2 + gapW / 2), doorFloorY + doorH / 2, frontZ);
    spineGroup.add(sideShim);
  });

  // 4-Piece Hollow Perimeter Master Frame
  const clearApertureW = doorW - frameThick * 2;
  const clearApertureH = doorH - frameThick - 0.035;
  const jambH = clearApertureH;
  const jambCenterY = doorFloorY + 0.035 + jambH / 2;
  const doorCenterY = doorFloorY + doorH / 2;

  const lJamb = new THREE.Mesh(new THREE.BoxGeometry(frameThick, jambH, 0.095), doorFrameMat);
  lJamb.position.set(-doorW / 2 + frameThick / 2, jambCenterY, frontZ + 0.012);
  lJamb.castShadow = !isSoftwareGl;
  const rJamb = new THREE.Mesh(new THREE.BoxGeometry(frameThick, jambH, 0.095), doorFrameMat);
  rJamb.position.set(doorW / 2 - frameThick / 2, jambCenterY, frontZ + 0.012);
  rJamb.castShadow = !isSoftwareGl;
  const tLintel = new THREE.Mesh(new THREE.BoxGeometry(doorW, frameThick, 0.095), doorFrameMat);
  tLintel.position.set(0, doorTopY - frameThick / 2, frontZ + 0.012);
  const dripHood = new THREE.Mesh(new THREE.BoxGeometry(doorW + 0.08, 0.032, 0.13), doorFrameMat);
  dripHood.position.set(0, doorTopY + 0.014, frontZ + 0.055);
  const sill = new THREE.Mesh(new THREE.BoxGeometry(doorW + 0.04, 0.036, 0.14), materials.metalTrimMaterial);
  sill.position.set(0, doorFloorY + 0.018, frontZ + 0.035);
  spineGroup.add(lJamb, rJamb, tLintel, dripHood, sill);

  // Full 4-Sided Staggered Sliding Door Sashes + EPDM Gaskets + Center Interlock + Handle + Keypad
  const panelW = clearApertureW / 2 + 0.03;
  const panelH = clearApertureH - 0.02;
  [-1, 1].forEach((dir) => {
    const trackZ = frontZ + (dir === -1 ? -0.014 : 0.02);
    const cx = dir * (panelW / 2 - 0.015);
    const sashTop = new THREE.Mesh(new THREE.BoxGeometry(panelW, 0.06, 0.035), doorFrameMat);
    sashTop.position.set(cx, doorTopY - frameThick - 0.03, trackZ);
    const sashBot = new THREE.Mesh(new THREE.BoxGeometry(panelW, 0.08, 0.035), doorFrameMat);
    sashBot.position.set(cx, doorFloorY + 0.035 + 0.04, trackZ);
    const stileL = new THREE.Mesh(new THREE.BoxGeometry(0.05, panelH - 0.14, 0.035), doorFrameMat);
    stileL.position.set(cx - panelW / 2 + 0.025, doorCenterY, trackZ);
    const stileR = new THREE.Mesh(new THREE.BoxGeometry(0.05, panelH - 0.14, 0.035), doorFrameMat);
    stileR.position.set(cx + panelW / 2 - 0.025, doorCenterY, trackZ);

    const glassW = panelW - 0.105;
    const glassH = panelH - 0.145;
    const pane = new THREE.Mesh(
      new THREE.BoxGeometry(glassW, glassH, 0.016),
      materials.glassMaterial
    );
    pane.position.set(cx, doorCenterY, trackZ);
    pane.renderOrder = 2;

    // EPDM black gaskets framing clear glass
    const gTop = new THREE.Mesh(new THREE.BoxGeometry(glassW, 0.008, 0.022), materials.windowGasketMaterial);
    gTop.position.set(cx, doorCenterY + glassH / 2 - 0.004, trackZ);
    const gBot = new THREE.Mesh(new THREE.BoxGeometry(glassW, 0.008, 0.022), materials.windowGasketMaterial);
    gBot.position.set(cx, doorCenterY - glassH / 2 + 0.004, trackZ);
    const gL = new THREE.Mesh(new THREE.BoxGeometry(0.008, glassH, 0.022), materials.windowGasketMaterial);
    gL.position.set(cx - glassW / 2 + 0.004, doorCenterY, trackZ);
    const gR = new THREE.Mesh(new THREE.BoxGeometry(0.008, glassH, 0.022), materials.windowGasketMaterial);
    gR.position.set(cx + glassW / 2 - 0.004, doorCenterY, trackZ);

    spineGroup.add(sashTop, sashBot, stileL, stileR, pane, gTop, gBot, gL, gR);
  });

  // Center meeting interlocking stile
  const centerInterlock = new THREE.Mesh(
    new THREE.BoxGeometry(0.042, panelH, 0.036),
    doorFrameMat
  );
  centerInterlock.position.set(0, doorCenterY, frontZ + 0.004);
  spineGroup.add(centerInterlock);

  // Stainless steel tubular D-pull handle + mounting posts + biometric smart lock keypad
  const dHandle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.014, 0.014, 0.68, 12),
    materials.metalTrimMaterial
  );
  dHandle.position.set(0.075, doorFloorY + 0.96, frontZ + 0.068);
  spineGroup.add(dHandle);
  [-0.28, 0.28].forEach((mY) => {
    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.011, 0.011, 0.042, 10),
      materials.metalTrimMaterial
    );
    post.rotation.x = Math.PI / 2;
    post.position.set(0.075, doorFloorY + 0.96 + mY, frontZ + 0.047);
    spineGroup.add(post);
  });
  const lockKeypad = new THREE.Mesh(
    new THREE.BoxGeometry(0.065, 0.22, 0.032),
    materials.ledStripMaterial
  );
  lockKeypad.position.set(0.145, doorFloorY + 1.06, frontZ + 0.056);
  spineGroup.add(lockKeypad);

  // Exterior Timber & Charcoal Steel Entry Steps
  const step1 = new THREE.Mesh(
    new THREE.BoxGeometry(2.15, 0.11, 0.36),
    materials.woodDeckMaterial || materials.floorMaterial
  );
  step1.position.set(0, baseElevation - 0.05, houseDepth / 2 + 0.22);
  const step2 = new THREE.Mesh(
    new THREE.BoxGeometry(2.3, 0.09, 0.38),
    materials.chassisMaterial
  );
  step2.position.set(0, 0.045, houseDepth / 2 + 0.58);
  spineGroup.add(step1, step2);

  // Spine Rear Wall + Mounted Inverter Mini-Split AC Condenser Unit
  const rearWallZ = -houseDepth / 2 + wallT / 2;
  const spineRearWall = createDualSidedWall(
    new THREE.BoxGeometry(clearBayW, height - 0.14, wallT),
    'posZ'
  );
  spineRearWall.position.set(0, baseElevation + 0.14 + (height - 0.14) / 2, rearWallZ);
  spineGroup.add(spineRearWall);

  const acHousing = new THREE.Mesh(
    new THREE.BoxGeometry(0.84, 0.62, 0.3),
    materials.acWhiteCasingMaterial || materials.countertopMaterial
  );
  acHousing.position.set(0, baseElevation + 1.15, -houseDepth / 2 - 0.22);
  const acFanGrille = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.22, 0.03, 20),
    materials.chassisMaterial
  );
  acFanGrille.rotation.x = Math.PI / 2;
  acFanGrille.position.set(-0.14, baseElevation + 1.15, -houseDepth / 2 - 0.38);
  spineGroup.add(acHousing, acFanGrille);

  // Spine Interior Suite (kept strictly inside |x| <= 0.48 with clear corridor separation from bath & door)
  const bathW = 0.98;
  const bathD = Math.min(1.55, houseDepth * 0.24);
  const bathCenterZ = -houseDepth / 2 + 0.10 + bathD / 2;
  const bathFrontZ = bathCenterZ + bathD / 2;
  const bathFrontGlass = new THREE.Mesh(
    new THREE.BoxGeometry(bathW, height - 0.28, 0.025),
    materials.glassMaterial
  );
  bathFrontGlass.position.set(0, baseElevation + 0.14 + (height - 0.28) / 2, bathFrontZ);
  const vanityCab = new THREE.Mesh(
    new THREE.BoxGeometry(0.56, 0.78, 0.40),
    materials.cabinetMaterial
  );
  vanityCab.position.set(0.16, baseElevation + 0.14 + 0.39, bathCenterZ);
  const basin = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.12, 0.11, 16),
    materials.whiteInteriorWallMaterial
  );
  basin.position.set(0.16, baseElevation + 0.14 + 0.835, bathCenterZ);
  spineGroup.add(bathFrontGlass, vanityCab, basin);

  const kitchenLen = Math.min(1.75, Math.max(0.66, houseDepth * 0.23));
  const kitchenZ = bathFrontZ + 0.24 + kitchenLen / 2;
  const kitchenCab = new THREE.Mesh(
    new THREE.BoxGeometry(0.44, 0.86, kitchenLen),
    materials.cabinetMaterial
  );
  kitchenCab.position.set(-0.25, baseElevation + 0.14 + 0.43, kitchenZ);
  const kitchenTop = new THREE.Mesh(
    new THREE.BoxGeometry(0.48, 0.04, kitchenLen + 0.03),
    materials.countertopMaterial
  );
  kitchenTop.position.set(-0.25, baseElevation + 0.14 + 0.88, kitchenZ);
  const overheadCab = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.65, Math.max(0.62, kitchenLen - 0.06)),
    materials.cabinetMaterial
  );
  overheadCab.position.set(-0.33, baseElevation + 1.85, kitchenZ);
  const cooktopLen = Math.min(0.58, kitchenLen * 0.54);
  const cooktop = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 0.02, cooktopLen),
    materials.chassisMaterial
  );
  cooktop.position.set(-0.25, baseElevation + 0.14 + 0.91, kitchenZ + kitchenLen * 0.16);
  spineGroup.add(kitchenCab, kitchenTop, overheadCab, cooktop);

  // Orange Mechanical Hinge Barrels along Spine Roof & Floor Pivot Edges
  const barrelGeo = new THREE.CylinderGeometry(0.038, 0.038, 0.16, 10);
  barrelGeo.rotateX(Math.PI / 2);
  [-coreWidth / 2 - 0.01, coreWidth / 2 + 0.01].forEach((hx) => {
    [-houseDepth * 0.36, 0, houseDepth * 0.36].forEach((hz) => {
      const topH = new THREE.Mesh(barrelGeo, hingeOrangeMat);
      topH.position.set(hx + Math.sign(hx) * 0.085, baseElevation + height + 0.05, hz);
      const botH = new THREE.Mesh(barrelGeo, hingeOrangeMat);
      botH.position.set(hx, baseElevation + 0.07, hz);
      spineGroup.add(topH, botH);
    });
  });

  // Spine front & rear corner cheek closure panels bridging spine columns (±0.95) out to wing edge (±1.10)
  [-1, 1].forEach((side) => {
    const fCheek = createDualSidedWall(
      new THREE.BoxGeometry(0.15, height - 0.14, wallT),
      'negZ'
    );
    fCheek.position.set(side * 1.025, baseElevation + 0.14 + (height - 0.14) / 2, frontZ);
    const rCheek = createDualSidedWall(
      new THREE.BoxGeometry(0.15, height - 0.14, wallT),
      'posZ'
    );
    rCheek.position.set(side * 1.025, baseElevation + 0.14 + (height - 0.14) / 2, rearWallZ);
    const sconce = new THREE.Mesh(
      new THREE.BoxGeometry(0.065, 0.22, 0.04),
      warmCoveMat
    );
    sconce.position.set(side * 1.025, baseElevation + height - 0.46, frontZ + wallT / 2 + 0.022);
    spineGroup.add(fCheek, rCheek, sconce);
  });

  // =========================================================================
  // 2. ARTICULATED LEFT (-1) & RIGHT (+1) EXPANDABLE WING ASSEMBLIES
  //    Non-overlapping multi-layer folding clearances across 10FT/20FT/30FT/40FT:
  //    - Front & rear gable walls hinge on wingOakFloor (y_f ∈ [0.092, 0.167]);
  //      on compact 10FT, split upper gable valances flip 180° cleanly ([0.173, 0.248])
  //    - Outer side wall hinges atop perimeter steel curb (y_f = 0.174 / 0.257)
  //      with ≥1.8cm air gap to central spine columns (|x| ≤ 0.95)
  //    - Roof-hinged upper transom folds flat under roofCeiling outside wingChassis
  // =========================================================================
  const leftJacks: THREE.Group[] = [];
  const rightJacks: THREE.Group[] = [];
  const wingInteriorGroups: THREE.Group[] = [];
  const wingFurnitureMats: THREE.Material[] = [];
  const cloneFurnitureMat = (src: THREE.Material): THREE.MeshStandardMaterial => {
    const cloned = (src as THREE.MeshStandardMaterial).clone();
    cloned.transparent = true;
    cloned.opacity = 1;
    wingFurnitureMats.push(cloned);
    return cloned;
  };
  const furnCabinetMat = cloneFurnitureMat(materials.cabinetMaterial);
  const furnFabricMat = cloneFurnitureMat(materials.furnitureFabricMaterial || materials.cabinetMaterial);
  const furnLinenMat = cloneFurnitureMat(materials.bedLinenMaterial || materials.whiteInteriorWallMaterial);
  const furnPillowMat = cloneFurnitureMat(materials.whiteInteriorWallMaterial);
  const furnWoodMat = cloneFurnitureMat(materials.woodDeckMaterial || materials.cabinetMaterial);

  const floorPivotOffsetX = isCompact10ft ? 0.17 : 0.12;
  const roofPivotOffsetX = floorPivotOffsetX + 0.17;
  const sillCurbH = isCompact10ft ? 0.146 : 0.082;
  const sideWinCount = spec.id === 'expandable-40ft' ? 3 : isCompact10ft ? 1 : 2;
  const wingFloorLen = wingWidth; // Spans cleanly from ±1.10 to ±(1.10 + wingWidth) when open
  const wingRoomBaseY = baseElevation + 0.162; // Flush atop wingOakFloor top (0.382m)
  const outerColW = wallT; // Flush corner tube column matching wallT
  const outerColD = 0.16;
  const wallLowerH = wingWidth - 0.14; // 1.71m on 10/20ft, 1.96m on 30/40ft -> nests 100% inside floor
  const roofTransomH = wallClearH - (sillCurbH + wallLowerH);
  const gableLowerH = isCompact10ft ? 1.37 : wallClearH; // Full-height 1-piece gables on 20/30/40FT; split valance on 10FT
  const upperGableH = wallClearH - gableLowerH;

  const createWingAssembly = (side: -1 | 1) => {
    // A. Wing Roof Leaf Pivot (starts flush at hinge edge so folded container has ZERO upward ears)
    const roofPivotX = coreWidth / 2 + roofPivotOffsetX;
    const roofPivot = new THREE.Group();
    roofPivot.position.set(side * roofPivotX, baseElevation + height + 0.05, 0);
    root.add(roofPivot);

    const roofSpanOut = wingWidth + 0.05 - roofPivotOffsetX;
    const roofLeaf = new THREE.Mesh(
      new THREE.BoxGeometry(roofSpanOut, 0.09, houseDepth + 0.14),
      materials.expandableRoofMaterial
    );
    roofLeaf.position.set(side * (roofSpanOut / 2), 0.045, 0);
    roofLeaf.castShadow = !isSoftwareGl;
    roofPivot.add(roofLeaf);

    const roofCeiling = new THREE.Mesh(
      new THREE.BoxGeometry(Math.max(0.2, roofSpanOut - 0.03), 0.015, houseDepth - 0.06),
      materials.whiteCeilingMaterial
    );
    roofCeiling.position.set(side * (roofSpanOut / 2 + 0.005), -0.008, 0);
    roofPivot.add(roofCeiling);

    // Folding Roof Bridge Flap hinged on spineRoof outer lip (folds 180° flat atop spineRoof when stowed; bridges to roofLeaf when open!)
    const spineRoofOuterX = coreWidth / 2 + 0.08;
    const bridgeW = roofPivotOffsetX - 0.04;
    const roofBridge = new THREE.Group();
    roofBridge.position.set(side * spineRoofOuterX, baseElevation + height + coreRoofThick + 0.005, 0);
    root.add(roofBridge);

    const bridgeMesh = new THREE.Mesh(
      new THREE.BoxGeometry(bridgeW, 0.024, houseDepth + 0.14),
      materials.expandableRoofMaterial
    );
    bridgeMesh.position.set(side * (bridgeW / 2), -0.012, 0);
    bridgeMesh.castShadow = !isSoftwareGl;
    roofBridge.add(bridgeMesh);

    const waterproofFlash = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.024, houseDepth + 0.12),
      hingeOrangeMat
    );
    waterproofFlash.position.set(side * (bridgeW - 0.04), -0.012, 0);
    roofBridge.add(waterproofFlash);

    // A2. Upper Roof-Hinged Transom Header (folds flat inside roofCeiling when stowed, drops down to seal atop outerWall!)
    const transomHingeLocalX = wingWidth - roofPivotOffsetX - wallT;
    const roofTransomPivot = new THREE.Group();
    roofTransomPivot.position.set(side * transomHingeLocalX, -0.0155, 0);
    roofPivot.add(roofTransomPivot);

    const transomCenterX = side * (wallT / 2);
    const transomBand = createDualSidedWall(
      new THREE.BoxGeometry(wallT, roofTransomH, houseDepth - outerColD * 2),
      side === 1 ? 'negX' : 'posX'
    );
    transomBand.position.set(transomCenterX, -roofTransomH / 2, 0);
    roofTransomPivot.add(transomBand);

    [-houseDepth / 2 + outerColD / 2, houseDepth / 2 - outerColD / 2].forEach((oz) => {
      const upperColCap = new THREE.Mesh(
        new THREE.BoxGeometry(outerColW, roofTransomH, outerColD),
        materials.q235SteelMaterial
      );
      upperColCap.position.set(transomCenterX, -roofTransomH / 2, oz);
      upperColCap.castShadow = !isSoftwareGl;
      roofTransomPivot.add(upperColCap);
    });

    // B. Wing Floor Deck Pivot (hinged so floor + folded gables + folded outer wall stand cleanly clear of spine columns)
    const floorPivot = new THREE.Group();
    floorPivot.position.set(side * (coreWidth / 2 + floorPivotOffsetX), baseElevation + 0.07, 0);
    root.add(floorPivot);

    const floorCenterLocalX = side * (wingFloorLen / 2 - floorPivotOffsetX);
    const wingChassis = new THREE.Mesh(
      new THREE.BoxGeometry(wingFloorLen, 0.14, houseDepth - 0.08),
      materials.q235SteelMaterial
    );
    wingChassis.position.set(floorCenterLocalX, 0, 0);
    wingChassis.castShadow = !isSoftwareGl;
    wingChassis.receiveShadow = true;
    floorPivot.add(wingChassis);

    const wingOakFloor = new THREE.Mesh(
      new THREE.BoxGeometry(wingFloorLen, 0.022, houseDepth - 0.16),
      materials.floorMaterial
    );
    wingOakFloor.position.set(floorCenterLocalX, 0.081, 0);
    wingOakFloor.receiveShadow = true;
    floorPivot.add(wingOakFloor);

    // Fixed Perimeter Q235 Sill Curb along outer floor edge (provides clean raised hinge plane above folded gables)
    const outerFaceLocalX = wingFloorLen - floorPivotOffsetX;
    const sillCurb = new THREE.Mesh(
      new THREE.BoxGeometry(wallT, sillCurbH, houseDepth - 0.08),
      materials.q235SteelMaterial
    );
    sillCurb.position.set(side * (outerFaceLocalX - wallT / 2), 0.092 + sillCurbH / 2, 0);
    sillCurb.castShadow = !isSoftwareGl;
    floorPivot.add(sillCurb);

    // Telescoping Screw-Jack Legs under outer floor perimeter
    const jackArr = side === -1 ? leftJacks : rightJacks;
    [-houseDepth / 2 + 0.42, 0, houseDepth / 2 - 0.42].forEach((jz) => {
      const j = createSupportJack(side * (outerFaceLocalX - 0.24), baseElevation + 0.07, jz);
      j.position.y = -0.02;
      floorPivot.add(j);
      jackArr.push(j);
    });

    // C. Movable Wing Room Furniture (mounted to root floor height, ONLY staged after walls & gables are 100% unfolded!)
    const wingRoomGroup = new THREE.Group();
    wingRoomGroup.position.set(side * (coreWidth / 2 + wingWidth * 0.50), wingRoomBaseY, 0);
    root.add(wingRoomGroup);
    wingInteriorGroups.push(wingRoomGroup);

    if (side === -1) {
      const bedLen = Math.min(1.88, Math.max(1.48, houseDepth - 0.95));
      const bedZ = houseDepth < 4.5 ? 0.0 : -houseDepth * 0.08;
      const bedFrame = new THREE.Mesh(
        new THREE.BoxGeometry(1.36, 0.24, bedLen),
        furnCabinetMat
      );
      bedFrame.position.set(-0.04, 0.12, bedZ);
      const mattress = new THREE.Mesh(
        new THREE.BoxGeometry(1.28, 0.2, bedLen - 0.08),
        furnLinenMat
      );
      mattress.position.set(-0.04, 0.34, bedZ);
      const headboard = new THREE.Mesh(
        new THREE.BoxGeometry(1.40, 0.86, 0.09),
        furnFabricMat
      );
      headboard.position.set(-0.04, 0.43, bedZ - bedLen / 2 - 0.045);
      const pillowL = new THREE.Mesh(
        new THREE.BoxGeometry(0.48, 0.11, 0.32),
        furnPillowMat
      );
      pillowL.position.set(-0.34, 0.48, bedZ - bedLen / 2 + 0.24);
      const pillowR = pillowL.clone();
      pillowR.position.x = 0.26;
      wingRoomGroup.add(bedFrame, mattress, headboard, pillowL, pillowR);
    } else {
      const sofaLen = Math.min(1.95, Math.max(1.35, houseDepth - 1.15));
      const sofaZ = houseDepth < 4.5 ? 0.04 : 0.22;
      const sofaBase = new THREE.Mesh(
        new THREE.BoxGeometry(0.80, 0.38, sofaLen),
        furnFabricMat
      );
      sofaBase.position.set(0.24, 0.19, sofaZ);
      const sofaBack = new THREE.Mesh(
        new THREE.BoxGeometry(0.20, 0.72, sofaLen),
        furnFabricMat
      );
      sofaBack.position.set(0.55, 0.36, sofaZ);
      const coffeeTable = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, 0.34, Math.min(0.96, sofaLen * 0.52)),
        furnWoodMat
      );
      coffeeTable.position.set(-0.44, 0.17, sofaZ);
      wingRoomGroup.add(sofaBase, sofaBack, coffeeTable);

      if (houseDepth >= 5.5) {
        const chairZ = sofaZ - sofaLen / 2 - 0.58;
        const chairSeat = new THREE.Mesh(
          new THREE.BoxGeometry(0.64, 0.36, 0.64),
          furnFabricMat
        );
        chairSeat.position.set(0.16, 0.18, chairZ);
        const chairBack = new THREE.Mesh(
          new THREE.BoxGeometry(0.64, 0.68, 0.16),
          furnFabricMat
        );
        chairBack.position.set(0.16, 0.34, chairZ - 0.24);
        wingRoomGroup.add(chairSeat, chairBack);
      }
    }

    // D. Lower Outer Side Wall hinged directly atop the outer sill curb (folds flat ON TOP of folded gables!)
    const outerWallPivot = new THREE.Group();
    outerWallPivot.position.set(side * (outerFaceLocalX - wallT), 0.092 + sillCurbH, 0);
    floorPivot.add(outerWallPivot);

    const sideWallBand = buildWindowedWallBand(
      houseDepth - outerColD * 2,
      sideWinCount,
      side === 1 ? 'negX' : 'posX',
      'z',
      wallLowerH
    );
    sideWallBand.position.x = side * (wallT / 2);
    outerWallPivot.add(sideWallBand);

    // Outer Q235 corner columns cleanly flanking sideWallBand (width matches wallT so zero overlap when folded)
    [-houseDepth / 2 + outerColD / 2, houseDepth / 2 - outerColD / 2].forEach((oz) => {
      const outCol = new THREE.Mesh(
        new THREE.BoxGeometry(outerColW, wallLowerH, outerColD),
        materials.q235SteelMaterial
      );
      outCol.position.set(side * (wallT / 2), wallLowerH / 2, oz);
      outCol.castShadow = !isSoftwareGl;
      outerWallPivot.add(outCol);
    });

    // E. Front & Rear Wing End Gable Walls hinged directly along Wing Oak Floor edges!
    const gableSpan = wingWidth - outerColW;
    const gableCenterLocalX = side * (-floorPivotOffsetX + gableSpan / 2);

    const frontWallPivot = new THREE.Group();
    frontWallPivot.position.set(gableCenterLocalX, 0.092, frontZ - wallT / 2);
    floorPivot.add(frontWallPivot);

    const frontBand = buildWindowedWallBand(gableSpan, 1, 'negZ', 'x', gableLowerH);
    frontBand.position.z = wallT / 2;
    frontWallPivot.add(frontBand);

    const rearWallPivot = new THREE.Group();
    rearWallPivot.position.set(gableCenterLocalX, 0.092, rearWallZ + wallT / 2);
    floorPivot.add(rearWallPivot);

    const rearBand = buildWindowedWallBand(gableSpan, 1, 'posZ', 'x', gableLowerH);
    rearBand.position.z = -wallT / 2;
    rearWallPivot.add(rearBand);

    // Compact 10FT unit split upper gable valances (fold 180° onto exterior top face of frontBand/rearBand -> ZERO floor collision!)
    let frontUpperGable: THREE.Group | null = null;
    let rearUpperGable: THREE.Group | null = null;
    if (isCompact10ft && upperGableH > 0.05) {
      frontUpperGable = new THREE.Group();
      frontUpperGable.position.set(0, gableLowerH, wallT + 0.002);
      frontWallPivot.add(frontUpperGable);
      const frontGableValance = createDualSidedWall(
        new THREE.BoxGeometry(gableSpan, upperGableH, wallT),
        'negZ'
      );
      frontGableValance.position.set(0, upperGableH / 2, -wallT / 2 - 0.002);
      frontUpperGable.add(frontGableValance);

      rearUpperGable = new THREE.Group();
      rearUpperGable.position.set(0, gableLowerH, -wallT - 0.002);
      rearWallPivot.add(rearUpperGable);
      const rearGableValance = createDualSidedWall(
        new THREE.BoxGeometry(gableSpan, upperGableH, wallT),
        'posZ'
      );
      rearGableValance.position.set(0, upperGableH / 2, wallT / 2 + 0.002);
      rearUpperGable.add(rearGableValance);
    }

    return {
      roofPivot,
      roofBridge,
      roofTransomPivot,
      frontUpperGable,
      rearUpperGable,
      floorPivot,
      outerWallPivot,
      frontWallPivot,
      rearWallPivot,
      roofLeaf,
      wingChassis,
    };
  };

  const leftWing = createWingAssembly(-1);
  const rightWing = createWingAssembly(1);

  // Structural Wireframe Edges Overlay
  const xrayMat = new THREE.LineBasicMaterial({
    color: '#ea580c',
    transparent: true,
    opacity: 0.55,
  });
  const xrayLines: THREE.LineSegments[] = [];
  const attachEdge = (parent: THREE.Object3D, mesh: THREE.Mesh) => {
    const eGeo = new THREE.EdgesGeometry(mesh.geometry, 28);
    const lines = new THREE.LineSegments(eGeo, xrayMat);
    lines.position.copy(mesh.position);
    lines.rotation.copy(mesh.rotation);
    lines.visible = false;
    parent.add(lines);
    xrayLines.push(lines);
  };
  attachEdge(spineGroup, spineChassis);
  attachEdge(spineGroup, spineRoof);
  attachEdge(leftWing.roofPivot, leftWing.roofLeaf);
  attachEdge(rightWing.roofPivot, rightWing.roofLeaf);
  attachEdge(leftWing.floorPivot, leftWing.wingChassis);
  attachEdge(rightWing.floorPivot, rightWing.wingChassis);

  const dispose = () => {
    disposeObjectTree(root);
    Object.values(materials).forEach((m) => {
      if (m && typeof (m as any).dispose === 'function') (m as any).dispose();
    });
    wingFurnitureMats.forEach((m) => m.dispose());
    hingeOrangeMat.dispose();
    warmCoveMat.dispose();
    pierMat.dispose();
    xrayMat.dispose();
  };

  return {
    root,
    leftRoofPivot: leftWing.roofPivot,
    rightRoofPivot: rightWing.roofPivot,
    leftRoofBridge: leftWing.roofBridge,
    rightRoofBridge: rightWing.roofBridge,
    leftRoofTransomPivot: leftWing.roofTransomPivot,
    rightRoofTransomPivot: rightWing.roofTransomPivot,
    leftFrontUpperGable: leftWing.frontUpperGable,
    rightFrontUpperGable: rightWing.frontUpperGable,
    leftRearUpperGable: leftWing.rearUpperGable,
    rightRearUpperGable: rightWing.rearUpperGable,
    leftFloorPivot: leftWing.floorPivot,
    rightFloorPivot: rightWing.floorPivot,
    leftOuterWallPivot: leftWing.outerWallPivot,
    rightOuterWallPivot: rightWing.outerWallPivot,
    frontLeftWingWall: leftWing.frontWallPivot,
    frontRightWingWall: rightWing.frontWallPivot,
    rearLeftWingWall: leftWing.rearWallPivot,
    rearRightWingWall: rightWing.rearWallPivot,
    leftJacks,
    rightJacks,
    wingInteriorGroups,
    wingFurnitureMats,
    interiorLights: [centerLight],
    shellMats: [materials.wallMaterial, materials.expandableRoofMaterial, warmCoveMat],
    xrayLines,
    wingWidth,
    wingFloorLen,
    wingRoomBaseY,
    wallLowerH,
    wallClearH,
    wallT,
    colW: outerColW,
    houseDepth,
    dispose,
  };
}

function phaseWeight(progress: number, start: number, end: number): number {
  const t = THREE.MathUtils.clamp((progress - start) / Math.max(0.0001, end - start), 0, 1);
  return t * t * (3 - 2 * t);
}

function applyFoldProgress(rig: KinematicRig, p: number) {
  // Phase 1 (0.00 -> 0.24): Hinged roof canopies lift upward from vertical stow & roof bridge flaps seal spine gap
  const pRoof = phaseWeight(p, 0.0, 0.24);
  const pRoofSettle = phaseWeight(p, 0.72, 0.88);
  const liftClearance = Math.sin(pRoof * Math.PI * 0.5) * (1 - pRoofSettle) * 0.14;
  const finalRoofSlope = 0.025 * pRoofSettle;
  rig.leftRoofPivot.rotation.z =
    THREE.MathUtils.lerp(Math.PI / 2, finalRoofSlope, pRoof) - liftClearance;
  rig.rightRoofPivot.rotation.z =
    THREE.MathUtils.lerp(-Math.PI / 2, -finalRoofSlope, pRoof) + liftClearance;
  rig.leftRoofBridge.rotation.z = THREE.MathUtils.lerp(-Math.PI, 0, pRoof);
  rig.rightRoofBridge.rotation.z = THREE.MathUtils.lerp(Math.PI, 0, pRoof);

  // Phase 2 (0.22 -> 0.46): Wing floor decks (carrying folded gables & outer walls cleanly stacked on top) swing downward onto leveling jacks
  const pFloor = phaseWeight(p, 0.22, 0.46);
  rig.leftFloorPivot.rotation.z = THREE.MathUtils.lerp(-Math.PI / 2, 0, pFloor);
  rig.rightFloorPivot.rotation.z = THREE.MathUtils.lerp(Math.PI / 2, 0, pFloor);

  // Screw-jack legs telescope downward strictly after floor approaches horizontal
  const pJack = phaseWeight(p, 0.40, 0.54);
  rig.leftJacks.forEach((j) => {
    j.scale.y = Math.max(0.05, pJack);
    j.visible = pJack > 0.06;
  });
  rig.rightJacks.forEach((j) => {
    j.scale.y = Math.max(0.05, pJack);
    j.visible = pJack > 0.06;
  });

  // Phase 3 (0.46 -> 0.68): Outer side walls hinge UPWARD atop outer sill curbs while upper roof transoms hinge DOWNWARD from roof edges
  const pWall = phaseWeight(p, 0.46, 0.68);
  rig.leftOuterWallPivot.rotation.z = THREE.MathUtils.lerp(-Math.PI / 2, 0, pWall);
  rig.rightOuterWallPivot.rotation.z = THREE.MathUtils.lerp(Math.PI / 2, 0, pWall);
  rig.leftRoofTransomPivot.rotation.z = THREE.MathUtils.lerp(Math.PI / 2, 0, pWall);
  rig.rightRoofTransomPivot.rotation.z = THREE.MathUtils.lerp(-Math.PI / 2, 0, pWall);

  // Phase 4 (0.68 -> 0.86): Front & rear gable walls hinge UPWARD from wing floors (and 10FT upper gable valances flip 180° into lock!)
  const pEnd = phaseWeight(p, 0.68, 0.86);
  const pUpperGable = phaseWeight(p, 0.74, 0.88);
  rig.frontLeftWingWall.rotation.x = THREE.MathUtils.lerp(-Math.PI / 2, 0, pEnd);
  rig.frontRightWingWall.rotation.x = THREE.MathUtils.lerp(-Math.PI / 2, 0, pEnd);
  rig.rearLeftWingWall.rotation.x = THREE.MathUtils.lerp(Math.PI / 2, 0, pEnd);
  rig.rearRightWingWall.rotation.x = THREE.MathUtils.lerp(Math.PI / 2, 0, pEnd);

  if (rig.leftFrontUpperGable) {
    rig.leftFrontUpperGable.rotation.x = THREE.MathUtils.lerp(Math.PI, 0, pUpperGable);
  }
  if (rig.rightFrontUpperGable) {
    rig.rightFrontUpperGable.rotation.x = THREE.MathUtils.lerp(Math.PI, 0, pUpperGable);
  }
  if (rig.leftRearUpperGable) {
    rig.leftRearUpperGable.rotation.x = THREE.MathUtils.lerp(-Math.PI, 0, pUpperGable);
  }
  if (rig.rightRearUpperGable) {
    rig.rightRearUpperGable.rotation.x = THREE.MathUtils.lerp(-Math.PI, 0, pUpperGable);
  }

  // Phase 5 (0.87 -> 0.98): Bed, lounge sofa, chair & coffee table only stage INSIDE empty wing rooms AFTER structure is 100% locked open,
  // and clear out BEFORE any wall or floor begins folding back (zero squashing, zero collision with folding walls!)
  const pStage = phaseWeight(p, 0.87, 0.98);
  rig.wingInteriorGroups.forEach((g) => {
    g.visible = pStage > 0.02;
    g.position.y = rig.wingRoomBaseY + (1 - pStage) * 0.05;
  });
  rig.wingFurnitureMats.forEach((mat) => {
    (mat as THREE.MeshStandardMaterial).opacity = pStage;
  });

  // Power on warm interior LEDs & exterior porch sconces smoothly once structure seals
  const pLights = phaseWeight(p, 0.84, 1.0);
  const glowMat = rig.shellMats[2] as THREE.MeshStandardMaterial | undefined;
  if (glowMat) glowMat.emissiveIntensity = pLights * 2.1;
  rig.interiorLights.forEach((l) => {
    l.intensity = 0.65 + pLights * 2.4;
  });
}

interface FoldingShowcaseWebGLProps {
  selectedModelId?: HomeModelId;
  onSelectModel?: (modelId: HomeModelId) => void;
}

export const FoldingShowcaseWebGL: React.FC<FoldingShowcaseWebGLProps> = ({
  selectedModelId,
}) => {
  const activeSpec = useMemo(() => {
    if (selectedModelId) {
      const found = FOLDABLE_SPECS.find((s) => s.id === selectedModelId);
      if (found) return found;
    }
    return FOLDABLE_SPECS.find((s) => s.id === 'expandable-20ft') || FOLDABLE_SPECS[0];
  }, [selectedModelId]);

  const [webglReady, setWebglReady] = useState<boolean>(true);

  const containerRef = useRef<HTMLDivElement>(null);
  const canvasMountRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const rigRef = useRef<KinematicRig | null>(null);
  const requestRenderRef = useRef<() => void>(() => {});
  const shadowDirtyRef = useRef<boolean>(true);
  const isSoftwareGlRef = useRef<boolean>(false);
  const activeSpecRef = useRef<FoldableModelSpec>(activeSpec);
  activeSpecRef.current = activeSpec;

  const animStateRef = useRef({
    progress: 0,
    direction: 1 as 1 | -1,
    holdTimer: 0.6,
  });

  const [shouldInitWebGL, setShouldInitWebGL] = useState<boolean>(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || shouldInitWebGL) return;
    const rect = container.getBoundingClientRect();
    if (rect.top < window.innerHeight + 450) {
      setShouldInitWebGL(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setShouldInitWebGL(true);
          io.disconnect();
        }
      },
      { rootMargin: '450px 0px', threshold: 0.01 }
    );
    io.observe(container);
    return () => io.disconnect();
  }, [shouldInitWebGL]);

  // Mount Three.js WebGL context once near viewport
  useEffect(() => {
    if (!shouldInitWebGL) return;
    const container = containerRef.current;
    const mountEl = canvasMountRef.current;
    if (!container || !mountEl) return;

    const isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas');
        const gl = probe.getContext('webgl2') || probe.getContext('webgl');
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

    const w = Math.max(container.clientWidth, 1);
    const h = Math.max(container.clientHeight, 1);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.setClearColor(0x000000, 0);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 1.5));
    renderer.setSize(w, h);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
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

    const camera = new THREE.PerspectiveCamera(40, w / h, 0.5, 95);
    camera.position.set(8.6, 4.9, 9.8);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.065;
    controls.enablePan = false;
    controls.enableZoom = false;
    controls.minDistance = 5.2;
    controls.maxDistance = 24;
    controls.minPolarAngle = 0.14;
    controls.maxPolarAngle = Math.PI / 2 - 0.04;
    controls.target.set(0, 1.35, 0);
    controls.update();
    controlsRef.current = controls;

    // Balanced studio lighting rig for floating transparent 3D model
    const hemi = new THREE.HemisphereLight(0xe2e8f0, 0xcbd5e1, 1.0);
    hemi.position.set(0, 24, 0);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff7ed, 2.25);
    keyLight.position.set(13, 18, 11);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -12;
    keyLight.shadow.camera.right = 12;
    keyLight.shadow.camera.top = 12;
    keyLight.shadow.camera.bottom = -12;
    keyLight.shadow.bias = -0.0004;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0x93c5fd, 0.78);
    fillLight.position.set(-12, 9, -10);
    scene.add(fillLight);

    let isDisposed = false;
    let isInView = false;
    let rafPending = false;
    let timerId = 0;
    let lastTime = performance.now();

    function scheduleTick() {
      if (isDisposed || !isInView || rafPending) return;
      rafPending = true;
      if (isSoftwareGl) {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        if (!gl || typeof gl.fenceSync !== 'function') {
          timerId = window.setTimeout(tick, 60);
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
              timerId = window.setTimeout(poll, 5);
            } else {
              if (sync) gl.deleteSync(sync);
              timerId = window.setTimeout(tick, 32);
            }
          };
          timerId = window.setTimeout(poll, 4);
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

    let holdWakeTimerId = 0;
    shadowDirtyRef.current = true;

    const tick = () => {
      rafPending = false;
      if (isDisposed || !isInView) return;

      const now = performance.now();
      const delta = Math.min((now - lastTime) / 1000, 0.1);
      lastTime = now;

      const st = animStateRef.current;
      let isMoving = false;

      if (st.holdTimer > 0) {
        st.holdTimer = Math.max(0, st.holdTimer - delta);
      } else {
        isMoving = true;
        const rate = 0.18;
        const nextP = st.progress + st.direction * rate * delta;
        if (st.direction === 1 && nextP >= 1) {
          st.progress = 1;
          st.direction = -1;
          st.holdTimer = 1.8;
        } else if (st.direction === -1 && nextP <= 0) {
          st.progress = 0;
          st.direction = 1;
          st.holdTimer = 1.0;
        } else {
          st.progress = nextP;
        }
      }

      if (rigRef.current) {
        applyFoldProgress(rigRef.current, st.progress);
      }

      const controlsChanged = controls.update();
      if (renderer.shadowMap.enabled && (isMoving || shadowDirtyRef.current)) {
        renderer.shadowMap.needsUpdate = true;
        shadowDirtyRef.current = false;
      }
      renderer.render(scene, camera);

      if (isMoving || controlsChanged) {
        scheduleTick();
      } else if (st.holdTimer > 0) {
        window.clearTimeout(holdWakeTimerId);
        const holdMs = Math.max(50, Math.round(st.holdTimer * 1000));
        holdWakeTimerId = window.setTimeout(() => {
          animStateRef.current.holdTimer = 0;
          requestRender();
        }, holdMs);
      }
    };

    controls.addEventListener('change', requestRender);

    const resizeObserver = new ResizeObserver(() => {
      if (!container || !rendererRef.current || !cameraRef.current) return;
      const cw = Math.max(container.clientWidth, 1);
      const ch = Math.max(container.clientHeight, 1);
      const aspect = cw / ch;
      cameraRef.current.aspect = aspect;
      cameraRef.current.updateProjectionMatrix();
      rendererRef.current.setSize(cw, ch);
      if (controlsRef.current) {
        const specNow = activeSpecRef.current;
        const aspectFactor = aspect < 1.35 ? 1.35 / Math.max(aspect, 0.7) : 1.0;
        const lenScale =
          specNow.lengthM > 10 ? 1.34 : specNow.lengthM > 8 ? 1.18 : specNow.lengthM < 4.5 ? 0.88 : 1.0;
        const distScale = lenScale * aspectFactor;
        _camTargetPos.set(8.6 * distScale, 4.9 * distScale, 9.8 * distScale);
        _camTargetLook.set(0, 1.35, 0);
        cameraRef.current.position.copy(_camTargetPos);
        controlsRef.current.target.copy(_camTargetLook);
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
          requestRender();
        } else {
          rafPending = false;
          cancelAnimationFrame(timerId);
          clearTimeout(timerId);
        }
      },
      { threshold: 0.05 }
    );
    intersectionObserver.observe(container);

    return () => {
      isDisposed = true;
      rafPending = false;
      cancelAnimationFrame(timerId);
      clearTimeout(timerId);
      clearTimeout(holdWakeTimerId);
      intersectionObserver.disconnect();
      resizeObserver.disconnect();
      controls.removeEventListener('change', requestRender);
      controls.dispose();
      if (rigRef.current) {
        scene.remove(rigRef.current.root);
        rigRef.current.dispose();
        rigRef.current = null;
      }
      envTarget.dispose();
      renderer.dispose();
      sceneRef.current = null;
      cameraRef.current = null;
      rendererRef.current = null;
      controlsRef.current = null;
    };
  }, [shouldInitWebGL]);

  // Rebuild articulated home whenever footprint changes
  useEffect(() => {
    if (!shouldInitWebGL) return;
    const scene = sceneRef.current;
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    const container = containerRef.current;
    if (!scene) return;

    if (rigRef.current) {
      scene.remove(rigRef.current.root);
      rigRef.current.dispose();
      rigRef.current = null;
    }

    const rig = buildDetailedKinematicHome(
      activeSpec,
      'fluoro-white',
      isSoftwareGlRef.current
    );
    rigRef.current = rig;

    applyFoldProgress(rig, animStateRef.current.progress);
    animStateRef.current.holdTimer = Math.min(animStateRef.current.holdTimer, 0.15);
    scene.add(rig.root);

    if (camera && controls) {
      const cw = Math.max(container?.clientWidth || 1, 1);
      const ch = Math.max(container?.clientHeight || 1, 1);
      const aspect = cw / ch;
      const aspectFactor = aspect < 1.35 ? 1.35 / Math.max(aspect, 0.7) : 1.0;
      const lenScale =
        activeSpec.lengthM > 10
          ? 1.34
          : activeSpec.lengthM > 8
          ? 1.18
          : activeSpec.lengthM < 4.5
          ? 0.88
          : 1.0;
      const distScale = lenScale * aspectFactor;
      _camTargetPos.set(8.6 * distScale, 4.9 * distScale, 9.8 * distScale);
      _camTargetLook.set(0, 1.35, 0);
      camera.position.copy(_camTargetPos);
      controls.target.copy(_camTargetLook);
      controls.update();
    }

    shadowDirtyRef.current = true;
    requestRenderRef.current();
  }, [shouldInitWebGL, activeSpec]);

  return (
    <div
      ref={containerRef}
      className="relative w-full h-[420px] sm:h-[500px] lg:h-[560px] select-none bg-transparent"
    >
      {/* Dedicated Empty WebGL Mount Target */}
      <div
        ref={canvasMountRef}
        className="absolute inset-0 w-full h-full z-0 cursor-grab active:cursor-grabbing"
        aria-label="Continuous 3D Folding and Unfolding House Simulation"
      />

      {!webglReady && (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center p-6 text-center bg-transparent">
          <Truck className="w-10 h-10 text-orange-600 mb-2" />
          <p className="text-sm font-bold text-gray-900">
            Double-Wing Folding Mechanism
          </p>
          <p className="text-xs text-gray-600 mt-1 max-w-md">
            Continuous 3D fold and unfold preview from {activeSpec.foldedWidthM}m transport pack to {activeSpec.deployedWidthM}m living suite.
          </p>
        </div>
      )}
    </div>
  );
};
