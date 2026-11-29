import React, { useMemo, useState } from 'react';
import {
  Award,
  Building,
  Calculator,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CreditCard,
  DollarSign,
  Eye,
  EyeOff,
  Landmark,
  Layers,
  Plus,
  RotateCcw,
  Save,
  Search,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import {
  GovHousingSchemeConfig,
  MilestoneStageAllocationMode,
  MilestoneStageTemplate,
  ModelSpecification,
  PartnerBankConfig,
  PaymentOptionType,
  PaymentPlansConfig,
} from '../../types';
import {
  buildMilestoneSchedule,
  computeFullPaymentPricing,
  computeMonthlyMortgagePayment,
  createDefaultPaymentPlansConfig,
  getOrderedEnabledPlans,
} from '../../utils/paymentPlans';
import { computeLogisticsBreakdown } from '../../utils/logisticsPricing';
import { formatCurrency, normalizeCurrency } from '../../utils/currency';

type SubTabId = 'overview' | 'milestones' | 'full' | 'mortgages' | 'gov' | 'simulator';

interface PaymentPlansManagerProps {
  paymentPlans: PaymentPlansConfig;
  onChange: (next: PaymentPlansConfig) => void;
  baseCurrency: string;
  exchangeRates: Record<string, number>;
  reservationFeeUsd: number;
  onChangeReservationFeeUsd: (usd: number) => void;
  models: ModelSpecification[];
  logistics: any;
  onSave: () => void;
  toDisplayPrice: (usd: number) => number;
  toStoredUsdPrice: (displayVal: number) => number;
}

const PLAN_ORDER: PaymentOptionType[] = ['milestone', 'full', 'bank_mortgage', 'gov_scheme'];

const ALLOCATION_MODES: { value: MilestoneStageAllocationMode; label: string; usesValue: boolean }[] = [
  { value: 'house_total', label: 'House Build & Options Total (Synced)', usesValue: false },
  { value: 'freight_stage', label: "Int'l Freight & Insurance Logistics (Synced)", usesValue: false },
  { value: 'clearing_stage', label: 'Customs Clearing & Local Transport (Synced)', usesValue: false },
  { value: 'installation_stage', label: 'Site Prep, Permits & Installation (Synced)', usesValue: false },
  { value: 'percent_of_turnkey', label: '% of Full Turnkey Total', usesValue: true },
  { value: 'percent_of_house', label: '% of House Build Subtotal', usesValue: true },
  { value: 'fixed_usd', label: 'Fixed Amount (USD Base)', usesValue: true },
];

export const PaymentPlansManager: React.FC<PaymentPlansManagerProps> = ({
  paymentPlans,
  onChange,
  baseCurrency,
  exchangeRates,
  reservationFeeUsd,
  onChangeReservationFeeUsd,
  models,
  logistics,
  onSave,
  toDisplayPrice,
  toStoredUsdPrice,
}) => {
  const [subTab, setSubTab] = useState<SubTabId>('overview');
  const [bankSearch, setBankSearch] = useState('');
  const [newTenureInput, setNewTenureInput] = useState('');
  const [newDownPctInput, setNewDownPctInput] = useState('');
  const [newRequirementText, setNewRequirementText] = useState('');
  const [newFullBenefitText, setNewFullBenefitText] = useState('');

  // Simulator State
  const [simModelId, setSimModelId] = useState<string>(models[0]?.id || 'expandable-20ft');
  const [simIncludeFreight, setSimIncludeFreight] = useState(true);
  const [simIncludeSitePrep, setSimIncludeSitePrep] = useState(true);
  const [simBankId, setSimBankId] = useState<string>(
    paymentPlans.bankMortgage.partnerBanks[0]?.id || ''
  );
  const [simSchemeId, setSimSchemeId] = useState<string>(
    paymentPlans.govScheme.schemes[0]?.id || ''
  );
  const [simTenure, setSimTenure] = useState<number>(paymentPlans.bankMortgage.defaultTenureYears || 15);
  const [simDownPct, setSimDownPct] = useState<number>(paymentPlans.bankMortgage.defaultDownPaymentPct || 20);

  const currCode = normalizeCurrency(baseCurrency);
  const fmt = (usd: number) =>
    formatCurrency(usd, baseCurrency, { ratesMap: exchangeRates });

  const activePlansCount = PLAN_ORDER.filter((id) => paymentPlans.plans[id]?.isEnabled).length;
  const activeBanksCount = paymentPlans.bankMortgage.partnerBanks.filter((b) => b.enabled).length;
  const activeSchemesCount = paymentPlans.govScheme.schemes.filter((s) => s.enabled).length;
  const activeStagesCount = paymentPlans.milestoneStages.filter((s) => s.enabled).length;

  const updatePlanMethod = (
    id: PaymentOptionType,
    patch: Partial<PaymentPlansConfig['plans']['milestone']>
  ) => {
    const nextPlans = {
      ...paymentPlans.plans,
      [id]: {
        ...paymentPlans.plans[id],
        ...patch,
      },
    };
    let nextDefault = paymentPlans.defaultPlanId;
    if (patch.isEnabled === false && nextDefault === id) {
      const firstActive = PLAN_ORDER.find((pid) => pid !== id && nextPlans[pid].isEnabled);
      if (firstActive) nextDefault = firstActive;
    }
    onChange({
      ...paymentPlans,
      defaultPlanId: nextDefault,
      plans: nextPlans,
    });
  };

  const setDefaultPlan = (id: PaymentOptionType) => {
    onChange({
      ...paymentPlans,
      defaultPlanId: id,
      plans: {
        ...paymentPlans.plans,
        [id]: {
          ...paymentPlans.plans[id],
          isEnabled: true,
        },
      },
    });
  };

  const handleResetDefaults = () => {
    if (
      window.confirm(
        'Restore all payment plans, milestone stages, partner banks, and government schemes to factory defaults?'
      )
    ) {
      onChange(createDefaultPaymentPlansConfig());
    }
  };

  // Milestone Handlers
  const updateStage = (idx: number, patch: Partial<MilestoneStageTemplate>) => {
    const next = paymentPlans.milestoneStages.map((s, i) => (i === idx ? { ...s, ...patch } : s));
    onChange({ ...paymentPlans, milestoneStages: next });
  };

  const moveStage = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= paymentPlans.milestoneStages.length) return;
    const copy = [...paymentPlans.milestoneStages];
    const [removed] = copy.splice(idx, 1);
    copy.splice(target, 0, removed);
    const renumbered = copy.map((s, i) => ({ ...s, stageNumber: i + 1 }));
    onChange({ ...paymentPlans, milestoneStages: renumbered });
  };

  const addCustomStage = () => {
    const nextNum = paymentPlans.milestoneStages.length + 1;
    const newStage: MilestoneStageTemplate = {
      id: `milestone-custom-${Date.now()}`,
      stageNumber: nextNum,
      stageKey: `custom_stage_${nextNum}`,
      title: `${nextNum}. Custom Production Milestone`,
      shortLabel: `Stage ${nextNum}`,
      timing: 'Due Prior to Dispatch Inspection',
      triggerEvent: 'Pay upon factory QA sign-off and photo documentation',
      description: 'Custom milestone disbursement configured by operations.',
      allocationMode: 'percent_of_turnkey',
      allocationValue: 10,
      dueWindowDays: 5,
      escrowProtected: true,
      isHouseSeparate: false,
      enabled: true,
      colorTheme: 'slate',
    };
    onChange({
      ...paymentPlans,
      milestoneStages: [...paymentPlans.milestoneStages, newStage],
    });
  };

  const removeStage = (idx: number) => {
    if (paymentPlans.milestoneStages.length <= 1) return;
    const copy = paymentPlans.milestoneStages
      .filter((_, i) => i !== idx)
      .map((s, i) => ({ ...s, stageNumber: i + 1 }));
    onChange({ ...paymentPlans, milestoneStages: copy });
  };

  // Partner Bank Handlers
  const updateBank = (id: string, patch: Partial<PartnerBankConfig>) => {
    onChange({
      ...paymentPlans,
      bankMortgage: {
        ...paymentPlans.bankMortgage,
        partnerBanks: paymentPlans.bankMortgage.partnerBanks.map((b) =>
          b.id === id ? { ...b, ...patch } : b
        ),
      },
    });
  };

  const addPartnerBank = () => {
    const newBank: PartnerBankConfig = {
      id: `bank-${Date.now()}`,
      name: 'New Partner Mortgage Bank',
      tagline: 'Modular Home Financing Partner',
      description: 'Competitive residential mortgage and diaspora facility with milestone drawdowns.',
      enabled: true,
      ghsAnnualRate: paymentPlans.bankMortgage.defaultGhsAnnualRate || 19.5,
      usdAnnualRate: paymentPlans.bankMortgage.defaultUsdAnnualRate || 9.5,
      minTenureYears: 5,
      maxTenureYears: 20,
      minDownPaymentPct: 20,
      allowedEmploymentTypes: ['salaried', 'civil_servant', 'self_employed', 'diaspora'],
      processingTimeLabel: '7–14 Business Days',
      badgeText: 'New Partner',
    };
    onChange({
      ...paymentPlans,
      bankMortgage: {
        ...paymentPlans.bankMortgage,
        partnerBanks: [newBank, ...paymentPlans.bankMortgage.partnerBanks],
      },
    });
  };

  const removePartnerBank = (id: string) => {
    onChange({
      ...paymentPlans,
      bankMortgage: {
        ...paymentPlans.bankMortgage,
        partnerBanks: paymentPlans.bankMortgage.partnerBanks.filter((b) => b.id !== id),
      },
    });
  };

  // Gov Scheme Handlers
  const updateScheme = (id: string, patch: Partial<GovHousingSchemeConfig>) => {
    onChange({
      ...paymentPlans,
      govScheme: {
        ...paymentPlans.govScheme,
        schemes: paymentPlans.govScheme.schemes.map((s) => (s.id === id ? { ...s, ...patch } : s)),
      },
    });
  };

  const addGovScheme = () => {
    const newScheme: GovHousingSchemeConfig = {
      id: `gov-scheme-${Date.now()}`,
      title: 'New Concessional Housing Facility',
      sponsor: 'National Housing Authority / Partner Bank',
      rateLabel: `${paymentPlans.govScheme.defaultGhsAnnualRate}% Concessional Rate`,
      description: 'Government-backed subsidized financing program for eligible applicants.',
      badge: 'Subsidized',
      eligibility: 'Verified national ID / contributor status & income proof',
      ghsAnnualRate: paymentPlans.govScheme.defaultGhsAnnualRate || 11.5,
      usdAnnualRate: paymentPlans.govScheme.defaultUsdAnnualRate || 6.5,
      downPaymentPct: paymentPlans.govScheme.defaultDownPaymentPct || 15,
      tenureYears: paymentPlans.govScheme.defaultTenureYears || 20,
      enabled: true,
    };
    onChange({
      ...paymentPlans,
      govScheme: {
        ...paymentPlans.govScheme,
        schemes: [newScheme, ...paymentPlans.govScheme.schemes],
      },
    });
  };

  const removeGovScheme = (id: string) => {
    onChange({
      ...paymentPlans,
      govScheme: {
        ...paymentPlans.govScheme,
        schemes: paymentPlans.govScheme.schemes.filter((s) => s.id !== id),
      },
    });
  };

  // Simulator Calculation
  const simData = useMemo(() => {
    const selectedModel = models.find((m) => m.id === simModelId) || models[0];
    const houseUsd = selectedModel?.basePrice || 54900;
    const breakdown = computeLogisticsBreakdown(logistics, houseUsd);
    const freightUsd = simIncludeFreight ? breakdown.freightStageUsd : 0;
    const clearingUsd = simIncludeSitePrep ? breakdown.clearingTransportStageUsd : 0;
    const installUsd = simIncludeSitePrep ? breakdown.installationPermitsStageUsd : 0;
    const taxUsd = breakdown.taxTotalUsd;
    const grossTurnkeyUsd = houseUsd + taxUsd + freightUsd + clearingUsd + installUsd;

    const milestones = buildMilestoneSchedule(paymentPlans, {
      houseTotalUsd: houseUsd,
      freightUsd,
      clearingUsd,
      installationUsd: installUsd,
      turnkeyTotalUsd: grossTurnkeyUsd,
    });
    const milestonesSum = milestones.reduce((acc, m) => acc + m.amount, 0);
    const fullPricing = computeFullPaymentPricing(paymentPlans, grossTurnkeyUsd);

    const activeBanks = paymentPlans.bankMortgage.partnerBanks.filter((b) => b.enabled);
    const selectedBank =
      activeBanks.find((b) => b.id === simBankId) || activeBanks[0];
    const bankApr =
      currCode === 'GHS'
        ? selectedBank?.ghsAnnualRate ?? paymentPlans.bankMortgage.defaultGhsAnnualRate
        : selectedBank?.usdAnnualRate ?? paymentPlans.bankMortgage.defaultUsdAnnualRate;
    const bankDownUsd = Math.round(grossTurnkeyUsd * (simDownPct / 100));
    const bankPrincipalUsd = Math.max(0, grossTurnkeyUsd - bankDownUsd);
    const bankMonthlyUsd = computeMonthlyMortgagePayment(bankPrincipalUsd, bankApr, simTenure);

    const activeSchemes = paymentPlans.govScheme.schemes.filter((s) => s.enabled);
    const selectedScheme =
      activeSchemes.find((s) => s.id === simSchemeId) || activeSchemes[0];
    const govApr =
      currCode === 'GHS'
        ? selectedScheme?.ghsAnnualRate ?? paymentPlans.govScheme.defaultGhsAnnualRate
        : selectedScheme?.usdAnnualRate ?? paymentPlans.govScheme.defaultUsdAnnualRate;
    const govDownPct =
      selectedScheme?.downPaymentPct ?? paymentPlans.govScheme.defaultDownPaymentPct;
    const govTenure =
      selectedScheme?.tenureYears ?? paymentPlans.govScheme.defaultTenureYears;
    const govDownUsd = Math.round(grossTurnkeyUsd * (govDownPct / 100));
    const govPrincipalUsd = Math.max(0, grossTurnkeyUsd - govDownUsd);
    const govMonthlyUsd = computeMonthlyMortgagePayment(govPrincipalUsd, govApr, govTenure);
    const commercialAtGovTermUsd = computeMonthlyMortgagePayment(
      govPrincipalUsd,
      currCode === 'GHS'
        ? paymentPlans.bankMortgage.defaultGhsAnnualRate
        : paymentPlans.bankMortgage.defaultUsdAnnualRate,
      govTenure
    );
    const govMonthlySavingsUsd = Math.max(0, commercialAtGovTermUsd - govMonthlyUsd);

    return {
      selectedModel,
      houseUsd,
      freightUsd,
      clearingUsd,
      installUsd,
      taxUsd,
      grossTurnkeyUsd,
      milestones,
      milestonesSum,
      fullPricing,
      selectedBank,
      bankApr,
      bankDownUsd,
      bankPrincipalUsd,
      bankMonthlyUsd,
      selectedScheme,
      govApr,
      govDownPct,
      govTenure,
      govDownUsd,
      govPrincipalUsd,
      govMonthlyUsd,
      govMonthlySavingsUsd,
      enabledPlans: getOrderedEnabledPlans(paymentPlans, grossTurnkeyUsd),
    };
  }, [
    models,
    simModelId,
    logistics,
    simIncludeFreight,
    simIncludeSitePrep,
    paymentPlans,
    simBankId,
    simSchemeId,
    simDownPct,
    simTenure,
    currCode,
  ]);

  const filteredBanks = paymentPlans.bankMortgage.partnerBanks.filter((b) => {
    if (!bankSearch.trim()) return true;
    const q = bankSearch.toLowerCase();
    return (
      b.name.toLowerCase().includes(q) ||
      b.tagline.toLowerCase().includes(q) ||
      b.description.toLowerCase().includes(q)
    );
  });

  const subTabs: { id: SubTabId; label: string; count?: string }[] = [
    { id: 'overview', label: 'Plans & Escrow Policy', count: `${activePlansCount}/4` },
    { id: 'milestones', label: 'Milestone Builder', count: `${activeStagesCount}` },
    { id: 'full', label: 'Full Turnkey Rules' },
    { id: 'mortgages', label: 'Bank Mortgages', count: `${activeBanksCount}` },
    { id: 'gov', label: 'Gov Schemes (NHF)', count: `${activeSchemesCount}` },
    { id: 'simulator', label: 'Live Simulator' },
  ];

  return (
    <div className="space-y-6">
      {/* Header Summary Bar */}
      <div className="bg-white p-6 rounded-3xl border border-gray-200 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-gray-100 pb-4">
          <div>
            <h3 className="font-extrabold text-gray-900 text-base flex items-center gap-2">
              <CreditCard className="w-5 h-5 text-orange-600" />
              <span>Payment Plans, Financing &amp; Checkout Rules</span>
            </h3>
            <p className="text-xs text-gray-500 mt-1 max-w-2xl">
              Control every payment pathway exposed in the 3D configurator drawer and reservation checkout: plan availability, milestone tranches, full turnkey discounts, partner banks, APRs, and government housing schemes.
            </p>
            <div className="flex flex-wrap items-center gap-2 mt-2 text-[11px] font-medium text-gray-500 tabular-nums">
              <span className="text-gray-900 font-semibold">{activePlansCount}/4 Plans Active</span>
              <span>·</span>
              <span>{activeStagesCount} Milestone Stages</span>
              <span>·</span>
              <span>{activeBanksCount} Partner Banks</span>
              <span>·</span>
              <span>{activeSchemesCount} Gov Schemes</span>
              <span>·</span>
              <span className="font-mono text-gray-700">
                Deposit: {fmt(reservationFeeUsd)}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleResetDefaults}
              className="px-3.5 py-2 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-xs font-bold text-gray-600 hover:text-gray-900 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Restore Defaults</span>
            </button>
            <button
              type="button"
              onClick={onSave}
              className="px-4 py-2 rounded-xl bg-black hover:bg-gray-800 text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Save className="w-3.5 h-3.5 text-orange-400" />
              <span>Save Payment Rules</span>
            </button>
          </div>
        </div>

        {/* Clean Single-Line Sub-Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {subTabs.map((t) => {
            const active = subTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors whitespace-nowrap shrink-0 flex items-center gap-2 cursor-pointer border ${
                  active
                    ? 'bg-orange-600 text-white border-orange-600'
                    : 'bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100 hover:text-gray-900'
                }`}
              >
                <span>{t.label}</span>
                {t.count && (
                  <span
                    className={`font-mono text-[10px] px-1.5 py-0.2 rounded ${
                      active ? 'bg-white/20 text-white' : 'bg-gray-200/80 text-gray-700'
                    }`}
                  >
                    {t.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* ========================================================================
          TAB 1: OVERVIEW, AVAILABILITY MATRIX & DEPOSIT / ESCROW POLICY
      ======================================================================== */}
      {subTab === 'overview' && (
        <div className="space-y-6">
          {/* Plan Cards Matrix */}
          <div className="bg-white p-6 rounded-3xl border border-gray-200 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-gray-100 pb-3">
              <div>
                <h4 className="text-sm font-extrabold text-gray-900">
                  1. Customer Payment Pathways Matrix
                </h4>
                <p className="text-xs text-gray-500">
                  Enable/hide checkout plans, set the default pre-selected pathway, customize copy, and enforce minimum order values.
                </p>
              </div>
              <div className="text-xs text-gray-500">
                Default Plan:{' '}
                <span className="font-bold text-orange-700">
                  {paymentPlans.plans[paymentPlans.defaultPlanId]?.title}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {PLAN_ORDER.map((planId) => {
                const plan = paymentPlans.plans[planId];
                const isDefault = paymentPlans.defaultPlanId === planId;
                return (
                  <div
                    key={planId}
                    className={`p-4 rounded-2xl border transition-colors space-y-3.5 ${
                      plan.isEnabled
                        ? 'bg-[#FAFAFC] border-gray-200'
                        : 'bg-gray-50/50 border-gray-200/70 opacity-75'
                    }`}
                  >
                    {/* Card Header Controls */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-200/80 pb-3">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-7 h-7 rounded-lg bg-white border border-gray-200 flex items-center justify-center shrink-0">
                          {planId === 'milestone' && <CreditCard className="w-3.5 h-3.5 text-orange-600" />}
                          {planId === 'full' && <Building className="w-3.5 h-3.5 text-blue-600" />}
                          {planId === 'bank_mortgage' && <Landmark className="w-3.5 h-3.5 text-blue-700" />}
                          {planId === 'gov_scheme' && <Award className="w-3.5 h-3.5 text-emerald-700" />}
                        </span>
                        <div className="min-w-0">
                          <div className="text-xs font-extrabold text-gray-900 truncate">
                            {plan.title}
                          </div>
                          <div className="text-[10px] font-mono text-gray-400">
                            id: {planId}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => setDefaultPlan(planId)}
                          className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border transition-colors cursor-pointer whitespace-nowrap ${
                            isDefault
                              ? 'bg-orange-600 text-white border-orange-600'
                              : 'bg-white text-gray-600 border-gray-200 hover:border-orange-300'
                          }`}
                        >
                          {isDefault ? 'Default Plan' : 'Set Default'}
                        </button>
                        <button
                          type="button"
                          onClick={() => updatePlanMethod(planId, { isEnabled: !plan.isEnabled })}
                          className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                            plan.isEnabled
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                              : 'bg-gray-100 text-gray-500 border-gray-200'
                          }`}
                        >
                          {plan.isEnabled ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                          <span>{plan.isEnabled ? 'Active' : 'Hidden'}</span>
                        </button>
                      </div>
                    </div>

                    {/* Editable Fields */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">
                          Checkout Title
                        </label>
                        <input
                          type="text"
                          value={plan.title}
                          onChange={(e) => updatePlanMethod(planId, { title: e.target.value })}
                          className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-xs font-bold text-gray-900 focus:outline-none focus:border-orange-500"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">
                          Short Label &amp; Badge
                        </label>
                        <div className="grid grid-cols-2 gap-1.5">
                          <input
                            type="text"
                            value={plan.shortLabel}
                            onChange={(e) => updatePlanMethod(planId, { shortLabel: e.target.value })}
                            placeholder="Short label"
                            className="w-full px-2.5 py-2 bg-white border border-gray-200 rounded-xl text-xs font-semibold text-gray-900 focus:outline-none focus:border-orange-500"
                          />
                          <input
                            type="text"
                            value={plan.badgeText}
                            onChange={(e) => updatePlanMethod(planId, { badgeText: e.target.value })}
                            placeholder="Badge"
                            className="w-full px-2.5 py-2 bg-white border border-gray-200 rounded-xl text-xs font-semibold text-gray-700 focus:outline-none focus:border-orange-500"
                          />
                        </div>
                      </div>
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">
                        Customer Card Description
                      </label>
                      <textarea
                        rows={2}
                        value={plan.description}
                        onChange={(e) => updatePlanMethod(planId, { description: e.target.value })}
                        className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-xs text-gray-700 focus:outline-none focus:border-orange-500 resize-none"
                      />
                    </div>

                    <div className="grid grid-cols-3 gap-2.5">
                      <div>
                        <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">
                          Display Order
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={10}
                          value={plan.displayOrder}
                          onChange={(e) =>
                            updatePlanMethod(planId, {
                              displayOrder: Math.max(1, Number(e.target.value) || 1),
                            })
                          }
                          className="w-full px-3 py-1.5 bg-white border border-gray-200 rounded-xl text-xs font-mono font-bold text-gray-900 focus:outline-none focus:border-orange-500 tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">
                          Min Order ({currCode})
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={toDisplayPrice(plan.minOrderUsd || 0)}
                          onChange={(e) =>
                            updatePlanMethod(planId, {
                              minOrderUsd: Math.max(0, toStoredUsdPrice(Number(e.target.value) || 0)),
                            })
                          }
                          className="w-full px-3 py-1.5 bg-white border border-gray-200 rounded-xl text-xs font-mono font-bold text-gray-900 focus:outline-none focus:border-orange-500 tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">
                          Sidebar Drawer
                        </label>
                        <button
                          type="button"
                          onClick={() =>
                            updatePlanMethod(planId, {
                              showInCostBuildup: !plan.showInCostBuildup,
                            })
                          }
                          className={`w-full py-1.5 px-2.5 rounded-xl text-[11px] font-bold border transition-colors cursor-pointer ${
                            plan.showInCostBuildup
                              ? 'bg-orange-50 text-orange-800 border-orange-200'
                              : 'bg-white text-gray-500 border-gray-200'
                          }`}
                        >
                          {plan.showInCostBuildup ? 'Shown in Sidebar' : 'Checkout Only'}
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">
                          Summary Subtitle
                        </label>
                        <input
                          type="text"
                          value={plan.summarySubtitle}
                          onChange={(e) =>
                            updatePlanMethod(planId, { summarySubtitle: e.target.value })
                          }
                          className="w-full px-3 py-1.5 bg-white border border-gray-200 rounded-xl text-xs text-gray-800 focus:outline-none focus:border-orange-500"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">
                          Action Button Prefix
                        </label>
                        <input
                          type="text"
                          value={plan.ctaButtonLabel}
                          onChange={(e) =>
                            updatePlanMethod(planId, { ctaButtonLabel: e.target.value })
                          }
                          className="w-full px-3 py-1.5 bg-white border border-gray-200 rounded-xl text-xs text-gray-800 focus:outline-none focus:border-orange-500"
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Reservation Deposit & Escrow Policy */}
          <div className="bg-white p-6 rounded-3xl border border-gray-200 space-y-5">
            <div className="border-b border-gray-100 pb-3">
              <h4 className="text-sm font-extrabold text-gray-900 flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                <span>2. Reservation Deposit, Queue Hold &amp; Accepted Payment Channels</span>
              </h4>
              <p className="text-xs text-gray-500 mt-0.5">
                Configure slot reservation fees, refund terms, credit toward Stage 1 manufacturing, and supported payment methods.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-4 rounded-2xl bg-[#FAFAFC] border border-gray-200 space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wider">
                    Reservation Fee ({currCode})
                  </label>
                  {currCode !== 'USD' && (
                    <span className="text-[10px] font-mono text-gray-400">
                      ${Math.round(reservationFeeUsd).toLocaleString()} USD
                    </span>
                  )}
                </div>
                <input
                  type="number"
                  min={0}
                  value={toDisplayPrice(reservationFeeUsd)}
                  onChange={(e) =>
                    onChangeReservationFeeUsd(
                      Math.max(0, toStoredUsdPrice(Number(e.target.value) || 0))
                    )
                  }
                  className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-sm font-mono font-bold text-gray-900 focus:outline-none focus:border-orange-500 tabular-nums"
                />
                <div className="flex flex-wrap gap-1 pt-1">
                  {[100, 250, 500, 1000].map((presetUsd) => (
                    <button
                      key={presetUsd}
                      type="button"
                      onClick={() => onChangeReservationFeeUsd(presetUsd)}
                      className={`px-2 py-0.5 rounded-lg text-[10px] font-mono font-bold border cursor-pointer ${
                        Math.abs(reservationFeeUsd - presetUsd) < 1
                          ? 'bg-orange-600 text-white border-orange-600'
                          : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
                      }`}
                    >
                      {fmt(presetUsd)}
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-[#FAFAFC] border border-gray-200 space-y-2">
                <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider">
                  Production Queue Hold Window (Days)
                </label>
                <input
                  type="number"
                  min={1}
                  max={90}
                  value={paymentPlans.depositPolicy.slotHoldDays}
                  onChange={(e) =>
                    onChange({
                      ...paymentPlans,
                      depositPolicy: {
                        ...paymentPlans.depositPolicy,
                        slotHoldDays: Math.max(1, Number(e.target.value) || 7),
                      },
                    })
                  }
                  className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-sm font-mono font-bold text-gray-900 focus:outline-none focus:border-orange-500 tabular-nums"
                />
                <label className="flex items-center gap-2 pt-1 text-xs text-gray-700 font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={paymentPlans.depositPolicy.creditDepositToStageOne}
                    onChange={(e) =>
                      onChange({
                        ...paymentPlans,
                        depositPolicy: {
                          ...paymentPlans.depositPolicy,
                          creditDepositToStageOne: e.target.checked,
                        },
                      })
                    }
                    className="w-4 h-4 accent-orange-600 rounded"
                  />
                  <span>Credit deposit toward Stage 1 milestone</span>
                </label>
              </div>

              <div className="p-4 rounded-2xl bg-[#FAFAFC] border border-gray-200 space-y-2">
                <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider">
                  Refund Guarantee Badge
                </label>
                <input
                  type="text"
                  value={paymentPlans.depositPolicy.refundPolicyBadge}
                  onChange={(e) =>
                    onChange({
                      ...paymentPlans,
                      depositPolicy: {
                        ...paymentPlans.depositPolicy,
                        refundPolicyBadge: e.target.value,
                      },
                    })
                  }
                  className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-xs font-bold text-gray-900 focus:outline-none focus:border-orange-500"
                />
                <label className="flex items-center gap-2 pt-1 text-xs text-gray-700 font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={paymentPlans.depositPolicy.isRefundable}
                    onChange={(e) =>
                      onChange({
                        ...paymentPlans,
                        depositPolicy: {
                          ...paymentPlans.depositPolicy,
                          isRefundable: e.target.checked,
                        },
                      })
                    }
                    className="w-4 h-4 accent-emerald-600 rounded"
                  />
                  <span>Deposit is 100% refundable pre-build</span>
                </label>
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">
                Checkout Deposit Guarantee Notice
              </label>
              <textarea
                rows={2}
                value={paymentPlans.depositPolicy.refundPolicyNotice}
                onChange={(e) =>
                  onChange({
                    ...paymentPlans,
                    depositPolicy: {
                      ...paymentPlans.depositPolicy,
                      refundPolicyNotice: e.target.value,
                    },
                  })
                }
                className="w-full px-3 py-2 bg-[#FAFAFC] border border-gray-200 rounded-xl text-xs text-gray-800 focus:outline-none focus:border-orange-500 resize-none"
              />
            </div>

            {/* Accepted Payment Channels */}
            <div className="space-y-3 pt-2 border-t border-gray-100">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-gray-900">
                  Accepted Settlement &amp; Payment Channels
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onChange({
                      ...paymentPlans,
                      depositPolicy: {
                        ...paymentPlans.depositPolicy,
                        acceptedChannels: [
                          ...paymentPlans.depositPolicy.acceptedChannels,
                          {
                            id: `channel-${Date.now()}`,
                            label: 'New Payment Channel',
                            details: 'Settlement instructions displayed on invoice',
                            enabled: true,
                          },
                        ],
                      },
                    })
                  }
                  className="px-2.5 py-1 rounded-lg bg-orange-50 text-orange-700 hover:bg-orange-100 border border-orange-200 text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Channel</span>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {paymentPlans.depositPolicy.acceptedChannels.map((ch, idx) => (
                  <div
                    key={ch.id}
                    className="p-3 rounded-xl bg-[#FAFAFC] border border-gray-200 space-y-2"
                  >
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={ch.enabled}
                        onChange={(e) => {
                          const next = paymentPlans.depositPolicy.acceptedChannels.map((item, i) =>
                            i === idx ? { ...item, enabled: e.target.checked } : item
                          );
                          onChange({
                            ...paymentPlans,
                            depositPolicy: {
                              ...paymentPlans.depositPolicy,
                              acceptedChannels: next,
                            },
                          });
                        }}
                        className="w-4 h-4 accent-orange-600 rounded shrink-0"
                      />
                      <input
                        type="text"
                        value={ch.label}
                        onChange={(e) => {
                          const next = paymentPlans.depositPolicy.acceptedChannels.map((item, i) =>
                            i === idx ? { ...item, label: e.target.value } : item
                          );
                          onChange({
                            ...paymentPlans,
                            depositPolicy: {
                              ...paymentPlans.depositPolicy,
                              acceptedChannels: next,
                            },
                          });
                        }}
                        className="flex-1 px-2.5 py-1.5 bg-white border border-gray-200 rounded-lg text-xs font-bold text-gray-900 focus:outline-none focus:border-orange-500"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const next = paymentPlans.depositPolicy.acceptedChannels.filter(
                            (_, i) => i !== idx
                          );
                          onChange({
                            ...paymentPlans,
                            depositPolicy: {
                              ...paymentPlans.depositPolicy,
                              acceptedChannels: next,
                            },
                          });
                        }}
                        className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg cursor-pointer"
                        title="Remove channel"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <input
                      type="text"
                      value={ch.details}
                      onChange={(e) => {
                        const next = paymentPlans.depositPolicy.acceptedChannels.map((item, i) =>
                          i === idx ? { ...item, details: e.target.value } : item
                        );
                        onChange({
                          ...paymentPlans,
                          depositPolicy: {
                            ...paymentPlans.depositPolicy,
                            acceptedChannels: next,
                          },
                        });
                      }}
                      className="w-full px-2.5 py-1.5 bg-white border border-gray-200 rounded-lg text-[11px] text-gray-600 focus:outline-none focus:border-orange-500"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================
          TAB 2: MILESTONE PLAN BUILDER
      ======================================================================== */}
      {subTab === 'milestones' && (
        <div className="bg-white p-6 rounded-3xl border border-gray-200 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-gray-100 pb-4">
            <div>
              <h4 className="text-sm font-extrabold text-gray-900 flex items-center gap-2">
                <Layers className="w-4 h-4 text-orange-600" />
                <span>Progressive Milestone Tranches ({activeStagesCount} Active)</span>
              </h4>
              <p className="text-xs text-gray-500 mt-1">
                Customize payment milestones, customer payment trigger events, due windows, and how each tranche calculates its amount (synced with logistics or custom %/fixed splits).
              </p>
            </div>
            <button
              type="button"
              onClick={addCustomStage}
              className="px-3.5 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Milestone Stage</span>
            </button>
          </div>

          {/* Stage Cards */}
          <div className="space-y-4">
            {paymentPlans.milestoneStages.map((stage, idx) => {
              const modeMeta =
                ALLOCATION_MODES.find((m) => m.value === stage.allocationMode) ||
                ALLOCATION_MODES[0];
              const previewItem = simData.milestones.find((m) => m.id === stage.id);

              return (
                <div
                  key={stage.id}
                  className={`p-4 rounded-2xl border space-y-3.5 ${
                    stage.enabled
                      ? 'bg-[#FAFAFC] border-gray-200'
                      : 'bg-gray-50/50 border-gray-200/70 opacity-70'
                  }`}
                >
                  {/* Top Row: Stage Index, Order Controls, Allocation Preview, Enable/Delete */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-200/70 pb-3">
                    <div className="flex items-center gap-2">
                      <span className="w-6 h-6 rounded-lg bg-gray-900 text-white font-mono text-xs font-bold flex items-center justify-center">
                        {idx + 1}
                      </span>
                      <span className="text-xs font-extrabold text-gray-900">
                        {stage.shortLabel || stage.title}
                      </span>
                      {stage.enabled && previewItem && (
                        <span className="text-xs font-mono font-bold text-orange-700 bg-orange-50 px-2 py-0.5 rounded-lg border border-orange-200 tabular-nums">
                          Sample ({simData.selectedModel?.id}): {fmt(previewItem.amount)}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveStage(idx, -1)}
                        className="p-1.5 rounded-lg bg-white border border-gray-200 text-gray-600 hover:bg-gray-100 disabled:opacity-40 cursor-pointer"
                        title="Move up"
                      >
                        <ChevronUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === paymentPlans.milestoneStages.length - 1}
                        onClick={() => moveStage(idx, 1)}
                        className="p-1.5 rounded-lg bg-white border border-gray-200 text-gray-600 hover:bg-gray-100 disabled:opacity-40 cursor-pointer"
                        title="Move down"
                      >
                        <ChevronDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => updateStage(idx, { enabled: !stage.enabled })}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border flex items-center gap-1 cursor-pointer ${
                          stage.enabled
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : 'bg-gray-100 text-gray-500 border-gray-200'
                        }`}
                      >
                        {stage.enabled ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                        <span>{stage.enabled ? 'Active' : 'Disabled'}</span>
                      </button>
                      {paymentPlans.milestoneStages.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeStage(idx)}
                          className="p-1.5 rounded-lg bg-red-50 text-red-600 hover:bg-red-100 border border-red-200 cursor-pointer"
                          title="Delete milestone stage"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Fields Grid */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">
                        Full Stage Title
                      </label>
                      <input
                        type="text"
                        value={stage.title}
                        onChange={(e) => updateStage(idx, { title: e.target.value })}
                        className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-xs font-bold text-gray-900 focus:outline-none focus:border-orange-500"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">
                        Compact Sidebar Label
                      </label>
                      <input
                        type="text"
                        value={stage.shortLabel}
                        onChange={(e) => updateStage(idx, { shortLabel: e.target.value })}
                        className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-xs font-semibold text-gray-900 focus:outline-none focus:border-orange-500"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">
                        Due Timing Headline
                      </label>
                      <input
                        type="text"
                        value={stage.timing}
                        onChange={(e) => updateStage(idx, { timing: e.target.value })}
                        className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-xs font-semibold text-gray-900 focus:outline-none focus:border-orange-500"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">
                        Customer Trigger Event (Shown on Order &amp; Drawer)
                      </label>
                      <input
                        type="text"
                        value={stage.triggerEvent}
                        onChange={(e) => updateStage(idx, { triggerEvent: e.target.value })}
                        className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-xs text-gray-800 focus:outline-none focus:border-orange-500"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">
                        Scope Description
                      </label>
                      <input
                        type="text"
                        value={stage.description}
                        onChange={(e) => updateStage(idx, { description: e.target.value })}
                        className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-xs text-gray-700 focus:outline-none focus:border-orange-500"
                      />
                    </div>
                  </div>

                  {/* Calculation Mode, Value, Grace Days, Flags */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
                    <div className="lg:col-span-2">
                      <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">
                        Tranche Calculation Formula
                      </label>
                      <select
                        value={stage.allocationMode}
                        onChange={(e) =>
                          updateStage(idx, {
                            allocationMode: e.target.value as MilestoneStageAllocationMode,
                          })
                        }
                        className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-xs font-semibold text-gray-900 focus:outline-none focus:border-orange-500 cursor-pointer"
                      >
                        {ALLOCATION_MODES.map((m) => (
                          <option key={m.value} value={m.value}>
                            {m.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    {modeMeta.usesValue ? (
                      <div>
                        <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">
                          {stage.allocationMode === 'fixed_usd'
                            ? `Fixed Amount (${currCode})`
                            : 'Percentage Split (%)'}
                        </label>
                        <input
                          type="number"
                          min={0}
                          step={stage.allocationMode === 'fixed_usd' ? '1' : '0.5'}
                          value={
                            stage.allocationMode === 'fixed_usd'
                              ? toDisplayPrice(stage.allocationValue || 0)
                              : stage.allocationValue
                          }
                          onChange={(e) => {
                            const val = Math.max(0, Number(e.target.value) || 0);
                            updateStage(idx, {
                              allocationValue:
                                stage.allocationMode === 'fixed_usd'
                                  ? toStoredUsdPrice(val)
                                  : val,
                            });
                          }}
                          className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-xs font-mono font-bold text-gray-900 focus:outline-none focus:border-orange-500 tabular-nums"
                        />
                      </div>
                    ) : (
                      <div>
                        <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">
                          Due Grace Window (Days)
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={60}
                          value={stage.dueWindowDays}
                          onChange={(e) =>
                            updateStage(idx, {
                              dueWindowDays: Math.max(1, Number(e.target.value) || 3),
                            })
                          }
                          className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-xs font-mono font-bold text-gray-900 focus:outline-none focus:border-orange-500 tabular-nums"
                        />
                      </div>
                    )}

                    <div>
                      <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">
                        Stage Accent Theme
                      </label>
                      <select
                        value={stage.colorTheme}
                        onChange={(e) =>
                          updateStage(idx, {
                            colorTheme: e.target.value as MilestoneStageTemplate['colorTheme'],
                          })
                        }
                        className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-xs font-semibold text-gray-900 focus:outline-none focus:border-orange-500 cursor-pointer"
                      >
                        <option value="orange">Orange (Manufacturing)</option>
                        <option value="blue">Blue (International Freight)</option>
                        <option value="amber">Amber (Clearing &amp; Logistics)</option>
                        <option value="emerald">Emerald (Installation)</option>
                        <option value="slate">Slate (Custom Stage)</option>
                      </select>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-gray-700">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={stage.isHouseSeparate}
                        onChange={(e) =>
                          updateStage(idx, { isHouseSeparate: e.target.checked })
                        }
                        className="w-4 h-4 accent-orange-600 rounded"
                      />
                      <span>Show deposit credit note on this stage</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={stage.escrowProtected}
                        onChange={(e) =>
                          updateStage(idx, { escrowProtected: e.target.checked })
                        }
                        className="w-4 h-4 accent-emerald-600 rounded"
                      />
                      <span>Escrow verification required before release</span>
                    </label>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ========================================================================
          TAB 3: FULL TURNKEY INVOICE RULES
      ======================================================================== */}
      {subTab === 'full' && (
        <div className="bg-white p-6 rounded-3xl border border-gray-200 space-y-6">
          <div className="border-b border-gray-100 pb-4">
            <h4 className="text-sm font-extrabold text-gray-900 flex items-center gap-2">
              <Building className="w-4 h-4 text-blue-600" />
              <span>Full Turnkey Invoice Pricing &amp; Incentives</span>
            </h4>
            <p className="text-xs text-gray-500 mt-1">
              Configure early-settlement incentives, processing fees, priority build benefits, and invoice terms for customers who pay the full turnkey contract upfront.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-4 rounded-2xl bg-[#FAFAFC] border border-gray-200 space-y-1.5">
              <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider">
                Full-Pay Discount (%)
              </label>
              <input
                type="number"
                min={0}
                max={25}
                step="0.5"
                value={paymentPlans.fullPayment.discountPercent}
                onChange={(e) =>
                  onChange({
                    ...paymentPlans,
                    fullPayment: {
                      ...paymentPlans.fullPayment,
                      discountPercent: Math.max(0, Math.min(25, Number(e.target.value) || 0)),
                    },
                  })
                }
                className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-sm font-mono font-bold text-gray-900 focus:outline-none focus:border-orange-500 tabular-nums"
              />
              <p className="text-[11px] text-gray-500">0% = no automatic deduction.</p>
            </div>

            <div className="p-4 rounded-2xl bg-[#FAFAFC] border border-gray-200 space-y-1.5">
              <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider">
                Wire / Processing Fee ({currCode})
              </label>
              <input
                type="number"
                min={0}
                value={toDisplayPrice(paymentPlans.fullPayment.processingFeeUsd || 0)}
                onChange={(e) =>
                  onChange({
                    ...paymentPlans,
                    fullPayment: {
                      ...paymentPlans.fullPayment,
                      processingFeeUsd: Math.max(
                        0,
                        toStoredUsdPrice(Number(e.target.value) || 0)
                      ),
                    },
                  })
                }
                className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-sm font-mono font-bold text-gray-900 focus:outline-none focus:border-orange-500 tabular-nums"
              />
              <p className="text-[11px] text-gray-500">Set to 0 to waive processing fees.</p>
            </div>

            <div className="p-4 rounded-2xl bg-[#FAFAFC] border border-gray-200 space-y-1.5">
              <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider">
                Priority Days Saved
              </label>
              <input
                type="number"
                min={0}
                max={60}
                value={paymentPlans.fullPayment.priorityProductionDaysSaved}
                onChange={(e) =>
                  onChange({
                    ...paymentPlans,
                    fullPayment: {
                      ...paymentPlans.fullPayment,
                      priorityProductionDaysSaved: Math.max(0, Number(e.target.value) || 0),
                    },
                  })
                }
                className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-sm font-mono font-bold text-gray-900 focus:outline-none focus:border-orange-500 tabular-nums"
              />
              <p className="text-[11px] text-gray-500">Fast-track manufacturing advantage.</p>
            </div>

            <div className="p-4 rounded-2xl bg-[#FAFAFC] border border-gray-200 space-y-1.5">
              <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider">
                Invoice Tag Label
              </label>
              <input
                type="text"
                value={paymentPlans.fullPayment.badgeLabel}
                onChange={(e) =>
                  onChange({
                    ...paymentPlans,
                    fullPayment: {
                      ...paymentPlans.fullPayment,
                      badgeLabel: e.target.value,
                    },
                  })
                }
                className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-xs font-bold text-gray-900 focus:outline-none focus:border-orange-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">
                Discount Line Item Label
              </label>
              <input
                type="text"
                value={paymentPlans.fullPayment.discountLabel}
                onChange={(e) =>
                  onChange({
                    ...paymentPlans,
                    fullPayment: {
                      ...paymentPlans.fullPayment,
                      discountLabel: e.target.value,
                    },
                  })
                }
                className="w-full px-3 py-2 bg-[#FAFAFC] border border-gray-200 rounded-xl text-xs font-semibold text-gray-900 focus:outline-none focus:border-orange-500"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">
                Invoice Terms &amp; Settlement Footer Note
              </label>
              <input
                type="text"
                value={paymentPlans.fullPayment.invoiceTermsNote}
                onChange={(e) =>
                  onChange({
                    ...paymentPlans,
                    fullPayment: {
                      ...paymentPlans.fullPayment,
                      invoiceTermsNote: e.target.value,
                    },
                  })
                }
                className="w-full px-3 py-2 bg-[#FAFAFC] border border-gray-200 rounded-xl text-xs text-gray-800 focus:outline-none focus:border-orange-500"
              />
            </div>
          </div>

          {/* Included Deliverables Checklist */}
          <div className="space-y-3 pt-2 border-t border-gray-100">
            <label className="block text-xs font-extrabold text-gray-900">
              Included Turnkey Settlement Benefits
            </label>
            <div className="space-y-2">
              {paymentPlans.fullPayment.includedBenefits.map((benefit, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <input
                    type="text"
                    value={benefit}
                    onChange={(e) => {
                      const next = paymentPlans.fullPayment.includedBenefits.map((b, i) =>
                        i === idx ? e.target.value : b
                      );
                      onChange({
                        ...paymentPlans,
                        fullPayment: {
                          ...paymentPlans.fullPayment,
                          includedBenefits: next,
                        },
                      });
                    }}
                    className="flex-1 px-3 py-2 bg-[#FAFAFC] border border-gray-200 rounded-xl text-xs text-gray-800 focus:outline-none focus:border-orange-500"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const next = paymentPlans.fullPayment.includedBenefits.filter(
                        (_, i) => i !== idx
                      );
                      onChange({
                        ...paymentPlans,
                        fullPayment: {
                          ...paymentPlans.fullPayment,
                          includedBenefits: next,
                        },
                      });
                    }}
                    className="p-2 text-red-500 hover:bg-red-50 rounded-xl cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={newFullBenefitText}
                onChange={(e) => setNewFullBenefitText(e.target.value)}
                placeholder="Add another benefit (e.g. Zero FX fluctuation risk)..."
                className="flex-1 px-3 py-2 bg-white border border-gray-200 rounded-xl text-xs focus:outline-none focus:border-orange-500"
              />
              <button
                type="button"
                onClick={() => {
                  if (!newFullBenefitText.trim()) return;
                  onChange({
                    ...paymentPlans,
                    fullPayment: {
                      ...paymentPlans.fullPayment,
                      includedBenefits: [
                        ...paymentPlans.fullPayment.includedBenefits,
                        newFullBenefitText.trim(),
                      ],
                    },
                  });
                  setNewFullBenefitText('');
                }}
                className="px-3.5 py-2 bg-gray-900 hover:bg-black text-white rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Benefit</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================
          TAB 4: BANK MORTGAGES & PARTNER BANKS
      ======================================================================== */}
      {subTab === 'mortgages' && (
        <div className="space-y-6">
          {/* Global Commercial Mortgage Parameters */}
          <div className="bg-white p-6 rounded-3xl border border-gray-200 space-y-5">
            <div className="border-b border-gray-100 pb-3">
              <h4 className="text-sm font-extrabold text-gray-900 flex items-center gap-2">
                <Landmark className="w-4 h-4 text-blue-700" />
                <span>Commercial Bank Mortgage Rules &amp; Calculator Defaults</span>
              </h4>
              <p className="text-xs text-gray-500 mt-0.5">
                Configure interest baselines, loan tenure presets, down payment options, pre-qualification checklist, and platform disclaimers.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="p-3.5 rounded-2xl bg-[#FAFAFC] border border-gray-200 space-y-1">
                <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider">
                  Default GHS Rate (% p.a.)
                </label>
                <input
                  type="number"
                  step="0.1"
                  min={0}
                  max={60}
                  value={paymentPlans.bankMortgage.defaultGhsAnnualRate}
                  onChange={(e) =>
                    onChange({
                      ...paymentPlans,
                      bankMortgage: {
                        ...paymentPlans.bankMortgage,
                        defaultGhsAnnualRate: Math.max(0, Number(e.target.value) || 0),
                      },
                    })
                  }
                  className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-sm font-mono font-bold text-gray-900 tabular-nums"
                />
              </div>

              <div className="p-3.5 rounded-2xl bg-[#FAFAFC] border border-gray-200 space-y-1">
                <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider">
                  Default USD Rate (% p.a.)
                </label>
                <input
                  type="number"
                  step="0.1"
                  min={0}
                  max={40}
                  value={paymentPlans.bankMortgage.defaultUsdAnnualRate}
                  onChange={(e) =>
                    onChange({
                      ...paymentPlans,
                      bankMortgage: {
                        ...paymentPlans.bankMortgage,
                        defaultUsdAnnualRate: Math.max(0, Number(e.target.value) || 0),
                      },
                    })
                  }
                  className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-sm font-mono font-bold text-gray-900 tabular-nums"
                />
              </div>

              <div className="p-3.5 rounded-2xl bg-[#FAFAFC] border border-gray-200 space-y-1">
                <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider">
                  Default Tenure (Years)
                </label>
                <input
                  type="number"
                  min={1}
                  max={35}
                  value={paymentPlans.bankMortgage.defaultTenureYears}
                  onChange={(e) =>
                    onChange({
                      ...paymentPlans,
                      bankMortgage: {
                        ...paymentPlans.bankMortgage,
                        defaultTenureYears: Math.max(1, Number(e.target.value) || 15),
                      },
                    })
                  }
                  className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-sm font-mono font-bold text-gray-900 tabular-nums"
                />
              </div>

              <div className="p-3.5 rounded-2xl bg-[#FAFAFC] border border-gray-200 space-y-1">
                <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider">
                  Default Down Payment (%)
                </label>
                <input
                  type="number"
                  min={5}
                  max={80}
                  value={paymentPlans.bankMortgage.defaultDownPaymentPct}
                  onChange={(e) =>
                    onChange({
                      ...paymentPlans,
                      bankMortgage: {
                        ...paymentPlans.bankMortgage,
                        defaultDownPaymentPct: Math.max(5, Number(e.target.value) || 20),
                      },
                    })
                  }
                  className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-sm font-mono font-bold text-gray-900 tabular-nums"
                />
              </div>
            </div>

            {/* Tenure & Down-Payment Preset Chips */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-2xl bg-[#FAFAFC] border border-gray-200 space-y-2.5">
                <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider">
                  Selectable Tenure Presets (Years)
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {paymentPlans.bankMortgage.tenurePresets.map((yr) => (
                    <span
                      key={yr}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-gray-200 text-xs font-mono font-bold text-gray-900"
                    >
                      <span>{yr} Yrs</span>
                      {paymentPlans.bankMortgage.tenurePresets.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            onChange({
                              ...paymentPlans,
                              bankMortgage: {
                                ...paymentPlans.bankMortgage,
                                tenurePresets: paymentPlans.bankMortgage.tenurePresets.filter(
                                  (v) => v !== yr
                                ),
                              },
                            })
                          }
                          className="text-gray-400 hover:text-red-600 cursor-pointer"
                        >
                          ×
                        </button>
                      )}
                    </span>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input
                    type="number"
                    min={1}
                    max={35}
                    placeholder="Add years (e.g. 25)"
                    value={newTenureInput}
                    onChange={(e) => setNewTenureInput(e.target.value)}
                    className="flex-1 px-3 py-1.5 bg-white border border-gray-200 rounded-xl text-xs font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const val = Number(newTenureInput);
                      if (!val || val < 1) return;
                      if (!paymentPlans.bankMortgage.tenurePresets.includes(val)) {
                        onChange({
                          ...paymentPlans,
                          bankMortgage: {
                            ...paymentPlans.bankMortgage,
                            tenurePresets: [...paymentPlans.bankMortgage.tenurePresets, val].sort(
                              (a, b) => a - b
                            ),
                          },
                        });
                      }
                      setNewTenureInput('');
                    }}
                    className="px-3 py-1.5 bg-gray-900 text-white rounded-xl text-xs font-bold cursor-pointer"
                  >
                    Add
                  </button>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-[#FAFAFC] border border-gray-200 space-y-2.5">
                <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider">
                  Selectable Down-Payment Presets (%)
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {paymentPlans.bankMortgage.downPaymentPresets.map((pct) => (
                    <span
                      key={pct}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-gray-200 text-xs font-mono font-bold text-gray-900"
                    >
                      <span>{pct}%</span>
                      {paymentPlans.bankMortgage.downPaymentPresets.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            onChange({
                              ...paymentPlans,
                              bankMortgage: {
                                ...paymentPlans.bankMortgage,
                                downPaymentPresets:
                                  paymentPlans.bankMortgage.downPaymentPresets.filter(
                                    (v) => v !== pct
                                  ),
                              },
                            })
                          }
                          className="text-gray-400 hover:text-red-600 cursor-pointer"
                        >
                          ×
                        </button>
                      )}
                    </span>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input
                    type="number"
                    min={5}
                    max={80}
                    placeholder="Add % (e.g. 25)"
                    value={newDownPctInput}
                    onChange={(e) => setNewDownPctInput(e.target.value)}
                    className="flex-1 px-3 py-1.5 bg-white border border-gray-200 rounded-xl text-xs font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const val = Number(newDownPctInput);
                      if (!val || val < 1 || val > 95) return;
                      if (!paymentPlans.bankMortgage.downPaymentPresets.includes(val)) {
                        onChange({
                          ...paymentPlans,
                          bankMortgage: {
                            ...paymentPlans.bankMortgage,
                            downPaymentPresets: [
                              ...paymentPlans.bankMortgage.downPaymentPresets,
                              val,
                            ].sort((a, b) => a - b),
                          },
                        });
                      }
                      setNewDownPctInput('');
                    }}
                    className="px-3 py-1.5 bg-gray-900 text-white rounded-xl text-xs font-bold cursor-pointer"
                  >
                    Add
                  </button>
                </div>
              </div>
            </div>

            {/* Disclaimers & Sidebar Copy */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">
                  Checkout Mortgage Disclaimer Notice
                </label>
                <textarea
                  rows={2}
                  value={paymentPlans.bankMortgage.financingNotice}
                  onChange={(e) =>
                    onChange({
                      ...paymentPlans,
                      bankMortgage: {
                        ...paymentPlans.bankMortgage,
                        financingNotice: e.target.value,
                      },
                    })
                  }
                  className="w-full px-3 py-2 bg-[#FAFAFC] border border-gray-200 rounded-xl text-xs text-gray-800 resize-none focus:outline-none focus:border-orange-500"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">
                  Configurator Cost Panel Financing Note
                </label>
                <textarea
                  rows={2}
                  value={paymentPlans.bankMortgage.costBuildupSummary}
                  onChange={(e) =>
                    onChange({
                      ...paymentPlans,
                      bankMortgage: {
                        ...paymentPlans.bankMortgage,
                        costBuildupSummary: e.target.value,
                      },
                    })
                  }
                  className="w-full px-3 py-2 bg-[#FAFAFC] border border-gray-200 rounded-xl text-xs text-gray-800 resize-none focus:outline-none focus:border-orange-500"
                />
              </div>
            </div>

            {/* Employment Profiles & Pre-Qualification Checklist */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-2 border-t border-gray-100">
              <div className="space-y-2.5">
                <span className="block text-xs font-extrabold text-gray-900">
                  Applicant Employment Profiles
                </span>
                <div className="space-y-2">
                  {paymentPlans.bankMortgage.employmentProfiles.map((emp, idx) => (
                    <div key={emp.id} className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={emp.enabled}
                        onChange={(e) => {
                          const next = paymentPlans.bankMortgage.employmentProfiles.map((item, i) =>
                            i === idx ? { ...item, enabled: e.target.checked } : item
                          );
                          onChange({
                            ...paymentPlans,
                            bankMortgage: {
                              ...paymentPlans.bankMortgage,
                              employmentProfiles: next,
                            },
                          });
                        }}
                        className="w-4 h-4 accent-blue-600 rounded shrink-0"
                      />
                      <input
                        type="text"
                        value={emp.label}
                        onChange={(e) => {
                          const next = paymentPlans.bankMortgage.employmentProfiles.map((item, i) =>
                            i === idx ? { ...item, label: e.target.value } : item
                          );
                          onChange({
                            ...paymentPlans,
                            bankMortgage: {
                              ...paymentPlans.bankMortgage,
                              employmentProfiles: next,
                            },
                          });
                        }}
                        className="flex-1 px-3 py-1.5 bg-[#FAFAFC] border border-gray-200 rounded-xl text-xs font-semibold text-gray-900"
                      />
                      <span className="text-[10px] font-mono text-gray-400">{emp.id}</span>
                    </div>
                  ))}
                </div>
                <div className="flex flex-wrap gap-4 pt-2 text-xs text-gray-700">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={paymentPlans.bankMortgage.allowPreApprovalForwarding}
                      onChange={(e) =>
                        onChange({
                          ...paymentPlans,
                          bankMortgage: {
                            ...paymentPlans.bankMortgage,
                            allowPreApprovalForwarding: e.target.checked,
                          },
                        })
                      }
                      className="w-4 h-4 accent-blue-600 rounded"
                    />
                    <span>Show bank pre-approval dossier toggle</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={paymentPlans.bankMortgage.defaultPreApprovalChecked}
                      onChange={(e) =>
                        onChange({
                          ...paymentPlans,
                          bankMortgage: {
                            ...paymentPlans.bankMortgage,
                            defaultPreApprovalChecked: e.target.checked,
                          },
                        })
                      }
                      className="w-4 h-4 accent-blue-600 rounded"
                    />
                    <span>Pre-checked by default</span>
                  </label>
                </div>
              </div>

              <div className="space-y-2.5">
                <span className="block text-xs font-extrabold text-gray-900">
                  Pre-Qualification Requirements Checklist
                </span>
                <div className="space-y-2">
                  {paymentPlans.bankMortgage.preQualificationRequirements.map((req, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <input
                        type="text"
                        value={req}
                        onChange={(e) => {
                          const next =
                            paymentPlans.bankMortgage.preQualificationRequirements.map((r, i) =>
                              i === idx ? e.target.value : r
                            );
                          onChange({
                            ...paymentPlans,
                            bankMortgage: {
                              ...paymentPlans.bankMortgage,
                              preQualificationRequirements: next,
                            },
                          });
                        }}
                        className="flex-1 px-3 py-1.5 bg-[#FAFAFC] border border-gray-200 rounded-xl text-xs text-gray-800"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const next =
                            paymentPlans.bankMortgage.preQualificationRequirements.filter(
                              (_, i) => i !== idx
                            );
                          onChange({
                            ...paymentPlans,
                            bankMortgage: {
                              ...paymentPlans.bankMortgage,
                              preQualificationRequirements: next,
                            },
                          });
                        }}
                        className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newRequirementText}
                    onChange={(e) => setNewRequirementText(e.target.value)}
                    placeholder="Add document requirement..."
                    className="flex-1 px-3 py-1.5 bg-white border border-gray-200 rounded-xl text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newRequirementText.trim()) return;
                      onChange({
                        ...paymentPlans,
                        bankMortgage: {
                          ...paymentPlans.bankMortgage,
                          preQualificationRequirements: [
                            ...paymentPlans.bankMortgage.preQualificationRequirements,
                            newRequirementText.trim(),
                          ],
                        },
                      });
                      setNewRequirementText('');
                    }}
                    className="px-3 py-1.5 bg-gray-900 text-white rounded-xl text-xs font-bold cursor-pointer"
                  >
                    Add
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Partner Banks Directory CRUD */}
          <div className="bg-white p-6 rounded-3xl border border-gray-200 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-gray-100 pb-4">
              <div>
                <h4 className="text-sm font-extrabold text-gray-900">
                  Supporting Partner Banks ({activeBanksCount} Active / {paymentPlans.bankMortgage.partnerBanks.length} Total)
                </h4>
                <p className="text-xs text-gray-500">
                  Add or edit mortgage partner institutions, interest rates per currency, minimum down payments, and tenure limits.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={bankSearch}
                    onChange={(e) => setBankSearch(e.target.value)}
                    placeholder="Filter banks..."
                    className="pl-8 pr-3 py-1.5 bg-gray-50 border border-gray-200 rounded-xl text-xs w-44 focus:outline-none focus:border-orange-500"
                  />
                </div>
                <button
                  type="button"
                  onClick={addPartnerBank}
                  className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Partner Bank</span>
                </button>
              </div>
            </div>

            <div className="space-y-3">
              {filteredBanks.map((bank) => (
                <div
                  key={bank.id}
                  className={`p-4 rounded-2xl border space-y-3 ${
                    bank.enabled ? 'bg-[#FAFAFC] border-gray-200' : 'bg-gray-50/50 border-gray-200/60 opacity-70'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-200/80 pb-2.5">
                    <div className="flex items-center gap-2.5">
                      <Landmark className="w-4 h-4 text-blue-700 shrink-0" />
                      <span className="text-xs font-extrabold text-gray-900">{bank.name}</span>
                      <span className="text-[11px] font-mono text-gray-500 tabular-nums">
                        GHS {bank.ghsAnnualRate}% · USD {bank.usdAnnualRate}% · Max {bank.maxTenureYears}y
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => updateBank(bank.id, { enabled: !bank.enabled })}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border flex items-center gap-1 cursor-pointer ${
                          bank.enabled
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : 'bg-gray-100 text-gray-500 border-gray-200'
                        }`}
                      >
                        {bank.enabled ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                        <span>{bank.enabled ? 'Active' : 'Hidden'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => removePartnerBank(bank.id)}
                        className="p-1.5 rounded-lg bg-red-50 text-red-600 hover:bg-red-100 border border-red-200 cursor-pointer"
                        title="Remove bank"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">
                        Bank Name
                      </label>
                      <input
                        type="text"
                        value={bank.name}
                        onChange={(e) => updateBank(bank.id, { name: e.target.value })}
                        className="w-full px-3 py-1.5 bg-white border border-gray-200 rounded-xl text-xs font-bold text-gray-900"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">
                        Tagline
                      </label>
                      <input
                        type="text"
                        value={bank.tagline}
                        onChange={(e) => updateBank(bank.id, { tagline: e.target.value })}
                        className="w-full px-3 py-1.5 bg-white border border-gray-200 rounded-xl text-xs font-semibold text-gray-800"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">
                        SLA / Processing Badge
                      </label>
                      <input
                        type="text"
                        value={bank.processingTimeLabel || ''}
                        onChange={(e) =>
                          updateBank(bank.id, { processingTimeLabel: e.target.value })
                        }
                        placeholder="e.g. 7–14 Business Days"
                        className="w-full px-3 py-1.5 bg-white border border-gray-200 rounded-xl text-xs text-gray-700"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                    <div>
                      <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">
                        GHS APR (%)
                      </label>
                      <input
                        type="number"
                        step="0.1"
                        value={bank.ghsAnnualRate}
                        onChange={(e) =>
                          updateBank(bank.id, {
                            ghsAnnualRate: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        className="w-full px-3 py-1.5 bg-white border border-gray-200 rounded-xl text-xs font-mono font-bold tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">
                        USD APR (%)
                      </label>
                      <input
                        type="number"
                        step="0.1"
                        value={bank.usdAnnualRate}
                        onChange={(e) =>
                          updateBank(bank.id, {
                            usdAnnualRate: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        className="w-full px-3 py-1.5 bg-white border border-gray-200 rounded-xl text-xs font-mono font-bold tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">
                        Max Tenure (Yrs)
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={35}
                        value={bank.maxTenureYears}
                        onChange={(e) =>
                          updateBank(bank.id, {
                            maxTenureYears: Math.max(1, Number(e.target.value) || 15),
                          })
                        }
                        className="w-full px-3 py-1.5 bg-white border border-gray-200 rounded-xl text-xs font-mono font-bold tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">
                        Min Down (%)
                      </label>
                      <input
                        type="number"
                        min={5}
                        max={80}
                        value={bank.minDownPaymentPct}
                        onChange={(e) =>
                          updateBank(bank.id, {
                            minDownPaymentPct: Math.max(5, Number(e.target.value) || 20),
                          })
                        }
                        className="w-full px-3 py-1.5 bg-white border border-gray-200 rounded-xl text-xs font-mono font-bold tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">
                        Desk Email (Opt.)
                      </label>
                      <input
                        type="email"
                        value={bank.forwardingEmail || ''}
                        onChange={(e) => updateBank(bank.id, { forwardingEmail: e.target.value })}
                        placeholder="mortgages@bank.com"
                        className="w-full px-3 py-1.5 bg-white border border-gray-200 rounded-xl text-xs"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">
                      Facility Description
                    </label>
                    <input
                      type="text"
                      value={bank.description}
                      onChange={(e) => updateBank(bank.id, { description: e.target.value })}
                      className="w-full px-3 py-1.5 bg-white border border-gray-200 rounded-xl text-xs text-gray-700"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================
          TAB 5: GOVERNMENT HOUSING SCHEMES (NHF)
      ======================================================================== */}
      {subTab === 'gov' && (
        <div className="space-y-6">
          <div className="bg-white p-6 rounded-3xl border border-gray-200 space-y-5">
            <div className="border-b border-gray-100 pb-3">
              <h4 className="text-sm font-extrabold text-gray-900 flex items-center gap-2">
                <Award className="w-4 h-4 text-emerald-700" />
                <span>Concessional &amp; Government Housing Program Settings</span>
              </h4>
              <p className="text-xs text-gray-500 mt-0.5">
                Configure subsidized national housing interest baselines, screening fields, and comparison calculators.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="p-3.5 rounded-2xl bg-[#FAFAFC] border border-gray-200 space-y-1">
                <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider">
                  Default GHS Concessional APR (%)
                </label>
                <input
                  type="number"
                  step="0.1"
                  value={paymentPlans.govScheme.defaultGhsAnnualRate}
                  onChange={(e) =>
                    onChange({
                      ...paymentPlans,
                      govScheme: {
                        ...paymentPlans.govScheme,
                        defaultGhsAnnualRate: Math.max(0, Number(e.target.value) || 0),
                      },
                    })
                  }
                  className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-sm font-mono font-bold tabular-nums"
                />
              </div>
              <div className="p-3.5 rounded-2xl bg-[#FAFAFC] border border-gray-200 space-y-1">
                <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider">
                  Default USD Concessional APR (%)
                </label>
                <input
                  type="number"
                  step="0.1"
                  value={paymentPlans.govScheme.defaultUsdAnnualRate}
                  onChange={(e) =>
                    onChange({
                      ...paymentPlans,
                      govScheme: {
                        ...paymentPlans.govScheme,
                        defaultUsdAnnualRate: Math.max(0, Number(e.target.value) || 0),
                      },
                    })
                  }
                  className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-sm font-mono font-bold tabular-nums"
                />
              </div>
              <div className="p-3.5 rounded-2xl bg-[#FAFAFC] border border-gray-200 space-y-1">
                <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider">
                  Default Down Payment (%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={50}
                  value={paymentPlans.govScheme.defaultDownPaymentPct}
                  onChange={(e) =>
                    onChange({
                      ...paymentPlans,
                      govScheme: {
                        ...paymentPlans.govScheme,
                        defaultDownPaymentPct: Math.max(0, Number(e.target.value) || 15),
                      },
                    })
                  }
                  className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-sm font-mono font-bold tabular-nums"
                />
              </div>
              <div className="p-3.5 rounded-2xl bg-[#FAFAFC] border border-gray-200 space-y-1">
                <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider">
                  Default Loan Term (Yrs)
                </label>
                <input
                  type="number"
                  min={5}
                  max={35}
                  value={paymentPlans.govScheme.defaultTenureYears}
                  onChange={(e) =>
                    onChange({
                      ...paymentPlans,
                      govScheme: {
                        ...paymentPlans.govScheme,
                        defaultTenureYears: Math.max(1, Number(e.target.value) || 20),
                      },
                    })
                  }
                  className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-sm font-mono font-bold tabular-nums"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">
                  Applicant ID / SSNIT Field Label
                </label>
                <input
                  type="text"
                  value={paymentPlans.govScheme.applicantIdLabel}
                  onChange={(e) =>
                    onChange({
                      ...paymentPlans,
                      govScheme: {
                        ...paymentPlans.govScheme,
                        applicantIdLabel: e.target.value,
                      },
                    })
                  }
                  className="w-full px-3 py-2 bg-[#FAFAFC] border border-gray-200 rounded-xl text-xs font-semibold"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">
                  Applicant ID Placeholder Text
                </label>
                <input
                  type="text"
                  value={paymentPlans.govScheme.applicantIdPlaceholder}
                  onChange={(e) =>
                    onChange({
                      ...paymentPlans,
                      govScheme: {
                        ...paymentPlans.govScheme,
                        applicantIdPlaceholder: e.target.value,
                      },
                    })
                  }
                  className="w-full px-3 py-2 bg-[#FAFAFC] border border-gray-200 rounded-xl text-xs"
                />
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">
                Government Scheme Financing Disclaimer
              </label>
              <textarea
                rows={2}
                value={paymentPlans.govScheme.financingNotice}
                onChange={(e) =>
                  onChange({
                    ...paymentPlans,
                    govScheme: {
                      ...paymentPlans.govScheme,
                      financingNotice: e.target.value,
                    },
                  })
                }
                className="w-full px-3 py-2 bg-[#FAFAFC] border border-gray-200 rounded-xl text-xs resize-none"
              />
            </div>

            <div className="flex flex-wrap gap-5 text-xs text-gray-700 pt-1">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={paymentPlans.govScheme.showSavingsComparison}
                  onChange={(e) =>
                    onChange({
                      ...paymentPlans,
                      govScheme: {
                        ...paymentPlans.govScheme,
                        showSavingsComparison: e.target.checked,
                      },
                    })
                  }
                  className="w-4 h-4 accent-emerald-600 rounded"
                />
                <span>Display monthly savings vs. commercial bank APR</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={paymentPlans.govScheme.applicantIdRequired}
                  onChange={(e) =>
                    onChange({
                      ...paymentPlans,
                      govScheme: {
                        ...paymentPlans.govScheme,
                        applicantIdRequired: e.target.checked,
                      },
                    })
                  }
                  className="w-4 h-4 accent-emerald-600 rounded"
                />
                <span>Require Ghana Card / SSNIT ID before checkout continue</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={paymentPlans.govScheme.allowSubsidyScreening}
                  onChange={(e) =>
                    onChange({
                      ...paymentPlans,
                      govScheme: {
                        ...paymentPlans.govScheme,
                        allowSubsidyScreening: e.target.checked,
                      },
                    })
                  }
                  className="w-4 h-4 accent-emerald-600 rounded"
                />
                <span>Enable NHF pre-screening opt-in checkbox</span>
              </label>
            </div>
          </div>

          {/* Schemes Directory CRUD */}
          <div className="bg-white p-6 rounded-3xl border border-gray-200 space-y-4">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <div>
                <h4 className="text-sm font-extrabold text-gray-900">
                  Registered Housing Schemes ({activeSchemesCount} Active)
                </h4>
                <p className="text-xs text-gray-500">
                  Manage subsidized national schemes, civil service windows, and diaspora programs.
                </p>
              </div>
              <button
                type="button"
                onClick={addGovScheme}
                className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Housing Scheme</span>
              </button>
            </div>

            <div className="space-y-3">
              {paymentPlans.govScheme.schemes.map((scheme) => (
                <div
                  key={scheme.id}
                  className={`p-4 rounded-2xl border space-y-3 ${
                    scheme.enabled ? 'bg-[#FAFAFC] border-gray-200' : 'bg-gray-50/50 border-gray-200/60 opacity-70'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-200/80 pb-2.5">
                    <div className="flex items-center gap-2">
                      <Award className="w-4 h-4 text-emerald-700 shrink-0" />
                      <span className="text-xs font-extrabold text-gray-900">{scheme.title}</span>
                      <span className="text-[11px] font-mono text-gray-500 tabular-nums">
                        GHS {scheme.ghsAnnualRate}% · USD {scheme.usdAnnualRate}% · {scheme.downPaymentPct}% Down · {scheme.tenureYears}y
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => updateScheme(scheme.id, { enabled: !scheme.enabled })}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border flex items-center gap-1 cursor-pointer ${
                          scheme.enabled
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : 'bg-gray-100 text-gray-500 border-gray-200'
                        }`}
                      >
                        {scheme.enabled ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                        <span>{scheme.enabled ? 'Active' : 'Hidden'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => removeGovScheme(scheme.id)}
                        className="p-1.5 rounded-lg bg-red-50 text-red-600 hover:bg-red-100 border border-red-200 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">
                        Scheme Title
                      </label>
                      <input
                        type="text"
                        value={scheme.title}
                        onChange={(e) => updateScheme(scheme.id, { title: e.target.value })}
                        className="w-full px-3 py-1.5 bg-white border border-gray-200 rounded-xl text-xs font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">
                        Sponsoring Body
                      </label>
                      <input
                        type="text"
                        value={scheme.sponsor}
                        onChange={(e) => updateScheme(scheme.id, { sponsor: e.target.value })}
                        className="w-full px-3 py-1.5 bg-white border border-gray-200 rounded-xl text-xs font-semibold"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">
                        Rate Label Badge
                      </label>
                      <input
                        type="text"
                        value={scheme.rateLabel}
                        onChange={(e) => updateScheme(scheme.id, { rateLabel: e.target.value })}
                        className="w-full px-3 py-1.5 bg-white border border-gray-200 rounded-xl text-xs font-semibold"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">
                        GHS APR (%)
                      </label>
                      <input
                        type="number"
                        step="0.1"
                        value={scheme.ghsAnnualRate}
                        onChange={(e) =>
                          updateScheme(scheme.id, {
                            ghsAnnualRate: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        className="w-full px-3 py-1.5 bg-white border border-gray-200 rounded-xl text-xs font-mono font-bold tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">
                        USD APR (%)
                      </label>
                      <input
                        type="number"
                        step="0.1"
                        value={scheme.usdAnnualRate}
                        onChange={(e) =>
                          updateScheme(scheme.id, {
                            usdAnnualRate: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        className="w-full px-3 py-1.5 bg-white border border-gray-200 rounded-xl text-xs font-mono font-bold tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">
                        Down Payment (%)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={50}
                        value={scheme.downPaymentPct}
                        onChange={(e) =>
                          updateScheme(scheme.id, {
                            downPaymentPct: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        className="w-full px-3 py-1.5 bg-white border border-gray-200 rounded-xl text-xs font-mono font-bold tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">
                        Term (Years)
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={35}
                        value={scheme.tenureYears}
                        onChange={(e) =>
                          updateScheme(scheme.id, {
                            tenureYears: Math.max(1, Number(e.target.value) || 20),
                          })
                        }
                        className="w-full px-3 py-1.5 bg-white border border-gray-200 rounded-xl text-xs font-mono font-bold tabular-nums"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">
                        Eligibility Criteria
                      </label>
                      <input
                        type="text"
                        value={scheme.eligibility}
                        onChange={(e) => updateScheme(scheme.id, { eligibility: e.target.value })}
                        className="w-full px-3 py-1.5 bg-white border border-gray-200 rounded-xl text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">
                        Description
                      </label>
                      <input
                        type="text"
                        value={scheme.description}
                        onChange={(e) => updateScheme(scheme.id, { description: e.target.value })}
                        className="w-full px-3 py-1.5 bg-white border border-gray-200 rounded-xl text-xs"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================
          TAB 6: LIVE PAYMENT & AMORTIZATION SIMULATOR
      ======================================================================== */}
      {subTab === 'simulator' && (
        <div className="space-y-6">
          <div className="bg-white p-6 rounded-3xl border border-gray-200 space-y-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-gray-100 pb-4">
              <div>
                <h4 className="text-sm font-extrabold text-gray-900 flex items-center gap-2">
                  <Calculator className="w-4 h-4 text-orange-600" />
                  <span>Live Customer Checkout Preview ({currCode})</span>
                </h4>
                <p className="text-xs text-gray-500">
                  Simulate how your current payment rules render for any home footprint before customers reserve.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={simModelId}
                  onChange={(e) => setSimModelId(e.target.value)}
                  className="px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-900 cursor-pointer"
                >
                  {models.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({fmt(m.basePrice)})
                    </option>
                  ))}
                </select>
                <label className="px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={simIncludeFreight}
                    onChange={(e) => setSimIncludeFreight(e.target.checked)}
                    className="accent-orange-600"
                  />
                  <span>Freight</span>
                </label>
                <label className="px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={simIncludeSitePrep}
                    onChange={(e) => setSimIncludeSitePrep(e.target.checked)}
                    className="accent-orange-600"
                  />
                  <span>Clearing &amp; Install</span>
                </label>
              </div>
            </div>

            {/* Eligible Plan Summary */}
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-bold text-gray-600">Eligible Checkout Plans:</span>
              {simData.enabledPlans.length === 0 ? (
                <span className="text-red-600 font-bold">No plans active for this order threshold</span>
              ) : (
                simData.enabledPlans.map((p) => (
                  <span
                    key={p.id}
                    className={`px-2.5 py-1 rounded-lg border font-bold text-[11px] ${
                      p.id === paymentPlans.defaultPlanId
                        ? 'bg-orange-50 text-orange-800 border-orange-300'
                        : 'bg-gray-50 text-gray-800 border-gray-200'
                    }`}
                  >
                    {p.title}
                    {p.id === paymentPlans.defaultPlanId ? ' (Default)' : ''}
                  </span>
                ))
              )}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Milestone Schedule Preview */}
              <div className="p-4 rounded-2xl bg-[#FAFAFC] border border-gray-200 space-y-3">
                <div className="flex items-center justify-between border-b border-gray-200 pb-2">
                  <span className="text-xs font-extrabold text-gray-900">
                    {paymentPlans.plans.milestone.title}
                  </span>
                  <span className="font-mono text-xs font-bold text-orange-700 tabular-nums">
                    Sum: {fmt(simData.milestonesSum)}
                  </span>
                </div>
                <div className="space-y-2">
                  {simData.milestones.map((ms) => (
                    <div
                      key={ms.id}
                      className="p-2.5 rounded-xl bg-white border border-gray-200 flex items-start justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-gray-900 truncate">{ms.title}</div>
                        <div className="text-[11px] text-gray-500 truncate">{ms.timing}</div>
                      </div>
                      <span className="font-mono font-bold text-gray-950 shrink-0 tabular-nums">
                        {fmt(ms.amount)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Full Turnkey + Financing Previews */}
              <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-[#FAFAFC] border border-gray-200 space-y-2 text-xs">
                  <div className="flex items-center justify-between border-b border-gray-200 pb-2">
                    <span className="font-extrabold text-gray-900">
                      {paymentPlans.plans.full.title}
                    </span>
                    <span className="font-mono text-[11px] text-gray-500">
                      -{paymentPlans.fullPayment.discountPercent}% Discount
                    </span>
                  </div>
                  <div className="flex justify-between text-gray-600">
                    <span>Gross Turnkey Contract:</span>
                    <span className="font-mono font-bold tabular-nums">{fmt(simData.grossTurnkeyUsd)}</span>
                  </div>
                  {simData.fullPricing.discountUsd > 0 && (
                    <div className="flex justify-between text-emerald-700 font-semibold">
                      <span>{paymentPlans.fullPayment.discountLabel}:</span>
                      <span className="font-mono tabular-nums">-{fmt(simData.fullPricing.discountUsd)}</span>
                    </div>
                  )}
                  {simData.fullPricing.processingFeeUsd > 0 && (
                    <div className="flex justify-between text-gray-600">
                      <span>Wire / Processing Fee:</span>
                      <span className="font-mono tabular-nums">+{fmt(simData.fullPricing.processingFeeUsd)}</span>
                    </div>
                  )}
                  <div className="flex justify-between pt-2 border-t border-gray-200 font-extrabold text-gray-950 text-sm">
                    <span>Net Full Turnkey Invoice:</span>
                    <span className="font-mono text-orange-700 tabular-nums">
                      {fmt(simData.fullPricing.finalTotalUsd)}
                    </span>
                  </div>
                </div>

                {/* Bank + Gov Comparative Monthly Card */}
                <div className="p-4 rounded-2xl bg-[#FAFAFC] border border-gray-200 space-y-3 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <select
                      value={simData.selectedBank?.id || ''}
                      onChange={(e) => setSimBankId(e.target.value)}
                      className="px-2.5 py-1.5 bg-white border border-gray-200 rounded-lg text-xs font-semibold"
                    >
                      {paymentPlans.bankMortgage.partnerBanks
                        .filter((b) => b.enabled)
                        .map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.name}
                          </option>
                        ))}
                    </select>
                    <select
                      value={simTenure}
                      onChange={(e) => setSimTenure(Number(e.target.value))}
                      className="px-2.5 py-1.5 bg-white border border-gray-200 rounded-lg text-xs font-mono font-semibold"
                    >
                      {paymentPlans.bankMortgage.tenurePresets.map((yr) => (
                        <option key={yr} value={yr}>
                          {yr} Years
                        </option>
                      ))}
                    </select>
                    <select
                      value={simDownPct}
                      onChange={(e) => setSimDownPct(Number(e.target.value))}
                      className="px-2.5 py-1.5 bg-white border border-gray-200 rounded-lg text-xs font-mono font-semibold"
                    >
                      {paymentPlans.bankMortgage.downPaymentPresets.map((pct) => (
                        <option key={pct} value={pct}>
                          {pct}% Down
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div className="p-3 rounded-xl bg-white border border-blue-200 space-y-1">
                      <div className="text-[10px] font-bold uppercase text-blue-700">
                        Commercial Bank ({simData.bankApr}% p.a.)
                      </div>
                      <div className="text-base font-mono font-black text-gray-950 tabular-nums">
                        {fmt(simData.bankMonthlyUsd)}/mo
                      </div>
                      <div className="text-[11px] text-gray-500 tabular-nums">
                        Down: {fmt(simData.bankDownUsd)} · Financed: {fmt(simData.bankPrincipalUsd)}
                      </div>
                    </div>

                    <div className="p-3 rounded-xl bg-white border border-emerald-200 space-y-1">
                      <div className="text-[10px] font-bold uppercase text-emerald-700">
                        NHF Scheme ({simData.govApr}% p.a.)
                      </div>
                      <div className="text-base font-mono font-black text-emerald-800 tabular-nums">
                        {fmt(simData.govMonthlyUsd)}/mo
                      </div>
                      <div className="text-[11px] text-emerald-700 font-semibold tabular-nums">
                        Saves {fmt(simData.govMonthlySavingsUsd)}/mo vs commercial ({simData.govTenure}y)
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
