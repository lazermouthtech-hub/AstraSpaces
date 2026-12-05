export type HomeModelId =
  | 'expandable-10ft'
  | 'expandable-20ft'
  | 'expandable-30ft'
  | 'expandable-40ft'
  | 'studio'
  | 'one-bedroom'
  | 'two-bedroom'
  | 'apple-cabin-ac01'
  | 'apple-cabin-ac02'
  | 'apple-cabin-ac03'
  | 'apple-cabin-ac04'
  | 'apple-cabin-ad03'
  | 'space-capsule-d2'
  | 'space-capsule-d5'
  | 'space-capsule-d7'
  | 'space-capsule-d8'
  | 'space-capsule-d9'
  | 'folding-z-type-20ft'
  | 'fast-assembly-20ft'
  | 'shipping-container-20ft'
  | 'shipping-container-40ft'
  | string;

export interface ModelSpecification {
  id: HomeModelId;
  name: string;
  series?: 'expandable' | 'apple-cabin' | 'space-capsule' | 'folding' | 'shipping-container';
  tagline: string;
  sqft: number;
  areaM2?: number;
  weightKg?: number;
  dimensions: {
    lengthFt: number;
    widthFt: number;
    heightFt: number;
    metricStr: string;
  };
  basePrice: number;
  leadTime: string;
  bedrooms: number;
  bathrooms: number;
  description: string;
  includedFeatures: string[];
  isAvailable?: boolean;
  isActive?: boolean;
  specsHighlights?: {
    frame?: string;
    walls?: string;
    flooring?: string;
    windows?: string;
    power?: string;
    loading?: string;
  };
  image?: string;
  gallery?: string[];
}

export type WallCladdingId =
  // --- Traditional Container Exterior Brand Wrap & Fluted Cladding Palettes ---
  | 'brand-10apples-lime'
  | 'fluted-antracite'
  | 'fluted-walnut'
  | 'fluted-oak'
  | 'fluted-pale-oak'
  // --- 12 Factory Catalog Exterior Finishes ---
  | 'wenge'
  | 'big-eye-wood'
  | 'ancient-wall-grey'
  | 'angel-white'
  | 'desert-yellow'
  | 'multi-color-brick'
  | 'grass-green'
  | 'pine-knot'
  | 'culture-stone'
  | 'golden-buff-brick'
  | 'classic-red-brick'
  | 'antique-blue-brick'
  // --- Additional Exterior Options ---
  | 'soviet-pine'
  | 'red-chicken-wing'
  | 'dark-grey'
  | 'fluoro-white'
  | 'white'
  | 'he-tian-jade'
  | 'digital-camo'
  | 'orange-yellow'
  | 'white-brick'
  | 'silver-gray'
  | 'dark-gray-stone'
  | 'beige'
  | 'spotted-marble'
  | 'fluoro-charcoal'
  | 'carved-metal-slate'
  | 'wpc-nordic-oak'
  | 'aviation-silver'
  | 'deep-forest-green'
  | 'peechit-navy'
  | 'corten-oxide'
  | 'cargo-navy'
  | 'industrial-olive'
  | string;

export type GlazingId =
  | 'casement-window'
  | 'sliding-window'
  | 'tophanging-window'
  | 'overhanging-window'
  | 'broken-bridge-sliding-door'
  | 'broken-bridge-double-door'
  | 'aluminum-alloy-double-door'
  | 'kfc-double-door'
  | 'broken-bridge-grille-door'
  | 'privacy-smart-glass'
  | 'low-e-clear'
  | 'low-e-bronze'
  | 'floor-ceiling-curtain'
  | string;

export type ContainerWindowSize =
  | 'none'
  | 'compact'
  | 'standard'
  | 'wide'
  | 'panoramic';

export interface ContainerWindowsConfig {
  frontLeft: ContainerWindowSize;
  frontCenter?: ContainerWindowSize;
  frontRight: ContainerWindowSize;
  backLeft: ContainerWindowSize;
  backCenter?: ContainerWindowSize;
  backRight: ContainerWindowSize;
  sideLeft: ContainerWindowSize;
  sideRight?: ContainerWindowSize;
}

export type InteriorDoorId =
  | 'room-solid-flush-oak'
  | 'room-modern-grooved-white'
  | 'room-matte-black-shaker'
  | 'room-walnut-vertical-slat'
  | 'room-steel-wood-armored'
  | 'room-glass-inlay-loft'
  | 'room-pocket-sliding-oak'
  | 'room-barn-sliding-black'
  | 'room-invisible-flush-wall'
  | 'room-solid-hardwood-teak'
  | string;

export type BathroomDoorId =
  | 'bath-wpc-waterproof-white'
  | 'bath-alu-frosted-glass'
  | 'bath-wpc-louver-vent'
  | 'bath-titanium-magnesium-alloy'
  | 'bath-recessed-morandi-grey'
  | 'bath-fluted-reeded-glass'
  | 'bath-pocket-sliding-wetroom'
  | 'bath-pdlc-smart-privacy'
  | string;

export type LightingPackageId =
  | 'standard-recessed'
  | 'halo-strip-ambient'
  | 'architectural-luxe-smart'
  | string;

export type ElectricalTierId =
  | 'standard-100a'
  | 'smart-iot-200a'
  | 'off-grid-hybrid'
  | string;

export type CurtainStyleId =
  | 'venetian-blind'
  | 'sheer-linen-curtain'
  | 'blackout-drapery'
  | 'dual-sheer-blackout'
  | 'roman-linen-shade';

export type VenetianBlindColorId =
  | 'natural-oak'
  | 'white'
  | 'walnut'
  | 'charcoal';

export type FlooringId =
  // 1. Wood Grain (4 designs)
  | 'wood-nordic-pale-oak'
  | 'wood-honey-oak'
  | 'wood-rich-teak'
  | 'wood-smoked-walnut'
  // 2. Stone Grain (4 designs)
  | 'stone-pearl-white'
  | 'stone-mist-grey'
  | 'stone-basalt-charcoal'
  | 'stone-midnight-granite'
  // 3. Marble Grain (4 designs)
  | 'marble-calacatta-white'
  | 'marble-carrara-silver'
  | 'marble-nero-marquina'
  | 'marble-golden-vein'
  // 4. Solid Color (4 designs)
  | 'solid-pure-white'
  | 'solid-warm-cream'
  | 'solid-light-grey'
  | 'solid-charcoal-anthracite'
  // 5. Cement Look (4 designs)
  | 'cement-chalk-white'
  | 'cement-urban-grey'
  | 'cement-cast-slate'
  | 'cement-dark-obsidian'
  // 6. Patterned (4 designs)
  | 'pattern-floral-encaustic'
  | 'pattern-botanical-rosette'
  | 'pattern-chevron-parquet'
  | 'pattern-geometric-trellis'
  // Legacy mappings for backwards compatibility
  | 'fabric-cream-linen'
  | 'fabric-oatmeal-tweed'
  | 'fabric-charcoal-boucle'
  | 'fabric-midnight-obsidian'
  | 'metal-silver-sand'
  | 'metal-brushed-steel'
  | 'metal-brushed-bronze'
  | 'metal-matte-obsidian'
  | 'stone-calacatta-white'
  | 'stone-grey-slate'
  | 'stone-golden-sahara'
  | 'mirror-silver-chrome'
  | 'mirror-polished-gold'
  | 'mirror-smoked-bronze'
  | 'mirror-piano-black'
  | 'ripple-silver-fluid'
  | 'ripple-titanium-grey'
  | 'ripple-amber-bronze'
  | 'ripple-midnight-black'
  | 'spc-nordic-oak'
  | 'spc-terrazzo-grey'
  | 'spc-american-walnut'
  | 'polished-marble-white'
  | 'deep-forest-green'
  | 'peechit-navy'
  | 'industrial-cement'
  | 'patterned-parquet'
  | string;

export type RoofOptionId =
  | 'standard-parapet'
  | 'pitched-roof'
  | 'rooftop-terrace-deck'
  | 'pitched-terrace-combo'
  | 'solar-array-3kw'
  | 'solar-deck-combo'
  | string;

export type CabinetryId =
  | 'matte-black'
  | 'gloss-white'
  | 'deep-forest-green'
  | 'peechit-navy'
  | string;

export type InteriorWallId =
  // 1. Wood Grain ("Natural texture, warm and timeless")
  | 'wood-nordic-pale-oak'
  | 'wood-honey-oak'
  | 'wood-rich-teak'
  | 'wood-smoked-walnut'
  // 2. Fabric ("Soft touch, elegant and cozy")
  | 'fabric-cream-linen'
  | 'fabric-oatmeal-tweed'
  | 'fabric-charcoal-boucle'
  | 'fabric-midnight-obsidian'
  // 3. Metal ("Sleek and modern, stylish and luxurious")
  | 'metal-silver-sand'
  | 'metal-brushed-steel'
  | 'metal-brushed-bronze'
  | 'metal-matte-obsidian'
  // 4. Marble/Rock ("Natural stone look, bold and impressive")
  | 'stone-calacatta-white'
  | 'stone-grey-slate'
  | 'stone-nero-marquina'
  | 'stone-golden-sahara'
  // 5. Mirror ("Reflective beauty, expand the space")
  | 'mirror-silver-chrome'
  | 'mirror-polished-gold'
  | 'mirror-smoked-bronze'
  | 'mirror-piano-black'
  // 6. Water Ripple ("Unique ripple effect, artistic and dynamic")
  | 'ripple-silver-fluid'
  | 'ripple-titanium-grey'
  | 'ripple-amber-bronze'
  | 'ripple-midnight-black'
  // Factory Standard & Legacy
  | 'bamboo-charcoal-offwhite'
  | 'graphene-insulation-board'
  | 'nordic-oak-slat'
  | 'smoked-walnut-slat'
  | 'calacatta-marble-uv'
  | 'ivory-acoustic-linen'
  | 'industrial-slate-concrete'
  | 'muted-sage-fiber'
  | string;

export type FloorPlanId =
  | '10ft-1bed' // 1 bedroom / 1 restroom (optional) / 1 living room (10FT Exclusive Fixed Floor Plan)
  | '2-bed-1-bath' // 2 bedrooms / 1 restroom / 1 living room (Executive Standard)
  | '3-bed-split-1-bath' // 3 bedrooms / 1 restroom / 1 living room (Dual Wing Split)
  | '3-bed-kitchen-lounge' // 3 bedrooms / 1 restroom / 1 living room (Kitchen Lounge Suite)
  | '1-bed-grand-dining' // 1 bedrooms / 1 restroom / 1 living room (Grand Dining & Great Room)
  | '1-bed-studio-suite' // 1 bedrooms / 1 restroom / 1 living room (Chef Kitchen & Workstation)
  | '4-bed-quad-suite' // 4 bedrooms / 1 restroom (Quad Private Suites)
  | 'container-base-shell' // Base Option ($0): Traditional empty insulated ISO shipping container shell
  | 'container-1bed-studio' // 1 bedroom / 1 bath / galley kitchenette container layout
  | 'container-1bed-lounge' // 1 bedroom / 1 bath / full living lounge container layout
  | 'container-2bed-split' // 2 bedrooms / 1 bath split suite container layout
  | string;

export interface FloorPlanOption {
  id: FloorPlanId;
  name: string;
  tagline: string;
  bedrooms: number;
  bathrooms: number;
  livingRooms: number;
  description: string;
  price: number;
  badge: string;
  recommendedFor: string;
  features: string[];
  isAvailable?: boolean;
  isActive?: boolean;
  availableModels?: string[];
  priceByModel?: Record<string, number>;
  unitSpecs?: Record<string, { sizeLabel?: string; specDetail?: string; description?: string }>;
}

export interface CustomizationState {
  modelId: HomeModelId;
  wallCladding: WallCladdingId; // Outdoor / Exterior Wall Cladding
  interiorWall?: InteriorWallId; // Indoor / Interior Wall Panels
  floorPlan?: FloorPlanId; // Double Wing Expandable Exclusive Floor Plan Layout
  glazing: GlazingId;
  windowStyle?: GlazingId;
  interiorDoor?: InteriorDoorId;
  bathroomDoor?: BathroomDoorId;
  lightingPackage: LightingPackageId;
  electricalTier: ElectricalTierId;
  flooring: FlooringId;
  roofOption: RoofOptionId;
  cabinetry: CabinetryId;
  // Core Modular Add-ons
  hasKitchenetteModule: boolean;
  hasLuxuryBathPod: boolean;
  hasLuxuryBedSuite: boolean;
  hasHvacMiniSplit: boolean;
  hasAirConditionerUnit?: boolean;
  hasSolarBattery3kw?: boolean;
  hasSolarBattery6kw?: boolean;
  hasSolarBattery10kw?: boolean;
  hasExteriorPergolaDeck: boolean;
  hasPatioDeck?: boolean;
  hasBioDigester: boolean;
  hasSmartDoorLock: boolean;
  hasElectricBlinds: boolean;
  hasSatelliteInternet?: boolean;
  // Wanhai Smart Living & Home Furnishings
  hasSmartControlPanel?: boolean;
  hasSoundSystem?: boolean;
  hasBreakfastBar?: boolean;
  hasFreshAirSystem?: boolean;
  hasUnderfloorHeating?: boolean;
  hasSkylight?: boolean;
  hasProjectionScreen?: boolean;
  hasLivingSofa?: boolean;
  hasRelaxationChair?: boolean;
  hasCurtains?: boolean;
  curtainStyle?: CurtainStyleId;
  venetianBlindColor?: VenetianBlindColorId;
  hasWardrobe?: boolean;
  hasTvConsole?: boolean;
  isFoldedTransportMode?: boolean;
  bedroomLayout?: 'base-shell' | '1-bedroom' | '2-bedroom' | '3-bedroom' | '4-bedroom';
  duplexLevelView?: 'both' | 'ground' | 'upper';
  containerWindows?: ContainerWindowsConfig;
  [key: string]: any;
}

export interface CustomizationOptionItem<T extends string> {
  id: T;
  name: string;
  description: string;
  price: number;
  category: string;
  color?: string;
  image?: string;
  badge?: string;
  specDetail?: string;
  priceByModel?: Record<string, number>;
  unitSpecs?: Record<string, { sizeLabel?: string; specDetail?: string; description?: string }>;
}

export interface AddonOptionItem {
  id: keyof Pick<
    CustomizationState,
    | 'hasKitchenetteModule'
    | 'hasLuxuryBathPod'
    | 'hasLuxuryBedSuite'
    | 'hasHvacMiniSplit'
    | 'hasAirConditionerUnit'
    | 'hasSolarBattery3kw'
    | 'hasSolarBattery6kw'
    | 'hasSolarBattery10kw'
    | 'hasExteriorPergolaDeck'
    | 'hasPatioDeck'
    | 'hasBioDigester'
    | 'hasSmartDoorLock'
    | 'hasElectricBlinds'
    | 'hasSatelliteInternet'
    | 'hasSmartControlPanel'
    | 'hasSoundSystem'
    | 'hasBreakfastBar'
    | 'hasFreshAirSystem'
    | 'hasUnderfloorHeating'
    | 'hasSkylight'
    | 'hasProjectionScreen'
    | 'hasLivingSofa'
    | 'hasRelaxationChair'
    | 'hasCurtains'
    | 'hasWardrobe'
    | 'hasTvConsole'
  > | string;
  name: string;
  description: string;
  price: number;
  category: string;
  includedInDefault?: boolean;
  specDetail: string;
  priceByModel?: Record<string, number>;
  unitSpecs?: Record<string, { sizeLabel?: string; specDetail?: string; description?: string }>;
  isAvailable?: boolean;
  isActive?: boolean;
}

export type ViewPerspective =
  | 'front-3-4'
  | 'rear-3-4'
  | 'side-elevation'
  | 'top-down-floorplan'
  | 'floor-inspection'
  | 'interior-walkthrough'
  | 'sectional-cutaway'
  | 'exterior-iso'
  | 'front-elevation'
  | 'bedroom-suite'
  | 'living-lounge'
  | 'back-patio'
  | 'rooftop-terrace'
  | 'rooftop-observatory';
export type LightingMode = 'daylight' | 'golden-hour' | 'night-ambient';

export type OrderStatus =
  | 'pending_review'
  | 'deposit_received'
  | 'site_assessment'
  | 'in_production'
  | 'quality_check'
  | 'ready_for_dispatch'
  | 'delivered'
  | 'cancelled';

export interface CustomerDetails {
  fullName: string;
  email: string;
  phone: string;
  deliveryAddress?: string;
  zipCode: string;
  landStatus: string;
  notes?: string;
  country?: string;
  stateOrRegion?: string;
  districtOrCounty?: string;
}

export interface OrderItemCustomization {
  modelId: HomeModelId;
  modelName: string;
  wallCladdingName: string;
  wallCladdingColor?: string;
  glazingName: string;
  windowName?: string;
  interiorDoorName?: string;
  bathroomDoorName?: string;
  lightingName: string;
  electricalName: string;
  flooringName: string;
  roofName: string;
  cabinetryName: string;
  addonsList: string[];
  rawState?: CustomizationState;
}

export type PaymentOptionType = 'full' | 'milestone' | 'bank_mortgage' | 'gov_scheme';

export interface OrderFinancingDetails {
  fundingType: PaymentOptionType;
  providerName?: string;
  schemeName?: string;
  tenureYears?: number;
  downPaymentPercent?: number;
  downPaymentAmount?: number;
  financedAmount?: number;
  estimatedMonthlyPayment?: number;
  applicantType?: 'salaried' | 'self_employed' | 'diaspora' | 'civil_servant' | string;
  preApprovalRequested?: boolean;
  notes?: string;
}

export interface PaymentMilestoneItem {
  id: string;
  stageNumber: number;
  stageKey: 'house_manufacturing' | 'international_freight' | 'clearing_transport' | 'installation' | string;
  title: string;
  timing: string;
  triggerEvent: string;
  amount: number;
  paidAmount?: number;
  description: string;
  isHouseSeparate?: boolean;
  dueWindowDays?: number;
  escrowProtected?: boolean;
  colorTheme?: 'orange' | 'blue' | 'amber' | 'emerald' | 'slate';
  status: 'paid' | 'partial' | 'due_now' | 'upcoming';
}

export interface OrderPaymentTransaction {
  id: string;
  orderId: string;
  amountUsd: number;
  currencyAtPayment: string;
  channel: string;
  reference: string;
  milestoneId?: string;
  milestoneTitle?: string;
  note?: string;
  status: 'confirmed';
  recordedAt: string;
  recordedBy: string;
}

export type LogisticsFeeCategory =
  | 'international_freight'
  | 'local_logistics'
  | 'customs'
  | 'insurance'
  | 'site_prep'
  | 'permits'
  | 'tax'
  | 'other';

export interface LogisticsLineItem {
  id: string;
  name: string;
  category: LogisticsFeeCategory;
  pricingType: 'fixed' | 'percent';
  amount: number; // USD when pricingType === 'fixed', percentage (e.g. 2.5) when pricingType === 'percent'
  enabled: boolean;
  description?: string;
}

export interface LogisticsConfig {
  freightCost: number;
  sitePrepCost: number;
  taxRate: number;
  lineItems?: LogisticsLineItem[];
}

export interface OrderLogisticsItemSnapshot {
  id: string;
  name: string;
  category: LogisticsFeeCategory;
  pricingType: 'fixed' | 'percent';
  rateOrUsdAmount: number;
  calculatedUsdAmount: number;
}

export interface OrderPricing {
  basePrice: number;
  optionsTotal: number;
  freightCost: number;
  sitePrepCost: number;
  clearingTransportCost?: number;
  installationCost?: number;
  taxAmount: number;
  totalPrice: number;
  depositDue: number;
  depositPaid: boolean;
  amountPaidUsd?: number;
  paymentHistory?: OrderPaymentTransaction[];
  currency: string;
  paymentOption?: PaymentOptionType;
  paymentMilestones?: PaymentMilestoneItem[];
  financingDetails?: OrderFinancingDetails;
  logisticsItems?: OrderLogisticsItemSnapshot[];
}

export interface OrderInternalNote {
  id: string;
  author: string;
  text: string;
  createdAt: string;
}

export interface ProductionMilestone {
  id: string;
  stageKey: string;
  title: string;
  description: string;
  completed: boolean;
  current: boolean;
  date?: string;
  updatedBy?: string;
  notes?: string;
}

export interface ProgressLogEntry {
  id: string;
  timestamp: string;
  stageTitle: string;
  percent: number;
  author: string;
  message: string;
  category?: 'milestone_completed' | 'inspection_passed' | 'engineering_update' | 'dispatch_ready' | 'general';
}

export interface ProductionProgressInfo {
  progressPercent: number; // 0 to 100%
  currentStage: string;
  estimatedCompletionDate: string;
  factoryFacility?: string;
  lastUpdated: string;
  milestones: ProductionMilestone[];
  adminPublicNotes?: string;
  progressLogs?: ProgressLogEntry[];
}

export interface SpecialRequestDetails {
  requestedSeries: string;
  requestedModelName: string;
  desiredDimensions?: string;
  bedrooms?: string;
  bathrooms?: string;
  intendedUse?: string;
  estimatedBudget?: string;
  deliveryLocation?: string;
  customRequirements?: string;
  preferredContactMethod?: 'phone' | 'email' | 'whatsapp';
}

export interface CustomerOrder {
  id: string;
  createdAt: string;
  updatedAt: string;
  status: OrderStatus;
  customer: CustomerDetails;
  customization: OrderItemCustomization;
  pricing: OrderPricing;
  paymentOption?: PaymentOptionType;
  paymentMilestones?: PaymentMilestoneItem[];
  financingDetails?: OrderFinancingDetails;
  estimatedDeliveryDate: string;
  internalNotes: OrderInternalNote[];
  progress?: ProductionProgressInfo;
  isSpecialRequest?: boolean;
  specialRequestDetails?: SpecialRequestDetails;
}

export interface UserSavedProject {
  id: string;
  name: string;
  modelId: HomeModelId;
  modelName: string;
  totalPrice: number;
  currency: string;
  savedAt: string;
  state: CustomizationState;
  orderId?: string;
  progress?: ProductionProgressInfo;
}

export interface UserAccount {
  id: string;
  fullName: string;
  email: string;
  phone?: string;
  password?: string;
  role?: PlatformRole;
  status?: PlatformAccountStatus;
  createdAt: string;
  savedProjects: UserSavedProject[];
}

export type MilestoneStageAllocationMode =
  | 'house_total'
  | 'freight_stage'
  | 'clearing_stage'
  | 'installation_stage'
  | 'percent_of_turnkey'
  | 'percent_of_house'
  | 'fixed_usd';

export interface PaymentPlanMethodConfig {
  id: PaymentOptionType;
  isEnabled: boolean;
  showInCostBuildup: boolean;
  title: string;
  shortLabel: string;
  badgeText: string;
  description: string;
  summarySubtitle: string;
  ctaButtonLabel: string;
  displayOrder: number;
  minOrderUsd: number;
  recommended?: boolean;
}

export interface MilestoneStageTemplate {
  id: string;
  stageNumber: number;
  stageKey: 'house_manufacturing' | 'international_freight' | 'clearing_transport' | 'installation' | string;
  title: string;
  shortLabel: string;
  timing: string;
  triggerEvent: string;
  description: string;
  allocationMode: MilestoneStageAllocationMode;
  allocationValue: number;
  dueWindowDays: number;
  escrowProtected: boolean;
  isHouseSeparate: boolean;
  enabled: boolean;
  colorTheme: 'orange' | 'blue' | 'amber' | 'emerald' | 'slate';
}

export interface FullPaymentPlanSettings {
  discountPercent: number;
  discountLabel: string;
  processingFeeUsd: number;
  priorityProductionDaysSaved: number;
  badgeLabel: string;
  invoiceTermsNote: string;
  includedBenefits: string[];
}

export interface PartnerBankConfig {
  id: string;
  name: string;
  tagline: string;
  description: string;
  enabled: boolean;
  ghsAnnualRate: number;
  usdAnnualRate: number;
  minTenureYears: number;
  maxTenureYears: number;
  minDownPaymentPct: number;
  allowedEmploymentTypes: string[];
  forwardingEmail?: string;
  processingTimeLabel?: string;
  badgeText?: string;
}

export interface EmploymentProfileOption {
  id: string;
  label: string;
  enabled: boolean;
}

export interface BankMortgageProgramConfig {
  financingNotice: string;
  costBuildupSummary: string;
  costBuildupBadge: string;
  defaultGhsAnnualRate: number;
  defaultUsdAnnualRate: number;
  tenurePresets: number[];
  downPaymentPresets: number[];
  defaultTenureYears: number;
  defaultDownPaymentPct: number;
  allowPreApprovalForwarding: boolean;
  defaultPreApprovalChecked: boolean;
  partnerBanks: PartnerBankConfig[];
  employmentProfiles: EmploymentProfileOption[];
  preQualificationRequirements: string[];
}

export interface GovHousingSchemeConfig {
  id: string;
  title: string;
  sponsor: string;
  rateLabel: string;
  description: string;
  badge: string;
  eligibility: string;
  ghsAnnualRate: number;
  usdAnnualRate: number;
  downPaymentPct: number;
  tenureYears: number;
  enabled: boolean;
}

export interface GovSchemeProgramConfig {
  financingNotice: string;
  defaultGhsAnnualRate: number;
  defaultUsdAnnualRate: number;
  defaultDownPaymentPct: number;
  defaultTenureYears: number;
  showSavingsComparison: boolean;
  applicantIdLabel: string;
  applicantIdPlaceholder: string;
  applicantIdRequired: boolean;
  allowSubsidyScreening: boolean;
  defaultSubsidyScreeningChecked: boolean;
  schemes: GovHousingSchemeConfig[];
}

export interface PaymentChannelOption {
  id: string;
  label: string;
  details: string;
  enabled: boolean;
}

export interface DepositAndEscrowPolicy {
  isRefundable: boolean;
  refundPolicyBadge: string;
  refundPolicyNotice: string;
  slotHoldDays: number;
  creditDepositToStageOne: boolean;
  acceptedChannels: PaymentChannelOption[];
}

export interface PaymentPlansConfig {
  defaultPlanId: PaymentOptionType;
  plans: Record<PaymentOptionType, PaymentPlanMethodConfig>;
  depositPolicy: DepositAndEscrowPolicy;
  milestoneStages: MilestoneStageTemplate[];
  fullPayment: FullPaymentPlanSettings;
  bankMortgage: BankMortgageProgramConfig;
  govScheme: GovSchemeProgramConfig;
}

export type PlatformRole =
  | 'customer'
  | 'sales_advisor'
  | 'operations_manager'
  | 'admin'
  | 'super_admin';

export type PlatformAccountStatus = 'active' | 'invited' | 'suspended';

export type PlatformAuthMethod = 'google' | 'passkey' | 'hybrid';

export interface AdminPermissions {
  manageOrders: boolean;
  manageCatalog: boolean;
  managePricing: boolean;
  manageUsers: boolean;
  manageBranding: boolean;
}

export interface PlatformUserRecord {
  id: string;
  uid?: string;
  fullName: string;
  email: string;
  phone?: string;
  role: PlatformRole;
  status: PlatformAccountStatus;
  department?: string;
  jobTitle?: string;
  authMethod: PlatformAuthMethod;
  portalPasskey?: string;
  permissions: AdminPermissions;
  notes?: string;
  isProtectedOwner?: boolean;
  createdBy?: string;
  lastLoginAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AdminSessionInfo {
  id: string;
  uid?: string;
  fullName: string;
  email: string;
  role: PlatformRole;
  permissions: AdminPermissions;
  authType: 'master_key' | 'passkey' | 'google';
  signedInAt: string;
}

export interface AdminAuditLogEntry {
  id: string;
  actorEmail: string;
  actorName?: string;
  action:
    | 'user_added'
    | 'user_updated'
    | 'role_changed'
    | 'status_changed'
    | 'passkey_reset'
    | 'user_removed'
    | 'master_key_updated';
  targetEmail: string;
  targetName?: string;
  summary: string;
  timestamp: string;
}

export type ContactInquiryStatus = 'new' | 'in_review' | 'contacted' | 'resolved';

export interface ContactInquiry {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  topic: string;
  message: string;
  interestedModelId?: string;
  interestedModelName?: string;
  location?: string;
  source?: string;
  submitterUid?: string;
  status: ContactInquiryStatus;
  adminNotes?: string;
  createdAt: string;
  updatedAt: string;
  syncedToCloud?: boolean;
}
