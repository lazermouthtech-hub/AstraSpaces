import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import confetti from 'canvas-confetti';
import { CustomizationState, PaymentMilestoneItem, PaymentOptionType } from '../types';
import { BASE_MODELS } from '../data/models';
import {
  X,
  CheckCircle2,
  ShieldCheck,
  CreditCard,
  Sparkles,
  MapPin,
  Truck,
  Globe,
  Building,
  Navigation,
  Compass,
  ChevronDown,
  Info,
  ArrowRight,
  Ship,
  Wrench,
  Layers,
  ChevronLeft,
  Check,
  User,
  AlertCircle,
  Copy,
  ExternalLink,
  Landmark,
  Award,
  Calculator,
  HelpCircle,
  FileText,
  Building2,
  Percent,
  CheckSquare,
} from 'lucide-react';
import { useAppConfig } from '../context/AppConfigContext';
import { formatCurrency, normalizeCurrency } from '../utils/currency';
import { getItemUnitSpec } from '../utils/pricingCalculator';
import { computeLogisticsBreakdown } from '../utils/logisticsPricing';
import { addOrder } from '../utils/orderManager';
import { getCurrentUser } from '../utils/authManager';
import {
  COUNTRIES,
  COUNTRY_REGION_ORDER,
  formatCountryAddress,
  getCountryByCode,
  getSubdivisions,
  getDistricts,
} from '../data/regions';
import {
  DEFAULT_PAYMENT_PLANS_CONFIG,
  buildMilestoneSchedule,
  computeFullPaymentPricing,
  computeMonthlyMortgagePayment,
  getOrderedEnabledPlans,
  mergePaymentPlansConfig,
  resolveSafePaymentOption,
} from '../utils/paymentPlans';

export const PARTNER_BANKS = DEFAULT_PAYMENT_PLANS_CONFIG.bankMortgage.partnerBanks;

export const GOV_HOUSING_SCHEMES = DEFAULT_PAYMENT_PLANS_CONFIG.govScheme.schemes;

interface ReserveModalProps {
  state: CustomizationState;
  totalPrice: number;
  onClose: () => void;
  onSuccess?: (orderId: string) => void;
  includeFreight?: boolean;
  setIncludeFreight?: (val: boolean) => void;
  includeSitePrep?: boolean;
  setIncludeSitePrep?: (val: boolean) => void;
  initialPaymentOption?: PaymentOptionType;
}

export const ReserveModal: React.FC<ReserveModalProps> = ({
  state,
  totalPrice,
  onClose,
  onSuccess,
  includeFreight: externalIncludeFreight,
  setIncludeFreight: externalSetIncludeFreight,
  includeSitePrep: externalIncludeSitePrep,
  setIncludeSitePrep: externalSetIncludeSitePrep,
  initialPaymentOption = 'milestone' as PaymentOptionType,
}) => {
  const navigate = useNavigate();
  const { config } = useAppConfig();
  const paymentPlansCfg = mergePaymentPlansConfig(config.paymentPlans);
  const currentUser = getCurrentUser();
  const [step, setStep] = useState<'form' | 'success'>('form');
  const [createdOrderId, setCreatedOrderId] = useState<string>('BX-2026-9841');
  const [copiedOrderId, setCopiedOrderId] = useState(false);

  const handleCopyOrderId = () => {
    if (createdOrderId) {
      navigator.clipboard.writeText(createdOrderId);
      setCopiedOrderId(true);
      setTimeout(() => setCopiedOrderId(false), 2000);
    }
  };

  // Checkout Delivery & Site Prep Options (Users can uncheck to avoid extra costs)
  const [internalIncludeFreight, setInternalIncludeFreight] = useState(
    externalIncludeFreight !== undefined ? externalIncludeFreight : true
  );
  const [internalIncludeSitePrep, setInternalIncludeSitePrep] = useState(
    externalIncludeSitePrep !== undefined ? externalIncludeSitePrep : true
  );

  const includeFreight = externalIncludeFreight !== undefined ? externalIncludeFreight : internalIncludeFreight;
  const handleToggleFreight = (checked: boolean) => {
    setInternalIncludeFreight(checked);
    if (externalSetIncludeFreight) externalSetIncludeFreight(checked);
  };

  const includeSitePrep = externalIncludeSitePrep !== undefined ? externalIncludeSitePrep : internalIncludeSitePrep;
  const handleToggleSitePrep = (checked: boolean) => {
    setInternalIncludeSitePrep(checked);
    if (externalSetIncludeSitePrep) externalSetIncludeSitePrep(checked);
  };

  const logisticsBreakdown = computeLogisticsBreakdown(config.logistics, totalPrice);
  const freightAmount = logisticsBreakdown.freightStageUsd;
  const clearingTransportAmount = logisticsBreakdown.clearingTransportStageUsd;
  const installationAmount = logisticsBreakdown.installationPermitsStageUsd;
  const sitePrepAmount = clearingTransportAmount + installationAmount;
  const taxAmount = logisticsBreakdown.taxTotalUsd;

  const activeFreightCost = includeFreight ? freightAmount : 0;
  const activeClearingCost = includeSitePrep ? clearingTransportAmount : 0;
  const activeInstallationCost = includeSitePrep ? installationAmount : 0;
  const activeSitePrepCost = activeClearingCost + activeInstallationCost;
  const grossCheckoutTotal = totalPrice + taxAmount + activeFreightCost + activeSitePrepCost;

  const enabledPlanMethods = getOrderedEnabledPlans(paymentPlansCfg, grossCheckoutTotal);
  const [rawPaymentOption, setPaymentOption] = useState<PaymentOptionType>(() =>
    resolveSafePaymentOption(paymentPlansCfg, initialPaymentOption, grossCheckoutTotal)
  );
  const paymentOption = resolveSafePaymentOption(paymentPlansCfg, rawPaymentOption, grossCheckoutTotal);

  const fullPaymentPricing = computeFullPaymentPricing(paymentPlansCfg, grossCheckoutTotal);
  const checkoutTotal =
    paymentOption === 'full' ? fullPaymentPricing.finalTotalUsd : grossCheckoutTotal;

  // Dynamic Milestone Tranches from Admin Payment Plans Config
  const generatedMilestones: PaymentMilestoneItem[] = buildMilestoneSchedule(paymentPlansCfg, {
    houseTotalUsd: totalPrice,
    freightUsd: activeFreightCost,
    clearingUsd: activeClearingCost,
    installationUsd: activeInstallationCost,
    turnkeyTotalUsd: grossCheckoutTotal,
  });

  // Dynamic Country, State/Region, and District Hierarchy
  const defaultCountryCode = config.currency === 'GHS' ? 'GH' : 'US';
  const [selectedCountryCode, setSelectedCountryCode] = useState<string>(defaultCountryCode);
  const selectedCountry = getCountryByCode(selectedCountryCode);

  const availableSubdivisions = getSubdivisions(selectedCountryCode);
  const [selectedSubdivisionId, setSelectedSubdivisionId] = useState<string>(
    availableSubdivisions[0]?.id || ''
  );
  const [customSubdivision, setCustomSubdivision] = useState<string>('');

  const availableDistricts = getDistricts(selectedCountryCode, selectedSubdivisionId);
  const [selectedDistrict, setSelectedDistrict] = useState<string>(
    availableDistricts[0] || ''
  );
  const [customDistrict, setCustomDistrict] = useState<string>('');

  const [formData, setFormData] = useState({
    fullName: currentUser?.fullName || '',
    email: currentUser?.email || '',
    phone: currentUser?.phone || '',
    streetAddress: '',
    secondaryLine: '',
    zipCode: '',
    landStatus: 'own-land',
    notes: '',
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Active Partner Banks & Employment Profiles from Admin Config
  const activePartnerBanks = paymentPlansCfg.bankMortgage.partnerBanks.filter((b) => b.enabled);
  const activeEmploymentProfiles = paymentPlansCfg.bankMortgage.employmentProfiles.filter(
    (emp) => emp.enabled
  );
  const activeGovSchemes = paymentPlansCfg.govScheme.schemes.filter((s) => s.enabled);

  // Bank & Government Scheme exploration state
  const [mortgageBank, setMortgageBank] = useState<string>(
    () => activePartnerBanks[0]?.name || 'Republic Bank Ghana'
  );
  const selectedBankCfg =
    activePartnerBanks.find((b) => b.name === mortgageBank || b.id === mortgageBank) ||
    activePartnerBanks[0];

  const [mortgageTenure, setMortgageTenure] = useState<number>(
    () => paymentPlansCfg.bankMortgage.defaultTenureYears || 15
  );
  const [mortgageDownPaymentPct, setMortgageDownPaymentPct] = useState<number>(
    () => paymentPlansCfg.bankMortgage.defaultDownPaymentPct || 20
  );
  const [requestBankPreApproval, setRequestBankPreApproval] = useState<boolean>(
    () => paymentPlansCfg.bankMortgage.defaultPreApprovalChecked
  );
  const [employmentType, setEmploymentType] = useState<string>(
    () => activeEmploymentProfiles[0]?.id || 'salaried'
  );

  const [govSchemeCategory, setGovSchemeCategory] = useState<string>(
    () => activeGovSchemes[0]?.id || 'nhf_civil_servant'
  );
  const selectedGovScheme =
    activeGovSchemes.find((s) => s.id === govSchemeCategory) || activeGovSchemes[0];
  const [requestGovSubsidyScreening, setRequestGovSubsidyScreening] = useState<boolean>(
    () => paymentPlansCfg.govScheme.defaultSubsidyScreeningChecked
  );
  const [applicantIdOrSsnit, setApplicantIdOrSsnit] = useState<string>('');

  // Interest rates calibrated to admin payment plan configuration & currency
  const isGHS = normalizeCurrency(config.currency) === 'GHS';
  const commercialRatePct = isGHS
    ? selectedBankCfg?.ghsAnnualRate ?? paymentPlansCfg.bankMortgage.defaultGhsAnnualRate
    : selectedBankCfg?.usdAnnualRate ?? paymentPlansCfg.bankMortgage.defaultUsdAnnualRate;
  const govSchemeRatePct = isGHS
    ? selectedGovScheme?.ghsAnnualRate ?? paymentPlansCfg.govScheme.defaultGhsAnnualRate
    : selectedGovScheme?.usdAnnualRate ?? paymentPlansCfg.govScheme.defaultUsdAnnualRate;

  // Commercial Mortgage calculations
  const bankDownPaymentAmount = Math.round(grossCheckoutTotal * (mortgageDownPaymentPct / 100));
  const bankFinancedPrincipal = Math.max(0, grossCheckoutTotal - bankDownPaymentAmount);
  const bankEstimatedMonthly = computeMonthlyMortgagePayment(
    bankFinancedPrincipal,
    commercialRatePct,
    mortgageTenure
  );

  // Government Housing Scheme calculations
  const govDownPaymentPct =
    selectedGovScheme?.downPaymentPct ?? paymentPlansCfg.govScheme.defaultDownPaymentPct;
  const govTenureYears =
    selectedGovScheme?.tenureYears ?? paymentPlansCfg.govScheme.defaultTenureYears;
  const govDownPaymentAmount = Math.round(grossCheckoutTotal * (govDownPaymentPct / 100));
  const govFinancedPrincipal = Math.max(0, grossCheckoutTotal - govDownPaymentAmount);
  const govEstimatedMonthly = computeMonthlyMortgagePayment(
    govFinancedPrincipal,
    govSchemeRatePct,
    govTenureYears
  );

  // Comparison savings: Commercial monthly at gov term vs Government Scheme subsidized monthly
  const standardCommercialMonthlyAtGovTerm = computeMonthlyMortgagePayment(
    govFinancedPrincipal,
    isGHS
      ? paymentPlansCfg.bankMortgage.defaultGhsAnnualRate
      : paymentPlansCfg.bankMortgage.defaultUsdAnnualRate,
    govTenureYears
  );
  const monthlySubsidySavings = Math.max(0, standardCommercialMonthlyAtGovTerm - govEstimatedMonthly);

  type ReservationStepNumber = 1 | 2 | 3 | 4;
  const [formStep, setFormStep] = useState<ReservationStepNumber>(1);
  const [stepError, setStepError] = useState<string | null>(null);

  const STEP_CONFIG = [
    { number: 1 as const, title: 'Contact', label: 'Client Details', icon: User },
    { number: 2 as const, title: 'Destination', label: 'Site Logistics', icon: Globe },
    { number: 3 as const, title: 'Funding', label: 'Payment & Financing', icon: CreditCard },
    { number: 4 as const, title: 'Review & Lock', label: 'Confirm Slot', icon: ShieldCheck },
  ];

  const validateCurrentStep = (targetStep: ReservationStepNumber): boolean => {
    setStepError(null);
    if (formStep === 1 && targetStep > 1) {
      if (!formData.fullName.trim()) {
        setStepError('Please enter your full legal name to continue.');
        return false;
      }
      if (!formData.email.trim() || !formData.email.includes('@')) {
        setStepError('Please enter a valid email address.');
        return false;
      }
      if (!formData.phone.trim()) {
        setStepError('Please enter your contact phone number.');
        return false;
      }
    }

    if (formStep === 2 && targetStep > 2) {
      const isCustomSub = selectedSubdivisionId === '__CUSTOM__';
      const isCustomDist =
        isCustomSub ||
        selectedDistrict === '__CUSTOM__' ||
        selectedDistrict.includes('Other') ||
        selectedDistrict.includes('Custom');

      if (isCustomSub && !customSubdivision.trim()) {
        setStepError(`Please specify your ${selectedCountry.subdivisionLabel}.`);
        return false;
      }
      if (isCustomDist && !customDistrict.trim()) {
        setStepError(`Please specify your ${selectedCountry.districtLabel}.`);
        return false;
      }
      if (selectedCountry.postalRequired && !formData.zipCode.trim()) {
        setStepError(`Please provide your ${selectedCountry.postalLabel || 'postal or GPS code'}.`);
        return false;
      }
      if ((selectedCountry.streetRequired || !selectedCountry.postalRequired) && !formData.streetAddress.trim()) {
        setStepError(`Please enter your ${selectedCountry.streetLabel} for ${selectedCountry.name} freight routing.`);
        return false;
      }
    }

    if (formStep === 3 && targetStep > 3) {
      if (
        paymentOption === 'gov_scheme' &&
        paymentPlansCfg.govScheme.applicantIdRequired &&
        !applicantIdOrSsnit.trim()
      ) {
        setStepError(
          `Please provide your ${paymentPlansCfg.govScheme.applicantIdLabel} for scheme screening.`
        );
        return false;
      }
    }

    return true;
  };

  const handleNextStep = () => {
    const next = (formStep + 1) as ReservationStepNumber;
    if (validateCurrentStep(next)) {
      setFormStep(next);
      setStepError(null);
    }
  };

  const handlePrevStep = () => {
    setStepError(null);
    setFormStep((prev) => Math.max(1, prev - 1) as ReservationStepNumber);
  };

  const handleJumpToStep = (targetStep: ReservationStepNumber) => {
    if (targetStep < formStep) {
      setStepError(null);
      setFormStep(targetStep);
    } else if (validateCurrentStep(targetStep)) {
      setFormStep(targetStep);
    }
  };

  // Sync country if currency switches
  useEffect(() => {
    if (config.currency === 'GHS' && selectedCountryCode !== 'GH') {
      handleCountryChange('GH');
    }
  }, [config.currency]);

  // When country code changes, update subdivision and district and clear country-specific postal/secondary fields
  const handleCountryChange = (countryCode: string) => {
    setSelectedCountryCode(countryCode);
    const newSubs = getSubdivisions(countryCode);
    const firstSub = newSubs[0];
    const subId = firstSub?.id || '__CUSTOM__';
    setSelectedSubdivisionId(subId);
    setCustomSubdivision('');
    const newDistricts = getDistricts(countryCode, subId);
    setSelectedDistrict(newDistricts[0] || '__CUSTOM__');
    setCustomDistrict('');
    setFormData((prev) => ({
      ...prev,
      secondaryLine: '',
      zipCode: '',
    }));
    setStepError(null);
  };

  // When subdivision changes, update districts
  const handleSubdivisionChange = (subdivisionId: string) => {
    setSelectedSubdivisionId(subdivisionId);
    if (subdivisionId === '__CUSTOM__') {
      setSelectedDistrict('__CUSTOM__');
      setCustomDistrict('');
      return;
    }
    setCustomSubdivision('');
    const newDistricts = getDistricts(selectedCountryCode, subdivisionId);
    setSelectedDistrict(newDistricts[0] || '__CUSTOM__');
    setCustomDistrict('');
  };

  const reservationFee = config.branding?.reservationFee ?? 250;
  const primaryColor = config.branding?.primaryColor || '#ea580c';

  const currentModel =
    BASE_MODELS.find((m) => m.id === state.modelId) || BASE_MODELS[0];

  const isCustomSubdivision = selectedSubdivisionId === '__CUSTOM__';
  const currentSubdivision = availableSubdivisions.find(
    (s) => s.id === selectedSubdivisionId
  );
  const subdivisionName = isCustomSubdivision
    ? customSubdivision.trim() || `Custom ${selectedCountry.subdivisionLabel}`
    : currentSubdivision?.name || selectedSubdivisionId;

  const isCustomDistrictActive =
    isCustomSubdivision ||
    selectedDistrict === '__CUSTOM__' ||
    selectedDistrict.includes('Other') ||
    selectedDistrict.includes('Custom');

  const resolvedDistrict = isCustomDistrictActive
    ? customDistrict.trim() || (selectedDistrict === '__CUSTOM__' ? `Custom ${selectedCountry.districtLabel}` : selectedDistrict)
    : selectedDistrict;

  const fullDeliveryAddress = formatCountryAddress(selectedCountry, {
    street: formData.streetAddress,
    secondaryLine: formData.secondaryLine,
    district: resolvedDistrict,
    subdivision: subdivisionName,
    postalCode: formData.zipCode,
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    // Calculate options details
    const wallOpt = config.wallOptions?.find((w: any) => w.id === state.wallCladding);
    const glazingOpt = config.glazingOptions?.find((g: any) => g.id === state.glazing);
    const windowOpt = config.glazingOptions?.find((g: any) => g.id === (state.windowStyle || 'sliding-window'));
    const intDoorOpt = config.interiorDoorOptions?.find((d: any) => d.id === state.interiorDoor);
    const bathDoorOpt = config.bathroomDoorOptions?.find((d: any) => d.id === state.bathroomDoor);
    const lightingOpt = config.lightingOptions?.find((l: any) => l.id === state.lightingPackage);
    const electricalOpt = config.electricalOptions?.find((el: any) => el.id === state.electricalTier);
    const flooringOpt = config.flooringOptions?.find((f: any) => f.id === state.flooring);
    const roofOpt = config.roofOptions?.find((r: any) => r.id === state.roofOption);
    const cabinetryOpt = config.cabinetryOptions?.find((c: any) => c.id === state.cabinetry);

    const activeAddons: string[] = [];
    (config.addons || []).forEach((addon: any) => {
      if (state[addon.id] && addon.isAvailable !== false && addon.isActive !== false) {
        const spec = getItemUnitSpec(addon, state.modelId);
        activeAddons.push(spec.sizeLabel ? `${addon.name} (${spec.sizeLabel})` : addon.name);
      }
    });

    const basePrice = currentModel.basePrice || 54900;
    const optionsTotal = Math.max(0, totalPrice - basePrice);

    const financingDetails =
      paymentOption === 'bank_mortgage' || paymentOption === 'gov_scheme'
        ? {
            fundingType: paymentOption,
            providerName:
              paymentOption === 'bank_mortgage'
                ? selectedBankCfg?.name || mortgageBank
                : selectedGovScheme?.sponsor || 'National Housing and Mortgage Fund (NHF)',
            schemeName: paymentOption === 'gov_scheme' ? govSchemeCategory : undefined,
            tenureYears: paymentOption === 'bank_mortgage' ? mortgageTenure : govTenureYears,
            downPaymentPercent: paymentOption === 'bank_mortgage' ? mortgageDownPaymentPct : govDownPaymentPct,
            downPaymentAmount: paymentOption === 'bank_mortgage' ? bankDownPaymentAmount : govDownPaymentAmount,
            financedAmount: paymentOption === 'bank_mortgage' ? bankFinancedPrincipal : govFinancedPrincipal,
            estimatedMonthlyPayment: paymentOption === 'bank_mortgage' ? bankEstimatedMonthly : govEstimatedMonthly,
            applicantType: employmentType,
            preApprovalRequested: paymentOption === 'bank_mortgage' ? requestBankPreApproval : requestGovSubsidyScreening,
            notes: applicantIdOrSsnit ? `ID/SSNIT: ${applicantIdOrSsnit}` : undefined,
          }
        : undefined;

    let initialFundingNote = '';
    if (paymentOption === 'milestone') {
      const stageNotes = generatedMilestones
        .map((ms) => `${ms.title} (${formatCurrency(ms.amount, config.currency)})`)
        .join(', ');
      initialFundingNote = `Payment Plan: ${paymentPlansCfg.plans.milestone.title}. ${stageNotes}.`;
    } else if (paymentOption === 'full') {
      initialFundingNote = `Payment Plan: ${paymentPlansCfg.plans.full.title} (${formatCurrency(checkoutTotal, config.currency)} single consolidated invoice${fullPaymentPricing.discountUsd > 0 ? `, includes ${fullPaymentPricing.discountPercent}% settlement discount` : ''}).`;
    } else if (paymentOption === 'bank_mortgage') {
      initialFundingNote = `Payment Plan: Commercial Bank Mortgage via ${selectedBankCfg?.name || mortgageBank} (${mortgageTenure} Yrs tenure @ ${commercialRatePct}% p.a., ${mortgageDownPaymentPct}% down: ${formatCurrency(bankDownPaymentAmount, config.currency)}, Financed Principal: ${formatCurrency(bankFinancedPrincipal, config.currency)}, Est. Installment: ~${formatCurrency(bankEstimatedMonthly, config.currency)}/mo). Pre-qualification dossier requested: ${requestBankPreApproval ? 'Yes' : 'No'}. Profile: ${employmentType}.`;
    } else if (paymentOption === 'gov_scheme') {
      initialFundingNote = `Payment Plan: ${selectedGovScheme?.title || 'Government Housing Scheme'} (~${formatCurrency(govEstimatedMonthly, config.currency)}/mo at subsidized ${govSchemeRatePct}% interest rate, saving ~${formatCurrency(monthlySubsidySavings, config.currency)}/mo). Subsidy screening requested: ${requestGovSubsidyScreening ? 'Yes' : 'No'}.${applicantIdOrSsnit ? ` Applicant ID/SSNIT: ${applicantIdOrSsnit}.` : ''}`;
    }

    const newOrder = addOrder({
      status: 'deposit_received',
      paymentOption,
      paymentMilestones: generatedMilestones,
      financingDetails,
      customer: {
        fullName: formData.fullName.trim(),
        email: formData.email.trim(),
        phone: formData.phone.startsWith('+')
          ? formData.phone.trim()
          : `${selectedCountry.phonePrefix} ${formData.phone.trim()}`,
        deliveryAddress: fullDeliveryAddress,
        zipCode: formData.zipCode.trim(),
        landStatus: formData.landStatus,
        country: selectedCountry.name,
        stateOrRegion: subdivisionName,
        districtOrCounty: resolvedDistrict,
        notes: formData.notes.trim() || undefined,
      },
      customization: {
        modelId: state.modelId,
        modelName: currentModel.name,
        wallCladdingName: wallOpt?.name || 'Standard Wall Cladding',
        wallCladdingColor: wallOpt?.color || '#334155',
        glazingName: glazingOpt?.name || 'Broken bridge aluminum sliding door',
        windowName: windowOpt?.name || 'Sliding window',
        interiorDoorName: intDoorOpt?.name || 'Nordic Oak Solid-Core Flush Door',
        bathroomDoorName: bathDoorOpt?.name || 'WPC Waterproof Matte White Restroom Door',
        lightingName: lightingOpt?.name || 'Architectural Lighting Suite',
        electricalName: electricalOpt?.name || 'Standard Pre-Wired Electrical',
        flooringName: flooringOpt?.name || 'Rigid Core SPC Flooring',
        roofName: roofOpt?.name || 'Architectural Parapet Roof',
        cabinetryName: cabinetryOpt?.name || 'Standard Cabinetry',
        addonsList: activeAddons,
        rawState: state,
      },
      pricing: {
        basePrice,
        optionsTotal,
        freightCost: activeFreightCost,
        sitePrepCost: activeSitePrepCost,
        clearingTransportCost: activeClearingCost,
        installationCost: activeInstallationCost,
        taxAmount,
        totalPrice: checkoutTotal,
        depositDue: reservationFee,
        depositPaid: true,
        currency: normalizeCurrency(config.currency),
        paymentOption,
        paymentMilestones: generatedMilestones,
        financingDetails,
        logisticsItems: logisticsBreakdown.snapshots.filter((item) => {
          if (!includeFreight && (item.category === 'international_freight' || item.category === 'insurance')) {
            return false;
          }
          if (
            !includeSitePrep &&
            (item.category === 'local_logistics' ||
              item.category === 'customs' ||
              item.category === 'site_prep' ||
              item.category === 'permits' ||
              item.category === 'other')
          ) {
            return false;
          }
          return true;
        }),
      },
      estimatedDeliveryDate: new Date(Date.now() + 1000 * 60 * 60 * 24 * 35).toISOString().split('T')[0],
      initialNote: `${initialFundingNote} Deposit of ${formatCurrency(reservationFee, config.currency, { ratesMap: config.exchangeRates })} authorized online. Destination: ${resolvedDistrict}, ${subdivisionName}, ${selectedCountry.name}.`,
    });

    setCreatedOrderId(newOrder.id);
    if (onSuccess) {
      onSuccess(newOrder.id);
    }

    setTimeout(() => {
      setIsSubmitting(false);
      setStep('success');
      confetti({
        particleCount: 120,
        spread: 70,
        origin: { y: 0.6 },
        colors: ['#f59e0b', '#0f172a', '#38bdf8'],
      });
    }, 600);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-black/60 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white rounded-3xl max-w-xl w-full border border-gray-200 shadow-2xl overflow-hidden my-auto animate-in fade-in zoom-in-95 duration-150 max-h-[92vh] sm:max-h-[90vh] flex flex-col">
        {/* Modal Header */}
        <div className="bg-[#FAFAFC] border-b border-gray-100 p-4 sm:p-5 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div
              className="w-9 h-9 text-white font-black rounded-xl flex items-center justify-center text-base shadow-xs"
              style={{ backgroundColor: primaryColor }}
            >
              {config.branding?.brandName?.charAt(0) || 'A'}
            </div>
            <div>
              <h3 className="font-extrabold text-sm sm:text-base tracking-tight text-gray-950 flex items-center gap-2">
                <span>RESERVE PRODUCTION SLOT</span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold uppercase">
                  Active Intake
                </span>
              </h3>
              <p className="text-[11px] text-gray-500">
                {formatCurrency(reservationFee, config.currency, { ratesMap: config.exchangeRates })} Fully Refundable Deposit • Priority Manufacturing Queue
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-xl transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Content */}
        {step === 'form' ? (
          <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4 overflow-y-auto flex-1 overscroll-contain scroll-smooth">
            {/* Quick Summary Pill */}
            <div className="p-3.5 bg-[#F8F9FB] rounded-2xl border border-gray-200 flex items-center justify-between text-xs">
              <div>
                <span className="font-bold text-gray-900 text-sm">{currentModel.name}</span>
                <div className="text-gray-500 text-[11px] mt-0.5 flex items-center gap-1.5 flex-wrap">
                  <span>Turnkey Investment:</span>
                  <span className="font-bold text-gray-950 font-mono text-xs">
                    {formatCurrency(checkoutTotal, config.currency, { ratesMap: config.exchangeRates })}
                  </span>
                  {(!includeFreight || !includeSitePrep) && (
                    <span className="text-[10px] text-emerald-800 bg-emerald-100 font-bold px-1.5 py-0.2 rounded border border-emerald-200">
                      Savings Applied
                    </span>
                  )}
                </div>
              </div>
              <span
                className="font-mono font-extrabold px-3 py-1.5 rounded-xl border text-xs shadow-2xs"
                style={{
                  color: primaryColor,
                  backgroundColor: `${primaryColor}15`,
                  borderColor: `${primaryColor}30`,
                }}
              >
                {formatCurrency(reservationFee, config.currency, { ratesMap: config.exchangeRates })} Deposit Due
              </span>
            </div>

            {/* PROGRESS TRACKER */}
            <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-gray-200 shadow-2xs space-y-3">
              {/* Stepper Header */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-black text-gray-950 uppercase tracking-wider">
                    Step {formStep} of 4: {STEP_CONFIG[formStep - 1].title}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="font-mono font-extrabold text-xs text-orange-600 bg-orange-50 px-2.5 py-0.5 rounded-full border border-orange-200">
                    {formStep === 1 ? '25%' : formStep === 2 ? '50%' : formStep === 3 ? '75%' : '100%'} Completed
                  </span>
                </div>
              </div>

              {/* Progress Line */}
              <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-orange-500 via-amber-500 to-emerald-500 rounded-full transition-all duration-300"
                  style={{
                    width: `${formStep === 1 ? 25 : formStep === 2 ? 50 : formStep === 3 ? 75 : 100}%`,
                  }}
                />
              </div>

              {/* Step Circles & Labels */}
              <div className="grid grid-cols-4 gap-1 pt-1">
                {STEP_CONFIG.map((s) => {
                  const isCompleted = s.number < formStep;
                  const isCurrent = s.number === formStep;
                  const StepIcon = s.icon;

                  return (
                    <button
                      key={s.number}
                      type="button"
                      disabled={s.number > formStep}
                      onClick={() => handleJumpToStep(s.number)}
                      className={`flex flex-col items-center text-center group transition-all ${
                        isCompleted ? 'cursor-pointer' : isCurrent ? 'cursor-default' : 'cursor-not-allowed opacity-60'
                      }`}
                    >
                      <div
                        className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-black transition-all ${
                          isCompleted
                            ? 'bg-emerald-600 text-white shadow-xs group-hover:scale-105'
                            : isCurrent
                            ? 'text-white shadow-md ring-4 ring-orange-100'
                            : 'bg-gray-100 text-gray-400 border border-gray-200'
                        }`}
                        style={isCurrent ? { backgroundColor: primaryColor } : undefined}
                      >
                        {isCompleted ? <Check className="w-4 h-4 stroke-[3]" /> : <StepIcon className="w-3.5 h-3.5" />}
                      </div>
                      <span
                        className={`text-[10px] font-extrabold mt-1.5 truncate max-w-full leading-tight ${
                          isCurrent
                            ? 'text-orange-600'
                            : isCompleted
                            ? 'text-gray-900 group-hover:text-orange-600'
                            : 'text-gray-400'
                        }`}
                      >
                        {s.title}
                      </span>
                      <span className="text-[9px] text-gray-400 font-medium hidden sm:block truncate max-w-full">
                        {s.label}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Encouragement Badge */}
              <div className="p-2.5 rounded-xl bg-gradient-to-r from-orange-50/90 via-amber-50/70 to-emerald-50/60 border border-orange-200/80 text-[11px] text-orange-950 flex items-center justify-between gap-2">
                <span className="font-semibold flex items-center gap-1.5 truncate">
                  <Sparkles className="w-3.5 h-3.5 text-orange-600 shrink-0" />
                  <span className="truncate">
                    {formStep === 1 && '✨ Step 1 of 4: Enter contact details to begin your factory queue reservation.'}
                    {formStep === 2 && '📍 Step 2 of 4: 50% completed — Calibrate destination port and delivery route.'}
                    {formStep === 3 && '💳 Step 3 of 4: 75% completed — Select milestone schedule or full payment.'}
                    {formStep === 4 && '🚀 Final Step: Review your turnkey package and lock in production queue!'}
                  </span>
                </span>
                <span className="text-[10px] font-mono font-bold text-orange-800 bg-white px-2 py-0.5 rounded-md border border-orange-200 shadow-2xs shrink-0">
                  {formStep === 4 ? 'Ready to Lock' : `${4 - formStep} steps left`}
                </span>
              </div>
            </div>

            {/* Validation Error Banner */}
            {stepError && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs font-bold text-red-700 flex items-center gap-2 animate-in fade-in duration-150">
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                <span>{stepError}</span>
              </div>
            )}

            {/* STEP 1: CLIENT CONTACT DETAILS */}
            {formStep === 1 && (
              <div className="space-y-3.5 animate-in fade-in slide-in-from-right-2 duration-200">
                <div className="flex items-center justify-between pb-1 border-b border-gray-100">
                  <div>
                    <h4 className="text-xs font-black uppercase tracking-wider text-gray-900 flex items-center gap-1.5">
                      <User className="w-3.5 h-3.5 text-orange-600" />
                      <span>Primary Contact Information</span>
                    </h4>
                    <p className="text-[11px] text-gray-500 mt-0.5">
                      Used strictly for engineering intake verification and dispatch updates.
                    </p>
                  </div>
                  <span className="text-[10px] font-mono font-bold text-gray-500 bg-gray-100 px-2 py-0.5 rounded">
                    Step 1 / 4
                  </span>
                </div>

                <div>
                  <label className="block font-bold text-gray-700 mb-1 text-xs">
                    Full Legal Name <span className="text-orange-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Alex Morgan"
                    value={formData.fullName}
                    onChange={(e) => {
                      setFormData({ ...formData, fullName: e.target.value });
                      if (stepError) setStepError(null);
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 text-xs text-gray-900 transition-all font-medium"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-gray-700 mb-1 text-xs">
                      Email Address <span className="text-orange-600">*</span>
                    </label>
                    <input
                      type="email"
                      required
                      placeholder="alex@example.com"
                      value={formData.email}
                      onChange={(e) => {
                        setFormData({ ...formData, email: e.target.value });
                        if (stepError) setStepError(null);
                      }}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 text-xs text-gray-900 transition-all font-medium"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-gray-700 mb-1 text-xs">
                      Phone Number <span className="text-orange-600">*</span>
                    </label>
                    <div className="flex items-center rounded-xl border border-gray-300 focus-within:ring-2 focus-within:ring-orange-500/20 focus-within:border-orange-500 bg-white overflow-hidden transition-all">
                      <span className="px-3 py-2.5 bg-gray-50 border-r border-gray-200 font-mono font-bold text-xs text-gray-600 select-none flex items-center gap-1 shrink-0">
                        <span>{selectedCountry.flag}</span>
                        <span>{selectedCountry.phonePrefix}</span>
                      </span>
                      <input
                        type="tel"
                        required
                        placeholder={selectedCountry.phonePlaceholder}
                        value={formData.phone}
                        onChange={(e) => {
                          setFormData({ ...formData, phone: e.target.value });
                          if (stepError) setStepError(null);
                        }}
                        className="w-full px-3 py-2.5 text-xs text-gray-900 focus:outline-none font-medium"
                      />
                    </div>
                  </div>
                </div>

                <div className="p-3 bg-gray-50 rounded-xl border border-gray-200/80 flex items-center gap-2 text-[11px] text-gray-600">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>
                    Your contact information is 100% private and protected by standard Cloud Firestore encryption.
                  </span>
                </div>
              </div>
            )}

            {/* STEP 2: DYNAMIC DELIVERY DESTINATION & JURISDICTION */}
            {formStep === 2 && (
              <div className="space-y-3.5 animate-in fade-in slide-in-from-right-2 duration-200">
                <div className="flex items-center justify-between pb-1 border-b border-gray-100">
                  <div>
                    <h4 className="text-xs font-black uppercase tracking-wider text-gray-900 flex items-center gap-1.5">
                      <Globe className="w-3.5 h-3.5 text-orange-600" />
                      <span>Delivery Destination &amp; Site Readiness</span>
                    </h4>
                    <p className="text-[11px] text-gray-500 mt-0.5">
                      Automatically calibrates ocean freight port routes and municipal zoning.
                    </p>
                  </div>
                  <span className="text-[10px] font-mono font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                    Step 2 / 4
                  </span>
                </div>

                {/* Country Selection */}
                <div>
                  <label className="block font-bold text-gray-700 mb-1 text-xs flex items-center justify-between">
                    <span>Country / Territory <span className="text-orange-600">*</span></span>
                    <span className="text-[10px] font-normal text-gray-500">
                      {COUNTRIES.length} Global Destinations · Auto-calibrates address format
                    </span>
                  </label>
                  <div className="relative">
                    <select
                      value={selectedCountryCode}
                      onChange={(e) => handleCountryChange(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 text-xs text-gray-900 bg-white cursor-pointer font-bold appearance-none pr-8 transition-all"
                    >
                      {COUNTRY_REGION_ORDER.map((region) => {
                        const groupCountries = COUNTRIES.filter((c) => c.regionGroup === region);
                        if (groupCountries.length === 0) return null;
                        return (
                          <optgroup key={region} label={`${region} (${groupCountries.length})`}>
                            {groupCountries.map((c) => (
                              <option key={c.code} value={c.code}>
                                {c.flag} {c.name} ({c.phonePrefix})
                              </option>
                            ))}
                          </optgroup>
                        );
                      })}
                    </select>
                    <ChevronDown className="w-4 h-4 text-gray-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                  <div className="mt-1.5 px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200/80 text-[10px] text-slate-600 flex items-center justify-between gap-2">
                    <span className="truncate">
                      <span className="font-bold text-slate-800">Address Format:</span> {selectedCountry.addressSystemSummary}
                    </span>
                    <span
                      className={`font-mono font-bold shrink-0 px-1.5 py-0.5 rounded ${
                        selectedCountry.postalRequired
                          ? 'bg-blue-50 text-blue-700 border border-blue-200'
                          : 'bg-amber-50 text-amber-800 border border-amber-200'
                      }`}
                    >
                      {selectedCountry.postalRequired ? 'Postal Required' : 'No National ZIP'}
                    </span>
                  </div>
                </div>

                {/* Dynamic State / Region & District Dropdowns */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Primary Subdivision */}
                  <div>
                    <label className="block font-bold text-gray-700 mb-1 text-xs flex items-center justify-between">
                      <span>{selectedCountry.subdivisionLabel} <span className="text-orange-600">*</span></span>
                      <span className="text-[9px] font-mono text-gray-400 uppercase font-semibold">
                        {availableSubdivisions.length} Regions
                      </span>
                    </label>
                    <div className="relative">
                      <select
                        value={selectedSubdivisionId}
                        onChange={(e) => handleSubdivisionChange(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 text-xs text-gray-900 bg-white cursor-pointer font-semibold appearance-none pr-8 transition-all"
                      >
                        {availableSubdivisions.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                        <option value="__CUSTOM__">
                          Other / Enter Custom {selectedCountry.subdivisionLabel}
                        </option>
                      </select>
                      <ChevronDown className="w-4 h-4 text-gray-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                  </div>

                  {/* Secondary Division */}
                  <div>
                    <label className="block font-bold text-gray-700 mb-1 text-xs flex items-center justify-between">
                      <span>{selectedCountry.districtLabel} <span className="text-orange-600">*</span></span>
                      {!isCustomSubdivision && (
                        <span className="text-[9px] font-mono text-gray-400 uppercase font-semibold">
                          {availableDistricts.length} Options
                        </span>
                      )}
                    </label>
                    {isCustomSubdivision ? (
                      <input
                        type="text"
                        required
                        placeholder={`Enter ${selectedCountry.districtLabel}`}
                        value={customDistrict}
                        onChange={(e) => {
                          setCustomDistrict(e.target.value);
                          if (stepError) setStepError(null);
                        }}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-orange-300 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 text-xs text-gray-900 bg-orange-50/20 font-medium"
                      />
                    ) : (
                      <div className="relative">
                        <select
                          value={selectedDistrict}
                          onChange={(e) => {
                            setSelectedDistrict(e.target.value);
                            if (stepError) setStepError(null);
                          }}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 text-xs text-gray-900 bg-white cursor-pointer font-semibold appearance-none pr-8 transition-all"
                        >
                          {availableDistricts.map((d, idx) => (
                            <option key={idx} value={d}>
                              {d}
                            </option>
                          ))}
                          {!availableDistricts.some((d) => d.includes('Other') || d.includes('Custom')) && (
                            <option value="__CUSTOM__">
                              Other / Enter Custom {selectedCountry.districtLabel}
                            </option>
                          )}
                        </select>
                        <ChevronDown className="w-4 h-4 text-gray-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      </div>
                    )}
                  </div>
                </div>

                {/* Custom Subdivision Input when __CUSTOM__ selected */}
                {isCustomSubdivision && (
                  <div className="animate-in fade-in slide-in-from-top-1 duration-150">
                    <label className="block font-bold text-gray-700 mb-1 text-xs">
                      Specify {selectedCountry.subdivisionLabel} Name <span className="text-orange-600">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      placeholder={`Enter exact ${selectedCountry.subdivisionLabel} in ${selectedCountry.name}`}
                      value={customSubdivision}
                      onChange={(e) => {
                        setCustomSubdivision(e.target.value);
                        if (stepError) setStepError(null);
                      }}
                      className="w-full px-3.5 py-2 rounded-xl border border-orange-300 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 text-xs text-gray-900 bg-orange-50/20"
                    />
                  </div>
                )}

                {/* Optional Custom District when a pre-listed subdivision's Other/Custom is picked */}
                {!isCustomSubdivision && (selectedDistrict === '__CUSTOM__' || selectedDistrict.includes('Other') || selectedDistrict.includes('Custom')) && (
                  <div className="animate-in fade-in slide-in-from-top-1 duration-150">
                    <label className="block font-bold text-gray-700 mb-1 text-xs">
                      Specify {selectedCountry.districtLabel} Name <span className="text-orange-600">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      placeholder={`Enter exact ${selectedCountry.districtLabel}`}
                      value={customDistrict}
                      onChange={(e) => {
                        setCustomDistrict(e.target.value);
                        if (stepError) setStepError(null);
                      }}
                      className="w-full px-3.5 py-2 rounded-xl border border-orange-300 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 text-xs text-gray-900 bg-orange-50/20"
                    />
                  </div>
                )}

                {/* Postal Code & Land Status */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-gray-700 mb-1 text-xs">
                      {selectedCountry.postalLabel}{' '}
                      {selectedCountry.postalRequired ? (
                        <span className="text-orange-600">*</span>
                      ) : (
                        <span className="text-gray-400 font-normal">(Optional)</span>
                      )}
                    </label>
                    <input
                      type="text"
                      required={selectedCountry.postalRequired}
                      placeholder={selectedCountry.postalPlaceholder}
                      value={formData.zipCode}
                      onChange={(e) => {
                        setFormData({ ...formData, zipCode: e.target.value });
                        if (stepError) setStepError(null);
                      }}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 text-xs text-gray-900 font-mono transition-all font-medium"
                    />
                    <p className="text-[10px] text-gray-500 mt-1 leading-tight">
                      {selectedCountry.postalFormatHint}
                    </p>
                  </div>

                  <div>
                    <label className="block font-bold text-gray-700 mb-1 text-xs">
                      Land / Site Preparedness
                    </label>
                    <div className="relative">
                      <select
                        value={formData.landStatus}
                        onChange={(e) =>
                          setFormData({ ...formData, landStatus: e.target.value })
                        }
                        className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 text-xs bg-white text-gray-900 cursor-pointer appearance-none pr-8 transition-all font-medium"
                      >
                        <option value="own-land">I own land ready for installation</option>
                        <option value="purchasing-land">Currently purchasing land</option>
                        <option value="backyard-adu">Backyard ADU / Guest house</option>
                        <option value="commercial-resort">Commercial eco-resort / Glamping</option>
                        <option value="off-grid">Remote / Off-grid site</option>
                      </select>
                      <ChevronDown className="w-4 h-4 text-gray-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                  </div>
                </div>

                {/* Secondary Address Division (Barangay, Colonia, Bairro, Suburb, Kebele, Tambon, etc.) */}
                {selectedCountry.secondaryLineLabel && (
                  <div className="animate-in fade-in slide-in-from-top-1 duration-150">
                    <label className="block font-bold text-gray-700 mb-1 text-xs">
                      {selectedCountry.secondaryLineLabel}{' '}
                      <span className="text-gray-400 font-normal">(Country-specific field)</span>
                    </label>
                    <input
                      type="text"
                      placeholder={selectedCountry.secondaryLinePlaceholder || `Enter ${selectedCountry.secondaryLineLabel}`}
                      value={formData.secondaryLine}
                      onChange={(e) => {
                        setFormData({ ...formData, secondaryLine: e.target.value });
                        if (stepError) setStepError(null);
                      }}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 text-xs text-gray-900 transition-all font-medium"
                    />
                  </div>
                )}

                {/* Street Address / Country-Specific Plot & Locality */}
                <div>
                  <label className="block font-bold text-gray-700 mb-1 text-xs">
                    {selectedCountry.streetLabel}{' '}
                    {selectedCountry.streetRequired || !selectedCountry.postalRequired ? (
                      <span className="text-orange-600">*</span>
                    ) : (
                      <span className="text-gray-400 font-normal">(Optional)</span>
                    )}
                  </label>
                  <input
                    type="text"
                    required={Boolean(selectedCountry.streetRequired || !selectedCountry.postalRequired)}
                    placeholder={selectedCountry.streetPlaceholder}
                    value={formData.streetAddress}
                    onChange={(e) => {
                      setFormData({ ...formData, streetAddress: e.target.value });
                      if (stepError) setStepError(null);
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 text-xs text-gray-900 transition-all font-medium"
                  />
                </div>

                {/* Freight Route Preview Badge */}
                <div className="p-3 bg-gradient-to-r from-orange-50/80 via-amber-50/60 to-gray-50 border border-orange-200/70 rounded-2xl text-xs space-y-1">
                  <div className="flex items-center justify-between text-[11px] font-bold text-orange-950">
                    <span className="flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-orange-600" />
                      <span>Calibrated Freight Address:</span>
                    </span>
                    <span className="font-mono text-[10px] text-orange-700 bg-white/80 px-2 py-0.5 rounded-md border border-orange-200">
                      {selectedCountry.flag} {selectedCountry.code}
                    </span>
                  </div>
                  <div className="font-semibold text-gray-900 text-xs truncate">
                    {fullDeliveryAddress}
                  </div>
                  <div className="text-[10px] text-gray-500 flex items-center gap-1">
                    <Truck className="w-3 h-3 text-gray-400 shrink-0" />
                    <span>Staging Hub: {selectedCountry.logisticsHub}</span>
                  </div>
                </div>
              </div>
            )}

            {/* STEP 3: PAYMENT STRUCTURE & FUNDING PATHWAYS */}
            {formStep === 3 && (
              <div className="space-y-3.5 animate-in fade-in slide-in-from-right-2 duration-200">
                <div className="flex items-center justify-between pb-1 border-b border-gray-100">
                  <div>
                    <h4 className="text-xs font-black uppercase tracking-wider text-gray-900 flex items-center gap-1.5">
                      <CreditCard className="w-3.5 h-3.5 text-orange-600" />
                      <span>Payment Plan &amp; Funding Pathways</span>
                    </h4>
                    <p className="text-[11px] text-gray-500 mt-0.5">
                      Explore direct cash tranches, turnkey invoice, commercial bank mortgages, or government housing scheme subsidies.
                    </p>
                  </div>
                  <span className="text-[10px] font-mono font-bold text-orange-800 bg-orange-100 px-2 py-0.5 rounded border border-orange-200">
                    Step 3 / 4
                  </span>
                </div>

                {/* Enabled Funding Option Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {enabledPlanMethods.map((plan) => {
                    const isSelected = paymentOption === plan.id;
                    const borderStyle =
                      plan.id === 'bank_mortgage'
                        ? isSelected
                          ? 'border-blue-600 bg-blue-50/40 ring-2 ring-blue-500/20 shadow-xs'
                          : 'border-gray-200 bg-white hover:bg-gray-50'
                        : plan.id === 'gov_scheme'
                        ? isSelected
                          ? 'border-emerald-600 bg-emerald-50/40 ring-2 ring-emerald-500/20 shadow-xs'
                          : 'border-gray-200 bg-white hover:bg-gray-50'
                        : isSelected
                        ? 'border-orange-500 bg-orange-50/40 ring-2 ring-orange-500/20 shadow-xs'
                        : 'border-gray-200 bg-white hover:bg-gray-50';
                    const badgeStyle =
                      plan.id === 'bank_mortgage'
                        ? isSelected
                          ? 'bg-blue-600 text-white'
                          : 'bg-blue-100 text-blue-800'
                        : plan.id === 'gov_scheme'
                        ? isSelected
                          ? 'bg-emerald-600 text-white'
                          : 'bg-emerald-100 text-emerald-800'
                        : isSelected
                        ? 'bg-orange-600 text-white'
                        : 'bg-gray-100 text-gray-600';

                    return (
                      <div
                        key={plan.id}
                        onClick={() => setPaymentOption(plan.id)}
                        className={`p-3 rounded-2xl border transition-all cursor-pointer relative text-left ${borderStyle}`}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-xs font-black text-gray-950 flex items-center gap-1.5">
                            {plan.id === 'milestone' && <CreditCard className="w-3.5 h-3.5 text-orange-600 shrink-0" />}
                            {plan.id === 'full' && <Building className="w-3.5 h-3.5 text-blue-600 shrink-0" />}
                            {plan.id === 'bank_mortgage' && <Landmark className="w-3.5 h-3.5 text-blue-700 shrink-0" />}
                            {plan.id === 'gov_scheme' && <Award className="w-3.5 h-3.5 text-emerald-700 shrink-0" />}
                            <span>{plan.title}</span>
                          </span>
                          <span className={`text-[9px] font-bold px-1.5 py-0.2 rounded-full ${badgeStyle}`}>
                            {isSelected
                              ? 'Selected'
                              : plan.id === 'bank_mortgage'
                              ? 'Explore'
                              : plan.id === 'gov_scheme'
                              ? plan.badgeText || 'Subsidized'
                              : 'Select'}
                          </span>
                        </div>
                        <p className="text-[10.5px] text-gray-600 leading-snug">
                          {plan.description}
                        </p>
                      </div>
                    );
                  })}
                </div>

                {/* 1. Milestone Roadmap View */}
                {paymentOption === 'milestone' && (
                  <div className="p-3.5 rounded-2xl bg-[#FAFAFC] border border-gray-200/90 space-y-2.5">
                    <div className="flex items-center justify-between text-xs pb-1 border-b border-gray-200/70">
                      <span className="font-extrabold text-gray-900 flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-orange-600" />
                        <span>Transparent {generatedMilestones.length}-Stage Milestone Schedule</span>
                      </span>
                      <span className="text-[10px] text-gray-500 font-medium">Stage-by-Stage</span>
                    </div>

                    <div className="space-y-2">
                      {generatedMilestones.map((ms, idx) => {
                        const themeNumClass =
                          ms.colorTheme === 'blue'
                            ? 'bg-blue-100 text-blue-800'
                            : ms.colorTheme === 'amber'
                            ? 'bg-amber-100 text-amber-800'
                            : ms.colorTheme === 'emerald'
                            ? 'bg-emerald-100 text-emerald-800'
                            : ms.colorTheme === 'slate'
                            ? 'bg-gray-200 text-gray-800'
                            : 'bg-orange-100 text-orange-800';
                        const themeTimingClass =
                          ms.colorTheme === 'blue'
                            ? 'text-blue-800'
                            : ms.colorTheme === 'amber'
                            ? 'text-amber-800'
                            : ms.colorTheme === 'emerald'
                            ? 'text-emerald-800'
                            : ms.colorTheme === 'slate'
                            ? 'text-gray-700'
                            : 'text-orange-800';

                        return (
                          <div key={ms.id} className="p-2.5 rounded-xl bg-white border border-gray-200/80 space-y-1">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-1.5">
                                <span className={`w-5 h-5 rounded-full text-[10px] font-black flex items-center justify-center shrink-0 ${themeNumClass}`}>
                                  {idx + 1}
                                </span>
                                <span className="font-bold text-gray-900 text-xs">{ms.title.replace(/^\d+\.\s*/, '')}</span>
                              </div>
                              <span className="font-mono font-bold text-gray-950 text-xs tabular-nums">
                                {formatCurrency(ms.amount, config.currency, { ratesMap: config.exchangeRates })}
                              </span>
                            </div>
                            <div className={`text-[10px] font-medium pl-6 ${themeTimingClass}`}>
                              ⏰ {ms.timing}
                            </div>
                            <p className="text-[10px] text-gray-500 pl-6 leading-relaxed">
                              {ms.description}
                            </p>
                            {ms.isHouseSeparate && paymentPlansCfg.depositPolicy.creditDepositToStageOne && (
                              <div className="pl-6 pt-0.5 text-[9px] text-emerald-700 font-semibold flex items-center gap-1">
                                <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" />
                                <span>
                                  {formatCurrency(reservationFee, config.currency, { ratesMap: config.exchangeRates })} deposit paid today locks queue &amp; credits toward this milestone.
                                </span>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* 2. Full Turnkey Payment View */}
                {paymentOption === 'full' && (
                  <div className="p-3.5 bg-gray-50 rounded-2xl border border-gray-200 text-xs space-y-2.5">
                    <div className="space-y-1.5">
                      <div className="flex justify-between text-gray-600">
                        <span>House Base &amp; Custom Options:</span>
                        <span className="font-mono font-bold text-gray-900 tabular-nums">
                          {formatCurrency(totalPrice, config.currency, { ratesMap: config.exchangeRates })}
                        </span>
                      </div>
                      {taxAmount > 0 && (
                        <div className="flex justify-between text-gray-600">
                          <span>Taxes &amp; Statutory Levies:</span>
                          <span className="font-mono font-bold text-gray-900 tabular-nums">
                            {formatCurrency(taxAmount, config.currency, { ratesMap: config.exchangeRates })}
                          </span>
                        </div>
                      )}
                      <div className="flex justify-between text-gray-600">
                        <span>Freight, Customs, Permits &amp; Site Prep:</span>
                        <span className="font-mono font-bold text-gray-900 tabular-nums">
                          {formatCurrency(activeFreightCost + activeSitePrepCost, config.currency, { ratesMap: config.exchangeRates })}
                        </span>
                      </div>
                      {fullPaymentPricing.discountUsd > 0 && (
                        <div className="flex justify-between text-emerald-700 font-semibold">
                          <span>
                            {paymentPlansCfg.fullPayment.discountLabel} ({fullPaymentPricing.discountPercent}%):
                          </span>
                          <span className="font-mono tabular-nums">
                            -{formatCurrency(fullPaymentPricing.discountUsd, config.currency, { ratesMap: config.exchangeRates })}
                          </span>
                        </div>
                      )}
                      {fullPaymentPricing.processingFeeUsd > 0 && (
                        <div className="flex justify-between text-gray-600">
                          <span>Wire / Processing Fee:</span>
                          <span className="font-mono font-bold tabular-nums">
                            +{formatCurrency(fullPaymentPricing.processingFeeUsd, config.currency, { ratesMap: config.exchangeRates })}
                          </span>
                        </div>
                      )}
                      <div className="flex justify-between text-gray-950 font-bold pt-2 border-t border-gray-200 text-sm">
                        <span>Total Turnkey Investment:</span>
                        <span className="font-mono text-orange-700 tabular-nums">
                          {formatCurrency(checkoutTotal, config.currency, { ratesMap: config.exchangeRates })}
                        </span>
                      </div>
                    </div>

                    {paymentPlansCfg.fullPayment.includedBenefits.length > 0 && (
                      <div className="pt-2 border-t border-gray-200/80 space-y-1">
                        {paymentPlansCfg.fullPayment.includedBenefits.map((benefit, bIdx) => (
                          <div key={bIdx} className="flex items-start gap-1.5 text-[10.5px] text-gray-700">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                            <span>{benefit}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* 3. Commercial Bank Mortgage Explorer View */}
                {paymentOption === 'bank_mortgage' && (
                  <div className="p-3.5 rounded-2xl bg-blue-50/30 border border-blue-200 space-y-3">
                    <div className="flex items-center justify-between pb-1.5 border-b border-blue-100">
                      <div className="flex items-center gap-1.5">
                        <Landmark className="w-4 h-4 text-blue-700" />
                        <span className="font-black text-xs text-blue-950 uppercase tracking-wide">
                          Partner Bank Mortgage Calculator
                        </span>
                      </div>
                      <span className="text-[10px] text-blue-700 font-bold bg-blue-100/80 px-2 py-0.5 rounded-md">
                        {paymentPlansCfg.bankMortgage.costBuildupBadge || 'Supporting Banks'}
                      </span>
                    </div>

                    <div className="text-[10.5px] text-blue-900 bg-blue-100/70 p-2.5 rounded-xl border border-blue-200/80 leading-relaxed">
                      <strong>Financing Notice:</strong> {paymentPlansCfg.bankMortgage.financingNotice}
                    </div>

                    {/* Bank Selection Cards */}
                    <div>
                      <label className="block text-[11px] font-bold text-gray-700 mb-1.5">
                        Select Preferred Financing Partner:
                      </label>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                        {activePartnerBanks.map((b) => (
                          <div
                            key={b.id}
                            onClick={() => {
                              setMortgageBank(b.name);
                              if (mortgageDownPaymentPct < b.minDownPaymentPct) {
                                setMortgageDownPaymentPct(b.minDownPaymentPct);
                              }
                              if (mortgageTenure > b.maxTenureYears) {
                                setMortgageTenure(b.maxTenureYears);
                              }
                            }}
                            className={`p-2 rounded-xl border text-left cursor-pointer transition-all ${
                              (selectedBankCfg?.id || mortgageBank) === b.id || mortgageBank === b.name
                                ? 'bg-white border-blue-600 ring-2 ring-blue-500/20 shadow-xs'
                                : 'bg-white/70 border-gray-200 hover:bg-white text-gray-600'
                            }`}
                          >
                            <div className="font-bold text-[11px] text-gray-950 truncate">{b.name}</div>
                            <div className="text-[9px] text-blue-700 font-semibold truncate">{b.tagline}</div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Interactive Loan Tenure & Down Payment Controls */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                      {/* Tenure Selector */}
                      <div className="bg-white p-2.5 rounded-xl border border-blue-100 space-y-1.5">
                        <div className="flex justify-between items-center text-[11px] font-bold text-gray-700">
                          <span>Loan Tenure:</span>
                          <span className="font-mono text-blue-700 font-black tabular-nums">{mortgageTenure} Years</span>
                        </div>
                        <div className="grid grid-cols-4 gap-1">
                          {paymentPlansCfg.bankMortgage.tenurePresets.map((yr) => (
                            <button
                              key={yr}
                              type="button"
                              onClick={() => setMortgageTenure(yr)}
                              className={`py-1 rounded-lg text-[10px] font-bold transition-all cursor-pointer ${
                                mortgageTenure === yr
                                  ? 'bg-blue-600 text-white shadow-2xs'
                                  : 'bg-gray-100 hover:bg-gray-200 text-gray-700'
                              }`}
                            >
                              {yr} Yrs
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Down Payment Selector */}
                      <div className="bg-white p-2.5 rounded-xl border border-blue-100 space-y-1.5">
                        <div className="flex justify-between items-center text-[11px] font-bold text-gray-700">
                          <span>Down Payment:</span>
                          <span className="font-mono text-blue-700 font-black tabular-nums">{mortgageDownPaymentPct}%</span>
                        </div>
                        <div className="grid grid-cols-3 gap-1">
                          {paymentPlansCfg.bankMortgage.downPaymentPresets.map((pct) => (
                            <button
                              key={pct}
                              type="button"
                              onClick={() => setMortgageDownPaymentPct(pct)}
                              className={`py-1 rounded-lg text-[10px] font-bold transition-all cursor-pointer ${
                                mortgageDownPaymentPct === pct
                                  ? 'bg-blue-600 text-white shadow-2xs'
                                  : 'bg-gray-100 hover:bg-gray-200 text-gray-700'
                              }`}
                            >
                              {pct}%
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Mortgage Financial Breakdown Bento */}
                    <div className="p-3 bg-gradient-to-br from-blue-900 to-indigo-950 text-white rounded-2xl space-y-2 shadow-xs">
                      <div className="grid grid-cols-2 gap-2 text-xs border-b border-white/10 pb-2">
                        <div>
                          <div className="text-[9.5px] uppercase tracking-wider text-blue-200 font-semibold">Down Payment ({mortgageDownPaymentPct}%)</div>
                          <div className="font-mono font-bold text-white text-xs tabular-nums">
                            {formatCurrency(bankDownPaymentAmount, config.currency, { ratesMap: config.exchangeRates })}
                          </div>
                        </div>
                        <div>
                          <div className="text-[9.5px] uppercase tracking-wider text-blue-200 font-semibold">Financed Principal</div>
                          <div className="font-mono font-bold text-white text-xs tabular-nums">
                            {formatCurrency(bankFinancedPrincipal, config.currency, { ratesMap: config.exchangeRates })}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-0.5">
                        <div>
                          <div className="text-[10px] uppercase font-bold text-blue-200 flex items-center gap-1">
                            <Calculator className="w-3 h-3 text-amber-400" />
                            <span>Estimated Monthly Installment</span>
                          </div>
                          <div className="text-[10px] text-white/70 tabular-nums">
                            Based on ~{commercialRatePct}% p.a. over {mortgageTenure} years
                          </div>
                        </div>
                        <div className="font-mono font-black text-amber-300 text-base sm:text-lg tabular-nums">
                          ~{formatCurrency(bankEstimatedMonthly, config.currency, { ratesMap: config.exchangeRates })}<span className="text-xs text-white/80 font-normal">/mo</span>
                        </div>
                      </div>
                    </div>

                    {/* Employment Type Selector */}
                    {activeEmploymentProfiles.length > 0 && (
                      <div>
                        <label className="block text-[11px] font-bold text-gray-700 mb-1">
                          Applicant Income / Employment Status:
                        </label>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                          {activeEmploymentProfiles.map((emp) => (
                            <button
                              key={emp.id}
                              type="button"
                              onClick={() => setEmploymentType(emp.id)}
                              className={`py-1.5 px-2 rounded-xl text-[10.5px] font-semibold border transition-all text-center cursor-pointer ${
                                employmentType === emp.id
                                  ? 'bg-white border-blue-600 text-blue-900 ring-1 ring-blue-500/20 font-bold'
                                  : 'bg-white/60 border-gray-200 text-gray-600 hover:bg-white'
                              }`}
                            >
                              {emp.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Pre-approval Toggle */}
                    {paymentPlansCfg.bankMortgage.allowPreApprovalForwarding && (
                      <label className="flex items-start gap-2.5 p-2.5 bg-white rounded-xl border border-blue-200 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={requestBankPreApproval}
                          onChange={(e) => setRequestBankPreApproval(e.target.checked)}
                          className="mt-0.5 w-4 h-4 rounded text-blue-600 focus:ring-blue-500/30 border-gray-300 accent-blue-600 cursor-pointer"
                        />
                        <div className="text-[11px] leading-snug text-gray-700">
                          <span className="font-bold text-gray-950">Forward dossier to {selectedBankCfg?.name || mortgageBank} for loan pre-qualification.</span>
                          <div className="text-[10px] text-gray-500 mt-0.5">
                            A 10Apples mortgage advisor will assist you with paperwork. Your {formatCurrency(reservationFee, config.currency, { ratesMap: config.exchangeRates })} deposit secures production placement while underwriting finishes.
                          </div>
                        </div>
                      </label>
                    )}

                    {/* Eligibility Checklist Note */}
                    {paymentPlansCfg.bankMortgage.preQualificationRequirements.length > 0 && (
                      <div className="p-2.5 bg-blue-100/40 rounded-xl border border-blue-200/80 text-[10.5px] text-blue-950 space-y-1">
                        <div className="font-bold flex items-center gap-1 text-[11px]">
                          <CheckSquare className="w-3.5 h-3.5 text-blue-700 shrink-0" />
                          <span>Mortgage Pre-Qualification Requirements:</span>
                        </div>
                        <ul className="list-disc list-inside space-y-0.5 text-gray-600 pl-1 text-[10px]">
                          {paymentPlansCfg.bankMortgage.preQualificationRequirements.map((req, rIdx) => (
                            <li key={rIdx}>{req}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}

                {/* 4. Government Housing Scheme Explorer View */}
                {paymentOption === 'gov_scheme' && (
                  <div className="p-3.5 rounded-2xl bg-emerald-50/40 border border-emerald-200 space-y-3">
                    <div className="flex items-center justify-between pb-1.5 border-b border-emerald-200/80">
                      <div className="flex items-center gap-1.5">
                        <Award className="w-4 h-4 text-emerald-700" />
                        <span className="font-black text-xs text-emerald-950 uppercase tracking-wide">
                          Government Housing Scheme (NHF) Explorer
                        </span>
                      </div>
                      <span className="text-[10px] text-emerald-800 font-bold bg-emerald-100 px-2 py-0.5 rounded-md border border-emerald-300">
                        {paymentPlansCfg.plans.gov_scheme.badgeText || 'Subsidized Scheme'}
                      </span>
                    </div>

                    <div className="text-[10.5px] text-emerald-950 bg-emerald-100/70 p-2.5 rounded-xl border border-emerald-200/80 leading-relaxed">
                      <strong>Financing Notice:</strong> {paymentPlansCfg.govScheme.financingNotice}
                    </div>

                    {/* Scheme Cards */}
                    <div className="space-y-1.5">
                      {activeGovSchemes.map((scheme) => (
                        <div
                          key={scheme.id}
                          onClick={() => setGovSchemeCategory(scheme.id)}
                          className={`p-2.5 rounded-xl border text-left cursor-pointer transition-all ${
                            (selectedGovScheme?.id || govSchemeCategory) === scheme.id
                              ? 'bg-white border-emerald-600 ring-2 ring-emerald-500/20 shadow-xs'
                              : 'bg-white/70 border-gray-200 hover:bg-white text-gray-600'
                          }`}
                        >
                          <div className="flex items-center justify-between mb-1 gap-2">
                            <span className="font-bold text-xs text-gray-950">{scheme.title}</span>
                            <span className="text-[9px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 shrink-0">
                              {scheme.rateLabel}
                            </span>
                          </div>
                          <p className="text-[10.5px] text-gray-600 leading-snug">{scheme.description}</p>
                          <div className="mt-1 text-[9.5px] text-emerald-800 font-medium">
                            Eligibility: {scheme.eligibility}
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Concessional Savings Bento */}
                    <div className="p-3 bg-gradient-to-br from-emerald-900 to-teal-950 text-white rounded-2xl space-y-2 shadow-xs">
                      <div className="grid grid-cols-2 gap-2 text-xs border-b border-white/10 pb-2">
                        <div>
                          <div className="text-[9.5px] uppercase tracking-wider text-emerald-200 font-semibold">
                            Subsidized Down Payment ({govDownPaymentPct}%)
                          </div>
                          <div className="font-mono font-bold text-white text-xs tabular-nums">
                            {formatCurrency(govDownPaymentAmount, config.currency, { ratesMap: config.exchangeRates })}
                          </div>
                        </div>
                        <div>
                          <div className="text-[9.5px] uppercase tracking-wider text-emerald-200 font-semibold">Concessional Loan Term</div>
                          <div className="font-mono font-bold text-white text-xs tabular-nums">
                            {govTenureYears} Years @ {govSchemeRatePct}% p.a.
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-0.5">
                        <div>
                          <div className="text-[10px] uppercase font-bold text-emerald-200 flex items-center gap-1">
                            <Percent className="w-3 h-3 text-amber-300" />
                            <span>Concessional Monthly Installment</span>
                          </div>
                          {paymentPlansCfg.govScheme.showSavingsComparison && (
                            <div className="text-[10px] text-amber-300 font-semibold tabular-nums">
                              Saves ~{formatCurrency(monthlySubsidySavings, config.currency, { ratesMap: config.exchangeRates })}/mo vs commercial rates!
                            </div>
                          )}
                        </div>
                        <div className="font-mono font-black text-amber-300 text-base sm:text-lg tabular-nums">
                          ~{formatCurrency(govEstimatedMonthly, config.currency, { ratesMap: config.exchangeRates })}<span className="text-xs text-white/80 font-normal">/mo</span>
                        </div>
                      </div>
                    </div>

                    {/* Government Scheme Applicant Input */}
                    <div className="space-y-1.5">
                      <label className="block text-[11px] font-bold text-gray-700">
                        {paymentPlansCfg.govScheme.applicantIdLabel}{' '}
                        <span className="text-gray-400 font-normal">
                          ({paymentPlansCfg.govScheme.applicantIdRequired ? 'Required' : 'Optional for pre-screening'})
                        </span>:
                      </label>
                      <input
                        type="text"
                        placeholder={paymentPlansCfg.govScheme.applicantIdPlaceholder}
                        value={applicantIdOrSsnit}
                        onChange={(e) => setApplicantIdOrSsnit(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-gray-300 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 text-xs text-gray-900 bg-white"
                      />
                    </div>

                    {/* Subsidy Screening Checkbox */}
                    {paymentPlansCfg.govScheme.allowSubsidyScreening && (
                      <label className="flex items-start gap-2.5 p-2.5 bg-white rounded-xl border border-emerald-200 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={requestGovSubsidyScreening}
                          onChange={(e) => setRequestGovSubsidyScreening(e.target.checked)}
                          className="mt-0.5 w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500/30 border-gray-300 accent-emerald-600 cursor-pointer"
                        />
                        <div className="text-[11px] leading-snug text-gray-700">
                          <span className="font-bold text-gray-950">Apply for Government Housing Scheme / NHF subsidy verification.</span>
                          <div className="text-[10px] text-gray-500 mt-0.5">
                            10Apples will submit your architectural specifications to the National Housing and Mortgage Fund window. Your {formatCurrency(reservationFee, config.currency, { ratesMap: config.exchangeRates })} deposit secures your slot while scheme eligibility is verified.
                          </div>
                        </div>
                      </label>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* STEP 4: LOGISTICS EXTRAS, REVIEW & PRODUCTION LOCK-IN */}
            {formStep === 4 && (
              <div className="space-y-3.5 animate-in fade-in slide-in-from-right-2 duration-200">
                <div className="flex items-center justify-between pb-1 border-b border-gray-100">
                  <div>
                    <h4 className="text-xs font-black uppercase tracking-wider text-gray-900 flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Review Contract &amp; Lock Production Slot</span>
                    </h4>
                    <p className="text-[11px] text-gray-500 mt-0.5">
                      Verify turnkey services, home customization summary, and risk-free deposit.
                    </p>
                  </div>
                  <span className="text-[10px] font-mono font-bold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded border border-emerald-200">
                    Step 4 / 4
                  </span>
                </div>

                {/* Turnkey Delivery & Foundation Options */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-gray-400 flex items-center gap-1.5">
                      <Truck className="w-3.5 h-3.5 text-orange-600" />
                      <span>Turnkey Logistics Inclusions</span>
                    </span>
                    <span className="text-[10px] text-gray-500 font-medium">Uncheck if self-managing</span>
                  </div>

                  {/* International Freight & Transit Insurance */}
                  <label className={`flex items-start justify-between p-3 rounded-2xl border transition-all cursor-pointer ${
                    includeFreight
                      ? 'border-orange-500 bg-orange-50/20 ring-1 ring-orange-500/20 shadow-2xs'
                      : 'border-gray-200 bg-gray-50/70 hover:bg-gray-100 opacity-80'
                  }`}>
                    <div className="flex items-start gap-2.5 flex-1 min-w-0">
                      <input
                        type="checkbox"
                        checked={includeFreight}
                        onChange={(e) => handleToggleFreight(e.target.checked)}
                        className="mt-1 w-4 h-4 rounded text-orange-600 focus:ring-orange-500/30 border-gray-300 accent-orange-600 cursor-pointer"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-gray-900 text-xs">International Freight &amp; Insurance</span>
                          <span className={`text-[9px] font-bold px-1.5 py-0.2 rounded ${
                            includeFreight ? 'text-orange-700 bg-orange-100' : 'text-gray-600 bg-gray-200'
                          }`}>
                            {includeFreight ? 'Included in Total' : 'Unchecked (Removed)'}
                          </span>
                        </div>
                        <p className="text-[10px] text-gray-500 mt-0.5">
                          Shipping from factory port to staging hub ({selectedCountry.logisticsHub}).
                        </p>
                        {logisticsBreakdown.freightStageItems.length > 0 && (
                          <div className="mt-1.5 space-y-0.5 border-t border-gray-200/70 pt-1.5">
                            {logisticsBreakdown.freightStageItems.map((fi) => (
                              <div key={fi.id} className="flex items-center justify-between text-[10px] text-gray-600">
                                <span className="truncate pr-2">• {fi.name}{fi.pricingType === 'percent' ? ` (${fi.amount}%)` : ''}</span>
                                <span className="font-mono font-semibold shrink-0">
                                  {formatCurrency(fi.calculatedUsd, config.currency, { ratesMap: config.exchangeRates })}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="text-right shrink-0 ml-3">
                      <span className={`font-mono font-bold text-xs ${includeFreight ? 'text-gray-900' : 'line-through text-gray-400'}`}>
                        +{formatCurrency(freightAmount, config.currency, { ratesMap: config.exchangeRates })}
                      </span>
                      {!includeFreight && (
                        <div className="text-[10px] text-emerald-600 font-bold">Unchecked ($0)</div>
                      )}
                    </div>
                  </label>

                  {/* Local Logistics, Customs, Permits & Site Preparation */}
                  <label className={`flex items-start justify-between p-3 rounded-2xl border transition-all cursor-pointer ${
                    includeSitePrep
                      ? 'border-orange-500 bg-orange-50/20 ring-1 ring-orange-500/20 shadow-2xs'
                      : 'border-gray-200 bg-gray-50/70 hover:bg-gray-100 opacity-80'
                  }`}>
                    <div className="flex items-start gap-2.5 flex-1 min-w-0">
                      <input
                        type="checkbox"
                        checked={includeSitePrep}
                        onChange={(e) => handleToggleSitePrep(e.target.checked)}
                        className="mt-1 w-4 h-4 rounded text-orange-600 focus:ring-orange-500/30 border-gray-300 accent-orange-600 cursor-pointer"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-gray-900 text-xs">Local Logistics, Customs, Permits &amp; Site Prep</span>
                          <span className={`text-[9px] font-bold px-1.5 py-0.2 rounded ${
                            includeSitePrep ? 'text-orange-700 bg-orange-100' : 'text-gray-600 bg-gray-200'
                          }`}>
                            {includeSitePrep ? 'Included in Total' : 'Unchecked (Removed)'}
                          </span>
                        </div>
                        <p className="text-[10px] text-gray-500 mt-0.5">
                          Port clearing, domestic transport, municipal permits, ground leveling &amp; certified installation.
                        </p>
                        {(logisticsBreakdown.clearingStageItems.length > 0 || logisticsBreakdown.sitePrepStageItems.length > 0) && (
                          <div className="mt-1.5 space-y-0.5 border-t border-gray-200/70 pt-1.5">
                            {[...logisticsBreakdown.clearingStageItems, ...logisticsBreakdown.sitePrepStageItems].map((si) => (
                              <div key={si.id} className="flex items-center justify-between text-[10px] text-gray-600">
                                <span className="truncate pr-2">• {si.name}{si.pricingType === 'percent' ? ` (${si.amount}%)` : ''}</span>
                                <span className="font-mono font-semibold shrink-0">
                                  {formatCurrency(si.calculatedUsd, config.currency, { ratesMap: config.exchangeRates })}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="text-right shrink-0 ml-3">
                      <span className={`font-mono font-bold text-xs ${includeSitePrep ? 'text-gray-900' : 'line-through text-gray-400'}`}>
                        +{formatCurrency(sitePrepAmount, config.currency, { ratesMap: config.exchangeRates })}
                      </span>
                      {!includeSitePrep && (
                        <div className="text-[10px] text-emerald-600 font-bold">Unchecked ($0)</div>
                      )}
                    </div>
                  </label>

                  {/* Applicable Local Taxes / Levies */}
                  {taxAmount > 0 && (
                    <div className="flex items-center justify-between p-3 rounded-2xl border border-gray-200 bg-gray-50/70 text-xs">
                      <div>
                        <span className="font-bold text-gray-900">Taxes &amp; Statutory Levies</span>
                        <div className="text-[10px] text-gray-500">
                          {logisticsBreakdown.taxItems.map((t) => `${t.name} (${t.amount}%)`).join(' + ')}
                        </div>
                      </div>
                      <span className="font-mono font-bold text-gray-900">
                        +{formatCurrency(taxAmount, config.currency, { ratesMap: config.exchangeRates })}
                      </span>
                    </div>
                  )}

                  {/* Dynamic Savings Notification */}
                  {(!includeFreight || !includeSitePrep) && (
                    <div className="p-2.5 rounded-xl bg-emerald-50/90 border border-emerald-200 text-xs flex items-center justify-between text-emerald-950">
                      <span className="flex items-center gap-1.5 font-bold text-[11px]">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Extra Cost Deducted:</span>
                      </span>
                      <span className="font-mono font-bold text-[11px] text-emerald-800">
                        Saved {formatCurrency((!includeFreight ? freightAmount : 0) + (!includeSitePrep ? sitePrepAmount : 0), config.currency, { ratesMap: config.exchangeRates })}
                      </span>
                    </div>
                  )}
                </div>

                {/* Final Order Review Summary Bento */}
                <div className="p-3.5 bg-gray-50 border border-gray-200 rounded-2xl space-y-2 text-xs">
                  <div className="flex justify-between items-center text-gray-700">
                    <span className="font-semibold">Reserved Model:</span>
                    <span className="font-bold text-gray-950">{currentModel.name}</span>
                  </div>
                  <div className="flex justify-between items-center text-gray-700">
                    <span className="font-semibold">Recipient:</span>
                    <span className="text-gray-900">{formData.fullName} ({formData.phone})</span>
                  </div>
                  <div className="flex justify-between items-center text-gray-700">
                    <span className="font-semibold">Destination Route:</span>
                    <span className="text-gray-900 font-mono text-[11px] truncate max-w-[200px]">
                      {resolvedDistrict}, {selectedCountry.name}
                    </span>
                  </div>
                  <div className="flex justify-between items-center text-gray-700">
                    <span className="font-semibold">Payment / Funding Plan:</span>
                    <span className="font-bold text-orange-700">
                      {paymentOption === 'milestone' && `${paymentPlansCfg.plans.milestone.title} (${generatedMilestones.length} Tranches)`}
                      {paymentOption === 'full' && paymentPlansCfg.plans.full.title}
                      {paymentOption === 'bank_mortgage' && `${paymentPlansCfg.plans.bank_mortgage.shortLabel} (${selectedBankCfg?.name || mortgageBank})`}
                      {paymentOption === 'gov_scheme' && (selectedGovScheme?.title || paymentPlansCfg.plans.gov_scheme.title)}
                    </span>
                  </div>

                  {paymentOption === 'bank_mortgage' && (
                    <div className="p-2.5 bg-blue-50/70 border border-blue-200 rounded-xl space-y-1">
                      <div className="flex justify-between items-center text-[11px]">
                        <span className="font-bold text-blue-900 flex items-center gap-1">
                          <Landmark className="w-3.5 h-3.5 text-blue-700" />
                          <span>Pre-Qualification ({selectedBankCfg?.name || mortgageBank}):</span>
                        </span>
                        <span className="font-mono font-bold text-blue-800 tabular-nums">
                          ~{formatCurrency(bankEstimatedMonthly, config.currency, { ratesMap: config.exchangeRates })}/mo
                        </span>
                      </div>
                      <div className="text-[10px] text-gray-600 flex justify-between">
                        <span>{mortgageTenure} Yrs tenure · {mortgageDownPaymentPct}% down payment</span>
                        <span className="text-blue-700 font-semibold">{requestBankPreApproval ? 'Dossier Forwarding Active' : 'Self Arranged'}</span>
                      </div>
                    </div>
                  )}

                  {paymentOption === 'gov_scheme' && (
                    <div className="p-2.5 bg-emerald-50/70 border border-emerald-200 rounded-xl space-y-1">
                      <div className="flex justify-between items-center text-[11px]">
                        <span className="font-bold text-emerald-950 flex items-center gap-1">
                          <Award className="w-3.5 h-3.5 text-emerald-700" />
                          <span>NHF Subsidized Concessional Rate:</span>
                        </span>
                        <span className="font-mono font-bold text-emerald-800 tabular-nums">
                          ~{formatCurrency(govEstimatedMonthly, config.currency, { ratesMap: config.exchangeRates })}/mo
                        </span>
                      </div>
                      <div className="text-[10px] text-gray-600 flex justify-between">
                        <span>{govTenureYears} Yrs @ {govSchemeRatePct}% · Saves ~{formatCurrency(monthlySubsidySavings, config.currency, { ratesMap: config.exchangeRates })}/mo</span>
                        <span className="text-emerald-700 font-semibold">Priority Window Active</span>
                      </div>
                    </div>
                  )}

                  {paymentOption === 'full' && fullPaymentPricing.discountUsd > 0 && (
                    <div className="flex justify-between items-center text-emerald-700 font-semibold text-xs">
                      <span>{paymentPlansCfg.fullPayment.discountLabel} ({fullPaymentPricing.discountPercent}%):</span>
                      <span className="font-mono tabular-nums">
                        -{formatCurrency(fullPaymentPricing.discountUsd, config.currency, { ratesMap: config.exchangeRates })}
                      </span>
                    </div>
                  )}

                  <div className="pt-2 border-t border-gray-200 flex justify-between items-center text-sm font-black text-gray-950">
                    <span>Total Turnkey Investment:</span>
                    <span className="font-mono text-orange-700 tabular-nums">
                      {formatCurrency(checkoutTotal, config.currency, { ratesMap: config.exchangeRates })}
                    </span>
                  </div>
                </div>

                {/* Refundable Guarantee Notice */}
                <div className="p-3 bg-emerald-50/80 border border-emerald-200 rounded-2xl flex items-start gap-2.5 text-[11px] text-emerald-950">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <div className="leading-relaxed">
                    <span className="font-bold text-emerald-900">
                      {paymentPlansCfg.depositPolicy.refundPolicyBadge}:
                    </span>{' '}
                    Reservation deposit ({formatCurrency(reservationFee, config.currency, { ratesMap: config.exchangeRates })}, held {paymentPlansCfg.depositPolicy.slotHoldDays} days) — {paymentPlansCfg.depositPolicy.refundPolicyNotice}
                  </div>
                </div>
              </div>
            )}

            {/* STEPPER NAVIGATION BAR */}
            <div className="pt-3 border-t border-gray-100 flex items-center justify-between gap-3">
              {formStep > 1 ? (
                <button
                  type="button"
                  onClick={handlePrevStep}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-gray-200 hover:bg-gray-100 text-gray-700 font-bold text-xs transition-colors cursor-pointer shrink-0"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Back</span>
                </button>
              ) : (
                <div className="text-[11px] text-gray-400 font-medium">
                  Step 1 of 4: Contact
                </div>
              )}

              {formStep < 4 ? (
                <button
                  type="button"
                  onClick={handleNextStep}
                  style={{ backgroundColor: primaryColor }}
                  className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl text-white font-bold text-xs uppercase tracking-wider transition-all shadow-md hover:shadow-lg cursor-pointer hover:opacity-95 active:scale-[0.99]"
                >
                  <span>Continue to {STEP_CONFIG[formStep].title}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={isSubmitting}
                  style={{ backgroundColor: primaryColor }}
                  className="flex-1 inline-flex items-center justify-between gap-3 px-5 py-3 hover:opacity-95 text-white rounded-xl transition-all cursor-pointer disabled:opacity-50 shadow-md hover:shadow-lg active:scale-[0.99]"
                >
                  <div className="flex items-center gap-2 text-left">
                    <CreditCard className="w-4 h-4 text-white shrink-0" />
                    <div>
                      <div className="font-extrabold text-xs uppercase tracking-wider">
                        {isSubmitting ? 'Securing Slot...' : `Place ${formatCurrency(reservationFee, config.currency, { ratesMap: config.exchangeRates })} Deposit`}
                      </div>
                      <div className="text-[9px] text-white/80 font-mono">
                        100% Fully Refundable
                      </div>
                    </div>
                  </div>
                  <div className="inline-flex items-center gap-1 font-bold text-xs uppercase tracking-wider bg-white/20 px-2.5 py-1 rounded-lg border border-white/30 shrink-0">
                    <span>Lock Slot</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </div>
                </button>
              )}
            </div>
          </form>
        ) : (
          <div className="p-4 sm:p-7 text-center space-y-4 overflow-y-auto flex-1 overscroll-contain scroll-smooth">
            {/* Success Celebration Badge */}
            <div className="relative inline-flex items-center justify-center">
              <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-3xl flex items-center justify-center mx-auto shadow-sm ring-4 ring-emerald-50">
                <CheckCircle2 className="w-9 h-9" />
              </div>
              <span className="absolute -top-1 -right-1 flex h-4 w-4">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-4 w-4 bg-emerald-500 text-white text-[9px] font-black items-center justify-center">
                  ✓
                </span>
              </span>
            </div>

            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-black uppercase tracking-wider mb-1">
                <span>Intake Confirmed</span>
                <span>•</span>
                <span>Priority Slot Assigned</span>
              </div>
              <h4 className="text-xl sm:text-2xl font-black text-gray-950 tracking-tight">
                Production Slot Reserved!
              </h4>
              <p className="text-xs text-gray-600 max-w-md mx-auto leading-relaxed">
                Thank you, <span className="font-bold text-gray-900">{formData.fullName || 'Customer'}</span>.
                Your custom {currentModel.name} order has been queued. Confirmation and
                manufacturing scheduling details have been dispatched to{' '}
                <span className="font-mono font-bold text-orange-600">{formData.email || 'your email'}</span>.
              </p>
            </div>

            {/* Order Reference Bento Card */}
            <div className="p-4 bg-[#F8F9FB] border border-gray-200 rounded-2xl text-left text-xs space-y-3 font-sans shadow-2xs">
              <div className="flex justify-between items-center pb-2.5 border-b border-gray-200/80 flex-wrap gap-2">
                <div>
                  <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">
                    Order Reference
                  </span>
                  <span className="font-mono font-black text-sm text-gray-950">
                    {createdOrderId}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleCopyOrderId}
                  className="px-2.5 py-1.5 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-gray-700 text-xs font-bold transition-all flex items-center gap-1.5 shadow-2xs cursor-pointer active:scale-95"
                  title="Copy Order Reference ID"
                >
                  {copiedOrderId ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      <span className="text-emerald-700 font-bold">Copied!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-gray-500" />
                      <span>Copy ID</span>
                    </>
                  )}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                <div className="p-2.5 bg-white rounded-xl border border-gray-200/80">
                  <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">
                    Funding Pathway
                  </span>
                  <span className="font-bold text-orange-700 block mt-0.5 truncate">
                    {paymentOption === 'milestone' && `${paymentPlansCfg.plans.milestone.title} (${generatedMilestones.length} Tranches)`}
                    {paymentOption === 'full' && paymentPlansCfg.plans.full.title}
                    {paymentOption === 'bank_mortgage' && `${paymentPlansCfg.plans.bank_mortgage.shortLabel} (${selectedBankCfg?.name || mortgageBank})`}
                    {paymentOption === 'gov_scheme' && (selectedGovScheme?.title || paymentPlansCfg.plans.gov_scheme.title)}
                  </span>
                </div>

                <div className="p-2.5 bg-white rounded-xl border border-gray-200/80">
                  <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">
                    Estimated Ready
                  </span>
                  <span className="font-bold text-gray-900 block mt-0.5">
                    {currentModel.leadTime || '10-12 Weeks'}
                  </span>
                </div>
              </div>

              <div className="p-2.5 bg-white rounded-xl border border-gray-200/80 text-xs">
                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">
                  Delivery Destination Route
                </span>
                <span className="font-bold text-gray-900 truncate block mt-0.5">
                  {resolvedDistrict}, {subdivisionName} ({selectedCountry.flag} {selectedCountry.name})
                </span>
              </div>

              {/* Milestone Breakdown if Milestone Plan */}
              {paymentOption === 'milestone' && (
                <div className="p-3 rounded-xl bg-orange-50/50 border border-orange-200/80 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-black uppercase text-orange-900 tracking-wider">
                      Scheduled Milestone Tranches
                    </span>
                    <span className="text-[10px] text-orange-700 font-mono font-bold">
                      Pay as Built
                    </span>
                  </div>
                  <div className="space-y-1.5 text-[11px] font-mono">
                    {generatedMilestones.map((ms, idx) => (
                      <div key={ms.id} className="flex justify-between items-center bg-white p-2 rounded-lg border border-orange-100">
                        <span className="text-gray-700 font-sans font-medium truncate pr-2">
                          {idx + 1}. {ms.title.replace(/^\d+\.\s*/, '')}:
                        </span>
                        <span className={`font-bold shrink-0 tabular-nums ${idx === 0 ? 'text-emerald-700' : 'text-gray-900'}`}>
                          {formatCurrency(ms.amount, config.currency, { ratesMap: config.exchangeRates })}{' '}
                          {idx === 0 ? (
                            <span className="text-[9px] bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">Deposit Paid</span>
                          ) : (
                            <span className="text-[9px] text-gray-400 font-sans">{ms.timing}</span>
                          )}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Bank Mortgage Breakdown */}
              {paymentOption === 'bank_mortgage' && (
                <div className="p-3 rounded-xl bg-blue-50/70 border border-blue-200 text-left space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-black uppercase text-blue-950 tracking-wider flex items-center gap-1.5">
                      <Landmark className="w-3.5 h-3.5 text-blue-700" />
                      <span>Bank Mortgage Pre-Qualification</span>
                    </span>
                    <span className="text-[10px] text-blue-800 font-mono font-bold bg-white px-2 py-0.5 rounded border border-blue-200">
                      {selectedBankCfg?.name || mortgageBank}
                    </span>
                  </div>
                  <div className="space-y-1 text-[11px] text-gray-700">
                    <div className="flex justify-between bg-white p-2 rounded-lg border border-blue-100">
                      <span className="font-medium">Estimated Monthly Installment:</span>
                      <span className="font-mono font-bold text-blue-800 tabular-nums">~{formatCurrency(bankEstimatedMonthly, config.currency, { ratesMap: config.exchangeRates })}/mo</span>
                    </div>
                    <div className="flex justify-between bg-white p-2 rounded-lg border border-blue-100 text-[10.5px]">
                      <span>Tenure &amp; Down Payment:</span>
                      <span className="font-semibold text-gray-900 tabular-nums">{mortgageTenure} Years · {mortgageDownPaymentPct}% Down ({formatCurrency(bankDownPaymentAmount, config.currency, { ratesMap: config.exchangeRates })})</span>
                    </div>
                  </div>
                  <p className="text-[10px] text-gray-500 leading-snug">
                    A 10Apples mortgage coordinator will reach out within 24-48 hours to assemble your income verification documents and liaise directly with {selectedBankCfg?.name || mortgageBank}.
                  </p>
                </div>
              )}

              {/* Government Housing Scheme Breakdown */}
              {paymentOption === 'gov_scheme' && (
                <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200 text-left space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-black uppercase text-emerald-950 tracking-wider flex items-center gap-1.5">
                      <Award className="w-3.5 h-3.5 text-emerald-700" />
                      <span>National Housing Scheme (NHF) Intake</span>
                    </span>
                    <span className="text-[10px] text-emerald-800 font-bold bg-white px-2 py-0.5 rounded border border-emerald-200">
                      {govSchemeRatePct}% Subsidized
                    </span>
                  </div>
                  <div className="space-y-1 text-[11px] text-gray-700">
                    <div className="flex justify-between bg-white p-2 rounded-lg border border-emerald-100">
                      <span className="font-medium">Concessional Monthly Installment:</span>
                      <span className="font-mono font-bold text-emerald-800 tabular-nums">~{formatCurrency(govEstimatedMonthly, config.currency, { ratesMap: config.exchangeRates })}/mo</span>
                    </div>
                    {paymentPlansCfg.govScheme.showSavingsComparison && (
                      <div className="flex justify-between bg-white p-2 rounded-lg border border-emerald-100 text-[10.5px]">
                        <span>Concessional Benefit:</span>
                        <span className="font-semibold text-emerald-700 tabular-nums">Saves ~{formatCurrency(monthlySubsidySavings, config.currency, { ratesMap: config.exchangeRates })}/mo vs commercial rates</span>
                      </div>
                    )}
                  </div>
                  <p className="text-[10px] text-gray-500 leading-snug">
                    Your reservation has been registered for {selectedGovScheme?.title || 'the public sector / NHF subsidy window'}. Our housing liaison will verify your eligibility credentials.
                  </p>
                </div>
              )}

              <div className="flex justify-between items-center pt-2 border-t border-gray-200">
                <span className="text-xs font-bold text-gray-700">Total Turnkey Investment:</span>
                <span className="font-mono font-black text-orange-700 text-sm sm:text-base">
                  {formatCurrency(checkoutTotal, config.currency, { ratesMap: config.exchangeRates })}
                </span>
              </div>
            </div>

            {/* Action Buttons: Go to Dashboard or Return */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  navigate('/user-dashboard');
                }}
                className="w-full py-3 px-4 bg-orange-600 hover:bg-orange-700 text-white font-bold rounded-2xl text-xs transition-all shadow-xs hover:shadow-md cursor-pointer flex items-center justify-center gap-1.5"
              >
                <User className="w-3.5 h-3.5" />
                <span>Go to User Dashboard</span>
                <ExternalLink className="w-3 h-3 opacity-80" />
              </button>

              <button
                type="button"
                onClick={onClose}
                className="w-full py-3 px-4 bg-gray-100 hover:bg-gray-200 text-gray-800 font-bold rounded-2xl text-xs transition-colors cursor-pointer"
              >
                Return to Home Customizer
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

