export type AddressFormatOrder =
  | 'western_street_city_sub_postal'
  | 'european_street_postal_city'
  | 'uk_street_locality_postal'
  | 'ghana_gps_street_district_region'
  | 'asian_prefecture_city_block'
  | 'middle_east_zone_street_bldg'
  | 'latin_street_colonia_city_cp'
  | 'no_postal_landmark';

export type CountryRegionGroup =
  | 'Key Markets'
  | 'Africa'
  | 'Americas & Caribbean'
  | 'Asia-Pacific'
  | 'Europe'
  | 'Middle East'
  | 'Oceania'
  | 'Other';

export interface SubdivisionOption {
  id: string;
  name: string;
  districts: string[];
}

export interface CountryOption {
  code: string;
  name: string;
  flag: string;
  regionGroup: CountryRegionGroup;
  phonePrefix: string;
  phonePlaceholder: string;
  subdivisionLabel: string;
  districtLabel: string;
  postalLabel: string;
  postalPlaceholder: string;
  postalRequired: boolean;
  postalFormatHint: string;
  streetLabel: string;
  streetPlaceholder: string;
  streetRequired: boolean;
  secondaryLineLabel?: string;
  secondaryLinePlaceholder?: string;
  addressFormatOrder: AddressFormatOrder;
  addressSystemSummary: string;
  logisticsHub: string;
  subdivisions: SubdivisionOption[];
}

type CompactSub = [id: string, name: string, districts: string[]];

interface CompactCountryInput {
  code: string;
  name: string;
  flag: string;
  regionGroup: CountryRegionGroup;
  phonePrefix: string;
  phonePlaceholder?: string;
  subdivisionLabel: string;
  districtLabel: string;
  postalLabel?: string;
  postalPlaceholder?: string;
  postalRequired?: boolean;
  postalFormatHint?: string;
  streetLabel?: string;
  streetPlaceholder?: string;
  streetRequired?: boolean;
  secondaryLineLabel?: string;
  secondaryLinePlaceholder?: string;
  addressFormatOrder?: AddressFormatOrder;
  addressSystemSummary?: string;
  logisticsHub: string;
  subdivisions: CompactSub[];
}

function buildCountry(input: CompactCountryInput): CountryOption {
  const postalRequired = input.postalRequired ?? true;
  const streetRequired = input.streetRequired ?? !postalRequired;
  const postalLabel =
    input.postalLabel ||
    (postalRequired ? 'Postal / ZIP Code' : 'Digital GPS / P.O. Box / Landmark Code');
  const postalPlaceholder =
    input.postalPlaceholder ||
    (postalRequired ? 'Enter postal code' : 'Optional — No national postal code');
  const postalFormatHint =
    input.postalFormatHint ||
    (postalRequired
      ? `${postalLabel} required for carrier dispatch`
      : 'This country does not use a mandatory national postal code');
  const streetLabel =
    input.streetLabel ||
    (postalRequired ? 'Street Address / Plot # / Building' : 'Plot / House No., Street & Nearest Landmark');
  const streetPlaceholder =
    input.streetPlaceholder ||
    (postalRequired
      ? 'e.g. Building / Street name, plot or unit number'
      : 'e.g. Plot 14, Main Avenue, opposite landmark');
  const addressFormatOrder: AddressFormatOrder =
    input.addressFormatOrder ||
    (postalRequired ? 'western_street_city_sub_postal' : 'no_postal_landmark');

  const addressSystemSummary =
    input.addressSystemSummary ||
    (postalRequired
      ? `${streetLabel} → ${input.districtLabel} → ${input.subdivisionLabel} → ${postalLabel}`
      : `${streetLabel} → ${input.districtLabel} → ${input.subdivisionLabel} (No Postal Code Required)`);

  return {
    code: input.code,
    name: input.name,
    flag: input.flag,
    regionGroup: input.regionGroup,
    phonePrefix: input.phonePrefix,
    phonePlaceholder: input.phonePlaceholder || '000 000 0000',
    subdivisionLabel: input.subdivisionLabel,
    districtLabel: input.districtLabel,
    postalLabel,
    postalPlaceholder,
    postalRequired,
    postalFormatHint,
    streetLabel,
    streetPlaceholder,
    streetRequired,
    secondaryLineLabel: input.secondaryLineLabel,
    secondaryLinePlaceholder: input.secondaryLinePlaceholder,
    addressFormatOrder,
    addressSystemSummary,
    logisticsHub: input.logisticsHub,
    subdivisions: input.subdivisions.map(([id, name, districts]) => ({
      id,
      name,
      districts,
    })),
  };
}

export const COUNTRIES: CountryOption[] = [
  // =========================================================
  // KEY MODULAR MARKETS (Full Primary Subdivisions & Districts)
  // =========================================================
  {
    code: 'US',
    name: 'United States',
    flag: '🇺🇸',
    regionGroup: 'Key Markets',
    phonePrefix: '+1',
    phonePlaceholder: '(555) 234-5678',
    subdivisionLabel: 'State',
    districtLabel: 'County / Metro District',
    postalLabel: 'ZIP Code',
    postalPlaceholder: 'e.g. 89101 or 78701-1234',
    postalRequired: true,
    postalFormatHint: '5-digit or ZIP+4 US Postal Code required',
    streetLabel: 'Street Address (Number, Street, Suite/Lot #)',
    streetPlaceholder: 'e.g. 1420 Desert Sun Way, Lot 24',
    streetRequired: false,
    addressFormatOrder: 'western_street_city_sub_postal',
    addressSystemSummary: 'USPS Standard: Street → County/City → State → 5-digit ZIP Code',
    logisticsHub: 'Direct Continental US Flatbed Freight (LA / Savannah / Houston Ports)',
    subdivisions: [
      {
        id: 'NV',
        name: 'Nevada',
        districts: ['Clark County (Las Vegas / Henderson)', 'Washoe County (Reno / Sparks)', 'Carson City', 'Douglas County (Lake Tahoe)', 'Nye County', 'Elko County', 'Other NV County'],
      },
      {
        id: 'CA',
        name: 'California',
        districts: ['Los Angeles County', 'Orange County', 'San Diego County', 'Santa Clara County (Silicon Valley)', 'San Francisco & Bay Area', 'Riverside County', 'San Bernardino County', 'Sacramento County', 'Fresno County', 'Other CA County'],
      },
      {
        id: 'TX',
        name: 'Texas',
        districts: ['Travis County (Austin Metro)', 'Harris County (Houston Metro)', 'Dallas County', 'Tarrant County (Fort Worth)', 'Bexar County (San Antonio)', 'Collin County (Plano/Frisco)', 'Denton County', 'Williamson County', 'Other TX County'],
      },
      {
        id: 'FL',
        name: 'Florida',
        districts: ['Miami-Dade County', 'Broward County (Ft. Lauderdale)', 'Palm Beach County', 'Orange County (Orlando)', 'Hillsborough County (Tampa)', 'Duval County (Jacksonville)', 'Pinellas County (St. Pete)', 'Lee County (Fort Myers)', 'Other FL County'],
      },
      {
        id: 'AZ',
        name: 'Arizona',
        districts: ['Maricopa County (Phoenix / Scottsdale)', 'Pima County (Tucson)', 'Coconino County (Flagstaff / Sedona)', 'Pinal County', 'Yavapai County (Prescott)', 'Other AZ County'],
      },
      {
        id: 'WA',
        name: 'Washington',
        districts: ['King County (Seattle / Bellevue)', 'Pierce County (Tacoma)', 'Snohomish County (Everett)', 'Spokane County', 'Clark County (Vancouver)', 'Thurston County (Olympia)', 'Other WA County'],
      },
      {
        id: 'CO',
        name: 'Colorado',
        districts: ['Denver County', 'Boulder County', 'El Paso County (Colorado Springs)', 'Arapahoe County', 'Jefferson County', 'Larimer County (Fort Collins)', 'Eagle County (Vail / Aspen area)', 'Other CO County'],
      },
      {
        id: 'NY',
        name: 'New York',
        districts: ['New York City (5 Boroughs)', 'Westchester County', 'Nassau County (Long Island)', 'Suffolk County (Hamptons)', 'Erie County (Buffalo)', 'Monroe County (Rochester)', 'Albany County', 'Other NY County'],
      },
      {
        id: 'GA',
        name: 'Georgia',
        districts: ['Fulton County (Atlanta)', 'Gwinnett County', 'Cobb County', 'DeKalb County', 'Chatham County (Savannah)', 'Cherokee County', 'Other GA County'],
      },
      {
        id: 'NC',
        name: 'North Carolina',
        districts: ['Wake County (Raleigh)', 'Mecklenburg County (Charlotte)', 'Durham County', 'Buncombe County (Asheville)', 'Guilford County (Greensboro)', 'Other NC County'],
      },
      {
        id: 'UT',
        name: 'Utah',
        districts: ['Salt Lake County', 'Utah County (Provo)', 'Davis County', 'Washington County (St. George)', 'Summit County (Park City)', 'Other UT County'],
      },
      {
        id: 'HI',
        name: 'Hawaii',
        districts: ['Honolulu County (Oahu)', 'Maui County', 'Hawaii County (Big Island)', 'Kauai County'],
      },
      {
        id: 'OR',
        name: 'Oregon',
        districts: ['Multnomah County (Portland)', 'Washington County (Beaverton)', 'Clackamas County', 'Lane County (Eugene)', 'Deschutes County (Bend)', 'Other OR County'],
      },
      {
        id: 'TN',
        name: 'Tennessee',
        districts: ['Davidson County (Nashville)', 'Shelby County (Memphis)', 'Knox County (Knoxville)', 'Hamilton County (Chattanooga)', 'Williamson County (Franklin)', 'Other TN County'],
      },
      {
        id: 'IL',
        name: 'Illinois',
        districts: ['Cook County (Chicago)', 'DuPage County', 'Lake County', 'Will County', 'Kane County', 'Other IL County'],
      },
      {
        id: 'PA',
        name: 'Pennsylvania',
        districts: ['Philadelphia County', 'Allegheny County (Pittsburgh)', 'Montgomery County', 'Bucks County', 'Chester County', 'Other PA County'],
      },
    ],
  },
  {
    code: 'GH',
    name: 'Ghana',
    flag: '🇬🇭',
    regionGroup: 'Key Markets',
    phonePrefix: '+233',
    phonePlaceholder: '024 123 4567',
    subdivisionLabel: 'Region',
    districtLabel: 'District / Municipal Assembly',
    postalLabel: 'GhanaPost GPS Digital Address',
    postalPlaceholder: 'e.g. GA-183-9024 or AK-039-2011',
    postalRequired: true,
    postalFormatHint: '11-character GhanaPost GPS Digital Address (e.g. GA-183-9024)',
    streetLabel: 'House / Plot No., Street & Nearest Landmark',
    streetPlaceholder: 'e.g. Plot 18 Liberation Link, near A&C Mall',
    streetRequired: true,
    secondaryLineLabel: 'Community / Suburb / Estate',
    secondaryLinePlaceholder: 'e.g. East Legon, Cantonments, or Trasacco',
    addressFormatOrder: 'ghana_gps_street_district_region',
    addressSystemSummary: 'GhanaPost GPS: House/Landmark → Community → MMDA District → Region → Digital GPS',
    logisticsHub: 'Tema & Takoradi Harbour Direct Port & Intermodal Transport',
    subdivisions: [
      {
        id: 'GAR',
        name: 'Greater Accra Region',
        districts: [
          'Ayawaso West Municipal (East Legon / Dzorwulu / Airport Residential)',
          'Accra Metropolitan Assembly (Osu / Ridge / Jamestown)',
          'La Dade-Kotopon Municipal (Cantonments / Labone)',
          'Tema Metropolitan (Community 1-25 / Heavy Industrial Area)',
          'Ga East Municipal (Dome / Kwabenya / Abokobi)',
          'Adentan Municipal (Frafraha / Ashiyie / Amrahia)',
          'Ga South Municipal (Weija / Gbawe)',
          'Ga West Municipal (Amasaman / Pokuase)',
          'Ledzokuku Municipal (Teshie)',
          'Krowor Municipal (Nungua)',
          'Kpone-Katamanso Municipal (Oyibi / Appolonia)',
          'Shai-Osudoku District (Dodowa / Doryumu)',
          'Other Greater Accra District',
        ],
      },
      {
        id: 'AR',
        name: 'Ashanti Region',
        districts: [
          'Kumasi Metropolitan Assembly (Nhyiaeso / Bantama / Subin)',
          'Asokore Mampong Municipal (Asabi / Parkoso)',
          'Oforikrom Municipal (KNUST / Bomso / Anwomaso)',
          'Kwadaso Municipal',
          'Ejisu Municipal (Fumesua / Krapa)',
          'Obuasi Municipal',
          'Atwima Nwabiagya Municipal',
          'Bekwai Municipal',
          'Mampong Municipal',
          'Other Ashanti District',
        ],
      },
      {
        id: 'WR',
        name: 'Western Region',
        districts: [
          'Sekondi-Takoradi Metropolitan (Airport Ridge / Beach Road)',
          'Tarkwa-Nsuaem Municipal',
          'Effia-Kwesimintsim Municipal',
          'Ahanta West Municipal (Dixcove / Busua Eco-Beach)',
          'Ellembelle District',
          'Nzema East Municipal (Axim)',
          'Other Western District',
        ],
      },
      {
        id: 'CR',
        name: 'Central Region',
        districts: [
          'Cape Coast Metropolitan',
          'Awutu Senya East Municipal (Kasoa)',
          'Komenda-Edina-Eguafo-Abirem Municipal (Elmina)',
          'Mfantseman Municipal (Saltpond)',
          'Effutu Municipal (Winneba)',
          'Gomoa East District',
          'Other Central District',
        ],
      },
      {
        id: 'ER',
        name: 'Eastern Region',
        districts: [
          'New Juaben South Municipal (Koforidua)',
          'Akuapem South Municipal (Nsawam / Aburi Mountain)',
          'Akuapem North Municipal (Akropong / Mampong)',
          'Birim Central Municipal (Oda)',
          'Kwahu South Municipal (Mpraeso / Obomeng Plateau)',
          'Asuogyaman District (Akosombo / Lake Volta)',
          'Other Eastern District',
        ],
      },
      {
        id: 'VR',
        name: 'Volta Region',
        districts: [
          'Ho Municipal',
          'Kpando Municipal',
          'Ketu South Municipal (Aflao)',
          'South Dayi District (Peki)',
          'South Tongu District (Sogakope)',
          'Ho West District',
          'Other Volta District',
        ],
      },
      {
        id: 'NR',
        name: 'Northern Region',
        districts: ['Tamale Metropolitan', 'Sagnarigu Municipal', 'Yendi Municipal', 'Other Northern District'],
      },
      {
        id: 'BR',
        name: 'Bono Region',
        districts: ['Sunyani Municipal', 'Berekum East Municipal', 'Dormaa Central Municipal', 'Other Bono District'],
      },
      {
        id: 'WNR',
        name: 'Western North Region',
        districts: ['Sefwi Wiawso Municipal', 'Bibiani-Anhwiaso-Bekwai Municipal', 'Other Western North District'],
      },
      {
        id: 'UER',
        name: 'Upper East Region',
        districts: ['Bolgatanga Municipal', 'Kassena Nankana Municipal (Navrongo)', 'Other Upper East District'],
      },
      {
        id: 'UWR',
        name: 'Upper West Region',
        districts: ['Wa Municipal', 'Jirapa Municipal', 'Other Upper West District'],
      },
      {
        id: 'ORR',
        name: 'Oti Region',
        districts: ['Dambai / Krachi East', 'Nkwanta South Municipal', 'Other Oti District'],
      },
      {
        id: 'BER',
        name: 'Bono East Region',
        districts: ['Techiman Municipal', 'Kintampo Municipal', 'Other Bono East District'],
      },
      {
        id: 'AHR',
        name: 'Ahafo Region',
        districts: ['Goaso / Asunafo North Municipal', 'Tano North Municipal', 'Other Ahafo District'],
      },
      {
        id: 'NER',
        name: 'North East Region',
        districts: ['Nalerigu / East Mamprusi Municipal', 'West Mamprusi Municipal', 'Other North East District'],
      },
      {
        id: 'SR',
        name: 'Savannah Region',
        districts: ['Damongo / West Gonja Municipal', 'Bole District', 'Other Savannah District'],
      },
    ],
  },
  {
    code: 'CA',
    name: 'Canada',
    flag: '🇨🇦',
    regionGroup: 'Key Markets',
    phonePrefix: '+1',
    phonePlaceholder: '(416) 555-0199',
    subdivisionLabel: 'Province / Territory',
    districtLabel: 'Regional Municipality / District',
    postalLabel: 'Postal Code',
    postalPlaceholder: 'e.g. M5V 2T6 or V6B 1A1',
    postalRequired: true,
    postalFormatHint: '6-character alphanumeric Postal Code (A1A 1A1)',
    streetLabel: 'Civic Street Address & Unit #',
    streetPlaceholder: 'e.g. 240 King Street West, Lot 4',
    streetRequired: false,
    addressFormatOrder: 'western_street_city_sub_postal',
    addressSystemSummary: 'Canada Post: Civic Address → Municipality → Province/Territory → Postal Code',
    logisticsHub: 'Port of Vancouver / Montreal Trans-Canada Heavy Corridor Freight',
    subdivisions: [
      {
        id: 'ON',
        name: 'Ontario',
        districts: ['City of Toronto', 'Peel Region (Mississauga / Brampton)', 'York Region (Markham / Vaughan)', 'Halton Region (Oakville / Burlington)', 'Ottawa Region', 'Waterloo Region (Kitchener / Cambridge)', 'Simcoe County (Barrie)', 'Niagara Region', 'Other ON District'],
      },
      {
        id: 'BC',
        name: 'British Columbia',
        districts: ['Metro Vancouver (Vancouver / Burnaby / Richmond / Surrey)', 'Capital Regional District (Victoria / Saanich)', 'Central Okanagan (Kelowna)', 'Fraser Valley (Abbotsford / Chilliwack)', 'Squamish-Lillooet (Whistler)', 'Nanaimo Regional District', 'Other BC District'],
      },
      {
        id: 'AB',
        name: 'Alberta',
        districts: ['Calgary Metropolitan Region', 'Edmonton Metropolitan Region', 'Rocky View County', 'Strathcona County', 'Bow Valley (Canmore / Banff)', 'Red Deer County', 'Other AB District'],
      },
      {
        id: 'QC',
        name: 'Quebec',
        districts: ['Agglomeration of Montreal', 'Capitale-Nationale (Quebec City)', 'Laval', 'Longueuil / South Shore', 'Gatineau / Outaouais', 'Laurentides', 'Other QC District'],
      },
      {
        id: 'NS',
        name: 'Nova Scotia',
        districts: ['Halifax Regional Municipality', 'Cape Breton', 'Kings County (Annapolis Valley)', 'Other NS District'],
      },
      {
        id: 'MB',
        name: 'Manitoba',
        districts: ['Winnipeg Metropolitan Region', 'Brandon / Westman', 'Other MB District'],
      },
      {
        id: 'SK',
        name: 'Saskatchewan',
        districts: ['Saskatoon Region', 'Regina Region', 'Other SK District'],
      },
    ],
  },
  {
    code: 'GB',
    name: 'United Kingdom',
    flag: '🇬🇧',
    regionGroup: 'Key Markets',
    phonePrefix: '+44',
    phonePlaceholder: '07911 123456',
    subdivisionLabel: 'Country / Region',
    districtLabel: 'County / Borough / Council',
    postalLabel: 'Postcode',
    postalPlaceholder: 'e.g. SW1A 1AA or M1 1AE',
    postalRequired: true,
    postalFormatHint: 'Royal Mail Postcode (e.g. SW1A 1AA)',
    streetLabel: 'Premises / Building & Thoroughfare',
    streetPlaceholder: 'e.g. 14 Meadow Lane, Plot 2',
    streetRequired: false,
    secondaryLineLabel: 'Post Town / Locality',
    secondaryLinePlaceholder: 'e.g. Guildford or Cotswolds',
    addressFormatOrder: 'uk_street_locality_postal',
    addressSystemSummary: 'Royal Mail PAF: Building & Street → Locality → County/Borough → Postcode',
    logisticsHub: 'Felixstowe / Southampton Port & UK Hiab Crane Delivery',
    subdivisions: [
      {
        id: 'GL',
        name: 'Greater London',
        districts: ['City of Westminster & Central London', 'Kensington, Chelsea & Hammersmith', 'Camden & Islington', 'Tower Hamlets & Hackney (East)', 'Wandsworth, Richmond & Kingston (South West)', 'Greenwich & Lewisham', 'Barnet & Enfield', 'Other London Borough'],
      },
      {
        id: 'SE',
        name: 'South East England',
        districts: ['Surrey (Guildford / Woking)', 'Oxfordshire (Oxford / Cotswolds)', 'Berkshire (Reading / Windsor)', 'Kent (Sevenoaks / Tunbridge Wells)', 'Hampshire (Winchester / Southampton)', 'Buckinghamshire (Milton Keynes)', 'East & West Sussex', 'Other South East Area'],
      },
      {
        id: 'NW',
        name: 'North West England',
        districts: ['Greater Manchester', 'Merseyside (Liverpool)', 'Cheshire (Chester / Warrington)', 'Lancashire', 'Cumbria (Lake District)'],
      },
      {
        id: 'WM',
        name: 'West Midlands',
        districts: ['Birmingham & Solihull', 'Warwickshire (Stratford / Warwick / Leamington)', 'Worcestershire', 'Coventry & Black Country', 'Shropshire'],
      },
      {
        id: 'SW',
        name: 'South West England',
        districts: ['Bristol & Bath', 'Gloucestershire (Cheltenham / Cotswolds)', 'Somerset', 'Dorset (Bournemouth / Poole)', 'Devon (Exeter / Torbay)', 'Cornwall'],
      },
      {
        id: 'SCOT',
        name: 'Scotland',
        districts: ['City of Edinburgh & Lothians', 'Glasgow City & Clyde Valley', 'Aberdeen City & Shire', 'Dundee & Angus', 'Highland & Islands'],
      },
      {
        id: 'WALES',
        name: 'Wales',
        districts: ['Cardiff & Vale of Glamorgan', 'Swansea Bay & Gower', 'Newport & Gwent', 'North Wales (Conwy / Gwynedd)'],
      },
    ],
  },
  {
    code: 'AU',
    name: 'Australia',
    flag: '🇦🇺',
    regionGroup: 'Key Markets',
    phonePrefix: '+61',
    phonePlaceholder: '0412 345 678',
    subdivisionLabel: 'State / Territory',
    districtLabel: 'Local Government Area / Suburb',
    postalLabel: 'Postcode',
    postalPlaceholder: 'e.g. 2000 or 3000',
    postalRequired: true,
    postalFormatHint: '4-digit Australia Postcode required',
    streetLabel: 'Street Address & Lot / Unit #',
    streetPlaceholder: 'e.g. Lot 12 Pacific Highway',
    streetRequired: false,
    addressFormatOrder: 'western_street_city_sub_postal',
    addressSystemSummary: 'Australia Post: Street/Lot → Suburb/LGA → State → 4-digit Postcode',
    logisticsHub: 'Port Botany / Melbourne / Brisbane & National Heavy Freight',
    subdivisions: [
      {
        id: 'NSW',
        name: 'New South Wales',
        districts: ['City of Sydney & Inner West', 'Eastern Suburbs', 'Northern Beaches', 'Western Sydney & Parramatta', 'Hills District & Hawkesbury', 'Newcastle & Hunter Region', 'Wollongong & Illawarra', 'Byron Shire & Northern Rivers', 'Other NSW Region'],
      },
      {
        id: 'VIC',
        name: 'Victoria',
        districts: ['City of Melbourne & Yarra', 'Port Phillip & Bayside', 'Stonnington & Boroondara', 'Geelong & Surf Coast Shire', 'Mornington Peninsula', 'Yarra Ranges', 'Bendigo & Ballarat', 'Other VIC Region'],
      },
      {
        id: 'QLD',
        name: 'Queensland',
        districts: ['Brisbane City Council', 'Gold Coast City', 'Sunshine Coast Regional Council', 'Moreton Bay Region', 'Noosa Shire', 'Cairns & Tropical North', 'Whitsundays', 'Other QLD Region'],
      },
      {
        id: 'WA_AU',
        name: 'Western Australia',
        districts: ['City of Perth & Fremantle', 'Stirling & Joondalup', 'Swan & Perth Hills', 'South West (Margaret River / Busselton)', 'Mandurah & Peel', 'Other WA Region'],
      },
      {
        id: 'SA',
        name: 'South Australia',
        districts: ['City of Adelaide & Metro', 'Adelaide Hills', 'Barossa Valley', 'Fleurieu Peninsula', 'Other SA Region'],
      },
    ],
  },
  {
    code: 'NG',
    name: 'Nigeria',
    flag: '🇳🇬',
    regionGroup: 'Key Markets',
    phonePrefix: '+234',
    phonePlaceholder: '0803 123 4567',
    subdivisionLabel: 'State / FCT',
    districtLabel: 'Local Government Area (LGA) / District',
    postalLabel: 'NIPOST Postal Code',
    postalPlaceholder: 'e.g. 101233 or 900001',
    postalRequired: true,
    postalFormatHint: '6-digit NIPOST Postal Code',
    streetLabel: 'Plot / House No., Street & Landmark',
    streetPlaceholder: 'e.g. Plot 8 Admiralty Way, Lekki Phase 1',
    streetRequired: true,
    secondaryLineLabel: 'Estate / Town / Locality',
    secondaryLinePlaceholder: 'e.g. Chevron Drive, Banana Island, or Maitama',
    addressFormatOrder: 'western_street_city_sub_postal',
    addressSystemSummary: 'NIPOST: Plot/Street → Estate/Town → LGA → State → 6-digit Postal Code',
    logisticsHub: 'Lekki / Apapa / Onne Deep Sea Port & Nationwide Low-Bed Logistics',
    subdivisions: [
      {
        id: 'LA',
        name: 'Lagos State',
        districts: [
          'Eti-Osa (Ikoyi / Victoria Island / Lekki Phase 1 / Chevron)',
          'Ibeju-Lekki (Free Trade Zone / Dangote Refinery / Epe Axis)',
          'Ikeja (GRA / Alausa / Maryland)',
          'Lagos Island (Marina / Onikan)',
          'Surulere / Yaba Tech Corridor',
          'Alimosho',
          'Kosofe (Magodo / Ogudu GRA)',
          'Other Lagos LGA',
        ],
      },
      {
        id: 'FCT',
        name: 'Federal Capital Territory (Abuja)',
        districts: [
          'Abuja Municipal (Maitama / Asokoro / Guzape / Wuse II)',
          'Gwarinpa Estate & Life Camp',
          'Jabi & Utako Districts',
          'Bwari Area Council',
          'Kuje Area Council',
          'Other FCT District',
        ],
      },
      {
        id: 'RI',
        name: 'Rivers State',
        districts: ['Port Harcourt City (Old GRA / New GRA)', 'Obio-Akpor', 'Eleme', 'Other Rivers LGA'],
      },
      {
        id: 'OY',
        name: 'Oyo State',
        districts: ['Ibadan North (Bodija / Agodi GRA)', 'Ibadan South-West (Ring Road)', 'Oluyole', 'Other Oyo LGA'],
      },
    ],
  },
  {
    code: 'AE',
    name: 'United Arab Emirates',
    flag: '🇦🇪',
    regionGroup: 'Key Markets',
    phonePrefix: '+971',
    phonePlaceholder: '050 123 4567',
    subdivisionLabel: 'Emirate',
    districtLabel: 'Master Community / District',
    postalLabel: 'Makani Number / P.O. Box',
    postalPlaceholder: 'e.g. 24518 89102 or P.O. Box 1234',
    postalRequired: false,
    postalFormatHint: 'No street ZIP codes in UAE — use 10-digit Makani or P.O. Box (Optional)',
    streetLabel: 'Villa / Plot No., Street & Development',
    streetPlaceholder: 'e.g. Villa 14, Street 6, District 3',
    streetRequired: true,
    secondaryLineLabel: 'Nearest Landmark / Sector',
    secondaryLinePlaceholder: 'e.g. Opposite Gate 2 or Onwani Sector',
    addressFormatOrder: 'middle_east_zone_street_bldg',
    addressSystemSummary: 'UAE Makani / Onwani: Villa/Plot & Street → Community → Emirate (No ZIP Code)',
    logisticsHub: 'Jebel Ali / Khalifa Port & Pan-Emirates Low-Bed Transport',
    subdivisions: [
      {
        id: 'DXB',
        name: 'Dubai',
        districts: [
          'Downtown Dubai & Business Bay',
          'Palm Jumeirah & Dubai Marina',
          'Dubai Hills Estate',
          'Emirates Hills / The Meadows / The Lakes',
          'Jumeirah Golf Estates & Arabian Ranches',
          'Jumeirah Village Circle (JVC) / JVT',
          'Al Barari & Dubailand',
          'Other Dubai District',
        ],
      },
      {
        id: 'AUH',
        name: 'Abu Dhabi',
        districts: [
          'Yas Island & Saadiyat Island',
          'Al Reem Island & Al Maryah Island',
          'Khalifa City & Al Raha Beach',
          'Corniche & Downtown Abu Dhabi',
          'Al Ain City',
          'Other Abu Dhabi District',
        ],
      },
      {
        id: 'SHJ',
        name: 'Sharjah',
        districts: ['Al Majaz & Al Qasba', 'Al Zahia Master Community', 'Aljada Community', 'Other Sharjah District'],
      },
      {
        id: 'RAK',
        name: 'Ras Al Khaimah',
        districts: ['Al Marjan Island', 'Mina Al Arab', 'Al Hamra Village', 'Other RAK District'],
      },
      {
        id: 'AJM',
        name: 'Ajman / Fujairah / UAQ',
        districts: ['Ajman Al Zorah', 'Fujairah Corniche', 'Umm Al Quwain Marina', 'Other Northern Emirate Area'],
      },
    ],
  },
  {
    code: 'DE',
    name: 'Germany',
    flag: '🇩🇪',
    regionGroup: 'Key Markets',
    phonePrefix: '+49',
    phonePlaceholder: '0151 12345678',
    subdivisionLabel: 'Federal State (Bundesland)',
    districtLabel: 'City / District (Stadt / Kreis)',
    postalLabel: 'Postleitzahl (PLZ)',
    postalPlaceholder: 'e.g. 10115 or 80331',
    postalRequired: true,
    postalFormatHint: '5-digit Deutsche Post PLZ required',
    streetLabel: 'Straße & Hausnummer (Street & House No.)',
    streetPlaceholder: 'e.g. Friedrichstraße 114A',
    streetRequired: false,
    addressFormatOrder: 'european_street_postal_city',
    addressSystemSummary: 'DIN 5008: Straße & Hausnummer → PLZ + Stadt → Bundesland',
    logisticsHub: 'Port of Hamburg / Bremerhaven EU Heavy Transport & Euro-Crane',
    subdivisions: [
      {
        id: 'BY',
        name: 'Bavaria (Bayern)',
        districts: ['München (Munich Stadt & Landkreis)', 'Nürnberg', 'Augsburg', 'Starnberg (Fünfseenland)', 'Garmisch-Partenkirchen', 'Other Bavarian Kreis'],
      },
      {
        id: 'BE',
        name: 'Berlin',
        districts: ['Mitte', 'Charlottenburg-Wilmersdorf', 'Pankow / Prenzlauer Berg', 'Friedrichshain-Kreuzberg', 'Steglitz-Zehlendorf (Wannsee)', 'Other Berlin Bezirk'],
      },
      {
        id: 'NW_DE',
        name: 'North Rhine-Westphalia (NRW)',
        districts: ['Köln (Cologne)', 'Düsseldorf', 'Dortmund & Ruhrgebiet', 'Bonn & Rhein-Sieg-Kreis', 'Münster', 'Aachen', 'Other NRW Kreis'],
      },
      {
        id: 'BW',
        name: 'Baden-Württemberg',
        districts: ['Stuttgart & Region', 'Karlsruhe', 'Heidelberg & Rhein-Neckar', 'Freiburg & Schwarzwald', 'Bodenseekreis (Lake Constance)', 'Other BW Kreis'],
      },
      {
        id: 'HE',
        name: 'Hesse (Hessen)',
        districts: ['Frankfurt am Main', 'Wiesbaden', 'Main-Taunus-Kreis', 'Darmstadt', 'Other Hessen Kreis'],
      },
    ],
  },

  // =========================================================
  // AFRICA (52 additional sovereign nations importing from China)
  // =========================================================
  buildCountry({
    code: 'DZ', name: 'Algeria', flag: '🇩🇿', regionGroup: 'Africa', phonePrefix: '+213', phonePlaceholder: '0551 23 45 67',
    subdivisionLabel: 'Wilaya (Province)', districtLabel: 'Commune / Baladiyah',
    postalLabel: 'Code Postal (5-digit)', postalPlaceholder: 'e.g. 16000',
    addressFormatOrder: 'european_street_postal_city',
    logisticsHub: 'Port of Algiers / Oran / Bejaia Mediterranean Freight',
    subdivisions: [
      ['ALG', 'Algiers (Alger)', ['Alger Centre', 'Hydra', 'Bab El Oued', 'Dar El Beida', 'Other Algiers Commune']],
      ['ORN', 'Oran', ['Oran Centre', 'Bir El Djir', 'Es Senia', 'Other Oran Commune']],
      ['CON', 'Constantine', ['Constantine', 'El Khroub', 'Other Constantine Commune']],
      ['SET', 'Sétif & Annaba Corridor', ['Sétif', 'Annaba', 'Béjaïa', 'Other Wilaya']],
    ],
  }),
  buildCountry({
    code: 'AO', name: 'Angola', flag: '🇦🇴', regionGroup: 'Africa', phonePrefix: '+244', phonePlaceholder: '923 123 456',
    subdivisionLabel: 'Province (Província)', districtLabel: 'Municipality (Município)',
    postalRequired: false, postalLabel: 'Neighborhood / Reference Code', postalPlaceholder: 'Optional — No national postal code',
    streetLabel: 'Rua / Bairro, Casa ou Lote (Street & Plot)',
    logisticsHub: 'Port of Luanda / Lobito Atlantic Freight',
    subdivisions: [
      ['LUA', 'Luanda', ['Talatona', 'Luanda Sul / Kilamba', 'Maianga / Miramar', 'Viana', 'Cacuaco', 'Other Luanda Municipality']],
      ['BGU', 'Benguela', ['Benguela', 'Lobito', 'Baía Farta', 'Other Benguela Municipality']],
      ['HUA', 'Huambo & Lubango', ['Huambo', 'Lubango (Huíla)', 'Cabinda', 'Other Province']],
    ],
  }),
  buildCountry({
    code: 'BJ', name: 'Benin', flag: '🇧🇯', regionGroup: 'Africa', phonePrefix: '+229', phonePlaceholder: '01 97 12 34 56',
    subdivisionLabel: 'Department', districtLabel: 'Commune / Arrondissement',
    postalRequired: false, postalLabel: 'B.P. / Landmark Code', postalPlaceholder: 'Optional — No street postal code',
    logisticsHub: 'Autonomous Port of Cotonou West Africa Hub',
    subdivisions: [
      ['LIT', 'Littoral (Cotonou)', ['Cotonou 1-13 (Haie Vive / Fidjrossè)', 'Akpakpa', 'Other Cotonou Zone']],
      ['ATL', 'Atlantique & Ouémé', ['Abomey-Calavi', 'Ouidah', 'Porto-Novo', 'Other Department']],
      ['BOR', 'Borgou & Parakou', ['Parakou', 'Natitingou', 'Abomey', 'Other Commune']],
    ],
  }),
  buildCountry({
    code: 'BW', name: 'Botswana', flag: '🇧🇼', regionGroup: 'Africa', phonePrefix: '+267', phonePlaceholder: '71 123 456',
    subdivisionLabel: 'District / City Council', districtLabel: 'Town / Ward / Village',
    postalRequired: false, postalLabel: 'P.O. Box / Private Bag', postalPlaceholder: 'Optional — e.g. P.O. Box 10045',
    streetLabel: 'Plot Number, Ward & Street',
    logisticsHub: 'Walvis Bay / Durban Corridor & Gaborone Road Staging',
    subdivisions: [
      ['GAB', 'South-East (Gaborone)', ['Gaborone (Phakalane / CBD / Block 1-10)', 'Tlokweng', 'Lobatse', 'Other South-East Area']],
      ['FRA', 'North-East & Central', ['Francistown', 'Palapye', 'Serowe', 'Mahalapye', 'Other Central District']],
      ['MAU', 'North-West (Maun / Chobe)', ['Maun (Okavango Gateway)', 'Kasane', 'Other North-West Area']],
    ],
  }),
  buildCountry({
    code: 'BF', name: 'Burkina Faso', flag: '🇧🇫', regionGroup: 'Africa', phonePrefix: '+226', phonePlaceholder: '70 12 34 56',
    subdivisionLabel: 'Region', districtLabel: 'Province / Commune',
    postalRequired: false, postalLabel: 'Secteur / B.P.', postalPlaceholder: 'Optional — Secteur / B.P.',
    logisticsHub: 'Tema / Lomé / Abidjan Transit Corridor to Ouagadougou',
    subdivisions: [
      ['CEN', 'Centre (Ouagadougou)', ['Ouagadougou (Ouaga 2000 / Zone du Bois)', 'Kadiogo', 'Other Centre Commune']],
      ['HB', 'Hauts-Bassins (Bobo-Dioulasso)', ['Bobo-Dioulasso', 'Houndé', 'Other Hauts-Bassins']],
      ['OTH', 'Centre-Ouest & Nord', ['Koudougou', 'Ouahigouya', 'Banfora', 'Other Region']],
    ],
  }),
  buildCountry({
    code: 'BI', name: 'Burundi', flag: '🇧🇮', regionGroup: 'Africa', phonePrefix: '+257', phonePlaceholder: '79 12 34 56',
    subdivisionLabel: 'Province', districtLabel: 'Commune / Zone',
    postalRequired: false, postalLabel: 'Quartier / B.P.', postalPlaceholder: 'Optional — No postal code system',
    logisticsHub: 'Dar es Salaam / Mombasa Inland Corridor to Bujumbura',
    subdivisions: [
      ['BJM', 'Bujumbura Mairie', ['Rohero / Kiriri', 'Kinindo', 'Kigobe', 'Other Bujumbura Zone']],
      ['GIT', 'Gitega & Ngozi', ['Gitega', 'Ngozi', 'Rumonge', 'Other Province']],
    ],
  }),
  buildCountry({
    code: 'CV', name: 'Cabo Verde', flag: '🇨🇻', regionGroup: 'Africa', phonePrefix: '+238', phonePlaceholder: '991 12 34',
    subdivisionLabel: 'Island (Ilha)', districtLabel: 'Municipality (Concelho)',
    postalLabel: 'Código Postal (4-digit)', postalPlaceholder: 'e.g. 7600 or 2110',
    logisticsHub: 'Porto Grande (Mindelo) / Porto da Praia Container Line',
    subdivisions: [
      ['STG', 'Santiago', ['Praia (Achada Santo António / Palmarejo)', 'Assomada', 'Tarrafal', 'Other Santiago Area']],
      ['SV', 'São Vicente & Sal', ['Mindelo', 'Santa Maria (Sal)', 'Espargos', 'Other Island']],
    ],
  }),
  buildCountry({
    code: 'CM', name: 'Cameroon', flag: '🇨🇲', regionGroup: 'Africa', phonePrefix: '+237', phonePlaceholder: '6 71 23 45 67',
    subdivisionLabel: 'Region', districtLabel: 'Division / City Council',
    postalRequired: false, postalLabel: 'Quartier / B.P.', postalPlaceholder: 'Optional — No street postal code',
    streetLabel: 'Quartier, Rue & Repère (Street & Landmark)',
    logisticsHub: 'Port of Kribi / Douala Deep-Sea Container Terminal',
    subdivisions: [
      ['LT', 'Littoral (Douala)', ['Douala I (Bonanjo / Akwa / Bonapriso)', 'Douala III / V (Logpom / Makepe)', 'Kribi / Edéa', 'Other Littoral Area']],
      ['CE', 'Centre (Yaoundé)', ['Yaoundé I (Bastos / Etoudi)', 'Yaoundé II-VII', 'Mbalmayo', 'Other Centre Area']],
      ['SW', 'West & South-West', ['Bafoussam', 'Limbe', 'Buea', 'Bamenda', 'Garoua', 'Other Region']],
    ],
  }),
  buildCountry({
    code: 'CF', name: 'Central African Republic', flag: '🇨🇫', regionGroup: 'Africa', phonePrefix: '+236', phonePlaceholder: '70 12 34 56',
    subdivisionLabel: 'Prefecture', districtLabel: 'Sub-Prefecture / Arrondissement',
    postalRequired: false,
    logisticsHub: 'Douala-Bangui Multimodal Heavy Corridor',
    subdivisions: [
      ['BGF', 'Bangui', ['1er-8e Arrondissement Bangui', 'Bimbo', 'Other Bangui Area']],
      ['OMB', 'Ombella-M\'Poko & Lobaye', ['Boali', 'Mbaïki', 'Berbérati', 'Other Prefecture']],
    ],
  }),
  buildCountry({
    code: 'TD', name: 'Chad', flag: '🇹🇩', regionGroup: 'Africa', phonePrefix: '+235', phonePlaceholder: '66 12 34 56',
    subdivisionLabel: 'Province', districtLabel: 'Department / Arrondissement',
    postalRequired: false,
    logisticsHub: 'Douala / Kribi Overland Corridor to N\'Djamena',
    subdivisions: [
      ['NDJ', 'N\'Djamena', ['1er-10e Arrondissement (Chagoua / Sabangali / Farcha)', 'Other N\'Djamena Zone']],
      ['LOG', 'Logone & Moyen-Chari', ['Moundou', 'Sarh', 'Abéché', 'Other Province']],
    ],
  }),
  buildCountry({
    code: 'KM', name: 'Comoros', flag: '🇰🇲', regionGroup: 'Africa', phonePrefix: '+269', phonePlaceholder: '321 12 34',
    subdivisionLabel: 'Autonomous Island', districtLabel: 'Prefecture / Town',
    postalRequired: false,
    logisticsHub: 'Port of Moroni / Mutsamudu Indian Ocean Freight',
    subdivisions: [
      ['GKM', 'Grande Comore (Ngazidja)', ['Moroni', 'Mitsamiouli', 'Fomboni (Mohéli)', 'Other Island Area']],
      ['ANJ', 'Anjouan (Ndzuwani)', ['Mutsamudu', 'Domoni', 'Other Anjouan Area']],
    ],
  }),
  buildCountry({
    code: 'CG', name: 'Congo (Republic of the Congo)', flag: '🇨🇬', regionGroup: 'Africa', phonePrefix: '+242', phonePlaceholder: '06 123 4567',
    subdivisionLabel: 'Department', districtLabel: 'Arrondissement / District',
    postalRequired: false,
    logisticsHub: 'Port of Pointe-Noire Deep-Sea Hub',
    subdivisions: [
      ['PNR', 'Pointe-Noire', ['Lumumba', 'Loandjili', 'Mvoumvou', 'Tié-Tié', 'Other Pointe-Noire Area']],
      ['BZV', 'Brazzaville', ['Bacongo / Poto-Poto', 'Moungali / Talangaï', 'Kintélé', 'Other Brazzaville Area']],
    ],
  }),
  buildCountry({
    code: 'CD', name: 'Congo (Democratic Republic)', flag: '🇨🇩', regionGroup: 'Africa', phonePrefix: '+243', phonePlaceholder: '81 123 4567',
    subdivisionLabel: 'Province', districtLabel: 'Commune / Territory',
    postalRequired: false, streetLabel: 'Avenue, Numéro, Quartier & Commune',
    logisticsHub: 'Port of Matadi / Banana & Dar es Salaam–Lubumbashi Corridor',
    subdivisions: [
      ['KIN', 'Kinshasa', ['Gombe', 'Ngaliema / Ma Campagne', 'Limete', 'Kintambo', 'N\'Sele / Maluku', 'Other Kinshasa Commune']],
      ['HKT', 'Haut-Katanga (Lubumbashi)', ['Lubumbashi', 'Likasi', 'Kolwezi (Lualaba)', 'Other Mining Belt City']],
      ['KCV', 'Kongo Central & Kivu', ['Matadi', 'Boma', 'Goma (North Kivu)', 'Bukavu (South Kivu)', 'Other Province']],
    ],
  }),
  buildCountry({
    code: 'CI', name: 'Côte d\'Ivoire', flag: '🇨🇮', regionGroup: 'Africa', phonePrefix: '+225', phonePlaceholder: '07 12 34 56 78',
    subdivisionLabel: 'Autonomous District / Region', districtLabel: 'Commune / Department',
    postalRequired: false, postalLabel: 'Lot / Îlot / B.P.', postalPlaceholder: 'Optional — e.g. 01 BP 1234',
    streetLabel: 'Quartier, Rue, Lot & Repère',
    logisticsHub: 'Autonomous Port of Abidjan & San-Pédro Terminal',
    subdivisions: [
      ['ABJ', 'Abidjan Autonomous District', ['Cocody (Riviera / II Plateaux)', 'Plateau & Marcory', 'Zone 4 / Biétry', 'Yopougon', 'Bingerville / Grand-Bassam', 'Other Abidjan Commune']],
      ['YAM', 'Yamoussoukro & Interior', ['Yamoussoukro', 'Bouaké', 'San-Pédro', 'Korhogo', 'Other Region']],
    ],
  }),
  buildCountry({
    code: 'DJ', name: 'Djibouti', flag: '🇩🇯', regionGroup: 'Africa', phonePrefix: '+253', phonePlaceholder: '77 12 34 56',
    subdivisionLabel: 'Region', districtLabel: 'Arrondissement / District',
    postalRequired: false,
    logisticsHub: 'Doraleh Multipurpose Port (Red Sea Maritime Gateway)',
    subdivisions: [
      ['DJI', 'Djibouti City', ['Plateau / Heron', 'Balbala', 'Ambouli / Doraleh', 'Other District']],
      ['REG', 'Ali Sabieh / Tadjourah / Obock', ['Ali Sabieh', 'Tadjourah', 'Obock', 'Dikhil']],
    ],
  }),
  buildCountry({
    code: 'EG', name: 'Egypt', flag: '🇪🇬', regionGroup: 'Africa', phonePrefix: '+20', phonePlaceholder: '010 1234 5678',
    subdivisionLabel: 'Governorate (Muhafazah)', districtLabel: 'City / District (Markaz / Qism)',
    postalLabel: 'Postal Code (5-digit)', postalPlaceholder: 'e.g. 11511 or 12511',
    streetLabel: 'Building/Villa No., Street & Compound',
    logisticsHub: 'Ain Sokhna / Alexandria / Port Said Suez Gateway',
    subdivisions: [
      ['C', 'Cairo Governorate', ['New Cairo (5th Settlement / Madinaty)', 'New Administrative Capital', 'Maadi & Zamalek', 'Nasr City & Heliopolis', 'Other Cairo District']],
      ['GZ', 'Giza Governorate', ['Sheikh Zayed City', '6th of October City', 'Dokki / Mohandessin', 'Smart Village Axis', 'Other Giza District']],
      ['ALX', 'Alexandria & North Coast', ['Alexandria', 'New Alamein / North Coast (Sahel)', 'Ain Sokhna (Suez)', 'El Gouna / Hurghada', 'Sharm El Sheikh', 'Other Governorate']],
    ],
  }),
  buildCountry({
    code: 'GQ', name: 'Equatorial Guinea', flag: '🇬🇶', regionGroup: 'Africa', phonePrefix: '+240', phonePlaceholder: '222 123 456',
    subdivisionLabel: 'Province', districtLabel: 'District / Municipality',
    postalRequired: false,
    logisticsHub: 'Port of Malabo & Bata Container Terminal',
    subdivisions: [
      ['BN', 'Bioko Norte (Malabo)', ['Malabo (Paraíso / Caracolas)', 'Baney', 'Luba', 'Other Bioko Area']],
      ['LIT', 'Litoral & Mainland', ['Bata', 'Oyala (Ciudad de la Paz)', 'Ebebiyín', 'Other Province']],
    ],
  }),
  buildCountry({
    code: 'ER', name: 'Eritrea', flag: '🇪🇷', regionGroup: 'Africa', phonePrefix: '+291', phonePlaceholder: '07 123 456',
    subdivisionLabel: 'Region (Zoba)', districtLabel: 'Sub-Region / City',
    postalRequired: false,
    logisticsHub: 'Port of Massawa Red Sea Freight',
    subdivisions: [
      ['MAE', 'Maekel (Central)', ['Asmara', 'Serejeka', 'Other Maekel Area']],
      ['NRS', 'Northern & Southern Red Sea', ['Massawa', 'Assab', 'Keren', 'Mendefera']],
    ],
  }),
  buildCountry({
    code: 'SZ', name: 'Eswatini', flag: '🇸🇿', regionGroup: 'Africa', phonePrefix: '+268', phonePlaceholder: '7612 3456',
    subdivisionLabel: 'Region', districtLabel: 'Tinkhundla / Town',
    postalLabel: 'Postal Code', postalPlaceholder: 'e.g. H100 or M200',
    logisticsHub: 'Maputo / Durban Overland Freight Corridor',
    subdivisions: [
      ['HH', 'Hhohho (Mbabane)', ['Mbabane', 'Ezulwini Valley', 'Piggs Peak', 'Other Hhohho Area']],
      ['MA', 'Manzini & Lubombo', ['Manzini', 'Matsapha Industrial', 'Siteki', 'Nhlangano']],
    ],
  }),
  buildCountry({
    code: 'ET', name: 'Ethiopia', flag: '🇪🇹', regionGroup: 'Africa', phonePrefix: '+251', phonePlaceholder: '091 123 4567',
    subdivisionLabel: 'Region / Chartered City', districtLabel: 'Sub-City (Kifle Ketema) / Woreda',
    postalLabel: 'Postal Code (4-digit)', postalPlaceholder: 'e.g. 1000',
    postalRequired: false, postalFormatHint: 'Optional 4-digit EthioPost Code (e.g. 1000) or Woreda/Kebele',
    streetLabel: 'Sub-City, Woreda, House No. & Landmark',
    logisticsHub: 'Djibouti–Addis Ababa Dry Port (Modjo) Rail/Road Corridor',
    subdivisions: [
      ['AA', 'Addis Ababa', ['Bole Sub-City', 'Kirkos / Kazanchis', 'Yeka / Ayat', 'Nifas Silk-Lafto', 'Lemi Kura', 'Other Addis Sub-City']],
      ['OR', 'Oromia & Adama', ['Adama (Nazreth)', 'Bishoftu (Debre Zeit)', 'Hawassa (Sidama)', 'Bahir Dar (Amhara)', 'Dire Dawa', 'Other Region']],
    ],
  }),
  buildCountry({
    code: 'GA', name: 'Gabon', flag: '🇬🇦', regionGroup: 'Africa', phonePrefix: '+241', phonePlaceholder: '06 12 34 56',
    subdivisionLabel: 'Province', districtLabel: 'Department / Commune',
    postalRequired: false,
    logisticsHub: 'Port of Owendo (Libreville) & Port-Gentil',
    subdivisions: [
      ['EST', 'Estuaire (Libreville)', ['Libreville (Sablière / Batterie IV / Akanda)', 'Owendo', 'Ntoum', 'Other Estuaire Area']],
      ['OGO', 'Ogooué-Maritime & Interior', ['Port-Gentil', 'Franceville', 'Oyem', 'Lambaréné']],
    ],
  }),
  buildCountry({
    code: 'GM', name: 'Gambia', flag: '🇬🇲', regionGroup: 'Africa', phonePrefix: '+220', phonePlaceholder: '301 2345',
    subdivisionLabel: 'Region / City', districtLabel: 'District / Town',
    postalRequired: false,
    logisticsHub: 'Port of Banjul Atlantic Shipping Line',
    subdivisions: [
      ['BAN', 'Greater Banjul & Kanifing', ['Banjul', 'Serekunda / Kololi / Brusubi', 'Bakau', 'Other Banjul Area']],
      ['WCR', 'West Coast & Interior', ['Brikama', 'Farafenni', 'Basse Santa Su']],
    ],
  }),
  buildCountry({
    code: 'GN', name: 'Guinea', flag: '🇬🇳', regionGroup: 'Africa', phonePrefix: '+224', phonePlaceholder: '621 12 34 56',
    subdivisionLabel: 'Region', districtLabel: 'Prefecture / Commune',
    postalLabel: 'Postal Code (3-digit)', postalPlaceholder: 'e.g. 001 (Optional)', postalRequired: false,
    logisticsHub: 'Autonomous Port of Conakry',
    subdivisions: [
      ['CNK', 'Conakry', ['Kaloum', 'Ratoma (Kipé / Taouyah)', 'Dixinn', 'Matam / Matoto']],
      ['KIN', 'Kindia / Boké / Kankan', ['Coyah', 'Boké', 'Labé', 'Kankan', 'N\'Zérékoré']],
    ],
  }),
  buildCountry({
    code: 'GW', name: 'Guinea-Bissau', flag: '🇬🇼', regionGroup: 'Africa', phonePrefix: '+245', phonePlaceholder: '955 123 456',
    subdivisionLabel: 'Region / Sector', districtLabel: 'Sector / Bairro',
    postalLabel: 'Código Postal', postalPlaceholder: 'e.g. 1000 (Optional)', postalRequired: false,
    logisticsHub: 'Port of Bissau Maritime Terminal',
    subdivisions: [
      ['BS', 'Bissau Autonomous Sector', ['Bissau Centro', 'Bairro Militar / Bandim', 'Prabis']],
      ['REG', 'Bafatá / Gabú / Cacheu', ['Bafatá', 'Gabú', 'Cacheu', 'Bubaque (Bijagós)']],
    ],
  }),
  buildCountry({
    code: 'KE', name: 'Kenya', flag: '🇰🇪', regionGroup: 'Africa', phonePrefix: '+254', phonePlaceholder: '0712 345678',
    subdivisionLabel: 'County', districtLabel: 'Sub-County / Town / Estate',
    postalLabel: 'Postal Code (5-digit)', postalPlaceholder: 'e.g. 00100 or 80100',
    streetLabel: 'LR / Plot No., Road & Estate / Landmark',
    streetPlaceholder: 'e.g. Plot 42 Karen Plains Road, near Hub',
    streetRequired: true,
    secondaryLineLabel: 'P.O. Box / Suburb',
    secondaryLinePlaceholder: 'e.g. P.O. Box 12345-00100 or Kilimani',
    logisticsHub: 'Port of Mombasa (SGR / Inland Container Depot Nairobi)',
    subdivisions: [
      ['NBO', 'Nairobi County', ['Westlands / Lavington / Kilimani', 'Karen / Lang\'ata', 'Runda / Gigiri / Muthaiga', 'Kileleshwa / Upper Hill', 'Syokimau / Mombasa Road Corridor', 'Other Nairobi Area']],
      ['KJD', 'Kiambu, Kajiado & Machakos (Metro)', ['Ruaka / Kiambu / Tigoni', 'Tatu City / Ruiru / Thika', 'Kitengela / Ongata Rongai / Ngong', 'Athi River / Konza']],
      ['MSA', 'Mombasa & Coast Counties', ['Mombasa Island / Nyali', 'Diani / Kwale', 'Kilifi / Watamu / Malindi', 'Lamu']],
      ['KSM', 'Rift Valley & Western Counties', ['Nakuru / Naivasha', 'Nanyuki (Laikipia)', 'Eldoret (Uasin Gishu)', 'Kisumu', 'Other Kenyan County']],
    ],
  }),
  buildCountry({
    code: 'LS', name: 'Lesotho', flag: '🇱🇸', regionGroup: 'Africa', phonePrefix: '+266', phonePlaceholder: '5012 3456',
    subdivisionLabel: 'District', districtLabel: 'Town / Community Council',
    postalLabel: 'Postal Code (3-digit)', postalPlaceholder: 'e.g. 100',
    logisticsHub: 'Durban Port & Maseru Rail/Road Border Logistics',
    subdivisions: [
      ['MSU', 'Maseru District', ['Maseru Urban', 'Roma Valley', 'Morija', 'Other Maseru Area']],
      ['DIS', 'Leribe / Berea / Mafeteng', ['Hlotse (Leribe)', 'Teyateyaneng (Berea)', 'Mafeteng', 'Mokhotlong']],
    ],
  }),
  buildCountry({
    code: 'LR', name: 'Liberia', flag: '🇱🇷', regionGroup: 'Africa', phonePrefix: '+231', phonePlaceholder: '077 012 3456',
    subdivisionLabel: 'County', districtLabel: 'City / District',
    postalLabel: 'Postal Code', postalPlaceholder: 'e.g. 1000 (Optional)', postalRequired: false,
    logisticsHub: 'Freeport of Monrovia & Buchanan Port',
    subdivisions: [
      ['MO', 'Montserrado County', ['Monrovia (Sinkor / Congo Town / Mamba Point)', 'Paynesville', 'Bensonville', 'Other Montserrado Area']],
      ['CT', 'Grand Bassa / Margibi / Nimba', ['Buchanan', 'Kakata / Harbel', 'Gbarnga', 'Ganta']],
    ],
  }),
  buildCountry({
    code: 'LY', name: 'Libya', flag: '🇱🇾', regionGroup: 'Africa', phonePrefix: '+218', phonePlaceholder: '091 234 5678',
    subdivisionLabel: 'District (Sha\'biyah)', districtLabel: 'Municipality (Baladiyah)',
    postalRequired: false,
    logisticsHub: 'Misrata / Tripoli / Benghazi Mediterranean Container Ports',
    subdivisions: [
      ['TIP', 'Tripoli', ['Tripoli Centre', 'Hay Al-Andalus', 'Janzour', 'Tajoura']],
      ['BEN', 'Benghazi & Misrata', ['Benghazi', 'Misrata', 'Al Khums', 'Sebha']],
    ],
  }),
  buildCountry({
    code: 'MG', name: 'Madagascar', flag: '🇲🇬', regionGroup: 'Africa', phonePrefix: '+261', phonePlaceholder: '032 12 345 67',
    subdivisionLabel: 'Region (Faritra)', districtLabel: 'District / Commune',
    postalLabel: 'Code Postal (3-digit)', postalPlaceholder: 'e.g. 101',
    logisticsHub: 'Port of Toamasina (Tamatave) Indian Ocean Hub',
    subdivisions: [
      ['ANA', 'Analamanga (Antananarivo)', ['Antananarivo Renivohitra', 'Ivato / Ambohidratrimo', 'Atsimondrano', 'Other Analamanga Area']],
      ['ATS', 'Atsinanana / Diana / Boeny', ['Toamasina', 'Nosy Be / Antsiranana', 'Mahajanga', 'Toliara']],
    ],
  }),
  buildCountry({
    code: 'MW', name: 'Malawi', flag: '🇲🇼', regionGroup: 'Africa', phonePrefix: '+265', phonePlaceholder: '0999 12 34 56',
    subdivisionLabel: 'Region', districtLabel: 'District / City',
    postalRequired: false, postalLabel: 'Area / P.O. Box', postalPlaceholder: 'Optional — e.g. Area 43, P.O. Box 123',
    logisticsHub: 'Nacala / Beira / Dar es Salaam Inland Freight Corridor',
    subdivisions: [
      ['CR', 'Central Region', ['Lilongwe (Area 3 / Area 10 / Area 43)', 'Salima (Lake Malawi)', 'Dedza', 'Other Central District']],
      ['SR', 'Southern & Northern Regions', ['Blantyre', 'Zomba', 'Mangochi', 'Mzuzu']],
    ],
  }),
  buildCountry({
    code: 'ML', name: 'Mali', flag: '🇲🇱', regionGroup: 'Africa', phonePrefix: '+223', phonePlaceholder: '70 12 34 56',
    subdivisionLabel: 'District / Region', districtLabel: 'Commune / Cercle',
    postalRequired: false,
    logisticsHub: 'Dakar / Abidjan / Conakry Corridor to Bamako',
    subdivisions: [
      ['BKO', 'Bamako Capital District', ['Commune III / IV (ACI 2000 / Hamdallaye)', 'Commune V / VI (Baco-Djicoroni / Faladié)', 'Kati / Kalabancoro']],
      ['REG', 'Sikasso / Ségou / Kayes', ['Sikasso', 'Ségou', 'Kayes', 'Mopti']],
    ],
  }),
  buildCountry({
    code: 'MR', name: 'Mauritania', flag: '🇲🇷', regionGroup: 'Africa', phonePrefix: '+222', phonePlaceholder: '22 12 34 56',
    subdivisionLabel: 'Wilaya (Region)', districtLabel: 'Moughataa (Department)',
    postalRequired: false,
    logisticsHub: 'Autonomous Port of Nouakchott & Nouadhibou',
    subdivisions: [
      ['NKC', 'Nouakchott', ['Tevragh-Zeina', 'Ksar', 'Teyarett', 'Arafat / Sebkha']],
      ['NDB', 'Dakhlet Nouadhibou & Interior', ['Nouadhibou', 'Zouérat', 'Rosso', 'Kiffa']],
    ],
  }),
  buildCountry({
    code: 'MU', name: 'Mauritius', flag: '🇲🇺', regionGroup: 'Africa', phonePrefix: '+230', phonePlaceholder: '5251 2345',
    subdivisionLabel: 'District / Outer Island', districtLabel: 'Town / Village Council',
    postalLabel: 'Postal Code (5-digit)', postalPlaceholder: 'e.g. 11302 or 72201',
    logisticsHub: 'Port Louis Container Terminal (Indian Ocean Hub)',
    subdivisions: [
      ['PL', 'Port Louis & Plaines Wilhems', ['Port Louis', 'Quatre Bornes / Ebene Cybercity', 'Curepipe / Vacoas', 'Beau Bassin-Rose Hill']],
      ['RIV', 'Coastal Districts', ['Grand Baie / Rivière du Rempart', 'Tamarin / Black River (Rivière Noire)', 'Flacq', 'Grand Port / Mahebourg', 'Rodrigues']],
    ],
  }),
  buildCountry({
    code: 'MA', name: 'Morocco', flag: '🇲🇦', regionGroup: 'Africa', phonePrefix: '+212', phonePlaceholder: '0661-234567',
    subdivisionLabel: 'Region (Région)', districtLabel: 'Province / Prefecture',
    postalLabel: 'Code Postal (5-digit)', postalPlaceholder: 'e.g. 20000 or 10000',
    addressFormatOrder: 'european_street_postal_city',
    logisticsHub: 'Tanger-Med & Port of Casablanca Global Transshipment Hub',
    subdivisions: [
      ['CAS', 'Casablanca-Settat', ['Casablanca (Anfa / Maarif / Bouskoura)', 'Mohammedia', 'El Jadida', 'Other Province']],
      ['RAB', 'Rabat-Salé-Kénitra', ['Rabat (Agdal / Souissi / Hay Riad)', 'Salé', 'Témara / Skhirat', 'Kénitra']],
      ['TNG', 'Tanger-Tétouan & Marrakech', ['Tangier', 'Marrakech', 'Agadir', 'Fès', 'Other Region']],
    ],
  }),
  buildCountry({
    code: 'MZ', name: 'Mozambique', flag: '🇲🇿', regionGroup: 'Africa', phonePrefix: '+258', phonePlaceholder: '82 123 4567',
    subdivisionLabel: 'Province (Província)', districtLabel: 'City / District',
    postalLabel: 'Código Postal (4-digit)', postalPlaceholder: 'e.g. 1100',
    logisticsHub: 'Port of Maputo / Beira / Nacala Container Terminals',
    subdivisions: [
      ['MPM', 'Maputo City & Province', ['Maputo (Polana / Sommerschield / Costa do Sol)', 'Matola', 'Marracuene', 'Ponta do Ouro']],
      ['SF', 'Sofala, Nampula & Cabo Delgado', ['Beira', 'Nampula / Nacala', 'Pemba', 'Tete', 'Inhambane / Vilankulo']],
    ],
  }),
  buildCountry({
    code: 'NA', name: 'Namibia', flag: '🇳🇦', regionGroup: 'Africa', phonePrefix: '+264', phonePlaceholder: '081 123 4567',
    subdivisionLabel: 'Region', districtLabel: 'Constituency / Town',
    postalLabel: 'Postal Code (5-digit)', postalPlaceholder: 'e.g. 10005 or 13013',
    logisticsHub: 'Port of Walvis Bay (SADC Atlantic Logistics Hub)',
    subdivisions: [
      ['KH', 'Khomas (Windhoek)', ['Windhoek Central / Klein Windhoek', 'Ludwigsdorf / Eros', 'Auasblick / Finkenstein', 'Other Khomas Area']],
      ['ER', 'Erongo & Coastal/North', ['Swakopmund', 'Walvis Bay', 'Oshakati', 'Lüderitz', 'Other Region']],
    ],
  }),
  buildCountry({
    code: 'NE', name: 'Niger', flag: '🇳🇪', regionGroup: 'Africa', phonePrefix: '+227', phonePlaceholder: '90 12 34 56',
    subdivisionLabel: 'Region', districtLabel: 'Department / Arrondissement',
    postalRequired: false,
    logisticsHub: 'Cotonou / Lomé Transit Corridor to Niamey',
    subdivisions: [
      ['NIA', 'Niamey Urban Community', ['Niamey I-V (Plateau / Koira Kano)', 'Other Niamey Zone']],
      ['ZIN', 'Zinder / Maradi / Agadez', ['Maradi', 'Zinder', 'Tahoua', 'Agadez']],
    ],
  }),
  buildCountry({
    code: 'RW', name: 'Rwanda', flag: '🇷🇼', regionGroup: 'Africa', phonePrefix: '+250', phonePlaceholder: '078 123 4567',
    subdivisionLabel: 'Province', districtLabel: 'District / Sector (Akarere / Umurenge)',
    postalRequired: false, postalLabel: 'KN/KG Street & Sector Code', postalPlaceholder: 'Optional — e.g. KG 9 Ave, Nyarutarama',
    streetLabel: 'Street Code (KN/KG/KK), Plot & Village (Umudugudu)',
    streetPlaceholder: 'e.g. KG 542 St, Plot 18, Nyarutarama',
    logisticsHub: 'Mombasa / Dar es Salaam–Kigali Logistics Platform',
    subdivisions: [
      ['KGL', 'Kigali City', ['Gasabo (Nyarutarama / Kimihurura / Kacyiru)', 'Kicukiro', 'Nyarugenge']],
      ['PRO', 'Eastern, Northern, Southern & Western Provinces', ['Rwamagana / Bugesera', 'Musanze (Volcanoes)', 'Rubavu (Gisenyi / Lake Kivu)', 'Huye (Butare)']],
    ],
  }),
  buildCountry({
    code: 'ST', name: 'São Tomé and Príncipe', flag: '🇸🇹', regionGroup: 'Africa', phonePrefix: '+239', phonePlaceholder: '991 2345',
    subdivisionLabel: 'District / Autonomous Region', districtLabel: 'Town / Locality',
    postalRequired: false,
    logisticsHub: 'Port of São Tomé (Ana Chaves Bay)',
    subdivisions: [
      ['ST', 'São Tomé Island', ['Água Grande (São Tomé City)', 'Mé-Zóchi', 'Lobata', 'Cantagalo / Caué']],
      ['PR', 'Príncipe Autonomous Region', ['Santo António (Pagué)']],
    ],
  }),
  buildCountry({
    code: 'SN', name: 'Senegal', flag: '🇸🇳', regionGroup: 'Africa', phonePrefix: '+221', phonePlaceholder: '77 123 45 67',
    subdivisionLabel: 'Region (Région)', districtLabel: 'Department / Commune',
    postalLabel: 'Code Postal (5-digit)', postalPlaceholder: 'e.g. 10700 or 12500',
    streetLabel: 'Quartier / Lot / Parcelle / Rue',
    logisticsHub: 'Port of Dakar & Ndayane Deepwater Terminal',
    subdivisions: [
      ['DK', 'Dakar Region', ['Dakar Plateau / Almadies / Ngor', 'Mermoz / Sacré-Coeur', 'Pikine / Guédiawaye', 'Diamniadio / Rufisque']],
      ['TH', 'Thiès, Petite Côte & Interior', ['Saly / Mbour', 'Thiès', 'Saint-Louis', 'Touba', 'Ziguinchor']],
    ],
  }),
  buildCountry({
    code: 'SC', name: 'Seychelles', flag: '🇸🇨', regionGroup: 'Africa', phonePrefix: '+248', phonePlaceholder: '2 512 345',
    subdivisionLabel: 'Island / Region', districtLabel: 'District',
    postalRequired: false,
    logisticsHub: 'Port Victoria Deepwater Terminal (Mahé)',
    subdivisions: [
      ['MAH', 'Mahé', ['Victoria (English River)', 'Eden Island / Perseverance', 'Beau Vallon', 'Anse Royale / Takamaka']],
      ['PRA', 'Praslin & La Digue', ['Baie Sainte Anne (Praslin)', 'Grand\'Anse Praslin', 'La Digue']],
    ],
  }),
  buildCountry({
    code: 'SL', name: 'Sierra Leone', flag: '🇸🇱', regionGroup: 'Africa', phonePrefix: '+232', phonePlaceholder: '076 123 456',
    subdivisionLabel: 'Province / Area', districtLabel: 'District / Ward',
    postalRequired: false,
    logisticsHub: 'Queen Elizabeth II Quay (Freetown Port)',
    subdivisions: [
      ['WA', 'Western Area (Freetown)', ['Freetown (Aberdeen / Lumley / Hill Station)', 'Wilberforce / Spur Road', 'Waterloo (Western Rural)']],
      ['PRV', 'Bo / Kenema / Makeni', ['Bo City', 'Kenema', 'Makeni', 'Koidu']],
    ],
  }),
  buildCountry({
    code: 'SO', name: 'Somalia', flag: '🇸🇴', regionGroup: 'Africa', phonePrefix: '+252', phonePlaceholder: '61 123 4567',
    subdivisionLabel: 'Federal Member State / Region', districtLabel: 'District / City',
    postalRequired: false,
    logisticsHub: 'Port of Mogadishu & Port of Berbera',
    subdivisions: [
      ['BN', 'Banaadir (Mogadishu)', ['Hodan', 'Waberi / Hamar Weyne', 'Abdiaziz', 'Other Mogadishu District']],
      ['REG', 'Puntland / Somaliland / Jubaland', ['Hargeisa', 'Berbera', 'Garowe / Bosaso', 'Kismayo', 'Baidoa']],
    ],
  }),
  buildCountry({
    code: 'ZA', name: 'South Africa', flag: '🇿🇦', regionGroup: 'Africa', phonePrefix: '+27', phonePlaceholder: '082 123 4567',
    subdivisionLabel: 'Province', districtLabel: 'Municipality / Suburb',
    postalLabel: 'Postal Code (4-digit)', postalPlaceholder: 'e.g. 2196 or 8001',
    streetLabel: 'Street / Erf Number & Estate / Suburb',
    streetPlaceholder: 'e.g. 24 Rivonia Rd, Sandhurst / Estate Name',
    addressFormatOrder: 'western_street_city_sub_postal',
    addressSystemSummary: 'SAPO Standard: Street & Suburb → City/Municipality → Province → 4-digit Code',
    logisticsHub: 'Port of Durban, Cape Town & Coega (Ngqura) Heavy Transport',
    subdivisions: [
      ['GP', 'Gauteng', ['Johannesburg (Sandton / Rosebank / Midrand)', 'Pretoria / Tshwane (Waterkloof / Centurion)', 'Ekurhuleni (Kempton Park / Bedfordview)', 'Other Gauteng Area']],
      ['WC', 'Western Cape', ['Cape Town (Atlantic Seaboard / Constantia / CBD)', 'Stellenbosch & Franschhoek', 'Hermanus / Overstrand', 'George / Knysna (Garden Route)']],
      ['KZN', 'KwaZulu-Natal', ['Durban / eThekwini (Umhlanga / Ballito)', 'Pietermaritzburg', 'Richards Bay', 'Other KZN Area']],
      ['EC', 'Eastern Cape & Other Provinces', ['Gqeberha (Port Elizabeth)', 'East London', 'Bloemfontein (Free State)', 'Polokwane (Limpopo)', 'Nelspruit (Mpumalanga)']],
    ],
  }),
  buildCountry({
    code: 'SS', name: 'South Sudan', flag: '🇸🇸', regionGroup: 'Africa', phonePrefix: '+211', phonePlaceholder: '0912 345 678',
    subdivisionLabel: 'State', districtLabel: 'County / Payam',
    postalRequired: false,
    logisticsHub: 'Mombasa–Kampala–Nimule–Juba Corridor',
    subdivisions: [
      ['CEQ', 'Central Equatoria (Juba)', ['Juba (Tongping / Hai Malakal / Jebel)', 'Yei', 'Other County']],
      ['OTH', 'Wau / Malakal / Bor', ['Wau', 'Malakal', 'Bor', 'Torit']],
    ],
  }),
  buildCountry({
    code: 'SD', name: 'Sudan', flag: '🇸🇩', regionGroup: 'Africa', phonePrefix: '+249', phonePlaceholder: '091 234 5678',
    subdivisionLabel: 'State (Wilayah)', districtLabel: 'Locality (Mahaliyya)',
    postalLabel: 'Postal Code (5-digit)', postalPlaceholder: 'e.g. 11111', postalRequired: false,
    logisticsHub: 'Port Sudan Red Sea Container Terminal',
    subdivisions: [
      ['RS', 'Red Sea (Port Sudan)', ['Port Sudan', 'Suakin', 'Other Red Sea Area']],
      ['KH', 'Khartoum & Nile States', ['Khartoum', 'Omdurman', 'Khartoum North (Bahri)', 'Wad Madani']],
    ],
  }),
  buildCountry({
    code: 'TZ', name: 'Tanzania', flag: '🇹🇿', regionGroup: 'Africa', phonePrefix: '+255', phonePlaceholder: '0754 123 456',
    subdivisionLabel: 'Region (Mkoa)', districtLabel: 'District / Municipal Council',
    postalLabel: 'Postcode (5-digit NaPA)', postalPlaceholder: 'e.g. 14111 (Msasani) or 23101',
    streetLabel: 'Street / Plot No., Ward (Kata) & Mtaa',
    streetPlaceholder: 'e.g. Plot 12 Haile Selassie Rd, Masaki',
    secondaryLineLabel: 'Ward / Neighborhood (Kata / Mtaa)',
    secondaryLinePlaceholder: 'e.g. Msasani / Mikocheni',
    logisticsHub: 'Port of Dar es Salaam & Zanzibar/Tanga Hubs',
    subdivisions: [
      ['DSM', 'Dar es Salaam', ['Kinondoni (Masaki / Oysterbay / Mikocheni)', 'Ilala (CBD / Upanga)', 'Temeke / Kigamboni', 'Ubungo']],
      ['ARS', 'Arusha & Kilimanjaro', ['Arusha City', 'Moshi Municipal', 'Karatu (Safari Corridor)', 'Other Northern Area']],
      ['ZNZ', 'Zanzibar (Unguja & Pemba)', ['Zanzibar Urban (Stone Town / Mbweni)', 'Nungwi / Kendwa (North)', 'Paje / Jambiani (East Coast)']],
      ['MWZ', 'Dodoma & Mwanza', ['Dodoma City', 'Mwanza City', 'Mbeya', 'Other Region']],
    ],
  }),
  buildCountry({
    code: 'TG', name: 'Togo', flag: '🇹🇬', regionGroup: 'Africa', phonePrefix: '+228', phonePlaceholder: '90 12 34 56',
    subdivisionLabel: 'Region', districtLabel: 'Prefecture / Commune',
    postalRequired: false,
    logisticsHub: 'Autonomous Port of Lomé (West Africa Deepwater Transshipment)',
    subdivisions: [
      ['MAR', 'Maritime (Lomé)', ['Lomé (Quartier Administratif / Tokoin / Baguida)', 'Golfe 1-7', 'Aného']],
      ['INT', 'Plateaux / Centrale / Kara', ['Kpalimé', 'Atakpamé', 'Sokodé', 'Kara']],
    ],
  }),
  buildCountry({
    code: 'TN', name: 'Tunisia', flag: '🇹🇳', regionGroup: 'Africa', phonePrefix: '+216', phonePlaceholder: '20 123 456',
    subdivisionLabel: 'Governorate (Gouvernorat)', districtLabel: 'Delegation / Municipality',
    postalLabel: 'Code Postal (4-digit)', postalPlaceholder: 'e.g. 1000 or 2070',
    addressFormatOrder: 'european_street_postal_city',
    logisticsHub: 'Port of Radès / Bizerte / Sfax Mediterranean Line',
    subdivisions: [
      ['TUN', 'Tunis & Ariana', ['Tunis Centre / Les Berges du Lac', 'La Marsa / Gammarth', 'Ariana / Ennasr', 'Ben Arous / Radès']],
      ['SOU', 'Sousse / Sfax / Hammamet', ['Sousse', 'Hammamet / Nabeul', 'Sfax', 'Monastir / Djerba']],
    ],
  }),
  buildCountry({
    code: 'UG', name: 'Uganda', flag: '🇺🇬', regionGroup: 'Africa', phonePrefix: '+256', phonePlaceholder: '0772 123456',
    subdivisionLabel: 'Region / City', districtLabel: 'District / Division / Parish',
    postalRequired: false, postalLabel: 'LC1 Zone / P.O. Box', postalPlaceholder: 'Optional — No national postal code',
    streetLabel: 'Plot No., Road Name, Hill/Village & Landmark',
    streetPlaceholder: 'e.g. Plot 24 Acacia Avenue, Kololo',
    logisticsHub: 'Mombasa–Malaba / Dar es Salaam Corridor to Kampala',
    subdivisions: [
      ['KLA', 'Central (Greater Kampala)', ['Kampala Central / Kololo / Nakasero', 'Makindye / Muyenga / Buziga', 'Nakawa / Bugolobi / Ntinda', 'Wakiso / Entebbe Corridor']],
      ['REG', 'Western, Eastern & Northern Regions', ['Jinja', 'Mbarara', 'Fort Portal', 'Gulu', 'Mbale']],
    ],
  }),
  buildCountry({
    code: 'ZM', name: 'Zambia', flag: '🇿🇲', regionGroup: 'Africa', phonePrefix: '+260', phonePlaceholder: '097 1234567',
    subdivisionLabel: 'Province', districtLabel: 'District / Town / Suburb',
    postalLabel: 'Postal Code (5-digit)', postalPlaceholder: 'e.g. 10101',
    streetLabel: 'Plot / Farm No., Road & Suburb',
    logisticsHub: 'Dar es Salaam (TAZARA) / Walvis Bay / Durban Corridor to Lusaka',
    subdivisions: [
      ['LSK', 'Lusaka Province', ['Lusaka (Kabulonga / Woodlands / Roma / State Lodge)', 'Leopards Hill / New Kasama', 'Chilanga / Kafue']],
      ['CB', 'Copperbelt & Southern', ['Ndola', 'Kitwe', 'Livingstone (Victoria Falls)', 'Solwezi']],
    ],
  }),
  buildCountry({
    code: 'ZW', name: 'Zimbabwe', flag: '🇿🇼', regionGroup: 'Africa', phonePrefix: '+263', phonePlaceholder: '077 123 4567',
    subdivisionLabel: 'Province', districtLabel: 'District / Suburb',
    postalRequired: false, postalLabel: 'Stand / P.O. Box', postalPlaceholder: 'Optional — No national ZIP codes',
    streetLabel: 'Stand / House No., Street & Suburb',
    streetPlaceholder: 'e.g. 18 Borrowdale Brook Rd, Borrowdale',
    logisticsHub: 'Beira / Durban Overland Freight Corridor to Harare',
    subdivisions: [
      ['HRE', 'Harare Metropolitan', ['Borrowdale / Helensvale / Glen Lorne', 'Mount Pleasant / Highlands', 'Avondale / Harare CBD', 'Other Harare Suburb']],
      ['BYO', 'Bulawayo, Manicaland & Matabeleland', ['Bulawayo', 'Mutare', 'Victoria Falls', 'Gweru']],
    ],
  }),

  // =========================================================
  // AMERICAS & CARIBBEAN (33 additional sovereign states)
  // =========================================================
  buildCountry({
    code: 'AG', name: 'Antigua and Barbuda', flag: '🇦🇬', regionGroup: 'Americas & Caribbean', phonePrefix: '+1-268', phonePlaceholder: '464-1234',
    subdivisionLabel: 'Parish / Dependency', districtLabel: 'Town / Settlement',
    postalRequired: false,
    logisticsHub: 'St. John\'s Deep Water Harbour (Caribbean Container Feeder)',
    subdivisions: [
      ['SJ', 'Saint John', ['St. John\'s', 'Dickenson Bay', 'Jolly Harbour (St. Mary)']],
      ['PAR', 'Other Parishes & Barbuda', ['English Harbour (St. Paul)', 'Codrington (Barbuda)']],
    ],
  }),
  buildCountry({
    code: 'AR', name: 'Argentina', flag: '🇦🇷', regionGroup: 'Americas & Caribbean', phonePrefix: '+54', phonePlaceholder: '011 1234-5678',
    subdivisionLabel: 'Province / Autonomous City', districtLabel: 'Partido / Department / Barrio',
    postalLabel: 'Código Postal (CPA)', postalPlaceholder: 'e.g. C1425 or B1642',
    streetLabel: 'Calle, Altura y Barrio / Piso', streetPlaceholder: 'e.g. Av. del Libertador 4850',
    addressFormatOrder: 'latin_street_colonia_city_cp',
    logisticsHub: 'Port of Buenos Aires (TRP / Exolgan) Atlantic Hub',
    subdivisions: [
      ['CABA', 'Buenos Aires (CABA & GBA)', ['Palermo / Recoleta / Belgrano', 'Puerto Madero', 'Tigre / Nordelta / San Isidro', 'Pilar']],
      ['CBA', 'Córdoba, Mendoza & Santa Fe', ['Córdoba Capital', 'Rosario', 'Mendoza', 'Bariloche (Río Negro)']],
    ],
  }),
  buildCountry({
    code: 'BS', name: 'Bahamas', flag: '🇧🇸', regionGroup: 'Americas & Caribbean', phonePrefix: '+1-242', phonePlaceholder: '357-1234',
    subdivisionLabel: 'Island / District', districtLabel: 'Settlement / Community',
    postalRequired: false, postalLabel: 'P.O. Box / Island Code', postalPlaceholder: 'Optional — No ZIP codes in Bahamas',
    streetLabel: 'Street Name, Lot # & Subdivision',
    logisticsHub: 'Freeport Container Port & Nassau Arawak Cay Terminal',
    subdivisions: [
      ['NP', 'New Providence (Nassau)', ['Nassau Downtown / Cable Beach', 'Lyford Cay / Old Fort Bay', 'Paradise Island', 'Eastern Road']],
      ['GBH', 'Grand Bahama & Out Islands', ['Freeport / Lucaya', 'Exuma (George Town)', 'Eleuthera / Harbour Island', 'Abaco']],
    ],
  }),
  buildCountry({
    code: 'BB', name: 'Barbados', flag: '🇧🇧', regionGroup: 'Americas & Caribbean', phonePrefix: '+1-246', phonePlaceholder: '234-5678',
    subdivisionLabel: 'Parish', districtLabel: 'Town / District',
    postalLabel: 'Postal Code', postalPlaceholder: 'e.g. BB11000',
    logisticsHub: 'Port of Bridgetown Deepwater Terminal',
    subdivisions: [
      ['SM', 'Saint Michael (Bridgetown)', ['Bridgetown', 'Warrens', 'Hastings / South Coast']],
      ['SJ_BB', 'Saint James, Christ Church & Others', ['Holetown (St. James)', 'Oistins (Christ Church)', 'Speightstown (St. Peter)']],
    ],
  }),
  buildCountry({
    code: 'BZ', name: 'Belize', flag: '🇧🇿', regionGroup: 'Americas & Caribbean', phonePrefix: '+501', phonePlaceholder: '610-1234',
    subdivisionLabel: 'District', districtLabel: 'City / Town / Village',
    postalRequired: false,
    logisticsHub: 'Port of Belize City & Big Creek Container Terminal',
    subdivisions: [
      ['BZ', 'Belize District', ['Belize City', 'San Pedro (Ambergris Caye)', 'Caye Caulker', 'Ladyville']],
      ['CAY', 'Cayo, Stann Creek & Others', ['Belmopan', 'San Ignacio', 'Placencia', 'Corozal']],
    ],
  }),
  buildCountry({
    code: 'BO', name: 'Bolivia', flag: '🇧🇴', regionGroup: 'Americas & Caribbean', phonePrefix: '+591', phonePlaceholder: '712 34567',
    subdivisionLabel: 'Department (Departamento)', districtLabel: 'Province / Municipality',
    postalLabel: 'Código Postal', postalPlaceholder: 'Optional — e.g. 0000', postalRequired: false,
    logisticsHub: 'Arica / Iquique (Chile) Pacific Transit to Santa Cruz & La Paz',
    subdivisions: [
      ['SCZ', 'Santa Cruz', ['Santa Cruz de la Sierra (Equipetrol / Urubó)', 'Montero', 'Other Santa Cruz Municipality']],
      ['LPZ', 'La Paz & Cochabamba', ['La Paz (Zona Sur / Calacoto)', 'El Alto', 'Cochabamba', 'Sucre / Tarija']],
    ],
  }),
  buildCountry({
    code: 'BR', name: 'Brazil', flag: '🇧🇷', regionGroup: 'Americas & Caribbean', phonePrefix: '+55', phonePlaceholder: '(11) 98765-4321',
    subdivisionLabel: 'State (Estado / UF)', districtLabel: 'Municipality / City (Município)',
    postalLabel: 'CEP (Código de Endereçamento Postal)', postalPlaceholder: 'e.g. 01310-100',
    streetLabel: 'Logradouro e Número (Street & Number)', streetPlaceholder: 'e.g. Av. Paulista, 1000',
    secondaryLineLabel: 'Bairro / Complemento (District)', secondaryLinePlaceholder: 'e.g. Bela Vista, Condomínio Lote 4',
    addressFormatOrder: 'latin_street_colonia_city_cp',
    addressSystemSummary: 'Correios CEP: Logradouro & Número → Bairro → Município/UF → CEP (00000-000)',
    logisticsHub: 'Port of Santos, Paranaguá & Itaguaí Heavy Container Hub',
    subdivisions: [
      ['SP', 'São Paulo (SP)', ['São Paulo Capital', 'Campinas', 'Santos / Litoral', 'Ribeirão Preto', 'Sorocaba']],
      ['RJ', 'Rio de Janeiro (RJ)', ['Rio de Janeiro Capital (Zona Sul / Barra)', 'Niterói', 'Búzios / Região dos Lagos']],
      ['MG', 'Minas Gerais & South (PR/SC/RS)', ['Belo Horizonte', 'Curitiba (PR)', 'Florianópolis (SC)', 'Porto Alegre (RS)']],
      ['NE', 'Bahia, Pernambuco & DF', ['Brasília (DF)', 'Salvador (BA)', 'Recife (PE)', 'Fortaleza (CE)']],
    ],
  }),
  buildCountry({
    code: 'CL', name: 'Chile', flag: '🇨🇱', regionGroup: 'Americas & Caribbean', phonePrefix: '+56', phonePlaceholder: '9 8123 4567',
    subdivisionLabel: 'Region (Región)', districtLabel: 'Comuna / Municipality',
    postalLabel: 'Código Postal (7-digit)', postalPlaceholder: 'e.g. 7550000',
    streetLabel: 'Calle, Número y Depto/Parcela',
    addressFormatOrder: 'latin_street_colonia_city_cp',
    logisticsHub: 'Port of San Antonio & Valparaíso Pacific Direct',
    subdivisions: [
      ['RM', 'Región Metropolitana (Santiago)', ['Las Condes / Vitacura / Lo Barnechea', 'Providencia / Santiago Centro', 'Chicureo / Colina', 'Pirque']],
      ['V', 'Valparaíso, Biobío & Los Lagos', ['Viña del Mar / Valparaíso', 'Concepción', 'Puerto Varas / Frutillar', 'La Serena / Pucón']],
    ],
  }),
  buildCountry({
    code: 'CO', name: 'Colombia', flag: '🇨🇴', regionGroup: 'Americas & Caribbean', phonePrefix: '+57', phonePlaceholder: '310 123 4567',
    subdivisionLabel: 'Department (Departamento)', districtLabel: 'Municipality / City',
    postalLabel: 'Código Postal (6-digit)', postalPlaceholder: 'e.g. 110221',
    streetLabel: 'Dirección (Carrera / Calle / Lote)', streetPlaceholder: 'e.g. Carrera 11 # 82-15',
    secondaryLineLabel: 'Barrio / Vereda / Conjunto',
    addressFormatOrder: 'latin_street_colonia_city_cp',
    logisticsHub: 'Port of Buenaventura (Pacific) & Cartagena (Caribbean)',
    subdivisions: [
      ['DC', 'Bogotá D.C. & Cundinamarca', ['Bogotá (Chapinero / Usaquén / Chicó)', 'Chía / Cajicá / La Calera', 'Sopó']],
      ['ANT', 'Antioquia (Medellín)', ['Medellín (El Poblado / Laureles)', 'Rionegro / Llanogrande', 'Guatapé']],
      ['CAR', 'Valle del Cauca & Caribbean Coast', ['Cali', 'Cartagena de Indias', 'Barranquilla', 'Santa Marta']],
    ],
  }),
  buildCountry({
    code: 'CR', name: 'Costa Rica', flag: '🇨🇷', regionGroup: 'Americas & Caribbean', phonePrefix: '+506', phonePlaceholder: '8312 3456',
    subdivisionLabel: 'Province (Provincia)', districtLabel: 'Cantón / District',
    postalLabel: 'Código Postal (5-digit)', postalPlaceholder: 'e.g. 10203',
    streetLabel: 'Señas Exactas / Street & Landmark', streetPlaceholder: 'e.g. 200m oeste del Parque Central, Lote 5',
    logisticsHub: 'Puerto Caldera (Pacific) & Moín/Limón Terminal',
    subdivisions: [
      ['SJ_CR', 'San José & Central Valley', ['Escazú / Santa Ana', 'San José Centro', 'Heredia', 'Alajuela']],
      ['GU_CR', 'Guanacaste & Puntarenas (Coastal)', ['Tamarindo / Nosara / Santa Cruz', 'Liberia / Papagayo', 'Jacó / Manuel Antonio', 'Santa Teresa / Dominical']],
    ],
  }),
  buildCountry({
    code: 'CU', name: 'Cuba', flag: '🇨🇺', regionGroup: 'Americas & Caribbean', phonePrefix: '+53', phonePlaceholder: '5 123 4567',
    subdivisionLabel: 'Province', districtLabel: 'Municipality',
    postalLabel: 'Código Postal (5-digit)', postalPlaceholder: 'e.g. 10400',
    logisticsHub: 'Port of Mariel Special Development Zone',
    subdivisions: [
      ['HAB', 'La Habana', ['Playa / Miramar', 'Vedado / Plaza de la Revolución', 'La Habana Vieja']],
      ['PRO_CU', 'Matanzas / Santiago / Holguín', ['Varadero / Matanzas', 'Santiago de Cuba', 'Holguín', 'Villa Clara']],
    ],
  }),
  buildCountry({
    code: 'DM', name: 'Dominica', flag: '🇩🇲', regionGroup: 'Americas & Caribbean', phonePrefix: '+1-767', phonePlaceholder: '275-1234',
    subdivisionLabel: 'Parish', districtLabel: 'Town / Village',
    postalRequired: false,
    logisticsHub: 'Woodbridge Bay Deepwater Port (Roseau)',
    subdivisions: [
      ['SG_DM', 'Saint George (Roseau)', ['Roseau', 'Trafalgar', 'Loubiere']],
      ['OTH_DM', 'Saint John / Saint Andrew / Saint Paul', ['Portsmouth', 'Marigot', 'Canefield']],
    ],
  }),
  buildCountry({
    code: 'DO', name: 'Dominican Republic', flag: '🇩🇴', regionGroup: 'Americas & Caribbean', phonePrefix: '+1-809', phonePlaceholder: '555-1234',
    subdivisionLabel: 'Province / Distrito Nacional', districtLabel: 'Municipality / Sector',
    postalLabel: 'Código Postal (5-digit)', postalPlaceholder: 'e.g. 10101 or 23000',
    streetLabel: 'Calle, Número y Residencial / Sector',
    logisticsHub: 'DP World Caucedo & Río Haina International Port',
    subdivisions: [
      ['DN', 'Santo Domingo & Distrito Nacional', ['Piantini / Naco / Bella Vista', 'Zona Colonial', 'Santo Domingo Este / Norte']],
      ['PC', 'La Altagracia / Puerto Plata / Santiago', ['Punta Cana / Bávaro / Cap Cana', 'Casa de Campo / La Romana', 'Santiago de los Caballeros', 'Samaná / Las Terrenas']],
    ],
  }),
  buildCountry({
    code: 'EC', name: 'Ecuador', flag: '🇪🇨', regionGroup: 'Americas & Caribbean', phonePrefix: '+593', phonePlaceholder: '099 123 4567',
    subdivisionLabel: 'Province', districtLabel: 'Cantón / Parroquia',
    postalLabel: 'Código Postal (6-digit)', postalPlaceholder: 'e.g. 170515',
    logisticsHub: 'DP World Posorja / Guayaquil & Port of Manta',
    subdivisions: [
      ['PIC', 'Pichincha (Quito)', ['Quito Norte / Cumbayá / Tumbaco', 'Valle de los Chillos', 'Quito Centro / Sur']],
      ['GYE', 'Guayas, Azuay & Coast', ['Guayaquil (Samborondón / Vía a la Costa)', 'Cuenca', 'Manta', 'Galápagos (Santa Cruz)']],
    ],
  }),
  buildCountry({
    code: 'SV', name: 'El Salvador', flag: '🇸🇻', regionGroup: 'Americas & Caribbean', phonePrefix: '+503', phonePlaceholder: '7123 4567',
    subdivisionLabel: 'Department', districtLabel: 'Municipality / District',
    postalLabel: 'Código Postal (CP 1101 format)', postalPlaceholder: 'e.g. 1101',
    logisticsHub: 'Port of Acajutla Pacific Container Terminal',
    subdivisions: [
      ['SS_SV', 'San Salvador & La Libertad', ['San Salvador (Escalón / Zona Rosa)', 'Santa Tecla / Antiguo Cuscatlán', 'Surf City / El Tunco']],
      ['OTH_SV', 'Santa Ana & San Miguel', ['Santa Ana', 'San Miguel', 'Sonsonate']],
    ],
  }),
  buildCountry({
    code: 'GD', name: 'Grenada', flag: '🇬🇩', regionGroup: 'Americas & Caribbean', phonePrefix: '+1-473', phonePlaceholder: '405-1234',
    subdivisionLabel: 'Parish / Dependency', districtLabel: 'Town / Area',
    postalRequired: false,
    logisticsHub: 'Port of St. George\'s Container Terminal',
    subdivisions: [
      ['SG_GD', 'Saint George', ['St. George\'s', 'Grand Anse / Lance aux Epines', 'True Blue']],
      ['OTH_GD', 'Other Parishes & Carriacou', ['Gouyave', 'Grenville', 'Hillsborough (Carriacou)']],
    ],
  }),
  buildCountry({
    code: 'GT', name: 'Guatemala', flag: '🇬🇹', regionGroup: 'Americas & Caribbean', phonePrefix: '+502', phonePlaceholder: '5123 4567',
    subdivisionLabel: 'Department', districtLabel: 'Municipality / Zona',
    postalLabel: 'Código Postal (5-digit)', postalPlaceholder: 'e.g. 01010',
    streetLabel: 'Avenida / Calle, Número y Zona',
    logisticsHub: 'Puerto Quetzal (Pacific) & Santo Tomás de Castilla (Atlantic)',
    subdivisions: [
      ['GUA', 'Guatemala & Sacatepéquez', ['Ciudad de Guatemala (Zona 10 / 14 / 15 / 16)', 'Antigua Guatemala', 'Carretera a El Salvador']],
      ['QUE', 'Quetzaltenango, Lake Atitlán & Coast', ['Panajachel / Lago de Atitlán', 'Quetzaltenango', 'Escuintla / Monterrico']],
    ],
  }),
  buildCountry({
    code: 'GY', name: 'Guyana', flag: '🇬🇾', regionGroup: 'Americas & Caribbean', phonePrefix: '+592', phonePlaceholder: '612 3456',
    subdivisionLabel: 'Region', districtLabel: 'Town / Village / Scheme',
    postalRequired: false,
    streetLabel: 'Lot Number, Street & Scheme',
    logisticsHub: 'Port of Georgetown Maritime Terminal',
    subdivisions: [
      ['DEM', 'Demerara-Mahaica (Georgetown)', ['Georgetown (Bel Air / Kitty / Kingston)', 'Eccles / Providence (East Bank)', 'Ogle / Sparendaam (East Coast)']],
      ['BER_GY', 'Essequibo & Berbice', ['New Amsterdam', 'Linden', 'Bartica', 'Lethem']],
    ],
  }),
  buildCountry({
    code: 'HT', name: 'Haiti', flag: '🇭🇹', regionGroup: 'Americas & Caribbean', phonePrefix: '+509', phonePlaceholder: '3412 3456',
    subdivisionLabel: 'Department', districtLabel: 'Commune',
    postalLabel: 'Code Postal (HT + 4-digit)', postalPlaceholder: 'e.g. HT6110',
    logisticsHub: 'Port of Port-au-Prince & Cap-Haïtien Terminal',
    subdivisions: [
      ['OU', 'Ouest (Port-au-Prince)', ['Pétion-Ville', 'Port-au-Prince / Delmas', 'Tabarre']],
      ['NOR', 'Nord & Sud', ['Cap-Haïtien', 'Les Cayes', 'Jacmel']],
    ],
  }),
  buildCountry({
    code: 'HN', name: 'Honduras', flag: '🇭🇳', regionGroup: 'Americas & Caribbean', phonePrefix: '+504', phonePlaceholder: '9812-3456',
    subdivisionLabel: 'Department', districtLabel: 'Municipality / Colonia',
    postalLabel: 'Código Postal (5-digit)', postalPlaceholder: 'e.g. 11101 or 21101',
    logisticsHub: 'Puerto Cortés (Central America Deepwater Hub)',
    subdivisions: [
      ['FM_HN', 'Francisco Morazán & Cortés', ['Tegucigalpa', 'San Pedro Sula', 'Puerto Cortés']],
      ['BI_HN', 'Bay Islands (Roatán) & La Ceiba', ['Roatán / West Bay', 'Utila', 'La Ceiba', 'Tela']],
    ],
  }),
  buildCountry({
    code: 'JM', name: 'Jamaica', flag: '🇯🇲', regionGroup: 'Americas & Caribbean', phonePrefix: '+1-876', phonePlaceholder: '312-4567',
    subdivisionLabel: 'Parish', districtLabel: 'Town / District / Community',
    postalLabel: 'Postal Zone / Code (e.g. Kingston 6)', postalPlaceholder: 'e.g. KGN 6 or JMAKN06',
    postalRequired: false, postalFormatHint: 'Parish postal zone optional (e.g. Kingston 6 / JMAKN06)',
    logisticsHub: 'Kingston Freeport Terminal Limited (KFTL Caribbean Hub)',
    subdivisions: [
      ['KGN', 'Kingston & St. Andrew', ['New Kingston / Liguanea (KGN 5/6)', 'Norbrook / Cherry Gardens (KGN 8)', 'Portmore (St. Catherine)']],
      ['MBJ', 'St. James, St. Ann & Coast', ['Montego Bay / Ironshore', 'Ocho Rios (St. Ann)', 'Negril (Westmoreland)', 'Mandeville (Manchester)']],
    ],
  }),
  buildCountry({
    code: 'MX', name: 'Mexico', flag: '🇲🇽', regionGroup: 'Americas & Caribbean', phonePrefix: '+52', phonePlaceholder: '55 1234 5678',
    subdivisionLabel: 'State (Estado)', districtLabel: 'Municipality / Alcaldía',
    postalLabel: 'Código Postal (C.P.)', postalPlaceholder: 'e.g. 06700 or 77710',
    streetLabel: 'Calle, Número Exterior e Interior', streetPlaceholder: 'e.g. Av. Reforma 222',
    secondaryLineLabel: 'Colonia / Fraccionamiento', secondaryLinePlaceholder: 'e.g. Juárez, Polanco, o Aldea Zama',
    addressFormatOrder: 'latin_street_colonia_city_cp',
    addressSystemSummary: 'SEPOMEX: Calle & Núm → Colonia → Alcaldía/Municipio → C.P. → Estado',
    logisticsHub: 'Port of Manzanillo / Lázaro Cárdenas (Pacific Direct from China)',
    subdivisions: [
      ['CDMX', 'Ciudad de México (CDMX)', ['Miguel Hidalgo (Polanco / Lomas)', 'Cuauhtémoc (Roma / Condesa)', 'Álvaro Obregón / Santa Fe', 'Coyoacán', 'Other Alcaldía']],
      ['QROO', 'Quintana Roo (Riviera Maya)', ['Cancún (Benito Juárez)', 'Playa del Carmen (Solidaridad)', 'Tulum', 'Cozumel']],
      ['JAL', 'Jalisco & Nuevo León', ['Guadalajara / Zapopan', 'Puerto Vallarta', 'Monterrey / San Pedro Garza García']],
      ['BCS', 'Baja California & Baja Sur', ['Los Cabos (Cabo San Lucas / San José)', 'La Paz', 'Tijuana / Ensenada / Valle de Guadalupe', 'Mérida (Yucatán)']],
    ],
  }),
  buildCountry({
    code: 'NI', name: 'Nicaragua', flag: '🇳🇮', regionGroup: 'Americas & Caribbean', phonePrefix: '+505', phonePlaceholder: '8123 4567',
    subdivisionLabel: 'Department / Autonomous Region', districtLabel: 'Municipality / Barrio',
    postalLabel: 'Código Postal (5-digit)', postalPlaceholder: 'e.g. 14001',
    logisticsHub: 'Port of Corinto (Pacific) & El Rama',
    subdivisions: [
      ['MGA', 'Managua & Rivas', ['Managua (Las Colinas / Carretera a Masaya)', 'San Juan del Sur / Tola (Rivas)', 'Granada']],
      ['LEO', 'León, Matagalpa & Estelí', ['León', 'Matagalpa', 'Estelí']],
    ],
  }),
  buildCountry({
    code: 'PA', name: 'Panama', flag: '🇵🇦', regionGroup: 'Americas & Caribbean', phonePrefix: '+507', phonePlaceholder: '6123-4567',
    subdivisionLabel: 'Province / Comarca', districtLabel: 'District / Corregimiento',
    postalRequired: false, postalLabel: 'Corregimiento / P.O. Box', postalPlaceholder: 'Optional — No street ZIP codes',
    streetLabel: 'Calle, Edificio / PH / Lote & Urbanización',
    logisticsHub: 'Balboa (Pacific) & Manzanillo/Colón Canal Container Hub',
    subdivisions: [
      ['PA8', 'Panamá Province', ['Panama City (Punta Pacífica / Costa del Este / Casco)', 'San Francisco / Bella Vista', 'Boquete (Chiriquí) / Coronado']],
      ['BOC', 'Colón, Coclé & Bocas del Toro', ['Colón Free Zone', 'Playa Blanca / Río Hato', 'Bocas del Toro', 'Pedasí']],
    ],
  }),
  buildCountry({
    code: 'PY', name: 'Paraguay', flag: '🇵🇾', regionGroup: 'Americas & Caribbean', phonePrefix: '+595', phonePlaceholder: '0981 123456',
    subdivisionLabel: 'Department', districtLabel: 'City / Barrio',
    postalLabel: 'Código Postal (4-digit)', postalPlaceholder: 'e.g. 1209',
    logisticsHub: 'Buenos Aires / Paranaguá–Asunción River Barge Terminal',
    subdivisions: [
      ['ASU', 'Asunción & Central', ['Asunción (Villa Morra / Carmelitas / Santa Teresa)', 'Luque / San Lorenzo', 'San Bernardino']],
      ['AA', 'Alto Paraná & Itapúa', ['Ciudad del Este', 'Encarnación']],
    ],
  }),
  buildCountry({
    code: 'PE', name: 'Peru', flag: '🇵🇪', regionGroup: 'Americas & Caribbean', phonePrefix: '+51', phonePlaceholder: '987 654 321',
    subdivisionLabel: 'Region / Department', districtLabel: 'Province / District',
    postalLabel: 'Código Postal (5-digit)', postalPlaceholder: 'e.g. 15074 (Miraflores)',
    addressFormatOrder: 'latin_street_colonia_city_cp',
    logisticsHub: 'Port of Chancay (COSCO Mega-Port) & Callao Direct Pacific',
    subdivisions: [
      ['LIM', 'Lima', ['Miraflores / San Isidro / Barranco', 'Surco / La Molina', 'Asia / Pachacamac (South Beach)', 'Chancay / Huaral']],
      ['CUS', 'Cusco, Arequipa & North Coast', ['Cusco / Sacred Valley (Urubamba)', 'Arequipa', 'Trujillo', 'Máncora / Piura']],
    ],
  }),
  buildCountry({
    code: 'KN', name: 'Saint Kitts and Nevis', flag: '🇰🇳', regionGroup: 'Americas & Caribbean', phonePrefix: '+1-869', phonePlaceholder: '662-1234',
    subdivisionLabel: 'Island / Parish', districtLabel: 'Town / Village',
    postalRequired: false,
    logisticsHub: 'Port Zante / Deep Water Port Basseterre',
    subdivisions: [
      ['SK', 'Saint Kitts', ['Basseterre', 'Frigate Bay / Southeast Peninsula']],
      ['NV_KN', 'Nevis', ['Charlestown', 'Newcastle / Oualie Bay']],
    ],
  }),
  buildCountry({
    code: 'LC', name: 'Saint Lucia', flag: '🇱🇨', regionGroup: 'Americas & Caribbean', phonePrefix: '+1-758', phonePlaceholder: '484-1234',
    subdivisionLabel: 'Quarter / District', districtLabel: 'Town / Community',
    postalRequired: false, postalLabel: 'LC Postal Code', postalPlaceholder: 'e.g. LC04 101 (Optional)',
    logisticsHub: 'Port Castries & Vieux Fort Container Terminal',
    subdivisions: [
      ['CAS_LC', 'Castries & Gros Islet', ['Castries', 'Rodney Bay / Gros Islet', 'Cap Estate']],
      ['SOU_LC', 'Soufrière & Vieux Fort', ['Soufrière', 'Vieux Fort']],
    ],
  }),
  buildCountry({
    code: 'VC', name: 'Saint Vincent and the Grenadines', flag: '🇻🇨', regionGroup: 'Americas & Caribbean', phonePrefix: '+1-784', phonePlaceholder: '493-1234',
    subdivisionLabel: 'Parish', districtLabel: 'Town / Island',
    postalLabel: 'Postal Code', postalPlaceholder: 'e.g. VC0100 (Optional)', postalRequired: false,
    logisticsHub: 'Port Kingstown Modernized Container Terminal',
    subdivisions: [
      ['KG_VC', 'Saint George (Kingstown)', ['Kingstown', 'Villa / Calliaqua', 'Arnos Vale']],
      ['GR_VC', 'Grenadines & Windward', ['Bequia', 'Mustique / Canouan', 'Georgetown']],
    ],
  }),
  buildCountry({
    code: 'SR', name: 'Suriname', flag: '🇸🇷', regionGroup: 'Americas & Caribbean', phonePrefix: '+597', phonePlaceholder: '812-3456',
    subdivisionLabel: 'District', districtLabel: 'Resort / Locality',
    postalRequired: false,
    logisticsHub: 'Nieuwe Haven Port (Paramaribo)',
    subdivisions: [
      ['PM', 'Paramaribo & Wanica', ['Paramaribo Noord / Centrum', 'Wanica (Lelydorp)']],
      ['OTH_SR', 'Commewijne / Para / Nickerie', ['Commewijne', 'Para', 'Nieuw Nickerie']],
    ],
  }),
  buildCountry({
    code: 'TT', name: 'Trinidad and Tobago', flag: '🇹🇹', regionGroup: 'Americas & Caribbean', phonePrefix: '+1-868', phonePlaceholder: '623-1234',
    subdivisionLabel: 'Region / City / Ward', districtLabel: 'Town / Community',
    postalLabel: 'Postal Code (6-digit Optional)', postalPlaceholder: 'e.g. 100110 (Optional)', postalRequired: false,
    logisticsHub: 'Port of Spain & Point Lisas Industrial Port',
    subdivisions: [
      ['POS', 'North-West Trinidad', ['Port of Spain (Westmoorings / Maraval)', 'Diego Martin / Chaguaramas', 'San Juan / St. Augustine']],
      ['CEN_TT', 'Central, South & Tobago', ['Chaguanas', 'San Fernando', 'Scarborough / Crown Point (Tobago)']],
    ],
  }),
  buildCountry({
    code: 'UY', name: 'Uruguay', flag: '🇺🇾', regionGroup: 'Americas & Caribbean', phonePrefix: '+598', phonePlaceholder: '099 123 456',
    subdivisionLabel: 'Department (Departamento)', districtLabel: 'City / Barrio',
    postalLabel: 'Código Postal (5-digit)', postalPlaceholder: 'e.g. 11300 or 20100',
    addressFormatOrder: 'latin_street_colonia_city_cp',
    logisticsHub: 'Port of Montevideo Atlantic Logistics Hub',
    subdivisions: [
      ['MO_UY', 'Montevideo & Canelones', ['Montevideo (Pocitos / Carrasco / Ciudad Vieja)', 'Ciudad de la Costa', 'Atlántida']],
      ['MAL', 'Maldonado (Punta del Este) & Colonia', ['Punta del Este / José Ignacio', 'Colonia del Sacramento', 'Salto']],
    ],
  }),
  buildCountry({
    code: 'VE', name: 'Venezuela', flag: '🇻🇪', regionGroup: 'Americas & Caribbean', phonePrefix: '+58', phonePlaceholder: '0414-1234567',
    subdivisionLabel: 'State / Capital District', districtLabel: 'Municipality / Parish',
    postalLabel: 'Código Postal (4-digit)', postalPlaceholder: 'e.g. 1060',
    logisticsHub: 'Puerto Cabello & La Guaira Maritime Terminals',
    subdivisions: [
      ['CCS', 'Distrito Capital & Miranda', ['Caracas (Chacao / Baruta / El Hatillo)', 'Los Teques', 'Guarenas']],
      ['REG_VE', 'Zulia, Carabobo & Nueva Esparta', ['Valencia', 'Maracaibo', 'Isla de Margarita (Porlamar)', 'Lechería']],
    ],
  }),

  // =========================================================
  // ASIA-PACIFIC (33 countries & customs territories importing from China)
  // =========================================================
  buildCountry({
    code: 'AF', name: 'Afghanistan', flag: '🇦🇫', regionGroup: 'Asia-Pacific', phonePrefix: '+93', phonePlaceholder: '070 123 4567',
    subdivisionLabel: 'Province (Velayat)', districtLabel: 'City / District / Nahia',
    postalLabel: 'Postal Code (4-digit)', postalPlaceholder: 'e.g. 1001 (Optional)', postalRequired: false,
    logisticsHub: 'Karachi / Chabahar / Hairatan Multimodal Rail-Truck Route',
    subdivisions: [
      ['KBL', 'Kabul', ['District 4 / 10 (Wazir Akbar Khan / Shahr-e-Naw)', 'District 3 / 6', 'Bagrami']],
      ['HRT', 'Herat / Balkh / Kandahar', ['Herat', 'Mazar-i-Sharif', 'Kandahar', 'Jalalabad']],
    ],
  }),
  buildCountry({
    code: 'AM', name: 'Armenia', flag: '🇦🇲', regionGroup: 'Asia-Pacific', phonePrefix: '+374', phonePlaceholder: '091 123456',
    subdivisionLabel: 'Province (Marz) / Capital', districtLabel: 'City / Administrative District',
    postalLabel: 'Postal Index (4-digit)', postalPlaceholder: 'e.g. 0001 or 0010',
    addressFormatOrder: 'european_street_postal_city',
    logisticsHub: 'Port of Poti (Georgia)–Yerevan Trans-Caucasus Corridor',
    subdivisions: [
      ['EVN', 'Yerevan', ['Kentron (Center)', 'Arabkir / Davtashen', 'Avan / Nor Nork']],
      ['MARZ', 'Kotayk, Tavush & Lori', ['Tsaghkadzor / Abovyan', 'Dilijan (Tavush)', 'Gyumri', 'Sevan']],
    ],
  }),
  buildCountry({
    code: 'AZ', name: 'Azerbaijan', flag: '🇦🇿', regionGroup: 'Asia-Pacific', phonePrefix: '+994', phonePlaceholder: '050 123 45 67',
    subdivisionLabel: 'City / Economic Region', districtLabel: 'Rayon / District',
    postalLabel: 'Postal Code (AZ + 4-digit)', postalPlaceholder: 'e.g. AZ1000',
    addressFormatOrder: 'european_street_postal_city',
    logisticsHub: 'Port of Baku (Alat) Trans-Caspian Middle Corridor',
    subdivisions: [
      ['BAK', 'Baku', ['Sabail / Yasamal / Nasimi', 'Khatai / Sea Breeze (Nardaran)', 'Khazar']],
      ['REG_AZ', 'Ganja, Gabala & Karabakh', ['Ganja', 'Sumgayit', 'Gabala', 'Sheki']],
    ],
  }),
  buildCountry({
    code: 'BD', name: 'Bangladesh', flag: '🇧🇩', regionGroup: 'Asia-Pacific', phonePrefix: '+880', phonePlaceholder: '01712-345678',
    subdivisionLabel: 'Division (Bibhag)', districtLabel: 'District / Thana / Area',
    postalLabel: 'Post Code (4-digit)', postalPlaceholder: 'e.g. 1212 (Gulshan)',
    streetLabel: 'House, Road, Sector / Block', streetPlaceholder: 'e.g. House 14, Road 71, Gulshan 2',
    logisticsHub: 'Port of Chattogram (Chittagong) & Payra Deep Sea Port',
    subdivisions: [
      ['DHA', 'Dhaka Division', ['Dhaka (Gulshan / Banani / Baridhara)', 'Uttara / Purbachal', 'Dhanmondi / Bashundhara R/A', 'Gazipur / Savar']],
      ['CTG', 'Chattogram & Sylhet', ['Chattogram (Nasirabad / Halishahar)', 'Cox\'s Bazar', 'Sylhet', 'Rajshahi / Khulna']],
    ],
  }),
  buildCountry({
    code: 'BT', name: 'Bhutan', flag: '🇧🇹', regionGroup: 'Asia-Pacific', phonePrefix: '+975', phonePlaceholder: '17 12 34 56',
    subdivisionLabel: 'Dzongkhag (District)', districtLabel: 'Thromde / Gewog',
    postalLabel: 'Postal Code (5-digit)', postalPlaceholder: 'e.g. 11001',
    logisticsHub: 'Kolkata Port–Phuentsholing Dry Gateway',
    subdivisions: [
      ['THI', 'Thimphu & Paro', ['Thimphu Thromde', 'Paro Valley', 'Punakha']],
      ['PHU', 'Chukha & Bumthang', ['Phuentsholing', 'Jakar (Bumthang)', 'Gelephu Mindfulness City']],
    ],
  }),
  buildCountry({
    code: 'BN', name: 'Brunei Darussalam', flag: '🇧🇳', regionGroup: 'Asia-Pacific', phonePrefix: '+673', phonePlaceholder: '812 3456',
    subdivisionLabel: 'District (Daerah)', districtLabel: 'Mukim / Kampong',
    postalLabel: 'Postcode (2 letters + 4 digits)', postalPlaceholder: 'e.g. BB3713 or BE1118',
    streetLabel: 'No. Simpang, Jalan & Kampong', streetPlaceholder: 'e.g. No. 12 Simpang 88, Jalan Gadong',
    logisticsHub: 'Muara Port Container Terminal',
    subdivisions: [
      ['BM', 'Brunei-Muara', ['Bandar Seri Begawan', 'Gadong / Kiulap', 'Jerudong', 'Berakas']],
      ['KB', 'Belait, Tutong & Temburong', ['Kuala Belait / Seria', 'Tutong', 'Bangar']],
    ],
  }),
  buildCountry({
    code: 'KH', name: 'Cambodia', flag: '🇰🇭', regionGroup: 'Asia-Pacific', phonePrefix: '+855', phonePlaceholder: '012 345 678',
    subdivisionLabel: 'Province / Capital', districtLabel: 'Khan / Krong / Sangkat',
    postalLabel: 'Postal Code (6-digit)', postalPlaceholder: 'e.g. 120101',
    streetLabel: 'House #, Street #, Sangkat & Borey',
    logisticsHub: 'Sihanoukville Autonomous Port & Phnom Penh River Port',
    subdivisions: [
      ['PP', 'Phnom Penh', ['Chamkar Mon (BKK1 / Tonle Bassac)', 'Daun Penh', 'Chroy Changvar', 'Sen Sok']],
      ['REP', 'Siem Reap, Sihanoukville & Kampot', ['Siem Reap', 'Preah Sihanouk (Sihanoukville / Koh Rong)', 'Kampot / Kep']],
    ],
  }),
  buildCountry({
    code: 'GE', name: 'Georgia', flag: '🇬🇪', regionGroup: 'Asia-Pacific', phonePrefix: '+995', phonePlaceholder: '599 12 34 56',
    subdivisionLabel: 'Region / Autonomous Republic', districtLabel: 'City / Municipality',
    postalLabel: 'Postal Code (4-digit)', postalPlaceholder: 'e.g. 0108 or 6000',
    addressFormatOrder: 'european_street_postal_city',
    logisticsHub: 'Port of Poti & Port of Batumi (Black Sea Corridor)',
    subdivisions: [
      ['TBS', 'Tbilisi', ['Vake / Vera / Mtatsminda', 'Saburtalo / Lisi Lake', 'Old Tbilisi / Krtsanisi']],
      ['ADJ', 'Adjara, Kakheti & Mtskheta', ['Batumi (Adjara)', 'Gonio / Kobuleti', 'Gudauri / Kazbegi', 'Telavi / Sighnaghi (Kakheti)']],
    ],
  }),
  buildCountry({
    code: 'HK', name: 'Hong Kong SAR', flag: '🇭🇰', regionGroup: 'Asia-Pacific', phonePrefix: '+852', phonePlaceholder: '9123 4567',
    subdivisionLabel: 'Territory / Region', districtLabel: 'District (18 Districts)',
    postalRequired: false, postalLabel: 'Delivery Zone / Building Code (No Postal Code)',
    postalPlaceholder: 'Hong Kong does not use postal codes (Optional)',
    postalFormatHint: 'Hong Kong has no postal code system — enter precise District & Street/Estate',
    streetLabel: 'Flat/Floor, Tower/Estate & Street', streetPlaceholder: 'e.g. G/F Plot 4, Clear Water Bay Rd',
    addressFormatOrder: 'no_postal_landmark',
    logisticsHub: 'Kwai Tsing Container Terminals (Shenzhen–HK Cross-Border)',
    subdivisions: [
      ['HKI', 'Hong Kong Island', ['Central & Western', 'Southern (Repulse Bay / Stanley)', 'Wan Chai / Happy Valley']],
      ['KLN', 'Kowloon', ['Yau Tsim Mong', 'Kowloon City / Kai Tak', 'Kwun Tong']],
      ['NT', 'New Territories & Outlying Islands', ['Sai Kung / Clear Water Bay', 'Sha Tin / Tai Po', 'Lantau / Discovery Bay', 'Yuen Long / Tuen Mun']],
    ],
  }),
  buildCountry({
    code: 'IN', name: 'India', flag: '🇮🇳', regionGroup: 'Asia-Pacific', phonePrefix: '+91', phonePlaceholder: '98201 12345',
    subdivisionLabel: 'State / Union Territory', districtLabel: 'City / District / Taluk',
    postalLabel: 'PIN Code (6-digit)', postalPlaceholder: 'e.g. 400001 or 560001',
    streetLabel: 'House / Plot No., Road & Society / Village', streetPlaceholder: 'e.g. Plot 22, ECR Road, Near Toll Plaza',
    secondaryLineLabel: 'Locality / Sector / Landmark', secondaryLinePlaceholder: 'e.g. Bandra West, Whitefield, or DLF Phase V',
    addressFormatOrder: 'western_street_city_sub_postal',
    addressSystemSummary: 'India Post: Plot/House → Locality → City/District → State → 6-digit PIN Code',
    logisticsHub: 'Nhava Sheva (JNPT Mumbai) / Mundra / Chennai Container Hubs',
    subdivisions: [
      ['MH', 'Maharashtra', ['Mumbai / Navi Mumbai / Alibaug', 'Pune / Lonavala', 'Nagpur', 'Nashik']],
      ['DL_HR', 'Delhi NCR (Delhi / Gurugram / Noida)', ['New Delhi (South Delhi / Chhatarpur)', 'Gurugram (HR)', 'Noida / Greater Noida (UP)']],
      ['KA', 'Karnataka & Telangana', ['Bengaluru', 'Hyderabad (TG)', 'Mysuru / Coorg', 'Mangaluru']],
      ['TN_KL', 'Tamil Nadu, Kerala & Goa', ['Chennai / ECR', 'Coimbatore / Nilgiris', 'Kochi / Trivandrum (KL)', 'North / South Goa']],
      ['GJ_RJ', 'Gujarat, Rajasthan & North States', ['Ahmedabad / Surat (GJ)', 'Jaipur / Udaipur (RJ)', 'Chandigarh / Shimla (HP)', 'Dehradun / Rishikesh (UK)']],
    ],
  }),
  buildCountry({
    code: 'ID', name: 'Indonesia', flag: '🇮🇩', regionGroup: 'Asia-Pacific', phonePrefix: '+62', phonePlaceholder: '0812-3456-7890',
    subdivisionLabel: 'Province (Provinsi)', districtLabel: 'City / Regency (Kota / Kabupaten)',
    postalLabel: 'Kode Pos (5-digit)', postalPlaceholder: 'e.g. 12190 or 80361',
    streetLabel: 'Jalan, Nomor Rumah & RT/RW', streetPlaceholder: 'e.g. Jl. Raya Canggu No. 88',
    secondaryLineLabel: 'Kecamatan & Kelurahan / Desa', secondaryLinePlaceholder: 'e.g. Kec. Kuta Utara, Tibubeneng',
    logisticsHub: 'Tanjung Priok (Jakarta), Tanjung Perak (Surabaya) & Benoa (Bali)',
    subdivisions: [
      ['BA', 'Bali & Nusa Tenggara', ['Badung (Canggu / Seminyak / Uluwatu)', 'Gianyar (Ubud)', 'Denpasar / Sanur', 'Lombok (West Nusa Tenggara)']],
      ['JK', 'DKI Jakarta & West Java', ['Jakarta Selatan (Kebayoran / Kemang)', 'Jakarta Pusat / Utara (PIK)', 'Bandung', 'Bogor / Puncak', 'BSD City / Tangerang (Banten)']],
      ['JI', 'East Java, Central Java & Outer Islands', ['Surabaya', 'Yogyakarta / Semarang', 'Medan / Batam', 'Makassar / Labuan Bajo']],
    ],
  }),
  buildCountry({
    code: 'JP', name: 'Japan', flag: '🇯🇵', regionGroup: 'Asia-Pacific', phonePrefix: '+81', phonePlaceholder: '090-1234-5678',
    subdivisionLabel: 'Prefecture (都道府県)', districtLabel: 'City / Ward / Town (市区町村)',
    postalLabel: 'Postal Code (郵便番号 〒)', postalPlaceholder: 'e.g. 106-0032 or 399-9301',
    streetLabel: 'Chōme, Banchi & Building (丁目・番地)', streetPlaceholder: 'e.g. Roppongi 6-10-1, Villa 2',
    secondaryLineLabel: 'District / Town (町名)',
    addressFormatOrder: 'asian_prefecture_city_block',
    addressSystemSummary: 'Japan Post: 〒 Postal → Prefecture (県/都) → City/Ward (市区) → Chōme-Banchi',
    logisticsHub: 'Port of Tokyo / Yokohama / Osaka / Hakata (Direct Short-Sea Ro-Ro)',
    subdivisions: [
      ['13', 'Tokyo (東京都)', ['Minato-ku / Shibuya-ku', 'Setagaya-ku / Meguro-ku', 'Chiyoda-ku / Chūō-ku', 'Hachiōji / Okutama']],
      ['27', 'Osaka & Kyoto (大阪府・京都府)', ['Osaka-shi', 'Kyoto-shi', 'Kobe (Hyōgo)', 'Nara']],
      ['01', 'Hokkaido & Nagano (Resort Prefs)', ['Niseko / Kutchan (Hokkaido)', 'Sapporo', 'Karuizawa / Hakuba (Nagano)', 'Fujiyoshida / Yamanashi']],
      ['47', 'Okinawa, Kanagawa & Fukuoka', ['Naha / Onna (Okinawa)', 'Kamakura / Hakone (Kanagawa)', 'Fukuoka-shi / Itoshima', 'Nagoya (Aichi)']],
    ],
  }),
  buildCountry({
    code: 'KZ', name: 'Kazakhstan', flag: '🇰🇿', regionGroup: 'Asia-Pacific', phonePrefix: '+7', phonePlaceholder: '701 123 4567',
    subdivisionLabel: 'Region (Oblys) / City', districtLabel: 'District (Audan)',
    postalLabel: 'Postal Index (6-digit / A05F8K)', postalPlaceholder: 'e.g. 050000 or 010000',
    addressFormatOrder: 'european_street_postal_city',
    logisticsHub: 'Khorgos–Almaty Dry Port Rail/Highway Gateway (Direct China Border)',
    subdivisions: [
      ['ALA', 'Almaty', ['Medeu District', 'Bostandyk / Al-Farabi', 'Talgar / Ile-Alatau']],
      ['AST', 'Astana, Shymkent & Aktau', ['Astana (Yesil / Nura)', 'Shymkent', 'Aktau (Caspian Port)', 'Atyrau / Karaganda']],
    ],
  }),
  buildCountry({
    code: 'KG', name: 'Kyrgyzstan', flag: '🇰🇬', regionGroup: 'Asia-Pacific', phonePrefix: '+996', phonePlaceholder: '0555 123 456',
    subdivisionLabel: 'Region (Oblast) / City', districtLabel: 'District (Rayon)',
    postalLabel: 'Postal Code (6-digit)', postalPlaceholder: 'e.g. 720000',
    logisticsHub: 'Torugart / Irkeshtam China-Kyrgyzstan Direct Overland Corridor',
    subdivisions: [
      ['BSK', 'Bishkek & Chuy', ['Pervomaysky / Oktyabrsky (Bishkek)', 'Alamudun', 'Tokmok']],
      ['ISS', 'Issyk-Kul & Osh', ['Cholpon-Ata / Karakol (Issyk-Kul)', 'Osh City', 'Jalal-Abad']],
    ],
  }),
  buildCountry({
    code: 'LA', name: 'Laos', flag: '🇱🇦', regionGroup: 'Asia-Pacific', phonePrefix: '+856', phonePlaceholder: '020 5512 3456',
    subdivisionLabel: 'Province / Prefecture', districtLabel: 'District (Muang) / Village (Ban)',
    postalLabel: 'Postal Code (5-digit)', postalPlaceholder: 'e.g. 01000',
    logisticsHub: 'China–Laos Railway (Boten–Vientiane Dry Port Direct Rail)',
    subdivisions: [
      ['VTE', 'Vientiane Capital', ['Chanthabouly', 'Sisattanak / Xaysettha', 'Vang Vieng (Vientiane Prov.)']],
      ['LPB', 'Luang Prabang, Savannakhet & Champasak', ['Luang Prabang', 'Pakse (Champasak)', 'Savannakhet', 'Luang Namtha (Boten)']],
    ],
  }),
  buildCountry({
    code: 'MO', name: 'Macau SAR', flag: '🇲🇴', regionGroup: 'Asia-Pacific', phonePrefix: '+853', phonePlaceholder: '6612 3456',
    subdivisionLabel: 'Parish / Island', districtLabel: 'Zone / Street',
    postalRequired: false, postalLabel: 'Zone / Building Note (No Postal Code)',
    postalPlaceholder: 'Macau does not use postal codes (Optional)',
    logisticsHub: 'Macau Internal Harbor & Zhuhai Cross-Border Freight',
    subdivisions: [
      ['PEN', 'Macau Peninsula', ['Sé / Nam Van', 'NAPE / ZAPE', 'Nossa Senhora de Fátima']],
      ['TA', 'Taipa, Cotai & Coloane', ['Taipa', 'Cotai Strip', 'Coloane Village / Hac Sa']],
    ],
  }),
  buildCountry({
    code: 'MY', name: 'Malaysia', flag: '🇲🇾', regionGroup: 'Asia-Pacific', phonePrefix: '+60', phonePlaceholder: '012-345 6789',
    subdivisionLabel: 'State / Federal Territory', districtLabel: 'District / Town (Bandar / Daerah)',
    postalLabel: 'Postcode (5-digit)', postalPlaceholder: 'e.g. 50450 or 81200',
    streetLabel: 'Lot / House No., Jalan & Taman', streetPlaceholder: 'e.g. No. 18 Jalan Bukit Bintang, Taman Seputeh',
    addressFormatOrder: 'western_street_city_sub_postal',
    logisticsHub: 'Port Klang (Westports) & Port of Tanjung Pelepas (PTP)',
    subdivisions: [
      ['KUL', 'Kuala Lumpur & Selangor', ['KLCC / Bukit Bintang / Mont Kiara / Bangsar', 'Petaling Jaya / Damansara / Subang', 'Shah Alam / Klang / Cyberjaya']],
      ['JHR', 'Johor & Melaka', ['Johor Bahru / Iskandar Puteri', 'Desaru Coast', 'Melaka City']],
      ['PNG', 'Penang, Perak & Sabah/Sarawak', ['George Town / Batu Ferringhi (Penang)', 'Langkawi (Kedah)', 'Kota Kinabalu (Sabah)', 'Kuching (Sarawak)']],
    ],
  }),
  buildCountry({
    code: 'MV', name: 'Maldives', flag: '🇲🇻', regionGroup: 'Asia-Pacific', phonePrefix: '+960', phonePlaceholder: '777-1234',
    subdivisionLabel: 'Atoll / City', districtLabel: 'Island / Ward',
    postalLabel: 'Postal Code (5-digit)', postalPlaceholder: 'e.g. 20026',
    logisticsHub: 'Malé Commercial Harbour & Hulhumalé Barge Distribution',
    subdivisions: [
      ['MLE', 'Malé City & Hulhumalé', ['Malé (Henveiru / Maafannu)', 'Hulhumalé Phase 1 & 2', 'Vilimalé']],
      ['KAA', 'Kaafu, Baa & Ari Atolls', ['Maafushi / Kaafu Resort Islands', 'Addu City (Seenu)', 'Baa Atoll', 'Alifu Dhaalu']],
    ],
  }),
  buildCountry({
    code: 'MN', name: 'Mongolia', flag: '🇲🇳', regionGroup: 'Asia-Pacific', phonePrefix: '+976', phonePlaceholder: '9911 2345',
    subdivisionLabel: 'Capital / Province (Aimag)', districtLabel: 'District (Düüreg) / Sum',
    postalLabel: 'Zip Code (5-digit)', postalPlaceholder: 'e.g. 14200',
    logisticsHub: 'Erenhot–Zamyn-Üüd Rail & Highway Corridor (Direct China Border)',
    subdivisions: [
      ['UB', 'Ulaanbaatar', ['Sükhbaatar / Chingeltei (Center)', 'Khan-Uul (Zaisan / Yarmag)', 'Bayanzürkh']],
      ['AIM', 'Darkhan, Orkhon & Aimags', ['Darkhan', 'Erdenet (Orkhon)', 'Dalanzadgad (Ömnögovi)']],
    ],
  }),
  buildCountry({
    code: 'MM', name: 'Myanmar', flag: '🇲🇲', regionGroup: 'Asia-Pacific', phonePrefix: '+95', phonePlaceholder: '09 512 3456',
    subdivisionLabel: 'Region / State', districtLabel: 'Township / Ward',
    postalLabel: 'Postal Code (5–7 digit)', postalPlaceholder: 'e.g. 11181 or 1118101',
    logisticsHub: 'Port of Yangon (MITT Thilawa) & Muse–Mandalay Highway',
    subdivisions: [
      ['YGN', 'Yangon Region', ['Bahan / Golden Valley', 'Yankin / Mayangone', 'Sanchaung / Hlaing', 'Thanlyin (Thilawa)']],
      ['MDY', 'Mandalay, Naypyidaw & Shan', ['Mandalay', 'Naypyidaw', 'Taunggyi / Kalaw (Shan)', 'Mawlamyine']],
    ],
  }),
  buildCountry({
    code: 'NP', name: 'Nepal', flag: '🇳🇵', regionGroup: 'Asia-Pacific', phonePrefix: '+977', phonePlaceholder: '984-1234567',
    subdivisionLabel: 'Province', districtLabel: 'District / Municipality / Ward',
    postalLabel: 'Postal Code (5-digit)', postalPlaceholder: 'e.g. 44600',
    logisticsHub: 'Haldia/Kolkata Transit & Kerung/Tatopani China-Nepal Highway',
    subdivisions: [
      ['BAG', 'Bagmati (Kathmandu Valley)', ['Kathmandu Metro (Lazimpat / Maharajgunj)', 'Lalitpur (Patan / Jhamsikhel)', 'Bhaktapur', 'Chitwan']],
      ['GAN', 'Gandaki, Lumbini & Koshi', ['Pokhara (Lakeside)', 'Bhairahawa / Lumbini', 'Biratnagar', 'Birgunj']],
    ],
  }),
  buildCountry({
    code: 'PK', name: 'Pakistan', flag: '🇵🇰', regionGroup: 'Asia-Pacific', phonePrefix: '+92', phonePlaceholder: '0300 1234567',
    subdivisionLabel: 'Province / Capital Territory', districtLabel: 'City / Tehsil / Phase',
    postalLabel: 'Postal Code (5-digit)', postalPlaceholder: 'e.g. 44000 or 75500',
    streetLabel: 'House / Plot No., Street & Sector / DHA Phase',
    logisticsHub: 'Port Qasim / KICT Karachi & Gwadar–CPEC Overland Freight',
    subdivisions: [
      ['ICT', 'Islamabad Capital Territory', ['Sector F-6 / F-7 / F-8', 'Bahria Town / DHA Islamabad', 'E-7 / E-11']],
      ['PB', 'Punjab (Lahore / Rawalpindi)', ['Lahore (DHA / Gulberg / Model Town)', 'Rawalpindi', 'Faisalabad', 'Multan']],
      ['SD_PK', 'Sindh & KP', ['Karachi (Clifton / DHA Phases 1-8)', 'Peshawar (Hayatabad)', 'Quetta', 'Gilgit / Skardu']],
    ],
  }),
  buildCountry({
    code: 'PH', name: 'Philippines', flag: '🇵🇭', regionGroup: 'Asia-Pacific', phonePrefix: '+63', phonePlaceholder: '0917 123 4567',
    subdivisionLabel: 'Region / Province', districtLabel: 'City / Municipality',
    postalLabel: 'ZIP Code (4-digit)', postalPlaceholder: 'e.g. 1634 (BGC) or 6000 (Cebu)',
    streetLabel: 'House / Lot No. & Street Name', streetPlaceholder: 'e.g. Lot 8 32nd Street, Crescent Park',
    secondaryLineLabel: 'Barangay / Subdivision / Village', secondaryLinePlaceholder: 'e.g. Brgy. Fort Bonifacio or Ayala Alabang',
    addressFormatOrder: 'western_street_city_sub_postal',
    addressSystemSummary: 'PHLPost: House/Street → Barangay → City/Municipality → Province → 4-digit ZIP',
    logisticsHub: 'Port of Manila (MICT) / Subic Bay / Cebu International Port',
    subdivisions: [
      ['NCR', 'Metro Manila (NCR)', ['Taguig (BGC) / Makati', 'Quezon City / Ortigas (Pasig)', 'Alabang (Muntinlupa) / Parañaque', 'Manila / Pasay']],
      ['CAL', 'Calabarzon & Luzon Provinces', ['Tagaytay / Cavite / Laguna (Nuvali)', 'Batangas (Nasugbu / Lipa)', 'Clark / Pampanga / Subic', 'Baguio / La Union']],
      ['VIS', 'Visayas & Mindanao', ['Cebu City / Mactan', 'Siargao / Surigao', 'Boracay (Aklan) / Iloilo', 'Davao City / Palawan']],
    ],
  }),
  buildCountry({
    code: 'SG', name: 'Singapore', flag: '🇸🇬', regionGroup: 'Asia-Pacific', phonePrefix: '+65', phonePlaceholder: '9123 4567',
    subdivisionLabel: 'Planning Region', districtLabel: 'Town / Planning Area',
    postalLabel: 'Postal Code (6-digit)', postalPlaceholder: 'e.g. 018956 or 098585',
    streetLabel: 'Block / House No., Street Name & Unit #', streetPlaceholder: 'e.g. 21 Sentosa Cove Way',
    addressFormatOrder: 'western_street_city_sub_postal',
    logisticsHub: 'Tuas Mega Port / PSA Singapore Hub',
    subdivisions: [
      ['CEN_SG', 'Central Region', ['Orchard / Tanglin / Bukit Timah', 'Marina Bay / Downtown Core', 'Sentosa Cove / Harbourfront', 'Novena / Bishan']],
      ['OUT_SG', 'East, West, North & North-East', ['East Coast / Katong / Changi', 'Jurong / Tuas', 'Woodlands / Yishun', 'Punggol / Sengkang']],
    ],
  }),
  buildCountry({
    code: 'KR', name: 'South Korea', flag: '🇰🇷', regionGroup: 'Asia-Pacific', phonePrefix: '+82', phonePlaceholder: '010-1234-5678',
    subdivisionLabel: 'Province / Special City (도/특별시)', districtLabel: 'Si / Gun / Gu (시/군/구)',
    postalLabel: 'Postal Code (5-digit 우편번호)', postalPlaceholder: 'e.g. 06035 or 63000',
    streetLabel: 'Road Name & Building No. (도로명 주소)', streetPlaceholder: 'e.g. Teheran-ro 152, Dong/Ho',
    addressFormatOrder: 'asian_prefecture_city_block',
    addressSystemSummary: 'Korea Road-Name System: 5-digit Code → City/Province → Gu/Si → Road Name & Bldg No.',
    logisticsHub: 'Port of Busan / Incheon / Pyeongtaek Direct Yellow Sea Line',
    subdivisions: [
      ['SEO', 'Seoul Special City (서울특별시)', ['Gangnam-gu / Seocho-gu', 'Yongsan-gu / Hannam-dong', 'Jongno-gu / Jung-gu', 'Mapo-gu / Songpa-gu']],
      ['GYG', 'Gyeonggi-do & Incheon', ['Seongnam (Bundang / Pangyo)', 'Yongin / Yangpyeong', 'Songdo (Incheon)', 'Gapyeong / Paju']],
      ['BUS', 'Busan, Jeju & Regional', ['Busan (Haeundae / Centum)', 'Jeju Island (Jeju-si / Seogwipo)', 'Daegu / Daejeon / Gwangju', 'Gangneung / Sokcho (Gangwon)']],
    ],
  }),
  buildCountry({
    code: 'LK', name: 'Sri Lanka', flag: '🇱🇰', regionGroup: 'Asia-Pacific', phonePrefix: '+94', phonePlaceholder: '077 123 4567',
    subdivisionLabel: 'Province', districtLabel: 'District / City',
    postalLabel: 'Postal Code (5-digit)', postalPlaceholder: 'e.g. 00300 or 20000',
    logisticsHub: 'Port of Colombo (CICT) & Hambantota International Port',
    subdivisions: [
      ['WP', 'Western Province (Colombo)', ['Colombo 1-15 (Cinnamon Gardens / Kollupitiya)', 'Dehiwala / Mount Lavinia', 'Negombo']],
      ['SP', 'Southern, Central & Coast', ['Galle / Unawatuna / Weligama', 'Kandy', 'Nuwara Eliya / Ella', 'Trincomalee']],
    ],
  }),
  buildCountry({
    code: 'TW', name: 'Taiwan', flag: '🇹🇼', regionGroup: 'Asia-Pacific', phonePrefix: '+886', phonePlaceholder: '0912 345 678',
    subdivisionLabel: 'City / County (縣/市)', districtLabel: 'District / Township (區/鎮/鄉)',
    postalLabel: 'Postal Code (3+3 / 5-digit)', postalPlaceholder: 'e.g. 110 or 10690',
    streetLabel: 'Section, Road/Street, Lane & No.', streetPlaceholder: 'e.g. Sec. 5, Xinyi Rd, No. 7',
    addressFormatOrder: 'asian_prefecture_city_block',
    logisticsHub: 'Port of Kaohsiung / Keelung / Taichung Direct Cross-Strait',
    subdivisions: [
      ['TPE', 'Taipei & New Taipei', ['Xinyi / Da\'an / Zhongshan (Taipei)', 'Beitou / Shilin / Neihu', 'Banqiao / Tamsui / Xindian (New Taipei)']],
      ['TCH', 'Taichung, Tainan & Kaohsiung', ['Taichung (Xitun / Nantun)', 'Kaohsiung (Gushan / Zuoying)', 'Tainan', 'Hualien / Taitung / Kenting']],
    ],
  }),
  buildCountry({
    code: 'TJ', name: 'Tajikistan', flag: '🇹🇯', regionGroup: 'Asia-Pacific', phonePrefix: '+992', phonePlaceholder: '90 123 4567',
    subdivisionLabel: 'Region (Viloyat) / City', districtLabel: 'District (Nohiya)',
    postalLabel: 'Postal Code (6-digit)', postalPlaceholder: 'e.g. 734000',
    logisticsHub: 'Kulma Pass Direct China-Tajikistan Corridor',
    subdivisions: [
      ['DYU', 'Dushanbe', ['Ismoili Somoni', 'Shohmansur / Firdavsi / Sino']],
      ['SUG', 'Sughd & Khatlon', ['Khujand', 'Bokhtar', 'Khorog']],
    ],
  }),
  buildCountry({
    code: 'TH', name: 'Thailand', flag: '🇹🇭', regionGroup: 'Asia-Pacific', phonePrefix: '+66', phonePlaceholder: '081 234 5678',
    subdivisionLabel: 'Province (Changwat)', districtLabel: 'District (Amphoe / Khet)',
    postalLabel: 'Postal Code (5-digit)', postalPlaceholder: 'e.g. 10110 or 83110',
    streetLabel: 'House No., Soi / Moo & Road (Thanon)', streetPlaceholder: 'e.g. 88/12 Sukhumvit Soi 55 (Thonglor)',
    secondaryLineLabel: 'Sub-District (Tambon / Khwaeng)',
    logisticsHub: 'Port of Laem Chabang (EEC) & Bangkok Klong Toey',
    subdivisions: [
      ['BKK', 'Bangkok (Krung Thep)', ['Watthana / Khlong Toei (Sukhumvit)', 'Pathum Wan / Sathon / Silom', 'Chatuchak / Bang Na']],
      ['HKT', 'Phuket, Samui & Pattaya (Islands/Coast)', ['Phuket (Cherngtalay / Thalang / Patong)', 'Koh Samui / Koh Phangan (Surat Thani)', 'Pattaya / Bang Lamung (Chonburi)', 'Hua Hin / Krabi']],
      ['CNX', 'Chiang Mai & North/Isan', ['Chiang Mai (Mueang / Hang Dong / Mae Rim)', 'Chiang Rai', 'Khao Yai / Nakhon Ratchasima']],
    ],
  }),
  buildCountry({
    code: 'TL', name: 'Timor-Leste', flag: '🇹🇱', regionGroup: 'Asia-Pacific', phonePrefix: '+670', phonePlaceholder: '7723 4567',
    subdivisionLabel: 'Municipality', districtLabel: 'Administrative Post / Suco',
    postalRequired: false,
    logisticsHub: 'Tibar Bay Deepwater Port (Dili)',
    subdivisions: [
      ['DI', 'Dili', ['Vera Cruz / Nain Feto', 'Dom Aleixo / Cristo Rei']],
      ['MUN', 'Baucau, Liquiçá & Oecusse', ['Baucau', 'Liquiçá', 'Pante Macassar (Oecusse)']],
    ],
  }),
  buildCountry({
    code: 'TM', name: 'Turkmenistan', flag: '🇹🇲', regionGroup: 'Asia-Pacific', phonePrefix: '+993', phonePlaceholder: '65 123456',
    subdivisionLabel: 'Welayat (Province) / City', districtLabel: 'Etrap (District)',
    postalLabel: 'Postal Code (6-digit)', postalPlaceholder: 'e.g. 744000',
    logisticsHub: 'Turkmenbashi International Seaport / Trans-Caspian Route',
    subdivisions: [
      ['ASB', 'Ashgabat', ['Bagtyýarlyk / Berkararlyk', 'Köpetdag', 'Arkadag']],
      ['WEL', 'Balkan, Mary & Lebap', ['Turkmenbashi / Awaza', 'Mary', 'Türkmenabat']],
    ],
  }),
  buildCountry({
    code: 'UZ', name: 'Uzbekistan', flag: '🇺🇿', regionGroup: 'Asia-Pacific', phonePrefix: '+998', phonePlaceholder: '90 123 45 67',
    subdivisionLabel: 'Region (Viloyat) / City', districtLabel: 'District (Tuman)',
    postalLabel: 'Postal Index (6-digit)', postalPlaceholder: 'e.g. 100000',
    addressFormatOrder: 'european_street_postal_city',
    logisticsHub: 'Khorgos–Tashkent Direct China-Central Asia Freight Rail',
    subdivisions: [
      ['TAS', 'Tashkent', ['Mirzo-Ulugbek / Yunusabad', 'Yakkasaray / Shaykhantahur', 'Chimgan / Bostanliq']],
      ['SAM', 'Samarkand, Bukhara & Fergana', ['Samarkand', 'Bukhara', 'Fergana / Andijan', 'Khiva']],
    ],
  }),
  buildCountry({
    code: 'VN', name: 'Vietnam', flag: '🇻🇳', regionGroup: 'Asia-Pacific', phonePrefix: '+84', phonePlaceholder: '090 123 4567',
    subdivisionLabel: 'Province / Municipality (Tỉnh/TP)', districtLabel: 'District (Quận / Huyện)',
    postalLabel: 'Postal Code (5-digit)', postalPlaceholder: 'e.g. 700000 or 100000',
    streetLabel: 'House No., Street (Đường) & Ward (Phường)', streetPlaceholder: 'e.g. 28 Thảo Điền Street, Thảo Điền Ward',
    logisticsHub: 'Cat Lai / Cai Mep (Ho Chi Minh) & Hai Phong Direct Sea/Border',
    subdivisions: [
      ['HCM', 'Ho Chi Minh City', ['Thu Duc City (Thao Dien / District 2 / District 9)', 'District 1 / District 3', 'District 7 (Phu My Hung)', 'Binh Thanh / Nha Be']],
      ['HAN', 'Hanoi & Northern Provinces', ['Hoan Kiem / Tay Ho / Ba Dinh', 'Cau Giay / Nam Tu Liem', 'Ha Long (Quang Ninh)', 'Hai Phong']],
      ['DAD', 'Da Nang, Nha Trang & Phu Quoc', ['Da Nang / Hoi An', 'Nha Trang (Khanh Hoa)', 'Phu Quoc Island (Kien Giang)', 'Da Lat (Lam Dong)']],
    ],
  }),

  // =========================================================
  // MIDDLE EAST (14 additional countries importing from China)
  // =========================================================
  buildCountry({
    code: 'BH', name: 'Bahrain', flag: '🇧🇭', regionGroup: 'Middle East', phonePrefix: '+973', phonePlaceholder: '3612 3456',
    subdivisionLabel: 'Governorate', districtLabel: 'City / Town / Island',
    postalLabel: 'Block Number (3–4 digit)', postalPlaceholder: 'e.g. Block 338 or 428',
    streetLabel: 'Building/Villa, Road & Block No.', streetPlaceholder: 'e.g. Villa 12, Road 3803, Block 338',
    addressFormatOrder: 'middle_east_zone_street_bldg',
    logisticsHub: 'Khalifa Bin Salman Port (KBSP) Bahrain',
    subdivisions: [
      ['CAP_BH', 'Capital & Muharraq', ['Manama / Seef / Reef Island', 'Amwaj Islands / Diyar Al Muharraq', 'Juffair / Adliya']],
      ['NOR_BH', 'Northern & Southern', ['Saar / Janabiya / Riffa', 'Durrat Al Bahrain']],
    ],
  }),
  buildCountry({
    code: 'IR', name: 'Iran', flag: '🇮🇷', regionGroup: 'Middle East', phonePrefix: '+98', phonePlaceholder: '0912 345 6789',
    subdivisionLabel: 'Province (Ostan)', districtLabel: 'City / County (Shahrestan)',
    postalLabel: 'Postal Code (10-digit)', postalPlaceholder: 'e.g. 19917-12345',
    logisticsHub: 'Bandar Abbas (Shahid Rajaee) & Chabahar Port',
    subdivisions: [
      ['THR', 'Tehran', ['North Tehran (Elahieh / Zaferanieh / Niavaran)', 'Central / West Tehran', 'Lavasan / Karaj']],
      ['OST', 'Isfahan, Shiraz, Kish & Mashhad', ['Isfahan', 'Shiraz', 'Kish Island', 'Mashhad / Tabriz']],
    ],
  }),
  buildCountry({
    code: 'IQ', name: 'Iraq', flag: '🇮🇶', regionGroup: 'Middle East', phonePrefix: '+964', phonePlaceholder: '0770 123 4567',
    subdivisionLabel: 'Governorate', districtLabel: 'District / Neighborhood',
    postalLabel: 'Postal Code (5-digit Optional)', postalPlaceholder: 'e.g. 10001 or 44001', postalRequired: false,
    logisticsHub: 'Umm Qasr Port (Basra) Container Terminal',
    subdivisions: [
      ['BGW', 'Baghdad', ['Al-Mansour', 'Karrada / Jadriya', 'Other Baghdad District']],
      ['EBL', 'Erbil (Kurdistan Region) & Basra', ['Erbil (Empire World / Ankawa)', 'Sulaymaniyah', 'Basra', 'Najaf / Karbala']],
    ],
  }),
  buildCountry({
    code: 'IL', name: 'Israel', flag: '🇮🇱', regionGroup: 'Middle East', phonePrefix: '+972', phonePlaceholder: '050-123-4567',
    subdivisionLabel: 'District', districtLabel: 'City / Regional Council',
    postalLabel: 'Mikud (7-digit Postal Code)', postalPlaceholder: 'e.g. 6744320',
    logisticsHub: 'Port of Haifa (SIPG Bayport) & Ashdod Port',
    subdivisions: [
      ['TA', 'Tel Aviv & Central District', ['Tel Aviv-Yafo', 'Herzliya Pituach / Ra\'anana', 'Rishon LeZion / Caesarea']],
      ['JM', 'Jerusalem, Haifa & North/South', ['Jerusalem', 'Haifa', 'Galilee / Golan Councils', 'Eilat / Negev']],
    ],
  }),
  buildCountry({
    code: 'JO', name: 'Jordan', flag: '🇯🇴', regionGroup: 'Middle East', phonePrefix: '+962', phonePlaceholder: '07 9123 4567',
    subdivisionLabel: 'Governorate', districtLabel: 'City / Area',
    postalLabel: 'Postal Code (5-digit)', postalPlaceholder: 'e.g. 11183',
    logisticsHub: 'Port of Aqaba Red Sea Container Terminal',
    subdivisions: [
      ['AM_JO', 'Amman Governorate', ['Abdoun / Dabouq / Sweifieh', 'Al-Abdali', 'Dead Sea / Madaba']],
      ['AQ_JO', 'Aqaba & Northern Governorates', ['Aqaba (Ayla / Tala Bay)', 'Irbid', 'Jerash / Petra']],
    ],
  }),
  buildCountry({
    code: 'KW', name: 'Kuwait', flag: '🇰🇼', regionGroup: 'Middle East', phonePrefix: '+965', phonePlaceholder: '5012 3456',
    subdivisionLabel: 'Governorate', districtLabel: 'Area / Block (Qita\'a)',
    postalLabel: 'Postal Code (5-digit)', postalPlaceholder: 'e.g. 13001 or 20001',
    streetLabel: 'PACI / Block, Street & House / Plot No.', streetPlaceholder: 'e.g. Block 4, Street 12, House 8',
    addressFormatOrder: 'middle_east_zone_street_bldg',
    logisticsHub: 'Shuwaikh & Shuaiba Ports (Kuwait Maritime Gateway)',
    subdivisions: [
      ['AS_KW', 'Al Asimah & Hawalli', ['Kuwait City / Sharq', 'Salmiya / Hawalli', 'Abdullah Al-Salem / Mishref']],
      ['AH_KW', 'Al Ahmadi & Al Jahra', ['Sabah Al-Ahmad Sea City (Khiran)', 'Mangaf / Fahaheel', 'Al Jahra']],
    ],
  }),
  buildCountry({
    code: 'LB', name: 'Lebanon', flag: '🇱🇧', regionGroup: 'Middle East', phonePrefix: '+961', phonePlaceholder: '03 123 456',
    subdivisionLabel: 'Governorate', districtLabel: 'District (Caza) / Town',
    postalLabel: 'Postal Code (4–8 digit Optional)', postalPlaceholder: 'e.g. 2038 3054 (Optional)', postalRequired: false,
    logisticsHub: 'Port of Beirut & Port of Tripoli',
    subdivisions: [
      ['BA_LB', 'Beirut & Mount Lebanon', ['Beirut (Achrafieh / Hamra / Downtown)', 'Metn / Broummana / Bikfaya', 'Keserwan (Jounieh / Faqra)', 'Chouf / Batroun']],
      ['NOR_LB', 'North, South & Bekaa', ['Tripoli', 'Byblos (Jbeil)', 'Sidon / Tyre', 'Zahle']],
    ],
  }),
  buildCountry({
    code: 'OM', name: 'Oman', flag: '🇴🇲', regionGroup: 'Middle East', phonePrefix: '+968', phonePlaceholder: '9123 4567',
    subdivisionLabel: 'Governorate', districtLabel: 'Wilayat (District)',
    postalLabel: 'Postal Code / P.O. Box (3-digit)', postalPlaceholder: 'e.g. 100 or 112',
    streetLabel: 'Way Number (Sikka), Building/Plot & Area', streetPlaceholder: 'e.g. Way 3015, Villa 14, Al Mouj',
    addressFormatOrder: 'middle_east_zone_street_bldg',
    logisticsHub: 'Port of Sohar, Salalah & Duqm Free Zone Port',
    subdivisions: [
      ['MCT', 'Muscat Governorate', ['Al Mouj / Seeb', 'Qurum / Shatti Al Qurum', 'Bousher / Al Khuwair', 'Yiti / Muscat Hills']],
      ['SOH', 'Dhofar (Salalah) & Al Batinah', ['Salalah', 'Sohar', 'Nizwa / Jebel Akhdar', 'Duqm']],
    ],
  }),
  buildCountry({
    code: 'PS', name: 'Palestine', flag: '🇵🇸', regionGroup: 'Middle East', phonePrefix: '+970', phonePlaceholder: '059 912 3456',
    subdivisionLabel: 'Governorate', districtLabel: 'City / Town',
    postalLabel: 'Postal Code', postalPlaceholder: 'e.g. P600 (Optional)', postalRequired: false,
    logisticsHub: 'Jordan Valley / Ashdod / Haifa Regional Port Access',
    subdivisions: [
      ['WB', 'West Bank Governorates', ['Ramallah & Al-Bireh / Rawabi', 'Bethlehem', 'Nablus', 'Jericho / Hebron']],
      ['GZ_PS', 'Gaza Governorates', ['Gaza City', 'Khan Yunis', 'Rafah']],
    ],
  }),
  buildCountry({
    code: 'QA', name: 'Qatar', flag: '🇶🇦', regionGroup: 'Middle East', phonePrefix: '+974', phonePlaceholder: '5512 3456',
    subdivisionLabel: 'Municipality (Baladiyah)', districtLabel: 'District / Master Community',
    postalRequired: false, postalLabel: 'Zone-Street-Building (Blue Plate) / P.O. Box', postalPlaceholder: 'e.g. Zone 66, St 880, Bldg 12 (Optional)',
    postalFormatHint: 'Qatar uses National Address Blue Plate (Zone / Street / Bldg) instead of ZIP codes',
    streetLabel: 'Zone No., Street No. & Building / Villa No.', streetPlaceholder: 'e.g. Zone 66, Street 880, Villa 14 (Al Waab)',
    streetRequired: true,
    addressFormatOrder: 'middle_east_zone_street_bldg',
    addressSystemSummary: 'Q-Post National Address: Zone-Street-Building (Blue Plate) → District → Municipality',
    logisticsHub: 'Hamad Port (Mesaieed) Container Terminal',
    subdivisions: [
      ['DA', 'Doha (Ad-Dawhah)', ['The Pearl-Qatar & West Bay', 'Msheireb / Al Sadd', 'Al Waab / Aspire Zone', 'Old Airport / Najma']],
      ['RY', 'Al Rayyan, Al Wakrah & Lusail', ['Lusail City (Al Daayen)', 'Al Rayyan / Education City', 'Al Wakrah / Al Khor']],
    ],
  }),
  buildCountry({
    code: 'SA', name: 'Saudi Arabia', flag: '🇸🇦', regionGroup: 'Middle East', phonePrefix: '+966', phonePlaceholder: '050 123 4567',
    subdivisionLabel: 'Region (Mintaqah)', districtLabel: 'City / Governorate',
    postalLabel: 'National Postal Code (5-digit)', postalPlaceholder: 'e.g. 12211 or 23432',
    streetLabel: '4-digit Bldg No., Street & Short Address (e.g. RRRD1234)', streetPlaceholder: 'e.g. 4215 King Fahd Rd, Al Olaya',
    secondaryLineLabel: 'District (Al-Hayy) & Additional 4-digit No.', secondaryLinePlaceholder: 'e.g. Al Olaya, Add. No. 7890',
    addressFormatOrder: 'middle_east_zone_street_bldg',
    addressSystemSummary: 'SPL National Address: Building No. & Street → District → City → 5-digit Postal Code',
    logisticsHub: 'Jeddah Islamic Port, King Abdullah Port & Dammam Port',
    subdivisions: [
      ['RUH', 'Riyadh Region', ['Riyadh (Al Olaya / Diplomatic Quarter / KAFD)', 'Diriyah / Al Yasmin / Al Malqa', 'Al Kharj']],
      ['JED', 'Makkah & Madinah Regions', ['Jeddah (Obhur / Al Rawdah / Corniche)', 'Makkah / Taif', 'Madinah / AlUla / Red Sea Project']],
      ['DMM', 'Eastern Province & NEOM (Tabuk)', ['Dammam / Al Khobar / Dhahran', 'Jubail', 'Tabuk / NEOM (Oxagon / Sindalah)']],
    ],
  }),
  buildCountry({
    code: 'SY', name: 'Syria', flag: '🇸🇾', regionGroup: 'Middle East', phonePrefix: '+963', phonePlaceholder: '0944 123 456',
    subdivisionLabel: 'Governorate', districtLabel: 'City / District',
    postalRequired: false,
    logisticsHub: 'Port of Latakia & Port of Tartus',
    subdivisions: [
      ['DAM', 'Damascus & Rif Dimashq', ['Damascus (Malki / Mazzeh / Kafr Sousa)', 'Yaafour / Saboura']],
      ['ALP', 'Aleppo, Latakia & Homs', ['Aleppo', 'Latakia / Tartus', 'Homs']],
    ],
  }),
  buildCountry({
    code: 'TR', name: 'Turkey', flag: '🇹🇷', regionGroup: 'Middle East', phonePrefix: '+90', phonePlaceholder: '0532 123 45 67',
    subdivisionLabel: 'Province (İl)', districtLabel: 'District (İlçe) & Neighborhood',
    postalLabel: 'Posta Kodu (5-digit)', postalPlaceholder: 'e.g. 34394 or 48400',
    streetLabel: 'Mahalle, Cadde / Sokak & Kapı No.', streetPlaceholder: 'e.g. Bebek Mah., Cevdet Paşa Cad. No: 14',
    addressFormatOrder: 'european_street_postal_city',
    logisticsHub: 'Ambarlı (Istanbul) / Port of Mersin / İzmir Alsancak',
    subdivisions: [
      ['IST', 'Istanbul', ['Beşiktaş / Sarıyer / Beykoz', 'Kadıköy / Üsküdar', 'Şişli / Beyoğlu / Bakırköy', 'Çatalca / Şile']],
      ['ANK', 'Ankara, İzmir & Muğla (Aegean/Med)', ['İzmir (Çeşme / Urla / Alaçatı)', 'Bodrum / Fethiye / Marmaris (Muğla)', 'Antalya (Kaş / Kemer / Alanya)', 'Ankara (Çankaya)']],
    ],
  }),
  buildCountry({
    code: 'YE', name: 'Yemen', flag: '🇾🇪', regionGroup: 'Middle East', phonePrefix: '+967', phonePlaceholder: '770 123 456',
    subdivisionLabel: 'Governorate', districtLabel: 'District / City',
    postalRequired: false,
    logisticsHub: 'Port of Aden & Mukalla Container Terminals',
    subdivisions: [
      ['ADE', 'Aden & Hadhramaut', ['Aden (Crater / Khormaksar)', 'Mukalla (Hadhramaut)', 'Socotra']],
      ['SAN', 'Sana\'a & Taiz', ['Sana\'a (Hadda)', 'Taiz', 'Al Hudaydah']],
    ],
  }),

  // =========================================================
  // EUROPE (44 additional countries importing from China)
  // =========================================================
  buildCountry({
    code: 'AL', name: 'Albania', flag: '🇦🇱', regionGroup: 'Europe', phonePrefix: '+355', phonePlaceholder: '069 123 4567',
    subdivisionLabel: 'County (Qark)', districtLabel: 'Municipality (Bashki)',
    postalLabel: 'Kodi Postar (4-digit)', postalPlaceholder: 'e.g. 1001',
    addressFormatOrder: 'european_street_postal_city',
    logisticsHub: 'Port of Durrës Adriatic Container Terminal',
    subdivisions: [
      ['TR_AL', 'Tirana & Durrës', ['Tirana (Blloku / Liqeni / Farka)', 'Durrës / Lalëz Bay']],
      ['VL_AL', 'Vlorë, Sarandë & Shkodër', ['Vlorë / Palasë', 'Sarandë / Ksamil', 'Shkodër']],
    ],
  }),
  buildCountry({
    code: 'AD', name: 'Andorra', flag: '🇦🇩', regionGroup: 'Europe', phonePrefix: '+376', phonePlaceholder: '312 345',
    subdivisionLabel: 'Parish (Parròquia)', districtLabel: 'Town / Village',
    postalLabel: 'Codi Postal (AD + 3 digits)', postalPlaceholder: 'e.g. AD500',
    addressFormatOrder: 'european_street_postal_city',
    logisticsHub: 'Port of Barcelona Overland Pyrenean Transport',
    subdivisions: [
      ['AND', 'Andorra la Vella & Escaldes', ['Andorra la Vella', 'Escaldes-Engordany', 'La Massana / Ordino']],
      ['CAN', 'Canillo / Encamp / Sant Julià', ['Canillo / Soldeu', 'Encamp', 'Sant Julià de Lòria']],
    ],
  }),
  buildCountry({
    code: 'AT', name: 'Austria', flag: '🇦🇹', regionGroup: 'Europe', phonePrefix: '+43', phonePlaceholder: '0664 1234567',
    subdivisionLabel: 'Federal State (Bundesland)', districtLabel: 'District / City (Bezirk / Stadt)',
    postalLabel: 'Postleitzahl (4-digit)', postalPlaceholder: 'e.g. 1010 or 5020',
    streetLabel: 'Straße & Hausnummer',
    addressFormatOrder: 'european_street_postal_city',
    logisticsHub: 'Koper / Hamburg Intermodal Rail-Truck to Vienna',
    subdivisions: [
      ['VIE', 'Vienna & Lower Austria', ['Wien (1.-23. Bezirk)', 'Klosterneuburg / Baden', 'St. Pölten']],
      ['TIR', 'Salzburg, Tyrol & Styria', ['Salzburg', 'Innsbruck / Kitzbühel (Tyrol)', 'Graz (Styria)', 'Linz']],
    ],
  }),
  buildCountry({
    code: 'BY', name: 'Belarus', flag: '🇧🇾', regionGroup: 'Europe', phonePrefix: '+375', phonePlaceholder: '29 123-45-67',
    subdivisionLabel: 'Voblast / Capital City', districtLabel: 'District (Raion)',
    postalLabel: 'Postal Index (6-digit)', postalPlaceholder: 'e.g. 220030',
    addressFormatOrder: 'european_street_postal_city',
    logisticsHub: 'China-Europe Railway Express (Great Stone Industrial Park Minsk)',
    subdivisions: [
      ['MSQ', 'Minsk', ['Tsentralny / Sovetsky', 'Pervomaysky / Great Stone Axis']],
      ['OBL_BY', 'Brest, Grodno & Vitebsk', ['Brest', 'Grodno', 'Vitebsk / Gomel']],
    ],
  }),
  buildCountry({
    code: 'BE', name: 'Belgium', flag: '🇧🇪', regionGroup: 'Europe', phonePrefix: '+32', phonePlaceholder: '0470 12 34 56',
    subdivisionLabel: 'Region / Province', districtLabel: 'Municipality / Commune',
    postalLabel: 'Postal Code (4-digit)', postalPlaceholder: 'e.g. 1000 or 2000',
    addressFormatOrder: 'european_street_postal_city',
    logisticsHub: 'Port of Antwerp-Bruges (Zeebrugge Heavy EU Gateway)',
    subdivisions: [
      ['BRU', 'Brussels-Capital Region', ['Brussels City / Ixelles / Uccle', 'Woluwe / Waterloo (Brabant)']],
      ['VLA', 'Flanders & Wallonia', ['Antwerp (Antwerpen)', 'Ghent / Bruges / Knokke', 'Liège / Namur (Wallonia)']],
    ],
  }),
  buildCountry({
    code: 'BA', name: 'Bosnia and Herzegovina', flag: '🇧🇦', regionGroup: 'Europe', phonePrefix: '+387', phonePlaceholder: '061 123 456',
    subdivisionLabel: 'Entity / Canton', districtLabel: 'City / Municipality',
    postalLabel: 'Postal Code (5-digit)', postalPlaceholder: 'e.g. 71000',
    addressFormatOrder: 'european_street_postal_city',
    logisticsHub: 'Port of Ploče / Rijeka Balkan Freight Corridor',
    subdivisions: [
      ['SJJ', 'Sarajevo & Central Bosnia', ['Sarajevo (Centar / Ilidža)', 'Mostar (Herzegovina)', 'Tuzla']],
      ['BL_BA', 'Republika Srpska', ['Banja Luka', 'Trebinje', 'Bijeljina']],
    ],
  }),
  buildCountry({
    code: 'BG', name: 'Bulgaria', flag: '🇧🇬', regionGroup: 'Europe', phonePrefix: '+359', phonePlaceholder: '088 123 4567',
    subdivisionLabel: 'Province (Oblast)', districtLabel: 'Municipality (Obshtina)',
    postalLabel: 'Postal Code (4-digit)', postalPlaceholder: 'e.g. 1000 or 9000',
    addressFormatOrder: 'european_street_postal_city',
    logisticsHub: 'Port of Varna & Burgas (Black Sea Terminal)',
    subdivisions: [
      ['SOF', 'Sofia City & Bansko', ['Sofia (Lozenets / Boyana / Pancharevo)', 'Bansko / Borovets']],
      ['VAR', 'Varna, Burgas & Plovdiv', ['Varna / Golden Sands', 'Burgas / Sozopol', 'Plovdiv']],
    ],
  }),
  buildCountry({
    code: 'HR', name: 'Croatia', flag: '🇭🇷', regionGroup: 'Europe', phonePrefix: '+385', phonePlaceholder: '091 123 4567',
    subdivisionLabel: 'County (Županija)', districtLabel: 'City / Island / Municipality',
    postalLabel: 'Postal Code (5-digit)', postalPlaceholder: 'e.g. 10000 or 21000',
    addressFormatOrder: 'european_street_postal_city',
    logisticsHub: 'Port of Rijeka Adriatic Gateway',
    subdivisions: [
      ['ZG', 'City of Zagreb & Istria', ['Zagreb', 'Rovinj / Poreč / Pula (Istria)', 'Rijeka / Opatija']],
      ['DAL', 'Dalmatia (Split / Zadar / Dubrovnik)', ['Split / Hvar / Brač', 'Zadar', 'Dubrovnik / Korčula']],
    ],
  }),
  buildCountry({
    code: 'CY', name: 'Cyprus', flag: '🇨🇾', regionGroup: 'Europe', phonePrefix: '+357', phonePlaceholder: '99 123456',
    subdivisionLabel: 'District', districtLabel: 'Municipality / Village',
    postalLabel: 'Postal Code (4-digit)', postalPlaceholder: 'e.g. 3036 or 1065',
    addressFormatOrder: 'european_street_postal_city',
    logisticsHub: 'Port of Limassol Eurogate Container Terminal',
    subdivisions: [
      ['LIM_CY', 'Limassol & Paphos', ['Limassol (Germasogeia / Marina)', 'Paphos / Peyia', 'Troodos']],
      ['NIC_CY', 'Nicosia, Larnaca & Famagusta', ['Nicosia (Strovolos / Engomi)', 'Larnaca', 'Ayia Napa / Protaras']],
    ],
  }),
  buildCountry({
    code: 'CZ', name: 'Czechia (Czech Republic)', flag: '🇨🇿', regionGroup: 'Europe', phonePrefix: '+420', phonePlaceholder: '601 123 456',
    subdivisionLabel: 'Region (Kraj)', districtLabel: 'District / City (Okres)',
    postalLabel: 'PSČ (Postal Code)', postalPlaceholder: 'e.g. 110 00 or 602 00',
    addressFormatOrder: 'european_street_postal_city',
    logisticsHub: 'Hamburg / Koper–Prague Metrans Intermodal Rail Terminal',
    subdivisions: [
      ['PRG', 'Prague & Central Bohemia', ['Praha 1-10', 'Praha-západ / Průhonice', 'Kladno / Beroun']],
      ['BRN', 'South Moravia & Regional', ['Brno', 'Ostrava', 'Plzeň', 'Český Krumlov / Karlovy Vary']],
    ],
  }),
  buildCountry({
    code: 'DK', name: 'Denmark', flag: '🇩🇰', regionGroup: 'Europe', phonePrefix: '+45', phonePlaceholder: '20 12 34 56',
    subdivisionLabel: 'Region', districtLabel: 'Municipality (Kommune)',
    postalLabel: 'Postnummer (4-digit)', postalPlaceholder: 'e.g. 1050 or 8000',
    addressFormatOrder: 'european_street_postal_city',
    logisticsHub: 'Port of Aarhus & Copenhagen-Malmö Port',
    subdivisions: [
      ['CPH', 'Capital Region (Hovedstaden)', ['København (Copenhagen) & Frederiksberg', 'Gentofte / Lyngby / North Zealand', 'Bornholm']],
      ['JUT', 'Jutland & Funen', ['Aarhus', 'Odense (Funen)', 'Aalborg / Esbjerg / Skagen']],
    ],
  }),
  buildCountry({
    code: 'EE', name: 'Estonia', flag: '🇪🇪', regionGroup: 'Europe', phonePrefix: '+372', phonePlaceholder: '5123 4567',
    subdivisionLabel: 'County (Maakond)', districtLabel: 'City / Parish (Vald)',
    postalLabel: 'Postal Code (5-digit)', postalPlaceholder: 'e.g. 10111',
    addressFormatOrder: 'european_street_postal_city',
    logisticsHub: 'Port of Tallinn (Muuga Harbour)',
    subdivisions: [
      ['HAR', 'Harju County (Tallinn)', ['Tallinn (Kesklinn / Pirita / Nõmme)', 'Viimsi / Rae']],
      ['TAR', 'Tartu, Pärnu & Islands', ['Tartu', 'Pärnu', 'Saaremaa (Kuressaare)']],
    ],
  }),
  buildCountry({
    code: 'FI', name: 'Finland', flag: '🇫🇮', regionGroup: 'Europe', phonePrefix: '+358', phonePlaceholder: '040 123 4567',
    subdivisionLabel: 'Region (Maakunta)', districtLabel: 'Municipality (Kunta)',
    postalLabel: 'Postinumero (5-digit)', postalPlaceholder: 'e.g. 00100 or 96200',
    addressFormatOrder: 'european_street_postal_city',
    logisticsHub: 'Port of Helsinki (Vuosaari) & Kotka Maritime Hub',
    subdivisions: [
      ['UUS', 'Uusimaa (Helsinki)', ['Helsinki', 'Espoo / Kauniainen', 'Vantaa / Porvoo']],
      ['LAP', 'Lapland, Pirkanmaa & Turku', ['Rovaniemi / Levi / Kittilä (Lapland)', 'Tampere', 'Turku / Åland Islands']],
    ],
  }),
  buildCountry({
    code: 'FR', name: 'France', flag: '🇫🇷', regionGroup: 'Europe', phonePrefix: '+33', phonePlaceholder: '06 12 34 56 78',
    subdivisionLabel: 'Région', districtLabel: 'Département / Commune',
    postalLabel: 'Code Postal (5-digit)', postalPlaceholder: 'e.g. 75008 or 06400',
    streetLabel: 'Numéro et Voie (Street & Number)', streetPlaceholder: 'e.g. 18 Avenue des Champs-Élysées',
    addressFormatOrder: 'european_street_postal_city',
    addressSystemSummary: 'La Poste: Numéro & Rue → Code Postal (5 chiffres) + Ville → Région',
    logisticsHub: 'Port of Le Havre (HAROPA) & Marseille-Fos Container Hub',
    subdivisions: [
      ['IDF', 'Île-de-France (Paris)', ['Paris (1er-20e Arrondissements)', 'Hauts-de-Seine / Neuilly / Boulogne', 'Yvelines (Versailles) / Fontainebleau']],
      ['PACA', 'Provence-Alpes-Côte d\'Azur', ['Nice / Cannes / Antibes / Saint-Tropez', 'Marseille / Aix-en-Provence', 'Luberon / Avignon']],
      ['ARA', 'Auvergne-Rhône-Alpes & Nouvelle-Aquitaine', ['Lyon / Annecy / Chamonix / Megève', 'Bordeaux / Arcachon / Biarritz', 'Toulouse / Montpellier / Corsica']],
    ],
  }),
  buildCountry({
    code: 'GR', name: 'Greece', flag: '🇬🇷', regionGroup: 'Europe', phonePrefix: '+30', phonePlaceholder: '691 234 5678',
    subdivisionLabel: 'Administrative Region', districtLabel: 'Municipality / Island',
    postalLabel: 'Postal Code (Τ.Κ. 5-digit)', postalPlaceholder: 'e.g. 10557 or 84600',
    addressFormatOrder: 'european_street_postal_city',
    logisticsHub: 'Port of Piraeus (COSCO Mediterranean Gateway) & Thessaloniki',
    subdivisions: [
      ['ATT', 'Attica (Athens)', ['Athens Riviera (Glyfada / Vouliagmeni)', 'Central Athens / Kolonaki / Kifisia', 'Piraeus']],
      ['ISL', 'Aegean & Ionian Islands', ['Mykonos / Paros / Naxos (Cyclades)', 'Santorini (Thira)', 'Crete (Chania / Heraklion / Elounda)', 'Corfu / Rhodes']],
      ['MAC', 'Central Macedonia & Peloponnese', ['Thessaloniki / Halkidiki', 'Costa Navarino / Kalamata / Nafplio']],
    ],
  }),
  buildCountry({
    code: 'HU', name: 'Hungary', flag: '🇭🇺', regionGroup: 'Europe', phonePrefix: '+36', phonePlaceholder: '20 123 4567',
    subdivisionLabel: 'County (Vármegye) / Capital', districtLabel: 'District (Kerület) / Town',
    postalLabel: 'Irányítószám (4-digit)', postalPlaceholder: 'e.g. 1051 or 8230',
    addressFormatOrder: 'european_street_postal_city',
    logisticsHub: 'Koper / Rijeka–Budapest Rail Terminal',
    subdivisions: [
      ['BUD', 'Budapest & Pest', ['Budapest I-XII (Buda / Belváros)', 'Szentendre / Gödöllő']],
      ['BAL', 'Lake Balaton & Debrecen', ['Balatonfüred / Siófok (Balaton)', 'Debrecen', 'Szeged / Győr']],
    ],
  }),
  buildCountry({
    code: 'IS', name: 'Iceland', flag: '🇮🇸', regionGroup: 'Europe', phonePrefix: '+354', phonePlaceholder: '612 3456',
    subdivisionLabel: 'Region', districtLabel: 'Municipality / Town',
    postalLabel: 'Póstnúmer (3-digit)', postalPlaceholder: 'e.g. 101 or 210',
    addressFormatOrder: 'european_street_postal_city',
    logisticsHub: 'Port of Reykjavík (Sundahöfn)',
    subdivisions: [
      ['CAP_IS', 'Capital Region (Reykjavík)', ['Reykjavík (101-116)', 'Kópavogur / Garðabær', 'Hafnarfjörður / Seltjarnarnes']],
      ['REG_IS', 'South, West & North Iceland', ['Selfoss / Golden Circle', 'Akureyri (North)', 'Keflavík / Reykjanes']],
    ],
  }),
  buildCountry({
    code: 'IE', name: 'Ireland', flag: '🇮🇪', regionGroup: 'Europe', phonePrefix: '+353', phonePlaceholder: '087 123 4567',
    subdivisionLabel: 'County', districtLabel: 'Town / Postal District / Locality',
    postalLabel: 'Eircode (7-character)', postalPlaceholder: 'e.g. D02 X285 or T12 Y5P2',
    postalFormatHint: 'Unique 7-character property Eircode (e.g. D02 X285)',
    addressFormatOrder: 'uk_street_locality_postal',
    logisticsHub: 'Dublin Port & Port of Cork',
    subdivisions: [
      ['DUB', 'County Dublin', ['Dublin 1-24 (Ballsbridge / Sandymount / Blackrock)', 'Dún Laoghaire-Rathdown / Dalkey', 'Fingal / Malahide']],
      ['MUN', 'Cork, Galway, Wicklow & West', ['Cork', 'Galway / Connemara', 'Wicklow / Kildare', 'Kerry (Killarney / Dingle)']],
    ],
  }),
  buildCountry({
    code: 'IT', name: 'Italy', flag: '🇮🇹', regionGroup: 'Europe', phonePrefix: '+39', phonePlaceholder: '347 123 4567',
    subdivisionLabel: 'Region (Regione)', districtLabel: 'Province / Comune',
    postalLabel: 'CAP (Codice Avviamento Postale)', postalPlaceholder: 'e.g. 20121 or 00187',
    streetLabel: 'Via / Piazza e Numero Civico', streetPlaceholder: 'e.g. Via Montenapoleone 8',
    addressFormatOrder: 'european_street_postal_city',
    addressSystemSummary: 'Poste Italiane: Via & Civico → CAP (5 cifre) + Comune (Sigla Prov.) → Regione',
    logisticsHub: 'Port of Genoa, Trieste & Gioia Tauro Maritime Hubs',
    subdivisions: [
      ['LOM', 'Lombardy & Piedmont', ['Milan (Milano)', 'Lake Como / Bellagio / Bergamo', 'Turin (Torino)', 'Brescia / Lake Garda']],
      ['LAZ', 'Lazio & Tuscany', ['Rome (Roma)', 'Florence (Firenze) / Chianti / Val d\'Orcia', 'Forte dei Marmi / Lucca']],
      ['VEN', 'Veneto, Emilia-Romagna & South/Islands', ['Venice / Verona / Cortina', 'Bologna', 'Amalfi Coast / Naples / Capri', 'Sardinia (Costa Smeralda) / Sicily']],
    ],
  }),
  buildCountry({
    code: 'XK', name: 'Kosovo', flag: '🇽🇰', regionGroup: 'Europe', phonePrefix: '+383', phonePlaceholder: '044 123 456',
    subdivisionLabel: 'District', districtLabel: 'Municipality',
    postalLabel: 'Postal Code (5-digit)', postalPlaceholder: 'e.g. 10000',
    addressFormatOrder: 'european_street_postal_city',
    logisticsHub: 'Port of Durrës / Thessaloniki Overland Corridor',
    subdivisions: [
      ['PRN', 'Prishtina', ['Prishtina', 'Fushë Kosova / Gračanica']],
      ['OTH_XK', 'Prizren, Peja & Gjakova', ['Prizren', 'Peja', 'Gjakova / Ferizaj']],
    ],
  }),
  buildCountry({
    code: 'LV', name: 'Latvia', flag: '🇱🇻', regionGroup: 'Europe', phonePrefix: '+371', phonePlaceholder: '21 234 567',
    subdivisionLabel: 'City / Planning Region', districtLabel: 'Municipality (Novads) / Neighborhood',
    postalLabel: 'Pasta indekss (LV-4 digits)', postalPlaceholder: 'e.g. LV-1010',
    addressFormatOrder: 'european_street_postal_city',
    logisticsHub: 'Freeport of Riga & Ventspils',
    subdivisions: [
      ['RIX', 'Riga & Jūrmala', ['Riga (Centrs / Mežaparks / Āgenskalns)', 'Jūrmala', 'Mārupe / Ādaži']],
      ['REG_LV', 'Kurzeme, Vidzeme & Latgale', ['Liepāja', 'Cēsis / Sigulda', 'Daugavpils']],
    ],
  }),
  buildCountry({
    code: 'LI', name: 'Liechtenstein', flag: '🇱🇮', regionGroup: 'Europe', phonePrefix: '+423', phonePlaceholder: '771 23 45',
    subdivisionLabel: 'Electoral Region', districtLabel: 'Municipality (Gemeinde)',
    postalLabel: 'PLZ (4-digit)', postalPlaceholder: 'e.g. 9490',
    addressFormatOrder: 'european_street_postal_city',
    logisticsHub: 'Rotterdam / Basel Rhine Intermodal Freight',
    subdivisions: [
      ['OBL', 'Oberland', ['Vaduz', 'Schaan', 'Triesen / Triesenberg / Balzers']],
      ['UNT', 'Unterland', ['Eschen', 'Mauren', 'Bendern / Gamprin']],
    ],
  }),
  buildCountry({
    code: 'LT', name: 'Lithuania', flag: '🇱🇹', regionGroup: 'Europe', phonePrefix: '+370', phonePlaceholder: '612 34567',
    subdivisionLabel: 'County (Apskritis)', districtLabel: 'Municipality (Savivaldybė)',
    postalLabel: 'Pašto kodas (LT-5 digits)', postalPlaceholder: 'e.g. LT-01103',
    addressFormatOrder: 'european_street_postal_city',
    logisticsHub: 'Port of Klaipėda Baltic Container Terminal',
    subdivisions: [
      ['VLN', 'Vilnius & Kaunas', ['Vilnius (Senamiestis / Žvėrynas / Antakalnis)', 'Trakai', 'Kaunas']],
      ['KLP', 'Klaipėda & Resorts', ['Klaipėda', 'Palanga', 'Nida (Curonian Spit)']],
    ],
  }),
  buildCountry({
    code: 'LU', name: 'Luxembourg', flag: '🇱🇺', regionGroup: 'Europe', phonePrefix: '+352', phonePlaceholder: '621 123 456',
    subdivisionLabel: 'Canton', districtLabel: 'Commune',
    postalLabel: 'Code Postal (L-4 digits)', postalPlaceholder: 'e.g. L-1611',
    addressFormatOrder: 'european_street_postal_city',
    logisticsHub: 'Antwerp / Rotterdam–Bettembourg Intermodal Hub',
    subdivisions: [
      ['LUX', 'Luxembourg Canton', ['Luxembourg City (Kirchberg / Limpertsberg / Belair)', 'Strassen / Bertrange / Mamer']],
      ['CAN_LU', 'Esch, Diekirch & Moselle', ['Esch-sur-Alzette', 'Ettelbruck / Echternach', 'Remich / Grevenmacher']],
    ],
  }),
  buildCountry({
    code: 'MT', name: 'Malta', flag: '🇲🇹', regionGroup: 'Europe', phonePrefix: '+356', phonePlaceholder: '9912 3456',
    subdivisionLabel: 'Region', districtLabel: 'Locality',
    postalLabel: 'Postcode (3 letters + 4 digits)', postalPlaceholder: 'e.g. VLT 1117 or SLM 3110',
    addressFormatOrder: 'uk_street_locality_postal',
    logisticsHub: 'Malta Freeport (Marsaxlokk Transshipment Terminal)',
    subdivisions: [
      ['MLT', 'Malta Island', ['Valletta / Sliema / St. Julian\'s', 'Mdina / Attard / Madliena', 'Mellieħa / St. Paul\'s Bay']],
      ['GZO', 'Gozo & Comino', ['Victoria (Rabat)', 'Xagħra / Marsalforn']],
    ],
  }),
  buildCountry({
    code: 'MD', name: 'Moldova', flag: '🇲🇩', regionGroup: 'Europe', phonePrefix: '+373', phonePlaceholder: '691 23 456',
    subdivisionLabel: 'Municipality / District (Raion)', districtLabel: 'Sector / Town',
    postalLabel: 'Postal Code (MD-4 digits)', postalPlaceholder: 'e.g. MD-2001',
    addressFormatOrder: 'european_street_postal_city',
    logisticsHub: 'Port of Constanța (Romania)–Chișinău Corridor',
    subdivisions: [
      ['KIV', 'Chișinău', ['Centru / Buiucani', 'Rîșcani / Botanica / Ciocana']],
      ['REG_MD', 'Bălți, Orhei & Cahul', ['Bălți', 'Orhei', 'Cahul']],
    ],
  }),
  buildCountry({
    code: 'MC', name: 'Monaco', flag: '🇲🇨', regionGroup: 'Europe', phonePrefix: '+377', phonePlaceholder: '06 12 34 56 78',
    subdivisionLabel: 'Principality', districtLabel: 'Quartier (Ward)',
    postalLabel: 'Code Postal', postalPlaceholder: 'e.g. 98000',
    addressFormatOrder: 'european_street_postal_city',
    logisticsHub: 'Marseille-Fos / Nice–Port Hercule Staging',
    subdivisions: [
      ['MCO', 'Principality of Monaco', ['Monte-Carlo', 'La Condamine / Port Hercule', 'Fontvieille', 'Larvotto / Monaco-Ville']],
    ],
  }),
  buildCountry({
    code: 'ME', name: 'Montenegro', flag: '🇲🇪', regionGroup: 'Europe', phonePrefix: '+382', phonePlaceholder: '067 123 456',
    subdivisionLabel: 'Region', districtLabel: 'Municipality (Opština)',
    postalLabel: 'Postal Code (5-digit)', postalPlaceholder: 'e.g. 81000 or 85320',
    addressFormatOrder: 'european_street_postal_city',
    logisticsHub: 'Port of Bar (Adriatic Container Terminal)',
    subdivisions: [
      ['CST', 'Adriatic Coast (Boka / Budva)', ['Tivat (Porto Montenegro)', 'Kotor / Perast', 'Budva / Sveti Stefan', 'Herceg Novi / Bar']],
      ['CEN_ME', 'Podgorica & Mountains', ['Podgorica', 'Kolašin / Žabljak']],
    ],
  }),
  buildCountry({
    code: 'NL', name: 'Netherlands', flag: '🇳🇱', regionGroup: 'Europe', phonePrefix: '+31', phonePlaceholder: '06 12345678',
    subdivisionLabel: 'Province (Provincie)', districtLabel: 'Municipality (Gemeente)',
    postalLabel: 'Postcode (4 digits + 2 letters)', postalPlaceholder: 'e.g. 1012 JS or 3011 AA',
    streetLabel: 'Straat & Huisnummer (Street & House No.)', streetPlaceholder: 'e.g. Keizersgracht 124',
    addressFormatOrder: 'european_street_postal_city',
    logisticsHub: 'Port of Rotterdam (Europe\'s Largest Container Gateway)',
    subdivisions: [
      ['NH', 'North Holland (Noord-Holland)', ['Amsterdam', 'Haarlem / Bloemendaal', 'Hilversum / Het Gooi', 'Alkmaar']],
      ['ZH', 'South Holland & Utrecht', ['Rotterdam', 'The Hague (Den Haag) / Wassenaar', 'Utrecht', 'Leiden / Delft']],
      ['BR_NL', 'North Brabant, Gelderland & Limburg', ['Eindhoven (Brainport)', 'Breda / Tilburg', 'Maastricht', 'Groningen / Arnhem']],
    ],
  }),
  buildCountry({
    code: 'MK', name: 'North Macedonia', flag: '🇲🇰', regionGroup: 'Europe', phonePrefix: '+389', phonePlaceholder: '070 123 456',
    subdivisionLabel: 'Statistical Region', districtLabel: 'Municipality',
    postalLabel: 'Postal Code (4-digit)', postalPlaceholder: 'e.g. 1000',
    addressFormatOrder: 'european_street_postal_city',
    logisticsHub: 'Port of Thessaloniki–Skopje Corridor',
    subdivisions: [
      ['SKP', 'Skopje Region', ['Centar / Karpoš / Vodno', 'Aerodrom', 'Ilinden']],
      ['OHR', 'Ohrid & Bitola', ['Ohrid (Lake Ohrid)', 'Bitola', 'Tetovo']],
    ],
  }),
  buildCountry({
    code: 'NO', name: 'Norway', flag: '🇳🇴', regionGroup: 'Europe', phonePrefix: '+47', phonePlaceholder: '412 34 567',
    subdivisionLabel: 'County (Fylke)', districtLabel: 'Municipality (Kommune)',
    postalLabel: 'Postnummer (4-digit)', postalPlaceholder: 'e.g. 0150 or 5003',
    addressFormatOrder: 'european_street_postal_city',
    logisticsHub: 'Port of Oslo, Gothenburg Feeder & Bergen',
    subdivisions: [
      ['OSL', 'Oslo & Akershus', ['Oslo (Frogner / Bygdøy / Sentrum)', 'Bærum / Asker', 'Lillestrøm / Jessheim']],
      ['WST', 'Vestland, Rogaland & North', ['Bergen', 'Stavanger / Sandnes', 'Trondheim', 'Tromsø / Lofoten']],
    ],
  }),
  buildCountry({
    code: 'PL', name: 'Poland', flag: '🇵🇱', regionGroup: 'Europe', phonePrefix: '+48', phonePlaceholder: '501 234 567',
    subdivisionLabel: 'Voivodeship (Województwo)', districtLabel: 'City / County (Powiat)',
    postalLabel: 'Kod Pocztowy (XX-XXX)', postalPlaceholder: 'e.g. 00-001 or 80-001',
    streetLabel: 'Ulica i Numer (Street & Bldg)', streetPlaceholder: 'e.g. ul. Mokotowska 14',
    addressFormatOrder: 'european_street_postal_city',
    logisticsHub: 'Port of Gdańsk (DCT) & Małaszewicze China-EU Rail Terminal',
    subdivisions: [
      ['MZ', 'Masovia (Mazowieckie)', ['Warszawa (Śródmieście / Mokotów / Wilanów)', 'Konstancin-Jeziorna', 'Radom']],
      ['MP', 'Lesser Poland, Pomerania & Silesia', ['Kraków / Zakopane (Tatra)', 'Gdańsk / Sopot / Gdynia (Tricity)', 'Wrocław', 'Poznań']],
    ],
  }),
  buildCountry({
    code: 'PT', name: 'Portugal', flag: '🇵🇹', regionGroup: 'Europe', phonePrefix: '+351', phonePlaceholder: '912 345 678',
    subdivisionLabel: 'District / Autonomous Region', districtLabel: 'Municipality (Concelho)',
    postalLabel: 'Código Postal (XXXX-XXX)', postalPlaceholder: 'e.g. 1100-148 or 8125-406',
    streetLabel: 'Rua / Avenida e Número',
    addressFormatOrder: 'european_street_postal_city',
    logisticsHub: 'Port of Sines (Atlantic Mega-Hub), Lisbon & Leixões',
    subdivisions: [
      ['LIS', 'Lisbon & Setúbal', ['Lisboa (Chiado / Parque das Nações / Estrela)', 'Cascais / Sintra / Estoril', 'Comporta / Melides (Alentejo Coast)']],
      ['OPO', 'Porto, Algarve & Islands', ['Porto / Vila Nova de Gaia', 'Algarve (Vilamoura / Quinta do Lago / Lagos)', 'Funchal (Madeira) / Azores']],
    ],
  }),
  buildCountry({
    code: 'RO', name: 'Romania', flag: '🇷🇴', regionGroup: 'Europe', phonePrefix: '+40', phonePlaceholder: '0721 234 567',
    subdivisionLabel: 'County (Județ) / Bucharest', districtLabel: 'City / Sector / Commune',
    postalLabel: 'Cod Poștal (6-digit)', postalPlaceholder: 'e.g. 010011',
    addressFormatOrder: 'european_street_postal_city',
    logisticsHub: 'Port of Constanța (Black Sea Terminal)',
    subdivisions: [
      ['BUC', 'Bucharest & Ilfov', ['Sector 1 (Primăverii / Herăstrău / Pipera)', 'Sector 2-6', 'Snagov / Corbeanca (Ilfov)']],
      ['CLJ', 'Transylvania & Coast', ['Cluj-Napoca', 'Brașov / Sinaia', 'Timișoara / Sibiu', 'Constanța / Mamaia']],
    ],
  }),
  buildCountry({
    code: 'RU', name: 'Russia', flag: '🇷🇺', regionGroup: 'Europe', phonePrefix: '+7', phonePlaceholder: '916 123-45-67',
    subdivisionLabel: 'Federal Subject / City', districtLabel: 'District / Okrug',
    postalLabel: 'Postal Index (6-digit)', postalPlaceholder: 'e.g. 101000',
    addressFormatOrder: 'european_street_postal_city',
    logisticsHub: 'Vladivostok / Vostochny Port & Manzhouli–Zabaikalsk Rail',
    subdivisions: [
      ['MOW', 'Moscow & Moscow Oblast', ['Central / Rublyovka / New Moscow', 'Khimki / Odintsovo / Istra']],
      ['SPE', 'St. Petersburg, Sochi & Far East', ['St. Petersburg', 'Sochi / Krasnaya Polyana', 'Vladivostok / Kazan / Novosibirsk']],
    ],
  }),
  buildCountry({
    code: 'SM', name: 'San Marino', flag: '🇸🇲', regionGroup: 'Europe', phonePrefix: '+378', phonePlaceholder: '0549 123456',
    subdivisionLabel: 'Castello (Municipality)', districtLabel: 'Curazia / Town',
    postalLabel: 'CAP (4789X)', postalPlaceholder: 'e.g. 47890',
    addressFormatOrder: 'european_street_postal_city',
    logisticsHub: 'Port of Ravenna / Trieste Overland Delivery',
    subdivisions: [
      ['SMR', 'Republic of San Marino', ['Città di San Marino', 'Serravalle / Dogana', 'Borgo Maggiore']],
    ],
  }),
  buildCountry({
    code: 'RS', name: 'Serbia', flag: '🇷🇸', regionGroup: 'Europe', phonePrefix: '+381', phonePlaceholder: '064 123 4567',
    subdivisionLabel: 'District (Okrug) / City', districtLabel: 'Municipality (Opština)',
    postalLabel: 'Postal Code (5-digit)', postalPlaceholder: 'e.g. 11000',
    addressFormatOrder: 'european_street_postal_city',
    logisticsHub: 'Piraeus–Belgrade Land-Sea Express / Port of Bar',
    subdivisions: [
      ['BG_RS', 'Belgrade', ['Novi Beograd / Belgrade Waterfront', 'Dedinje / Senjak / Vračar', 'Zemun']],
      ['NS_RS', 'Vojvodina & Zlatibor', ['Novi Sad', 'Zlatibor / Kopaonik', 'Niš']],
    ],
  }),
  buildCountry({
    code: 'SK', name: 'Slovakia', flag: '🇸🇰', regionGroup: 'Europe', phonePrefix: '+421', phonePlaceholder: '0905 123 456',
    subdivisionLabel: 'Region (Kraj)', districtLabel: 'District (Okres)',
    postalLabel: 'PSČ (5-digit)', postalPlaceholder: 'e.g. 811 01',
    addressFormatOrder: 'european_street_postal_city',
    logisticsHub: 'Koper / Hamburg Intermodal Rail to Bratislava',
    subdivisions: [
      ['BA_SK', 'Bratislava Region', ['Bratislava I-V (Staré Mesto / Koliba)', 'Senec / Pezinok']],
      ['TAT', 'Žilina, Košice & High Tatras', ['Poprad / Vysoké Tatry', 'Košice', 'Žilina / Trenčín']],
    ],
  }),
  buildCountry({
    code: 'SI', name: 'Slovenia', flag: '🇸🇮', regionGroup: 'Europe', phonePrefix: '+386', phonePlaceholder: '041 123 456',
    subdivisionLabel: 'Statistical Region', districtLabel: 'Municipality (Občina)',
    postalLabel: 'Poštna številka (4-digit)', postalPlaceholder: 'e.g. 1000 or 4260',
    addressFormatOrder: 'european_street_postal_city',
    logisticsHub: 'Port of Koper (Central Europe Adriatic Gateway)',
    subdivisions: [
      ['LJU', 'Central Slovenia & Upper Carniola', ['Ljubljana', 'Lake Bled / Kranjska Gora', 'Kranj']],
      ['KP', 'Coastal (Koper / Portorož) & Styria', ['Koper / Piran / Portorož', 'Maribor']],
    ],
  }),
  buildCountry({
    code: 'ES', name: 'Spain', flag: '🇪🇸', regionGroup: 'Europe', phonePrefix: '+34', phonePlaceholder: '612 34 56 78',
    subdivisionLabel: 'Autonomous Community', districtLabel: 'Province / Municipality',
    postalLabel: 'Código Postal (5-digit)', postalPlaceholder: 'e.g. 28001 or 29601',
    streetLabel: 'Calle / Avenida, Número y Piso', streetPlaceholder: 'e.g. Paseo de la Castellana 89',
    addressFormatOrder: 'european_street_postal_city',
    addressSystemSummary: 'Correos: Calle & Número → Código Postal (5 dígitos) + Ciudad → Comunidad Autónoma',
    logisticsHub: 'Port of Valencia, Algeciras & Barcelona Mediterranean Direct',
    subdivisions: [
      ['MD', 'Community of Madrid', ['Madrid Centro / Salamanca / Chamberí', 'Pozuelo de Alarcón / La Moraleja', 'Sierra de Guadarrama']],
      ['CT', 'Catalonia & Balearic Islands', ['Barcelona / Sitges / Costa Brava', 'Mallorca (Palma / Calvià)', 'Ibiza / Formentera']],
      ['AN', 'Andalusia, Valencia & Canary Islands', ['Marbella / Málaga / Sotogrande (Costa del Sol)', 'Valencia / Jávea / Alicante', 'Tenerife / Gran Canaria']],
    ],
  }),
  buildCountry({
    code: 'SE', name: 'Sweden', flag: '🇸🇪', regionGroup: 'Europe', phonePrefix: '+46', phonePlaceholder: '070 123 45 67',
    subdivisionLabel: 'County (Län)', districtLabel: 'Municipality (Kommun)',
    postalLabel: 'Postnummer (5-digit)', postalPlaceholder: 'e.g. 111 22 or 411 04',
    addressFormatOrder: 'european_street_postal_city',
    logisticsHub: 'Port of Gothenburg (Scandinavia Main Terminal)',
    subdivisions: [
      ['AB_SE', 'Stockholm County', ['Stockholm (Östermalm / Södermalm / Lidingö)', 'Danderyd / Nacka / Värmdö', 'Uppsala']],
      ['VG_SE', 'West Sweden, Skåne & North', ['Göteborg (Gothenburg)', 'Malmö / Båstad (Skåne)', 'Åre / Gotland (Visby)']],
    ],
  }),
  buildCountry({
    code: 'CH', name: 'Switzerland', flag: '🇨🇭', regionGroup: 'Europe', phonePrefix: '+41', phonePlaceholder: '079 123 45 67',
    subdivisionLabel: 'Canton (Kanton / Canton)', districtLabel: 'Municipality / Town',
    postalLabel: 'PLZ / NPA (4-digit)', postalPlaceholder: 'e.g. 8001 or 1204',
    streetLabel: 'Straße / Rue & Nummer',
    addressFormatOrder: 'european_street_postal_city',
    logisticsHub: 'Rotterdam / Genoa Intermodal Rail-Barge to Basel',
    subdivisions: [
      ['ZH_CH', 'Zürich, Zug & Central', ['Zürich / Küsnacht (Gold Coast)', 'Zug', 'Lucerne / Schwyz', 'Basel']],
      ['GE_CH', 'Geneva, Vaud & Alpine', ['Geneva (Genève / Cologny)', 'Lausanne / Montreux / Verbier (Vaud)', 'Zermatt / Gstaad / St. Moritz', 'Lugano / Ascona (Ticino)']],
    ],
  }),
  buildCountry({
    code: 'UA', name: 'Ukraine', flag: '🇺🇦', regionGroup: 'Europe', phonePrefix: '+380', phonePlaceholder: '050 123 4567',
    subdivisionLabel: 'Oblast / City', districtLabel: 'Raion / City',
    postalLabel: 'Postal Index (5-digit)', postalPlaceholder: 'e.g. 01001 or 79000',
    addressFormatOrder: 'european_street_postal_city',
    logisticsHub: 'Gdańsk / Constanța Multimodal Rail-Truck Corridor',
    subdivisions: [
      ['KYV', 'Kyiv & Kyiv Oblast', ['Pecherskyi / Shevchenkivskyi', 'Obukhiv / Koncha-Zaspa', 'Brovary / Irpin']],
      ['LWO', 'Lviv, Odesa & Carpathians', ['Lviv', 'Bukovel / Ivano-Frankivsk', 'Odesa / Dnipro']],
    ],
  }),

  // =========================================================
  // OCEANIA (13 additional nations importing from China)
  // =========================================================
  buildCountry({
    code: 'FJ', name: 'Fiji', flag: '🇫🇯', regionGroup: 'Oceania', phonePrefix: '+679', phonePlaceholder: '912 3456',
    subdivisionLabel: 'Division / Island Group', districtLabel: 'Town / Tikina / Area',
    postalRequired: false, postalLabel: 'Island / P.O. Box', postalPlaceholder: 'Optional — No national postal code',
    logisticsHub: 'Port of Suva & Port of Lautoka (Pacific Islands Hub)',
    subdivisions: [
      ['CEN_FJ', 'Central (Suva) & Western (Nadi)', ['Suva / Lami / Pacific Harbour', 'Nadi / Denarau Island', 'Lautoka / Coral Coast (Sigatoka)']],
      ['NOR_FJ', 'Vanua Levu & Outer Islands', ['Savusavu / Labasa', 'Taveuni / Mamanuca Islands']],
    ],
  }),
  buildCountry({
    code: 'KI', name: 'Kiribati', flag: '🇰🇮', regionGroup: 'Oceania', phonePrefix: '+686', phonePlaceholder: '72012345',
    subdivisionLabel: 'Island Group', districtLabel: 'Island / Village',
    postalRequired: false,
    logisticsHub: 'Port of Betio (Tarawa)',
    subdivisions: [
      ['GIL', 'Gilbert Islands (Tarawa)', ['South Tarawa / Betio', 'Bairiki']],
      ['LIN', 'Line & Phoenix Islands', ['Kiritimati (Christmas Island)']],
    ],
  }),
  buildCountry({
    code: 'MH', name: 'Marshall Islands', flag: '🇲🇭', regionGroup: 'Oceania', phonePrefix: '+692', phonePlaceholder: '455-1234',
    subdivisionLabel: 'Atoll / Municipality', districtLabel: 'Village / District',
    postalLabel: 'USPS ZIP Code (96960/96970)', postalPlaceholder: 'e.g. 96960',
    logisticsHub: 'Delap Dock Port of Majuro',
    subdivisions: [
      ['MAJ', 'Majuro & Kwajalein', ['Majuro (Delap / Uliga / Laura)', 'Ebeye / Kwajalein']],
    ],
  }),
  buildCountry({
    code: 'FM', name: 'Micronesia (FSM)', flag: '🇫🇲', regionGroup: 'Oceania', phonePrefix: '+691', phonePlaceholder: '920-1234',
    subdivisionLabel: 'State', districtLabel: 'Municipality',
    postalLabel: 'USPS ZIP Code (96941–96944)', postalPlaceholder: 'e.g. 96941',
    logisticsHub: 'Port of Pohnpei & Chuuk Maritime Access',
    subdivisions: [
      ['PNI', 'Pohnpei & Chuuk', ['Kolonia / Palikir (Pohnpei)', 'Weno (Chuuk)']],
      ['YAP', 'Yap & Kosrae', ['Colonia (Yap)', 'Tofol (Kosrae)']],
    ],
  }),
  buildCountry({
    code: 'NR', name: 'Nauru', flag: '🇳🇷', regionGroup: 'Oceania', phonePrefix: '+674', phonePlaceholder: '557 1234',
    subdivisionLabel: 'District', districtLabel: 'Settlement',
    postalRequired: false,
    logisticsHub: 'Aiwo Port of Nauru',
    subdivisions: [
      ['YAR', 'Yaren & Aiwo', ['Yaren', 'Aiwo / Denigomodu', 'Anibare / Meneng']],
    ],
  }),
  buildCountry({
    code: 'NZ', name: 'New Zealand', flag: '🇳🇿', regionGroup: 'Oceania', phonePrefix: '+64', phonePlaceholder: '021 123 4567',
    subdivisionLabel: 'Region', districtLabel: 'City / Territorial Authority / Suburb',
    postalLabel: 'Postcode (4-digit)', postalPlaceholder: 'e.g. 1010 or 9300',
    streetLabel: 'Street Number, Road & Suburb',
    addressFormatOrder: 'western_street_city_sub_postal',
    logisticsHub: 'Ports of Auckland (POAL), Tauranga & Lyttelton',
    subdivisions: [
      ['AKL', 'Auckland & Northland', ['Auckland CBD / Remuera / Parnell / Takapuna', 'Waiheke Island', 'Bay of Islands / Whangārei (Northland)']],
      ['WGN', 'Wellington, Waikato & Bay of Plenty', ['Wellington', 'Tauranga / Mount Maunganui', 'Taupō / Hamilton']],
      ['OTA', 'South Island (Queenstown / Canterbury)', ['Queenstown / Wānaka / Arrowtown (Otago)', 'Christchurch (Canterbury)', 'Nelson / Marlborough']],
    ],
  }),
  buildCountry({
    code: 'PW', name: 'Palau', flag: '🇵🇼', regionGroup: 'Oceania', phonePrefix: '+680', phonePlaceholder: '775-1234',
    subdivisionLabel: 'State', districtLabel: 'Hamlet / Area',
    postalLabel: 'USPS ZIP Code (96939/96940)', postalPlaceholder: 'e.g. 96940',
    logisticsHub: 'Malakal Port (Koror)',
    subdivisions: [
      ['KOR', 'Koror & Babeldaob', ['Koror', 'Melekeok (Ngerulmud)', 'Airai']],
    ],
  }),
  buildCountry({
    code: 'PG', name: 'Papua New Guinea', flag: '🇵🇬', regionGroup: 'Oceania', phonePrefix: '+675', phonePlaceholder: '7123 4567',
    subdivisionLabel: 'Province / NCD', districtLabel: 'District / Suburb',
    postalLabel: 'Postcode (3-digit)', postalPlaceholder: 'e.g. 111 or 121',
    logisticsHub: 'Port of Lae & Port Moresby (Motukea Terminal)',
    subdivisions: [
      ['NCD', 'National Capital District (Port Moresby)', ['Port Moresby (Waigani / Boroko / Gerehu)', 'Konedobu / Harbour City']],
      ['MOR', 'Morobe & Islands', ['Lae', 'Madang', 'Kokopo / Rabaul', 'Mount Hagen']],
    ],
  }),
  buildCountry({
    code: 'WS', name: 'Samoa', flag: '🇼🇸', regionGroup: 'Oceania', phonePrefix: '+685', phonePlaceholder: '771 2345',
    subdivisionLabel: 'Island / District', districtLabel: 'Village / Town',
    postalRequired: false,
    logisticsHub: 'Port of Apia',
    subdivisions: [
      ['UPO', 'Upolu (Apia)', ['Apia Urban Area', 'Vaitele / Faleolo', 'Lalomanu']],
      ['SAV', 'Savai\'i', ['Salelologa', 'Asau']],
    ],
  }),
  buildCountry({
    code: 'SB', name: 'Solomon Islands', flag: '🇸🇧', regionGroup: 'Oceania', phonePrefix: '+677', phonePlaceholder: '741 2345',
    subdivisionLabel: 'Province / Capital Territory', districtLabel: 'Ward / Town',
    postalRequired: false,
    logisticsHub: 'Port of Honiara',
    subdivisions: [
      ['HON', 'Honiara & Guadalcanal', ['Honiara (Point Cruz / Henderson)', 'Guadalcanal Plains']],
      ['WST_SB', 'Western & Malaita', ['Gizo / Munda', 'Auki']],
    ],
  }),
  buildCountry({
    code: 'TO', name: 'Tonga', flag: '🇹🇴', regionGroup: 'Oceania', phonePrefix: '+676', phonePlaceholder: '771 2345',
    subdivisionLabel: 'Island Division', districtLabel: 'District / Village',
    postalRequired: false,
    logisticsHub: 'Queen Salote Wharf (Nuku\'alofa)',
    subdivisions: [
      ['TBU', 'Tongatapu (Nuku\'alofa)', ['Nuku\'alofa', 'Kolovai / Ha\'atafu']],
      ['VAV', 'Vava\'u & Ha\'apai', ['Neiafu (Vava\'u)', 'Pangai (Ha\'apai)']],
    ],
  }),
  buildCountry({
    code: 'TV', name: 'Tuvalu', flag: '🇹🇻', regionGroup: 'Oceania', phonePrefix: '+688', phonePlaceholder: '712345',
    subdivisionLabel: 'Atoll / Island', districtLabel: 'Village',
    postalRequired: false,
    logisticsHub: 'Funafuti Deepwater Wharf',
    subdivisions: [
      ['FUN', 'Funafuti', ['Vaiaku / Fongafale', 'Nanumea / Vaitupu']],
    ],
  }),
  buildCountry({
    code: 'VU', name: 'Vanuatu', flag: '🇻🇺', regionGroup: 'Oceania', phonePrefix: '+678', phonePlaceholder: '591 2345',
    subdivisionLabel: 'Province', districtLabel: 'Island / Town',
    postalRequired: false,
    logisticsHub: 'Port Vila & Luganville Container Terminals',
    subdivisions: [
      ['SHE', 'Shefa (Efate / Port Vila)', ['Port Vila (Pango / Bellevue)', 'Havannah Harbour / Mele']],
      ['SAN_VU', 'Sanma & Tafea', ['Luganville (Espiritu Santo)', 'Tanna']],
    ],
  }),

  // =========================================================
  // INTERNATIONAL FALLBACK
  // =========================================================
  {
    code: 'OTHER',
    name: 'Other Territory / Special Customs Zone',
    flag: '🌐',
    regionGroup: 'Other',
    phonePrefix: '+',
    phonePlaceholder: '+1 000 000 0000',
    subdivisionLabel: 'State / Province / Territory',
    districtLabel: 'City / District / Municipality',
    postalLabel: 'Postal / Digital / P.O. Box Code',
    postalPlaceholder: 'Enter postal code or P.O. Box (if applicable)',
    postalRequired: false,
    postalFormatHint: 'Provide postal code if applicable, plus clear street or landmark below',
    streetLabel: 'Street Address / Plot & Port Destination',
    streetPlaceholder: 'Enter exact street, island, or free-trade zone destination',
    streetRequired: true,
    addressFormatOrder: 'western_street_city_sub_postal',
    addressSystemSummary: 'International Freight Format: Street/Zone → City → Territory → Postal/Port Code',
    logisticsHub: 'International Ocean Freight & Specialized Overland Staging',
    subdivisions: [
      {
        id: 'GLOBAL_METRO',
        name: 'Capital / Primary Metropolitan Region',
        districts: ['Central Metro District', 'Port / Free Trade Zone', 'Coastal / Island District', 'Custom District / Area'],
      },
      {
        id: 'GLOBAL_PROVINCE',
        name: 'Provincial / Regional Area',
        districts: ['Regional Hub City', 'Secondary Municipal District', 'Rural / Agricultural Zone', 'Custom Area'],
      },
    ],
  },
];

export const COUNTRY_REGION_ORDER: CountryRegionGroup[] = [
  'Key Markets',
  'Africa',
  'Americas & Caribbean',
  'Asia-Pacific',
  'Europe',
  'Middle East',
  'Oceania',
  'Other',
];

export function getCountryByCode(code: string): CountryOption {
  return COUNTRIES.find((c) => c.code === code) || COUNTRIES[0];
}

export function getSubdivisions(countryCode: string): SubdivisionOption[] {
  const country = getCountryByCode(countryCode);
  return country.subdivisions || [];
}

export function getDistricts(countryCode: string, subdivisionId: string): string[] {
  const subdivisions = getSubdivisions(countryCode);
  const sub = subdivisions.find((s) => s.id === subdivisionId || s.name === subdivisionId);
  return sub?.districts || [];
}

export function formatCountryAddress(
  country: CountryOption,
  parts: {
    street?: string;
    secondaryLine?: string;
    district?: string;
    subdivision?: string;
    postalCode?: string;
  }
): string {
  const street = parts.street?.trim() || '';
  const secondary = parts.secondaryLine?.trim() || '';
  const district = parts.district?.trim() || '';
  const subdivision = parts.subdivision?.trim() || '';
  const postal = parts.postalCode?.trim() || '';

  switch (country.addressFormatOrder) {
    case 'european_street_postal_city': {
      const postalCity = [postal, district].filter(Boolean).join(' ');
      return [street, secondary, postalCity, subdivision, country.name]
        .filter(Boolean)
        .join(', ');
    }
    case 'asian_prefecture_city_block': {
      const postalToken = postal ? `〒 ${postal}` : '';
      return [postalToken, subdivision, district, secondary, street, country.name]
        .filter(Boolean)
        .join(', ');
    }
    case 'ghana_gps_street_district_region': {
      const gpsToken = postal ? `GhanaPost GPS: ${postal}` : '';
      return [street, secondary, district, subdivision, gpsToken, country.name]
        .filter(Boolean)
        .join(', ');
    }
    case 'latin_street_colonia_city_cp': {
      const cpToken = postal ? `CP ${postal}` : '';
      return [street, secondary, district, subdivision, cpToken, country.name]
        .filter(Boolean)
        .join(', ');
    }
    case 'middle_east_zone_street_bldg':
    case 'uk_street_locality_postal':
    case 'no_postal_landmark':
    case 'western_street_city_sub_postal':
    default:
      return [street, secondary, district, subdivision, postal, country.name]
        .filter(Boolean)
        .join(', ');
  }
}
