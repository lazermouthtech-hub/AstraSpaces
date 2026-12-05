/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAppConfig, getActivePublicModelId } from '../context/AppConfigContext';
import { BASE_MODELS } from '../data/models';
import {
  FLOOR_PLAN_OPTIONS,
  WALL_CLADDING_OPTIONS,
  INTERIOR_DOOR_OPTIONS,
  BATHROOM_DOOR_OPTIONS,
  getContainerWindowsExtraCost,
} from '../data/options';
import {
  CustomizationState,
  HomeModelId,
  LightingMode,
  ViewPerspective,
  WallCladdingId,
} from '../types';
import { getItemPriceForModel } from '../utils/pricingCalculator';
import { Header } from '../components/Header';
import { ThreeViewer } from '../components/3d/ThreeViewer';
import { ConfiguratorPanel } from '../components/ConfiguratorPanel';
import { CostBuildupPanel } from '../components/CostBuildupPanel';
import { SpecSheetModal } from '../components/SpecSheetModal';
import { ReserveModal } from '../components/ReserveModal';
import { ConfiguratorAuthModal } from '../components/ConfiguratorAuthModal';
import { useAuth } from '../context/AuthContext';
import {
  getCurrentUser,
  isUserSignedUp,
  AUTH_CHANGE_EVENT,
  UserAccount,
} from '../utils/authManager';
import { getOrders } from '../utils/orderManager';
import { Sliders, DollarSign, Box, ChevronLeft, Sparkles } from 'lucide-react';

const parseBoolParam = (val: string | null): boolean | undefined => {
  if (val === '1' || val === 'true') return true;
  if (val === '0' || val === 'false') return false;
  return undefined;
};


const INITIAL_STATE: CustomizationState = {
  modelId: 'expandable-20ft',
  wallCladding: 'fluoro-white',
  interiorWall: 'bamboo-charcoal-offwhite',
  floorPlan: '2-bed-1-bath',
  bedroomLayout: '2-bedroom',
  glazing: 'broken-bridge-sliding-door',
  windowStyle: 'sliding-window',
  interiorDoor: 'room-solid-flush-oak',
  bathroomDoor: 'bath-wpc-waterproof-white',
  lightingPackage: 'standard-recessed',
  electricalTier: 'standard-100a',
  flooring: 'spc-nordic-oak',
  roofOption: 'standard-parapet',
  cabinetry: 'matte-black',
  hasKitchenetteModule: true,  // Added on starting for 20, 30, 40 footer (user can remove if desired)
  hasLuxuryBathPod: true,      // Added on starting for 20, 30, 40 footer (user can remove if desired)
  hasLuxuryBedSuite: false,    // User adds bed suite by themselves if desired
  hasLivingSofa: false,        // User adds living sofa by themselves if desired
  hasRelaxationChair: false,   // User adds rounded relaxation chair at will
  hasCurtains: false,          // User adds curtains / Venetian blinds at will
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
  hasSmartDoorLock: false,     // Added by user if desired
  hasElectricBlinds: false,
  hasSatelliteInternet: false,
  hasWardrobe: false,
  hasTvConsole: false,
};

export default function Configurator() {
  const { config } = useAppConfig();
  const [searchParams, setSearchParams] = useSearchParams();

  // Ensure viewport starts at the top when navigating from sections lower down on Home
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

const BEDROOM_PARAM_MAP: Record<
  '1' | '2' | '3' | '4',
  {
    floorPlan: CustomizationState['floorPlan'];
    bedroomLayout: CustomizationState['bedroomLayout'];
  }
> = {
  '1': { floorPlan: '1-bed-studio-suite', bedroomLayout: '1-bedroom' },
  '2': { floorPlan: '2-bed-1-bath', bedroomLayout: '2-bedroom' },
  '3': { floorPlan: '3-bed-split-1-bath', bedroomLayout: '3-bedroom' },
  '4': { floorPlan: '4-bed-quad-suite', bedroomLayout: '4-bedroom' },
};

  const prevUrlParamsRef = useRef<{
    model: string | null;
    bedrooms: string | null;
    wall: string | null;
    bath: string | null;
    kitchen: string | null;
    hvac: string | null;
    deck: string | null;
    patio: string | null;
  }>({
    model: null,
    bedrooms: null,
    wall: null,
    bath: null,
    kitchen: null,
    hvac: null,
    deck: null,
    patio: null,
  });

  const [state, setState] = useState<CustomizationState>(() => {
    const params = new URLSearchParams(window.location.search);
    const urlModel = params.get('model');
    const urlBedrooms = params.get('bedrooms');
    const urlWall = params.get('wall');
    const urlBath = params.get('bath');
    const urlKitchen = params.get('kitchen');
    const urlHvac = params.get('hvac');
    const urlDeck = params.get('deck');
    const urlPatio = params.get('patio');

    prevUrlParamsRef.current = {
      model: urlModel,
      bedrooms: urlBedrooms,
      wall: urlWall,
      bath: urlBath,
      kitchen: urlKitchen,
      hvac: urlHvac,
      deck: urlDeck,
      patio: urlPatio,
    };

    const allKnown = [...(config.models || []), ...BASE_MODELS];
    const defaultModel = (getActivePublicModelId(allKnown, config.defaultModelId) as HomeModelId) || 'expandable-20ft';
    const initialModel = (urlModel && allKnown.some(m => m.id === urlModel))
      ? (urlModel as HomeModelId)
      : defaultModel;

    const isInitialContainer = initialModel.includes('shipping-container');
    const allKnownWalls = [...(config.wallOptions || []), ...WALL_CLADDING_OPTIONS];
    const initialWall = (urlWall && allKnownWalls.some((w: any) => w.id === urlWall))
      ? (urlWall as WallCladdingId)
      : isInitialContainer
      ? 'brand-10apples-lime'
      : INITIAL_STATE.wallCladding;

    const parsedBath = parseBoolParam(urlBath);
    const parsedKitchen = parseBoolParam(urlKitchen);
    const parsedHvac = parseBoolParam(urlHvac);
    const parsedDeck = parseBoolParam(urlDeck);
    const parsedPatio = parseBoolParam(urlPatio);

    const bedroomPreset =
      urlBedrooms && urlBedrooms in BEDROOM_PARAM_MAP && initialModel !== 'expandable-10ft' && !isInitialContainer
        ? BEDROOM_PARAM_MAP[urlBedrooms as '1' | '2' | '3' | '4']
        : null;

    const containerPreset =
      isInitialContainer && urlBedrooms === '1'
        ? { floorPlan: 'container-1bed-studio' as const, bedroomLayout: '1-bedroom' as const }
        : isInitialContainer && urlBedrooms === '2'
        ? initialModel === 'shipping-container-40ft'
          ? { floorPlan: 'container-2bed-split' as const, bedroomLayout: '2-bedroom' as const }
          : { floorPlan: 'container-1bed-studio' as const, bedroomLayout: '1-bedroom' as const }
        : null;

    return {
      ...INITIAL_STATE,
      modelId: initialModel,
      wallCladding: initialWall,
      floorPlan:
        initialModel === 'expandable-10ft'
          ? '10ft-1bed'
          : isInitialContainer
          ? (containerPreset?.floorPlan || 'container-base-shell')
          : bedroomPreset
          ? bedroomPreset.floorPlan
          : INITIAL_STATE.floorPlan,
      bedroomLayout:
        initialModel === 'expandable-10ft'
          ? '1-bedroom'
          : isInitialContainer
          ? (containerPreset?.bedroomLayout || 'base-shell')
          : bedroomPreset
          ? bedroomPreset.bedroomLayout
          : INITIAL_STATE.bedroomLayout,
      ...(parsedBath !== undefined
        ? { hasLuxuryBathPod: parsedBath }
        : isInitialContainer && !containerPreset
        ? { hasLuxuryBathPod: true }
        : {}),
      ...(parsedKitchen !== undefined
        ? { hasKitchenetteModule: parsedKitchen }
        : isInitialContainer && !containerPreset
        ? { hasKitchenetteModule: true }
        : bedroomPreset?.floorPlan === '4-bed-quad-suite' && initialModel !== 'expandable-40ft'
        ? { hasKitchenetteModule: false }
        : {}),
      ...(parsedHvac !== undefined ? { hasHvacMiniSplit: parsedHvac } : {}),
      ...(parsedDeck !== undefined ? { hasExteriorPergolaDeck: parsedDeck } : {}),
      ...(parsedPatio !== undefined ? { hasPatioDeck: parsedPatio } : {}),
    };
  });

  // Sync to query param change when URL searchParams changes externally
  useEffect(() => {
    const projectId = searchParams.get('projectId');
    if (projectId) {
      const user = getCurrentUser();
      const saved = user?.savedProjects?.find((p) => p.id === projectId);
      if (saved && saved.state) {
        setState(saved.state);
        return;
      }
    }

    const modelParam = searchParams.get('model');
    const bedroomsParam = searchParams.get('bedrooms');
    const wallParam = searchParams.get('wall');
    const bathParam = searchParams.get('bath');
    const kitchenParam = searchParams.get('kitchen');
    const hvacParam = searchParams.get('hvac');
    const deckParam = searchParams.get('deck');
    const patioParam = searchParams.get('patio');

    const prev = prevUrlParamsRef.current;
    const patch: Partial<CustomizationState> = {};
    const allKnown = [...(config.models || []), ...BASE_MODELS];
    const allKnownWalls = [...(config.wallOptions || []), ...WALL_CLADDING_OPTIONS];

    const effectiveModelId =
      modelParam && allKnown.some((m: any) => m.id === modelParam)
        ? (modelParam as HomeModelId)
        : state.modelId;

    if (modelParam && modelParam !== prev.model && allKnown.some((m: any) => m.id === modelParam)) {
      patch.modelId = modelParam as HomeModelId;
      if (modelParam === 'expandable-10ft') {
        patch.floorPlan = '10ft-1bed';
        patch.bedroomLayout = '1-bedroom';
      } else if (modelParam.includes('shipping-container')) {
        patch.floorPlan = 'container-base-shell';
        patch.bedroomLayout = 'base-shell';
        if (!wallParam) patch.wallCladding = 'brand-10apples-lime';
        if (bathParam === null) patch.hasLuxuryBathPod = true;
        if (kitchenParam === null) patch.hasKitchenetteModule = true;
        patch.hasLuxuryBedSuite = false;
        patch.hasLivingSofa = false;
        patch.hasRelaxationChair = false;
        patch.hasCurtains = false;
        patch.hasWardrobe = false;
        patch.hasTvConsole = false;
      }
    }
    if (
      bedroomsParam &&
      (bedroomsParam !== prev.bedrooms || modelParam !== prev.model) &&
      bedroomsParam in BEDROOM_PARAM_MAP &&
      effectiveModelId !== 'expandable-10ft'
    ) {
      if (effectiveModelId.includes('shipping-container')) {
        if (bedroomsParam === '1') {
          patch.floorPlan = 'container-1bed-studio';
          patch.bedroomLayout = '1-bedroom';
          if (bathParam === null) patch.hasLuxuryBathPod = true;
          if (kitchenParam === null) patch.hasKitchenetteModule = true;
        } else if (bedroomsParam === '2') {
          patch.floorPlan =
            effectiveModelId === 'shipping-container-40ft'
              ? 'container-2bed-split'
              : 'container-1bed-studio';
          patch.bedroomLayout =
            effectiveModelId === 'shipping-container-40ft' ? '2-bedroom' : '1-bedroom';
          if (bathParam === null) patch.hasLuxuryBathPod = true;
          if (kitchenParam === null) patch.hasKitchenetteModule = true;
        }
      } else {
        const preset = BEDROOM_PARAM_MAP[bedroomsParam as '1' | '2' | '3' | '4'];
        patch.floorPlan = preset.floorPlan;
        patch.bedroomLayout = preset.bedroomLayout;
        if (kitchenParam === null) {
          patch.hasKitchenetteModule =
            preset.floorPlan === '4-bed-quad-suite' ? effectiveModelId === 'expandable-40ft' : true;
        }
      }
    }
    if (wallParam && wallParam !== prev.wall && allKnownWalls.some((w: any) => w.id === wallParam)) {
      patch.wallCladding = wallParam as WallCladdingId;
    }
    if (bathParam !== prev.bath) {
      const val = parseBoolParam(bathParam);
      if (val !== undefined) patch.hasLuxuryBathPod = val;
    }
    if (kitchenParam !== prev.kitchen) {
      const val = parseBoolParam(kitchenParam);
      if (val !== undefined) patch.hasKitchenetteModule = val;
    }
    if (hvacParam !== prev.hvac) {
      const val = parseBoolParam(hvacParam);
      if (val !== undefined) patch.hasHvacMiniSplit = val;
    }
    if (deckParam !== prev.deck) {
      const val = parseBoolParam(deckParam);
      if (val !== undefined) patch.hasExteriorPergolaDeck = val;
    }
    if (patioParam !== prev.patio) {
      const val = parseBoolParam(patioParam);
      if (val !== undefined) patch.hasPatioDeck = val;
    }

    prevUrlParamsRef.current = {
      model: modelParam,
      bedrooms: bedroomsParam,
      wall: wallParam,
      bath: bathParam,
      kitchen: kitchenParam,
      hvac: hvacParam,
      deck: deckParam,
      patio: patioParam,
    };

    if (Object.keys(patch).length > 0) {
      setState((current) => ({ ...current, ...patch }));
    }
  }, [searchParams, config.models, config.wallOptions]);

  // Ensure active model is a valid model across all known base models; fallback only if completely unknown
  useEffect(() => {
    const allKnown = [...(config.models || []), ...BASE_MODELS];
    const isKnown = allKnown.some((m: any) => m.id === state.modelId);
    if (!isKnown && allKnown.length > 0) {
      const fallback = (getActivePublicModelId(allKnown, config.defaultModelId) as HomeModelId) || 'expandable-20ft';
      setState((prev) => ({ ...prev, modelId: fallback }));
      setSearchParams((params) => {
        const next = new URLSearchParams(params);
        next.set('model', fallback);
        return next;
      }, { replace: true });
    }
  }, [state.modelId, config.models, config.defaultModelId, setSearchParams]);

  const [lightingMode, setLightingMode] = useState<LightingMode>('daylight');
  const [roofLiftPercent, setRoofLiftPercent] = useState<number>(0);
  const [roofRemoved, setRoofRemoved] = useState<boolean>(false);
  const [cutawayMode, setCutawayMode] = useState<boolean>(config.viewerControls?.defaultCutaway || false);
  const [currentPerspective, setCurrentPerspective] =
    useState<ViewPerspective>('exterior-iso');
  const [activeCategory, setActiveCategory] = useState<string>('Base House');

  // Sync to config changes if dashboard changes them
  useEffect(() => {
    if (config.viewerControls) {
       setCutawayMode(config.viewerControls.defaultCutaway);
    }
  }, [config.viewerControls]);

  // Modals
  const [showSpecSheet, setShowSpecSheet] = useState<boolean>(false);
  const [showReserve, setShowReserve] = useState<boolean>(false);
  const [showAuthModal, setShowAuthModal] = useState<boolean>(false);

  // Optional Turnkey Services (Freight Transport & Site Prep / Foundation)
  const [includeFreight, setIncludeFreight] = useState<boolean>(true);
  const [includeSitePrep, setIncludeSitePrep] = useState<boolean>(true);
  const [selectedPaymentOption, setSelectedPaymentOption] = useState<'full' | 'milestone'>('milestone');

  // Customer Account & 4-Minute Usage Popup Timer
  const { currentUser: authContextUser } = useAuth();
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(() => authContextUser || getCurrentUser());

  const FOUR_MINUTES_MS = 240 * 1000; // 4 minutes
  const TIMER_STORAGE_KEY = '10apples_configurator_usage_start';
  const POPUP_SHOWN_KEY = '10apples_configurator_popup_shown';
  const showAuthModalRef = useRef(showAuthModal);
  showAuthModalRef.current = showAuthModal;

  useEffect(() => {
    if (authContextUser) {
      setCurrentUser(authContextUser);
      setShowAuthModal(false);
    }
  }, [authContextUser]);

  // Listen to auth changes (register, login, logout)
  useEffect(() => {
    const handleAuthChange = (e: Event) => {
      const custom = e as CustomEvent<UserAccount | null>;
      const user = custom.detail !== undefined ? custom.detail : getCurrentUser();
      setCurrentUser(user);
      if (user) {
        setShowAuthModal(false);
      }
    };
    window.addEventListener(AUTH_CHANGE_EVENT, handleAuthChange);
    return () => window.removeEventListener(AUTH_CHANGE_EVENT, handleAuthChange);
  }, []);

  // 4-Minute Usage Timer without per-second Configurator React re-renders
  useEffect(() => {
    if (currentUser || isUserSignedUp()) {
      return;
    }

    let initialStart = Number(sessionStorage.getItem(TIMER_STORAGE_KEY));
    const wasAlreadyShown = sessionStorage.getItem(POPUP_SHOWN_KEY) === 'true';
    if (!initialStart || isNaN(initialStart) || Date.now() - initialStart >= FOUR_MINUTES_MS || wasAlreadyShown) {
      initialStart = Date.now();
      sessionStorage.setItem(TIMER_STORAGE_KEY, initialStart.toString());
      sessionStorage.removeItem(POPUP_SHOWN_KEY);
    }

    let timeoutId = 0;

    const scheduleCheck = () => {
      window.clearTimeout(timeoutId);
      if (isUserSignedUp()) return;

      let storedStart = Number(sessionStorage.getItem(TIMER_STORAGE_KEY));
      if (!storedStart || isNaN(storedStart)) {
        storedStart = Date.now();
        sessionStorage.setItem(TIMER_STORAGE_KEY, storedStart.toString());
      }

      let elapsed = Date.now() - storedStart;
      const alreadyShown = sessionStorage.getItem(POPUP_SHOWN_KEY) === 'true';

      if (elapsed >= FOUR_MINUTES_MS && alreadyShown && !showAuthModalRef.current) {
        const snoozeStart = Date.now() - (FOUR_MINUTES_MS - 120 * 1000);
        sessionStorage.setItem(TIMER_STORAGE_KEY, snoozeStart.toString());
        sessionStorage.removeItem(POPUP_SHOWN_KEY);
        elapsed = FOUR_MINUTES_MS - 120 * 1000;
      }

      if (elapsed >= FOUR_MINUTES_MS && !alreadyShown) {
        sessionStorage.setItem(POPUP_SHOWN_KEY, 'true');
        setShowAuthModal(true);
        return;
      }

      const waitMs = Math.max(500, FOUR_MINUTES_MS - elapsed + 50);
      timeoutId = window.setTimeout(scheduleCheck, waitMs);
    };

    scheduleCheck();

    const handleResume = () => {
      if (document.visibilityState === 'visible') {
        scheduleCheck();
      }
    };
    window.addEventListener('visibilitychange', handleResume);
    window.addEventListener('focus', scheduleCheck);

    return () => {
      window.clearTimeout(timeoutId);
      window.removeEventListener('visibilitychange', handleResume);
      window.removeEventListener('focus', scheduleCheck);
    };
  }, [currentUser, showAuthModal]);

  const handleCloseAuthModal = useCallback(() => {
    setShowAuthModal(false);
    // If user temporarily postpones, snooze for 2 minutes
    const twoMinutesLaterStart = Date.now() - (FOUR_MINUTES_MS - 120 * 1000);
    sessionStorage.setItem(TIMER_STORAGE_KEY, twoMinutesLaterStart.toString());
    sessionStorage.removeItem(POPUP_SHOWN_KEY);
  }, []);

  const handleAuthSuccess = useCallback((user: UserAccount) => {
    setCurrentUser(user);
    sessionStorage.setItem(POPUP_SHOWN_KEY, 'true');
    setShowAuthModal(false);
  }, []);

  // Desktop Toggle for Right Column Investment Breakdown Panel
  const [showInvestmentBreakdown, setShowInvestmentBreakdown] = useState<boolean>(true);

  // Left Column Menu Revealed (Window Open) vs Collapsed (Slim Vertical Icon Rail)
  const [isMenuRevealed, setIsMenuRevealed] = useState<boolean>(true);

  // Configuration Workspace Mode: false = Basic Tools (Default), true = Advanced Tools (Pro)
  const [isAdvancedMode, setIsAdvancedMode] = useState<boolean>(false);

  // Track reservation status
  const [isProjectReservedState, setIsProjectReservedState] = useState<boolean>(false);

  const isProjectReserved = useMemo(() => {
    if (isProjectReservedState) return true;
    const projectId = searchParams.get('projectId');
    const orderId = searchParams.get('orderId');
    if (orderId) return true;

    // Check session storage
    if (sessionStorage.getItem(`reserved_${state.modelId}`) === 'true') return true;
    if (projectId && sessionStorage.getItem(`reserved_${projectId}`) === 'true') return true;

    // Check saved projects
    if (projectId && currentUser?.savedProjects) {
      const saved = currentUser.savedProjects.find((p) => p.id === projectId);
      if (saved?.orderId) return true;
    }

    // Check customer orders
    const allOrders = getOrders();
    const userEmail = currentUser?.email?.toLowerCase();
    if (userEmail) {
      const match = allOrders.some(
        (o) =>
          o.customer.email.toLowerCase() === userEmail &&
          (o.customization.modelId === state.modelId || (projectId && (o as any).projectId === projectId))
      );
      if (match) return true;
    }

    return false;
  }, [isProjectReservedState, searchParams, currentUser, state.modelId]);

  // Mobile Active Tab: 'viewer' | 'customize' | 'cost'
  const [mobileTab, setMobileTab] = useState<'viewer' | 'customize' | 'cost'>('viewer');

  // Calculate live total price
  const totalPrice = useMemo(() => {
    const currentModel =
      config.models?.find((m: any) => m.id === state.modelId) ||
      BASE_MODELS.find((m: any) => m.id === state.modelId) ||
      config.models?.[0] ||
      BASE_MODELS[0];
    const wallOpt =
      config.wallOptions.find((o: any) => o.id === state.wallCladding) ||
      config.wallOptions[0];
    const intWallOpt =
      (config.interiorWallOptions || []).find((o: any) => o.id === state.interiorWall) ||
      (config.interiorWallOptions || [])[0];
    const glassOpt =
      config.glazingOptions.find((o: any) => o.id === state.glazing) ||
      config.glazingOptions[0];
    const windowOpt = state.windowStyle
      ? config.glazingOptions.find((o: any) => o.id === state.windowStyle)
      : null;
    const intDoorList =
      config.interiorDoorOptions && config.interiorDoorOptions.length > 0
        ? config.interiorDoorOptions
        : INTERIOR_DOOR_OPTIONS;
    const intDoorOpt =
      intDoorList.find((o: any) => o.id === state.interiorDoor) || intDoorList[0];
    const bathDoorList =
      config.bathroomDoorOptions && config.bathroomDoorOptions.length > 0
        ? config.bathroomDoorOptions
        : BATHROOM_DOOR_OPTIONS;
    const bathDoorOpt =
      bathDoorList.find((o: any) => o.id === state.bathroomDoor) || bathDoorList[0];
    const lightOpt =
      config.lightingOptions.find((o: any) => o.id === state.lightingPackage) ||
      config.lightingOptions[0];
    const elecOpt =
      config.electricalOptions.find((o: any) => o.id === state.electricalTier) ||
      config.electricalOptions[0];
    const floorOpt =
      config.flooringOptions.find((o: any) => o.id === state.flooring) ||
      config.flooringOptions[0];
    const roofOpt =
      config.roofOptions.find((o: any) => o.id === state.roofOption) || config.roofOptions[0];
    const cabOpt =
      config.cabinetryOptions.find((o: any) => o.id === state.cabinetry) || config.cabinetryOptions[0];

    const activeAddons = (config.addons || []).filter(
      (addon: any) => state[addon.id] && addon.isAvailable !== false && addon.isActive !== false
    );

    const isFloorPlanEligible =
      state.modelId === 'expandable-20ft' ||
      state.modelId === 'expandable-30ft' ||
      state.modelId === 'expandable-40ft' ||
      state.modelId.includes('expandable') ||
      state.modelId.includes('shipping-container') ||
      currentModel?.series === 'expandable' ||
      currentModel?.series === 'shipping-container';
    const floorPlanList =
      config.floorPlanOptions && config.floorPlanOptions.length > 0
        ? config.floorPlanOptions
        : FLOOR_PLAN_OPTIONS;
    const floorPlanOpt = isFloorPlanEligible && state.floorPlan
      ? floorPlanList.find((f: any) => f.id === state.floorPlan)
      : null;
    const floorPlanPrice = floorPlanOpt ? getItemPriceForModel(floorPlanOpt, state.modelId, config.models) : 0;

    const upgradesTotal =
      getItemPriceForModel(wallOpt, state.modelId, config.models) +
      getItemPriceForModel(intWallOpt, state.modelId, config.models) +
      floorPlanPrice +
      getItemPriceForModel(glassOpt, state.modelId, config.models) +
      (windowOpt && windowOpt.id !== glassOpt?.id
        ? getItemPriceForModel(windowOpt, state.modelId, config.models)
        : 0) +
      getContainerWindowsExtraCost(state) +
      getItemPriceForModel(intDoorOpt, state.modelId, config.models) +
      getItemPriceForModel(bathDoorOpt, state.modelId, config.models) +
      getItemPriceForModel(lightOpt, state.modelId, config.models) +
      getItemPriceForModel(elecOpt, state.modelId, config.models) +
      getItemPriceForModel(floorOpt, state.modelId, config.models) +
      getItemPriceForModel(roofOpt, state.modelId, config.models) +
      getItemPriceForModel(cabOpt, state.modelId, config.models) +
      activeAddons.reduce((acc: number, a: any) => acc + getItemPriceForModel(a, state.modelId, config.models), 0);

    const baseCost = currentModel.basePrice + upgradesTotal;
    const markupFactor = 1 + (config.markup / 100);
    return baseCost * markupFactor;
  }, [state, config]);

  const handleSelectModel = useCallback((id: HomeModelId) => {
    setState((prev) => {
      const targetIsContainer = id.includes('shipping-container');
      const prevIsContainer = prev.modelId.includes('shipping-container');

      if (targetIsContainer) {
        if (prevIsContainer) {
          const clamp20ftPlan =
            id === 'shipping-container-20ft' && prev.floorPlan === 'container-2bed-split';
          return {
            ...prev,
            modelId: id,
            ...(clamp20ftPlan
              ? { floorPlan: 'container-1bed-studio', bedroomLayout: '1-bedroom' as const }
              : {}),
          };
        }
        return {
          ...prev,
          modelId: id,
          floorPlan: 'container-base-shell',
          bedroomLayout: 'base-shell',
          wallCladding:
            prev.wallCladding === 'fluoro-white' || prev.wallCladding === 'angel-white'
              ? 'brand-10apples-lime'
              : prev.wallCladding,
          hasLuxuryBathPod: true,
          hasKitchenetteModule: true,
          hasLuxuryBedSuite: false,
          hasLivingSofa: false,
          hasRelaxationChair: false,
          hasCurtains: false,
          hasWardrobe: false,
          hasTvConsole: false,
        };
      }

      if (id === 'expandable-10ft') {
        return {
          ...prev,
          modelId: id,
          floorPlan: '10ft-1bed',
          bedroomLayout: '1-bedroom',
          wallCladding:
            prevIsContainer &&
            (prev.wallCladding === 'corten-oxide' || prev.wallCladding === 'brand-10apples-lime')
              ? 'fluoro-white'
              : prev.wallCladding,
          ...(prevIsContainer && prev.floorPlan === 'container-base-shell'
            ? { hasLuxuryBathPod: true, hasKitchenetteModule: true }
            : {}),
        };
      }

      if (prev.floorPlan === '10ft-1bed' || prevIsContainer || String(prev.floorPlan).startsWith('container-')) {
        return {
          ...prev,
          modelId: id,
          floorPlan: '2-bed-1-bath',
          bedroomLayout: '2-bedroom',
          wallCladding:
            prevIsContainer &&
            (prev.wallCladding === 'corten-oxide' || prev.wallCladding === 'brand-10apples-lime')
              ? 'fluoro-white'
              : prev.wallCladding,
          ...(prevIsContainer && prev.floorPlan === 'container-base-shell'
            ? { hasLuxuryBathPod: true, hasKitchenetteModule: true }
            : {}),
        };
      }
      return { ...prev, modelId: id };
    });
    if (activeCategory !== 'Floor plan' && activeCategory !== 'Floor Plan') {
      setCutawayMode(false);
      setRoofRemoved(false);
      setRoofLiftPercent(0);
    }
    setSearchParams((prevParams) => {
      const next = new URLSearchParams(prevParams);
      next.set('model', id);
      return next;
    }, { replace: true });
  }, [setSearchParams, activeCategory]);

  const handleCustomizationChange = useCallback((
    updater: ((prev: CustomizationState) => CustomizationState) | Partial<CustomizationState>
  ) => {
    setState((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : { ...prev, ...updater };
      if (next.modelId !== prev.modelId) {
        setTimeout(() => {
          setSearchParams((prevParams) => {
            const params = new URLSearchParams(prevParams);
            params.set('model', next.modelId);
            return params;
          }, { replace: true });
        }, 0);
      }
      return next;
    });
  }, [setSearchParams]);

  const handleReset = useCallback(() => {
    setState(INITIAL_STATE);
    setSearchParams({ model: INITIAL_STATE.modelId }, { replace: true });
    setRoofLiftPercent(0);
    setCutawayMode(false);
    setCurrentPerspective('exterior-iso');
    setLightingMode('daylight');
  }, [setSearchParams]);

  const handleSelectCategoryFromPanel = useCallback((categoryId: string) => {
    setActiveCategory(categoryId);
    // If the category is an interior feature, automatically switch to appropriate view
    if (categoryId === 'Floor plan' || categoryId === 'Floor Plan') {
      setCurrentPerspective('top-down-floorplan');
      setCutawayMode(true);
      setRoofLiftPercent(0);
      setRoofRemoved(true);
    } else if (categoryId === 'Flooring') {
      setCurrentPerspective('floor-inspection');
      setRoofLiftPercent(75);
      setCutawayMode(false);
      setRoofRemoved(true);
    } else if (['Cabinetry', 'Interior Modules', 'Add-ons', 'Smart Living'].includes(categoryId)) {
      setCurrentPerspective('interior-walkthrough');
      setCutawayMode(true);
    } else if (categoryId === 'Glazing & Windows' || categoryId === 'Doors & Windows') {
      setCurrentPerspective('front-elevation');
      setCutawayMode(false);
      setRoofRemoved(false);
      setRoofLiftPercent(0);
    } else {
      setCutawayMode(false);
      setRoofRemoved(false);
      setRoofLiftPercent(0);
    }
  }, []);

  const handleSelectCategoryFromCostPanel = useCallback((categoryId: string) => {
    const target = (categoryId === 'Doors & Windows' || categoryId === 'Glazing & Windows')
      ? 'Glazing & Windows'
      : categoryId;
    handleSelectCategoryFromPanel(target);
    setIsMenuRevealed(true);
    if (window.innerWidth < 1024) {
      setMobileTab('customize');
    }
  }, [handleSelectCategoryFromPanel]);

  const handleSelectCategoryFromViewer = (categoryId: string) => {
    setActiveCategory(categoryId);
    setIsMenuRevealed(true);
    // If on mobile, switch to customize tab
    if (window.innerWidth < 1024) {
      setMobileTab('customize');
    }
  };

  const handleToggleRoofRemoved = useCallback(() => setRoofRemoved((prev) => !prev), []);
  const handleToggleCutaway = useCallback(
    (explicit?: boolean) =>
      setCutawayMode((prev) => (typeof explicit === 'boolean' ? explicit : !prev)),
    []
  );
  const handleToggleAdvancedMode = useCallback(() => setIsAdvancedMode((prev) => !prev), []);
  const handleSelectCategoryFromViewerStable = useCallback((categoryId: string) => {
    setActiveCategory(categoryId);
    setIsMenuRevealed(true);
    if (window.innerWidth < 1024) {
      setMobileTab('customize');
    }
  }, []);

  const handleOpenSpecSheet = useCallback(() => {
    if (!currentUser) {
      setShowAuthModal(true);
      return;
    }
    setShowSpecSheet(true);
  }, [currentUser]);
  const handleToggleInvestmentBreakdown = useCallback(() => {
    setShowInvestmentBreakdown((prev) => !prev);
  }, []);
  const handleCollapseInvestmentBreakdown = useCallback(() => {
    setShowInvestmentBreakdown(false);
  }, []);
  const handleOpenAuthModal = useCallback(() => setShowAuthModal(true), []);
  const handleToggleMenuRevealed = useCallback((revealed: boolean) => {
    setIsMenuRevealed(revealed);
    if (!revealed && typeof window !== 'undefined' && window.innerWidth < 1024) {
      setMobileTab('viewer');
    }
  }, []);
  const handleOpenReserve = useCallback((plan?: 'full' | 'milestone') => {
    if (plan) setSelectedPaymentOption(plan);
    setShowReserve(true);
  }, []);

  return (
    <div className="flex flex-col h-dvh w-screen overflow-hidden bg-[#F4F4F7] font-sans select-none">
      {/* 10Apples Top Brand Navigation Bar */}
      <Header
        selectedModelId={state.modelId}
        onSelectModel={handleSelectModel}
        onOpenSpecSheet={handleOpenSpecSheet}
        onReset={handleReset}
        totalPrice={totalPrice}
        showInvestmentBreakdown={showInvestmentBreakdown}
        onToggleInvestmentBreakdown={handleToggleInvestmentBreakdown}
        currentUser={currentUser}
        onOpenAuthModal={handleOpenAuthModal}
      />

      {/* Main Workspace Layout - Bento Grid with Configuration Space Mode Bar */}
      <main className="flex-1 p-1 sm:p-3 lg:p-4 landscape:p-1 flex flex-col gap-1 sm:gap-2.5 landscape:gap-1 overflow-hidden relative">
        {/* Workspace Configuration Bar: Basic Tools (Default) vs Advanced Tools */}
        <div className="bg-white rounded-xl sm:rounded-2xl border border-gray-200/90 px-2 sm:px-4 landscape:px-2.5 py-1 sm:py-2 landscape:py-0.5 flex items-center justify-between gap-1.5 sm:gap-2 shadow-2xs shrink-0 z-20">
          <div className="flex items-center gap-1.5 sm:gap-3 min-w-0">
            <span className={`w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full shrink-0 ${isAdvancedMode ? 'bg-orange-600' : 'bg-emerald-500'}`} />
            <span className="text-[11px] sm:text-xs font-black text-gray-950 uppercase tracking-wider truncate">
              {isAdvancedMode ? 'Advanced Mode' : 'Workspace'}
            </span>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded-md font-bold bg-gray-100 text-gray-700 hidden sm:inline whitespace-nowrap">
              {isAdvancedMode ? 'All Platform Tools Unlocked' : 'Default View (Clean & Streamlined)'}
            </span>
            <span className="text-gray-300 hidden lg:inline">·</span>
            <p className="text-xs text-gray-600 truncate hidden lg:block">
              {isAdvancedMode
                ? 'Full access to all 8 architectural suites, 3D cutaways, continuous roof lift slider, 24 SPC swatches, and smart IoT systems.'
                : 'Clean, distraction-free space for rapid home customization. Use "Advanced Tools" anytime for full architectural engineering access.'}
            </p>
          </div>

          {/* Mode Switcher Segmented Control */}
          <div className="flex items-center gap-1 shrink-0 ml-auto">
            <div className="inline-flex p-0.5 sm:p-1 bg-gray-100 rounded-lg sm:rounded-xl border border-gray-200 shadow-2xs">
              <button
                type="button"
                onClick={() => setIsAdvancedMode(false)}
                className={`px-2 sm:px-3 py-0.5 sm:py-1.5 text-[10px] sm:text-xs font-bold rounded-md sm:rounded-lg transition-all flex items-center gap-1 sm:gap-1.5 cursor-pointer whitespace-nowrap ${
                  !isAdvancedMode
                    ? 'bg-white text-gray-900 shadow-xs ring-1 ring-black/5 font-black'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
                title="Default: Clean, uncluttered basic tools"
              >
                <Sparkles className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-orange-500" />
                <span className="hidden sm:inline">Basic Tools</span>
                <span className="sm:hidden">Basic</span>
                <span className="text-[9px] px-1 sm:px-1.5 py-0.2 rounded font-mono bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold hidden sm:inline">
                  Default
                </span>
              </button>

              <button
                type="button"
                onClick={() => setIsAdvancedMode(true)}
                className={`px-2 sm:px-3 py-0.5 sm:py-1.5 text-[10px] sm:text-xs font-bold rounded-md sm:rounded-lg transition-all flex items-center gap-1 sm:gap-1.5 cursor-pointer whitespace-nowrap ${
                  isAdvancedMode
                    ? 'bg-black text-white shadow-xs font-black'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
                title="Unlock all platform tools: 8 catalog perspectives, cutaway slicing, continuous roof elevation, SPC swatches & telemetry"
              >
                <Sliders className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-orange-400" />
                <span className="hidden sm:inline">Advanced Tools</span>
                <span className="sm:hidden">Pro</span>
                <span className={`text-[9px] px-1 sm:px-1.5 py-0.2 rounded font-mono font-bold hidden sm:inline ${
                  isAdvancedMode ? 'bg-orange-600 text-white' : 'bg-orange-100 text-orange-800'
                }`}>
                  Pro
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Bento Columns Container */}
        <div className="flex-1 flex flex-col lg:flex-row gap-1.5 sm:gap-3 lg:gap-4 overflow-hidden min-h-0 relative">
          {/* Left Column: Visual Customization Flow */}
          <div
            className={`transition-all duration-300 ease-in-out bg-white rounded-2xl sm:rounded-3xl border border-gray-200/90 shadow-xs overflow-hidden h-full ${
              mobileTab === 'customize' ? 'flex flex-col z-20 w-full' : 'hidden lg:flex flex-col'
            } ${
              isMenuRevealed
                ? 'lg:w-[320px] xl:w-[360px] 2xl:w-[390px] shrink-0'
                : 'lg:w-13 sm:lg:w-14 shrink-0'
            }`}
          >
            <ConfiguratorPanel
              state={state}
              onChange={handleCustomizationChange}
              onSelectModel={handleSelectModel}
              activeCategory={activeCategory}
              onSelectCategory={handleSelectCategoryFromPanel}
              onPerspectiveChange={setCurrentPerspective}
              onCutawayToggle={handleToggleCutaway}
              onRoofLiftChange={setRoofLiftPercent}
              cutawayMode={cutawayMode}
              isAdvancedMode={isAdvancedMode}
              onToggleAdvancedMode={handleToggleAdvancedMode}
              isMenuRevealed={isMenuRevealed}
              onToggleMenuRevealed={handleToggleMenuRevealed}
            />
          </div>

          {/* Center: High-Performance Interactive 3D Architectural Viewer */}
          <div
            className={`flex-1 min-w-0 bg-white rounded-2xl sm:rounded-3xl border border-gray-200/90 shadow-xs overflow-hidden h-full relative transition-all duration-300 ease-in-out ${
              mobileTab === 'viewer' ? 'block' : 'hidden lg:block'
            }`}
          >
            <ThreeViewer
              state={state}
              onStateChange={handleCustomizationChange}
              lightingMode={lightingMode}
              onLightingModeChange={setLightingMode}
              onSelectCategory={handleSelectCategoryFromViewerStable}
              roofLiftPercent={roofLiftPercent}
              onRoofLiftChange={setRoofLiftPercent}
              roofRemoved={roofRemoved}
              onRoofRemovedToggle={handleToggleRoofRemoved}
              cutawayMode={cutawayMode}
              onCutawayModeToggle={handleToggleCutaway}
              currentPerspective={currentPerspective}
              onPerspectiveChange={setCurrentPerspective}
              config={config}
              isAdvancedMode={isAdvancedMode}
              onToggleAdvancedMode={handleToggleAdvancedMode}
            />

            {/* Floating Reveal Button for Investment Breakdown when hidden on Desktop */}
            {!showInvestmentBreakdown && (
              <button
                type="button"
                onClick={() => setShowInvestmentBreakdown(true)}
                className="hidden lg:flex items-center gap-2 absolute top-20 right-4 z-30 px-3.5 py-2.5 rounded-2xl bg-white hover:bg-gray-50 text-gray-900 border border-gray-200/90 shadow-md hover:shadow-lg transition-all text-xs font-bold active:scale-95 cursor-pointer group"
                title="Reveal Investment Breakdown"
              >
                <div className="w-2 h-2 rounded-full bg-orange-600" />
                <span>Investment Breakdown</span>
                <ChevronLeft className="w-4 h-4 text-gray-400 group-hover:text-gray-900 transition-transform group-hover:-translate-x-0.5" />
              </button>
            )}
          </div>

          {/* Right Column: Persistent Dynamic Cost Buildup Panel */}
          <div
            className={`transition-all duration-300 ease-in-out bg-white rounded-2xl sm:rounded-3xl border border-gray-200/90 shadow-xs overflow-hidden h-full ${
              showInvestmentBreakdown
                ? 'lg:w-[280px] xl:w-[320px] 2xl:w-[350px] shrink-0'
                : 'hidden'
            } ${
              mobileTab === 'cost' ? 'flex flex-col z-20 !flex w-full' : (showInvestmentBreakdown ? 'hidden lg:flex flex-col' : 'hidden')
            }`}
          >
            <CostBuildupPanel
              state={state}
              onStateChange={setState}
              onOpenReserve={handleOpenReserve}
              onOpenSpecSheet={handleOpenSpecSheet}
              onToggleCollapse={handleCollapseInvestmentBreakdown}
              isReserved={isProjectReserved}
              onSelectCategory={handleSelectCategoryFromCostPanel}
              includeFreight={includeFreight}
              setIncludeFreight={setIncludeFreight}
              includeSitePrep={includeSitePrep}
              setIncludeSitePrep={setIncludeSitePrep}
            />
          </div>
        </div>
      </main>

      {/* Mobile Bottom Navigation Bar */}
      <div className="lg:hidden bg-white border-t border-gray-200 flex items-center justify-around p-2 landscape:p-1 landscape:py-0.5 shrink-0 z-30 shadow-xs">
        <button
          onClick={() => setMobileTab('viewer')}
          className={`flex-1 py-2 px-2 landscape:py-1 landscape:flex-row landscape:justify-center rounded-2xl flex flex-col items-center gap-1 landscape:gap-1.5 text-[11px] landscape:text-[10px] font-bold transition-all cursor-pointer ${
            mobileTab === 'viewer'
              ? 'bg-orange-600 text-white shadow-xs'
              : 'text-gray-500 hover:text-gray-900'
          }`}
        >
          <Box className="w-4 h-4 landscape:w-3.5 landscape:h-3.5" />
          <span>3D View</span>
        </button>

        <button
          onClick={() => {
            setMobileTab('customize');
            setIsMenuRevealed(true);
          }}
          className={`flex-1 py-2 px-2 landscape:py-1 landscape:flex-row landscape:justify-center rounded-2xl flex flex-col items-center gap-1 landscape:gap-1.5 text-[11px] landscape:text-[10px] font-bold transition-all cursor-pointer ${
            mobileTab === 'customize'
              ? 'bg-orange-600 text-white shadow-xs'
              : 'text-gray-500 hover:text-gray-900'
          }`}
        >
          <Sliders className="w-4 h-4 landscape:w-3.5 landscape:h-3.5" />
          <span>Customize</span>
        </button>

        <button
          onClick={() => setMobileTab('cost')}
          className={`flex-1 py-2 px-2 landscape:py-1 landscape:flex-row landscape:justify-center rounded-2xl flex flex-col items-center gap-1 landscape:gap-1.5 text-[11px] landscape:text-[10px] font-bold transition-all cursor-pointer ${
            mobileTab === 'cost'
              ? 'bg-orange-600 text-white shadow-xs'
              : 'text-gray-500 hover:text-gray-900'
          }`}
        >
          <DollarSign className="w-4 h-4 landscape:w-3.5 landscape:h-3.5" />
          <span>Cost Buildup</span>
        </button>
      </div>

      {/* Technical Spec Sheet Modal (Logged-in users only) */}
      {showSpecSheet && currentUser && (
        <SpecSheetModal
          state={state}
          onClose={() => setShowSpecSheet(false)}
          totalPrice={totalPrice}
        />
      )}

      {/* Reserve Production Slot Modal */}
      {showReserve && (
        <ReserveModal
          state={state}
          totalPrice={totalPrice}
          includeFreight={includeFreight}
          setIncludeFreight={setIncludeFreight}
          includeSitePrep={includeSitePrep}
          setIncludeSitePrep={setIncludeSitePrep}
          initialPaymentOption={selectedPaymentOption}
          onClose={() => setShowReserve(false)}
          onSuccess={(orderId) => {
            setIsProjectReservedState(true);
            sessionStorage.setItem(`reserved_${state.modelId}`, 'true');
            const projectId = searchParams.get('projectId');
            if (projectId) {
              sessionStorage.setItem(`reserved_${projectId}`, 'true');
            }
          }}
        />
      )}

      {/* 4-Minute Inactivity / Auto-Save Registration & Login Popup */}
      <ConfiguratorAuthModal
        isOpen={showAuthModal}
        onClose={handleCloseAuthModal}
        state={state}
        totalPrice={totalPrice}
        onSuccess={handleAuthSuccess}
      />
    </div>
  );
}
