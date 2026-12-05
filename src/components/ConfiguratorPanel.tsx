import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  CustomizationState,
  HomeModelId,
  WallCladdingId,
  InteriorWallId,
  GlazingId,
  LightingPackageId,
  ElectricalTierId,
  FlooringId,
  RoofOptionId,
  ContainerWindowSize,
  FloorPlanId,
  CurtainStyleId,
  VenetianBlindColorId,
} from '../types';
import { BASE_MODELS } from '../data/models';
import {
  INTERIOR_WALL_OPTIONS,
  INTERIOR_DOOR_OPTIONS,
  BATHROOM_DOOR_OPTIONS,
  FLOOR_PLAN_OPTIONS,
  CONTAINER_WINDOW_SIZE_OPTIONS,
  CONTAINER_WINDOW_SLOTS,
  ContainerWindowSlotKey,
  CURTAIN_STYLE_OPTIONS,
  VENETIAN_BLIND_COLORS,
  getContainerWindowsExtraCost,
  resolveContainerWindowsConfig,
} from '../data/options';
import { FloorPlanDiagram } from './FloorPlanDiagram';
import { SpecialModelRequestModal } from './SpecialModelRequestModal';
import { useAppConfig } from '../context/AppConfigContext';
import { formatCurrency } from '../utils/currency';
import { getItemPriceForModel, getItemUnitSpec } from '../utils/pricingCalculator';
import {
  Home,
  Layers,
  Sparkles,
  Zap,
  Grid,
  SunMedium,
  Check,
  Plus,
  HelpCircle,
  Sliders,
  ChevronDown,
  Info,
  Box,
  Compass,
  CheckCircle2,
  Filter,
  Tv,
  Bed,
  Bath,
  Utensils,
  Maximize2,
  Shield,
  Tag,
  Eye,
  LayoutGrid,
  ChevronLeft,
  ChevronRight,
  ArrowRight,
  X,
  DoorOpen,
} from 'lucide-react';

export function DoorWindowDiagram({ id }: { id: string }) {
  switch (id) {
    case 'casement-window':
      return (
        <svg viewBox="0 0 80 64" className="w-full h-full drop-shadow-xs">
          <rect x="4" y="6" width="72" height="50" rx="3" fill="#1e293b" />
          <rect x="7" y="9" width="31" height="44" rx="1.5" fill="#bae6fd" opacity="0.85" />
          <rect x="42" y="9" width="31" height="44" rx="1.5" fill="#bae6fd" opacity="0.85" />
          {/* Left sash open outward perspective */}
          <polygon points="7,9 33,13 33,49 7,53" fill="#e0f2fe" stroke="#0f172a" strokeWidth="2.5" />
          <line x1="7" y1="9" x2="33" y2="13" stroke="#f59e0b" strokeWidth="2" />
          <line x1="7" y1="53" x2="33" y2="49" stroke="#f59e0b" strokeWidth="2" />
          <line x1="30" y1="28" x2="30" y2="34" stroke="#ef4444" strokeWidth="3" strokeLinecap="round" />
          <line x1="39.5" y1="6" x2="39.5" y2="56" stroke="#0f172a" strokeWidth="3" />
          {/* Window Sill */}
          <rect x="2" y="55" width="76" height="5" rx="1" fill="#475569" />
        </svg>
      );
    case 'sliding-window':
      return (
        <svg viewBox="0 0 80 64" className="w-full h-full drop-shadow-xs">
          <rect x="4" y="6" width="72" height="50" rx="3" fill="#1e293b" />
          <rect x="8" y="10" width="34" height="42" rx="1.5" fill="#bae6fd" opacity="0.85" />
          <rect x="38" y="10" width="34" height="42" rx="1.5" fill="#93c5fd" opacity="0.9" />
          {/* Overlap stile */}
          <rect x="37" y="8" width="6" height="46" fill="#334155" />
          <line x1="38" y1="28" x2="38" y2="34" stroke="#94a3b8" strokeWidth="2" strokeLinecap="round" />
          {/* Sliding direction arrows */}
          <path d="M18 31 L26 31 M22 28 L18 31 L22 34" stroke="#0284c7" strokeWidth="2" strokeLinecap="round" />
          <path d="M62 31 L54 31 M58 28 L62 31 L58 34" stroke="#0284c7" strokeWidth="2" strokeLinecap="round" />
          {/* Window Sill */}
          <rect x="2" y="55" width="76" height="5" rx="1" fill="#475569" />
        </svg>
      );
    case 'tophanging-window':
      return (
        <svg viewBox="0 0 80 64" className="w-full h-full drop-shadow-xs">
          <rect x="8" y="6" width="64" height="50" rx="3" fill="#1e293b" />
          <rect x="12" y="10" width="56" height="42" fill="#94a3b8" opacity="0.3" />
          {/* Awning kicked outward at bottom */}
          <polygon points="12,10 68,10 73,46 7,46" fill="#bae6fd" stroke="#0f172a" strokeWidth="2.5" />
          <line x1="12" y1="10" x2="68" y2="10" stroke="#f59e0b" strokeWidth="3" />
          {/* Scissor stay bars */}
          <line x1="12" y1="10" x2="7" y2="46" stroke="#64748b" strokeWidth="1.5" strokeDasharray="2 2" />
          <line x1="68" y1="10" x2="73" y2="46" stroke="#64748b" strokeWidth="1.5" strokeDasharray="2 2" />
          <circle cx="40" cy="43" r="3" fill="#ef4444" />
          {/* Window Sill */}
          <rect x="4" y="55" width="72" height="5" rx="1" fill="#475569" />
        </svg>
      );
    case 'overhanging-window':
      return (
        <svg viewBox="0 0 80 64" className="w-full h-full drop-shadow-xs">
          <rect x="8" y="6" width="64" height="50" rx="3" fill="#1e293b" />
          <rect x="12" y="10" width="56" height="42" fill="#94a3b8" opacity="0.3" />
          {/* Hopper tilted inward from top */}
          <polygon points="7,16 73,16 68,52 12,52" fill="#bae6fd" stroke="#0f172a" strokeWidth="2.5" />
          <line x1="12" y1="52" x2="68" y2="52" stroke="#f59e0b" strokeWidth="3" />
          <circle cx="40" cy="19" r="3" fill="#ef4444" />
          {/* Window Sill */}
          <rect x="4" y="55" width="72" height="5" rx="1" fill="#475569" />
        </svg>
      );
    case 'broken-bridge-sliding-door':
      return (
        <svg viewBox="0 0 80 64" className="w-full h-full drop-shadow-xs">
          <rect x="12" y="4" width="56" height="55" rx="2" fill="#1e293b" />
          <rect x="15" y="7" width="25" height="49" fill="#bae6fd" opacity="0.85" />
          <rect x="39" y="7" width="26" height="49" fill="#93c5fd" opacity="0.9" />
          {/* Handle */}
          <rect x="36" y="23" width="3.5" height="18" rx="1.5" fill="#f8fafc" stroke="#334155" strokeWidth="0.8" />
          {/* Overlap */}
          <line x1="39.5" y1="4" x2="39.5" y2="59" stroke="#0f172a" strokeWidth="2.5" />
          {/* Canopy & Threshold */}
          <rect x="10" y="58" width="60" height="4" rx="1" fill="#64748b" />
          <rect x="10" y="2" width="60" height="3" rx="1" fill="#334155" />
        </svg>
      );
    case 'broken-bridge-double-door':
      return (
        <svg viewBox="0 0 80 64" className="w-full h-full drop-shadow-xs">
          <rect x="12" y="4" width="56" height="55" rx="2" fill="#1e293b" />
          <rect x="15" y="7" width="24" height="44" fill="#bae6fd" opacity="0.85" />
          <rect x="41" y="7" width="24" height="44" fill="#bae6fd" opacity="0.85" />
          {/* Center Astragal */}
          <line x1="40" y1="4" x2="40" y2="59" stroke="#0f172a" strokeWidth="2.5" />
          {/* Bottom kick rail */}
          <rect x="15" y="51" width="24" height="5" fill="#334155" />
          <rect x="41" y="51" width="24" height="5" fill="#334155" />
          {/* Dual French Handles */}
          <line x1="35" y1="31" x2="38.5" y2="31" stroke="#f8fafc" strokeWidth="2.5" strokeLinecap="round" />
          <line x1="45" y1="31" x2="41.5" y2="31" stroke="#f8fafc" strokeWidth="2.5" strokeLinecap="round" />
          {/* Hinges */}
          <rect x="11" y="11" width="2" height="4" fill="#94a3b8" />
          <rect x="11" y="45" width="2" height="4" fill="#94a3b8" />
          <rect x="67" y="11" width="2" height="4" fill="#94a3b8" />
          <rect x="67" y="45" width="2" height="4" fill="#94a3b8" />
          {/* Threshold */}
          <rect x="10" y="58" width="60" height="4" rx="1" fill="#64748b" />
        </svg>
      );
    case 'aluminum-alloy-double-door':
      return (
        <svg viewBox="0 0 80 64" className="w-full h-full drop-shadow-xs">
          <rect x="12" y="4" width="56" height="55" rx="2" fill="#18181b" stroke="#3f3f46" strokeWidth="2" />
          <rect x="16" y="8" width="22" height="47" fill="#bae6fd" opacity="0.85" />
          <rect x="42" y="8" width="22" height="47" fill="#bae6fd" opacity="0.85" />
          {/* Divided Lites (Muntin Grid in architectural dark metal) */}
          <line x1="27" y1="8" x2="27" y2="55" stroke="#27272a" strokeWidth="2" />
          <line x1="53" y1="8" x2="53" y2="55" stroke="#27272a" strokeWidth="2" />
          <line x1="16" y1="23" x2="38" y2="23" stroke="#27272a" strokeWidth="2" />
          <line x1="16" y1="39" x2="38" y2="39" stroke="#27272a" strokeWidth="2" />
          <line x1="42" y1="23" x2="64" y2="23" stroke="#27272a" strokeWidth="2" />
          <line x1="42" y1="39" x2="64" y2="39" stroke="#27272a" strokeWidth="2" />
          {/* Center line & Handles */}
          <line x1="40" y1="4" x2="40" y2="59" stroke="#09090b" strokeWidth="2" />
          <circle cx="36" cy="31" r="2" fill="#e4e4e7" />
          <circle cx="44" cy="31" r="2" fill="#e4e4e7" />
          {/* Threshold */}
          <rect x="10" y="58" width="60" height="4" rx="1" fill="#3f3f46" />
        </svg>
      );
    case 'kfc-double-door':
      return (
        <svg viewBox="0 0 80 64" className="w-full h-full drop-shadow-xs">
          <rect x="12" y="4" width="56" height="55" rx="2" fill="#1e293b" />
          <rect x="15" y="7" width="24" height="40" fill="#bae6fd" opacity="0.85" />
          <rect x="41" y="7" width="24" height="40" fill="#bae6fd" opacity="0.85" />
          {/* Commercial Stainless Kickplates */}
          <rect x="15" y="47" width="24" height="9" fill="#94a3b8" />
          <rect x="41" y="47" width="24" height="9" fill="#94a3b8" />
          {/* Overhead Closer Box */}
          <rect x="22" y="5" width="36" height="4" rx="1" fill="#64748b" />
          {/* KFC Long Vertical Push-Pull Bars */}
          <line x1="36" y1="16" x2="36" y2="45" stroke="#f8fafc" strokeWidth="3" strokeLinecap="round" />
          <line x1="44" y1="16" x2="44" y2="45" stroke="#f8fafc" strokeWidth="3" strokeLinecap="round" />
          {/* Center Line */}
          <line x1="40" y1="4" x2="40" y2="59" stroke="#0f172a" strokeWidth="2.5" />
          {/* Threshold */}
          <rect x="10" y="58" width="60" height="4" rx="1" fill="#64748b" />
        </svg>
      );
    case 'broken-bridge-grille-door':
      return (
        <svg viewBox="0 0 80 64" className="w-full h-full drop-shadow-xs">
          <rect x="12" y="4" width="56" height="55" rx="2" fill="#ffffff" stroke="#94a3b8" strokeWidth="2" />
          <rect x="16" y="8" width="48" height="47" fill="#bae6fd" opacity="0.85" />
          {/* Security Vertical Grilles */}
          <line x1="22" y1="8" x2="22" y2="55" stroke="#475569" strokeWidth="2" />
          <line x1="28" y1="8" x2="28" y2="55" stroke="#475569" strokeWidth="2" />
          <line x1="34" y1="8" x2="34" y2="55" stroke="#475569" strokeWidth="2" />
          <line x1="40" y1="8" x2="40" y2="55" stroke="#475569" strokeWidth="2" />
          <line x1="46" y1="8" x2="46" y2="55" stroke="#475569" strokeWidth="2" />
          <line x1="52" y1="8" x2="52" y2="55" stroke="#475569" strokeWidth="2" />
          <line x1="58" y1="8" x2="58" y2="55" stroke="#475569" strokeWidth="2" />
          {/* Horizontal crossbar & lock */}
          <line x1="16" y1="31" x2="64" y2="31" stroke="#334155" strokeWidth="3" />
          <rect x="58" y="29" width="3" height="8" rx="1" fill="#f59e0b" />
          {/* Threshold */}
          <rect x="10" y="58" width="60" height="4" rx="1" fill="#cbd5e1" />
        </svg>
      );
    case 'room-solid-flush-oak':
      return (
        <svg viewBox="0 0 80 64" className="w-full h-full drop-shadow-xs">
          <rect x="20" y="4" width="40" height="56" rx="1.5" fill="#92400e" />
          <rect x="23" y="7" width="34" height="52" fill="#d97706" />
          <rect x="23" y="7" width="34" height="52" fill="#f59e0b" opacity="0.25" />
          {/* Wood grain vertical lines */}
          <line x1="30" y1="9" x2="30" y2="57" stroke="#b45309" strokeWidth="1" opacity="0.5" />
          <line x1="40" y1="9" x2="40" y2="57" stroke="#b45309" strokeWidth="1" opacity="0.4" />
          <line x1="50" y1="9" x2="50" y2="57" stroke="#b45309" strokeWidth="1" opacity="0.5" />
          {/* Matte black lever handle */}
          <circle cx="52" cy="34" r="2" fill="#18181b" />
          <line x1="47" y1="34" x2="53" y2="34" stroke="#18181b" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );
    case 'room-modern-grooved-white':
      return (
        <svg viewBox="0 0 80 64" className="w-full h-full drop-shadow-xs">
          <rect x="20" y="4" width="40" height="56" rx="1.5" fill="#cbd5e1" />
          <rect x="23" y="7" width="34" height="52" fill="#ffffff" stroke="#e2e8f0" strokeWidth="1" />
          {/* 4 horizontal CNC routing grooves */}
          <line x1="25" y1="18" x2="55" y2="18" stroke="#94a3b8" strokeWidth="1.5" />
          <line x1="25" y1="27" x2="55" y2="27" stroke="#94a3b8" strokeWidth="1.5" />
          <line x1="25" y1="39" x2="55" y2="39" stroke="#94a3b8" strokeWidth="1.5" />
          <line x1="25" y1="48" x2="55" y2="48" stroke="#94a3b8" strokeWidth="1.5" />
          {/* Matte black handle */}
          <line x1="47" y1="33" x2="53" y2="33" stroke="#18181b" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );
    case 'room-matte-black-shaker':
      return (
        <svg viewBox="0 0 80 64" className="w-full h-full drop-shadow-xs">
          <rect x="20" y="4" width="40" height="56" rx="1.5" fill="#09090b" />
          <rect x="23" y="7" width="34" height="52" fill="#18181b" />
          {/* 3-panel shaker recess */}
          <rect x="27" y="10" width="26" height="13" rx="0.8" fill="#27272a" stroke="#3f3f46" strokeWidth="1" />
          <rect x="27" y="26" width="26" height="14" rx="0.8" fill="#27272a" stroke="#3f3f46" strokeWidth="1" />
          <rect x="27" y="43" width="26" height="12" rx="0.8" fill="#27272a" stroke="#3f3f46" strokeWidth="1" />
          <line x1="47" y1="33" x2="53" y2="33" stroke="#d4d4d8" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'room-walnut-vertical-slat':
      return (
        <svg viewBox="0 0 80 64" className="w-full h-full drop-shadow-xs">
          <rect x="20" y="4" width="40" height="56" rx="1.5" fill="#3b2313" />
          <rect x="23" y="7" width="34" height="52" fill="#5c3c24" />
          {/* Vertical fluted slats + brass accent inlay */}
          <line x1="27" y1="8" x2="27" y2="58" stroke="#3b2313" strokeWidth="1.8" />
          <line x1="31" y1="8" x2="31" y2="58" stroke="#3b2313" strokeWidth="1.8" />
          <line x1="35" y1="8" x2="35" y2="58" stroke="#3b2313" strokeWidth="1.8" />
          <line x1="39" y1="8" x2="39" y2="58" stroke="#f59e0b" strokeWidth="1.6" />
          <line x1="43" y1="8" x2="43" y2="58" stroke="#3b2313" strokeWidth="1.8" />
          <line x1="47" y1="33" x2="53" y2="33" stroke="#fbbf24" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );
    case 'room-steel-wood-armored':
      return (
        <svg viewBox="0 0 80 64" className="w-full h-full drop-shadow-xs">
          <rect x="19" y="4" width="42" height="56" rx="1.5" fill="#334155" />
          <rect x="23" y="7" width="34" height="52" fill="#7c5338" stroke="#475569" strokeWidth="1.5" />
          {/* Armored triple hinges & multi-point lock */}
          <rect x="21" y="12" width="3" height="6" fill="#94a3b8" />
          <rect x="21" y="29" x2="24" width="3" height="6" fill="#94a3b8" />
          <rect x="21" y="46" width="3" height="6" fill="#94a3b8" />
          <rect x="27" y="12" width="26" height="42" fill="none" stroke="#451a03" strokeWidth="1.5" />
          <rect x="50" y="29" width="4" height="10" rx="1" fill="#e2e8f0" />
        </svg>
      );
    case 'room-glass-inlay-loft':
      return (
        <svg viewBox="0 0 80 64" className="w-full h-full drop-shadow-xs">
          <rect x="20" y="4" width="40" height="56" rx="1.5" fill="#18181b" />
          <rect x="24" y="8" width="32" height="50" fill="#e2e8f0" />
          {/* Frosted glass muntin bars */}
          <line x1="24" y1="21" x2="56" y2="21" stroke="#18181b" strokeWidth="2" />
          <line x1="24" y1="34" x2="56" y2="34" stroke="#18181b" strokeWidth="2" />
          <line x1="24" y1="46" x2="56" y2="46" stroke="#18181b" strokeWidth="2" />
          <line x1="48" y1="31" x2="54" y2="31" stroke="#09090b" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );
    case 'room-barn-sliding-black':
      return (
        <svg viewBox="0 0 80 64" className="w-full h-full drop-shadow-xs">
          {/* Exposed top sliding rail + rollers */}
          <rect x="8" y="6" width="64" height="3.5" rx="1" fill="#18181b" />
          <circle cx="28" cy="7.5" r="3" fill="#52525b" stroke="#09090b" strokeWidth="1" />
          <circle cx="52" cy="7.5" r="3" fill="#52525b" stroke="#09090b" strokeWidth="1" />
          <rect x="22" y="10" width="36" height="49" fill="#92400e" stroke="#451a03" strokeWidth="1.2" />
          {/* Z-brace barn detail */}
          <line x1="24" y1="12" x2="56" y2="57" stroke="#78350f" strokeWidth="2.5" />
          <rect x="24" y="11" width="32" height="47" fill="none" stroke="#78350f" strokeWidth="2" />
          <rect x="51" y="30" width="2.5" height="10" rx="1" fill="#18181b" />
        </svg>
      );
    case 'room-pocket-sliding-oak':
      return (
        <svg viewBox="0 0 80 64" className="w-full h-full drop-shadow-xs">
          {/* Wall pocket cavity on left */}
          <rect x="8" y="5" width="28" height="55" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="1.2" />
          <rect x="24" y="8" width="32" height="51" fill="#c89f72" stroke="#78350f" strokeWidth="1.2" />
          <line x1="36" y1="5" x2="64" y2="5" stroke="#475569" strokeWidth="2.5" />
          {/* Flush pull + pocket arrow */}
          <rect x="50" y="29" width="2.5" height="9" rx="0.8" fill="#18181b" />
          <path d="M42 33 L32 33 M36 29 L32 33 L36 37" stroke="#0f172a" strokeWidth="2" strokeLinecap="round" fill="none" />
        </svg>
      );
    case 'room-invisible-flush-wall':
      return (
        <svg viewBox="0 0 80 64" className="w-full h-full drop-shadow-xs">
          {/* Seamless wall with ultra-thin reveal seam */}
          <rect x="8" y="5" width="64" height="55" fill="#f1f5f9" />
          <rect x="22" y="7" width="36" height="53" fill="#ffffff" stroke="#94a3b8" strokeWidth="1" strokeDasharray="3 1.5" />
          <line x1="49" y1="33" x2="54" y2="33" stroke="#334155" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'room-solid-hardwood-teak':
      return (
        <svg viewBox="0 0 80 64" className="w-full h-full drop-shadow-xs">
          <rect x="19" y="4" width="42" height="56" rx="1.5" fill="#451a03" />
          <rect x="23" y="7" width="34" height="52" fill="#7c4722" />
          <rect x="27" y="11" width="26" height="20" rx="1" fill="#6b3a19" stroke="#9a5c32" strokeWidth="1" />
          <rect x="27" y="35" width="26" height="20" rx="1" fill="#6b3a19" stroke="#9a5c32" strokeWidth="1" />
          <line x1="47" y1="33" x2="53" y2="33" stroke="#fbbf24" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );
    case 'bath-wpc-waterproof-white':
      return (
        <svg viewBox="0 0 80 64" className="w-full h-full drop-shadow-xs">
          <rect x="20" y="4" width="40" height="56" rx="1.5" fill="#cbd5e1" />
          <rect x="23" y="7" width="34" height="52" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1" />
          <rect x="28" y="11" width="24" height="44" rx="1" fill="none" stroke="#e2e8f0" strokeWidth="1.5" />
          {/* Privacy occupancy badge */}
          <circle cx="51" cy="36" r="2.2" fill="#10b981" stroke="#0f172a" strokeWidth="0.8" />
          <line x1="47" y1="31" x2="53" y2="31" stroke="#334155" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'bath-alu-frosted-glass':
      return (
        <svg viewBox="0 0 80 64" className="w-full h-full drop-shadow-xs">
          <rect x="20" y="4" width="40" height="56" rx="1.5" fill="#18181b" />
          <rect x="24" y="8" width="32" height="50" fill="#e2e8f0" />
          <rect x="27" y="11" width="26" height="44" fill="#cbd5e1" opacity="0.6" stroke="#94a3b8" strokeWidth="1" strokeDasharray="2 2" />
          <circle cx="51" cy="36" r="2" fill="#ef4444" />
          <line x1="47" y1="31" x2="53" y2="31" stroke="#18181b" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );
    case 'bath-wpc-louver-vent':
      return (
        <svg viewBox="0 0 80 64" className="w-full h-full drop-shadow-xs">
          <rect x="20" y="4" width="40" height="56" rx="1.5" fill="#94a3b8" />
          <rect x="23" y="7" width="34" height="52" fill="#f1f5f9" />
          {/* Upper privacy panel + bottom ventilation louvers */}
          <rect x="27" y="10" width="26" height="24" fill="#e2e8f0" stroke="#cbd5e1" strokeWidth="1" />
          <line x1="27" y1="40" x2="53" y2="40" stroke="#475569" strokeWidth="1.8" />
          <line x1="27" y1="44" x2="53" y2="44" stroke="#475569" strokeWidth="1.8" />
          <line x1="27" y1="48" x2="53" y2="48" stroke="#475569" strokeWidth="1.8" />
          <line x1="27" y1="52" x2="53" y2="52" stroke="#475569" strokeWidth="1.8" />
          <line x1="47" y1="34" x2="53" y2="34" stroke="#18181b" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'bath-recessed-morandi-grey':
      return (
        <svg viewBox="0 0 80 64" className="w-full h-full drop-shadow-xs">
          <rect x="20" y="4" width="40" height="56" rx="1.5" fill="#475569" />
          <rect x="23" y="7" width="34" height="52" fill="#64748b" />
          <rect x="28" y="12" width="24" height="42" rx="1" fill="#94a3b8" opacity="0.4" stroke="#cbd5e1" strokeWidth="1" />
          <line x1="47" y1="33" x2="53" y2="33" stroke="#0f172a" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );
    case 'bath-titanium-magnesium-alloy':
      return (
        <svg viewBox="0 0 80 64" className="w-full h-full drop-shadow-xs">
          <rect x="20" y="4" width="40" height="56" rx="1.5" fill="#27272a" />
          <rect x="24" y="8" width="32" height="50" fill="#52525b" opacity="0.85" />
          <line x1="26" y1="10" x2="54" y2="10" stroke="#a1a1aa" strokeWidth="1" opacity="0.6" />
          <line x1="47" y1="33" x2="53" y2="33" stroke="#e4e4e7" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'bath-fluted-reeded-glass':
      return (
        <svg viewBox="0 0 80 64" className="w-full h-full drop-shadow-xs">
          <rect x="20" y="4" width="40" height="56" rx="1.5" fill="#09090b" />
          <rect x="23" y="7" width="34" height="52" fill="#e2e8f0" />
          {/* Vertical fluted/reeded glass ridges */}
          {[26, 29, 32, 35, 38, 41, 44, 47, 50, 53].map((x) => (
            <line key={x} x1={x} y1="7" x2={x} y2="59" stroke="#94a3b8" strokeWidth="1.2" />
          ))}
          <line x1="47" y1="33" x2="53" y2="33" stroke="#09090b" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );
    case 'bath-pocket-sliding-wetroom':
      return (
        <svg viewBox="0 0 80 64" className="w-full h-full drop-shadow-xs">
          <rect x="9" y="5" width="26" height="55" fill="#cbd5e1" stroke="#64748b" strokeWidth="1.2" />
          <rect x="25" y="8" width="31" height="51" fill="#1e293b" />
          <rect x="28" y="11" width="25" height="45" fill="#e2e8f0" opacity="0.9" />
          <path d="M45 33 L35 33 M39 29 L35 33 L39 37" stroke="#0f172a" strokeWidth="2" strokeLinecap="round" fill="none" />
        </svg>
      );
    case 'bath-pdlc-smart-privacy':
      return (
        <svg viewBox="0 0 80 64" className="w-full h-full drop-shadow-xs">
          <rect x="20" y="4" width="40" height="56" rx="1.5" fill="#0f172a" />
          <rect x="24" y="8" width="32" height="50" fill="#bae6fd" opacity="0.85" />
          <polygon points="40,8 56,8 56,58 24,58" fill="#cbd5e1" opacity="0.7" />
          <path d="M41 24 L37 33 L42 33 L39 42" stroke="#f59e0b" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 80 64" className="w-full h-full drop-shadow-xs">
          <rect x="12" y="6" width="56" height="50" rx="3" fill="#1e293b" />
          <rect x="15" y="9" width="50" height="44" rx="1.5" fill="#bae6fd" opacity="0.9" />
          <circle cx="40" cy="31" r="12" fill="none" stroke="#0284c7" strokeWidth="2" strokeDasharray="3 3" />
        </svg>
      );
  }
}

export function CurtainStyleDiagram({
  id,
  venetianColor = 'natural-oak',
}: {
  id: string;
  venetianColor?: VenetianBlindColorId;
}) {
  switch (id) {
    case 'venetian-blind': {
      const palette =
        venetianColor === 'white'
          ? { slat: '#ffffff', stroke: '#cbd5e1', rail: '#f8fafc', cord: '#94a3b8', wand: '#cbd5e1' }
          : venetianColor === 'walnut'
          ? { slat: '#6f4a2e', stroke: '#452b18', rail: '#452b18', cord: '#334155', wand: '#1e293b' }
          : venetianColor === 'charcoal'
          ? { slat: '#27272a', stroke: '#09090b', rail: '#18181b', cord: '#52525b', wand: '#18181b' }
          : { slat: '#d7b68d', stroke: '#855b36', rail: '#7c5634', cord: '#475569', wand: '#334155' };
      return (
        <svg viewBox="0 0 80 64" className="w-full h-full drop-shadow-xs">
          <rect x="8" y="8" width="64" height="48" rx="2.5" fill="#1e293b" />
          <rect x="11" y="11" width="58" height="42" rx="1.5" fill="#e0f2fe" />
          {/* Headrail */}
          <rect x="10" y="9" width="60" height="5" rx="1" fill={palette.rail} stroke={palette.stroke} strokeWidth="0.4" />
          {/* Horizontal Venetian Blind Slats */}
          {[16, 20, 24, 28, 32, 36, 40, 44].map((y) => (
            <rect key={y} x="13" y={y} width="54" height="2.4" rx="0.6" fill={palette.slat} stroke={palette.stroke} strokeWidth="0.45" />
          ))}
          {/* Ladder Cords & Tilt Wand */}
          <line x1="25" y1="14" x2="25" y2="47" stroke={palette.cord} strokeWidth="1" />
          <line x1="55" y1="14" x2="55" y2="47" stroke={palette.cord} strokeWidth="1" />
          <line x1="65" y1="14" x2="65" y2="39" stroke={palette.wand} strokeWidth="1.5" strokeLinecap="round" />
          <rect x="13" y="47" width="54" height="3" rx="0.8" fill={palette.rail} stroke={palette.stroke} strokeWidth="0.4" />
        </svg>
      );
    }
    case 'blackout-drapery':
      return (
        <svg viewBox="0 0 80 64" className="w-full h-full drop-shadow-xs">
          <rect x="10" y="10" width="60" height="46" rx="2" fill="#e0f2fe" stroke="#1e293b" strokeWidth="2.5" />
          {/* Architectural Track Rod */}
          <line x1="4" y1="7" x2="76" y2="7" stroke="#0f172a" strokeWidth="2.5" strokeLinecap="round" />
          {/* Left & Right Blackout Pleated Drapes */}
          <rect x="8" y="8" width="22" height="50" rx="1.5" fill="#334155" />
          <rect x="50" y="8" width="22" height="50" rx="1.5" fill="#334155" />
          {[12, 17, 22, 27].map((x) => (
            <line key={x} x1={x} y1="8" x2={x} y2="58" stroke="#1e293b" strokeWidth="1.3" />
          ))}
          {[54, 59, 64, 69].map((x) => (
            <line key={x} x1={x} y1="8" x2={x} y2="58" stroke="#1e293b" strokeWidth="1.3" />
          ))}
        </svg>
      );
    case 'dual-sheer-blackout':
      return (
        <svg viewBox="0 0 80 64" className="w-full h-full drop-shadow-xs">
          <rect x="10" y="10" width="60" height="46" rx="2" fill="#e0f2fe" stroke="#1e293b" strokeWidth="2.5" />
          <line x1="4" y1="7" x2="76" y2="7" stroke="#0f172a" strokeWidth="2.5" strokeLinecap="round" />
          {/* Inner Sheer Veil */}
          <rect x="14" y="9" width="52" height="48" fill="#faf7f2" opacity="0.72" />
          {[22, 28, 34, 40, 46, 52, 58].map((x) => (
            <line key={x} x1={x} y1="9" x2={x} y2="57" stroke="#cbd5e1" strokeWidth="1" />
          ))}
          {/* Outer Heavy Drape Stacks */}
          <rect x="8" y="8" width="16" height="50" rx="1.5" fill="#57534e" />
          <rect x="56" y="8" width="16" height="50" rx="1.5" fill="#57534e" />
        </svg>
      );
    case 'roman-linen-shade':
      return (
        <svg viewBox="0 0 80 64" className="w-full h-full drop-shadow-xs">
          <rect x="10" y="9" width="60" height="47" rx="2.5" fill="#1e293b" />
          <rect x="13" y="12" width="54" height="41" rx="1.5" fill="#e0f2fe" />
          {/* Stacked Horizontal Roman Folds */}
          <rect x="13" y="12" width="54" height="24" fill="#ece6da" />
          {[18, 24, 30, 36].map((y) => (
            <line key={y} x1="13" y1={y} x2="67" y2={y} stroke="#a8a29e" strokeWidth="1.3" />
          ))}
          <rect x="13" y="35" width="54" height="2.5" fill="#78716c" />
        </svg>
      );
    case 'sheer-linen-curtain':
    default:
      return (
        <svg viewBox="0 0 80 64" className="w-full h-full drop-shadow-xs">
          <rect x="10" y="10" width="60" height="46" rx="2" fill="#bae6fd" opacity="0.8" stroke="#1e293b" strokeWidth="2.5" />
          <line x1="4" y1="7" x2="76" y2="7" stroke="#0f172a" strokeWidth="2.5" strokeLinecap="round" />
          {/* Translucent Ripple-Fold Linen Side Panels */}
          <rect x="8" y="8" width="21" height="50" rx="1.5" fill="#faf7f0" opacity="0.92" stroke="#d6d3d1" strokeWidth="0.8" />
          <rect x="51" y="8" width="21" height="50" rx="1.5" fill="#faf7f0" opacity="0.92" stroke="#d6d3d1" strokeWidth="0.8" />
          {[13, 18, 23].map((x) => (
            <line key={x} x1={x} y1="8" x2={x} y2="58" stroke="#d6d3d1" strokeWidth="1.2" />
          ))}
          {[56, 61, 66].map((x) => (
            <line key={x} x1={x} y1="8" x2={x} y2="58" stroke="#d6d3d1" strokeWidth="1.2" />
          ))}
        </svg>
      );
  }
}

interface AddonInfoHighlight {
  label: string;
  value: string;
}

interface AddonInfoButtonProps {
  title: string;
  badge?: string;
  sizeLabel?: string;
  priceLabel?: string;
  description: string;
  specDetail?: string;
  highlights?: AddonInfoHighlight[];
  imageUrl?: string;
  imageAlt?: string;
  footerHint?: string;
}

const AddonInfoButton: React.FC<AddonInfoButtonProps> = ({
  title,
  badge,
  sizeLabel,
  priceLabel,
  description,
  specDetail,
  highlights,
  imageUrl,
  imageAlt,
  footerHint,
}) => {
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const closeTimerRef = useRef<number | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [isPinned, setIsPinned] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number; placement: 'top' | 'bottom' }>({
    top: 0,
    left: 0,
    placement: 'bottom',
  });

  const updatePosition = useCallback(() => {
    const btn = buttonRef.current;
    if (!btn || typeof window === 'undefined') return;
    const rect = btn.getBoundingClientRect();
    const bubbleWidth = Math.min(312, window.innerWidth - 24);
    const estimatedHeight = 250;
    const spaceBelow = window.innerHeight - rect.bottom;
    const placement: 'top' | 'bottom' =
      spaceBelow < estimatedHeight && rect.top > estimatedHeight ? 'top' : 'bottom';
    const rawLeft = rect.left + rect.width / 2 - bubbleWidth / 2;
    const clampedLeft = Math.max(12, Math.min(rawLeft, window.innerWidth - bubbleWidth - 12));
    const top = placement === 'bottom' ? rect.bottom + 8 : rect.top - 8;
    setCoords({ top, left: clampedLeft, placement });
  }, []);

  const clearCloseTimer = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const handleOpen = () => {
    clearCloseTimer();
    updatePosition();
    setIsOpen(true);
  };

  const handleDelayedClose = () => {
    if (isPinned) return;
    clearCloseTimer();
    closeTimerRef.current = window.setTimeout(() => {
      setIsOpen(false);
    }, 120);
  };

  useEffect(() => {
    if (!isOpen) return;
    updatePosition();
    const handleScrollOrResize = () => updatePosition();
    const handleDocPointerDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (buttonRef.current?.contains(target)) return;
      if (target?.closest('[data-addon-info-bubble="true"]')) return;
      setIsPinned(false);
      setIsOpen(false);
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsPinned(false);
        setIsOpen(false);
      }
    };
    window.addEventListener('scroll', handleScrollOrResize, true);
    window.addEventListener('resize', handleScrollOrResize);
    document.addEventListener('mousedown', handleDocPointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('scroll', handleScrollOrResize, true);
      window.removeEventListener('resize', handleScrollOrResize);
      document.removeEventListener('mousedown', handleDocPointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, updatePosition]);

  useEffect(() => {
    return () => clearCloseTimer();
  }, []);

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-label={`More info about ${title}`}
        aria-expanded={isOpen}
        onMouseEnter={handleOpen}
        onMouseLeave={handleDelayedClose}
        onFocus={handleOpen}
        onBlur={() => {
          if (!isPinned) setIsOpen(false);
        }}
        onClick={(e) => {
          e.stopPropagation();
          e.preventDefault();
          if (isPinned && isOpen) {
            setIsPinned(false);
            setIsOpen(false);
          } else {
            updatePosition();
            setIsPinned(true);
            setIsOpen(true);
          }
        }}
        className={`w-[18px] h-[18px] rounded-full border inline-flex items-center justify-center shrink-0 transition-all cursor-pointer select-none ${
          isOpen
            ? 'bg-orange-600 text-white border-orange-600 shadow-xs'
            : 'bg-gray-100 hover:bg-orange-50 text-gray-600 hover:text-orange-700 border-gray-300 hover:border-orange-300'
        }`}
      >
        <span className="text-[10px] font-bold leading-none font-serif italic">i</span>
      </button>

      {isOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            data-addon-info-bubble="true"
            role="tooltip"
            onMouseEnter={clearCloseTimer}
            onMouseLeave={handleDelayedClose}
            onClick={(e) => e.stopPropagation()}
            style={{
              position: 'fixed',
              top: coords.top,
              left: coords.left,
              width: 'min(312px, calc(100vw - 24px))',
              transform: coords.placement === 'top' ? 'translateY(-100%)' : 'translateY(0)',
              zIndex: 90,
            }}
            className="bg-white rounded-2xl border border-gray-200 shadow-2xl p-3.5 text-left space-y-2.5 max-h-[75vh] overflow-y-auto animate-in fade-in duration-150"
          >
            <div className="flex items-start justify-between gap-2.5">
              <div className="min-w-0 flex-1 space-y-1">
                <div className="text-xs font-black text-gray-950 leading-snug break-words">{title}</div>
                <div className="flex items-center gap-1 flex-wrap">
                  {sizeLabel && (
                    <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-orange-100 text-orange-800 border border-orange-200/80 leading-tight">
                      {sizeLabel}
                    </span>
                  )}
                  {badge && (
                    <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200/80 leading-tight">
                      {badge}
                    </span>
                  )}
                </div>
              </div>
              {priceLabel && (
                <span className="text-xs font-bold font-mono text-orange-700 bg-orange-50 border border-orange-200/70 px-2 py-0.5 rounded-lg shrink-0 whitespace-nowrap">
                  {priceLabel}
                </span>
              )}
            </div>

            {imageUrl && (
              <div className="w-full h-24 rounded-xl bg-gray-50 border border-gray-200/80 p-2 flex items-center justify-center overflow-hidden">
                <img
                  src={imageUrl}
                  alt={imageAlt || title}
                  className="max-h-full max-w-full object-contain"
                />
              </div>
            )}

            <p className="text-[11px] text-gray-600 leading-relaxed break-words">{description}</p>

            {highlights && highlights.length > 0 && (
              <div className="grid grid-cols-1 gap-1 pt-0.5">
                {highlights.map((item, idx) => (
                  <div
                    key={idx}
                    className="px-2 py-1 rounded-lg bg-gray-50 border border-gray-200/75 flex items-start justify-between gap-2 text-[10px]"
                  >
                    <span className="font-bold uppercase tracking-wider text-gray-400 shrink-0 pt-0.5">
                      {item.label}
                    </span>
                    <span className="font-semibold text-gray-800 text-right leading-snug break-words min-w-0">
                      {item.value}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {specDetail && (
              <div className="text-[10px] text-gray-700 font-mono bg-orange-50/70 border border-orange-100 px-2.5 py-1.5 rounded-lg leading-snug">
                Spec: {specDetail}
              </div>
            )}

            {footerHint && (
              <div className="text-[9px] text-gray-400 font-medium pt-0.5 border-t border-gray-100">
                {footerHint}
              </div>
            )}
          </div>,
          document.body
        )}
    </>
  );
};

interface ConfiguratorPanelProps {
  state: CustomizationState;
  onChange: (
    updater: ((prev: CustomizationState) => CustomizationState) | Partial<CustomizationState>
  ) => void;
  onSelectModel?: (id: HomeModelId) => void;
  activeCategory: string;
  onSelectCategory: (cat: string) => void;
  onPerspectiveChange?: (p: any) => void;
  onCutawayToggle?: (val?: any) => void;
  onRoofLiftChange?: (val: number) => void;
  cutawayMode?: boolean;
  isAdvancedMode?: boolean;
  onToggleAdvancedMode?: () => void;
  isMenuRevealed?: boolean;
  onToggleMenuRevealed?: (revealed: boolean) => void;
}

export const ConfiguratorPanel: React.FC<ConfiguratorPanelProps> = React.memo(({
  state,
  onChange,
  onSelectModel,
  activeCategory,
  onSelectCategory,
  onPerspectiveChange,
  onCutawayToggle,
  onRoofLiftChange,
  cutawayMode,
  isAdvancedMode = false,
  onToggleAdvancedMode,
  isMenuRevealed: isMenuRevealedProp,
  onToggleMenuRevealed,
}) => {
  const { config } = useAppConfig();
  const markupFactor = 1 + ((config.markup || 0) / 100);

  // Sub-filter states
  const [wallScope, setWallScope] = useState<'exterior' | 'interior'>('exterior');
  const [modelSeriesFilter, setModelSeriesFilter] = useState<'all' | 'expandable' | 'shipping-container' | 'apple-cabin' | 'space-capsule' | 'folding'>('all');
  const [floorPlanFilter, setFloorPlanFilter] = useState<'all' | 'base' | '1-bed' | '2-bed' | '3-bed' | '4-bed'>('all');
  const [wallSubFilter, setWallSubFilter] = useState<string>('all');
  const [interiorWallSubFilter, setInteriorWallSubFilter] = useState<string>('all');
  const [glazingSubFilter, setGlazingSubFilter] = useState<
    'all' | 'Windows' | 'Main Entrance' | 'Room Doors' | 'Bathroom Doors'
  >('all');
  const [flooringSubFilter, setFlooringSubFilter] = useState<string>('all');
  const [addonSubFilter, setAddonSubFilter] = useState<'all' | 'living' | 'climate' | 'solar' | 'smart'>('all');
  const [isSpecialRequestModalOpen, setIsSpecialRequestModalOpen] = useState<boolean>(false);
  
  const [internalMenuRevealed, setInternalMenuRevealed] = useState<boolean>(true);
  const isMenuRevealed = isMenuRevealedProp !== undefined ? isMenuRevealedProp : internalMenuRevealed;
  const setIsMenuRevealed = (revealed: boolean) => {
    setInternalMenuRevealed(revealed);
    if (onToggleMenuRevealed) {
      onToggleMenuRevealed(revealed);
    }
  };

  // Automatically align wall scope to interior when cutaway mode is triggered
  useEffect(() => {
    if (cutawayMode && activeCategory === 'Wall Panels') {
      setWallScope('interior');
    }
  }, [cutawayMode, activeCategory]);

  // Publicly available models: strictly exclude models hidden or disabled in the dashboard
  const availableModels = useMemo(() => {
    const list = config.models && config.models.length > 0 ? config.models : BASE_MODELS;
    return list.filter((m: any) => m.isAvailable !== false && m.isActive !== false);
  }, [config.models]);

  // Publicly available options for each category to ensure items hidden or deleted in dashboard do not display
  const availableWallOptions = useMemo(() => {
    return (config.wallOptions || []).filter((w: any) => w.isAvailable !== false && w.isActive !== false);
  }, [config.wallOptions]);

  // Featured full-shell brand graphic wrap for Traditional Shipping Containers
  const containerWrapOption = useMemo(() => {
    return availableWallOptions.find((w: any) => w.id === 'brand-10apples-lime');
  }, [availableWallOptions]);

  // The 4 signature Traditional Container Exterior Fluted Cladding palettes (shown after Brand Wrap for containers)
  const containerFlutedWallOptions = useMemo(() => {
    const ids = ['fluted-antracite', 'fluted-walnut', 'fluted-oak', 'fluted-pale-oak'];
    return ids
      .map((id) => availableWallOptions.find((w: any) => w.id === id))
      .filter(Boolean);
  }, [availableWallOptions]);

  // The 3 traditional ISO Container Corten/Marine steel finishes
  const containerSteelWallOptions = useMemo(() => {
    const ids = ['corten-oxide', 'cargo-navy', 'industrial-olive'];
    return ids
      .map((id) => availableWallOptions.find((w: any) => w.id === id))
      .filter(Boolean);
  }, [availableWallOptions]);

  // The 12 official Expandable House Factory Catalog finishes from the spec sheet
  const factory12WallOptions = useMemo(() => {
    const ids = [
      'wenge',
      'big-eye-wood',
      'ancient-wall-grey',
      'angel-white',
      'desert-yellow',
      'multi-color-brick',
      'grass-green',
      'pine-knot',
      'culture-stone',
      'golden-buff-brick',
      'classic-red-brick',
      'antique-blue-brick',
    ];
    const items = ids
      .map((id) => availableWallOptions.find((w: any) => w.id === id))
      .filter(Boolean);
    return items.length > 0 ? items : availableWallOptions.slice(0, 12);
  }, [availableWallOptions]);

  const availableInteriorWallOptions = useMemo(() => {
    return (config.interiorWallOptions || INTERIOR_WALL_OPTIONS).filter(
      (w: any) => w.isAvailable !== false && w.isActive !== false
    );
  }, [config.interiorWallOptions]);

  const availableGlazingOptions = useMemo(() => {
    return (config.glazingOptions || []).filter((g: any) => g.isAvailable !== false && g.isActive !== false);
  }, [config.glazingOptions]);

  const availableInteriorDoorOptions = useMemo(() => {
    const list =
      config.interiorDoorOptions && config.interiorDoorOptions.length > 0
        ? config.interiorDoorOptions
        : INTERIOR_DOOR_OPTIONS;
    return list.filter((d: any) => d.isAvailable !== false && d.isActive !== false);
  }, [config.interiorDoorOptions]);

  const availableBathroomDoorOptions = useMemo(() => {
    const list =
      config.bathroomDoorOptions && config.bathroomDoorOptions.length > 0
        ? config.bathroomDoorOptions
        : BATHROOM_DOOR_OPTIONS;
    return list.filter((d: any) => d.isAvailable !== false && d.isActive !== false);
  }, [config.bathroomDoorOptions]);

  const availableFlooringOptions = useMemo(() => {
    return (config.flooringOptions || []).filter((f: any) => f.isAvailable !== false && f.isActive !== false);
  }, [config.flooringOptions]);

  // Filtered flooring options by collection
  const filteredFlooringOptions = useMemo(() => {
    return availableFlooringOptions.filter((f: any) => {
      if (flooringSubFilter === 'all') return true;
      return f.category === flooringSubFilter;
    });
  }, [availableFlooringOptions, flooringSubFilter]);

  // Filtered interior wall options by material category
  const filteredInteriorWallOptions = useMemo(() => {
    return availableInteriorWallOptions.filter((w: any) => {
      if (interiorWallSubFilter === 'all') return true;
      return w.category === interiorWallSubFilter;
    });
  }, [availableInteriorWallOptions, interiorWallSubFilter]);

  const availableRoofOptions = useMemo(() => {
    return (config.roofOptions || []).filter((r: any) => r.isAvailable !== false && r.isActive !== false);
  }, [config.roofOptions]);

  const availableAddons = useMemo(() => {
    return (config.addons || []).filter((a: any) => a.isAvailable !== false && a.isActive !== false);
  }, [config.addons]);

  const activeAddonsCount = useMemo(() => {
    return availableAddons.filter((addon: any) => Boolean(state[addon.id])).length;
  }, [availableAddons, state]);

  // Current selected model
  const currentModel =
    availableModels.find((m: any) => m.id === state.modelId) ||
    config.models?.find((m: any) => m.id === state.modelId) ||
    availableModels[0] ||
    config.models?.[0];

  const isShippingContainer =
    state.modelId.includes('shipping-container') ||
    currentModel?.series === 'shipping-container';

  const isExpandableHouse =
    !isShippingContainer &&
    (state.modelId.includes('expandable') ||
      state.modelId.includes('20ft') ||
      state.modelId.includes('30ft') ||
      state.modelId.includes('40ft') ||
      currentModel?.series === 'expandable');

  const hasCustomizableFloorPlans = isExpandableHouse || isShippingContainer;

  const allFloorPlans = useMemo(() => {
    const rawList =
      config.floorPlanOptions && config.floorPlanOptions.length > 0
        ? config.floorPlanOptions
        : FLOOR_PLAN_OPTIONS;
    return rawList.filter((p: any) => p.isAvailable !== false && p.isActive !== false);
  }, [config.floorPlanOptions]);

  const modelFloorPlans = useMemo(() => {
    return allFloorPlans.filter((p: any) => {
      if (p.id === '10ft-1bed') return false;
      if (isShippingContainer && !String(p.id).startsWith('container-')) return false;
      if (!isShippingContainer && String(p.id).startsWith('container-')) return false;
      if (Array.isArray(p.availableModels)) {
        return p.availableModels.includes(state.modelId);
      }
      return true;
    });
  }, [allFloorPlans, state.modelId, isShippingContainer]);

  // Filtered floor plan options (expandable houses & traditional shipping containers)
  const filteredFloorPlans = useMemo(() => {
    return modelFloorPlans.filter((p: any) => {
      if (floorPlanFilter === 'all') return true;
      if (floorPlanFilter === 'base') return p.bedrooms === 0;
      if (floorPlanFilter === '1-bed') return p.bedrooms === 1;
      if (floorPlanFilter === '2-bed') return p.bedrooms === 2;
      if (floorPlanFilter === '3-bed') return p.bedrooms === 3;
      if (floorPlanFilter === '4-bed') return p.bedrooms === 4;
      return true;
    });
  }, [floorPlanFilter, modelFloorPlans]);

  const basicCategoryIds = [
    'Base House',
    'Floor plan',
    'Add-ons',
    'Wall Panels',
    'Glazing & Windows',
    'Interior Modules',
  ];

  const allCategories = [
    { id: 'Base House', label: 'Base House', icon: Home, count: availableModels.length },
    ...(hasCustomizableFloorPlans
      ? [
          {
            id: 'Floor plan',
            label: state.modelId === 'expandable-10ft' ? 'Floor plan (Fixed 1-Bed)' : 'Floor plan',
            icon: LayoutGrid,
            count: state.modelId === 'expandable-10ft' ? 1 : modelFloorPlans.length,
          },
        ]
      : []),
    {
      id: 'Add-ons',
      label: 'Add-ons & Furniture',
      icon: Sparkles,
      count: availableAddons.length,
    },
    {
      id: 'Wall Panels',
      label: 'Wall Panels',
      icon: Layers,
      count: availableWallOptions.length + availableInteriorWallOptions.length,
    },
    {
      id: 'Glazing & Windows',
      label: 'Doors & Windows',
      icon: DoorOpen,
      count:
        availableGlazingOptions.length +
        availableInteriorDoorOptions.length +
        availableBathroomDoorOptions.length,
    },
    { id: 'Flooring', label: 'Flooring', icon: Grid, count: availableFlooringOptions.length },
    { id: 'Roof & Energy', label: 'Roof & Terraces', icon: SunMedium, count: availableRoofOptions.length },
    { id: 'Smart Living', label: 'Smart Living & AI', icon: Zap, count: availableAddons.filter((a: any) => a.category === 'Smart Living').length },
  ];

  const hiddenCategories: string[] = Array.isArray(config.hiddenCategories)
    ? config.hiddenCategories
    : [];

  const categories = useMemo(() => {
    const visibleCategories = allCategories.filter((cat) => !hiddenCategories.includes(cat.id));
    if (isAdvancedMode) return visibleCategories;
    return visibleCategories.filter(
      (cat) =>
        basicCategoryIds.includes(cat.id) ||
        cat.id === activeCategory ||
        ((cat.id === 'Glazing & Windows' || cat.id === 'Doors & Windows') &&
          (activeCategory === 'Glazing & Windows' || activeCategory === 'Doors & Windows'))
    );
  }, [isAdvancedMode, allCategories, activeCategory, hiddenCategories]);

  useEffect(() => {
    if (activeCategory !== 'Tools' && hiddenCategories.includes(activeCategory)) {
      const fallback = categories[0]?.id || 'Base House';
      if (fallback !== activeCategory) {
        onSelectCategory(fallback);
      }
    }
  }, [activeCategory, hiddenCategories, categories, onSelectCategory]);

  // Filtered models
  const filteredModels = availableModels.filter((m: any) => {
    if (modelSeriesFilter === 'all') return true;
    if (modelSeriesFilter === 'expandable') return m.series === 'expandable' || m.id.includes('expandable');
    if (modelSeriesFilter === 'shipping-container') return m.series === 'shipping-container' || m.id.includes('shipping-container');
    if (modelSeriesFilter === 'apple-cabin') return m.series === 'apple-cabin' || m.id === 'studio' || m.id === 'one-bedroom' || m.id === 'two-bedroom' || m.id.includes('apple');
    if (modelSeriesFilter === 'space-capsule') return m.series === 'space-capsule' || m.id.includes('space-capsule');
    if (modelSeriesFilter === 'folding') return m.series === 'folding' || m.id.includes('folding') || m.id.includes('assembly');
    return true;
  });

  // Filtered wall options (prioritize 10apples Brand Wrap & Fluted Palettes first for Traditional Shipping Containers)
  const filteredWallOptions = useMemo(() => {
    const containerFlutedOrder = ['fluted-antracite', 'fluted-walnut', 'fluted-oak', 'fluted-pale-oak'];
    const containerSteelOrder = ['corten-oxide', 'cargo-navy', 'industrial-olive'];

    const matched = availableWallOptions.filter((w: any) => {
      if (wallSubFilter === 'all') return true;
      if (wallSubFilter === 'Container Wrap') return w.category === 'Container Wrap' || w.id === 'brand-10apples-lime';
      if (wallSubFilter === 'Container Fluted') return w.category === 'Container Fluted' || containerFlutedOrder.includes(w.id);
      if (wallSubFilter === 'Factory 12 Catalog') return w.category === 'Factory 12 Catalog';
      if (wallSubFilter === 'Container Steel') return w.category === 'Container Steel';
      if (wallSubFilter === 'Wood Grain') {
        return (
          w.id === 'wenge' ||
          w.id === 'big-eye-wood' ||
          w.id === 'pine-knot' ||
          w.id === 'fluted-walnut' ||
          w.id === 'fluted-oak' ||
          w.id === 'fluted-pale-oak' ||
          w.name?.includes('Wood') ||
          w.name?.includes('Pine') ||
          w.badge?.includes('Wood') ||
          w.badge?.includes('Timber')
        );
      }
      if (wallSubFilter === 'Carved Masonry') {
        return (
          w.id === 'ancient-wall-grey' ||
          w.id === 'angel-white' ||
          w.id === 'desert-yellow' ||
          w.category === 'Metal Carved Panel' ||
          w.badge?.includes('Carved') ||
          w.badge?.includes('Sandstone')
        );
      }
      if (wallSubFilter === 'Brick Masonry') {
        return (
          w.id === 'multi-color-brick' ||
          w.id === 'culture-stone' ||
          w.id === 'golden-buff-brick' ||
          w.id === 'classic-red-brick' ||
          w.id === 'antique-blue-brick' ||
          w.badge?.includes('Brick') ||
          w.badge?.includes('Stone')
        );
      }
      return w.category === wallSubFilter;
    });

    const getPriority = (w: any) => {
      const isWrap = w.id === 'brand-10apples-lime';
      const flutedIdx = containerFlutedOrder.indexOf(w.id);
      const steelIdx = containerSteelOrder.indexOf(w.id);
      if (isShippingContainer) {
        if (isWrap) return -1;
        if (flutedIdx !== -1) return flutedIdx;
        if (steelIdx !== -1) return 10 + steelIdx;
        return 100;
      }
      if (isWrap) return 190;
      if (flutedIdx !== -1) return 200 + flutedIdx;
      if (steelIdx !== -1) return 220 + steelIdx;
      return 0;
    };

    return [...matched].sort((a: any, b: any) => getPriority(a) - getPriority(b));
  }, [availableWallOptions, wallSubFilter, isShippingContainer]);

  // Filtered windows & doors options
  const filteredGlazingOptions = availableGlazingOptions.filter((g: any) => {
    if (glazingSubFilter === 'all') return true;
    if (glazingSubFilter === 'Main Entrance') return g.category !== 'Windows';
    return g.category === glazingSubFilter;
  });

  return (
    <div 
      className="bg-white flex flex-row h-full overflow-hidden relative"
      style={{ '--primary': config.branding.primaryColor } as React.CSSProperties}
    >
      {/* 1. Vertical Icon Menu Rail (Clean, icons-only navigation) */}
      <div className="w-13 sm:w-14 shrink-0 bg-[#F8FAFC] border-r border-gray-200/90 flex flex-col items-center py-2 sm:py-3 gap-1 sm:gap-1.5 z-20 select-none overflow-y-auto scrollbar-none">
        {/* Brand / Prefab Indicator */}
        <div className="w-8 h-8 rounded-xl bg-orange-500/10 text-orange-600 flex items-center justify-center font-black text-xs mb-1 shrink-0" title="10Apples Home Customizer">
          🍎
        </div>

        {/* Category Icons (Icons Only) */}
        {categories.map((cat) => {
          const Icon = cat.icon;
          const isGlazingTab = cat.id === 'Glazing & Windows' || cat.id === 'Doors & Windows';
          const isActive =
            activeCategory === cat.id ||
            (isGlazingTab && (activeCategory === 'Glazing & Windows' || activeCategory === 'Doors & Windows'));
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => {
                onSelectCategory(cat.id);
                setIsMenuRevealed(true);
              }}
              className={`w-9.5 h-9.5 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center transition-all cursor-pointer relative group ${
                isActive && isMenuRevealed
                  ? 'bg-orange-600 text-white shadow-xs ring-2 ring-orange-500/30'
                  : 'text-gray-600 hover:text-gray-950 hover:bg-white hover:shadow-2xs'
              }`}
              title={`${cat.label}${cat.count ? ` (${cat.count} options)` : ''}`}
            >
              <Icon className="w-4.5 h-4.5" />
              {/* Active dot indicator */}
              {cat.count > 0 && (
                <span
                  className={`absolute top-1 right-1 w-1.5 h-1.5 rounded-full ${
                    isActive && isMenuRevealed ? 'bg-white' : 'bg-orange-500'
                  }`}
                />
              )}
            </button>
          );
        })}

        {/* Divider */}
        <div className="w-6 h-px bg-gray-200 my-1 shrink-0" />

        {/* Workspace Mode (Basic vs Advanced Pro) Icon */}
        <button
          type="button"
          onClick={() => {
            onSelectCategory('Tools');
            setIsMenuRevealed(true);
          }}
          className={`w-9.5 h-9.5 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center transition-all cursor-pointer relative ${
            activeCategory === 'Tools' && isMenuRevealed
              ? 'bg-black text-white shadow-xs ring-2 ring-black/20'
              : isAdvancedMode
              ? 'bg-orange-50 text-orange-700 border border-orange-200 hover:bg-orange-100'
              : 'text-gray-600 hover:text-gray-950 hover:bg-white'
          }`}
          title={isAdvancedMode ? 'Advanced Studio Tools Active (Click to manage)' : 'Basic Tools (Click to switch to Pro)'}
        >
          <Sliders className="w-4.5 h-4.5 text-orange-500" />
          {isAdvancedMode && (
            <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-orange-600 ring-1 ring-white" />
          )}
        </button>

        {/* Bottom Expand / Collapse Icon */}
        <div className="mt-auto pt-2 flex flex-col items-center shrink-0">
          <button
            type="button"
            onClick={() => setIsMenuRevealed(!isMenuRevealed)}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-gray-400 hover:text-gray-800 hover:bg-white transition-colors cursor-pointer"
            title={isMenuRevealed ? 'Collapse menu (Icons only)' : 'Reveal menu items'}
          >
            {isMenuRevealed ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* 2. Revealed Items Menu Container */}
      {isMenuRevealed && (
        <div className="flex-1 min-w-0 bg-white flex flex-col h-full overflow-hidden transition-all duration-300">
          {/* Header of Revealed Category */}
          <div className="px-3 sm:px-4 py-2 bg-white border-b border-gray-100 flex items-center justify-between gap-2 shrink-0">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-black text-gray-950 truncate">
                    {activeCategory === 'Tools'
                      ? 'Workspace & Tools Mode'
                      : activeCategory === 'Base House'
                      ? 'Shop Base House'
                      : activeCategory === 'Floor plan'
                      ? 'Floor Plan Layout'
                      : activeCategory === 'Wall Panels'
                      ? 'Wall Finishes (Interior & Exterior)'
                      : activeCategory === 'Glazing & Windows' || activeCategory === 'Doors & Windows'
                      ? 'Doors & Glazing'
                      : activeCategory === 'Add-ons' || activeCategory === 'Interior Modules'
                      ? 'Add-ons & Furniture Modules'
                      : activeCategory === 'Flooring'
                      ? 'SPC Acoustic Flooring'
                      : activeCategory === 'Roof & Energy'
                      ? 'Roof Options & Solar'
                      : activeCategory === 'Smart Living'
                      ? 'Smart Living & AI Systems'
                      : activeCategory}
                  </span>
                  {activeCategory !== 'Tools' && (
                    <span className="text-[9px] font-mono font-bold px-1.5 py-0.2 rounded bg-orange-50 text-orange-800 border border-orange-200/80 shrink-0">
                      {activeCategory === 'Base House' ? `${availableModels.length} Models` :
                       activeCategory === 'Floor plan' ? 'Plans' :
                       activeCategory === 'Wall Panels' ? 'In/Out' :
                       activeCategory === 'Flooring' ? `${availableFlooringOptions.length} SPC` :
                       activeCategory === 'Add-ons' || activeCategory === 'Interior Modules' ? `${activeAddonsCount} Added` :
                       'Catalog'}
                    </span>
                  )}
                </div>
                <p className="text-[10px] text-gray-500 truncate">
                  {activeCategory === 'Base House' && 'Select prefab modular architecture & dimensions'}
                  {activeCategory === 'Floor plan' && 'Customize room partitions & interior space layout'}
                  {activeCategory === 'Wall Panels' && 'Customize exterior cladding & interior bamboo walls'}
                  {(activeCategory === 'Glazing & Windows' || activeCategory === 'Doors & Windows') && 'Double-glazed broken bridge doors & windows'}
                  {(activeCategory === 'Add-ons' || activeCategory === 'Interior Modules') && 'Select furniture suites, bath pod & patio deck'}
                  {activeCategory === 'Flooring' && 'Choose from 24 rigid acoustic SPC floorings'}
                  {activeCategory === 'Roof & Energy' && 'Customize roof profile, insulation & solar energy'}
                  {activeCategory === 'Smart Living' && 'Customize smart locks, electric blinds & IoT'}
                  {activeCategory === 'Tools' && 'Toggle between Basic Tools and Advanced Studio Tools'}
                </p>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => onToggleAdvancedMode && onToggleAdvancedMode()}
                  className={`px-2 py-1 rounded-lg text-[10px] font-bold transition-all cursor-pointer flex items-center gap-1 ${
                    isAdvancedMode
                      ? 'bg-black text-white'
                      : 'bg-orange-50 text-orange-800 border border-orange-200 hover:bg-orange-100'
                  }`}
                  title={isAdvancedMode ? 'Advanced Pro Tools are active' : 'Switch to Advanced Tools'}
                >
                  <Sliders className="w-3 h-3 text-orange-400" />
                  <span className="hidden sm:inline">{isAdvancedMode ? 'Pro Mode' : 'Basic'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsMenuRevealed(false)}
                  className="p-1.5 rounded-xl text-gray-400 hover:text-gray-900 hover:bg-gray-100 transition-all cursor-pointer active:scale-90"
                  title="Close window & expand 3D canvas"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Quick Modules Bar for Fast Add/Remove (Integrated cleanly) */}
            {(activeCategory === 'Add-ons' || activeCategory === 'Interior Modules' || activeCategory === 'Base House') && (
              <div className="px-3 py-1.5 bg-gradient-to-r from-orange-50/90 via-amber-50/70 to-orange-50/90 border-b border-orange-200/80 flex items-center justify-between gap-1.5 shrink-0 overflow-x-auto scrollbar-none">
                <div className="flex items-center gap-1 min-w-0 flex-wrap">
                  <Sparkles className="w-3 h-3 text-orange-600 shrink-0" />
                  <span className="text-[10px] font-bold text-gray-950 shrink-0">Quick Modules:</span>
                  <button
                    type="button"
                    onClick={() => onChange((prev) => ({ ...prev, hasLuxuryBathPod: !prev.hasLuxuryBathPod }))}
                    className={`text-[9px] font-mono font-bold px-1.5 py-0.5 rounded transition-all cursor-pointer flex items-center gap-1 shrink-0 ${
                      state.hasLuxuryBathPod
                        ? 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                        : 'bg-white text-gray-500 border border-gray-300'
                    }`}
                  >
                    <span>🛁</span>
                    <span>{state.hasLuxuryBathPod ? '✓ Bath' : '+ Bath'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onChange((prev) => ({ ...prev, hasKitchenetteModule: !prev.hasKitchenetteModule }))}
                    className={`text-[9px] font-mono font-bold px-1.5 py-0.5 rounded transition-all cursor-pointer flex items-center gap-1 shrink-0 ${
                      state.hasKitchenetteModule
                        ? 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                        : 'bg-white text-gray-500 border border-gray-300'
                    }`}
                  >
                    <span>🍳</span>
                    <span>{state.hasKitchenetteModule ? '✓ Kitchen' : '+ Kitchen'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onChange((prev) => ({ ...prev, hasLuxuryBedSuite: !prev.hasLuxuryBedSuite }))}
                    className={`text-[9px] font-mono font-bold px-1.5 py-0.5 rounded transition-all cursor-pointer flex items-center gap-1 shrink-0 ${
                      state.hasLuxuryBedSuite
                        ? 'bg-indigo-100 text-indigo-900 border border-indigo-300'
                        : 'bg-white text-gray-500 border border-gray-300'
                    }`}
                  >
                    <span>🛏️</span>
                    <span>{state.hasLuxuryBedSuite ? '✓ Bed' : '+ Bed'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onChange((prev) => ({ ...prev, hasLivingSofa: !prev.hasLivingSofa }))}
                    className={`text-[9px] font-mono font-bold px-1.5 py-0.5 rounded transition-all cursor-pointer flex items-center gap-1 shrink-0 ${
                      state.hasLivingSofa
                        ? 'bg-amber-100 text-amber-900 border border-amber-300'
                        : 'bg-white text-gray-500 border border-gray-300'
                    }`}
                  >
                    <span>🛋️</span>
                    <span>{state.hasLivingSofa ? '✓ Sofa' : '+ Sofa'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onChange((prev) => ({ ...prev, hasRelaxationChair: !prev.hasRelaxationChair }))}
                    className={`text-[9px] font-mono font-bold px-1.5 py-0.5 rounded transition-all cursor-pointer flex items-center gap-1 shrink-0 ${
                      state.hasRelaxationChair
                        ? 'bg-rose-100 text-rose-900 border border-rose-300'
                        : 'bg-white text-gray-500 border border-gray-300'
                    }`}
                  >
                    <span>🪑</span>
                    <span>{state.hasRelaxationChair ? '✓ Chair' : '+ Chair'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onChange((prev) => ({ ...prev, hasCurtains: !prev.hasCurtains }))}
                    className={`text-[9px] font-mono font-bold px-1.5 py-0.5 rounded transition-all cursor-pointer flex items-center gap-1 shrink-0 ${
                      state.hasCurtains
                        ? 'bg-teal-100 text-teal-900 border border-teal-300'
                        : 'bg-white text-gray-500 border border-gray-300'
                    }`}
                  >
                    <span>🪟</span>
                    <span>{state.hasCurtains ? '✓ Curtains' : '+ Curtains'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onChange((prev) => ({ ...prev, hasPatioDeck: !prev.hasPatioDeck }))}
                    className={`text-[9px] font-mono font-bold px-1.5 py-0.5 rounded transition-all cursor-pointer flex items-center gap-1 shrink-0 ${
                      state.hasPatioDeck
                        ? 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                        : 'bg-white text-gray-500 border border-gray-300'
                    }`}
                  >
                    <span>🪵</span>
                    <span>{state.hasPatioDeck ? '✓ Patio' : '+ Patio'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onChange((prev) => ({ ...prev, hasExteriorPergolaDeck: !prev.hasExteriorPergolaDeck }))}
                    className={`text-[9px] font-mono font-bold px-1.5 py-0.5 rounded transition-all cursor-pointer flex items-center gap-1 shrink-0 ${
                      state.hasExteriorPergolaDeck
                        ? 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                        : 'bg-white text-gray-500 border border-gray-300'
                    }`}
                  >
                    <span>🌿</span>
                    <span>{state.hasExteriorPergolaDeck ? '✓ Pergola' : '+ Pergola'}</span>
                  </button>
                </div>
              </div>
            )}

            {/* Options Body Container */}
            <div className="flex-1 overflow-y-auto p-2.5 sm:p-3 space-y-3.5 overscroll-contain scrollbar-thin scrollbar-thumb-gray-200 scrollbar-track-transparent hover:scrollbar-thumb-gray-300">
              {/* Dedicated Tools & Workspace View */}
              {activeCategory === 'Tools' && (
                <div className="space-y-4">
                  <div className="p-3 rounded-2xl bg-gradient-to-br from-orange-50/80 via-white to-amber-50/60 border border-orange-200 space-y-2.5">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-lg bg-orange-600 text-white flex items-center justify-center font-bold shrink-0">
                        <Sliders className="w-3.5 h-3.5" />
                      </div>
                      <div className="min-w-0">
                        <h4 className="text-xs font-black text-gray-950 truncate">Workspace & Studio Tools</h4>
                        <p className="text-[10px] text-gray-500 truncate">Choose between clean basic view or full architectural pro tools</p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-2 pt-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          if (isAdvancedMode && onToggleAdvancedMode) onToggleAdvancedMode();
                        }}
                        className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                          !isAdvancedMode
                            ? 'bg-white border-orange-500 ring-2 ring-orange-500/30 shadow-xs'
                            : 'bg-white/80 border-gray-200 hover:border-gray-300'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-0.5">
                          <span className="text-xs font-black text-gray-950 flex items-center gap-1.5">
                            <Sparkles className="w-3.5 h-3.5 text-orange-500" />
                            Basic Tools
                          </span>
                          {!isAdvancedMode && <span className="text-[9px] font-mono px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-800 font-bold">ACTIVE</span>}
                        </div>
                        <p className="text-[10px] text-gray-500 line-clamp-1">Streamlined default view for swift modular home customization.</p>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          if (!isAdvancedMode && onToggleAdvancedMode) onToggleAdvancedMode();
                        }}
                        className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                          isAdvancedMode
                            ? 'bg-black text-white border-black ring-2 ring-orange-500/40 shadow-xs'
                            : 'bg-white/80 border-gray-200 hover:border-gray-300'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-0.5">
                          <span className={`text-xs font-black flex items-center gap-1.5 ${isAdvancedMode ? 'text-white' : 'text-gray-950'}`}>
                            <Sliders className="w-3.5 h-3.5 text-orange-400" />
                            Advanced Pro Tools
                          </span>
                          {isAdvancedMode && <span className="text-[9px] font-mono px-1.5 py-0.2 rounded bg-orange-600 text-white font-bold">ACTIVE</span>}
                        </div>
                        <p className={`text-[10px] line-clamp-1 ${isAdvancedMode ? 'text-gray-300' : 'text-gray-500'}`}>Unlocks 8 camera suites, 3D cutaway slicing, and continuous roof lift.</p>
                      </button>
                    </div>
                  </div>
                </div>
              )}
        
        {/* =========================================================================
            0. BASE HOUSE SELECTION (SHOP FROM BASE HOUSE)
           ========================================================================= */}
        {activeCategory === 'Base House' && (
          <div className="space-y-3.5">
            <div>
              <div className="flex items-center justify-between gap-1.5">
                <h3 className="text-[11px] font-black text-gray-400 uppercase tracking-[0.2em] truncate">
                  1. Shop Base House Model
                </h3>
                <span className="text-[10px] font-bold text-orange-700 uppercase tracking-wider bg-orange-50 px-2 py-0.5 rounded-full border border-orange-200 flex items-center gap-1 shrink-0">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  {availableModels.length} Footprints
                </span>
              </div>
              <p className="text-[11px] text-gray-500 mt-0.5 leading-snug">
                Select your foundational prefab footprint with structural steel frame and utilities.
              </p>
            </div>

            {/* Series Filter Chips */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
              {[
                { id: 'all', label: 'All Series' },
                { id: 'expandable', label: 'Expandable' },
                { id: 'shipping-container', label: 'Shipping Containers' },
                { id: 'apple-cabin', label: 'Apple Cabin' },
                { id: 'space-capsule', label: 'Space Capsule' },
                { id: 'folding', label: 'Folding / Fast Pack' },
              ].map((filter) => {
                const isSelected = modelSeriesFilter === filter.id;
                return (
                  <button
                    key={filter.id}
                    type="button"
                    onClick={() => setModelSeriesFilter(filter.id as any)}
                    className={`px-2.5 py-1 text-[11px] font-bold rounded-xl transition-all whitespace-nowrap cursor-pointer shadow-2xs ${
                      isSelected
                        ? 'bg-gray-900 text-white shadow-xs'
                        : 'bg-gray-100 text-gray-600 hover:bg-gray-200 hover:text-gray-900'
                    }`}
                  >
                    {filter.label}
                  </button>
                );
              })}
            </div>

            {/* Customer-facing state for requesting a model in this series - CSS selector 1 */}
            {filteredModels.length === 0 && (
              <div className="p-5 sm:p-6 text-center bg-gradient-to-br from-orange-50/70 via-white to-amber-50/50 rounded-2xl border border-orange-200/90 shadow-xs space-y-3">
                <div className="w-11 h-11 rounded-2xl bg-orange-600 text-white flex items-center justify-center mx-auto shadow-md ring-4 ring-orange-100">
                  <Sparkles className="w-5 h-5 text-amber-200" />
                </div>
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-orange-100 text-orange-900 text-[10px] font-black uppercase tracking-wider border border-orange-200">
                    <span className="w-1.5 h-1.5 rounded-full bg-orange-600 animate-pulse" />
                    Special Factory Order
                  </div>
                  <h4 className="text-sm font-black text-gray-950">
                    Request a Model in {modelSeriesFilter === 'all' ? 'Modular' : modelSeriesFilter === 'shipping-container' ? 'Shipping Container' : modelSeriesFilter === 'apple-cabin' ? 'Apple Cabin' : modelSeriesFilter === 'space-capsule' ? 'Space Capsule' : modelSeriesFilter === 'folding' ? 'Folding / Fast Pack' : 'Expandable'} Series
                  </h4>
                  <p className="text-xs text-gray-600 max-w-sm mx-auto leading-relaxed">
                    Standard catalog units for this series are currently customized to order or factory-reserved. Click below to submit a <strong>Special Request to 10Apples</strong> for custom dimensions, tailored room partitions, or bespoke finishes.
                  </p>
                </div>

                <div className="pt-1 flex flex-col sm:flex-row items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsSpecialRequestModalOpen(true)}
                    className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-95 group"
                  >
                    <Sparkles className="w-4 h-4 text-amber-300 group-hover:rotate-12 transition-transform" />
                    <span>Request Model from 10Apples</span>
                    <ArrowRight className="w-3.5 h-3.5 text-white/80 group-hover:translate-x-0.5 transition-transform" />
                  </button>

                  {modelSeriesFilter !== 'all' && (
                    <button
                      type="button"
                      onClick={() => setModelSeriesFilter('all')}
                      className="w-full sm:w-auto px-3.5 py-2.5 rounded-xl bg-white hover:bg-gray-50 text-gray-700 text-xs font-bold border border-gray-200 transition-all cursor-pointer"
                    >
                      View All Models
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Models Cards Grid */}
            <div className="grid grid-cols-1 gap-2.5">
              {filteredModels.map((model: any) => {
                const isSelected = state.modelId === model.id;
                return (
                  <button
                    key={model.id}
                    type="button"
                    onClick={() => {
                      if (onSelectModel) {
                        onSelectModel(model.id as HomeModelId);
                      }
                      onChange((prev) => ({
                        ...prev,
                        modelId: model.id as HomeModelId,
                      }));
                    }}
                    className={`text-left p-3.5 rounded-2xl border transition-all relative flex flex-col gap-2 cursor-pointer active:scale-[0.99] ${
                      isSelected
                        ? 'border-orange-500 bg-orange-50/40 shadow-sm ring-2 ring-orange-500/25'
                        : 'border-gray-200/90 hover:border-gray-300 hover:bg-gray-50/80 bg-white shadow-2xs'
                    }`}
                  >
                    {/* Top Row: Series Tag & Base Price */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-[9px] font-mono uppercase font-black tracking-wider text-orange-800 bg-orange-100 px-1.5 py-0.2 rounded shrink-0">
                            {model.series ? model.series.toUpperCase() : 'PREFAB'}
                          </span>
                          {isSelected && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded-full text-[9px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300 shrink-0">
                              <span className="w-1 h-1 rounded-full bg-emerald-500 animate-pulse" />
                              Active 3D
                            </span>
                          )}
                        </div>
                        <h4 className="text-xs font-black text-gray-950 truncate mt-1">
                          {model.name}
                        </h4>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0 ml-1">
                        <span className="text-xs font-black font-mono text-gray-950">
                          {formatCurrency(model.basePrice * markupFactor, config.currency, { ratesMap: config.exchangeRates })}
                        </span>
                        {isSelected ? (
                          <div className="w-4 h-4 rounded-full bg-orange-600 text-white flex items-center justify-center font-bold text-[9px] shadow-xs">
                            ✓
                          </div>
                        ) : (
                          <div className="w-4 h-4 rounded-full border border-gray-300" />
                        )}
                      </div>
                    </div>

                    {/* Tagline - Compact single line */}
                    <p className="text-[11px] font-medium text-gray-600 truncate leading-tight">
                      {model.tagline}
                    </p>

                    {/* Dimensions & Specs Badge Row */}
                    <div className="grid grid-cols-3 gap-1 bg-gray-50/90 p-1.5 rounded-xl border border-gray-100 text-[10px]">
                      <div className="min-w-0">
                        <span className="text-[8px] text-gray-400 uppercase font-bold block truncate">Floor Area</span>
                        <span className="font-mono font-bold text-gray-900 block truncate">{model.sqft} sq ft</span>
                        {model.areaM2 && <span className="text-[8px] text-gray-500 block truncate">({model.areaM2}m²)</span>}
                      </div>
                      <div className="min-w-0">
                        <span className="text-[8px] text-gray-400 uppercase font-bold block truncate">Rooms</span>
                        <span className="font-bold text-gray-900 block truncate">{model.bedrooms}B · {model.bathrooms}Ba</span>
                      </div>
                      <div className="min-w-0">
                        <span className="text-[8px] text-gray-400 uppercase font-bold block truncate">Lead Time</span>
                        <span className="font-mono text-orange-700 font-semibold block truncate">{model.leadTime || '10-12 Weeks'}</span>
                      </div>
                    </div>

                    {/* Compact Dimension Span & Weight */}
                    <div className="text-[10px] text-gray-500 font-mono flex items-center justify-between gap-1.5 pt-0.5">
                      <span className="truncate min-w-0">
                        Span: {model.dimensions?.lengthFt && model.dimensions?.widthFt
                          ? `${model.dimensions.lengthFt}' × ${model.dimensions.widthFt}' (${model.dimensions.heightFt || 8.2}'H)`
                          : (model.dimensions?.metricStr ? model.dimensions.metricStr.split('(')[0].trim() : 'Modular')}
                      </span>
                      {model.weightKg && (
                        <span className="shrink-0 font-medium text-gray-600">
                          {model.weightKg.toLocaleString()} kg
                        </span>
                      )}
                    </div>

                    {/* Inclusions summary: Clean aligned 2-row list */}
                    {model.includedFeatures && (
                      <div className="pt-1.5 border-t border-gray-100 grid grid-cols-1 gap-1 text-[10px] text-gray-600">
                        {model.includedFeatures.slice(0, 2).map((feat: string, idx: number) => (
                          <div key={idx} className="flex items-center gap-1.5 min-w-0">
                            <Check className="w-3 h-3 text-emerald-600 shrink-0" />
                            <span className="truncate">{feat}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Special Model Request Banner for Any Customer Seeking Custom Dimensions */}
            {filteredModels.length > 0 && (
              <div className="p-3 rounded-2xl bg-gradient-to-r from-gray-50 via-orange-50/40 to-white border border-gray-200/90 flex items-center justify-between gap-3 shadow-2xs mt-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] font-bold text-gray-900">Need a Custom Size or Model?</span>
                    <span className="text-[9px] font-bold uppercase px-1.5 py-0.2 rounded bg-orange-100 text-orange-800">Special Order</span>
                  </div>
                  <p className="text-[10px] text-gray-500 truncate">
                    Can't find your exact footprint? Send a special request to the Admin.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsSpecialRequestModalOpen(true)}
                  className="px-3 py-1.5 rounded-xl bg-black hover:bg-zinc-800 text-white text-[11px] font-bold shrink-0 transition-all cursor-pointer active:scale-95 flex items-center gap-1 shadow-xs"
                >
                  <Sparkles className="w-3 h-3 text-orange-400" />
                  <span>Request Model</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* =========================================================================
            FLOOR PLAN SELECTION (EXPANDABLE HOUSES & TRADITIONAL SHIPPING CONTAINERS)
           ========================================================================= */}
        {activeCategory === 'Floor plan' && (
          <div className="space-y-4">
            {!hasCustomizableFloorPlans ? (
              <div className="p-6 rounded-2xl bg-amber-50/70 border border-amber-200 text-center space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-800 flex items-center justify-center mx-auto">
                  <LayoutGrid className="w-6 h-6" />
                </div>
                <div>
                  <h4 className="font-bold text-gray-950 text-sm">Expandable &amp; Container Floor Plan Feature</h4>
                  <p className="text-xs text-gray-600 mt-1 max-w-sm mx-auto">
                    Floor plan layout customization is engineered for the Double-Wing Expandable models and Traditional 20FT / 40FT ISO Shipping Containers.
                  </p>
                </div>
                <div className="flex flex-col gap-2 pt-2 max-w-xs mx-auto">
                  <button
                    type="button"
                    onClick={() => onSelectModel('expandable-10ft')}
                    className="w-full py-2 px-3 rounded-xl bg-blue-50 border border-blue-200 text-blue-900 text-xs font-bold hover:bg-blue-100 transition-colors cursor-pointer"
                  >
                    Switch to 10FT Double-Wing Expandable
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectModel('expandable-20ft')}
                    className="w-full py-2 px-3 rounded-xl bg-blue-600 text-white text-xs font-bold hover:bg-blue-700 transition-colors cursor-pointer"
                  >
                    Switch to 20FT Double-Wing Expandable
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectModel('expandable-30ft')}
                    className="w-full py-2 px-3 rounded-xl bg-white border border-gray-300 text-gray-800 text-xs font-bold hover:bg-gray-50 transition-colors cursor-pointer"
                  >
                    Switch to 30FT Double-Wing Expandable
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectModel('expandable-40ft')}
                    className="w-full py-2 px-3 rounded-xl bg-white border border-gray-300 text-gray-800 text-xs font-bold hover:bg-gray-50 transition-colors cursor-pointer"
                  >
                    Switch to 40FT Flagship Expandable
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectModel('shipping-container-20ft')}
                    className="w-full py-2 px-3 rounded-xl bg-orange-50 border border-orange-200 text-orange-900 text-xs font-bold hover:bg-orange-100 transition-colors cursor-pointer"
                  >
                    Switch to 20FT Traditional Shipping Container
                  </button>
                </div>
              </div>
            ) : (
              <>
                {/* Header / Intro */}
                <div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <h3 className="text-[11px] font-black text-gray-400 uppercase tracking-[0.2em]">
                        Floor plan Customization
                      </h3>
                      <span className="text-[10px] font-bold text-blue-800 uppercase tracking-wider bg-blue-50 px-2 py-0.5 rounded-full border border-blue-200">
                        {isShippingContainer ? 'ISO Shipping Container' : 'Double-Wing Exclusive'}
                      </span>
                    </div>
                    <span className="text-[10px] font-bold text-gray-600 bg-gray-100 px-2 py-0.5 rounded-md font-mono">
                      {currentModel.name?.split(' ').slice(0, 2).join(' ') || '20FT'} Selected
                    </span>
                  </div>
                  <p className="text-[11px] text-gray-500 mt-0.5 leading-snug">
                    {isShippingContainer
                      ? 'Start with the Base Traditional ISO Steel Shell ($0) or choose a customized 1–2 bedroom interior conversion.'
                      : 'Customize room partitions, baths, and living zones for expandable footprints.'}
                  </p>
                </div>

                {/* Quick 3D Viewpoint Mode Bar */}
                <div className="bg-gradient-to-r from-blue-950 via-indigo-950 to-slate-900 p-2.5 rounded-2xl text-white shadow-sm flex flex-col gap-2">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-lg bg-white/10 flex items-center justify-center shrink-0">
                      <LayoutGrid className="w-3.5 h-3.5 text-blue-300" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold leading-tight flex items-center gap-1.5">
                        <span className="truncate">3D Interior Inspection</span>
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse shrink-0" />
                      </div>
                      <div className="text-[10px] text-blue-200/80 truncate">
                        Top-down blueprint &amp; cutaway room viewer
                      </div>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (onPerspectiveChange) onPerspectiveChange('top-down-floorplan');
                        if (!cutawayMode && onCutawayToggle) onCutawayToggle();
                        if (onRoofLiftChange) onRoofLiftChange(0);
                      }}
                      className="px-2.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-bold flex items-center justify-center gap-1 transition-all shadow-xs cursor-pointer"
                      title="Switch to Top-Down 3D Blueprint View"
                    >
                      <Eye className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">Top-Down View</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (onPerspectiveChange) onPerspectiveChange('sectional-cutaway');
                        if (!cutawayMode && onCutawayToggle) onCutawayToggle();
                      }}
                      className="px-2.5 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-[11px] font-semibold flex items-center justify-center gap-1 transition-all cursor-pointer"
                      title="View Cross-Section Cutaway"
                    >
                      <Box className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">Cutaway</span>
                    </button>
                  </div>
                </div>

                {/* Model Footprint Selector Tabs */}
                <div className="bg-gray-50/80 p-2 rounded-2xl border border-gray-200/80 flex items-center justify-between gap-1 text-xs">
                  {(isShippingContainer
                    ? [
                        { id: 'shipping-container-20ft', label: '20FT Container', area: '14.8 m²' },
                        { id: 'shipping-container-40ft', label: '40FT Container', area: '29.7 m²' },
                      ]
                    : [
                        { id: 'expandable-10ft', label: '10FT Micro', area: '18 m²' },
                        { id: 'expandable-20ft', label: '20FT Expandable', area: '38 m²' },
                        { id: 'expandable-30ft', label: '30FT Expandable', area: '58 m²' },
                        { id: 'expandable-40ft', label: '40FT Flagship', area: '75 m²' },
                      ]
                  ).map((m) => {
                    const isCur = state.modelId === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => onSelectModel(m.id as any)}
                        className={`flex-1 py-1.5 px-2 rounded-xl text-center font-bold transition-all cursor-pointer ${
                          isCur
                            ? 'bg-white text-blue-900 shadow-xs border border-blue-200 ring-1 ring-blue-500/20'
                            : 'text-gray-500 hover:text-gray-900 hover:bg-white/50'
                        }`}
                      >
                        <div className="text-[11px] truncate">{m.label}</div>
                        <div className="text-[9px] font-normal text-gray-400">{m.area}</div>
                      </button>
                    );
                  })}
                </div>

                {state.modelId === 'expandable-10ft' ? (() => {
                  /* -----------------------------------------------------------
                     10FT DOUBLE-WING EXPANDABLE: FIXED 1-BEDROOM ARCHITECTURE
                     Strictly 1-Bedroom (Users cannot configure multi-bedroom like 20/30/40ft).
                     Kitchenette is "L"-shaped and optional. Bathroom is optional.
                     ----------------------------------------------------------- */
                  const plan10ft =
                    allFloorPlans.find((p: any) => p.id === '10ft-1bed') ||
                    FLOOR_PLAN_OPTIONS.find((p) => p.id === '10ft-1bed');
                  const plan10ftPrice = plan10ft
                    ? getItemPriceForModel(plan10ft, state.modelId, config.models)
                    : 0;
                  const plan10ftSpec = plan10ft?.unitSpecs?.[state.modelId]?.specDetail;

                  return (
                  <div className="flex flex-col gap-3.5">
                    {/* Architectural Fixed Floor Plan Card */}
                    <div className="p-3.5 rounded-2xl border-2 border-blue-500/40 bg-gradient-to-br from-blue-50/90 via-white to-indigo-50/60 shadow-xs flex flex-col gap-2.5 text-left">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <h4 className="text-sm font-extrabold text-gray-950 leading-tight truncate">
                              {plan10ft?.name || '10FT Dedicated 1-Bedroom Layout'}
                            </h4>
                            <span className="text-[9px] font-black uppercase tracking-wider px-2 py-0.2 rounded-full bg-blue-600 text-white shadow-2xs shrink-0">
                              {plan10ft?.badge || 'Fixed 1-Bed'}
                            </span>
                          </div>
                          <p className="text-[11px] text-blue-900/80 font-medium mt-0.5 truncate">
                            {plan10ftSpec || plan10ft?.tagline || 'Dual-wing footprint (18 m² / 195 sq ft) · Open-concept living'}
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <span className="text-[11px] font-bold font-mono text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-lg border border-emerald-200">
                            {plan10ftPrice === 0
                              ? 'Included'
                              : `+${formatCurrency(plan10ftPrice * markupFactor, config.currency, { ratesMap: config.exchangeRates })}`}
                          </span>
                        </div>
                      </div>

                      <p className="text-[11px] text-gray-600 leading-snug">
                        {plan10ft?.description || 'Open-concept 1-bedroom suite maximizing usable space and flow. Kitchenette and central bath pod can be toggled below.'}
                      </p>

                      {/* 10FT Architectural Floor Plan Diagram */}
                      <div className="relative group">
                        <FloorPlanDiagram
                          planId="10ft-1bed"
                          modelId="expandable-10ft"
                          modelName={currentModel?.name}
                          hasWardrobe={Boolean(state.hasWardrobe)}
                          hasKitchenette={Boolean(state.hasKitchenetteModule)}
                          hasBathPod={Boolean(state.hasLuxuryBathPod)}
                          hasTvConsole={Boolean(state.hasTvConsole)}
                          hasHvacMiniSplit={Boolean(state.hasHvacMiniSplit || state.hasAirConditionerUnit)}
                          showLabels={true}
                          className="w-full h-44 rounded-xl border border-amber-200/80 shadow-2xs"
                        />
                        {/* Interactive 3D Inspect Trigger */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (onPerspectiveChange) onPerspectiveChange('top-down-floorplan');
                            if (!cutawayMode && onCutawayToggle) onCutawayToggle();
                          }}
                          className="absolute bottom-2.5 right-2.5 px-2.5 py-1 rounded-lg bg-gray-900/95 hover:bg-gray-900 text-white text-[10px] font-bold flex items-center gap-1 transition-all shadow-md cursor-pointer"
                        >
                          <Eye className="w-3 h-3 text-amber-300" />
                          <span>Inspect in 3D</span>
                        </button>
                      </div>

                      {/* Room Metrics & Specs */}
                      <div className="grid grid-cols-2 gap-1.5 text-xs">
                        <div className="flex items-center gap-1.5 p-1.5 rounded-xl bg-white border border-gray-200 text-gray-800 font-bold min-w-0">
                          <Bed className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                          <span className="truncate">1 Bed (Fixed)</span>
                        </div>
                        <div className="flex items-center gap-1.5 p-1.5 rounded-xl bg-white border border-gray-200 text-gray-800 font-bold min-w-0">
                          <Bath className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          <span className="truncate">
                            {state.hasLuxuryBathPod ? '1 Restroom' : 'No Restroom'}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 p-1.5 rounded-xl bg-white border border-gray-200 text-gray-800 font-bold min-w-0">
                          <Utensils className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                          <span className="truncate">
                            {state.hasKitchenetteModule ? '"L"-Kitchen' : 'No Kitchen'}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 p-1.5 rounded-xl bg-white border border-gray-200 text-gray-800 font-bold min-w-0">
                          <Maximize2 className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                          <span className="truncate">18 m² / 195 sq ft</span>
                        </div>
                      </div>
                    </div>

                    {/* Optional Modules Configuration (Kitchenette & Bathroom) */}
                    <div className="bg-gray-50/90 rounded-2xl border border-gray-200/90 p-3.5 flex flex-col gap-2.5 text-left">
                      <div className="flex items-center justify-between">
                        <h4 className="text-xs font-black text-gray-900 uppercase tracking-wider flex items-center gap-1.5">
                          <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                          <span>Optional Modules for 10FT</span>
                        </h4>
                        <span className="text-[10px] text-gray-500 font-medium">Click to toggle</span>
                      </div>

                      {/* 1. Optional L-Shaped Kitchenette */}
                      {(() => {
                        const kitchenAddon = availableAddons.find((a: any) => a.id === 'hasKitchenetteModule');
                        const kitchenPrice = (kitchenAddon ? getItemPriceForModel(kitchenAddon, state.modelId, config.models) : 4800) * markupFactor;
                        return (
                          <div className={`p-3 rounded-xl border transition-all ${
                            state.hasKitchenetteModule
                              ? 'bg-white border-amber-300 ring-1 ring-amber-400/30 shadow-xs'
                              : 'bg-white/60 border-gray-200 opacity-80'
                          }`}>
                            <div className="flex items-start justify-between gap-2.5">
                              <div className="flex items-start gap-2 min-w-0">
                                <div className="w-7 h-7 rounded-lg bg-amber-100 flex items-center justify-center text-sm shrink-0 mt-0.5">
                                  🍳
                                </div>
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <h5 className="text-xs font-extrabold text-gray-950 truncate">
                                      "L"-Shaped Kitchenette
                                    </h5>
                                    <span className="text-[9px] font-mono font-bold text-amber-900 bg-amber-50 px-1.5 py-0.2 rounded border border-amber-200 shrink-0">
                                      +{formatCurrency(kitchenPrice, config.currency, { ratesMap: config.exchangeRates })}
                                    </span>
                                  </div>
                                  <p className="text-[10px] text-gray-500 mt-0.5 line-clamp-1 leading-snug">
                                    Quartz countertop with undermount sink, gooseneck faucet, and induction cooktop.
                                  </p>
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  onChange((prev) => ({
                                    ...prev,
                                    hasKitchenetteModule: !prev.hasKitchenetteModule,
                                  }))
                                }
                                className={`px-2.5 py-1 rounded-lg text-[10px] font-bold cursor-pointer transition-all shrink-0 ${
                                  state.hasKitchenetteModule
                                    ? 'bg-amber-600 hover:bg-amber-700 text-white shadow-xs'
                                    : 'bg-gray-200 hover:bg-gray-300 text-gray-800'
                                }`}
                              >
                                {state.hasKitchenetteModule ? '✓ Remove' : '+ Add'}
                              </button>
                            </div>
                          </div>
                        );
                      })()}

                      {/* 2. Optional Central Bathroom Pod */}
                      {(() => {
                        const bathAddon = availableAddons.find((a: any) => a.id === 'hasLuxuryBathPod');
                        const bathPrice = (bathAddon ? getItemPriceForModel(bathAddon, state.modelId, config.models) : 5800) * markupFactor;
                        return (
                          <div className={`p-3 rounded-xl border transition-all ${
                            state.hasLuxuryBathPod
                              ? 'bg-white border-emerald-300 ring-1 ring-emerald-400/30 shadow-xs'
                              : 'bg-white/60 border-gray-200 opacity-80'
                          }`}>
                            <div className="flex items-start justify-between gap-2.5">
                              <div className="flex items-start gap-2 min-w-0">
                                <div className="w-7 h-7 rounded-lg bg-emerald-100 flex items-center justify-center text-sm shrink-0 mt-0.5">
                                  🛁
                                </div>
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <h5 className="text-xs font-extrabold text-gray-950 truncate">
                                      Central Bathroom Pod
                                    </h5>
                                    <span className="text-[9px] font-mono font-bold text-emerald-900 bg-emerald-50 px-1.5 py-0.2 rounded border border-emerald-200 shrink-0">
                                      +{formatCurrency(bathPrice, config.currency, { ratesMap: config.exchangeRates })}
                                    </span>
                                  </div>
                                  <p className="text-[10px] text-gray-500 mt-0.5 line-clamp-1 leading-snug">
                                    Ceramic toilet, vanity sink, backlit mirror, and rainfall shower module.
                                  </p>
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  onChange((prev) => ({
                                    ...prev,
                                    hasLuxuryBathPod: !prev.hasLuxuryBathPod,
                                  }))
                                }
                                className={`px-2.5 py-1 rounded-lg text-[10px] font-bold cursor-pointer transition-all shrink-0 ${
                                  state.hasLuxuryBathPod
                                    ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs'
                                    : 'bg-gray-200 hover:bg-gray-300 text-gray-800'
                                }`}
                              >
                                {state.hasLuxuryBathPod ? '✓ Remove' : '+ Add'}
                              </button>
                            </div>
                          </div>
                        );
                      })()}
                    </div>
                  </div>
                  );
                })() : (
                  <>
                    {/* Bedroom / Layout Filter Chips */}
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
                  {(isShippingContainer
                    ? [
                        { id: 'all', label: `All Layouts (${modelFloorPlans.length})` },
                        { id: 'base', label: `Base Option (${modelFloorPlans.filter((p: any) => p.bedrooms === 0).length})` },
                        { id: '1-bed', label: `1 Bedroom (${modelFloorPlans.filter((p: any) => p.bedrooms === 1).length})` },
                        ...(modelFloorPlans.some((p: any) => p.bedrooms === 2)
                          ? [{ id: '2-bed', label: `2 Bedrooms (${modelFloorPlans.filter((p: any) => p.bedrooms === 2).length})` }]
                          : []),
                      ]
                    : [
                        { id: 'all', label: `All Floor Plans (${modelFloorPlans.length})` },
                        { id: '1-bed', label: `1 Bedroom (${modelFloorPlans.filter((p: any) => p.bedrooms === 1).length})` },
                        { id: '2-bed', label: `2 Bedrooms (${modelFloorPlans.filter((p: any) => p.bedrooms === 2).length})` },
                        { id: '3-bed', label: `3 Bedrooms (${modelFloorPlans.filter((p: any) => p.bedrooms === 3).length})` },
                        { id: '4-bed', label: `4 Bedrooms (${modelFloorPlans.filter((p: any) => p.bedrooms === 4).length})` },
                      ]
                  ).map((filter) => {
                    const isActive = floorPlanFilter === filter.id;
                    return (
                      <button
                        key={filter.id}
                        type="button"
                        onClick={() => setFloorPlanFilter(filter.id as any)}
                        className={`px-2.5 py-1 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                          isActive
                            ? 'bg-blue-600 text-white shadow-xs'
                            : 'bg-gray-100 hover:bg-gray-200/80 text-gray-600'
                        }`}
                      >
                        {filter.label}
                      </button>
                    );
                  })}
                </div>

                {/* List of Floor Plans matching the attached factory blueprint catalog */}
                <div className="grid grid-cols-1 gap-3.5">
                  {filteredFloorPlans.map((plan: any) => {
                    const isSelected = (state.floorPlan || (isShippingContainer ? 'container-base-shell' : '2-bed-1-bath')) === plan.id;
                    const resolvedBedroomLayout: 'base-shell' | '1-bedroom' | '2-bedroom' | '3-bedroom' | '4-bedroom' =
                      plan.bedrooms === 0
                        ? 'base-shell'
                        : plan.bedrooms === 1
                        ? '1-bedroom'
                        : plan.bedrooms === 3
                        ? '3-bedroom'
                        : plan.bedrooms === 4
                        ? '4-bedroom'
                        : '2-bedroom';
                    const planPrice = getItemPriceForModel(plan, state.modelId, config.models);
                    const planUnitSpec = plan.unitSpecs?.[state.modelId]?.specDetail;
                    const isContainerBase = plan.id === 'container-base-shell';

                    return (
                      <div
                        key={plan.id}
                        className={`p-3 sm:p-3.5 rounded-2xl border transition-all text-left relative flex flex-col gap-2.5 ${
                          isSelected
                            ? 'border-blue-600 bg-blue-50/25 shadow-md ring-2 ring-blue-500/20'
                            : 'border-gray-200/90 bg-white hover:border-blue-300 hover:shadow-xs'
                        }`}
                      >
                        {/* Top Row: Plan Name & Badge */}
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <h4 className="text-xs sm:text-sm font-extrabold text-gray-900 leading-tight truncate">
                                {plan.name}
                              </h4>
                              <span
                                className={`text-[9px] font-bold px-1.5 py-0.2 rounded-full border shrink-0 ${
                                  isSelected
                                    ? 'bg-blue-600 text-white border-blue-600 shadow-2xs'
                                    : 'bg-blue-50 text-blue-800 border-blue-200'
                                }`}
                              >
                                {plan.badge}
                              </span>
                            </div>
                            <p className="text-[11px] text-blue-950/70 font-medium mt-0.5 truncate">
                              {plan.tagline}
                            </p>
                          </div>

                          <div className="text-right shrink-0">
                            <div className="text-xs font-bold font-mono text-gray-900">
                              {planPrice === 0
                                ? 'Included'
                                : `+${formatCurrency(planPrice * markupFactor, config.currency, { ratesMap: config.exchangeRates })}`}
                            </div>
                            <div className="text-[9px] text-gray-400">
                              {planPrice === 0 ? 'Base setup' : isShippingContainer ? 'Interior fitout' : 'Bedroom addition'}
                            </div>
                          </div>
                        </div>

                        {/* Architectural Floor Plan SVG Diagram */}
                        <div className="relative group">
                          <FloorPlanDiagram
                            planId={plan.id}
                            modelId={state.modelId}
                            modelName={currentModel?.name}
                            hasWardrobe={Boolean(state.hasWardrobe)}
                            hasTvConsole={Boolean(state.hasTvConsole)}
                            hasHvacMiniSplit={Boolean(state.hasHvacMiniSplit || state.hasAirConditionerUnit)}
                            hasLivingSofa={Boolean(state.hasLivingSofa)}
                            hasRelaxationChair={Boolean(state.hasRelaxationChair)}
                            containerWindows={state.containerWindows}
                            hasKitchenette={
                              isContainerBase
                                ? (isSelected ? Boolean(state.hasKitchenetteModule) : true)
                                : isSelected
                                ? Boolean(state.hasKitchenetteModule)
                                : plan.id !== '4-bed-quad-suite'
                            }
                            hasBathPod={
                              isContainerBase
                                ? (isSelected ? Boolean(state.hasLuxuryBathPod) : true)
                                : isSelected
                                ? Boolean(state.hasLuxuryBathPod)
                                : true
                            }
                            showLabels={true}
                            className="w-full h-44 rounded-xl border border-amber-200/60"
                          />
                          {/* Interactive 3D Inspect Trigger */}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onChange((prev) => ({
                                ...prev,
                                floorPlan: plan.id,
                                bedroomLayout: resolvedBedroomLayout,
                                hasLuxuryBathPod: true,
                                hasKitchenetteModule: isContainerBase ? true : plan.id !== '4-bed-quad-suite',
                                ...(isContainerBase
                                  ? {
                                      hasLuxuryBedSuite: false,
                                      hasLivingSofa: false,
                                      hasRelaxationChair: false,
                                      hasWardrobe: false,
                                      hasTvConsole: false,
                                    }
                                  : {}),
                              }));
                              if (onPerspectiveChange) onPerspectiveChange('top-down-floorplan');
                              if (!cutawayMode && onCutawayToggle) onCutawayToggle(true);
                            }}
                            className="absolute bottom-2.5 right-2.5 px-2.5 py-1 rounded-lg bg-gray-900/95 hover:bg-gray-900 text-white text-[10px] font-bold flex items-center gap-1 transition-all shadow-xs cursor-pointer"
                          >
                            <Eye className="w-3 h-3 text-amber-300" />
                            <span>Inspect in 3D</span>
                          </button>
                        </div>

                        {/* Room Metrics & Icons */}
                        <div className="grid grid-cols-2 gap-1.5 text-[10px]">
                          <div className="flex items-center gap-1.5 p-1 rounded-lg bg-gray-50 border border-gray-100 text-gray-700 font-semibold min-w-0">
                            <Bed className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                            <span className="truncate">
                              {plan.bedrooms === 0 ? '0 Bed · Studio' : `${plan.bedrooms} Bed${plan.bedrooms > 1 ? 's' : ''}`}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 p-1 rounded-lg bg-gray-50 border border-gray-100 text-gray-700 font-semibold min-w-0">
                            <Bath className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                            <span className="truncate">
                              {plan.bathrooms === 0 ? 'Optional Bath' : isContainerBase ? '1 Toilet & Bath' : `${plan.bathrooms} Restroom`}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 p-1 rounded-lg bg-gray-50 border border-gray-100 text-gray-700 font-semibold min-w-0">
                            <Tv className="w-3.5 h-3.5 text-purple-600 shrink-0" />
                            <span className="truncate">
                              {isContainerBase ? 'Elec + Plumb' : plan.livingRooms > 0 ? `${plan.livingRooms} Living` : 'Quad Enclosed'}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 p-1 rounded-lg bg-gray-50 border border-gray-100 text-gray-700 font-semibold min-w-0">
                            <Utensils className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                            <span className="truncate">
                              {isContainerBase
                                ? 'Kitchenette'
                                : plan.id === '4-bed-quad-suite'
                                ? 'Communal Hall'
                                : plan.id.includes('lounge')
                                ? 'Lounge & Bar'
                                : plan.id.includes('dining')
                                ? 'Banquet 8-Seat'
                                : 'Kitchenette'}
                            </span>
                          </div>
                        </div>

                        {/* Description & Recommended For - Compact layout */}
                        <div className="space-y-1 text-xs text-gray-600">
                          <p className="text-[11px] leading-snug line-clamp-2 text-gray-500">
                            {planUnitSpec || plan.description}
                          </p>
                          <div className="text-[10px] bg-blue-50/60 px-2 py-1 rounded-lg border border-blue-100/80 text-blue-950 flex items-center gap-1.5 truncate">
                            <Info className="w-3 h-3 text-blue-600 shrink-0" />
                            <span className="truncate"><strong>Best For:</strong> {plan.recommendedFor}</span>
                          </div>
                        </div>

                        {/* Architectural Feature Bullets */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 pt-1 border-t border-gray-100">
                          {(plan.features || []).slice(0, 4).map((feat: string, fIdx: number) => (
                            <div key={fIdx} className="flex items-center gap-1.5 text-[10px] text-gray-600 min-w-0">
                              <Check className="w-3 h-3 text-emerald-600 shrink-0" />
                              <span className="truncate">{feat}</span>
                            </div>
                          ))}
                        </div>

                        {/* Bottom Action Selection Button */}
                        <button
                          type="button"
                          onClick={() => {
                            onChange((prev) => ({
                              ...prev,
                              floorPlan: plan.id,
                              bedroomLayout: resolvedBedroomLayout,
                              hasLuxuryBathPod: true,
                              hasKitchenetteModule: isContainerBase ? true : plan.id !== '4-bed-quad-suite',
                              ...(isContainerBase
                                ? {
                                    hasLuxuryBedSuite: false,
                                    hasLivingSofa: false,
                                    hasRelaxationChair: false,
                                    hasWardrobe: false,
                                    hasTvConsole: false,
                                  }
                                : {}),
                            }));
                            if (onPerspectiveChange) onPerspectiveChange('top-down-floorplan');
                            if (!cutawayMode && onCutawayToggle) onCutawayToggle(true);
                          }}
                          className={`w-full py-2.5 px-4 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer ${
                            isSelected
                              ? 'bg-blue-600 text-white shadow-sm ring-2 ring-blue-500/20'
                              : 'bg-gray-100 hover:bg-blue-50 text-gray-800 hover:text-blue-900 border border-gray-200 hover:border-blue-200'
                          }`}
                        >
                          {isSelected ? (
                            <>
                              <CheckCircle2 className="w-4 h-4 text-white" />
                              <span>Selected Floor Plan Layout</span>
                            </>
                          ) : (
                            <>
                              <span>Apply This Floor Plan</span>
                            </>
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </>
            )}

                {/* Optional Modular Room Furnishings: Wardrobe Suite */}
                <div className="p-4 rounded-2xl border border-gray-200 bg-gradient-to-br from-amber-50/40 via-white to-orange-50/30 space-y-2.5 shadow-2xs">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Box className="w-4 h-4 text-orange-600" />
                      <h4 className="text-xs font-bold text-gray-900">Optional Room Furnishings</h4>
                    </div>
                    <span className="text-[10px] font-bold text-orange-700 uppercase tracking-wider bg-orange-100/70 px-2 py-0.5 rounded-full border border-orange-200">
                      Modular Furniture
                    </span>
                  </div>
                  <p className="text-xs text-gray-500">
                    Wardrobes are optional modular additions for the rooms. You can add or remove them freely like any other turnkey furniture.
                  </p>
                  {/* Optional Custom Wardrobe Suite */}
                  <label className={`flex items-start gap-3 p-3 rounded-xl border transition-all cursor-pointer ${
                    state.hasWardrobe 
                      ? 'border-orange-500 bg-orange-50/20 shadow-xs ring-1 ring-orange-500/20' 
                      : 'border-gray-200 bg-white hover:border-gray-300'
                  }`}>
                    <input 
                      type="checkbox"
                      checked={Boolean(state.hasWardrobe)}
                      onChange={(e) => onChange((prev) => ({ ...prev, hasWardrobe: e.target.checked }))}
                      className="mt-0.5 rounded border-gray-300 text-orange-600 focus:ring-orange-500 w-4 h-4 cursor-pointer"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-gray-900">Custom Fitted Bedroom Wardrobe Suite</span>
                        <span className="text-xs font-bold text-orange-600">
                          {formatCurrency(1250 * markupFactor, config.currency, { ratesMap: config.exchangeRates })}
                        </span>
                      </div>
                      <p className="text-[11px] text-gray-500 mt-0.5 leading-relaxed">
                        Floor-to-ceiling multi-compartment wardrobes with integrated hanging rails, shelving, soft-close drawers, and interior LED lighting for private bedrooms.
                      </p>
                    </div>
                  </label>

                  {/* Optional Television & Media Console */}
                  <label className={`flex items-start gap-3 p-3 rounded-xl border transition-all cursor-pointer ${
                    state.hasTvConsole 
                      ? 'border-orange-500 bg-orange-50/20 shadow-xs ring-1 ring-orange-500/20' 
                      : 'border-gray-200 bg-white hover:border-gray-300'
                  }`}>
                    <input 
                      type="checkbox"
                      checked={Boolean(state.hasTvConsole)}
                      onChange={(e) => onChange((prev) => ({ ...prev, hasTvConsole: e.target.checked }))}
                      className="mt-0.5 rounded border-gray-300 text-orange-600 focus:ring-orange-500 w-4 h-4 cursor-pointer"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-gray-900">Television &amp; Floating Media Console</span>
                        <span className="text-xs font-bold text-orange-600">
                          {formatCurrency((state.modelId === 'expandable-40ft' ? 1350 : state.modelId === 'expandable-30ft' ? 1150 : 950) * markupFactor, config.currency, { ratesMap: config.exchangeRates })}
                        </span>
                      </div>
                      <p className="text-[11px] text-gray-500 mt-0.5 leading-relaxed">
                        Wall-mounted 50&quot; 4K Smart TV paired with a minimalist floating timber entertainment console, acoustic wood slat accent, and concealed cable management.
                      </p>
                    </div>
                  </label>
                </div>
              </>
            )}
          </div>
        )}

        {/* =========================================================================
            1. WALL PANELS & CLADDING (OUTDOOR & INDOOR DUAL SCOPE)
           ========================================================================= */}
        {activeCategory === 'Wall Panels' && (
          <div className="space-y-4">
            <div>
              <div className="flex items-center justify-between">
                <h3 className="text-[11px] font-black text-gray-400 uppercase tracking-[0.2em]">
                  2. Wall Panels &amp; Finishes
                </h3>
                <span className="text-[10px] font-bold text-orange-700 uppercase tracking-wider bg-orange-50 px-2 py-0.5 rounded-full border border-orange-200">
                  Outdoor &amp; Indoor Selection
                </span>
              </div>
              <p className="text-xs text-gray-500 mt-1">
                Customize both the exterior facade cladding and interior wallboards. Choose outdoor weatherproof color steel or carved panels, and indoor bamboo-charcoal, acoustic wood slats, or UV marble.
              </p>
            </div>

            {/* Dual Scope Selector: Outdoor vs Indoor */}
            <div className="bg-gray-100/90 p-1.5 rounded-2xl flex items-center gap-1.5 border border-gray-200/90 shadow-2xs">
              <button
                type="button"
                onClick={() => {
                  setWallScope('exterior');
                  if (cutawayMode && onCutawayToggle) {
                    onCutawayToggle(false);
                  }
                  if (onPerspectiveChange) {
                    onPerspectiveChange('exterior-iso');
                  }
                }}
                className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-bold transition-all duration-200 cursor-pointer select-none active:scale-[0.98] ${
                  wallScope === 'exterior'
                    ? 'bg-white text-gray-950 shadow-sm border border-gray-300 ring-2 ring-black/5 font-extrabold'
                    : 'text-gray-600 hover:text-gray-950 hover:bg-white/60 font-semibold'
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <span className="text-sm">🏡</span>
                  <span className="tracking-tight">Outdoor / Exterior</span>
                </div>
                <span
                  className={`text-[10px] px-2 py-0.5 rounded-full font-mono font-bold transition-all flex items-center gap-1 ${
                    wallScope === 'exterior'
                      ? 'bg-orange-600 text-white shadow-2xs border border-orange-700/30'
                      : 'bg-gray-200 text-gray-700 border border-gray-300/40'
                  }`}
                >
                  <span>{availableWallOptions.length}</span>
                  <span className="text-[9px] opacity-85">Finishes</span>
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setWallScope('interior');
                  if (!cutawayMode && onCutawayToggle) {
                    onCutawayToggle(true);
                  }
                  if (onPerspectiveChange) {
                    onPerspectiveChange('interior-walkthrough');
                  }
                  if (onRoofLiftChange) {
                    onRoofLiftChange(50);
                  }
                }}
                className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs transition-all duration-200 cursor-pointer select-none active:scale-[0.98] ${
                  wallScope === 'interior'
                    ? 'bg-gradient-to-r from-amber-600 via-amber-500 to-orange-500 text-white font-extrabold shadow-md shadow-amber-600/30 ring-2 ring-amber-400/60 border border-amber-300'
                    : 'bg-white hover:bg-amber-50/80 text-gray-800 hover:text-amber-950 font-bold border border-gray-200 hover:border-amber-300 shadow-2xs'
                }`}
              >
                <div className="flex items-center gap-1.5">
                  {wallScope === 'interior' ? (
                    <span className="inline-flex rounded-full h-2 w-2 bg-white" />
                  ) : (
                    <span className="text-sm">🛋️</span>
                  )}
                  <span className="tracking-tight">Indoor / Interior</span>
                </div>
                <span
                  className={`text-[10px] px-2 py-0.5 rounded-full font-mono font-bold transition-all flex items-center gap-1 ${
                    wallScope === 'interior'
                      ? 'bg-black/40 text-white border border-white/30 shadow-2xs'
                      : 'bg-amber-100/90 text-amber-900 border border-amber-200/80'
                  }`}
                >
                  <span>{availableInteriorWallOptions.length}</span>
                  <span className="text-[9px] opacity-85">Finishes</span>
                </span>
              </button>
            </div>

            {/* Current Active Pair Summary */}
            <div className="bg-[#FAF8F5] border border-orange-200/60 rounded-xl p-2.5 flex items-center justify-between text-[11px] shadow-2xs">
              <div className="flex items-center gap-1.5 truncate">
                <span className="text-[10px] font-bold text-orange-800 uppercase tracking-wider bg-orange-100 px-1.5 py-0.2 rounded shrink-0">
                  {wallScope === 'exterior' ? 'Selected Exterior' : 'Selected Interior'}
                </span>
                <span className="font-bold text-gray-900 truncate">
                  {wallScope === 'exterior'
                    ? availableWallOptions.find((w: any) => w.id === state.wallCladding)?.name || 'Custom Finish'
                    : availableInteriorWallOptions.find((w: any) => w.id === state.interiorWall)?.name || 'Custom Wallboard'}
                </span>
              </div>
              <span className="text-[10px] font-mono text-gray-500 shrink-0 ml-2">
                Scope: {wallScope === 'exterior' ? 'Outside Facade' : 'Inside Rooms'}
              </span>
            </div>

            {/* =================================================================
                A. OUTDOOR / EXTERIOR WALL PANELS
               ================================================================= */}
            {wallScope === 'exterior' && (
              <div className="space-y-4">
                {isShippingContainer ? (
                  /* Container Exterior Showcase: 10apples Signature Wrap + 4 Fluted Cladding Palettes + ISO Steel */
                  <div className="bg-white border border-gray-200/90 rounded-2xl p-3.5 space-y-3 shadow-2xs">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-orange-600" />
                        <span className="text-xs font-bold text-gray-950">
                          Container Exterior Palettes
                        </span>
                      </div>
                      <span className="text-[10px] font-mono font-bold text-orange-800 bg-orange-100/90 border border-orange-200 px-2 py-0.5 rounded-full">
                        Signature Wrap & Fluted
                      </span>
                    </div>

                    {containerWrapOption && (
                      <button
                        type="button"
                        onClick={() => onChange((prev) => ({ ...prev, wallCladding: containerWrapOption.id }))}
                        className={`w-full group flex items-center gap-3 p-2.5 rounded-2xl border transition-all cursor-pointer select-none active:scale-[0.99] text-left ${
                          state.wallCladding === containerWrapOption.id
                            ? 'bg-lime-50/70 border-lime-500 ring-2 ring-lime-500/30 shadow-xs'
                            : 'bg-gray-50/60 border-gray-200 hover:border-lime-400 hover:bg-lime-50/30'
                        }`}
                      >
                        <div className="w-24 h-14 rounded-xl border border-black/15 overflow-hidden shrink-0 relative bg-[#7fff00]">
                          <img
                            src={containerWrapOption.image || '/assets/aistudio/branding_96a37264.png'}
                            alt={containerWrapOption.name}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-xs font-extrabold text-gray-950 truncate">
                              {containerWrapOption.name}
                            </span>
                            <span className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-[#7fff00] text-black border border-black/10">
                              360° Shell Wrap
                            </span>
                          </div>
                          <p className="text-[10px] text-gray-600 line-clamp-2 mt-0.5 leading-snug">
                            Full-perimeter lime chartreuse graphic wrap across front, back & cargo ends.
                          </p>
                        </div>
                        <div className="shrink-0 flex flex-col items-end gap-1">
                          <span
                            className={`text-[9px] font-mono font-bold px-2 py-0.5 rounded-full ${
                              state.wallCladding === containerWrapOption.id
                                ? 'bg-black text-[#7fff00]'
                                : 'bg-gray-200 text-gray-700'
                            }`}
                          >
                            {getItemPriceForModel(containerWrapOption, state.modelId, config.models) === 0
                              ? 'Included'
                              : formatCurrency(
                                  getItemPriceForModel(containerWrapOption, state.modelId, config.models) * markupFactor,
                                  config.currency,
                                  { showPlus: true, ratesMap: config.exchangeRates }
                                )}
                          </span>
                          {state.wallCladding === containerWrapOption.id && (
                            <span className="w-5 h-5 rounded-full bg-black text-[#7fff00] text-[10px] font-black flex items-center justify-center">
                              ✓
                            </span>
                          )}
                        </div>
                      </button>
                    )}

                    <div className="grid grid-cols-4 gap-2">
                      {containerFlutedWallOptions.map((opt: any) => {
                        const isCurrent = state.wallCladding === opt.id;
                        const shortLabel = opt.name.replace(/\s*Fluted Cladding/i, '').trim();
                        const priceVal = getItemPriceForModel(opt, state.modelId, config.models);
                        const fluteShadow =
                          opt.id === 'fluted-antracite'
                            ? 'rgba(0,0,0,0.68)'
                            : opt.id === 'fluted-pale-oak'
                            ? 'rgba(92,76,58,0.42)'
                            : 'rgba(28,16,8,0.52)';
                        const fluteHighlight =
                          opt.id === 'fluted-antracite'
                            ? 'rgba(255,255,255,0.12)'
                            : 'rgba(255,255,255,0.22)';

                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => onChange((prev) => ({ ...prev, wallCladding: opt.id }))}
                            className={`group flex flex-col items-center gap-1.5 p-2 rounded-2xl border transition-all cursor-pointer select-none active:scale-[0.98] ${
                              isCurrent
                                ? 'bg-orange-50/50 border-orange-500 ring-2 ring-orange-500/25 shadow-xs'
                                : 'bg-white border-gray-200 hover:border-orange-300 hover:bg-orange-50/20 shadow-2xs'
                            }`}
                            title={`${opt.name} — ${priceVal === 0 ? 'Included' : formatCurrency(priceVal * markupFactor, config.currency, { ratesMap: config.exchangeRates })}`}
                          >
                            <span
                              className="w-full h-14 rounded-xl border border-black/20 shadow-inner shrink-0 flex items-center justify-center relative overflow-hidden transition-transform group-hover:scale-[1.03]"
                              style={{
                                backgroundColor: opt.color || '#ccc',
                                backgroundImage: `repeating-linear-gradient(90deg, ${fluteHighlight} 0px, transparent 2px, transparent 5px, ${fluteShadow} 6px, ${fluteShadow} 8px)`,
                              }}
                            >
                              {isCurrent && (
                                <span className="w-5 h-5 rounded-full bg-orange-600/95 text-[11px] font-black text-white z-10 flex items-center justify-center shadow-sm">
                                  ✓
                                </span>
                              )}
                            </span>
                            <span className="text-[10px] font-bold uppercase tracking-wider text-gray-900 truncate w-full text-center leading-tight">
                              {shortLabel}
                            </span>
                            <span
                              className={`text-[9px] font-mono font-semibold px-1.5 py-0.5 rounded-full transition-colors truncate max-w-full ${
                                isCurrent
                                  ? 'bg-orange-600 text-white shadow-2xs'
                                  : 'bg-gray-100 text-gray-600 group-hover:bg-orange-100/80 group-hover:text-orange-900'
                              }`}
                            >
                              {priceVal === 0
                                ? 'Included'
                                : formatCurrency(priceVal * markupFactor, config.currency, { showPlus: true, ratesMap: config.exchangeRates })}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {containerSteelWallOptions.length > 0 && (
                      <div className="pt-2 border-t border-gray-100 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500">
                            Corrugated ISO Steel
                          </span>
                          <span className="text-[9px] font-mono text-gray-400">SPA-H Weathering</span>
                        </div>
                        <div className="grid grid-cols-3 gap-2">
                          {containerSteelWallOptions.map((opt: any) => {
                            const isCurrent = state.wallCladding === opt.id;
                            const priceVal = getItemPriceForModel(opt, state.modelId, config.models);
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => onChange((prev) => ({ ...prev, wallCladding: opt.id }))}
                                className={`group flex items-center gap-2 p-2 rounded-xl border transition-all cursor-pointer select-none ${
                                  isCurrent
                                    ? 'bg-orange-50/50 border-orange-500 ring-1 ring-orange-500/25 shadow-xs'
                                    : 'bg-gray-50/60 border-gray-200 hover:border-orange-300 hover:bg-orange-50/20'
                                }`}
                              >
                                <span
                                  className="w-6 h-6 rounded-lg border border-black/15 shrink-0 flex items-center justify-center relative overflow-hidden"
                                  style={{
                                    backgroundColor: opt.color || '#8f3822',
                                    backgroundImage:
                                      'repeating-linear-gradient(90deg, rgba(255,255,255,0.12) 0px, transparent 2px, rgba(0,0,0,0.22) 4px, rgba(0,0,0,0.22) 6px)',
                                  }}
                                >
                                  {isCurrent && <span className="text-[10px] font-black text-white drop-shadow">✓</span>}
                                </span>
                                <div className="min-w-0 text-left">
                                  <div className="text-[10px] font-bold text-gray-900 truncate leading-tight">
                                    {opt.name}
                                  </div>
                                  <div className="text-[9px] font-mono text-gray-500 truncate">
                                    {priceVal === 0
                                      ? 'Included'
                                      : formatCurrency(priceVal * markupFactor, config.currency, { showPlus: true, ratesMap: config.exchangeRates })}
                                  </div>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  /* Quick 12-Design Factory Catalog Swatch Grid (Expandable / Cabin Series) */
                  <div className="bg-white border border-gray-200/90 rounded-2xl p-3.5 space-y-3 shadow-2xs">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-orange-600" />
                        <span className="text-xs font-bold text-gray-950">
                          12 Official Factory Exterior Designs
                        </span>
                      </div>
                      <span className="text-[10px] font-mono font-bold text-orange-800 bg-orange-100/90 border border-orange-200 px-2 py-0.5 rounded-full">
                        Spec Sheet Catalog (12)
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                      {factory12WallOptions.map((opt: any) => {
                        const isCurrent = state.wallCladding === opt.id;
                        const englishName = opt.name.split(' (')[0];
                        const isWood = opt.id === 'wenge' || opt.id === 'big-eye-wood' || opt.id === 'pine-knot';
                        const isBrick = opt.id === 'multi-color-brick' || opt.id === 'golden-buff-brick' || opt.id === 'classic-red-brick' || opt.id === 'antique-blue-brick';
                        const isStone = opt.id === 'culture-stone' || opt.id === 'ancient-wall-grey';
                        const isGreen = opt.id === 'grass-green';

                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => onChange((prev) => ({ ...prev, wallCladding: opt.id }))}
                            className={`group flex flex-col items-center gap-1.5 p-2 rounded-2xl border transition-all cursor-pointer select-none active:scale-[0.98] ${
                              isCurrent
                                ? 'bg-orange-50/50 border-orange-500 ring-2 ring-orange-500/25 shadow-xs'
                                : 'bg-white border-gray-200 hover:border-orange-300 hover:bg-orange-50/20 shadow-2xs'
                            }`}
                            title={`${englishName} — ${getItemPriceForModel(opt, state.modelId, config.models) === 0 ? 'Included' : formatCurrency(getItemPriceForModel(opt, state.modelId, config.models) * markupFactor, config.currency, { ratesMap: config.exchangeRates })}`}
                          >
                            <span
                              className="w-10 h-10 rounded-xl border border-black/15 shadow-2xs shrink-0 flex items-center justify-center relative overflow-hidden transition-transform group-hover:scale-105"
                              style={{ backgroundColor: opt.color || '#ccc' }}
                            >
                              {/* Realistic Simulated Visual Reliefs */}
                              {isWood && (
                                <div className="w-full h-full flex justify-between px-0.5 py-0.5 opacity-60">
                                  <span className="w-1 h-full bg-black/25 rounded-xs" />
                                  <span className="w-1 h-full bg-black/25 rounded-xs" />
                                  <span className="w-1 h-full bg-black/25 rounded-xs" />
                                </div>
                              )}
                              {isBrick && (
                                <div className="absolute inset-0 opacity-40 bg-[repeating-linear-gradient(0deg,transparent,transparent_4px,rgba(0,0,0,0.3)_4px,rgba(0,0,0,0.3)_5px)]" />
                              )}
                              {isStone && (
                                <div className="absolute inset-0 opacity-45 bg-[radial-gradient(#000_1px,transparent_1px)] [background-size:4px_4px]" />
                              )}
                              {isGreen && (
                                <div className="absolute inset-0 opacity-30 bg-[linear-gradient(90deg,transparent,rgba(255,255,255,0.6),transparent)]" />
                              )}
                              {isCurrent && (
                                <span className="text-xs font-black text-white z-10 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
                                  ✓
                                </span>
                              )}
                            </span>
                            <span className="text-[10px] font-bold text-gray-900 truncate w-full text-center leading-tight tracking-tight">
                              {englishName}
                            </span>
                            <span
                              className={`text-[9px] font-mono font-semibold px-1.5 py-0.5 rounded-full transition-colors truncate max-w-full ${
                                isCurrent
                                  ? 'bg-orange-600 text-white shadow-2xs'
                                  : 'bg-gray-100 text-gray-600 group-hover:bg-orange-100/80 group-hover:text-orange-900'
                              }`}
                            >
                              {getItemPriceForModel(opt, state.modelId, config.models) === 0
                                ? 'Included'
                                : formatCurrency(getItemPriceForModel(opt, state.modelId, config.models) * markupFactor, config.currency, { showPlus: true, ratesMap: config.exchangeRates })}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Sub-category Filter: Exterior */}
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
                  {(isShippingContainer
                    ? [
                        { id: 'all', label: 'All Exterior Finishes' },
                        { id: 'Container Wrap', label: '🎨 Brand Wrap' },
                        { id: 'Container Fluted', label: '🪵 Container Fluted' },
                        { id: 'Container Steel', label: '🚢 Container Steel' },
                        { id: 'Factory 12 Catalog', label: '⭐ Factory 12 Catalog' },
                        { id: 'Wood Grain', label: '🌲 Timber Finishes' },
                        { id: 'Carved Masonry', label: '🏛️ Carved Slate' },
                        { id: 'Brick Masonry', label: '🧱 Brick & Stone' },
                        { id: 'Color Steel Plate', label: '⚡ Solid Color Steel' },
                        { id: 'Aerospace Shell', label: '🚀 Aerospace Shell' },
                      ]
                    : [
                        { id: 'all', label: 'All Exterior Finishes' },
                        { id: 'Factory 12 Catalog', label: '⭐ Factory 12 Catalog' },
                        { id: 'Container Fluted', label: '🪵 Container Fluted' },
                        { id: 'Container Steel', label: '🚢 Container Steel' },
                        { id: 'Wood Grain', label: '🌲 Timber Finishes' },
                        { id: 'Carved Masonry', label: '🏛️ Carved Slate' },
                        { id: 'Brick Masonry', label: '🧱 Brick & Stone' },
                        { id: 'Color Steel Plate', label: '⚡ Solid Color Steel' },
                        { id: 'Aerospace Shell', label: '🚀 Aerospace Shell' },
                      ]
                  ).map((cat) => {
                    const isSelected = wallSubFilter === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setWallSubFilter(cat.id)}
                        className={`px-2.5 py-1 text-[11px] font-bold rounded-lg transition-all whitespace-nowrap cursor-pointer ${
                          isSelected
                            ? 'bg-black text-white shadow-xs'
                            : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                        }`}
                      >
                        {cat.label}
                      </button>
                    );
                  })}
                </div>

                {/* Exterior Options Cards Grid */}
                <div className="grid grid-cols-1 gap-2.5">
                  {filteredWallOptions.map((opt: any) => {
                    const isSelected = state.wallCladding === opt.id;
                    const englishName = opt.name.split(' (')[0];
                    const isFlutedSwatch = opt.category === 'Container Fluted' || String(opt.id).startsWith('fluted-');

                    return (
                      <button
                        key={opt.id}
                        onClick={() =>
                          onChange((prev) => ({ ...prev, wallCladding: opt.id }))
                        }
                        className={`text-left p-3.5 rounded-2xl border transition-all relative flex flex-col gap-1.5 cursor-pointer ${
                          isSelected
                            ? 'border-orange-600 bg-orange-50/20 shadow-xs ring-1 ring-orange-500/20'
                            : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50 bg-white'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2.5">
                            <span
                              className="w-8 h-8 rounded-lg border border-black/15 shrink-0 shadow-xs relative overflow-hidden flex items-center justify-center"
                              style={{
                                backgroundColor: opt.color || '#ccc',
                                ...(isFlutedSwatch
                                  ? {
                                      backgroundImage:
                                        'repeating-linear-gradient(90deg, rgba(255,255,255,0.18) 0px, transparent 1.5px, rgba(0,0,0,0.45) 4px, rgba(0,0,0,0.45) 5.5px)',
                                    }
                                  : {}),
                              }}
                            >
                              {opt.image && (
                                <img
                                  src={opt.image}
                                  alt={englishName}
                                  className="w-full h-full object-cover"
                                />
                              )}
                              {isSelected && !opt.image && (
                                <span className="text-[10px] text-white font-bold drop-shadow">✓</span>
                              )}
                            </span>
                            <div>
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="text-xs font-bold text-gray-900">
                                  {englishName}
                                </span>
                                {opt.badge && (
                                  <span className="text-[10px] font-bold px-1.5 py-0.2 rounded-md bg-gray-100 text-gray-700">
                                    {opt.badge}
                                  </span>
                                )}
                              </div>
                              <span className="text-[10px] text-gray-400 font-medium">
                                {opt.category}
                              </span>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold font-mono text-gray-900">
                              {getItemPriceForModel(opt, state.modelId, config.models) === 0 ? 'Included' : formatCurrency(getItemPriceForModel(opt, state.modelId, config.models) * markupFactor, config.currency, { showPlus: true, ratesMap: config.exchangeRates })}
                            </span>
                            {isSelected ? (
                              <div className="w-5 h-5 rounded-full bg-orange-600 flex items-center justify-center shrink-0">
                                <span className="text-[10px] text-white font-bold">✓</span>
                              </div>
                            ) : (
                              <div className="w-5 h-5 rounded-full border border-gray-300 shrink-0" />
                            )}
                          </div>
                        </div>

                        <p className="text-[11px] text-gray-500 leading-snug line-clamp-2 mt-1">
                          {opt.description}
                        </p>

                        {opt.specDetail && (
                          <div className="mt-0.5 text-[10px] text-gray-600 font-mono bg-orange-50/80 border border-orange-200/60 px-2 py-0.5 rounded-md truncate max-w-full">
                            Spec: {opt.specDetail}
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* =================================================================
                B. INDOOR / INTERIOR WALL PANELS & FINISHES (6 COLLECTIONS)
               ================================================================= */}
            {wallScope === 'interior' && (
              <div className="space-y-4">
                {/* 6 Collections Catalog Header Card */}
                <div className="bg-gradient-to-r from-amber-900 via-amber-800 to-amber-950 text-white p-3.5 rounded-2xl shadow-sm border border-amber-700/50 space-y-2">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-[11px] font-black uppercase tracking-[0.2em] text-amber-200">
                        Architectural Interior Wall Collections
                      </div>
                      <h4 className="text-sm font-black tracking-tight text-white mt-0.5">
                        6 Collections • Multiple Finishes • Unlimited Inspiration
                      </h4>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        if (!cutawayMode && onCutawayToggle) {
                          onCutawayToggle(true);
                        }
                        if (onPerspectiveChange) {
                          onPerspectiveChange('interior-walkthrough');
                        }
                        if (onRoofLiftChange) {
                          onRoofLiftChange(60);
                        }
                      }}
                      className="px-2.5 py-1.5 bg-white/15 hover:bg-white/25 border border-white/25 rounded-xl text-[10px] font-bold text-white flex items-center gap-1 shadow-2xs transition-colors cursor-pointer shrink-0"
                    >
                      <Eye className="w-3 h-3 text-amber-300" />
                      <span>View Inside 3D</span>
                    </button>
                  </div>
                  <p className="text-[11px] text-amber-100/80 leading-relaxed">
                    Select from 24 premium wall finishes spanning organic wood grain, acoustic tactile fabrics, sleek architectural metals, bold natural marbles, high-specular mirrors, and fluid water ripples.
                  </p>
                </div>

                {/* 6 Collection Tabs */}
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
                  {[
                    { id: 'all', label: `All Finishes (${availableInteriorWallOptions.length})` },
                    { id: 'Wood Grain', label: '🪵 Wood Grain (4)' },
                    { id: 'Fabric', label: '🧶 Fabric (4)' },
                    { id: 'Metal', label: '⚡ Metal (4)' },
                    { id: 'Marble/Rock', label: '🏛️ Marble/Rock (4)' },
                    { id: 'Mirror', label: '🪞 Mirror (4)' },
                    { id: 'Water Ripple', label: '💧 Water Ripple (4)' },
                  ].map((cat) => {
                    const isSelected = interiorWallSubFilter === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setInteriorWallSubFilter(cat.id)}
                        className={`px-2.5 py-1 text-[11px] font-bold rounded-lg transition-all whitespace-nowrap cursor-pointer ${
                          isSelected
                            ? 'bg-amber-600 text-white shadow-xs'
                            : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                        }`}
                      >
                        {cat.label}
                      </button>
                    );
                  })}
                </div>

                {/* Quick Swatch Grid for Interior Wallboards */}
                <div className="bg-white border border-gray-200/90 rounded-2xl p-3.5 space-y-2.5 shadow-2xs">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-amber-600 animate-pulse" />
                      <span className="text-xs font-bold text-gray-900">
                        {interiorWallSubFilter === 'all'
                          ? '24 Interior Finishes Palette'
                          : `${interiorWallSubFilter} Palette`}
                      </span>
                    </div>
                    <span className="text-[10px] font-mono font-bold text-amber-800 bg-amber-100/90 border border-amber-200 px-2 py-0.5 rounded-full">
                      {availableInteriorWallOptions.find((w: any) => w.id === state.interiorWall)?.name || 'Custom Finish'}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                    {filteredInteriorWallOptions.map((opt: any) => {
                      const isCurrent = state.interiorWall === opt.id;
                      const isWood = opt.category === 'Wood Grain';
                      const isFabric = opt.category === 'Fabric';
                      const isMetal = opt.category === 'Metal';
                      const isMarble = opt.category === 'Marble/Rock';
                      const isMirror = opt.category === 'Mirror';
                      const isRipple = opt.category === 'Water Ripple';

                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => onChange((prev) => ({ ...prev, interiorWall: opt.id }))}
                          className={`group flex flex-col items-center gap-1 p-1.5 rounded-xl border transition-all cursor-pointer ${
                            isCurrent
                              ? 'bg-white border-amber-500 ring-2 ring-amber-500/20 shadow-xs'
                              : 'bg-white/80 border-gray-200 hover:border-gray-300 hover:bg-white'
                          }`}
                          title={`${opt.name} — ${getItemPriceForModel(opt, state.modelId, config.models) === 0 ? 'Included' : formatCurrency(getItemPriceForModel(opt, state.modelId, config.models) * markupFactor, config.currency, { ratesMap: config.exchangeRates })}`}
                        >
                          <span
                            className="w-8 h-8 rounded-lg border border-black/15 shadow-2xs shrink-0 flex items-center justify-center relative overflow-hidden transition-transform group-hover:scale-105"
                            style={{ backgroundColor: opt.color || '#f8fafc' }}
                          >
                            {/* Realistic Simulated Visual Reliefs */}
                            {isWood && (
                              <div className="w-full h-full flex justify-between px-0.5 py-0.2 opacity-70">
                                <span className="w-1 h-full bg-black/25 rounded-xs" />
                                <span className="w-1 h-full bg-black/25 rounded-xs" />
                                <span className="w-1 h-full bg-black/25 rounded-xs" />
                              </div>
                            )}
                            {isFabric && (
                              <div className="absolute inset-0 opacity-40 bg-[radial-gradient(#000_1px,transparent_1px)] [background-size:3px_3px]" />
                            )}
                            {isMetal && (
                              <div className="absolute inset-0 opacity-40 bg-[linear-gradient(90deg,transparent,rgba(255,255,255,0.6),transparent)]" />
                            )}
                            {isMarble && (
                              <div className="absolute inset-0 opacity-45 bg-[radial-gradient(#5a626d_1px,transparent_1px)] [background-size:4px_4px]" />
                            )}
                            {isMirror && (
                              <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-white/70 to-transparent opacity-80" />
                            )}
                            {isRipple && (
                              <div className="absolute inset-0 opacity-50 bg-[radial-gradient(ellipse_at_center,rgba(255,255,255,0.8),transparent)]" />
                            )}
                            {isCurrent && (
                              <span className="text-xs font-black text-amber-950 z-10 drop-shadow-[0_1px_1px_rgba(255,255,255,0.95)]">
                                ✓
                              </span>
                            )}
                          </span>
                          <span className="text-[9px] font-bold text-gray-700 truncate w-full text-center leading-tight">
                            {opt.name.split(' ').slice(0, 2).join(' ')}
                          </span>
                          <span className="text-[8px] font-medium text-gray-400 truncate w-full text-center">
                            {opt.category}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Interior Options Cards Grid */}
                <div className="grid grid-cols-1 gap-2.5">
                  {filteredInteriorWallOptions.map((opt: any) => {
                    const isSelected = state.interiorWall === opt.id;
                    const isWood = opt.category === 'Wood Grain';
                    const isFabric = opt.category === 'Fabric';
                    const isMetal = opt.category === 'Metal';
                    const isMarble = opt.category === 'Marble/Rock';
                    const isMirror = opt.category === 'Mirror';
                    const isRipple = opt.category === 'Water Ripple';

                    return (
                      <button
                        key={opt.id}
                        onClick={() =>
                          onChange((prev) => ({ ...prev, interiorWall: opt.id }))
                        }
                        className={`text-left p-3.5 rounded-2xl border transition-all relative flex flex-col gap-1.5 cursor-pointer ${
                          isSelected
                            ? 'border-amber-600 bg-amber-50/25 shadow-xs ring-1 ring-amber-500/20'
                            : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50 bg-white'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2.5">
                            <span
                              className="w-8 h-8 rounded-lg border border-black/15 shrink-0 shadow-xs relative overflow-hidden flex items-center justify-center"
                              style={{ backgroundColor: opt.color || '#f8fafc' }}
                            >
                              {isWood && (
                                <div className="w-full h-full flex justify-between px-0.5 py-0.2 opacity-70">
                                  <span className="w-1 h-full bg-black/30 rounded-xs" />
                                  <span className="w-1 h-full bg-black/30 rounded-xs" />
                                  <span className="w-1 h-full bg-black/30 rounded-xs" />
                                </div>
                              )}
                              {isFabric && (
                                <div className="absolute inset-0 opacity-40 bg-[radial-gradient(#000_1px,transparent_1px)] [background-size:3px_3px]" />
                              )}
                              {isMetal && (
                                <div className="absolute inset-0 opacity-40 bg-[linear-gradient(90deg,transparent,rgba(255,255,255,0.6),transparent)]" />
                              )}
                              {isMarble && (
                                <div className="absolute inset-0 opacity-45 bg-[radial-gradient(#5a626d_1px,transparent_1px)] [background-size:4px_4px]" />
                              )}
                              {isMirror && (
                                <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-white/70 to-transparent opacity-80" />
                              )}
                              {isRipple && (
                                <div className="absolute inset-0 opacity-50 bg-[radial-gradient(ellipse_at_center,rgba(255,255,255,0.8),transparent)]" />
                              )}
                            </span>
                            <div>
                              <div className="flex items-center gap-1.5">
                                <span className="text-xs font-bold text-gray-900">
                                  {opt.name}
                                </span>
                                {opt.badge && (
                                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-amber-100 text-amber-800 border border-amber-200/60">
                                    {opt.badge}
                                  </span>
                                )}
                              </div>
                              <span className="text-[10px] text-gray-400 font-medium">
                                {opt.category} Collection
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold font-mono text-gray-900">
                              {opt.price === 0 ? 'Included' : formatCurrency(opt.price * markupFactor, config.currency, { showPlus: true, ratesMap: config.exchangeRates })}
                            </span>
                            {isSelected ? (
                              <div className="w-5 h-5 rounded-full bg-amber-600 flex items-center justify-center shrink-0">
                                <span className="text-[10px] text-white font-bold">✓</span>
                              </div>
                            ) : (
                              <div className="w-5 h-5 rounded-full border border-gray-300 shrink-0" />
                            )}
                          </div>
                        </div>

                        <p className="text-[11px] text-gray-500 leading-snug line-clamp-2 mt-1">
                          {opt.description}
                        </p>

                        {opt.specDetail && (
                          <div className="mt-0.5 text-[10px] text-gray-600 font-mono bg-amber-50/80 border border-amber-200/60 px-2 py-0.5 rounded-md truncate max-w-full">
                            Spec: {opt.specDetail}
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* =========================================================================
            2. GLAZING, DOORS & WINDOWS (Exterior Windows/Doors + Room & Bathroom Doors)
           ========================================================================= */}
        {(activeCategory === 'Glazing & Windows' || activeCategory === 'Doors & Windows') && (() => {
          const windowOptionsOnly = availableGlazingOptions.filter(
            (g: any) => g.category === 'Windows'
          );
          const entranceDoorOptionsOnly = availableGlazingOptions.filter(
            (g: any) => g.category !== 'Windows'
          );

          const isLegacyWindowInGlazing = windowOptionsOnly.some((w: any) => w.id === state.glazing);
          const selectedWindowId =
            state.windowStyle ||
            (isLegacyWindowInGlazing ? state.glazing : windowOptionsOnly[0]?.id || 'sliding-window');
          const selectedEntranceId = !isLegacyWindowInGlazing
            ? state.glazing || entranceDoorOptionsOnly[0]?.id || 'broken-bridge-sliding-door'
            : entranceDoorOptionsOnly[0]?.id || 'broken-bridge-sliding-door';
          const selectedRoomDoorId =
            state.interiorDoor || availableInteriorDoorOptions[0]?.id || 'room-solid-flush-oak';
          const selectedBathDoorId =
            state.bathroomDoor || availableBathroomDoorOptions[0]?.id || 'bath-wpc-waterproof-white';

          const activeWindowOpt =
            windowOptionsOnly.find((w: any) => w.id === selectedWindowId) || windowOptionsOnly[0];
          const activeEntranceOpt =
            entranceDoorOptionsOnly.find((d: any) => d.id === selectedEntranceId) ||
            entranceDoorOptionsOnly[0];
          const activeRoomDoorOpt =
            availableInteriorDoorOptions.find((d: any) => d.id === selectedRoomDoorId) ||
            availableInteriorDoorOptions[0];
          const activeBathDoorOpt =
            availableBathroomDoorOptions.find((d: any) => d.id === selectedBathDoorId) ||
            availableBathroomDoorOptions[0];

          const windowCost = getItemPriceForModel(activeWindowOpt, state.modelId, config.models);
          const containerWindowsCost = getContainerWindowsExtraCost(state);
          const entranceCost = getItemPriceForModel(activeEntranceOpt, state.modelId, config.models);
          const roomDoorCost = getItemPriceForModel(activeRoomDoorOpt, state.modelId, config.models);
          const bathDoorCost = getItemPriceForModel(activeBathDoorOpt, state.modelId, config.models);
          const totalDoorsWindowsUpgradeCost =
            (windowCost + containerWindowsCost + entranceCost + roomDoorCost + bathDoorCost) * markupFactor;

          const cycleSelection = (
            list: any[],
            currentId: string,
            direction: -1 | 1,
            onApply: (nextId: string) => void
          ) => {
            if (!list.length) return;
            const currentIdx = Math.max(
              0,
              list.findIndex((item: any) => item.id === currentId)
            );
            const nextIdx = (currentIdx + direction + list.length) % list.length;
            onApply(list[nextIdx].id);
          };

          const focusCameraForExterior = () => {
            if (cutawayMode && onCutawayToggle) onCutawayToggle(false);
            if (onPerspectiveChange) onPerspectiveChange('front-elevation');
          };

          const focusCameraForInterior = () => {
            if (!cutawayMode && onCutawayToggle) onCutawayToggle(true);
            if (onPerspectiveChange) onPerspectiveChange('interior-walkthrough');
            if (onRoofLiftChange) onRoofLiftChange(50);
          };

          const renderDoorOptionCard = (
            opt: any,
            isSelected: boolean,
            onSelect: () => void,
            accent: 'sky' | 'orange' | 'indigo' | 'emerald'
          ) => {
            const rawPrice = getItemPriceForModel(opt, state.modelId, config.models);
            const displayPrice = rawPrice * markupFactor;
            const ringStyle =
              accent === 'sky'
                ? 'border-sky-600 bg-sky-50/25 shadow-xs ring-1 ring-sky-500/20'
                : accent === 'indigo'
                ? 'border-indigo-600 bg-indigo-50/25 shadow-xs ring-1 ring-indigo-500/20'
                : accent === 'emerald'
                ? 'border-emerald-600 bg-emerald-50/25 shadow-xs ring-1 ring-emerald-500/20'
                : 'border-orange-600 bg-orange-50/20 shadow-xs ring-1 ring-orange-500/20';
            const checkBg =
              accent === 'sky'
                ? 'bg-sky-600'
                : accent === 'indigo'
                ? 'bg-indigo-600'
                : accent === 'emerald'
                ? 'bg-emerald-600'
                : 'bg-orange-600';

            return (
              <button
                key={opt.id}
                type="button"
                onClick={onSelect}
                className={`text-left p-3 rounded-2xl border transition-all relative flex flex-col gap-2 cursor-pointer ${
                  isSelected
                    ? ringStyle
                    : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50 bg-white'
                }`}
              >
                <div className="flex gap-2.5 items-start">
                  {/* Architectural Vector Diagram Thumbnail */}
                  <div className="w-14 h-12 rounded-xl bg-slate-50 border border-gray-200/90 shrink-0 overflow-hidden p-0.5 shadow-2xs flex items-center justify-center mt-0.5">
                    <DoorWindowDiagram id={opt.id} />
                  </div>

                  {/* Content & Details */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-1.5">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          {opt.color && (
                            <span
                              className="w-2.5 h-2.5 rounded-full border border-gray-300 shrink-0 shadow-2xs"
                              style={{ backgroundColor: opt.color }}
                            />
                          )}
                          <span className="text-xs font-bold text-gray-900 leading-snug">
                            {opt.name}
                          </span>
                        </div>
                        {opt.badge && (
                          <span
                            className={`text-[9px] font-bold px-1.5 py-0.2 rounded mt-0.5 inline-block shrink-0 ${
                              opt.badge.includes('White') || opt.badge.includes('Included')
                                ? 'bg-gray-100 text-gray-800 border border-gray-200'
                                : 'bg-zinc-900 text-white shadow-2xs'
                            }`}
                          >
                            {opt.badge}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0 ml-1">
                        <span
                          className={`text-xs font-bold font-mono whitespace-nowrap ${
                            rawPrice === 0 ? 'text-emerald-700' : 'text-orange-700'
                          }`}
                        >
                          {rawPrice === 0
                            ? 'Included'
                            : formatCurrency(displayPrice, config.currency, {
                                showPlus: true,
                                ratesMap: config.exchangeRates,
                              })}
                        </span>
                        {isSelected ? (
                          <div className={`w-4 h-4 rounded-full ${checkBg} flex items-center justify-center shrink-0`}>
                            <span className="text-[9px] text-white font-bold">✓</span>
                          </div>
                        ) : (
                          <div className="w-4 h-4 rounded-full border border-gray-300 shrink-0" />
                        )}
                      </div>
                    </div>

                    <p className="text-[11px] text-gray-600 leading-snug mt-1">
                      {opt.description}
                    </p>
                  </div>
                </div>

                {opt.specDetail && (
                  <div className="text-[10px] text-gray-600 font-mono bg-gray-100/90 px-2 py-1 rounded-md w-full leading-snug">
                    Spec: {opt.specDetail}
                  </div>
                )}
              </button>
            );
          };

          const quickOpeningCards = [
            {
              id: 'Windows' as const,
              label: 'Windows',
              activeOpt: activeWindowOpt,
              cost: windowCost,
              fallbackName: 'Sliding window',
              list: windowOptionsOnly,
              selectedId: selectedWindowId,
              accentBox:
                glazingSubFilter === 'Windows'
                  ? 'bg-sky-50 border-sky-400 ring-1 ring-sky-300'
                  : 'bg-gray-50/90 border-gray-200 hover:border-sky-300',
              labelColor: 'text-sky-700',
              priceColor: 'text-sky-700',
              onApply: (nextId: string) => {
                onChange((prev) => ({ ...prev, windowStyle: nextId }));
                focusCameraForExterior();
              },
              onFocus: () => {
                setGlazingSubFilter('Windows');
                focusCameraForExterior();
              },
            },
            {
              id: 'Main Entrance' as const,
              label: 'Main Entrance',
              activeOpt: activeEntranceOpt,
              cost: entranceCost,
              fallbackName: 'Broken bridge sliding door',
              list: entranceDoorOptionsOnly,
              selectedId: selectedEntranceId,
              accentBox:
                glazingSubFilter === 'Main Entrance'
                  ? 'bg-orange-50 border-orange-400 ring-1 ring-orange-300'
                  : 'bg-gray-50/90 border-gray-200 hover:border-orange-300',
              labelColor: 'text-orange-700',
              priceColor: 'text-orange-700',
              onApply: (nextId: string) => {
                onChange((prev) => ({ ...prev, glazing: nextId }));
                focusCameraForExterior();
              },
              onFocus: () => {
                setGlazingSubFilter('Main Entrance');
                focusCameraForExterior();
              },
            },
            {
              id: 'Room Doors' as const,
              label: 'Room Doors',
              activeOpt: activeRoomDoorOpt,
              cost: roomDoorCost,
              fallbackName: 'Nordic Oak Solid-Core',
              list: availableInteriorDoorOptions,
              selectedId: selectedRoomDoorId,
              accentBox:
                glazingSubFilter === 'Room Doors'
                  ? 'bg-indigo-50 border-indigo-400 ring-1 ring-indigo-300'
                  : 'bg-gray-50/90 border-gray-200 hover:border-indigo-300',
              labelColor: 'text-indigo-700',
              priceColor: 'text-indigo-700',
              onApply: (nextId: string) => {
                onChange((prev) => ({ ...prev, interiorDoor: nextId }));
                focusCameraForInterior();
              },
              onFocus: () => {
                setGlazingSubFilter('Room Doors');
                focusCameraForInterior();
              },
            },
            {
              id: 'Bathroom Doors' as const,
              label: 'Bathroom Doors',
              activeOpt: activeBathDoorOpt,
              cost: bathDoorCost,
              fallbackName: 'WPC Waterproof White',
              list: availableBathroomDoorOptions,
              selectedId: selectedBathDoorId,
              accentBox:
                glazingSubFilter === 'Bathroom Doors'
                  ? 'bg-emerald-50 border-emerald-400 ring-1 ring-emerald-300'
                  : 'bg-gray-50/90 border-gray-200 hover:border-emerald-300',
              labelColor: 'text-emerald-700',
              priceColor: 'text-emerald-700',
              onApply: (nextId: string) => {
                onChange((prev) => ({ ...prev, bathroomDoor: nextId }));
                focusCameraForInterior();
              },
              onFocus: () => {
                setGlazingSubFilter('Bathroom Doors');
                focusCameraForInterior();
              },
            },
          ];

          return (
            <div className="space-y-4">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-[11px] font-black text-gray-400 uppercase tracking-[0.2em]">
                    3. Doors &amp; Windows Customization
                  </h3>
                  <span
                    className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full border shrink-0 font-mono ${
                      totalDoorsWindowsUpgradeCost > 0
                        ? 'text-orange-800 bg-orange-50 border-orange-200'
                        : 'text-emerald-800 bg-emerald-50 border-emerald-200'
                    }`}
                  >
                    {totalDoorsWindowsUpgradeCost > 0
                      ? formatCurrency(totalDoorsWindowsUpgradeCost, config.currency, {
                          showPlus: true,
                          ratesMap: config.exchangeRates,
                        })
                      : 'Standard Included'}
                  </span>
                </div>
                <p className="text-xs text-gray-500 mt-1">
                  Independently switch Perimeter Windows, Main Entrance Door, Interior Room Doors, and Bathroom Doors without overwriting each other.
                </p>
              </div>

              {/* 2x2 Independent Opening Quick-Switcher */}
              <div className="grid grid-cols-2 gap-2">
                {quickOpeningCards.map((card) => (
                  <div
                    key={card.id}
                    className={`p-2.5 rounded-xl border transition-all flex flex-col gap-1.5 ${card.accentBox}`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <button
                        type="button"
                        onClick={card.onFocus}
                        className={`text-[9px] font-black uppercase tracking-wider text-left cursor-pointer hover:underline ${card.labelColor}`}
                      >
                        {card.label}
                      </button>
                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            cycleSelection(card.list, card.selectedId, -1, card.onApply)
                          }
                          className="w-5 h-5 rounded-md bg-white/90 hover:bg-white border border-gray-200 text-gray-700 flex items-center justify-center text-[10px] font-bold cursor-pointer shadow-2xs"
                          title={`Previous ${card.label} style`}
                        >
                          ‹
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            cycleSelection(card.list, card.selectedId, 1, card.onApply)
                          }
                          className="w-5 h-5 rounded-md bg-white/90 hover:bg-white border border-gray-200 text-gray-700 flex items-center justify-center text-[10px] font-bold cursor-pointer shadow-2xs"
                          title={`Next ${card.label} style`}
                        >
                          ›
                        </button>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={card.onFocus}
                      className="text-left cursor-pointer min-w-0"
                    >
                      <div className="text-[11px] font-bold text-gray-900 truncate">
                        {card.activeOpt?.name || card.fallbackName}
                      </div>
                      <div className={`text-[10px] font-mono font-bold mt-0.5 ${card.priceColor}`}>
                        {card.cost === 0
                          ? 'Included'
                          : formatCurrency(card.cost * markupFactor, config.currency, {
                              showPlus: true,
                              ratesMap: config.exchangeRates,
                            })}
                      </div>
                    </button>
                  </div>
                ))}
              </div>

              {/* Sub-category Filter Tabs */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
                {[
                  {
                    id: 'all',
                    label: `All (${windowOptionsOnly.length + entranceDoorOptionsOnly.length + availableInteriorDoorOptions.length + availableBathroomDoorOptions.length})`,
                  },
                  { id: 'Windows', label: `Windows (${windowOptionsOnly.length})` },
                  { id: 'Main Entrance', label: `Main Entrance (${entranceDoorOptionsOnly.length})` },
                  { id: 'Room Doors', label: `Room Doors (${availableInteriorDoorOptions.length})` },
                  { id: 'Bathroom Doors', label: `Bathroom Doors (${availableBathroomDoorOptions.length})` },
                ].map((cat) => {
                  const isSelected = glazingSubFilter === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        setGlazingSubFilter(cat.id as any);
                        if (cat.id === 'Room Doors' || cat.id === 'Bathroom Doors') {
                          focusCameraForInterior();
                        } else if (cat.id === 'Windows' || cat.id === 'Main Entrance') {
                          focusCameraForExterior();
                        }
                      }}
                      className={`px-2.5 py-1 text-[11px] font-bold rounded-lg transition-all whitespace-nowrap cursor-pointer ${
                        isSelected
                          ? 'bg-black text-white shadow-xs'
                          : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                      }`}
                    >
                      {cat.label}
                    </button>
                  );
                })}
              </div>

              {/* Dual Camera Quick Inspection Bar: Exterior vs Interior Doors */}
              <div className="bg-orange-50/90 border border-orange-200/90 p-2.5 rounded-2xl flex items-center justify-between gap-2 shadow-2xs">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-8 h-8 rounded-xl bg-orange-600 text-white flex items-center justify-center text-sm shadow-xs font-bold shrink-0">
                    🚪
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-gray-900">Inspect in 3D</p>
                    <p className="text-[10px] text-gray-500 leading-snug">
                      Jump between exterior windows/main door and interior room/bath doors
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={focusCameraForExterior}
                    className="px-2 py-1.5 rounded-lg bg-white hover:bg-gray-100 text-gray-900 border border-gray-300 text-[10px] font-bold shadow-2xs transition-colors cursor-pointer"
                  >
                    Front View
                  </button>
                  <button
                    type="button"
                    onClick={focusCameraForInterior}
                    className="px-2 py-1.5 rounded-lg bg-black hover:bg-gray-800 text-white text-[10px] font-bold shadow-xs transition-colors cursor-pointer"
                  >
                    Interior View
                  </button>
                </div>
              </div>

              {/* 1. PERIMETER WINDOWS LIST */}
              {(glazingSubFilter === 'all' || glazingSubFilter === 'Windows') && (
                <div className="space-y-3">
                  {/* Dedicated Shipping Container Front / Back / Side Per-Window Size Selector */}
                  {(currentModel?.series === 'shipping-container' ||
                    state.modelId.includes('shipping-container')) && (() => {
                    const isCont40 = state.modelId.includes('40ft');
                    const resolvedWindows = resolveContainerWindowsConfig(state);
                    const hasInteriorBuilt = true;

                    const setContainerWinSize = (
                      slotKey: ContainerWindowSlotKey,
                      size: ContainerWindowSize,
                      wall: 'front' | 'back' | 'side'
                    ) => {
                      onChange((prev) => {
                        const baseResolved = resolveContainerWindowsConfig(prev);
                        return {
                          ...prev,
                          containerWindows: {
                            ...baseResolved,
                            [slotKey]: size,
                          },
                        };
                      });
                      if (cutawayMode && onCutawayToggle) onCutawayToggle(false);
                      if (onPerspectiveChange) {
                        if (wall === 'front') onPerspectiveChange('front-elevation');
                        else if (slotKey === 'sideRight') onPerspectiveChange('side-elevation');
                        else onPerspectiveChange('rear-3-4');
                      }
                    };

                    const wallGroups: Array<{
                      wall: 'front' | 'back' | 'side';
                      title: string;
                      subtitle: string;
                      badge: string;
                    }> = [
                      {
                        wall: 'front',
                        title: 'Front Wall Windows (+Z)',
                        subtitle: 'Slim full-height 700×1920 outer windows included (40ft center 500×900) · white frames',
                        badge: 'FRONT +Z',
                      },
                      {
                        wall: 'back',
                        title: 'Back Wall Windows (-Z)',
                        subtitle: 'Rear bedroom & horizontal kitchen vent windows included · resize or toggle per opening',
                        badge: 'BACK -Z',
                      },
                      {
                        wall: 'side',
                        title: 'Side End Wall Windows (-X / +X)',
                        subtitle: 'Full glazed cargo-end window (+X) included & optional west end bedroom window (-X)',
                        badge: 'SIDES',
                      },
                    ];

                    return (
                      <div className="rounded-2xl border border-sky-200 bg-sky-50/40 p-3 space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="text-[11px] font-black uppercase tracking-wider text-sky-900">
                              Container Windows &amp; Individual Sizes
                            </div>
                            <p className="text-[10px] text-gray-600 mt-0.5 leading-snug">
                              Enable front, back, or side windows and choose exact millimeter dimensions for each opening.
                            </p>
                          </div>
                          <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md bg-white border border-sky-200 text-sky-800 shrink-0">
                            {containerWindowsCost === 0
                              ? 'Included'
                              : formatCurrency(containerWindowsCost * markupFactor, config.currency, {
                                  showPlus: true,
                                  ratesMap: config.exchangeRates,
                                })}
                          </span>
                        </div>

                        {/* Quick Camera Angle Buttons for All Container Sides */}
                        <div className="grid grid-cols-3 gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              if (cutawayMode && onCutawayToggle) onCutawayToggle(false);
                              if (onPerspectiveChange) onPerspectiveChange('front-elevation');
                            }}
                            className="py-1 px-2 rounded-lg bg-white hover:bg-sky-50 border border-sky-200 text-[10px] font-bold text-gray-800 cursor-pointer"
                          >
                            Front (+Z)
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (cutawayMode && onCutawayToggle) onCutawayToggle(false);
                              if (onPerspectiveChange) onPerspectiveChange('rear-3-4');
                            }}
                            className="py-1 px-2 rounded-lg bg-white hover:bg-sky-50 border border-sky-200 text-[10px] font-bold text-gray-800 cursor-pointer"
                          >
                            Back &amp; Left Side
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (cutawayMode && onCutawayToggle) onCutawayToggle(false);
                              if (onPerspectiveChange) onPerspectiveChange('side-elevation');
                            }}
                            className="py-1 px-2 rounded-lg bg-white hover:bg-sky-50 border border-sky-200 text-[10px] font-bold text-gray-800 cursor-pointer"
                          >
                            Cargo Side (+X)
                          </button>
                        </div>

                        {wallGroups.map((grp) => {
                          const slots = CONTAINER_WINDOW_SLOTS.filter(
                            (s) => s.wall === grp.wall && (!s.only40ft || isCont40)
                          );
                          return (
                            <div
                              key={grp.wall}
                              className="rounded-xl bg-white border border-gray-200/90 p-2.5 space-y-2.5"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <div>
                                  <div className="text-[11px] font-extrabold text-gray-900">
                                    {grp.title}
                                  </div>
                                  <div className="text-[9.5px] text-gray-500">{grp.subtitle}</div>
                                </div>
                                <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-gray-100 text-gray-700 shrink-0">
                                  {grp.badge}
                                </span>
                              </div>

                              <div className="space-y-2">
                                {slots.map((slot) => {
                                  const activeSize = resolvedWindows[slot.key] || 'none';
                                  const activeSpec =
                                    CONTAINER_WINDOW_SIZE_OPTIONS.find((o) => o.id === activeSize) ||
                                    CONTAINER_WINDOW_SIZE_OPTIONS[0];
                                  return (
                                    <div
                                      key={slot.key}
                                      className="p-2 rounded-lg bg-gray-50/90 border border-gray-200/80 space-y-1.5"
                                    >
                                      <div className="flex items-center justify-between gap-1.5">
                                        <div className="min-w-0">
                                          <div className="text-[11px] font-bold text-gray-900 truncate">
                                            {slot.label}
                                          </div>
                                          <div className="text-[9.5px] text-gray-500">
                                            {isCont40 ? slot.zoneHint40ft : slot.zoneHint20ft}
                                          </div>
                                        </div>
                                        <span className="text-[9.5px] font-mono font-bold text-sky-800 shrink-0">
                                          {slot.wall === 'front' && activeSpec.widthM > 0
                                            ? `${Math.round(activeSpec.widthM * 500)} × ${Math.round(activeSpec.heightM * 1000)} mm`
                                            : activeSpec.dimensionsLabel}
                                        </span>
                                      </div>

                                      <div className="grid grid-cols-5 gap-1">
                                        {CONTAINER_WINDOW_SIZE_OPTIONS.map((szOpt) => {
                                          const isChosen = activeSize === szOpt.id;
                                          const includedCredit =
                                            slot.key === 'frontLeft' ||
                                            slot.key === 'frontRight' ||
                                            slot.key === 'sideRight'
                                              ? 780
                                              : slot.key === 'frontCenter' ||
                                                slot.key === 'backLeft' ||
                                                (slot.key === 'backRight' && isCont40)
                                              ? 380
                                              : slot.key === 'backCenter' ||
                                                (slot.key === 'backRight' && !isCont40)
                                              ? 220
                                              : 0;
                                          const deltaPrice = Math.max(0, szOpt.price - includedCredit);
                                          return (
                                            <button
                                              key={szOpt.id}
                                              type="button"
                                              onClick={() =>
                                                setContainerWinSize(slot.key, szOpt.id, grp.wall)
                                              }
                                              className={`py-1 px-1 rounded-md text-center border transition-all cursor-pointer flex flex-col items-center justify-center leading-tight ${
                                                isChosen
                                                  ? 'bg-sky-700 text-white border-sky-800 shadow-xs'
                                                  : 'bg-white hover:bg-sky-50 text-gray-700 border-gray-200'
                                              }`}
                                              title={`${szOpt.name} (${szOpt.dimensionsLabel})`}
                                            >
                                              <span className="text-[9px] font-extrabold">
                                                {szOpt.shortLabel}
                                              </span>
                                              <span
                                                className={`text-[8px] font-mono ${
                                                  isChosen ? 'text-sky-100' : 'text-gray-500'
                                                }`}
                                              >
                                                {szOpt.id === 'none'
                                                  ? 'Off'
                                                  : deltaPrice === 0
                                                  ? 'Incl.'
                                                  : `+${Math.round(deltaPrice)}`}
                                              </span>
                                            </button>
                                          );
                                        })}
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    );
                  })()}

                  <div className="flex items-center justify-between px-1">
                    <span className="text-[11px] font-black uppercase tracking-wider text-sky-800">
                      1. Perimeter Window Frame Style ({windowOptionsOnly.length})
                    </span>
                    <span className="text-[10px] font-semibold text-gray-500">
                      Applies Across All Active Windows
                    </span>
                  </div>
                  <div className="grid grid-cols-1 gap-2.5">
                    {windowOptionsOnly.map((opt: any) =>
                      renderDoorOptionCard(
                        opt,
                        selectedWindowId === opt.id,
                        () => onChange((prev) => ({ ...prev, windowStyle: opt.id })),
                        'sky'
                      )
                    )}
                  </div>

                  {/* Quick Window Curtains & Venetian Blinds Picker */}
                  <div className="p-2.5 rounded-2xl bg-gradient-to-br from-teal-50/70 via-white to-amber-50/40 border border-teal-200/80 space-y-2 mt-1">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="text-sm shrink-0">🪟</span>
                        <span className="text-[11px] font-black uppercase tracking-wider text-teal-950 truncate">
                          Curtains &amp; Venetian Blinds
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onChange((prev) => ({ ...prev, hasCurtains: !prev.hasCurtains }))}
                        className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full cursor-pointer transition-all whitespace-nowrap ${
                          state.hasCurtains
                            ? 'bg-teal-600 hover:bg-teal-700 text-white'
                            : 'bg-white hover:bg-teal-50 text-teal-800 border border-teal-300'
                        }`}
                      >
                        {state.hasCurtains ? '✓ Added' : '+ Add Curtains'}
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {CURTAIN_STYLE_OPTIONS.map((cOpt) => {
                        const isSelected = Boolean(state.hasCurtains) && (state.curtainStyle || 'sheer-linen-curtain') === cOpt.id;
                        return (
                          <button
                            key={cOpt.id}
                            type="button"
                            onClick={() =>
                              onChange((prev) => ({
                                ...prev,
                                hasCurtains: true,
                                curtainStyle: cOpt.id as CurtainStyleId,
                              }))
                            }
                            className={`flex items-center gap-2 p-1.5 rounded-xl border text-left transition-all cursor-pointer min-w-0 ${
                              isSelected
                                ? 'bg-teal-50 border-teal-500 ring-1 ring-teal-400/40'
                                : 'bg-white border-gray-200 hover:border-teal-300'
                            }`}
                          >
                            <div className="w-8 h-6 shrink-0 rounded bg-slate-50 border border-gray-200 p-0.5">
                              <CurtainStyleDiagram
                                id={cOpt.id}
                                venetianColor={(state.venetianBlindColor as VenetianBlindColorId) || 'natural-oak'}
                              />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="text-[10.5px] font-bold text-gray-900 truncate">{cOpt.name}</div>
                              <div className="text-[9px] text-gray-500 truncate">{cOpt.shortLabel}</div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                    {state.hasCurtains && state.curtainStyle === 'venetian-blind' && (
                      <div className="flex items-center justify-between gap-2 pt-1 border-t border-teal-200/70">
                        <span className="text-[10px] font-bold text-teal-900">Blind Color:</span>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {VENETIAN_BLIND_COLORS.map((col) => {
                            const activeColor = ((state.venetianBlindColor as VenetianBlindColorId) || 'natural-oak') === col.id;
                            return (
                              <button
                                key={col.id}
                                type="button"
                                onClick={() =>
                                  onChange((prev) => ({
                                    ...prev,
                                    hasCurtains: true,
                                    curtainStyle: 'venetian-blind',
                                    venetianBlindColor: col.id,
                                  }))
                                }
                                className={`px-2 py-0.5 rounded-full text-[9.5px] font-bold border flex items-center gap-1 cursor-pointer transition-all ${
                                  activeColor
                                    ? 'bg-teal-600 text-white border-teal-700'
                                    : 'bg-white text-gray-700 border-gray-200 hover:border-teal-400'
                                }`}
                              >
                                <span
                                  className="w-2.5 h-2.5 rounded-full border"
                                  style={{ backgroundColor: col.swatch, borderColor: col.borderSwatch }}
                                />
                                <span>{col.name}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* 2. MAIN ENTRANCE DOORS LIST */}
              {(glazingSubFilter === 'all' || glazingSubFilter === 'Main Entrance') && (
                <div className="space-y-2.5 pt-1">
                  <div className="flex items-center justify-between px-1">
                    <span className="text-[11px] font-black uppercase tracking-wider text-orange-800">
                      2. Main Entrance Doors ({entranceDoorOptionsOnly.length})
                    </span>
                    <span className="text-[10px] font-semibold text-gray-500">
                      Front Broken-Bridge Entry
                    </span>
                  </div>
                  <div className="grid grid-cols-1 gap-2.5">
                    {entranceDoorOptionsOnly.map((opt: any) =>
                      renderDoorOptionCard(
                        opt,
                        selectedEntranceId === opt.id,
                        () => onChange((prev) => ({ ...prev, glazing: opt.id })),
                        'orange'
                      )
                    )}
                  </div>
                </div>
              )}

              {/* 3. INTERIOR ROOM DOORS LIST */}
              {(glazingSubFilter === 'all' || glazingSubFilter === 'Room Doors') && (
                <div className="space-y-2.5 pt-1">
                  <div className="flex items-center justify-between px-1">
                    <span className="text-[11px] font-black uppercase tracking-wider text-indigo-800">
                      3. Interior Room Doors ({availableInteriorDoorOptions.length})
                    </span>
                    <span className="text-[10px] font-semibold text-gray-500">
                      Bedrooms &amp; Private Partitions
                    </span>
                  </div>
                  <div className="grid grid-cols-1 gap-2.5">
                    {availableInteriorDoorOptions.map((opt: any) =>
                      renderDoorOptionCard(
                        opt,
                        selectedRoomDoorId === opt.id,
                        () => onChange((prev) => ({ ...prev, interiorDoor: opt.id })),
                        'indigo'
                      )
                    )}
                  </div>
                </div>
              )}

              {/* 4. BATHROOM DOORS LIST */}
              {(glazingSubFilter === 'all' || glazingSubFilter === 'Bathroom Doors') && (
                <div className="space-y-2.5 pt-1">
                  <div className="flex items-center justify-between px-1">
                    <span className="text-[11px] font-black uppercase tracking-wider text-emerald-800">
                      4. Bathroom Doors ({availableBathroomDoorOptions.length})
                    </span>
                    <span className="text-[10px] font-semibold text-gray-500">
                      Waterproof, Louver &amp; Privacy Glass
                    </span>
                  </div>
                  <div className="grid grid-cols-1 gap-2.5">
                    {availableBathroomDoorOptions.map((opt: any) =>
                      renderDoorOptionCard(
                        opt,
                        selectedBathDoorId === opt.id,
                        () => onChange((prev) => ({ ...prev, bathroomDoor: opt.id })),
                        'emerald'
                      )
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })()}

        {/* =========================================================================
            3. FLOORING COLLECTIONS (Catalog Page 26) - 6 Collections, 24 Finishes
           ========================================================================= */}
        {activeCategory === 'Flooring' && (
          <div className="space-y-4">
            <div>
              <div className="flex items-center justify-between">
                <h3 className="text-[11px] font-black text-gray-400 uppercase tracking-[0.2em]">
                  4. Flooring Material Collections
                </h3>
                <span className="text-[10px] font-bold text-orange-700 uppercase tracking-wider bg-orange-50 px-2 py-0.5 rounded-full border border-orange-200">
                  6 Collections · 24 Finishes
                </span>
              </div>
              <p className="text-xs text-gray-500 mt-1">
                Select from 6 architectural floor collections: Wood Grain, Stone Grain, Marble Grain, Solid Color, Cement Look, and Patterned Parquet.
              </p>
            </div>

            {/* Quick Double-Wing Expandable House Size Matrix (20FT, 30FT, 40FT) */}
            <div className="p-3 bg-gradient-to-br from-orange-50/70 via-amber-50/40 to-white rounded-2xl border border-orange-200/90 shadow-2xs">
              <div className="flex items-center justify-between mb-1.5">
                <div className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-orange-600 animate-pulse" />
                  <span className="text-[11px] font-black text-orange-950 uppercase tracking-wider">
                    Double-Wing Expandable House Floor Size
                  </span>
                </div>
                <span className="text-[10px] font-bold text-orange-800 bg-white/90 px-2 py-0.5 rounded-full border border-orange-200 font-mono">
                  {state.modelId === 'expandable-10ft'
                    ? '18 m² · 195 sq ft'
                    : state.modelId === 'expandable-20ft'
                    ? '38 m² · 409 sq ft'
                    : state.modelId === 'expandable-30ft'
                    ? '58 m² · 624 sq ft'
                    : state.modelId === 'expandable-40ft'
                    ? '75 m² · 807 sq ft'
                    : 'Expandable Option'}
                </span>
              </div>
              <p className="text-[11px] text-gray-600 mb-2 leading-relaxed">
                Seamlessly preview and select floor types across the 10ft, 20ft, 30ft, and 40ft expandable living layouts:
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {[
                  {
                    id: 'expandable-10ft',
                    label: '10FT Micro',
                    dim: '3.1m × 5.9m',
                    area: '18 m² (195 sq ft)',
                  },
                  {
                    id: 'expandable-20ft',
                    label: '20FT Expandable',
                    dim: '6.4m × 5.9m',
                    area: '38 m² (409 sq ft)',
                  },
                  {
                    id: 'expandable-30ft',
                    label: '30FT Expandable',
                    dim: '9.0m × 6.4m',
                    area: '58 m² (624 sq ft)',
                  },
                  {
                    id: 'expandable-40ft',
                    label: '40FT Flagship',
                    dim: '11.8m × 6.4m',
                    area: '75 m² (807 sq ft)',
                  },
                ].map((sizeOpt) => {
                  const isCurrent = state.modelId === sizeOpt.id;
                  return (
                    <button
                      key={sizeOpt.id}
                      type="button"
                      onClick={() =>
                        onChange((prev) => ({
                          ...prev,
                          modelId: sizeOpt.id as any,
                        }))
                      }
                      className={`p-2 rounded-xl text-left border transition-all cursor-pointer ${
                        isCurrent
                          ? 'bg-orange-600 text-white border-orange-700 shadow-xs'
                          : 'bg-white hover:bg-orange-50/70 text-gray-800 border-orange-200/70'
                      }`}
                    >
                      <div className="text-[11px] font-black truncate">
                        {sizeOpt.label}
                      </div>
                      <div
                        className={`text-[9px] font-medium truncate ${
                          isCurrent ? 'text-orange-100' : 'text-gray-500'
                        }`}
                      >
                        {sizeOpt.dim}
                      </div>
                      <div
                        className={`text-[9px] font-bold font-mono truncate ${
                          isCurrent ? 'text-white' : 'text-orange-700'
                        }`}
                      >
                        {sizeOpt.area}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Sub-Collection Filter Tabs */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
              {[
                { id: 'all', label: `All Finishes (${availableFlooringOptions.length})` },
                { id: 'Wood Grain', label: '🪵 Wood Grain (4)' },
                { id: 'Stone Grain', label: '🪨 Stone Grain (4)' },
                { id: 'Marble Grain', label: '🏛️ Marble Grain (4)' },
                { id: 'Solid Color', label: '🎨 Solid Color (4)' },
                { id: 'Cement Look', label: '🏗️ Cement Look (4)' },
                { id: 'Patterned', label: '✨ Patterned Parquet (4)' },
              ].map((cat) => {
                const isSelected = flooringSubFilter === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setFlooringSubFilter(cat.id)}
                    className={`px-2.5 py-1 text-[11px] font-bold rounded-lg transition-all whitespace-nowrap cursor-pointer ${
                      isSelected
                        ? 'bg-black text-white shadow-xs'
                        : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                    }`}
                  >
                    {cat.label}
                  </button>
                );
              })}
            </div>

            {/* Visual Swatch Matrix for Fast 1-Click Selection */}
            <div className="p-2.5 bg-gray-50/90 rounded-2xl border border-gray-200/80">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[10px] font-black text-gray-500 uppercase tracking-wider">
                  Quick Palette Swatches ({filteredFlooringOptions.length})
                </span>
                <span className="text-[10px] text-gray-500">
                  Tap to preview in 3D
                </span>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {filteredFlooringOptions.map((opt: any) => {
                  const isSelected = state.flooring === opt.id;
                  const isWood = opt.category === 'Wood Grain';
                  const isStone = opt.category === 'Stone Grain';
                  const isMarble = opt.category === 'Marble Grain';
                  const isCement = opt.category === 'Cement Look';
                  const isPatterned = opt.category === 'Patterned';

                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        onChange((prev) => ({ ...prev, flooring: opt.id }))
                      }
                      title={`${opt.name} (${opt.category || 'Floor'})`}
                      className={`group relative flex flex-col items-center gap-1 p-1.5 rounded-xl border transition-all cursor-pointer ${
                        isSelected
                          ? 'border-orange-600 bg-orange-50 ring-2 ring-orange-500/30 shadow-xs'
                          : 'border-gray-200 hover:border-gray-300 bg-white hover:bg-gray-50'
                      }`}
                    >
                      <span
                        className="w-8 h-8 rounded-lg border border-black/15 shadow-2xs shrink-0 flex items-center justify-center relative overflow-hidden transition-transform group-hover:scale-105"
                        style={{ backgroundColor: opt.color || '#ccc' }}
                      >
                        {isWood && (
                          <div className="w-full h-full flex justify-between px-0.5 py-0.5 opacity-40">
                            <span className="w-0.5 h-full bg-black/35 rounded-xs" />
                            <span className="w-0.5 h-full bg-black/35 rounded-xs" />
                            <span className="w-0.5 h-full bg-black/35 rounded-xs" />
                          </div>
                        )}
                        {isStone && (
                          <div className="absolute inset-0 opacity-40 bg-[radial-gradient(#000_1px,transparent_1px)] [background-size:3px_3px]" />
                        )}
                        {isMarble && (
                          <div className="absolute inset-0 opacity-35 bg-[linear-gradient(45deg,transparent_40%,rgba(0,0,0,0.3)_45%,transparent_50%)]" />
                        )}
                        {isCement && (
                          <div className="absolute inset-0 opacity-30 bg-[radial-gradient(#333_1px,transparent_1px)] [background-size:2px_2px]" />
                        )}
                        {isPatterned && (
                          <div className="absolute inset-0 opacity-40 bg-[repeating-linear-gradient(45deg,transparent,transparent_2px,rgba(0,0,0,0.35)_2px,rgba(0,0,0,0.35)_4px)]" />
                        )}
                        {isSelected && (
                          <span className="text-[10px] font-black text-white z-10 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
                            ✓
                          </span>
                        )}
                      </span>
                      <span className="text-[9px] font-bold text-gray-800 truncate w-full text-center leading-tight">
                        {opt.name.split(' ')[0]}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Detailed Floor List Cards */}
            <div className="grid grid-cols-1 gap-2.5">
              {filteredFlooringOptions.map((opt: any) => {
                const isSelected = state.flooring === opt.id;
                const isWood = opt.category === 'Wood Grain';
                const isStone = opt.category === 'Stone Grain';
                const isMarble = opt.category === 'Marble Grain';
                const isCement = opt.category === 'Cement Look';
                const isPatterned = opt.category === 'Patterned';

                return (
                  <button
                    key={opt.id}
                    onClick={() =>
                      onChange((prev) => ({ ...prev, flooring: opt.id }))
                    }
                    className={`text-left p-3.5 rounded-2xl border transition-all relative flex flex-col gap-1.5 cursor-pointer ${
                      isSelected
                        ? 'border-orange-600 bg-orange-50/20 shadow-xs ring-1 ring-orange-500/20'
                        : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50 bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="w-7 h-7 rounded-lg border border-black/15 shrink-0 shadow-2xs relative overflow-hidden flex items-center justify-center"
                          style={{ backgroundColor: opt.color || '#d1d5db' }}
                        >
                          {isWood && (
                            <div className="w-full h-full flex justify-between px-0.5 py-0.5 opacity-40">
                              <span className="w-0.5 h-full bg-black/35 rounded-xs" />
                              <span className="w-0.5 h-full bg-black/35 rounded-xs" />
                              <span className="w-0.5 h-full bg-black/35 rounded-xs" />
                            </div>
                          )}
                          {isStone && (
                            <div className="absolute inset-0 opacity-40 bg-[radial-gradient(#000_1px,transparent_1px)] [background-size:3px_3px]" />
                          )}
                          {isMarble && (
                            <div className="absolute inset-0 opacity-35 bg-[linear-gradient(45deg,transparent_40%,rgba(0,0,0,0.3)_45%,transparent_50%)]" />
                          )}
                          {isCement && (
                            <div className="absolute inset-0 opacity-30 bg-[radial-gradient(#333_1px,transparent_1px)] [background-size:2px_2px]" />
                          )}
                          {isPatterned && (
                            <div className="absolute inset-0 opacity-40 bg-[repeating-linear-gradient(45deg,transparent,transparent_2px,rgba(0,0,0,0.35)_2px,rgba(0,0,0,0.35)_4px)]" />
                          )}
                          {isSelected && (
                            <span className="text-[10px] font-black text-white z-10 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
                              ✓
                            </span>
                          )}
                        </span>
                        <div className="min-w-0">
                          <span className="text-xs font-black text-gray-900 truncate block">
                            {opt.name}
                          </span>
                          {opt.category && (
                            <span className="text-[9px] font-bold text-gray-500 uppercase tracking-wider">
                              Collection: {opt.category}
                            </span>
                          )}
                        </div>
                        {opt.badge && (
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-gray-100 text-gray-600 shrink-0 hidden sm:inline">
                            {opt.badge}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-xs font-bold font-mono text-gray-900">
                          {opt.price === 0
                            ? 'Included'
                            : formatCurrency(opt.price * markupFactor, config.currency, {
                                showPlus: true,
                                ratesMap: config.exchangeRates,
                              })}
                        </span>
                        {isSelected ? (
                          <div className="w-5 h-5 rounded-full bg-orange-600 flex items-center justify-center shrink-0">
                            <span className="text-[10px] text-white font-bold">✓</span>
                          </div>
                        ) : (
                          <div className="w-5 h-5 rounded-full border border-gray-300 shrink-0" />
                        )}
                      </div>
                    </div>

                    <p className="text-[11px] text-gray-500 leading-snug line-clamp-2 mt-1">
                      {opt.description}
                    </p>

                    {opt.specDetail && (
                      <div className="mt-0.5 text-[10px] text-gray-500 font-mono bg-gray-100/90 px-2 py-0.5 rounded-md truncate max-w-full">
                        Tech Spec: {opt.specDetail}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* =========================================================================
            4. ROOFS, TERRACES & SOLAR (Page 29, 38)
           ========================================================================= */}
        {activeCategory === 'Roof & Energy' && (
          <div className="space-y-4">
            <div>
              <div className="flex items-center justify-between">
                <h3 className="text-[11px] font-black text-gray-400 uppercase tracking-[0.2em]">
                  5. Roof Architecture &amp; Terraces
                </h3>
                <span className="text-[10px] font-bold text-orange-700 uppercase tracking-wider bg-orange-50 px-2 py-0.5 rounded-full border border-orange-200">
                  Outdoor Living
                </span>
              </div>
              <p className="text-[11px] text-gray-500 mt-0.5 leading-snug">
                Parapet flat roof, pitched gable (fast runoff), or walkable rooftop observation terrace.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-2.5">
              {availableRoofOptions.map((opt: any) => {
                const isSelected = state.roofOption === opt.id;
                return (
                  <button
                    key={opt.id}
                    onClick={() =>
                      onChange((prev) => ({ ...prev, roofOption: opt.id }))
                    }
                    className={`text-left p-3.5 rounded-2xl border transition-all relative flex flex-col gap-1.5 cursor-pointer ${
                      isSelected
                        ? 'border-orange-600 bg-orange-50/20 shadow-xs ring-1 ring-orange-500/20'
                        : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50 bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-gray-900">
                          {opt.name}
                        </span>
                        {opt.badge && (
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-gray-100 text-gray-700">
                            {opt.badge}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold font-mono text-gray-900">
                          {getItemPriceForModel(opt, state.modelId, config.models) === 0
                            ? 'Included'
                            : formatCurrency(getItemPriceForModel(opt, state.modelId, config.models) * markupFactor, config.currency, { showPlus: true, ratesMap: config.exchangeRates })}
                        </span>
                        {isSelected ? (
                          <div className="w-5 h-5 rounded-full bg-orange-600 flex items-center justify-center shrink-0">
                            <span className="text-[10px] text-white font-bold">✓</span>
                          </div>
                        ) : (
                          <div className="w-5 h-5 rounded-full border border-gray-300 shrink-0" />
                        )}
                      </div>
                    </div>

                    <p className="text-[11px] text-gray-500 leading-snug line-clamp-2 mt-0.5">
                      {opt.description}
                    </p>

                    {opt.specDetail && (
                      <div className="mt-0.5 text-[10px] text-gray-500 font-mono bg-gray-100/90 px-2 py-0.5 rounded-md truncate max-w-full">
                        Tech Spec: {opt.specDetail}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* =========================================================================
            5. MODULAR ADD-ONS & ACCESSORIES (Page 28, 44, 70)
           ========================================================================= */}
        {(activeCategory === 'Add-ons' || activeCategory === 'Interior Modules' || activeCategory === 'Smart Living') && (
          <div className="space-y-3">
            {/* Header with Title and Dashboard Link */}
            <div>
              <div className="flex items-center justify-between gap-2 min-w-0">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-2 h-2 rounded-full bg-orange-600 animate-pulse shrink-0" />
                  <h3 className="text-[11px] font-black text-gray-900 uppercase tracking-[0.16em] truncate">
                    6. Add-ons &amp; Accessories
                  </h3>
                </div>
              </div>
              <p className="text-[11px] text-gray-500 mt-0.5 leading-snug">
                Select modular add-ons below. Hover any <span className="inline-flex items-center justify-center w-3.5 h-3.5 rounded-full bg-gray-100 border border-gray-300 text-[9px] font-serif italic font-bold text-gray-700 mx-0.5">i</span> button for full specs.
              </p>
            </div>

            {/* Quick Status Bar */}
            <div className="bg-[#FAF8F5] border border-orange-200/60 rounded-xl px-3 py-2 flex items-center justify-between gap-2 text-[11px] shadow-2xs min-w-0">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                <span className="font-bold text-gray-900 truncate">
                  {activeAddonsCount} of {availableAddons.length} Selected
                </span>
              </div>
              <span className="text-[10px] font-mono text-gray-500 shrink-0 whitespace-nowrap">
                Factory Add-ons
              </span>
            </div>

            {/* Standard Core Modules (Bath Pod & Kitchenette) Management */}
            {(availableAddons.some((a: any) => a.id === 'hasLuxuryBathPod') ||
              availableAddons.some((a: any) => a.id === 'hasKitchenetteModule')) && (
            <div className="bg-gradient-to-br from-emerald-50/70 via-white to-blue-50/60 border border-emerald-200/90 rounded-2xl p-2.5 sm:p-3 shadow-xs space-y-2">
              <div className="flex items-center justify-between gap-2 min-w-0">
                <div className="flex items-center gap-1.5 min-w-0 flex-1">
                  <span className="text-sm shrink-0">🛁🍳</span>
                  <h4 className="text-[11px] font-black text-gray-950 uppercase tracking-wider truncate">
                    Core Modules
                  </h4>
                  <AddonInfoButton
                    title="Standard Core Modules (20ft, 30ft, 40ft)"
                    badge="Default On"
                    description="Added on starting by default so the unit arrives move-in ready. You can remove either module if you prefer an open, unpartitioned shell."
                    footerHint="Toggle each core module independently below."
                  />
                </div>
                <span className="text-[10px] font-mono font-bold bg-white px-2 py-0.5 rounded-full border border-emerald-200 text-emerald-900 shadow-2xs shrink-0 whitespace-nowrap">
                  {Number(Boolean(state.hasLuxuryBathPod)) + Number(Boolean(state.hasKitchenetteModule))}/2 Included
                </span>
              </div>

              <div className="grid grid-cols-1 gap-1.5">
                {/* Bath Pod Toggle */}
                {availableAddons.some((a: any) => a.id === 'hasLuxuryBathPod') && (() => {
                  const bathAddon = availableAddons.find((a: any) => a.id === 'hasLuxuryBathPod');
                  const bathPrice = formatCurrency(
                    getItemPriceForModel(bathAddon || { price: 7800 }, state.modelId, config.models) * markupFactor,
                    config.currency,
                    { showPlus: true, ratesMap: config.exchangeRates }
                  );
                  return (
                    <div
                      onClick={() =>
                        onChange((prev) => ({
                          ...prev,
                          hasLuxuryBathPod: !prev.hasLuxuryBathPod,
                        }))
                      }
                      className={`p-2 rounded-xl border transition-all flex flex-col gap-1.5 cursor-pointer min-w-0 ${
                        state.hasLuxuryBathPod
                          ? 'bg-emerald-50/80 border-emerald-300 ring-1 ring-emerald-400/30'
                          : 'bg-white border-gray-200 hover:border-gray-300'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2 min-w-0">
                        <div className="flex items-start gap-1.5 min-w-0 flex-1">
                          <span className="text-sm shrink-0">🛁</span>
                          <span className="text-xs font-bold text-gray-950 leading-snug break-words">Luxury Bath Pod</span>
                          <span className="shrink-0 mt-0.5">
                            <AddonInfoButton
                              title="Luxury Bath Pod"
                              badge={state.hasLuxuryBathPod ? 'Included' : 'Core Module'}
                              priceLabel={bathPrice}
                              description={
                                bathAddon?.description ||
                                'Factory-installed wet bathroom pod with tempered glass shower enclosure, porcelain toilet, vanity sink, mirror, and waterproof SPC flooring.'
                              }
                              specDetail={bathAddon?.specDetail || 'Glass shower + Porcelain toilet + Vanity + Exhaust fan'}
                              footerHint="Click card or button to include or remove."
                            />
                          </span>
                        </div>
                        <span className="text-xs font-bold font-mono text-gray-900 shrink-0 whitespace-nowrap">
                          {bathPrice}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2 pl-5 min-w-0">
                        <span className="text-[10px] text-gray-500 leading-snug">
                          Glass shower, porcelain toilet &amp; vanity
                        </span>
                        <div className="flex items-center gap-1 shrink-0">
                          {onPerspectiveChange && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onPerspectiveChange('interior-walkthrough');
                              }}
                              className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-white hover:bg-gray-100 text-gray-700 border border-gray-200 cursor-pointer whitespace-nowrap"
                              title="Focus 3D camera on interior walkthrough"
                            >
                              👁️ 3D
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onChange((prev) => ({
                                ...prev,
                                hasLuxuryBathPod: !prev.hasLuxuryBathPod,
                              }));
                            }}
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full cursor-pointer transition-all whitespace-nowrap ${
                              state.hasLuxuryBathPod
                                ? 'bg-emerald-600 hover:bg-red-600 text-white'
                                : 'bg-gray-100 hover:bg-emerald-50 hover:text-emerald-700 text-gray-700 border border-gray-200'
                            }`}
                            title={state.hasLuxuryBathPod ? 'Click to remove the Bath Pod from the house' : 'Click to add the Bath Pod back'}
                          >
                            {state.hasLuxuryBathPod ? '✓ Included' : '+ Add'}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })()}

                {/* Kitchenette Toggle */}
                {availableAddons.some((a: any) => a.id === 'hasKitchenetteModule') && (() => {
                  const kitchenAddon = availableAddons.find((a: any) => a.id === 'hasKitchenetteModule');
                  const kitchenPrice = formatCurrency(
                    getItemPriceForModel(kitchenAddon || { price: 4800 }, state.modelId, config.models) * markupFactor,
                    config.currency,
                    { showPlus: true, ratesMap: config.exchangeRates }
                  );
                  return (
                    <div
                      onClick={() =>
                        onChange((prev) => ({
                          ...prev,
                          hasKitchenetteModule: !prev.hasKitchenetteModule,
                        }))
                      }
                      className={`p-2 rounded-xl border transition-all flex flex-col gap-1.5 cursor-pointer min-w-0 ${
                        state.hasKitchenetteModule
                          ? 'bg-emerald-50/80 border-emerald-300 ring-1 ring-emerald-400/30'
                          : 'bg-white border-gray-200 hover:border-gray-300'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2 min-w-0">
                        <div className="flex items-start gap-1.5 min-w-0 flex-1">
                          <span className="text-sm shrink-0">🍳</span>
                          <span className="text-xs font-bold text-gray-950 leading-snug break-words">Modular Kitchenette</span>
                          <span className="shrink-0 mt-0.5">
                            <AddonInfoButton
                              title="Modular Kitchenette"
                              badge={state.hasKitchenetteModule ? 'Included' : 'Core Module'}
                              priceLabel={kitchenPrice}
                              description={
                                kitchenAddon?.description ||
                                'Pre-plumbed and wired architectural kitchenette featuring quartz countertop, induction cooktop, stainless basin, and lower cabinetry.'
                              }
                              specDetail={kitchenAddon?.specDetail || 'Quartz counter + Induction cooktop + Basin + Cabinetry'}
                              footerHint="Click card or button to include or remove."
                            />
                          </span>
                        </div>
                        <span className="text-xs font-bold font-mono text-gray-900 shrink-0 whitespace-nowrap">
                          {kitchenPrice}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2 pl-5 min-w-0">
                        <span className="text-[10px] text-gray-500 leading-snug">
                          Quartz counter, induction cooktop &amp; sink
                        </span>
                        <div className="flex items-center gap-1 shrink-0">
                          {onPerspectiveChange && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onPerspectiveChange('living-lounge');
                              }}
                              className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-white hover:bg-gray-100 text-gray-700 border border-gray-200 cursor-pointer whitespace-nowrap"
                              title="Focus 3D camera on living lounge & kitchenette"
                            >
                              👁️ 3D
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onChange((prev) => ({
                                ...prev,
                                hasKitchenetteModule: !prev.hasKitchenetteModule,
                              }));
                            }}
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full cursor-pointer transition-all whitespace-nowrap ${
                              state.hasKitchenetteModule
                                ? 'bg-emerald-600 hover:bg-red-600 text-white'
                                : 'bg-gray-100 hover:bg-emerald-50 hover:text-emerald-700 text-gray-700 border border-gray-200'
                            }`}
                            title={state.hasKitchenetteModule ? 'Click to remove the Kitchenette from the house' : 'Click to add the Kitchenette back'}
                          >
                            {state.hasKitchenetteModule ? '✓ Included' : '+ Add'}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })()}
              </div>
            </div>
            )}

            {/* Custom Furniture (Bed, Sofa & Relaxation Chair) Self-Addition Module */}
            {(availableAddons.some((a: any) => a.id === 'hasLuxuryBedSuite') ||
              availableAddons.some((a: any) => a.id === 'hasLivingSofa') ||
              availableAddons.some((a: any) => a.id === 'hasRelaxationChair')) && (
            <div className="bg-gradient-to-br from-indigo-50/70 via-white to-amber-50/60 border border-indigo-200/90 rounded-2xl p-2.5 sm:p-3 shadow-xs space-y-2">
              <div className="flex items-center justify-between gap-2 min-w-0">
                <div className="flex items-center gap-1.5 min-w-0 flex-1">
                  <span className="text-sm shrink-0">🛋️🛏️</span>
                  <h4 className="text-[11px] font-black text-gray-950 uppercase tracking-wider truncate">
                    Self-Add Furniture
                  </h4>
                  <AddonInfoButton
                    title="Self-Add Furniture (20ft, 30ft, 40ft)"
                    badge="Optional Suite"
                    description="Beds, designer sofas, and relaxation lounge chairs are optional turnkey packages — add or remove them in 1 click to stage your floor plan."
                    footerHint="Click any furniture card to toggle it in the 3D viewer."
                  />
                </div>
                <span className="text-[10px] font-mono font-bold bg-white px-2 py-0.5 rounded-full border border-indigo-200 text-indigo-900 shadow-2xs shrink-0 whitespace-nowrap">
                  {Number(Boolean(state.hasLuxuryBedSuite)) + Number(Boolean(state.hasLivingSofa)) + Number(Boolean(state.hasRelaxationChair))}/3 Added
                </span>
              </div>

              <div className="grid grid-cols-1 gap-1.5">
                {/* Bed Suite Toggle */}
                {availableAddons.some((a: any) => a.id === 'hasLuxuryBedSuite') && (() => {
                  const bedAddon = availableAddons.find((a: any) => a.id === 'hasLuxuryBedSuite');
                  const bedPrice = formatCurrency(
                    getItemPriceForModel(bedAddon || { price: 3200 }, state.modelId, config.models) * markupFactor,
                    config.currency,
                    { showPlus: true, ratesMap: config.exchangeRates }
                  );
                  return (
                    <div
                      onClick={() =>
                        onChange((prev) => ({
                          ...prev,
                          hasLuxuryBedSuite: !prev.hasLuxuryBedSuite,
                        }))
                      }
                      className={`p-2 rounded-xl border transition-all flex flex-col gap-1.5 cursor-pointer min-w-0 ${
                        state.hasLuxuryBedSuite
                          ? 'bg-indigo-50/80 border-indigo-300 ring-1 ring-indigo-400/30'
                          : 'bg-white border-gray-200 hover:border-gray-300'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2 min-w-0">
                        <div className="flex items-start gap-1.5 min-w-0 flex-1">
                          <span className="text-sm shrink-0">🛏️</span>
                          <span className="text-xs font-bold text-gray-950 leading-snug break-words">Architectural Bed Suite</span>
                          <span className="shrink-0 mt-0.5">
                            <AddonInfoButton
                              title="Architectural Bed Suite"
                              badge="Bedroom Furniture"
                              priceLabel={bedPrice}
                              description={
                                bedAddon?.description ||
                                'Floating walnut platform bed frame with memory-foam mattress, warm dual bedside sconces, and integrated storage.'
                              }
                              specDetail={bedAddon?.specDetail || 'Floating platform + Mattress + Dual reading lamps'}
                              footerHint="Click card or button to toggle in bedroom."
                            />
                          </span>
                        </div>
                        <span className="text-xs font-bold font-mono text-gray-900 shrink-0 whitespace-nowrap">
                          {bedPrice}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2 pl-5 min-w-0">
                        <span className="text-[10px] text-gray-500 leading-snug">
                          Floating platform, mattress &amp; lamps
                        </span>
                        <div className="flex items-center gap-1 shrink-0">
                          {onPerspectiveChange && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onPerspectiveChange('bedroom-suite');
                              }}
                              className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-white hover:bg-gray-100 text-gray-700 border border-gray-200 cursor-pointer whitespace-nowrap"
                              title="Focus 3D camera on bedroom"
                            >
                              👁️ 3D
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onChange((prev) => ({
                                ...prev,
                                hasLuxuryBedSuite: !prev.hasLuxuryBedSuite,
                              }));
                            }}
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full cursor-pointer transition-all whitespace-nowrap ${
                              state.hasLuxuryBedSuite
                                ? 'bg-indigo-600 hover:bg-indigo-700 text-white'
                                : 'bg-gray-100 hover:bg-indigo-50 hover:text-indigo-700 text-gray-700 border border-gray-200'
                            }`}
                          >
                            {state.hasLuxuryBedSuite ? '✓ Added' : '+ Add'}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })()}

                {/* Living Room Sofa Toggle */}
                {availableAddons.some((a: any) => a.id === 'hasLivingSofa') && (() => {
                  const sofaAddon = availableAddons.find((a: any) => a.id === 'hasLivingSofa');
                  const sofaPrice = formatCurrency(
                    getItemPriceForModel(sofaAddon || { price: 1350 }, state.modelId, config.models) * markupFactor,
                    config.currency,
                    { showPlus: true, ratesMap: config.exchangeRates }
                  );
                  return (
                    <div
                      onClick={() =>
                        onChange((prev) => ({
                          ...prev,
                          hasLivingSofa: !prev.hasLivingSofa,
                        }))
                      }
                      className={`p-2 rounded-xl border transition-all flex flex-col gap-1.5 cursor-pointer min-w-0 ${
                        state.hasLivingSofa
                          ? 'bg-amber-50/80 border-amber-300 ring-1 ring-amber-400/30'
                          : 'bg-white border-gray-200 hover:border-gray-300'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2 min-w-0">
                        <div className="flex items-start gap-1.5 min-w-0 flex-1">
                          <span className="text-sm shrink-0">🛋️</span>
                          <span className="text-xs font-bold text-gray-950 leading-snug break-words">Designer Sofa Lounge</span>
                          <span className="shrink-0 mt-0.5">
                            <AddonInfoButton
                              title="Designer Sofa Lounge"
                              badge="Living Lounge"
                              priceLabel={sofaPrice}
                              description={
                                sofaAddon?.description ||
                                'Low-profile modular boucle lounge sofa paired with a travertine coffee table and woven area rug.'
                              }
                              specDetail={sofaAddon?.specDetail || 'Modular sofa + Travertine table + Woven rug'}
                              footerHint="Click card or button to toggle in lounge."
                            />
                          </span>
                        </div>
                        <span className="text-xs font-bold font-mono text-gray-900 shrink-0 whitespace-nowrap">
                          {sofaPrice}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2 pl-5 min-w-0">
                        <span className="text-[10px] text-gray-500 leading-snug">
                          Modular sofa, travertine table &amp; rug
                        </span>
                        <div className="flex items-center gap-1 shrink-0">
                          {onPerspectiveChange && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onPerspectiveChange('living-lounge');
                              }}
                              className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-white hover:bg-gray-100 text-gray-700 border border-gray-200 cursor-pointer whitespace-nowrap"
                              title="Focus 3D camera on living lounge"
                            >
                              👁️ 3D
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onChange((prev) => ({
                                ...prev,
                                hasLivingSofa: !prev.hasLivingSofa,
                              }));
                            }}
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full cursor-pointer transition-all whitespace-nowrap ${
                              state.hasLivingSofa
                                ? 'bg-amber-600 hover:bg-amber-700 text-white'
                                : 'bg-gray-100 hover:bg-amber-50 hover:text-amber-800 text-gray-700 border border-gray-200'
                            }`}
                          >
                            {state.hasLivingSofa ? '✓ Added' : '+ Add'}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })()}

                {/* Rounded Relaxation Chair Toggle */}
                {availableAddons.some((a: any) => a.id === 'hasRelaxationChair') && (() => {
                  const chairAddon = availableAddons.find((a: any) => a.id === 'hasRelaxationChair');
                  const chairPrice = formatCurrency(
                    getItemPriceForModel(chairAddon || { price: 480 }, state.modelId, config.models) * markupFactor,
                    config.currency,
                    { showPlus: true, ratesMap: config.exchangeRates }
                  );
                  return (
                    <div
                      onClick={() =>
                        onChange((prev) => ({
                          ...prev,
                          hasRelaxationChair: !prev.hasRelaxationChair,
                        }))
                      }
                      className={`p-2 rounded-xl border transition-all flex flex-col gap-1.5 cursor-pointer min-w-0 ${
                        state.hasRelaxationChair
                          ? 'bg-rose-50/80 border-rose-300 ring-1 ring-rose-400/30'
                          : 'bg-white border-gray-200 hover:border-gray-300'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2 min-w-0">
                        <div className="flex items-start gap-1.5 min-w-0 flex-1">
                          <span className="text-sm shrink-0">🪑</span>
                          <span className="text-xs font-bold text-gray-950 leading-snug break-words">Rounded Relaxation Chair</span>
                          <span className="shrink-0 mt-0.5">
                            <AddonInfoButton
                              title="Rounded Relaxation Lounge Chair"
                              badge="Accent Seating"
                              priceLabel={chairPrice}
                              description={
                                chairAddon?.description ||
                                'Sculpted 360° swivel rounded boucle cocoon armchair with curved armrests, plush cushion, and throw pillow.'
                              }
                              specDetail={chairAddon?.specDetail || '360° swivel plinth + Boucle cocoon shell + Lumbar cushion'}
                              footerHint="Click card or button to add/remove in 3D view."
                            />
                          </span>
                        </div>
                        <span className="text-xs font-bold font-mono text-gray-900 shrink-0 whitespace-nowrap">
                          {chairPrice}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2 pl-5 min-w-0">
                        <span className="text-[10px] text-gray-500 leading-snug">
                          360° swivel cocoon chair &amp; pillow
                        </span>
                        <div className="flex items-center gap-1 shrink-0">
                          {onPerspectiveChange && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onPerspectiveChange('living-lounge');
                              }}
                              className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-white hover:bg-gray-100 text-gray-700 border border-gray-200 cursor-pointer whitespace-nowrap"
                              title="Focus 3D camera on seating nook"
                            >
                              👁️ 3D
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onChange((prev) => ({
                                ...prev,
                                hasRelaxationChair: !prev.hasRelaxationChair,
                              }));
                            }}
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full cursor-pointer transition-all whitespace-nowrap ${
                              state.hasRelaxationChair
                                ? 'bg-rose-600 hover:bg-rose-700 text-white'
                                : 'bg-gray-100 hover:bg-rose-50 hover:text-rose-800 text-gray-700 border border-gray-200'
                            }`}
                          >
                            {state.hasRelaxationChair ? '✓ Added' : '+ Add'}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })()}
              </div>
            </div>
            )}

            {/* Dedicated Space: Curtains & Window Blinds (including Venetian Blind) */}
            {(() => {
              const curtainsAddon = availableAddons.find((a: any) => a.id === 'hasCurtains');
              const curtainsPrice = formatCurrency(
                getItemPriceForModel(curtainsAddon || { price: 420 }, state.modelId, config.models) * markupFactor,
                config.currency,
                { showPlus: true, ratesMap: config.exchangeRates }
              );
              const activeCurtainId: CurtainStyleId =
                (state.curtainStyle as CurtainStyleId) || 'sheer-linen-curtain';
              const activeCurtainOption =
                CURTAIN_STYLE_OPTIONS.find((c) => c.id === activeCurtainId) || CURTAIN_STYLE_OPTIONS[0];

              const activeVenetianColorId: VenetianBlindColorId =
                (state.venetianBlindColor as VenetianBlindColorId) || 'natural-oak';
              const activeVenetianColorOpt =
                VENETIAN_BLIND_COLORS.find((v) => v.id === activeVenetianColorId) || VENETIAN_BLIND_COLORS[0];

              return (
                <div className="bg-gradient-to-br from-teal-50/75 via-white to-amber-50/55 border border-teal-200/90 rounded-2xl p-2.5 sm:p-3 shadow-xs space-y-2.5">
                  <div className="flex items-center justify-between gap-2 min-w-0">
                    <div className="flex items-center gap-1.5 min-w-0 flex-1">
                      <span className="text-sm shrink-0">🪟</span>
                      <h4 className="text-[11px] font-black text-gray-950 uppercase tracking-wider truncate">
                        Curtains &amp; Window Blinds
                      </h4>
                      <AddonInfoButton
                        title="Architectural Curtains & Venetian Blinds"
                        badge="Window Treatments"
                        priceLabel={curtainsPrice}
                        description="Custom-fitted interior window treatments sized cleanly to every window aperture. Choose from Sheer Linen Curtains, Venetian Blind (tilting horizontal slats in White, Natural Oak, Walnut, or Charcoal), Blackout Thermal Curtains, Dual-Track Sheer + Blackout, or Roman Fold Linen Shades."
                        specDetail={activeCurtainOption.specDetail}
                        footerHint="Pick any curtain or blind style below to preview it inside your 3D home."
                      />
                    </div>
                    <span
                      className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-full border shadow-2xs shrink-0 whitespace-nowrap ${
                        state.hasCurtains
                          ? 'bg-teal-600 text-white border-teal-700'
                          : 'bg-white text-teal-900 border-teal-200'
                      }`}
                    >
                      {state.hasCurtains
                        ? `✓ ${activeCurtainId === 'venetian-blind' ? `Venetian (${activeVenetianColorOpt.name})` : activeCurtainOption.shortLabel}`
                        : 'Optional · 5 Styles'}
                    </span>
                  </div>

                  {/* Master Add/Remove Curtain Package Header Card */}
                  <div
                    onClick={() =>
                      onChange((prev) => ({
                        ...prev,
                        hasCurtains: !prev.hasCurtains,
                      }))
                    }
                    className={`p-2 rounded-xl border transition-all flex flex-col gap-1.5 cursor-pointer min-w-0 ${
                      state.hasCurtains
                        ? 'bg-teal-50/85 border-teal-300 ring-1 ring-teal-400/30'
                        : 'bg-white border-gray-200 hover:border-teal-300'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2 min-w-0">
                      <div className="flex items-start gap-2 min-w-0 flex-1">
                        <div className="w-9 h-7 rounded-lg bg-slate-50 border border-gray-200 p-0.5 shrink-0">
                          <CurtainStyleDiagram id={activeCurtainOption.id} venetianColor={activeVenetianColorId} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-bold text-gray-950 leading-snug break-words">
                            {state.hasCurtains
                              ? `${activeCurtainOption.name}${activeCurtainId === 'venetian-blind' ? ` · ${activeVenetianColorOpt.name}` : ''} Package`
                              : 'Window Curtains & Venetian Blinds'}
                          </div>
                          <div className="text-[10px] text-gray-500 leading-snug">
                            {state.hasCurtains
                              ? activeCurtainOption.subtitle
                              : 'Select a curtain style or Venetian Blind below'}
                          </div>
                        </div>
                      </div>
                      <span className="text-xs font-bold font-mono text-gray-900 shrink-0 whitespace-nowrap">
                        {curtainsPrice}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 pl-1 min-w-0">
                      <span className="text-[10px] text-gray-500 truncate">
                        Fitted across all active perimeter windows
                      </span>
                      <div className="flex items-center gap-1 shrink-0">
                        {onPerspectiveChange && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (!state.hasCurtains) {
                                onChange((prev) => ({ ...prev, hasCurtains: true }));
                              }
                              onPerspectiveChange('living-lounge');
                            }}
                            className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-white hover:bg-gray-100 text-gray-700 border border-gray-200 cursor-pointer whitespace-nowrap"
                            title="Focus 3D camera on interior windows & curtains"
                          >
                            👁️ 3D
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onChange((prev) => ({
                              ...prev,
                              hasCurtains: !prev.hasCurtains,
                            }));
                          }}
                          className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full cursor-pointer transition-all whitespace-nowrap ${
                            state.hasCurtains
                              ? 'bg-teal-600 hover:bg-teal-700 text-white'
                              : 'bg-gray-100 hover:bg-teal-50 hover:text-teal-800 text-gray-700 border border-gray-200'
                          }`}
                        >
                          {state.hasCurtains ? '✓ Added' : '+ Add'}
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Interactive Curtain & Venetian Blind Style List */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between px-0.5">
                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-teal-900">
                        Choose Curtain / Blind Type ({CURTAIN_STYLE_OPTIONS.length})
                      </span>
                      <span className="text-[9.5px] font-medium text-gray-500">
                        Includes Venetian Blind
                      </span>
                    </div>
                    <div className="grid grid-cols-1 gap-1.5">
                      {CURTAIN_STYLE_OPTIONS.map((cOpt) => {
                        const isStyleSelected = activeCurtainId === cOpt.id;
                        const isStyleActive = Boolean(state.hasCurtains) && isStyleSelected;
                        const isVenetian = cOpt.id === 'venetian-blind';
                        const swatchBg = isVenetian ? activeVenetianColorOpt.swatch : cOpt.swatchPrimary;
                        return (
                          <button
                            key={cOpt.id}
                            type="button"
                            onClick={() =>
                              onChange((prev) => ({
                                ...prev,
                                hasCurtains: true,
                                curtainStyle: cOpt.id as CurtainStyleId,
                              }))
                            }
                            className={`w-full p-2 rounded-xl border text-left transition-all flex flex-col gap-1.5 cursor-pointer min-w-0 ${
                              isStyleActive
                                ? 'bg-teal-50 border-teal-500 ring-1 ring-teal-400/40 shadow-2xs'
                                : isStyleSelected
                                ? 'bg-white border-teal-300 hover:border-teal-400'
                                : 'bg-white border-gray-200 hover:border-teal-300 hover:bg-teal-50/20'
                            }`}
                          >
                            <div className="w-full flex items-center justify-between gap-2 min-w-0">
                              <div className="flex items-center gap-2 min-w-0 flex-1">
                                <div className="w-9 h-7 rounded-lg bg-slate-50 border border-gray-200 p-0.5 shrink-0">
                                  <CurtainStyleDiagram id={cOpt.id} venetianColor={activeVenetianColorId} />
                                </div>
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-1.5 min-w-0">
                                    <span className="text-[11px] font-bold text-gray-950 truncate">
                                      {cOpt.name}
                                    </span>
                                    <span
                                      className="w-2.5 h-2.5 rounded-full border border-black/20 shrink-0"
                                      style={{ backgroundColor: swatchBg }}
                                      title={isVenetian ? activeVenetianColorOpt.name : cOpt.name}
                                    />
                                  </div>
                                  <div className="text-[9.5px] text-gray-500 truncate">
                                    {isVenetian ? `${activeVenetianColorOpt.name} Slats · ${cOpt.subtitle}` : cOpt.subtitle}
                                  </div>
                                </div>
                              </div>
                              <span
                                className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 whitespace-nowrap ${
                                  isStyleActive
                                    ? 'bg-teal-600 text-white'
                                    : 'bg-gray-100 text-gray-600 border border-gray-200'
                                }`}
                              >
                                {isStyleActive ? '✓ Active' : 'Select'}
                              </span>
                            </div>

                            {isVenetian && (
                              <div
                                className="w-full flex items-center justify-between gap-1.5 pt-1.5 border-t border-gray-200/80 pl-1"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <span className="text-[9.5px] font-bold text-gray-600 shrink-0">
                                  Finish Color:
                                </span>
                                <div className="flex items-center gap-1 flex-wrap justify-end">
                                  {VENETIAN_BLIND_COLORS.map((col) => {
                                    const isColActive = activeVenetianColorId === col.id;
                                    return (
                                      <span
                                        key={col.id}
                                        role="button"
                                        tabIndex={0}
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          onChange((prev) => ({
                                            ...prev,
                                            hasCurtains: true,
                                            curtainStyle: 'venetian-blind',
                                            venetianBlindColor: col.id,
                                          }));
                                        }}
                                        onKeyDown={(e) => {
                                          if (e.key === 'Enter' || e.key === ' ') {
                                            e.preventDefault();
                                            e.stopPropagation();
                                            onChange((prev) => ({
                                              ...prev,
                                              hasCurtains: true,
                                              curtainStyle: 'venetian-blind',
                                              venetianBlindColor: col.id,
                                            }));
                                          }
                                        }}
                                        className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[9px] font-bold border transition-all cursor-pointer ${
                                          isColActive
                                            ? 'bg-teal-600 text-white border-teal-700 shadow-2xs'
                                            : 'bg-white text-gray-700 border-gray-300 hover:border-teal-400'
                                        }`}
                                        title={`Change Venetian Blind color to ${col.name}`}
                                      >
                                        <span
                                          className="w-2.5 h-2.5 rounded-full border shrink-0"
                                          style={{
                                            backgroundColor: col.swatch,
                                            borderColor: col.borderSwatch,
                                          }}
                                        />
                                        <span>{col.name}</span>
                                      </span>
                                    );
                                  })}
                                </div>
                              </div>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Self-Add Outdoor Living (Patio Deck & Aluminum Pergola) */}
            {(availableAddons.some((a: any) => a.id === 'hasPatioDeck') ||
              availableAddons.some((a: any) => a.id === 'hasExteriorPergolaDeck')) && (
            <div className="bg-gradient-to-br from-emerald-50/60 via-white to-amber-50/50 border border-emerald-200/90 rounded-2xl p-2.5 sm:p-3 shadow-xs space-y-2">
              <div className="flex items-center justify-between gap-2 min-w-0">
                <div className="flex items-center gap-1.5 min-w-0 flex-1">
                  <span className="text-sm shrink-0">🪵🌿</span>
                  <h4 className="text-[11px] font-black text-gray-950 uppercase tracking-wider truncate">
                    Self-Add Outdoor Living
                  </h4>
                  <AddonInfoButton
                    title="Optional Outdoor Patio & Pergola"
                    badge="Optional Add-ons"
                    description="Not included by default. Add the composite patio deck, the louvered aluminum pergola, or both together to build your outdoor entrance."
                    footerHint="Toggle each outdoor structure independently below."
                  />
                </div>
                <span className="text-[10px] font-mono font-bold bg-white px-2 py-0.5 rounded-full border border-emerald-200 text-emerald-900 shadow-2xs shrink-0 whitespace-nowrap">
                  {Number(Boolean(state.hasPatioDeck)) + Number(Boolean(state.hasExteriorPergolaDeck))}/2 Added
                </span>
              </div>

              <div className="grid grid-cols-1 gap-1.5">
                {availableAddons.some((a: any) => a.id === 'hasPatioDeck') && (() => {
                  const patioAddon = availableAddons.find((a: any) => a.id === 'hasPatioDeck');
                  const patioPrice = formatCurrency(
                    getItemPriceForModel(patioAddon || { price: 1900 }, state.modelId, config.models) * markupFactor,
                    config.currency,
                    { showPlus: true, ratesMap: config.exchangeRates }
                  );
                  return (
                    <div
                      onClick={() =>
                        onChange((prev) => ({
                          ...prev,
                          hasPatioDeck: !prev.hasPatioDeck,
                        }))
                      }
                      className={`p-2 rounded-xl border transition-all flex flex-col gap-1.5 cursor-pointer min-w-0 ${
                        state.hasPatioDeck
                          ? 'bg-emerald-50/80 border-emerald-300 ring-1 ring-emerald-400/30'
                          : 'bg-white border-gray-200 hover:border-gray-300'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2 min-w-0">
                        <div className="flex items-start gap-1.5 min-w-0 flex-1">
                          <span className="text-sm shrink-0">🪵</span>
                          <span className="text-xs font-bold text-gray-950 leading-snug break-words">Composite Patio Deck</span>
                          <span className="shrink-0 mt-0.5">
                            <AddonInfoButton
                              title="Composite Patio Deck & Lounge"
                              badge="Outdoor Patio"
                              priceLabel={patioPrice}
                              description={
                                patioAddon?.description ||
                                'Optional front composite deck platform with concrete leveling piers, entry steps, tempered glass balustrade, and outdoor lounge seating.'
                              }
                              specDetail={patioAddon?.specDetail || 'WPC decking + Entry steps + Glass rail + Lounge'}
                              footerHint="Click card or button to toggle patio deck."
                            />
                          </span>
                        </div>
                        <span className="text-xs font-bold font-mono text-gray-900 shrink-0 whitespace-nowrap">
                          {patioPrice}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2 pl-5 min-w-0">
                        <span className="text-[10px] text-gray-500 leading-snug">
                          WPC planks, steps, glass rail &amp; lounge chairs
                        </span>
                        <div className="flex items-center gap-1 shrink-0">
                          {onPerspectiveChange && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                if (!state.hasPatioDeck) {
                                  onChange((prev) => ({ ...prev, hasPatioDeck: true }));
                                }
                                onPerspectiveChange('exterior-iso');
                              }}
                              className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-white hover:bg-gray-100 text-gray-700 border border-gray-200 cursor-pointer whitespace-nowrap"
                              title="Focus 3D camera on patio deck"
                            >
                              👁️ 3D
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onChange((prev) => ({
                                ...prev,
                                hasPatioDeck: !prev.hasPatioDeck,
                              }));
                            }}
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full cursor-pointer transition-all whitespace-nowrap ${
                              state.hasPatioDeck
                                ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                                : 'bg-gray-100 hover:bg-emerald-50 hover:text-emerald-700 text-gray-700 border border-gray-200'
                            }`}
                          >
                            {state.hasPatioDeck ? '✓ Added' : '+ Add'}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })()}

                {availableAddons.some((a: any) => a.id === 'hasExteriorPergolaDeck') && (() => {
                  const pergolaAddon = availableAddons.find((a: any) => a.id === 'hasExteriorPergolaDeck');
                  const pergolaPrice = formatCurrency(
                    getItemPriceForModel(pergolaAddon || { price: 2100 }, state.modelId, config.models) * markupFactor,
                    config.currency,
                    { showPlus: true, ratesMap: config.exchangeRates }
                  );
                  return (
                    <div
                      onClick={() =>
                        onChange((prev) => ({
                          ...prev,
                          hasExteriorPergolaDeck: !prev.hasExteriorPergolaDeck,
                        }))
                      }
                      className={`p-2 rounded-xl border transition-all flex flex-col gap-1.5 cursor-pointer min-w-0 ${
                        state.hasExteriorPergolaDeck
                          ? 'bg-emerald-50/80 border-emerald-300 ring-1 ring-emerald-400/30'
                          : 'bg-white border-gray-200 hover:border-gray-300'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2 min-w-0">
                        <div className="flex items-start gap-1.5 min-w-0 flex-1">
                          <span className="text-sm shrink-0">🌿</span>
                          <span className="text-xs font-bold text-gray-950 leading-snug break-words">Aluminum Louvered Pergola</span>
                          <span className="shrink-0 mt-0.5">
                            <AddonInfoButton
                              title="Aluminum Louvered Pergola"
                              badge="Outdoor Shade"
                              priceLabel={pergolaPrice}
                              description={
                                pergolaAddon?.description ||
                                'Optional powder-coated aluminum pergola canopy with structural posts, box beams, perimeter warm LEDs, and sun-shading louvers.'
                              }
                              specDetail={pergolaAddon?.specDetail || 'Aluminum posts + Box beams + Sun louvers + LEDs'}
                              footerHint="Click card or button to toggle pergola."
                            />
                          </span>
                        </div>
                        <span className="text-xs font-bold font-mono text-gray-900 shrink-0 whitespace-nowrap">
                          {pergolaPrice}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2 pl-5 min-w-0">
                        <span className="text-[10px] text-gray-500 leading-snug">
                          Aluminum posts, overhead louvers &amp; warm LEDs
                        </span>
                        <div className="flex items-center gap-1 shrink-0">
                          {onPerspectiveChange && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                if (!state.hasExteriorPergolaDeck) {
                                  onChange((prev) => ({ ...prev, hasExteriorPergolaDeck: true }));
                                }
                                onPerspectiveChange('exterior-iso');
                              }}
                              className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-white hover:bg-gray-100 text-gray-700 border border-gray-200 cursor-pointer whitespace-nowrap"
                              title="Focus 3D camera on pergola"
                            >
                              👁️ 3D
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onChange((prev) => ({
                                ...prev,
                                hasExteriorPergolaDeck: !prev.hasExteriorPergolaDeck,
                              }));
                            }}
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full cursor-pointer transition-all whitespace-nowrap ${
                              state.hasExteriorPergolaDeck
                                ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                                : 'bg-gray-100 hover:bg-emerald-50 hover:text-emerald-700 text-gray-700 border border-gray-200'
                            }`}
                          >
                            {state.hasExteriorPergolaDeck ? '✓ Added' : '+ Add'}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })()}
              </div>
            </div>
            )}

            {/* Sub-Filter Tabs */}
            {(() => {
              const isClimateAddon = (a: any) =>
                a.category === 'Climate & Comfort' ||
                a.id.includes('Hvac') ||
                a.id.includes('AirConditioner') ||
                a.name?.toLowerCase().includes('hvac') ||
                a.name?.toLowerCase().includes('air conditioner') ||
                a.name?.toLowerCase().includes('air conditioning');
              const isSolarAddon = (a: any) =>
                a.category === 'Solar & Battery' ||
                a.id.toLowerCase().includes('solar') ||
                a.name?.toLowerCase().includes('solar') ||
                a.name?.toLowerCase().includes('battery');
              const isSatelliteAddon = (a: any) =>
                a.id === 'hasSatelliteInternet' ||
                /satellite|starlink|vsat|dish/i.test(`${a.id || ''} ${a.name || ''}`);
              const isSmartAddon = (a: any) =>
                (a.category === 'Smart Living' ||
                  a.id.includes('Smart') ||
                  a.id === 'hasBioDigester' ||
                  isSatelliteAddon(a)) &&
                !isClimateAddon(a) &&
                !isSolarAddon(a);
              const isLivingAddon = (a: any) => !isClimateAddon(a) && !isSolarAddon(a) && !isSmartAddon(a);

              const handleToggleAddon = (targetAddon: any, nextChecked: boolean) => {
                const targetIsSolar = isSolarAddon(targetAddon);
                onChange((prev) => {
                  const nextState: CustomizationState = {
                    ...prev,
                    [targetAddon.id]: nextChecked,
                  };
                  // When choosing a Solar + Battery tier, replace any other active Solar + Battery tier
                  if (targetIsSolar && nextChecked) {
                    availableAddons.forEach((other: any) => {
                      if (other.id !== targetAddon.id && isSolarAddon(other)) {
                        nextState[other.id] = false;
                      }
                    });
                  }
                  return nextState;
                });
              };

              return (
                <>
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
                    {[
                      { id: 'all', label: 'All Add-ons', count: availableAddons.length },
                      {
                        id: 'living',
                        label: 'Living Pods & Furnishings',
                        count: availableAddons.filter(isLivingAddon).length,
                      },
                      {
                        id: 'climate',
                        label: 'AC & Climate',
                        count: availableAddons.filter(isClimateAddon).length,
                      },
                      {
                        id: 'solar',
                        label: 'Solar & Batteries',
                        count: availableAddons.filter(isSolarAddon).length,
                      },
                      {
                        id: 'smart',
                        label: 'Smart Living & Security',
                        count: availableAddons.filter(isSmartAddon).length,
                      },
                    ].map((tab) => {
                      const isCurrent = addonSubFilter === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setAddonSubFilter(tab.id as any)}
                          className={`px-2.5 py-1 rounded-xl text-[11px] font-semibold whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5 ${
                            isCurrent
                              ? 'bg-gray-900 text-white shadow-xs font-bold'
                              : 'bg-gray-100 hover:bg-gray-200 text-gray-700'
                          }`}
                        >
                          <span>{tab.label}</span>
                          <span className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full ${isCurrent ? 'bg-white/20 text-white' : 'bg-white text-gray-500 border border-gray-200'}`}>
                            {tab.count}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Add-ons Cards Grid */}
                  <div className="grid grid-cols-1 gap-1.5">
                    {availableAddons
                      .filter((addon: any) => {
                        if (addonSubFilter === 'living') return isLivingAddon(addon);
                        if (addonSubFilter === 'climate') return isClimateAddon(addon);
                        if (addonSubFilter === 'solar') return isSolarAddon(addon);
                        if (addonSubFilter === 'smart') return isSmartAddon(addon);
                        return true;
                      })
                      .map((addon: any) => {
                        const isChecked = Boolean(state[addon.id]);
                        const unitPrice = getItemPriceForModel(addon, state.modelId, config.models);
                        const formattedPrice = formatCurrency(unitPrice * markupFactor, config.currency, {
                          showPlus: true,
                          ratesMap: config.exchangeRates,
                        });
                        const unitSpec = getItemUnitSpec(addon, state.modelId);
                        const isHvac = addon.id.includes('Hvac') || addon.name?.toLowerCase().includes('hvac');
                        const isAcUnit = addon.id === 'hasAirConditionerUnit' || addon.name?.toLowerCase().includes('air conditioner');
                        const isSolar = isSolarAddon(addon);
                        const isSatellite = isSatelliteAddon(addon);
                        const resolvedSpecDetail = unitSpec.specDetail || addon.specDetail;
                        const resolvedDescription = unitSpec.description || addon.description;
                        const specParts = resolvedSpecDetail
                          ? resolvedSpecDetail
                              .split(/\s*(?:\+|·|\||;)\s*/)
                              .map((part: string) => part.trim())
                              .filter(Boolean)
                          : [];

                        const badgeLabel = isHvac
                          ? '❄️🔥 Indoor + Exterior Dual System'
                          : isAcUnit && !isHvac
                          ? '❄️ Dedicated Inverter Cooling AC'
                          : isSolar
                          ? '☀️🔋 Solar PV + Battery Storage'
                          : isSatellite
                          ? '🛰️ Starlink Phased-Array + Wi-Fi 6'
                          : addon.category;

                        const shortSubtitle = isHvac
                          ? 'Climate · Dual HVAC'
                          : isAcUnit && !isHvac
                          ? 'Climate · Inverter AC'
                          : isSolar
                          ? 'Solar PV + Battery'
                          : isSatellite
                          ? 'Starlink Rooftop Dish'
                          : addon.category || 'Modular Add-on';

                        const infoHighlights = isSatellite
                          ? [
                              { label: 'Terminal', value: 'Rectangular Phased Array' },
                              { label: 'Roof Mount', value: '4-Legged X-Frame Mast' },
                              { label: 'Connectivity', value: 'Pre-Wired Wi-Fi 6 Hub' },
                            ]
                          : specParts.slice(0, 3).map((part: string, idx: number) => ({
                              label: idx === 0 ? 'Core System' : idx === 1 ? 'Hardware Spec' : 'Integration',
                              value: part,
                            }));

                        return (
                          <div
                            key={addon.id}
                            className={`text-left p-2.5 sm:p-3 rounded-xl border transition-all flex flex-col gap-1.5 cursor-pointer min-w-0 ${
                              isChecked
                                ? 'border-orange-600 bg-orange-50/30 shadow-xs ring-1 ring-orange-500/20'
                                : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50 bg-white'
                            }`}
                            onClick={() => handleToggleAddon(addon, !isChecked)}
                          >
                            {/* Row 1: Checkbox + Complete Name (Uncropped) + Price & Info "i" Button */}
                            <div className="flex items-start justify-between gap-2 min-w-0">
                              <div className="flex items-start gap-2 min-w-0 flex-1">
                                <input
                                  type="checkbox"
                                  checked={isChecked}
                                  onClick={(e) => e.stopPropagation()}
                                  onChange={(e) => {
                                    e.stopPropagation();
                                    handleToggleAddon(addon, e.target.checked);
                                  }}
                                  className="mt-0.5 w-3.5 h-3.5 rounded text-orange-600 focus:ring-orange-400 border-gray-300 accent-orange-600 shrink-0 cursor-pointer"
                                />
                                <span className="text-xs font-bold text-gray-950 leading-snug break-words">
                                  {addon.name}
                                </span>
                              </div>

                              <div className="flex items-center gap-1.5 shrink-0">
                                <span className="text-xs font-bold font-mono text-gray-900 whitespace-nowrap">
                                  {formattedPrice}
                                </span>
                                <AddonInfoButton
                                  title={addon.name}
                                  badge={badgeLabel}
                                  sizeLabel={unitSpec.sizeLabel}
                                  priceLabel={formattedPrice}
                                  description={resolvedDescription}
                                  specDetail={resolvedSpecDetail}
                                  highlights={infoHighlights}
                                  imageUrl={isSatellite ? '/assets/aistudio/image_f9d7ddd3.png' : undefined}
                                  imageAlt={
                                    isSatellite
                                      ? 'Starlink Rectangular Satellite Dish with X-Frame Mount'
                                      : undefined
                                  }
                                  footerHint={
                                    isSolar
                                      ? 'Selecting this tier automatically replaces other solar kits.'
                                      : 'Click card anywhere to add or remove from your build.'
                                  }
                                />
                              </div>
                            </div>

                            {/* Row 2: Complete Size, Category & Technical Spec Summary (Never Cropped) */}
                            <div className="pl-5.5 space-y-1 min-w-0">
                              <div className="flex items-center gap-1 flex-wrap">
                                {unitSpec.sizeLabel && (
                                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-orange-100 text-orange-800 border border-orange-200/80 leading-tight">
                                    {unitSpec.sizeLabel}
                                  </span>
                                )}
                                <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200/80 leading-tight">
                                  {badgeLabel || shortSubtitle}
                                </span>
                              </div>
                              {resolvedSpecDetail && (
                                <p className="text-[10.5px] text-gray-600 leading-snug break-words">
                                  {resolvedSpecDetail}
                                </p>
                              )}
                            </div>

                            {/* Row 3: Action Status Pill | 3D Focus Button */}
                            <div className="flex items-center justify-between gap-2 pl-5.5 pt-1 border-t border-gray-100/80 min-w-0">
                              <span
                                className={`text-[10px] font-bold px-2 py-0.5 rounded-full transition-colors whitespace-nowrap ${
                                  isChecked
                                    ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                                    : 'bg-gray-100 text-gray-600 border border-gray-200'
                                }`}
                              >
                                {isChecked ? (isSatellite ? '✓ Mounted on Roof' : '✓ Added to Home') : '+ Click to Add'}
                              </span>

                              {onPerspectiveChange && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    if (isHvac || isAcUnit) {
                                      onPerspectiveChange('living-lounge');
                                    } else if (isSolar || isSatellite) {
                                      if (!isChecked) {
                                        handleToggleAddon(addon, true);
                                      }
                                      onPerspectiveChange('exterior-iso');
                                    } else if (addon.id === 'hasExteriorPergolaDeck') {
                                      if (!isChecked) {
                                        onChange((prev) => ({ ...prev, hasExteriorPergolaDeck: true }));
                                      }
                                      onPerspectiveChange('exterior-iso');
                                    } else if (addon.id === 'hasPatioDeck') {
                                      if (!isChecked) {
                                        onChange((prev) => ({ ...prev, hasPatioDeck: true }));
                                      }
                                      onPerspectiveChange('exterior-iso');
                                    } else if (addon.id === 'hasLuxuryBathPod') {
                                      onPerspectiveChange('interior-walkthrough');
                                    } else if (addon.id === 'hasKitchenetteModule') {
                                      onPerspectiveChange('living-lounge');
                                    } else if (addon.id === 'hasSmartDoorLock') {
                                      onPerspectiveChange('front-elevation');
                                    } else {
                                      onPerspectiveChange('interior-walkthrough');
                                    }
                                  }}
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-gray-100 hover:bg-gray-200 text-gray-700 text-[10px] font-semibold cursor-pointer transition-colors whitespace-nowrap shrink-0"
                                  title="Focus 3D camera on this modular element"
                                >
                                  <Eye className="w-3 h-3 text-orange-600 shrink-0" />
                                  <span>View in 3D</span>
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                  </div>
                </>
              );
            })()}
          </div>
          )}
        </div>
      </div>
    )}

    {/* Special Model Request Modal (Customer to 10Apples) */}
    <SpecialModelRequestModal
      isOpen={isSpecialRequestModalOpen}
      onClose={() => setIsSpecialRequestModalOpen(false)}
      initialSeries={modelSeriesFilter}
    />
  </div>
);
});
