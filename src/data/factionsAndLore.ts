import { BuildingType, GovernmentType, PortraitDNA, Province, ScenarioId, StatBlock, WeaponCategory } from '../types/game';
import { hasWaterPortCapability } from '../engine/navalAnchors';
import { SCENARIO_TECH_CATALOG, CatalogResearchNode, TechEraGroup } from './techCatalog';

export interface ModifierDef {
  id: string;
  nameTR: string;
  nameEN: string;
  prosTR: string;
  prosEN: string;
  consTR: string;
  consEN: string;
  effects: {
    taxMult?: number;
    researchMult?: number;
    militaryPower?: number;
    moraleBonus?: number;
    diplomacyBonus?: number;
    stabilityBonus?: number;
    inflationDelta?: number;
    assimilationMult?: number;
    coupDefense?: number;
    tradeBonus?: number;
  };
}

export const CIVILIZATIONS: ModifierDef[] = [
  { id: 'sumer', nameTR: 'Sümerler', nameEN: 'Sumerians', prosTR: '+15% Tarım & Araştırma', prosEN: '+15% Agriculture & Research', consTR: '-10% Ordu Hızı', consEN: '-10% Army Speed', effects: { researchMult: 1.15, taxMult: 1.05, militaryPower: 0.95 } },
  { id: 'babylon', nameTR: 'Babilliler', nameEN: 'Babylonians', prosTR: '+12% Yönetim & Hukuk İstikrarı', prosEN: '+12% Legal Stability', consTR: '-8% Asimilasyon', consEN: '-8% Assimilation', effects: { stabilityBonus: 6, taxMult: 1.08, assimilationMult: 0.92 } },
  { id: 'lydia', nameTR: 'Lidyalılar', nameEN: 'Lydians', prosTR: '+20% Ticaret & Vergi Geliri', prosEN: '+20% Trade & Tax Income', consTR: '+1.2% Enflasyon Baskısı', consEN: '+1.2% Inflation Pressure', effects: { taxMult: 1.2, tradeBonus: 0.2, inflationDelta: 1.2 } },
  { id: 'china', nameTR: 'Çin Medeniyeti', nameEN: 'Chinese Civilization', prosTR: '+15% Nüfus Vergisi & Bilim', prosEN: '+15% Pop Tax & Science', consTR: '-10% Diplomasi Esnekliği', consEN: '-10% Diplomacy', effects: { taxMult: 1.15, researchMult: 1.12, diplomacyBonus: -5 } },
  { id: 'hint', nameTR: 'Hint Medeniyeti', nameEN: 'Indian Civilization', prosTR: '+15% Gıda & Asimilasyon', prosEN: '+15% Food & Assimilation', consTR: '-10% Merkezi İdare', consEN: '-10% Central Admin', effects: { assimilationMult: 1.15, stabilityBonus: 4, coupDefense: -5 } },
  { id: 'rome', nameTR: 'Roma İmparatorluğu', nameEN: 'Roman Empire', prosTR: '+15% Askeri Disiplin & Yollar', prosEN: '+15% Military Discipline', consTR: '+15% İsyan Bakım Maliyeti', consEN: '+15% Unrest Upkeep', effects: { militaryPower: 1.15, assimilationMult: 1.1, stabilityBonus: -4 } },
  { id: 'maya', nameTR: 'Mayalar', nameEN: 'Mayans', prosTR: '+18% Bilim & Orman Savunması', prosEN: '+18% Science & Jungle Defense', consTR: '-12% Ağır Zırhlı Gücü', consEN: '-12% Heavy Armor', effects: { researchMult: 1.18, militaryPower: 0.94 } },
  { id: 'aztec', nameTR: 'Aztekler', nameEN: 'Aztecs', prosTR: '+20% Taarruz Morali & Ganimet', prosEN: '+20% Attack Morale', consTR: '-12 Diplomasi İtibarı', consEN: '-12 Diplomacy Reputation', effects: { moraleBonus: 15, militaryPower: 1.12, diplomacyBonus: -12 } },
  { id: 'avar', nameTR: 'Avar Kağanlığı', nameEN: 'Avar Khaganate', prosTR: '+15% Süvari/Tank Hızı & Baskın', prosEN: '+15% Cavalry/Armor Speed', consTR: '-10% Deniz Ticareti', consEN: '-10% Naval Trade', effects: { militaryPower: 1.1, moraleBonus: 8, tradeBonus: -0.1 } },
  { id: 'khazar', nameTR: 'Hazar Kağanlığı', nameEN: 'Khazar Khaganate', prosTR: '+18% Ticaret & Hoşgörü', prosEN: '+18% Trade & Tolerance', consTR: '-8% Seferberlik Hızı', consEN: '-8% Mobilization', effects: { tradeBonus: 0.18, stabilityBonus: 5, militaryPower: 0.96 } },
  { id: 'uyghur', nameTR: 'Uygur Kağanlığı', nameEN: 'Uyghur Khaganate', prosTR: '+15% Kültür & Şehirleşme', prosEN: '+15% Culture & Urbanism', consTR: '-10% Sınır Savunması', consEN: '-10% Border Defense', effects: { researchMult: 1.12, assimilationMult: 1.15, militaryPower: 0.95 } },
  { id: 'karahanid', nameTR: 'Karahanlılar', nameEN: 'Karakhanids', prosTR: '+12% İdare & Kervan Geliri', prosEN: '+12% Admin & Caravan Income', consTR: '-6% Donanma Gücü', consEN: '-6% Naval Power', effects: { taxMult: 1.1, stabilityBonus: 5, tradeBonus: 0.08 } },
  { id: 'ghaznavid', nameTR: 'Gazneliler', nameEN: 'Ghaznavids', prosTR: '+15% Sefer Gücü & Ganimet', prosEN: '+15% Campaign Power', consTR: '-8% İç İstikrar', consEN: '-8% Internal Stability', effects: { militaryPower: 1.14, moraleBonus: 6, stabilityBonus: -4 } },
  { id: 'great_seljuk', nameTR: 'Büyük Selçuklu', nameEN: 'Great Seljuk', prosTR: '+15% Askeri & +10% İdare', prosEN: '+15% Military & +10% Admin', consTR: '+10% Veraset/Taht Rekabeti', consEN: '+10% Succession Rivalry', effects: { militaryPower: 1.15, stabilityBonus: 3, coupDefense: -5 } },
  { id: 'anatolian_seljuk', nameTR: 'Anadolu Selçuklu', nameEN: 'Anatolian Seljuk', prosTR: '+15% Ticaret Kervansarayı & İnşaat', prosEN: '+15% Trade & Construction', consTR: '-5% Merkez Askeri Bütçe', consEN: '-5% Military Budget', effects: { taxMult: 1.12, tradeBonus: 0.15, militaryPower: 0.97 } },
  { id: 'khwarazm', nameTR: 'Harezmşahlar', nameEN: 'Khwarazmian', prosTR: '+18% Ağır Süvari/Zırhlı Gücü', prosEN: '+18% Heavy Armor Power', consTR: '-10 Diplomasi İlişkisi', consEN: '-10 Diplomacy', effects: { militaryPower: 1.16, diplomacyBonus: -10 } },
  { id: 'golden_horde', nameTR: 'Altın Orda', nameEN: 'Golden Horde', prosTR: '+20% Haraç & Hızlı İlerleyiş', prosEN: '+20% Tribute & Rapid Advance', consTR: '-12% Bilim Hızı', consEN: '-12% Research Speed', effects: { militaryPower: 1.14, taxMult: 1.08, researchMult: 0.88 } },
  { id: 'timur', nameTR: 'Timur İmparatorluğu', nameEN: 'Timurid Empire', prosTR: '+22% Meydan Savaşı & Sanat', prosEN: '+22% Battle Power & Arts', consTR: '-12% İşgal Sadakati', consEN: '-12% Occupation Loyalty', effects: { militaryPower: 1.2, researchMult: 1.08, assimilationMult: 0.85 } },
  { id: 'mughal', nameTR: 'Babür İmparatorluğu', nameEN: 'Mughal Empire', prosTR: '+18% Vergi & Mimari Refah', prosEN: '+18% Tax & Prosperity', consTR: '-8% Ordu İkmal Dayanımı', consEN: '-8% Supply Endurance', effects: { taxMult: 1.18, stabilityBonus: 5, militaryPower: 0.96 } },
  { id: 'ottoman', nameTR: 'Osmanlı İmparatorluğu', nameEN: 'Ottoman Empire', prosTR: '+15% Topçu/Ordu & Boğaz Hakimiyeti', prosEN: '+15% Artillery & Straits', consTR: '+0.8% Enflasyon & Reform Direnci', consEN: '+0.8% Inflation & Reform Friction', effects: { militaryPower: 1.15, taxMult: 1.1, inflationDelta: 0.8, researchMult: 0.95 } },
];

export const RELIGIONS: ModifierDef[] = [
  { id: 'islam', nameTR: 'İslam', nameEN: 'Islam', prosTR: '+10% Askeri Moral & +8 Ticaret', prosEN: '+10% Morale & +8 Trade', consTR: '-5% Faiz Gelir Esnekliği', consEN: '-5% Interest Flexibility', effects: { moraleBonus: 10, tradeBonus: 0.08, stabilityBonus: 3 } },
  { id: 'christianity', nameTR: 'Hristiyanlık', nameEN: 'Christianity', prosTR: '+10% Bilim & +8 Diplomasi', prosEN: '+10% Science & +8 Diplomacy', consTR: '-5% Savaş İstekliliği', consEN: '-5% War Fervor', effects: { researchMult: 1.1, diplomacyBonus: 8, moraleBonus: -3 } },
  { id: 'hinduism', nameTR: 'Hinduizm', nameEN: 'Hinduism', prosTR: '+12% Nüfus Artışı & İstikrar', prosEN: '+12% Stability & Resilience', consTR: '-8% Hızlı Reform Hızı', consEN: '-8% Reform Speed', effects: { stabilityBonus: 8, taxMult: 1.06, researchMult: 0.94 } },
  { id: 'buddhism', nameTR: 'Budizm', nameEN: 'Buddhism', prosTR: '+14% Halk Refahı & Barış', prosEN: '+14% Public Welfare & Peace', consTR: '-10% Taarruz Saldırı Gücü', consEN: '-10% Offensive Power', effects: { stabilityBonus: 10, diplomacyBonus: 6, militaryPower: 0.92 } },
  { id: 'judaism', nameTR: 'Yahudilik', nameEN: 'Judaism', prosTR: '+18% Finans & +12% Araştırma', prosEN: '+18% Finance & +12% Research', consTR: '-8% İnsan Gücü Rezervi', consEN: '-8% Manpower Pool', effects: { taxMult: 1.16, researchMult: 1.12, militaryPower: 0.95 } },
  { id: 'sikhism', nameTR: 'Sihizm', nameEN: 'Sikhism', prosTR: '+18% Askeri Savunma & Moral', prosEN: '+18% Defense & Morale', consTR: '-6% Dış Diplomasi Bonusu', consEN: '-6% Diplomacy', effects: { militaryPower: 1.14, moraleBonus: 12, diplomacyBonus: -6 } },
  { id: 'chinese_trad', nameTR: 'Çin Geleneksel Dinleri', nameEN: 'Chinese Traditional', prosTR: '+12% Bürokrasi Vergisi & İtaat', prosEN: '+12% Bureaucracy & Order', consTR: '-6% Askeri Saldırganlık', consEN: '-6% Aggression', effects: { taxMult: 1.12, stabilityBonus: 6, moraleBonus: -4 } },
  { id: 'shinto', nameTR: 'Şintoizm', nameEN: 'Shintoism', prosTR: '+15% Disiplin & +10% Teknoloji', prosEN: '+15% Discipline & +10% Tech', consTR: '-10% Yabancı Asimilasyonu', consEN: '-10% Assimilation', effects: { moraleBonus: 12, researchMult: 1.1, assimilationMult: 0.9 } },
  { id: 'african_trad', nameTR: 'Afrika Geleneksel Dinleri', nameEN: 'African Traditional', prosTR: '+15% Kendi Toprağında Savunma', prosEN: '+15% Homeland Defense', consTR: '-8% Merkezi Vergi Toplama', consEN: '-8% Central Tax', effects: { militaryPower: 1.06, stabilityBonus: 5, taxMult: 0.92 } },
  { id: 'ethnic', nameTR: 'Etnik ve Halk Dinleri', nameEN: 'Ethnic & Folk Traditions', prosTR: '+12% Direniş & İklim Uyumu', prosEN: '+12% Resistance & Resilience', consTR: '-8% İttifak Diplomasisi', consEN: '-8% Alliance Diplomacy', effects: { moraleBonus: 8, assimilationMult: 1.08, diplomacyBonus: -8 } },
];

export const GOVERNMENTS: (ModifierDef & { id: GovernmentType; hasElections: boolean; dynasticSuccession: boolean })[] = [
  { id: 'republic', nameTR: 'Cumhuriyet Sistemleri', nameEN: 'Republic System', prosTR: '+15% Bilim, +10% Refah, Yaptırım Kalkanı', prosEN: '+15% Science, +10% Welfare', consTR: '5 Yılda Bir Seçim Riski, Yavaş Savaş Kararı', consEN: '5-Year Elections, Slower War Action', hasElections: true, dynasticSuccession: false, effects: { researchMult: 1.15, stabilityBonus: 8, diplomacyBonus: 8, militaryPower: 0.95 } },
  { id: 'monarchy', nameTR: 'Monarşi Sistemleri', nameEN: 'Constitutional Monarchy', prosTR: '+12% Meşruiyet & Hanedan Diplomasisi', prosEN: '+12% Legitimacy & Royal Diplomacy', consTR: 'Naip Krizi Riski, Orta Vergi', consEN: 'Regency Crisis Risk', hasElections: true, dynasticSuccession: true, effects: { stabilityBonus: 6, diplomacyBonus: 10, taxMult: 1.05 } },
  { id: 'military_dict', nameTR: 'Askeri Diktatörlük', nameEN: 'Military Dictatorship', prosTR: '+20% Askeri Güç, Seçimsiz Yönetim, Hızlı Seferberlik', prosEN: '+20% Military, No Elections', consTR: '-15% Bilim, Yüksek Darbe & Ambargo Riski', consEN: '-15% Research, Coup & Sanction Risk', hasElections: false, dynasticSuccession: true, effects: { militaryPower: 1.2, moraleBonus: 10, researchMult: 0.85, diplomacyBonus: -12, stabilityBonus: -6 } },
  { id: 'absolute_monarchy', nameTR: 'Mutlak Monarşi (Monarşik Diktatörlük)', nameEN: 'Absolute Monarchy', prosTR: '+15% İdare & Gizli Kasa, Hanedan Veraseti', prosEN: '+15% Admin & Dynastic Succession', consTR: 'Halk Özgürlüğü Düşük, Naip Darbe Riski', consEN: 'Low Liberty, Regency Risk', hasElections: false, dynasticSuccession: true, effects: { taxMult: 1.12, coupDefense: 8, diplomacyBonus: -5, stabilityBonus: -4 } },
  { id: 'one_party', nameTR: 'Tek Partili Diktatörlük', nameEN: 'One-Party Dictatorship', prosTR: '+15% Sansür/Medya & Sanayi Planlaması', prosEN: '+15% Censorship & State Industry', consTR: 'Yüksek Yolsuzluk, Dış Yaptırım Riski', consEN: 'Corruption & Sanctions Risk', hasElections: false, dynasticSuccession: false, effects: { taxMult: 1.1, coupDefense: 10, diplomacyBonus: -10, inflationDelta: 0.6 } },
];

export const LEADER_TRAITS = [
  { id: 'old_general', nameTR: 'Eski General', nameEN: 'Veteran General', descTR: '+8 Askeri, Orduyla İyi İlişki, -4 Refah', descEN: '+8 Military, Army Ties, -4 Welfare', stats: { military: 8, management: 2 }, stability: -4 },
  { id: 'charismatic_orator', nameTR: 'Karizmatik Hatip', nameEN: 'Charismatic Orator', descTR: 'Seçimde +%6 Oy, Medya Maliyeti -%30, +6 Diplomasi', descEN: '+6% Vote, -30% Media Cost, +6 Diplomacy', stats: { diplomacy: 6, management: 4 }, stability: 5 },
  { id: 'econ_professor', nameTR: 'Ekonomi Profesörü', nameEN: 'Economics Professor', descTR: '+9 Finans, Enflasyon Freni, Düşük Faiz', descEN: '+9 Finance, Lower Inflation & Interest', stats: { finance: 9, admin: 3 }, stability: 2 },
  { id: 'underground_ties', nameTR: 'Yeraltı Bağlantılı', nameEN: 'Underground Ties', descTR: '+8 Kurnazlık, Gizli Kasada +20.000 Ekstra Servet', descEN: '+8 Intrigue, +20,000 Secret Vault Start', stats: { intrigue: 8, finance: 2 }, secretBonus: 20000 },
  { id: 'master_diplomat', nameTR: 'Kurt Diplomat', nameEN: 'Master Diplomat', descTR: '+8 Diplomasi, İttifak Kabul Şansı +%15', descEN: '+8 Diplomacy, +15% Pact Acceptance', stats: { diplomacy: 8, admin: 3 }, stability: 3 },
  { id: 'iron_administrator', nameTR: 'Demir İdareci', nameEN: 'Iron Administrator', descTR: '+8 İdare, Asimilasyon +%20, İsyan Bastırma', descEN: '+8 Admin, +20% Assimilation Speed', stats: { admin: 8, management: 4 }, stability: 0 },
];

export const SCENARIOS: {
  id: ScenarioId;
  year: number;
  startDateStr: string;
  nameTR: string;
  nameEN: string;
  descTR: string;
  descEN: string;
  techEraLabel: string;
}[] = [
  {
    id: '1914',
    year: 1914,
    startDateStr: '1914-07-28',
    nameTR: '1914 — Büyük Savaş & Siperler',
    nameEN: '1914 — The Great War & Trenches',
    descTR: 'İtilaf ve İttifak blokları çarpışıyor. Siper savaşı, imparatorlukların çöküşü ve Çanakkale cephesi.',
    descEN: 'Entente vs Central Powers. Trench warfare, collapsing empires, and global mobilization.',
    techEraLabel: '1914 Siper & Topçu Çağı',
  },
  {
    id: '1920',
    year: 1920,
    startDateStr: '1920-04-23',
    nameTR: '1920 — Ankara Meclisi & Kurtuluş Savaşı',
    nameEN: '1920 — Turkish War of Independence',
    descTR: '23 Nisan 1920: TBMM açıldı! Anadolu işgal altında, Mustafa Kemal Paşa ve kurmaylarıyla tam bağımsızlık mücadelesi.',
    descEN: 'April 23, 1920: Grand National Assembly opens in Ankara. Fight for sovereignty across Anatolia.',
    techEraLabel: '1920 İstiklal & Süvari Çağı',
  },
  {
    id: '1939',
    year: 1939,
    startDateStr: '1939-09-01',
    nameTR: '1939 — Yıldırım Savaşı (Blitzkrieg)',
    nameEN: '1939 — World War II (Blitzkrieg)',
    descTR: 'Zırhlı tümenler, hava filoları, denizaltı ablukaları ve ideolojik blokların topyekûn savaşı.',
    descEN: 'Armored spearheads, strategic bombing, naval blockades, and global ideological warfare.',
    techEraLabel: '1939 Zırhlı & Hava Çağı',
  },
  {
    id: '2026',
    year: 2026,
    startDateStr: '2026-01-01',
    nameTR: '2026 — Günümüz Dünyası & Su Savaşları',
    nameEN: '2026 — Modern Era & Water Wars',
    descTR: 'SİHA/füze doktrinleri, siber savaşlar, lityum/enerji havzaları, derin devlet entrikaları ve nehir/baraj krizleri.',
    descEN: 'Drone/missile warfare, cyber ops, lithium & oil basins, deep-state intrigue, and river dam crises.',
    techEraLabel: '2026 Modern & Siber Çağ',
  },
];

export interface ScenarioCountryOverride {
  nameTR?: string;
  nameEN?: string;
  government?: GovernmentType;
  capital?: string;
}

export const SCENARIO_COUNTRY_OVERRIDES: Partial<Record<ScenarioId, Record<string, ScenarioCountryOverride>>> = {
  '1914': {
    TUR: { nameTR: 'Osmanlı İmparatorluğu', nameEN: 'Ottoman Empire', government: 'monarchy', capital: 'İstanbul' },
    DEU: { nameTR: 'Alman İmparatorluğu', nameEN: 'German Empire', government: 'monarchy', capital: 'Berlin' },
    AUT: { nameTR: 'Avusturya-Macaristan İmparatorluğu', nameEN: 'Austria-Hungary', government: 'monarchy', capital: 'Viyana' },
    HUN: { nameTR: 'Macaristan Krallığı', nameEN: 'Kingdom of Hungary', government: 'monarchy', capital: 'Budapeşte' },
    RUS: { nameTR: 'Rus İmparatorluğu', nameEN: 'Russian Empire', government: 'absolute_monarchy', capital: 'Sankt-Peterburg' },
    GBR: { nameTR: 'Britanya İmparatorluğu', nameEN: 'British Empire', government: 'monarchy', capital: 'Londra' },
    FRA: { nameTR: 'Fransa (III. Cumhuriyet)', nameEN: 'French Third Republic', government: 'republic', capital: 'Paris' },
    ITA: { nameTR: 'İtalya Krallığı', nameEN: 'Kingdom of Italy', government: 'monarchy', capital: 'Roma' },
    JPN: { nameTR: 'Japon İmparatorluğu', nameEN: 'Empire of Japan', government: 'monarchy', capital: 'Tokyo' },
    IRN: { nameTR: 'Kaçar İranı', nameEN: 'Qajar Persia', government: 'absolute_monarchy', capital: 'Tahran' },
    CHN: { nameTR: 'Çin Cumhuriyeti (Beiyang)', nameEN: 'Republic of China', government: 'military_dict', capital: 'Pekin' },
    BGR: { nameTR: 'Bulgaristan Çarlığı', nameEN: 'Tsardom of Bulgaria', government: 'monarchy', capital: 'Sofya' },
    ROU: { nameTR: 'Romanya Krallığı', nameEN: 'Kingdom of Romania', government: 'monarchy', capital: 'Bükreş' },
    SRB: { nameTR: 'Sırbistan Krallığı', nameEN: 'Kingdom of Serbia', government: 'monarchy', capital: 'Belgrad' },
    MNE: { nameTR: 'Karadağ Krallığı', nameEN: 'Kingdom of Montenegro', government: 'monarchy', capital: 'Çetine' },
    GRC: { nameTR: 'Yunanistan Krallığı', nameEN: 'Kingdom of Greece', government: 'monarchy', capital: 'Atina' },
    ESP: { nameTR: 'İspanya Krallığı', nameEN: 'Kingdom of Spain', government: 'monarchy', capital: 'Madrid' },
    BEL: { nameTR: 'Belçika Krallığı', nameEN: 'Kingdom of Belgium', government: 'monarchy', capital: 'Brüksel' },
    NLD: { nameTR: 'Hollanda Krallığı', nameEN: 'Kingdom of the Netherlands', government: 'monarchy', capital: 'Amsterdam' },
    NOR: { nameTR: 'Norveç Krallığı', nameEN: 'Kingdom of Norway', government: 'monarchy', capital: 'Oslo' },
    SWE: { nameTR: 'İsveç Krallığı', nameEN: 'Kingdom of Sweden', government: 'monarchy', capital: 'Stokholm' },
    DNK: { nameTR: 'Danimarka Krallığı', nameEN: 'Kingdom of Denmark', government: 'monarchy', capital: 'Kopenhag' },
    ETH: { nameTR: 'Habeşistan İmparatorluğu', nameEN: 'Ethiopian Empire', government: 'absolute_monarchy', capital: 'Addis Ababa' },
    SAU: { nameTR: 'Necid ve Hasa Emirliği', nameEN: 'Emirate of Nejd and Hasa', government: 'absolute_monarchy', capital: 'Riyad' },
    THA: { nameTR: 'Siyam Krallığı', nameEN: 'Kingdom of Siam', government: 'absolute_monarchy', capital: 'Bangkok' },
    EGY: { nameTR: 'Mısır Hidivliği', nameEN: 'Khedivate of Egypt', government: 'monarchy', capital: 'Kahire' },
    AFG: { nameTR: 'Afganistan Emirliği', nameEN: 'Emirate of Afghanistan', government: 'absolute_monarchy', capital: 'Kabil' },
  },
  '1920': {
    TUR: { nameTR: 'TBMM Hükûmeti (Ankara)', nameEN: 'Government of the GNA (Ankara)', government: 'republic', capital: 'Ankara' },
    RUS: { nameTR: 'Rusya SFSC (Bolşevik)', nameEN: 'Russian SFSR', government: 'one_party', capital: 'Moskova' },
    DEU: { nameTR: 'Weimar Cumhuriyeti', nameEN: 'Weimar Republic', government: 'republic', capital: 'Berlin' },
    AUT: { nameTR: 'Birinci Avusturya Cumhuriyeti', nameEN: 'First Austrian Republic', government: 'republic', capital: 'Viyana' },
    HUN: { nameTR: 'Macaristan Krallığı (Naiplik)', nameEN: 'Kingdom of Hungary', government: 'monarchy', capital: 'Budapeşte' },
    GBR: { nameTR: 'Büyük Britanya ve İrlanda', nameEN: 'United Kingdom', government: 'monarchy', capital: 'Londra' },
    FRA: { nameTR: 'Fransa (III. Cumhuriyet)', nameEN: 'French Third Republic', government: 'republic', capital: 'Paris' },
    ITA: { nameTR: 'İtalya Krallığı', nameEN: 'Kingdom of Italy', government: 'monarchy', capital: 'Roma' },
    JPN: { nameTR: 'Japon İmparatorluğu', nameEN: 'Empire of Japan', government: 'monarchy', capital: 'Tokyo' },
    IRN: { nameTR: 'Kaçar İranı', nameEN: 'Qajar Persia', government: 'monarchy', capital: 'Tahran' },
    SRB: { nameTR: 'Sırp, Hırvat ve Sloven Krallığı', nameEN: 'Kingdom of Serbs, Croats and Slovenes', government: 'monarchy', capital: 'Belgrad' },
    GRC: { nameTR: 'Yunanistan Krallığı', nameEN: 'Kingdom of Greece', government: 'monarchy', capital: 'Atina' },
    ROU: { nameTR: 'Büyük Romanya Krallığı', nameEN: 'Kingdom of Romania', government: 'monarchy', capital: 'Bükreş' },
    BGR: { nameTR: 'Bulgaristan Çarlığı', nameEN: 'Tsardom of Bulgaria', government: 'monarchy', capital: 'Sofya' },
    POL: { nameTR: 'İkinci Polonya Cumhuriyeti', nameEN: 'Second Polish Republic', government: 'republic', capital: 'Varşova' },
    CHN: { nameTR: 'Çin Cumhuriyeti', nameEN: 'Republic of China', government: 'republic', capital: 'Pekin' },
    SAU: { nameTR: 'Necid Sultanlığı', nameEN: 'Sultanate of Nejd', government: 'absolute_monarchy', capital: 'Riyad' },
    EGY: { nameTR: 'Mısır Sultanlığı', nameEN: 'Sultanate of Egypt', government: 'monarchy', capital: 'Kahire' },
  },
  '1939': {
    TUR: { nameTR: 'Türkiye Cumhuriyeti', nameEN: 'Republic of Turkey', government: 'one_party', capital: 'Ankara' },
    DEU: { nameTR: 'Alman Reich’ı', nameEN: 'German Reich', government: 'one_party', capital: 'Berlin' },
    RUS: { nameTR: 'Sovyetler Birliği (SSCB)', nameEN: 'Soviet Union (USSR)', government: 'one_party', capital: 'Moskova' },
    ITA: { nameTR: 'İtalya Krallığı', nameEN: 'Kingdom of Italy', government: 'one_party', capital: 'Roma' },
    JPN: { nameTR: 'Japon İmparatorluğu', nameEN: 'Empire of Japan', government: 'military_dict', capital: 'Tokyo' },
    ESP: { nameTR: 'İspanya Devleti', nameEN: 'Spanish State', government: 'military_dict', capital: 'Madrid' },
    CHN: { nameTR: 'Çin Cumhuriyeti', nameEN: 'Republic of China', government: 'one_party', capital: 'Çongçing' },
    IRN: { nameTR: 'Pehlevi İranı', nameEN: 'Imperial State of Iran', government: 'absolute_monarchy', capital: 'Tahran' },
    SRB: { nameTR: 'Yugoslavya Krallığı', nameEN: 'Kingdom of Yugoslavia', government: 'monarchy', capital: 'Belgrad' },
    GRC: { nameTR: 'Yunanistan Krallığı (4 Ağustos Rejimi)', nameEN: 'Kingdom of Greece', government: 'military_dict', capital: 'Atina' },
    ROU: { nameTR: 'Romanya Krallığı', nameEN: 'Kingdom of Romania', government: 'absolute_monarchy', capital: 'Bükreş' },
    BGR: { nameTR: 'Bulgaristan Çarlığı', nameEN: 'Tsardom of Bulgaria', government: 'monarchy', capital: 'Sofya' },
    HUN: { nameTR: 'Macaristan Krallığı', nameEN: 'Kingdom of Hungary', government: 'monarchy', capital: 'Budapeşte' },
    POL: { nameTR: 'İkinci Polonya Cumhuriyeti', nameEN: 'Second Polish Republic', government: 'military_dict', capital: 'Varşova' },
    FRA: { nameTR: 'Fransa (III. Cumhuriyet)', nameEN: 'French Third Republic', government: 'republic', capital: 'Paris' },
    GBR: { nameTR: 'Birleşik Krallık', nameEN: 'United Kingdom', government: 'monarchy', capital: 'Londra' },
    PRT: { nameTR: 'Portekiz (Estado Novo)', nameEN: 'Portugal (Estado Novo)', government: 'one_party', capital: 'Lizbon' },
    BRA: { nameTR: 'Brezilya (Estado Novo)', nameEN: 'Brazil (Estado Novo)', government: 'one_party', capital: 'Rio de Janeiro' },
  },
};

export function getScenarioCountryMeta(
  iso3: string,
  scenarioId: ScenarioId,
  base?: { nameTR: string; nameEN: string; gov?: GovernmentType; capital?: string }
): { nameTR: string; nameEN: string; government: GovernmentType; capital: string } {
  const ov = SCENARIO_COUNTRY_OVERRIDES[scenarioId]?.[iso3];
  return {
    nameTR: ov?.nameTR || base?.nameTR || iso3,
    nameEN: ov?.nameEN || base?.nameEN || iso3,
    government: ov?.government || base?.gov || 'republic',
    capital: ov?.capital || base?.capital || '',
  };
}

export interface HistoricalCharacterPreset {
  id: string;
  name: string;
  age: number;
  role: 'leader' | 'general' | 'marshal';
  specialty?: 'blitzkrieg' | 'defense' | 'logistics' | 'naval' | 'armor' | 'charisma';
  traits: string[];
  stats: Partial<StatBlock>;
  dna: PortraitDNA;
}

export const HISTORICAL_CHARACTERS: Record<ScenarioId, Record<string, { leader?: HistoricalCharacterPreset; generals?: HistoricalCharacterPreset[] }>> = {
  '1914': {
    TUR: {
      leader: {
        id: 'HIST_MEHMED_V_1914', name: 'Sultan V. Mehmed', age: 69, role: 'leader', traits: ['master_diplomat', 'iron_administrator'],
        stats: { management: 31, admin: 33, military: 26, finance: 28, diplomacy: 34, intrigue: 29 },
        dna: { gender: 'male', skinTone: '#f1c7a6', faceShape: 'round', eyeStyle: 'calm', hairStyle: 'short', hairColor: '#d4d4d8', facialHair: 'beard', outfit: 'royal', accessory: 'medals' }
      },
      generals: [
        { id: 'HIST_ENVER_1914', name: 'Enver Paşa', age: 33, role: 'marshal', specialty: 'blitzkrieg', traits: ['old_general', 'charismatic_orator'], stats: { military: 39, admin: 32, intrigue: 38 }, dna: { gender: 'male', skinTone: '#e8be9e', faceShape: 'oval', eyeStyle: 'stern', hairStyle: 'short', hairColor: '#2c1e16', facialHair: 'mustache', outfit: 'military', accessory: 'kalpak' } },
        { id: 'HIST_MKEMAL_1914', name: 'Mustafa Kemal Bey', age: 33, role: 'general', specialty: 'defense', traits: ['old_general'], stats: { military: 44, admin: 38, diplomacy: 36 }, dna: { gender: 'male', skinTone: '#eeb99f', faceShape: 'square', eyeStyle: 'stern', hairStyle: 'slickBack', hairColor: '#a16207', facialHair: 'mustache', outfit: 'military', accessory: 'kalpak' } },
        { id: 'HIST_CEVAT_1914', name: 'Cevat Çobanlı Paşa', age: 43, role: 'marshal', specialty: 'defense', traits: [], stats: { military: 40 }, dna: { gender: 'male', skinTone: '#d99b78', faceShape: 'oval', eyeStyle: 'calm', hairStyle: 'short', hairColor: '#3f2e21', facialHair: 'mustache', outfit: 'military', accessory: 'medals' } },
      ]
    },
    DEU: {
      leader: {
        id: 'HIST_WILHELM_1914', name: 'Kaiser Wilhelm II', age: 55, role: 'leader', traits: ['old_general'],
        stats: { management: 34, admin: 33, military: 37, finance: 34, diplomacy: 25, intrigue: 30 },
        dna: { gender: 'male', skinTone: '#f8d5c2', faceShape: 'square', eyeStyle: 'stern', hairStyle: 'short', hairColor: '#78716c', facialHair: 'mustache', outfit: 'royal', accessory: 'medals' }
      },
      generals: [
        { id: 'HIST_HINDENBURG_1914', name: 'Paul von Hindenburg', age: 66, role: 'marshal', specialty: 'defense', traits: [], stats: { military: 44 }, dna: { gender: 'male', skinTone: '#f8d5c2', faceShape: 'square', eyeStyle: 'stern', hairStyle: 'short', hairColor: '#d4d4d8', facialHair: 'mustache', outfit: 'military', accessory: 'medals' } },
      ]
    },
    AUT: {
      leader: {
        id: 'HIST_FRANZ_JOSEPH_1914', name: 'İmparator I. Franz Joseph', age: 83, role: 'leader', traits: ['iron_administrator', 'master_diplomat'],
        stats: { management: 34, admin: 37, military: 31, finance: 32, diplomacy: 36, intrigue: 30 },
        dna: { gender: 'male', skinTone: '#f8d5c2', faceShape: 'oval', eyeStyle: 'calm', hairStyle: 'bald', hairColor: '#e5e7eb', facialHair: 'mustache', outfit: 'royal', accessory: 'medals' }
      },
      generals: [
        { id: 'HIST_CONRAD_1914', name: 'Franz Conrad von Hötzendorf', age: 61, role: 'marshal', specialty: 'blitzkrieg', traits: [], stats: { military: 37 }, dna: { gender: 'male', skinTone: '#f8d5c2', faceShape: 'square', eyeStyle: 'stern', hairStyle: 'short', hairColor: '#d4d4d8', facialHair: 'mustache', outfit: 'military', accessory: 'medals' } },
      ]
    },
    GBR: {
      leader: {
        id: 'HIST_ASQUITH_1914', name: 'H. H. Asquith', age: 61, role: 'leader', traits: ['master_diplomat'],
        stats: { management: 35, admin: 36, military: 30, finance: 37, diplomacy: 38, intrigue: 32 },
        dna: { gender: 'male', skinTone: '#f8d5c2', faceShape: 'oval', eyeStyle: 'calm', hairStyle: 'long', hairColor: '#d4d4d8', facialHair: 'none', outfit: 'suit', accessory: 'none' }
      }
    },
    FRA: {
      leader: {
        id: 'HIST_POINCARE_1914', name: 'Raymond Poincaré', age: 53, role: 'leader', traits: ['iron_administrator'],
        stats: { management: 35, admin: 36, military: 32, finance: 35, diplomacy: 37, intrigue: 32 },
        dna: { gender: 'male', skinTone: '#f8d5c2', faceShape: 'round', eyeStyle: 'stern', hairStyle: 'short', hairColor: '#78716c', facialHair: 'goatee', outfit: 'suit', accessory: 'none' }
      }
    },
    RUS: {
      leader: {
        id: 'HIST_NICHOLAS_1914', name: 'Çar II. Nikolay', age: 46, role: 'leader', traits: ['old_general'],
        stats: { management: 29, admin: 28, military: 32, finance: 30, diplomacy: 33, intrigue: 27 },
        dna: { gender: 'male', skinTone: '#f8d5c2', faceShape: 'oval', eyeStyle: 'calm', hairStyle: 'short', hairColor: '#6b4423', facialHair: 'beard', outfit: 'royal', accessory: 'medals' }
      }
    },
    ITA: {
      leader: {
        id: 'HIST_VITTORIO_1914', name: 'III. Vittorio Emanuele', age: 44, role: 'leader', traits: ['master_diplomat'],
        stats: { management: 32, admin: 33, military: 33, finance: 31, diplomacy: 36, intrigue: 30 },
        dna: { gender: 'male', skinTone: '#f1c7a6', faceShape: 'oval', eyeStyle: 'calm', hairStyle: 'short', hairColor: '#57534e', facialHair: 'mustache', outfit: 'royal', accessory: 'medals' }
      }
    },
    JPN: {
      leader: {
        id: 'HIST_TAISHO_1914', name: 'İmparator Taishō', age: 34, role: 'leader', traits: ['master_diplomat'],
        stats: { management: 33, admin: 34, military: 35, finance: 33, diplomacy: 35, intrigue: 30 },
        dna: { gender: 'male', skinTone: '#f5d0b5', faceShape: 'oval', eyeStyle: 'calm', hairStyle: 'slickBack', hairColor: '#1c1917', facialHair: 'mustache', outfit: 'royal', accessory: 'medals' }
      }
    },
    CHN: {
      leader: {
        id: 'HIST_YUAN_1914', name: 'Yuan Shikai', age: 54, role: 'leader', traits: ['old_general', 'iron_administrator'],
        stats: { management: 32, admin: 33, military: 35, finance: 29, diplomacy: 28, intrigue: 36 },
        dna: { gender: 'male', skinTone: '#f1c7a6', faceShape: 'round', eyeStyle: 'stern', hairStyle: 'bald', hairColor: '#78716c', facialHair: 'mustache', outfit: 'military', accessory: 'medals' }
      }
    },
    USA: {
      leader: {
        id: 'HIST_WILSON_1914', name: 'Woodrow Wilson', age: 57, role: 'leader', traits: ['master_diplomat', 'econ_professor'],
        stats: { management: 36, admin: 37, military: 30, finance: 38, diplomacy: 40, intrigue: 30 },
        dna: { gender: 'male', skinTone: '#f8d5c2', faceShape: 'oval', eyeStyle: 'calm', hairStyle: 'sidePart', hairColor: '#a8a29e', facialHair: 'none', outfit: 'suit', accessory: 'glasses' }
      }
    }
  },
  '1920': {
    TUR: {
      leader: {
        id: 'HIST_MUSTAFA_KEMAL_1920', name: 'Mustafa Kemal Paşa', age: 39, role: 'leader', traits: ['old_general', 'charismatic_orator'],
        stats: { management: 44, admin: 42, military: 48, finance: 36, diplomacy: 44, intrigue: 38 },
        dna: { gender: 'male', skinTone: '#eeb99f', faceShape: 'square', eyeStyle: 'stern', hairStyle: 'slickBack', hairColor: '#a16207', facialHair: 'none', outfit: 'military', accessory: 'kalpak' }
      },
      generals: [
        { id: 'HIST_ISMET_1920', name: 'İsmet Paşa', age: 36, role: 'general', specialty: 'defense', traits: ['master_diplomat'], stats: { military: 43, diplomacy: 45 }, dna: { gender: 'male', skinTone: '#d99b78', faceShape: 'oval', eyeStyle: 'calm', hairStyle: 'short', hairColor: '#1c1917', facialHair: 'mustache', outfit: 'military', accessory: 'none' } },
        { id: 'HIST_FEVZI_1920', name: 'Fevzi Çakmak Paşa', age: 44, role: 'marshal', specialty: 'logistics', traits: ['iron_administrator'], stats: { military: 45, admin: 40 }, dna: { gender: 'male', skinTone: '#eeb99f', faceShape: 'round', eyeStyle: 'calm', hairStyle: 'short', hairColor: '#3f2e21', facialHair: 'mustache', outfit: 'military', accessory: 'medals' } },
        { id: 'HIST_KAZIM_1920', name: 'Kâzım Karabekir Paşa', age: 38, role: 'general', specialty: 'armor', traits: [], stats: { military: 42 }, dna: { gender: 'male', skinTone: '#e5b293', faceShape: 'square', eyeStyle: 'stern', hairStyle: 'short', hairColor: '#292524', facialHair: 'mustache', outfit: 'military', accessory: 'kalpak' } },
      ]
    },
    DEU: {
      leader: {
        id: 'HIST_EBERT_1920', name: 'Friedrich Ebert', age: 49, role: 'leader', traits: ['charismatic_orator', 'iron_administrator'],
        stats: { management: 34, admin: 36, military: 28, finance: 32, diplomacy: 35, intrigue: 30 },
        dna: { gender: 'male', skinTone: '#f8d5c2', faceShape: 'round', eyeStyle: 'calm', hairStyle: 'short', hairColor: '#57534e', facialHair: 'goatee', outfit: 'suit', accessory: 'none' }
      }
    },
    FRA: {
      leader: {
        id: 'HIST_MILLERAND_1920', name: 'Alexandre Millerand', age: 61, role: 'leader', traits: ['master_diplomat'],
        stats: { management: 35, admin: 35, military: 32, finance: 35, diplomacy: 37, intrigue: 31 },
        dna: { gender: 'male', skinTone: '#f8d5c2', faceShape: 'round', eyeStyle: 'calm', hairStyle: 'short', hairColor: '#d4d4d8', facialHair: 'mustache', outfit: 'suit', accessory: 'glasses' }
      }
    },
    ITA: {
      leader: {
        id: 'HIST_VITTORIO_1920', name: 'III. Vittorio Emanuele', age: 50, role: 'leader', traits: ['master_diplomat'],
        stats: { management: 32, admin: 33, military: 33, finance: 30, diplomacy: 35, intrigue: 31 },
        dna: { gender: 'male', skinTone: '#f1c7a6', faceShape: 'oval', eyeStyle: 'calm', hairStyle: 'short', hairColor: '#78716c', facialHair: 'mustache', outfit: 'royal', accessory: 'medals' }
      }
    },
    JPN: {
      leader: {
        id: 'HIST_HARA_1920', name: 'Hara Takashi', age: 64, role: 'leader', traits: ['iron_administrator'],
        stats: { management: 36, admin: 37, military: 32, finance: 36, diplomacy: 35, intrigue: 34 },
        dna: { gender: 'male', skinTone: '#f5d0b5', faceShape: 'oval', eyeStyle: 'calm', hairStyle: 'short', hairColor: '#d4d4d8', facialHair: 'none', outfit: 'suit', accessory: 'none' }
      }
    },
    POL: {
      leader: {
        id: 'HIST_PILSUDSKI_1920', name: 'Józef Piłsudski', age: 52, role: 'leader', traits: ['old_general', 'charismatic_orator'],
        stats: { management: 36, admin: 35, military: 41, finance: 30, diplomacy: 34, intrigue: 35 },
        dna: { gender: 'male', skinTone: '#f8d5c2', faceShape: 'square', eyeStyle: 'stern', hairStyle: 'short', hairColor: '#78716c', facialHair: 'mustache', outfit: 'military', accessory: 'medals' }
      }
    },
    GBR: {
      leader: {
        id: 'HIST_LLOYD_1920', name: 'David Lloyd George', age: 57, role: 'leader', traits: ['master_diplomat'],
        stats: { management: 36, admin: 35, military: 32, finance: 38, diplomacy: 40, intrigue: 34 },
        dna: { gender: 'male', skinTone: '#f8d5c2', faceShape: 'oval', eyeStyle: 'calm', hairStyle: 'long', hairColor: '#d4d4d8', facialHair: 'mustache', outfit: 'suit', accessory: 'none' }
      }
    },
    RUS: {
      leader: {
        id: 'HIST_LENIN_1920', name: 'Vladimir Lenin', age: 50, role: 'leader', traits: ['charismatic_orator', 'underground_ties'],
        stats: { management: 40, admin: 39, military: 35, finance: 33, diplomacy: 34, intrigue: 44 },
        dna: { gender: 'male', skinTone: '#f8d5c2', faceShape: 'oval', eyeStyle: 'cunning', hairStyle: 'bald', hairColor: '#78716c', facialHair: 'goatee', outfit: 'suit', accessory: 'none' }
      }
    },
    USA: {
      leader: {
        id: 'HIST_WILSON_1920', name: 'Woodrow Wilson', age: 63, role: 'leader', traits: ['master_diplomat'],
        stats: { management: 36, admin: 37, military: 30, finance: 38, diplomacy: 41, intrigue: 30 },
        dna: { gender: 'male', skinTone: '#f8d5c2', faceShape: 'oval', eyeStyle: 'calm', hairStyle: 'sidePart', hairColor: '#d4d4d8', facialHair: 'none', outfit: 'suit', accessory: 'glasses' }
      }
    }
  },
  '1939': {
    TUR: {
      leader: {
        id: 'HIST_INONU_1939', name: 'İsmet İnönü', age: 55, role: 'leader', traits: ['master_diplomat', 'iron_administrator'],
        stats: { management: 38, admin: 40, military: 39, finance: 36, diplomacy: 46, intrigue: 38 },
        dna: { gender: 'male', skinTone: '#d99b78', faceShape: 'oval', eyeStyle: 'calm', hairStyle: 'short', hairColor: '#78716c', facialHair: 'mustache', outfit: 'suit', accessory: 'none' }
      },
      generals: [
        { id: 'HIST_FEVZI_1939', name: 'Mareşal Fevzi Çakmak', age: 63, role: 'marshal', specialty: 'defense', traits: [], stats: { military: 44, admin: 40 }, dna: { gender: 'male', skinTone: '#eeb99f', faceShape: 'round', eyeStyle: 'calm', hairStyle: 'short', hairColor: '#d4d4d8', facialHair: 'mustache', outfit: 'military', accessory: 'medals' } },
      ]
    },
    DEU: {
      leader: {
        id: 'HIST_HITLER_1939', name: 'Adolf Hitler', age: 50, role: 'leader', traits: ['charismatic_orator', 'underground_ties'],
        stats: { management: 34, admin: 32, military: 35, finance: 30, diplomacy: 22, intrigue: 40 },
        dna: { gender: 'male', skinTone: '#f8d5c2', faceShape: 'oval', eyeStyle: 'stern', hairStyle: 'sidePart', hairColor: '#3f2e21', facialHair: 'toothbrush', outfit: 'military', accessory: 'medals' }
      },
      generals: [
        { id: 'HIST_ROMMEL_1939', name: 'Erwin Rommel', age: 47, role: 'general', specialty: 'blitzkrieg', traits: ['old_general'], stats: { military: 47, intrigue: 28 }, dna: { gender: 'male', skinTone: '#eeb99f', faceShape: 'square', eyeStyle: 'stern', hairStyle: 'short', hairColor: '#3f2e21', facialHair: 'none', outfit: 'military', accessory: 'medals' } },
        { id: 'HIST_GUDERIAN_1939', name: 'Heinz Guderian', age: 51, role: 'general', specialty: 'armor', traits: [], stats: { military: 45, admin: 34 }, dna: { gender: 'male', skinTone: '#eeb99f', faceShape: 'oval', eyeStyle: 'stern', hairStyle: 'sidePart', hairColor: '#6b4423', facialHair: 'mustache', outfit: 'military', accessory: 'none' } },
      ]
    },
    GBR: {
      leader: {
        id: 'HIST_CHURCHILL_1939', name: 'Winston Churchill', age: 64, role: 'leader', traits: ['charismatic_orator', 'master_diplomat'],
        stats: { management: 39, admin: 38, military: 37, finance: 35, diplomacy: 45, intrigue: 39 },
        dna: { gender: 'male', skinTone: '#f8d5c2', faceShape: 'round', eyeStyle: 'stern', hairStyle: 'bald', hairColor: '#d4d4d8', facialHair: 'none', outfit: 'suit', accessory: 'none' }
      },
      generals: [
        { id: 'HIST_MONTY_1939', name: 'Bernard Montgomery', age: 51, role: 'general', specialty: 'defense', traits: [], stats: { military: 43 }, dna: { gender: 'male', skinTone: '#f8d5c2', faceShape: 'oval', eyeStyle: 'stern', hairStyle: 'short', hairColor: '#78716c', facialHair: 'mustache', outfit: 'military', accessory: 'medals' } },
      ]
    },
    FRA: {
      leader: {
        id: 'HIST_DALADIER_1939', name: 'Édouard Daladier', age: 55, role: 'leader', traits: ['master_diplomat'],
        stats: { management: 34, admin: 35, military: 32, finance: 33, diplomacy: 36, intrigue: 31 },
        dna: { gender: 'male', skinTone: '#f8d5c2', faceShape: 'square', eyeStyle: 'calm', hairStyle: 'short', hairColor: '#57534e', facialHair: 'none', outfit: 'suit', accessory: 'none' }
      }
    },
    POL: {
      leader: {
        id: 'HIST_MOSCICKI_1939', name: 'Ignacy Mościcki', age: 71, role: 'leader', traits: ['iron_administrator'],
        stats: { management: 33, admin: 35, military: 32, finance: 33, diplomacy: 34, intrigue: 29 },
        dna: { gender: 'male', skinTone: '#f8d5c2', faceShape: 'oval', eyeStyle: 'calm', hairStyle: 'short', hairColor: '#d4d4d8', facialHair: 'mustache', outfit: 'suit', accessory: 'none' }
      }
    },
    ESP: {
      leader: {
        id: 'HIST_FRANCO_1939', name: 'Francisco Franco', age: 46, role: 'leader', traits: ['old_general', 'iron_administrator'],
        stats: { management: 35, admin: 36, military: 38, finance: 31, diplomacy: 32, intrigue: 36 },
        dna: { gender: 'male', skinTone: '#eeb99f', faceShape: 'oval', eyeStyle: 'stern', hairStyle: 'short', hairColor: '#3f2e21', facialHair: 'mustache', outfit: 'military', accessory: 'medals' }
      }
    },
    JPN: {
      leader: {
        id: 'HIST_HIROHITO_1939', name: 'İmparator Hirohito', age: 38, role: 'leader', traits: ['iron_administrator'],
        stats: { management: 36, admin: 38, military: 37, finance: 35, diplomacy: 31, intrigue: 34 },
        dna: { gender: 'male', skinTone: '#f5d0b5', faceShape: 'oval', eyeStyle: 'stern', hairStyle: 'slickBack', hairColor: '#1c1917', facialHair: 'mustache', outfit: 'royal', accessory: 'glasses' }
      }
    },
    CHN: {
      leader: {
        id: 'HIST_CHIANG_1939', name: 'Chiang Kai-shek', age: 51, role: 'leader', traits: ['old_general', 'iron_administrator'],
        stats: { management: 34, admin: 34, military: 37, finance: 30, diplomacy: 35, intrigue: 35 },
        dna: { gender: 'male', skinTone: '#f1c7a6', faceShape: 'oval', eyeStyle: 'stern', hairStyle: 'bald', hairColor: '#1c1917', facialHair: 'mustache', outfit: 'military', accessory: 'medals' }
      }
    },
    RUS: {
      leader: {
        id: 'HIST_STALIN_1939', name: 'Joseph Stalin', age: 60, role: 'leader', traits: ['iron_administrator', 'underground_ties'],
        stats: { management: 38, admin: 41, military: 36, finance: 33, diplomacy: 32, intrigue: 46 },
        dna: { gender: 'male', skinTone: '#e8be9e', faceShape: 'square', eyeStyle: 'cunning', hairStyle: 'slickBack', hairColor: '#57534e', facialHair: 'mustache', outfit: 'military', accessory: 'none' }
      },
      generals: [
        { id: 'HIST_ZHUKOV_1939', name: 'Georgy Zhukov', age: 42, role: 'marshal', specialty: 'armor', traits: [], stats: { military: 47 }, dna: { gender: 'male', skinTone: '#eeb99f', faceShape: 'square', eyeStyle: 'stern', hairStyle: 'bald', hairColor: '#44403c', facialHair: 'none', outfit: 'military', accessory: 'medals' } },
      ]
    },
    USA: {
      leader: {
        id: 'HIST_FDR_1939', name: 'Franklin D. Roosevelt', age: 57, role: 'leader', traits: ['econ_professor', 'master_diplomat'],
        stats: { management: 42, admin: 40, military: 35, finance: 43, diplomacy: 44, intrigue: 34 },
        dna: { gender: 'male', skinTone: '#f8d5c2', faceShape: 'oval', eyeStyle: 'calm', hairStyle: 'sidePart', hairColor: '#a8a29e', facialHair: 'none', outfit: 'suit', accessory: 'glasses' }
      }
    },
    ITA: {
      leader: {
        id: 'HIST_MUSSOLINI_1939', name: 'Benito Mussolini', age: 56, role: 'leader', traits: ['charismatic_orator', 'old_general'],
        stats: { management: 33, admin: 32, military: 34, finance: 28, diplomacy: 29, intrigue: 35 },
        dna: { gender: 'male', skinTone: '#e8be9e', faceShape: 'square', eyeStyle: 'stern', hairStyle: 'bald', hairColor: '#1c1917', facialHair: 'none', outfit: 'military', accessory: 'medals' }
      }
    }
  },
  '2026': {
    TUR: {
      leader: {
        id: 'HIST_TUR_2026', name: 'Recep Tayyip Erdoğan', age: 72, role: 'leader', traits: ['charismatic_orator', 'master_diplomat'],
        stats: { management: 36, admin: 34, military: 35, finance: 30, diplomacy: 37, intrigue: 38 },
        dna: { gender: 'male', skinTone: '#e5b293', faceShape: 'oval', eyeStyle: 'stern', hairStyle: 'short', hairColor: '#78716c', facialHair: 'mustache', outfit: 'suit', accessory: 'none' }
      }
    },
    USA: {
      leader: {
        id: 'HIST_USA_2026', name: 'Donald Trump', age: 79, role: 'leader', traits: ['econ_professor', 'charismatic_orator'],
        stats: { management: 35, admin: 32, military: 37, finance: 38, diplomacy: 34, intrigue: 36 },
        dna: { gender: 'male', skinTone: '#f8d5c2', faceShape: 'square', eyeStyle: 'cunning', hairStyle: 'sidePart', hairColor: '#eab308', facialHair: 'none', outfit: 'suit', accessory: 'none' }
      }
    },
    RUS: {
      leader: {
        id: 'HIST_RUS_2026', name: 'Vladimir Putin', age: 73, role: 'leader', traits: ['underground_ties', 'iron_administrator'],
        stats: { management: 36, admin: 36, military: 38, finance: 31, diplomacy: 30, intrigue: 42 },
        dna: { gender: 'male', skinTone: '#f8d5c2', faceShape: 'square', eyeStyle: 'cunning', hairStyle: 'short', hairColor: '#a8a29e', facialHair: 'none', outfit: 'suit', accessory: 'none' }
      }
    },
    CHN: {
      leader: {
        id: 'HIST_CHN_2026', name: 'Xi Jinping', age: 72, role: 'leader', traits: ['iron_administrator', 'econ_professor'],
        stats: { management: 39, admin: 40, military: 36, finance: 39, diplomacy: 35, intrigue: 37 },
        dna: { gender: 'male', skinTone: '#f1c7a6', faceShape: 'round', eyeStyle: 'calm', hairStyle: 'slickBack', hairColor: '#1c1917', facialHair: 'none', outfit: 'suit', accessory: 'none' }
      }
    }
  }
};

export interface FactionTemplate {
  archetype: 'religious' | 'bureaucracy' | 'union' | 'nationalist';
  name: string;
  demandedMinistry: string;
}

export const COUNTRY_FACTION_PROFILES: Record<string, FactionTemplate[]> = {
  TUR: [
    { archetype: 'religious', name: 'Anadolu İrfan Cemaati', demandedMinistry: 'Eğitim & Diyanet' },
    { archetype: 'bureaucracy', name: 'Kuvayi Milliye Derin Bürokrasi', demandedMinistry: 'Adalet & Savunma' },
    { archetype: 'union', name: 'DİSK-İş Sendika Konfederasyonu', demandedMinistry: 'Çalışma & Gümrük' },
    { archetype: 'nationalist', name: 'Ulusal Gençlik Ocakları', demandedMinistry: 'İçişleri & Sınır' },
  ],
  USA: [
    { archetype: 'religious', name: 'Evanjelik Kıyamet Kilisesi', demandedMinistry: 'Eğitim & Aile' },
    { archetype: 'bureaucracy', name: 'Pentagon & Silah Sanayii Lobisi', demandedMinistry: 'Savunma & İstihbarat' },
    { archetype: 'union', name: 'Silikon Vadisi Teknokrasi Karteli', demandedMinistry: 'Hazine & Teknoloji' },
    { archetype: 'nationalist', name: 'Özgürlük Milisleri', demandedMinistry: 'İç Güvenlik' },
  ],
  RUS: [
    { archetype: 'bureaucracy', name: 'Siloviki Güvenlik Eliti', demandedMinistry: 'İstihbarat & İçişleri' },
    { archetype: 'union', name: 'Sibirya Enerji Oligarkları', demandedMinistry: 'Enerji & Maliye' },
    { archetype: 'religious', name: 'Ortodoks İmparatorluk Cemaati', demandedMinistry: 'Kültür & Eğitim' },
    { archetype: 'nationalist', name: 'Kızıl Cephe Milisleri', demandedMinistry: 'Savunma & Sanayi' },
  ],
  IRN: [
    { archetype: 'religious', name: 'Kum Medreseleri Konseyi', demandedMinistry: 'Yargı & Din İşleri' },
    { archetype: 'bureaucracy', name: 'Devrim Muhafızları Ticaret Ağı', demandedMinistry: 'Savunma & Gümrük' },
    { archetype: 'union', name: 'Tahran Esnaf & Çarşı Birliği', demandedMinistry: 'Ticaret & Maliye' },
    { archetype: 'nationalist', name: 'Sınır Direniş Cephesi', demandedMinistry: 'İçişleri' },
  ],
};

export const REGIONAL_FACTION_TEMPLATES: Record<string, FactionTemplate[]> = {
  mena: [
    { archetype: 'religious', name: 'Merkez Tarikat Ağı', demandedMinistry: 'Eğitim & Din' },
    { archetype: 'bureaucracy', name: 'Seküler Ordu Komitesi', demandedMinistry: 'Savunma & Yargı' },
    { archetype: 'union', name: 'Kabile ve Tüccar Konseyi', demandedMinistry: 'Maliye & Gümrük' },
    { archetype: 'nationalist', name: 'Ulusal Direniş Cephesi', demandedMinistry: 'İçişleri' },
  ],
  west: [
    { archetype: 'religious', name: 'Muhafazakar Kilise Birliği', demandedMinistry: 'Eğitim & Sosyal' },
    { archetype: 'bureaucracy', name: 'Sanayici ve Bankacılar Lobisi', demandedMinistry: 'Hazine & Adalet' },
    { archetype: 'union', name: 'Radikal İşçi Sendikası', demandedMinistry: 'Çalışma & Sanayi' },
    { archetype: 'nationalist', name: 'Ulusal Egemenlik Hareketi', demandedMinistry: 'Savunma' },
  ],
  latam: [
    { archetype: 'religious', name: 'Katolik Piskoposluk Cemaati', demandedMinistry: 'Eğitim' },
    { archetype: 'bureaucracy', name: 'Cunta Subayları Konseyi', demandedMinistry: 'Savunma & İstihbarat' },
    { archetype: 'union', name: 'Sınır Kartelleri & Kaçakçılar', demandedMinistry: 'Gümrük & Sınır' },
    { archetype: 'nationalist', name: 'Halkçı Gerilla Cephesi', demandedMinistry: 'İçişleri' },
  ],
  asia: [
    { archetype: 'religious', name: 'Geleneksel Tapınak Tarikatı', demandedMinistry: 'Kültür & Eğitim' },
    { archetype: 'bureaucracy', name: 'Teknoloji Holdingleri (Zaibatsu)', demandedMinistry: 'Sanayi & Maliye' },
    { archetype: 'union', name: 'Yeraltı Triad / Liman Ağı', demandedMinistry: 'Ticaret & Liman' },
    { archetype: 'nationalist', name: 'Gençlik Muhafız Birliği', demandedMinistry: 'Savunma' },
  ],
  africa: [
    { archetype: 'religious', name: 'Kuzey/Güney Kabile Konseyi', demandedMinistry: 'İçişleri' },
    { archetype: 'bureaucracy', name: 'Elmas & Maden Şirketleri', demandedMinistry: 'Maliye & Enerji' },
    { archetype: 'union', name: 'Paralı Asker & Liman Birliği', demandedMinistry: 'Gümrük' },
    { archetype: 'nationalist', name: 'Ulusal Kurtuluş Cephesi', demandedMinistry: 'Savunma' },
  ],
};

export type { TechEraGroup };
export type ResearchNode = CatalogResearchNode;
export const RESEARCH_TREE: ResearchNode[] = SCENARIO_TECH_CATALOG;

export const MAX_BUILDING_LEVEL = 3;

import { BuildingCategory, BuildingSizeClass } from '../types/game';

export const BUILDING_CATEGORIES: Array<{
  id: BuildingCategory | 'all';
  labelTR: string;
  labelEN: string;
}> = [
  { id: 'all', labelTR: 'Tümü', labelEN: 'All' },
  { id: 'social', labelTR: 'Halk & Sosyal', labelEN: 'Civic & Social' },
  { id: 'food', labelTR: 'Gıda & Tarım', labelEN: 'Food & Agriculture' },
  { id: 'mining_energy', labelTR: 'Maden & Enerji', labelEN: 'Mining & Energy' },
  { id: 'industry', labelTR: 'Sanayi', labelEN: 'Industry' },
  { id: 'military', labelTR: 'Askeri', labelEN: 'Military' },
  { id: 'infrastructure', labelTR: 'Altyapı & Ulaşım', labelEN: 'Infrastructure' },
  { id: 'finance', labelTR: 'Ekonomi & Finans', labelEN: 'Economy & Finance' },
  { id: 'science', labelTR: 'Bilim & Teknoloji', labelEN: 'Science & Tech' },
  { id: 'intel_security', labelTR: 'İstihbarat & Güvenlik', labelEN: 'Intel & Security' },
];

export interface BuildingDef {
  id: BuildingType;
  category: BuildingCategory;
  sizeClass: BuildingSizeClass;
  baseDays: number;
  monthlyUpkeep?: number;
  nameTR: string;
  nameEN: string;
  costTreasury: number;
  maxLevel?: number;
  descTR: string;
  descEN: string;
  prereqDescTR?: string;
  monthlyRevenue?: number;
  monthlyResource?: { type: 'oil' | 'gold' | 'silver' | 'food' | 'iron' | 'coal' | 'lithium'; amount: number };
  researchPerMonth?: number;
  loyaltyBonus?: number;
  unrestSuppression?: number;
  defenseBonusPct?: number;
  logisticsBonusPct?: number;
  popGrowthPct?: number;
  manpowerBonusPct?: number;
  intelBonus?: number;
  tradeBonusPct?: number;
  energyOutput?: number;
  dictatorOnly?: boolean;
}

export const BUILDINGS: BuildingDef[] = [
  // ── 1. HALK & SOSYAL (7) ─────────────────────────────────────────────────────
  { id: 'happiness_center', category: 'social', sizeClass: 'small', baseDays: 22, monthlyUpkeep: 18, nameTR: 'Halk Kültür & Refah Kompleksi', nameEN: 'Civic Welfare Complex', costTreasury: 2400, maxLevel: 3, descTR: 'İl Sadakati +8, Ulusal Refah ve kültürel uyum', descEN: '+8 Province Loyalty & Welfare', loyaltyBonus: 8 },
  { id: 'religious_site', category: 'social', sizeClass: 'small', baseDays: 20, monthlyUpkeep: 12, nameTR: 'Din & İnanç Külliyesi', nameEN: 'Religious Sanctuary', costTreasury: 2200, maxLevel: 3, descTR: 'Din dönüşümü hızlanır, sadakat +5', descEN: 'Faster Conversion, +5 Loyalty', loyaltyBonus: 5 },
  { id: 'hospital', category: 'social', sizeClass: 'medium', baseDays: 56, monthlyUpkeep: 34, nameTR: 'Hastane & Sağlık Kompleksi', nameEN: 'Hospital & Medical Center', costTreasury: 2800, maxLevel: 3, descTR: 'Nüfus artışı, afet ve salgın dayanımı, sadakat +5', descEN: '+Population Growth & Disaster Resilience', loyaltyBonus: 5, popGrowthPct: 0.15 },
  { id: 'housing_complex', category: 'social', sizeClass: 'medium', baseDays: 50, monthlyUpkeep: 20, nameTR: 'Toplu Konut & Şehirleşme', nameEN: 'Public Housing Complex', costTreasury: 2500, maxLevel: 3, descTR: 'İlde nüfus büyümesi, +55 vergi ve sadakat +4', descEN: '+Urbanization, +55 Tax & +4 Loyalty', monthlyRevenue: 55, loyaltyBonus: 4, popGrowthPct: 0.2 },
  { id: 'police_station', category: 'social', sizeClass: 'small', baseDays: 18, monthlyUpkeep: 22, nameTR: 'Polis & Asayiş Merkezi', nameEN: 'Police & Public Order HQ', costTreasury: 1800, maxLevel: 3, descTR: 'İl huzursuzluğu ve silahlı örgüt etkisini düşürür', descEN: 'Reduces local unrest & rebel activity', unrestSuppression: 4, loyaltyBonus: 3 },
  { id: 'courthouse', category: 'social', sizeClass: 'small', baseDays: 24, monthlyUpkeep: 16, nameTR: 'Adliye & Hukuk Sarayı', nameEN: 'Regional Courthouse', costTreasury: 2100, maxLevel: 3, descTR: 'Yolsuzluk freni, meşruiyet ve vergi toplama disiplini', descEN: 'Curbs corruption, boosts tax compliance', monthlyRevenue: 45, loyaltyBonus: 3, unrestSuppression: 2 },
  { id: 'park_plaza', category: 'social', sizeClass: 'small', baseDays: 15, monthlyUpkeep: 10, nameTR: 'Şehir Parkı & Kültür Meydanı', nameEN: 'Civic Park & Plaza', costTreasury: 1500, maxLevel: 3, descTR: 'Hızlı halk morali (+4 sadakat) ve göç çekimi', descEN: 'Fast civic morale (+4 loyalty)', loyaltyBonus: 4, popGrowthPct: 0.08 },
  { id: 'rural_clinic', category: 'social', sizeClass: 'small', baseDays: 15, monthlyUpkeep: 10, nameTR: 'Semt Polikliniği & Sağlık Ocağı', nameEN: 'Neighborhood Health Clinic', costTreasury: 1400, maxLevel: 3, descTR: 'Hızlı temel sağlık hizmeti (+4 sadakat, nüfus artışı)', descEN: 'Primary healthcare (+4 loyalty & pop growth)', loyaltyBonus: 4, popGrowthPct: 0.08 },

  // ── 2. GIDA & TARIM (5) ──────────────────────────────────────────────────────
  { id: 'farm', category: 'food', sizeClass: 'small', baseDays: 24, monthlyUpkeep: 14, nameTR: 'Modern Tarım & Gıda Kompleksi', nameEN: 'Agro-Food Complex', costTreasury: 2200, maxLevel: 3, descTR: 'Aylık +45 Yiyecek ve +60 Bütçe geliri', descEN: '+45 Food & +60 Budget/mo', monthlyRevenue: 60, monthlyResource: { type: 'food', amount: 45 } },
  { id: 'dam', category: 'food', sizeClass: 'large', baseDays: 138, monthlyUpkeep: 38, nameTR: 'Baraj & Hidroelektrik Santrali', nameEN: 'Dam & Hydroelectric Plant', costTreasury: 4600, maxLevel: 3, descTR: 'Nehir/İç Bölge: +28 Gıda, +110 Enerji & Su Savaşı', descEN: '+28 Food, +110 Revenue & Water Control', prereqDescTR: 'İç bölge veya nehir havzası', monthlyRevenue: 110, monthlyResource: { type: 'food', amount: 28 }, loyaltyBonus: 3, energyOutput: 85 },
  { id: 'grain_silo', category: 'food', sizeClass: 'small', baseDays: 18, monthlyUpkeep: 8, nameTR: 'Tahıl Silosu & Stratejik Ambar', nameEN: 'Strategic Grain Silo', costTreasury: 1700, maxLevel: 3, descTR: 'Aylık +18 Gıda koruması ve kıtlık/kuraklık tamponu', descEN: '+18 Food security & famine buffer', monthlyResource: { type: 'food', amount: 18 } },
  { id: 'irrigation_canal', category: 'food', sizeClass: 'medium', baseDays: 58, monthlyUpkeep: 16, nameTR: 'Sulama Kanalı & Tarım Şebekesi', nameEN: 'Irrigation Canal Network', costTreasury: 2900, maxLevel: 3, descTR: 'Aylık +32 Gıda, +40 Bütçe; kuraklık hasarını azaltır', descEN: '+32 Food & +40 Budget/mo', monthlyRevenue: 40, monthlyResource: { type: 'food', amount: 32 } },
  { id: 'fishery', category: 'food', sizeClass: 'small', baseDays: 23, monthlyUpkeep: 12, nameTR: 'Balıkçılık & Su Ürünleri Limanı', nameEN: 'Coastal & Lake Fishery', costTreasury: 2000, maxLevel: 3, descTR: 'Kıyı veya Büyük Göl: +26 Gıda ve +55 ticaret geliri', descEN: 'Waterfront: +26 Food & +55 Revenue/mo', prereqDescTR: 'Kıyı, boğaz veya büyük göl', monthlyRevenue: 55, monthlyResource: { type: 'food', amount: 26 } },
  { id: 'bakery_coop', category: 'food', sizeClass: 'small', baseDays: 14, monthlyUpkeep: 6, nameTR: 'Tarım Kooperatifi & Fırın', nameEN: 'Agro Co-op & Bakery', costTreasury: 1300, maxLevel: 3, descTR: 'Düşük maliyetle aylık +16 Yiyecek ve +24 Bütçe üretir', descEN: '+16 Food & +24 Budget/mo at low cost', monthlyRevenue: 24, monthlyResource: { type: 'food', amount: 16 } },

  // ── 3. MADEN & ENERJİ (9) ────────────────────────────────────────────────────
  { id: 'oil_refinery', category: 'mining_energy', sizeClass: 'large', baseDays: 120, monthlyUpkeep: 45, nameTR: 'Petrol Rafinerisi', nameEN: 'Oil Refinery', costTreasury: 4400, maxLevel: 3, descTR: 'Petrol ili: Aylık +22 Petrol/Yakıt & +120 Bütçe', descEN: '+22 Oil & +120 Budget/mo', prereqDescTR: 'Petrol kaynağı ili', monthlyRevenue: 120, monthlyResource: { type: 'oil', amount: 22 } },
  { id: 'gold_mine', category: 'mining_energy', sizeClass: 'large', baseDays: 112, monthlyUpkeep: 40, nameTR: 'Altın Madeni & Tesisi', nameEN: 'Gold Mine', costTreasury: 5000, maxLevel: 3, descTR: 'Altın/Dağ: Aylık +12 Altın & +150 Bütçe', descEN: '+12 Gold & +150 Budget/mo', prereqDescTR: 'Altın rezervi veya Dağlık arazi', monthlyRevenue: 150, monthlyResource: { type: 'gold', amount: 12 } },
  { id: 'silver_mine', category: 'mining_energy', sizeClass: 'medium', baseDays: 66, monthlyUpkeep: 28, nameTR: 'Gümüş & Nadir Maden', nameEN: 'Silver & Rare Mine', costTreasury: 3400, maxLevel: 3, descTR: 'Maden/Dağ: Aylık +18 Gümüş & +100 Bütçe', descEN: '+18 Silver & +100 Budget/mo', prereqDescTR: 'Maden ili veya Dağlık arazi', monthlyRevenue: 100, monthlyResource: { type: 'silver', amount: 18 } },
  { id: 'pipeline', category: 'mining_energy', sizeClass: 'large', baseDays: 105, monthlyUpkeep: 24, nameTR: 'Petrol & Gaz Boru Hattı', nameEN: 'Energy Pipeline', costTreasury: 3800, maxLevel: 3, descTR: 'Petrol taşıma & yakıt verimliliği (+12 Petrol, +110 Bütçe)', descEN: '+12 Oil & +110 Budget/mo', monthlyRevenue: 110, monthlyResource: { type: 'oil', amount: 12 } },
  { id: 'coal_mine', category: 'mining_energy', sizeClass: 'medium', baseDays: 52, monthlyUpkeep: 22, nameTR: 'Kömür Ocağı & Maden İşletmesi', nameEN: 'Coal Mine', costTreasury: 2700, maxLevel: 3, descTR: 'Kömür/Dağ: Aylık +22 Kömür & +75 Bütçe', descEN: '+22 Coal & +75 Budget/mo', prereqDescTR: 'Kömür/Demir ili veya Dağlık arazi', monthlyRevenue: 75, monthlyResource: { type: 'coal', amount: 22 } },
  { id: 'iron_mine', category: 'mining_energy', sizeClass: 'medium', baseDays: 60, monthlyUpkeep: 24, nameTR: 'Demir Cevheri Madeni', nameEN: 'Iron Ore Mine', costTreasury: 3000, maxLevel: 3, descTR: 'Demir/Dağ: Aylık +22 Demir & +85 Bütçe', descEN: '+22 Iron & +85 Budget/mo', prereqDescTR: 'Demir/Kömür/Sanayi ili veya Dağlık', monthlyRevenue: 85, monthlyResource: { type: 'iron', amount: 22 } },
  { id: 'lithium_mine', category: 'mining_energy', sizeClass: 'large', baseDays: 115, monthlyUpkeep: 36, nameTR: 'Lityum & Nadir Toprak Tesisi', nameEN: 'Lithium & Rare Earth Mine', costTreasury: 4800, maxLevel: 3, descTR: 'Lityum/Maden/Çöl: Aylık +14 Lityum & +130 Bütçe', descEN: '+14 Lithium & +130 Budget/mo', prereqDescTR: 'Lityum/Nadir maden veya Çöl/Dağ', monthlyRevenue: 130, monthlyResource: { type: 'lithium', amount: 14 } },
  { id: 'thermal_plant', category: 'mining_energy', sizeClass: 'medium', baseDays: 68, monthlyUpkeep: 32, nameTR: 'Termik & Doğalgaz Santrali', nameEN: 'Thermal Power Plant', costTreasury: 3500, maxLevel: 3, descTR: 'Aylık +95 Elektrik gücü ve sanayi üretimi desteği', descEN: '+95 Power Grid & Industrial Boost', monthlyRevenue: 95, energyOutput: 95 },
  { id: 'nuclear_plant', category: 'mining_energy', sizeClass: 'mega', baseDays: 250, monthlyUpkeep: 75, nameTR: 'Nükleer Güç Santrali', nameEN: 'Nuclear Power Plant', costTreasury: 9500, maxLevel: 2, descTR: 'Dev enerji (+280 MW), +260 Bütçe & +8 Bilim', descEN: '+280 MW Power, +260 Budget & +8 Science/mo', prereqDescTR: 'Nükleer/Enerji teknolojisi veya Başkent/Sanayi', monthlyRevenue: 260, researchPerMonth: 8, energyOutput: 280 },
  { id: 'solar_microgrid', category: 'mining_energy', sizeClass: 'small', baseDays: 18, monthlyUpkeep: 8, nameTR: 'Küçük Enerji & Mikro Şebeke', nameEN: 'Micro Power Grid', costTreasury: 1650, maxLevel: 3, descTR: 'Hızlı kurulan yerel enerji (+35 MW elektrik, +38 Bütçe)', descEN: 'Fast local energy (+35 MW & +38 Budget/mo)', monthlyRevenue: 38, energyOutput: 35 },
  { id: 'quarry_mine', category: 'mining_energy', sizeClass: 'small', baseDays: 19, monthlyUpkeep: 10, nameTR: 'Taş Ocağı & Küçük Maden', nameEN: 'Quarry & Small Mine', costTreasury: 1550, maxLevel: 3, descTR: 'Her ilde kurulabilir: +8 Kömür ve +48 Bütçe geliri', descEN: 'Built anywhere: +8 Coal & +48 Budget/mo', monthlyRevenue: 48, monthlyResource: { type: 'coal', amount: 8 } },

  // ── 4. SANAYİ (8) ────────────────────────────────────────────────────────────
  { id: 'steel_mill', category: 'industry', sizeClass: 'large', baseDays: 108, monthlyUpkeep: 38, nameTR: 'Çelik Fabrikası (Demir → Çelik)', nameEN: 'Steel Mill', costTreasury: 4200, maxLevel: 3, descTR: 'Sanayi/Demir/Kömür: Çelik üretir (+120 Bütçe)', descEN: 'Refines Iron + Coal into Steel', prereqDescTR: 'Demir, Kömür, Sanayi veya Başkent', monthlyRevenue: 120 },
  { id: 'machinery_plant', category: 'industry', sizeClass: 'large', baseDays: 126, monthlyUpkeep: 46, nameTR: 'Makine Fabrikası (Çelik → Makine)', nameEN: 'Machinery Plant', costTreasury: 5400, maxLevel: 3, descTR: 'Sanayi/Demir/Şehir: Ağır makine üretir (+155 Bütçe)', descEN: 'Processes Steel into Machinery', prereqDescTR: 'Sanayi, Demir, Metropol veya Başkent', monthlyRevenue: 155 },
  { id: 'tank_plant', category: 'industry', sizeClass: 'large', baseDays: 140, monthlyUpkeep: 55, nameTR: 'Tank & Zırhlı Araç Fabrikası', nameEN: 'Tank & Armor Plant', costTreasury: 6800, maxLevel: 3, descTR: 'Zırhlı araç donanımı üretir, ordu basım maliyeti düşer', descEN: 'Produces armor hardware', prereqDescTR: 'Sanayi, Demir, Metropol veya Başkent', monthlyRevenue: 175 },
  { id: 'chip_fab', category: 'industry', sizeClass: 'mega', baseDays: 230, monthlyUpkeep: 70, nameTR: 'Çip & Yarı İletken Tesisi', nameEN: 'Semiconductor Fab', costTreasury: 8200, maxLevel: 3, descTR: 'Mikroçip üretir (+230 Bütçe, +10 Ar-Ge)', descEN: 'Produces Microchips & +10 Science/mo', prereqDescTR: 'Sanayi, Lityum/Uranyum veya Başkent', monthlyRevenue: 230, researchPerMonth: 10 },
  { id: 'textile_factory', category: 'industry', sizeClass: 'medium', baseDays: 46, monthlyUpkeep: 20, nameTR: 'Tekstil & Hafif Sanayi Tesisi', nameEN: 'Textile & Light Industry', costTreasury: 2400, maxLevel: 3, descTR: 'Hızlı istihdam, +90 Bütçe ve +2 sadakat', descEN: 'Fast jobs, +90 Budget & +2 Loyalty', monthlyRevenue: 90, loyaltyBonus: 2 },
  { id: 'chemical_plant', category: 'industry', sizeClass: 'large', baseDays: 118, monthlyUpkeep: 42, nameTR: 'Kimya & Gübre Fabrikası', nameEN: 'Chemical & Fertilizer Plant', costTreasury: 4700, maxLevel: 3, descTR: 'Aylık +130 Bütçe ve +16 Tarımsal Gıda katkısı', descEN: '+130 Budget & +16 Agro-Food/mo', monthlyRevenue: 130, monthlyResource: { type: 'food', amount: 16 } },
  { id: 'cement_plant', category: 'industry', sizeClass: 'medium', baseDays: 55, monthlyUpkeep: 22, nameTR: 'Çimento & İnşaat Sanayi', nameEN: 'Cement & Building Materials', costTreasury: 2900, maxLevel: 3, descTR: '+85 Bütçe ve bölgedeki yeni inşaat süresini hızlandırır', descEN: '+85 Budget & speeds regional construction', monthlyRevenue: 85, logisticsBonusPct: 8 },
  { id: 'arms_factory', category: 'industry', sizeClass: 'large', baseDays: 132, monthlyUpkeep: 50, nameTR: 'Silah & Mühimmat Fabrikası', nameEN: 'Arms & Munitions Factory', costTreasury: 5800, maxLevel: 3, descTR: 'Silah envanterini besler, +145 Bütçe & askeri hazırlık', descEN: '+Arms Production & +145 Budget/mo', monthlyRevenue: 145, manpowerBonusPct: 6 },
  { id: 'artisan_workshop', category: 'industry', sizeClass: 'small', baseDays: 16, monthlyUpkeep: 8, nameTR: 'Zanaat & Hafif İmalat Atölyesi', nameEN: 'Artisan & Light Workshop', costTreasury: 1450, maxLevel: 3, descTR: 'Küçük ölçekli hızlı üretim (+48 Bütçe, +1 Sadakat)', descEN: 'Fast small-scale workshop (+48 Budget & +1 Loyalty)', monthlyRevenue: 48, loyaltyBonus: 1 },
  { id: 'timber_mill', category: 'industry', sizeClass: 'small', baseDays: 15, monthlyUpkeep: 8, nameTR: 'Kereste & Marangozhane Atölyesi', nameEN: 'Timber & Carpentry Mill', costTreasury: 1400, maxLevel: 3, descTR: 'İnşaat ve lojistiğe destek (+44 Bütçe, +%4 lojistik)', descEN: 'Supports local building (+44 Budget & +4% Logistics)', monthlyRevenue: 44, logisticsBonusPct: 4 },

  // ── 5. ASKERİ (7) ────────────────────────────────────────────────────────────
  { id: 'fortress', category: 'military', sizeClass: 'medium', baseDays: 58, monthlyUpkeep: 24, nameTR: 'Savunma Hattı & Siper', nameEN: 'Fortress Line', costTreasury: 2800, maxLevel: 3, descTR: 'Seviye başı +%22 il savunma bonusu', descEN: '+22% Province Defense per level', defenseBonusPct: 22 },
  { id: 'port', category: 'military', sizeClass: 'large', baseDays: 120, monthlyUpkeep: 42, nameTR: 'Askeri Liman & Tersane', nameEN: 'Naval Shipyard', costTreasury: 4200, maxLevel: 3, descTR: 'Kıyı, Boğaz veya Büyük Göl: Donanma basımı & ikmal', descEN: 'Enables Naval Construction & Supply', prereqDescTR: 'Kıyı, boğaz veya büyük göl', monthlyRevenue: 85 },
  { id: 'airbase', category: 'military', sizeClass: 'large', baseDays: 126, monthlyUpkeep: 48, nameTR: 'Hava Üssü & SİHA Hangarı', nameEN: 'Airbase & Drone Hangar', costTreasury: 4800, maxLevel: 3, descTR: 'Hava filosu & SİHA saldırı menzili açar', descEN: 'Enables Air Wing & Drone Strikes' },
  { id: 'barracks', category: 'military', sizeClass: 'medium', baseDays: 50, monthlyUpkeep: 26, nameTR: 'Kışla & Askeri Eğitim Kampı', nameEN: 'Military Barracks & Academy', costTreasury: 2600, maxLevel: 3, descTR: 'İnsan gücü (%12) ve yeni birlik eğitimi kalitesini artırır', descEN: '+12% Manpower pool & unit training', manpowerBonusPct: 12 },
  { id: 'radar_station', category: 'military', sizeClass: 'medium', baseDays: 72, monthlyUpkeep: 30, nameTR: 'Erken Uyarı Radar İstasyonu', nameEN: 'Early Warning Radar Station', costTreasury: 3900, maxLevel: 3, descTR: 'Hava/füze erken uyarı, +%10 savunma & +6 İstihbarat', descEN: '+Air/Missile Warning, +10% Defense & +6 Intel', prereqDescTR: '1935+ Radar dönemi', defenseBonusPct: 10, intelBonus: 6 },
  { id: 'missile_battery', category: 'military', sizeClass: 'large', baseDays: 145, monthlyUpkeep: 55, nameTR: 'Füze & Hava Savunma Bataryası', nameEN: 'Missile & Air Defense Battery', costTreasury: 6400, maxLevel: 3, descTR: 'Düşman hava/bombardıman hasarını keser, +%18 savunma', descEN: 'Intercepts airstrikes, +18% Defense', prereqDescTR: '1945+ Füze teknolojisi', defenseBonusPct: 18 },
  { id: 'ammo_depot', category: 'military', sizeClass: 'small', baseDays: 26, monthlyUpkeep: 18, nameTR: 'Mühimmat & Cephane Deposu', nameEN: 'Munitions & Supply Depot', costTreasury: 2100, maxLevel: 3, descTR: 'İkmal dayanımı +%10 ve yerel ordu ikmal hızını artırır', descEN: '+10% Local Army Supply Endurance', defenseBonusPct: 6, logisticsBonusPct: 6 },
  { id: 'outpost_tower', category: 'military', sizeClass: 'small', baseDays: 16, monthlyUpkeep: 10, nameTR: 'İleri Karakol & Gözetleme Kulesi', nameEN: 'Outpost & Watchtower', costTreasury: 1500, maxLevel: 3, descTR: 'Hızlı savunma noktası (+%8 savunma, +2 istihbarat)', descEN: 'Fast garrison post (+8% Defense & +2 Intel)', defenseBonusPct: 8, intelBonus: 2 },

  // ── 6. ALTYAPI & ULAŞIM (7) ──────────────────────────────────────────────────
  { id: 'railway', category: 'infrastructure', sizeClass: 'medium', baseDays: 64, monthlyUpkeep: 20, nameTR: 'Demiryolu Ağı', nameEN: 'Railway Line', costTreasury: 2900, maxLevel: 3, descTR: 'Sanayi lojistiği +%15, ordu intikali +%12 hızlanır', descEN: '+15% Industrial Logistics, +12% Army Speed', monthlyRevenue: 65, logisticsBonusPct: 15 },
  { id: 'highway', category: 'infrastructure', sizeClass: 'small', baseDays: 28, monthlyUpkeep: 14, nameTR: 'Modern Karayolu & Otoyol', nameEN: 'National Highway', costTreasury: 2200, maxLevel: 3, descTR: 'Bölgesel kalkınma (+%10 lojistik) ve hızlı inşaat', descEN: '+10% Regional Logistics & Commerce', monthlyRevenue: 50, logisticsBonusPct: 10 },
  { id: 'airport', category: 'infrastructure', sizeClass: 'large', baseDays: 120, monthlyUpkeep: 36, nameTR: 'Sivil & Kargo Havalimanı', nameEN: 'Cargo Airport', costTreasury: 4400, maxLevel: 3, descTR: 'Yüksek katma değerli ticaret ve hava ikmal/yardım hattı', descEN: '+115 Revenue, Air Freight & Aid Hub', monthlyRevenue: 115, logisticsBonusPct: 14, tradeBonusPct: 6 },
  { id: 'trade_port', category: 'infrastructure', sizeClass: 'large', baseDays: 130, monthlyUpkeep: 38, nameTR: 'Ticaret Limanı & Konteyner Terminali', nameEN: 'Commercial Trade Port', costTreasury: 4500, maxLevel: 3, descTR: 'Kıyı/Boğaz/Göl: Küresel ihracat kapasitesi & gümrük', descEN: 'Global Export Terminal & +145 Revenue/mo', prereqDescTR: 'Kıyı, boğaz veya büyük göl', monthlyRevenue: 145, logisticsBonusPct: 15, tradeBonusPct: 10 },
  { id: 'logistics_hub', category: 'infrastructure', sizeClass: 'medium', baseDays: 60, monthlyUpkeep: 24, nameTR: 'Bölgesel Lojistik Merkezi', nameEN: 'Regional Logistics Hub', costTreasury: 3200, maxLevel: 3, descTR: 'İlde yeni binaların yapımını hızlandırır, +%18 lojistik', descEN: '+18% Logistics & +1 Queue Slot Bonus', monthlyRevenue: 70, logisticsBonusPct: 18 },
  { id: 'bridge_tunnel', category: 'infrastructure', sizeClass: 'large', baseDays: 148, monthlyUpkeep: 28, nameTR: 'Stratejik Köprü & Tünel', nameEN: 'Strategic Bridge & Tunnel', costTreasury: 4600, maxLevel: 2, descTR: 'Nehir/boğaz/dağ geçişini açar, +%12 lojistik ve +95 gelir', descEN: '+12% Corridor Speed & +95 Toll Revenue/mo', monthlyRevenue: 95, logisticsBonusPct: 12 },
  { id: 'telecom_tower', category: 'infrastructure', sizeClass: 'small', baseDays: 20, monthlyUpkeep: 14, nameTR: 'Telekom & Fiber Altyapı', nameEN: 'Telecom & Fiber Network', costTreasury: 2300, maxLevel: 3, descTR: '+6 Bilim, +5 İstihbarat ve modern ticaret hızı', descEN: '+6 Science, +5 Intel & Fiber Speed', monthlyRevenue: 65, researchPerMonth: 6, intelBonus: 5, logisticsBonusPct: 6 },

  // ── 7. EKONOMİ & FİNANS (4) ──────────────────────────────────────────────────
  { id: 'bank', category: 'finance', sizeClass: 'medium', baseDays: 64, monthlyUpkeep: 24, nameTR: 'Ulusal Banka Şubesi', nameEN: 'National Bank', costTreasury: 3600, maxLevel: 3, descTR: 'Aylık +165 Vergi & Faiz Geliri', descEN: '+165 Monthly Tax/Bank Revenue', monthlyRevenue: 165 },
  { id: 'customs_gate', category: 'finance', sizeClass: 'small', baseDays: 25, monthlyUpkeep: 16, nameTR: 'Sınır Gümrük Kapısı', nameEN: 'Border Customs Gate', costTreasury: 2500, maxLevel: 3, descTR: 'Sınır/Liman ticareti vergisi (+120 Bütçe, +%8 ticaret)', descEN: '+120 Customs Revenue & +8% Trade', monthlyRevenue: 120, tradeBonusPct: 8 },
  { id: 'stock_exchange', category: 'finance', sizeClass: 'mega', baseDays: 210, monthlyUpkeep: 55, nameTR: 'Borsa & Finans Merkezi', nameEN: 'Stock Exchange & Financial Hub', costTreasury: 8800, maxLevel: 2, descTR: 'Başkent/Metropol: +320 Bütçe, kredi notu & sermaye girişi', descEN: '+320 Budget/mo, Credit Rating & Capital Flow', prereqDescTR: 'Başkent veya Metropol', monthlyRevenue: 320, tradeBonusPct: 12 },
  { id: 'free_trade_zone', category: 'finance', sizeClass: 'large', baseDays: 112, monthlyUpkeep: 30, nameTR: 'Serbest Ticaret Bölgesi', nameEN: 'Free Trade Zone', costTreasury: 5200, maxLevel: 3, descTR: 'İhracat +190 Bütçe ve +%14 dış ticaret geliri', descEN: '+190 Budget & +14% Export Throughput', monthlyRevenue: 190, tradeBonusPct: 14 },
  { id: 'market_bazaar', category: 'finance', sizeClass: 'small', baseDays: 18, monthlyUpkeep: 8, nameTR: 'Kapalı Çarşı & Ticaret Hanı', nameEN: 'Regional Market Bazaar', costTreasury: 1750, maxLevel: 3, descTR: 'İç pazar hareketliliği (+65 Bütçe, +%4 ticaret)', descEN: 'Boosts local commerce (+65 Budget & +4% Trade)', monthlyRevenue: 65, tradeBonusPct: 4 },

  // ── 8. BİLİM & TEKNOLOJİ (7) ─────────────────────────────────────────────────
  { id: 'science_center', category: 'science', sizeClass: 'medium', baseDays: 68, monthlyUpkeep: 34, nameTR: 'Bilim ve Teknoloji Merkezi', nameEN: 'Science Center', costTreasury: 4000, maxLevel: 3, descTR: 'Aylık +14 Araştırma Puanı üretir', descEN: '+14 Research Points/mo', researchPerMonth: 14 },
  { id: 'university', category: 'science', sizeClass: 'medium', baseDays: 72, monthlyUpkeep: 32, nameTR: 'Devlet Üniversitesi', nameEN: 'National University', costTreasury: 3800, maxLevel: 3, descTR: '+12 Araştırma Puanı, +4 Sadakat ve nitelikli kadro', descEN: '+12 Research/mo & +4 Civic Loyalty', researchPerMonth: 12, loyaltyBonus: 4 },
  { id: 'research_lab', category: 'science', sizeClass: 'large', baseDays: 124, monthlyUpkeep: 46, nameTR: 'İleri Ar-Ge Laboratuvarı', nameEN: 'Advanced R&D Lab', costTreasury: 5600, maxLevel: 3, descTR: 'Aylık +20 Araştırma Puanı & prototip başarı desteği', descEN: '+20 Research Points/mo & Prototype Boost', researchPerMonth: 20 },
  { id: 'space_center', category: 'science', sizeClass: 'mega', baseDays: 280, monthlyUpkeep: 85, nameTR: 'Uzay & Uydu Fırlatma Merkezi', nameEN: 'Space & Satellite Center', costTreasury: 11000, maxLevel: 2, descTR: 'Mega tesis: +30 Ar-Ge, küresel uydu istihbaratı & prestij', descEN: '+30 Research/mo & Orbital Intel Vision', prereqDescTR: '1957+ Uzay Çağı & Başkent/Kıyı/Çöl', researchPerMonth: 30, intelBonus: 18 },
  { id: 'supercomputer', category: 'science', sizeClass: 'large', baseDays: 144, monthlyUpkeep: 60, nameTR: 'Süper Bilgisayar Merkezi', nameEN: 'Supercomputing Center', costTreasury: 7200, maxLevel: 2, descTR: 'Aylık +24 Ar-Ge & +12 Siber/İstihbarat kapasitesi', descEN: '+24 Research/mo & +12 Cyber/Intel', prereqDescTR: '1970+ Bilgisayar Çağı', researchPerMonth: 24, intelBonus: 12 },
  { id: 'tech_academy', category: 'science', sizeClass: 'small', baseDays: 19, monthlyUpkeep: 14, nameTR: 'Meslek & Teknik Yüksekokul', nameEN: 'Technical Academy', costTreasury: 1650, maxLevel: 3, descTR: 'Hızlı eğitim (+6 Ar-Ge/ay, +2 Sadakat)', descEN: 'Fast technical training (+6 Research/mo & +2 Loyalty)', researchPerMonth: 6, loyaltyBonus: 2 },
  { id: 'weather_observatory', category: 'science', sizeClass: 'small', baseDays: 17, monthlyUpkeep: 12, nameTR: 'Rasathane & Meteoroloji İstasyonu', nameEN: 'Weather Observatory', costTreasury: 1500, maxLevel: 3, descTR: 'Afet/iklim gözlemi (+5 Ar-Ge/ay, +3 İstihbarat)', descEN: 'Climate & recon telemetry (+5 Research/mo & +3 Intel)', researchPerMonth: 5, intelBonus: 3 },

  // ── 9. İSTİHBARAT & GÜVENLİK (5) ─────────────────────────────────────────────
  { id: 'dictatorship_hq', category: 'intel_security', sizeClass: 'large', baseDays: 108, monthlyUpkeep: 42, nameTR: 'Rejim Muhafız Karargahı', nameEN: 'Regime Security HQ', costTreasury: 4500, maxLevel: 3, descTR: 'Sadece Otoriter Rejimde: İsyan & darbe baskılama', descEN: 'Authoritarian only: Unrest suppression', prereqDescTR: 'Otoriter yönetim biçimi', loyaltyBonus: 6, unrestSuppression: 6, dictatorOnly: true },
  { id: 'intel_agency', category: 'intel_security', sizeClass: 'large', baseDays: 122, monthlyUpkeep: 46, nameTR: 'Ulusal İstihbarat Karargahı', nameEN: 'National Intelligence HQ', costTreasury: 5200, maxLevel: 3, descTR: 'Dış istihbarat (+14), Bilgi Sisi açılımı & karşı-casusluk', descEN: '+14 Intel Power & Fog Penetration', prereqDescTR: 'Başkent veya Metropol', intelBonus: 14, unrestSuppression: 2 },
  { id: 'cyber_command', category: 'intel_security', sizeClass: 'large', baseDays: 134, monthlyUpkeep: 52, nameTR: 'Siber Savunma & Operasyon Merkezi', nameEN: 'Cyber Defense Command', costTreasury: 6000, maxLevel: 3, descTR: '+15 Siber Savunma, teknoloji sızıntı engeli & +10 İstihbarat', descEN: '+15 Cyber Defense & +10 Intel', prereqDescTR: '1990+ Siber Çağ', intelBonus: 10 },
  { id: 'border_watch', category: 'intel_security', sizeClass: 'small', baseDays: 20, monthlyUpkeep: 18, nameTR: 'Sınır Karakolu & Güvenlik Hattı', nameEN: 'Border Watch & Barrier', costTreasury: 1900, maxLevel: 3, descTR: 'Sınır güvenliği (+10% savunma), kaçakçılık & sızma engeli', descEN: '+10% Defense & Anti-Infiltration', defenseBonusPct: 10, unrestSuppression: 3, intelBonus: 3 },
  { id: 'rehab_prison', category: 'intel_security', sizeClass: 'medium', baseDays: 56, monthlyUpkeep: 26, nameTR: 'Islah & Yüksek Güvenlik Merkezi', nameEN: 'Correctional & Security Center', costTreasury: 2600, maxLevel: 3, descTR: 'İlde isyan/örgüt baskılama (-5 huzursuzluk/ay)', descEN: 'Suppresses local unrest & armed cells', unrestSuppression: 5 },
];

export function canConstructBuildingInProvince(
  prov: Province,
  bType: BuildingType,
  gov: GovernmentType,
  scenarioYear = 2026
): { ok: boolean; reason?: string } {
  const bDef = BUILDINGS.find((b) => b.id === bType);
  if (!bDef) return { ok: false, reason: 'Geçersiz bina türü.' };

  const maxLvl = bDef.maxLevel ?? MAX_BUILDING_LEVEL;
  const curLvl = prov.buildings?.[bType] || 0;
  if (curLvl >= maxLvl) {
    return { ok: false, reason: `Maksimum seviye (${maxLvl}/${maxLvl}) doldu.` };
  }

  if (bDef.dictatorOnly && !['military_dict', 'absolute_monarchy', 'one_party'].includes(gov)) {
    return { ok: false, reason: 'Sadece diktatörlük, mutlak monarşi veya tek parti rejiminde kurulabilir.' };
  }

  const hasWaterPortAccess = hasWaterPortCapability(prov);

  switch (bType) {
    case 'oil_refinery':
      if (prov.resource !== 'oil') return { ok: false, reason: 'Sadece Petrol kaynağı olan illere kurulabilir.' };
      break;
    case 'gold_mine':
      if (prov.resource !== 'gold' && prov.terrain !== 'mountain') {
        return { ok: false, reason: 'Sadece Altın rezervi veya Dağlık illerde açılabilir.' };
      }
      break;
    case 'silver_mine':
      if (!['silver', 'iron', 'lithium', 'uranium'].includes(prov.resource) && prov.terrain !== 'mountain') {
        return { ok: false, reason: 'Gümüş/Demir/Nadir maden rezervi veya Dağlık arazi gerektirir.' };
      }
      break;
    case 'coal_mine':
      if (!['coal', 'iron'].includes(prov.resource) && prov.terrain !== 'mountain') {
        return { ok: false, reason: 'Kömür/Demir kaynağı veya Dağlık arazi gerektirir.' };
      }
      break;
    case 'iron_mine':
      if (!['iron', 'coal', 'industry'].includes(prov.resource) && prov.terrain !== 'mountain') {
        return { ok: false, reason: 'Demir/Kömür/Sanayi kaynağı veya Dağlık arazi gerektirir.' };
      }
      break;
    case 'lithium_mine':
      if (!['lithium', 'uranium', 'silver'].includes(prov.resource) && prov.terrain !== 'desert' && prov.terrain !== 'mountain') {
        return { ok: false, reason: 'Lityum/Nadir maden kaynağı veya Çöl/Dağlık arazi gerektirir.' };
      }
      break;
    case 'nuclear_plant':
      if (!['uranium', 'industry'].includes(prov.resource) && !prov.isCapital && prov.terrain !== 'urban') {
        return { ok: false, reason: 'Uranyum, Sanayi, Metropol veya Başkent gerektirir.' };
      }
      if (scenarioYear < 1954) {
        return { ok: false, reason: 'Nükleer enerji santralleri 1954 öncesi dönemde açılamaz.' };
      }
      break;
    case 'chip_fab':
      if (!['industry', 'lithium', 'uranium'].includes(prov.resource) && !prov.isCapital) {
        return { ok: false, reason: 'Sanayi, Lityum/Uranyum ili veya Başkent gerektirir.' };
      }
      if (scenarioYear < 1965) {
        return { ok: false, reason: 'Yarı iletken tesisleri 1965 öncesi dönemde kurulamaz.' };
      }
      break;
    case 'steel_mill':
      if (!['iron', 'coal', 'industry'].includes(prov.resource) && !prov.isCapital) {
        return { ok: false, reason: 'Demir, Kömür, Sanayi ili veya Başkent gerektirir.' };
      }
      break;
    case 'machinery_plant':
    case 'tank_plant':
      if (!['iron', 'industry'].includes(prov.resource) && prov.terrain !== 'urban' && !prov.isCapital) {
        return { ok: false, reason: 'Sanayi, Demir, Metropol veya Başkent gerektirir.' };
      }
      break;
    case 'port':
    case 'trade_port':
    case 'fishery':
      if (!hasWaterPortAccess) {
        return { ok: false, reason: 'Sadece Kıyı, Boğaz veya Büyük Göl kıyısındaki illere inşa edilebilir.' };
      }
      break;
    case 'dam':
      if (prov.terrain === 'coastal' && !prov.riverRole && !prov.riverNearId) {
        return { ok: false, reason: 'Baraj ve HES sadece iç bölge, dağ veya nehir havzası illerine kurulabilir.' };
      }
      break;
    case 'stock_exchange':
    case 'intel_agency':
      if (!prov.isCapital && prov.terrain !== 'urban') {
        return { ok: false, reason: 'Sadece Başkent veya Metropol illerinde kurulabilir.' };
      }
      break;
    case 'radar_station':
      if (scenarioYear < 1935) {
        return { ok: false, reason: 'Erken uyarı radarları 1935 öncesi dönemde kurulamaz.' };
      }
      break;
    case 'missile_battery':
      if (scenarioYear < 1945) {
        return { ok: false, reason: 'Füze savunma bataryaları 1945 öncesi dönemde kurulamaz.' };
      }
      break;
    case 'space_center':
      if (scenarioYear < 1957) {
        return { ok: false, reason: 'Uzay merkezi 1957 Uzay Çağı öncesinde kurulamaz.' };
      }
      break;
    case 'supercomputer':
      if (scenarioYear < 1970) {
        return { ok: false, reason: 'Süper bilgisayar merkezleri 1970 öncesinde kurulamaz.' };
      }
      break;
    case 'cyber_command':
      if (scenarioYear < 1990) {
        return { ok: false, reason: 'Siber savunma merkezi 1990 dijital çağı öncesinde kurulamaz.' };
      }
      break;
    default:
      break;
  }

  return { ok: true };
}

export function getBuildingUpgradeCost(bDef: BuildingDef, currentLevel: number, inflation: number): number {
  const tierMult = currentLevel === 0 ? 1.0 : currentLevel === 1 ? 1.75 : 2.6;
  const inflMult = inflation > 40 ? 1 + (inflation - 40) * 0.005 : 1;
  return Math.round(bDef.costTreasury * tierMult * inflMult);
}
