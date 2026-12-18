import React, { useState, useEffect, startTransition } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  Home,
  Box,
  Layers,
  FileText,
  Trash2,
  Copy,
  Edit2,
  Plus,
  ArrowRight,
  ExternalLink,
  ShieldCheck,
  CheckCircle2,
  Clock,
  DollarSign,
  User,
  Mail,
  Phone,
  LogOut,
  Calendar,
  Sparkles,
  Search,
  Filter,
  Check,
  AlertCircle,
  Truck,
  RotateCcw,
  ChevronRight,
  Sun,
  Maximize2,
  Lock,
  Activity,
  Award,
  Download,
  CreditCard,
  Ship,
  Wrench,
  ClipboardList,
  Share2,
  Wallet,
  Receipt,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useAppConfig } from '../context/AppConfigContext';
import {
  formatCurrency,
  normalizeCurrency,
  TWO_CURRENCIES,
  convertUSDToCurrency,
  convertCurrencyToUSD,
  getCurrencySymbol,
  getExchangeRate,
} from '../utils/currency';
import {
  getOrders,
  subscribeToOrders,
  syncOrdersCurrency,
  getOrderPaymentSummary,
  recordOrderPayment,
} from '../utils/orderManager';
import { mergePaymentPlansConfig } from '../utils/paymentPlans';
import { UserSavedProject, CustomerOrder, CustomizationState } from '../types';
import { BASE_MODELS } from '../data/models';
import { updateCurrentUserProfile } from '../utils/authManager';
import { CustomerProgressTracker } from '../components/dashboard/CustomerProgressTracker';
import { SpecSheetModal } from '../components/SpecSheetModal';
import { UnifiedAuthCard } from '../components/UnifiedAuthCard';
import {
  getCachedModelSnapshot,
  getModelSnapshotKey,
  requestModelSnapshot,
} from '../utils/modelSnapshotRenderer';

export default function UserDashboard() {
  const navigate = useNavigate();
  const { config, updateConfig, setCurrency } = useAppConfig();
  const {
    currentUser,
    firebaseUser,
    logout,
    deleteProject,
    renameProject,
    duplicateProject,
  } = useAuth();

  const [activeTab, setActiveTab] = useState<'models' | 'orders' | 'progress' | 'projects' | 'account'>('orders');
  const [selectedProgressOrderId, setSelectedProgressOrderId] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState('');
  const [modelFilter, setModelFilter] = useState<string>('all');
  const [houseSeriesFilter, setHouseSeriesFilter] = useState<'all' | 'expandable' | 'apple-cabin' | 'space-capsule' | 'folding' | 'shipping-container'>('all');
  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [activeSpecSheetData, setActiveSpecSheetData] = useState<{ state: CustomizationState; totalPrice: number } | null>(null);
  const [copiedShareKey, setCopiedShareKey] = useState<string | null>(null);
  const [modelSnapshots, setModelSnapshots] = useState<Record<string, string>>({});
  const [failedSnapshots, setFailedSnapshots] = useState<Record<string, boolean>>({});

  const paymentPlansCfg = React.useMemo(
    () => mergePaymentPlansConfig(config.paymentPlans),
    [config.paymentPlans]
  );

  const acceptedPaymentChannels = React.useMemo(() => {
    const enabled = (paymentPlansCfg.depositPolicy?.acceptedChannels || []).filter((c) => c.enabled);
    return enabled.length > 0
      ? enabled
      : [
          {
            id: 'channel-bank-wire',
            label: 'Bank Wire / SWIFT / RTGS',
            details: 'Corporate escrow account settlement',
            enabled: true,
          },
        ];
  }, [paymentPlansCfg]);

  const [paymentModalOrder, setPaymentModalOrder] = useState<CustomerOrder | null>(null);
  const [paymentTargetMilestoneId, setPaymentTargetMilestoneId] = useState<string>('');
  const [paymentAmountInput, setPaymentAmountInput] = useState<string>('');
  const [paymentChannel, setPaymentChannel] = useState<string>('');
  const [paymentReference, setPaymentReference] = useState<string>('');
  const [paymentNote, setPaymentNote] = useState<string>('');
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [paymentSuccessToast, setPaymentSuccessToast] = useState<{
    orderId: string;
    amountUsd: number;
    reference: string;
    remainingUsd: number;
  } | null>(null);
  const [expandedLedgerIds, setExpandedLedgerIds] = useState<Record<string, boolean>>({});

  const openPaymentModal = (
    order: CustomerOrder,
    opts?: { milestoneId?: string; suggestedUsd?: number }
  ) => {
    const summary = getOrderPaymentSummary(order, paymentPlansCfg);
    if (summary.remainingBalanceUsd <= 0) return;

    const activeCurr = normalizeCurrency(config.currency);
    let defaultMilestoneId = opts?.milestoneId || '';
    let suggestedUsd = opts?.suggestedUsd;

    if (summary.planType === 'milestone') {
      const targetStage = defaultMilestoneId
        ? summary.milestones.find((m) => m.id === defaultMilestoneId)
        : summary.milestones.find((m) => m.remainingAmount > 0);
      if (targetStage) {
        defaultMilestoneId = targetStage.id;
        if (suggestedUsd === undefined) {
          suggestedUsd = targetStage.remainingAmount;
        }
      }
    } else if (summary.planType === 'bank_mortgage' || summary.planType === 'gov_scheme') {
      if (suggestedUsd === undefined) {
        suggestedUsd =
          summary.downPaymentRemainingUsd > 0
            ? summary.downPaymentRemainingUsd
            : summary.remainingBalanceUsd;
      }
    } else if (suggestedUsd === undefined) {
      suggestedUsd = summary.remainingBalanceUsd;
    }

    const boundedUsd = Math.min(
      summary.remainingBalanceUsd,
      Math.max(0.01, suggestedUsd ?? summary.remainingBalanceUsd)
    );
    const activeRate = getExchangeRate(activeCurr, config.exchangeRates);
    const displayAmount =
      activeCurr === 'USD'
        ? Math.round(boundedUsd * 100) / 100
        : Math.round(boundedUsd * activeRate * 100) / 100;
    const formattedDisplay = Number.isInteger(displayAmount)
      ? String(displayAmount)
      : displayAmount.toFixed(2).replace(/\.?0+$/, '');

    setPaymentModalOrder(order);
    setPaymentTargetMilestoneId(defaultMilestoneId);
    setPaymentAmountInput(formattedDisplay);
    setPaymentChannel(acceptedPaymentChannels[0]?.label || 'Bank Wire / SWIFT / RTGS');
    setPaymentReference(`10A-${Math.floor(100000 + Math.random() * 900000)}`);
    setPaymentNote('');
    setPaymentError(null);
  };

  const handleSubmitOrderPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!paymentModalOrder) return;
    setPaymentError(null);

    const MIN_PAYMENT_GHS = 100;
    const summary = getOrderPaymentSummary(paymentModalOrder, paymentPlansCfg);
    const activeCurr = normalizeCurrency(config.currency);
    const activeRate = getExchangeRate(activeCurr, config.exchangeRates);
    const ghsRate = getExchangeRate('GHS', config.exchangeRates);
    const minPaymentUsd = MIN_PAYMENT_GHS / Math.max(0.0001, ghsRate);
    const minDisplay =
      activeCurr === 'GHS'
        ? MIN_PAYMENT_GHS
        : Math.round(minPaymentUsd * activeRate * 100) / 100;

    const enteredVal = parseFloat(paymentAmountInput);

    if (!Number.isFinite(enteredVal) || enteredVal <= 0) {
      setPaymentError('Please enter a valid payment or deposit amount greater than 0.');
      return;
    }

    const matchedStage = paymentTargetMilestoneId
      ? summary.milestones.find((m) => m.id === paymentTargetMilestoneId)
      : undefined;

    const targetDueUsd = matchedStage
      ? matchedStage.remainingAmount
      : summary.planType === 'bank_mortgage' || summary.planType === 'gov_scheme'
      ? summary.downPaymentRemainingUsd > 0
        ? summary.downPaymentRemainingUsd
        : summary.remainingBalanceUsd
      : summary.remainingBalanceUsd;

    const stepRemainingDisplay =
      activeCurr === 'USD'
        ? Math.round(targetDueUsd * 100) / 100
        : Math.round(targetDueUsd * activeRate * 100) / 100;

    const maxAllowedDisplay =
      activeCurr === 'USD'
        ? Math.round(summary.remainingBalanceUsd * 100) / 100
        : Math.round(summary.remainingBalanceUsd * activeRate * 100) / 100;

    // Users can pay any amount >= 100 cedis (equivalent) until the step is finished.
    // If less than 100 cedis remains on the current step, allow the exact remaining balance.
    const isFinalSmallRemainder = stepRemainingDisplay > 0 && stepRemainingDisplay <= minDisplay + 0.01;
    const effectiveMinDisplay = isFinalSmallRemainder ? stepRemainingDisplay : minDisplay;
    const minTolerance = activeCurr === 'USD' ? 0.005 : 0.05;

    if (enteredVal < effectiveMinDisplay - minTolerance) {
      if (isFinalSmallRemainder) {
        setPaymentError(
          `Only ${formatCurrency(targetDueUsd, config.currency, { ratesMap: config.exchangeRates })} remains to finish this step. Please pay the remaining step balance.`
        );
      } else {
        setPaymentError(
          activeCurr === 'GHS'
            ? 'Minimum payment is GH₵100 until you finish paying for this step.'
            : `Minimum payment is GH₵100 (${formatCurrency(minPaymentUsd, config.currency, { ratesMap: config.exchangeRates })}) until you finish paying for this step.`
        );
      }
      return;
    }

    const maxTolerance = activeCurr === 'USD' ? 0.02 : 0.5;
    if (enteredVal > maxAllowedDisplay + maxTolerance) {
      setPaymentError(
        `Amount exceeds remaining balance (${formatCurrency(summary.remainingBalanceUsd, config.currency, { ratesMap: config.exchangeRates })}).`
      );
      return;
    }

    const rawAmountUsd =
      activeCurr === 'USD'
        ? enteredVal
        : enteredVal / Math.max(0.0001, activeRate);

    if (rawAmountUsd <= 0) {
      setPaymentError('Entered amount is too small to process.');
      return;
    }

    let amountUsd = Math.min(
      summary.remainingBalanceUsd,
      Math.round(rawAmountUsd * 10000) / 10000
    );

    // Snap cleanly when user submits the exact remaining balance for the current step or total contract
    if (
      targetDueUsd > 0 &&
      targetDueUsd <= summary.remainingBalanceUsd &&
      Math.abs(enteredVal - stepRemainingDisplay) <= maxTolerance
    ) {
      amountUsd = targetDueUsd;
    } else if (Math.abs(enteredVal - maxAllowedDisplay) <= maxTolerance) {
      amountUsd = summary.remainingBalanceUsd;
    }

    const targetLabel = matchedStage
      ? matchedStage.title
      : summary.planType === 'bank_mortgage' || summary.planType === 'gov_scheme'
      ? 'Down Payment / Equity Deposit'
      : summary.planType === 'full'
      ? 'Turnkey Balance Payment'
      : 'Order Balance Deposit';

    const result = recordOrderPayment(
      paymentModalOrder.id,
      {
        amountUsd,
        currencyAtPayment: activeCurr,
        channel: paymentChannel,
        reference: paymentReference,
        milestoneId: matchedStage?.id,
        milestoneTitle: targetLabel,
        note: paymentNote,
        recordedBy: currentUser?.fullName || paymentModalOrder.customer.fullName,
      },
      paymentPlansCfg
    );

    if (!result) {
      setPaymentError('Unable to record payment. Please check remaining balance and try again.');
      return;
    }

    const updatedSummary = getOrderPaymentSummary(result.order, paymentPlansCfg);
    setPaymentSuccessToast({
      orderId: result.order.id,
      amountUsd: result.transaction.amountUsd,
      reference: result.transaction.reference,
      remainingUsd: updatedSummary.remainingBalanceUsd,
    });
    setExpandedLedgerIds((prev) => ({ ...prev, [result.order.id]: true }));
    setPaymentModalOrder(null);
    setTimeout(() => {
      setPaymentSuccessToast((prev) =>
        prev?.reference === result.transaction.reference ? null : prev
      );
    }, 6000);
  };

  const handleShareConfiguration = (key: string, relativePath: string) => {
    const shareUrl = `${window.location.origin}${relativePath}`;
    if (navigator.clipboard) {
      navigator.clipboard.writeText(shareUrl);
    }
    setCopiedShareKey(key);
    setTimeout(() => {
      setCopiedShareKey((prev) => (prev === key ? null : prev));
    }, 2500);
  };

  const handleOpenPrimarySpecs = () => {
    if (projects.length > 0) {
      setActiveSpecSheetData({
        state: projects[0].state,
        totalPrice: projects[0].totalPrice,
      });
    } else if (orders.length > 0) {
      handleDownloadOrderBlueprint(orders[0]);
    } else if (availableHouseModels.length > 0) {
      handleOpenSpecSheetForModel(availableHouseModels[0]);
    }
  };

  const availableHouseModels = React.useMemo(() => {
    const list = config.models && config.models.length > 0 ? config.models : BASE_MODELS;
    return list.filter((m: any) => m.isAvailable !== false && m.isActive !== false);
  }, [config.models]);

  const filteredHouseModels = React.useMemo(() => {
    if (houseSeriesFilter === 'all') return availableHouseModels;
    return availableHouseModels.filter((m: any) => {
      if (houseSeriesFilter === 'expandable') return m.series === 'expandable' || m.id.includes('expandable');
      if (houseSeriesFilter === 'apple-cabin') return m.series === 'apple-cabin' || m.id.includes('apple');
      if (houseSeriesFilter === 'space-capsule') return m.series === 'space-capsule' || m.id.includes('capsule');
      if (houseSeriesFilter === 'folding') return m.series === 'folding' || m.id.includes('folding') || m.id.includes('fast');
      if (houseSeriesFilter === 'shipping-container') return m.series === 'shipping-container' || m.id.includes('shipping-container');
      return true;
    });
  }, [availableHouseModels, houseSeriesFilter]);

  useEffect(() => {
    if (activeTab !== 'models') return;
    let isCancelled = false;

    const initialCached: Record<string, string> = {};
    filteredHouseModels.forEach((model: any) => {
      const key = getModelSnapshotKey(model);
      const cached = getCachedModelSnapshot(model);
      if (cached) {
        initialCached[key] = cached;
      }
    });
    if (Object.keys(initialCached).length > 0) {
      setModelSnapshots((prev) => ({ ...initialCached, ...prev }));
    }

    filteredHouseModels.forEach((model: any) => {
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
  }, [activeTab, filteredHouseModels]);

  // Rename modal / inline state
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');

  // Delete confirmation
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Profile editing
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [editFullName, setEditFullName] = useState(currentUser?.fullName || '');
  const [editPhone, setEditPhone] = useState(currentUser?.phone || '');
  const [profileMessage, setProfileMessage] = useState<string | null>(null);

  // Load orders matching customer email or fallback to sample
  useEffect(() => {
    const all = getOrders();
    const userEmail = currentUser?.email?.toLowerCase();
    const matched = userEmail
      ? all.filter((o) => o.customer.email.toLowerCase() === userEmail)
      : [];
    setOrders(matched.length > 0 ? matched : all.slice(0, 2));

    const unsubscribe = subscribeToOrders((latest) => {
      if (userEmail) {
        const m = latest.filter((o) => o.customer.email.toLowerCase() === userEmail);
        setOrders(m.length > 0 ? m : latest.slice(0, 2));
      } else {
        setOrders(latest.slice(0, 2));
      }
    });
    return unsubscribe;
  }, [currentUser]);

  useEffect(() => {
    if (currentUser) {
      setEditFullName(currentUser.fullName);
      setEditPhone(currentUser.phone || '');
    }
  }, [currentUser]);

  const projects = currentUser?.savedProjects || [];

  // Filter projects
  const filteredProjects = projects.filter((p) => {
    const matchesSearch =
      p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.modelName.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesFilter =
      modelFilter === 'all' ||
      (modelFilter === 'expandable' && p.modelId.includes('expandable')) ||
      (modelFilter === 'capsule' && p.modelId.includes('capsule')) ||
      (modelFilter === 'cabin' && p.modelId.includes('apple-cabin')) ||
      (modelFilter === 'folding' && p.modelId.includes('folding'));
    return matchesSearch && matchesFilter;
  });

  const portfolioValue = projects.reduce((acc, p) => acc + (p.totalPrice || 0), 0);

  const handleOpenProjectInConfigurator = (project: UserSavedProject) => {
    navigate(`/configurator?projectId=${project.id}&model=${project.modelId}`);
  };

  const handleStartRename = (project: UserSavedProject) => {
    setRenamingId(project.id);
    setRenameValue(project.name);
  };

  const handleSaveRename = async (projectId: string) => {
    if (!renameValue.trim()) return;
    await renameProject(projectId, renameValue.trim());
    setRenamingId(null);
  };

  const handleDeleteConfirm = async (projectId: string) => {
    await deleteProject(projectId);
    setDeletingId(null);
  };

  const handleDuplicate = async (projectId: string) => {
    await duplicateProject(projectId);
  };

  const handleDownloadOrderBlueprint = (order: CustomerOrder) => {
    const fallbackState: CustomizationState = order.customization?.rawState || {
      modelId: order.customization.modelId,
      wallCladding: 'wood-grain-embossed',
      glazing: 'broken-bridge-sliding-door',
      windowStyle: 'sliding-window',
      interiorDoor: 'room-solid-flush-oak',
      bathroomDoor: 'bath-wpc-waterproof-white',
      lightingPackage: 'standard-recessed',
      electricalTier: 'smart-iot-200a',
      flooring: 'wood-nordic-pale-oak',
      roofOption: 'factory-standard-roof',
      cabinetry: 'melamine-flat-panel',
      hasKitchenetteModule: true,
      hasLuxuryBathPod: true,
      hasLuxuryBedSuite: false,
      hasLivingSofa: false,
      hasRelaxationChair: false,
      hasCurtains: false,
      curtainStyle: 'sheer-linen-curtain',
      venetianBlindColor: 'natural-oak',
      hasHvacMiniSplit: false,
      hasExteriorPergolaDeck: false,
      hasPatioDeck: false,
      hasBioDigester: false,
      hasSmartDoorLock: false,
      hasElectricBlinds: false,
    };
    setActiveSpecSheetData({
      state: fallbackState,
      totalPrice: order.pricing.totalPrice,
    });
  };

  const handleOpenSpecSheetForModel = (model: any) => {
    const defaultState: CustomizationState = {
      modelId: model.id,
      wallCladding: 'wood-grain-embossed',
      glazing: 'broken-bridge-sliding-door',
      windowStyle: 'sliding-window',
      interiorDoor: 'room-solid-flush-oak',
      bathroomDoor: 'bath-wpc-waterproof-white',
      lightingPackage: 'standard-recessed',
      electricalTier: 'smart-iot-200a',
      flooring: 'wood-nordic-pale-oak',
      roofOption: 'factory-standard-roof',
      cabinetry: 'melamine-flat-panel',
      hasKitchenetteModule: true,
      hasLuxuryBathPod: true,
      hasLuxuryBedSuite: false,
      hasLivingSofa: false,
      hasRelaxationChair: false,
      hasCurtains: false,
      curtainStyle: 'sheer-linen-curtain',
      venetianBlindColor: 'natural-oak',
      hasHvacMiniSplit: false,
      hasExteriorPergolaDeck: false,
      hasPatioDeck: false,
      hasBioDigester: false,
      hasSmartDoorLock: false,
      hasElectricBlinds: false,
    };
    setActiveSpecSheetData({
      state: defaultState,
      totalPrice: model.basePrice,
    });
  };

  const handleSaveProfile = () => {
    if (!editFullName.trim()) return;
    const updated = updateCurrentUserProfile({
      fullName: editFullName.trim(),
      phone: editPhone.trim() || undefined,
    });
    setIsEditingProfile(false);
    setProfileMessage('Profile details updated successfully.');
    setTimeout(() => setProfileMessage(null), 3500);
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-gray-900 flex flex-col font-sans selection:bg-orange-500 selection:text-white">
      {/* Top Brand Navigation Header */}
      <header className="sticky top-0 z-40 bg-white border-b border-gray-200 px-4 sm:px-6 lg:px-8 py-3.5 transition-all shadow-2xs">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 sm:gap-6">
            <Link to="/" className="flex items-center gap-2 hover:opacity-90 transition-opacity" title="Return to Home">
              <img
                src="https://res.cloudinary.com/ddaxljfgp/image/upload/v1791201844/10apples_logo_main_eqm9wf.png"
                alt="10Apples Logo"
                className="h-7 sm:h-8 w-auto object-contain"
              />
            </Link>

            <div className="hidden sm:flex items-center gap-2 text-xs font-semibold text-gray-400">
              <span>/</span>
              <span className="text-gray-900 font-bold flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-orange-600" />
                {currentUser ? 'User Client Portal' : 'Account Sign In'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-4">
            {/* Currency Selector */}
            <div className="inline-flex p-0.5 bg-gray-100 rounded-lg border border-gray-200 shrink-0">
              {TWO_CURRENCIES.map((curr) => {
                const isActive = normalizeCurrency(config.currency) === curr.code;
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
                    className={`px-2 py-1 text-[11px] font-extrabold rounded-md transition-all flex items-center gap-1 cursor-pointer ${
                      isActive
                        ? curr.code === 'GHS'
                          ? 'bg-orange-600 text-white shadow-xs'
                          : 'bg-gray-950 text-white shadow-xs'
                        : 'text-gray-600 hover:text-gray-950'
                    }`}
                  >
                    <span>{curr.symbol}</span>
                    <span>{curr.code}</span>
                  </button>
                );
              })}
            </div>

            {/* Launch 3D Configurator Button */}
            <Link
              to="/configurator"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold transition-all shadow-xs hover:shadow-md cursor-pointer"
              title="Customize Home in 3D"
            >
              <Box className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Customize Home</span>
            </Link>

            {currentUser && (
              <button
                type="button"
                onClick={logout}
                className="p-1.5 sm:px-2.5 sm:py-1.5 rounded-xl border border-gray-200 text-gray-600 hover:text-red-600 hover:border-red-200 hover:bg-red-50 text-xs font-semibold transition-all flex items-center gap-1 cursor-pointer"
                title="Sign out of account"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Sign Out</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 w-full max-w-[1600px] mx-auto px-3 sm:px-6 lg:px-8 py-5 sm:py-6">
        {!currentUser ? (
          /* =========================================================================
             UNIFIED SIGN IN / SIGN UP FOR ALL USER TYPES
             ========================================================================= */
          <div className="my-8 flex items-center justify-center">
            <UnifiedAuthCard
              showFooterLinks
              onCustomerAuthenticated={() => navigate('/user-dashboard')}
            />
          </div>
        ) : (
          /* =========================================================================
             AUTHENTICATED USER DASHBOARD
             ========================================================================= */
          <div className="flex flex-col lg:flex-row gap-6 items-start w-full">
            {/* =========================================================================
                ADMIN-STYLE SIDEBAR NAVIGATION PANEL (CLIENT PORTAL OS)
               ========================================================================= */}
            <aside className="w-full lg:w-72 bg-white rounded-3xl border border-gray-200 shadow-xs flex flex-col shrink-0 overflow-hidden lg:sticky lg:top-20 z-10">
              {/* Header / Brand identity */}
              <div className="p-4 sm:p-5 border-b border-gray-100 bg-gradient-to-br from-orange-50/50 via-white to-gray-50/50">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-orange-600 animate-pulse" />
                    <span className="font-extrabold text-gray-900 tracking-tight text-sm">10Apples Client OS</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Link
                      to="/"
                      className="p-1 rounded-lg border border-gray-200 text-gray-500 hover:text-gray-900 hover:bg-gray-50 transition-colors"
                      title="Return to Homepage"
                    >
                      <Home className="w-3.5 h-3.5" />
                    </Link>
                    <Link
                      to="/configurator"
                      className="p-1 rounded-lg border border-gray-200 text-gray-500 hover:text-gray-900 hover:bg-gray-50 transition-colors"
                      title="Customize Home in 3D"
                    >
                      <Box className="w-3.5 h-3.5 text-orange-600" />
                    </Link>
                  </div>
                </div>

                {/* User quick profile summary */}
                <div className="mt-3.5 flex items-center gap-3 p-2.5 bg-white rounded-2xl border border-gray-200/80 shadow-2xs">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-orange-600 to-amber-500 text-white font-black text-base flex items-center justify-center shadow-xs shrink-0">
                    {currentUser.fullName.charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="font-extrabold text-xs text-gray-950 truncate flex items-center gap-1">
                      <span className="truncate">{currentUser.fullName}</span>
                      <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" />
                    </div>
                    <div className="text-[11px] text-gray-500 truncate">{currentUser.email}</div>
                  </div>
                </div>
              </div>

              {/* Navigation Items (Categorized groups mirroring Admin Dashboard) */}
              <div className="p-3 space-y-4 flex-1">
                {/* Group 1: Orders & Factory Pipeline */}
                <div>
                  <div className="px-3 py-1 text-[10px] font-black uppercase tracking-wider text-orange-600 flex items-center justify-between">
                    <span>Orders &amp; Pipeline</span>
                    <span className="text-[9px] bg-orange-100 text-orange-700 px-1.5 py-0.5 rounded-full font-bold">
                      Live
                    </span>
                  </div>
                  <div className="space-y-0.5 mt-1">
                    <button
                      type="button"
                      onClick={() => setActiveTab('orders')}
                      className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                        activeTab === 'orders'
                          ? 'bg-orange-50 text-orange-700 font-bold border border-orange-200/80 shadow-xs'
                          : 'text-gray-700 hover:bg-gray-50'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <ClipboardList className={`w-4 h-4 ${activeTab === 'orders' ? 'text-orange-600' : 'text-gray-400'}`} />
                        <span>Orders &amp; Payments</span>
                      </div>
                      <span
                        className={`text-[10px] font-mono px-2 py-0.5 rounded-full font-bold transition-colors ${
                          activeTab === 'orders'
                            ? 'bg-orange-600 text-white'
                            : 'bg-gray-100 text-gray-600'
                        }`}
                      >
                        {orders.length}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveTab('progress')}
                      className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                        activeTab === 'progress'
                          ? 'bg-orange-50 text-orange-700 font-bold border border-orange-200/80 shadow-xs'
                          : 'text-gray-700 hover:bg-gray-50'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <Activity className={`w-4 h-4 ${activeTab === 'progress' ? 'text-orange-600 animate-pulse' : 'text-gray-400'}`} />
                        <span>Build Progress</span>
                      </div>
                      <span
                        className={`text-[10px] font-mono px-2 py-0.5 rounded-full font-bold transition-colors ${
                          activeTab === 'progress'
                            ? 'bg-orange-600 text-white'
                            : 'bg-orange-100 text-orange-800'
                        }`}
                      >
                        {orders.length > 0 ? `${orders[0].progress?.progressPercent ?? 25}%` : 'Ready'}
                      </span>
                    </button>
                  </div>
                </div>

                {/* Group 2: Core Architecture & Models */}
                <div>
                  <div className="px-3 py-1 text-[10px] font-black uppercase tracking-wider text-gray-400 flex items-center justify-between">
                    <span>Catalog &amp; Designs</span>
                  </div>
                  <div className="space-y-0.5 mt-1">
                    <button
                      type="button"
                      onClick={() => setActiveTab('models')}
                      className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                        activeTab === 'models'
                          ? 'bg-orange-50 text-orange-700 font-bold border border-orange-200/80 shadow-xs'
                          : 'text-gray-700 hover:bg-gray-50'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <Home className={`w-4 h-4 ${activeTab === 'models' ? 'text-orange-600' : 'text-gray-400'}`} />
                        <span>House Types We Sell</span>
                      </div>
                      <span
                        className={`text-[10px] font-mono px-2 py-0.5 rounded-full font-bold transition-colors ${
                          activeTab === 'models'
                            ? 'bg-orange-600 text-white'
                            : 'bg-gray-100 text-gray-600'
                        }`}
                      >
                        {availableHouseModels.length}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveTab('projects')}
                      className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                        activeTab === 'projects'
                          ? 'bg-orange-50 text-orange-700 font-bold border border-orange-200/80 shadow-xs'
                          : 'text-gray-700 hover:bg-gray-50'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <Layers className={`w-4 h-4 ${activeTab === 'projects' ? 'text-orange-600' : 'text-gray-400'}`} />
                        <span>Saved 3D Designs</span>
                      </div>
                      <span
                        className={`text-[10px] font-mono px-2 py-0.5 rounded-full font-bold transition-colors ${
                          activeTab === 'projects'
                            ? 'bg-orange-600 text-white'
                            : 'bg-gray-100 text-gray-600'
                        }`}
                      >
                        {projects.length}
                      </span>
                    </button>
                  </div>
                </div>

                {/* Group 3: Account & Client Profile */}
                <div>
                  <div className="px-3 py-1 text-[10px] font-black uppercase tracking-wider text-gray-400">
                    Client Settings
                  </div>
                  <div className="space-y-0.5 mt-1">
                    <button
                      type="button"
                      onClick={() => setActiveTab('account')}
                      className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                        activeTab === 'account'
                          ? 'bg-orange-50 text-orange-700 font-bold border border-orange-200/80 shadow-xs'
                          : 'text-gray-700 hover:bg-gray-50'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <User className={`w-4 h-4 ${activeTab === 'account' ? 'text-orange-600' : 'text-gray-400'}`} />
                        <span>Profile &amp; Settings</span>
                      </div>
                      {firebaseUser && (
                        <ShieldCheck className="w-3.5 h-3.5 text-orange-600" title="Firebase Authenticated" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Group 4: Quick 3D Actions */}
                <div className="pt-2 border-t border-gray-100 space-y-2">
                  <Link
                    to="/configurator"
                    className="w-full flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold transition-all shadow-xs hover:shadow-md cursor-pointer"
                  >
                    <Box className="w-4 h-4" />
                    <span>Customize Home in 3D</span>
                  </Link>

                  {orders.length > 0 && (
                    <button
                      type="button"
                      onClick={() => handleDownloadOrderBlueprint(orders[0])}
                      className="w-full flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-bold transition-colors cursor-pointer"
                      title="Download engineering CAD blueprint and spec sheet PDF"
                    >
                      <Download className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Download Blueprint (PDF)</span>
                    </button>
                  )}

                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={handleOpenPrimarySpecs}
                      className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl bg-gray-50 hover:bg-orange-50 text-gray-800 hover:text-orange-900 border border-gray-200 hover:border-orange-200 text-xs font-bold transition-colors cursor-pointer"
                      title="View technical specifications & CAD breakdown"
                    >
                      <FileText className="w-3.5 h-3.5 text-orange-600" />
                      <span>Specs</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        const targetPath =
                          projects.length > 0
                            ? `/configurator?projectId=${projects[0].id}&model=${projects[0].modelId}`
                            : orders.length > 0
                            ? `/configurator?model=${orders[0].customization.modelId}`
                            : '/configurator';
                        handleShareConfiguration('sidebar-share', targetPath);
                      }}
                      className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl bg-gray-50 hover:bg-orange-50 text-gray-800 hover:text-orange-900 border border-gray-200 hover:border-orange-200 text-xs font-bold transition-colors cursor-pointer"
                      title="Copy shareable home design link"
                    >
                      {copiedShareKey === 'sidebar-share' ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                          <span className="text-emerald-700">Copied</span>
                        </>
                      ) : (
                        <>
                          <Share2 className="w-3.5 h-3.5 text-gray-500" />
                          <span>Share</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>

              {/* Sidebar Footer */}
              <div className="p-3 bg-gray-50/80 border-t border-gray-100 flex items-center justify-between text-xs">
                <div className="flex items-center gap-1.5 text-gray-500 text-[11px]">
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  <span>Cloud Synced</span>
                </div>

                <button
                  type="button"
                  onClick={logout}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-bold text-red-600 hover:bg-red-50 hover:text-red-700 transition-colors flex items-center gap-1 cursor-pointer"
                  title="Sign out"
                >
                  <LogOut className="w-3 h-3" />
                  <span>Sign Out</span>
                </button>
              </div>
            </aside>

            {/* =========================================================================
                RIGHT MAIN CONTENT AREA
               ========================================================================= */}
            <div className="flex-1 min-w-0 w-full space-y-6">
              {/* Top Overview Banner with Stats Bar */}
              <div className="bg-white rounded-3xl border border-gray-200 shadow-xs p-5 sm:p-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-gray-100">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-orange-100 text-orange-900 border border-orange-200">
                        {activeTab === 'orders' ? 'Active Orders & Payments' : activeTab === 'progress' ? 'Production Pipeline Tracker' : activeTab === 'models' ? 'Housing Catalog' : activeTab === 'projects' ? '3D Design Portfolio' : 'Client Profile'}
                      </span>
                      <span className="text-[11px] text-gray-400 font-semibold hidden sm:inline">
                        • 10Apples Client Portal
                      </span>
                    </div>
                    <h1 className="text-xl sm:text-2xl font-black text-gray-950 tracking-tight mt-1">
                      {activeTab === 'orders' && 'Orders & Payment Milestone Plans'}
                      {activeTab === 'progress' && 'Order Activities & Build Progress'}
                      {activeTab === 'models' && 'Certified Prefab House Models'}
                      {activeTab === 'projects' && 'Your Saved 3D Custom Builds'}
                      {activeTab === 'account' && 'Account & Security Preferences'}
                    </h1>
                    <p className="text-xs text-gray-500 mt-0.5 max-w-2xl">
                      {activeTab === 'orders' && 'Monitor verified orders, track down payment escrow, and review turnkey milestone funding options.'}
                      {activeTab === 'progress' && 'Live factory milestones from chassis welding to international port shipping and site assembly.'}
                      {activeTab === 'models' && 'Certified modular homes with thermal insulation, steel frame, and turnkey MEP systems.'}
                      {activeTab === 'projects' && 'Re-open custom layouts in real-time 3D, duplicate configs, or unlock official CAD blueprints.'}
                      {activeTab === 'account' && 'Manage your personal delivery information, verified Firebase session, and contact details.'}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 self-start sm:self-auto shrink-0 flex-wrap">
                    <button
                      type="button"
                      onClick={handleOpenPrimarySpecs}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-gray-700 hover:text-gray-950 font-bold text-xs transition-all cursor-pointer"
                      title="Inspect full technical specifications"
                    >
                      <FileText className="w-3.5 h-3.5 text-orange-600" />
                      <span>Specs</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        const targetPath =
                          projects.length > 0
                            ? `/configurator?projectId=${projects[0].id}&model=${projects[0].modelId}`
                            : orders.length > 0
                            ? `/configurator?model=${orders[0].customization.modelId}`
                            : '/configurator';
                        handleShareConfiguration('banner-share', targetPath);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-gray-700 hover:text-gray-950 font-bold text-xs transition-all cursor-pointer"
                      title="Share home design link"
                    >
                      {copiedShareKey === 'banner-share' ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                          <span className="text-emerald-700">Link Copied</span>
                        </>
                      ) : (
                        <>
                          <Share2 className="w-3.5 h-3.5 text-gray-500" />
                          <span>Share</span>
                        </>
                      )}
                    </button>

                    <Link
                      to="/configurator"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold text-xs transition-all shadow-xs cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>New 3D Project</span>
                    </Link>
                  </div>
                </div>

                {/* 4 Stats Cards */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 pt-5">
                  <div className="p-3.5 bg-gray-50 rounded-2xl border border-gray-100">
                    <div className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">
                      Saved Custom Builds
                    </div>
                    <div className="text-xl sm:text-2xl font-black text-gray-900 mt-0.5">
                      {projects.length}
                    </div>
                  </div>

                  <div
                    onClick={() => setActiveTab('progress')}
                    className="p-3.5 bg-gray-50 hover:bg-orange-50/60 rounded-2xl border border-gray-100 hover:border-orange-200 transition-all cursor-pointer group"
                  >
                    <div className="flex items-center justify-between text-[10px] font-bold text-gray-400 group-hover:text-orange-600 uppercase tracking-wider">
                      <span>Build Progress</span>
                      <Activity className="w-3.5 h-3.5 text-orange-600" />
                    </div>
                    <div className="text-xl sm:text-2xl font-black text-orange-600 mt-0.5 flex items-center gap-1.5">
                      <span>{orders.length > 0 ? `${orders[0].progress?.progressPercent ?? 25}%` : 'Queue'}</span>
                      <span className="text-[10px] font-bold text-gray-500 font-sans">
                        {orders.length > 0 ? 'Active' : 'Ready'}
                      </span>
                    </div>
                  </div>

                  <div className="p-3.5 bg-gray-50 rounded-2xl border border-gray-100">
                    <div className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">
                      Portfolio Value
                    </div>
                    <div className="text-xl sm:text-2xl font-black text-gray-900 font-mono mt-0.5">
                      {formatCurrency(portfolioValue, config.currency)}
                    </div>
                  </div>

                  <div className="p-3.5 bg-gray-50 rounded-2xl border border-gray-100">
                    <div className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">
                      Preferred Currency
                    </div>
                    <div className="text-xl sm:text-2xl font-black text-emerald-600 mt-0.5 font-mono">
                      {normalizeCurrency(config.currency)}
                    </div>
                  </div>
                </div>
              </div>

            {/* TAB: HOUSE TYPES WE SELL */}
            {activeTab === 'models' && (
              <div className="space-y-6">
                {/* Header & Filter Bar */}
                <div className="bg-white rounded-3xl border border-gray-200 p-5 sm:p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-black uppercase tracking-wider bg-orange-100 text-orange-800 border border-orange-200">
                        Modular Housing Catalogue
                      </span>
                      <span className="text-xs text-gray-500 font-semibold">
                        {availableHouseModels.length} Certified Types Available
                      </span>
                    </div>
                    <h2 className="text-xl sm:text-2xl font-black text-gray-950 mt-1">
                      Current Types of Houses We Sell
                    </h2>
                    <p className="text-xs sm:text-sm text-gray-500 max-w-2xl mt-1">
                      Explore our precision-engineered modular homes built with heavy-duty Q235 galvanized steel frames, bamboo-fiber fireproof insulation, and turnkey MEP. Customize any model in real-time 3D or inspect official specifications.
                    </p>
                  </div>

                  <Link
                    to="/configurator"
                    className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold text-xs sm:text-sm transition-all shadow-xs cursor-pointer shrink-0"
                  >
                    <Box className="w-4 h-4" />
                    <span>Customize Home in 3D</span>
                  </Link>
                </div>

                {/* Series Category Filter Tabs */}
                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  {[
                    { id: 'all', label: 'All House Types', count: availableHouseModels.length },
                    { id: 'expandable', label: 'Double-Wing Expandable', count: availableHouseModels.filter((m: any) => m.series === 'expandable' || m.id.includes('expandable')).length },
                    { id: 'apple-cabin', label: 'Apple Cabin Luxury', count: availableHouseModels.filter((m: any) => m.series === 'apple-cabin' || m.id.includes('apple')).length },
                    { id: 'space-capsule', label: 'Space Capsule Smart Living', count: availableHouseModels.filter((m: any) => m.series === 'space-capsule' || m.id.includes('capsule')).length },
                    { id: 'folding', label: 'Folding & Fast Assembly', count: availableHouseModels.filter((m: any) => m.series === 'folding' || m.id.includes('folding') || m.id.includes('fast')).length },
                    { id: 'shipping-container', label: 'Traditional Shipping Containers', count: availableHouseModels.filter((m: any) => m.series === 'shipping-container' || m.id.includes('shipping-container')).length },
                  ].map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setHouseSeriesFilter(cat.id as any)}
                      className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer flex items-center gap-1.5 ${
                        houseSeriesFilter === cat.id
                          ? 'bg-gray-950 text-white shadow-2xs'
                          : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                      }`}
                    >
                      <span>{cat.label}</span>
                      <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${
                        houseSeriesFilter === cat.id ? 'bg-white/20 text-white' : 'bg-gray-100 text-gray-600'
                      }`}>
                        {cat.count}
                      </span>
                    </button>
                  ))}
                </div>

                {/* Models Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {filteredHouseModels.map((model: any) => {
                    const seriesColorMap: Record<string, { bg: string; text: string; label: string }> = {
                      expandable: { bg: 'bg-orange-50 border-orange-200', text: 'text-orange-700', label: 'Double-Wing Expandable' },
                      'apple-cabin': { bg: 'bg-blue-50 border-blue-200', text: 'text-blue-700', label: 'Apple Cabin Luxury' },
                      'space-capsule': { bg: 'bg-purple-50 border-purple-200', text: 'text-purple-700', label: 'Space Capsule Series' },
                      folding: { bg: 'bg-emerald-50 border-emerald-200', text: 'text-emerald-700', label: 'Folding Fast Assembly' },
                      'shipping-container': { bg: 'bg-amber-50 border-amber-200', text: 'text-amber-800', label: 'ISO Shipping Container' },
                    };
                    const sInfo = seriesColorMap[model.series] || {
                      bg: 'bg-gray-100 border-gray-200',
                      text: 'text-gray-700',
                      label: model.series?.toUpperCase() || 'MODULAR HOUSE',
                    };

                    const snapshotKey = getModelSnapshotKey(model);
                    const snapshotUrl = modelSnapshots[snapshotKey] || getCachedModelSnapshot(model);
                    const displayImageUrl =
                      snapshotUrl ||
                      (failedSnapshots[snapshotKey] ? model.image || model.gallery?.[0] : undefined);

                    return (
                      <div
                        key={model.id}
                        className="bg-white rounded-3xl border border-gray-200 hover:border-orange-300 shadow-xs hover:shadow-md transition-all flex flex-col justify-between overflow-hidden group"
                      >
                        <div>
                          {/* Image Preview Container */}
                          <div className="relative aspect-16/10 bg-[#f4f6fa] overflow-hidden border-b border-gray-100">
                            {displayImageUrl ? (
                              <img
                                src={displayImageUrl}
                                alt={`${model.name} 3D design`}
                                loading="lazy"
                                decoding="async"
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                                onError={() => {
                                  setFailedSnapshots((prev) =>
                                    prev[snapshotKey] ? prev : { ...prev, [snapshotKey]: true }
                                  );
                                }}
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
                            <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-black/10 pointer-events-none" />

                            {/* Badges on top */}
                            <div className="absolute top-3 left-3 flex flex-wrap gap-1.5 items-center">
                              <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase border shadow-2xs ${sInfo.bg} ${sInfo.text}`}>
                                {sInfo.label}
                              </span>
                            </div>

                            <div className="absolute top-3 right-3">
                              <span className="px-2 py-0.5 rounded-lg text-[10px] font-mono font-bold bg-black/80 text-white border border-white/20">
                                {model.leadTime || '10-12 Weeks'}
                              </span>
                            </div>

                            <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-white">
                              <div className="flex items-center gap-2 text-xs font-bold font-mono drop-shadow-sm">
                                <span>{model.sqft} sq ft</span>
                                <span>•</span>
                                <span>{model.areaM2} m²</span>
                              </div>
                              <div className="text-[11px] font-semibold bg-black/60 px-2 py-0.5 rounded-md border border-white/20">
                                {model.bedrooms} Bed • {model.bathrooms} Bath
                              </div>
                            </div>
                          </div>

                          {/* Content Body */}
                          <div className="p-5 space-y-3">
                            <div>
                              <h3 className="text-base font-black text-gray-950 group-hover:text-orange-600 transition-colors">
                                {model.name}
                              </h3>
                              <p className="text-xs text-gray-500 line-clamp-1 mt-0.5 font-medium">
                                {model.tagline || model.description}
                              </p>
                            </div>

                            {/* Dimension details */}
                            <div className="p-2.5 bg-gray-50 rounded-xl border border-gray-100 text-[11px] text-gray-600 space-y-1 font-mono">
                              <div className="flex items-center justify-between">
                                <span className="text-gray-400 font-sans font-bold">Dimensions:</span>
                                <span className="font-semibold text-gray-800">
                                  {model.dimensions?.lengthFt}' × {model.dimensions?.widthFt}' × {model.dimensions?.heightFt}'
                                </span>
                              </div>
                              {model.dimensions?.metricStr && (
                                <div className="text-[10px] text-gray-500 truncate">
                                  {model.dimensions.metricStr}
                                </div>
                              )}
                            </div>

                            {/* Highlights Chips */}
                            {model.includedFeatures && model.includedFeatures.length > 0 && (
                              <div className="space-y-1">
                                <span className="text-[10px] uppercase font-bold text-gray-400 tracking-wider">
                                  Standard Factory Inclusions
                                </span>
                                <div className="flex flex-wrap gap-1">
                                  {model.includedFeatures.slice(0, 2).map((feat: string, idx: number) => (
                                    <span
                                      key={idx}
                                      className="inline-flex items-center gap-1 text-[10px] font-medium bg-gray-100 text-gray-700 px-2 py-0.5 rounded-md truncate max-w-full"
                                    >
                                      <CheckCircle2 className="w-2.5 h-2.5 text-emerald-600 shrink-0" />
                                      <span className="truncate">{feat}</span>
                                    </span>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Card Footer: Price & Actions */}
                        <div className="p-5 pt-0 mt-2">
                          <div className="pt-3 border-t border-gray-100 flex items-center justify-between gap-3">
                            <div>
                              <div className="text-[10px] uppercase font-bold text-gray-400">
                                Factory Base Price
                              </div>
                              <div className="text-lg font-black text-gray-950 font-mono">
                                {formatCurrency(model.basePrice, config.currency)}
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleOpenSpecSheetForModel(model)}
                                className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl border border-gray-200 hover:bg-gray-100 text-gray-700 text-xs font-bold transition-colors cursor-pointer"
                                title="View technical spec sheet and CAD layout"
                              >
                                <FileText className="w-3.5 h-3.5 text-gray-600" />
                                <span>Specs</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleShareConfiguration(`model-${model.id}`, `/configurator?model=${model.id}`)}
                                className="p-2 rounded-xl border border-gray-200 hover:bg-gray-100 text-gray-700 transition-colors cursor-pointer"
                                title="Share this home model link"
                              >
                                {copiedShareKey === `model-${model.id}` ? (
                                  <Check className="w-4 h-4 text-emerald-600" />
                                ) : (
                                  <Share2 className="w-4 h-4 text-gray-600" />
                                )}
                              </button>
                              <Link
                                to={`/configurator?model=${model.id}`}
                                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold text-xs transition-colors shadow-2xs cursor-pointer"
                              >
                                <Box className="w-3.5 h-3.5" />
                                <span>Customize</span>
                              </Link>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* TAB 1: SAVED PROJECTS */}
            {activeTab === 'projects' && (
              <div className="space-y-4">
                {/* Search & Filter Controls */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white p-3.5 rounded-2xl border border-gray-200 shadow-2xs">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search saved projects by name or model..."
                      className="w-full pl-9 pr-4 py-1.5 text-xs rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
                    />
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <Filter className="w-3.5 h-3.5 text-gray-400" />
                    <select
                      value={modelFilter}
                      onChange={(e) => setModelFilter(e.target.value)}
                      className="px-2.5 py-1.5 text-xs font-semibold rounded-xl border border-gray-200 bg-white text-gray-700 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 cursor-pointer"
                    >
                      <option value="all">All Models</option>
                      <option value="expandable">Expandable Modular</option>
                      <option value="capsule">Space Capsule</option>
                      <option value="cabin">Apple Cabin</option>
                      <option value="folding">Folding Container</option>
                    </select>
                  </div>
                </div>

                {filteredProjects.length === 0 ? (
                  <div className="bg-white rounded-3xl border border-dashed border-gray-300 p-10 text-center space-y-4">
                    <div className="w-14 h-14 rounded-2xl bg-orange-50 text-orange-600 flex items-center justify-center mx-auto">
                      <Box className="w-7 h-7" />
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-gray-900">No projects found</h3>
                      <p className="text-xs text-gray-500 max-w-md mx-auto mt-1">
                        {searchQuery || modelFilter !== 'all'
                          ? 'No saved projects match your search criteria. Try resetting filters.'
                          : 'You haven’t saved any custom modular builds yet. Start customizing in 3D to design your first house!'}
                      </p>
                    </div>
                    <Link
                      to="/configurator"
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-orange-600 text-white font-bold text-xs hover:bg-orange-700 transition-all shadow-xs cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Start Customizing in 3D</span>
                    </Link>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                    {filteredProjects.map((project) => {
                      const modelData = BASE_MODELS.find((m) => m.id === project.modelId);
                      const isRenaming = renamingId === project.id;

                      return (
                        <div
                          key={project.id}
                          className="bg-white rounded-3xl border border-gray-200 hover:border-orange-300 shadow-xs hover:shadow-md transition-all flex flex-col justify-between overflow-hidden group"
                        >
                          <div>
                            {/* Card Header Top */}
                            <div className="p-5 pb-3 border-b border-gray-100 flex items-start justify-between gap-3">
                              <div className="min-w-0 flex-1">
                                {isRenaming ? (
                                  <div className="flex items-center gap-1.5">
                                    <input
                                      type="text"
                                      value={renameValue}
                                      onChange={(e) => setRenameValue(e.target.value)}
                                      onKeyDown={(e) => {
                                        if (e.key === 'Enter') handleSaveRename(project.id);
                                        if (e.key === 'Escape') setRenamingId(null);
                                      }}
                                      autoFocus
                                      className="px-2 py-1 text-sm font-bold border border-orange-400 rounded-lg w-full focus:outline-none"
                                    />
                                    <button
                                      type="button"
                                      onClick={() => handleSaveRename(project.id)}
                                      className="p-1.5 bg-orange-600 text-white rounded-lg hover:bg-orange-700 cursor-pointer"
                                    >
                                      <Check className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                ) : (
                                  <div className="flex items-center gap-1.5 group/title">
                                    <h3
                                      onClick={() => handleOpenProjectInConfigurator(project)}
                                      className="font-black text-gray-950 text-base truncate hover:text-orange-600 cursor-pointer transition-colors"
                                      title={project.name}
                                    >
                                      {project.name}
                                    </h3>
                                    <button
                                      type="button"
                                      onClick={() => handleStartRename(project)}
                                      className="opacity-0 group-hover/title:opacity-100 p-1 text-gray-400 hover:text-gray-700 transition-opacity cursor-pointer"
                                      title="Rename project"
                                    >
                                      <Edit2 className="w-3 h-3" />
                                    </button>
                                  </div>
                                )}

                                <div className="flex items-center gap-2 mt-1">
                                  <span className="text-[10px] font-black uppercase tracking-wider bg-orange-100 text-orange-900 border border-orange-200 px-1.5 py-0.5 rounded">
                                    {project.modelName}
                                  </span>
                                  {modelData?.sqft && (
                                    <span className="text-[11px] text-gray-400 font-medium">
                                      {modelData.sqft} sq ft
                                    </span>
                                  )}
                                </div>
                              </div>

                              <div className="text-right shrink-0">
                                <div className="text-base font-extrabold text-gray-900 font-mono">
                                  {formatCurrency(project.totalPrice, config.currency)}
                                </div>
                                <div className="text-[10px] text-gray-400 font-mono mt-0.5">
                                  {new Date(project.savedAt).toLocaleDateString()}
                                </div>
                              </div>
                            </div>

                            {/* Specifications Summary Tags */}
                            <div className="p-5 py-3 space-y-2 bg-gray-50/50">
                              <div className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">
                                Custom Build Specs
                              </div>
                              <div className="flex flex-wrap gap-1.5">
                                {project.state?.wallCladding && (
                                  <span className="text-[10px] px-2 py-0.5 bg-white border border-gray-200 rounded-md text-gray-700 font-medium truncate max-w-[150px]">
                                    Wall: {project.state.wallCladding.replace(/-/g, ' ')}
                                  </span>
                                )}
                                {project.state?.glazing && (
                                  <span className="text-[10px] px-2 py-0.5 bg-white border border-gray-200 rounded-md text-gray-700 font-medium truncate max-w-[150px]">
                                    Glass: {project.state.glazing.replace(/-/g, ' ')}
                                  </span>
                                )}
                                {project.state?.flooring && (
                                  <span className="text-[10px] px-2 py-0.5 bg-white border border-gray-200 rounded-md text-gray-700 font-medium truncate max-w-[150px]">
                                    Floor: {project.state.flooring.replace(/-/g, ' ')}
                                  </span>
                                )}
                                {project.state?.roofOption && (
                                  <span className="text-[10px] px-2 py-0.5 bg-white border border-gray-200 rounded-md text-gray-700 font-medium truncate max-w-[150px]">
                                    Roof: {project.state.roofOption.replace(/-/g, ' ')}
                                  </span>
                                )}
                                {project.state?.layoutBedrooms && (
                                  <span className="text-[10px] px-2 py-0.5 bg-orange-50 border border-orange-200 rounded-md text-orange-800 font-bold">
                                    {project.state.layoutBedrooms} Bed Layout
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          {/* Architectural CAD Blueprint & Specification Sheet Action */}
                          {(() => {
                            const isProjectReserved = Boolean(
                              project.orderId ||
                              orders.some((o) => o.customization.modelId === project.modelId || (project.orderId && o.id === project.orderId))
                            );

                            return (
                              <div className="px-5 py-2.5 bg-gray-50/80 border-t border-gray-100 flex items-center justify-between gap-2 flex-wrap">
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <FileText className={`w-3.5 h-3.5 shrink-0 ${isProjectReserved ? 'text-orange-600' : 'text-gray-400'}`} />
                                  <span className="text-xs font-bold text-gray-800 truncate">
                                    Architectural CAD &amp; Specs
                                  </span>
                                </div>
                                {isProjectReserved ? (
                                  <button
                                    type="button"
                                    onClick={() => setActiveSpecSheetData({ state: project.state, totalPrice: project.totalPrice })}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold text-xs transition-all shadow-xs hover:shadow-sm cursor-pointer shrink-0 active:scale-95"
                                    title="Download official architectural specification sheet and CAD blueprint for this active reserved project"
                                  >
                                    <Download className="w-3.5 h-3.5" />
                                    <span>Download Blueprint (PDF)</span>
                                  </button>
                                ) : (
                                  <div className="flex items-center gap-2">
                                    <span className="text-[10px] text-gray-400 font-medium hidden sm:inline">
                                      Reserved Only
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        navigate(`/configurator?projectId=${project.id}&model=${project.modelId}`);
                                      }}
                                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white hover:bg-orange-50 text-gray-700 hover:text-orange-950 border border-gray-200 hover:border-orange-200 font-bold text-xs transition-all cursor-pointer shrink-0"
                                      title="Official Blueprint & Specs PDF unlocks automatically once this project is reserved with a deposit"
                                    >
                                      <Lock className="w-3 h-3 text-amber-600" />
                                      <span>Reserve to Unlock</span>
                                    </button>
                                  </div>
                                )}
                              </div>
                            );
                          })()}

                          {/* Card Footer Actions */}
                          <div className="p-4 pt-3 border-t border-gray-100 flex items-center justify-between gap-2 bg-white">
                            <button
                              type="button"
                              onClick={() => handleOpenProjectInConfigurator(project)}
                              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold text-xs transition-all shadow-xs hover:shadow-md cursor-pointer"
                            >
                              <Box className="w-3.5 h-3.5" />
                              <span>Open in 3D</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => setActiveSpecSheetData({ state: project.state, totalPrice: project.totalPrice })}
                              className="p-2 text-gray-600 hover:text-orange-700 hover:bg-orange-50 rounded-xl transition-colors cursor-pointer"
                              title="View Technical Specs"
                            >
                              <FileText className="w-3.5 h-3.5" />
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                handleShareConfiguration(
                                  `project-${project.id}`,
                                  `/configurator?projectId=${project.id}&model=${project.modelId}`
                                )
                              }
                              className="p-2 text-gray-600 hover:text-orange-700 hover:bg-orange-50 rounded-xl transition-colors cursor-pointer"
                              title="Share Saved Design Link"
                            >
                              {copiedShareKey === `project-${project.id}` ? (
                                <Check className="w-3.5 h-3.5 text-emerald-600" />
                              ) : (
                                <Share2 className="w-3.5 h-3.5" />
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                setActiveTab('progress');
                              }}
                              className="p-2 text-orange-600 hover:text-orange-700 hover:bg-orange-50 rounded-xl transition-colors cursor-pointer"
                              title="Track Build & Factory Progress"
                            >
                              <Activity className="w-3.5 h-3.5" />
                            </button>

                            <button
                              type="button"
                              onClick={() => handleDuplicate(project.id)}
                              className="p-2 text-gray-500 hover:text-gray-900 hover:bg-gray-100 rounded-xl transition-colors cursor-pointer"
                              title="Duplicate project"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>

                            {deletingId === project.id ? (
                              <div className="flex items-center gap-1 bg-red-50 p-1 rounded-xl border border-red-200">
                                <span className="text-[10px] font-bold text-red-700 px-1">Delete?</span>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteConfirm(project.id)}
                                  className="px-2 py-1 bg-red-600 text-white text-[10px] font-bold rounded-lg hover:bg-red-700 cursor-pointer"
                                >
                                  Yes
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDeletingId(null)}
                                  className="px-1.5 py-1 text-gray-500 hover:text-gray-800 text-[10px] font-bold cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setDeletingId(project.id)}
                                className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-xl transition-colors cursor-pointer"
                                title="Delete project"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* TAB 2: BUILD & DEVELOPMENT PROGRESS TRACKER */}
            {activeTab === 'progress' && (
              <CustomerProgressTracker
                orders={orders}
                selectedOrderId={selectedProgressOrderId}
                onSelectOrder={setSelectedProgressOrderId}
                currency={config.currency}
                onDownloadBlueprint={handleDownloadOrderBlueprint}
              />
            )}

            {/* TAB 3: RESERVATIONS & ORDERS */}
            {activeTab === 'orders' && (
              <div className="space-y-4">
                {orders.length === 0 ? (
                  <div className="bg-white rounded-3xl border border-dashed border-gray-300 p-10 text-center space-y-4">
                    <div className="w-14 h-14 rounded-2xl bg-orange-50 text-orange-600 flex items-center justify-center mx-auto">
                      <Truck className="w-7 h-7" />
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-gray-900">No Active Reservations</h3>
                      <p className="text-xs text-gray-500 max-w-md mx-auto mt-1">
                        When you reserve a factory production slot after customizing your home, your order status,
                        engineering checks, and estimated dispatch dates will appear here.
                      </p>
                    </div>
                    <Link
                      to="/configurator"
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-orange-600 text-white font-bold text-xs hover:bg-orange-700 transition-all shadow-xs cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Reserve Production Slot in 3D</span>
                    </Link>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {orders.map((order) => {
                      const statusMap: Record<string, { label: string; bg: string; text: string }> = {
                        deposit_received: { label: 'Deposit Confirmed', bg: 'bg-emerald-50 border-emerald-200', text: 'text-emerald-700' },
                        engineering_review: { label: 'Engineering Review', bg: 'bg-blue-50 border-blue-200', text: 'text-blue-700' },
                        production_scheduled: { label: 'Production Scheduled', bg: 'bg-amber-50 border-amber-200', text: 'text-amber-700' },
                        in_assembly: { label: 'In Factory Assembly', bg: 'bg-orange-50 border-orange-200', text: 'text-orange-700' },
                        freight_transit: { label: 'Dispatch & Transit', bg: 'bg-purple-50 border-purple-200', text: 'text-purple-700' },
                        completed: { label: 'Delivered & Installed', bg: 'bg-emerald-50 border-emerald-200', text: 'text-emerald-700' },
                      };

                      const currentStatus = statusMap[order.status] || {
                        label: order.status.replace(/_/g, ' '),
                        bg: 'bg-gray-50 border-gray-200',
                        text: 'text-gray-700',
                      };

                      const paymentSummary = getOrderPaymentSummary(order, paymentPlansCfg);
                      const isLedgerExpanded = Boolean(expandedLedgerIds[order.id]);
                      const planBadgeMeta =
                        paymentSummary.planType === 'full'
                          ? {
                              label: 'Full Turnkey Payment',
                              className: 'bg-blue-100 text-blue-800 border border-blue-200',
                              subtitle:
                                'Single turnkey invoice covering house, freight, port clearing, and assembly',
                            }
                          : paymentSummary.planType === 'bank_mortgage'
                          ? {
                              label: `Bank Mortgage (${order.pricing.financingDetails?.providerName || 'Partner Bank'})`,
                              className: 'bg-indigo-100 text-indigo-800 border border-indigo-200',
                              subtitle:
                                'Track buyer down payment escrow & remaining balance alongside bank underwriting',
                            }
                          : paymentSummary.planType === 'gov_scheme'
                          ? {
                              label: 'Government Housing Scheme (NHF)',
                              className: 'bg-emerald-100 text-emerald-800 border border-emerald-200',
                              subtitle:
                                'Track beneficiary down payment, subsidized principal & remaining balance',
                            }
                          : {
                              label: `Milestone Payment Plan (${paymentSummary.milestones.length} Stages)`,
                              className: 'bg-orange-100 text-orange-800 border border-orange-200',
                              subtitle:
                                'Track payments stage by stage, view remaining stage balances, and pay anytime',
                            };

                      return (
                        <div
                          key={order.id}
                          className="bg-white rounded-3xl border border-gray-200 p-6 shadow-xs hover:shadow-md transition-all"
                        >
                          {paymentSuccessToast?.orderId === order.id && (
                            <div className="mb-4 p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                              <div className="flex items-center gap-2">
                                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                                <span>
                                  <strong>Payment Confirmed:</strong>{' '}
                                  {formatCurrency(paymentSuccessToast.amountUsd, config.currency, {
                                    ratesMap: config.exchangeRates,
                                  })}{' '}
                                  credited (Ref:{' '}
                                  <span className="font-mono font-bold">{paymentSuccessToast.reference}</span>).
                                  Remaining balance:{' '}
                                  <strong>
                                    {formatCurrency(paymentSuccessToast.remainingUsd, config.currency, {
                                      ratesMap: config.exchangeRates,
                                    })}
                                  </strong>
                                  .
                                </span>
                              </div>
                            </div>
                          )}

                          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-gray-100">
                            <div>
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-mono font-bold text-xs bg-gray-100 text-gray-800 px-2 py-0.5 rounded border border-gray-200">
                                  {order.id}
                                </span>
                                {(order.isSpecialRequest || order.id.startsWith('SR-')) && (
                                  <span className="px-2.5 py-0.5 rounded-full text-xs font-black bg-amber-100 text-amber-900 border border-amber-300 flex items-center gap-1">
                                    Special Request
                                  </span>
                                )}
                                <span
                                  className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${currentStatus.bg} ${currentStatus.text}`}
                                >
                                  {order.isSpecialRequest ? 'Pending Review' : currentStatus.label}
                                </span>
                              </div>
                              <h3 className="text-lg font-black text-gray-950 mt-1">
                                {order.customization.modelName}
                              </h3>
                              <p className="text-xs text-gray-500">
                                Placed on {new Date(order.createdAt).toLocaleDateString()} • Target Delivery: {order.estimatedDeliveryDate || 'Q2 2026'}
                              </p>
                              {order.specialRequestDetails && (
                                <div className="mt-2 p-2.5 bg-amber-50/70 border border-amber-200 rounded-2xl text-xs space-y-1">
                                  <div className="font-bold text-amber-900">
                                    Special Specifications: {order.specialRequestDetails.requestedSeries} ({order.specialRequestDetails.desiredDimensions})
                                  </div>
                                  {order.specialRequestDetails.customRequirements && (
                                    <p className="text-gray-600 italic text-[11px]">"{order.specialRequestDetails.customRequirements}"</p>
                                  )}
                                </div>
                              )}
                            </div>

                            <div className="text-left md:text-right">
                              <div className="text-xs font-bold text-gray-400 uppercase tracking-wider">
                                Total Build Investment
                              </div>
                              <div className="text-xl font-black text-gray-900 font-mono mt-0.5">
                                {formatCurrency(paymentSummary.contractTotalUsd, config.currency, {
                                  ratesMap: config.exchangeRates,
                                })}
                              </div>
                              <div className="flex flex-wrap md:justify-end items-center gap-x-3 gap-y-0.5 mt-1 text-xs">
                                <span className="font-semibold text-emerald-600">
                                  Paid:{' '}
                                  {formatCurrency(paymentSummary.totalPaidUsd, config.currency, {
                                    ratesMap: config.exchangeRates,
                                  })}
                                </span>
                                <span className="text-gray-300">•</span>
                                <span
                                  className={`font-bold ${
                                    paymentSummary.remainingBalanceUsd <= 0
                                      ? 'text-emerald-700'
                                      : 'text-orange-600'
                                  }`}
                                >
                                  Balance:{' '}
                                  {paymentSummary.remainingBalanceUsd <= 0
                                    ? 'Settled'
                                    : formatCurrency(paymentSummary.remainingBalanceUsd, config.currency, {
                                        ratesMap: config.exchangeRates,
                                      })}
                                </span>
                              </div>
                            </div>
                          </div>

                          {/* Order Details & Logistics */}
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 py-4 text-xs border-b border-gray-100">
                            <div className="space-y-1">
                              <span className="font-bold text-gray-400 uppercase text-[10px]">Delivery Destination</span>
                              <p className="text-gray-800 font-medium">
                                {order.customer.deliveryAddress}, ZIP {order.customer.zipCode}
                              </p>
                              <p className="text-gray-500">Land Status: {order.customer.landStatus === 'own-land' ? 'Land Owned' : 'Permits / In Progress'}</p>
                            </div>

                            <div className="space-y-1">
                              <span className="font-bold text-gray-400 uppercase text-[10px]">Architectural Highlights</span>
                              <p className="text-gray-700 truncate">Cladding: {order.customization.wallCladdingName}</p>
                              <p className="text-gray-700 truncate">Glazing: {order.customization.glazingName}</p>
                              <p className="text-gray-700 truncate">Roof: {order.customization.roofName}</p>
                            </div>

                            <div className="space-y-1.5 md:text-right flex flex-col md:items-end justify-center">
                              <button
                                type="button"
                                onClick={() => handleDownloadOrderBlueprint(order)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-bold text-xs transition-all shadow-xs cursor-pointer active:scale-95"
                                title="Download official architectural CAD blueprint and engineering specification sheet PDF for this active reserved order"
                              >
                                <Download className="w-3.5 h-3.5" />
                                <span>Download Blueprint (PDF)</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedProgressOrderId(order.id);
                                  setActiveTab('progress');
                                }}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold text-xs transition-colors cursor-pointer shadow-2xs"
                              >
                                <Activity className="w-3.5 h-3.5 text-white" />
                                <span>Track Progress ({order.progress?.progressPercent ?? 25}%)</span>
                              </button>
                              <div className="flex items-center gap-1.5 flex-wrap md:justify-end">
                                <button
                                  type="button"
                                  onClick={() => handleDownloadOrderBlueprint(order)}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-gray-200 hover:bg-gray-50 text-gray-800 font-bold text-xs transition-colors cursor-pointer"
                                  title="View full technical specs"
                                >
                                  <FileText className="w-3.5 h-3.5 text-orange-600" />
                                  <span>Specs</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleShareConfiguration(
                                      `order-${order.id}`,
                                      `/configurator?model=${order.customization.modelId}`
                                    )
                                  }
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-gray-200 hover:bg-gray-50 text-gray-800 font-bold text-xs transition-colors cursor-pointer"
                                  title="Copy shareable link for this configuration"
                                >
                                  {copiedShareKey === `order-${order.id}` ? (
                                    <>
                                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                                      <span className="text-emerald-700">Copied</span>
                                    </>
                                  ) : (
                                    <>
                                      <Share2 className="w-3.5 h-3.5 text-gray-500" />
                                      <span>Share</span>
                                    </>
                                  )}
                                </button>
                                <Link
                                  to={`/configurator?model=${order.customization.modelId}`}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-gray-200 hover:bg-gray-50 text-gray-800 font-bold text-xs transition-colors cursor-pointer"
                                >
                                  <Box className="w-3.5 h-3.5 text-orange-600" />
                                  <span>Inspect Model in 3D</span>
                                </Link>
                              </div>
                            </div>
                          </div>

                          {/* PAYMENT PLAN TRACKING, BALANCE & ADDITIONAL DEPOSITS */}
                          <div className="mt-4 pt-4 border-t border-gray-100 space-y-4">
                            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                              <div className="space-y-1">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <CreditCard className="w-4 h-4 text-orange-600" />
                                  <span className="font-extrabold text-xs text-gray-950 uppercase tracking-wider">
                                    Payment Plan &amp; Balance Tracker
                                  </span>
                                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${planBadgeMeta.className}`}>
                                    {planBadgeMeta.label}
                                  </span>
                                </div>
                                <p className="text-[11px] text-gray-500 font-medium">
                                  {planBadgeMeta.subtitle}
                                </p>
                              </div>

                              <div className="flex items-center gap-2 shrink-0 flex-wrap">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedLedgerIds((prev) => ({
                                      ...prev,
                                      [order.id]: !prev[order.id],
                                    }))
                                  }
                                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-gray-200 hover:bg-gray-50 text-gray-700 font-bold text-xs transition-colors cursor-pointer"
                                >
                                  <Receipt className="w-3.5 h-3.5 text-gray-500" />
                                  <span>
                                    History ({paymentSummary.paymentHistory.length})
                                  </span>
                                </button>

                                {paymentSummary.remainingBalanceUsd > 0 ? (
                                  <button
                                    type="button"
                                    onClick={() => openPaymentModal(order)}
                                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold text-xs transition-all shadow-xs cursor-pointer active:scale-95"
                                  >
                                    <Wallet className="w-3.5 h-3.5" />
                                    <span>Make Payment / Deposit</span>
                                  </button>
                                ) : (
                                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 font-extrabold text-xs">
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                    <span>Contract Paid in Full</span>
                                  </span>
                                )}
                              </div>
                            </div>

                            {/* Contract Balance Progress Summary Bar */}
                            <div className="p-3.5 rounded-2xl bg-gray-50/90 border border-gray-200/80 space-y-2.5">
                              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                                <div>
                                  <div className="text-[10px] font-bold uppercase text-gray-400">
                                    Contract Total
                                  </div>
                                  <div className="font-mono font-black text-gray-900 mt-0.5">
                                    {formatCurrency(paymentSummary.contractTotalUsd, config.currency, {
                                      ratesMap: config.exchangeRates,
                                    })}
                                  </div>
                                </div>
                                <div>
                                  <div className="text-[10px] font-bold uppercase text-gray-400">
                                    Total Paid &amp; Deposits
                                  </div>
                                  <div className="font-mono font-black text-emerald-700 mt-0.5">
                                    {formatCurrency(paymentSummary.totalPaidUsd, config.currency, {
                                      ratesMap: config.exchangeRates,
                                    })}
                                  </div>
                                </div>
                                <div>
                                  <div className="text-[10px] font-bold uppercase text-gray-400">
                                    Remaining Balance
                                  </div>
                                  <div
                                    className={`font-mono font-black mt-0.5 ${
                                      paymentSummary.remainingBalanceUsd <= 0
                                        ? 'text-emerald-700'
                                        : 'text-orange-600'
                                    }`}
                                  >
                                    {formatCurrency(paymentSummary.remainingBalanceUsd, config.currency, {
                                      ratesMap: config.exchangeRates,
                                    })}
                                  </div>
                                </div>
                                <div>
                                  <div className="text-[10px] font-bold uppercase text-gray-400">
                                    Settlement Progress
                                  </div>
                                  <div className="font-mono font-black text-gray-900 mt-0.5">
                                    {paymentSummary.paidPercent}% Paid
                                  </div>
                                </div>
                              </div>

                              <div className="w-full h-2 bg-gray-200 rounded-full overflow-hidden">
                                <div
                                  className={`h-full rounded-full transition-all duration-500 ${
                                    paymentSummary.paidPercent >= 100
                                      ? 'bg-emerald-600'
                                      : 'bg-gradient-to-r from-orange-500 to-emerald-500'
                                  }`}
                                  style={{ width: `${paymentSummary.paidPercent}%` }}
                                />
                              </div>
                            </div>

                            {/* Plan-Specific Breakdown */}
                            {paymentSummary.planType === 'full' ? (
                              <div className="p-4 bg-blue-50/50 rounded-2xl border border-blue-200/80 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                                <div className="space-y-1">
                                  <div className="text-xs font-bold text-gray-900">
                                    Consolidated Turnkey Settlement
                                  </div>
                                  <p className="text-[11px] text-gray-600 max-w-xl">
                                    Pay the remaining turnkey invoice balance at once or submit partial escrow deposits toward your consolidated contract before factory dispatch.
                                  </p>
                                </div>
                                {paymentSummary.remainingBalanceUsd > 0 && (
                                  <div className="flex items-center gap-2 shrink-0 flex-wrap">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        openPaymentModal(order, {
                                          suggestedUsd: Math.round(paymentSummary.remainingBalanceUsd * 0.25),
                                        })
                                      }
                                      className="px-3 py-1.5 rounded-xl bg-white hover:bg-gray-50 border border-gray-200 text-gray-800 text-xs font-bold cursor-pointer"
                                    >
                                      Add Deposit
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        openPaymentModal(order, {
                                          suggestedUsd: paymentSummary.remainingBalanceUsd,
                                        })
                                      }
                                      className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer shadow-2xs"
                                    >
                                      Pay Full Balance ({formatCurrency(paymentSummary.remainingBalanceUsd, config.currency, { ratesMap: config.exchangeRates })})
                                    </button>
                                  </div>
                                )}
                              </div>
                            ) : paymentSummary.planType === 'bank_mortgage' ? (
                              <div className="p-4 bg-blue-50/70 rounded-2xl border border-blue-200 space-y-3">
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                  <div className="space-y-1">
                                    <div className="text-xs font-bold text-blue-950 flex items-center gap-1.5 flex-wrap">
                                      <span>Bank Mortgage Pre-Qualification Facility</span>
                                      <span className="text-[10px] font-mono bg-blue-100 text-blue-800 px-2 py-0.5 rounded font-bold">
                                        {order.pricing.financingDetails?.providerName || 'Partner Bank'}
                                      </span>
                                    </div>
                                    <p className="text-[11px] text-gray-600 max-w-xl leading-relaxed">
                                      Buyer Down Payment Requirement: {order.pricing.financingDetails?.downPaymentPercent || 20}% (
                                      {formatCurrency(paymentSummary.downPaymentTargetUsd, config.currency, {
                                        ratesMap: config.exchangeRates,
                                      })}
                                      ) • Financed Principal:{' '}
                                      {formatCurrency(paymentSummary.financedPrincipalUsd, config.currency, {
                                        ratesMap: config.exchangeRates,
                                      })}{' '}
                                      over {order.pricing.financingDetails?.tenureYears || 15} years.
                                    </p>
                                  </div>
                                  <div className="text-left sm:text-right shrink-0">
                                    <div className="text-[10px] font-bold text-blue-700 uppercase">
                                      Est. Monthly Installment
                                    </div>
                                    <div className="text-base font-black text-blue-950 font-mono">
                                      ~{formatCurrency(order.pricing.financingDetails?.estimatedMonthlyPayment || Math.round(order.pricing.totalPrice * 0.015), config.currency, { ratesMap: config.exchangeRates })}/mo
                                    </div>
                                  </div>
                                </div>

                                {/* Buyer Down Payment Progress */}
                                <div className="p-3 bg-white/80 rounded-xl border border-blue-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                  <div className="flex-1 space-y-1.5">
                                    <div className="flex items-center justify-between text-[11px]">
                                      <span className="font-bold text-gray-800">
                                        Buyer Down Payment Escrow ({paymentSummary.downPaymentPercentComplete}%)
                                      </span>
                                      <span className="font-mono font-bold text-blue-900">
                                        Paid {formatCurrency(paymentSummary.downPaymentPaidUsd, config.currency, { ratesMap: config.exchangeRates })} / {formatCurrency(paymentSummary.downPaymentTargetUsd, config.currency, { ratesMap: config.exchangeRates })}
                                      </span>
                                    </div>
                                    <div className="w-full h-1.5 bg-blue-100 rounded-full overflow-hidden">
                                      <div
                                        className="h-full bg-blue-600 rounded-full transition-all"
                                        style={{ width: `${paymentSummary.downPaymentPercentComplete}%` }}
                                      />
                                    </div>
                                  </div>

                                  {paymentSummary.remainingBalanceUsd > 0 && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        openPaymentModal(order, {
                                          suggestedUsd:
                                            paymentSummary.downPaymentRemainingUsd > 0
                                              ? paymentSummary.downPaymentRemainingUsd
                                              : paymentSummary.remainingBalanceUsd,
                                        })
                                      }
                                      className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shrink-0 cursor-pointer"
                                    >
                                      {paymentSummary.downPaymentRemainingUsd > 0
                                        ? `Pay Down Payment (${formatCurrency(paymentSummary.downPaymentRemainingUsd, config.currency, { ratesMap: config.exchangeRates })})`
                                        : 'Add Equity / Bank Tranche'}
                                    </button>
                                  )}
                                </div>
                              </div>
                            ) : paymentSummary.planType === 'gov_scheme' ? (
                              <div className="p-4 bg-emerald-50/70 rounded-2xl border border-emerald-200 space-y-3">
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                  <div className="space-y-1">
                                    <div className="text-xs font-bold text-emerald-950 flex items-center gap-1.5 flex-wrap">
                                      <span>National Housing and Mortgage Fund (NHF) Intake</span>
                                      <span className="text-[10px] font-mono bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded font-bold">
                                        11.5% Subsidized
                                      </span>
                                    </div>
                                    <p className="text-[11px] text-gray-600 max-w-xl leading-relaxed">
                                      Required Equity Down Payment: {order.pricing.financingDetails?.downPaymentPercent || 15}% (
                                      {formatCurrency(paymentSummary.downPaymentTargetUsd, config.currency, {
                                        ratesMap: config.exchangeRates,
                                      })}
                                      ) • Subsidized Principal:{' '}
                                      {formatCurrency(paymentSummary.financedPrincipalUsd, config.currency, {
                                        ratesMap: config.exchangeRates,
                                      })}{' '}
                                      over {order.pricing.financingDetails?.tenureYears || 20} years.
                                    </p>
                                  </div>
                                  <div className="text-left sm:text-right shrink-0">
                                    <div className="text-[10px] font-bold text-emerald-700 uppercase">
                                      Concessional Monthly
                                    </div>
                                    <div className="text-base font-black text-emerald-950 font-mono">
                                      ~{formatCurrency(order.pricing.financingDetails?.estimatedMonthlyPayment || Math.round(order.pricing.totalPrice * 0.011), config.currency, { ratesMap: config.exchangeRates })}/mo
                                    </div>
                                  </div>
                                </div>

                                <div className="p-3 bg-white/80 rounded-xl border border-emerald-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                  <div className="flex-1 space-y-1.5">
                                    <div className="flex items-center justify-between text-[11px]">
                                      <span className="font-bold text-gray-800">
                                        Beneficiary Down Payment Progress ({paymentSummary.downPaymentPercentComplete}%)
                                      </span>
                                      <span className="font-mono font-bold text-emerald-900">
                                        Paid {formatCurrency(paymentSummary.downPaymentPaidUsd, config.currency, { ratesMap: config.exchangeRates })} / {formatCurrency(paymentSummary.downPaymentTargetUsd, config.currency, { ratesMap: config.exchangeRates })}
                                      </span>
                                    </div>
                                    <div className="w-full h-1.5 bg-emerald-100 rounded-full overflow-hidden">
                                      <div
                                        className="h-full bg-emerald-600 rounded-full transition-all"
                                        style={{ width: `${paymentSummary.downPaymentPercentComplete}%` }}
                                      />
                                    </div>
                                  </div>

                                  {paymentSummary.remainingBalanceUsd > 0 && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        openPaymentModal(order, {
                                          suggestedUsd:
                                            paymentSummary.downPaymentRemainingUsd > 0
                                              ? paymentSummary.downPaymentRemainingUsd
                                              : paymentSummary.remainingBalanceUsd,
                                        })
                                      }
                                      className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shrink-0 cursor-pointer"
                                    >
                                      {paymentSummary.downPaymentRemainingUsd > 0
                                        ? `Pay Down Payment (${formatCurrency(paymentSummary.downPaymentRemainingUsd, config.currency, { ratesMap: config.exchangeRates })})`
                                        : 'Add Scheme Deposit'}
                                    </button>
                                  )}
                                </div>
                              </div>
                            ) : (
                              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                                {paymentSummary.milestones.map((ms) => {
                                  const isPaid = ms.status === 'paid';
                                  const isPartial = ms.status === 'partial';
                                  const isDueNow = ms.status === 'due_now';
                                  const stagePct =
                                    ms.amount > 0
                                      ? Math.min(100, Math.round((ms.paidAmount / ms.amount) * 100))
                                      : 0;

                                  const themeClasses =
                                    isPaid
                                      ? 'bg-emerald-50/70 border-emerald-200'
                                      : isDueNow || isPartial
                                      ? 'bg-orange-50/70 border-orange-200'
                                      : 'bg-gray-50/80 border-gray-200';

                                  const StageIcon =
                                    ms.stageKey === 'international_freight'
                                      ? Ship
                                      : ms.stageKey === 'clearing_transport'
                                      ? Truck
                                      : ms.stageKey === 'installation'
                                      ? Wrench
                                      : Home;

                                  return (
                                    <div
                                      key={ms.id}
                                      className={`p-3.5 rounded-2xl border flex flex-col justify-between transition-all ${themeClasses}`}
                                    >
                                      <div>
                                        <div className="flex items-center justify-between gap-2">
                                          <span
                                            className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded ${
                                              isPaid
                                                ? 'bg-emerald-100 text-emerald-800'
                                                : isPartial
                                                ? 'bg-amber-100 text-amber-800'
                                                : isDueNow
                                                ? 'bg-orange-100 text-orange-800'
                                                : 'bg-gray-200 text-gray-700'
                                            }`}
                                          >
                                            Stage {ms.stageNumber}
                                          </span>
                                          <StageIcon
                                            className={`w-3.5 h-3.5 ${
                                              isPaid
                                                ? 'text-emerald-600'
                                                : isDueNow || isPartial
                                                ? 'text-orange-600'
                                                : 'text-gray-400'
                                            }`}
                                          />
                                        </div>

                                        <div className="font-extrabold text-xs text-gray-950 mt-1.5 line-clamp-2">
                                          {ms.title.replace(/^\d+\.\s*/, '')}
                                        </div>
                                        <p className="text-[10px] text-gray-500 mt-0.5 leading-snug line-clamp-2">
                                          {ms.timing || ms.description}
                                        </p>
                                      </div>

                                      <div className="pt-2.5 mt-2.5 border-t border-black/10 space-y-2">
                                        <div className="flex items-baseline justify-between gap-1">
                                          <span className="text-[10px] text-gray-500 font-semibold">
                                            Stage Total:
                                          </span>
                                          <span className="text-sm font-black text-gray-950 font-mono">
                                            {formatCurrency(ms.amount, config.currency, {
                                              ratesMap: config.exchangeRates,
                                            })}
                                          </span>
                                        </div>

                                        <div className="w-full h-1.5 bg-black/10 rounded-full overflow-hidden">
                                          <div
                                            className={`h-full rounded-full transition-all ${
                                              isPaid ? 'bg-emerald-600' : 'bg-orange-500'
                                            }`}
                                            style={{ width: `${stagePct}%` }}
                                          />
                                        </div>

                                        <div className="flex items-center justify-between text-[10px]">
                                          <span className="text-emerald-700 font-bold">
                                            Paid:{' '}
                                            {formatCurrency(ms.paidAmount, config.currency, {
                                              ratesMap: config.exchangeRates,
                                            })}
                                          </span>
                                          <span
                                            className={`font-bold ${
                                              isPaid ? 'text-emerald-700' : 'text-orange-700'
                                            }`}
                                          >
                                            {isPaid
                                              ? 'Settled'
                                              : `Due: ${formatCurrency(ms.remainingAmount, config.currency, {
                                                  ratesMap: config.exchangeRates,
                                                })}`}
                                          </span>
                                        </div>

                                        {isPaid ? (
                                          <div className="text-[10px] font-bold text-emerald-700 flex items-center gap-1 pt-0.5">
                                            <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" />
                                            <span>Paid in Full</span>
                                          </div>
                                        ) : (
                                          <button
                                            type="button"
                                            onClick={() =>
                                              openPaymentModal(order, {
                                                milestoneId: ms.id,
                                                suggestedUsd: ms.remainingAmount,
                                              })
                                            }
                                            className="w-full py-1.5 px-2.5 rounded-xl bg-gray-950 hover:bg-orange-600 text-white text-[11px] font-bold transition-colors cursor-pointer flex items-center justify-center gap-1"
                                          >
                                            <Plus className="w-3 h-3" />
                                            <span>
                                              {isPartial
                                                ? 'Pay Remaining Stage'
                                                : 'Pay Stage / Deposit'}
                                            </span>
                                          </button>
                                        )}
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            )}

                            {/* Recorded Payment & Deposit Ledger */}
                            {isLedgerExpanded && (
                              <div className="p-4 bg-white rounded-2xl border border-gray-200 space-y-2.5">
                                <div className="flex items-center justify-between">
                                  <div className="flex items-center gap-1.5 text-xs font-black text-gray-900 uppercase tracking-wider">
                                    <Receipt className="w-3.5 h-3.5 text-orange-600" />
                                    <span>Payment &amp; Deposit Receipts</span>
                                  </div>
                                  <span className="text-[11px] font-mono text-gray-500">
                                    {paymentSummary.paymentHistory.length} recorded
                                  </span>
                                </div>

                                {paymentSummary.paymentHistory.length === 0 ? (
                                  <p className="text-xs text-gray-500 py-2">
                                    No deposits recorded yet. Use "Make Payment / Deposit" to log your first installment.
                                  </p>
                                ) : (
                                  <div className="divide-y divide-gray-100">
                                    {paymentSummary.paymentHistory.map((tx) => (
                                      <div
                                        key={tx.id}
                                        className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                                      >
                                        <div className="space-y-0.5 min-w-0">
                                          <div className="flex items-center gap-2 flex-wrap">
                                            <span className="font-bold text-gray-900">
                                              {tx.milestoneTitle || 'Order Payment'}
                                            </span>
                                            <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 font-mono text-[10px] font-bold">
                                              {tx.reference}
                                            </span>
                                          </div>
                                          <div className="text-[11px] text-gray-500 flex items-center gap-2 flex-wrap">
                                            <span>{new Date(tx.recordedAt).toLocaleString()}</span>
                                            <span>•</span>
                                            <span>{tx.channel}</span>
                                            {tx.note && (
                                              <>
                                                <span>•</span>
                                                <span className="italic truncate max-w-xs">{tx.note}</span>
                                              </>
                                            )}
                                          </div>
                                        </div>
                                        <div className="text-left sm:text-right shrink-0">
                                          <div className="font-mono font-black text-emerald-700">
                                            +
                                            {formatCurrency(tx.amountUsd, config.currency, {
                                              ratesMap: config.exchangeRates,
                                            })}
                                          </div>
                                          <div className="text-[10px] text-emerald-600 font-bold uppercase">
                                            Confirmed
                                          </div>
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>

                          {/* ORDER ACTIVITIES & FACTORY TIMELINE */}
                          <div className="mt-4 pt-4 border-t border-gray-100 bg-[#FAFBFD] -mx-6 -mb-6 p-6 rounded-b-3xl">
                            <div className="flex items-center justify-between mb-3">
                              <div className="flex items-center gap-2">
                                <Activity className="w-4 h-4 text-orange-600" />
                                <span className="text-xs font-black text-gray-900 uppercase tracking-wider">
                                  Order Activities &amp; Factory Status
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedProgressOrderId(order.id);
                                  setActiveTab('progress');
                                }}
                                className="text-xs font-bold text-orange-600 hover:text-orange-700 flex items-center gap-1 cursor-pointer"
                              >
                                <span>View Full Activity Feed</span>
                                <ChevronRight className="w-3.5 h-3.5" />
                              </button>
                            </div>

                            {/* Progress bar */}
                            <div className="space-y-1.5">
                              <div className="flex items-center justify-between text-xs">
                                <span className="font-bold text-gray-800">
                                  {order.progress?.currentStageName || 'Engineering Permitting & Chassis Fabrication'}
                                </span>
                                <span className="font-mono font-extrabold text-orange-600">
                                  {order.progress?.progressPercent ?? 25}% Complete
                                </span>
                              </div>
                              <div className="w-full h-2.5 bg-gray-200 rounded-full overflow-hidden">
                                <div
                                  className="h-full bg-gradient-to-r from-orange-500 to-amber-500 rounded-full transition-all duration-700"
                                  style={{ width: `${order.progress?.progressPercent ?? 25}%` }}
                                />
                              </div>
                            </div>

                            {/* Mini Activity Logs Feed */}
                            <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                              <div className="flex items-start gap-2 p-2 bg-white rounded-xl border border-gray-200/80">
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                                <div className="text-gray-700">
                                  <span className="font-bold text-gray-950 block">CAD Blueprint &amp; Permit Package Approved</span>
                                  <span className="text-[10px] text-gray-400">Engineering seal verified for {order.customer.deliveryAddress || 'Customer Site'}</span>
                                </div>
                              </div>

                              <div className="flex items-start gap-2 p-2 bg-white rounded-xl border border-gray-200/80">
                                <Activity className="w-3.5 h-3.5 text-orange-600 shrink-0 mt-0.5" />
                                <div className="text-gray-700">
                                  <span className="font-bold text-gray-950 block">Chassis Welding &amp; Galvanization in Assembly</span>
                                  <span className="text-[10px] text-gray-400">Heavy-duty Q235 steel frame anti-corrosion dipping complete</span>
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* TAB 3: ACCOUNT & SETTINGS */}
            {activeTab === 'account' && (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 bg-white rounded-3xl border border-gray-200 p-6 sm:p-8 space-y-6">
                  <div>
                    <h2 className="text-lg font-black text-gray-950">Profile Details</h2>
                    <p className="text-xs text-gray-500 mt-0.5">
                      Keep your contact info up to date for production delivery notices and design consultations.
                    </p>
                  </div>

                  {profileMessage && (
                    <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs font-semibold text-emerald-700 flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>{profileMessage}</span>
                    </div>
                  )}

                  <div className="space-y-4">
                    <div>
                      <label className="block text-xs font-bold text-gray-700 mb-1">Full Name</label>
                      <input
                        type="text"
                        value={editFullName}
                        onChange={(e) => setEditFullName(e.target.value)}
                        className="w-full px-3.5 py-2 text-xs sm:text-sm rounded-xl border border-gray-300 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-gray-700 mb-1">Email Address</label>
                      <input
                        type="email"
                        disabled
                        value={currentUser.email}
                        className="w-full px-3.5 py-2 text-xs sm:text-sm rounded-xl border border-gray-200 bg-gray-50 text-gray-500 cursor-not-allowed"
                      />
                      <span className="text-[10px] text-gray-400 mt-1 block">
                        Verified authentication email tied to your Firebase account.
                      </span>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-gray-700 mb-1">Phone Number (Optional)</label>
                      <input
                        type="tel"
                        value={editPhone}
                        onChange={(e) => setEditPhone(e.target.value)}
                        placeholder="(555) 000-0000"
                        className="w-full px-3.5 py-2 text-xs sm:text-sm rounded-xl border border-gray-300 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
                      />
                    </div>

                    <button
                      type="button"
                      onClick={handleSaveProfile}
                      className="px-5 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold text-xs transition-all shadow-xs cursor-pointer"
                    >
                      Save Changes
                    </button>
                  </div>
                </div>

                {/* Sidebar Info Card */}
                <div className="bg-white rounded-3xl border border-gray-200 p-6 sm:p-8 space-y-5">
                  <div>
                    <h3 className="text-sm font-bold text-gray-950 uppercase tracking-wider">
                      Security & Platform
                    </h3>
                    <p className="text-xs text-gray-500 mt-1">
                      10Apples modular platform authentication is powered by Google Firebase.
                    </p>
                  </div>

                  <div className="space-y-3 pt-2">
                    <div className="p-3 bg-gray-50 rounded-xl border border-gray-100 flex items-center justify-between text-xs">
                      <span className="font-semibold text-gray-700">Database Connection</span>
                      <span className="font-bold text-emerald-600 flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Cloud Firestore
                      </span>
                    </div>

                    <div className="p-3 bg-gray-50 rounded-xl border border-gray-100 flex items-center justify-between text-xs">
                      <span className="font-semibold text-gray-700">Session ID</span>
                      <span className="font-mono text-[10px] text-gray-500 truncate max-w-[120px]">
                        {currentUser.id}
                      </span>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-gray-100">
                    <button
                      type="button"
                      onClick={logout}
                      className="w-full py-2.5 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 font-bold text-xs transition-colors flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>Sign Out from All Devices</span>
                    </button>
                  </div>
                </div>
              </div>
            )}
              </div>
            </div>
          )}
        </main>

      {/* Official Technical Spec Sheet / CAD Blueprint Modal */}
      {activeSpecSheetData && (
        <SpecSheetModal
          state={activeSpecSheetData.state}
          totalPrice={activeSpecSheetData.totalPrice}
          onClose={() => setActiveSpecSheetData(null)}
        />
      )}

      {/* Make Payment / Additional Deposit Modal */}
      {paymentModalOrder && (() => {
        const modalSummary = getOrderPaymentSummary(paymentModalOrder, paymentPlansCfg);
        const activeCurr = normalizeCurrency(config.currency);
        const currSymbol = getCurrencySymbol(activeCurr);
        const selectedStage = paymentTargetMilestoneId
          ? modalSummary.milestones.find((m) => m.id === paymentTargetMilestoneId)
          : undefined;

        const MIN_PAYMENT_GHS = 100;
        const activeRate = getExchangeRate(activeCurr, config.exchangeRates);
        const ghsRate = getExchangeRate('GHS', config.exchangeRates);
        const minPaymentUsd = MIN_PAYMENT_GHS / Math.max(0.0001, ghsRate);
        const minDisplay =
          activeCurr === 'GHS'
            ? MIN_PAYMENT_GHS
            : Math.round(minPaymentUsd * activeRate * 100) / 100;

        const targetTotalUsd = selectedStage
          ? selectedStage.amount
          : modalSummary.planType === 'bank_mortgage' || modalSummary.planType === 'gov_scheme'
          ? modalSummary.downPaymentRemainingUsd > 0
            ? modalSummary.downPaymentTargetUsd
            : modalSummary.contractTotalUsd
          : modalSummary.contractTotalUsd;

        const targetPaidUsd = selectedStage
          ? selectedStage.paidAmount
          : modalSummary.planType === 'bank_mortgage' || modalSummary.planType === 'gov_scheme'
          ? modalSummary.downPaymentRemainingUsd > 0
            ? modalSummary.downPaymentPaidUsd
            : modalSummary.totalPaidUsd
          : modalSummary.totalPaidUsd;

        const targetDueUsd = selectedStage
          ? selectedStage.remainingAmount
          : modalSummary.planType === 'bank_mortgage' || modalSummary.planType === 'gov_scheme'
          ? modalSummary.downPaymentRemainingUsd > 0
            ? modalSummary.downPaymentRemainingUsd
            : modalSummary.remainingBalanceUsd
          : modalSummary.remainingBalanceUsd;

        const stepLabel = selectedStage
          ? `Stage ${selectedStage.stageNumber}: ${selectedStage.title.replace(/^\d+\.\s*/, '')}`
          : modalSummary.planType === 'bank_mortgage' || modalSummary.planType === 'gov_scheme'
          ? modalSummary.downPaymentRemainingUsd > 0
            ? 'Required Down Payment / Equity Step'
            : 'Remaining Contract Balance'
          : modalSummary.planType === 'full'
          ? 'Full Turnkey Settlement'
          : 'General Account Prepayment';

        const stepProgressPct =
          targetTotalUsd > 0
            ? Math.min(100, Math.round((targetPaidUsd / targetTotalUsd) * 100))
            : 100;

        const stepRemainingDisplay =
          activeCurr === 'USD'
            ? Math.round(targetDueUsd * 100) / 100
            : Math.round(targetDueUsd * activeRate * 100) / 100;

        const isFinalSmallRemainder =
          stepRemainingDisplay > 0 && stepRemainingDisplay <= minDisplay + 0.01;
        const effectiveMinDisplay = isFinalSmallRemainder ? stepRemainingDisplay : minDisplay;

        const formatDisplayAmount = (val: number) => {
          const rounded = Math.round(val * 100) / 100;
          return Number.isInteger(rounded)
            ? String(rounded)
            : rounded.toFixed(2).replace(/\.?0+$/, '');
        };

        const formatInputVal = (usd: number) => {
          const val =
            activeCurr === 'USD'
              ? usd
              : usd * activeRate;
          return formatDisplayAmount(Math.max(0.01, val));
        };

        const quickPresets = [
          ...(!isFinalSmallRemainder
            ? [
                {
                  label:
                    activeCurr === 'GHS'
                      ? 'GH₵100 Min'
                      : `${formatCurrency(minPaymentUsd, config.currency, { ratesMap: config.exchangeRates })} Min`,
                  displayVal: minDisplay,
                },
              ]
            : []),
          ...[
            { label: '25% of Step', usd: targetDueUsd * 0.25 },
            { label: '50% of Step', usd: targetDueUsd * 0.5 },
          ]
            .map((p) => ({
              label: p.label,
              displayVal:
                activeCurr === 'USD'
                  ? Math.round(p.usd * 100) / 100
                  : Math.round(p.usd * activeRate * 100) / 100,
            }))
            .filter(
              (p) =>
                p.displayVal >= minDisplay &&
                p.displayVal < stepRemainingDisplay - 1
            ),
          {
            label: isFinalSmallRemainder ? 'Pay Final Step Balance' : 'Finish Step (100%)',
            displayVal: stepRemainingDisplay,
          },
          ...(modalSummary.remainingBalanceUsd > targetDueUsd + 0.05
            ? [
                {
                  label: 'Total Contract Balance',
                  displayVal:
                    activeCurr === 'USD'
                      ? Math.round(modalSummary.remainingBalanceUsd * 100) / 100
                      : Math.round(modalSummary.remainingBalanceUsd * activeRate * 100) / 100,
                },
              ]
            : []),
        ];

        return (
          <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl border border-gray-200 shadow-2xl w-full max-w-lg overflow-hidden animate-in fade-in zoom-in-95 duration-150">
              <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between bg-gradient-to-r from-orange-50/80 via-white to-white">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-gray-100 text-gray-800 border border-gray-200">
                      {paymentModalOrder.id}
                    </span>
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-orange-700 bg-orange-100 px-2 py-0.5 rounded-full">
                      {modalSummary.planType === 'full'
                        ? 'Full Turnkey'
                        : modalSummary.planType === 'bank_mortgage'
                        ? 'Bank Mortgage'
                        : modalSummary.planType === 'gov_scheme'
                        ? 'NHF Housing Scheme'
                        : 'Milestone Plan'}
                    </span>
                  </div>
                  <h3 className="text-base font-black text-gray-950 mt-1">
                    Make Payment or Additional Deposit
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setPaymentModalOrder(null)}
                  className="p-1.5 rounded-xl text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors cursor-pointer"
                  aria-label="Close payment modal"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSubmitOrderPayment} className="p-6 space-y-4">
                {/* Balance Snapshot */}
                <div className="grid grid-cols-3 gap-2.5 p-3 rounded-2xl bg-gray-50 border border-gray-200 text-xs">
                  <div>
                    <div className="text-[10px] font-bold uppercase text-gray-400">Total</div>
                    <div className="font-mono font-black text-gray-900 mt-0.5">
                      {formatCurrency(modalSummary.contractTotalUsd, config.currency, {
                        ratesMap: config.exchangeRates,
                      })}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] font-bold uppercase text-gray-400">Paid</div>
                    <div className="font-mono font-black text-emerald-700 mt-0.5">
                      {formatCurrency(modalSummary.totalPaidUsd, config.currency, {
                        ratesMap: config.exchangeRates,
                      })}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] font-bold uppercase text-gray-400">Balance</div>
                    <div className="font-mono font-black text-orange-600 mt-0.5">
                      {formatCurrency(modalSummary.remainingBalanceUsd, config.currency, {
                        ratesMap: config.exchangeRates,
                      })}
                    </div>
                  </div>
                </div>

                {/* Milestone Stage Picker if on Milestone Plan */}
                {modalSummary.planType === 'milestone' && modalSummary.milestones.length > 0 && (
                  <div>
                    <label className="block text-xs font-bold text-gray-700 mb-1">
                      Apply Payment Toward Stage
                    </label>
                    <select
                      value={paymentTargetMilestoneId}
                      onChange={(e) => {
                        const nextId = e.target.value;
                        setPaymentTargetMilestoneId(nextId);
                        setPaymentError(null);
                        const stage = modalSummary.milestones.find((m) => m.id === nextId);
                        if (stage && stage.remainingAmount > 0) {
                          setPaymentAmountInput(formatInputVal(stage.remainingAmount));
                        } else {
                          setPaymentAmountInput(formatInputVal(modalSummary.remainingBalanceUsd));
                        }
                      }}
                      className="w-full px-3.5 py-2 text-xs rounded-xl border border-gray-300 bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
                    >
                      {modalSummary.milestones.map((m) => (
                        <option key={m.id} value={m.id} disabled={m.status === 'paid'}>
                          Stage {m.stageNumber}: {m.title.replace(/^\d+\.\s*/, '')} —{' '}
                          {m.status === 'paid'
                            ? 'Paid in Full'
                            : `${formatCurrency(m.remainingAmount, config.currency, {
                                ratesMap: config.exchangeRates,
                              })} due`}
                        </option>
                      ))}
                      <option value="">General Account Deposit / Prepayment</option>
                    </select>
                  </div>
                )}

                {/* Active Step Progress Snapshot */}
                <div className="p-3 rounded-2xl bg-orange-50/70 border border-orange-200/80 space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-gray-900 truncate">{stepLabel}</span>
                    <span className="font-mono text-[11px] font-bold text-orange-700 shrink-0">
                      {stepProgressPct}% paid
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-orange-100 overflow-hidden">
                    <div
                      className="h-full bg-orange-500 rounded-full transition-all duration-300"
                      style={{ width: `${stepProgressPct}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-gray-600">
                    <span>
                      Paid:{' '}
                      <strong className="font-mono text-emerald-700">
                        {formatCurrency(targetPaidUsd, config.currency, {
                          ratesMap: config.exchangeRates,
                        })}
                      </strong>
                    </span>
                    <span>
                      Remaining on step:{' '}
                      <strong className="font-mono text-orange-700">
                        {formatCurrency(targetDueUsd, config.currency, {
                          ratesMap: config.exchangeRates,
                        })}
                      </strong>
                    </span>
                  </div>
                </div>

                {/* Amount Input + Quick Preset Buttons */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-bold text-gray-700">
                      Payment / Deposit Amount ({activeCurr})
                    </label>
                    <span className="text-[10px] text-gray-500 font-mono">
                      Min:{' '}
                      {isFinalSmallRemainder
                        ? formatCurrency(targetDueUsd, config.currency, {
                            ratesMap: config.exchangeRates,
                          })
                        : activeCurr === 'GHS'
                        ? 'GH₵100'
                        : `GH₵100 (${formatCurrency(minPaymentUsd, config.currency, {
                            ratesMap: config.exchangeRates,
                          })})`}{' '}
                      · Max:{' '}
                      {formatCurrency(modalSummary.remainingBalanceUsd, config.currency, {
                        ratesMap: config.exchangeRates,
                      })}
                    </span>
                  </div>

                  <div className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-mono font-bold text-gray-500">
                      {currSymbol}
                    </span>
                    <input
                      type="number"
                      step="any"
                      min={effectiveMinDisplay}
                      required
                      value={paymentAmountInput}
                      onChange={(e) => {
                        setPaymentAmountInput(e.target.value);
                        if (paymentError) setPaymentError(null);
                      }}
                      className="w-full pl-11 pr-4 py-2.5 text-sm font-mono font-bold rounded-xl border border-gray-300 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
                    />
                  </div>

                  <p className="text-[11px] text-gray-500 mt-1.5">
                    {isFinalSmallRemainder
                      ? `Less than GH₵100 remains on this step — pay ${formatCurrency(targetDueUsd, config.currency, { ratesMap: config.exchangeRates })} to finish this step.`
                      : activeCurr === 'GHS'
                      ? 'Pay any amount from GH₵100 upward until you finish paying for this step.'
                      : `Pay any amount from GH₵100 (${formatCurrency(minPaymentUsd, config.currency, { ratesMap: config.exchangeRates })}) upward until you finish paying for this step.`}
                  </p>

                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {quickPresets.map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => {
                          setPaymentAmountInput(formatDisplayAmount(preset.displayVal));
                          if (paymentError) setPaymentError(null);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-gray-100 hover:bg-orange-100 text-gray-700 hover:text-orange-900 text-[11px] font-bold transition-colors cursor-pointer"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Payment Channel */}
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    Payment Method / Channel
                  </label>
                  <select
                    value={paymentChannel}
                    onChange={(e) => setPaymentChannel(e.target.value)}
                    className="w-full px-3.5 py-2 text-xs rounded-xl border border-gray-300 bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
                  >
                    {acceptedPaymentChannels.map((ch) => (
                      <option key={ch.id} value={ch.label}>
                        {ch.label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Receipt Reference & Optional Note */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-gray-700 mb-1">
                      Transaction Reference
                    </label>
                    <input
                      type="text"
                      value={paymentReference}
                      onChange={(e) => setPaymentReference(e.target.value)}
                      placeholder="10A-123456"
                      className="w-full px-3 py-2 text-xs font-mono rounded-xl border border-gray-300 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-700 mb-1">
                      Note (Optional)
                    </label>
                    <input
                      type="text"
                      value={paymentNote}
                      onChange={(e) => setPaymentNote(e.target.value)}
                      placeholder="e.g. Second installment transfer"
                      className="w-full px-3 py-2 text-xs rounded-xl border border-gray-300 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
                    />
                  </div>
                </div>

                {paymentError && (
                  <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700 flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
                    <span>{paymentError}</span>
                  </div>
                )}

                <div className="pt-2 flex items-center justify-end gap-2 border-t border-gray-100">
                  <button
                    type="button"
                    onClick={() => setPaymentModalOrder(null)}
                    className="px-4 py-2 rounded-xl border border-gray-200 hover:bg-gray-50 text-xs font-bold text-gray-700 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold shadow-xs cursor-pointer flex items-center gap-1.5"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Confirm Payment</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
