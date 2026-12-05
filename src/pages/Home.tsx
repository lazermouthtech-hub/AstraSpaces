import React, { useState, useMemo, useEffect, useRef, useCallback, startTransition } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAppConfig, getActivePublicModelId } from '../context/AppConfigContext';
import { useAuth } from '../context/AuthContext';
import { BASE_MODELS } from '../data/models';
import { FLOOR_PLAN_OPTIONS } from '../data/options';
import { getItemPriceForModel } from '../utils/pricingCalculator';
import {
  formatCurrency,
  TWO_CURRENCIES,
  normalizeCurrency,
  getCurrencySymbol,
  getExchangeRate,
} from '../utils/currency';
import { syncOrdersCurrency } from '../utils/orderManager';
import { SpecSheetModal } from '../components/SpecSheetModal';
import { ContactInquiryModal } from '../components/ContactInquiryModal';
import { HeroWebGLShowcase } from '../components/3d/HeroWebGLShowcase';
import {
  HouseElementExplorerWebGL,
  HouseElementId,
} from '../components/3d/HouseElementExplorerWebGL';
import {
  FoldingShowcaseWebGL,
  FOLDABLE_SPECS,
} from '../components/3d/FoldingShowcaseWebGL';
import {
  getCachedModelSnapshot,
  getModelSnapshotKey,
  requestModelSnapshot,
} from '../utils/modelSnapshotRenderer';
import { CustomizationState, HomeModelId } from '../types';
import {
  ArrowRight,
  ArrowDown,
  Box,
  Layers,
  Sparkles,
  Shield,
  Zap,
  CheckCircle2,
  Clock,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  FileText,
  Sliders,
  Maximize2,
  Lock,
  Sun,
  Sunset,
  Moon,
  Compass,
  LogIn,
  Hammer,
  Truck,
  RotateCcw,
  Check,
  Building,
  Info
} from 'lucide-react';

const HOME_CHAPTERS = [
  { id: 'hero-stage', num: '01', label: '3D Showcase' },
  { id: 'models', num: '02', label: 'Models' },
  { id: 'features', num: '03', label: '3D Studio' },
  { id: 'engineering', num: '04', label: 'House Elements' },
  { id: 'how-it-works', num: '05', label: 'Process' },
  { id: 'estimator', num: '06', label: 'Estimator' },
  { id: 'folding-kinematics', num: '07', label: 'Folding 3D' },
  { id: 'faq', num: '08', label: 'FAQ' },
] as const;

const DEFAULT_SPEC_STATE: CustomizationState = {
  modelId: 'expandable-20ft',
  wallCladding: 'fluoro-white',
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
};

const MULTI_BEDROOM_EXPANDABLE_IDS = new Set([
  'expandable-20ft',
  'expandable-30ft',
  'expandable-40ft',
]);

const BEDROOM_TO_FLOOR_PLAN: Record<
  1 | 2 | 3 | 4,
  { floorPlan: CustomizationState['floorPlan']; bedroomLayout: CustomizationState['bedroomLayout'] }
> = {
  1: { floorPlan: '1-bed-studio-suite', bedroomLayout: '1-bedroom' },
  2: { floorPlan: '2-bed-1-bath', bedroomLayout: '2-bedroom' },
  3: { floorPlan: '3-bed-split-1-bath', bedroomLayout: '3-bedroom' },
  4: { floorPlan: '4-bed-quad-suite', bedroomLayout: '4-bedroom' },
};

export default function Home() {
  const navigate = useNavigate();
  const { config, updateConfig, setCurrency } = useAppConfig();
  const { currentUser } = useAuth();

  // Spec Sheet Modal from Homepage
  const [specModalModelId, setSpecModalModelId] = useState<HomeModelId | null>(null);
  const [showContactModal, setShowContactModal] = useState(false);

  // Turnkey Estimator Widget State on Homepage
  const [estimatorModelId, setEstimatorModelId] = useState<HomeModelId>(() => 
    (getActivePublicModelId(config.models, config.defaultModelId) as HomeModelId)
  );
  const [estimatorWall, setEstimatorWall] = useState<string>('fluoro-white');
  const [estimatorBath, setEstimatorBath] = useState<boolean>(true);
  const [estimatorKitchen, setEstimatorKitchen] = useState<boolean>(true);
  const [estimatorHvac, setEstimatorHvac] = useState<boolean>(true);
  const [estimatorPatio, setEstimatorPatio] = useState<boolean>(false);
  const [estimatorDeck, setEstimatorDeck] = useState<boolean>(false);

  // Model series filter on homepage
  const [homeModelFilter, setHomeModelFilter] = useState<'all' | 'expandable' | 'apple-cabin' | 'space-capsule' | 'folding' | 'shipping-container'>('all');

  // Selected bedroom layout (1, 2, 3, or 4 bedrooms) for customizable 20FT / 30FT / 40FT expandable houses
  const [selectedBedroomsByModel, setSelectedBedroomsByModel] = useState<Record<string, 1 | 2 | 3 | 4>>({
    'expandable-20ft': 2,
    'expandable-30ft': 3,
    'expandable-40ft': 4,
  });

  // Exact 3D canvas studio snapshots keyed by model id & dimensions
  const [modelSnapshots, setModelSnapshots] = useState<Record<string, string>>({});
  const [failedSnapshots, setFailedSnapshots] = useState<Record<string, boolean>>({});

  // FAQ Accordion State
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);

  // Interactive House Element & Smooth Chapter Transition State
  const [activeChapterId, setActiveChapterId] = useState<string>('hero-stage');
  const [activeHouseElementId, setActiveHouseElementId] =
    useState<HouseElementId>('steel-chassis');
  const [explorerModelId, setExplorerModelId] =
    useState<HomeModelId>('expandable-20ft');

  const scrollToSection = useCallback(
    (
      sectionId: string,
      context?: { modelId?: HomeModelId; elementId?: string }
    ) => {
      if (context?.modelId) {
        setExplorerModelId(context.modelId);
        setEstimatorModelId(context.modelId);
      }
      if (
        context?.elementId &&
        ['steel-chassis', 'thermal-envelope', 'interior-core', 'solar-roof'].includes(
          context.elementId
        )
      ) {
        setActiveHouseElementId(context.elementId as HouseElementId);
      }

      const target = document.getElementById(sectionId);
      if (target) {
        const headerOffset = 72;
        const y =
          target.getBoundingClientRect().top + window.scrollY - headerOffset;
        window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
        setActiveChapterId(sectionId);
      }
    },
    []
  );

  // Track active section smoothly via IntersectionObserver
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting && entry.target.id) {
            setActiveChapterId(entry.target.id);
          }
        });
      },
      {
        rootMargin: '-28% 0px -52% 0px',
        threshold: 0.05,
      }
    );

    HOME_CHAPTERS.forEach((ch) => {
      const el = document.getElementById(ch.id);
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, []);

  // Public available models
  const publicModels = useMemo(() => {
    const list = config.models && config.models.length > 0 ? config.models : BASE_MODELS;
    return list.filter((m: any) => m.isAvailable !== false && m.isActive !== false);
  }, [config.models]);

  // Ensure turnkey estimator always reflects a publicly available model
  useEffect(() => {
    if (publicModels.length > 0) {
      const isEstimatorPublic = publicModels.some((m: any) => m.id === estimatorModelId);
      if (!isEstimatorPublic) {
        const targetId = getActivePublicModelId(config.models, config.defaultModelId) as HomeModelId;
        setEstimatorModelId(targetId);
      }
    }
  }, [publicModels, estimatorModelId, config.models, config.defaultModelId]);

  // Filtered models for homepage
  const filteredHomeModels = useMemo(() => {
    return publicModels.filter((m: any) => {
      if (homeModelFilter === 'all') return true;
      if (homeModelFilter === 'expandable') return m.series === 'expandable' || m.id.includes('expandable');
      if (homeModelFilter === 'apple-cabin') return m.series === 'apple-cabin' || m.id === 'studio' || m.id === 'one-bedroom' || m.id === 'two-bedroom' || m.id.includes('apple');
      if (homeModelFilter === 'space-capsule') return m.series === 'space-capsule' || m.id.includes('space-capsule');
      if (homeModelFilter === 'folding') return m.series === 'folding' || m.id.includes('folding') || m.id.includes('assembly');
      if (homeModelFilter === 'shipping-container') return m.series === 'shipping-container' || m.id.includes('shipping-container');
      return true;
    });
  }, [publicModels, homeModelFilter]);

  // Defer off-screen 3D model snapshot generation until #models nears the viewport
  const modelsSectionRef = useRef<HTMLElement | null>(null);
  const [shouldRenderModelSnapshots, setShouldRenderModelSnapshots] = useState<boolean>(false);

  useEffect(() => {
    if (shouldRenderModelSnapshots) return;
    const targetEl = modelsSectionRef.current;
    if (!targetEl) return;

    const rect = targetEl.getBoundingClientRect();
    if (rect.top < window.innerHeight + 500) {
      setShouldRenderModelSnapshots(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setShouldRenderModelSnapshots(true);
          observer.disconnect();
        }
      },
      { rootMargin: '500px 0px', threshold: 0.01 }
    );
    observer.observe(targetEl);
    return () => observer.disconnect();
  }, [shouldRenderModelSnapshots]);

  // Render exact 3D canvas studio snapshots sequentially (single offscreen WebGL context)
  useEffect(() => {
    let isCancelled = false;

    const initialCached: Record<string, string> = {};
    filteredHomeModels.forEach((model: any) => {
      const key = getModelSnapshotKey(model);
      const cached = getCachedModelSnapshot(model);
      if (cached) {
        initialCached[key] = cached;
      }
    });
    if (Object.keys(initialCached).length > 0) {
      setModelSnapshots((prev) => ({ ...initialCached, ...prev }));
    }

    if (!shouldRenderModelSnapshots) {
      return () => {
        isCancelled = true;
      };
    }

    filteredHomeModels.forEach((model: any) => {
      const key = getModelSnapshotKey(model);
      if (initialCached[key]) return;
      void requestModelSnapshot(model).then((dataUrl) => {
        if (isCancelled) return;
        if (!dataUrl) {
          startTransition(() => {
            setFailedSnapshots((prev) => (prev[key] ? prev : { ...prev, [key]: true }));
          });
          return;
        }
        startTransition(() => {
          setModelSnapshots((prev) => {
            if (prev[key] === dataUrl) return prev;
            return { ...prev, [key]: dataUrl };
          });
        });
      });
    });

    return () => {
      isCancelled = true;
    };
  }, [filteredHomeModels, shouldRenderModelSnapshots]);

  // Horizontal slider state & controls for Model Lineup (#models)
  const modelsTrackRef = useRef<HTMLDivElement | null>(null);
  const [canSlidePrev, setCanSlidePrev] = useState<boolean>(false);
  const [canSlideNext, setCanSlideNext] = useState<boolean>(true);
  const [activeModelIndex, setActiveModelIndex] = useState<number>(0);

  const updateModelsScrollState = useCallback(() => {
    const track = modelsTrackRef.current;
    if (!track) return;
    const maxScroll = Math.max(0, track.scrollWidth - track.clientWidth);
    setCanSlidePrev(track.scrollLeft > 8);
    setCanSlideNext(track.scrollLeft < maxScroll - 8);

    const children = Array.from(track.children) as HTMLElement[];
    if (children.length > 0) {
      let closestIdx = 0;
      let minDiff = Infinity;
      children.forEach((child, idx) => {
        const diff = Math.abs(child.offsetLeft - track.scrollLeft);
        if (diff < minDiff) {
          minDiff = diff;
          closestIdx = idx;
        }
      });
      setActiveModelIndex(closestIdx);
    }
  }, []);

  useEffect(() => {
    const track = modelsTrackRef.current;
    if (track) {
      track.scrollTo({ left: 0, behavior: 'auto' });
    }
    const frameId = requestAnimationFrame(updateModelsScrollState);
    window.addEventListener('resize', updateModelsScrollState);
    return () => {
      cancelAnimationFrame(frameId);
      window.removeEventListener('resize', updateModelsScrollState);
    };
  }, [filteredHomeModels, updateModelsScrollState]);

  const handleSlideModels = useCallback((direction: 'prev' | 'next') => {
    const track = modelsTrackRef.current;
    if (!track) return;
    const firstCard = track.firstElementChild as HTMLElement | null;
    const computedStyle = window.getComputedStyle(track);
    const gap = parseFloat(computedStyle.columnGap || computedStyle.gap || '24') || 24;
    const step = firstCard ? firstCard.getBoundingClientRect().width + gap : track.clientWidth * 0.85;
    track.scrollBy({
      left: direction === 'next' ? step : -step,
      behavior: 'smooth',
    });
  }, []);

  const handleSlideToModelIndex = useCallback((index: number) => {
    const track = modelsTrackRef.current;
    if (!track) return;
    const target = track.children[index] as HTMLElement | undefined;
    if (target) {
      track.scrollTo({
        left: target.offsetLeft,
        behavior: 'smooth',
      });
    }
  }, []);

  // Turnkey Estimator Calculation
  const estimatorTotal = useMemo(() => {
    const selectedModel =
      publicModels.find((m: any) => m.id === estimatorModelId) ||
      config.models?.find((m: any) => m.id === estimatorModelId) ||
      publicModels[0] ||
      config.models?.[0];
    const base = selectedModel ? selectedModel.basePrice : 54900;
    const wall = config.wallOptions?.find((w: any) => w.id === estimatorWall);
    const wallPrice = wall ? wall.price : 0;
    
    // Addon costs
    const bathPod = config.addons?.find((a: any) => a.id === 'hasLuxuryBathPod')?.price || 7800;
    const kitchenPod = config.addons?.find((a: any) => a.id === 'hasKitchenetteModule')?.price || 6200;
    const hvac = config.addons?.find((a: any) => a.id === 'hasHvacMiniSplit')?.price || 2400;
    const patio = config.addons?.find((a: any) => a.id === 'hasPatioDeck')?.price || 1900;
    const deck = config.addons?.find((a: any) => a.id === 'hasExteriorPergolaDeck')?.price || 2100;

    let total = base + wallPrice;
    if (estimatorBath) total += bathPod;
    if (estimatorKitchen) total += kitchenPod;
    if (estimatorHvac) total += hvac;
    if (estimatorPatio) total += patio;
    if (estimatorDeck) total += deck;

    // Apply dashboard markup if set
    if (config.markup) {
      total = Math.round(total * (1 + config.markup / 100));
    }

    return total;
  }, [config, estimatorModelId, estimatorWall, estimatorBath, estimatorKitchen, estimatorHvac, estimatorPatio, estimatorDeck]);

  const estimatorConfiguratorUrl = useMemo(() => {
    const params = new URLSearchParams();
    if (estimatorModelId) params.set('model', estimatorModelId);
    if (estimatorWall) params.set('wall', estimatorWall);
    params.set('bath', estimatorBath ? '1' : '0');
    params.set('kitchen', estimatorKitchen ? '1' : '0');
    params.set('hvac', estimatorHvac ? '1' : '0');
    params.set('patio', estimatorPatio ? '1' : '0');
    params.set('deck', estimatorDeck ? '1' : '0');
    return `/configurator?${params.toString()}`;
  }, [estimatorModelId, estimatorWall, estimatorBath, estimatorKitchen, estimatorHvac, estimatorPatio, estimatorDeck]);

  const faqs = [
    {
      q: 'What site foundations are required for the modular units?',
      a: '10Apples modular units are built on a rigid structural steel chassis that can be supported by concrete pier blocks, continuous perimeter stem walls, full concrete slabs, or helical ground screws. Because the chassis is self-supporting, foundation prep is typically 60% faster than traditional wood framing.'
    },
    {
      q: 'How does the factory delivery and site crane placement work?',
      a: 'Units arrive 99% factory-finished on flatbed transport trailers. A standard 40-to-80 ton mobile crane hoists the unit directly onto your prepared foundation in 15–30 minutes. The structural lifting lugs are engineered into the steel corners for rapid unhooking.'
    },
    {
      q: 'How do the plumbing, electrical, and HVAC connections hook up?',
      a: 'Every module features an exterior recessed utility nexus plate. Factory cam-lock quick connectors allow rapid connection to 3-inch or 4-inch sanitary sewer/septic lines, 3/4-inch municipal or well water, and pre-wired 100A or 200A electrical service panels within hours of placement.'
    },
    {
      q: 'Can I export a detailed line drawing and work order to give directly to my builder?',
      a: 'Yes! The 3D Home Customizer includes a comprehensive Spec Sheet and Work Order generator with high-resolution orthogonal line drawings, millimeter dimensions, electrical schedules, and bill of materials. You can download and print this PDF immediately to begin site prep and permitting.'
    },
    {
      q: 'What is the manufacturing lead time and can models be expanded or connected?',
      a: 'Current factory queue lead times range between 3 to 8 weeks depending on the selected footprint (Studio, 1-Bedroom, or 2-Bedroom). Units are designed with interlocking chassis joinery, allowing future multi-module coupling or stacking.'
    }
  ];

  return (
    <div className="min-h-screen bg-[#F8F9FA] text-gray-900 font-sans selection:bg-orange-500 selection:text-white">
      {/* 1. TOP GLOBAL NAVIGATION BAR */}
      <header className="sticky top-0 z-50 bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 sm:h-18 flex items-center justify-between gap-4">
          {/* Logo & Identity */}
          <Link to="/" className="flex items-center group shrink-0" title="10Apples">
            <img
              src="https://res.cloudinary.com/ddaxljfgp/image/upload/v1791201844/10apples_logo_main_eqm9wf.png"
              alt="10Apples Logo"
              className="h-9 sm:h-10 w-auto object-contain transition-transform group-hover:scale-105"
            />
          </Link>

          {/* Center Navigation Links - Interactive Smooth Chapter Transitions */}
          <nav className="hidden md:flex items-center gap-6 text-xs font-bold uppercase tracking-wider text-gray-500">
            {[
              { id: 'models', label: 'Models' },
              { id: 'engineering', label: 'House Structure' },
              { id: 'folding-kinematics', label: 'How It Unfolds' },
              { id: 'estimator', label: 'Pricing' },
            ].map((item) => {
              const isCurrent = activeChapterId === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => scrollToSection(item.id)}
                  className={`relative py-1 transition-colors cursor-pointer ${
                    isCurrent
                      ? 'text-gray-950'
                      : 'text-gray-500 hover:text-gray-950'
                  }`}
                >
                  <span>{item.label}</span>
                  <span
                    className={`absolute left-0 right-0 -bottom-0.5 h-0.5 rounded-full bg-orange-600 transition-transform duration-300 origin-left ${
                      isCurrent ? 'scale-x-100' : 'scale-x-0'
                    }`}
                  />
                </button>
              );
            })}
          </nav>

          {/* Right Action Cluster: Aligned with matching heights and clean dividers */}
          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            {/* Currency Switcher */}
            <div className="inline-flex h-9 p-0.5 bg-gray-100 rounded-lg border border-gray-200/80 items-center">
              {(() => {
                const activeCode = normalizeCurrency(config.currency);
                const items = [
                  { code: 'USD', symbol: '$' },
                  ...(activeCode !== 'USD'
                    ? [{ code: activeCode, symbol: getCurrencySymbol(activeCode) }]
                    : [{ code: 'GHS', symbol: 'GH₵' }]),
                ];
                const uniqueItems = Array.from(new Map(items.map((i) => [i.code, i])).values());

                return uniqueItems.map((curr) => {
                  const isActive = activeCode === curr.code;
                  const rate =
                    curr.code === 'USD'
                      ? 1.0
                      : getExchangeRate(curr.code, config.exchangeRates);

                  return (
                    <button
                      key={curr.code}
                      type="button"
                      onClick={() => {
                        if (setCurrency) {
                          setCurrency(curr.code);
                        } else {
                          updateConfig({ ...config, currency: curr.code });
                        }
                        syncOrdersCurrency(curr.code);
                      }}
                      className={`h-full px-2 sm:px-2.5 text-[11px] font-extrabold rounded-md transition-all flex items-center gap-1 cursor-pointer ${
                        isActive
                          ? curr.code === 'USD'
                            ? 'bg-black text-white shadow-xs'
                            : 'bg-orange-600 text-white shadow-xs'
                          : 'text-gray-500 hover:text-gray-950'
                      }`}
                      title={
                        curr.code === 'USD'
                          ? 'Master Default: USD ($) · Baseline Rate: 1.0000'
                          : `Switch to ${curr.code} (${curr.symbol}) · Prevailing Rate: 1 USD = ${rate} ${curr.code}`
                      }
                    >
                      <span className="font-mono text-[10px]">{curr.symbol}</span>
                      <span>{curr.code}</span>
                    </button>
                  );
                });
              })()}
            </div>

            {/* Subtle Divider */}
            <div className="hidden sm:block h-5 w-px bg-gray-200" />

            {/* Customer Account / Firebase Login */}
            {currentUser ? (
              <Link
                to="/user-dashboard"
                className="h-9 px-3 bg-orange-50 hover:bg-orange-100 text-orange-950 border border-orange-200 rounded-lg transition-colors flex items-center gap-1.5 text-xs font-bold"
                title={`Signed in as ${currentUser.fullName}. Open User Dashboard.`}
              >
                <div className="w-5 h-5 rounded-full bg-orange-600 text-white flex items-center justify-center text-[10px] font-black">
                  {currentUser.fullName.charAt(0).toUpperCase()}
                </div>
                <span className="hidden sm:inline max-w-[100px] truncate">{currentUser.fullName}</span>
                <span className="text-[10px] bg-orange-200/80 text-orange-800 px-1 py-0.2 rounded font-mono font-bold">
                  {currentUser.savedProjects?.length || 0}
                </span>
              </Link>
            ) : (
              <Link
                to="/user-dashboard"
                className="h-9 px-3 text-gray-700 hover:text-gray-950 hover:bg-gray-100 rounded-lg transition-colors flex items-center gap-1.5 text-xs font-bold"
                title="Open User Dashboard"
              >
                <span>Dashboard</span>
              </Link>
            )}

            {/* Login / Sign Up Link */}
            <Link
              to="/login"
              className="h-9 px-2.5 text-gray-500 hover:text-gray-950 hover:bg-gray-100 rounded-lg transition-colors flex items-center gap-1.5 text-xs font-bold"
              title="Login or Sign Up"
            >
              <LogIn className="w-4 h-4 text-orange-600" />
              <span className="whitespace-nowrap">Login / Sign Up</span>
            </Link>
          </div>
        </div>
      </header>

      {/* Floating Architectural Chapter Rail (Desktop Quick Transitions) */}
      <aside
        aria-label="Page section navigation"
        className="hidden xl:flex fixed right-4 top-1/2 -translate-y-1/2 z-40 flex-col items-end gap-1.5"
      >
        <div className="p-1.5 rounded-2xl bg-white/90 border border-gray-200/90 shadow-lg flex flex-col gap-1">
          {HOME_CHAPTERS.map((ch) => {
            const isActive = activeChapterId === ch.id;
            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => scrollToSection(ch.id)}
                title={`${ch.num} · ${ch.label}`}
                className={`group flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-[11px] font-bold transition-all cursor-pointer ${
                  isActive
                    ? 'bg-orange-600 text-white shadow-xs'
                    : 'text-gray-500 hover:bg-gray-100 hover:text-gray-950'
                }`}
              >
                <span className="font-mono text-[10px] opacity-80">{ch.num}</span>
                <span
                  className={`overflow-hidden transition-all duration-200 whitespace-nowrap ${
                    isActive
                      ? 'max-w-[110px] opacity-100'
                      : 'max-w-0 opacity-0 group-hover:max-w-[110px] group-hover:opacity-100'
                  }`}
                >
                  {ch.label}
                </span>
              </button>
            );
          })}
        </div>
      </aside>

      {/* 2. INTERACTIVE THREE.JS WEBGL HERO SECTION */}
      <section id="hero-stage" className="relative overflow-hidden border-b border-gray-200 bg-white">
        <HeroWebGLShowcase
          config={config}
          publicModels={publicModels}
          onModelChange={(modelId) => {
            setExplorerModelId(modelId);
            setEstimatorModelId(modelId);
          }}
          onJumpToSection={scrollToSection}
        />

        {/* Architectural Proof Strip */}
        <div className="bg-white border-t border-gray-200 py-5 sm:py-6 px-4 sm:px-6 lg:px-8">
          {(() => {
            const sqfts = publicModels
              .map((m: any) => Number(m.sqft))
              .filter((n: number) => Number.isFinite(n) && n > 0);
            const minSqft = sqfts.length > 0 ? Math.min(...sqfts) : 140;
            const maxSqft = sqfts.length > 0 ? Math.max(...sqfts) : 807;
            const footprintLabel =
              minSqft === maxSqft ? `${minSqft} sq ft` : `${minSqft}–${maxSqft} sq ft`;
            const leadTimes = Array.from(
              new Set<string>(
                publicModels
                  .map((m: any) => String(m.leadTime || '').trim())
                  .filter(Boolean)
              )
            );
            const leadLabel = String(leadTimes.length === 1 ? leadTimes[0] : '10-12 Weeks')
              .replace(/weeks?/i, 'Wks')
              .replace(/-/g, '–');

            return (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 max-w-6xl mx-auto w-full">
                <div className="p-3.5 sm:p-4 bg-gray-50/80 rounded-2xl border border-gray-200/80 text-center flex flex-col items-center justify-center">
                  <div className="text-base sm:text-xl font-black text-gray-950 font-mono tabular-nums whitespace-nowrap">
                    {footprintLabel}
                  </div>
                  <div className="text-[11px] font-bold text-gray-700 uppercase tracking-wider mt-1">
                    4 Modular Series
                  </div>
                  <div className="text-[10px] font-medium text-gray-500 mt-0.5">
                    10FT–40FT · Studio to 4-Bed
                  </div>
                </div>
                <div className="p-3.5 sm:p-4 bg-gray-50/80 rounded-2xl border border-gray-200/80 text-center flex flex-col items-center justify-center">
                  <div className="text-base sm:text-xl font-black text-gray-950 font-mono tabular-nums whitespace-nowrap">
                    {leadLabel}
                  </div>
                  <div className="text-[11px] font-bold text-gray-700 uppercase tracking-wider mt-1">
                    Factory Production
                  </div>
                  <div className="text-[10px] font-medium text-gray-500 mt-0.5">
                    Pre-Built &amp; Pre-Wired
                  </div>
                </div>
                <div className="p-3.5 sm:p-4 bg-gray-50/80 rounded-2xl border border-gray-200/80 text-center flex flex-col items-center justify-center">
                  <div className="text-base sm:text-xl font-black text-orange-600 font-mono tabular-nums whitespace-nowrap">
                    15–30 Min
                  </div>
                  <div className="text-[11px] font-bold text-gray-700 uppercase tracking-wider mt-1">
                    On-Site Setup
                  </div>
                  <div className="text-[10px] font-medium text-gray-500 mt-0.5">
                    &lt; 2 Hrs Utility Hookup
                  </div>
                </div>
                <div className="p-3.5 sm:p-4 bg-gray-50/80 rounded-2xl border border-gray-200/80 text-center flex flex-col items-center justify-center">
                  <div className="text-base sm:text-xl font-black text-gray-950 font-mono tabular-nums whitespace-nowrap">
                    100% Turnkey
                  </div>
                  <div className="text-[11px] font-bold text-gray-700 uppercase tracking-wider mt-1">
                    Solar · AC · Starlink
                  </div>
                  <div className="text-[10px] font-medium text-gray-500 mt-0.5">
                    Q235 Steel · Bath &amp; Kitchen
                  </div>
                </div>
              </div>
            );
          })()}
        </div>
      </section>

      {/* 3. ARCHITECTURAL MODEL LINEUP SECTION */}
      <section ref={modelsSectionRef} id="models" className="py-20 bg-gray-50 border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Section Header */}
          <div className="text-center max-w-3xl mx-auto mb-12 space-y-4">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gray-200 text-gray-800 text-xs font-bold uppercase tracking-wider">
              <span>Modular Catalog · 5 Distinct Modular Series</span>
            </div>
            <h2 className="text-3xl sm:text-4xl font-black text-gray-950 tracking-tight">
              Engineered Modular Architectural Lineup
            </h2>
            <p className="text-base text-gray-600">
              Explore precision expandable houses, traditional ISO shipping containers, iconic rounded apple cabins, futuristic space capsules, and fast-folding units.
            </p>

            {/* Model Series Filter Tabs */}
            <div className="flex flex-wrap items-center justify-center gap-2 pt-4">
              {[
                { id: 'all', label: 'All Houses' },
                { id: 'expandable', label: 'Expandable Houses' },
                { id: 'shipping-container', label: 'Shipping Containers' },
                { id: 'apple-cabin', label: 'Apple Cabins' },
                { id: 'space-capsule', label: 'Space Capsules' },
                { id: 'folding', label: 'Folding Containers' },
              ].map((filter) => {
                const isSelected = homeModelFilter === filter.id;
                return (
                  <button
                    key={filter.id}
                    type="button"
                    onClick={() => setHomeModelFilter(filter.id as any)}
                    className={`px-4 py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-black text-white shadow-sm ring-2 ring-black/10'
                        : 'bg-white text-gray-700 hover:bg-gray-100 border border-gray-200'
                    }`}
                  >
                    {filter.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Model Cards Single-Row Slider */}
          <div className="relative">
            {/* Top Slider Status & Prev/Next Controls */}
            <div className="flex items-center justify-between gap-4 mb-4">
              <div className="text-xs font-bold text-gray-500">
                Showing <span className="text-gray-950 font-mono">{filteredHomeModels.length}</span>{' '}
                {filteredHomeModels.length === 1 ? 'model' : 'models'} · Slide horizontally to compare
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleSlideModels('prev')}
                  disabled={!canSlidePrev}
                  aria-label="Previous model"
                  className={`inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-extrabold border transition-all ${
                    canSlidePrev
                      ? 'bg-white text-gray-900 border-gray-300 hover:bg-black hover:text-white hover:border-black shadow-xs cursor-pointer active:scale-95'
                      : 'bg-gray-100 text-gray-300 border-gray-200 cursor-not-allowed'
                  }`}
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span className="hidden sm:inline">Prev</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSlideModels('next')}
                  disabled={!canSlideNext}
                  aria-label="Next model"
                  className={`inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-extrabold border transition-all ${
                    canSlideNext
                      ? 'bg-white text-gray-900 border-gray-300 hover:bg-black hover:text-white hover:border-black shadow-xs cursor-pointer active:scale-95'
                      : 'bg-gray-100 text-gray-300 border-gray-200 cursor-not-allowed'
                  }`}
                >
                  <span className="hidden sm:inline">Next</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Carousel Track & Edge Arrows */}
            <div className="relative group/slider">
              {canSlidePrev && (
                <button
                  type="button"
                  onClick={() => handleSlideModels('prev')}
                  aria-label="Slide to previous model"
                  className="hidden md:flex absolute -left-4 top-1/2 -translate-y-1/2 z-20 w-11 h-11 rounded-full bg-white border border-gray-200 shadow-lg items-center justify-center text-gray-900 hover:bg-black hover:text-white hover:border-black transition-all cursor-pointer active:scale-95"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
              )}

              {canSlideNext && (
                <button
                  type="button"
                  onClick={() => handleSlideModels('next')}
                  aria-label="Slide to next model"
                  className="hidden md:flex absolute -right-4 top-1/2 -translate-y-1/2 z-20 w-11 h-11 rounded-full bg-white border border-gray-200 shadow-lg items-center justify-center text-gray-900 hover:bg-black hover:text-white hover:border-black transition-all cursor-pointer active:scale-95"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              )}

              <div
                ref={modelsTrackRef}
                onScroll={updateModelsScrollState}
                className="flex flex-nowrap items-stretch gap-6 overflow-x-auto scroll-smooth snap-x snap-mandatory py-2 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
              >
                {filteredHomeModels.map((model: any) => {
                  const supportsCustomBedrooms = MULTI_BEDROOM_EXPANDABLE_IDS.has(model.id);
                  const defaultBeds = Math.min(4, Math.max(1, Number(model.bedrooms) || 2)) as 1 | 2 | 3 | 4;
                  const activeBedrooms = supportsCustomBedrooms
                    ? selectedBedroomsByModel[model.id] || defaultBeds
                    : model.bedrooms;
                  const customizeUrl = supportsCustomBedrooms
                    ? `/configurator?model=${model.id}&bedrooms=${activeBedrooms}`
                    : `/configurator?model=${model.id}`;

                  const snapshotKey = getModelSnapshotKey(model);
                  const snapshotUrl = modelSnapshots[snapshotKey] || getCachedModelSnapshot(model);
                  const displayImageUrl = snapshotUrl || (failedSnapshots[snapshotKey] ? model.image : undefined);

                  return (
                    <div
                      key={model.id}
                      className="w-[86vw] sm:w-[calc(50%-12px)] lg:w-[calc(33.333%-16px)] shrink-0 snap-start bg-white rounded-3xl border border-gray-200 shadow-sm hover:shadow-xl transition-all duration-300 flex flex-col justify-between overflow-hidden group"
                    >
                      <div className="relative aspect-16/10 bg-[#f4f6fa] overflow-hidden border-b border-gray-100">
                        {displayImageUrl ? (
                          <img
                            src={displayImageUrl}
                            alt={`${model.name} 3D model`}
                            loading="lazy"
                            decoding="async"
                            onError={() =>
                              setFailedSnapshots((prev) =>
                                prev[snapshotKey] ? prev : { ...prev, [snapshotKey]: true }
                              )
                            }
                            className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                          />
                        ) : failedSnapshots[snapshotKey] ? (
                          <div className="w-full h-full flex flex-col items-center justify-center bg-[#f4f6fa] text-gray-500 px-4 text-center">
                            <Box className="w-8 h-8 text-orange-500/80 mb-1.5" />
                            <span className="text-xs font-bold text-gray-700">{model.name}</span>
                          </div>
                        ) : (
                          <div className="w-full h-full flex items-center justify-center bg-[#f4f6fa]">
                            <div className="w-7 h-7 rounded-full border-2 border-gray-200 border-t-orange-500 animate-spin" />
                          </div>
                        )}
                      </div>
                      <div className="p-6 sm:p-7 space-y-5 flex-1">
                        {/* Model Header */}
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <span className="text-[10px] font-mono uppercase font-black tracking-wider text-orange-600 bg-orange-50 px-2 py-0.5 rounded-md">
                              {model.leadTime || '10-12 Weeks'} Lead
                            </span>
                            <h3 className="text-xl font-black text-gray-950 tracking-tight mt-2">
                              {model.name}
                            </h3>
                            <p className="text-xs font-semibold text-gray-500 mt-0.5">
                              {model.tagline}
                            </p>
                          </div>

                          <div className="text-right shrink-0">
                            <div className="text-2xl font-black text-gray-950 font-mono">
                              {model.sqft}
                            </div>
                            <div className="text-[10px] uppercase font-bold text-gray-400">
                              Square Feet
                            </div>
                          </div>
                        </div>

                        {/* Dimensions & Specifications */}
                        <div className="p-3.5 bg-gray-50 rounded-2xl border border-gray-100 space-y-2">
                          <div className="flex items-center justify-between text-xs gap-2">
                            <span className="text-gray-500 font-medium shrink-0">Dimensions:</span>
                            <span className="font-mono font-bold text-gray-900 text-right">
                              {model.dimensions?.lengthFt}′ × {model.dimensions?.widthFt}′ × {model.dimensions?.heightFt}′
                            </span>
                          </div>
                          <div className="flex items-center justify-between text-xs gap-2">
                            <span className="text-gray-500 font-medium shrink-0">Metric Footprint:</span>
                            <span className="font-mono text-gray-700 text-[11px] text-right truncate">
                              {model.dimensions?.metricStr}
                            </span>
                          </div>
                          <div className="flex items-center justify-between text-xs gap-2">
                            <span className="text-gray-500 font-medium shrink-0">Bedrooms / Baths:</span>
                            <span className="font-bold text-gray-900 text-right">
                              {supportsCustomBedrooms
                                ? `1–4 Beds (Custom) · ${model.bathrooms} Bath`
                                : model.series === 'shipping-container' || model.id?.includes('shipping-container')
                                ? `Base Shell / 1–2 Beds Custom`
                                : `${model.bedrooms} Bed · ${model.bathrooms} Bath`}
                            </span>
                          </div>

                          {supportsCustomBedrooms && (() => {
                            const presetPlanId = BEDROOM_TO_FLOOR_PLAN[activeBedrooms as 1 | 2 | 3 | 4]?.floorPlan;
                            const floorPlanList =
                              config.floorPlanOptions && config.floorPlanOptions.length > 0
                                ? config.floorPlanOptions
                                : FLOOR_PLAN_OPTIONS;
                            const matchedPlan = floorPlanList.find((p: any) => p.id === presetPlanId);
                            const bedroomAddonUsd = matchedPlan
                              ? getItemPriceForModel(matchedPlan, model.id, config.models)
                              : 0;

                            return (
                              <div className="pt-2 mt-1 border-t border-gray-200/70 space-y-1.5">
                                <div className="flex items-center justify-between text-[11px] gap-2">
                                  <span className="text-gray-500 font-semibold">
                                    Bedroom Layout:
                                  </span>
                                  <span className="font-bold text-orange-600 text-right">
                                    {activeBedrooms} {activeBedrooms === 1 ? 'Bedroom' : 'Bedrooms'}{' '}
                                    <span className="font-mono text-gray-800">
                                      ({bedroomAddonUsd === 0 ? 'Included' : `+${formatCurrency(bedroomAddonUsd, config.currency)}`})
                                    </span>
                                  </span>
                                </div>
                                <div
                                  className="grid grid-cols-4 gap-1.5"
                                  role="group"
                                  aria-label={`Select bedroom layout for ${model.name}`}
                                >
                                  {([1, 2, 3, 4] as const).map((bedCount) => {
                                    const isBedSelected = activeBedrooms === bedCount;
                                    return (
                                      <button
                                        key={bedCount}
                                        type="button"
                                        onClick={() =>
                                          setSelectedBedroomsByModel((prev) => ({
                                            ...prev,
                                            [model.id]: bedCount,
                                          }))
                                        }
                                        className={`py-1.5 px-1 rounded-lg text-[11px] font-extrabold transition-all cursor-pointer border ${
                                          isBedSelected
                                            ? 'bg-black text-white border-black shadow-xs'
                                            : 'bg-white text-gray-700 border-gray-200 hover:border-gray-400 hover:text-gray-950'
                                        }`}
                                      >
                                        {bedCount} Bed{bedCount > 1 ? 's' : ''}
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            );
                          })()}
                        </div>

                        {/* Description */}
                        <p className="text-xs text-gray-600 leading-relaxed">
                          {model.description}
                        </p>

                        {/* Included Features Bullet Points */}
                        <div className="space-y-2 pt-2 border-t border-gray-100">
                          <div className="text-[10px] uppercase font-extrabold tracking-wider text-gray-400">
                            Included Standard Engineering:
                          </div>
                          {model.includedFeatures?.slice(0, 4).map((feat: string, idx: number) => (
                            <div key={idx} className="flex items-center gap-2 text-xs text-gray-700">
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                              <span className="truncate">{feat}</span>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Card Footer: Price & Direct Actions */}
                      <div className="p-6 bg-gray-50/80 border-t border-gray-100 flex flex-col gap-3">
                        <div className="flex items-baseline justify-between">
                          <span className="text-xs font-semibold text-gray-500">Base Investment:</span>
                          <span className="text-2xl font-black text-gray-950 font-mono">
                            {formatCurrency(model.basePrice, config.currency)}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => setSpecModalModelId(model.id)}
                            className="w-full py-2.5 px-3 rounded-xl border border-gray-300 bg-white text-xs font-bold text-gray-700 hover:bg-gray-100 hover:text-gray-950 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <FileText className="w-3.5 h-3.5 text-gray-400" />
                            <span>Specs &amp; PDF</span>
                          </button>

                          <Link
                            to={customizeUrl}
                            className="w-full py-2.5 px-3 rounded-xl bg-black text-white text-xs font-extrabold hover:bg-neutral-800 transition-all flex items-center justify-center gap-1.5 shadow-sm active:scale-95 cursor-pointer"
                          >
                            <span>Customize Home</span>
                            <ChevronRight className="w-3.5 h-3.5 text-orange-400" />
                          </Link>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Slide Indicator Dots */}
            {filteredHomeModels.length > 1 && (
              <div className="flex items-center justify-center gap-1.5 mt-5">
                {filteredHomeModels.map((model: any, idx: number) => {
                  const isActive = idx === activeModelIndex;
                  return (
                    <button
                      key={model.id}
                      type="button"
                      onClick={() => handleSlideToModelIndex(idx)}
                      aria-label={`Jump to ${model.name}`}
                      title={model.name}
                      className={`h-2 rounded-full transition-all cursor-pointer ${
                        isActive
                          ? 'w-6 bg-orange-600'
                          : 'w-2 bg-gray-300 hover:bg-gray-400'
                      }`}
                    />
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 4. CONFIGURATOR CAPABILITIES & CUSTOMIZATION WALKTHROUGH */}
      <section id="features" className="py-20 bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            
            {/* Left Content */}
            <div className="lg:col-span-5 space-y-6">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-orange-50 border border-orange-200 text-orange-800 text-xs font-extrabold tracking-wide uppercase">
                <Sliders className="w-3.5 h-3.5 text-orange-600" />
                <span>Infinite Modular Customizations</span>
              </div>

              <h2 className="text-3xl sm:text-4xl font-black text-gray-950 tracking-tight">
                Inspect, Personalize, and Calculate in Real Time
              </h2>

              <p className="text-base text-gray-600 leading-relaxed">
                Our interactive 3D browser customizer gives homeowners, architects, and developers immediate control over every finish, fixture, and mechanical system with zero guesswork.
              </p>

              {/* Feature Points */}
              <div className="space-y-4">
                <div className="flex items-start gap-3.5 p-3.5 rounded-2xl bg-gray-50 border border-gray-100">
                  <div className="w-9 h-9 rounded-xl bg-orange-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                    <Layers className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="font-extrabold text-sm text-gray-900">
                      Exterior Wall Cladding &amp; Curtain Glazing
                    </h4>
                    <p className="text-xs text-gray-500 mt-0.5">
                      Switch between Fluorocarbon White, Obsidian Matte, Anodized Titanium, and Nordic Slate with double Low-E acoustic glass.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3.5 p-3.5 rounded-2xl bg-gray-50 border border-gray-100">
                  <div className="w-9 h-9 rounded-xl bg-black text-white flex items-center justify-center shrink-0 shadow-xs">
                    <Box className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="font-extrabold text-sm text-gray-900">
                      Factory Finished Bath &amp; Galley Kitchen Pods
                    </h4>
                    <p className="text-xs text-gray-500 mt-0.5">
                      Toggle pre-plumbed sanitary pods, rainfall showers, quartz countertops, induction cooktops, and integrated bed suites.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3.5 p-3.5 rounded-2xl bg-gray-50 border border-gray-100">
                  <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                    <FileText className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="font-extrabold text-sm text-gray-900">
                      Instant Millimeter Work Orders &amp; PDF Blueprints
                    </h4>
                    <p className="text-xs text-gray-500 mt-0.5">
                      Export engineering line drawings, orthogonal dimensions, and line-item cost buildup documents ready for municipal permits.
                    </p>
                  </div>
                </div>
              </div>

              {/* Direct Jump to Configurator */}
              <div className="pt-2">
                <Link
                  to="/configurator"
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full text-sm font-extrabold text-white bg-black hover:bg-neutral-800 transition-all shadow-md active:scale-95 cursor-pointer uppercase tracking-wider"
                >
                  <span>Customize Your Home in 3D</span>
                  <ArrowRight className="w-4 h-4 text-orange-400" />
                </Link>
              </div>
            </div>

            {/* Right Visual Bento Grid — Interactive Section Jump Cards */}
            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <button
                type="button"
                onClick={() => scrollToSection('hero-stage')}
                className="p-6 bg-[#0f172a] hover:bg-slate-900 text-white rounded-3xl border border-slate-800 flex flex-col justify-between h-64 text-left transition-transform duration-300 hover:-translate-y-1 cursor-pointer group"
              >
                <div className="flex items-center justify-between w-full">
                  <span className="text-[10px] font-mono uppercase tracking-widest text-orange-400 font-bold">
                    360° Real-time Orbit
                  </span>
                  <Compass className="w-5 h-5 text-gray-400 group-hover:text-orange-400 transition-colors" />
                </div>
                <div>
                  <h4 className="text-xl font-black tracking-tight">
                    Cinematic Orbit Controls
                  </h4>
                  <p className="text-xs text-gray-400 mt-2 leading-relaxed">
                    Rotate, zoom, and inspect from exterior isometric, front elevation, or top-down floorplan perspectives.
                  </p>
                </div>
                <div className="text-[11px] font-mono text-emerald-400 flex items-center justify-between w-full">
                  <span>Hardware-accelerated WebGL</span>
                  <span className="text-orange-400 group-hover:translate-x-1 transition-transform">Jump to Stage ↑</span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => scrollToSection('hero-stage')}
                className="p-6 bg-orange-600 hover:bg-orange-700 text-white rounded-3xl flex flex-col justify-between h-64 text-left transition-transform duration-300 hover:-translate-y-1 cursor-pointer group"
              >
                <div className="flex items-center justify-between w-full">
                  <span className="text-[10px] font-mono uppercase tracking-widest text-orange-200 font-bold">
                    Dynamic Lighting
                  </span>
                  <Sun className="w-5 h-5 text-orange-200" />
                </div>
                <div>
                  <h4 className="text-xl font-black tracking-tight">
                    Day, Sunset &amp; Night
                  </h4>
                  <p className="text-xs text-orange-100 mt-2 leading-relaxed">
                    Test exterior warmth and interior recessed LED channels under realistic sunlight, dusk, and night scenarios.
                  </p>
                </div>
                <div className="text-[11px] font-mono text-white/90 flex items-center justify-between w-full">
                  <span>Realistic Lux calculations</span>
                  <span className="group-hover:translate-x-1 transition-transform">Test Lighting ↑</span>
                </div>
              </button>

              <button
                type="button"
                onClick={() =>
                  scrollToSection('engineering', { elementId: 'interior-core' })
                }
                className="p-6 bg-gray-100 hover:bg-gray-200/80 text-gray-950 rounded-3xl border border-gray-200 flex flex-col justify-between h-64 text-left transition-transform duration-300 hover:-translate-y-1 cursor-pointer group"
              >
                <div className="flex items-center justify-between w-full">
                  <span className="text-[10px] font-mono uppercase tracking-widest text-gray-500 font-bold">
                    Cutaway Visualization
                  </span>
                  <Layers className="w-5 h-5 text-gray-500 group-hover:text-orange-600 transition-colors" />
                </div>
                <div>
                  <h4 className="text-xl font-black tracking-tight">
                    Exploded House Elements
                  </h4>
                  <p className="text-xs text-gray-600 mt-2 leading-relaxed">
                    Separate steel chassis, insulated shell, roof deck, and utility manifolds interactively in real time.
                  </p>
                </div>
                <div className="text-[11px] font-mono text-gray-600 flex items-center justify-between w-full">
                  <span>Interactive layer displacement</span>
                  <span className="text-orange-600 font-bold group-hover:translate-y-0.5 transition-transform">Explore Below ↓</span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => scrollToSection('estimator')}
                className="p-6 bg-black hover:bg-neutral-900 text-white rounded-3xl flex flex-col justify-between h-64 text-left transition-transform duration-300 hover:-translate-y-1 cursor-pointer group"
              >
                <div className="flex items-center justify-between w-full">
                  <span className="text-[10px] font-mono uppercase tracking-widest text-orange-400 font-bold">
                    Live Cost Buildup
                  </span>
                  <Zap className="w-5 h-5 text-orange-400" />
                </div>
                <div>
                  <h4 className="text-xl font-black tracking-tight">
                    Transparent Pricing
                  </h4>
                  <p className="text-xs text-gray-400 mt-2 leading-relaxed">
                    Instant subtotal updates in USD and GHS as you toggle upgrades, freight, and turnkey installation modules.
                  </p>
                </div>
                <div className="text-[11px] font-mono text-orange-300 flex items-center justify-between w-full">
                  <span>Zero hidden manufacturing fees</span>
                  <span className="group-hover:translate-y-0.5 transition-transform">Open Estimator ↓</span>
                </div>
              </button>
            </div>

          </div>
        </div>
      </section>

      {/* 5. INTERACTIVE 3D HOUSE ELEMENT & STRUCTURAL ASSEMBLY EXPLORER */}
      <section id="engineering" className="py-20 bg-gray-900 text-white border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
            <div className="max-w-2xl space-y-3">
              <div className="text-xs font-bold uppercase tracking-widest text-orange-400 flex items-center gap-2">
                <Shield className="w-4 h-4" />
                <span>Chapter 04 · Interactive House Elements &amp; Engineering</span>
              </div>
              <h2 className="text-3xl sm:text-4xl font-black tracking-tight">
                Inspect Every Element of Your Home in 3D
              </h2>
              <p className="text-sm sm:text-base text-gray-400 leading-relaxed">
                Select a structural layer below to isolate the Q235 galvanized chassis, peel back the R-30 insulated cladding, inspect pre-plumbed utility cores, or elevate the parapet roof deck.
              </p>
            </div>

            <button
              type="button"
              onClick={() => scrollToSection('how-it-works')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-slate-200 transition-colors cursor-pointer self-start md:self-auto whitespace-nowrap"
            >
              <span>Next: 4-Step Delivery</span>
              <ArrowDown className="w-3.5 h-3.5 text-orange-400" />
            </button>
          </div>

          <HouseElementExplorerWebGL
            config={config}
            publicModels={publicModels}
            activeElementId={activeHouseElementId}
            onSelectElement={setActiveHouseElementId}
            selectedModelId={explorerModelId}
            onSelectModel={(id) => {
              setExplorerModelId(id);
              setEstimatorModelId(id);
            }}
            onJumpToSection={(sectionId) => scrollToSection(sectionId)}
          />
        </div>
      </section>

      {/* 6. HOW IT WORKS / INTERACTIVE JOURNEY */}
      <section id="how-it-works" className="py-20 bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-14 space-y-3">
            <div className="text-xs font-bold uppercase tracking-widest text-orange-600">
              Streamlined 4-Step Process
            </div>
            <h2 className="text-3xl sm:text-4xl font-black text-gray-950 tracking-tight">
              From Browser 3D to Turn-Key Living
            </h2>
            <p className="text-base text-gray-600">
              Click any milestone below to jump directly to that interactive tool on the page.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-6 relative">
            <button
              type="button"
              onClick={() => scrollToSection('models')}
              className="p-6 rounded-3xl bg-gray-50 hover:bg-orange-50/50 border border-gray-200 hover:border-orange-300 space-y-3 text-left transition-all cursor-pointer group"
            >
              <div className="flex items-center justify-between">
                <span className="text-3xl font-black text-orange-600 font-mono">01</span>
                <ArrowRight className="w-4 h-4 text-gray-400 group-hover:text-orange-600 group-hover:translate-x-0.5 transition-all" />
              </div>
              <h3 className="font-extrabold text-gray-950 text-base">Select Your Footprint</h3>
              <p className="text-xs text-gray-600 leading-relaxed">
                Choose between Studio, 1-Bedroom, or 2-to-4 Bedroom Expandable series calibrated to your site dimensions.
              </p>
            </button>

            <button
              type="button"
              onClick={() => scrollToSection('hero-stage')}
              className="p-6 rounded-3xl bg-gray-50 hover:bg-orange-50/50 border border-gray-200 hover:border-orange-300 space-y-3 text-left transition-all cursor-pointer group"
            >
              <div className="flex items-center justify-between">
                <span className="text-3xl font-black text-orange-600 font-mono">02</span>
                <ArrowRight className="w-4 h-4 text-gray-400 group-hover:text-orange-600 group-hover:translate-x-0.5 transition-all" />
              </div>
              <h3 className="font-extrabold text-gray-950 text-base">Customize in 3D</h3>
              <p className="text-xs text-gray-600 leading-relaxed">
                Select exterior cladding, glazing tints, SPC flooring, luxury bath pods, induction kitchenette, and climate packs.
              </p>
            </button>

            <button
              type="button"
              onClick={() => scrollToSection('estimator')}
              className="p-6 rounded-3xl bg-gray-50 hover:bg-orange-50/50 border border-gray-200 hover:border-orange-300 space-y-3 text-left transition-all cursor-pointer group"
            >
              <div className="flex items-center justify-between">
                <span className="text-3xl font-black text-orange-600 font-mono">03</span>
                <ArrowRight className="w-4 h-4 text-gray-400 group-hover:text-orange-600 group-hover:translate-x-0.5 transition-all" />
              </div>
              <h3 className="font-extrabold text-gray-950 text-base">Estimate &amp; Blueprint PDF</h3>
              <p className="text-xs text-gray-600 leading-relaxed">
                Calculate turnkey pricing live and export orthographic work orders with millimeter dimensions for permitting.
              </p>
            </button>

            <button
              type="button"
              onClick={() => {
                setOpenFaqIndex(1);
                scrollToSection('faq');
              }}
              className="p-6 rounded-3xl bg-gray-50 hover:bg-orange-50/50 border border-gray-200 hover:border-orange-300 space-y-3 text-left transition-all cursor-pointer group"
            >
              <div className="flex items-center justify-between">
                <span className="text-3xl font-black text-orange-600 font-mono">04</span>
                <ArrowRight className="w-4 h-4 text-gray-400 group-hover:text-orange-600 group-hover:translate-x-0.5 transition-all" />
              </div>
              <h3 className="font-extrabold text-gray-950 text-base">Factory Delivery &amp; Setup</h3>
              <p className="text-xs text-gray-600 leading-relaxed">
                Your modular unit is built indoors, shipped flatbed, craned onto foundations, and connected in hours.
              </p>
            </button>
          </div>
        </div>
      </section>

      {/* 7. INTERACTIVE TURNKEY COST ESTIMATOR */}
      <section id="estimator" className="py-20 bg-gray-50 border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-4xl mx-auto bg-white rounded-3xl border border-gray-200 shadow-xl overflow-hidden">
            <div className="p-6 sm:p-8 bg-gray-900 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <span className="text-[10px] font-mono uppercase tracking-widest text-orange-400 font-bold">
                  Interactive Turnkey Estimator
                </span>
                <h3 className="text-2xl font-black tracking-tight mt-1 text-white">
                  Quick Estimate Before Launching 3D
                </h3>
              </div>
              <div className="text-right">
                <div className="text-[10px] uppercase font-bold text-gray-400">Estimated Total</div>
                <div className="text-2xl sm:text-3xl font-black text-orange-400 font-mono">
                  {formatCurrency(estimatorTotal, config.currency)}
                </div>
              </div>
            </div>

            <div className="p-6 sm:p-8 space-y-6">
              {/* Step 1: Select Model */}
              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">
                  1. Choose Architectural Footprint
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {publicModels.map((model: any) => {
                    const isSelected = model.id === estimatorModelId;
                    return (
                      <button
                        key={model.id}
                        type="button"
                        onClick={() => setEstimatorModelId(model.id)}
                        className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${
                          isSelected
                            ? 'border-orange-600 bg-orange-50/50 ring-2 ring-orange-500/20'
                            : 'border-gray-200 hover:border-gray-300 bg-white'
                        }`}
                      >
                        <div className="text-xs font-extrabold text-gray-900">{model.name}</div>
                        <div className="text-[11px] text-gray-500 mt-0.5">{model.sqft} sq ft</div>
                        <div className="text-xs font-mono font-bold text-gray-950 mt-2">
                          {formatCurrency(model.basePrice, config.currency)}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Step 2: Cladding Selection */}
              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">
                  2. Exterior Wall Cladding
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {(config.wallOptions || [])
                    .filter((w: any) => w.isAvailable !== false && w.isActive !== false)
                    .slice(0, 4)
                    .map((wall: any) => {
                    const isSelected = wall.id === estimatorWall;
                    return (
                      <button
                        key={wall.id}
                        type="button"
                        onClick={() => setEstimatorWall(wall.id)}
                        className={`p-3 rounded-xl border text-left transition-all flex items-center gap-2 cursor-pointer ${
                          isSelected
                            ? 'border-black bg-gray-50 ring-1 ring-black'
                            : 'border-gray-200 hover:border-gray-300'
                        }`}
                      >
                        <span
                          className="w-4 h-4 rounded-full border border-gray-300 shrink-0"
                          style={{ backgroundColor: wall.color }}
                        />
                        <div className="truncate">
                          <div className="text-xs font-bold text-gray-900 truncate">{wall.name}</div>
                          <div className="text-[10px] font-mono text-gray-500">
                            {wall.price > 0 ? `+${formatCurrency(wall.price, config.currency)}` : 'Included'}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Step 3: Turnkey Modules */}
              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">
                  3. Select Factory Interior &amp; Climate Modules
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="flex items-center justify-between p-3.5 rounded-2xl border border-gray-200 hover:bg-gray-50 cursor-pointer">
                    <div className="flex items-center gap-3">
                      <input
                        type="checkbox"
                        checked={estimatorBath}
                        onChange={(e) => setEstimatorBath(e.target.checked)}
                        className="w-4 h-4 accent-orange-600 rounded"
                      />
                      <div>
                        <div className="text-xs font-bold text-gray-900">Luxury Pre-Plumbed Bath Pod</div>
                        <div className="text-[11px] text-gray-500">Rainfall shower, smart vanity &amp; toilet</div>
                      </div>
                    </div>
                    <span className="text-xs font-mono font-bold text-gray-700">
                      +{formatCurrency(7800, config.currency)}
                    </span>
                  </label>

                  <label className="flex items-center justify-between p-3.5 rounded-2xl border border-gray-200 hover:bg-gray-50 cursor-pointer">
                    <div className="flex items-center gap-3">
                      <input
                        type="checkbox"
                        checked={estimatorKitchen}
                        onChange={(e) => setEstimatorKitchen(e.target.checked)}
                        className="w-4 h-4 accent-orange-600 rounded"
                      />
                      <div>
                        <div className="text-xs font-bold text-gray-900">Modular Galley Kitchenette</div>
                        <div className="text-[11px] text-gray-500">Quartz sink, cooktop &amp; soft-close cabinetry</div>
                      </div>
                    </div>
                    <span className="text-xs font-mono font-bold text-gray-700">
                      +{formatCurrency(6200, config.currency)}
                    </span>
                  </label>

                  <label className="flex items-center justify-between p-3.5 rounded-2xl border border-gray-200 hover:bg-gray-50 cursor-pointer">
                    <div className="flex items-center gap-3">
                      <input
                        type="checkbox"
                        checked={estimatorHvac}
                        onChange={(e) => setEstimatorHvac(e.target.checked)}
                        className="w-4 h-4 accent-orange-600 rounded"
                      />
                      <div>
                        <div className="text-xs font-bold text-gray-900">Inverter Mini-Split HVAC Pack</div>
                        <div className="text-[11px] text-gray-500">Dual heating &amp; cooling 12,000 BTU</div>
                      </div>
                    </div>
                    <span className="text-xs font-mono font-bold text-gray-700">
                      +{formatCurrency(2400, config.currency)}
                    </span>
                  </label>

                  <label className="flex items-center justify-between p-3.5 rounded-2xl border border-gray-200 hover:bg-gray-50 cursor-pointer">
                    <div className="flex items-center gap-3">
                      <input
                        type="checkbox"
                        checked={estimatorPatio}
                        onChange={(e) => setEstimatorPatio(e.target.checked)}
                        className="w-4 h-4 accent-orange-600 rounded"
                      />
                      <div>
                        <div className="text-xs font-bold text-gray-900">Front Entry Composite Patio Deck</div>
                        <div className="text-[11px] text-gray-500">WPC decking, steps, glass rail &amp; seating</div>
                      </div>
                    </div>
                    <span className="text-xs font-mono font-bold text-gray-700">
                      +{formatCurrency(1900, config.currency)}
                    </span>
                  </label>

                  <label className="flex items-center justify-between p-3.5 rounded-2xl border border-gray-200 hover:bg-gray-50 cursor-pointer">
                    <div className="flex items-center gap-3">
                      <input
                        type="checkbox"
                        checked={estimatorDeck}
                        onChange={(e) => setEstimatorDeck(e.target.checked)}
                        className="w-4 h-4 accent-orange-600 rounded"
                      />
                      <div>
                        <div className="text-xs font-bold text-gray-900">Exterior Aluminum Louvered Pergola</div>
                        <div className="text-[11px] text-gray-500">Powder-coated canopy with sun louvers</div>
                      </div>
                    </div>
                    <span className="text-xs font-mono font-bold text-gray-700">
                      +{formatCurrency(2100, config.currency)}
                    </span>
                  </label>
                </div>
              </div>

              {/* Bottom Launch Button */}
              <div className="pt-4 border-t border-gray-100 flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="text-xs text-gray-500 flex items-center gap-1.5">
                  <Info className="w-4 h-4 text-gray-400" />
                  <span>Ready to fine-tune in full 3D with millimeter camera control?</span>
                </div>

                <Link
                  to={estimatorConfiguratorUrl}
                  className="w-full sm:w-auto px-7 py-3.5 rounded-full text-xs sm:text-sm font-extrabold text-white bg-black hover:bg-neutral-800 transition-all shadow-md active:scale-95 flex items-center justify-center gap-2 uppercase tracking-wider cursor-pointer"
                >
                  <Box className="w-4 h-4 text-orange-400" />
                  <span>Customize These Choices in 3D</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 8. INTERACTIVE 3D HOUSE FOLDING & UNFOLDING KINEMATICS */}
      <section
        id="folding-kinematics"
        className="py-20 bg-[#f8fafc] border-b border-gray-200 overflow-hidden"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {(() => {
            const activeFoldSpec =
              FOLDABLE_SPECS.find((s) => s.id === explorerModelId) ||
              FOLDABLE_SPECS.find((s) => s.id === 'expandable-20ft') ||
              FOLDABLE_SPECS[0];
            const activeFoldModel =
              publicModels.find((m: any) => m.id === activeFoldSpec.id) ||
              BASE_MODELS.find((m) => m.id === activeFoldSpec.id);
            const expansionRatio = (
              activeFoldSpec.deployedSqft / activeFoldSpec.foldedSqft
            ).toFixed(1);

            return (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
                {/* Left Side: Unit Details & Specifications */}
                <div className="lg:col-span-5 space-y-6">
                  <div className="space-y-3">
                    <div className="text-xs font-bold uppercase tracking-widest text-orange-600 flex items-center gap-2">
                      <Layers className="w-4 h-4" />
                      <span>Chapter 07 · Interactive Kinematic Unfolding</span>
                    </div>
                    <h2 className="text-3xl sm:text-4xl font-black text-gray-950 tracking-tight leading-tight">
                      Watch How the House Folds &amp; Unfolds in Real Time
                    </h2>
                    <p className="text-sm sm:text-base text-gray-600 leading-relaxed">
                      A {activeFoldSpec.foldedWidthM} m highway-legal container spine continuously unfolds twin hinged roof canopies, levelable steel floor decks, and glazing walls into a full-size luxury residence.
                    </p>
                  </div>

                  {/* Active Unit Specification Card */}
                  <div className="rounded-2xl bg-white border border-gray-200 p-5 space-y-4 shadow-xs">
                    {/* House Size Switcher */}
                    <div className="space-y-2 pb-3 border-b border-gray-100">
                      <div className="text-[10px] font-bold uppercase tracking-widest text-gray-400">
                        Select House Size
                      </div>
                      <div
                        className="grid grid-cols-4 gap-2"
                        role="group"
                        aria-label="Select expandable house size"
                      >
                        {FOLDABLE_SPECS.map((spec) => {
                          const isSelected = spec.id === activeFoldSpec.id;
                          const shortSize = spec.label.split(' ')[0];
                          return (
                            <button
                              key={spec.id}
                              type="button"
                              onClick={() => {
                                setExplorerModelId(spec.id);
                                setEstimatorModelId(spec.id);
                              }}
                              className={`py-2 px-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer border text-center ${
                                isSelected
                                  ? 'bg-orange-600 text-white border-orange-600 shadow-xs'
                                  : 'bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100 hover:border-gray-300 hover:text-gray-950'
                              }`}
                            >
                              {shortSize}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-3 pb-3 border-b border-gray-100">
                      <div>
                        <div className="text-[10px] font-bold uppercase tracking-widest text-gray-400">
                          Featured Folding Unit
                        </div>
                        <div className="text-lg font-black text-gray-950">
                          {activeFoldModel?.name || activeFoldSpec.label}
                        </div>
                      </div>
                      <span className="px-2.5 py-1 rounded-lg bg-orange-50 border border-orange-200 text-[11px] font-extrabold text-orange-700 whitespace-nowrap">
                        {expansionRatio}× Expansion
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div className="p-3 rounded-xl bg-gray-50 border border-gray-100">
                        <div className="text-[10px] uppercase tracking-wider font-bold text-gray-400">
                          Folded Transport
                        </div>
                        <div className="font-extrabold text-gray-900 mt-0.5">
                          {activeFoldSpec.foldedWidthM} m × {activeFoldSpec.lengthM} m
                        </div>
                        <div className="text-[11px] text-gray-500 font-mono">
                          {activeFoldSpec.foldedSqft} sq ft pack
                        </div>
                      </div>

                      <div className="p-3 rounded-xl bg-gray-50 border border-gray-100">
                        <div className="text-[10px] uppercase tracking-wider font-bold text-gray-400">
                          Unfolded Living
                        </div>
                        <div className="font-extrabold text-gray-900 mt-0.5">
                          {activeFoldSpec.deployedWidthM} m × {activeFoldSpec.lengthM} m
                        </div>
                        <div className="text-[11px] text-orange-600 font-mono font-bold">
                          {activeFoldSpec.deployedSqft} sq ft floor
                        </div>
                      </div>

                      <div className="p-3 rounded-xl bg-gray-50 border border-gray-100">
                        <div className="text-[10px] uppercase tracking-wider font-bold text-gray-400">
                          Deployment Cycle
                        </div>
                        <div className="font-extrabold text-gray-900 mt-0.5">
                          ~{activeFoldSpec.minutesTotal} Minutes
                        </div>
                        <div className="text-[11px] text-gray-500">
                          4-step sequence
                        </div>
                      </div>

                      <div className="p-3 rounded-xl bg-gray-50 border border-gray-100">
                        <div className="text-[10px] uppercase tracking-wider font-bold text-gray-400">
                          Suite Capacity
                        </div>
                        <div className="font-extrabold text-gray-900 mt-0.5">
                          {activeFoldModel
                            ? `${activeFoldModel.bedrooms} Bed · ${activeFoldModel.bathrooms} Bath`
                            : '1–4 Beds · 1 Bath'}
                        </div>
                        <div className="text-[11px] text-gray-500">
                          Full MEP core inside
                        </div>
                      </div>
                    </div>

                    <div className="space-y-2 pt-1 text-xs text-gray-700">
                      <div className="flex items-start gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                        <span>
                          Q235 galvanized steel transport spine with ISO 1161 corner castings &amp; telescoping screw-jack leveling legs.
                        </span>
                      </div>
                      <div className="flex items-start gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                        <span>
                          Double-hinged insulated roof leaves, acoustic Low-E sliding doors, and factory-installed bath &amp; kitchenette core.
                        </span>
                      </div>
                    </div>
                  </div>

                  <div>
                    <button
                      type="button"
                      onClick={() => scrollToSection('faq')}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white hover:bg-gray-100 border border-gray-200 text-xs font-bold text-gray-800 transition-colors cursor-pointer whitespace-nowrap shadow-xs"
                    >
                      <span>Site Prep &amp; Permits FAQ</span>
                      <ArrowDown className="w-3.5 h-3.5 text-orange-600" />
                    </button>
                  </div>
                </div>

                {/* Right Side: Transparent Floating 3D Continuous Fold Model */}
                <div className="lg:col-span-7">
                  <FoldingShowcaseWebGL
                    selectedModelId={explorerModelId}
                    onSelectModel={(modelId) => {
                      setExplorerModelId(modelId);
                      setEstimatorModelId(modelId);
                    }}
                  />
                </div>
              </div>
            );
          })()}
        </div>
      </section>

      {/* 9. FREQUENTLY ASKED QUESTIONS */}
      <section id="faq" className="py-20 bg-white border-b border-gray-200">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16 space-y-4">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gray-100 text-gray-800 text-xs font-bold uppercase tracking-wider">
              <span>Got Questions?</span>
            </div>
            <h2 className="text-3xl sm:text-4xl font-black text-gray-950 tracking-tight">
              Frequently Asked Questions
            </h2>
            <p className="text-base text-gray-600">
              Everything you need to know about engineering, permits, and ordering your modular home.
            </p>
          </div>

          <div className="space-y-3">
            {faqs.map((faq, idx) => {
              const isOpen = openFaqIndex === idx;
              return (
                <div
                  key={idx}
                  className="border border-gray-200 rounded-2xl overflow-hidden bg-white transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                    className="w-full px-6 py-4 text-left flex items-center justify-between gap-4 hover:bg-gray-50 transition-colors cursor-pointer"
                  >
                    <span className="font-extrabold text-sm sm:text-base text-gray-900">
                      {faq.q}
                    </span>
                    <ChevronDown
                      className={`w-5 h-5 text-gray-400 shrink-0 transition-transform ${
                        isOpen ? 'rotate-180 text-orange-600' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-6 pb-5 pt-1 text-xs sm:text-sm text-gray-600 leading-relaxed border-t border-gray-100 bg-gray-50/50">
                      {faq.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 9. BOTTOM CONVERSION CALL TO ACTION BANNER */}
      <section className="py-20 bg-neutral-950 text-white relative overflow-hidden">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 text-center relative z-10 space-y-6">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 text-orange-400 text-xs font-bold uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Start Building Today</span>
          </div>

          <h2 className="text-3xl sm:text-5xl font-black tracking-tight leading-tight">
            Ready to Step Inside Your Future Modular Home?
          </h2>

          <p className="text-base sm:text-lg text-gray-400 max-w-2xl mx-auto">
            Open the 3D Home Customizer right now. Inspect every room, customize materials, simulate lighting, and generate factory-ready blueprints with zero obligation.
          </p>

          <div className="pt-4 flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link
              to="/configurator"
              className="w-full sm:w-auto px-8 py-4 rounded-full text-base font-extrabold text-white bg-orange-600 hover:bg-orange-700 transition-all shadow-xl hover:shadow-orange-600/20 active:scale-95 flex items-center justify-center gap-2.5 uppercase tracking-wider cursor-pointer"
            >
              <Box className="w-5 h-5" />
              <span>Customize Home in 3D</span>
              <ArrowRight className="w-5 h-5" />
            </Link>

            <button
              type="button"
              onClick={() => setShowContactModal(true)}
              className="w-full sm:w-auto px-6 py-4 rounded-full text-sm font-bold text-gray-300 bg-white/5 hover:bg-white/10 hover:text-white transition-colors border border-white/10 text-center cursor-pointer"
            >
              Contact 10Apples
            </button>
          </div>
        </div>
      </section>

      {/* 10. FOOTER */}
      <footer className="bg-white border-t border-gray-200 py-12 text-xs text-gray-500">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-3">
            <Link to="/" className="inline-block" title="10Apples">
              <img
                src="https://res.cloudinary.com/ddaxljfgp/image/upload/v1791201844/10apples_logo_main_eqm9wf.png"
                alt="10Apples Logo"
                className="h-7 sm:h-8 w-auto object-contain opacity-90 hover:opacity-100 transition-opacity"
              />
            </Link>
            <span className="text-[11px] text-gray-400 border-l border-gray-200 pl-3">
              © {new Date().getFullYear()} 10Apples Modular Architecture. All rights reserved.
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-6 font-semibold">
            <Link to="/configurator" className="hover:text-gray-900 transition-colors">
              Customize Home
            </Link>
            <a href="#models" className="hover:text-gray-900 transition-colors">
              Models
            </a>
            <a href="#engineering" className="hover:text-gray-900 transition-colors">
              Engineering Specs
            </a>
          </div>
        </div>
      </footer>

      {/* Spec Sheet Modal if triggered from model cards */}
      {specModalModelId && (() => {
        const isMultiBed = MULTI_BEDROOM_EXPANDABLE_IDS.has(specModalModelId);
        const selectedBeds = selectedBedroomsByModel[specModalModelId];
        const floorPlanConfig =
          specModalModelId === 'expandable-10ft'
            ? { floorPlan: '10ft-1bed' as const, bedroomLayout: '1-bedroom' as const }
            : isMultiBed && selectedBeds
            ? BEDROOM_TO_FLOOR_PLAN[selectedBeds]
            : {};
        const floorPlanList =
          config.floorPlanOptions && config.floorPlanOptions.length > 0
            ? config.floorPlanOptions
            : FLOOR_PLAN_OPTIONS;
        const matchedPlan = floorPlanConfig.floorPlan
          ? floorPlanList.find((p: any) => p.id === floorPlanConfig.floorPlan)
          : undefined;
        const bedroomAddonUsd = matchedPlan
          ? getItemPriceForModel(matchedPlan, specModalModelId, config.models)
          : 0;
        const baseModelUsd =
          config.models?.find((m: any) => m.id === specModalModelId)?.basePrice || 54900;

        return (
          <SpecSheetModal
            state={{
              ...DEFAULT_SPEC_STATE,
              modelId: specModalModelId,
              ...floorPlanConfig,
            }}
            onClose={() => setSpecModalModelId(null)}
            totalPrice={baseModelUsd + bedroomAddonUsd}
          />
        );
      })()}

      <ContactInquiryModal
        isOpen={showContactModal}
        onClose={() => setShowContactModal(false)}
        source="homepage-cta"
      />
    </div>
  );
}
