import React, { useEffect, useRef, useState, useMemo, useCallback } from 'react';
import { Link } from 'react-router-dom';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import {
  ArrowRight,
  Sun,
  Sunset,
  Moon,
  RotateCw,
  RotateCcw,
  Move,
  Eye,
  Maximize2,
  Minimize2,
  ChevronUp,
  ChevronDown,
  Layers,
  ZoomIn,
  ZoomOut,
  Box,
  Compass,
  Sliders,
  Grid3x3,
  PanelTopOpen,
  ArrowDown,
} from 'lucide-react';
import { CustomizationState, HomeModelId, LightingMode } from '../../types';
import { BASE_MODELS } from '../../data/models';
import { createMaterialLibrary } from './materials';
import { buildHomeModel, BuiltHomeModel } from './modelBuilder';
import { buildRealisticArchitecturalLandscape, RealisticLandscapeRig } from './realisticTrees';
import { formatCurrency } from '../../utils/currency';

// Pre-allocated scratch math helpers (Zero GC inside render loop)
const _projVec = new THREE.Vector3();
const _prevCamPos = new THREE.Vector3();
const _lastShadowSunPos = new THREE.Vector3(13, 17, 11);
const _targetSkyColor = new THREE.Color();
const _targetFogColor = new THREE.Color();
const _targetSunColor = new THREE.Color();
const _targetHemiSky = new THREE.Color();
const _targetHemiGround = new THREE.Color();
const _paletteColorA = new THREE.Color();
const _paletteColorB = new THREE.Color();
const _morphedWallColor = new THREE.Color('#f8fafc');
const _targetHorizonColor = new THREE.Color();
const _targetZenithColor = new THREE.Color();
const _targetGroundSurface = new THREE.Color();
const _tmpMat4 = new THREE.Matrix4();
const _tmpPos = new THREE.Vector3();
const _tmpQuat = new THREE.Quaternion();
const _tmpScale = new THREE.Vector3();
const _pergolaBox = new THREE.Box3();
const _modelAlignBox = new THREE.Box3();
const _outgoingAlignBox = new THREE.Box3();
const _outgoingSizeVec = new THREE.Vector3();

export type HeroCameraPreset = 'showcase' | 'front' | 'interior' | 'aerial';

const HERO_FINISH_SWATCHES = [
  { id: 'fluoro-white', name: 'Alpine White', hex: '#f8fafc', roughness: 0.25 },
  { id: 'ancient-wall-grey', name: 'Stone Grey', hex: '#787d82', roughness: 0.34 },
  { id: 'dark-grey', name: 'Charcoal Slate', hex: '#2b303a', roughness: 0.36 },
  { id: 'wenge', name: 'Wenge Timber', hex: '#5c2c16', roughness: 0.46 },
  { id: 'soviet-pine', name: 'Nordic Pine', hex: '#c88a4a', roughness: 0.44 },
  { id: 'orange-yellow', name: '10Apples Orange', hex: '#ea580c', roughness: 0.34 },
];

const HERO_QUICK_PALETTE_SWATCHES = HERO_FINISH_SWATCHES.filter((s) =>
  ['fluoro-white', 'dark-grey', 'wenge', 'orange-yellow'].includes(s.id)
);

const REQUIRED_HERO_MODEL_IDS: HomeModelId[] = [
  'expandable-10ft',
  'expandable-30ft',
];

const PREFERRED_HERO_MODEL_IDS: HomeModelId[] = [
  'expandable-10ft',
  'expandable-20ft',
  'expandable-30ft',
  'expandable-40ft',
  'studio',
  'space-capsule-d2',
];

type TravertineMaps = {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
};
let cachedTravertineMaps: TravertineMaps | null = null;

function createTravertinePbrTextures(maxAnisotropy: number): TravertineMaps {
  if (cachedTravertineMaps) return cachedTravertineMaps;

  const size = 512;
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const aCtx = albedoCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d');

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d');

  if (aCtx && bCtx && rCtx) {
    aCtx.fillStyle = '#e7e5e0';
    aCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#c8c8c8';
    bCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = '#9e9e9e';
    rCtx.fillRect(0, 0, size, size);

    const rows = 4;
    const cols = 4;
    const tileW = size / cols;
    const tileH = size / rows;
    const stoneTones = ['#eceae4', '#e5e2dc', '#dedad2', '#ebe8e1'];

    for (let r = 0; r < rows; r++) {
      const offsetX = r % 2 === 1 ? tileW * 0.5 : 0;
      for (let c = -1; c <= cols; c++) {
        const x = c * tileW + offsetX;
        const y = r * tileH;
        const tone = stoneTones[((r * 7 + c * 13) & 3)];
        aCtx.fillStyle = tone;
        aCtx.fillRect(x, y, tileW, tileH);

        // Subtle linear mineral travertine veins inside each cut slab
        aCtx.fillStyle = 'rgba(168, 162, 152, 0.16)';
        bCtx.fillStyle = 'rgba(155, 155, 155, 0.25)';
        for (let v = 0; v < 5; v++) {
          const vy = y + ((v * 23 + r * 17) % (tileH - 8)) + 4;
          aCtx.fillRect(x + 4, vy, tileW - 8, 1.5);
          bCtx.fillRect(x + 4, vy, tileW - 8, 1);
        }

        // Roughness slab variation
        const rVal = 138 + ((r * 19 + c * 23) % 34);
        rCtx.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
        rCtx.fillRect(x + 1, y + 1, tileW - 2, tileH - 2);
      }
    }

    // Fine natural porous limestone micro-speckling
    for (let i = 0; i < 2200; i++) {
      const sx = ((i * 197) % size);
      const sy = ((i * 313) % size);
      aCtx.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.28)' : 'rgba(120,113,108,0.12)';
      aCtx.fillRect(sx, sy, 1.5, 1.2);
      if (i % 5 === 0) {
        bCtx.fillStyle = '#808080';
        bCtx.fillRect(sx, sy, 1.5, 1);
      }
    }

    // Deep recessed architectural grout / mortar joints
    aCtx.strokeStyle = 'rgba(100, 96, 90, 0.42)';
    aCtx.lineWidth = 2;
    bCtx.strokeStyle = '#303030';
    bCtx.lineWidth = 2.5;
    rCtx.strokeStyle = '#ececec';
    rCtx.lineWidth = 2.5;
    for (let r = 0; r <= rows; r++) {
      const y = r * tileH;
      [aCtx, bCtx, rCtx].forEach((ctx) => {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(size, y);
        ctx.stroke();
      });
      if (r < rows) {
        const offsetX = r % 2 === 1 ? tileW * 0.5 : 0;
        for (let c = -1; c <= cols; c++) {
          const x = c * tileW + offsetX;
          [aCtx, bCtx, rCtx].forEach((ctx) => {
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(x, y + tileH);
            ctx.stroke();
          });
        }
      }
    }
  }

  const aniso = Math.min(8, maxAnisotropy || 1);
  const setupTex = (canvas: HTMLCanvasElement, isColor: boolean) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(4.5, 3.2);
    tex.anisotropy = aniso;
    tex.userData.__cachedProcedural = true;
    return tex;
  };

  cachedTravertineMaps = {
    map: setupTex(albedoCanvas, true),
    bumpMap: setupTex(bumpCanvas, false),
    roughnessMap: setupTex(roughCanvas, false),
  };
  return cachedTravertineMaps;
}

interface PergolaPbrTextures {
  deckMap: THREE.CanvasTexture;
  deckBumpMap: THREE.CanvasTexture;
  fabricMap: THREE.CanvasTexture;
  fabricBumpMap: THREE.CanvasTexture;
  dispose: () => void;
}

let cachedPergolaPbr: PergolaPbrTextures | null = null;

function createPergolaPbrTextures(maxAnisotropy: number): PergolaPbrTextures {
  if (cachedPergolaPbr) return cachedPergolaPbr;
  const aniso = Math.min(8, maxAnisotropy || 1);

  // 1. Thermo-Teak WPC Composite Decking Wood-Grain & Anti-Slip Ridges
  const deckSize = 256;
  const deckCanvas = document.createElement('canvas');
  deckCanvas.width = deckSize;
  deckCanvas.height = deckSize;
  const dCtx = deckCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = deckSize;
  bumpCanvas.height = deckSize;
  const bCtx = bumpCanvas.getContext('2d');

  if (dCtx && bCtx) {
    dCtx.fillStyle = '#6c503a';
    dCtx.fillRect(0, 0, deckSize, deckSize);
    bCtx.fillStyle = '#8a8a8a';
    bCtx.fillRect(0, 0, deckSize, deckSize);

    // Rich longitudinal wood fibers and warm architectural teak banding
    for (let y = 0; y < deckSize; y += 2) {
      const band = Math.sin(y * 0.17) * 10 + Math.cos(y * 0.45) * 5;
      const r = Math.min(255, Math.max(0, 114 + Math.round(band)));
      const g = Math.min(255, Math.max(0, 82 + Math.round(band * 0.72)));
      const b = Math.min(255, Math.max(0, 58 + Math.round(band * 0.52)));
      dCtx.fillStyle = `rgb(${r},${g},${b})`;
      dCtx.fillRect(0, y, deckSize, 2);

      const bv = Math.min(255, Math.max(0, 134 + Math.round(band * 2.2)));
      bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bCtx.fillRect(0, y, deckSize, 2);
    }

    // Subtle organic wood pores & brushed anti-slip micro-streaks along X
    for (let i = 0; i < 180; i++) {
      const sx = (i * 173) % deckSize;
      const sy = (i * 97) % deckSize;
      const len = 24 + ((i * 29) % 80);
      dCtx.fillStyle = i % 3 === 0 ? 'rgba(54, 36, 24, 0.24)' : 'rgba(164, 128, 96, 0.14)';
      dCtx.fillRect(sx, sy, len, 1.5);
      bCtx.fillStyle = i % 2 === 0 ? '#5e5e5e' : '#b8b8b8';
      bCtx.fillRect(sx, sy, len, 1.5);
    }
  }

  const deckMap = new THREE.CanvasTexture(deckCanvas);
  deckMap.colorSpace = THREE.SRGBColorSpace;
  deckMap.wrapS = THREE.RepeatWrapping;
  deckMap.wrapT = THREE.RepeatWrapping;
  deckMap.repeat.set(2.4, 1);
  deckMap.anisotropy = aniso;
  deckMap.userData.__cachedProcedural = true;

  const deckBumpMap = new THREE.CanvasTexture(bumpCanvas);
  deckBumpMap.colorSpace = THREE.NoColorSpace;
  deckBumpMap.wrapS = THREE.RepeatWrapping;
  deckBumpMap.wrapT = THREE.RepeatWrapping;
  deckBumpMap.repeat.set(2.4, 1);
  deckBumpMap.anisotropy = aniso;
  deckBumpMap.userData.__cachedProcedural = true;

  // 2. Outdoor Sunbrella Woven Slate Fabric Texture
  const fabSize = 128;
  const fabCanvas = document.createElement('canvas');
  fabCanvas.width = fabSize;
  fabCanvas.height = fabSize;
  const fCtx = fabCanvas.getContext('2d');

  const fabBumpCanvas = document.createElement('canvas');
  fabBumpCanvas.width = fabSize;
  fabBumpCanvas.height = fabSize;
  const fbCtx = fabBumpCanvas.getContext('2d');

  if (fCtx && fbCtx) {
    fCtx.fillStyle = '#3b4656';
    fCtx.fillRect(0, 0, fabSize, fabSize);
    fbCtx.fillStyle = '#808080';
    fbCtx.fillRect(0, 0, fabSize, fabSize);

    for (let y = 0; y < fabSize; y += 4) {
      for (let x = 0; x < fabSize; x += 4) {
        const warp = ((x + y) / 4) % 2 === 0;
        fCtx.fillStyle = warp ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.16)';
        fCtx.fillRect(x, y, 2, 4);
        fbCtx.fillStyle = warp ? '#b4b4b4' : '#585858';
        fbCtx.fillRect(x, y, 2, 3);
      }
    }
  }

  const fabricMap = new THREE.CanvasTexture(fabCanvas);
  fabricMap.colorSpace = THREE.SRGBColorSpace;
  fabricMap.wrapS = THREE.RepeatWrapping;
  fabricMap.wrapT = THREE.RepeatWrapping;
  fabricMap.repeat.set(3, 3);
  fabricMap.anisotropy = aniso;
  fabricMap.userData.__cachedProcedural = true;

  const fabricBumpMap = new THREE.CanvasTexture(fabBumpCanvas);
  fabricBumpMap.colorSpace = THREE.NoColorSpace;
  fabricBumpMap.wrapS = THREE.RepeatWrapping;
  fabricBumpMap.wrapT = THREE.RepeatWrapping;
  fabricBumpMap.repeat.set(3, 3);
  fabricBumpMap.anisotropy = aniso;
  fabricBumpMap.userData.__cachedProcedural = true;

  cachedPergolaPbr = {
    deckMap,
    deckBumpMap,
    fabricMap,
    fabricBumpMap,
    dispose: () => {
      // Cached module-level PBR textures are reused across hero remounts
    },
  };
  return cachedPergolaPbr;
}

function enhancePergolaStructureAndRealism(
  pergolaGroup: THREE.Group,
  lightingMode: LightingMode,
  isSoftwareGl: boolean
): { soffitLight: THREE.PointLight | null } {
  if (pergolaGroup.children.length === 0) {
    return { soffitLight: null };
  }

  pergolaGroup.updateMatrixWorld(true);
  _pergolaBox.setFromObject(pergolaGroup);
  const minX = _pergolaBox.min.x;
  const maxX = _pergolaBox.max.x;
  const minZ = _pergolaBox.min.z;
  const maxZ = _pergolaBox.max.z;
  const centerX = (minX + maxX) * 0.5;
  const centerZ = (minZ + maxZ) * 0.5;

  const anchorSteelMat = new THREE.MeshStandardMaterial({
    color: '#1e242d',
    roughness: 0.34,
    metalness: 0.82,
    envMapIntensity: 1.35,
  });
  const stainlessMat = new THREE.MeshStandardMaterial({
    color: '#d4dce6',
    roughness: 0.22,
    metalness: 0.88,
    envMapIntensity: 1.45,
  });
  const pergolaLeafMat = new THREE.MeshStandardMaterial({
    color: '#3a6133',
    roughness: 0.5,
    metalness: 0.04,
  });

  const bootGeo = new THREE.BoxGeometry(0.168, 0.09, 0.168);
  const bootCapGeo = new THREE.BoxGeometry(0.184, 0.016, 0.184);
  const gussetXGeo = new THREE.BoxGeometry(0.042, 0.2, 0.042);
  const capitalCollarGeo = new THREE.BoxGeometry(0.145, 0.055, 0.145);
  const bladeGeo = new THREE.ConeGeometry(0.046, 0.36, 6);

  const columns: { x: number; z: number; bottomY: number; topY: number }[] = [];
  const obstructingPosts: { x: number; z: number; topY: number }[] = [];
  const spheresToReplace: THREE.Mesh[] = [];
  const carryingBeams: {
    x: number;
    y: number;
    z: number;
    width: number;
    height: number;
    depth: number;
  }[] = [];

  pergolaGroup.children.forEach((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh || !mesh.geometry || !mesh.visible) return;

    if (mesh.geometry.type === 'BoxGeometry') {
      const p = (mesh.geometry as THREE.BoxGeometry).parameters;
      if (p.height > 1.8 && p.width < 0.2 && p.depth < 0.2) {
        if (Math.abs(mesh.position.x) < 0.45) {
          obstructingPosts.push({
            x: mesh.position.x,
            z: mesh.position.z,
            topY: mesh.position.y + p.height * 0.5,
          });
        } else {
          columns.push({
            x: mesh.position.x,
            z: mesh.position.z,
            bottomY: mesh.position.y - p.height * 0.5,
            topY: mesh.position.y + p.height * 0.5,
          });
        }
      } else if (p.width > 4.0 && p.height > 0.1 && p.height < 0.22 && mesh.position.y > 2.1) {
        carryingBeams.push({
          x: mesh.position.x,
          y: mesh.position.y,
          z: mesh.position.z,
          width: p.width,
          height: p.height,
          depth: p.depth,
        });
      }
    } else if (mesh.geometry.type === 'SphereGeometry') {
      const sp = (mesh.geometry as THREE.SphereGeometry).parameters;
      if (sp.radius <= 0.35) {
        spheresToReplace.push(mesh);
      }
    }
  });

  carryingBeams.sort((a, b) => a.z - b.z);
  const rearBeam = carryingBeams[0];
  const frontBeam = carryingBeams[carryingBeams.length - 1];
  const beamCenterY = frontBeam ? frontBeam.y : 2.86;
  const beamTopY = frontBeam ? frontBeam.y + frontBeam.height * 0.5 : 2.93;
  const frontBeamZ = frontBeam ? frontBeam.z : maxZ - 0.55;
  const rearBeamZ = rearBeam ? rearBeam.z : minZ + 0.18;
  const roofCenterX = frontBeam ? frontBeam.x : centerX;
  const roofCenterZ = frontBeam && rearBeam ? (frontBeamZ + rearBeamZ) * 0.5 : centerZ;

  // Remove any center pergola post, base plate, bolts, and gusset blocking the front doorway
  if (obstructingPosts.length > 0) {
    pergolaGroup.children.forEach((child) => {
      const mesh = child as THREE.Mesh;
      if (!mesh.isMesh || !mesh.geometry) return;
      let maxFootprint = 999;
      if (mesh.geometry.type === 'BoxGeometry') {
        const bp = (mesh.geometry as THREE.BoxGeometry).parameters;
        maxFootprint = Math.max(bp.width, bp.depth);
      } else if (mesh.geometry.type === 'CylinderGeometry') {
        const cp = (mesh.geometry as THREE.CylinderGeometry).parameters;
        maxFootprint = Math.max(cp.radiusTop, cp.radiusBottom) * 2;
      }
      if (maxFootprint >= 0.24) return;

      const belongsToObstructingPost = obstructingPosts.some(
        (post) =>
          Math.abs(mesh.position.x - post.x) < 0.14 &&
          Math.abs(mesh.position.z - post.z) < 0.18 &&
          mesh.position.y >= 0.14 &&
          mesh.position.y <= post.topY + 0.02
      );
      if (belongsToObstructingPost) {
        mesh.visible = false;
      }
    });
  }

  // 1. Structural Column Heavy Steel Anchor Boots, Corner Capitals & X-Axis Gusset Bracing
  columns.forEach(({ x, z, bottomY, topY }) => {
    const boot = new THREE.Mesh(bootGeo, anchorSteelMat);
    boot.position.set(x, bottomY + 0.045, z);
    boot.castShadow = !isSoftwareGl;
    boot.receiveShadow = true;
    pergolaGroup.add(boot);

    const flange = new THREE.Mesh(bootCapGeo, stainlessMat);
    flange.position.set(x, bottomY + 0.095, z);
    pergolaGroup.add(flange);

    const capital = new THREE.Mesh(capitalCollarGeo, anchorSteelMat);
    capital.position.set(x, topY - 0.036, z);
    pergolaGroup.add(capital);

    // Diagonal steel knee-brace along X carrying beam (inward toward structure center)
    const dirX = x < -0.25 ? 1 : x > 0.25 ? -1 : 0;
    if (dirX !== 0) {
      const gussetX = new THREE.Mesh(gussetXGeo, stainlessMat);
      gussetX.position.set(x + dirX * 0.095, topY - 0.095, z);
      gussetX.rotation.z = -dirX * (Math.PI / 4);
      pergolaGroup.add(gussetX);
    } else {
      [-1, 1].forEach((side) => {
        const gussetX = new THREE.Mesh(gussetXGeo, stainlessMat);
        gussetX.position.set(x + side * 0.095, topY - 0.095, z);
        gussetX.rotation.z = -side * (Math.PI / 4);
        pergolaGroup.add(gussetX);
      });
    }
  });

  if (carryingBeams.length > 0) {
    // 2. Front & Rear Fascia Mitered Aluminum End-Caps & Motorized Louver Actuator Drive Box
    const beamEndCapW = 0.028;
    const beamEndCapH = (frontBeam?.height || 0.14) + 0.008;
    const beamEndCapD = (frontBeam?.depth || 0.08) + 0.012;
    const endCapGeo = new THREE.BoxGeometry(beamEndCapW, beamEndCapH, beamEndCapD);
    const frontHalfW = frontBeam ? frontBeam.width * 0.5 : Math.max(4.6, maxX - minX) * 0.5;
    [-1, 1].forEach((side) => {
      const cap = new THREE.Mesh(endCapGeo, stainlessMat);
      cap.position.set(roofCenterX + side * (frontHalfW + beamEndCapW * 0.5), beamCenterY, frontBeamZ);
      pergolaGroup.add(cap);
      if (rearBeam && Math.abs(rearBeamZ - frontBeamZ) > 0.3) {
        const rearHalfW = rearBeam.width * 0.5;
        const rearCap = new THREE.Mesh(endCapGeo, stainlessMat);
        rearCap.position.set(rearBeam.x + side * (rearHalfW + beamEndCapW * 0.5), rearBeam.y, rearBeamZ);
        pergolaGroup.add(rearCap);
      }
    });

    const actuatorBox = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.068, 0.16), anchorSteelMat);
    actuatorBox.position.set(roofCenterX, beamTopY + 0.036, roofCenterZ);
    const actuatorArm = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.36, 10), stainlessMat);
    actuatorArm.rotation.z = Math.PI / 2;
    actuatorArm.position.set(roofCenterX, beamTopY + 0.055, roofCenterZ);
    pergolaGroup.add(actuatorBox, actuatorArm);
  }

  // 3. Replace Low-Poly Planter Spheres with Multi-Blade Botanical Agave/Palm Clusters
  const replacedPotCoords = new Map<string, number>();
  spheresToReplace.forEach((spMesh) => {
    spMesh.visible = false;
    const key = `${spMesh.position.x.toFixed(1)},${spMesh.position.z.toFixed(1)}`;
    const existingY = replacedPotCoords.get(key);
    if (existingY === undefined || spMesh.position.y < existingY) {
      replacedPotCoords.set(key, spMesh.position.y);
    }
  });
  replacedPotCoords.forEach((lowestSphereY, key) => {
    const [kx, kz] = key.split(',').map(Number);
    const potTopY = THREE.MathUtils.clamp(lowestSphereY - 0.12, 0.54, 0.64);
    const tuft = new THREE.Group();
    tuft.position.set(kx, potTopY, kz);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + (i % 2) * 0.2;
      const tilt = 0.26 + (i % 3) * 0.14;
      const leaf = new THREE.Mesh(bladeGeo, pergolaLeafMat);
      leaf.position.set(Math.cos(a) * 0.048, 0.15, Math.sin(a) * 0.048);
      leaf.rotation.set(Math.sin(a) * tilt, a, -Math.cos(a) * tilt);
      leaf.scale.setScalar(0.75 + (i % 3) * 0.12);
      leaf.castShadow = !isSoftwareGl;
      tuft.add(leaf);
    }
    pergolaGroup.add(tuft);
  });

  // 4. Warm Concealed Louver Soffit Downlight over Patio Seating (only when pergola overhead beams exist)
  let soffitLight: THREE.PointLight | null = null;
  if (carryingBeams.length > 0) {
    const initialIntensity =
      lightingMode === 'night-ambient' ? 1.85 : lightingMode === 'golden-hour' ? 0.9 : 0.28;
    soffitLight = new THREE.PointLight('#ffdda6', initialIntensity, 6.4, 2);
    soffitLight.position.set(roofCenterX + 0.5, beamTopY - 0.24, roofCenterZ);
    pergolaGroup.add(soffitLight);
  }

  return {
    soffitLight,
  };
}

function createArchVizEnvironment(renderer: THREE.WebGLRenderer): THREE.WebGLRenderTarget {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new RoomEnvironment();

  // Add realistic architectural outdoor HDR sky sphere + sun key specular disc + warm ground bounce
  const domeGeo = new THREE.SphereGeometry(28, 32, 16);
  const domeMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      varying vec3 vWorldPos;
      void main() {
        vec3 dir = normalize(vWorldPos);
        float h = clamp(dir.y, -1.0, 1.0);
        vec3 zenith = vec3(0.30, 0.56, 0.92);
        vec3 horizon = vec3(0.84, 0.90, 0.97);
        vec3 ground = vec3(0.32, 0.37, 0.27);
        vec3 col = h >= 0.0
          ? mix(horizon, zenith, pow(h, 0.56))
          : mix(horizon * 0.72, ground, clamp(-h * 2.5, 0.0, 1.0));
        // Crisp sunlit specular lobe for sharp glazing & brushed metal catchlights
        vec3 sunDir = normalize(vec3(0.55, 0.65, 0.45));
        float sunDot = max(dot(dir, sunDir), 0.0);
        col += vec3(2.8, 2.5, 2.05) * pow(sunDot, 56.0);
        col += vec3(0.38, 0.34, 0.28) * pow(sunDot, 7.0);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const domeMesh = new THREE.Mesh(domeGeo, domeMat);
  envScene.add(domeMesh);

  // Subtle architectural overhead softbox panels for crisp bevel catchlights on metal & glazing
  const cardGeo = new THREE.PlaneGeometry(14, 6);
  const warmCardMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 2.3, 2.15), side: THREE.DoubleSide });
  const warmCard = new THREE.Mesh(cardGeo, warmCardMat);
  warmCard.position.set(10, 12, 8);
  warmCard.lookAt(0, 0, 0);
  envScene.add(warmCard);

  const coolCardMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.25, 1.5, 1.95), side: THREE.DoubleSide });
  const coolCard = new THREE.Mesh(cardGeo, coolCardMat);
  coolCard.position.set(-11, 9, -8);
  coolCard.lookAt(0, 0, 0);
  envScene.add(coolCard);

  const target = pmrem.fromScene(envScene, 0.025);
  domeGeo.dispose();
  domeMat.dispose();
  cardGeo.dispose();
  warmCardMat.dispose();
  coolCardMat.dispose();
  envScene.dispose();
  pmrem.dispose();
  return target;
}

function createAtmosphericSkyDome() {
  const geo = new THREE.SphereGeometry(95, 32, 20);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uZenithColor: { value: new THREE.Color('#66a3df') },
      uHorizonColor: { value: new THREE.Color('#d8e8f7') },
      uGroundColor: { value: new THREE.Color('#8ea378') },
      uSunDir: { value: new THREE.Vector3(13, 18, 11).normalize() },
      uSunColor: { value: new THREE.Color('#fff5e4') },
      uSunGlow: { value: 0.28 },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uZenithColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uGroundColor;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform float uSunGlow;
      varying vec3 vDir;
      void main() {
        float h = vDir.y;
        vec3 col = h >= 0.0
          ? mix(uHorizonColor, uZenithColor, pow(clamp(h, 0.0, 1.0), 0.58))
          : mix(uHorizonColor, uGroundColor, clamp(-h * 4.0, 0.0, 1.0));
        float sunAmt = max(dot(vDir, normalize(uSunDir)), 0.0);
        col += uSunColor * (pow(sunAmt, 14.0) * 0.25 + pow(sunAmt, 120.0) * 0.65) * uSunGlow;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  return { mesh: new THREE.Mesh(geo, mat), material: mat, geometry: geo };
}

function createArchitecturalPlanter(isSoftwareGl: boolean): THREE.Group {
  const grp = new THREE.Group();
  const potMat = new THREE.MeshStandardMaterial({
    color: '#272c35',
    roughness: 0.58,
    metalness: 0.28,
  });
  const soilMat = new THREE.MeshStandardMaterial({
    color: '#3f3832',
    roughness: 0.94,
    metalness: 0.02,
  });
  const leafMat = new THREE.MeshStandardMaterial({
    color: '#3f6236',
    roughness: 0.52,
    metalness: 0.04,
  });
  const potGeo = new THREE.CylinderGeometry(0.42, 0.34, 0.54, 16);
  const rimGeo = new THREE.TorusGeometry(0.41, 0.028, 8, 20);
  rimGeo.rotateX(Math.PI / 2);
  const soilGeo = new THREE.CylinderGeometry(0.39, 0.39, 0.05, 16);
  const leafGeo = new THREE.ConeGeometry(0.065, 0.52, 6);

  const pot = new THREE.Mesh(potGeo, potMat);
  pot.position.y = 0.27;
  pot.castShadow = !isSoftwareGl;
  pot.receiveShadow = true;
  const rim = new THREE.Mesh(rimGeo, potMat);
  rim.position.y = 0.535;
  const soil = new THREE.Mesh(soilGeo, soilMat);
  soil.position.y = 0.49;
  grp.add(pot, rim, soil);

  for (let i = 0; i < 11; i++) {
    const angle = (i / 11) * Math.PI * 2 + (i % 2) * 0.22;
    const tilt = 0.24 + (i % 3) * 0.16;
    const blade = new THREE.Mesh(leafGeo, leafMat);
    blade.position.set(Math.cos(angle) * 0.09, 0.68, Math.sin(angle) * 0.09);
    blade.rotation.set(Math.sin(angle) * tilt, angle, -Math.cos(angle) * tilt);
    blade.scale.setScalar(0.82 + (i % 3) * 0.14);
    blade.castShadow = !isSoftwareGl;
    grp.add(blade);
  }
  return grp;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 128);
    grad.addColorStop(0, 'rgba(15, 23, 42, 0.42)');
    grad.addColorStop(0.55, 'rgba(15, 23, 42, 0.16)');
    grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildRoundedRectShape(width: number, depth: number, radius: number): THREE.Shape {
  const w = width / 2;
  const d = depth / 2;
  const r = Math.min(radius, w * 0.4, d * 0.4);
  const shape = new THREE.Shape();
  shape.moveTo(-w + r, -d);
  shape.lineTo(w - r, -d);
  shape.quadraticCurveTo(w, -d, w, -d + r);
  shape.lineTo(w, d - r);
  shape.quadraticCurveTo(w, d, w - r, d);
  shape.lineTo(-w + r, d);
  shape.quadraticCurveTo(-w, d, -w, d - r);
  shape.lineTo(-w, -d + r);
  shape.quadraticCurveTo(-w, -d, -w + r, -d);
  return shape;
}

function disposeObjectTree(root: THREE.Object3D) {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    const mat = mesh.material;
    if (Array.isArray(mat)) {
      mat.forEach((m) => m.dispose());
    } else if (mat) {
      mat.dispose();
    }
  });
}

interface HeroWebGLShowcaseProps {
  config: any;
  publicModels: any[];
  onModelChange?: (modelId: HomeModelId) => void;
  onJumpToSection?: (
    sectionId: string,
    context?: { modelId?: HomeModelId; elementId?: string }
  ) => void;
}

export const HeroWebGLShowcase: React.FC<HeroWebGLShowcaseProps> = ({
  config,
  publicModels,
  onModelChange,
  onJumpToSection,
}) => {
  // Choose available showcase models from public catalog while guaranteeing 10FT & 30FT are present
  const showcaseModels = useMemo(() => {
    const publicList = publicModels && publicModels.length > 0 ? publicModels : BASE_MODELS;
    const allKnown = [
      ...publicList,
      ...(config?.models || []),
      ...BASE_MODELS,
    ];
    const picked: any[] = [];
    const seen = new Set<string>();

    const addUnique = (m: any) => {
      if (m && m.id && !seen.has(m.id)) {
        seen.add(m.id);
        picked.push(m);
      }
    };

    PREFERRED_HERO_MODEL_IDS.forEach((id) => {
      const fromPublic = publicList.find((m: any) => m.id === id);
      if (fromPublic) {
        addUnique(fromPublic);
      } else if (REQUIRED_HERO_MODEL_IDS.includes(id)) {
        const fallback = allKnown.find((m: any) => m.id === id);
        if (fallback) addUnique(fallback);
      }
    });

    if (picked.length < 2) {
      publicList.slice(0, 4).forEach(addUnique);
    }

    return picked;
  }, [publicModels, config?.models]);

  const [selectedModelId, setSelectedModelId] = useState<HomeModelId>(
    () =>
      ((showcaseModels.find((m: any) => m.id === 'expandable-20ft')?.id ||
        showcaseModels[0]?.id ||
        'expandable-20ft') as HomeModelId)
  );
  const [selectedWallId, setSelectedWallId] = useState<string>('fluoro-white');
  const [autoPaletteCycle, setAutoPaletteCycle] = useState<boolean>(false);
  const [livePaletteIndex, setLivePaletteIndex] = useState<number>(0);
  const [lightingMode, setLightingMode] = useState<LightingMode>('daylight');
  const [roofLiftPercent, setRoofLiftPercent] = useState<number>(0);
  const [frontCutawayOpen, setFrontCutawayOpen] = useState<boolean>(false);
  const [wireframeOverlay, setWireframeOverlay] = useState<boolean>(false);
  const [isFoldedMode, setIsFoldedMode] = useState<boolean>(false);
  const [showPatio, setShowPatio] = useState<boolean>(false);
  const [showPergola, setShowPergola] = useState<boolean>(false);
  const [autoRotate, setAutoRotate] = useState<boolean>(false);
  const [dragMode, setDragMode] = useState<'rotate' | 'pan'>('rotate');
  const [wheelZoomEnabled, setWheelZoomEnabled] = useState<boolean>(false);
  const [cameraPreset, setCameraPreset] = useState<HeroCameraPreset>('showcase');
  const [isDockCollapsed, setIsDockCollapsed] = useState<boolean>(false);
  const [activeDockTab, setActiveDockTab] = useState<'models' | 'finishes' | 'architecture'>('models');
  const [webglStatus, setWebglStatus] = useState<'ready' | 'context-lost' | 'fallback'>('ready');

  const activeModel = useMemo(() => {
    return (
      showcaseModels.find((m: any) => m.id === selectedModelId) ||
      publicModels.find((m: any) => m.id === selectedModelId) ||
      showcaseModels[0] ||
      BASE_MODELS[1]
    );
  }, [showcaseModels, publicModels, selectedModelId]);

  const isExpandableModel = useMemo(
    () =>
      activeModel?.series === 'expandable' ||
      String(activeModel?.id || '').startsWith('expandable'),
    [activeModel]
  );

  // Sync selectedModelId if catalog updates
  useEffect(() => {
    if (showcaseModels.length > 0 && !showcaseModels.some((m: any) => m.id === selectedModelId)) {
      setSelectedModelId(showcaseModels[0].id as HomeModelId);
    }
  }, [showcaseModels, selectedModelId]);

  // Reset fold toggle when switching to non-expandable model
  useEffect(() => {
    if (!isExpandableModel && isFoldedMode) {
      setIsFoldedMode(false);
    }
  }, [isExpandableModel, isFoldedMode]);

  const patioAddonPrice = useMemo(() => {
    const found = config?.addons?.find((a: any) => a.id === 'hasPatioDeck');
    return Number(found?.price) || 1900;
  }, [config]);

  const pergolaAddonPrice = useMemo(() => {
    const found = config?.addons?.find((a: any) => a.id === 'hasExteriorPergolaDeck');
    return Number(found?.price) || 2100;
  }, [config]);

  const isPatioActiveInScene = showPatio && !(isExpandableModel && isFoldedMode);
  const isPergolaActiveInScene = showPergola && !(isExpandableModel && isFoldedMode);

  // Dynamic price for current hero configuration
  const liveHeroPrice = useMemo(() => {
    const base = Number(activeModel?.basePrice) || 22800;
    const wallOpt =
      (config?.wallOptions || []).find((w: any) => w.id === selectedWallId) ||
      HERO_FINISH_SWATCHES.find((w) => w.id === selectedWallId);
    const wallAddon = Number((wallOpt as any)?.price) || 0;
    const patioAddon = isPatioActiveInScene ? patioAddonPrice : 0;
    const pergolaAddon = isPergolaActiveInScene ? pergolaAddonPrice : 0;
    const raw = base + wallAddon + patioAddon + pergolaAddon;
    return config?.markup ? Math.round(raw * (1 + config.markup / 100)) : raw;
  }, [activeModel, config, selectedWallId, isPatioActiveInScene, patioAddonPrice, isPergolaActiveInScene, pergolaAddonPrice]);

  // Build CustomizationState for Three.js builder (keep neutral white ribbed texture when auto-cycling palette)
  const modelState: CustomizationState = useMemo(
    () => ({
      modelId: (activeModel?.id || 'expandable-20ft') as HomeModelId,
      wallCladding: autoPaletteCycle ? 'fluoro-white' : selectedWallId,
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
      hasPatioDeck: showPatio,
      hasExteriorPergolaDeck: showPergola,
      hasBioDigester: true,
      hasSmartDoorLock: true,
      hasElectricBlinds: false,
      isFoldedTransportMode: isExpandableModel ? isFoldedMode : false,
    }),
    [activeModel, selectedWallId, autoPaletteCycle, isExpandableModel, isFoldedMode, showPatio, showPergola]
  );

  // Refs for stable single-mount WebGL lifecycle
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasMountRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const homeModelRef = useRef<BuiltHomeModel | null>(null);
  const wallMaterialsRef = useRef<{
    wallMaterial: THREE.MeshPhysicalMaterial;
    corrugatedPanelMaterial: THREE.MeshStandardMaterial;
  } | null>(null);
  const pergolaTexturesRef = useRef<PergolaPbrTextures | null>(null);
  const pergolaLightRef = useRef<THREE.PointLight | null>(null);
  const xrayGroupRef = useRef<THREE.Group | null>(null);
  const envPodiumLedRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const groundMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const nightPointsRef = useRef<THREE.Points | null>(null);
  const dirLightRef = useRef<THREE.DirectionalLight | null>(null);
  const fillLightRef = useRef<THREE.DirectionalLight | null>(null);
  const hemiLightRef = useRef<THREE.HemisphereLight | null>(null);
  const isSoftwareGlRef = useRef<boolean>(false);
  const shadowDirtyRef = useRef<boolean>(true);
  const requestRenderRef = useRef<() => void>(() => {});
  const lightingTransitionFramesRef = useRef<number>(40);
  const leftPlanterRef = useRef<THREE.Group | null>(null);
  const rightPlanterRef = useRef<THREE.Group | null>(null);
  const contactShadowRef = useRef<THREE.Mesh | null>(null);
  const prevModelIdRef = useRef<string | null>(null);
  const prevBuiltModelIdRef = useRef<string | null>(null);
  const outgoingModelRef = useRef<BuiltHomeModel | null>(null);
  const currentStageMetricsRef = useRef<{
    restPos: THREE.Vector3;
    planterX: number;
    planterZ: number;
    shadowCenter: THREE.Vector3;
    shadowScale: THREE.Vector2;
  }>({
    restPos: new THREE.Vector3(0, 0.04, 1.85),
    planterX: 5.2,
    planterZ: 4.9,
    shadowCenter: new THREE.Vector3(0, 0.0408, 1.85),
    shadowScale: new THREE.Vector2(1, 1),
  });
  const houseSlideRef = useRef<{
    active: boolean;
    elapsed: number;
    duration: number;
    slideDir: THREE.Vector3;
    outgoingStart: THREE.Vector3;
    outgoingEnd: THREE.Vector3;
    incomingStart: THREE.Vector3;
    incomingRest: THREE.Vector3;
    oldPlanterX: number;
    oldPlanterZ: number;
    newPlanterX: number;
    newPlanterZ: number;
    oldShadowCenter: THREE.Vector3;
    oldShadowScale: THREE.Vector2;
    newShadowCenter: THREE.Vector3;
    newShadowScale: THREE.Vector2;
  } | null>(null);

  // Mutable animation target refs (avoid tearing down WebGL on React UI changes)
  const roofLiftTargetRef = useRef<number>(0);
  const roofLiftCurrentRef = useRef<number>(0);
  const wallCutawayTargetRef = useRef<number>(0);
  const wallCutawayCurrentRef = useRef<number>(0);
  const wireframeOverlayRef = useRef<boolean>(false);
  const lightingModeRef = useRef<LightingMode>('daylight');
  const autoRotateRef = useRef<boolean>(false);
  const dragModeRef = useRef<'rotate' | 'pan'>('rotate');
  const autoPaletteCycleRef = useRef<boolean>(false);
  const palettePhaseRef = useRef<number>(0);
  const motionRateCurrentRef = useRef<number>(0);
  const lastPaletteUiIdxRef = useRef<number>(0);
  const targetCamPosRef = useRef<THREE.Vector3>(new THREE.Vector3(10.8, 5.1, 12.65));
  const targetLookAtRef = useRef<THREE.Vector3>(new THREE.Vector3(0, 1.05, 1.85));
  const isCameraGlidingRef = useRef<boolean>(false);

  const ensureXrayOverlayBuilt = useCallback(() => {
    const built = homeModelRef.current;
    if (!built) return null;
    if (xrayGroupRef.current) return xrayGroupRef.current;
    const xrayGroup = new THREE.Group();
    const edgeMat = new THREE.LineBasicMaterial({
      color: '#ea580c',
      transparent: true,
      opacity: 0.55,
    });
    built.rootGroup.updateMatrixWorld(true);
    let edgeCount = 0;
    built.rootGroup.traverse((child) => {
      if (edgeCount > 45) return;
      const mesh = child as THREE.Mesh;
      if (mesh.isMesh && mesh.geometry && mesh.geometry.attributes?.position?.count < 6000) {
        const edgeGeo = new THREE.EdgesGeometry(mesh.geometry, 28);
        const line = new THREE.LineSegments(edgeGeo, edgeMat);
        line.applyMatrix4(mesh.matrixWorld);
        xrayGroup.add(line);
        edgeCount++;
      }
    });
    built.rootGroup.add(xrayGroup);
    xrayGroupRef.current = xrayGroup;
    return xrayGroup;
  }, []);

  useEffect(() => {
    roofLiftTargetRef.current = (roofLiftPercent / 100) * 2.35;
    requestRenderRef.current();
  }, [roofLiftPercent]);

  useEffect(() => {
    wallCutawayTargetRef.current = frontCutawayOpen ? 1.85 : 0;
    requestRenderRef.current();
  }, [frontCutawayOpen]);

  useEffect(() => {
    wireframeOverlayRef.current = wireframeOverlay;
    if (wireframeOverlay) {
      const grp = ensureXrayOverlayBuilt();
      if (grp) grp.visible = true;
    } else if (xrayGroupRef.current) {
      xrayGroupRef.current.visible = false;
    }
    requestRenderRef.current();
  }, [wireframeOverlay, ensureXrayOverlayBuilt]);

  useEffect(() => {
    lightingModeRef.current = lightingMode;
    lightingTransitionFramesRef.current = 45;
    requestRenderRef.current();
  }, [lightingMode]);

  useEffect(() => {
    autoRotateRef.current = autoRotate;
    if (controlsRef.current) {
      controlsRef.current.autoRotate = autoRotate && !isSoftwareGlRef.current;
    }
    requestRenderRef.current();
  }, [autoRotate]);

  useEffect(() => {
    dragModeRef.current = dragMode;
    const controls = controlsRef.current;
    if (controls) {
      controls.mouseButtons.LEFT =
        dragMode === 'pan' ? THREE.MOUSE.PAN : THREE.MOUSE.ROTATE;
      controls.mouseButtons.RIGHT = THREE.MOUSE.PAN;
      controls.touches.ONE =
        dragMode === 'pan' ? THREE.TOUCH.PAN : THREE.TOUCH.ROTATE;
      controls.touches.TWO = THREE.TOUCH.DOLLY_PAN;
    }
  }, [dragMode]);

  useEffect(() => {
    autoPaletteCycleRef.current = autoPaletteCycle;
    requestRenderRef.current();
  }, [autoPaletteCycle]);

  const handleSelectHeroFinish = useCallback((wallId: string) => {
    const idx = HERO_FINISH_SWATCHES.findIndex((s) => s.id === wallId);
    const swatch = idx >= 0 ? HERO_FINISH_SWATCHES[idx] : HERO_FINISH_SWATCHES[0];
    setAutoPaletteCycle(false);
    autoPaletteCycleRef.current = false;
    if (idx >= 0) {
      palettePhaseRef.current = idx;
      lastPaletteUiIdxRef.current = idx;
      setLivePaletteIndex(idx);
    }
    _morphedWallColor.set(swatch.hex);
    if (wallMaterialsRef.current) {
      wallMaterialsRef.current.wallMaterial.color.set(swatch.hex);
      wallMaterialsRef.current.wallMaterial.roughness = swatch.roughness;
      wallMaterialsRef.current.corrugatedPanelMaterial.color.set(swatch.hex);
      wallMaterialsRef.current.corrugatedPanelMaterial.roughness = swatch.roughness + 0.06;
    }
    setSelectedWallId(swatch.id);
    requestRenderRef.current();
  }, []);

  useEffect(() => {
    if (controlsRef.current) {
      controlsRef.current.enableZoom = wheelZoomEnabled;
    }
  }, [wheelZoomEnabled]);

  const applyCameraPreset = useCallback(
    (preset: HeroCameraPreset, options?: { autoLiftRoof?: boolean }) => {
      setCameraPreset(preset);
      const modelIdStr = String(activeModel?.id || '');
      const baseScale = modelIdStr.includes('40ft')
        ? 1.34
        : modelIdStr.includes('30ft')
          ? 1.18
          : modelIdStr.includes('10ft')
            ? 0.88
            : modelIdStr.includes('studio') || modelIdStr.includes('capsule')
              ? 0.88
              : 1.0;
      const mountEl = canvasMountRef.current;
      const aspect =
        mountEl && mountEl.clientHeight > 0 ? mountEl.clientWidth / mountEl.clientHeight : 1.7;
      const aspectBoost = aspect < 1.45 ? Math.min(1.58, 1.45 / Math.max(aspect, 0.72)) : 1.0;
      const scaleFactor = (isPergolaActiveInScene ? baseScale : baseScale * 0.9) * aspectBoost;
      const zFocus = 1.85;

      if (preset === 'showcase') {
        targetCamPosRef.current.set(
          10.8 * scaleFactor,
          5.1 * Math.max(0.95, scaleFactor * 0.92),
          zFocus + 10.8 * scaleFactor
        );
        targetLookAtRef.current.set(0, 1.05, zFocus);
        if (options?.autoLiftRoof) setRoofLiftPercent(0);
      } else if (preset === 'front') {
        targetCamPosRef.current.set(
          0.15,
          2.65 * Math.max(0.95, scaleFactor * 0.92),
          zFocus + 11.6 * scaleFactor
        );
        targetLookAtRef.current.set(0, 1.05, zFocus);
        if (options?.autoLiftRoof) setRoofLiftPercent(0);
      } else if (preset === 'interior') {
        targetCamPosRef.current.set(
          6.0 * scaleFactor,
          6.8 * Math.max(0.95, scaleFactor * 0.92),
          zFocus + 6.8 * scaleFactor
        );
        targetLookAtRef.current.set(0, 0.85, zFocus - 0.15);
        setRoofLiftPercent((prev) => (prev < 65 ? 78 : prev));
        setAutoRotate(false);
      } else if (preset === 'aerial') {
        targetCamPosRef.current.set(0.1, 15.0 * scaleFactor, zFocus + 5.2 * scaleFactor);
        targetLookAtRef.current.set(0, 0.45, zFocus);
        if (options?.autoLiftRoof) setRoofLiftPercent(55);
      }
      isCameraGlidingRef.current = true;
      requestRenderRef.current();
    },
    [activeModel?.id, isPergolaActiveInScene]
  );

  // Smoothly re-frame camera when switching between 10FT / 20FT / 30FT / 40FT / Studio / Capsule
  useEffect(() => {
    const currentId = String(activeModel?.id || '');
    if (prevModelIdRef.current === null) {
      prevModelIdRef.current = currentId;
      return;
    }
    if (prevModelIdRef.current !== currentId) {
      prevModelIdRef.current = currentId;
      applyCameraPreset(cameraPreset);
    }
  }, [activeModel?.id, cameraPreset, applyCameraPreset]);

  const handleStepZoom = useCallback((factor: number) => {
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    if (!camera || !controls) return;
    isCameraGlidingRef.current = false;
    _projVec.copy(camera.position).sub(controls.target);
    const currentDist = _projVec.length();
    const nextDist = THREE.MathUtils.clamp(currentDist * factor, 4.5, 28);
    _projVec.setLength(nextDist);
    targetCamPosRef.current.copy(controls.target).add(_projVec);
    targetLookAtRef.current.copy(controls.target);
    isCameraGlidingRef.current = true;
    requestRenderRef.current();
  }, []);

  // Initialize Three.js Scene ONCE on mount
  useEffect(() => {
    const container = containerRef.current;
    const mountEl = canvasMountRef.current;
    if (!container || !mountEl) return;

    // 1. Software WebGL Guard probe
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

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        alpha: false,
      });
    } catch {
      setWebglStatus('fallback');
      return;
    }

    const width = Math.max(mountEl.clientWidth, 1);
    const height = Math.max(mountEl.clientHeight, 1);

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.96;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 1.5));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    mountEl.innerHTML = '';
    mountEl.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebglStatus('context-lost');
    };
    const handleContextRestored = () => {
      setWebglStatus('ready');
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    // 2. Scene, Distant Horizon Linear Fog (0% haze inside 52m), Clear Sky Dome & ArchViz HDR Environment
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#d8e8f7');
    scene.fog = new THREE.Fog('#d8e8f7', 52, 116);
    sceneRef.current = scene;

    const envTarget = createArchVizEnvironment(renderer);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.65;

    const skyDome = createAtmosphericSkyDome();
    scene.add(skyDome.mesh);

    // 3. Camera & OrbitControls (Effortless 360° Orbit + Screen-Space Move/Pan)
    const initialAspect = width / height;
    const initialAspectBoost =
      initialAspect < 1.45 ? Math.min(1.58, 1.45 / Math.max(initialAspect, 0.72)) : 1.0;
    const applyCameraComposition = (cam: THREE.PerspectiveCamera, w: number, h: number) => {
      cam.aspect = w / h;
      if (w >= 1024) {
        // Keep 3D home optically framed to the open right/lower-center canvas clear of desktop overlays
        cam.setViewOffset(w, h, -w * 0.11, -h * 0.03, w, h);
      } else {
        cam.clearViewOffset();
      }
      cam.updateProjectionMatrix();
    };

    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 145);
    applyCameraComposition(camera, width, height);
    camera.position.set(
      10.8 * initialAspectBoost,
      5.1 * Math.max(0.95, initialAspectBoost * 0.92),
      1.85 + 10.8 * initialAspectBoost
    );
    targetCamPosRef.current.copy(camera.position);
    _prevCamPos.copy(camera.position);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.enablePan = true;
    controls.screenSpacePanning = true;
    controls.rotateSpeed = 0.95;
    controls.panSpeed = 0.95;
    controls.enableZoom = wheelZoomEnabled;
    controls.minDistance = 4.2;
    controls.maxDistance = 38;
    controls.minPolarAngle = 0.12;
    controls.maxPolarAngle = Math.PI / 2 - 0.04;
    controls.autoRotate = autoRotateRef.current && !isSoftwareGl;
    controls.autoRotateSpeed = 0.55;
    controls.mouseButtons.LEFT =
      dragModeRef.current === 'pan' ? THREE.MOUSE.PAN : THREE.MOUSE.ROTATE;
    controls.mouseButtons.RIGHT = THREE.MOUSE.PAN;
    controls.touches.ONE =
      dragModeRef.current === 'pan' ? THREE.TOUCH.PAN : THREE.TOUCH.ROTATE;
    controls.touches.TWO = THREE.TOUCH.DOLLY_PAN;
    controls.target.set(0, 1.05, 1.85);
    controls.update();
    controlsRef.current = controls;

    let isPointerActive = false;
    const handleControlStart = () => {
      isPointerActive = true;
      isCameraGlidingRef.current = false;
      if (autoRotateRef.current) {
        autoRotateRef.current = false;
        controls.autoRotate = false;
        setAutoRotate(false);
      }
      requestRenderRef.current();
    };
    const handleControlEnd = () => {
      isPointerActive = false;
      requestRenderRef.current();
    };
    const handleControlChange = () => {
      requestRenderRef.current();
    };
    controls.addEventListener('start', handleControlStart);
    controls.addEventListener('end', handleControlEnd);
    controls.addEventListener('change', handleControlChange);

    // 4. Cycles-Grade Three-Point Warm/Cool Lighting (Zero RectAreaLight LTC overhead)
    const hemiLight = new THREE.HemisphereLight(0xd4e8ff, 0x8a9a76, 0.58);
    hemiLight.position.set(0, 24, 0);
    scene.add(hemiLight);
    hemiLightRef.current = hemiLight;

    const dirLight = new THREE.DirectionalLight(0xfff6e9, 2.7);
    dirLight.position.set(13, 17, 11);
    dirLight.target.position.set(0, 0, 1.85);
    scene.add(dirLight.target);
    dirLight.castShadow = !isSoftwareGl;
    dirLight.shadow.mapSize.width = 1024;
    dirLight.shadow.mapSize.height = 1024;
    dirLight.shadow.camera.near = 1;
    dirLight.shadow.camera.far = 45;
    const shadowBound = 13.4;
    dirLight.shadow.camera.left = -shadowBound;
    dirLight.shadow.camera.right = shadowBound;
    dirLight.shadow.camera.top = shadowBound;
    dirLight.shadow.camera.bottom = -shadowBound;
    dirLight.shadow.radius = 2.2;
    dirLight.shadow.bias = -0.00025;
    dirLight.shadow.normalBias = 0.015;
    scene.add(dirLight);
    dirLightRef.current = dirLight;

    const fillLight = new THREE.DirectionalLight(0x93c5fd, 0.42);
    fillLight.position.set(-12, 9, -10);
    scene.add(fillLight);
    fillLightRef.current = fillLight;

    // 5. Grounded Exhibition Architectural Site, Travertine PBR Deck & Botanical Grove
    const siteGroup = new THREE.Group();
    scene.add(siteGroup);

    const groundGeo = new THREE.CircleGeometry(75, 48);
    const groundMat = new THREE.MeshStandardMaterial({
      color: '#8ea378',
      roughness: 0.94,
      metalness: 0.02,
    });
    groundMatRef.current = groundMat;
    const groundMesh = new THREE.Mesh(groundGeo, groundMat);
    groundMesh.rotation.x = -Math.PI / 2;
    groundMesh.position.y = -0.065;
    groundMesh.receiveShadow = true;
    siteGroup.add(groundMesh);

    // Subtle architectural datum lines over natural meadow lawn
    const gridHelper = new THREE.GridHelper(44, 44, 0x475569, 0x64748b);
    gridHelper.position.y = -0.06;
    (gridHelper.material as THREE.Material).transparent = true;
    (gridHelper.material as THREE.Material).opacity = 0.12;
    siteGroup.add(gridHelper);

    // Paired Travertine PBR Deck (Sized cleanly to support both house and full Pergola Patio Deck + Steps)
    const travertineMaps = createTravertinePbrTextures(renderer.capabilities.getMaxAnisotropy());
    const pergolaPbr = createPergolaPbrTextures(renderer.capabilities.getMaxAnisotropy());
    pergolaTexturesRef.current = pergolaPbr;

    const plinthOffsetZ = 1.85;
    const plinthShape = buildRoundedRectShape(15.8, 15.2, 0.8);
    const plinthGeo = new THREE.ExtrudeGeometry(plinthShape, {
      depth: 0.08,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.03,
      bevelSegments: 3,
    });
    plinthGeo.rotateX(Math.PI / 2);
    const plinthMat = new THREE.MeshStandardMaterial({
      map: travertineMaps.map,
      bumpMap: travertineMaps.bumpMap,
      bumpScale: 0.016,
      roughnessMap: travertineMaps.roughnessMap,
      color: '#f5f4f0',
      roughness: 0.72,
      metalness: 0.04,
      envMapIntensity: 0.9,
    });
    const plinthMesh = new THREE.Mesh(plinthGeo, plinthMat);
    plinthMesh.position.set(0, 0.015, plinthOffsetZ);
    plinthMesh.receiveShadow = true;
    siteGroup.add(plinthMesh);

    // Dark Honed Basalt Architectural Plinth Apron Frame
    const copingShape = buildRoundedRectShape(16.12, 15.52, 0.9);
    const copingHole = buildRoundedRectShape(15.84, 15.24, 0.81);
    copingShape.holes.push(copingHole);
    const copingGeo = new THREE.ExtrudeGeometry(copingShape, {
      depth: 0.075,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.015,
      bevelSegments: 2,
    });
    copingGeo.rotateX(Math.PI / 2);
    const copingMat = new THREE.MeshStandardMaterial({
      color: '#2d333d',
      roughness: 0.46,
      metalness: 0.35,
      envMapIntensity: 1.1,
    });
    const copingMesh = new THREE.Mesh(copingGeo, copingMat);
    copingMesh.position.set(0, 0.005, plinthOffsetZ);
    copingMesh.receiveShadow = true;
    siteGroup.add(copingMesh);

    // Sculptural Matte-Slate Architectural Planters Flanking Pergola Terrace
    const leftPlanter = createArchitecturalPlanter(isSoftwareGl);
    leftPlanter.position.set(-5.2, 0.04, 4.9);
    leftPlanterRef.current = leftPlanter;
    const rightPlanter = createArchitecturalPlanter(isSoftwareGl);
    rightPlanter.position.set(5.2, 0.04, 4.9);
    rightPlanterRef.current = rightPlanter;
    siteGroup.add(leftPlanter, rightPlanter);

    // Recessed warm architectural step-trim light strip
    const trimShape = buildRoundedRectShape(16.16, 15.56, 0.91);
    const trimHole = buildRoundedRectShape(16.06, 15.46, 0.87);
    trimShape.holes.push(trimHole);
    const trimGeo = new THREE.ExtrudeGeometry(trimShape, { depth: 0.02, bevelEnabled: false });
    trimGeo.rotateX(Math.PI / 2);
    const trimMat = new THREE.MeshStandardMaterial({
      color: '#fb923c',
      emissive: new THREE.Color('#f97316'),
      emissiveIntensity: 0.18,
      roughness: 0.3,
    });
    envPodiumLedRef.current = trimMat;
    const trimMesh = new THREE.Mesh(trimGeo, trimMat);
    trimMesh.position.set(0, -0.036, plinthOffsetZ);
    siteGroup.add(trimMesh);

    // Soft contact shadow decal grounding house and pergola deck
    const shadowPlaneGeo = new THREE.PlaneGeometry(12.2, 12.6);
    const shadowPlaneMat = new THREE.MeshBasicMaterial({
      map: createContactShadowTexture(),
      transparent: true,
      depthWrite: false,
      opacity: 0.44,
    });
    const contactShadow = new THREE.Mesh(shadowPlaneGeo, shadowPlaneMat);
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.set(0, 0.0408, plinthOffsetZ);
    contactShadowRef.current = contactShadow;
    siteGroup.add(contactShadow);

    // Realistic Botanical Grove, Evergreen Ridge, Boulders & Wind-Animated Meadow Grass
    const landscapeRig: RealisticLandscapeRig = buildRealisticArchitecturalLandscape(
      isSoftwareGl,
      renderer.capabilities.getMaxAnisotropy()
    );
    // Keep landscape boulders and lawn grass tufts grounded cleanly outside the travertine terrace plinth
    landscapeRig.group.traverse((obj) => {
      const inst = obj as THREE.InstancedMesh;
      if (!inst.isInstancedMesh) return;
      if (inst.count === 64) {
        let modified = false;
        for (let i = 0; i < inst.count; i++) {
          let instanceDirty = false;
          inst.getMatrixAt(i, _tmpMat4);
          _tmpMat4.decompose(_tmpPos, _tmpQuat, _tmpScale);
          if (Math.abs(_tmpPos.x) < 8.75 && _tmpPos.z > -6.4 && _tmpPos.z < 10.2) {
            _tmpPos.x = (_tmpPos.x >= 0 ? 1 : -1) * (8.9 + (i % 5) * 0.42);
            instanceDirty = true;
          }
          if (Math.abs(_tmpPos.y + 0.062) > 0.005) {
            _tmpPos.y = -0.062;
            instanceDirty = true;
          }
          if (instanceDirty) {
            modified = true;
            _tmpMat4.compose(_tmpPos, _tmpQuat, _tmpScale);
            inst.setMatrixAt(i, _tmpMat4);
          }
        }
        if (modified) {
          inst.instanceMatrix.needsUpdate = true;
          inst.computeBoundingSphere();
        }
      } else if (inst.count === 14) {
        let modified = false;
        for (let i = 0; i < inst.count; i++) {
          let instanceDirty = false;
          inst.getMatrixAt(i, _tmpMat4);
          _tmpMat4.decompose(_tmpPos, _tmpQuat, _tmpScale);
          if (Math.abs(_tmpPos.x) < 9.05 && _tmpPos.z > -6.6 && _tmpPos.z < 10.4) {
            _tmpPos.x = (_tmpPos.x >= 0 ? 1 : -1) * (9.2 + (i % 4) * 0.48);
            instanceDirty = true;
          }
          if (Math.abs(_tmpPos.y + 0.025) > 0.005) {
            _tmpPos.y = -0.025;
            instanceDirty = true;
          }
          if (instanceDirty) {
            modified = true;
            _tmpMat4.compose(_tmpPos, _tmpQuat, _tmpScale);
            inst.setMatrixAt(i, _tmpMat4);
          }
        }
      } else if (inst.count === 12) {
        let modified = false;
        for (let i = 0; i < inst.count; i++) {
          inst.getMatrixAt(i, _tmpMat4);
          _tmpMat4.decompose(_tmpPos, _tmpQuat, _tmpScale);
          if (_tmpPos.x > 6.5 && _tmpPos.z > -11.6) {
            _tmpPos.z = -12.2 - (i % 3) * 0.85;
            modified = true;
            _tmpMat4.compose(_tmpPos, _tmpQuat, _tmpScale);
            inst.setMatrixAt(i, _tmpMat4);
          }
        }
        if (modified) {
          inst.instanceMatrix.needsUpdate = true;
          inst.computeBoundingSphere();
        }
      }
    });
    siteGroup.add(landscapeRig.group);

    // Subtle Star/Dust Atmosphere Points (visible in Night/Golden Hour)
    const particleCount = 180;
    const particlePositions = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 10 + Math.random() * 34;
      particlePositions[i * 3] = Math.cos(a) * r;
      particlePositions[i * 3 + 1] = 2 + Math.random() * 18;
      particlePositions[i * 3 + 2] = Math.sin(a) * r;
    }
    const particleGeo = new THREE.BufferGeometry();
    particleGeo.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3));
    const particleMat = new THREE.PointsMaterial({
      color: 0xfde68a,
      size: 0.14,
      transparent: true,
      opacity: 0,
      sizeAttenuation: true,
    });
    const nightPoints = new THREE.Points(particleGeo, particleMat);
    nightPointsRef.current = nightPoints;
    scene.add(nightPoints);

    // Lazy Hardware Post-Processing Pipeline (only allocated if user switches to Sunset/Night bloom)
    let composer: EffectComposer | null = null;
    let msaaTarget: THREE.WebGLRenderTarget | null = null;
    let bloomPass: UnrealBloomPass | null = null;
    let outputPass: OutputPass | null = null;
    const ensureBloomComposer = () => {
      if (composer || isSoftwareGl) return;
      const cw = Math.max(mountEl.clientWidth, 1);
      const ch = Math.max(mountEl.clientHeight, 1);
      const pr = renderer.getPixelRatio();
      const maxSamples = Math.min(4, renderer.capabilities.maxSamples || 0);
      msaaTarget = new THREE.WebGLRenderTarget(
        Math.max(1, Math.round(cw * pr)),
        Math.max(1, Math.round(ch * pr)),
        { type: THREE.HalfFloatType, samples: maxSamples }
      );
      composer = new EffectComposer(renderer, msaaTarget);
      composer.setPixelRatio(pr);
      composer.setSize(cw, ch);
      composer.addPass(new RenderPass(scene, camera));
      bloomPass = new UnrealBloomPass(new THREE.Vector2(cw, ch), 0.0, 0.24, 1.65);
      bloomPass.enabled = false;
      composer.addPass(bloomPass);
      outputPass = new OutputPass();
      composer.addPass(outputPass);
    };

    // ResizeObserver for crisp layout sync with dedicated WebGL canvas mount
    const handleResize = () => {
      if (!mountEl || !rendererRef.current || !cameraRef.current) return;
      const w = Math.max(mountEl.clientWidth, 1);
      const h = Math.max(mountEl.clientHeight, 1);
      applyCameraComposition(cameraRef.current, w, h);
      rendererRef.current.setSize(w, h);
      if (composer) {
        composer.setSize(w, h);
      }
      if (bloomPass) {
        bloomPass.resolution.set(w, h);
      }
      requestRenderRef.current();
    };
    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(mountEl);

    // 6. Viewport Visibility & Coalesced On-Demand Loop
    let isInView = true;
    let rafPending = false;
    const requestRender = () => {
      if (isDisposed || !isInView || rafPending) return;
      rafPending = true;
      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };
    requestRenderRef.current = requestRender;

    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        const visible = entries.some((e) => e.isIntersecting);
        if (visible && !isInView) {
          isInView = true;
          lastTime = performance.now();
          requestRender();
        } else if (!visible) {
          isInView = false;
          rafPending = false;
          cancelAnimationFrame(frameId);
          clearTimeout(frameId);
        }
      },
      { threshold: 0.02 }
    );
    intersectionObserver.observe(container);

    // 7. Paced Render Loop (rAF on GPU, afterDraw fence pacing on Software WebGL)
    let frameId = 0;
    let isDisposed = false;
    let lastTime = performance.now();
    let elapsedSec = 0;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (isDisposed || !isInView) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const tick = () => {
      rafPending = false;
      if (isDisposed || !isInView) return;

      const now = performance.now();
      const delta = Math.min((now - lastTime) / 1000, 0.1);
      lastTime = now;
      elapsedSec += delta;

      // Subtle botanical wind sway when frame renders
      for (let i = 0; i < landscapeRig.windMaterials.length; i++) {
        const u = landscapeRig.windMaterials[i].userData.windUniform;
        if (u) u.value = elapsedSec;
      }

      // Smoothly damp roof cutaway vertical separation & front wall slide cutaway
      let hasActiveDamping = false;
      if (homeModelRef.current?.roofGroup) {
        const diff = Math.abs(roofLiftCurrentRef.current - roofLiftTargetRef.current);
        if (diff > 0.002) {
          hasActiveDamping = true;
          roofLiftCurrentRef.current = THREE.MathUtils.damp(
            roofLiftCurrentRef.current,
            roofLiftTargetRef.current,
            8,
            delta
          );
          homeModelRef.current.roofGroup.position.y = roofLiftCurrentRef.current;
          shadowDirtyRef.current = true;
        }
      }

      if (homeModelRef.current?.frontWallGroup) {
        const wallDiff = Math.abs(wallCutawayCurrentRef.current - wallCutawayTargetRef.current);
        if (wallDiff > 0.002) {
          hasActiveDamping = true;
          wallCutawayCurrentRef.current = THREE.MathUtils.damp(
            wallCutawayCurrentRef.current,
            wallCutawayTargetRef.current,
            8,
            delta
          );
          homeModelRef.current.frontWallGroup.position.z = wallCutawayCurrentRef.current;
          homeModelRef.current.frontWallGroup.visible = wallCutawayCurrentRef.current < 1.75;
          shadowDirtyRef.current = true;
        }
      }

      // Seamless Right-to-Left Architectural House Switch Slide
      const activeSlide = houseSlideRef.current;
      let isSlidingHouse = false;
      if (activeSlide && activeSlide.active) {
        isSlidingHouse = true;
        activeSlide.elapsed += delta;
        const rawT = THREE.MathUtils.clamp(activeSlide.elapsed / activeSlide.duration, 0, 1);
        const shaped = Math.pow(rawT, 0.85);
        const eased = shaped * shaped * (3 - 2 * shaped);

        if (outgoingModelRef.current) {
          outgoingModelRef.current.rootGroup.position.lerpVectors(
            activeSlide.outgoingStart,
            activeSlide.outgoingEnd,
            eased
          );
        }
        if (homeModelRef.current) {
          homeModelRef.current.rootGroup.position.lerpVectors(
            activeSlide.incomingStart,
            activeSlide.incomingRest,
            eased
          );
        }

        const pX = THREE.MathUtils.lerp(activeSlide.oldPlanterX, activeSlide.newPlanterX, eased);
        const pZ = THREE.MathUtils.lerp(activeSlide.oldPlanterZ, activeSlide.newPlanterZ, eased);
        if (leftPlanterRef.current) {
          leftPlanterRef.current.position.set(-pX, 0.04, pZ);
        }
        if (rightPlanterRef.current) {
          rightPlanterRef.current.position.set(pX, 0.04, pZ);
        }
        if (contactShadowRef.current) {
          contactShadowRef.current.position.lerpVectors(
            activeSlide.oldShadowCenter,
            activeSlide.newShadowCenter,
            eased
          );
          contactShadowRef.current.scale.set(
            THREE.MathUtils.lerp(activeSlide.oldShadowScale.x, activeSlide.newShadowScale.x, eased),
            THREE.MathUtils.lerp(activeSlide.oldShadowScale.y, activeSlide.newShadowScale.y, eased),
            1
          );
          const shadowMat = contactShadowRef.current.material as THREE.MeshBasicMaterial;
          if (shadowMat) {
            shadowMat.opacity = 0.44 * (1 - 0.65 * Math.sin(Math.PI * eased));
          }
        }

        shadowDirtyRef.current = true;

        if (rawT >= 1) {
          if (homeModelRef.current) {
            homeModelRef.current.rootGroup.position.copy(activeSlide.incomingRest);
          }
          if (outgoingModelRef.current) {
            scene.remove(outgoingModelRef.current.rootGroup);
            disposeObjectTree(outgoingModelRef.current.rootGroup);
            outgoingModelRef.current = null;
          }
          if (contactShadowRef.current) {
            const shadowMat = contactShadowRef.current.material as THREE.MeshBasicMaterial;
            if (shadowMat) shadowMat.opacity = 0.44;
          }
          activeSlide.active = false;
          houseSlideRef.current = null;
          isSlidingHouse = false;
          shadowDirtyRef.current = true;
        }
      }

      // Smooth camera preset gliding (cancels on arrival or user drag)
      if (isCameraGlidingRef.current) {
        const alpha = 1 - Math.exp(-7.5 * delta);
        camera.position.lerp(targetCamPosRef.current, alpha);
        controls.target.lerp(targetLookAtRef.current, alpha);
        if (
          camera.position.distanceTo(targetCamPosRef.current) < 0.04 &&
          controls.target.distanceTo(targetLookAtRef.current) < 0.04
        ) {
          camera.position.copy(targetCamPosRef.current);
          controls.target.copy(targetLookAtRef.current);
          isCameraGlidingRef.current = false;
        }
      }

      // Smoothly damp atmosphere colors (Day / Sunset / Night)
      const mode = lightingModeRef.current;
      if (lightingTransitionFramesRef.current > 0) {
        lightingTransitionFramesRef.current -= 1;
        if (mode === 'daylight') {
          _targetSkyColor.set('#d8e8f7');
          _targetZenithColor.set('#66a3df');
          _targetHorizonColor.set('#d8e8f7');
          _targetFogColor.set('#d8e8f7');
          _targetSunColor.set('#fff6e9');
          _targetHemiSky.set('#d4e8ff');
          _targetHemiGround.set('#8a9a76');
          _targetGroundSurface.set('#8ea378');
          dirLight.intensity = THREE.MathUtils.damp(dirLight.intensity, 2.7, 6, delta);
          hemiLight.intensity = THREE.MathUtils.damp(hemiLight.intensity, 0.58, 6, delta);
          fillLight.intensity = THREE.MathUtils.damp(fillLight.intensity, 0.42, 6, delta);
          scene.environmentIntensity = THREE.MathUtils.damp(scene.environmentIntensity, 0.65, 6, delta);
          dirLight.position.x = THREE.MathUtils.damp(dirLight.position.x, 13, 5, delta);
          dirLight.position.y = THREE.MathUtils.damp(dirLight.position.y, 17, 5, delta);
          if (bloomPass) {
            bloomPass.strength = THREE.MathUtils.damp(bloomPass.strength, 0.0, 6, delta);
            bloomPass.enabled = bloomPass.strength > 0.005;
          }
          skyDome.material.uniforms.uSunGlow.value = THREE.MathUtils.damp(
            skyDome.material.uniforms.uSunGlow.value,
            0.28,
            6,
            delta
          );
          if (envPodiumLedRef.current) {
            envPodiumLedRef.current.emissiveIntensity = THREE.MathUtils.damp(
              envPodiumLedRef.current.emissiveIntensity,
              0.14,
              6,
              delta
            );
          }
          if (pergolaLightRef.current) {
            pergolaLightRef.current.intensity = THREE.MathUtils.damp(
              pergolaLightRef.current.intensity,
              0.28,
              6,
              delta
            );
          }
          (nightPoints.material as THREE.PointsMaterial).opacity = THREE.MathUtils.damp(
            (nightPoints.material as THREE.PointsMaterial).opacity,
            0,
            6,
            delta
          );
        } else if (mode === 'golden-hour') {
          _targetSkyColor.set('#f5d5b0');
          _targetZenithColor.set('#567eb5');
          _targetHorizonColor.set('#f8ca94');
          _targetFogColor.set('#f2cea4');
          _targetSunColor.set('#fb923c');
          _targetHemiSky.set('#fde68a');
          _targetHemiGround.set('#847b60');
          _targetGroundSurface.set('#8a8564');
          dirLight.intensity = THREE.MathUtils.damp(dirLight.intensity, 2.8, 6, delta);
          hemiLight.intensity = THREE.MathUtils.damp(hemiLight.intensity, 0.6, 6, delta);
          fillLight.intensity = THREE.MathUtils.damp(fillLight.intensity, 0.44, 6, delta);
          scene.environmentIntensity = THREE.MathUtils.damp(scene.environmentIntensity, 0.72, 6, delta);
          dirLight.position.x = THREE.MathUtils.damp(dirLight.position.x, 18, 5, delta);
          dirLight.position.y = THREE.MathUtils.damp(dirLight.position.y, 7.2, 5, delta);
          ensureBloomComposer();
          if (bloomPass) {
            bloomPass.strength = THREE.MathUtils.damp(bloomPass.strength, 0.06, 6, delta);
            bloomPass.enabled = bloomPass.strength > 0.005;
          }
          skyDome.material.uniforms.uSunGlow.value = THREE.MathUtils.damp(
            skyDome.material.uniforms.uSunGlow.value,
            0.72,
            6,
            delta
          );
          if (envPodiumLedRef.current) {
            envPodiumLedRef.current.emissiveIntensity = THREE.MathUtils.damp(
              envPodiumLedRef.current.emissiveIntensity,
              1.15,
              6,
              delta
            );
          }
          if (pergolaLightRef.current) {
            pergolaLightRef.current.intensity = THREE.MathUtils.damp(
              pergolaLightRef.current.intensity,
              0.95,
              6,
              delta
            );
          }
          (nightPoints.material as THREE.PointsMaterial).opacity = THREE.MathUtils.damp(
            (nightPoints.material as THREE.PointsMaterial).opacity,
            0.35,
            6,
            delta
          );
        } else {
          _targetSkyColor.set('#0b1120');
          _targetZenithColor.set('#050914');
          _targetHorizonColor.set('#142038');
          _targetFogColor.set('#0f172a');
          _targetSunColor.set('#60a5fa');
          _targetHemiSky.set('#1e293b');
          _targetHemiGround.set('#090d16');
          _targetGroundSurface.set('#0b1322');
          dirLight.intensity = THREE.MathUtils.damp(dirLight.intensity, 0.65, 6, delta);
          hemiLight.intensity = THREE.MathUtils.damp(hemiLight.intensity, 0.38, 6, delta);
          fillLight.intensity = THREE.MathUtils.damp(fillLight.intensity, 0.28, 6, delta);
          scene.environmentIntensity = THREE.MathUtils.damp(scene.environmentIntensity, 0.42, 6, delta);
          dirLight.position.x = THREE.MathUtils.damp(dirLight.position.x, 7, 5, delta);
          dirLight.position.y = THREE.MathUtils.damp(dirLight.position.y, 14, 5, delta);
          ensureBloomComposer();
          if (bloomPass) {
            bloomPass.strength = THREE.MathUtils.damp(bloomPass.strength, 0.14, 6, delta);
            bloomPass.enabled = bloomPass.strength > 0.005;
          }
          skyDome.material.uniforms.uSunGlow.value = THREE.MathUtils.damp(
            skyDome.material.uniforms.uSunGlow.value,
            0.12,
            6,
            delta
          );
          if (envPodiumLedRef.current) {
            envPodiumLedRef.current.emissiveIntensity = THREE.MathUtils.damp(
              envPodiumLedRef.current.emissiveIntensity,
              2.1,
              6,
              delta
            );
          }
          if (pergolaLightRef.current) {
            pergolaLightRef.current.intensity = THREE.MathUtils.damp(
              pergolaLightRef.current.intensity,
              1.85,
              6,
              delta
            );
          }
          (nightPoints.material as THREE.PointsMaterial).opacity = THREE.MathUtils.damp(
            (nightPoints.material as THREE.PointsMaterial).opacity,
            0.75,
            6,
            delta
          );
        }

        const colorAlpha = 1 - Math.exp(-6 * delta);
        if (scene.background instanceof THREE.Color) {
          scene.background.lerp(_targetSkyColor, colorAlpha);
        }
        if (scene.fog instanceof THREE.Fog || scene.fog instanceof THREE.FogExp2) {
          scene.fog.color.lerp(_targetFogColor, colorAlpha);
        }
        (skyDome.material.uniforms.uZenithColor.value as THREE.Color).lerp(_targetZenithColor, colorAlpha);
        (skyDome.material.uniforms.uHorizonColor.value as THREE.Color).lerp(_targetHorizonColor, colorAlpha);
        (skyDome.material.uniforms.uGroundColor.value as THREE.Color).lerp(_targetHemiGround, colorAlpha);
        (skyDome.material.uniforms.uSunColor.value as THREE.Color).lerp(_targetSunColor, colorAlpha);
        (skyDome.material.uniforms.uSunDir.value as THREE.Vector3).copy(dirLight.position).normalize();
        dirLight.color.lerp(_targetSunColor, colorAlpha);
        hemiLight.color.lerp(_targetHemiSky, colorAlpha);
        hemiLight.groundColor.lerp(_targetHemiGround, colorAlpha);
        groundMat.color.lerp(_targetGroundSurface, 1 - Math.exp(-5 * delta));
      }

      if (mode === 'night-ambient') {
        nightPoints.rotation.y += delta * 0.025;
      }

      if (dirLight.position.distanceToSquared(_lastShadowSunPos) > 0.01) {
        _lastShadowSunPos.copy(dirLight.position);
        shadowDirtyRef.current = true;
      }

      controls.update();

      // Keep pan target cleanly inside architectural site bounds so house never disappears off-screen
      controls.target.x = THREE.MathUtils.clamp(controls.target.x, -9.5, 9.5);
      controls.target.y = THREE.MathUtils.clamp(controls.target.y, 0.2, 6.0);
      controls.target.z = THREE.MathUtils.clamp(controls.target.z, -9.5, 11.5);

      // Measure actual scene/camera motion and seamlessly cycle architectural palette when active
      const camTravel = camera.position.distanceTo(_prevCamPos);
      _prevCamPos.copy(camera.position);
      const isActivelyMoving =
        autoRotateRef.current ||
        camTravel > 0.0005 ||
        isCameraGlidingRef.current ||
        hasActiveDamping;

      if (autoPaletteCycleRef.current && wallMaterialsRef.current) {
        const targetRate = isActivelyMoving
          ? THREE.MathUtils.clamp(0.18 + camTravel * 2.2, 0.18, 0.55)
          : 0;
        motionRateCurrentRef.current = THREE.MathUtils.damp(
          motionRateCurrentRef.current,
          targetRate,
          4.5,
          delta
        );

        if (motionRateCurrentRef.current > 0.001) {
          const paletteLen = HERO_FINISH_SWATCHES.length;
          palettePhaseRef.current = (palettePhaseRef.current + motionRateCurrentRef.current * delta) % paletteLen;

          const idxA = Math.floor(palettePhaseRef.current) % paletteLen;
          const idxB = (idxA + 1) % paletteLen;
          const rawT = palettePhaseRef.current - Math.floor(palettePhaseRef.current);
          const smoothT = 0.5 - 0.5 * Math.cos(rawT * Math.PI);

          const swA = HERO_FINISH_SWATCHES[idxA];
          const swB = HERO_FINISH_SWATCHES[idxB];
          _paletteColorA.set(swA.hex);
          _paletteColorB.set(swB.hex);
          _morphedWallColor.copy(_paletteColorA).lerp(_paletteColorB, smoothT);

          const { wallMaterial, corrugatedPanelMaterial } = wallMaterialsRef.current;
          wallMaterial.color.copy(_morphedWallColor);
          wallMaterial.roughness = THREE.MathUtils.lerp(swA.roughness, swB.roughness, smoothT);
          corrugatedPanelMaterial.color.copy(_morphedWallColor);
          corrugatedPanelMaterial.roughness = THREE.MathUtils.lerp(
            swA.roughness + 0.06,
            swB.roughness + 0.06,
            smoothT
          );

          const nearestIdx = rawT >= 0.5 ? idxB : idxA;
          if (nearestIdx !== lastPaletteUiIdxRef.current) {
            lastPaletteUiIdxRef.current = nearestIdx;
            setLivePaletteIndex(nearestIdx);
          }
        }
      } else {
        motionRateCurrentRef.current = THREE.MathUtils.damp(motionRateCurrentRef.current, 0, 5, delta);
      }

      if (shadowDirtyRef.current && renderer.shadowMap.enabled) {
        renderer.shadowMap.needsUpdate = true;
        shadowDirtyRef.current = false;
      }

      // Bypass EffectComposer whenever bloom is inactive for dramatic GPU fill-rate savings
      if (composer && bloomPass?.enabled && !isSoftwareGl) {
        composer.render();
      } else {
        renderer.render(scene, camera);
      }

      const keepAnimating =
        isPointerActive ||
        isCameraGlidingRef.current ||
        isSlidingHouse ||
        hasActiveDamping ||
        camTravel > 0.00025 ||
        (autoRotateRef.current && !isSoftwareGl) ||
        lightingTransitionFramesRef.current > 0;

      if (keepAnimating) {
        requestRender();
      }
    };

    requestRender();

    return () => {
      isDisposed = true;
      rafPending = false;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      intersectionObserver.disconnect();
      resizeObserver.disconnect();
      controls.removeEventListener('start', handleControlStart);
      controls.removeEventListener('end', handleControlEnd);
      controls.removeEventListener('change', handleControlChange);
      controls.dispose();
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
      if (homeModelRef.current) {
        scene.remove(homeModelRef.current.rootGroup);
        disposeObjectTree(homeModelRef.current.rootGroup);
        homeModelRef.current = null;
      }
      if (outgoingModelRef.current) {
        scene.remove(outgoingModelRef.current.rootGroup);
        disposeObjectTree(outgoingModelRef.current.rootGroup);
        outgoingModelRef.current = null;
      }
      houseSlideRef.current = null;
      wallMaterialsRef.current = null;
      pergolaLightRef.current = null;
      xrayGroupRef.current = null;
      landscapeRig.dispose();
      pergolaPbr.dispose();
      pergolaTexturesRef.current = null;
      skyDome.geometry.dispose();
      skyDome.material.dispose();
      disposeObjectTree(siteGroup);
      particleGeo.dispose();
      particleMat.dispose();
      if (bloomPass) bloomPass.dispose();
      if (outputPass) outputPass.dispose();
      if (composer) composer.dispose();
      if (msaaTarget) msaaTarget.dispose();
      envTarget.dispose();
      renderer.dispose();
      sceneRef.current = null;
      cameraRef.current = null;
      rendererRef.current = null;
      controlsRef.current = null;
    };
  }, []);

  // Rebuild interactive architectural 3D home whenever model, wall finish, or lighting changes
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;

    const nextModelId = String(modelState.modelId || '');
    const isModelSwitch =
      prevBuiltModelIdRef.current !== null &&
      prevBuiltModelIdRef.current !== nextModelId &&
      Boolean(homeModelRef.current);

    if (!isModelSwitch && homeModelRef.current) {
      scene.remove(homeModelRef.current.rootGroup);
      disposeObjectTree(homeModelRef.current.rootGroup);
      homeModelRef.current = null;
      wallMaterialsRef.current = null;
      xrayGroupRef.current = null;
    }

    const activeOptions = config
      ? {
          wallOpt:
            (config.wallOptions || []).find((o: any) => o.id === modelState.wallCladding) ||
            config.wallOptions?.[0],
          interiorWallOpt: (config.interiorWallOptions || [])[0],
          glassOpt:
            (config.glazingOptions || []).find((o: any) => o.id === modelState.glazing) ||
            config.glazingOptions?.[0],
          lightOpt:
            (config.lightingOptions || []).find((o: any) => o.id === modelState.lightingPackage) ||
            config.lightingOptions?.[0],
          floorOpt:
            (config.flooringOptions || []).find((o: any) => o.id === modelState.flooring) ||
            config.flooringOptions?.[0],
          cabOpt:
            (config.cabinetryOptions || []).find((o: any) => o.id === modelState.cabinetry) ||
            config.cabinetryOptions?.[0],
        }
      : null;

    const materials = createMaterialLibrary(modelState, lightingMode, activeOptions);
    wallMaterialsRef.current = {
      wallMaterial: materials.wallMaterial,
      corrugatedPanelMaterial: materials.corrugatedPanelMaterial,
    };
    if (autoPaletteCycleRef.current) {
      materials.wallMaterial.color.copy(_morphedWallColor);
      materials.corrugatedPanelMaterial.color.copy(_morphedWallColor);
    }

    const modelSpec =
      (config?.models || []).find((m: any) => m.id === modelState.modelId) ||
      BASE_MODELS.find((m) => m.id === modelState.modelId) ||
      BASE_MODELS[1];

    const built = buildHomeModel(modelState, materials, lightingMode, modelSpec);

    // Disable expensive full-scene dual-pass transmission while retaining crisp reflective float glass
    const glassMat = materials.glassMaterial;
    if (glassMat) {
      glassMat.transmission = 0;
      glassMat.thickness = 0;
      glassMat.transparent = true;
      glassMat.roughness = 0.04;
      glassMat.metalness = 0.08;
      glassMat.clearcoat = 0.9;
      glassMat.clearcoatRoughness = 0.03;
      glassMat.reflectivity = 0.96;
      glassMat.envMapIntensity = 1.9;
      glassMat.opacity = 0.38;
      glassMat.needsUpdate = true;
    }
    materials.wallMaterial.clearcoat = Math.max(materials.wallMaterial.clearcoat || 0, 0.26);
    materials.wallMaterial.clearcoatRoughness = 0.32;
    materials.wallMaterial.envMapIntensity = 1.15;
    materials.metalTrimMaterial.envMapIntensity = 1.45;
    materials.q235SteelMaterial.envMapIntensity = 1.4;
    if (materials.darkDoorFrameMaterial) {
      materials.darkDoorFrameMaterial.envMapIntensity = 1.35;
      materials.darkDoorFrameMaterial.roughness = 0.28;
    }

    // Apply Thermo-Teak WPC Wood-Grain & Outdoor Linen Weave Textures to Pergola Deck & Furniture
    const pbr = pergolaTexturesRef.current;
    if (pbr) {
      materials.woodDeckMaterial.map = pbr.deckMap;
      materials.woodDeckMaterial.bumpMap = pbr.deckBumpMap;
      materials.woodDeckMaterial.bumpScale = 0.012;
      materials.woodDeckMaterial.color.set('#ffffff');
      materials.woodDeckMaterial.roughness = 0.58;
      materials.woodDeckMaterial.metalness = 0.06;
      materials.woodDeckMaterial.envMapIntensity = 0.85;
      materials.woodDeckMaterial.needsUpdate = true;

      materials.furnitureFabricMaterial.map = pbr.fabricMap;
      materials.furnitureFabricMaterial.bumpMap = pbr.fabricBumpMap;
      materials.furnitureFabricMaterial.bumpScale = 0.008;
      materials.furnitureFabricMaterial.color.set('#e2e8f0');
      materials.furnitureFabricMaterial.roughness = 0.86;
      materials.furnitureFabricMaterial.needsUpdate = true;
    }

    // Add Structural Anchor Collars, X-Axis Gusset Bracing, Motorized Actuator & Soffit Downlight to Pergola
    const pergolaEnhancement = enhancePergolaStructureAndRealism(
      built.pergolaGroup,
      lightingMode,
      isSoftwareGlRef.current
    );
    pergolaLightRef.current = pergolaEnhancement.soffitLight;

    // Ground & center resting footprint dead-flush onto travertine top (y = 0.040) around (0, 1.85)
    built.rootGroup.position.set(0, 0, 0);
    built.rootGroup.updateMatrixWorld(true);
    _modelAlignBox.setFromObject(built.rootGroup);
    const restOffsetX = -(_modelAlignBox.min.x + _modelAlignBox.max.x) * 0.5;
    const restOffsetZ = 1.85 - (_modelAlignBox.min.z + _modelAlignBox.max.z) * 0.5;
    const restOffsetY = 0.04 - _modelAlignBox.min.y;
    built.rootGroup.position.set(restOffsetX, restOffsetY, restOffsetZ);

    // Apply interactive cutaway / roof-lift offsets after measuring base architectural footprint
    built.roofGroup.position.y = roofLiftCurrentRef.current;
    built.frontWallGroup.position.z = wallCutawayCurrentRef.current;
    built.frontWallGroup.visible = wallCutawayCurrentRef.current < 1.75;

    // Dynamically align flanking architectural planters and soft contact shadow to the active model size
    const worldMinX = _modelAlignBox.min.x + restOffsetX;
    const worldMaxX = _modelAlignBox.max.x + restOffsetX;
    const worldMinZ = _modelAlignBox.min.z + restOffsetZ;
    const worldMaxZ = _modelAlignBox.max.z + restOffsetZ;
    const halfSpanX = (worldMaxX - worldMinX) * 0.5;
    const spanZ = worldMaxZ - worldMinZ;
    const planterX = THREE.MathUtils.clamp(Math.max(4.4, halfSpanX + 0.95), 4.4, 7.15);
    const planterZ = THREE.MathUtils.clamp(worldMaxZ - 1.35, 2.2, 7.4);
    const nextRestPos = new THREE.Vector3(restOffsetX, restOffsetY, restOffsetZ);
    const nextShadowCenter = new THREE.Vector3(
      (worldMinX + worldMaxX) * 0.5,
      0.0408,
      (worldMinZ + worldMaxZ) * 0.5
    );
    const nextShadowScale = new THREE.Vector2(
      (halfSpanX * 2 + 1.4) / 12.2,
      (spanZ + 1.4) / 12.6
    );

    // Let real directional sunlight stream through window glass onto interior floors while opaque walls & pergola louvers cast crisp shadows
    built.rootGroup.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      const m = mesh.material;
      const isTransparentGlass =
        !Array.isArray(m) && (m === glassMat || (m && m.transparent && m.opacity < 0.88));
      if (isTransparentGlass) {
        mesh.castShadow = false;
      } else {
        mesh.castShadow = !isSoftwareGlRef.current;
        mesh.receiveShadow = true;
      }
    });

    // Ensure warm interior ArchViz illumination is subtly lit even in daylight (classic interior-exterior contrast)
    const minInteriorBoost =
      lightingMode === 'night-ambient' ? 3.8 : lightingMode === 'golden-hour' ? 2.4 : 1.15;
    built.interiorLights.forEach((pt) => {
      if (pt.intensity < minInteriorBoost) {
        pt.intensity = minInteriorBoost;
      }
      pt.color.set('#ffe4b5');
    });

    if (isModelSwitch && homeModelRef.current) {
      // Promote existing visible house to outgoing and slide seamlessly from screen-right to screen-left
      if (outgoingModelRef.current) {
        scene.remove(outgoingModelRef.current.rootGroup);
        disposeObjectTree(outgoingModelRef.current.rootGroup);
        outgoingModelRef.current = null;
      }
      const previousHome = homeModelRef.current;
      outgoingModelRef.current = previousHome;
      xrayGroupRef.current = null;

      // Screen-right unit vector on XZ ground plane based on active camera azimuth
      const slideDir = new THREE.Vector3(Math.SQRT1_2, 0, -Math.SQRT1_2);
      const cam = cameraRef.current;
      const ctrl = controlsRef.current;
      if (cam && ctrl) {
        const fx = ctrl.target.x - cam.position.x;
        const fz = ctrl.target.z - cam.position.z;
        const fLen = Math.hypot(fx, fz);
        if (fLen > 1e-4) {
          slideDir.set(-fz / fLen, 0, fx / fLen);
        }
      }

      previousHome.rootGroup.updateMatrixWorld(true);
      _outgoingAlignBox.setFromObject(previousHome.rootGroup);
      _outgoingAlignBox.getSize(_outgoingSizeVec);
      const oldProjSpan =
        _outgoingSizeVec.x * Math.abs(slideDir.x) + _outgoingSizeVec.z * Math.abs(slideDir.z);
      const newProjSpan =
        (worldMaxX - worldMinX) * Math.abs(slideDir.x) + spanZ * Math.abs(slideDir.z);

      const mountEl = canvasMountRef.current;
      const viewAspect =
        mountEl && mountEl.clientHeight > 0 ? mountEl.clientWidth / mountEl.clientHeight : 1.75;
      const currentCamDist = cam && ctrl ? cam.position.distanceTo(ctrl.target) : 16.5;
      const plannedCamDist = targetCamPosRef.current.distanceTo(targetLookAtRef.current);
      const effectiveCamDist = Math.max(currentCamDist, plannedCamDist, 12);
      const viewHalfSpan =
        effectiveCamDist *
        Math.tan(THREE.MathUtils.degToRad((cam?.fov || 38) * 0.5)) *
        viewAspect;

      const exitDistLeft = viewHalfSpan * 1.28 + oldProjSpan * 0.58 + 1.2;
      const enterDistRight = viewHalfSpan * 0.96 + newProjSpan * 0.58 + 1.2;
      const slideDist = Math.max(
        exitDistLeft,
        enterDistRight,
        (oldProjSpan + newProjSpan) * 0.58 + 3.2
      );

      const prevMetrics = currentStageMetricsRef.current;
      const outgoingStart = previousHome.rootGroup.position.clone();
      const outgoingEnd = prevMetrics.restPos.clone().addScaledVector(slideDir, -slideDist);
      const incomingStart = nextRestPos.clone().addScaledVector(slideDir, slideDist);

      built.rootGroup.position.copy(incomingStart);

      houseSlideRef.current = {
        active: true,
        elapsed: 0,
        duration: 0.78,
        slideDir,
        outgoingStart,
        outgoingEnd,
        incomingStart,
        incomingRest: nextRestPos.clone(),
        oldPlanterX: prevMetrics.planterX,
        oldPlanterZ: prevMetrics.planterZ,
        newPlanterX: planterX,
        newPlanterZ: planterZ,
        oldShadowCenter: prevMetrics.shadowCenter.clone(),
        oldShadowScale: prevMetrics.shadowScale.clone(),
        newShadowCenter: nextShadowCenter.clone(),
        newShadowScale: nextShadowScale.clone(),
      };
    } else {
      // Preserve active slide transform if same house was rebuilt (e.g., patio/finish toggle mid-slide)
      if (houseSlideRef.current?.active) {
        const s = houseSlideRef.current;
        const rawT = THREE.MathUtils.clamp(s.elapsed / s.duration, 0, 1);
        const shaped = Math.pow(rawT, 0.85);
        const eased = shaped * shaped * (3 - 2 * shaped);
        s.incomingRest.copy(nextRestPos);
        s.newPlanterX = planterX;
        s.newPlanterZ = planterZ;
        s.newShadowCenter.copy(nextShadowCenter);
        s.newShadowScale.copy(nextShadowScale);
        built.rootGroup.position.lerpVectors(s.incomingStart, s.incomingRest, eased);
      } else {
        if (leftPlanterRef.current) {
          leftPlanterRef.current.position.set(-planterX, 0.04, planterZ);
        }
        if (rightPlanterRef.current) {
          rightPlanterRef.current.position.set(planterX, 0.04, planterZ);
        }
        if (contactShadowRef.current) {
          contactShadowRef.current.position.copy(nextShadowCenter);
          contactShadowRef.current.scale.set(nextShadowScale.x, nextShadowScale.y, 1);
        }
      }
    }

    currentStageMetricsRef.current = {
      restPos: nextRestPos,
      planterX,
      planterZ,
      shadowCenter: nextShadowCenter,
      shadowScale: nextShadowScale,
    };
    prevBuiltModelIdRef.current = nextModelId;

    homeModelRef.current = built;
    scene.add(built.rootGroup);
    if (wireframeOverlayRef.current) {
      const grp = ensureXrayOverlayBuilt();
      if (grp) grp.visible = true;
    }
    shadowDirtyRef.current = true;
    requestRenderRef.current();
  }, [modelState, lightingMode, config, ensureXrayOverlayBuilt]);

  const isDarkAtmosphere = lightingMode === 'night-ambient';

  const activeShowcaseWallId = autoPaletteCycle
    ? HERO_FINISH_SWATCHES[livePaletteIndex]?.id || selectedWallId
    : selectedWallId;

  const configuratorLink = `/configurator?model=${encodeURIComponent(
    activeModel?.id || 'expandable-20ft'
  )}&wall=${encodeURIComponent(activeShowcaseWallId)}${isPatioActiveInScene ? '&patio=1' : ''}${isPergolaActiveInScene ? '&deck=1' : ''}`;

  return (
    <div
      ref={containerRef}
      className={`relative w-full flex flex-col lg:grid lg:grid-cols-1 lg:grid-rows-[590px_auto] xl:grid-rows-[620px_auto] overflow-hidden select-none ${
        isDarkAtmosphere ? 'bg-slate-950' : 'bg-[#d8e8f7]'
      }`}
    >
      {/* Dedicated Empty WebGL Mount Container (100% Unobstructed Canvas Stage) */}
      <div
        ref={canvasMountRef}
        className={`order-3 relative w-full h-[380px] sm:h-[460px] lg:order-none lg:row-start-1 lg:col-start-1 lg:h-full z-0 ${
          dragMode === 'pan' ? 'cursor-move' : 'cursor-grab active:cursor-grabbing'
        }`}
        aria-label="Interactive 3D Modular Home WebGL Stage"
      />

      {/* Fallback Backdrop if WebGL Unavailable */}
      {webglStatus !== 'ready' && (
        <div className="order-3 relative w-full h-[380px] sm:h-[460px] lg:order-none lg:row-start-1 lg:col-start-1 lg:h-full z-10 flex flex-col items-center justify-center bg-slate-900 text-white p-6 text-center">
          <img
            src="https://res.cloudinary.com/ddaxljfgp/image/upload/v1791198071/10apples_expandable_model_b7lmst.png"
            alt="10Apples Modular Architecture Showcase"
            className="max-h-72 object-contain mb-4 opacity-90"
            referrerPolicy="no-referrer"
          />
          <p className="text-sm font-semibold text-slate-200 max-w-md">
            Interactive 3D viewport is paused. Use the customizer studio below or refresh to restore WebGL acceleration.
          </p>
          <Link
            to={configuratorLink}
            className="mt-4 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold"
          >
            <span>Open 3D Configurator</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      )}

      {/* Subtle Left-Anchored Scrim for Desktop Editorial Readability Without Veiling Sky or Trees */}
      <div
        className={`hidden lg:block lg:row-start-1 lg:col-start-1 lg:self-start lg:justify-self-start pointer-events-none w-[32rem] h-64 z-10 ${
          isDarkAtmosphere
            ? 'bg-gradient-to-br from-slate-950/60 via-slate-950/20 to-transparent'
            : 'bg-gradient-to-br from-white/60 via-white/18 to-transparent'
        }`}
      />

      {/* Editorial Header & Finish Quick-Swatches */}
      <div className="order-1 relative px-4 pt-5 pb-3 z-20 lg:order-none lg:row-start-1 lg:col-start-1 lg:self-start lg:justify-self-start lg:pt-7 lg:pl-8 lg:pr-0 lg:pb-0 lg:max-w-[400px] pointer-events-none">
        <div className="pointer-events-auto space-y-2 sm:space-y-2.5">
          <div
            className={`text-xs font-semibold tracking-wide ${
              isDarkAtmosphere ? 'text-orange-300' : 'text-orange-700'
            }`}
          >
            10Apples Modular Architecture · Interactive 3D Showcase
          </div>

          <h1
            className={`text-2xl sm:text-3xl lg:text-[40px] font-black tracking-tight leading-[1.08] text-balance ${
              isDarkAtmosphere ? 'text-white' : 'text-gray-950'
            }`}
          >
            A Home That Fits Your Life.{' '}
            <span className={isDarkAtmosphere ? 'text-orange-400' : 'text-orange-600'}>
              And Your Future.
            </span>
          </h1>

          <p
            className={`text-xs sm:text-sm leading-relaxed max-w-md lg:max-w-sm ${
              isDarkAtmosphere ? 'text-slate-300' : 'text-gray-700'
            }`}
          >
            Drag to rotate 360°, right-drag or toggle Move to reposition the house, lift the roof, or launch the studio.
          </p>

          <div className="flex flex-wrap items-center gap-2 pt-0.5 sm:pt-1">
            <Link
              to={configuratorLink}
              className="inline-flex items-center gap-2 px-4 sm:px-5 py-2 sm:py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs sm:text-sm font-bold shadow-lg transition-transform active:scale-95 whitespace-nowrap shrink-0"
            >
              <span>
                Customize ·{' '}
                {formatCurrency(liveHeroPrice, config.currency, {
                  ratesMap: config.exchangeRates,
                })}
              </span>
              <ArrowRight className="w-4 h-4" />
            </Link>

            <button
              type="button"
              onClick={() =>
                onJumpToSection
                  ? onJumpToSection('engineering', { modelId: activeModel?.id as HomeModelId })
                  : document.getElementById('engineering')?.scrollIntoView({ behavior: 'smooth' })
              }
              className={`inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-xl text-xs font-bold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isDarkAtmosphere
                  ? 'bg-slate-900/90 border-slate-700 text-white hover:bg-slate-800'
                  : 'bg-white/92 border-gray-200 text-gray-900 hover:bg-white shadow-xs'
              }`}
            >
              <span>Inspect Structure</span>
              <ArrowDown className="w-3.5 h-3.5 text-orange-500" />
            </button>
          </div>

          <div
            className="flex items-center gap-2.5 sm:gap-3 pt-1"
            role="group"
            aria-label="Exterior wall color palette"
          >
            {HERO_QUICK_PALETTE_SWATCHES.map((swatch) => {
              const isActive = activeShowcaseWallId === swatch.id;
              return (
                <button
                  key={swatch.id}
                  type="button"
                  onClick={() => handleSelectHeroFinish(swatch.id)}
                  title={swatch.name}
                  aria-label={`Change house finish to ${swatch.name}`}
                  aria-pressed={isActive}
                  className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full border-2 transition-all cursor-pointer shrink-0 shadow-md ${
                    isActive
                      ? `ring-2 ring-orange-500 ring-offset-2 scale-110 ${
                          isDarkAtmosphere
                            ? 'ring-offset-slate-950 border-white'
                            : 'ring-offset-white/90 border-white'
                        }`
                      : isDarkAtmosphere
                      ? 'border-white/55 hover:border-white hover:scale-105'
                      : 'border-white/90 hover:border-white hover:scale-105'
                  }`}
                  style={{ backgroundColor: swatch.hex }}
                />
              );
            })}
          </div>
        </div>
      </div>

      {/* Viewport Manipulation Toolbar (Sits Above Canvas on Compact Screens, Top-Right Sky on Desktop) */}
      <div className="order-2 relative px-4 pb-3 z-20 flex flex-col items-start lg:order-none lg:row-start-1 lg:col-start-1 lg:self-start lg:justify-self-end lg:items-end lg:pt-7 lg:pr-8 lg:pl-0 lg:pb-0 pointer-events-none">
        <div
          className={`pointer-events-auto flex flex-wrap items-center justify-start lg:justify-end gap-1 p-1 rounded-xl border shadow-sm max-w-full ${
            isDarkAtmosphere
              ? 'bg-slate-900/95 border-slate-700 text-slate-200'
              : 'bg-white/95 border-gray-200 text-gray-800'
          }`}
        >
          <button
            type="button"
            onClick={() => setDragMode('rotate')}
            title="Left-drag rotates 360° (right-drag moves)"
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
              dragMode === 'rotate'
                ? 'bg-orange-600 text-white'
                : isDarkAtmosphere
                ? 'hover:bg-slate-800 text-slate-300'
                : 'hover:bg-gray-100 text-gray-700'
            }`}
          >
            <RotateCw className="w-3.5 h-3.5" />
            <span>Rotate</span>
          </button>
          <button
            type="button"
            onClick={() => setDragMode('pan')}
            title="Drag anywhere to move/reposition the house"
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
              dragMode === 'pan'
                ? 'bg-orange-600 text-white'
                : isDarkAtmosphere
                ? 'hover:bg-slate-800 text-slate-300'
                : 'hover:bg-gray-100 text-gray-700'
            }`}
          >
            <Move className="w-3.5 h-3.5" />
            <span>Move</span>
          </button>
          <span className={`hidden sm:inline-block w-px h-4 mx-0.5 ${isDarkAtmosphere ? 'bg-slate-700' : 'bg-gray-200'}`} />
          <button
            type="button"
            onClick={() => handleStepZoom(0.84)}
            title="Zoom In"
            aria-label="Zoom In"
            className="p-2 rounded-lg hover:bg-orange-500/15 hover:text-orange-600 transition-colors cursor-pointer"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => handleStepZoom(1.18)}
            title="Zoom Out"
            aria-label="Zoom Out"
            className="p-2 rounded-lg hover:bg-orange-500/15 hover:text-orange-600 transition-colors cursor-pointer"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => applyCameraPreset('showcase', { autoLiftRoof: false })}
            title="Center & Reset Camera"
            aria-label="Center and Reset Camera"
            className="p-2 rounded-lg hover:bg-orange-500/15 hover:text-orange-600 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setWheelZoomEnabled((z) => !z)}
            title={wheelZoomEnabled ? 'Disable mouse-wheel zoom' : 'Enable mouse-wheel zoom'}
            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
              wheelZoomEnabled
                ? 'bg-orange-600 text-white'
                : isDarkAtmosphere
                ? 'hover:bg-slate-800 text-slate-300'
                : 'hover:bg-gray-100 text-gray-700'
            }`}
          >
            {wheelZoomEnabled ? 'Wheel Zoom On' : 'Scroll Safe'}
          </button>
        </div>
      </div>

      {/* Dedicated Studio Control Bar Below Canvas (Zero House Overlap) */}
      <div
        className={`order-4 relative z-30 flex flex-col items-center w-full px-3 sm:px-6 py-2.5 sm:py-3 border-t lg:order-none lg:row-start-2 lg:col-start-1 ${
          isDarkAtmosphere
            ? 'bg-slate-950/95 border-slate-800'
            : 'bg-slate-50/95 border-gray-200'
        }`}
      >
        {/* Collapse / Expand Toggle Handle */}
        <button
          type="button"
          onClick={() => setIsDockCollapsed((c) => !c)}
          className={`inline-flex items-center gap-1.5 px-3.5 py-1 rounded-xl border text-[11px] font-bold shadow-xs transition-colors cursor-pointer whitespace-nowrap ${
            isDockCollapsed ? '' : 'mb-2'
          } ${
            isDarkAtmosphere
              ? 'bg-slate-900 border-slate-700 text-slate-200 hover:text-white'
              : 'bg-white border-gray-200 text-gray-700 hover:text-gray-950'
          }`}
        >
          {isDockCollapsed ? (
            <>
              <ChevronUp className="w-3.5 h-3.5 text-orange-600" />
              <span>Show 3D Controls</span>
            </>
          ) : (
            <>
              <ChevronDown className="w-3.5 h-3.5 text-orange-600" />
              <span>Hide Controls</span>
            </>
          )}
        </button>

        {/* Main Dock Panel */}
        <div
          className={`w-full max-w-[1160px] rounded-2xl border shadow-sm transition-all duration-200 overflow-hidden ${
            isDockCollapsed
              ? 'opacity-0 pointer-events-none max-h-0 border-transparent'
              : 'opacity-100 max-h-[520px]'
          } ${
            isDarkAtmosphere
              ? 'bg-slate-900/95 border-slate-800 text-white'
              : 'bg-white border-gray-200 text-gray-900'
          }`}
        >
          {/* Dock Header Bar: Tabs + Quick Atmosphere & Orbit Actions */}
          <div
            className={`px-3.5 py-2 border-b flex flex-wrap items-center justify-between gap-2 ${
              isDarkAtmosphere ? 'border-slate-800' : 'border-gray-200/80'
            }`}
          >
            {/* Segmented Mode Tabs */}
            <div
              className={`inline-flex items-center gap-1 p-0.5 rounded-xl ${
                isDarkAtmosphere ? 'bg-slate-900' : 'bg-gray-100'
              }`}
            >
              {[
                { id: 'models', label: 'Models', icon: Box },
                { id: 'finishes', label: 'Finishes', icon: Layers },
                { id: 'architecture', label: 'Roof & Camera', icon: Sliders },
              ].map((tab) => {
                const Icon = tab.icon;
                const active = activeDockTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveDockTab(tab.id as any)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      active
                        ? isDarkAtmosphere
                          ? 'bg-orange-600 text-white'
                          : 'bg-white text-gray-950 shadow-xs'
                        : isDarkAtmosphere
                        ? 'text-slate-400 hover:text-white'
                        : 'text-gray-600 hover:text-gray-950'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Right Quick Lighting & Orbit Controls */}
            <div className="flex items-center gap-1.5">
              <div
                className={`inline-flex items-center gap-0.5 p-0.5 rounded-xl border ${
                  isDarkAtmosphere
                    ? 'bg-slate-900 border-slate-800'
                    : 'bg-gray-50 border-gray-200'
                }`}
              >
                {[
                  { id: 'daylight' as LightingMode, label: 'Day', icon: Sun },
                  { id: 'golden-hour' as LightingMode, label: 'Sunset', icon: Sunset },
                  { id: 'night-ambient' as LightingMode, label: 'Night', icon: Moon },
                ].map((l) => {
                  const Icon = l.icon;
                  const active = lightingMode === l.id;
                  return (
                    <button
                      key={l.id}
                      type="button"
                      onClick={() => setLightingMode(l.id)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-orange-600 text-white'
                          : isDarkAtmosphere
                          ? 'text-slate-300 hover:text-white'
                          : 'text-gray-600 hover:text-gray-950'
                      }`}
                    >
                      <Icon className="w-3 h-3" />
                      <span className="hidden sm:inline">{l.label}</span>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => setAutoRotate((r) => !r)}
                title="Toggle Auto-Orbit"
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  autoRotate
                    ? 'bg-orange-600 border-orange-600 text-white'
                    : isDarkAtmosphere
                    ? 'bg-slate-900 border-slate-700 text-slate-300 hover:text-white'
                    : 'bg-white border-gray-200 text-gray-700 hover:bg-gray-50'
                }`}
              >
                <RotateCw className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Orbit</span>
              </button>
            </div>
          </div>

          {/* Dock Tab Body */}
          <div className="px-3.5 sm:px-4 py-2.5 sm:py-3">
            {activeDockTab === 'models' && (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-[repeat(auto-fit,minmax(150px,1fr))] gap-2">
                {showcaseModels.map((m: any) => {
                  const isActive = activeModel?.id === m.id;
                  const shortTitle = m.name.replace(
                    / Double-Wing Expandable| Expandable| Architectural/gi,
                    ''
                  );
                  return (
                    <button
                      key={m.id}
                      type="button"
                      title={m.name}
                      onClick={() => {
                        const nextId = m.id as HomeModelId;
                        setSelectedModelId(nextId);
                        onModelChange?.(nextId);
                      }}
                      className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-left transition-colors cursor-pointer min-w-0 ${
                        isActive
                          ? 'bg-orange-600 border-orange-600 text-white'
                          : isDarkAtmosphere
                          ? 'bg-slate-900 border-slate-800 text-slate-200 hover:border-slate-600'
                          : 'bg-gray-50 border-gray-200 text-gray-900 hover:bg-gray-100'
                      }`}
                    >
                      <div className="w-full min-w-0">
                        <div className="text-xs font-extrabold truncate">
                          {shortTitle}
                        </div>
                        <div
                          className={`text-[11px] font-mono tabular-nums truncate ${
                            isActive
                              ? 'text-orange-100'
                              : isDarkAtmosphere
                              ? 'text-slate-400'
                              : 'text-gray-500'
                          }`}
                        >
                          {m.sqft} sq ft ·{' '}
                          {formatCurrency(
                            config?.markup
                              ? Math.round(m.basePrice * (1 + config.markup / 100))
                              : m.basePrice,
                            config.currency,
                            { ratesMap: config.exchangeRates }
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {activeDockTab === 'finishes' && (
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setAutoPaletteCycle((v) => !v)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
                      autoPaletteCycle
                        ? 'bg-orange-600 border-orange-600 text-white shadow-xs'
                        : isDarkAtmosphere
                        ? 'bg-slate-900 border-slate-700 text-slate-200 hover:border-slate-500'
                        : 'bg-gray-100 border-gray-200 text-gray-800 hover:bg-gray-200'
                    }`}
                  >
                    <RotateCw className="w-3.5 h-3.5" />
                    <span>Motion Palette</span>
                  </button>

                  {HERO_FINISH_SWATCHES.map((swatch, idx) => {
                    const active = autoPaletteCycle
                      ? livePaletteIndex === idx
                      : selectedWallId === swatch.id;
                    return (
                      <button
                        key={swatch.id}
                        type="button"
                        onClick={() => handleSelectHeroFinish(swatch.id)}
                        className={`inline-flex items-center gap-2 px-2.5 py-1.5 rounded-xl border text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                          active
                            ? isDarkAtmosphere
                              ? 'bg-slate-800 border-orange-500 text-white'
                              : 'bg-white border-orange-600 text-gray-950 shadow-xs ring-1 ring-orange-500/30'
                            : isDarkAtmosphere
                            ? 'bg-slate-900 border-slate-700 text-slate-200 hover:border-slate-500'
                            : 'bg-gray-50 border-gray-200 text-gray-800 hover:bg-gray-100'
                        }`}
                      >
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-black/20 shrink-0"
                          style={{ backgroundColor: swatch.hex }}
                        />
                        <span>{swatch.name}</span>
                      </button>
                    );
                  })}
                </div>
                <span
                  className={`text-[11px] font-medium ${
                    isDarkAtmosphere ? 'text-slate-400' : 'text-gray-500'
                  }`}
                >
                  {autoPaletteCycle
                    ? `Live Palette Sync · ${HERO_FINISH_SWATCHES[livePaletteIndex]?.name}`
                    : 'Locked Cladding Finish'}
                </span>
              </div>
            )}

            {activeDockTab === 'architecture' && (
              <div className="flex flex-wrap items-center justify-between gap-3">
                {/* Roof Lift Cutaway Slider */}
                <div className="flex items-center gap-2.5 min-w-[180px] flex-1">
                  <span className="text-xs font-bold whitespace-nowrap">
                    Lift Roof ({roofLiftPercent}%)
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={roofLiftPercent}
                    onChange={(e) => setRoofLiftPercent(Number(e.target.value))}
                    aria-label="Lift roof to inspect interior"
                    className="w-full accent-orange-600 cursor-pointer"
                  />
                </div>

                {/* Patio Deck, Pergola, Front Cutaway & Structural X-Ray Toggles */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setShowPatio((p) => !p)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                      showPatio
                        ? 'bg-orange-600 border-orange-600 text-white'
                        : isDarkAtmosphere
                        ? 'bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800'
                        : 'bg-gray-50 border-gray-200 text-gray-800 hover:bg-gray-100'
                    }`}
                  >
                    <Layers className="w-3.5 h-3.5" />
                    <span>Patio Deck</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowPergola((p) => !p)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                      showPergola
                        ? 'bg-orange-600 border-orange-600 text-white'
                        : isDarkAtmosphere
                        ? 'bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800'
                        : 'bg-gray-50 border-gray-200 text-gray-800 hover:bg-gray-100'
                    }`}
                  >
                    <Layers className="w-3.5 h-3.5" />
                    <span>Pergola</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setFrontCutawayOpen((v) => !v)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                      frontCutawayOpen
                        ? 'bg-orange-600 border-orange-600 text-white'
                        : isDarkAtmosphere
                        ? 'bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800'
                        : 'bg-gray-50 border-gray-200 text-gray-800 hover:bg-gray-100'
                    }`}
                  >
                    <PanelTopOpen className="w-3.5 h-3.5" />
                    <span>{frontCutawayOpen ? 'Close Wall' : 'Open Wall'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setWireframeOverlay((w) => !w)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                      wireframeOverlay
                        ? 'bg-orange-600 border-orange-600 text-white'
                        : isDarkAtmosphere
                        ? 'bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800'
                        : 'bg-gray-50 border-gray-200 text-gray-800 hover:bg-gray-100'
                    }`}
                  >
                    <Grid3x3 className="w-3.5 h-3.5" />
                    <span>X-Ray</span>
                  </button>

                  {isExpandableModel && (
                    <button
                      type="button"
                      onClick={() => setIsFoldedMode((f) => !f)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                        isFoldedMode
                          ? 'bg-orange-600 border-orange-600 text-white'
                          : isDarkAtmosphere
                          ? 'bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800'
                          : 'bg-gray-50 border-gray-200 text-gray-800 hover:bg-gray-100'
                      }`}
                    >
                      {isFoldedMode ? (
                        <>
                          <Maximize2 className="w-3.5 h-3.5" />
                          <span>Expand</span>
                        </>
                      ) : (
                        <>
                          <Minimize2 className="w-3.5 h-3.5" />
                          <span>Fold</span>
                        </>
                      )}
                    </button>
                  )}
                </div>

                {/* Camera Angles */}
                <div className="flex flex-wrap items-center gap-1">
                  {[
                    { id: 'showcase' as HeroCameraPreset, label: '3/4 View', icon: Compass },
                    { id: 'front' as HeroCameraPreset, label: 'Front', icon: Eye },
                    { id: 'interior' as HeroCameraPreset, label: 'Interior', icon: Layers },
                    { id: 'aerial' as HeroCameraPreset, label: 'Aerial', icon: Box },
                  ].map((cam) => {
                    const Icon = cam.icon;
                    const active = cameraPreset === cam.id;
                    return (
                      <button
                        key={cam.id}
                        type="button"
                        onClick={() => applyCameraPreset(cam.id, { autoLiftRoof: true })}
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                          active
                            ? 'bg-orange-600 border-orange-600 text-white'
                            : isDarkAtmosphere
                            ? 'bg-slate-900 border-slate-700 text-slate-300 hover:text-white'
                            : 'bg-gray-50 border-gray-200 text-gray-700 hover:bg-gray-100'
                        }`}
                      >
                        <Icon className="w-3 h-3" />
                        <span>{cam.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
