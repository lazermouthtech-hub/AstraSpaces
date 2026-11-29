import {
  BankMortgageProgramConfig,
  DepositAndEscrowPolicy,
  FullPaymentPlanSettings,
  GovHousingSchemeConfig,
  GovSchemeProgramConfig,
  MilestoneStageTemplate,
  PartnerBankConfig,
  PaymentMilestoneItem,
  PaymentOptionType,
  PaymentPlanMethodConfig,
  PaymentPlansConfig,
} from '../types';

export const DEFAULT_PAYMENT_PLANS_CONFIG: PaymentPlansConfig = {
  defaultPlanId: 'milestone',
  plans: {
    milestone: {
      id: 'milestone',
      isEnabled: true,
      showInCostBuildup: true,
      title: 'Direct Milestone Plan',
      shortLabel: 'Milestone Plan',
      badgeText: '4 Milestones',
      description:
        'Pay progressively in 4 transparent stages: House build first, ocean freight next, customs/transport on arrival, and assembly on site.',
      summarySubtitle: 'Pay stage by stage',
      ctaButtonLabel: 'Proceed with Milestone Plan',
      displayOrder: 1,
      minOrderUsd: 0,
      recommended: true,
    },
    full: {
      id: 'full',
      isEnabled: true,
      showInCostBuildup: true,
      title: 'Full Turnkey Invoice',
      shortLabel: 'Full Payment',
      badgeText: 'Single Invoice',
      description:
        'Single consolidated contract covering manufacturing, international shipping, destination port clearance, and certified assembly.',
      summarySubtitle: 'Single lump-sum invoice',
      ctaButtonLabel: 'Proceed with Full Payment',
      displayOrder: 2,
      minOrderUsd: 0,
      recommended: false,
    },
    bank_mortgage: {
      id: 'bank_mortgage',
      isEnabled: true,
      showInCostBuildup: false,
      title: 'Bank Mortgage & Loans',
      shortLabel: 'Bank Mortgage',
      badgeText: 'Supporting Banks',
      description:
        'Pre-qualify with partner banks (Republic Bank, Stanbic, Ecobank, Absa). Spread payments over 5–20 years with loan pre-approval.',
      summarySubtitle: '5–20 yr bank mortgage',
      ctaButtonLabel: 'Proceed with Bank Mortgage',
      displayOrder: 3,
      minOrderUsd: 5000,
      recommended: false,
    },
    gov_scheme: {
      id: 'gov_scheme',
      isEnabled: true,
      showInCostBuildup: false,
      title: 'Gov Housing Schemes',
      shortLabel: 'Gov Housing (NHF)',
      badgeText: 'Subsidized',
      description:
        'Access National Housing & Mortgage Fund (NHF) concessional rates for civil servants, formal contributors & diaspora.',
      summarySubtitle: 'Subsidized national housing',
      ctaButtonLabel: 'Proceed with NHF Scheme',
      displayOrder: 4,
      minOrderUsd: 5000,
      recommended: false,
    },
  },
  depositPolicy: {
    isRefundable: true,
    refundPolicyBadge: '100% Refundable Queue Lock',
    refundPolicyNotice:
      'Your reservation deposit locks in priority manufacturing queue placement and is fully refundable anytime prior to factory assembly initiation.',
    slotHoldDays: 7,
    creditDepositToStageOne: true,
    acceptedChannels: [
      {
        id: 'channel-bank-wire',
        label: 'Bank Wire / SWIFT / RTGS',
        details: 'Corporate escrow account settlement for USD & GHS invoices',
        enabled: true,
      },
      {
        id: 'channel-mobile-money',
        label: 'Mobile Money (MTN MoMo / Telecel Cash)',
        details: 'Instant local deposit settlement for Ghana Cedi reservations',
        enabled: true,
      },
      {
        id: 'channel-card',
        label: 'Visa / Mastercard / Diaspora Card',
        details: 'International card settlement for initial slot reservation',
        enabled: true,
      },
      {
        id: 'channel-bank-disbursement',
        label: 'Partner Bank Mortgage Disbursement',
        details: 'Direct tranche release from underwriting partner bank escrow',
        enabled: true,
      },
    ],
  },
  milestoneStages: [
    {
      id: 'milestone-1-house',
      stageNumber: 1,
      stageKey: 'house_manufacturing',
      title: '1. House Manufacturing & Interior Modules',
      shortLabel: 'House Build (Separate)',
      timing: 'Due Separately Upfront to Start Manufacturing',
      triggerEvent: 'Pay separately for the house to initiate factory fabrication',
      description:
        'Q235 steel chassis, Rockwool insulation panels, Low-E glass, interior bathroom/kitchen modules, and customized finishes.',
      allocationMode: 'house_total',
      allocationValue: 100,
      dueWindowDays: 3,
      escrowProtected: true,
      isHouseSeparate: true,
      enabled: true,
      colorTheme: 'orange',
    },
    {
      id: 'milestone-2-freight',
      stageNumber: 2,
      stageKey: 'international_freight',
      title: '2. International Ocean Freight & Insurance',
      shortLabel: "Int'l Freight & Insurance",
      timing: 'Due After Factory Finishes Manufacturing',
      triggerEvent: 'Pay after the factory has finished manufacturing the house',
      description:
        'Sealed 40HQ container ocean freight shipping & transit cargo coverage from the factory port to arrival seaport.',
      allocationMode: 'freight_stage',
      allocationValue: 100,
      dueWindowDays: 5,
      escrowProtected: true,
      isHouseSeparate: false,
      enabled: true,
      colorTheme: 'blue',
    },
    {
      id: 'milestone-3-clearing-transport',
      stageNumber: 3,
      stageKey: 'clearing_transport',
      title: '3. Port Clearing & Local Site Transportation',
      shortLabel: 'Customs & Local Logistics',
      timing: 'Due When Container Arrives at Destination Port',
      triggerEvent:
        'Pay when your container arrives for customs clearance and transportation of the house to your site locally',
      description:
        'Port customs clearance, terminal cargo handling, duty documentation, and heavy-duty flatbed transport of the container to your site.',
      allocationMode: 'clearing_stage',
      allocationValue: 100,
      dueWindowDays: 5,
      escrowProtected: true,
      isHouseSeparate: false,
      enabled: true,
      colorTheme: 'amber',
    },
    {
      id: 'milestone-4-installation',
      stageNumber: 4,
      stageKey: 'installation',
      title: '4. Site Preparation, Permits & Installation',
      shortLabel: 'Site Prep, Permits & Install',
      timing: 'Due Upon Container Arrival on Site for Installation',
      triggerEvent:
        'Pay upon container arrival on site for certified positioning, expansion, and installation',
      description:
        'Certified crane placement, local municipal permission fees, foundation tie-downs, wing expansion, and utility connections.',
      allocationMode: 'installation_stage',
      allocationValue: 100,
      dueWindowDays: 3,
      escrowProtected: true,
      isHouseSeparate: false,
      enabled: true,
      colorTheme: 'emerald',
    },
  ],
  fullPayment: {
    discountPercent: 0,
    discountLabel: 'Full Turnkey Settlement Incentive',
    processingFeeUsd: 0,
    priorityProductionDaysSaved: 14,
    badgeLabel: 'Single Invoice',
    invoiceTermsNote:
      'Single consolidated turnkey invoice covering factory build, international freight, destination port clearing, and certified on-site assembly.',
    includedBenefits: [
      'Guaranteed price lock against exchange & freight volatility',
      'Priority factory line allocation with consolidated dispatch schedule',
      'Dedicated single-point project engineer from build to key handover',
    ],
  },
  bankMortgage: {
    financingNotice:
      'We do not have monthly financing on our platform. All financing options, underwriting, and loan terms are managed entirely by our supporting banks.',
    costBuildupSummary:
      'Financing options are managed entirely by our supporting banks. We do not provide monthly financing on our platform.',
    costBuildupBadge: 'Supporting Banks',
    defaultGhsAnnualRate: 19.5,
    defaultUsdAnnualRate: 9.5,
    tenurePresets: [5, 10, 15, 20],
    downPaymentPresets: [15, 20, 30],
    defaultTenureYears: 15,
    defaultDownPaymentPct: 20,
    allowPreApprovalForwarding: true,
    defaultPreApprovalChecked: true,
    partnerBanks: [
      {
        id: 'Republic Bank Ghana',
        name: 'Republic Bank Ghana',
        tagline: 'Leading Mortgage Specialist',
        description: 'Home purchase & completion financing with up to 20-year terms.',
        enabled: true,
        ghsAnnualRate: 19.5,
        usdAnnualRate: 9.5,
        minTenureYears: 5,
        maxTenureYears: 20,
        minDownPaymentPct: 15,
        allowedEmploymentTypes: ['salaried', 'civil_servant', 'self_employed', 'diaspora'],
        processingTimeLabel: '7–14 Business Days',
        badgeText: '15% Min Down',
      },
      {
        id: 'Stanbic Bank Ghana',
        name: 'Stanbic Bank Ghana',
        tagline: 'Home Loans & Diaspora Mortgages',
        description: 'Competitive cedi and USD mortgage facilities for local and diaspora buyers.',
        enabled: true,
        ghsAnnualRate: 19.5,
        usdAnnualRate: 9.0,
        minTenureYears: 5,
        maxTenureYears: 20,
        minDownPaymentPct: 20,
        allowedEmploymentTypes: ['salaried', 'civil_servant', 'self_employed', 'diaspora'],
        processingTimeLabel: '10–15 Business Days',
        badgeText: 'Multi-Currency',
      },
      {
        id: 'Ecobank Ghana',
        name: 'Ecobank Ghana',
        tagline: 'Pan-African Modular Housing Facility',
        description: 'Fast-tracked pre-qualification and structured milestone disbursements.',
        enabled: true,
        ghsAnnualRate: 20.0,
        usdAnnualRate: 9.5,
        minTenureYears: 5,
        maxTenureYears: 15,
        minDownPaymentPct: 20,
        allowedEmploymentTypes: ['salaried', 'civil_servant', 'self_employed', 'diaspora'],
        processingTimeLabel: '7–10 Business Days',
        badgeText: 'Fast Track',
      },
      {
        id: 'Absa Bank Ghana',
        name: 'Absa Bank Ghana',
        tagline: 'Affordable Home Financing Solutions',
        description: 'Structured residential financing with vetted builder partners.',
        enabled: true,
        ghsAnnualRate: 19.5,
        usdAnnualRate: 9.5,
        minTenureYears: 5,
        maxTenureYears: 20,
        minDownPaymentPct: 20,
        allowedEmploymentTypes: ['salaried', 'civil_servant', 'self_employed'],
        processingTimeLabel: '10–14 Business Days',
        badgeText: 'Builder Vetted',
      },
      {
        id: 'GCB Bank PLC',
        name: 'GCB Bank PLC',
        tagline: 'Public & Private Payroll Schemes',
        description: 'Nationwide institutional backing with direct payroll deductions.',
        enabled: true,
        ghsAnnualRate: 18.9,
        usdAnnualRate: 9.5,
        minTenureYears: 5,
        maxTenureYears: 15,
        minDownPaymentPct: 20,
        allowedEmploymentTypes: ['salaried', 'civil_servant'],
        processingTimeLabel: '10–14 Business Days',
        badgeText: 'Payroll Desk',
      },
      {
        id: 'Diaspora Mortgage Desk',
        name: 'Diaspora Mortgage Desk',
        tagline: 'Foreign Remittance & Global Citizens',
        description: 'For Ghanaians in US, UK, Canada & Europe utilizing overseas income proof.',
        enabled: true,
        ghsAnnualRate: 19.5,
        usdAnnualRate: 8.5,
        minTenureYears: 5,
        maxTenureYears: 20,
        minDownPaymentPct: 20,
        allowedEmploymentTypes: ['diaspora', 'salaried', 'self_employed'],
        processingTimeLabel: '10–18 Business Days',
        badgeText: 'Overseas Income',
      },
    ],
    employmentProfiles: [
      { id: 'salaried', label: 'Formal Salaried', enabled: true },
      { id: 'civil_servant', label: 'Public Sector / Civil', enabled: true },
      { id: 'self_employed', label: 'Business Owner', enabled: true },
      { id: 'diaspora', label: 'Diaspora Remittance', enabled: true },
    ],
    preQualificationRequirements: [
      '3–6 months recent payslips or 12 months audited bank statements',
      'Valid Ghana Card / Passport & Tax/SSNIT Number',
      'Site allocation, land title deed, or lease agreement',
    ],
  },
  govScheme: {
    financingNotice:
      '10Apples does not provide in-house credit. All subsidized housing facilities and monthly terms are managed and disbursed directly by our partner banks under the national housing scheme.',
    defaultGhsAnnualRate: 11.5,
    defaultUsdAnnualRate: 6.5,
    defaultDownPaymentPct: 15,
    defaultTenureYears: 20,
    showSavingsComparison: true,
    applicantIdLabel: 'Ghana Card, SSNIT Contributor ID, or Staff ID',
    applicantIdPlaceholder: 'e.g. GHA-123456789-0 or SSNIT # / Ministry Staff ID',
    applicantIdRequired: false,
    allowSubsidyScreening: true,
    defaultSubsidyScreeningChecked: true,
    schemes: [
      {
        id: 'nhf_civil_servant',
        title: 'Public Sector & Civil Servant NHF Facility',
        sponsor: 'National Housing and Mortgage Fund (NHF)',
        rateLabel: '11.5% Concessional Rate',
        description:
          'Subsidized mortgage program for teachers, health personnel, civil service, police & military officers.',
        badge: '11.5% Subsidized',
        eligibility: 'Civil servants, public sector employees, SSNIT active contributors',
        ghsAnnualRate: 11.5,
        usdAnnualRate: 6.5,
        downPaymentPct: 15,
        tenureYears: 20,
        enabled: true,
      },
      {
        id: 'nhf_general_affordable',
        title: 'National Homeownership Fund (Affordable Housing Pilot)',
        sponsor: 'Ministry of Works & Housing / NHF',
        rateLabel: 'Concessional Single-Digit Window',
        description:
          'National program enabling affordable prefabricated home acquisition with public interest subsidies.',
        badge: 'National Program',
        eligibility: 'Formal & informal sector workers with verified income & SSNIT',
        ghsAnnualRate: 11.5,
        usdAnnualRate: 6.5,
        downPaymentPct: 15,
        tenureYears: 20,
        enabled: true,
      },
      {
        id: 'nhf_diaspora_reit',
        title: 'Diaspora Returnee & Homeownership Window',
        sponsor: 'Diaspora Engagement / Housing Scheme',
        rateLabel: 'Concessional Diaspora Facility',
        description:
          'Special channel for overseas Ghanaians investing in modular homes with escrow protections.',
        badge: 'Diaspora Window',
        eligibility: 'Ghanaians abroad with verified remittances and valid Ghana Card',
        ghsAnnualRate: 11.5,
        usdAnnualRate: 6.5,
        downPaymentPct: 15,
        tenureYears: 20,
        enabled: true,
      },
    ],
  },
};

const clone = <T,>(val: T): T => JSON.parse(JSON.stringify(val));

export const createDefaultPaymentPlansConfig = (): PaymentPlansConfig =>
  clone(DEFAULT_PAYMENT_PLANS_CONFIG);

export const mergePaymentPlansConfig = (
  raw?: Partial<PaymentPlansConfig> | null
): PaymentPlansConfig => {
  const def = createDefaultPaymentPlansConfig();
  if (!raw || typeof raw !== 'object') return def;

  const planIds: PaymentOptionType[] = ['milestone', 'full', 'bank_mortgage', 'gov_scheme'];
  const mergedPlans = { ...def.plans };
  planIds.forEach((id) => {
    const incoming = raw.plans?.[id];
    if (incoming) {
      mergedPlans[id] = {
        ...def.plans[id],
        ...incoming,
        id,
      };
    }
  });

  const mergedDeposit: DepositAndEscrowPolicy = {
    ...def.depositPolicy,
    ...(raw.depositPolicy || {}),
    acceptedChannels: Array.isArray(raw.depositPolicy?.acceptedChannels)
      ? raw.depositPolicy!.acceptedChannels
      : def.depositPolicy.acceptedChannels,
  };

  const mergedStages: MilestoneStageTemplate[] = Array.isArray(raw.milestoneStages)
    ? raw.milestoneStages.map((s, idx) => ({
        ...(def.milestoneStages[idx] || def.milestoneStages[0]),
        ...s,
        stageNumber: s.stageNumber || idx + 1,
      }))
    : def.milestoneStages;

  const mergedFullPayment: FullPaymentPlanSettings = {
    ...def.fullPayment,
    ...(raw.fullPayment || {}),
    includedBenefits: Array.isArray(raw.fullPayment?.includedBenefits)
      ? raw.fullPayment!.includedBenefits
      : def.fullPayment.includedBenefits,
  };

  const mergedBanks: PartnerBankConfig[] = Array.isArray(raw.bankMortgage?.partnerBanks)
    ? raw.bankMortgage!.partnerBanks.map((b, idx) => ({
        ...(def.bankMortgage.partnerBanks[idx] || def.bankMortgage.partnerBanks[0]),
        ...b,
      }))
    : def.bankMortgage.partnerBanks;

  const mergedBankMortgage: BankMortgageProgramConfig = {
    ...def.bankMortgage,
    ...(raw.bankMortgage || {}),
    tenurePresets:
      Array.isArray(raw.bankMortgage?.tenurePresets) && raw.bankMortgage!.tenurePresets.length > 0
        ? raw.bankMortgage!.tenurePresets
        : def.bankMortgage.tenurePresets,
    downPaymentPresets:
      Array.isArray(raw.bankMortgage?.downPaymentPresets) &&
      raw.bankMortgage!.downPaymentPresets.length > 0
        ? raw.bankMortgage!.downPaymentPresets
        : def.bankMortgage.downPaymentPresets,
    partnerBanks: mergedBanks,
    employmentProfiles: Array.isArray(raw.bankMortgage?.employmentProfiles)
      ? raw.bankMortgage!.employmentProfiles
      : def.bankMortgage.employmentProfiles,
    preQualificationRequirements: Array.isArray(raw.bankMortgage?.preQualificationRequirements)
      ? raw.bankMortgage!.preQualificationRequirements
      : def.bankMortgage.preQualificationRequirements,
  };

  const mergedSchemes: GovHousingSchemeConfig[] = Array.isArray(raw.govScheme?.schemes)
    ? raw.govScheme!.schemes.map((s, idx) => ({
        ...(def.govScheme.schemes[idx] || def.govScheme.schemes[0]),
        ...s,
      }))
    : def.govScheme.schemes;

  const mergedGovScheme: GovSchemeProgramConfig = {
    ...def.govScheme,
    ...(raw.govScheme || {}),
    schemes: mergedSchemes,
  };

  const candidateDefault = raw.defaultPlanId || def.defaultPlanId;
  const resolvedDefault =
    mergedPlans[candidateDefault]?.isEnabled
      ? candidateDefault
      : planIds.find((id) => mergedPlans[id]?.isEnabled) || 'milestone';

  return {
    defaultPlanId: resolvedDefault,
    plans: mergedPlans,
    depositPolicy: mergedDeposit,
    milestoneStages: mergedStages,
    fullPayment: mergedFullPayment,
    bankMortgage: mergedBankMortgage,
    govScheme: mergedGovScheme,
  };
};

export const getOrderedEnabledPlans = (
  cfg: PaymentPlansConfig,
  orderTotalUsd?: number
): PaymentPlanMethodConfig[] => {
  return Object.values(cfg.plans)
    .filter((p) => {
      if (!p.isEnabled) return false;
      if (orderTotalUsd !== undefined && p.minOrderUsd > 0 && orderTotalUsd < p.minOrderUsd) {
        return false;
      }
      return true;
    })
    .sort((a, b) => a.displayOrder - b.displayOrder);
};

export const resolveSafePaymentOption = (
  cfg: PaymentPlansConfig,
  preferred?: PaymentOptionType,
  orderTotalUsd?: number
): PaymentOptionType => {
  const enabled = getOrderedEnabledPlans(cfg, orderTotalUsd);
  if (preferred && enabled.some((p) => p.id === preferred)) return preferred;
  if (enabled.some((p) => p.id === cfg.defaultPlanId)) return cfg.defaultPlanId;
  return enabled[0]?.id || 'milestone';
};

export const computeFullPaymentPricing = (
  cfg: PaymentPlansConfig,
  grossTurnkeyUsd: number
) => {
  const discountPct = Math.max(0, Math.min(50, Number(cfg.fullPayment?.discountPercent) || 0));
  const processingFeeUsd = Math.max(0, Number(cfg.fullPayment?.processingFeeUsd) || 0);
  const discountUsd = Math.round((grossTurnkeyUsd * discountPct) / 100);
  const finalTotalUsd = Math.max(0, grossTurnkeyUsd - discountUsd + processingFeeUsd);

  return {
    discountPercent: discountPct,
    discountUsd,
    processingFeeUsd,
    finalTotalUsd,
    hasAdjustment: discountUsd > 0 || processingFeeUsd > 0,
  };
};

export const buildMilestoneSchedule = (
  cfg: PaymentPlansConfig,
  amounts: {
    houseTotalUsd: number;
    freightUsd: number;
    clearingUsd: number;
    installationUsd: number;
    turnkeyTotalUsd: number;
  }
): PaymentMilestoneItem[] => {
  const activeStages = (cfg.milestoneStages || []).filter((s) => s.enabled !== false);
  return activeStages.map((stage, idx) => {
    let resolvedAmount = 0;
    switch (stage.allocationMode) {
      case 'house_total':
        resolvedAmount = amounts.houseTotalUsd;
        break;
      case 'freight_stage':
        resolvedAmount = amounts.freightUsd;
        break;
      case 'clearing_stage':
        resolvedAmount = amounts.clearingUsd;
        break;
      case 'installation_stage':
        resolvedAmount = amounts.installationUsd;
        break;
      case 'percent_of_house':
        resolvedAmount = Math.round((amounts.houseTotalUsd * (Number(stage.allocationValue) || 0)) / 100);
        break;
      case 'percent_of_turnkey':
        resolvedAmount = Math.round((amounts.turnkeyTotalUsd * (Number(stage.allocationValue) || 0)) / 100);
        break;
      case 'fixed_usd':
        resolvedAmount = Math.max(0, Number(stage.allocationValue) || 0);
        break;
      default:
        resolvedAmount = 0;
    }

    return {
      id: stage.id,
      stageNumber: idx + 1,
      stageKey: stage.stageKey,
      title: stage.title,
      timing: stage.timing,
      triggerEvent: stage.triggerEvent,
      amount: resolvedAmount,
      description: stage.description,
      isHouseSeparate: stage.isHouseSeparate,
      dueWindowDays: stage.dueWindowDays,
      escrowProtected: stage.escrowProtected,
      colorTheme: stage.colorTheme,
      status: idx === 0 ? 'due_now' : 'upcoming',
    };
  });
};

export const computeMonthlyMortgagePayment = (
  principal: number,
  annualRatePercent: number,
  tenureYears: number
): number => {
  if (principal <= 0 || tenureYears <= 0) return 0;
  const totalMonths = tenureYears * 12;
  const monthlyRate = annualRatePercent / 100 / 12;
  if (monthlyRate <= 0) return Math.round(principal / totalMonths);
  const factor = Math.pow(1 + monthlyRate, totalMonths);
  return Math.round((principal * monthlyRate * factor) / (factor - 1));
};
