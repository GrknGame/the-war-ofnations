import fs from 'fs';
import path from 'path';
import { geoNaturalEarth1 } from 'd3-geo';
import { Delaunay } from 'd3-delaunay';
import * as topojson from 'topojson-client';

function polygonArea(ring) {
  let area = 0;
  for (let i = 0, n = ring.length; i < n; i++) {
    const [x1, y1] = ring[i];
    const [x2, y2] = ring[(i + 1) % n];
    area += x1 * y2 - x2 * y1;
  }
  return area / 2;
}

function polygonCentroid(ring) {
  let cx = 0, cy = 0, a = 0;
  for (let i = 0, n = ring.length; i < n; i++) {
    const [x1, y1] = ring[i];
    const [x2, y2] = ring[(i + 1) % n];
    const f = x1 * y2 - x2 * y1;
    cx += (x1 + x2) * f;
    cy += (y1 + y2) * f;
    a += f;
  }
  a *= 3;
  if (Math.abs(a) < 1e-6) return ring[0] || [0, 0];
  return [cx / a, cy / a];
}

function polygonContains(ring, point) {
  const [px, py] = point;
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    const intersect = ((yi > py) !== (yj > py)) && (px < ((xj - xi) * (py - yi)) / ((yj - yi) || 1e-12) + xi);
    if (intersect) inside = !inside;
  }
  return inside;
}

const ROOT = process.cwd();
const worldAtlas = JSON.parse(fs.readFileSync(path.join(ROOT, 'node_modules/world-atlas/countries-50m.json'), 'utf8'));

// Complete 195 country metadata mapping Turkish rank name -> ISO2, ISO3, ISONum, English name, Capital, Region, Base USD Rate, Color
const COUNTRY_MAP = {
  "Hindistan": { iso2: "IN", iso3: "IND", isoNum: "356", nameEN: "India", capital: "New Delhi", region: "asia", usdRate: 84.5, civ: "hint", rel: "hinduism", gov: "republic" },
  "Çin": { iso2: "CN", iso3: "CHN", isoNum: "156", nameEN: "China", capital: "Beijing", region: "asia", usdRate: 7.25, civ: "china", rel: "chinese_trad", gov: "one_party" },
  "Amerika Birleşik Devletleri": { iso2: "US", iso3: "USA", isoNum: "840", nameEN: "United States", capital: "Washington D.C.", region: "west", usdRate: 1.0, civ: "rome", rel: "christianity", gov: "republic" },
  "Endonezya": { iso2: "ID", iso3: "IDN", isoNum: "360", nameEN: "Indonesia", capital: "Jakarta", region: "asia", usdRate: 15850, civ: "hint", rel: "islam", gov: "republic" },
  "Pakistan": { iso2: "PK", iso3: "PAK", isoNum: "586", nameEN: "Pakistan", capital: "Islamabad", region: "mena", usdRate: 278.5, civ: "mughal", rel: "islam", gov: "republic" },
  "Nijerya": { iso2: "NG", iso3: "NGA", isoNum: "566", nameEN: "Nigeria", capital: "Abuja", region: "africa", usdRate: 1620, civ: "ottoman", rel: "islam", gov: "republic" },
  "Brezilya": { iso2: "BR", iso3: "BRA", isoNum: "076", nameEN: "Brazil", capital: "Brasilia", region: "latam", usdRate: 5.8, civ: "rome", rel: "christianity", gov: "republic" },
  "Bangladeş": { iso2: "BD", iso3: "BGD", isoNum: "050", nameEN: "Bangladesh", capital: "Dhaka", region: "asia", usdRate: 119.5, civ: "mughal", rel: "islam", gov: "republic" },
  "Rusya": { iso2: "RU", iso3: "RUS", isoNum: "643", nameEN: "Russia", capital: "Moscow", region: "west", usdRate: 98.5, civ: "golden_horde", rel: "christianity", gov: "one_party" },
  "Etiyopya": { iso2: "ET", iso3: "ETH", isoNum: "231", nameEN: "Ethiopia", capital: "Addis Ababa", region: "africa", usdRate: 122, civ: "ottoman", rel: "christianity", gov: "republic" },
  "Meksika": { iso2: "MX", iso3: "MEX", isoNum: "484", nameEN: "Mexico", capital: "Mexico City", region: "latam", usdRate: 20.1, civ: "aztec", rel: "christianity", gov: "republic" },
  "Japonya": { iso2: "JP", iso3: "JPN", isoNum: "392", nameEN: "Japan", capital: "Tokyo", region: "asia", usdRate: 152.4, civ: "china", rel: "shinto", gov: "monarchy" },
  "Mısır": { iso2: "EG", iso3: "EGY", isoNum: "818", nameEN: "Egypt", capital: "Cairo", region: "mena", usdRate: 49.5, civ: "ottoman", rel: "islam", gov: "military_dict" },
  "Filipinler": { iso2: "PH", iso3: "PHL", isoNum: "608", nameEN: "Philippines", capital: "Manila", region: "asia", usdRate: 58.2, civ: "china", rel: "christianity", gov: "republic" },
  "Kongo DC": { iso2: "CD", iso3: "COD", isoNum: "180", nameEN: "DR Congo", capital: "Kinshasa", region: "africa", usdRate: 2850, civ: "rome", rel: "christianity", gov: "republic" },
  "Vietnam": { iso2: "VN", iso3: "VNM", isoNum: "704", nameEN: "Vietnam", capital: "Hanoi", region: "asia", usdRate: 25300, civ: "china", rel: "buddhism", gov: "one_party" },
  "İran": { iso2: "IR", iso3: "IRN", isoNum: "364", nameEN: "Iran", capital: "Tehran", region: "mena", usdRate: 42000, civ: "great_seljuk", rel: "islam", gov: "one_party" },
  "Türkiye": { iso2: "TR", iso3: "TUR", isoNum: "792", nameEN: "Turkey", capital: "Ankara", region: "mena", usdRate: 34.5, civ: "ottoman", rel: "islam", gov: "republic" },
  "Almanya": { iso2: "DE", iso3: "DEU", isoNum: "276", nameEN: "Germany", capital: "Berlin", region: "west", usdRate: 0.92, civ: "rome", rel: "christianity", gov: "republic" },
  "Tanzanya": { iso2: "TZ", iso3: "TZA", isoNum: "834", nameEN: "Tanzania", capital: "Dodoma", region: "africa", usdRate: 2680, civ: "ottoman", rel: "christianity", gov: "republic" },
  "Tayland": { iso2: "TH", iso3: "THA", isoNum: "764", nameEN: "Thailand", capital: "Bangkok", region: "asia", usdRate: 34.2, civ: "hint", rel: "buddhism", gov: "monarchy" },
  "Birleşik Krallık": { iso2: "GB", iso3: "GBR", isoNum: "826", nameEN: "United Kingdom", capital: "London", region: "west", usdRate: 0.78, civ: "rome", rel: "christianity", gov: "monarchy" },
  "Fransa": { iso2: "FR", iso3: "FRA", isoNum: "250", nameEN: "France", capital: "Paris", region: "west", usdRate: 0.92, civ: "rome", rel: "christianity", gov: "republic" },
  "Güney Afrika": { iso2: "ZA", iso3: "ZAF", isoNum: "710", nameEN: "South Africa", capital: "Pretoria", region: "africa", usdRate: 18.1, civ: "rome", rel: "christianity", gov: "republic" },
  "İtalya": { iso2: "IT", iso3: "ITA", isoNum: "380", nameEN: "Italy", capital: "Rome", region: "west", usdRate: 0.92, civ: "rome", rel: "christianity", gov: "republic" },
  "Kenya": { iso2: "KE", iso3: "KEN", isoNum: "404", nameEN: "Kenya", capital: "Nairobi", region: "africa", usdRate: 129, civ: "rome", rel: "christianity", gov: "republic" },
  "Myanmar": { iso2: "MM", iso3: "MMR", isoNum: "104", nameEN: "Myanmar", capital: "Naypyidaw", region: "asia", usdRate: 2100, civ: "hint", rel: "buddhism", gov: "military_dict" },
  "Kolombiya": { iso2: "CO", iso3: "COL", isoNum: "170", nameEN: "Colombia", capital: "Bogota", region: "latam", usdRate: 4350, civ: "maya", rel: "christianity", gov: "republic" },
  "Sudan": { iso2: "SD", iso3: "SDN", isoNum: "729", nameEN: "Sudan", capital: "Khartoum", region: "mena", usdRate: 601, civ: "ottoman", rel: "islam", gov: "military_dict" },
  "Uganda": { iso2: "UG", iso3: "UGA", isoNum: "800", nameEN: "Uganda", capital: "Kampala", region: "africa", usdRate: 3680, civ: "rome", rel: "christianity", gov: "republic" },
  "Güney Kore": { iso2: "KR", iso3: "KOR", isoNum: "410", nameEN: "South Korea", capital: "Seoul", region: "asia", usdRate: 1390, civ: "china", rel: "buddhism", gov: "republic" },
  "Cezayir": { iso2: "DZ", iso3: "DZA", isoNum: "012", nameEN: "Algeria", capital: "Algiers", region: "mena", usdRate: 133.5, civ: "ottoman", rel: "islam", gov: "republic" },
  "Irak": { iso2: "IQ", iso3: "IRQ", isoNum: "368", nameEN: "Iraq", capital: "Baghdad", region: "mena", usdRate: 1310, civ: "babylon", rel: "islam", gov: "republic" },
  "İspanya": { iso2: "ES", iso3: "ESP", isoNum: "724", nameEN: "Spain", capital: "Madrid", region: "west", usdRate: 0.92, civ: "rome", rel: "christianity", gov: "monarchy" },
  "Arjantin": { iso2: "AR", iso3: "ARG", isoNum: "032", nameEN: "Argentina", capital: "Buenos Aires", region: "latam", usdRate: 995, civ: "rome", rel: "christianity", gov: "republic" },
  "Afganistan": { iso2: "AF", iso3: "AFG", isoNum: "004", nameEN: "Afghanistan", capital: "Kabul", region: "mena", usdRate: 68.5, civ: "ghaznavid", rel: "islam", gov: "one_party" },
  "Yemen": { iso2: "YE", iso3: "YEM", isoNum: "887", nameEN: "Yemen", capital: "Sanaa", region: "mena", usdRate: 250, civ: "ottoman", rel: "islam", gov: "military_dict" },
  "Kanada": { iso2: "CA", iso3: "CAN", isoNum: "124", nameEN: "Canada", capital: "Ottawa", region: "west", usdRate: 1.39, civ: "rome", rel: "christianity", gov: "monarchy" },
  "Angola": { iso2: "AO", iso3: "AGO", isoNum: "024", nameEN: "Angola", capital: "Luanda", region: "africa", usdRate: 912, civ: "rome", rel: "christianity", gov: "republic" },
  "Ukrayna": { iso2: "UA", iso3: "UKR", isoNum: "804", nameEN: "Ukraine", capital: "Kyiv", region: "west", usdRate: 41.3, civ: "khazar", rel: "christianity", gov: "republic" },
  "Fas": { iso2: "MA", iso3: "MAR", isoNum: "504", nameEN: "Morocco", capital: "Rabat", region: "mena", usdRate: 9.9, civ: "ottoman", rel: "islam", gov: "monarchy" },
  "Polonya": { iso2: "PL", iso3: "POL", isoNum: "616", nameEN: "Poland", capital: "Warsaw", region: "west", usdRate: 4.05, civ: "avar", rel: "christianity", gov: "republic" },
  "Özbekistan": { iso2: "UZ", iso3: "UZB", isoNum: "860", nameEN: "Uzbekistan", capital: "Tashkent", region: "mena", usdRate: 12800, civ: "timur", rel: "islam", gov: "one_party" },
  "Mozambik": { iso2: "MZ", iso3: "MOZ", isoNum: "508", nameEN: "Mozambique", capital: "Maputo", region: "africa", usdRate: 63.9, civ: "rome", rel: "christianity", gov: "republic" },
  "Malezya": { iso2: "MY", iso3: "MYS", isoNum: "458", nameEN: "Malaysia", capital: "Kuala Lumpur", region: "asia", usdRate: 4.42, civ: "hint", rel: "islam", gov: "monarchy" },
  "Gana": { iso2: "GH", iso3: "GHA", isoNum: "288", nameEN: "Ghana", capital: "Accra", region: "africa", usdRate: 16.1, civ: "rome", rel: "christianity", gov: "republic" },
  "Suudi Arabistan": { iso2: "SA", iso3: "SAU", isoNum: "682", nameEN: "Saudi Arabia", capital: "Riyadh", region: "mena", usdRate: 3.75, civ: "ottoman", rel: "islam", gov: "absolute_monarchy" },
  "Peru": { iso2: "PE", iso3: "PER", isoNum: "604", nameEN: "Peru", capital: "Lima", region: "latam", usdRate: 3.78, civ: "maya", rel: "christianity", gov: "republic" },
  "Madagaskar": { iso2: "MG", iso3: "MDG", isoNum: "450", nameEN: "Madagascar", capital: "Antananarivo", region: "africa", usdRate: 4650, civ: "rome", rel: "christianity", gov: "republic" },
  "Fildişi Sahili": { iso2: "CI", iso3: "CIV", isoNum: "384", nameEN: "Ivory Coast", capital: "Yamoussoukro", region: "africa", usdRate: 605, civ: "rome", rel: "islam", gov: "republic" },
  "Kamerun": { iso2: "CM", iso3: "CMR", isoNum: "120", nameEN: "Cameroon", capital: "Yaounde", region: "africa", usdRate: 605, civ: "rome", rel: "christianity", gov: "republic" },
  "Nepal": { iso2: "NP", iso3: "NPL", isoNum: "524", nameEN: "Nepal", capital: "Kathmandu", region: "asia", usdRate: 135.2, civ: "hint", rel: "hinduism", gov: "republic" },
  "Nijer": { iso2: "NE", iso3: "NER", isoNum: "562", nameEN: "Niger", capital: "Niamey", region: "africa", usdRate: 605, civ: "ottoman", rel: "islam", gov: "military_dict" },
  "Venezuela": { iso2: "VE", iso3: "VEN", isoNum: "862", nameEN: "Venezuela", capital: "Caracas", region: "latam", usdRate: 44.5, civ: "rome", rel: "christianity", gov: "one_party" },
  "Avustralya": { iso2: "AU", iso3: "AUS", isoNum: "036", nameEN: "Australia", capital: "Canberra", region: "west", usdRate: 1.53, civ: "rome", rel: "christianity", gov: "monarchy" },
  "Kuzey Kore": { iso2: "KP", iso3: "PRK", isoNum: "408", nameEN: "North Korea", capital: "Pyongyang", region: "asia", usdRate: 900, civ: "china", rel: "chinese_trad", gov: "one_party" },
  "Suriye": { iso2: "SY", iso3: "SYR", isoNum: "760", nameEN: "Syria", capital: "Damascus", region: "mena", usdRate: 13000, civ: "babylon", rel: "islam", gov: "one_party" },
  "Mali": { iso2: "ML", iso3: "MLI", isoNum: "466", nameEN: "Mali", capital: "Bamako", region: "africa", usdRate: 605, civ: "ottoman", rel: "islam", gov: "military_dict" },
  "Burkina Faso": { iso2: "BF", iso3: "BFA", isoNum: "854", nameEN: "Burkina Faso", capital: "Ouagadougou", region: "africa", usdRate: 605, civ: "ottoman", rel: "islam", gov: "military_dict" },
  "Sri Lanka": { iso2: "LK", iso3: "LKA", isoNum: "144", nameEN: "Sri Lanka", capital: "Colombo", region: "asia", usdRate: 293, civ: "hint", rel: "buddhism", gov: "republic" },
  "Malavi": { iso2: "MW", iso3: "MWI", isoNum: "454", nameEN: "Malawi", capital: "Lilongwe", region: "africa", usdRate: 1735, civ: "rome", rel: "christianity", gov: "republic" },
  "Zambiya": { iso2: "ZM", iso3: "ZMB", isoNum: "894", nameEN: "Zambia", capital: "Lusaka", region: "africa", usdRate: 27.1, civ: "rome", rel: "christianity", gov: "republic" },
  "Çad": { iso2: "TD", iso3: "TCD", isoNum: "148", nameEN: "Chad", capital: "N'Djamena", region: "africa", usdRate: 605, civ: "ottoman", rel: "islam", gov: "military_dict" },
  "Kazakistan": { iso2: "KZ", iso3: "KAZ", isoNum: "398", nameEN: "Kazakhstan", capital: "Astana", region: "asia", usdRate: 492, civ: "karahanid", rel: "islam", gov: "republic" },
  "Somali": { iso2: "SO", iso3: "SOM", isoNum: "706", nameEN: "Somalia", capital: "Mogadishu", region: "africa", usdRate: 571, civ: "ottoman", rel: "islam", gov: "republic" },
  "Şili": { iso2: "CL", iso3: "CHL", isoNum: "152", nameEN: "Chile", capital: "Santiago", region: "latam", usdRate: 970, civ: "rome", rel: "christianity", gov: "republic" },
  "Senegal": { iso2: "SN", iso3: "SEN", isoNum: "686", nameEN: "Senegal", capital: "Dakar", region: "africa", usdRate: 605, civ: "ottoman", rel: "islam", gov: "republic" },
  "Guatemala": { iso2: "GT", iso3: "GTM", isoNum: "320", nameEN: "Guatemala", capital: "Guatemala City", region: "latam", usdRate: 7.72, civ: "maya", rel: "christianity", gov: "republic" },
  "Romanya": { iso2: "RO", iso3: "ROU", isoNum: "642", nameEN: "Romania", capital: "Bucharest", region: "west", usdRate: 4.58, civ: "rome", rel: "christianity", gov: "republic" },
  "Hollanda": { iso2: "NL", iso3: "NLD", isoNum: "528", nameEN: "Netherlands", capital: "Amsterdam", region: "west", usdRate: 0.92, civ: "rome", rel: "christianity", gov: "monarchy" },
  "Ekvador": { iso2: "EC", iso3: "ECU", isoNum: "218", nameEN: "Ecuador", capital: "Quito", region: "latam", usdRate: 1.0, civ: "maya", rel: "christianity", gov: "republic" },
  "Kamboçya": { iso2: "KH", iso3: "KHM", isoNum: "116", nameEN: "Cambodia", capital: "Phnom Penh", region: "asia", usdRate: 4065, civ: "hint", rel: "buddhism", gov: "monarchy" },
  "Zimbabve": { iso2: "ZW", iso3: "ZWE", isoNum: "716", nameEN: "Zimbabwe", capital: "Harare", region: "africa", usdRate: 25.4, civ: "rome", rel: "christianity", gov: "republic" },
  "Gine": { iso2: "GN", iso3: "GIN", isoNum: "324", nameEN: "Guinea", capital: "Conakry", region: "africa", usdRate: 8600, civ: "ottoman", rel: "islam", gov: "military_dict" },
  "Benin": { iso2: "BJ", iso3: "BEN", isoNum: "204", nameEN: "Benin", capital: "Porto-Novo", region: "africa", usdRate: 605, civ: "rome", rel: "ethnic", gov: "republic" },
  "Ruanda": { iso2: "RW", iso3: "RWA", isoNum: "646", nameEN: "Rwanda", capital: "Kigali", region: "africa", usdRate: 1365, civ: "rome", rel: "christianity", gov: "republic" },
  "Burundi": { iso2: "BI", iso3: "BDI", isoNum: "108", nameEN: "Burundi", capital: "Gitega", region: "africa", usdRate: 2910, civ: "rome", rel: "christianity", gov: "republic" },
  "Bolivya": { iso2: "BO", iso3: "BOL", isoNum: "068", nameEN: "Bolivia", capital: "Sucre", region: "latam", usdRate: 6.91, civ: "maya", rel: "christianity", gov: "republic" },
  "Güney Sudan": { iso2: "SS", iso3: "SSD", isoNum: "728", nameEN: "South Sudan", capital: "Juba", region: "africa", usdRate: 3200, civ: "rome", rel: "christianity", gov: "republic" },
  "Tunus": { iso2: "TN", iso3: "TUN", isoNum: "788", nameEN: "Tunisia", capital: "Tunis", region: "mena", usdRate: 3.12, civ: "ottoman", rel: "islam", gov: "republic" },
  "Haiti": { iso2: "HT", iso3: "HTI", isoNum: "332", nameEN: "Haiti", capital: "Port-au-Prince", region: "latam", usdRate: 131.5, civ: "rome", rel: "christianity", gov: "republic" },
  "Belçika": { iso2: "BE", iso3: "BEL", isoNum: "056", nameEN: "Belgium", capital: "Brussels", region: "west", usdRate: 0.92, civ: "rome", rel: "christianity", gov: "monarchy" },
  "Dominik Cumhuriyeti": { iso2: "DO", iso3: "DOM", isoNum: "214", nameEN: "Dominican Republic", capital: "Santo Domingo", region: "latam", usdRate: 60.2, civ: "rome", rel: "christianity", gov: "republic" },
  "Ürdün": { iso2: "JO", iso3: "JOR", isoNum: "400", nameEN: "Jordan", capital: "Amman", region: "mena", usdRate: 0.71, civ: "ottoman", rel: "islam", gov: "monarchy" },
  "Birleşik Arap Emirlikleri": { iso2: "AE", iso3: "ARE", isoNum: "784", nameEN: "UAE", capital: "Abu Dhabi", region: "mena", usdRate: 3.67, civ: "ottoman", rel: "islam", gov: "absolute_monarchy" },
  "Honduras": { iso2: "HN", iso3: "HND", isoNum: "340", nameEN: "Honduras", capital: "Tegucigalpa", region: "latam", usdRate: 25.1, civ: "maya", rel: "christianity", gov: "republic" },
  "Tacikistan": { iso2: "TJ", iso3: "TJK", isoNum: "762", nameEN: "Tajikistan", capital: "Dushanbe", region: "mena", usdRate: 10.65, civ: "khwarazm", rel: "islam", gov: "one_party" },
  "Papua Yeni Gine": { iso2: "PG", iso3: "PNG", isoNum: "598", nameEN: "Papua New Guinea", capital: "Port Moresby", region: "asia", usdRate: 3.95, civ: "hint", rel: "christianity", gov: "monarchy" },
  "Küba": { iso2: "CU", iso3: "CUB", isoNum: "192", nameEN: "Cuba", capital: "Havana", region: "latam", usdRate: 24.0, civ: "rome", rel: "christianity", gov: "one_party" },
  "İsveç": { iso2: "SE", iso3: "SWE", isoNum: "752", nameEN: "Sweden", capital: "Stockholm", region: "west", usdRate: 10.75, civ: "rome", rel: "christianity", gov: "monarchy" },
  "Çek Cumhuriyeti (Çekya)": { iso2: "CZ", iso3: "CZE", isoNum: "203", nameEN: "Czechia", capital: "Prague", region: "west", usdRate: 23.6, civ: "rome", rel: "christianity", gov: "republic" },
  "Azerbaycan": { iso2: "AZ", iso3: "AZE", isoNum: "031", nameEN: "Azerbaijan", capital: "Baku", region: "mena", usdRate: 1.7, civ: "anatolian_seljuk", rel: "islam", gov: "republic" },
  "Portekiz": { iso2: "PT", iso3: "PRT", isoNum: "620", nameEN: "Portugal", capital: "Lisbon", region: "west", usdRate: 0.92, civ: "rome", rel: "christianity", gov: "republic" },
  "Togo": { iso2: "TG", iso3: "TGO", isoNum: "768", nameEN: "Togo", capital: "Lome", region: "africa", usdRate: 605, civ: "rome", rel: "ethnic", gov: "republic" },
  "Yunanistan": { iso2: "GR", iso3: "GRC", isoNum: "300", nameEN: "Greece", capital: "Athens", region: "west", usdRate: 0.92, civ: "rome", rel: "christianity", gov: "republic" },
  "İsrail": { iso2: "IL", iso3: "ISR", isoNum: "376", nameEN: "Israel", capital: "Jerusalem", region: "mena", usdRate: 3.74, civ: "lydia", rel: "judaism", gov: "republic" },
  "Macaristan": { iso2: "HU", iso3: "HUN", isoNum: "348", nameEN: "Hungary", capital: "Budapest", region: "west", usdRate: 378, civ: "avar", rel: "christianity", gov: "republic" },
  "Avusturya": { iso2: "AT", iso3: "AUT", isoNum: "040", nameEN: "Austria", capital: "Vienna", region: "west", usdRate: 0.92, civ: "rome", rel: "christianity", gov: "republic" },
  "İsviçre": { iso2: "CH", iso3: "CHE", isoNum: "756", nameEN: "Switzerland", capital: "Bern", region: "west", usdRate: 0.88, civ: "rome", rel: "christianity", gov: "republic" },
  "Sierra Leone": { iso2: "SL", iso3: "SLE", isoNum: "694", nameEN: "Sierra Leone", capital: "Freetown", region: "africa", usdRate: 22.6, civ: "rome", rel: "islam", gov: "republic" },
  "Belarus": { iso2: "BY", iso3: "BLR", isoNum: "112", nameEN: "Belarus", capital: "Minsk", region: "west", usdRate: 3.28, civ: "golden_horde", rel: "christianity", gov: "one_party" },
  "Laos": { iso2: "LA", iso3: "LAO", isoNum: "418", nameEN: "Laos", capital: "Vientiane", region: "asia", usdRate: 21900, civ: "china", rel: "buddhism", gov: "one_party" },
  "Türkmenistan": { iso2: "TM", iso3: "TKM", isoNum: "795", nameEN: "Turkmenistan", capital: "Ashgabat", region: "mena", usdRate: 3.5, civ: "great_seljuk", rel: "islam", gov: "one_party" },
  "Libya": { iso2: "LY", iso3: "LBY", isoNum: "434", nameEN: "Libya", capital: "Tripoli", region: "mena", usdRate: 4.82, civ: "ottoman", rel: "islam", gov: "military_dict" },
  "Kırgızistan": { iso2: "KG", iso3: "KGZ", isoNum: "417", nameEN: "Kyrgyzstan", capital: "Bishkek", region: "asia", usdRate: 86.2, civ: "uyghur", rel: "islam", gov: "republic" },
  "Nikaragua": { iso2: "NI", iso3: "NIC", isoNum: "558", nameEN: "Nicaragua", capital: "Managua", region: "latam", usdRate: 36.8, civ: "maya", rel: "christianity", gov: "one_party" },
  "Paraguay": { iso2: "PY", iso3: "PRY", isoNum: "600", nameEN: "Paraguay", capital: "Asuncion", region: "latam", usdRate: 7780, civ: "rome", rel: "christianity", gov: "republic" },
  "Bulgaristan": { iso2: "BG", iso3: "BGR", isoNum: "100", nameEN: "Bulgaria", capital: "Sofia", region: "west", usdRate: 1.8, civ: "avar", rel: "christianity", gov: "republic" },
  "Sırbistan": { iso2: "RS", iso3: "SRB", isoNum: "688", nameEN: "Serbia", capital: "Belgrade", region: "west", usdRate: 108, civ: "rome", rel: "christianity", gov: "republic" },
  "Kongo": { iso2: "CG", iso3: "COG", isoNum: "178", nameEN: "Congo", capital: "Brazzaville", region: "africa", usdRate: 605, civ: "rome", rel: "christianity", gov: "republic" },
  "El Salvador": { iso2: "SV", iso3: "SLV", isoNum: "222", nameEN: "El Salvador", capital: "San Salvador", region: "latam", usdRate: 1.0, civ: "maya", rel: "christianity", gov: "republic" },
  "Danimarka": { iso2: "DK", iso3: "DNK", isoNum: "208", nameEN: "Denmark", capital: "Copenhagen", region: "west", usdRate: 6.86, civ: "rome", rel: "christianity", gov: "monarchy" },
  "Singapur": { iso2: "SG", iso3: "SGP", isoNum: "702", nameEN: "Singapore", capital: "Singapore", region: "asia", usdRate: 1.33, civ: "china", rel: "buddhism", gov: "republic" },
  "Lübnan": { iso2: "LB", iso3: "LBN", isoNum: "422", nameEN: "Lebanon", capital: "Beirut", region: "mena", usdRate: 89500, civ: "ottoman", rel: "islam", gov: "republic" },
  "Liberya": { iso2: "LR", iso3: "LBR", isoNum: "430", nameEN: "Liberia", capital: "Monrovia", region: "africa", usdRate: 192, civ: "rome", rel: "christianity", gov: "republic" },
  "Orta Afrika Cumhuriyeti": { iso2: "CF", iso3: "CAF", isoNum: "140", nameEN: "Central African Rep.", capital: "Bangui", region: "africa", usdRate: 605, civ: "rome", rel: "christianity", gov: "republic" },
  "Filistin Devleti": { iso2: "PS", iso3: "PSE", isoNum: "275", nameEN: "Palestine", capital: "Ramallah", region: "mena", usdRate: 3.74, civ: "ottoman", rel: "islam", gov: "republic" },
  "Umman": { iso2: "OM", iso3: "OMN", isoNum: "512", nameEN: "Oman", capital: "Muscat", region: "mena", usdRate: 0.38, civ: "ottoman", rel: "islam", gov: "absolute_monarchy" },
  "Norveç": { iso2: "NO", iso3: "NOR", isoNum: "578", nameEN: "Norway", capital: "Oslo", region: "west", usdRate: 10.95, civ: "rome", rel: "christianity", gov: "monarchy" },
  "Finlandiya": { iso2: "FI", iso3: "FIN", isoNum: "246", nameEN: "Finland", capital: "Helsinki", region: "west", usdRate: 0.92, civ: "rome", rel: "christianity", gov: "republic" },
  "Moritanya": { iso2: "MR", iso3: "MRT", isoNum: "478", nameEN: "Mauritania", capital: "Nouakchott", region: "africa", usdRate: 39.7, civ: "ottoman", rel: "islam", gov: "republic" },
  "Slovakya": { iso2: "SK", iso3: "SVK", isoNum: "703", nameEN: "Slovakia", capital: "Bratislava", region: "west", usdRate: 0.92, civ: "avar", rel: "christianity", gov: "republic" },
  "İrlanda": { iso2: "IE", iso3: "IRL", isoNum: "372", nameEN: "Ireland", capital: "Dublin", region: "west", usdRate: 0.92, civ: "rome", rel: "christianity", gov: "republic" },
  "Yeni Zelanda": { iso2: "NZ", iso3: "NZL", isoNum: "554", nameEN: "New Zealand", capital: "Wellington", region: "west", usdRate: 1.67, civ: "rome", rel: "christianity", gov: "monarchy" },
  "Kosta Rika": { iso2: "CR", iso3: "CRI", isoNum: "188", nameEN: "Costa Rica", capital: "San Jose", region: "latam", usdRate: 512, civ: "maya", rel: "christianity", gov: "republic" },
  "Kuveyt": { iso2: "KW", iso3: "KWT", isoNum: "414", nameEN: "Kuwait", capital: "Kuwait City", region: "mena", usdRate: 0.31, civ: "ottoman", rel: "islam", gov: "monarchy" },
  "Panama": { iso2: "PA", iso3: "PAN", isoNum: "591", nameEN: "Panama", capital: "Panama City", region: "latam", usdRate: 1.0, civ: "maya", rel: "christianity", gov: "republic" },
  "Hırvatistan": { iso2: "HR", iso3: "HRV", isoNum: "191", nameEN: "Croatia", capital: "Zagreb", region: "west", usdRate: 0.92, civ: "rome", rel: "christianity", gov: "republic" },
  "Gürcistan": { iso2: "GE", iso3: "GEO", isoNum: "268", nameEN: "Georgia", capital: "Tbilisi", region: "west", usdRate: 2.73, civ: "khazar", rel: "christianity", gov: "republic" },
  "Eritre": { iso2: "ER", iso3: "ERI", isoNum: "232", nameEN: "Eritrea", capital: "Asmara", region: "africa", usdRate: 15.0, civ: "ottoman", rel: "christianity", gov: "one_party" },
  "Moğolistan": { iso2: "MN", iso3: "MNG", isoNum: "496", nameEN: "Mongolia", capital: "Ulaanbaatar", region: "asia", usdRate: 3395, civ: "golden_horde", rel: "buddhism", gov: "republic" },
  "Uruguay": { iso2: "UY", iso3: "URY", isoNum: "858", nameEN: "Uruguay", capital: "Montevideo", region: "latam", usdRate: 41.8, civ: "rome", rel: "christianity", gov: "republic" },
  "Katar": { iso2: "QA", iso3: "QAT", isoNum: "634", nameEN: "Qatar", capital: "Doha", region: "mena", usdRate: 3.64, civ: "ottoman", rel: "islam", gov: "absolute_monarchy" },
  "Namibya": { iso2: "NA", iso3: "NAM", isoNum: "516", nameEN: "Namibia", capital: "Windhoek", region: "africa", usdRate: 18.1, civ: "rome", rel: "christianity", gov: "republic" },
  "Bosna Hersek": { iso2: "BA", iso3: "BIH", isoNum: "070", nameEN: "Bosnia and Herzegovina", capital: "Sarajevo", region: "west", usdRate: 1.8, civ: "ottoman", rel: "islam", gov: "republic" },
  "Moldova": { iso2: "MD", iso3: "MDA", isoNum: "498", nameEN: "Moldova", capital: "Chisinau", region: "west", usdRate: 17.9, civ: "ottoman", rel: "christianity", gov: "republic" },
  "Ermenistan": { iso2: "AM", iso3: "ARM", isoNum: "051", nameEN: "Armenia", capital: "Yerevan", region: "west", usdRate: 387, civ: "rome", rel: "christianity", gov: "republic" },
  "Gambiya": { iso2: "GM", iso3: "GMB", isoNum: "270", nameEN: "Gambia", capital: "Banjul", region: "africa", usdRate: 70.5, civ: "ottoman", rel: "islam", gov: "republic" },
  "Jamaika": { iso2: "JM", iso3: "JAM", isoNum: "388", nameEN: "Jamaica", capital: "Kingston", region: "latam", usdRate: 158, civ: "rome", rel: "christianity", gov: "monarchy" },
  "Litvanya": { iso2: "LT", iso3: "LTU", isoNum: "440", nameEN: "Lithuania", capital: "Vilnius", region: "west", usdRate: 0.92, civ: "rome", rel: "christianity", gov: "republic" },
  "Arnavutluk": { iso2: "AL", iso3: "ALB", isoNum: "008", nameEN: "Albania", capital: "Tirana", region: "west", usdRate: 91.5, civ: "ottoman", rel: "islam", gov: "republic" },
  "Gabon": { iso2: "GA", iso3: "GAB", isoNum: "266", nameEN: "Gabon", capital: "Libreville", region: "africa", usdRate: 605, civ: "rome", rel: "christianity", gov: "military_dict" },
  "Botsvana": { iso2: "BW", iso3: "BWA", isoNum: "072", nameEN: "Botswana", capital: "Gaborone", region: "africa", usdRate: 13.5, civ: "rome", rel: "christianity", gov: "republic" },
  "Lesoto": { iso2: "LS", iso3: "LSO", isoNum: "426", nameEN: "Lesotho", capital: "Maseru", region: "africa", usdRate: 18.1, civ: "rome", rel: "christianity", gov: "monarchy" },
  "Gine-Bissau": { iso2: "GW", iso3: "GNB", isoNum: "624", nameEN: "Guinea-Bissau", capital: "Bissau", region: "africa", usdRate: 605, civ: "ottoman", rel: "islam", gov: "republic" },
  "Slovenya": { iso2: "SI", iso3: "SVN", isoNum: "705", nameEN: "Slovenia", capital: "Ljubljana", region: "west", usdRate: 0.92, civ: "rome", rel: "christianity", gov: "republic" },
  "Ekvator Ginesi": { iso2: "GQ", iso3: "GNQ", isoNum: "226", nameEN: "Equatorial Guinea", capital: "Malabo", region: "africa", usdRate: 605, civ: "rome", rel: "christianity", gov: "one_party" },
  "Letonya": { iso2: "LV", iso3: "LVA", isoNum: "428", nameEN: "Latvia", capital: "Riga", region: "west", usdRate: 0.92, civ: "rome", rel: "christianity", gov: "republic" },
  "Kuzey Makedonya": { iso2: "MK", iso3: "MKD", isoNum: "807", nameEN: "North Macedonia", capital: "Skopje", region: "west", usdRate: 56.5, civ: "ottoman", rel: "christianity", gov: "republic" },
  "Bahreyn": { iso2: "BH", iso3: "BHR", isoNum: "048", nameEN: "Bahrain", capital: "Manama", region: "mena", usdRate: 0.376, civ: "ottoman", rel: "islam", gov: "monarchy" },
  "Trinidad ve Tobago": { iso2: "TT", iso3: "TTO", isoNum: "780", nameEN: "Trinidad and Tobago", capital: "Port of Spain", region: "latam", usdRate: 6.78, civ: "rome", rel: "christianity", gov: "republic" },
  "Timor-Leste": { iso2: "TL", iso3: "TLS", isoNum: "626", nameEN: "Timor-Leste", capital: "Dili", region: "asia", usdRate: 1.0, civ: "hint", rel: "christianity", gov: "republic" },
  "Kıbrıs": { iso2: "CY", iso3: "CYP", isoNum: "196", nameEN: "Cyprus", capital: "Nicosia", region: "west", usdRate: 0.92, civ: "rome", rel: "christianity", gov: "republic" },
  "Estonya": { iso2: "EE", iso3: "EST", isoNum: "233", nameEN: "Estonia", capital: "Tallinn", region: "west", usdRate: 0.92, civ: "rome", rel: "christianity", gov: "republic" },
  "Esvatini": { iso2: "SZ", iso3: "SWZ", isoNum: "748", nameEN: "Eswatini", capital: "Mbabane", region: "africa", usdRate: 18.1, civ: "rome", rel: "christianity", gov: "absolute_monarchy" },
  "Mauritius": { iso2: "MU", iso3: "MUS", isoNum: "480", nameEN: "Mauritius", capital: "Port Louis", region: "africa", usdRate: 46.2, civ: "hint", rel: "hinduism", gov: "republic" },
  "Cibuti": { iso2: "DJ", iso3: "DJI", isoNum: "262", nameEN: "Djibouti", capital: "Djibouti", region: "africa", usdRate: 177.7, civ: "ottoman", rel: "islam", gov: "republic" },
  "Fiji": { iso2: "FJ", iso3: "FJI", isoNum: "242", nameEN: "Fiji", capital: "Suva", region: "asia", usdRate: 2.26, civ: "hint", rel: "christianity", gov: "republic" },
  "Komorlar": { iso2: "KM", iso3: "COM", isoNum: "174", nameEN: "Comoros", capital: "Moroni", region: "africa", usdRate: 454, civ: "ottoman", rel: "islam", gov: "republic" },
  "Solomon Adaları": { iso2: "SB", iso3: "SLB", isoNum: "090", nameEN: "Solomon Islands", capital: "Honiara", region: "asia", usdRate: 8.4, civ: "hint", rel: "christianity", gov: "monarchy" },
  "Guyana": { iso2: "GY", iso3: "GUY", isoNum: "328", nameEN: "Guyana", capital: "Georgetown", region: "latam", usdRate: 209, civ: "rome", rel: "christianity", gov: "republic" },
  "Butan": { iso2: "BT", iso3: "BTN", isoNum: "064", nameEN: "Bhutan", capital: "Thimphu", region: "asia", usdRate: 84.5, civ: "hint", rel: "buddhism", gov: "monarchy" },
  "Lüksemburg": { iso2: "LU", iso3: "LUX", isoNum: "442", nameEN: "Luxembourg", capital: "Luxembourg", region: "west", usdRate: 0.92, civ: "rome", rel: "christianity", gov: "monarchy" },
  "Surinam": { iso2: "SR", iso3: "SUR", isoNum: "740", nameEN: "Suriname", capital: "Paramaribo", region: "latam", usdRate: 35.1, civ: "rome", rel: "christianity", gov: "republic" },
  "Karadağ": { iso2: "ME", iso3: "MNE", isoNum: "499", nameEN: "Montenegro", capital: "Podgorica", region: "west", usdRate: 0.92, civ: "rome", rel: "christianity", gov: "republic" },
  "Malta": { iso2: "MT", iso3: "MLT", isoNum: "470", nameEN: "Malta", capital: "Valletta", region: "west", usdRate: 0.92, civ: "rome", rel: "christianity", gov: "republic" },
  "Maldivler": { iso2: "MV", iso3: "MDV", isoNum: "462", nameEN: "Maldives", capital: "Male", region: "asia", usdRate: 15.4, civ: "ottoman", rel: "islam", gov: "republic" },
  "Cabo Verde": { iso2: "CV", iso3: "CPV", isoNum: "132", nameEN: "Cabo Verde", capital: "Praia", region: "africa", usdRate: 101.5, civ: "rome", rel: "christianity", gov: "republic" },
  "Brunei": { iso2: "BN", iso3: "BRN", isoNum: "096", nameEN: "Brunei", capital: "Bandar Seri Begawan", region: "asia", usdRate: 1.33, civ: "ottoman", rel: "islam", gov: "absolute_monarchy" },
  "Belize": { iso2: "BZ", iso3: "BLZ", isoNum: "084", nameEN: "Belize", capital: "Belmopan", region: "latam", usdRate: 2.0, civ: "maya", rel: "christianity", gov: "monarchy" },
  "Bahamalar": { iso2: "BS", iso3: "BHS", isoNum: "044", nameEN: "Bahamas", capital: "Nassau", region: "latam", usdRate: 1.0, civ: "rome", rel: "christianity", gov: "monarchy" },
  "İzlanda": { iso2: "IS", iso3: "ISL", isoNum: "352", nameEN: "Iceland", capital: "Reykjavik", region: "west", usdRate: 138, civ: "rome", rel: "christianity", gov: "republic" },
  "Vanuatu": { iso2: "VU", iso3: "VUT", isoNum: "548", nameEN: "Vanuatu", capital: "Port Vila", region: "asia", usdRate: 119, civ: "hint", rel: "christianity", gov: "republic" },
  "Barbados": { iso2: "BB", iso3: "BRB", isoNum: "052", nameEN: "Barbados", capital: "Bridgetown", region: "latam", usdRate: 2.0, civ: "rome", rel: "christianity", gov: "republic" },
  "Sao Tome ve Principe": { iso2: "ST", iso3: "STP", isoNum: "678", nameEN: "Sao Tome and Principe", capital: "Sao Tome", region: "africa", usdRate: 22.6, civ: "rome", rel: "christianity", gov: "republic" },
  "Samoa": { iso2: "WS", iso3: "WSM", isoNum: "882", nameEN: "Samoa", capital: "Apia", region: "asia", usdRate: 2.75, civ: "hint", rel: "christianity", gov: "republic" },
  "Saint Lucia": { iso2: "LC", iso3: "LCA", isoNum: "662", nameEN: "Saint Lucia", capital: "Castries", region: "latam", usdRate: 2.7, civ: "rome", rel: "christianity", gov: "monarchy" },
  "Kiribati": { iso2: "KI", iso3: "KIR", isoNum: "296", nameEN: "Kiribati", capital: "Tarawa", region: "asia", usdRate: 1.53, civ: "hint", rel: "christianity", gov: "republic" },
  "Seyşeller": { iso2: "SC", iso3: "SYC", isoNum: "690", nameEN: "Seychelles", capital: "Victoria", region: "africa", usdRate: 13.7, civ: "rome", rel: "christianity", gov: "republic" },
  "Grenada": { iso2: "GD", iso3: "GRD", isoNum: "308", nameEN: "Grenada", capital: "St. George's", region: "latam", usdRate: 2.7, civ: "rome", rel: "christianity", gov: "monarchy" },
  "Mikronezya": { iso2: "FM", iso3: "FSM", isoNum: "583", nameEN: "Micronesia", capital: "Palikir", region: "asia", usdRate: 1.0, civ: "hint", rel: "christianity", gov: "republic" },
  "Tonga": { iso2: "TO", iso3: "TON", isoNum: "776", nameEN: "Tonga", capital: "Nuku'alofa", region: "asia", usdRate: 2.35, civ: "hint", rel: "christianity", gov: "monarchy" },
  "St. Vincent ve Grenadinler": { iso2: "VC", iso3: "VCT", isoNum: "670", nameEN: "St. Vincent and Grenadines", capital: "Kingstown", region: "latam", usdRate: 2.7, civ: "rome", rel: "christianity", gov: "monarchy" },
  "Antigua ve Barbuda": { iso2: "AG", iso3: "ATG", isoNum: "028", nameEN: "Antigua and Barbuda", capital: "St. John's", region: "latam", usdRate: 2.7, civ: "rome", rel: "christianity", gov: "monarchy" },
  "Andorra": { iso2: "AD", iso3: "AND", isoNum: "020", nameEN: "Andorra", capital: "Andorra la Vella", region: "west", usdRate: 0.92, civ: "rome", rel: "christianity", gov: "monarchy" },
  "Dominika": { iso2: "DM", iso3: "DMA", isoNum: "212", nameEN: "Dominica", capital: "Roseau", region: "latam", usdRate: 2.7, civ: "rome", rel: "christianity", gov: "republic" },
  "Saint Kitts ve Nevis": { iso2: "KN", iso3: "KNA", isoNum: "659", nameEN: "Saint Kitts and Nevis", capital: "Basseterre", region: "latam", usdRate: 2.7, civ: "rome", rel: "christianity", gov: "monarchy" },
  "Lihtenştayn": { iso2: "LI", iso3: "LIE", isoNum: "438", nameEN: "Liechtenstein", capital: "Vaduz", region: "west", usdRate: 0.88, civ: "rome", rel: "christianity", gov: "monarchy" },
  "Monako": { iso2: "MC", iso3: "MCO", isoNum: "492", nameEN: "Monaco", capital: "Monaco", region: "west", usdRate: 0.92, civ: "rome", rel: "christianity", gov: "monarchy" },
  "Marshall Adaları": { iso2: "MH", iso3: "MHL", isoNum: "584", nameEN: "Marshall Islands", capital: "Majuro", region: "asia", usdRate: 1.0, civ: "hint", rel: "christianity", gov: "republic" },
  "San Marino": { iso2: "SM", iso3: "SMR", isoNum: "674", nameEN: "San Marino", capital: "San Marino", region: "west", usdRate: 0.92, civ: "rome", rel: "christianity", gov: "republic" },
  "Palau": { iso2: "PW", iso3: "PLW", isoNum: "585", nameEN: "Palau", capital: "Ngerulmud", region: "asia", usdRate: 1.0, civ: "hint", rel: "christianity", gov: "republic" },
  "Nauru": { iso2: "NR", iso3: "NRU", isoNum: "520", nameEN: "Nauru", capital: "Yaren", region: "asia", usdRate: 1.53, civ: "hint", rel: "christianity", gov: "republic" },
  "Tuvalu": { iso2: "TV", iso3: "TUV", isoNum: "798", nameEN: "Tuvalu", capital: "Funafuti", region: "asia", usdRate: 1.53, civ: "hint", rel: "christianity", gov: "monarchy" },
  "Vatikan": { iso2: "VA", iso3: "VAT", isoNum: "336", nameEN: "Vatican City", capital: "Vatican City", region: "west", usdRate: 0.92, civ: "rome", rel: "christianity", gov: "absolute_monarchy" }
};

// Microstate fallback coordinates [lon, lat] if too small or missing in 50m geometry
const FALLBACK_COORDS = {
  "VA": [12.45, 41.90], "MC": [7.42, 43.73], "SM": [12.46, 43.94], "LI": [9.52, 47.14],
  "MT": [14.51, 35.90], "SG": [103.82, 1.35], "BH": [50.55, 26.07], "MV": [73.51, 4.17],
  "BB": [-59.54, 13.19], "GD": [-61.68, 12.12], "VC": [-61.20, 13.25], "LC": [-60.98, 13.91],
  "DM": [-61.37, 15.41], "KN": [-62.78, 17.36], "AG": [-61.80, 17.06], "SC": [55.49, -4.68],
  "MU": [57.55, -20.35], "KM": [43.33, -11.65], "ST": [6.61, 0.19], "CV": [-23.61, 15.12],
  "NR": [166.93, -0.52], "TV": [179.19, -8.52], "PW": [134.58, 7.51], "MH": [171.18, 7.13],
  "FM": [158.16, 6.89], "KI": [-157.36, 1.87], "TO": [-175.20, -21.18], "WS": [-172.10, -13.76],
  "AD": [1.52, 42.51], "LU": [6.13, 49.81], "PS": [35.20, 31.95]
};

// Distinct cartographic colors palette (warm & cool muted Paradox-style geopolitical tints)
const PALETTE = [
  "#c2410c", "#0f766e", "#1d4ed8", "#b45309", "#15803d", "#7e22ce", "#be123c", "#0369a1",
  "#4d7c0f", "#a16207", "#0e7490", "#6d28d9", "#9f1239", "#047857", "#1e40af", "#9a3412",
  "#3f6212", "#854d0e", "#115e59", "#4338ca", "#881337", "#065f46", "#3730a3", "#7c2d12"
];

function hashColor(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = ((h << 5) - h) + str.charCodeAt(i);
  return PALETTE[Math.abs(h) % PALETTE.length];
}

// Parse countries list
const countriesLines = fs.readFileSync(path.join(ROOT, 'public/assets/aistudio/_lkeler_f546187a.txt'), 'utf8').split(/\r?\n/).filter(Boolean);
const currencyLines = fs.readFileSync(path.join(ROOT, 'public/assets/aistudio/_lkeler_ve_para_birimleri_e10ef12f.txt'), 'utf8').split(/\r?\n/).filter(Boolean);
const provinceLines = fs.readFileSync(path.join(ROOT, 'public/assets/aistudio/_l_ve_Eyaletler_256d4743.txt'), 'utf8').split(/\r?\n/).filter(Boolean);

const currencyByRank = {};
for (const line of currencyLines) {
  const parts = line.split('\t');
  if (parts.length >= 3) {
    const rank = parseInt(parts[0], 10);
    const curFull = parts[2].trim();
    const match = curFull.match(/\(([A-Z]{3})\)/);
    currencyByRank[rank] = {
      currencyName: curFull,
      currencyCode: match ? match[1] : 'USD'
    };
  }
}

// Parse provinces by ISO2
const rawProvincesByIso2 = {};
const startIdx = provinceLines.findIndex(l => l.startsWith('Ülkelerin')) + 1;
for (let i = startIdx; i < provinceLines.length; i++) {
  const parts = provinceLines[i].split('\t');
  if (parts.length < 3) continue;
  const code = parts[0].trim();
  const iso2 = code.split('.')[0];
  const name = parts[1].trim();
  const asciiName = parts[2].trim();
  if (!rawProvincesByIso2[iso2]) rawProvincesByIso2[iso2] = [];
  rawProvincesByIso2[iso2].push({ code, name, asciiName });
}

// Build countries array
const countries = [];
const countryByIsoNum = {};
const countryByIso3 = {};
const countryByIso2 = {};

for (const line of countriesLines) {
  const parts = line.split('\t');
  if (parts.length < 5) continue;
  const rank = parseInt(parts[0], 10);
  const nameTR = parts[1].trim();
  const pop = parseInt(parts[2].replace(/\./g, ''), 10) || 100000;
  const area = parseInt(parts[4].replace(/\./g, ''), 10) || 100;
  const meta = COUNTRY_MAP[nameTR];
  if (!meta) {
    console.warn("Missing meta for:", nameTR);
    continue;
  }
  const cur = currencyByRank[rank] || { currencyCode: 'USD', currencyName: 'ABD Doları (USD)' };
  let color = hashColor(meta.iso3);
  if (meta.iso3 === 'TUR') color = '#b91c1c';
  else if (meta.iso3 === 'USA') color = '#1d4ed8';
  else if (meta.iso3 === 'RUS') color = '#15803d';
  else if (meta.iso3 === 'CHN') color = '#d97706';
  else if (meta.iso3 === 'DEU') color = '#475569';
  else if (meta.iso3 === 'GBR') color = '#be123c';
  else if (meta.iso3 === 'FRA') color = '#2563eb';
  else if (meta.iso3 === 'IRN') color = '#047857';
  else if (meta.iso3 === 'IND') color = '#ea580c';

  const cObj = {
    rank,
    id: meta.iso3,
    iso2: meta.iso2,
    iso3: meta.iso3,
    isoNum: meta.isoNum,
    nameTR,
    nameEN: meta.nameEN,
    capital: meta.capital,
    population: pop,
    areaKm2: area,
    currencyCode: cur.currencyCode,
    currencyName: cur.currencyName,
    usdRate: meta.usdRate,
    region: meta.region,
    defaultCiv: meta.civ,
    defaultRel: meta.rel,
    defaultGov: meta.gov,
    civ: meta.civ,
    rel: meta.rel,
    gov: meta.gov,
    color
  };
  countries.push(cObj);
  countryByIsoNum[meta.isoNum] = cObj;
  countryByIso3[meta.iso3] = cObj;
  countryByIso2[meta.iso2] = cObj;
}

// Project World Atlas 50m countries to 2200 x 1100 Natural Earth
const WIDTH = 2200;
const HEIGHT = 1100;
const fc = topojson.feature(worldAtlas, worldAtlas.objects.countries);

// Exclude Antarctica ("010") for cleaner strategy map framing
const filteredFeatures = fc.features.filter(f => f.id !== '010');
const projection = geoNaturalEarth1().fitExtent([[30, 30], [WIDTH - 30, HEIGHT - 30]], {
  type: 'FeatureCollection',
  features: filteredFeatures
});

// Territory merge map (assign overseas/unlisted geometries in 50m to playable countries so map has no holes)
const EXTRA_ISONUM_ASSIGN = {
  "158": "CHN", // Taiwan -> China (or can be split, keeping 195 exact list!)
  "732": "MAR", // W. Sahara -> Morocco
  "304": "DNK", // Greenland -> Denmark
  "630": "USA", // Puerto Rico -> USA
  "238": "GBR", // Falklands -> UK
  "540": "FRA", // New Caledonia -> France
  "258": "FRA", // French Polynesia -> France
  "260": "FRA", // French Southern Lands
  "612": "GBR", "239": "GBR", "086": "GBR", "654": "GBR", "660": "GBR", "136": "GBR", "060": "GBR", "092": "GBR", "796": "GBR", "500": "GBR", "832": "GBR", "831": "GBR", "833": "GBR", "292": "GBR",
  "580": "USA", "850": "USA", "316": "USA", "016": "USA",
  "234": "DNK", "248": "FIN", "744": "NOR", "344": "CHN", "446": "CHN",
  "531": "NLD", "533": "NLD", "534": "NLD", "535": "NLD",
  "184": "NZL", "570": "NZL", "772": "NZL",
  "574": "AUS", "162": "AUS", "166": "AUS",
  "666": "FRA", "652": "FRA", "663": "FRA", "876": "FRA",
  "-99": "SRB" // Kosovo / Somaliland if -99
};

function projectRings(geometry) {
  const rings = [];
  const processRing = (ring) => {
    const pts = [];
    for (let i = 0; i < ring.length; i++) {
      const p = projection(ring[i]);
      if (!p || isNaN(p[0]) || isNaN(p[1])) continue;
      const x = Math.round(p[0] * 100) / 100;
      const y = Math.round(p[1] * 100) / 100;
      if (pts.length === 0 || Math.hypot(x - pts[pts.length - 1][0], y - pts[pts.length - 1][1]) >= 0.25) {
        pts.push([x, y]);
      }
    }
    if (pts.length >= 3) {
      // Check bounding box size to drop tiny degenerate specks unless it's a small island country
      rings.push(pts);
    }
  };

  if (geometry.type === 'Polygon') {
    if (geometry.coordinates[0]) processRing(geometry.coordinates[0]);
  } else if (geometry.type === 'MultiPolygon') {
    for (const poly of geometry.coordinates) {
      if (poly[0]) processRing(poly[0]);
    }
  }
  return rings;
}

// Aggregate rings per country ISO3
const ringsByIso3 = {};
const geomIndexByIso3 = {};

filteredFeatures.forEach((feat, idx) => {
  const rawId = String(feat.id || '').padStart(3, '0');
  let c = countryByIsoNum[rawId];
  if (!c) {
    const mappedIso3 = EXTRA_ISONUM_ASSIGN[rawId] || EXTRA_ISONUM_ASSIGN[feat.id];
    if (mappedIso3) c = countryByIso3[mappedIso3];
  }
  if (!c && feat.properties?.name === 'Kosovo') c = countryByIso3['SRB'];
  if (!c && feat.properties?.name === 'Somaliland') c = countryByIso3['SOM'];
  if (!c && feat.properties?.name === 'N. Cyprus') c = countryByIso3['CYP'];
  if (!c) return;

  const r = projectRings(feat.geometry);
  if (!ringsByIso3[c.iso3]) ringsByIso3[c.iso3] = [];
  ringsByIso3[c.iso3].push(...r);
  if (!geomIndexByIso3[c.iso3]) geomIndexByIso3[c.iso3] = [];
  geomIndexByIso3[c.iso3].push(idx);
});

// Compute topojson neighbors on filteredFeatures
const topoNeighbors = topojson.neighbors(
  worldAtlas.objects.countries.geometries.filter(g => g.id !== '010')
);

const countryBorders = {};
for (const c of countries) countryBorders[c.iso3] = new Set();

filteredFeatures.forEach((feat, idx) => {
  const rawId = String(feat.id || '').padStart(3, '0');
  let c1 = countryByIsoNum[rawId] || countryByIso3[EXTRA_ISONUM_ASSIGN[rawId] || ''];
  if (!c1) return;
  for (const nIdx of (topoNeighbors[idx] || [])) {
    const nFeat = filteredFeatures[nIdx];
    const nRawId = String(nFeat.id || '').padStart(3, '0');
    let c2 = countryByIsoNum[nRawId] || countryByIso3[EXTRA_ISONUM_ASSIGN[nRawId] || ''];
    if (c2 && c2.iso3 !== c1.iso3) {
      countryBorders[c1.iso3].add(c2.iso3);
      countryBorders[c2.iso3].add(c1.iso3);
    }
  }
});

// Deterministic PRNG for province seed placement
function mulberry32(a) {
  return function() {
    let t = a += 0x6D2B79F5;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function getBBox(rings) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const ring of rings) {
    for (const [x, y] of ring) {
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
  }
  return [minX, minY, maxX, maxY];
}

function samplePointsInRings(rings, count, seedNum) {
  const rng = mulberry32(seedNum);
  // Sort rings by absolute polygon area descending
  const sorted = rings
    .map(r => ({ ring: r, area: Math.abs(polygonArea(r)) }))
    .sort((a, b) => b.area - a.area);

  if (sorted.length === 0) {
    return Array.from({ length: count }, () => [1100, 550]);
  }
  const totalArea = sorted.reduce((s, x) => s + Math.max(0.001, x.area), 0);
  const points = [];

  // Allocate points proportionally, but ensure main ring gets bulk and at least 1 if count > 1
  for (let i = 0; i < count; i++) {
    // Pick ring weighted by area (mostly largest rings)
    let targetRing = sorted[0].ring;
    if (sorted.length > 1 && i > 0) {
      const rVal = rng() * totalArea;
      let acc = 0;
      for (const item of sorted) {
        acc += item.area;
        if (rVal <= acc) {
          targetRing = item.ring;
          break;
        }
      }
    }
    const [minX, minY, maxX, maxY] = getBBox([targetRing]);
    let found = null;
    for (let attempt = 0; attempt < 60; attempt++) {
      const px = minX + rng() * (maxX - minX);
      const py = minY + rng() * (maxY - minY);
      if (polygonContains(targetRing, [px, py])) {
        found = [Math.round(px * 10) / 10, Math.round(py * 10) / 10];
        break;
      }
    }
    if (!found) {
      const c = polygonCentroid(targetRing);
      if (c && !isNaN(c[0])) {
        found = [
          Math.round((c[0] + (rng() - 0.5) * Math.max(0.5, (maxX - minX) * 0.2)) * 10) / 10,
          Math.round((c[1] + (rng() - 0.5) * Math.max(0.5, (maxY - minY) * 0.2)) * 10) / 10
        ];
      } else {
        found = [(minX + maxX) / 2, (minY + maxY) / 2];
      }
    }
    points.push(found);
  }
  return points;
}

// Strategic resource profiles by country
const OIL_COUNTRIES = new Set(['SAU','RUS','USA','IRN','IRQ','ARE','KWT','VEN','CAN','NOR','NGA','KAZ','AZE','LBY','DZA','BRA','MEX','GBR','IDN','OMN','QAT','AGO','ECU']);
const GOLD_COUNTRIES = new Set(['CHN','AUS','RUS','USA','CAN','ZAF','PER','GHA','UZB','IDN','MEX','BRA','TUR','SDN','MLI','TZA']);
const URANIUM_COUNTRIES = new Set(['KAZ','CAN','AUS','NAM','NER','RUS','UZB','CHN','IND','USA','ZAF','UKR']);
const LITHIUM_COUNTRIES = new Set(['AUS','CHL','CHN','ARG','BRA','ZWE','PRT','CAN','USA','COD']);
const DAM_COUNTRIES = {
  'TUR': 'euphrates_tigris_up',
  'SYR': 'euphrates_tigris_mid',
  'IRQ': 'euphrates_tigris_down',
  'ETH': 'nile_up',
  'SDN': 'nile_mid',
  'EGY': 'nile_down',
  'DEU': 'danube_up',
  'AUT': 'danube_up',
  'HUN': 'danube_mid',
  'SRB': 'danube_mid',
  'ROU': 'danube_down'
};
const STRAIT_PROVINCES = {
  'TR.34': 'bosphorus',
  'TR.17': 'bosphorus',
  'ES.51': 'gibraltar',
  'MA.01': 'gibraltar',
  'EG.07': 'suez',
  'EG.15': 'suez',
  'PA.04': 'panama',
  'PA.08': 'panama'
};

// Load external geographic datasets for real-world province locations
const NE_ADMIN1_PATH = '/tmp/geodata/ne_admin1.geojson';
const STATES_JSON_PATH = '/tmp/geodata/states.json';

const stripAdminSuffix = (s) => (s || '')
  .replace(/\b(province|region|division|district|autonomous|regional state|state|governorate|department|prefecture|municipality|city of|republic of|federation of|oblast|krai|republic|islands|island|canton|county|oblasti|viloyat|wilayah|rayon|okrug)\b/gi, ' ');
const normGeoName = (s) => (s || '')
  .toLowerCase()
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .replace(/ı/g, 'i').replace(/ğ/g, 'g').replace(/ş/g, 's').replace(/ç/g, 'c').replace(/ö/g, 'o').replace(/ü/g, 'u')
  .replace(/[^a-z0-9]/g, '');
const normGeoStripped = (s) => normGeoName(stripAdminSuffix(s));

const MANUAL_PROVINCE_COORDS = {
  'BA.01': [17.85, 44.05],
  'CF.21': [16.40, 7.20],
  'ES.54': [-3.10, 39.40],
  'IL.WE': [35.25, 32.05],
  'KE.14': [35.52, 0.80],
  'MG.21': [46.95, -21.45],
  'MU.22': [59.62, -16.63],
  'MH.007': [166.49, 11.14],
  'MH.060': [170.12, 12.23],
  'MH.070': [165.38, 11.58],
  'MH.073': [168.93, 14.62],
  'MH.090': [162.33, 11.50],
  'MH.100': [170.00, 9.13],
  'MH.130': [169.53, 10.08],
  'MH.360': [167.45, 11.38],
  'MH.385': [169.62, 11.13],
};

function largestGeoRingPoint(geom) {
  if (!geom) return null;
  const polys = geom.type === 'Polygon'
    ? [geom.coordinates[0]]
    : geom.type === 'MultiPolygon'
      ? geom.coordinates.map(p => p[0])
      : [];
  if (!polys.length) return null;
  let best = polys[0];
  let bestA = -1;
  for (const r of polys) {
    const a = Math.abs(polygonArea(r));
    if (a > bestA) { bestA = a; best = r; }
  }
  const c = polygonCentroid(best);
  if (c && !isNaN(c[0]) && polygonContains(best, c)) return c;
  const [minX, minY, maxX, maxY] = getBBox([best]);
  const ym = (minY + maxY) / 2;
  for (let k = 1; k < 10; k++) {
    const xm = minX + (maxX - minX) * (k / 10);
    if (polygonContains(best, [xm, ym])) return [xm, ym];
  }
  return best[0] || null;
}

const neByGn = new Map();
const neByIso2 = new Map();
if (fs.existsSync(NE_ADMIN1_PATH)) {
  const neFeatures = JSON.parse(fs.readFileSync(NE_ADMIN1_PATH, 'utf8')).features || [];
  for (const f of neFeatures) {
    const p = f.properties || {};
    if (p.gn_a1_code) neByGn.set(p.gn_a1_code, f);
    const c2 = p.iso_a2;
    if (!neByIso2.has(c2)) neByIso2.set(c2, []);
    neByIso2.get(c2).push(f);
  }
}

const stByFips = new Map();
const stByIso2 = new Map();
if (fs.existsSync(STATES_JSON_PATH)) {
  const statesArr = JSON.parse(fs.readFileSync(STATES_JSON_PATH, 'utf8')) || [];
  for (const s of statesArr) {
    if (s.country_code && s.fips_code) {
      stByFips.set(`${s.country_code}.${s.fips_code}`, s);
    }
    if (!stByIso2.has(s.country_code)) stByIso2.set(s.country_code, []);
    stByIso2.get(s.country_code).push(s);
  }
}

function getRealProvinceLonLat(raw, c, cRings) {
  if (MANUAL_PROVINCE_COORDS[raw.code]) {
    return MANUAL_PROVINCE_COORDS[raw.code];
  }

  let fNe = neByGn.get(raw.code);
  if (!fNe) {
    const n1 = normGeoName(raw.name);
    const n2 = normGeoName(raw.asciiName);
    const ns1 = normGeoStripped(raw.name);
    const ns2 = normGeoStripped(raw.asciiName);
    const candidates = neByIso2.get(c.iso2) || [];

    // 1. Exact normalized match
    fNe = candidates.find(f => {
      const p = f.properties || {};
      const names = [p.name, p.name_en, p.name_tr, p.gn_name, p.woe_name, p.name_local, ...(p.name_alt || '').split('|')];
      return names.some(v => {
        if (!v) return false;
        const nv = normGeoName(v);
        return nv === n1 || nv === n2;
      });
    });

    // 2. Stripped admin-suffix exact match
    if (!fNe && (ns1.length >= 3 || ns2.length >= 3)) {
      fNe = candidates.find(f => {
        const p = f.properties || {};
        const names = [p.name, p.name_en, p.name_tr, p.gn_name, p.woe_name, p.name_local, ...(p.name_alt || '').split('|')];
        return names.some(v => {
          if (!v) return false;
          const nsv = normGeoStripped(v);
          return nsv.length >= 3 && (nsv === ns1 || nsv === ns2);
        });
      });
    }
  }

  if (fNe) {
    const lc = largestGeoRingPoint(fNe.geometry);
    if (lc && !isNaN(lc[0]) && !isNaN(lc[1])) {
      const pLc = projection(lc);
      if (pLc && cRings.some(r => polygonContains(r, pLc))) return lc;
    }
    const lon = parseFloat(fNe.properties?.longitude);
    const lat = parseFloat(fNe.properties?.latitude);
    if (!isNaN(lon) && !isNaN(lat)) {
      const pProp = projection([lon, lat]);
      if (pProp && cRings.some(r => polygonContains(r, pProp))) return [lon, lat];
      if (lc && !isNaN(lc[0]) && !isNaN(lc[1])) return lc;
      return [lon, lat];
    }
    if (lc && !isNaN(lc[0]) && !isNaN(lc[1])) return lc;
  }

  // Fallback: states.json (exact FIPS or exact name/stripped match)
  let fSt = stByFips.get(raw.code);
  if (!fSt) {
    const n1 = normGeoName(raw.name);
    const n2 = normGeoName(raw.asciiName);
    const ns1 = normGeoStripped(raw.name);
    const ns2 = normGeoStripped(raw.asciiName);
    const stList = stByIso2.get(c.iso2) || [];
    fSt = stList.find(s => [s.name, s.native, s.translations?.tr].some(v => v && (normGeoName(v) === n1 || normGeoName(v) === n2)));
    if (!fSt && (ns1.length >= 3 || ns2.length >= 3)) {
      fSt = stList.find(s => [s.name, s.native, s.translations?.tr].some(v => {
        if (!v) return false;
        const nsv = normGeoStripped(v);
        return nsv.length >= 3 && (nsv === ns1 || nsv === ns2);
      }));
    }
  }
  if (fSt) {
    const lon = parseFloat(fSt.longitude);
    const lat = parseFloat(fSt.latitude);
    if (!isNaN(lon) && !isNaN(lat)) return [lon, lat];
  }
  return null;
}

function snapPointIntoRings(pt, rings) {
  if (!rings || rings.length === 0) return pt;
  if (rings.some(r => polygonContains(r, pt))) {
    return [Math.round(pt[0] * 10) / 10, Math.round(pt[1] * 10) / 10];
  }
  const [px, py] = pt;
  let bestRing = rings[0];
  let bestPt = rings[0][0] || pt;
  let minD = Infinity;
  for (const r of rings) {
    for (let i = 0; i < r.length; i++) {
      const [x1, y1] = r[i];
      const [x2, y2] = r[(i + 1) % r.length];
      const dx = x2 - x1;
      const dy = y2 - y1;
      const len2 = dx * dx + dy * dy;
      const t = len2 > 0 ? Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / len2)) : 0;
      const cx = x1 + t * dx;
      const cy = y1 + t * dy;
      const d = Math.hypot(px - cx, py - cy);
      if (d < minD) {
        minD = d;
        bestPt = [cx, cy];
        bestRing = r;
      }
    }
  }
  // Nudge slightly inward toward ring centroid so point sits cleanly inside ring
  const cent = polygonCentroid(bestRing);
  const dx = cent[0] - bestPt[0];
  const dy = cent[1] - bestPt[1];
  const distC = Math.hypot(dx, dy);
  if (distC > 0.05) {
    const nudge = Math.min(0.6, distC * 0.25);
    const cand = [bestPt[0] + (dx / distC) * nudge, bestPt[1] + (dy / distC) * nudge];
    if (polygonContains(bestRing, cand)) {
      return [Math.round(cand[0] * 10) / 10, Math.round(cand[1] * 10) / 10];
    }
  }
  return [Math.round(bestPt[0] * 10) / 10, Math.round(bestPt[1] * 10) / 10];
}

function isRealMountainCoord(lon, lat) {
  // Alps
  if (lon >= 5.5 && lon <= 16.5 && lat >= 44.0 && lat <= 48.2) return true;
  // Pyrenees
  if (lon >= -2.2 && lon <= 3.2 && lat >= 42.2 && lat <= 43.3) return true;
  // Carpathians
  if (lon >= 18.5 && lon <= 26.8 && lat >= 45.0 && lat <= 49.6) return true;
  // Dinaric Alps & Balkans
  if (lon >= 14.5 && lon <= 23.5 && lat >= 39.2 && lat <= 44.8) return true;
  // Scandinavian Mountains
  if (lon >= 5.0 && lon <= 17.5 && lat >= 59.5 && lat <= 69.5) return true;
  // Taurus Mountains (Toroslar)
  if (lon >= 28.5 && lon <= 38.0 && lat >= 36.2 && lat <= 38.1) return true;
  // Eastern Black Sea & Eastern Anatolia
  if (lon >= 38.2 && lon <= 45.0 && lat >= 37.2 && lat <= 41.4) return true;
  // Caucasus
  if (lon >= 39.5 && lon <= 49.0 && lat >= 40.5 && lat <= 43.8) return true;
  // Zagros & Elburz
  if (lon >= 45.0 && lon <= 56.0 && lat >= 28.0 && lat <= 38.0) return true;
  // Hindu Kush / Pamir / Tian Shan
  if (lon >= 66.0 && lon <= 82.0 && lat >= 32.5 && lat <= 43.0) return true;
  // Himalayas / Tibetan Plateau
  if (lon >= 73.0 && lon <= 102.0 && lat >= 27.0 && lat <= 37.5) return true;
  // Altai / Sayan
  if (lon >= 84.0 && lon <= 102.0 && lat >= 46.5 && lat <= 53.0) return true;
  // Atlas Mountains
  if (lon >= -9.0 && lon <= 5.5 && lat >= 30.5 && lat <= 35.8) return true;
  // Ethiopian Highlands
  if (lon >= 35.5 && lon <= 41.5 && lat >= 6.5 && lat <= 14.8) return true;
  // Japanese Alps
  if (lon >= 136.0 && lon <= 140.5 && lat >= 35.3 && lat <= 38.0) return true;
  // Andes
  if (lon >= -79.0 && lon <= -65.0 && lat >= -53.0 && lat <= 10.5) return true;
  // Rockies / Sierra Nevada / Cascades
  if (lon >= -124.0 && lon <= -105.0 && lat >= 32.5 && lat <= 62.0) return true;
  return false;
}

function isRealDesertCoord(lon, lat) {
  // Sahara & Arabian Desert
  if (lon >= -17.0 && lon <= 60.0 && lat >= 15.0 && lat <= 31.5) return true;
  // Syrian / Iraqi Desert
  if (lon >= 36.5 && lon <= 47.0 && lat >= 29.0 && lat <= 35.0) return true;
  // Karakum / Kyzylkum / Taklamakan / Gobi
  if (lon >= 54.0 && lon <= 66.0 && lat >= 38.0 && lat <= 44.0) return true;
  if (lon >= 76.0 && lon <= 108.0 && lat >= 37.5 && lat <= 44.5) return true;
  // Australian Outback
  if (lon >= 118.0 && lon <= 141.0 && lat >= -30.0 && lat <= -19.0) return true;
  // Atacama / Sonora
  if (lon >= -116.0 && lon <= -108.0 && lat >= 23.0 && lat <= 33.5) return true;
  return false;
}

const TERRAINS = ['plains', 'plains', 'coastal', 'forest'];

const provinces = [];
const countryPolygons = {};
const provincesByIso3 = {};

let globalProvIdx = 1;
let realCoordMatches = 0;

for (const c of countries) {
  let cRings = ringsByIso3[c.iso3] || [];
  // Create tiny fallback octagon for microstates missing from 50m
  if (cRings.length === 0) {
    const coords = FALLBACK_COORDS[c.iso2] || [0, 0];
    const p = projection(coords) || [WIDTH / 2, HEIGHT / 2];
    const r = 4.5;
    const oct = [];
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      oct.push([Math.round((p[0] + Math.cos(a) * r) * 10) / 10, Math.round((p[1] + Math.sin(a) * r) * 10) / 10]);
    }
    cRings = [oct];
  }
  countryPolygons[c.iso3] = cRings;

  // Get real provinces for this country
  let list = rawProvincesByIso2[c.iso2] || [];
  if (list.length === 0) {
    list = [{ code: `${c.iso2}.01`, name: c.capital, asciiName: c.capital }];
  }

  const [minX, minY, maxX, maxY] = getBBox(cRings);
  const pad = 6;
  const fallbackSamples = samplePointsInRings(cRings, list.length, c.rank * 7919 + 13);
  const provLonLats = [];
  let seeds = [];
  let hadUnmatched = false;

  for (let i = 0; i < list.length; i++) {
    const raw = list[i];
    const ll = getRealProvinceLonLat(raw, c, cRings);
    provLonLats.push(ll);
    if (ll) {
      realCoordMatches++;
      const projPt = projection(ll);
      if (projPt && !isNaN(projPt[0]) && !isNaN(projPt[1])) {
        seeds.push(snapPointIntoRings(projPt, cRings));
        continue;
      }
    }
    hadUnmatched = true;
    seeds.push(fallbackSamples[i]);
  }

  // De-collide overlapping seeds (< 0.45 px) while keeping true geographic placement
  if (seeds.length > 1) {
    for (let i = 0; i < seeds.length; i++) {
      let [sx, sy] = seeds[i];
      let collided = seeds.some((other, j) => j < i && Math.hypot(sx - other[0], sy - other[1]) < 0.45);
      if (collided) {
        for (let step = 1; step <= 24; step++) {
          const angle = step * 2.39996;
          const rad = 0.55 + step * 0.22;
          const cx = sx + Math.cos(angle) * rad;
          const cy = sy + Math.sin(angle) * rad;
          if (!seeds.some((other, j) => j < i && Math.hypot(cx - other[0], cy - other[1]) < 0.45)) {
            if (cRings.some(r => polygonContains(r, [cx, cy])) || step >= 18) {
              seeds[i] = [Math.round(cx * 100) / 100, Math.round(cy * 100) / 100];
              break;
            }
          }
        }
      }
    }
  }

  // Only relax if country had no real geo-coordinates at all
  if (list.length > 1 && provLonLats.every(x => !x)) {
    for (let pass = 0; pass < 2; pass++) {
      const dTmp = Delaunay.from(seeds);
      const vTmp = dTmp.voronoi([minX - pad, minY - pad, maxX + pad, maxY + pad]);
      const nextSeeds = [];
      for (let i = 0; i < seeds.length; i++) {
        const cell = vTmp.cellPolygon(i);
        if (cell && cell.length >= 3) {
          const cent = polygonCentroid(cell.slice(0, -1));
          if (cent && !isNaN(cent[0]) && cRings.some(r => polygonContains(r, cent))) {
            nextSeeds.push([Math.round(cent[0] * 100) / 100, Math.round(cent[1] * 100) / 100]);
            continue;
          }
        }
        nextSeeds.push(seeds[i]);
      }
      seeds = nextSeeds;
    }
  }

  let delaunay = null;
  let voronoi = null;
  if (list.length > 1) {
    delaunay = Delaunay.from(seeds);
    voronoi = delaunay.voronoi([minX - pad, minY - pad, maxX + pad, maxY + pad]);
  }

  provincesByIso3[c.iso3] = [];
  const totalProvs = list.length;
  // Determine which province is the capital (using exact overrides + normalized name matching)
  const CAPITAL_CODE_OVERRIDES = {
    'TR': 'TR.68', 'US': 'US.DC', 'RU': 'RU.48', 'CN': 'CN.22', 'DE': 'DE.16',
    'GB': 'GB.ENG', 'FR': 'FR.11', 'IT': 'IT.07', 'GR': 'GR.ESYE31', 'ES': 'ES.29',
    'IN': 'IN.07', 'BR': 'BR.07', 'CA': 'CA.08', 'AU': 'AU.01', 'PL': 'PL.78',
    'NL': 'NL.07', 'ZA': 'ZA.06', 'NG': 'NG.11', 'PH': 'PH.NCR', 'VE': 'VE.25',
    'KR': 'KR.11', 'JP': 'JP.40', 'PK': 'PK.08', 'UA': 'UA.12', 'EG': 'EG.11',
    'SA': 'SA.10', 'IR': 'IR.26', 'IQ': 'IQ.07', 'SY': 'SY.13', 'ID': 'ID.04',
    'VN': 'VN.44', 'TH': 'TH.40', 'AR': 'AR.07', 'MX': 'MX.09', 'CO': 'CO.34',
    'MY': 'MY.14', 'BE': 'BE.BRU', 'AT': 'AT.09', 'CH': 'CH.BE', 'RO': 'RO.10',
    'SE': 'SE.26', 'NO': 'NO.12', 'FI': 'FI.18', 'DK': 'DK.17', 'PT': 'PT.14',
    'MA': 'MA.04', 'DZ': 'DZ.01', 'TN': 'TN.36', 'AZ': 'AZ.09', 'GE': 'GE.51',
    'AM': 'AM.11', 'KZ': 'KZ.01', 'UZ': 'UZ.13', 'MM': 'MM.21', 'NP': 'NP.3',
    'LK': 'LK.36', 'EC': 'EC.18', 'BO': 'BO.04', 'CL': 'CL.12', 'PE': 'PE.15',
    'SD': 'SD.29', 'ET': 'ET.44', 'KE': 'KE.05', 'TZ': 'TZ.23', 'GH': 'GH.01',
    'UG': 'UG.C', 'CM': 'CM.11', 'SN': 'SN.01', 'BG': 'BG.42', 'RS': 'RS.00'
  };
  const capOverrideCode = CAPITAL_CODE_OVERRIDES[c.iso2];
  const capNorm = normGeoName(c.capital);
  let capIdx = capOverrideCode ? list.findIndex(p => p.code === capOverrideCode) : -1;
  if (capIdx < 0) {
    capIdx = list.findIndex(p => {
      const n1 = normGeoName(p.name);
      const n2 = normGeoName(p.asciiName);
      return n1.includes(capNorm) || n2.includes(capNorm) || (capNorm.length >= 4 && capNorm.includes(n1) && n1.length >= 4);
    });
  }
  if (capIdx < 0) capIdx = 0;

  const rng = mulberry32(c.rank * 1013 + 7);
  const localIds = [];

  for (let i = 0; i < totalProvs; i++) {
    const raw = list[i];
    const id = globalProvIdx++;
    localIds.push(id);
    const isCapital = i === capIdx;

    let poly;
    if (totalProvs === 1 || !voronoi) {
      poly = [[minX - pad, minY - pad], [maxX + pad, minY - pad], [maxX + pad, maxY + pad], [minX - pad, maxY + pad]];
    } else {
      const cell = voronoi.cellPolygon(i);
      poly = cell ? cell.slice(0, -1).map(([x, y]) => [Math.round(x * 10) / 10, Math.round(y * 10) / 10]) : [[seeds[i][0]-2, seeds[i][1]-2],[seeds[i][0]+2, seeds[i][1]-2],[seeds[i][0]+2, seeds[i][1]+2],[seeds[i][0]-2, seeds[i][1]+2]];
    }

    // Assign resources realistically
    let resource = 'food';
    const rPick = rng();
    if (isCapital) resource = rPick < 0.5 ? 'industry' : 'silver';
    else if (OIL_COUNTRIES.has(c.iso3) && rPick < 0.24) resource = 'oil';
    else if (GOLD_COUNTRIES.has(c.iso3) && rPick < 0.16) resource = 'gold';
    else if (URANIUM_COUNTRIES.has(c.iso3) && rPick < 0.10) resource = 'uranium';
    else if (LITHIUM_COUNTRIES.has(c.iso3) && rPick < 0.12) resource = 'lithium';
    else if (rPick < 0.22) resource = 'iron';
    else if (rPick < 0.34) resource = 'coal';
    else if (rPick < 0.44) resource = 'timber';
    else if (rPick < 0.52) resource = 'silver';
    else if (rPick < 0.62) resource = 'industry';
    else resource = 'food';

    let terrain = isCapital ? 'urban' : TERRAINS[Math.floor(rng() * TERRAINS.length)];
    const ll = provLonLats[i];
    if (!isCapital && ll) {
      if (isRealMountainCoord(ll[0], ll[1])) {
        terrain = 'mountain';
      } else if (isRealDesertCoord(ll[0], ll[1])) {
        terrain = 'desert';
      }
    } else if (!isCapital) {
      const MOUNTAIN_ISO = new Set(['CHE','AUT','NPL','BTN','AFG','TJK','KGZ','GEO','ARM','AND','LIE','NOR','PER','BOL','CHL']);
      if (MOUNTAIN_ISO.has(c.iso3) && rng() < 0.7) terrain = 'mountain';
    }
    const popWeight = isCapital ? 2.6 : (0.5 + rng() * 1.1);
    const provPop = Math.max(1200, Math.round((c.population / totalProvs) * popWeight * 0.85));
    const taxIncome = Math.max(12, Math.round((provPop / 18000) * (isCapital ? 1.8 : 1.0) + (resource === 'oil' || resource === 'gold' || resource === 'industry' ? 35 : 8)));

    const provObj = {
      id,
      code: raw.code,
      name: raw.name,
      core: c.iso3,
      owner: c.iso3,
      isCapital,
      cx: seeds[i][0],
      cy: seeds[i][1],
      poly,
      population: provPop,
      taxIncome,
      resource,
      terrain,
      loyalty: isCapital ? 92 : Math.round(74 + rng() * 20),
      assimilation: 100,
      victoryPoints: isCapital ? 25 : (resource === 'industry' || resource === 'oil' ? 6 : 2),
      strait: STRAIT_PROVINCES[raw.code] || null,
      riverRole: (isCapital || i % 4 === 0) ? (DAM_COUNTRIES[c.iso3] || null) : null,
      neighbors: []
    };
    provinces.push(provObj);
    provincesByIso3[c.iso3].push(provObj);
  }

  // Intra-country Delaunay neighbors
  if (delaunay) {
    for (let i = 0; i < totalProvs; i++) {
      const p = provincesByIso3[c.iso3][i];
      for (const nLocalIdx of delaunay.neighbors(i)) {
        const nId = localIds[nLocalIdx];
        if (nId !== p.id && !p.neighbors.includes(nId)) {
          p.neighbors.push(nId);
        }
      }
      // Guarantee connected component inside country
      if (p.neighbors.length === 0 && totalProvs > 1) {
        const fallback = localIds[(i + 1) % totalProvs];
        p.neighbors.push(fallback);
      }
    }
  }
}
console.log(`Matched real geographic coordinates for ${realCoordMatches}/${provinces.length} provinces.`);

// Connect bordering countries' closest provinces
const provMap = new Map(provinces.map(p => [p.id, p]));
for (const c1 of countries) {
  const list1 = provincesByIso3[c1.iso3] || [];
  if (list1.length === 0) continue;
  for (const iso3B of countryBorders[c1.iso3]) {
    if (c1.iso3 >= iso3B) continue; // avoid duplicate checks
    const list2 = provincesByIso3[iso3B] || [];
    if (list2.length === 0) continue;

    // Find top 2 closest province pairs between c1 and c2
    const pairs = [];
    for (const p1 of list1) {
      for (const p2 of list2) {
        const d = Math.hypot(p1.cx - p2.cx, p1.cy - p2.cy);
        pairs.push({ p1, p2, d });
      }
    }
    pairs.sort((a, b) => a.d - b.d);
    const links = Math.min(3, Math.max(1, Math.floor(Math.min(list1.length, list2.length) / 4)));
    for (let k = 0; k < Math.min(links, pairs.length); k++) {
      const { p1, p2 } = pairs[k];
      if (!p1.neighbors.includes(p2.id)) p1.neighbors.push(p2.id);
      if (!p2.neighbors.includes(p1.id)) p2.neighbors.push(p1.id);
    }
  }
}

// Add key maritime strait & ocean links for island nations (GBR<->FRA, JPN<->KOR, IDN<->MYS, AUS<->IDN, USA<->GBR, TUR<->GRC, ITA<->TUN, etc.)
const SEA_LINKS = [
  ['GBR', 'FRA'], ['GBR', 'IRL'], ['GBR', 'NOR'], ['JPN', 'KOR'], ['JPN', 'CHN'],
  ['IDN', 'MYS'], ['IDN', 'AUS'], ['PHL', 'CHN'], ['PHL', 'IDN'], ['NZL', 'AUS'],
  ['CUB', 'USA'], ['CUB', 'MEX'], ['ITA', 'TUN'], ['ESP', 'MAR'], ['TUR', 'GRC'],
  ['TUR', 'EGY'], ['USA', 'GBR'], ['MDG', 'MOZ'], ['LKA', 'IND'], ['ISL', 'GBR'],
  ['SGP', 'MYS'], ['SGP', 'IDN'], ['BHR', 'SAU'], ['CYP', 'TUR'], ['CYP', 'GRC']
];

for (const [isoA, isoB] of SEA_LINKS) {
  const lA = provincesByIso3[isoA];
  const lB = provincesByIso3[isoB];
  if (!lA?.length || !lB?.length) continue;
  let best = null;
  for (const p1 of lA) {
    for (const p2 of lB) {
      const d = Math.hypot(p1.cx - p2.cx, p1.cy - p2.cy);
      if (!best || d < best.d) best = { p1, p2, d };
    }
  }
  if (best) {
    if (!best.p1.neighbors.includes(best.p2.id)) best.p1.neighbors.push(best.p2.id);
    if (!best.p2.neighbors.includes(best.p1.id)) best.p2.neighbors.push(best.p1.id);
  }
}

fs.mkdirSync(path.join(ROOT, 'public/data'), { recursive: true });
const output = {
  width: WIDTH,
  height: HEIGHT,
  countries,
  countryPolygons,
  provinces
};

fs.writeFileSync(path.join(ROOT, 'public/data/world_map.json'), JSON.stringify(output));
const sizeMB = (fs.statSync(path.join(ROOT, 'public/data/world_map.json')).size / (1024 * 1024)).toFixed(2);
console.log(`Generated public/data/world_map.json: ${countries.length} countries, ${provinces.length} provinces (${sizeMB} MB)`);
