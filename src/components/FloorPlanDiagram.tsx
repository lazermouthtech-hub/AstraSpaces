import React, { useState } from 'react';
import { ContainerWindowSize, ContainerWindowsConfig, FloorPlanId } from '../types';
import { CONTAINER_WINDOW_SIZE_OPTIONS, resolveContainerWindowsConfig } from '../data/options';

export interface FloorPlanDiagramProps {
  planId?: FloorPlanId | string;
  modelId?: string;
  hasWardrobe?: boolean;
  hasTvConsole?: boolean;
  hasHvacMiniSplit?: boolean;
  hasKitchenette?: boolean;
  hasBathPod?: boolean;
  hasLivingSofa?: boolean;
  hasRelaxationChair?: boolean;
  containerWindows?: ContainerWindowsConfig;
  className?: string;
  showLabels?: boolean;
  modelName?: string;
  dimensions?: string;
  is40ft?: boolean;
  is30ft?: boolean;
  layoutVariant20ft?: 'split' | 'side-by-side';
  onLayoutVariant20ftChange?: (variant: 'split' | 'side-by-side') => void;
}

export function FloorPlanDiagram({
  planId = '2-bed-1-bath',
  modelId = 'expandable-20ft',
  hasWardrobe = false,
  hasTvConsole = false,
  hasHvacMiniSplit = false,
  hasKitchenette = true,
  hasBathPod = true,
  hasLivingSofa = false,
  hasRelaxationChair = false,
  containerWindows,
  className = 'w-full h-44',
  showLabels = false,
  modelName,
  dimensions,
  is40ft: propIs40ft,
  is30ft: propIs30ft,
  layoutVariant20ft: propVariant20ft,
  onLayoutVariant20ftChange,
}: FloorPlanDiagramProps) {
  // Architectural color palette
  const wallStroke = '#334155';
  const interiorWallStroke = '#475569';
  const floorFill = '#fdfbf7';
  const bedWood = '#1e293b';
  const bedLinen = '#ffffff';
  const duvetFill = '#475569';
  const bathFloor = '#cbd5e1';
  const fixtureFill = '#f8fafc';
  const sofaFill = '#94a3b8';
  const woodTable = '#334155';

  const mId = (modelId || '').toLowerCase();
  const mName = (modelName || '').toLowerCase();

  // Model Category Resolution
  const isAppleCabin =
    mId.includes('apple-cabin') ||
    mId === 'studio' ||
    mId === 'one-bedroom' ||
    mId === 'two-bedroom' ||
    mName.includes('apple cabin');

  const isSpaceCapsule =
    mId.includes('space-capsule') ||
    mId.includes('capsule') ||
    mName.includes('space capsule');

  const isFolding =
    mId.includes('folding') ||
    mId.includes('fast-assembly') ||
    mName.includes('folding');

  const isShippingContainer =
    mId.includes('shipping-container') ||
    mName.includes('shipping container') ||
    String(planId || '').startsWith('container-');

  const isExpandable = !isAppleCabin && !isSpaceCapsule && !isFolding && !isShippingContainer;

  const isContainer40ft =
    isShippingContainer && (Boolean(propIs40ft) || mId.includes('40ft') || mName.includes('40ft'));

  const is40ft =
    isExpandable &&
    (Boolean(propIs40ft) || mId.includes('40ft') || mName.includes('40ft'));
  const is30ft =
    isExpandable &&
    !is40ft &&
    (Boolean(propIs30ft) || mId.includes('30ft') || mName.includes('30ft'));
  const is10ft = isExpandable && (mId.includes('10ft') || mName.includes('10ft'));
  const is20ft = isExpandable && !is30ft && !is40ft && !is10ft;

  // Normalized active planId
  const activePlanId: FloorPlanId = (planId ||
    (isShippingContainer ? 'container-base-shell' : '2-bed-1-bath')) as FloorPlanId;

  // Dimension string
  const dimStr =
    dimensions ||
    (isShippingContainer
      ? isContainer40ft
        ? '12,192mm × 2,438mm (40.0′ × 8.0′)'
        : '6,058mm × 2,438mm (20.0′ × 8.0′)'
      : is40ft
      ? '11,800mm × 6,400mm (38.7′ × 21.0′)'
      : is30ft
      ? '9,000mm × 6,400mm (29.5′ × 21.0′)'
      : is10ft
      ? '3,100mm × 5,900mm (10.2′ × 19.4′)'
      : isAppleCabin
      ? (mId.includes('40ft') || mId.includes('ac04') || mId === 'two-bedroom'
          ? '11,800mm × 3,500mm (38.7′ × 11.5′)'
          : '5,800mm × 2,200mm (19.0′ × 7.2′)')
      : isSpaceCapsule
      ? '8,500mm × 3,300mm (27.9′ × 10.8′)'
      : '6,400mm × 5,900mm (21.0′ × 19.4′)');

  // Common Bed Component
  const renderBed = (x: number, y: number, w = 32, h = 40, label = '') => {
    return (
      <g transform={`translate(${x}, ${y})`}>
        <rect x="0" y="0" width={w} height="4" rx="1" fill={bedWood} />
        <rect x="1" y="4" width={w - 2} height={h - 4} rx="2" fill="#e2e8f0" stroke="#cbd5e1" strokeWidth="1" />
        <rect x="3" y="6" width={(w - 8) / 2} height="8" rx="2" fill={bedLinen} stroke="#cbd5e1" strokeWidth="0.8" />
        <rect x={5 + (w - 8) / 2} y="6" width={(w - 8) / 2} height="8" rx="2" fill={bedLinen} stroke="#cbd5e1" strokeWidth="0.8" />
        <rect x="2" y="17" width={w - 4} height={h - 19} rx="1.5" fill={duvetFill} opacity="0.85" />
        <rect x="-8" y="2" width="6" height="8" rx="1" fill={bedWood} />
        <circle cx="-5" cy="6" r="1.5" fill="#ffffff" />
        <rect x={w + 2} y="2" width="6" height="8" rx="1" fill={bedWood} />
        <circle cx={w + 5} cy="6" r="1.5" fill="#ffffff" />
        {label && (
          <text x={w / 2} y={h - 8} textAnchor="middle" fontSize="4.5" fontWeight="bold" fill="#ffffff">
            {label}
          </text>
        )}
      </g>
    );
  };

  // Kitchen counter with sink & stove (Single L-Shaped Kitchenette with strict window clearance)
  const renderKitchen = (x: number, y: number, w: number, h: number, horizontal = true, isL = (x === 18 && y === 16)) => {
    if (isL) {
      const returnL = 16;
      const returnW = 14;
      return (
        <g transform={`translate(${x}, ${y})`}>
          {/* Single Unified L-Shaped Counter Base */}
          <path
            d={`M 0 0 L ${w} 0 L ${w} ${h} L ${returnW} ${h} L ${returnW} ${h + returnL} L 0 ${h + returnL} Z`}
            fill="#334155"
            stroke="#1e293b"
            strokeWidth="1"
          />
          {/* Undermount Double Sink positioned directly under Rear Exterior Window */}
          <rect x={w / 2 - 10} y="3" width="16" height={h - 6} rx="2" fill="#94a3b8" />
          <circle cx={w / 2 - 2} cy={h / 2} r="2" fill="#e2e8f0" />
          {/* 2-Burner Ceramic Induction Cooktop on L-Return Arm */}
          <circle cx={returnW / 2} cy={h + 5} r="3.5" fill="#0f172a" stroke="#f97316" strokeWidth="1" />
          <circle cx={returnW / 2} cy={h + 12} r="3.5" fill="#0f172a" stroke="#f97316" strokeWidth="1" />
        </g>
      );
    }
    return (
      <g transform={`translate(${x}, ${y})`}>
        <rect x="0" y="0" width={w} height={h} rx="1.5" fill="#334155" stroke="#1e293b" strokeWidth="1" />
        {horizontal ? (
          <>
            <rect x="4" y="3" width="14" height={h - 6} rx="2" fill="#94a3b8" />
            <circle cx="11" cy={h / 2} r="2" fill="#e2e8f0" />
            <circle cx={w - 18} cy={h / 2} r="4" fill="#0f172a" stroke="#f97316" strokeWidth="1" />
            <circle cx={w - 8} cy={h / 2} r="4" fill="#0f172a" stroke="#f97316" strokeWidth="1" />
            <rect x={w + 2} y="0" width="18" height={h} rx="1" fill="#64748b" />
          </>
        ) : (
          <>
            <rect x="3" y="4" width={w - 6} height="14" rx="2" fill="#94a3b8" />
            <circle cx={w / 2} cy={11} r="2" fill="#e2e8f0" />
            <circle cx={w / 2} cy={h - 12} r="4" fill="#0f172a" stroke="#f97316" strokeWidth="1" />
          </>
        )}
      </g>
    );
  };

  // Detailed Sofa
  const renderDetailedSofa = (x: number, y: number, w: number, h: number, facing: 'east' | 'south' = 'east') => {
    if (facing === 'east') {
      return (
        <g id="detailed-sofa-east">
          <rect x={x - 1} y={y - 1} width={w + 2} height={h + 2} rx="2" fill="#1e293b" opacity="0.6" />
          <rect x={x} y={y} width={w} height={h} rx="3" fill={sofaFill} stroke="#475569" strokeWidth="1" />
          <rect x={x} y={y} width="4" height={h} rx="1" fill="#475569" />
          <rect x={x} y={y} width={w} height="4" rx="1.5" fill="#334155" />
          <rect x={x} y={y + h - 4} width={w} height="4" rx="1.5" fill="#334155" />
          <rect x={x + 4} y={y + 5} width={w - 5} height={(h - 12) / 2} rx="1.5" fill="#cbd5e1" stroke="#94a3b8" strokeWidth="0.8" />
          <rect x={x + 4} y={y + 7 + (h - 12) / 2} width={w - 5} height={(h - 12) / 2} rx="1.5" fill="#cbd5e1" stroke="#94a3b8" strokeWidth="0.8" />
          <rect x={x + 4} y={y + 6} width="5" height="7" rx="1" fill="#18181b" transform={`rotate(-15, ${x + 6}, ${y + 9})`} />
          <rect x={x + 4} y={y + h - 13} width="5" height="7" rx="1" fill="#e2e8f0" transform={`rotate(15, ${x + 6}, ${y + h - 10})`} />
          <rect x={x + 2} y={y + h - 5} width={w - 2} height="3" rx="0.5" fill="#475569" />
        </g>
      );
    }
    return (
      <g id="detailed-sofa-south">
        <rect x={x - 1} y={y - 1} width={w + 2} height={h + 2} rx="2" fill="#1e293b" opacity="0.6" />
        <rect x={x} y={y} width={w} height={h} rx="3" fill={sofaFill} stroke="#475569" strokeWidth="1" />
        <rect x={x} y={y} width={w} height="4" rx="1" fill="#475569" />
        <rect x={x} y={y} width="4" height={h} rx="1.5" fill="#334155" />
        <rect x={x + w - 4} y={y} width="4" height={h} rx="1.5" fill="#334155" />
        <rect x={x + 5} y={y + 4} width={(w - 12) / 2} height={h - 5} rx="1.5" fill="#cbd5e1" stroke="#94a3b8" strokeWidth="0.8" />
        <rect x={x + 7 + (w - 12) / 2} y={y + 4} width={(w - 12) / 2} height={h - 5} rx="1.5" fill="#cbd5e1" stroke="#94a3b8" strokeWidth="0.8" />
      </g>
    );
  };

  // Universal Architectural CAD Door Component
  // Clean, millimeter-accurate 90-degree door swing with hinge pin, door leaf, jamb stop, and swing arc
  const renderDoor = (
    hx: number,
    hy: number,
    cxOrWidth: number = 14,
    cyOrWall: number | 'h' | 'v' = 'v',
    oxOrSwing?: number | 's' | 'n' | 'w' | 'e',
    oyOrLabel?: number | string,
    sweep: 0 | 1 = 0,
    label = ''
  ) => {
    // If called with full explicit coordinates: (hx, hy, cx, cy, ox, oy, sweep, label)
    if (typeof cyOrWall === 'number' && typeof oxOrSwing === 'number' && typeof oyOrLabel === 'number') {
      const cx = cxOrWidth;
      const cy = cyOrWall;
      const ox = oxOrSwing;
      const oy = oyOrLabel;
      const r = Math.round(Math.hypot(cx - hx, cy - hy) * 10) / 10;
      const arcPath = `M ${cx} ${cy} A ${r} ${r} 0 0 ${sweep} ${ox} ${oy}`;
      const midX = (hx + ox) / 2;
      const midY = (hy + oy) / 2;

      return (
        <g className="architectural-door">
          {/* Jamb stop */}
          <circle cx={cx} cy={cy} r="0.9" fill="#475569" />
          {/* Hinge Pin */}
          <circle cx={hx} cy={hy} r="1.3" fill="#d97706" stroke="#92400e" strokeWidth="0.5" />
          {/* Solid Timber / Composite Door Leaf */}
          <line
            x1={hx}
            y1={hy}
            x2={ox}
            y2={oy}
            stroke="#9a3412"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          {/* 90° Swing Arc */}
          <path
            d={arcPath}
            fill="none"
            stroke="#94a3b8"
            strokeWidth="0.8"
            strokeDasharray="2,1.5"
          />
          {label && (
            <text
              x={midX}
              y={midY - 1.5}
              textAnchor="middle"
              fontSize="3.2"
              fontWeight="bold"
              fill="#64748b"
            >
              {label}
            </text>
          )}
        </g>
      );
    }

    // Otherwise standard directional wall-based calculation
    const width = typeof cxOrWidth === 'number' ? cxOrWidth : 14;
    const wall = (cyOrWall as 'h' | 'v') || 'v';
    const swing = (oxOrSwing as 's' | 'n' | 'w' | 'e') || 'w';
    const lbl = typeof oyOrLabel === 'string' ? oyOrLabel : label;
    const r = width;

    let cx = hx;
    let cy = hy;
    let ox = hx;
    let oy = hy;
    let sw: 0 | 1 = 0;

    if (wall === 'h') {
      if (swing === 's') {
        cx = hx + r;
        cy = hy;
        ox = hx;
        oy = hy + r;
        sw = 1;
      } else {
        cx = hx + r;
        cy = hy;
        ox = hx;
        oy = hy - r;
        sw = 0;
      }
    } else {
      if (swing === 'w') {
        // Vertical wall, opening was from hy - r to hy, swings into room to the West
        cx = hx;
        cy = hy - r;
        ox = hx - r;
        oy = hy;
        sw = 0;
      } else {
        // Vertical wall, opening was from hy - r to hy, swings into room to the East
        cx = hx;
        cy = hy - r;
        ox = hx + r;
        oy = hy;
        sw = 1;
      }
    }

    const arcPath = `M ${cx} ${cy} A ${r} ${r} 0 0 ${sw} ${ox} ${oy}`;
    return (
      <g className="architectural-door">
        <circle cx={cx} cy={cy} r="0.9" fill="#475569" />
        <circle cx={hx} cy={hy} r="1.3" fill="#d97706" stroke="#92400e" strokeWidth="0.5" />
        <line
          x1={hx}
          y1={hy}
          x2={ox}
          y2={oy}
          stroke="#9a3412"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        <path
          d={arcPath}
          fill="none"
          stroke="#94a3b8"
          strokeWidth="0.8"
          strokeDasharray="2,1.5"
        />
        {lbl && (
          <text
            x={(hx + ox) / 2}
            y={(hy + oy) / 2 - 1.5}
            textAnchor="middle"
            fontSize="3.2"
            fontWeight="bold"
            fill="#64748b"
          >
            {lbl}
          </text>
        )}
      </g>
    );
  };

  const renderSlidingPatioDoor = (x1: number, x2: number, y: number, label = 'DOUBLE SLIDING PATIO ENTRY (1880×2220mm)') => {
    const w = x2 - x1;
    const midX = (x1 + x2) / 2;
    return (
      <g id="main-entrance">
        {/* Track Line */}
        <line x1={x1} y1={y} x2={x2} y2={y} stroke="#0284c7" strokeWidth="2.5" />
        {/* Left Sash */}
        <rect x={x1 + 1} y={y - 2.8} width={w * 0.52} height={2.2} rx={0.5} fill="#bae6fd" stroke="#0284c7" strokeWidth="0.8" />
        {/* Right Sash */}
        <rect x={midX - 1} y={y - 0.4} width={w * 0.52} height={2.2} rx={0.5} fill="#bae6fd" stroke="#0284c7" strokeWidth="0.8" />
        {/* Direction indicators */}
        <text x={x1 + w * 0.25} y={y - 3.8} fontSize="2.8" fill="#0284c7" textAnchor="middle" fontWeight="bold">◀ SLIDE</text>
        <text x={x2 - w * 0.25} y={y + 5.5} fontSize="2.8" fill="#0284c7" textAnchor="middle" fontWeight="bold">SLIDE ▶</text>
        {/* Jamb Stops */}
        <rect x={x1 - 1.5} y={y - 3.5} width={3} height={7} fill="#1e293b" rx="0.5" />
        <rect x={x2 - 1.5} y={y - 3.5} width={3} height={7} fill="#1e293b" rx="0.5" />
        {showLabels && (
          <text x={midX} y={y + 9} textAnchor="middle" fontSize="3.8" fontWeight="bold" fill="#0284c7">
            {label}
          </text>
        )}
      </g>
    );
  };

  // Central Bathroom Pod for Expandable House
  const renderRestroom = () => (
    <g id="restroom-pod">
      <rect x="85" y="12" width="50" height="42" fill={bathFloor} stroke={interiorWallStroke} strokeWidth="2" rx="1" />
      {/* Shower Enclosure */}
      <rect x="87" y="14" width="21" height="22" fill="#93c5fd" opacity="0.65" stroke="#3b82f6" strokeWidth="1" />
      <circle cx="97.5" cy="25" r="3.5" fill="#1d4ed8" />
      <line x1="108" y1="14" x2="108" y2="36" stroke="#0284c7" strokeWidth="1.5" />
      {/* Toilet */}
      <rect x="112" y="14" width="12" height="5" rx="1.5" fill={fixtureFill} stroke="#94a3b8" strokeWidth="1" />
      <ellipse cx="118" cy="24" rx="5" ry="6" fill={fixtureFill} stroke="#94a3b8" strokeWidth="1" />
      {/* Vanity Sink */}
      <rect x="122" y="32" width="11" height="18" rx="1" fill="#f1f5f9" stroke="#94a3b8" strokeWidth="1" />
      <ellipse cx="127.5" cy="41" rx="3.5" ry="5.5" fill="#ffffff" stroke="#64748b" strokeWidth="1" />
      <line x1="133.5" y1="33" x2="133.5" y2="49" stroke="#38bdf8" strokeWidth="1.5" />
      {/* Restroom Door Opening at Y = 54 (X: 94 to 108) with authentic door swing */}
      <line x1="85" y1="54" x2="94" y2="54" stroke={interiorWallStroke} strokeWidth="2" />
      <line x1="108" y1="54" x2="135" y2="54" stroke={interiorWallStroke} strokeWidth="2" />
      {renderDoor(94, 54, 14, 'h', 's', showLabels ? 'BATH' : '')}
      {showLabels && (
        <text x="112" y="38" textAnchor="middle" fontSize="4.2" fontWeight="bold" fill="#1e293b">
          BATH POD
        </text>
      )}
    </g>
  );

  /* =========================================================================
     1. APPLE CABIN ARCHITECTURAL VECTOR FLOOR PLAN
     ========================================================================= */
  if (isAppleCabin) {
    const isAC04 = mId.includes('40ft') || mId.includes('ac04') || mId === 'two-bedroom';
    const isAC02 = mId.includes('ac02') || mId === 'one-bedroom';

    return (
      <div className={`relative flex items-center justify-center p-3 bg-gradient-to-b from-[#F8FAFC] to-[#F1F5F9] rounded-2xl border border-sky-200/80 shadow-inner overflow-hidden select-none ${className}`}>
        <svg viewBox="0 0 280 140" className="w-full h-full max-h-[460px] drop-shadow-sm font-sans" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <pattern id="cabin-parquet" width="8" height="8" patternUnits="userSpaceOnUse">
              <path d="M 0 4 L 8 4 M 4 0 L 4 8" fill="none" stroke="#e2e8f0" strokeWidth="0.4" />
            </pattern>
          </defs>

          {/* Dimension Header */}
          {showLabels && (
            <g id="dimension-lines">
              <line x1="20" y1="8" x2="260" y2="8" stroke="#94a3b8" strokeWidth="0.8" strokeDasharray="3,1" />
              <line x1="20" y1="5" x2="20" y2="11" stroke="#64748b" strokeWidth="1" />
              <line x1="260" y1="5" x2="260" y2="11" stroke="#64748b" strokeWidth="1" />
              <rect x="90" y="4" width="100" height="9" rx="2" fill="#ffffff" stroke="#cbd5e1" strokeWidth="0.5" />
              <text x="140" y="10.5" textAnchor="middle" fontSize="4.5" fontWeight="bold" fill="#0284c7">
                APPLE CABIN • LENGTH: {dimStr.split(' ')[0]}
              </text>
            </g>
          )}

          {/* Monolithic Capsule Shell with Rounded Aerodynamic Corners */}
          <rect x="20" y="18" width="240" height="106" rx="20" fill="#fdfbf7" stroke={wallStroke} strokeWidth="3" />
          <rect x="22" y="20" width="236" height="102" rx="18" fill="url(#cabin-parquet)" opacity="0.7" />

          {/* Front Curved Low-E Panoramic Curtain Wall (Bottom side) */}
          <path d="M 40 124 L 240 124" stroke="#0284c7" strokeWidth="3" strokeLinecap="round" />
          <text x="140" y="130" textAnchor="middle" fontSize="3.5" fontWeight="bold" fill="#0284c7">
            PANORAMIC CURVED LOW-E GLASS CURTAIN WALL
          </text>

          {/* Spa Bathroom Pod (Left side) */}
          <rect x="24" y="22" width="60" height="60" rx="3" fill={bathFloor} stroke={interiorWallStroke} strokeWidth="2" />
          <rect x="26" y="24" width="26" height="30" fill="#93c5fd" opacity="0.7" stroke="#0284c7" strokeWidth="1" />
          <circle cx="39" cy="39" r="3" fill="#1d4ed8" />
          <line x1="52" y1="24" x2="52" y2="54" stroke="#0284c7" strokeWidth="1.2" />
          <rect x="58" y="24" width="14" height="6" rx="1.5" fill={fixtureFill} stroke="#94a3b8" strokeWidth="1" />
          <ellipse cx="65" cy="36" rx="5" ry="6" fill={fixtureFill} stroke="#94a3b8" strokeWidth="1" />
          <rect x="62" y="52" width="16" height="20" rx="1.5" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1" />
          <text x="54" y="74" textAnchor="middle" fontSize="3.5" fontWeight="bold" fill="#1e293b">
            SPA BATH POD
          </text>

          {/* Center Bar Kitchenette */}
          <rect x="90" y="22" width="48" height="20" rx="2" fill="#334155" stroke="#1e293b" strokeWidth="1" />
          <rect x="94" y="25" width="14" height="14" rx="2" fill="#94a3b8" />
          <circle cx="101" cy="32" r="2.5" fill="#e2e8f0" />
          <circle cx="124" cy="32" r="3.5" fill="#0f172a" stroke="#f97316" strokeWidth="1" />
          <circle cx="132" cy="32" r="3.5" fill="#0f172a" stroke="#f97316" strokeWidth="1" />
          <text x="114" y="48" textAnchor="middle" fontSize="3.5" fontWeight="bold" fill="#475569">
            BAR KITCHENETTE
          </text>

          {/* Right: Master Capsule Bed Suite */}
          {renderBed(180, 26, 68, 56, isAC04 || isAC02 ? 'KING SUITE' : 'QUEEN CAPSULE')}
          <text x="214" y="94" textAnchor="middle" fontSize="4" fontWeight="bold" fill="#1e293b">
            {isAC04 ? 'DELUXE SLEEPING CAPSULE' : 'PANORAMIC QUEEN BED'}
          </text>

          {/* Modern Living Lounge Zone (Bottom-Center) */}
          <rect x="92" y="80" width="60" height="34" rx="3" fill="#e0e7ff" opacity="0.6" />
          {renderDetailedSofa(96, 84, 14, 28, 'east')}
          <rect x="116" y="88" width="16" height="18" rx="1.5" fill={woodTable} stroke="#451a03" strokeWidth="0.8" />
          <text x="124" y="118" textAnchor="middle" fontSize="3.5" fontWeight="bold" fill="#1e293b">
            LIVING LOUNGE
          </text>
        </svg>
      </div>
    );
  }

  /* =========================================================================
     2. SPACE CAPSULE AERODYNAMIC ARCHITECTURAL VECTOR FLOOR PLAN
     ========================================================================= */
  if (isSpaceCapsule) {
    return (
      <div className={`relative flex items-center justify-center p-3 bg-gradient-to-b from-[#0F172A] to-[#1E293B] rounded-2xl border border-sky-900 shadow-inner overflow-hidden select-none ${className}`}>
        <svg viewBox="0 0 280 140" className="w-full h-full max-h-[460px] drop-shadow-sm font-sans" xmlns="http://www.w3.org/2000/svg">
          {/* Dimension Header */}
          {showLabels && (
            <g id="capsule-dims">
              <line x1="20" y1="8" x2="260" y2="8" stroke="#38bdf8" strokeWidth="0.8" strokeDasharray="3,1" />
              <rect x="80" y="4" width="120" height="9" rx="2" fill="#0B132B" stroke="#38bdf8" strokeWidth="0.8" />
              <text x="140" y="10.5" textAnchor="middle" fontSize="4.5" fontWeight="bold" fill="#38bdf8">
                SPACE CAPSULE POD • {dimStr.split(' ')[0]}
              </text>
            </g>
          )}

          {/* Aerodynamic Capsule Hull */}
          <path
            d="
              M 35 25
              Q 20 25 20 70
              Q 20 115 35 115
              L 230 115
              Q 265 115 265 70
              Q 265 25 230 25
              Z
            "
            fill="#1E293B"
            stroke="#38bdf8"
            strokeWidth="3"
          />

          {/* 270° Panoramic Front Glass Bubble */}
          <path
            d="M 230 27 Q 262 27 262 70 Q 262 113 230 113"
            fill="none"
            stroke="#0ea5e9"
            strokeWidth="4"
          />
          <text x="246" y="73" textAnchor="middle" fontSize="3.5" fontWeight="bold" fill="#7dd3fc" transform="rotate(90, 246, 73)">
            270° OBSERVATION BUBBLE
          </text>

          {/* Rear Luxury Ensuite Bathroom */}
          <rect x="26" y="32" width="50" height="76" rx="4" fill="#0B132B" stroke="#38bdf8" strokeWidth="1.5" />
          <rect x="28" y="34" width="24" height="34" fill="#0284c7" opacity="0.4" stroke="#38bdf8" strokeWidth="1" />
          <circle cx="40" cy="51" r="3" fill="#38bdf8" />
          <ellipse cx="62" cy="50" rx="5" ry="6" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1" />
          <text x="51" y="80" textAnchor="middle" fontSize="3.5" fontWeight="bold" fill="#93c5fd">
            POD ENSUITE
          </text>

          {/* Center Smart Control Center */}
          <rect x="85" y="32" width="30" height="14" rx="2" fill="#0f172a" stroke="#38bdf8" strokeWidth="1" />
          <text x="100" y="41" textAnchor="middle" fontSize="3" fontWeight="bold" fill="#38bdf8">
            AI CONSOLE
          </text>

          {/* Panoramic Skylight Glass Roof Frame */}
          <rect x="125" y="40" width="80" height="60" rx="4" fill="#0f172a" stroke="#38bdf8" strokeWidth="1" strokeDasharray="4,2" />
          <text x="165" y="47" textAnchor="middle" fontSize="3.5" fontWeight="bold" fill="#7dd3fc">
            STAR-VIEW PANORAMIC SKYLIGHT
          </text>

          {/* King Capsule Bed inside Skylight Zone */}
          {renderBed(135, 52, 60, 44, 'SKY SUITE')}
        </svg>
      </div>
    );
  }

  /* =========================================================================
     2B. TRADITIONAL ISO HIGH-CUBE SHIPPING CONTAINER (20FT & 40FT)
     ========================================================================= */
  if (isShippingContainer) {
    const shellX = isContainer40ft ? 16 : 50;
    const shellW = isContainer40ft ? 248 : 180;
    const shellY = 34;
    const shellH = 74;
    const effectivePlanId: FloorPlanId =
      !isContainer40ft && activePlanId === 'container-2bed-split'
        ? 'container-1bed-studio'
        : activePlanId;
    const isBaseShell = effectivePlanId === 'container-base-shell';
    const isTwoBedContainer = effectivePlanId === 'container-2bed-split';
    const isOneBedLounge = effectivePlanId === 'container-1bed-lounge';
    const showBath = hasBathPod;
    const showKitchen = hasKitchenette;

    const renderContBedEast = (x: number, y: number, l: number, w: number, label: string) => (
      <g>
        <rect x={x} y={y} width={l} height={w} rx="1.8" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="0.9" />
        <rect x={x} y={y} width="3.5" height={w} rx="0.8" fill={bedWood} />
        <rect x={x + 4.5} y={y + 2.5} width="7" height={(w - 7) / 2} rx="1.2" fill={bedLinen} stroke="#cbd5e1" strokeWidth="0.6" />
        <rect x={x + 4.5} y={y + 4.5 + (w - 7) / 2} width="7" height={(w - 7) / 2} rx="1.2" fill={bedLinen} stroke="#cbd5e1" strokeWidth="0.6" />
        <rect x={x + 14} y={y + 1.5} width={l - 15.5} height={w - 3} rx="1.2" fill={duvetFill} opacity="0.85" />
        {showLabels && label && (
          <text x={x + 14 + (l - 15.5) / 2} y={y + w / 2 + 1.4} textAnchor="middle" fontSize="3.8" fontWeight="bold" fill="#ffffff">
            {label}
          </text>
        )}
      </g>
    );

    const renderContBedWest = (x: number, y: number, l: number, w: number, label: string) => (
      <g>
        <rect x={x} y={y} width={l} height={w} rx="1.8" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="0.9" />
        <rect x={x + l - 3.5} y={y} width="3.5" height={w} rx="0.8" fill={bedWood} />
        <rect x={x + l - 11.5} y={y + 2.5} width="7" height={(w - 7) / 2} rx="1.2" fill={bedLinen} stroke="#cbd5e1" strokeWidth="0.6" />
        <rect x={x + l - 11.5} y={y + 4.5 + (w - 7) / 2} width="7" height={(w - 7) / 2} rx="1.2" fill={bedLinen} stroke="#cbd5e1" strokeWidth="0.6" />
        <rect x={x + 1.5} y={y + 1.5} width={l - 15.5} height={w - 3} rx="1.2" fill={duvetFill} opacity="0.85" />
        {showLabels && label && (
          <text x={x + 1.5 + (l - 15.5) / 2} y={y + w / 2 + 1.4} textAnchor="middle" fontSize="3.8" fontWeight="bold" fill="#ffffff">
            {label}
          </text>
        )}
      </g>
    );

    const renderContBathPod = (bx: number, by: number, bw: number, bh: number) => {
      const showerW = Math.round(bw * 0.385);
      const showerH = Math.round(bh * 0.60);
      const vanityW = Math.round(bw * 0.27);
      const doorStart = bx + Math.round(bw * 0.40);
      const doorW = 16;
      const wcCx = bx + bw - 8.5;
      return (
        <g>
          <rect x={bx} y={by} width={bw} height={bh} fill={bathFloor} />
          {/* Right wall & segmented front wall with door gap */}
          <line x1={bx + bw} y1={by} x2={bx + bw} y2={by + bh} stroke={interiorWallStroke} strokeWidth="2" />
          <line x1={bx} y1={by + bh} x2={doorStart} y2={by + bh} stroke={interiorWallStroke} strokeWidth="2" />
          <line x1={doorStart + doorW} y1={by + bh} x2={bx + bw} y2={by + bh} stroke={interiorWallStroke} strokeWidth="2" />
          {/* Bath Door */}
          {renderDoor(doorStart, by + bh, doorStart + doorW, by + bh, doorStart, by + bh - doorW, 0, '')}
          {/* Left-Rear Walk-In Shower with Linear Drain & Frameless Glass Screen */}
          <rect x={bx + 1.5} y={by + 1.5} width={showerW} height={showerH} rx="1.2" fill="#e0f2fe" stroke="#0284c7" strokeWidth="0.7" />
          <rect x={bx + 3} y={by + 2.4} width={showerW - 3} height="1.8" rx="0.6" fill="#64748b" />
          <circle cx={bx + 1.5 + showerW / 2} cy={by + 2 + showerH / 2} r="1.8" fill="none" stroke="#0284c7" strokeWidth="0.7" />
          <circle cx={bx + 1.5 + showerW / 2} cy={by + 2 + showerH / 2} r="0.8" fill="#0284c7" />
          <line x1={bx + 2 + showerW} y1={by + 1.5} x2={bx + 2 + showerW} y2={by + 1.5 + showerH} stroke="#38bdf8" strokeWidth="1.2" />
          {/* Center-Rear Floating Quartz Vanity & Hollow Vessel Basin + Chrome Tap */}
          <rect x={bx + showerW + 3.5} y={by + 1.5} width={vanityW} height="10.5" rx="0.8" fill="#18181b" stroke="#334155" strokeWidth="0.6" />
          <rect x={bx + showerW + 4.8} y={by + 3.3} width={vanityW - 2.6} height="6.8" rx="2.4" fill="#ffffff" stroke="#94a3b8" strokeWidth="0.6" />
          <circle cx={bx + showerW + 3.5 + vanityW / 2} cy={by + 2.7} r="1" fill="#cbd5e1" stroke="#475569" strokeWidth="0.3" />
          {/* Right-Rear Concealed Cistern & Sculpted Oval Porcelain WC */}
          <rect x={wcCx - 4.2} y={by + 1.5} width="8.4" height="3.2" rx="0.6" fill="#e2e8f0" stroke="#64748b" strokeWidth="0.5" />
          <ellipse cx={wcCx} cy={by + 9.2} rx="4.1" ry="5.0" fill="#ffffff" stroke="#64748b" strokeWidth="0.7" />
          <ellipse cx={wcCx} cy={by + 9.5} rx="2.4" ry="3.2" fill="#f1f5f9" stroke="#cbd5e1" strokeWidth="0.4" />
          {showLabels && (
            <text x={bx + bw / 2} y={by + bh - 3} textAnchor="middle" fontSize="3.1" fontWeight="bold" fill="#1e293b">
              TOILET &amp; BATH
            </text>
          )}
        </g>
      );
    };

    const renderContLKitchen = (
      kx: number,
      ky: number,
      kw: number,
      kh: number,
      retW = 15,
      retH = 34,
      returnSide: 'left' | 'right' = 'right'
    ) => {
      const isRight = returnSide === 'right';
      const retX = isRight ? kx + kw - retW : kx;
      const rearOpenW = kw - retW;
      const sinkX = isRight ? kx + Math.max(4, rearOpenW * 0.34) : kx + retW + Math.max(3, rearOpenW * 0.25);
      const sinkW = Math.min(13, Math.max(9, rearOpenW * 0.36));
      const cookCx = retX + retW / 2;
      const cookTopY = ky + kh + 3;
      const cookH = Math.max(12, retH - kh - 5);
      const lPath = isRight
        ? `M ${kx} ${ky} H ${kx + kw} V ${ky + retH} H ${retX} V ${ky + kh} H ${kx} Z`
        : `M ${kx} ${ky} H ${kx + kw} V ${ky + kh} H ${retX + retW} V ${ky + retH} H ${kx} Z`;

      return (
        <g>
          {/* Veined Quartz L-Shaped Countertop & Waterfall Edge */}
          <path d={lPath} fill="#f8fafc" stroke="#334155" strokeWidth="1" strokeLinejoin="round" />
          {/* Dark cabinet inner reveal edge */}
          <line
            x1={kx + (isRight ? 1 : retW + 1)}
            y1={ky + kh}
            x2={isRight ? retX : kx + kw - 1}
            y2={ky + kh}
            stroke="#0f172a"
            strokeWidth="1.2"
          />
          <line
            x1={isRight ? retX : retX + retW}
            y1={ky + kh}
            x2={isRight ? retX : retX + retW}
            y2={ky + retH - 1}
            stroke="#0f172a"
            strokeWidth="1.2"
          />
          {/* Waterfall quartz tip */}
          <line x1={retX + 0.5} y1={ky + retH} x2={retX + retW - 0.5} y2={ky + retH} stroke="#64748b" strokeWidth="1.5" />

          {/* Undermount Gunmetal Workstation Sink + Prep Board + Brass Faucet */}
          <rect x={sinkX} y={ky + 3} width={sinkW} height={kh - 5.5} rx="1" fill="#334155" stroke="#94a3b8" strokeWidth="0.6" />
          <rect x={sinkX + sinkW - 3.6} y={ky + 3.4} width="3.2" height={kh - 6.3} rx="0.5" fill="#b07d4f" />
          <circle cx={sinkX + sinkW / 2 - 1} cy={ky + 2} r="1.3" fill="#d97706" />

          {/* Ceramic 2-Burner Induction Cooktop on L-Return Wing */}
          <rect x={retX + 2.5} y={cookTopY} width={retW - 5} height={cookH} rx="1.2" fill="#0f172a" stroke="#64748b" strokeWidth="0.5" />
          <circle cx={cookCx} cy={cookTopY + cookH * 0.30} r="2.6" fill="#020617" stroke="#f97316" strokeWidth="0.8" />
          <circle cx={cookCx} cy={cookTopY + cookH * 0.72} r="2.2" fill="#020617" stroke="#f97316" strokeWidth="0.8" />

          {showLabels && (
            <text
              x={isRight ? kx + rearOpenW / 2 : kx + retW + rearOpenW / 2}
              y={ky + kh + 6.5}
              textAnchor="middle"
              fontSize="2.9"
              fontWeight="bold"
              fill="#334155"
            >
              L-KITCHEN
            </text>
          )}
        </g>
      );
    };

    const renderContFrontSofa = (sx: number, sy: number, sw: number, sh: number) => (
      <g>
        <rect x={sx} y={sy} width={sw} height={sh} rx="2" fill={sofaFill} stroke="#475569" strokeWidth="0.8" />
        <rect x={sx} y={sy + sh - 3.5} width={sw} height="3.5" rx="0.8" fill="#475569" />
        <rect x={sx + 2.5} y={sy + 1.5} width={(sw - 7) / 2} height={sh - 5.5} rx="1" fill="#cbd5e1" stroke="#94a3b8" strokeWidth="0.6" />
        <rect x={sx + 4.5 + (sw - 7) / 2} y={sy + 1.5} width={(sw - 7) / 2} height={sh - 5.5} rx="1" fill="#cbd5e1" stroke="#94a3b8" strokeWidth="0.6" />
      </g>
    );

    const renderContEastSofa = (sx: number, sy: number, sw: number, sh: number) => (
      <g id="container-2bed-east-sofa">
        <rect x={sx} y={sy} width={sw} height={sh} rx="2" fill={sofaFill} stroke="#475569" strokeWidth="0.8" />
        <rect x={sx} y={sy} width="3.5" height={sh} rx="0.8" fill="#475569" />
        <rect x={sx + 4} y={sy + 2.5} width={sw - 5.5} height={(sh - 7) / 2} rx="1" fill="#cbd5e1" stroke="#94a3b8" strokeWidth="0.6" />
        <rect x={sx + 4} y={sy + 4.5 + (sh - 7) / 2} width={sw - 5.5} height={(sh - 7) / 2} rx="1" fill="#cbd5e1" stroke="#94a3b8" strokeWidth="0.6" />
        <rect x={sx + sw + 2.5} y={sy + 7} width="5" height={sh - 14} rx="1" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="0.5" />
      </g>
    );

    // 20FT partition X (aligns with 3D -0.58m / 6.06m -> 40% from left) & 40FT partitions
    const part1BedX = shellX + (isContainer40ft ? Math.round(shellW * 0.275) : Math.round(shellW * 0.40));
    const west2BedX = shellX + Math.round(shellW * 0.275);
    const east2BedX = shellX + Math.round(shellW * 0.725);
    const doorLeftStart = shellX + (isContainer40ft ? Math.round(shellW * 0.41) : Math.round(shellW * 0.43));
    const doorRightEnd = shellX + (isContainer40ft ? Math.round(shellW * 0.56) : Math.round(shellW * 0.67));

    return (
      <div className={`relative flex items-center justify-center p-3 bg-gradient-to-b from-[#FAF7F2] to-[#F2EDE4] rounded-2xl border border-amber-200/80 shadow-inner overflow-hidden select-none ${className}`}>
        <svg viewBox="0 0 280 135" className="w-full h-full max-h-[460px] drop-shadow-sm font-sans" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <pattern id="container-corrugation" width="6" height="6" patternUnits="userSpaceOnUse">
              <line x1="0" y1="0" x2="0" y2="6" stroke="#cbd5e1" strokeWidth="1" />
            </pattern>
            <pattern id="container-wood" width="10" height="6" patternUnits="userSpaceOnUse">
              <path d="M 0 3 L 10 3" fill="none" stroke="#e5d5bc" strokeWidth="0.6" />
            </pattern>
          </defs>

          {/* Outer Length Dimension */}
          {showLabels && (
            <g id="container-dimensions">
              <line x1={shellX} y1="12" x2={shellX + shellW} y2="12" stroke="#94a3b8" strokeWidth="0.8" strokeDasharray="3,1" />
              <line x1={shellX} y1="8" x2={shellX} y2="16" stroke="#64748b" strokeWidth="1" />
              <line x1={shellX + shellW} y1="8" x2={shellX + shellW} y2="16" stroke="#64748b" strokeWidth="1" />
              <rect x="82" y="6" width="116" height="11" rx="2" fill="#ffffff" stroke="#cbd5e1" strokeWidth="0.6" />
              <text x="140" y="13.5" textAnchor="middle" fontSize="4.5" fontWeight="bold" fill="#b45309">
                {isContainer40ft ? '40FT ISO HIGH-CUBE · 12,192mm × 2,438mm' : '20FT ISO HIGH-CUBE · 6,058mm × 2,438mm'}
              </text>
              <text x="140" y="25" textAnchor="middle" fontSize="3.4" fontWeight="bold" fill="#64748b">
                {isBaseShell
                  ? 'BASE STUDIO · WINDOWS · DOORS · KITCHEN · BATH · ELEC & PLUMB'
                  : isContainer40ft
                  ? `CUSTOMIZED 40FT: ${effectivePlanId.toUpperCase()}`
                  : '20FT · 1 BEDROOM · KITCHEN · TOILET & BATH'}
              </text>
            </g>
          )}

          {/* Floor Deck */}
          <rect
            x={shellX}
            y={shellY}
            width={shellW}
            height={shellH}
            fill={floorFill}
            stroke={wallStroke}
            strokeWidth="3.5"
          />
          <rect
            x={shellX + 2}
            y={shellY + 2}
            width={shellW - 4}
            height={shellH - 4}
            fill="url(#container-wood)"
            opacity="0.45"
          />

          {/* 4 ISO 1161 Corner Castings */}
          {[
            { cx: shellX - 2, cy: shellY - 2 },
            { cx: shellX + shellW - 4, cy: shellY - 2 },
            { cx: shellX - 2, cy: shellY + shellH - 4 },
            { cx: shellX + shellW - 4, cy: shellY + shellH - 4 },
          ].map((c, idx) => (
            <rect key={idx} x={c.cx} y={c.cy} width="6" height="6" rx="0.8" fill="#0f172a" stroke="#f59e0b" strokeWidth="0.6" />
          ))}

          {/* Right End Twin Swing Cargo Doors (ISO Standard) */}
          <line x1={shellX + shellW} y1={shellY + 5} x2={shellX + shellW + 12} y2={shellY + 18} stroke="#9a3412" strokeWidth="1.8" />
          <line x1={shellX + shellW} y1={shellY + shellH - 5} x2={shellX + shellW + 12} y2={shellY + shellH - 18} stroke="#9a3412" strokeWidth="1.8" />
          <path
            d={`M ${shellX + shellW} ${shellY + 26} A 18 18 0 0 0 ${shellX + shellW + 12} ${shellY + 18}`}
            fill="none"
            stroke="#94a3b8"
            strokeWidth="0.7"
            strokeDasharray="2,1"
          />
          <path
            d={`M ${shellX + shellW} ${shellY + shellH - 26} A 18 18 0 0 1 ${shellX + shellW + 12} ${shellY + shellH - 18}`}
            fill="none"
            stroke="#94a3b8"
            strokeWidth="0.7"
            strokeDasharray="2,1"
          />
          {showLabels && (
            <text x={shellX + shellW + 6} y={shellY + shellH / 2 + 1} textAnchor="middle" fontSize="3.2" fontWeight="bold" fill="#9a3412" transform={`rotate(90 ${shellX + shellW + 6} ${shellY + shellH / 2})`}>
              CARGO DOORS
            </text>
          )}

          {/* Glazed Entry & Front / Back / Side Windows with Custom Sizing */}
          {(() => {
            const pxPerM = shellW / (isContainer40ft ? 12.19 : 6.06);
            const getWinPx = (sz?: ContainerWindowSize) => {
              if (!sz || sz === 'none') return 0;
              const opt = CONTAINER_WINDOW_SIZE_OPTIONS.find((o) => o.id === sz);
              return opt ? Math.round(opt.widthM * pxPerM) : 0;
            };
            const resolvedCW = resolveContainerWindowsConfig({
              modelId,
              floorPlan: effectivePlanId,
              containerWindows,
            });
            const fL = getWinPx(resolvedCW.frontLeft);
            const fC = isContainer40ft ? getWinPx(resolvedCW.frontCenter) : 0;
            const fR = getWinPx(resolvedCW.frontRight);
            const bL = getWinPx(resolvedCW.backLeft);
            const bC = isContainer40ft ? getWinPx(resolvedCW.backCenter) : 0;
            const bR = getWinPx(resolvedCW.backRight);
            const sL = getWinPx(resolvedCW.sideLeft);
            const sR = resolvedCW.sideRight === 'panoramic' ? Math.round(1.94 * pxPerM) : getWinPx(resolvedCW.sideRight);

            const renderHorizWin = (cx: number, y: number, wPx: number, key: string) =>
              wPx > 0 ? (
                <line
                  key={key}
                  x1={cx - wPx / 2}
                  y1={y}
                  x2={cx + wPx / 2}
                  y2={y}
                  stroke="#38bdf8"
                  strokeWidth="3.2"
                />
              ) : null;

            const renderVertWin = (x: number, cy: number, hPx: number, key: string) =>
              hPx > 0 ? (
                <line
                  key={key}
                  x1={x}
                  y1={cy - hPx / 2}
                  x2={x}
                  y2={cy + hPx / 2}
                  stroke="#38bdf8"
                  strokeWidth="3.2"
                />
              ) : null;

            return (
              <g id="container-custom-glazing">
                {renderSlidingPatioDoor(
                  doorLeftStart,
                  doorRightEnd,
                  shellY + shellH,
                  'GLASS ENTRY DOOR'
                )}
                {isContainer40ft ? (
                  <>
                    {renderHorizWin(shellX + Math.round(shellW * 0.14), shellY + shellH, fL, 'fL40')}
                    {renderHorizWin(shellX + Math.round(shellW * 0.65), shellY + shellH, fC, 'fC40')}
                    {renderHorizWin(shellX + Math.round(shellW * 0.86), shellY + shellH, fR, 'fR40')}
                    {renderHorizWin(shellX + Math.round(shellW * 0.14), shellY, bL, 'bL40')}
                    {renderHorizWin(shellX + Math.round(shellW * 0.62), shellY, bC, 'bC40')}
                    {renderHorizWin(shellX + Math.round(shellW * 0.86), shellY, bR, 'bR40')}
                  </>
                ) : (
                  <>
                    {renderHorizWin(shellX + Math.round(shellW * 0.21), shellY + shellH, fL, 'fL20')}
                    {renderHorizWin(shellX + Math.round(shellW * 0.84), shellY + shellH, fR, 'fR20')}
                    {renderHorizWin(shellX + Math.round(shellW * 0.19), shellY, bL, 'bL20')}
                    {renderHorizWin(shellX + Math.round(shellW * 0.84), shellY, bR, 'bR20')}
                  </>
                )}
                {renderVertWin(shellX, shellY + shellH / 2, Math.min(shellH - 12, sL), 'sL')}
                {renderVertWin(shellX + shellW, shellY + shellH / 2, Math.min(shellH - 12, sR), 'sR')}
              </g>
            );
          })()}

          {/* Interior Zones */}
          {isBaseShell ? (
            <g id="container-base-shell-interior">
              {showBath && renderContBathPod(shellX + 4, shellY + 3, isContainer40ft ? 42 : 49, 36)}
              {showKitchen &&
                renderContLKitchen(
                  isContainer40ft
                    ? shellX + (showBath ? 46 : 6)
                    : shellX + (showBath ? 53 : 6),
                  shellY + 3,
                  isContainer40ft ? 48 : 50,
                  16,
                  15,
                  34,
                  'right'
                )}
              {hasRelaxationChair && (
                <g>
                  <circle cx={shellX + shellW - 14} cy={shellY + 14} r="8" fill="#fdf2f8" stroke="#be185d" strokeWidth="1.2" />
                  <path d={`M ${shellX + shellW - 19} ${shellY + 19} A 6 6 0 1 1 ${shellX + shellW - 9} ${shellY + 9}`} fill="none" stroke="#be185d" strokeWidth="2.2" strokeLinecap="round" />
                </g>
              )}
              {showLabels && (
                <>
                  <text x={shellX + Math.round(shellW * 0.72)} y={shellY + shellH - 22} textAnchor="middle" fontSize="3.6" fontWeight="bold" fill="#334155">
                    OPEN FINISHED STUDIO FLOOR
                  </text>
                  <text x={shellX + Math.round(shellW * 0.72)} y={shellY + shellH - 16} textAnchor="middle" fontSize="2.7" fill="#64748b">
                    Walls · Floor · Elec · Plumb Done (No Bed)
                  </text>
                </>
              )}
            </g>
          ) : isTwoBedContainer ? (
            <g id="container-2bed-split-interior">
              {/* Bedroom 1 (West End) */}
              <line x1={west2BedX} y1={shellY} x2={west2BedX} y2={shellY + 50} stroke={interiorWallStroke} strokeWidth="2.2" />
              <line x1={west2BedX} y1={shellY + 66} x2={west2BedX} y2={shellY + shellH} stroke={interiorWallStroke} strokeWidth="2.2" />
              {renderDoor(west2BedX, shellY + 50, west2BedX, shellY + 66, west2BedX - 16, shellY + 50, 1, '')}
              {renderContBedEast(shellX + 4, shellY + 5, 42, 36, 'BED 1')}
              {hasWardrobe && (
                <rect x={west2BedX - 11} y={shellY + 4} width="9" height="22" rx="1" fill="#475569" stroke="#334155" strokeWidth="0.7" />
              )}

              {/* Central Toilet & Bath + L-Shaped Kitchen + Lounge Sofa */}
              {showBath && renderContBathPod(west2BedX + 2, shellY + 3, 39, 36)}
              {showKitchen &&
                renderContLKitchen(
                  showBath ? west2BedX + 42 : west2BedX + 3,
                  shellY + 3,
                  42,
                  16,
                  15,
                  34,
                  'right'
                )}
              {hasLivingSofa &&
                renderContEastSofa(
                  showBath ? west2BedX + 85.5 : west2BedX + 46.5,
                  shellY + 18,
                  12,
                  34
                )}
              {hasTvConsole && (
                <g id="container-2bed-tv-console">
                  <rect
                    x={east2BedX - 5.5}
                    y={shellY + 11}
                    width="4.5"
                    height="24"
                    rx="0.8"
                    fill="#b07d4f"
                    stroke="#334155"
                    strokeWidth="0.5"
                  />
                  <rect
                    x={east2BedX - 2.2}
                    y={shellY + 13}
                    width="1.8"
                    height="20"
                    rx="0.4"
                    fill="#0f172a"
                    stroke="#38bdf8"
                    strokeWidth="0.5"
                  />
                </g>
              )}

              {/* Bedroom 2 (East End) */}
              <line x1={east2BedX} y1={shellY} x2={east2BedX} y2={shellY + 50} stroke={interiorWallStroke} strokeWidth="2.2" />
              <line x1={east2BedX} y1={shellY + 66} x2={east2BedX} y2={shellY + shellH} stroke={interiorWallStroke} strokeWidth="2.2" />
              {renderDoor(east2BedX, shellY + 50, east2BedX, shellY + 66, east2BedX + 16, shellY + 50, 0, '')}
              {renderContBedWest(shellX + shellW - 46, shellY + 5, 42, 36, 'BED 2')}
            </g>
          ) : (
            /* 1-Bedroom Converted Residential Layout (20FT & 40FT) */
            <g id="container-1bed-interior">
              {/* Enclosed Left Bedroom Partition + Door */}
              <line x1={part1BedX} y1={shellY} x2={part1BedX} y2={shellY + 49} stroke={interiorWallStroke} strokeWidth="2.2" />
              <line x1={part1BedX} y1={shellY + 66} x2={part1BedX} y2={shellY + shellH} stroke={interiorWallStroke} strokeWidth="2.2" />
              {renderDoor(part1BedX, shellY + 49, part1BedX, shellY + 66, part1BedX - 16, shellY + 49, 1, '')}
              {renderContBedEast(shellX + 4, shellY + 5, isContainer40ft ? 44 : 52, 37, 'BEDROOM 1')}
              {hasWardrobe && (
                <rect x={part1BedX - 11} y={shellY + 4} width="9" height="23" rx="1" fill="#475569" stroke="#334155" strokeWidth="0.7" />
              )}

              {/* Enclosed Toilet & Bath Pod */}
              {showBath && renderContBathPod(part1BedX + 2, shellY + 3, isContainer40ft ? 40 : 49, 36)}

              {/* L-Shaped Kitchen (Beside Bath Pod on 40FT, Right Rear on 20FT) */}
              {showKitchen &&
                renderContLKitchen(
                  isContainer40ft ? (showBath ? part1BedX + 43 : part1BedX + 3) : shellX + 126,
                  shellY + 3,
                  isContainer40ft ? 44 : 50,
                  16,
                  15,
                  34,
                  isContainer40ft ? 'right' : 'left'
                )}

              {/* Lounge Sofa OR Bistro Dining (Right Front, opposite Kitchen — zero overlap) */}
              {isOneBedLounge || hasLivingSofa ? (
                isContainer40ft ? (
                  renderContFrontSofa(shellX + 168, shellY + shellH - 20, 44, 16)
                ) : (
                  renderContFrontSofa(shellX + 128, shellY + shellH - 19, 44, 16)
                )
              ) : (
                <g id="container-bistro-nook">
                  <rect
                    x={shellX + Math.round(shellW * 0.74)}
                    y={shellY + shellH - 13}
                    width="28"
                    height="10"
                    rx="1.2"
                    fill="#475569"
                    stroke="#1e293b"
                    strokeWidth="0.7"
                  />
                  <circle cx={shellX + Math.round(shellW * 0.74) + 7} cy={shellY + shellH - 16} r="2.6" fill="#94a3b8" />
                  <circle cx={shellX + Math.round(shellW * 0.74) + 21} cy={shellY + shellH - 16} r="2.6" fill="#94a3b8" />
                </g>
              )}

              {/* Optional Wall-Mounted TV Console */}
              {hasTvConsole && (
                <rect
                  x={part1BedX + (isContainer40ft ? 43 : 52)}
                  y={shellY + 12}
                  width="2"
                  height="18"
                  rx="0.5"
                  fill="#0f172a"
                  stroke="#38bdf8"
                  strokeWidth="0.5"
                />
              )}
            </g>
          )}
        </svg>
      </div>
    );
  }

  /* =========================================================================
     3. EXPANDABLE CONTAINER HOUSE - ACTUAL DUAL-WING FLOOR PLAN
     ========================================================================= */
  const [internalVariant20ft, setInternalVariant20ft] = useState<'split' | 'side-by-side'>('split');
  const variant20ft = propVariant20ft || internalVariant20ft;

  // Dimension and proportional scaling for 10ft, 20ft, 30ft, and 40ft
  const svgViewBox = is40ft
    ? '0 0 240 230'
    : is30ft
    ? '0 0 240 210'
    : is10ft
    ? '0 0 240 145'
    : '0 0 240 195';

  const floorHeight = is40ft ? 190 : is30ft ? 172 : is10ft ? 104 : 156;
  const bottomWallY = 12 + floorHeight;

  return (
    <div
      className={`relative flex items-center justify-center p-3 bg-gradient-to-b from-[#FAF7F2] to-[#F2EDE4] rounded-2xl border border-amber-200/80 shadow-inner overflow-hidden select-none ${className}`}
    >
      {/* 20FT Layout Variant Switcher for 2-Bedroom Plan */}
      {is20ft && activePlanId === '2-bed-1-bath' && (
        <div className="absolute top-2 left-2 z-20 flex items-center gap-1 bg-white/95 px-2 py-1 rounded-xl border border-amber-300/80 shadow-2xs">
          <span className="text-[9px] font-black text-gray-700 uppercase tracking-wider hidden sm:inline">20FT Layout:</span>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setInternalVariant20ft('split');
              if (onLayoutVariant20ftChange) onLayoutVariant20ftChange('split');
            }}
            className={`px-2 py-0.5 rounded-lg text-[9px] font-black cursor-pointer transition-all ${
              variant20ft === 'split' ? 'bg-amber-600 text-white shadow-2xs' : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
            }`}
            title="Split wings: Bedroom 1 at rear-left, Bedroom 2 at rear-right, central bath and front living"
          >
            Dual-Wing Split (Factory Standard)
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setInternalVariant20ft('side-by-side');
              if (onLayoutVariant20ftChange) onLayoutVariant20ftChange('side-by-side');
            }}
            className={`px-2 py-0.5 rounded-lg text-[9px] font-black cursor-pointer transition-all ${
              variant20ft === 'side-by-side' ? 'bg-amber-600 text-white shadow-2xs' : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
            }`}
            title="Side-by-side: Both bedrooms on right wing, open living & kitchen on left wing"
          >
            Right Wing 2-Bed
          </button>
        </div>
      )}

      <svg
        viewBox={svgViewBox}
        className="w-full h-full max-h-[480px] drop-shadow-sm font-sans"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <pattern id="parquet-grid" width="12" height="12" patternUnits="userSpaceOnUse">
            <path d="M 0 6 L 12 6 M 6 0 L 6 12" fill="none" stroke="#f1e5d3" strokeWidth="0.5" />
          </pattern>
        </defs>

        {/* Dimension Headers (Shown in enlarged/submittal mode) */}
        {showLabels && (
          <g id="dimension-lines">
            <line x1="20" y1="5" x2="220" y2="5" stroke="#94a3b8" strokeWidth="0.8" strokeDasharray="3,1" />
            <line x1="20" y1="2" x2="20" y2="8" stroke="#64748b" strokeWidth="1" />
            <line x1="220" y1="2" x2="220" y2="8" stroke="#64748b" strokeWidth="1" />
            <rect x="75" y="1" width="90" height="9" rx="2" fill="#ffffff" stroke="#e2e8f0" strokeWidth="0.5" />
            <text x="120" y="7.5" textAnchor="middle" fontSize="4.5" fontWeight="bold" fill="#ea580c">
              {is40ft ? '40FT FLAGSHIP: ' : is30ft ? '30FT EXPANDABLE: ' : is10ft ? '10FT DUAL-WING: ' : '20FT DOUBLE-WING: '}
              {dimStr.split(' ')[0]}
            </text>

            <text x="49" y="16" textAnchor="middle" fontSize="3.5" fontWeight="bold" fill="#64748b">
              LEFT FOLD WING (2.1m)
            </text>
            <text x="120" y="16" textAnchor="middle" fontSize="3.5" fontWeight="bold" fill="#ea580c">
              TRANSPORT CORE (2.2m)
            </text>
            <text x="176" y="16" textAnchor="middle" fontSize="3.5" fontWeight="bold" fill="#64748b">
              RIGHT FOLD WING (2.1m)
            </text>
          </g>
        )}

        {/* 1. Exterior Footprint Floor Slab (Left Wing, Center Core, Right Wing) */}
        <g transform="translate(6, 4)">
          {/* Left Wing Floor */}
          <rect x="14" y="12" width="70" height={floorHeight} fill={floorFill} />
          {/* Center Spine Floor */}
          <rect x="84" y="12" width="52" height={floorHeight} fill={floorFill} />
          {/* Right Wing Floor */}
          <rect x="136" y="12" width="70" height={floorHeight} fill={floorFill} />
          {/* Parquet Pattern Overlay */}
          <rect x="14" y="12" width="192" height={floorHeight} fill="url(#parquet-grid)" opacity="0.6" />

          {/* Wing Fold-Out Mechanical Hinge Seams */}
          <line x1="84" y1="12" x2="84" y2={bottomWallY} stroke="#d97706" strokeWidth="1" strokeDasharray="4,2" />
          <line x1="136" y1="12" x2="136" y2={bottomWallY} stroke="#d97706" strokeWidth="1" strokeDasharray="4,2" />

          {/* 2. Structural Exterior Outer Walls with Door Openings */}
          <path
            d={`
              M 14 12 L 206 12 L 206 ${bottomWallY} L 124 ${bottomWallY}
              M 96 ${bottomWallY} L 14 ${bottomWallY} Z
            `}
            fill="none"
            stroke={wallStroke}
            strokeWidth="3.5"
            strokeLinejoin="round"
          />

          {/* Front Entrance Sliding Patio Door (Centered in spine 96 to 124) */}
          {renderSlidingPatioDoor(96, 124, bottomWallY, 'DOUBLE SLIDING PATIO ENTRY (1880×2220mm)')}

          {/* Exterior Windows (Double-glazed 920×920mm Broken-Bridge Aluminum) */}
          <g id="exterior-windows">
            {/* Rear Wall Windows */}
            <line x1="38" y1="12" x2="62" y2="12" stroke="#38bdf8" strokeWidth="3" strokeLinecap="square" />
            <line x1="158" y1="12" x2="182" y2="12" stroke="#38bdf8" strokeWidth="3" strokeLinecap="square" />
            {/* Left & Right Wing Side Windows */}
            {is10ft ? (
              <>
                {/* 10FT Model: Exactly 1 Window centered per side */}
                <line x1="14" y1={12 + floorHeight / 2 - 14} x2="14" y2={12 + floorHeight / 2 + 14} stroke="#38bdf8" strokeWidth="3" strokeLinecap="square" />
                <line x1="206" y1={12 + floorHeight / 2 - 14} x2="206" y2={12 + floorHeight / 2 + 14} stroke="#38bdf8" strokeWidth="3" strokeLinecap="square" />
              </>
            ) : (
              <>
                <line x1="14" y1="32" x2="14" y2="58" stroke="#38bdf8" strokeWidth="3" strokeLinecap="square" />
                <line x1="14" y1={bottomWallY - 46} x2="14" y2={bottomWallY - 20} stroke="#38bdf8" strokeWidth="3" strokeLinecap="square" />
                <line x1="206" y1="32" x2="206" y2="58" stroke="#38bdf8" strokeWidth="3" strokeLinecap="square" />
                <line x1="206" y1={bottomWallY - 46} x2="206" y2={bottomWallY - 20} stroke="#38bdf8" strokeWidth="3" strokeLinecap="square" />
                {(is30ft || is40ft) && (
                  <>
                    <line x1="14" y1="90" x2="14" y2="114" stroke="#38bdf8" strokeWidth="3" strokeLinecap="square" />
                    <line x1="206" y1="90" x2="206" y2="114" stroke="#38bdf8" strokeWidth="3" strokeLinecap="square" />
                  </>
                )}
              </>
            )}
          </g>

          {/* 3. Common Bathroom Pod in Central Spine (Optional for 10ft) */}
          {is10ft ? (
            hasBathPod !== false ? (
              <g id="restroom-pod-10ft">
                <rect x="84" y="12" width="52" height="36" fill={bathFloor} />
                <path d="M 84 48 L 84 12 L 136 12 L 136 48" fill="none" stroke={wallStroke} strokeWidth="2.5" />
                <line x1="84" y1="48" x2="94" y2="48" stroke={wallStroke} strokeWidth="2.5" />
                <line x1="106" y1="48" x2="136" y2="48" stroke={wallStroke} strokeWidth="2.5" />
                {renderDoor(94, 48, 12, 'h', 's', showLabels ? 'BATH' : '')}

                {/* Walk-in Shower Enclosure (Rear-Left) */}
                <rect x="86" y="14" width="18" height="18" rx="1" fill="#bae6fd" opacity="0.6" stroke="#38bdf8" strokeWidth="0.8" />
                <circle cx="95" cy="23" r="2.5" fill="#0284c7" />
                <line x1="104" y1="14" x2="104" y2="32" stroke="#0284c7" strokeWidth="1.2" />

                {/* Elongated Toilet (Rear-Right) */}
                <rect x="110" y="14" width="10" height="4.5" rx="1.5" fill={fixtureFill} stroke="#94a3b8" strokeWidth="0.8" />
                <ellipse cx="115" cy="23" rx="4" ry="5" fill={fixtureFill} stroke="#94a3b8" strokeWidth="0.8" />

                {/* Floating Vanity Counter & Porcelain Vessel Basin (Front-Right, Flush to Right Wall) */}
                <rect x="124" y="31" width="10.5" height="13" rx="1" fill="#334155" stroke="#1e293b" strokeWidth="0.8" />
                <rect x="123.5" y="30.5" width="11" height="14" rx="0.8" fill="#f8fafc" stroke="#94a3b8" strokeWidth="0.6" />
                <ellipse cx="129" cy="37.5" rx="3.5" ry="4.5" fill="#ffffff" stroke="#64748b" strokeWidth="0.8" />
                <circle cx="132.5" cy="37.5" r="1.2" fill="#0284c7" />

                {showLabels && (
                  <text x="115" y="34" textAnchor="middle" fontSize="3.2" fontWeight="bold" fill="#475569">
                    BATH POD (OPT)
                  </text>
                )}
              </g>
            ) : (
              <g id="open-foyer-10ft">
                <text x="110" y="36" textAnchor="middle" fontSize="3.5" fontWeight="bold" fill="#94a3b8">
                  OPEN FOYER / NO BATH
                </text>
              </g>
            )
          ) : (
            renderRestroom()
          )}

          {/* Intermediate Structural Q235 Steel Columns for 30ft/40ft */}
          {(is40ft || is30ft) && (
            <g id="structural-columns">
              <rect x="82.5" y="60" width="3" height="3" fill="#ea580c" stroke="#1e293b" strokeWidth="0.5" />
              <rect x="134.5" y="60" width="3" height="3" fill="#ea580c" stroke="#1e293b" strokeWidth="0.5" />
              <rect x="82.5" y="115" width="3" height="3" fill="#ea580c" stroke="#1e293b" strokeWidth="0.5" />
              <rect x="134.5" y="115" width="3" height="3" fill="#ea580c" stroke="#1e293b" strokeWidth="0.5" />
              {is40ft && (
                <>
                  <rect x="82.5" y="155" width="3" height="3" fill="#ea580c" stroke="#1e293b" strokeWidth="0.5" />
                  <rect x="134.5" y="155" width="3" height="3" fill="#ea580c" stroke="#1e293b" strokeWidth="0.5" />
                </>
              )}
            </g>
          )}

          {/* Dedicated 10FT Fixed 1-Bedroom Layout */}
          {(is10ft || activePlanId === '10ft-1bed') && (
            <g id="layout-10ft-1bed">
              {/* Right Wing: Open Master Bedroom Suite (Seamless open-concept studio: no wall, no door) */}

              {/* Master Queen Bed */}
              {renderBed(152, 16, 36, 44, showLabels ? 'QUEEN BED' : '')}
              <rect x="140" y="16" width="9" height="9" rx="1.5" fill="#334155" stroke="#1e293b" strokeWidth="0.8" />
              <circle cx="144.5" cy="20.5" r="2" fill="#fef08a" />
              <rect x="190" y="16" width="9" height="9" rx="1.5" fill="#334155" stroke="#1e293b" strokeWidth="0.8" />
              <circle cx="194.5" cy="20.5" r="2" fill="#fef08a" />

              {/* Optional Wardrobe if enabled */}
              {hasWardrobe && (
                <rect x="142" y={bottomWallY - 22} width="24" height="15" rx="1.5" fill="#475569" stroke="#1e293b" strokeWidth="0.8" />
              )}

              {showLabels && (
                <text x="171" y={bottomWallY - 10} textAnchor="middle" fontSize="3.6" fontWeight="bold" fill="#1e293b">
                  MASTER SUITE (1-BED)
                </text>
              )}

              {/* Left Wing: "L"-Shaped Kitchenette */}
              {hasKitchenette !== false ? (
                <>
                  {/* "L"-Shaped Gourmet Kitchenette along Rear & Left Wall */}
                  {renderKitchen(16, 14, 52, 14, true, true)}
                  {showLabels && (
                    <text x="42" y="22" textAnchor="middle" fontSize="2.8" fontWeight="bold" fill="#ffffff">
                      "L"-SHAPED KITCHENETTE (OPT)
                    </text>
                  )}
                </>
              ) : (
                <>
                  {/* Open Living Lounge when Kitchenette is removed */}
                  {renderDetailedSofa(18, 20, 22, 46, 'east')}
                  <rect x="44" y="30" width="18" height="24" rx="2" fill="#334155" stroke="#1e293b" strokeWidth="1" />
                  {showLabels && (
                    <text x="50" y={bottomWallY - 18} textAnchor="middle" fontSize="3.5" fontWeight="bold" fill="#475569">
                      OPEN LOUNGE / STUDIO
                    </text>
                  )}
                </>
              )}
            </g>
          )}

          {/* 4. Plan-Specific Layouts for Larger Models */}
          {!is10ft && activePlanId !== '10ft-1bed' && activePlanId === '2-bed-1-bath' && (
            <g id="layout-2-bed-1-bath">
              {is20ft && variant20ft === 'split' ? (
                /* -------------------------------------------------------------
                   20FT STANDARD FACTORY SPLIT-WING LAYOUT:
                   - Bed 1: Left Wing Rear with Door swinging into bedroom
                   - Bed 2: Right Wing Rear with Door swinging into bedroom
                   - Bathroom: Center Spine Rear
                   - Kitchenette: Center Spine / Hallway
                   - Living Lounge: Left Wing Front
                   - Dining Area: Right Wing Front
                   ------------------------------------------------------------- */
                <>
                  {/* Left Bedroom 1 Transverse Partition Wall at Y = 84 */}
                  <line x1="14" y1="84" x2="84" y2="84" stroke={interiorWallStroke} strokeWidth="2.5" />
                  {/* Spine Wall at X = 84 with Bedroom 1 Door Opening (68 to 82) */}
                  <line x1="84" y1="12" x2="84" y2="68" stroke={interiorWallStroke} strokeWidth="2.5" />
                  <line x1="84" y1="82" x2="84" y2="84" stroke={interiorWallStroke} strokeWidth="2.5" />
                  {renderDoor(84, 82, 14, 'v', 'w', showLabels ? 'BED 1' : '')}

                  {/* Right Bedroom 2 Transverse Partition Wall at Y = 84 */}
                  <line x1="136" y1="84" x2="206" y2="84" stroke={interiorWallStroke} strokeWidth="2.5" />
                  {/* Spine Wall at X = 136 with Bedroom 2 Door Opening (68 to 82) */}
                  <line x1="136" y1="12" x2="136" y2="68" stroke={interiorWallStroke} strokeWidth="2.5" />
                  <line x1="136" y1="82" x2="136" y2="84" stroke={interiorWallStroke} strokeWidth="2.5" />
                  {renderDoor(136, 82, 14, 'v', 'e', showLabels ? 'BED 2' : '')}

                  {/* Bedroom 1 (Left Rear Master) */}
                  {renderBed(24, 22, 34, 42, showLabels ? 'MASTER BED 1' : '')}
                  <rect x="62" y="16" width="18" height="12" rx="1" fill="#475569" stroke="#334155" strokeWidth="1" />
                  {showLabels && (
                    <text x="41" y="76" textAnchor="middle" fontSize="3.8" fontWeight="bold" fill="#1e293b">
                      BEDROOM 1 (MASTER)
                    </text>
                  )}

                  {/* Bedroom 2 (Right Rear Guest) */}
                  {renderBed(154, 22, 34, 42, showLabels ? 'BEDROOM 2' : '')}
                  <rect x="140" y="16" width="18" height="12" rx="1" fill="#475569" stroke="#334155" strokeWidth="1" />
                  {showLabels && (
                    <text x="171" y="76" textAnchor="middle" fontSize="3.8" fontWeight="bold" fill="#1e293b">
                      BEDROOM 2 (GUEST)
                    </text>
                  )}

                  {/* Central Spine Kitchenette & Prep Counter */}
                  {renderKitchen(88, 66, 44, 15, true)}
                  {showLabels && (
                    <text x="110" y="86" textAnchor="middle" fontSize="3.8" fontWeight="bold" fill="#475569">
                      KITCHENETTE
                    </text>
                  )}

                  {/* Front-Left Living Room Lounge */}
                  <rect x="18" y={bottomWallY - 54} width="58" height="48" rx="3" fill="#e0e7ff" opacity="0.6" />
                  {renderDetailedSofa(20, bottomWallY - 50, 14, 42, 'east')}
                  <rect x="42" y={bottomWallY - 38} width="14" height="20" rx="2" fill={woodTable} stroke="#451a03" strokeWidth="1" />
                  {/* TV Media Console (Optional Add-on) */}
                  {hasTvConsole && (
                    <rect x="22" y="86" width="30" height="4" rx="1" fill="#0f172a" stroke="#38bdf8" strokeWidth="0.8" />
                  )}
                  {showLabels && (
                    <text x="48" y={bottomWallY - 58} textAnchor="middle" fontSize="4" fontWeight="bold" fill="#1e293b">
                      LIVING LOUNGE
                    </text>
                  )}

                  {/* Front-Right Dining / Multi-use Zone */}
                  <rect x="148" y={bottomWallY - 44} width="40" height="24" rx="3" fill={woodTable} stroke="#451a03" strokeWidth="1" />
                  <rect x="156" y={bottomWallY - 48} width="8" height="3" rx="0.5" fill="#78350f" />
                  <rect x="172" y={bottomWallY - 48} width="8" height="3" rx="0.5" fill="#78350f" />
                  <rect x="156" y={bottomWallY - 18} width="8" height="3" rx="0.5" fill="#78350f" />
                  <rect x="172" y={bottomWallY - 18} width="8" height="3" rx="0.5" fill="#78350f" />
                  {showLabels && (
                    <text x="168" y={bottomWallY - 54} textAnchor="middle" fontSize="3.8" fontWeight="bold" fill="#1e293b">
                      DINING NOOK
                    </text>
                  )}
                </>
              ) : (
                /* -------------------------------------------------------------
                   SIDE-BY-SIDE RIGHT WING LAYOUT:
                   - Both bedrooms on right wing (Top & Bottom)
                   - Left wing dedicated to Great Room living & kitchen
                   ------------------------------------------------------------- */
                <>
                  {/* Transverse wall dividing Right Wing at Y = 88 */}
                  <line x1="136" y1="88" x2="206" y2="88" stroke={interiorWallStroke} strokeWidth="2.5" />
                  {/* Spine Wall at X = 136 with two doors */}
                  <line x1="136" y1="12" x2="136" y2="72" stroke={interiorWallStroke} strokeWidth="2.5" />
                  {renderDoor(136, 86, 14, 'v', 'e', showLabels ? 'BED 1' : '')}
                  <line x1="136" y1="86" x2="136" y2="90" stroke={interiorWallStroke} strokeWidth="2.5" />
                  {renderDoor(136, 90, 136, 104, 150, 90, 0, showLabels ? 'BED 2' : '')}
                  <line x1="136" y1="104" x2="136" y2={bottomWallY} stroke={interiorWallStroke} strokeWidth="2.5" />

                  {/* Bedroom 1 (Top-Right Master) */}
                  {renderBed(156, 18, 34, 42, showLabels ? 'MASTER BED 1' : '')}
                  {hasWardrobe && <rect x="194" y="24" width="10" height="28" rx="1" fill="#475569" stroke="#334155" strokeWidth="1" />}
                  {showLabels && (
                    <text x="173" y="16" textAnchor="middle" fontSize="4" fontWeight="bold" fill="#1e293b">
                      MASTER SUITE 1
                    </text>
                  )}

                  {/* Bedroom 2 (Bottom-Right Second Bedroom) */}
                  {renderBed(156, bottomWallY - 50, 32, 40, showLabels ? 'BEDROOM 2' : '')}
                  {showLabels && (
                    <text x="172" y={bottomWallY - 54} textAnchor="middle" fontSize="4" fontWeight="bold" fill="#1e293b">
                      BEDROOM 2
                    </text>
                  )}

                  {/* Left Wing: Kitchenette at top-left */}
                  {renderKitchen(18, 16, 44, 15)}
                  {showLabels && (
                    <text x="40" y="36" textAnchor="middle" fontSize="4" fontWeight="bold" fill="#1e293b">
                      KITCHENETTE
                    </text>
                  )}

                  {/* Left Wing: Living Room Lounge */}
                  <rect x="20" y={bottomWallY - 54} width="56" height="48" rx="3" fill="#e0e7ff" opacity="0.7" />
                  {renderDetailedSofa(22, bottomWallY - 50, 14, 42, 'east')}
                  <rect x="44" y={bottomWallY - 38} width="14" height="20" rx="2" fill={woodTable} stroke="#1e293b" strokeWidth="1" />

                  {/* TV Console (Optional Add-on) */}
                  {hasTvConsole && (
                    <>
                      <line x1="134.5" y1={bottomWallY - 44} x2="134.5" y2={bottomWallY - 14} stroke="#334155" strokeWidth="1.5" />
                      <rect x="133" y={bottomWallY - 40} width="2" height="26" rx="0.5" fill="#0f172a" stroke="#38bdf8" strokeWidth="0.8" />
                    </>
                  )}

                  {/* Living Room HVAC Mini-Split (Optional Add-on) */}
                  {hasHvacMiniSplit && (
                    <g id="living-hvac-unit">
                      <rect x="34" y={bottomWallY - 14} width="28" height="4.5" rx="1" fill="#ffffff" stroke="#334155" strokeWidth="0.8" />
                      <line x1="36" y1={bottomWallY - 11} x2="60" y2={bottomWallY - 11} stroke="#64748b" strokeWidth="0.5" />
                      {showLabels && (
                        <text x="48" y={bottomWallY - 16} textAnchor="middle" fontSize="3" fontWeight="bold" fill="#0f172a">
                          MINI-SPLIT AC
                        </text>
                      )}
                    </g>
                  )}
                  {showLabels && (
                    <text x="49" y={bottomWallY - 58} textAnchor="middle" fontSize="4" fontWeight="bold" fill="#1e293b">
                      LIVING LOUNGE
                    </text>
                  )}
                </>
              )}
            </g>
          )}

          {activePlanId === '3-bed-split-1-bath' && (
            <g id="layout-3-bed-split">
              {is40ft ? (
                /* -------------------------------------------------------------
                   40FT FLAGSHIP 3-BEDROOM EXPANDABLE ARCHITECTURAL LAYOUT:
                   - 3 Windows per side (Rear, Center, Front bays)
                   - Right Wing partitioned into 3 Enclosed Bedroom Suites
                     (Master Suite 1, Bedroom 2, Bedroom 3), each with private
                     door to central corridor and dedicated side sliding window
                   - Left Wing: Open 11.8m Great Room with Chef's Kitchen & Dining,
                     Primary Living Room Lounge, and Executive Study / Foyer
                   - Central Transport Spine: Pre-Plumbed Bath Pod + Central Hall
                   ------------------------------------------------------------- */
                <>
                  {/* Right Wing 2 Transverse Partition Walls at Bay Dividers (Y = 74 & Y = 138) */}
                  <line x1="136" y1="74" x2="206" y2="74" stroke={interiorWallStroke} strokeWidth="2.5" />
                  <line x1="136" y1="138" x2="206" y2="138" stroke={interiorWallStroke} strokeWidth="2.5" />

                  {/* Right Spine Wall with 3 Private Bedroom Doors */}
                  <line x1="136" y1="12" x2="136" y2="58" stroke={interiorWallStroke} strokeWidth="2.5" />
                  {renderDoor(136, 72, 14, 'v', 'e', showLabels ? 'BED 1' : '')}
                  <line x1="136" y1="72" x2="136" y2="76" stroke={interiorWallStroke} strokeWidth="2.5" />
                  {renderDoor(136, 76, 14, 'v', 'e', showLabels ? 'BED 2' : '')}
                  <line x1="136" y1="90" x2="136" y2="140" stroke={interiorWallStroke} strokeWidth="2.5" />
                  {renderDoor(136, 140, 14, 'v', 'e', showLabels ? 'BED 3' : '')}
                  <line x1="136" y1="154" x2="136" y2={bottomWallY} stroke={interiorWallStroke} strokeWidth="2.5" />

                  {/* Bedroom 1 (Master Suite, Rear-Right, Bay 1) */}
                  {renderBed(156, 18, 34, 42, showLabels ? 'MASTER BED 1' : '')}
                  <rect x="194" y="24" width="10" height="28" rx="1" fill="#475569" stroke="#334155" strokeWidth="1" />
                  {showLabels && (
                    <text x="173" y="16" textAnchor="middle" fontSize="3.8" fontWeight="bold" fill="#1e293b">
                      MASTER SUITE 1
                    </text>
                  )}

                  {/* Bedroom 2 (Mid-Suite, Bay 2) */}
                  {renderBed(156, 82, 34, 42, showLabels ? 'BEDROOM 2' : '')}
                  <rect x="194" y="88" width="10" height="28" rx="1" fill="#475569" stroke="#334155" strokeWidth="1" />
                  {showLabels && (
                    <text x="173" y="80" textAnchor="middle" fontSize="3.8" fontWeight="bold" fill="#1e293b">
                      BEDROOM 2
                    </text>
                  )}

                  {/* Bedroom 3 (Front-Suite, Bay 3) */}
                  {renderBed(156, 146, 34, 42, showLabels ? 'BEDROOM 3' : '')}
                  <rect x="194" y="152" width="10" height="28" rx="1" fill="#475569" stroke="#334155" strokeWidth="1" />
                  {showLabels && (
                    <text x="173" y="144" textAnchor="middle" fontSize="3.8" fontWeight="bold" fill="#1e293b">
                      BEDROOM 3
                    </text>
                  )}

                  {/* Left Wing Great Room: Rear Chef's Kitchen & Dining Nook */}
                  {renderKitchen(18, 16, 48, 15)}
                  <rect x="28" y="44" width="38" height="20" rx="3" fill={woodTable} stroke="#451a03" strokeWidth="1" />
                  <rect x="34" y="40" width="8" height="3" rx="0.5" fill="#78350f" />
                  <rect x="50" y="40" width="8" height="3" rx="0.5" fill="#78350f" />
                  <rect x="34" y="65" width="8" height="3" rx="0.5" fill="#78350f" />
                  <rect x="50" y="65" width="8" height="3" rx="0.5" fill="#78350f" />
                  {showLabels && (
                    <text x="47" y="38" textAnchor="middle" fontSize="3.8" fontWeight="bold" fill="#1e293b">
                      CHEF&apos;S KITCHEN &amp; DINING
                    </text>
                  )}

                  {/* Left Wing Middle Bay: Living Room Lounge with 3-Seater Sofa & TV */}
                  <rect x="18" y="78" width="58" height="54" rx="3" fill="#e0e7ff" opacity="0.6" />
                  {renderDetailedSofa(20, 84, 14, 42, 'east')}
                  <rect x="42" y="95" width="14" height="20" rx="2" fill={woodTable} stroke="#451a03" strokeWidth="1" />
                  {hasTvConsole && (
                    <rect x="81" y="88" width="3" height="34" rx="1" fill="#0f172a" stroke="#38bdf8" strokeWidth="0.8" />
                  )}
                  {showLabels && (
                    <text x="48" y="76" textAnchor="middle" fontSize="4" fontWeight="bold" fill="#1e293b">
                      LIVING ROOM LOUNGE
                    </text>
                  )}

                  {/* Left Wing Front Bay: Executive Study & Foyer */}
                  <rect x="22" y="152" width="48" height="20" rx="2" fill="#334155" stroke="#1e293b" strokeWidth="1" />
                  <circle cx="46" cy="180" r="4.5" fill="#64748b" />
                  {showLabels && (
                    <text x="46" y="148" textAnchor="middle" fontSize="3.8" fontWeight="bold" fill="#1e293b">
                      EXECUTIVE STUDY / FOYER
                    </text>
                  )}
                </>
              ) : (
                /* Standard 20ft / 30ft Split 3-Bed Layout */
                <>
                  {/* Right Wing Dividers & Doors */}
                  <line x1="136" y1="88" x2="204" y2="88" stroke={interiorWallStroke} strokeWidth="2.5" />
                  <line x1="136" y1="12" x2="136" y2="72" stroke={interiorWallStroke} strokeWidth="2.5" />
                  {renderDoor(136, 86, 14, 'v', 'e', showLabels ? 'BED 2' : '')}
                  <line x1="136" y1="86" x2="136" y2="90" stroke={interiorWallStroke} strokeWidth="2.5" />
                  {renderDoor(136, 90, 136, 104, 150, 90, 0, showLabels ? 'BED 3' : '')}
                  <line x1="136" y1="104" x2="136" y2={bottomWallY} stroke={interiorWallStroke} strokeWidth="2.5" />

                  {/* Left Wing Front Bedroom 1 Divider & Door */}
                  <line x1="14" y1="92" x2="84" y2="92" stroke={interiorWallStroke} strokeWidth="2.5" />
                  <line x1="84" y1="12" x2="84" y2="92" stroke={interiorWallStroke} strokeWidth="2.5" />
                  {renderDoor(84, 94, 84, 108, 70, 94, 1, showLabels ? 'BED 1' : '')}
                  <line x1="84" y1="108" x2="84" y2={bottomWallY} stroke={interiorWallStroke} strokeWidth="2.5" />

                  {/* Top-Left Kitchen & Dining */}
                  {renderKitchen(18, 16, 48, 15)}
                  <circle cx="56" cy="58" r="10" fill={woodTable} />
                  {showLabels && (
                    <text x="56" y="74" textAnchor="middle" fontSize="4" fontWeight="bold" fill="#1e293b">
                      KITCHEN &amp; DINING
                    </text>
                  )}

                  {/* Bottom-Left Bedroom 1 */}
                  {renderBed(34, bottomWallY - 50, 32, 40, showLabels ? 'BEDROOM 1' : '')}
                  {showLabels && (
                    <text x="50" y={bottomWallY - 54} textAnchor="middle" fontSize="4" fontWeight="bold" fill="#1e293b">
                      BEDROOM 1
                    </text>
                  )}

                  {/* Top-Right Bedroom 2 */}
                  {renderBed(156, 18, 34, 42, showLabels ? 'BEDROOM 2' : '')}
                  {/* Bottom-Right Bedroom 3 */}
                  {renderBed(156, bottomWallY - 50, 32, 40, showLabels ? 'BEDROOM 3' : '')}
                </>
              )}
            </g>
          )}

          {activePlanId === '3-bed-kitchen-lounge' && (
            <g id="layout-3-bed-lounge">
              {is40ft ? (
                /* 40FT Dual-Wing 3-Bedroom with Peninsula Bar & Grand Living Lounge */
                <>
                  {/* Master Bedroom 1 in Rear-Left (Bay 1 Left) */}
                  <line x1="14" y1="74" x2="84" y2="74" stroke={interiorWallStroke} strokeWidth="2.5" />
                  <line x1="84" y1="12" x2="84" y2="58" stroke={interiorWallStroke} strokeWidth="2.5" />
                  {renderDoor(84, 72, 14, 'v', 'w', showLabels ? 'BED 1' : '')}
                  {renderBed(34, 18, 34, 42, showLabels ? 'MASTER BED 1' : '')}
                  <rect x="18" y="24" width="10" height="28" rx="1" fill="#475569" stroke="#334155" strokeWidth="1" />
                  {showLabels && (
                    <text x="49" y="16" textAnchor="middle" fontSize="3.8" fontWeight="bold" fill="#1e293b">
                      MASTER SUITE 1
                    </text>
                  )}

                  {/* Gourmet Peninsula Counter & Breakfast Bar in Middle-Left */}
                  <rect x="18" y="80" width="58" height="14" rx="1.5" fill="#334155" stroke="#1e293b" strokeWidth="1" />
                  {showLabels && (
                    <text x="47" y="99" textAnchor="middle" fontSize="3.5" fontWeight="bold" fill="#1e293b">
                      PENINSULA BAR &amp; ISLAND
                    </text>
                  )}

                  {/* Front Living Lounge in Left Wing */}
                  <rect x="18" y="136" width="58" height="54" rx="3" fill="#e0e7ff" opacity="0.6" />
                  {renderDetailedSofa(20, 142, 14, 42, 'east')}
                  <rect x="42" y="153" width="14" height="20" rx="2" fill={woodTable} stroke="#451a03" strokeWidth="1" />
                  {hasTvConsole && (
                    <rect x="81" y="146" width="3" height="34" rx="1" fill="#0f172a" stroke="#38bdf8" strokeWidth="0.8" />
                  )}
                  {showLabels && (
                    <text x="48" y="134" textAnchor="middle" fontSize="4" fontWeight="bold" fill="#1e293b">
                      FRONT LIVING LOUNGE
                    </text>
                  )}

                  {/* Right Wing Dividers & Bedrooms */}
                  <line x1="136" y1="74" x2="206" y2="74" stroke={interiorWallStroke} strokeWidth="2.5" />
                  <line x1="136" y1="138" x2="206" y2="138" stroke={interiorWallStroke} strokeWidth="2.5" />
                  <line x1="136" y1="12" x2="136" y2="58" stroke={interiorWallStroke} strokeWidth="2.5" />
                  {renderDoor(136, 72, 14, 'v', 'e', showLabels ? 'BED 2' : '')}
                  <line x1="136" y1="72" x2="136" y2="140" stroke={interiorWallStroke} strokeWidth="2.5" />
                  {renderDoor(136, 140, 14, 'v', 'e', showLabels ? 'BED 3' : '')}
                  <line x1="136" y1="154" x2="136" y2={bottomWallY} stroke={interiorWallStroke} strokeWidth="2.5" />

                  {/* Bedroom 2 (Rear-Right, Bay 1) */}
                  {renderBed(156, 18, 34, 42, showLabels ? 'BEDROOM 2' : '')}
                  <rect x="194" y="24" width="10" height="28" rx="1" fill="#475569" stroke="#334155" strokeWidth="1" />

                  {/* Mid-Right Bay: Media & Study Nook */}
                  <rect x="148" y="86" width="46" height="22" rx="2" fill="#334155" stroke="#1e293b" strokeWidth="1" />
                  {showLabels && (
                    <text x="171" y="99" textAnchor="middle" fontSize="3.5" fontWeight="bold" fill="#38bdf8">
                      MEDIA &amp; WORK NOOK
                    </text>
                  )}

                  {/* Bedroom 3 (Front-Right, Bay 3) */}
                  {renderBed(156, 146, 34, 42, showLabels ? 'BEDROOM 3' : '')}
                  <rect x="194" y="152" width="10" height="28" rx="1" fill="#475569" stroke="#334155" strokeWidth="1" />
                </>
              ) : (
                /* Standard 20ft / 30ft Lounge Layout */
                <>
                  {/* Right Wing Dividers & Doors */}
                  <line x1="136" y1="88" x2="204" y2="88" stroke={interiorWallStroke} strokeWidth="2.5" />
                  <line x1="136" y1="12" x2="136" y2="72" stroke={interiorWallStroke} strokeWidth="2.5" />
                  {renderDoor(136, 86, 14, 'v', 'e', showLabels ? 'BED 2' : '')}
                  <line x1="136" y1="86" x2="136" y2="90" stroke={interiorWallStroke} strokeWidth="2.5" />
                  {renderDoor(136, 90, 136, 104, 150, 90, 0, showLabels ? 'BED 3' : '')}
                  <line x1="136" y1="104" x2="136" y2={bottomWallY} stroke={interiorWallStroke} strokeWidth="2.5" />

                  {/* Left Wing Rear Bedroom 1 Divider & Door */}
                  <line x1="14" y1="74" x2="84" y2="74" stroke={interiorWallStroke} strokeWidth="2.5" />
                  <line x1="84" y1="12" x2="84" y2="58" stroke={interiorWallStroke} strokeWidth="2.5" />
                  {renderDoor(84, 72, 14, 'v', 'w', showLabels ? 'BED 1' : '')}
                  <line x1="84" y1="72" x2="84" y2={bottomWallY} stroke={interiorWallStroke} strokeWidth="2.5" />

                  {renderBed(34, 18, 32, 40, showLabels ? 'BEDROOM 1' : '')}

                  {/* Kitchen Peninsula */}
                  <rect x="18" y="80" width="56" height="14" rx="1.5" fill="#334155" stroke="#1e293b" strokeWidth="1" />
                  {showLabels && (
                    <text x="46" y="98" textAnchor="middle" fontSize="3.5" fontWeight="bold" fill="#1e293b">
                      PENINSULA BAR
                    </text>
                  )}

                  {/* Living Lounge */}
                  <rect x="20" y={bottomWallY - 50} width="54" height="44" rx="2" fill="#e0e7ff" opacity="0.6" />
                  {renderDetailedSofa(20, bottomWallY - 46, 14, 36, 'east')}
                  {renderBed(156, 18, 34, 42, showLabels ? 'BEDROOM 2' : '')}
                  {renderBed(156, bottomWallY - 50, 32, 40, showLabels ? 'BEDROOM 3' : '')}
                </>
              )}
            </g>
          )}

          {activePlanId === '1-bed-grand-dining' && (
            <g id="layout-1-bed-grand-dining">
              <line x1="136" y1="78" x2="204" y2="78" stroke={interiorWallStroke} strokeWidth="2.5" />
              <line x1="136" y1="12" x2="136" y2="64" stroke={interiorWallStroke} strokeWidth="2.5" />
              {renderDoor(136, 78, 14, 'v', 'e', showLabels ? 'MASTER' : '')}
              <line x1="136" y1="78" x2="136" y2={bottomWallY} stroke={interiorWallStroke} strokeWidth="2.5" />

              {renderBed(156, 18, 34, 42, showLabels ? 'KING MASTER' : '')}
              {renderKitchen(18, 16, 52, 16)}

              {/* 8-Person Banquet Dining Table */}
              <rect x="26" y="90" width="48" height="28" rx="3" fill={woodTable} stroke="#451a03" strokeWidth="1" />
              {showLabels && (
                <text x="50" y="126" textAnchor="middle" fontSize="4" fontWeight="bold" fill="#ea580c">
                  8-PERSON BANQUET DINING
                </text>
              )}
            </g>
          )}

          {activePlanId === '1-bed-studio-suite' && (
            <g id="layout-1-bed-studio">
              <line x1="136" y1="12" x2="136" y2="62" stroke={interiorWallStroke} strokeWidth="2.5" />
              {renderDoor(136, 76, 14, 'v', 'e', showLabels ? 'SUITE' : '')}
              <line x1="136" y1="76" x2="136" y2={bottomWallY} stroke={interiorWallStroke} strokeWidth="2.5" />

              {renderBed(156, 18, 34, 42, showLabels ? 'KING MASTER' : '')}

              {/* Executive Work Desk */}
              <rect x="150" y={bottomWallY - 44} width="44" height="18" rx="2" fill="#334155" stroke="#1e293b" strokeWidth="1" />
              {showLabels && (
                <text x="172" y={bottomWallY - 50} textAnchor="middle" fontSize="3.5" fontWeight="bold" fill="#1e293b">
                  WORK DESK &amp; CHAIR
                </text>
              )}

              {renderKitchen(18, 16, 56, 16)}
              <rect x="26" y={bottomWallY - 44} width="36" height="22" rx="3" fill={woodTable} stroke="#451a03" strokeWidth="1" />
            </g>
          )}

          {activePlanId === '4-bed-quad-suite' && (
            <g id="layout-4-bed-quad">
              {is40ft ? (
                /* -------------------------------------------------------------
                   40FT FLAGSHIP 4-BEDROOM EXPANDABLE ARCHITECTURAL LAYOUT:
                   - 3 Windows per side (Rear, Center, Front bays)
                   - Right Wing partitioned into 3 Enclosed Bedroom Suites
                     (Master Suite 1, Bedroom 2, Bedroom 3), each with private
                     door to central corridor and dedicated side sliding window
                   - Left Wing:
                     * Rear Bay (Bay 1): Chef's Kitchen & Dining Area
                     * Middle Bay (Bay 2): Living Room Lounge with 3-Seater Sofa & TV
                     * Front Bay (Bay 3): Enclosed Private Bedroom 4 Suite with
                       its own door, wardrobe, and dedicated side window
                   - Central Transport Spine: Pre-Plumbed Bath Pod + Central Hall
                   ------------------------------------------------------------- */
                <>
                  {/* Right Wing 2 Transverse Partition Walls at Bay Dividers (Y = 74 & Y = 138) */}
                  <line x1="136" y1="74" x2="206" y2="74" stroke={interiorWallStroke} strokeWidth="2.5" />
                  <line x1="136" y1="138" x2="206" y2="138" stroke={interiorWallStroke} strokeWidth="2.5" />

                  {/* Right Spine Wall with 3 Private Bedroom Doors */}
                  <line x1="136" y1="12" x2="136" y2="58" stroke={interiorWallStroke} strokeWidth="2.5" />
                  {renderDoor(136, 72, 14, 'v', 'e', showLabels ? 'BED 1' : '')}
                  <line x1="136" y1="72" x2="136" y2="76" stroke={interiorWallStroke} strokeWidth="2.5" />
                  {renderDoor(136, 76, 14, 'v', 'e', showLabels ? 'BED 2' : '')}
                  <line x1="136" y1="90" x2="136" y2="140" stroke={interiorWallStroke} strokeWidth="2.5" />
                  {renderDoor(136, 140, 14, 'v', 'e', showLabels ? 'BED 3' : '')}
                  <line x1="136" y1="154" x2="136" y2={bottomWallY} stroke={interiorWallStroke} strokeWidth="2.5" />

                  {/* Bedroom 1 (Master Suite, Rear-Right, Bay 1) */}
                  {renderBed(156, 18, 34, 42, showLabels ? 'MASTER BED 1' : '')}
                  <rect x="194" y="24" width="10" height="28" rx="1" fill="#475569" stroke="#334155" strokeWidth="1" />
                  {showLabels && (
                    <text x="173" y="16" textAnchor="middle" fontSize="3.8" fontWeight="bold" fill="#1e293b">
                      MASTER SUITE 1
                    </text>
                  )}

                  {/* Bedroom 2 (Mid-Suite, Bay 2) */}
                  {renderBed(156, 82, 34, 42, showLabels ? 'BEDROOM 2' : '')}
                  <rect x="194" y="88" width="10" height="28" rx="1" fill="#475569" stroke="#334155" strokeWidth="1" />
                  {showLabels && (
                    <text x="173" y="80" textAnchor="middle" fontSize="3.8" fontWeight="bold" fill="#1e293b">
                      BEDROOM 2
                    </text>
                  )}

                  {/* Bedroom 3 (Front-Suite, Bay 3) */}
                  {renderBed(156, 146, 34, 42, showLabels ? 'BEDROOM 3' : '')}
                  <rect x="194" y="152" width="10" height="28" rx="1" fill="#475569" stroke="#334155" strokeWidth="1" />
                  {showLabels && (
                    <text x="173" y="144" textAnchor="middle" fontSize="3.8" fontWeight="bold" fill="#1e293b">
                      BEDROOM 3
                    </text>
                  )}

                  {/* Left Wing Transverse Wall partitioning Bedroom 4 (Y = 138) */}
                  <line x1="14" y1="138" x2="84" y2="138" stroke={interiorWallStroke} strokeWidth="2.5" />

                  {/* Left Spine Wall for Bedroom 4 Door */}
                  <line x1="84" y1="138" x2="84" y2="144" stroke={interiorWallStroke} strokeWidth="2.5" />
                  {renderDoor(84, 144, 14, 'v', 'w', showLabels ? 'BED 4' : '')}
                  <line x1="84" y1="158" x2="84" y2={bottomWallY} stroke={interiorWallStroke} strokeWidth="2.5" />

                  {/* Bedroom 4 (Front-Left Enclosed Suite, Bay 3) */}
                  {renderBed(24, 146, 34, 42, showLabels ? 'BEDROOM 4' : '')}
                  <rect x="68" y="152" width="10" height="28" rx="1" fill="#475569" stroke="#334155" strokeWidth="1" />
                  {showLabels && (
                    <text x="41" y="144" textAnchor="middle" fontSize="3.8" fontWeight="bold" fill="#1e293b">
                      BEDROOM 4
                    </text>
                  )}

                  {/* Left Wing Rear Bay: Chef's Kitchen & Dining Nook */}
                  {renderKitchen(18, 16, 48, 15)}
                  <rect x="28" y="44" width="38" height="20" rx="3" fill={woodTable} stroke="#451a03" strokeWidth="1" />
                  <rect x="34" y="40" width="8" height="3" rx="0.5" fill="#78350f" />
                  <rect x="50" y="40" width="8" height="3" rx="0.5" fill="#78350f" />
                  <rect x="34" y="65" width="8" height="3" rx="0.5" fill="#78350f" />
                  <rect x="50" y="65" width="8" height="3" rx="0.5" fill="#78350f" />
                  {showLabels && (
                    <text x="47" y="38" textAnchor="middle" fontSize="3.8" fontWeight="bold" fill="#1e293b">
                      CHEF&apos;S KITCHEN &amp; DINING
                    </text>
                  )}

                  {/* Left Wing Middle Bay: Living Room Lounge with 3-Seater Sofa & TV */}
                  <rect x="18" y="78" width="58" height="54" rx="3" fill="#e0e7ff" opacity="0.6" />
                  {renderDetailedSofa(20, 84, 14, 42, 'east')}
                  <rect x="42" y="95" width="14" height="20" rx="2" fill={woodTable} stroke="#451a03" strokeWidth="1" />
                  {hasTvConsole && (
                    <rect x="81" y="88" width="3" height="34" rx="1" fill="#0f172a" stroke="#38bdf8" strokeWidth="0.8" />
                  )}
                  {showLabels && (
                    <text x="48" y="76" textAnchor="middle" fontSize="4" fontWeight="bold" fill="#1e293b">
                      LIVING ROOM LOUNGE
                    </text>
                  )}

                  {showLabels && (
                    <text x="110" y={bottomWallY - 20} textAnchor="middle" fontSize="4" fontWeight="bold" fill="#ea580c">
                      FOYER ENTRY
                    </text>
                  )}
                </>
              ) : (
                /* Standard 20ft / 30ft Quad Dormitory Plan */
                <>
                  {/* Transverse Dividers */}
                  <line x1="14" y1={Math.round(bottomWallY / 2)} x2="84" y2={Math.round(bottomWallY / 2)} stroke={interiorWallStroke} strokeWidth="2.5" />
                  <line x1="136" y1={Math.round(bottomWallY / 2)} x2="204" y2={Math.round(bottomWallY / 2)} stroke={interiorWallStroke} strokeWidth="2.5" />

                  {/* Left Spine Wall with 2 Doors */}
                  <line x1="84" y1="12" x2="84" y2={Math.round(bottomWallY / 2) - 18} stroke={interiorWallStroke} strokeWidth="2.5" />
                  {renderDoor(84, Math.round(bottomWallY / 2) - 4, 14, 'v', 'w', showLabels ? 'BED 1' : '')}
                  <line x1="84" y1={Math.round(bottomWallY / 2) - 4} x2="84" y2={Math.round(bottomWallY / 2) + 4} stroke={interiorWallStroke} strokeWidth="2.5" />
                  {renderDoor(84, Math.round(bottomWallY / 2) + 4, 84, Math.round(bottomWallY / 2) + 18, 70, Math.round(bottomWallY / 2) + 4, 1, showLabels ? 'BED 2' : '')}
                  <line x1="84" y1={Math.round(bottomWallY / 2) + 18} x2="84" y2={bottomWallY} stroke={interiorWallStroke} strokeWidth="2.5" />

                  {/* Right Spine Wall with 2 Doors */}
                  <line x1="136" y1="12" x2="136" y2={Math.round(bottomWallY / 2) - 18} stroke={interiorWallStroke} strokeWidth="2.5" />
                  {renderDoor(136, Math.round(bottomWallY / 2) - 4, 14, 'v', 'e', showLabels ? 'BED 3' : '')}
                  <line x1="136" y1={Math.round(bottomWallY / 2) - 4} x2="136" y2={Math.round(bottomWallY / 2) + 4} stroke={interiorWallStroke} strokeWidth="2.5" />
                  {renderDoor(136, Math.round(bottomWallY / 2) + 4, 136, Math.round(bottomWallY / 2) + 18, 150, Math.round(bottomWallY / 2) + 4, 0, showLabels ? 'BED 4' : '')}
                  <line x1="136" y1={Math.round(bottomWallY / 2) + 18} x2="136" y2={bottomWallY} stroke={interiorWallStroke} strokeWidth="2.5" />

                  {renderBed(34, 18, 32, 38, showLabels ? 'BED 1' : '')}
                  {renderBed(34, bottomWallY - 46, 32, 38, showLabels ? 'BED 2' : '')}
                  {renderBed(156, 18, 32, 38, showLabels ? 'BED 3' : '')}
                  {renderBed(156, bottomWallY - 46, 32, 38, showLabels ? 'BED 4' : '')}
                  {showLabels && (
                    <text x="110" y={bottomWallY / 2 + 3} textAnchor="middle" fontSize="4.5" fontWeight="bold" fill="#ea580c">
                      HALLWAY SPINE
                    </text>
                  )}
                </>
              )}
            </g>
          )}
        </g>
      </svg>
    </div>
  );
}
