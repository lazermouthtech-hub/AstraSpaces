import {
  WallCladdingId,
  InteriorWallId,
  GlazingId,
  InteriorDoorId,
  BathroomDoorId,
  LightingPackageId,
  ElectricalTierId,
  FlooringId,
  RoofOptionId,
  CabinetryId,
  FloorPlanId,
  FloorPlanOption,
  CustomizationOptionItem,
  AddonOptionItem,
  ContainerWindowSize,
  ContainerWindowsConfig,
  CustomizationState,
  CurtainStyleId,
  VenetianBlindColorId,
} from '../types';

export interface CurtainStyleOptionItem {
  id: CurtainStyleId;
  name: string;
  shortLabel: string;
  subtitle: string;
  description: string;
  specDetail: string;
  swatchPrimary: string;
  swatchAccent: string;
}

export interface VenetianBlindColorOption {
  id: VenetianBlindColorId;
  name: string;
  swatch: string;
  railSwatch: string;
  borderSwatch: string;
}

export const VENETIAN_BLIND_COLORS: VenetianBlindColorOption[] = [
  {
    id: 'natural-oak',
    name: 'Natural Oak',
    swatch: '#d7b68d',
    railSwatch: '#735032',
    borderSwatch: '#a8845c',
  },
  {
    id: 'white',
    name: 'White',
    swatch: '#ffffff',
    railSwatch: '#f8fafc',
    borderSwatch: '#cbd5e1',
  },
  {
    id: 'walnut',
    name: 'Walnut',
    swatch: '#6f4a2e',
    railSwatch: '#452b18',
    borderSwatch: '#452b18',
  },
  {
    id: 'charcoal',
    name: 'Charcoal',
    swatch: '#27272a',
    railSwatch: '#18181b',
    borderSwatch: '#09090b',
  },
];

export const CURTAIN_STYLE_OPTIONS: CurtainStyleOptionItem[] = [
  {
    id: 'sheer-linen-curtain',
    name: 'Sheer Linen Curtains',
    shortLabel: 'Sheer Linen',
    subtitle: 'Daylight Filtering · Ripple-Fold Drapery',
    description:
      'Translucent ivory woven Belgian linen panels suspended on a matte-black architectural track rod for soft natural daylight diffusion.',
    specDetail: 'Ripple-fold translucent linen weave, matte-black aluminum rod & rings',
    swatchPrimary: '#f6f2ea',
    swatchAccent: '#1e293b',
  },
  {
    id: 'venetian-blind',
    name: 'Venetian Blind',
    shortLabel: 'Venetian Blind',
    subtitle: 'Tilting Horizontal Slats · Timber & Matte Trim',
    description:
      'Classic architectural Venetian blinds featuring precision-tilted horizontal honey-oak slats, braided ladder cords, tilt wand, and headrail.',
    specDetail: '25mm horizontal tilting slats, woven ladder cords & recessed headrail',
    swatchPrimary: '#d7b68d',
    swatchAccent: '#5c4028',
  },
  {
    id: 'blackout-drapery',
    name: 'Blackout Thermal Curtains',
    shortLabel: 'Blackout',
    subtitle: 'Triple-Weave Privacy · Room Darkening',
    description:
      'Heavyweight triple-weave charcoal slate blackout drapery panels tailored with deep architectural pleats and thermal backing.',
    specDetail: 'Triple-weave acoustic & thermal blackout fabric on heavy-duty track',
    swatchPrimary: '#334155',
    swatchAccent: '#0f172a',
  },
  {
    id: 'dual-sheer-blackout',
    name: 'Dual-Track Sheer + Blackout',
    shortLabel: 'Dual Layer',
    subtitle: 'Hotel Double-Track · Day Sheer + Night Drape',
    description:
      'Boutique hotel dual-track drapery system combining full-width daytime sheer panels with flanking heavy blackout outer curtains.',
    specDetail: 'Dual parallel tracks: inner sheer chiffon + outer blackout oatmeal drape',
    swatchPrimary: '#e8e2d6',
    swatchAccent: '#57534e',
  },
  {
    id: 'roman-linen-shade',
    name: 'Roman Fold Linen Shades',
    shortLabel: 'Roman Shade',
    subtitle: 'Tailored Horizontal Fabric Folds',
    description:
      'Crisp cascading horizontal linen folds tucked neatly within each window reveal with concealed cassette top rail and weighted bottom bar.',
    specDetail: 'Tailored textured linen cascade pleats with weighted oak hem bar',
    swatchPrimary: '#ece6da',
    swatchAccent: '#78716c',
  },
];

// =========================================================================
// 1. EXTERIOR WALL CLADDING & FINISH PANELS (Page 21-23, 58)
// =========================================================================
export const WALL_CLADDING_OPTIONS: CustomizationOptionItem<WallCladdingId>[] = [
  // --- Signature Full-Perimeter Container Brand Wrap ---
  {
    id: 'brand-10apples-lime',
    name: '10apples Signature Lime Wrap',
    description:
      'Full exterior electric chartreuse-lime wrap (#7fff00) with crisp 10apples branding wrapped around all corrugated container walls and doors.',
    price: 0,
    category: 'Container Wrap',
    color: '#7fff00',
    badge: 'Signature Wrap',
    specDetail: '3M cast UV-protected vinyl & elastomeric finish over 1.6mm corrugated Corten steel',
    image: '/assets/aistudio/branding_96a37264.png',
  },

  // --- Traditional Container Exterior Fluted Cladding Palettes (First Selection) ---
  {
    id: 'fluted-antracite',
    name: 'Antracite Fluted Cladding',
    description:
      'Deep matte charcoal-anthracite vertical fluted cladding over insulated ISO steel, delivering bold architectural shadow lines.',
    price: 0,
    category: 'Container Fluted',
    color: '#252321',
    badge: 'Fluted Cladding',
    specDetail: 'Co-extruded UV-resistant charcoal WPC fluted slat panels over 1.6mm Corten steel',
  },
  {
    id: 'fluted-walnut',
    name: 'Walnut Fluted Cladding',
    description:
      'Warm golden walnut vertical fluted timber cladding with refined woodgrain character and crisp shadow reveals.',
    price: 0,
    category: 'Container Fluted',
    color: '#9b7653',
    badge: 'Fluted Cladding',
    specDetail: 'Architectural golden walnut WPC fluted exterior battens with weather-sealed backing',
  },
  {
    id: 'fluted-oak',
    name: 'Oak Fluted Cladding',
    description:
      'Rich deep umber oak vertical fluted exterior panels combining warm natural timber grain with industrial steel durability.',
    price: 0,
    category: 'Container Fluted',
    color: '#6d523e',
    badge: 'Fluted Cladding',
    specDetail: 'Deep roasted oak composite fluted slat cladding with concealed aluminum clips',
  },
  {
    id: 'fluted-pale-oak',
    name: 'Pale Oak Fluted Cladding',
    description:
      'Light Nordic creamy-sand pale oak vertical fluted cladding for a bright, minimalist coastal or forest container facade.',
    price: 0,
    category: 'Container Fluted',
    color: '#d6c4ae',
    badge: 'Fluted Cladding',
    specDetail: 'Light sand-oak UV-stabilized vertical fluted exterior cladding panels',
  },

  // --- Traditional ISO Shipping Container Steel Finishes ---
  {
    id: 'corten-oxide',
    name: 'Corten Oxide Rust',
    description:
      'Authentic weathering SPA-H Corten container steel finish with warm terracotta-oxide patina and industrial matte seal.',
    price: 0,
    category: 'Container Steel',
    color: '#8f3822',
    badge: 'Base Container',
    specDetail: '1.6mm corrugated SPA-H Corten steel with anti-corrosive clear oxide barrier',
  },
  {
    id: 'cargo-navy',
    name: 'Marine Cargo Navy',
    description:
      'Classic deep maritime ocean-freight navy marine polyurethane coat over deeply corrugated Corten steel walls.',
    price: 0,
    category: 'Container Steel',
    color: '#1e3a5f',
    badge: 'Traditional Marine',
    specDetail: 'Marine-grade epoxy primer + RAL 5003 high-build maritime enamel topcoat',
  },
  {
    id: 'industrial-olive',
    name: 'Expedition Olive Drab',
    description:
      'Tactical matte olive steel container coating engineered for desert, forest, and off-grid expeditions.',
    price: 0,
    category: 'Container Steel',
    color: '#3f4d36',
    badge: 'Expedition Steel',
    specDetail: 'Low-sheen UV-stabilized industrial alkyd enamel over corrugated steel',
  },

  // --- 12 Factory Catalog Expandable House Exterior Designs (From Official Spec Sheet) ---
  {
    id: 'wenge',
    name: 'Wenge',
    description:
      'Deep architectural wenge timber pattern with fine dark grain figures. Creates an upscale resort homestay and luxury cabin character.',
    price: 1450,
    category: 'Factory 12 Catalog',
    color: '#5c2c16',
    badge: 'Wenge Wood',
    specDetail: 'Weatherproof thermoset woodgrain coating, Class B1 fire rated, 0.45mm steel',
  },
  {
    id: 'big-eye-wood',
    name: 'Big Eye Wood',
    description:
      'Warm natural honey-pine timber grain featuring distinctive organic knot burl rings for a cozy alpine chalet and lodge aesthetic.',
    price: 1350,
    category: 'Factory 12 Catalog',
    color: '#c68a4c',
    badge: 'Natural Timber',
    specDetail: 'UV-printed high-definition timber texture over anti-corrosion galvanized base',
  },
  {
    id: 'ancient-wall-grey',
    name: 'Ancient Wall Grey',
    description:
      'Aged historical slate-grey carved horizontal masonry seams. Combines heritage architectural charm with high-density thermal break insulation.',
    price: 1200,
    category: 'Factory 12 Catalog',
    color: '#787d82',
    badge: 'Carved Slate',
    specDetail: 'Embossed textured relief with integrated thermal barrier, matte anti-scratch coat',
  },
  {
    id: 'angel-white',
    name: 'Angel White',
    description:
      'Pure sculpted architectural white carved panel with clean horizontal masonry reliefs for sleek, high-end modern facades.',
    price: 0,
    category: 'Factory 12 Catalog',
    color: '#f8fafc',
    badge: 'Standard / Included',
    specDetail: 'Fluorocarbon PVDF spray coat with self-cleaning anti-dirt technology, 75mm core',
  },
  {
    id: 'desert-yellow',
    name: 'Desert Yellow',
    description:
      'Warm textured sandstone brick relief mimicking desert canyon architecture with superior UV and thermal reflection.',
    price: 1100,
    category: 'Factory 12 Catalog',
    color: '#d9a74a',
    badge: 'Warm Sandstone',
    specDetail: 'Al-Zn alloy coated steel sheet with polyurethane foam insulation',
  },
  {
    id: 'multi-color-brick',
    name: 'Multi-Color Brick',
    description:
      'Artisan multi-colored brick facade featuring staggered ceramic tones of mauve, terracotta, and warm stone with crisp recessed mortar joints.',
    price: 1650,
    category: 'Factory 12 Catalog',
    color: '#9a6277',
    badge: 'Multi-Tone Brick',
    specDetail: 'Multi-color roller printing with textured ceramic brick stamp relief',
  },
  {
    id: 'grass-green',
    name: 'Grass Green',
    description:
      'Vibrant nature-inspired grass green horizontal siding with anti-corrosion fluorocarbon coating that harmonizes into forests and meadows.',
    price: 1150,
    category: 'Factory 12 Catalog',
    color: '#58933b',
    badge: 'Biophilic Eco',
    specDetail: 'High-chroma polyester baking varnish with UV stabilizer and anti-fade warranty',
  },
  {
    id: 'pine-knot',
    name: 'Pine Knot',
    description:
      'Warm cedar and redwood tone woodgrain with scattered natural pine knots and textured relief, evoking Scandinavian woodland cabins.',
    price: 1400,
    category: 'Factory 12 Catalog',
    color: '#93452c',
    badge: 'Rustic Timber',
    specDetail: 'Embossed woodgrain with organic knot figures over galvanized steel backing',
  },
  {
    id: 'culture-stone',
    name: 'Culture Stone',
    description:
      'High-relief natural stacked fieldstone and rubble rock texture carved into insulated panels for an authentic mountain villa appearance.',
    price: 1850,
    category: 'Factory 12 Catalog',
    color: '#695c52',
    badge: 'Stacked Stone',
    specDetail: '3D deep-embossed stone relief pattern with polyurethane thermal core',
  },
  {
    id: 'golden-buff-brick',
    name: 'Golden Buff Brick',
    description:
      'Sunlit golden buff brick bond pattern creating a welcoming suburban residence and modern country estate aesthetic.',
    price: 1250,
    category: 'Factory 12 Catalog',
    color: '#cb9652',
    badge: 'Golden Masonry',
    specDetail: 'Embossed textured brick bond with weather-resistant fluorocarbon finish',
  },
  {
    id: 'classic-red-brick',
    name: 'Classic Red Brick',
    description:
      'Timeless heritage terracotta red brick pattern with authentic mortar joints, delivering classic architectural charm.',
    price: 1300,
    category: 'Factory 12 Catalog',
    color: '#8c3e34',
    badge: 'Heritage Brick',
    specDetail: 'Traditional kiln red brick reproduction on insulated metal sheet',
  },
  {
    id: 'antique-blue-brick',
    name: 'Antique Blue Brick',
    description:
      'Traditional Chinese courtyard blue-grey brick pattern with realistic recessed mortar joints and subtle vintage stone weathering.',
    price: 1500,
    category: 'Factory 12 Catalog',
    color: '#4e5d6c',
    badge: 'Courtyard Brick',
    specDetail: 'Multi-layer pigment dispersion reproducing authentic historic cyan masonry',
  },

  // --- Extended Color Steel Plate Finishes ---
  {
    id: 'fluoro-white',
    name: 'Crisp White Plate',
    description:
      'Signature crisp modern white finish. Weather-resistant color steel plate over 75mm high-density thermal break insulation core.',
    price: 0,
    category: 'Color Steel Plate',
    color: '#f8fafc',
    badge: 'Standard',
    specDetail: '0.45mm color steel sheet with 75mm bamboo-wood-fiber / EPS core',
  },
  {
    id: 'dark-grey',
    name: 'Dark Grey',
    description:
      'Understated contemporary charcoal grey with anti-scratch thermoset coating. Clean architectural look for private retreats.',
    price: 950,
    category: 'Color Steel Plate',
    color: '#2b303a',
    badge: 'Modern',
    specDetail: 'Matte PVDF powder coat, RAL 7016, 20-year colorfast warranty',
  },
  {
    id: 'soviet-pine',
    name: 'Soviet Pine',
    description:
      'Warm natural Siberian pine vertical woodgrain reproduction on galvanized color steel. Delivers organic timber aesthetics with zero maintenance.',
    price: 1200,
    category: 'Color Steel Plate',
    color: '#c88a4a',
    badge: 'Woodgrain',
    specDetail: 'UV-printed realistic woodgrain over anti-corrosion galvanized base',
  },
  {
    id: 'red-chicken-wing',
    name: 'Red Chicken Wing Wood',
    description:
      'Deep reddish-brown fine timber pattern with prominent grain figures, offering an upscale resort homestay character.',
    price: 1450,
    category: 'Color Steel Plate',
    color: '#7b2e20',
    badge: 'Luxury Wood',
    specDetail: 'Weatherproof thermoset woodgrain coating, Class B1 fire rated',
  },
  {
    id: 'he-tian-jade',
    name: 'He Tian Jade',
    description:
      'Subtle crystalline jade green marble pattern reflecting light softly. Inspired by traditional Chinese jade luxury.',
    price: 1800,
    category: 'Color Steel Plate',
    color: '#c2d7d5',
    badge: 'Mineral Stone',
    specDetail: 'High-definition mineral ink transfer with protective anti-graffiti layer',
  },
  {
    id: 'digital-camo',
    name: 'Digital Camouflage',
    description:
      'Pixelated earth-tone camouflage finish for wildlife observation cabins, forestry stations, and tactical basecamps.',
    price: 1600,
    category: 'Color Steel Plate',
    color: '#737559',
    badge: 'Tactical',
    specDetail: 'Multi-layer pigment dispersion, matte low-reflectivity finish',
  },
  {
    id: 'orange-yellow',
    name: 'Orange Yellow',
    description:
      'Eye-catching high-visibility orange-yellow designed for creative studios, mobile pop-up cafes, and coastal glamping.',
    price: 1100,
    category: 'Color Steel Plate',
    color: '#ea580c',
    badge: 'Vibrant',
    specDetail: 'High-chroma polyester baking varnish with UV stabilizer',
  },
  {
    id: 'white-brick',
    name: 'White Brick',
    description:
      'Classic white subway brick pattern creating a welcoming suburban cottage and garden ADU presence.',
    price: 1350,
    category: 'Color Steel Plate',
    color: '#f1f5f9',
    badge: 'Masonry',
    specDetail: 'Embossed textured relief over galvanized steel backing',
  },
  {
    id: 'silver-gray',
    name: 'Silver Gray',
    description:
      'Clean metallic silver grey delivering an authentic industrial precision look for work camps and modern dwellings.',
    price: 1200,
    category: 'Color Steel Plate',
    color: '#9ca3af',
    badge: 'Industrial',
    specDetail: 'Metallic mica pigment in thermosetting resin coating',
  },
  {
    id: 'dark-gray-stone',
    name: 'Dark Gray Culture Stone',
    description:
      'Rugged stacked stone texture with deep slate shadowlines. Gives the impression of solid mountain masonry.',
    price: 1900,
    category: 'Color Steel Plate',
    color: '#3a4149',
    badge: 'Culture Stone',
    specDetail: '3D embossed stone relief pattern on 0.5mm steel plate',
  },
  {
    id: 'beige',
    name: 'Beige',
    description:
      'Gentle warm sandy beige that blends harmoniously into coastal dunes, deserts, and sunlit garden surroundings.',
    price: 850,
    category: 'Color Steel Plate',
    color: '#e2ceb1',
    badge: 'Earth Tone',
    specDetail: 'Matte polyester coating with anti-stain fluorocarbon topcoat',
  },
  {
    id: 'spotted-marble',
    name: 'Spotted Marble',
    description:
      'Refined white and grey terrazzo marble pattern for luxury boutique cabins and executive resort suites.',
    price: 1950,
    category: 'Color Steel Plate',
    color: '#c8cdd3',
    badge: 'Terrazzo Luxe',
    specDetail: 'Mineral quartz simulated print over insulated backing',
  },

  // --- Metal Carved Panel Series (Page 23) ---
  {
    id: 'carved-metal-slate',
    name: 'Ribbed Carved Metal Slate Panel',
    description:
      'Embossed micro-ribbed horizontal metal panels from the Apple Cabin series, creating contemporary rhythm and depth.',
    price: 2400,
    category: 'Metal Carved Panel',
    color: '#475569',
    badge: 'Apple Cabin Spec',
    specDetail: 'Steel carved plate with polyurethane thermal break layer (0.35mm embossed)',
  },
  {
    id: 'wenge-carved',
    name: 'Wenge Carved Timber Panel',
    description:
      'Deep architectural wenge timber texture stamped on heavy-gauge carved metal panel with polyurethane insulation.',
    price: 2600,
    category: 'Metal Carved Panel',
    color: '#4a2c2a',
    badge: 'Carved Wood',
    specDetail: 'Carved metal panel with 16mm PU insulation and aluminum foil backing',
  },
  {
    id: 'ancient-wall-grey',
    name: 'Ancient Wall Grey Panel',
    description:
      'Aged historical slate grey carved with interlocking flagstone seams. Combines heritage charm with modern insulation.',
    price: 2300,
    category: 'Metal Carved Panel',
    color: '#52525b',
    badge: 'Masonry',
    specDetail: 'Deep-draw embossed steel with integrated thermal barrier',
  },
  {
    id: 'angel-white-carved',
    name: 'Angel White Carved Panel',
    description:
      'Pure sculpted white carved panel with geometric horizontal reliefs for sleek, high-end architectural facades.',
    price: 2400,
    category: 'Metal Carved Panel',
    color: '#ffffff',
    badge: 'Sculpted',
    specDetail: 'Fluorocarbon PVDF spray coat with anti-dirt self-cleaning technology',
  },
  {
    id: 'desert-yellow-carved',
    name: 'Desert Yellow Carved Panel',
    description:
      'Warm textured sandstone relief mimicking desert canyon architecture. Excellent UV and thermal reflection.',
    price: 2250,
    category: 'Metal Carved Panel',
    color: '#d4a373',
    badge: 'Sandstone',
    specDetail: 'Al-Zn alloy coated steel sheet with polyurethane foam insulation',
  },
  {
    id: 'culture-stone-carved',
    name: 'Culture Stone Carved Panel',
    description:
      'High-relief natural stacked fieldstone carved into insulated metal sheets. Premium rustic exterior appearance.',
    price: 2700,
    category: 'Metal Carved Panel',
    color: '#3f3f46',
    badge: 'Stacked Stone',
    specDetail: '16mm total thickness with fireproof polyurethane core',
  },
  {
    id: 'antique-blue-brick',
    name: 'Antique Blue Brick Panel',
    description:
      'Traditional Chinese courtyard blue-grey brick pattern with realistic recessed mortar joints on steel panel.',
    price: 2650,
    category: 'Metal Carved Panel',
    color: '#475569',
    badge: 'Heritage',
    specDetail: 'Multi-color roller printing on galvanized substrate',
  },

  // --- Aerospace Metallic Fluorocarbon Series (Page 58) ---
  {
    id: 'aviation-silver',
    name: 'Aerospace Metallic Fluorocarbon Silver',
    description:
      'Monocoque aerospace aluminum alloy exterior finished in metallic fluorocarbon baking paint. Weather-resistant and color-fast.',
    price: 2950,
    category: 'Aerospace Shell',
    color: '#94a3b8',
    badge: 'Space Capsule Spec',
    specDetail: 'Aerospace-grade aluminum alloy panels + 100mm PU thermal layer',
  },
  {
    id: 'fluoro-charcoal',
    name: 'Titanium Obsidian Fluorocarbon',
    description:
      'Deep metallic obsidian black fluorocarbon finish with satin luster, giving space capsules and cabins a stealth presence.',
    price: 2850,
    category: 'Aerospace Shell',
    color: '#1e293b',
    badge: 'Stealth Capsule',
    specDetail: 'Multi-coat metallic baking paint over aviation alloy shell',
  },
  {
    id: 'wpc-nordic-oak',
    name: 'Eco WPC Nordic Oak Slat Accents',
    description:
      'Exterior-grade wood-plastic composite vertical battens over insulated metal backup panels. Natural warmth with zero rot.',
    price: 3800,
    category: 'Wood Composite',
    color: '#b48a60',
    badge: 'Premium Eco',
    specDetail: 'Co-extruded HDPE & recycled wood fiber, UV Class 4 weather rating',
  },
];

// =========================================================================
// 1B. INDOOR / INTERIOR WALL PANELS & FINISHES
// =========================================================================
export const INTERIOR_WALL_OPTIONS: CustomizationOptionItem<InteriorWallId>[] = [
  // =========================================================================
  // 1. WOOD GRAIN ("Natural texture, warm and timeless")
  // =========================================================================
  {
    id: 'wood-nordic-pale-oak',
    name: 'Nordic Pale Blonde Oak',
    description:
      'Natural pale Scandinavian blonde oak wallboard with vertical fine grain, delivering a warm, bright, and timeless Nordic interior aesthetic.',
    price: 0,
    category: 'Wood Grain',
    color: '#d6c4a8',
    badge: 'Standard Included',
    specDetail: '9mm integrated bamboo-wood-fiber core, Class B1 flame retardant, seamless tongue-and-groove',
  },
  {
    id: 'wood-honey-oak',
    name: 'Warm Honey Golden Oak',
    description:
      'Rich golden honey oak interior wall panels featuring organic cathedral grain patterns and gentle satin sheen.',
    price: 750,
    category: 'Wood Grain',
    color: '#a67b4f',
    badge: 'Warm & Timeless',
    specDetail: 'EIR embossed-in-register surface texture with zero-formaldehyde moisture barrier',
  },
  {
    id: 'wood-rich-teak',
    name: 'Rich Amber Teak & Walnut',
    description:
      'Warm medium-toned teak and American walnut wall panels with deep grain contrast, perfect for high-end boutique living spaces.',
    price: 1100,
    category: 'Wood Grain',
    color: '#754b28',
    badge: 'Mid-Century Luxe',
    specDetail: 'Multi-layer composite rigid core, UV-cured matte finish, Class 33 durability rating',
  },
  {
    id: 'wood-smoked-walnut',
    name: 'Dark Smoked Walnut & Ebony',
    description:
      'Deep smoked espresso walnut and ebony timber wall panels with subtle linear grain, creating dramatic mood and executive luxury.',
    price: 1350,
    category: 'Wood Grain',
    color: '#2b211b',
    badge: 'Boutique Dark',
    specDetail: 'Deep wire-brushed finish with matte anti-scratch polyurethane wear layer',
  },

  // =========================================================================
  // 2. FABRIC ("Soft touch, elegant and cozy")
  // =========================================================================
  {
    id: 'fabric-cream-linen',
    name: 'Ivory Cream Woven Linen',
    description:
      'Finely woven acoustic tactile linen texture in clean ivory cream, offering soft-touch wall finish and cozy minimalist elegance.',
    price: 1200,
    category: 'Fabric',
    color: '#ded8ce',
    badge: 'Soft Touch',
    specDetail: 'Acoustic textile-polymer composite wallboard, stain-shield nano-coating, acoustic dampening',
  },
  {
    id: 'fabric-oatmeal-tweed',
    name: 'Oatmeal Heathered Tweed',
    description:
      'Warm textured heathered oatmeal tweed weave with multi-tonal yarn depth for a relaxed, welcoming residential atmosphere.',
    price: 1350,
    category: 'Fabric',
    color: '#968a78',
    badge: 'Elegant & Cozy',
    specDetail: 'Tactile woven vinyl composite wall panel with integrated sound absorption layer',
  },
  {
    id: 'fabric-charcoal-boucle',
    name: 'Taupe Charcoal Bouclé Weave',
    description:
      'Architectural bouclé looped textile texture in rich charcoal taupe, providing sophisticated visual depth and whisper-quiet acoustic comfort.',
    price: 1500,
    category: 'Fabric',
    color: '#4f4841',
    badge: 'Tactile Warmth',
    specDetail: 'Acoustic fiber core with Sound Transmission Class 62, Class B1 fireproof rating',
  },
  {
    id: 'fabric-midnight-obsidian',
    name: 'Midnight Obsidian Fabric Weave',
    description:
      'Deep midnight black textile weave with intricate tactile micro-relief, blending high-end gallery aesthetic with acoustic luxury.',
    price: 1650,
    category: 'Fabric',
    color: '#1c1c1f',
    badge: 'Acoustic Luxe',
    specDetail: 'Seamless woven acoustic polymer surface with flame-retardant Class A certification',
  },

  // =========================================================================
  // 3. METAL ("Sleek and modern, stylish and luxurious")
  // =========================================================================
  {
    id: 'metal-silver-sand',
    name: 'Silver Sand Anodized Aluminum',
    description:
      'Sleek sandblasted anodized silver aluminum wall panel, offering ultra-clean industrial minimalism and gentle metallic reflectivity.',
    price: 1450,
    category: 'Metal',
    color: '#a1a8b0',
    badge: 'Sleek & Modern',
    specDetail: 'Precision aluminum-faced composite panel with satin anti-fingerprint coating',
  },
  {
    id: 'metal-brushed-steel',
    name: 'Brushed Hairline Stainless Steel',
    description:
      'Directional hairline brushed stainless steel metallic finish reflecting ambient lighting with sleek, aerospace precision.',
    price: 1650,
    category: 'Metal',
    color: '#b8bcc2',
    badge: 'Modern Industrial',
    specDetail: 'Heavy-gauge brushed alloy surface bonded to high-density fireproof core',
  },
  {
    id: 'metal-brushed-bronze',
    name: 'Brushed Bronze & Champagne Gold',
    description:
      'Warm architectural brushed bronze with shimmering champagne gold undertones, imparting boutique hotel luxury to bedroom suites.',
    price: 1850,
    category: 'Metal',
    color: '#7a5a3a',
    badge: 'Stylish Luxury',
    specDetail: 'PVD metallic coat on rigid composite core, extreme abrasion and scratch resistance',
  },
  {
    id: 'metal-matte-obsidian',
    name: 'Matte Obsidian Titanium Metal',
    description:
      'Deep matte black anodized titanium metallic wall panel with silky micro-brushed sheen for sleek, futuristic luxury.',
    price: 1950,
    category: 'Metal',
    color: '#181b1f',
    badge: 'Dark Titanium',
    specDetail: 'High-tech nano-ceramic coated metallic composite, moisture and stain proof',
  },

  // =========================================================================
  // 4. MARBLE/ROCK ("Natural stone look, bold and impressive")
  // =========================================================================
  {
    id: 'stone-calacatta-white',
    name: 'Calacatta White Veined Marble',
    description:
      'Luminous pure white Italian marble wallboard with bold, flowing charcoal and grey dramatic veins and diamond gloss glaze.',
    price: 1750,
    category: 'Marble/Rock',
    color: '#f1f4f8',
    badge: 'Bold & Impressive',
    specDetail: '3.0mm stone plastic composite (SPC) marble slab with mirror UV coating and Class A fire rating',
  },
  {
    id: 'stone-grey-slate',
    name: 'Textured Silver Grey Slate Rock',
    description:
      'Organic cleft slate rock with layered mineral textures and matte earthen tactile topography for mountain cabin aesthetics.',
    price: 1550,
    category: 'Marble/Rock',
    color: '#8a8d91',
    badge: 'Natural Stone',
    specDetail: 'Deeply textured natural slate relief on heavy mineral composite core',
  },
  {
    id: 'stone-nero-marquina',
    name: 'Nero Marquina Black Marble',
    description:
      'Dramatic Spanish Nero Marquina black marble wall panel with striking, crisp white lightning veining.',
    price: 1950,
    category: 'Marble/Rock',
    color: '#14171c',
    badge: 'Striking Luxury',
    specDetail: 'Ultra-durable polished porcelain stone composite with high-gloss wear glaze',
  },
  {
    id: 'stone-golden-sahara',
    name: 'Golden Sahara Calacatta Marble',
    description:
      'Warm creamy ivory marble base adorned with dynamic caramel and honey-gold architectural veining.',
    price: 1850,
    category: 'Marble/Rock',
    color: '#f5edd6',
    badge: 'Warm Marble',
    specDetail: 'Large-format rectified porcelain composite wall slab with satin polish glaze',
  },

  // =========================================================================
  // 5. MIRROR ("Reflective beauty, expand the space")
  // =========================================================================
  {
    id: 'mirror-silver-chrome',
    name: 'Silver Chrome Reflective Mirror',
    description:
      'High-specular liquid silver mirror finish that reflects interior lighting and surroundings to dramatically expand spatial perception.',
    price: 2100,
    category: 'Mirror',
    color: '#c8d1db',
    badge: 'Expand Space',
    specDetail: 'Multi-layer scratch-resistant optical mirror acrylic with anti-shatter backing',
  },
  {
    id: 'mirror-polished-gold',
    name: 'Polished Imperial Gold Mirror',
    description:
      'Gleaming polished gold mirror finish casting warm amber reflections across the living lounge and bedroom suites.',
    price: 2300,
    category: 'Mirror',
    color: '#c9963f',
    badge: 'Reflective Beauty',
    specDetail: 'PVD gold mirror reflective coating with diamond-hard scratch-resistant topcoat',
  },
  {
    id: 'mirror-smoked-bronze',
    name: 'Smoked Amber Bronze Mirror',
    description:
      'Moody smoked bronze reflective mirror surface offering subtle, sophisticated reflections with deep amber warmth.',
    price: 2200,
    category: 'Mirror',
    color: '#6e4c2c',
    badge: 'Smoked Luxe',
    specDetail: 'Toned architectural mirror surface with safety laminate and impact protection',
  },
  {
    id: 'mirror-piano-black',
    name: 'Piano Black Obsidian Mirror',
    description:
      'Flawless ultra-high-gloss piano black mirror surface producing mirror-sharp specular reflections and boundless spatial depth.',
    price: 2150,
    category: 'Mirror',
    color: '#0a0b0d',
    badge: 'High-Gloss Mirror',
    specDetail: 'Liquid-poured optical polymer mirror with self-healing anti-scratch surface',
  },

  // =========================================================================
  // 6. WATER RIPPLE ("Unique ripple effect, artistic and dynamic")
  // =========================================================================
  {
    id: 'ripple-silver-fluid',
    name: 'Silver Fluid Water Ripple',
    description:
      'Artistic hammered fluid silver water ripple metallic finish, creating flowing liquid light reflections under interior spotlights.',
    price: 2400,
    category: 'Water Ripple',
    color: '#cfd8e3',
    badge: 'Dynamic Ripple',
    specDetail: '3D embossed stamped stainless steel ripple sheet bonded to structural wall core',
  },
  {
    id: 'ripple-titanium-grey',
    name: 'Titanium Grey Water Ripple',
    description:
      'Smoky titanium grey hammered metal with rhythmic fluid wave undulations for avant-garde architectural style.',
    price: 2500,
    category: 'Water Ripple',
    color: '#7a828c',
    badge: 'Artistic & Dynamic',
    specDetail: 'Micro-hammered titanium alloy surface with specular caustic light diffusion',
  },
  {
    id: 'ripple-amber-bronze',
    name: 'Amber Bronze Water Ripple',
    description:
      'Warm golden amber liquid water ripple finish evoking shimmering sunlit water across the bedroom and lounge walls.',
    price: 2600,
    category: 'Water Ripple',
    color: '#6e4e2e',
    badge: 'Liquid Gold',
    specDetail: 'Embossed champagne bronze metal composite with dynamic caustic illumination effect',
  },
  {
    id: 'ripple-midnight-black',
    name: 'Midnight Black Water Ripple',
    description:
      'Dramatic midnight black hammered water ripple surface with subtle specular crests, like moonlight over deep water.',
    price: 2700,
    category: 'Water Ripple',
    color: '#121417',
    badge: 'Obsidian Liquid',
    specDetail: 'Deep-draw stamped black titanium alloy with liquid crystal protective coating',
  },

  // Legacy / Factory Standard Fallback
  {
    id: 'bamboo-charcoal-offwhite',
    name: 'Bamboo Charcoal Wood Fiber Integrated Wallboard',
    description:
      'Standard architectural bamboo charcoal wood-fiber composite integrated wall panel in crisp off-white with micro V-groove joints. Class B1 fireproof, waterproof, zero formaldehyde.',
    price: 0,
    category: 'Wood Grain',
    color: '#f8fafc',
    badge: 'Factory Standard',
    specDetail: '9mm multi-hollow bamboo charcoal fiber core, Class B1 flame retardant, seamless tongue-and-groove',
  },
];

// =========================================================================
// 2. WINDOWS & ENTRANCE DOORS
// =========================================================================
export const GLAZING_OPTIONS: CustomizationOptionItem<GlazingId>[] = [
  // --- Windows (Top Row) ---
  {
    id: 'casement-window',
    name: 'Casement window',
    description:
      'Outward-opening side-hinged casement window with dual sashes, broken bridge aluminum frame in architectural black, multi-point lock lever handle, and argon-filled Low-E double glazing.',
    price: 0,
    category: 'Windows',
    color: '#18181b',
    badge: 'Black Casement',
    specDetail: 'Dual casement sash with 304 stainless friction hinges, EPDM compression seals, multi-point handle',
  },
  {
    id: 'sliding-window',
    name: 'Sliding window',
    description:
      'Dual-track horizontal sliding window with precision whisper-quiet rollers, interlocking meeting rail, flush latches, and Low-E tempered double glazing in matte black.',
    price: 0,
    category: 'Windows',
    color: '#18181b',
    badge: 'Black Sliding',
    specDetail: 'Twin nylon tandem rollers, concealed drain channels, anti-lift interlock, dual Low-E panes',
  },
  {
    id: 'tophanging-window',
    name: 'Tophanging window',
    description:
      'Top-hung awning window pivoting outward from the bottom in architectural black aluminum. Engineered to allow refreshing ventilation during rain without permitting water intrusion.',
    price: 0,
    category: 'Windows',
    color: '#18181b',
    badge: 'Black Awning',
    specDetail: 'Top scissor friction hinges, perimeter drip channel, positive multi-point latching',
  },
  {
    id: 'overhanging-window',
    name: 'Overhanging window',
    description:
      'Bottom-hung hopper window that tilts open inward or outward from the top with black broken-bridge profile. Directs incoming airflow upward to eliminate floor drafts while maintaining high security.',
    price: 0,
    category: 'Windows',
    color: '#18181b',
    badge: 'Black Hopper',
    specDetail: 'Reinforced bottom pivot track, multi-position stay arm, dual compression lever lock',
  },

  // --- Doors (Bottom Row) ---
  {
    id: 'broken-bridge-sliding-door',
    name: 'Broken bridge aluminum sliding door',
    description:
      'Wide-aperture 1880×2220mm two-panel sliding glass entrance door with heavy-duty stainless steel ball-bearing rollers and thermal break profile in architectural matte black.',
    price: 0,
    category: 'Entrance Doors',
    color: '#18181b',
    badge: 'Standard Black',
    specDetail: '1880×2220mm broken-bridge black aluminum profile, double Low-E tempered glass, multi-point lock',
  },
  {
    id: 'broken-bridge-double-door',
    name: 'Broken bridge aluminum double door',
    description:
      'Grand French-style dual swinging glass doors with concealed European heavy-duty hinges, dual lever handles, and acoustic thermal-break frame in matte black.',
    price: 0,
    category: 'Entrance Doors',
    color: '#18181b',
    badge: 'Black Double',
    specDetail: 'Dual outward/inward swing, 3-point latching mechanism, flush rebate center astragal',
  },
  {
    id: 'aluminum-alloy-double-door',
    name: 'Aluminum alloy double door',
    description:
      'Architectural double swing doors featuring divided lite grille mullions, center pull handles, and reinforced subframe in sleek matte black finish.',
    price: 0,
    category: 'Entrance Doors',
    color: '#18181b',
    badge: 'Black Architectural',
    specDetail: 'Architectural matte black finish (RAL 9005), decorative muntin bars, stainless deadbolt lockset',
  },
  {
    id: 'kfc-double-door',
    name: 'KFC double door',
    description:
      'Commercial heavy-duty high-traffic double swing doors in black broken-bridge aluminum with concealed overhead door closers, floor springs, and full-length vertical tubular push-pull handles.',
    price: 0,
    category: 'Entrance Doors',
    color: '#18181b',
    badge: 'Commercial Black',
    specDetail: 'Reinforced thick-wall aluminum extrusion, 304 stainless continuous tubular handles, auto-closing dampers',
  },
  {
    id: 'broken-bridge-grille-door',
    name: 'Broken Bridge Entrance Door Grille',
    description:
      'High-security architectural black broken-bridge aluminum entrance door with internal vertical architectural grilles built inside the double-glazed safety glass.',
    price: 0,
    category: 'Entrance Doors',
    color: '#18181b',
    badge: 'Security Black',
    specDetail: 'Internal aluminum security grille bars, 5-point mortise security lock, thermal-break frame',
  },
  {
    id: 'privacy-smart-glass',
    name: 'PDLC Panoramic Switchable Smart Glass',
    description:
      'Electrochromic PDLC smart film laminated between glass layers. Transitions from crystal clear to frosted privacy via wall switch, app, or remote.',
    price: 0,
    category: 'Smart Glass',
    color: '#e2e8f0',
    badge: 'Included Choice',
    specDetail: 'Polymer Dispersed Liquid Crystal interlayer, <100ms response, 99% UV block',
  },
];

// =========================================================================
// 2B. INTERIOR ROOM DOORS (Bedrooms, Study & Partition Doors)
// =========================================================================
export const INTERIOR_DOOR_OPTIONS: CustomizationOptionItem<InteriorDoorId>[] = [
  {
    id: 'room-solid-flush-oak',
    name: 'Nordic Oak Solid-Core Flush Door',
    description:
      'Factory-standard interior bedroom door featuring a warm Nordic oak laminated skin over an acoustic honeycomb/solid bridge core with matte black lever hardware and perimeter cushion seal.',
    price: 0,
    category: 'Room Doors',
    color: '#c89f72',
    badge: 'Standard / Included',
    specDetail: '820×2100×40mm solid-core acoustic slab, silent magnetic latch, 3 stainless hinges',
    priceByModel: {
      '10ft': 0,
      '20ft': 0,
      '30ft': 0,
      '40ft': 0,
    },
  },
  {
    id: 'room-modern-grooved-white',
    name: 'Minimalist Matte White Grooved Door',
    description:
      'Crisp architectural matte white PU-lacquered room door featuring four precision CNC horizontal routing grooves, silent magnetic lockset, and anodized black handle trim.',
    price: 220,
    category: 'Room Doors',
    color: '#f8fafc',
    badge: 'Modern White',
    specDetail: '820×2100×42mm E0 HDF/solid timber core, 4-line CNC inlay, 32dB acoustic rating',
    priceByModel: {
      '10ft': 160,
      '20ft': 220,
      '30ft': 330,
      '40ft': 440,
    },
  },
  {
    id: 'room-matte-black-shaker',
    name: 'Architectural Matte Black 3-Panel Shaker',
    description:
      'Bold carbon matte black three-panel recessed shaker room door with 3D concealed European hinges, magnetic catch, and anti-fingerprint nano-matte finish.',
    price: 320,
    category: 'Room Doors',
    color: '#18181b',
    badge: 'Matte Black',
    specDetail: '820×2100×45mm solid WPC/timber core, 3-panel recessed stiles, concealed 3D hinges',
    priceByModel: {
      '10ft': 240,
      '20ft': 320,
      '30ft': 480,
      '40ft': 640,
    },
  },
  {
    id: 'room-walnut-vertical-slat',
    name: 'Smoked Walnut Fluted Vertical Slat Door',
    description:
      'Luxury smoked walnut veneer door accented with vertical fluted timber relief and a recessed brushed-brass architectural trim inlay strip.',
    price: 450,
    category: 'Room Doors',
    color: '#5c3c24',
    badge: 'Designer Timber',
    specDetail: '820×2100×45mm smoked walnut engineered wood, brass strip inlay, 36dB sound seal',
    priceByModel: {
      '10ft': 340,
      '20ft': 450,
      '30ft': 675,
      '40ft': 900,
    },
  },
  {
    id: 'room-steel-wood-armored',
    name: 'Acoustic Steel-Wood Security Room Door',
    description:
      'Heavy-duty interior security & soundproof room door combining a warm timber exterior face with an internal galvanized steel frame and high-density rockwool acoustic fill.',
    price: 490,
    category: 'Room Doors',
    color: '#7c5338',
    badge: 'STC-38 Soundproof',
    specDetail: '48mm thick steel-wood composite leaf, rockwool acoustic core, multi-point latch',
    priceByModel: {
      '10ft': 370,
      '20ft': 490,
      '30ft': 735,
      '40ft': 980,
    },
  },
  {
    id: 'room-glass-inlay-loft',
    name: 'Slim Black Frame Frosted Glass Loft Door',
    description:
      'Contemporary 18mm ultra-narrow anodized black aluminum frame room door fitted with 8mm tempered frosted privacy glass to pass soft ambient daylight between spaces.',
    price: 560,
    category: 'Room Doors',
    color: '#334155',
    badge: 'Daylight Loft',
    specDetail: '18mm ultra-slim aluminum profile, 8mm laminated frosted tempered safety glass',
    priceByModel: {
      '10ft': 420,
      '20ft': 560,
      '30ft': 840,
      '40ft': 1120,
    },
  },
  {
    id: 'room-barn-sliding-black',
    name: 'Architectural Sliding Barn Track Room Door',
    description:
      'Space-saving top-hung sliding bedroom door gliding on an exposed matte black precision steel rail with soft-close dual-way dampers and solid oak/walnut leaf.',
    price: 620,
    category: 'Room Doors',
    color: '#475569',
    badge: 'Space Saver',
    specDetail: '900×2150mm sliding leaf, heavy-duty silent nylon-wheel track, dual soft-close stops',
    priceByModel: {
      '10ft': 460,
      '20ft': 620,
      '30ft': 930,
      '40ft': 1240,
    },
  },
  {
    id: 'room-pocket-sliding-oak',
    name: 'Concealed Wall-Pocket Sliding Room Door',
    description:
      'Floor-to-ceiling pocket door engineered to slide completely inside the partition wall cavity, freeing 100% of bedroom swing clearance with recessed flush pulls.',
    price: 740,
    category: 'Room Doors',
    color: '#b08960',
    badge: 'Zero Swing Loss',
    specDetail: 'Integrated partition pocket cassette, 80kg rated soft-close roller carriage',
    priceByModel: {
      '10ft': 550,
      '20ft': 740,
      '30ft': 1110,
      '40ft': 1480,
    },
  },
  {
    id: 'room-invisible-flush-wall',
    name: 'Frameless Concealed-Hinge Invisible Door',
    description:
      'Seamless architectural flush-to-wall invisible bedroom door without exposed casing or architraves, aligning flush with interior wall panels on 3D hidden hinges.',
    price: 820,
    category: 'Room Doors',
    color: '#e2e8f0',
    badge: 'Flush Minimalist',
    specDetail: 'Concealed aluminum sub-frame, 3-axis hidden Tectus hinges, magnetic silent lock',
    priceByModel: {
      '10ft': 620,
      '20ft': 820,
      '30ft': 1230,
      '40ft': 1640,
    },
  },
  {
    id: 'room-solid-hardwood-teak',
    name: 'Solid Burmese Teak Executive Suite Door',
    description:
      'Flagship 45mm solid hardwood Burmese teak interior door with hand-rubbed satin oil finish, drop-down bottom acoustic sweep, and solid brushed brass lever set.',
    price: 960,
    category: 'Room Doors',
    color: '#6b4226',
    badge: 'Executive Hardwood',
    specDetail: '45mm solid kiln-dried hardwood, automatic acoustic drop-seal, solid brass hardware',
    priceByModel: {
      '10ft': 720,
      '20ft': 960,
      '30ft': 1440,
      '40ft': 1920,
    },
  },
];

// =========================================================================
// 2C. BATHROOM DOORS (Waterproof, Steam-Rated & Privacy Restroom Doors)
// =========================================================================
export const BATHROOM_DOOR_OPTIONS: CustomizationOptionItem<BathroomDoorId>[] = [
  {
    id: 'bath-wpc-waterproof-white',
    name: 'WPC Waterproof Matte White Restroom Door',
    description:
      'Factory-standard 100% waterproof Wood-Plastic Composite (WPC) bathroom door immune to steam, warping, and rot. Includes stainless occupancy indicator thumbturn lock.',
    price: 0,
    category: 'Bathroom Doors',
    color: '#f8fafc',
    badge: 'Standard / Included',
    specDetail: '800×2100×40mm solid WPC moisture-proof core, occupancy lockset, anti-mold seal',
    priceByModel: {
      '10ft': 0,
      '20ft': 0,
      '30ft': 0,
      '40ft': 0,
    },
  },
  {
    id: 'bath-alu-frosted-glass',
    name: 'Black Aluminum & Frosted Privacy Glass Door',
    description:
      'Waterproof matte black anodized aluminum bathroom door with full-height acid-etched double frosted tempered safety glass for daylight diffusion and complete privacy.',
    price: 220,
    category: 'Bathroom Doors',
    color: '#18181b',
    badge: 'Frosted Privacy',
    specDetail: 'Rustproof 6063-T5 aluminum frame, 5+9A+5 double frosted tempered glass, brass thumbturn',
    priceByModel: {
      '10ft': 190,
      '20ft': 220,
      '30ft': 240,
      '40ft': 390,
    },
  },
  {
    id: 'bath-wpc-louver-vent',
    name: 'Moisture-Proof WPC Louvered Ventilation Door',
    description:
      'Heavy-duty waterproof WPC bathroom door fitted with integrated lower architectural airflow louvers for continuous humidity extraction and mildew prevention.',
    price: 240,
    category: 'Bathroom Doors',
    color: '#cbd5e1',
    badge: 'Active Ventilation',
    specDetail: 'Bottom 45-degree acoustic privacy louver grille, 100% waterproof WPC frame & leaf',
    priceByModel: {
      '10ft': 210,
      '20ft': 240,
      '30ft': 260,
      '40ft': 420,
    },
  },
  {
    id: 'bath-recessed-morandi-grey',
    name: 'Morandi Slate Grey Waterproof WPC Door',
    description:
      'Designer Morandi slate-grey moisture-proof WPC polymer bathroom door featuring a minimalist recessed architrave, matte black waterproof lockset, and EPDM threshold seal.',
    price: 290,
    category: 'Bathroom Doors',
    color: '#64748b',
    badge: 'Morandi Finish',
    specDetail: 'Zero-swell polymer skin, 304 stainless hinges, occupied/vacant privacy latch',
    priceByModel: {
      '10ft': 250,
      '20ft': 290,
      '30ft': 310,
      '40ft': 490,
    },
  },
  {
    id: 'bath-titanium-magnesium-alloy',
    name: 'Titanium-Magnesium Alloy Smoked Glass Door',
    description:
      'Aerospace-grade titanium-magnesium alloy bathroom door with narrow sightlines, smoked bronze-grey tempered privacy glass, and concealed hydraulic soft-close hinges.',
    price: 360,
    category: 'Bathroom Doors',
    color: '#3f3f46',
    badge: 'Alloy & Smoked Glass',
    specDetail: '2.0mm Ti-Mg alloy frame, double-layer smoked privacy glass, waterproof magnetic gasket',
    priceByModel: {
      '10ft': 320,
      '20ft': 360,
      '30ft': 390,
      '40ft': 640,
    },
  },
  {
    id: 'bath-fluted-reeded-glass',
    name: 'Slimline Black Fluted Changhong Glass Bath Door',
    description:
      'Trend-setting 16mm ultra-slim matte black alloy bathroom door paired with double-layer vertical fluted Changhong privacy glass and frosted backing.',
    price: 420,
    category: 'Bathroom Doors',
    color: '#09090b',
    badge: 'Fluted Glass',
    specDetail: '16mm minimalist black bezel, laminated fluted + frosted tempered glass (zero see-through)',
    priceByModel: {
      '10ft': 380,
      '20ft': 420,
      '30ft': 450,
      '40ft': 740,
    },
  },
  {
    id: 'bath-pocket-sliding-wetroom',
    name: 'Waterproof Aluminum Pocket Sliding Bath Door',
    description:
      'Space-maximizing wetroom sliding bathroom door on corrosion-proof stainless overhead tracks with frosted tempered glass and flush waterproof privacy hook lock.',
    price: 540,
    category: 'Bathroom Doors',
    color: '#475569',
    badge: 'Wetroom Slider',
    specDetail: 'Marine-grade 316 track rollers, frosted tempered glass, zero floor threshold obstruction',
    priceByModel: {
      '10ft': 480,
      '20ft': 540,
      '30ft': 580,
      '40ft': 920,
    },
  },
  {
    id: 'bath-pdlc-smart-privacy',
    name: 'Smart Switchable PDLC Privacy Glass Bath Door',
    description:
      'Hospitality-grade electrochromic PDLC smart glass bathroom door set in waterproof black titanium alloy. Switches from open daylight clear to opaque frosted privacy in 0.1s.',
    price: 980,
    category: 'Bathroom Doors',
    color: '#94a3b8',
    badge: 'Smart Privacy',
    specDetail: 'IP65 sealed 24V PDLC smart glass panel, wall touch switch + occupancy interlock',
    priceByModel: {
      '10ft': 890,
      '20ft': 980,
      '30ft': 1050,
      '40ft': 1680,
    },
  },
];

// =========================================================================
// 3. ROOFS, OUTDOOR TERRACES & BALCONIES (Page 29, 38)
// =========================================================================
export const ROOF_OPTIONS: CustomizationOptionItem<RoofOptionId>[] = [
  {
    id: 'standard-parapet',
    name: 'Standard Integrated Parapet Flat Roof',
    description:
      'Aerodynamic concealed drainage flat roof with seamless waterproof SBS membrane and perimeter wind deflector cap.',
    price: 0,
    category: 'Roof & Structure',
    badge: 'Standard',
    specDetail: 'Galvanized roof trusses, multi-layer thermal insulation, 120kg/m² load',
    priceByModel: {
      'expandable-20ft': 0,
      'expandable-30ft': 0,
      'expandable-40ft': 0,
    },
  },
  {
    id: 'pitched-roof',
    name: 'Pitched Gable Roof with Thermal Air Gap',
    description:
      'Steep pitched roof engineered for fast water and snow runoff. Creates a cooling convective air gap for superior summer insulation.',
    price: 1850,
    category: 'Roof & Structure',
    badge: 'All-Weather',
    specDetail: 'Color steel roof sheets over triangular galvanized trusses with ridge cap and eaves',
    priceByModel: {
      'expandable-20ft': 1850,
      'expandable-30ft': 2450,
      'expandable-40ft': 3200,
      'studio': 1600,
      'one-bedroom': 2200,
      'two-bedroom': 2900,
    },
  },
  {
    id: 'rooftop-terrace-deck',
    name: 'Walkable Rooftop Terrace & Staircase (Observation Deck)',
    description:
      'Walkable rooftop observation deck with perimeter aluminum safety balustrade, outdoor composite wood decking, and external steel staircase.',
    price: 4600,
    category: 'Outdoor Terrace',
    badge: 'Resort Living',
    specDetail: 'Reinforced 300kg/m² live load frame, 42-inch safety guard, exterior steel stair flight',
    priceByModel: {
      'expandable-20ft': 4600,
      'expandable-30ft': 6500,
      'expandable-40ft': 8500,
      'studio': 3800,
      'one-bedroom': 5400,
      'two-bedroom': 7200,
    },
  },
  {
    id: 'pitched-terrace-combo',
    name: 'Pitched Roof + Front Walkable Terrace Combo',
    description:
      'The ultimate architectural combination: reliable pitched roof weather protection over the cabin plus an extended outdoor terrace deck.',
    price: 5900,
    category: 'Outdoor Terrace',
    badge: 'Ultimate Combo',
    specDetail: 'Pitched gable roof structure coupled with composite outdoor lounge platform and railings',
    priceByModel: {
      'expandable-20ft': 5900,
      'expandable-30ft': 7900,
      'expandable-40ft': 9800,
    },
  },
  {
    id: 'solar-array-3kw',
    name: 'Bifacial Rooftop Solar Array & Storage Prep',
    description:
      'High-efficiency monocrystalline solar panels with microinverters mounted to roof rails, generating clean off-grid power sized to unit capacity.',
    price: 5400,
    category: 'Clean Energy',
    badge: 'Solar Power',
    specDetail: 'Tier-1 bifacial panels (3.2kW-8kW sized to unit), microinverters, app production monitoring',
    priceByModel: {
      'expandable-20ft': 5400,
      'expandable-30ft': 7200,
      'expandable-40ft': 9200,
      'studio': 4500,
      'one-bedroom': 6200,
      'two-bedroom': 8200,
    },
  },
  {
    id: 'solar-deck-combo',
    name: 'Solar Pergola Canopy + Walkable Rooftop Deck',
    description:
      'Elevated solar pergola structure providing both clean energy harvesting and shaded rooftop lounge seating below sized to unit footprint.',
    price: 8900,
    category: 'Clean Energy',
    badge: 'Solar Lounge',
    specDetail: 'Integrated solar canopy + composite walking observation deck sized to model dimensions',
    priceByModel: {
      'expandable-20ft': 8900,
      'expandable-30ft': 11500,
      'expandable-40ft': 14200,
    },
  },
];

// =========================================================================
// 4. FLOORING COLLECTIONS - 6 Collections, 24 Material Finishes
// =========================================================================
export const FLOORING_OPTIONS: CustomizationOptionItem<FlooringId>[] = [
  // =========================================================================
  // 1. WOOD GRAIN ("Natural wood look, warm and timeless")
  // =========================================================================
  {
    id: 'wood-nordic-pale-oak',
    name: 'Nordic Pale Oak',
    description:
      'Natural pale Scandinavian blonde oak with fine vertical grain, delivering a warm, bright, and timeless Nordic interior aesthetic.',
    price: 0,
    category: 'Wood Grain',
    color: '#d8c5aa',
    badge: 'Standard / Included',
    specDetail: '6.0mm rigid core SPC with 20mil commercial wear layer and IXPE sound-dampening backing',
  },
  {
    id: 'wood-honey-oak',
    name: 'Warm Honey Oak',
    description:
      'Rich golden honey oak timber planks featuring organic cathedral grain patterns and gentle satin sheen.',
    price: 750,
    category: 'Wood Grain',
    color: '#a97d52',
    badge: 'Warm & Timeless',
    specDetail: 'EIR embossed-in-register surface texture with micro-beveled acoustic planks',
  },
  {
    id: 'wood-rich-teak',
    name: 'Rich Amber Teak',
    description:
      'Warm medium-toned teak and American walnut planks with deep grain contrast, perfect for high-end boutique living.',
    price: 1100,
    category: 'Wood Grain',
    color: '#784d2a',
    badge: 'Mid-Century Luxe',
    specDetail: 'Multi-layer composite rigid core, UV-cured ceramic bead finish, Class 33 commercial rating',
  },
  {
    id: 'wood-smoked-walnut',
    name: 'Dark Smoked Walnut',
    description:
      'Deep smoked espresso walnut and ebony timber with subtle linear grain, creating dramatic mood and executive luxury.',
    price: 1350,
    category: 'Wood Grain',
    color: '#31231c',
    badge: 'Smoked Luxe',
    specDetail: 'Deep wire-brushed finish with matte anti-scratch polyurethane wear layer',
  },

  // =========================================================================
  // 2. STONE GRAIN ("Realistic stone texture, durable and elegant")
  // =========================================================================
  {
    id: 'stone-pearl-white',
    name: 'Pearl White Stone',
    description:
      'Light pearl limestone texture with delicate mineral grain, soft micro-fossil variations, and durable wear resistance.',
    price: 950,
    category: 'Stone Grain',
    color: '#dededc',
    badge: 'Natural Stone',
    specDetail: 'Realistic stone embossed texture, 6.0mm stone plastic composite, 100% waterproof',
  },
  {
    id: 'stone-mist-grey',
    name: 'Mist Grey Slate',
    description:
      'Balanced neutral mist grey stone texture with fine organic cleft relief, offering durable and elegant residential style.',
    price: 1150,
    category: 'Stone Grain',
    color: '#9a9c9b',
    badge: 'Durable & Elegant',
    specDetail: 'Textured natural slate relief on heavy mineral composite core, R10 anti-slip',
  },
  {
    id: 'stone-basalt-charcoal',
    name: 'Basalt Charcoal Stone',
    description:
      'Dark volcanic basalt charcoal stone with fine mineral fissures and micro-textured matte surface for refined warmth.',
    price: 1350,
    category: 'Stone Grain',
    color: '#585959',
    badge: 'Basalt Rock',
    specDetail: 'High-density mineral core, matte scratch-resistant polyurethane finish',
  },
  {
    id: 'stone-midnight-granite',
    name: 'Midnight Nero Granite',
    description:
      'Deep midnight granite with dark graphite crystallization and subtle organic veining for bold architectural contrast.',
    price: 1500,
    category: 'Stone Grain',
    color: '#2c2e30',
    badge: 'Deep Mineral',
    specDetail: 'Commercial heavy-traffic wear layer, sound-absorbing IXPE acoustic underlayment',
  },

  // =========================================================================
  // 3. MARBLE GRAIN ("Luxury marble look, refined and stylish")
  // =========================================================================
  {
    id: 'marble-calacatta-white',
    name: 'Calacatta White Marble',
    description:
      'Luminous pure white Italian marble featuring soft flowing grey dramatic veins and refined high-end residential presence.',
    price: 1450,
    category: 'Marble Grain',
    color: '#f3f4f6',
    badge: 'Luxury Marble',
    specDetail: 'Large format rectified luxury vinyl marble slab with high-clarity wear layer',
  },
  {
    id: 'marble-carrara-silver',
    name: 'Carrara Silver Marble',
    description:
      'Classic Carrara silver marble with delicate cloudy feathered veining, offering refined and stylish European elegance.',
    price: 1550,
    category: 'Marble Grain',
    color: '#cfd3d8',
    badge: 'Refined & Stylish',
    specDetail: 'Satin gloss protective glaze, stain-shield nano-coating, 100% waterproof',
  },
  {
    id: 'marble-nero-marquina',
    name: 'Nero Marquina Black Marble',
    description:
      'Dramatic Spanish Nero Marquina black marble with high-contrast striking white lightning veins for sophisticated luxury.',
    price: 1850,
    category: 'Marble Grain',
    color: '#16181c',
    badge: 'Striking Luxury',
    specDetail: 'Ultra-durable polished stone composite tile with high-definition mineral print',
  },
  {
    id: 'marble-golden-vein',
    name: 'Imperial Gold Vein Marble',
    description:
      'Warm creamy ivory marble base adorned with dynamic honey-gold and caramel architectural veining for a bespoke luxury ambiance.',
    price: 1750,
    category: 'Marble Grain',
    color: '#f6f1e5',
    badge: 'Gold Luxury',
    specDetail: 'Rectified luxury tile with subtle amber mica highlights and satin wear layer',
  },

  // =========================================================================
  // 4. SOLID COLOR ("Pure and clean surface, simple and modern")
  // =========================================================================
  {
    id: 'solid-pure-white',
    name: 'Pure Minimalist White',
    description:
      'Pure, immaculate white seamless matte surface, creating an expansive, ultra-bright architectural gallery floor.',
    price: 650,
    category: 'Solid Color',
    color: '#fafafa',
    badge: 'Pure & Clean',
    specDetail: 'Uniform solid color composite with anti-stain matte UV fluorocarbon topcoat',
  },
  {
    id: 'solid-warm-cream',
    name: 'Warm Sand Cream',
    description:
      'Gentle warm sand and ivory cream solid surface that harmonizes softly with light natural timber and soft textiles.',
    price: 750,
    category: 'Solid Color',
    color: '#ded4c5',
    badge: 'Soft Neutral',
    specDetail: 'Micro-textured satin solid surface, warm underfoot touch, sound-dampening core',
  },
  {
    id: 'solid-light-grey',
    name: 'Architectural Slate Grey',
    description:
      'Modern architectural mid-tone grey with uniform satin surface, offering simple, modern, and versatile sophistication.',
    price: 850,
    category: 'Solid Color',
    color: '#a9acad',
    badge: 'Simple & Modern',
    specDetail: 'Commercial grade solid wear surface, Class B1 fire rated, zero VOC emissions',
  },
  {
    id: 'solid-charcoal-anthracite',
    name: 'Dark Graphite Anthracite',
    description:
      'Deep matte charcoal anthracite solid surface delivering clean monochrome contrast to bright minimalist walls.',
    price: 950,
    category: 'Solid Color',
    color: '#3a3d40',
    badge: 'Monochrome',
    specDetail: 'Heavy-traffic scratch-shield coating with integrated thermal barrier',
  },

  // =========================================================================
  // 5. CEMENT LOOK ("Industrial cement style, modern and versatile")
  // =========================================================================
  {
    id: 'cement-chalk-white',
    name: 'Chalk White Concrete',
    description:
      'Light polished chalk cement screed with soft artisan trowel variations and subtle industrial modern warmth.',
    price: 1050,
    category: 'Cement Look',
    color: '#e2e2e0',
    badge: 'Polished Screed',
    specDetail: 'Micro-cement replica with natural trowel movement and matte urethane sealant',
  },
  {
    id: 'cement-urban-grey',
    name: 'Urban Concrete Grey',
    description:
      'Classic raw urban concrete screed with authentic micro-aggregate texture and contemporary loft character.',
    price: 1250,
    category: 'Cement Look',
    color: '#9a9a99',
    badge: 'Modern & Versatile',
    specDetail: 'Textured industrial cement composite plank with sound-deadening cork underlay',
  },
  {
    id: 'cement-cast-slate',
    name: 'Cast Industrial Slate',
    description:
      'Deep industrial cast concrete slate with textured mineral clouding and subtle artisanal burnished sheen.',
    price: 1350,
    category: 'Cement Look',
    color: '#636465',
    badge: 'Industrial Style',
    specDetail: 'Heavy-duty industrial wear layer with authentic concrete surface relief',
  },
  {
    id: 'cement-dark-obsidian',
    name: 'Dark Obsidian Cement',
    description:
      'Dark moody charcoal industrial cement screed with deep matte finish for edgy contemporary architecture.',
    price: 1450,
    category: 'Cement Look',
    color: '#353738',
    badge: 'Dark Industrial',
    specDetail: 'Abrasion-resistant industrial composite with seamless joint aesthetic',
  },

  // =========================================================================
  // 6. PATTERNED ("Creative patterns, unique and artistic")
  // =========================================================================
  {
    id: 'pattern-floral-encaustic',
    name: 'Floral Star Encaustic Tile',
    description:
      'Soft neutral greige and cream geometric floral star encaustic motif, imparting vintage Mediterranean creative charm.',
    price: 1650,
    category: 'Patterned',
    color: '#d8d2c7',
    badge: 'Creative Pattern',
    specDetail: 'Precision patterned encaustic tile composite with stain-proof matte glaze',
  },
  {
    id: 'pattern-botanical-rosette',
    name: 'Botanical Rosette Encaustic',
    description:
      'Classic black and ivory botanical rosette tile pattern with delicate floral star medallions, unique and artistic.',
    price: 1800,
    category: 'Patterned',
    color: '#f1ede4',
    badge: 'Unique & Artistic',
    specDetail: 'High-definition Victorian encaustic geometric reproduction with non-slip R10 rating',
  },
  {
    id: 'pattern-chevron-parquet',
    name: 'Chevron Oak Parquet',
    description:
      'Warm golden oak wood planks laid in a classic geometric chevron / herringbone parquet pattern with natural depth.',
    price: 1950,
    category: 'Patterned',
    color: '#a87848',
    badge: 'Heritage Parquet',
    specDetail: 'French chevron parquet wood composite with authentic micro-beveled plank seams',
  },
  {
    id: 'pattern-geometric-trellis',
    name: 'Moroccan Geometric Trellis',
    description:
      'Bold black geometric quatrefoil crosses and diamond trellis motif on crisp off-white ceramic field.',
    price: 1850,
    category: 'Patterned',
    color: '#f7f6f2',
    badge: 'Moroccan Trellis',
    specDetail: 'Artistic geometric artisan tile with UV-cured scratch resistant shield',
  },
];

// =========================================================================
// 5. LIGHTING & ELECTRICAL SYSTEMS
// =========================================================================
export const LIGHTING_OPTIONS: CustomizationOptionItem<LightingPackageId>[] = [
  {
    id: 'standard-recessed',
    name: 'Architectural Recessed LED Downlights',
    description:
      'Flush-mounted anti-glare warm white (3000K) LED downlights positioned for balanced interior illumination.',
    price: 0,
    category: 'Lighting System',
    color: '#fef08a',
    badge: 'Standard',
    specDetail: 'CRI 95+, 12W deep recessed spot array, flicker-free dimmable driver',
  },
  {
    id: 'halo-strip-ambient',
    name: 'Halo Ambient LED & Exterior Soffit Glow',
    description:
      'Continuous indirect LED cove lighting tracing the ceiling perimeter, lower baseboards, and exterior roof overhang fascia.',
    price: 1650,
    category: 'Lighting System',
    color: '#f59e0b',
    badge: 'Ambient Glow',
    specDetail: '24V COB dotless LED linear strips, 2700K-4000K tunable white, hidden aluminum channel',
  },
  {
    id: 'architectural-luxe-smart',
    name: 'Full Smart Scene Lighting Suite',
    description:
      'Fully addressable smart lighting with capacitive glass touch panels, automated dusk-to-dawn exterior presets, and RGBW mood channels.',
    price: 2900,
    category: 'Lighting System',
    color: '#ec4899',
    badge: 'Smart Connected',
    specDetail: 'Zigbee/Matter wireless integration, magnetic low-voltage track fixtures',
  },
];

export const ELECTRICAL_OPTIONS: CustomizationOptionItem<ElectricalTierId>[] = [
  {
    id: 'standard-100a',
    name: 'Pre-Wired 100A Factory Service Center',
    description:
      'Factory installed distribution panel, tamper-resistant 110V/220V receptacles, dedicated high-draw appliance circuit, and external shore power plug.',
    price: 0,
    category: 'Electrical & Power',
    badge: 'Included',
    specDetail: 'Square D QO 100-amp load center, copper Romex wiring with grounding bar',
  },
  {
    id: 'smart-iot-200a',
    name: '200A Smart Load Center + USB-C PD',
    description:
      'Upgraded 200-amp service with integrated circuit-level energy monitoring, whole-home surge protection, and fast-charge USB-C PD wall ports.',
    price: 2150,
    category: 'Electrical & Power',
    badge: 'Energy Monitor',
    specDetail: 'Smart breaker panel with smartphone power analytics and bi-directional backup ready',
  },
  {
    id: 'off-grid-hybrid',
    name: 'Off-Grid Hybrid Power Prep',
    description:
      'Pre-plumbed conduits, heavy-gauge DC battery disconnect, automatic generator transfer switch, and hybrid inverter hookup hub.',
    price: 3800,
    category: 'Electrical & Power',
    badge: 'Off-Grid Ready',
    specDetail: 'Heavy gauge DC cabling, 50A automatic transfer switch, NEMA 3R outdoor enclosure',
  },
];

// =========================================================================
// 6. CABINETRY FINISHES
// =========================================================================
export const CABINETRY_OPTIONS: CustomizationOptionItem<CabinetryId>[] = [
  {
    id: 'matte-black',
    name: 'Matte Black Soft-Touch',
    description: 'Anti-fingerprint matte black Euro-style cabinets with integrated concealed J-pulls.',
    price: 0,
    category: 'Cabinetry',
    color: '#1e293b',
    badge: 'Standard',
    priceByModel: {
      'expandable-20ft': 0,
      'expandable-30ft': 0,
      'expandable-40ft': 0,
    },
  },
  {
    id: 'gloss-white',
    name: 'High-Gloss White Acrylic',
    description: 'Seamless high-gloss white finish reflecting natural light to open the space.',
    price: 450,
    category: 'Cabinetry',
    color: '#ffffff',
    priceByModel: {
      'expandable-20ft': 450,
      'expandable-30ft': 650,
      'expandable-40ft': 850,
      'studio': 400,
      'one-bedroom': 600,
      'two-bedroom': 800,
    },
  },
  {
    id: 'deep-forest-green',
    name: 'Deep Forest Green Matte',
    description: 'Custom #0D3512 forest green finish for a sophisticated, earthy kitchen aesthetic.',
    price: 850,
    category: 'Cabinetry',
    color: '#0D3512',
    badge: 'Custom Swatch',
    priceByModel: {
      'expandable-20ft': 850,
      'expandable-30ft': 1250,
      'expandable-40ft': 1650,
      'studio': 750,
      'one-bedroom': 1150,
      'two-bedroom': 1550,
    },
  },
  {
    id: 'peechit-navy',
    name: 'Peechit Navy Matte',
    description: 'Custom #000066 navy finish, providing a striking modern contrast.',
    price: 950,
    category: 'Cabinetry',
    color: '#000066',
    badge: 'Custom Swatch',
    priceByModel: {
      'expandable-20ft': 950,
      'expandable-30ft': 1350,
      'expandable-40ft': 1800,
      'studio': 850,
      'one-bedroom': 1250,
      'two-bedroom': 1700,
    },
  },
];

// =========================================================================
// 7. ACCESSORIES, HOME FURNISHINGS & SMART LIVING (Page 28, 44, 70)
// =========================================================================
export const MODULAR_ADDONS: AddonOptionItem[] = [
  // --- Factory Turnkey Modules & Furnishings (Page 28) ---
  {
    id: 'hasLuxuryBathPod',
    name: 'Integrated Waterproof Bath Pod',
    description:
      'Factory pre-molded seamless bathroom pod. Includes frameless glass shower with rainfall head, ceramic toilet, floating vanity cabinet with LED backlit mirror, and odorless floor drain.',
    price: 5800,
    category: 'Interior Modules',
    specDetail: 'Fiberglass waterproof shell, PEX hot/cold supply manifolds, odorless P-trap assembly',
    priceByModel: {
      'expandable-10ft': 146.5385, // Baseline yields GHC 1,905 at prevailing conversion rate
      '10ft': 146.5385,
      'expandable-20ft': 5800,
      'expandable-30ft': 6800,
      'expandable-40ft': 8500,
      'studio': 4900,
      'one-bedroom': 5800,
      'two-bedroom': 7500,
      'apple-cabin-ac01': 4900,
      'apple-cabin-ac02': 5800,
      'apple-cabin-ac03': 5800,
      'apple-cabin-ac04': 7500,
      'space-capsule-d2': 4600,
      'space-capsule-d5': 5400,
      'space-capsule-d7': 6200,
      'space-capsule-d8': 6800,
      'space-capsule-d9': 7500,
      'folding-z-type-20ft': 5400,
      'fast-assembly-20ft': 5400,
    },
  },
  {
    id: 'hasKitchenetteModule',
    name: 'L-Shaped Modular Kitchen Cabinet',
    description:
      'L-shaped quartz countertop with integrated under-mount stainless sink, pull-out faucet, 2-burner induction cooktop, soft-close Euro cabinetry, and under-counter refrigerator space.',
    price: 4800,
    category: 'Interior Modules',
    specDetail: 'Pre-plumbed PEX water lines, drain manifold, dedicated 30A appliance branch circuit',
    priceByModel: {
      'expandable-10ft': 3500,
      'expandable-20ft': 4800,
      'expandable-30ft': 6200,
      'expandable-40ft': 7600,
      'studio': 4200,
      'one-bedroom': 5600,
      'two-bedroom': 7200,
      'apple-cabin-ac01': 4200,
      'apple-cabin-ac02': 5600,
      'apple-cabin-ac03': 5600,
      'apple-cabin-ac04': 7200,
      'space-capsule-d2': 3800,
      'space-capsule-d5': 4900,
      'space-capsule-d7': 5800,
      'space-capsule-d8': 6500,
      'space-capsule-d9': 7200,
      'folding-z-type-20ft': 4600,
      'fast-assembly-20ft': 4600,
    },
  },
  {
    id: 'hasLuxuryBedSuite',
    name: 'Architectural Sleeping Suite',
    description:
      'Designer-curated sleeping suite with a floating cantilevered timber platform, luxury memory-foam hybrid mattress, quilted folded duvet, and integrated bedside nightstands.',
    price: 3200,
    category: 'Home Furnishings',
    specDetail: 'Floating plinth base, 12-inch memory foam hybrid mattress, linen bedding, reading sconces',
    priceByModel: {
      'expandable-20ft': 3200,
      'expandable-30ft': 3800,
      'expandable-40ft': 4500,
      'studio': 2900,
      'one-bedroom': 3500,
      'two-bedroom': 4200,
    },
  },
  {
    id: 'hasLivingSofa',
    name: 'Designer Living Room Sofa Suite',
    description:
      'Contemporary low-profile modular living sofa in durable stain-resistant textured fabric with high-density foam cushions and black steel legs.',
    price: 1350,
    category: 'Home Furnishings',
    specDetail: 'Scandinavian design sized to model living zone, stain-resistant polyester blend upholstery',
    priceByModel: {
      'expandable-20ft': 1350,
      'expandable-30ft': 1850,
      'expandable-40ft': 2400,
      'studio': 1100,
      'one-bedroom': 1650,
      'two-bedroom': 2200,
    },
  },
  {
    id: 'hasRelaxationChair',
    name: 'Rounded Relaxation Lounge Chair',
    description:
      'Sculpted 360° swivel rounded boucle cocoon armchair with curved wraparound armrests, plush dome seat cushion, and contrast lumbar pillow.',
    price: 480,
    category: 'Home Furnishings',
    specDetail: '360° swivel steel plinth, sculpted boucle tub shell + lumbar throw cushion',
    priceByModel: {
      'expandable-10ft': 450,
      'expandable-20ft': 480,
      'expandable-30ft': 480,
      'expandable-40ft': 480,
      'shipping-container-20ft': 480,
      'shipping-container-40ft': 480,
      'studio': 480,
      'one-bedroom': 480,
      'two-bedroom': 480,
    },
  },
  {
    id: 'hasCurtains',
    name: 'Architectural Curtains & Venetian Blinds',
    description:
      'Custom-fitted window treatments across all perimeter windows — choose between Venetian Blind horizontal slats, Sheer Linen drapery, Blackout curtains, Dual-Layer tracks, or Roman Linen shades.',
    price: 420,
    category: 'Home Furnishings',
    specDetail: 'Fitted rails + hardware across all active windows (Venetian Blind, Sheer Linen, Blackout, Dual, or Roman)',
    priceByModel: {
      'expandable-10ft': 340,
      'expandable-20ft': 420,
      'expandable-30ft': 560,
      'expandable-40ft': 720,
      'shipping-container-20ft': 390,
      'shipping-container-40ft': 640,
      'studio': 420,
      'one-bedroom': 560,
      'two-bedroom': 720,
    },
  },
  {
    id: 'hasWardrobe',
    name: 'Custom Fitted Bedroom Wardrobe Suite',
    description:
      'Optional modular floor-to-ceiling wardrobes with integrated clothes hanging rails, shelves, soft-close drawers, and integrated LED lighting for private bedrooms.',
    price: 1100,
    category: 'Home Furnishings',
    specDetail: 'E0 eco-grade board, damping hinges and aluminum hanging rod sized to bedroom count',
    priceByModel: {
      'expandable-20ft': 1100,
      'expandable-30ft': 1600,
      'expandable-40ft': 2200,
      'studio': 950,
      'one-bedroom': 1400,
      'two-bedroom': 1950,
    },
  },
  {
    id: 'hasTvConsole',
    name: 'Television & Floating Media Console',
    description:
      'Wall-mounted 50-inch 4K Smart TV paired with a minimalist floating timber entertainment console with concealed cable management.',
    price: 950,
    category: 'Home Furnishings',
    specDetail: '50" 4K HDR Smart TV with HDMI hub + floating storage credenza',
    priceByModel: {
      'expandable-20ft': 950,
      'expandable-30ft': 1150,
      'expandable-40ft': 1350,
    },
  },
  {
    id: 'hasHvacMiniSplit',
    name: 'Ultra-Quiet Inverter Mini-Split HVAC',
    description:
      'High-efficiency heat pump providing whisper-quiet heating and air conditioning down to -15°F (-26°C), with smart WiFi mobile app control sized to cabin volume.',
    price: 2800,
    category: 'Climate & Comfort',
    specDetail: 'Inverter heat pump capacity matched to unit square footage, 22 SEER2 efficiency rating',
    priceByModel: {
      'expandable-20ft': 2800,
      'expandable-30ft': 3600,
      'expandable-40ft': 4600,
      'studio': 2500,
      'one-bedroom': 3200,
      'two-bedroom': 4200,
      'space-capsule-d2': 2400,
      'space-capsule-d5': 2900,
      'space-capsule-d7': 3400,
      'space-capsule-d8': 3800,
      'space-capsule-d9': 4400,
    },
  },
  {
    id: 'hasAirConditionerUnit',
    name: 'Air Conditioner Unit',
    description:
      'Dedicated high-efficiency split inverter air conditioner unit engineered for rapid cooling and dehumidification, featuring a whisper-quiet indoor blower and weatherproof outdoor condenser.',
    price: 1650,
    category: 'Climate & Comfort',
    specDetail: 'Inverter cooling-only split AC system, eco R32 refrigerant, anti-corrosion exterior condenser',
    priceByModel: {
      'expandable-10ft': 1250,
      '10ft': 1250,
      'expandable-20ft': 1650,
      '20ft': 1650,
      'expandable-30ft': 2200,
      '30ft': 2200,
      'expandable-40ft': 2850,
      '40ft': 2850,
      'studio': 1500,
      'one-bedroom': 1950,
      'two-bedroom': 2550,
      'apple-cabin-ac01': 1500,
      'apple-cabin-ac02': 1950,
      'apple-cabin-ac03': 2100,
      'apple-cabin-ac04': 2550,
      'space-capsule-d2': 1450,
      'space-capsule-d5': 1750,
      'space-capsule-d7': 2050,
      'space-capsule-d8': 2350,
      'space-capsule-d9': 2650,
      'folding-z-type-20ft': 1550,
      'fast-assembly-20ft': 1550,
    },
  },
  {
    id: 'hasSolarBattery3kw',
    name: 'Solar Power System 3kW + 5kWh Battery',
    description:
      'Essential hybrid rooftop solar power kit paired with a 5kWh 48V LiFePO4 battery bank and 3kW MPPT inverter to power lighting, Wi-Fi, refrigeration, and daily backup essentials.',
    price: 4200,
    category: 'Solar & Battery',
    specDetail: '3kW Monocrystalline Roof Panels + 5kWh LiFePO4 Battery Storage + 3kW Hybrid Inverter',
    priceByModel: {
      'expandable-10ft': 3600,
      '10ft': 3600,
      'expandable-20ft': 4200,
      '20ft': 4200,
      'expandable-30ft': 4600,
      '30ft': 4600,
      'expandable-40ft': 4900,
      '40ft': 4900,
      'studio': 3900,
      'one-bedroom': 4200,
      'two-bedroom': 4600,
      'apple-cabin-ac01': 3900,
      'apple-cabin-ac02': 4200,
      'apple-cabin-ac03': 4300,
      'apple-cabin-ac04': 4600,
      'space-capsule-d2': 3800,
      'space-capsule-d5': 4100,
      'space-capsule-d7': 4400,
      'space-capsule-d8': 4600,
      'space-capsule-d9': 4900,
      'folding-z-type-20ft': 4000,
      'fast-assembly-20ft': 4000,
    },
  },
  {
    id: 'hasSolarBattery6kw',
    name: 'Solar Power System 6kW + 10kWh Battery',
    description:
      'Whole-home hybrid solar energy package featuring a 6kW N-Type PV array, 10kWh rack-mounted LiFePO4 battery bank, and 6kW pure sine-wave inverter capable of running AC and household appliances.',
    price: 7800,
    category: 'Solar & Battery',
    specDetail: '6kW High-Efficiency N-Type Solar Array + 10kWh LiFePO4 Battery Bank + 6kW Hybrid Inverter',
    priceByModel: {
      'expandable-10ft': 6800,
      '10ft': 6800,
      'expandable-20ft': 7800,
      '20ft': 7800,
      'expandable-30ft': 8400,
      '30ft': 8400,
      'expandable-40ft': 8900,
      '40ft': 8900,
      'studio': 7200,
      'one-bedroom': 7800,
      'two-bedroom': 8500,
      'apple-cabin-ac01': 7200,
      'apple-cabin-ac02': 7800,
      'apple-cabin-ac03': 8100,
      'apple-cabin-ac04': 8500,
      'space-capsule-d2': 7000,
      'space-capsule-d5': 7500,
      'space-capsule-d7': 8000,
      'space-capsule-d8': 8400,
      'space-capsule-d9': 8900,
      'folding-z-type-20ft': 7600,
      'fast-assembly-20ft': 7600,
    },
  },
  {
    id: 'hasSolarBattery10kw',
    name: 'Solar Power System 10kW + 20kWh Battery',
    description:
      'Full off-grid autonomy solar power plant with a 10kW bifacial PV roof array, dual 20kWh LiFePO4 battery storage wall, and 10kW split-phase inverter for multi-day energy independence.',
    price: 12900,
    category: 'Solar & Battery',
    specDetail: '10kW Bifacial Solar Array + 20kWh Dual LiFePO4 Storage + 10kW Split-Phase Inverter',
    priceByModel: {
      'expandable-10ft': 11500,
      '10ft': 11500,
      'expandable-20ft': 12900,
      '20ft': 12900,
      'expandable-30ft': 13500,
      '30ft': 13500,
      'expandable-40ft': 14200,
      '40ft': 14200,
      'studio': 12200,
      'one-bedroom': 12900,
      'two-bedroom': 13800,
      'apple-cabin-ac01': 12200,
      'apple-cabin-ac02': 12900,
      'apple-cabin-ac03': 13200,
      'apple-cabin-ac04': 13800,
      'space-capsule-d2': 11900,
      'space-capsule-d5': 12500,
      'space-capsule-d7': 13100,
      'space-capsule-d8': 13600,
      'space-capsule-d9': 14200,
      'folding-z-type-20ft': 12600,
      'fast-assembly-20ft': 12600,
    },
  },
  {
    id: 'hasPatioDeck',
    name: 'Front Entry Composite Patio Deck & Lounge',
    description:
      'Optional modular front outdoor patio platform matching your cabin footprint with WPC composite decking, concrete leveling piers, entry steps, tempered glass balustrade, and outdoor lounge furnishings.',
    price: 1900,
    category: 'Outdoor Living',
    specDetail: 'WPC composite patio deck, access steps, glass balustrade & outdoor lounge seating',
    priceByModel: {
      'expandable-10ft': 1200,
      '10ft': 1200,
      'expandable-20ft': 1900,
      '20ft': 1900,
      'expandable-30ft': 2600,
      '30ft': 2600,
      'expandable-40ft': 3300,
      '40ft': 3300,
      'studio': 1650,
      'one-bedroom': 2350,
      'two-bedroom': 3050,
    },
  },
  {
    id: 'hasExteriorPergolaDeck',
    name: 'Front Entry Aluminum Louvered Pergola',
    description:
      'Optional heavy-duty powder-coated aluminum pergola canopy with structural columns, overhead box beams, perimeter warm LED lighting, and adjustable sun-shading louvers.',
    price: 2100,
    category: 'Outdoor Living',
    specDetail: 'Powder-coated aluminum pergola canopy with adjustable louvers, corner gussets & perimeter LEDs',
    priceByModel: {
      'expandable-10ft': 1300,
      '10ft': 1300,
      'expandable-20ft': 2100,
      '20ft': 2100,
      'expandable-30ft': 2800,
      '30ft': 2800,
      'expandable-40ft': 3500,
      '40ft': 3500,
      'studio': 1850,
      'one-bedroom': 2550,
      'two-bedroom': 3250,
    },
  },

  // --- Smart Living & AI Intelligence System (Page 44, 70) ---
  {
    id: 'hasSmartControlPanel',
    name: '01 Intelligent Central Control Panel',
    description:
      'Central in-wall capacitive glass touchscreen panel controlling all room lights, climate, motorized curtains, scenes, and music from a single unified hub.',
    price: 750,
    category: 'Smart Living',
    specDetail: '10.1-inch IPS high-resolution touchscreen, Zigbee/Matter gateway, voice command support',
    priceByModel: {
      'expandable-20ft': 750,
      'expandable-30ft': 850,
      'expandable-40ft': 950,
    },
  },
  {
    id: 'hasSoundSystem',
    name: '02 Integrated Bluetooth Hi-Fi Sound System',
    description:
      'Ceiling-recessed high-fidelity stereo speakers with built-in Bluetooth 5.2 amplifier, delivering rich acoustic surround sound throughout the cabin.',
    price: 850,
    category: 'Smart Living',
    specDetail: 'Dual 6.5-inch 80W kevlar cone ceiling speakers, Class-D digital amplifier, optical/aux in',
    priceByModel: {
      'expandable-20ft': 850,
      'expandable-30ft': 1150,
      'expandable-40ft': 1450,
    },
  },
  {
    id: 'hasBreakfastBar',
    name: '05 Modern Breakfast Bar / Island Counter',
    description:
      'Cantilevered waterfall quartz dining island counter with integrated 110V/220V pop-up power tower and seating for barstools sized to kitchenette return.',
    price: 950,
    category: 'Interior Modules',
    specDetail: 'Solid quartz slab top with metal support frame sized to unit kitchen footprint',
    priceByModel: {
      'expandable-20ft': 950,
      'expandable-30ft': 1350,
      'expandable-40ft': 1750,
    },
  },
  {
    id: 'hasFreshAirSystem',
    name: '10 Fresh-Air Ventilation System with Heat Recovery',
    description:
      'Continuous balanced positive-pressure fresh air filtration system with HEPA H13 filters and sensible heat exchange, ensuring purified indoor air 24/7.',
    price: 1400,
    category: 'Climate & Comfort',
    specDetail: 'PM2.5 filtration efficiency >99%, silent dual-centrifugal motor, airflow volume scaled to unit size',
    priceByModel: {
      'expandable-20ft': 1400,
      'expandable-30ft': 1900,
      'expandable-40ft': 2500,
    },
  },
  {
    id: 'hasElectricBlinds',
    name: '09 Motorized Automatic Curtains / Electric Blinds',
    description:
      'Motorized floor-to-ceiling drapery track for all panoramic glass walls. Whisper-drive motor with remote, wall switch, and smart schedule integration.',
    price: 1600,
    category: 'Smart Living',
    specDetail: 'Rechargeable lithium battery motorized track, ultra-quiet drive (<30dB), complete window package',
    priceByModel: {
      'expandable-20ft': 1600,
      'expandable-30ft': 2400,
      'expandable-40ft': 3200,
      'studio': 1400,
      'one-bedroom': 2100,
      'two-bedroom': 2900,
    },
  },
  {
    id: 'hasUnderfloorHeating',
    name: '12 Electric Underfloor Radiant Heating',
    description:
      'Ultra-thin carbon crystal underfloor radiant heating mats installed beneath the SPC flooring. Provides gentle, even warmth scaled to square footage.',
    price: 1900,
    category: 'Climate & Comfort',
    specDetail: 'Far-infrared carbon crystal heating film (180W/m²), dual temperature sensor thermostat, full area coverage',
    priceByModel: {
      'expandable-20ft': 1900,
      'expandable-30ft': 2800,
      'expandable-40ft': 3600,
      'studio': 1450,
      'one-bedroom': 2250,
      'two-bedroom': 3100,
    },
  },
  {
    id: 'hasSkylight',
    name: '13 Starry Starlight Skylight with Motorized Blind',
    description:
      'Ceiling panoramic tempered glass skylight with motorized electric blackout shade. View the night stars and clouds directly from bed.',
    price: 2200,
    category: 'Smart Living',
    specDetail: 'Tempered laminated double glass, rain-sensor auto-close, motorized honeycomb blind',
    priceByModel: {
      'expandable-20ft': 2200,
      'expandable-30ft': 2600,
      'expandable-40ft': 3200,
    },
  },
  {
    id: 'hasProjectionScreen',
    name: '14 Automatic Drop-Down Projection Screen / Home Cinema',
    description:
      'Ceiling-recessed motorized 100-inch ambient light rejecting (ALR) projector screen that drops down automatically at the touch of a button.',
    price: 1350,
    category: 'Smart Living',
    specDetail: '100-inch 16:9 motorized tensioned ALR screen, tubular quiet motor, wireless remote sync',
    priceByModel: {
      'expandable-20ft': 1350,
      'expandable-30ft': 1450,
      'expandable-40ft': 1550,
    },
  },
  {
    id: 'hasSmartDoorLock',
    name: 'Biometric Smart Access Control Door Lock',
    description:
      'Commercial-grade broken bridge entry lock with semiconductor fingerprint sensor, digital anti-peep keypad, RFID keycard, and mobile app unlocking.',
    price: 950,
    category: 'Smart Living',
    specDetail: 'Multi-point deadbolt locking mechanism with tamper alarm, backup mechanical keys',
    priceByModel: {
      'expandable-20ft': 950,
      'expandable-30ft': 950,
      'expandable-40ft': 950,
    },
  },
  {
    id: 'hasBioDigester',
    name: 'Advanced Off-Grid Aerobic Bio-Digester Unit',
    description:
      'Self-contained, odorless aerobic bio-digester unit for complete blackwater and greywater processing. Ideal for off-grid and remote glamping sites.',
    price: 4500,
    category: 'Utilities & Off-Grid',
    specDetail: 'Tri-chamber polyethylene tank, aerator pump (110V/15W), active carbon filter stack',
    priceByModel: {
      'expandable-20ft': 4500,
      'expandable-30ft': 5200,
      'expandable-40ft': 5900,
    },
  },
  {
    id: 'hasSatelliteInternet',
    name: 'Starlink Satellite Internet & Roof Mount Kit',
    description:
      'Roof-mounted rectangular phased-array Starlink satellite terminal on an anchored 4-legged X-frame mast with weatherproof IP67 coaxial roof pass-through and pre-wired indoor Wi-Fi 6 mesh router.',
    price: 1250,
    category: 'Smart Living',
    specDetail: 'IP67 Rectangular Phased-Array Dish + 4-Legged X-Frame Mast + Roof Gland + Dual-Band Wi-Fi 6 Hub',
    priceByModel: {
      'expandable-10ft': 1150,
      '10ft': 1150,
      'expandable-20ft': 1250,
      '20ft': 1250,
      'expandable-30ft': 1350,
      '30ft': 1350,
      'expandable-40ft': 1450,
      '40ft': 1450,
      'studio': 1250,
      'one-bedroom': 1350,
      'two-bedroom': 1450,
      'apple-cabin-ac01': 1250,
      'apple-cabin-ac02': 1350,
      'apple-cabin-ac03': 1390,
      'apple-cabin-ac04': 1450,
      'space-capsule-d2': 1290,
      'space-capsule-d5': 1350,
      'space-capsule-d7': 1390,
      'space-capsule-d8': 1450,
      'space-capsule-d9': 1490,
      'folding-z-type-20ft': 1200,
      'fast-assembly-20ft': 1200,
    },
  },
];

// =========================================================================
// 8. DOUBLE-WING EXPANDABLE HOUSE FLOOR PLANS ("CUSTOMIZE YOUR LAYOUT")
// Space Planning for the Way You Live (10FT, 20FT, 30FT, 40FT)
// =========================================================================
export const FLOOR_PLAN_OPTIONS: FloorPlanOption[] = [
  {
    id: '10ft-1bed',
    name: '1 Bedroom, 1 Restroom (Optional), 1 Living Room',
    tagline: '10FT Dedicated Fixed 1-Bedroom Architecture',
    bedrooms: 1,
    bathrooms: 1,
    livingRooms: 1,
    description:
      'Engineered exclusively for the 10FT Double-Wing Expandable House (195 sq ft / 18 m²). Features a private master bedroom in the right wing, central open entryway with optional plumbed bath pod, and an optional L-shaped gourmet kitchenette with dining area in the left wing. Non-configurable to preserve open living comfort.',
    price: 0,
    isAvailable: true,
    isActive: true,
    availableModels: ['expandable-10ft'],
    priceByModel: {
      'expandable-10ft': 0,
      '10ft': 0,
    },
    badge: '10FT Dedicated (Fixed 1-Bed)',
    recommendedFor: 'Backyard ADU, guest suite, home studio office, rental property, and micro-living',
    features: [
      'Private Master Bedroom Suite in Right Wing with Casement Window',
      'Optional "L"-Shaped Gourmet Kitchenette with Quartz Countertop & Induction Cooktop',
      'Optional Plumbed Central Bathroom Pod in Transport Core',
      'Open Central Foyer with Double Glass Patio Sliding Doors',
      'Fixed Non-Partitioned 1-Bed Footprint (No Multi-Bedroom Configuration)',
    ],
  },
  {
    id: '2-bed-1-bath',
    name: '2 Bedrooms, 1 Restroom, 1 Living Room',
    tagline: 'Executive Family Suite - Master & Guest Wing',
    bedrooms: 2,
    bathrooms: 1,
    livingRooms: 1,
    description:
      'Two private bedrooms along the right wing with a full left-wing living lounge featuring a 3-seater sofa, coffee table, rug, media console, and corner kitchenette.',
    price: 0,
    isAvailable: true,
    isActive: true,
    availableModels: ['expandable-20ft', 'expandable-30ft', 'expandable-40ft'],
    priceByModel: {
      'expandable-20ft': 0,
      '20ft': 0,
      'expandable-30ft': 0,
      '30ft': 0,
      'expandable-40ft': 0,
      '40ft': 0,
    },
    badge: 'Standard Included',
    recommendedFor: 'Couples, small families, and vacation guest houses',
    features: [
      '2 Private Right-Wing Bedrooms (Queen + Full)',
      'Full Left-Wing Living Lounge & TV Zone',
      'Plumbed Central Bathroom Pod in Transport Spine',
      'Corner Kitchenette & Prep Counter',
      'Spacious Central Corridor & Dining Nook',
    ],
  },
  {
    id: '3-bed-split-1-bath',
    name: '3 Bedrooms, 1 Restroom, 1 Living Room',
    tagline: 'Dual-Wing Split Layout - Maximum Bedroom Utility',
    bedrooms: 3,
    bathrooms: 1,
    livingRooms: 1,
    description:
      'Three private bedrooms with dedicated doors and windows. On 40ft models, all three bedrooms are arranged along the right wing (one per side window bay), leaving an expansive 11.8m Great Room on the left.',
    price: 1200,
    isAvailable: true,
    isActive: true,
    availableModels: ['expandable-20ft', 'expandable-30ft', 'expandable-40ft'],
    priceByModel: {
      'expandable-20ft': 1200,
      '20ft': 1200,
      'expandable-30ft': 1200,
      '30ft': 1200,
      'expandable-40ft': 1200,
      '40ft': 1200,
    },
    badge: 'Popular 3-Bed',
    recommendedFor: 'Families with children, co-living, and rental properties',
    features: [
      '3 Separate Enclosed Bedrooms with Private Doors',
      'Dedicated Windows per Bedroom on 40FT Flagship',
      'Top-Left Kitchen & Refrigerator Nook',
      'Direct Central Restroom Pod Access',
      'Optimized Sleeping Capacity (Up to 6 guests)',
    ],
  },
  {
    id: '3-bed-kitchen-lounge',
    name: '3 Bedrooms, 1 Restroom, 1 Living Room',
    tagline: 'Lounge Suite - Peninsula Kitchen & Living Area',
    bedrooms: 3,
    bathrooms: 1,
    livingRooms: 1,
    description:
      'Three bedrooms with an architectural kitchen counter divider creating an intimate front living room lounge. On 40ft models, features a rear master suite, two guest wings, and full peninsula bar.',
    price: 1400,
    isAvailable: true,
    isActive: true,
    availableModels: ['expandable-20ft', 'expandable-30ft', 'expandable-40ft'],
    priceByModel: {
      'expandable-20ft': 1400,
      '20ft': 1400,
      'expandable-30ft': 1400,
      '30ft': 1400,
      'expandable-40ft': 1400,
      '40ft': 1400,
    },
    badge: 'Architectural Split',
    recommendedFor: 'Modern family living with dedicated socializing space',
    features: [
      '3 Private Bedrooms (Quiet Master + Guest Wings)',
      'Integrated Peninsula Counter Divider Wall & Bar',
      'Front-Left Intimate Living Lounge with Sofa & Table',
      'Aligned with 3 Side Window Bays on 40FT Flagship',
      'Convenient Central Bath Access',
    ],
  },
  {
    id: '1-bed-grand-dining',
    name: '1 Bedroom, 1 Restroom, 1 Living Room',
    tagline: "Grand Dining & Entertainer's Great Room",
    bedrooms: 1,
    bathrooms: 1,
    livingRooms: 1,
    description:
      'A luxurious open-concept layout with a single expansive master bedroom suite at rear-right, dedicating the entire core and left wing to an 8-person banquet dining table and entertaining lounge.',
    price: 850,
    isAvailable: true,
    isActive: true,
    availableModels: ['expandable-20ft', 'expandable-30ft', 'expandable-40ft'],
    priceByModel: {
      'expandable-20ft': 850,
      '20ft': 850,
      'expandable-30ft': 850,
      '30ft': 850,
      'expandable-40ft': 850,
      '40ft': 850,
    },
    badge: 'Entertainer Suite',
    recommendedFor: 'Hosts, executive retreats, clubhouses, and luxury singles/couples',
    features: [
      'Expansive Open-Concept Great Room Lounge',
      'Full 8-Person Banquet Dining Table & Chairs',
      'Private Rear-Right Master Bedroom Retreat',
      'Gourmet Wall Kitchenette & Prep Counter',
      'Unobstructed Panoramic Sightlines',
    ],
  },
  {
    id: '1-bed-studio-suite',
    name: '1 Bedroom, 1 Restroom, 1 Living Room',
    tagline: 'Studio Kitchen & Dedicated Workstation Suite',
    bedrooms: 1,
    bathrooms: 1,
    livingRooms: 1,
    description:
      "Generous master bedroom occupying the right wing with private study desk and wardrobe, paired with a full chef's kitchen at top-left, 4-person dining table, and cozy living zone.",
    price: 650,
    isAvailable: true,
    isActive: true,
    availableModels: ['expandable-20ft', 'expandable-30ft', 'expandable-40ft'],
    priceByModel: {
      'expandable-20ft': 650,
      '20ft': 650,
      'expandable-30ft': 650,
      '30ft': 650,
      'expandable-40ft': 650,
      '40ft': 650,
    },
    badge: 'Executive Worksuite',
    recommendedFor: 'Remote professionals, long-term residential living, and studio creators',
    features: [
      'Executive Master Bedroom + Integrated Work Desk',
      "Complete Chef Kitchen & Long Prep Counter",
      'Dedicated 4-Person Dining Nook',
      'Media Credenza & Entertainment Center',
      'Seamless Open-Plan Circulation Flow',
    ],
  },
  {
    id: '4-bed-quad-suite',
    name: '4 Bedrooms, 1 Restroom',
    tagline: 'Quad Suite - Maximum Sleeping Capacity',
    bedrooms: 4,
    bathrooms: 1,
    livingRooms: 0,
    description:
      'Four private enclosed bedrooms. On 40ft models, three private bedroom suites span the right wing (one per side window bay) and a fourth private bedroom suite occupies the front-left bay, paired with a full living room lounge, chef\'s kitchen, and dining area. On 20ft models, 4 symmetrical private rooms flank the central hallway.',
    price: 1800,
    isAvailable: true,
    isActive: true,
    availableModels: ['expandable-20ft', 'expandable-30ft', 'expandable-40ft'],
    priceByModel: {
      'expandable-20ft': 1800,
      '20ft': 1800,
      'expandable-30ft': 1800,
      '30ft': 1800,
      'expandable-40ft': 1800,
      '40ft': 1800,
    },
    badge: 'Max Occupancy (4 Bed)',
    recommendedFor: 'Workforce accommodation, large families, glamping retreats, and rental yield',
    features: [
      '4 Fully Independent Private Enclosed Bedrooms',
      '40ft Model: 3 Right Wing Bedrooms + 4th Left Bedroom & Living/Dining',
      'Dedicated Exterior Window for Every Bedroom (Aligned with 3-Bay Side Windows)',
      'Central Spine Corridor with Private Hinged Door Access',
      'Accommodates 4–8 Persons with Maximized Rental Yield',
    ],
  },

  // =========================================================================
  // TRADITIONAL SHIPPING CONTAINER FLOOR PLANS (20FT & 40FT)
  // =========================================================================
  {
    id: 'container-base-shell',
    name: 'Base Option (Turnkey Container Studio)',
    tagline: 'Base Included ($0) · Windows, Doors, Kitchen, Toilet & Bath, Electricals, Plumbing, Walls & Floor',
    bedrooms: 0,
    bathrooms: 1,
    livingRooms: 1,
    description:
      'Turnkey open-plan shipping container base model complete with architectural windows, glazed front entry door & twin end cargo doors, detailed L-shaped quartz kitchenette, enclosed toilet & bath pod, factory electricals, pre-plumbed PEX lines, insulated interior walls, and finished flooring. Ready to live or work—add bedrooms, sofa, pergola, or patio anytime.',
    price: 0,
    isAvailable: true,
    isActive: true,
    availableModels: ['shipping-container-20ft', 'shipping-container-40ft'],
    priceByModel: {
      'shipping-container-20ft': 0,
      'shipping-container-40ft': 0,
    },
    badge: 'Base Option ($0 Included)',
    recommendedFor: 'Turnkey open studio, ADU, office suite, or customizable base home with kitchen, bath, windows & MEP done',
    features: [
      'Perimeter Windows, Glazed Entry Door & Twin End Cargo Doors Installed',
      'Detailed L-Shaped Quartz Kitchenette + Enclosed Toilet, Vanity & Walk-In Shower',
      '100A Electrical Panel, Conduit, LED Lights & Pre-Plumbed PEX/Drain Manifold',
      'Insulated Interior Walls & Finished Flooring (No Bedrooms or Loose Furniture)',
      'Included at $0 — Add Bedrooms, Sofa, Pergola, or Patio À La Carte',
    ],
  },
  {
    id: 'container-1bed-studio',
    name: '1 Bedroom, Kitchen, Toilet & Bath Studio',
    tagline: '20FT & 40FT Container · 1 Private Bedroom, L-Shaped Kitchen, Toilet & Bath',
    bedrooms: 1,
    bathrooms: 1,
    livingRooms: 1,
    description:
      'Complete 1-bedroom container home with an enclosed master sleeping suite, separate toilet & rainfall shower bathroom pod, detailed L-shaped quartz kitchen counter with workstation sink, oven & induction cooktop, and compact dining/living zone with zero overlap.',
    price: 950,
    isAvailable: true,
    isActive: true,
    availableModels: ['shipping-container-20ft', 'shipping-container-40ft'],
    priceByModel: {
      'shipping-container-20ft': 950,
      'shipping-container-40ft': 1200,
    },
    badge: '1 Bed · Kitchen · Bath',
    recommendedFor: '20FT & 40FT tiny home, backyard guest suite, rental Airbnb cabin, and eco-lodges',
    features: [
      'Private Enclosed 1-Bedroom Suite with Acoustic Partition & Door',
      'Enclosed Restroom Pod with Porcelain Toilet, Vanity Sink & Walk-In Shower',
      'L-Shaped Quartz Kitchen with Workstation Sink, Built-In Oven & Induction Cooktop',
      'Aligned Front Glazed Entry Door & Perimeter Low-E Windows',
    ],
  },
  {
    id: 'container-1bed-lounge',
    name: '1 Bedroom, Kitchen, Toilet, Bath & Lounge',
    tagline: '1 Enclosed Bedroom, L-Shaped Kitchen, Toilet & Bath + Living Lounge',
    bedrooms: 1,
    bathrooms: 1,
    livingRooms: 1,
    description:
      'Full-featured 1-bedroom container residence with an enclosed private bedroom, dedicated toilet & walk-in bath compartment, detailed L-shaped quartz kitchen, and a front-facing loveseat lounge beneath natural daylight glazing.',
    price: 1250,
    isAvailable: true,
    isActive: true,
    availableModels: ['shipping-container-20ft', 'shipping-container-40ft'],
    priceByModel: {
      'shipping-container-20ft': 1250,
      'shipping-container-40ft': 1550,
    },
    badge: 'Executive 1-Bed Suite',
    recommendedFor: 'Full-time 20FT or 40FT residential living, hillside cabins, and executive studios',
    features: [
      'Enclosed Master Bedroom with Dedicated Doorway & Optional Wardrobe',
      'Separated Toilet, Vanity & Walk-In Shower Wet Bath Compartment',
      'L-Shaped Quartz Kitchen Opposite Front Loveseat Lounge & Walkway',
      'Clear 90cm+ Corridors & Zero Fixture Overlap Across 20FT/40FT Shells',
    ],
  },
  {
    id: 'container-2bed-split',
    name: '2 Bedrooms, 1 Restroom, 1 Living Lounge',
    tagline: '40FT Exclusive · Dual-End Private Bedrooms Flanking Central Lounge & Bath',
    bedrooms: 2,
    bathrooms: 1,
    livingRooms: 1,
    description:
      'Maximizes 40ft High-Cube capacity with two private bedrooms positioned at opposite ends for acoustic privacy, flanking a central living & L-shaped kitchenette foyer with an enclosed toilet & bath.',
    price: 1950,
    isAvailable: true,
    isActive: true,
    availableModels: ['shipping-container-40ft'],
    priceByModel: {
      'shipping-container-40ft': 1950,
    },
    badge: '40FT 2-Bed Layout',
    recommendedFor: 'Families, workforce lodging, twin-guest resort cabins, and 40FT rentals',
    features: [
      'Two Private End Bedrooms with Individual Interior Doors (40FT Only)',
      'Central Entry Foyer with L-Shaped Quartz Kitchen & Living Area',
      'Central Enclosed Bathroom with Toilet, Vanity & Walk-In Shower',
      'Supports Dual Side Windows + Rooftop Terrace Access',
    ],
  },
];

// =========================================================================
// 11. TRADITIONAL SHIPPING CONTAINER WINDOW SIZES & PER-WALL SLOTS
// =========================================================================
export interface ContainerWindowSizeSpec {
  id: ContainerWindowSize;
  name: string;
  shortLabel: string;
  dimensionsLabel: string;
  widthM: number;
  heightM: number;
  bottomOffset: number;
  price: number;
}

export const CONTAINER_WINDOW_SIZE_OPTIONS: ContainerWindowSizeSpec[] = [
  {
    id: 'none',
    name: 'Solid Corten Steel (No Window)',
    shortLabel: 'None',
    dimensionsLabel: 'Closed Steel',
    widthM: 0,
    heightM: 0,
    bottomOffset: 1.18,
    price: 0,
  },
  {
    id: 'compact',
    name: 'Compact Horizontal Vent',
    shortLabel: 'Compact',
    dimensionsLabel: '950 × 520 mm',
    widthM: 0.95,
    heightM: 0.52,
    bottomOffset: 1.56,
    price: 220,
  },
  {
    id: 'standard',
    name: 'Standard Architectural',
    shortLabel: 'Standard',
    dimensionsLabel: '1000 × 900 mm',
    widthM: 1.0,
    heightM: 0.9,
    bottomOffset: 1.18,
    price: 380,
  },
  {
    id: 'wide',
    name: 'Wide Landscape',
    shortLabel: 'Wide',
    dimensionsLabel: '1400 × 960 mm',
    widthM: 1.4,
    heightM: 0.96,
    bottomOffset: 1.14,
    price: 560,
  },
  {
    id: 'panoramic',
    name: 'Panoramic Full-Height',
    shortLabel: 'Panoramic',
    dimensionsLabel: '1400 × 1920 mm',
    widthM: 1.4,
    heightM: 1.92,
    bottomOffset: 0.24,
    price: 780,
  },
];

export type ContainerWindowSlotKey = keyof ContainerWindowsConfig;

export interface ContainerWindowSlotMeta {
  key: ContainerWindowSlotKey;
  wall: 'front' | 'back' | 'side';
  label: string;
  zoneHint20ft: string;
  zoneHint40ft: string;
  only40ft?: boolean;
}

export const CONTAINER_WINDOW_SLOTS: ContainerWindowSlotMeta[] = [
  {
    key: 'frontLeft',
    wall: 'front',
    label: 'Front Left Window (+Z)',
    zoneHint20ft: 'Bedroom 1 Front',
    zoneHint40ft: 'Bedroom 1 Front',
  },
  {
    key: 'frontCenter',
    wall: 'front',
    label: 'Front Center Window (+Z)',
    zoneHint20ft: 'Central Foyer',
    zoneHint40ft: 'Kitchen & Dining Front',
    only40ft: true,
  },
  {
    key: 'frontRight',
    wall: 'front',
    label: 'Front Right Window (+Z)',
    zoneHint20ft: 'Kitchen & Lounge Front',
    zoneHint40ft: 'East Lounge / Bed 2 Front',
  },
  {
    key: 'backLeft',
    wall: 'back',
    label: 'Back Left Window (-Z)',
    zoneHint20ft: 'Bedroom 1 Rear',
    zoneHint40ft: 'Bedroom 1 Rear',
  },
  {
    key: 'backCenter',
    wall: 'back',
    label: 'Back Center Window (-Z)',
    zoneHint20ft: 'Galley Rear',
    zoneHint40ft: 'Galley Kitchen Backsplash',
    only40ft: true,
  },
  {
    key: 'backRight',
    wall: 'back',
    label: 'Back Right Window (-Z)',
    zoneHint20ft: 'Galley Kitchen Backsplash',
    zoneHint40ft: 'East Lounge / Bed 2 Rear',
  },
  {
    key: 'sideLeft',
    wall: 'side',
    label: 'Left Side End Window (-X)',
    zoneHint20ft: 'West End Wall (Bedroom 1)',
    zoneHint40ft: 'West End Wall (Bedroom 1)',
  },
  {
    key: 'sideRight',
    wall: 'side',
    label: 'Right Side / Cargo End Window (+X)',
    zoneHint20ft: 'East Cargo Doors Inset',
    zoneHint40ft: 'East Cargo Doors Inset',
  },
];

export const hasActiveContainerWindows = (cw?: Partial<ContainerWindowsConfig>): boolean => {
  if (!cw) return false;
  return Boolean(
    (cw.frontLeft && cw.frontLeft !== 'none') ||
    (cw.frontCenter && cw.frontCenter !== 'none') ||
    (cw.frontRight && cw.frontRight !== 'none') ||
    (cw.backLeft && cw.backLeft !== 'none') ||
    (cw.backCenter && cw.backCenter !== 'none') ||
    (cw.backRight && cw.backRight !== 'none') ||
    (cw.sideLeft && cw.sideLeft !== 'none') ||
    (cw.sideRight && cw.sideRight !== 'none')
  );
};

export const resolveContainerWindowsConfig = (
  state: Pick<CustomizationState, 'modelId'> &
    Partial<
      Pick<
        CustomizationState,
        | 'floorPlan'
        | 'containerWindows'
        | 'hasKitchenetteModule'
        | 'hasLuxuryBathPod'
        | 'hasLuxuryBedSuite'
        | 'hasLivingSofa'
        | 'hasRelaxationChair'
        | 'hasWardrobe'
        | 'hasTvConsole'
      >
    >
): Required<ContainerWindowsConfig> => {
  const is40ft = state.modelId.includes('40ft');
  const cw = state.containerWindows;
  return {
    frontLeft: cw?.frontLeft ?? 'panoramic',
    frontCenter: is40ft ? (cw?.frontCenter ?? 'standard') : 'none',
    frontRight: cw?.frontRight ?? 'panoramic',
    backLeft: cw?.backLeft ?? 'standard',
    backCenter: is40ft ? (cw?.backCenter ?? 'compact') : 'none',
    backRight: cw?.backRight ?? (is40ft ? 'standard' : 'compact'),
    sideLeft: cw?.sideLeft ?? 'none',
    sideRight: cw?.sideRight ?? 'panoramic',
  };
};

export const getContainerWindowsExtraCost = (
  state: Pick<
    CustomizationState,
    | 'modelId'
    | 'floorPlan'
    | 'containerWindows'
    | 'hasKitchenetteModule'
    | 'hasLuxuryBathPod'
    | 'hasLuxuryBedSuite'
    | 'hasLivingSofa'
    | 'hasRelaxationChair'
    | 'hasWardrobe'
    | 'hasTvConsole'
  >
): number => {
  if (!state.modelId.includes('shipping-container')) return 0;
  const is40ft = state.modelId.includes('40ft');

  const resolved = resolveContainerWindowsConfig(state);
  const priceMap: Record<ContainerWindowSize, number> = {
    none: 0,
    compact: 220,
    standard: 380,
    wide: 560,
    panoramic: 780,
  };
  const includedFrontOuterCredit = priceMap.panoramic;
  const includedFrontCenterCredit = priceMap.standard;
  const includedBackSideCredit = priceMap.standard;
  const includedVentCredit = priceMap.compact;
  const includedCargoCredit = priceMap.panoramic;

  let total = 0;
  total += Math.max(0, priceMap[resolved.frontLeft] - includedFrontOuterCredit);
  total += Math.max(0, priceMap[resolved.frontRight] - includedFrontOuterCredit);
  if (is40ft) {
    total += Math.max(0, priceMap[resolved.frontCenter] - includedFrontCenterCredit);
    total += Math.max(0, priceMap[resolved.backCenter] - includedVentCredit);
    total += Math.max(0, priceMap[resolved.backRight] - includedBackSideCredit);
  } else {
    total += Math.max(0, priceMap[resolved.backRight] - includedVentCredit);
  }
  total += Math.max(0, priceMap[resolved.backLeft] - includedBackSideCredit);
  total += priceMap[resolved.sideLeft];
  total += Math.max(0, priceMap[resolved.sideRight] - includedCargoCredit);
  return total;
};

