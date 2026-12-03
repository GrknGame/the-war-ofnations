import { MinisterRole, ScenarioId } from '../types/game';

export interface FullCabinetMemberDef {
  ministryTR: string;
  name: string;
  titleTR: string;
  skill: number;
  party?: string;
}

export interface RealCabinetRoster {
  primaryMinisters: Record<MinisterRole, { name: string; skill: number; ambition: number }>;
  fullCabinet: FullCabinetMemberDef[];
}

const TUR_2026_CABINET: RealCabinetRoster = {
  primaryMinisters: {
    economy: { name: 'Mehmet Şimşek', skill: 84, ambition: 46 },
    defense: { name: 'Yaşar Güler', skill: 82, ambition: 42 },
    interior: { name: 'Ali Yerlikaya', skill: 78, ambition: 48 },
    foreign: { name: 'Hakan Fidan', skill: 88, ambition: 62 },
    intel: { name: 'İbrahim Kalın', skill: 86, ambition: 45 },
  },
  fullCabinet: [
    { ministryTR: 'Cumhurbaşkanı Yardımcısı', name: 'Cevdet Yılmaz', titleTR: 'Cumhurbaşkanı Yardımcısı', skill: 82, party: 'AK Parti' },
    { ministryTR: 'Adalet Bakanlığı', name: 'Yılmaz Tunç', titleTR: 'Adalet Bakanı', skill: 76, party: 'AK Parti' },
    { ministryTR: 'Aile ve Sosyal Hizmetler', name: 'Mahinur Özdemir Göktaş', titleTR: 'Aile ve Sosyal Hizmetler Bakanı', skill: 75, party: 'AK Parti' },
    { ministryTR: 'Çalışma ve Sosyal Güvenlik', name: 'Vedat Işıkhan', titleTR: 'Çalışma ve Sosyal Güvenlik Bakanı', skill: 76, party: 'AK Parti' },
    { ministryTR: 'Çevre, Şehircilik ve İklim Değişikliği', name: 'Murat Kurum', titleTR: 'Çevre ve Şehircilik Bakanı', skill: 78, party: 'AK Parti' },
    { ministryTR: 'Dışişleri Bakanlığı', name: 'Hakan Fidan', titleTR: 'Dışişleri Bakanı', skill: 88, party: 'AK Parti' },
    { ministryTR: 'Enerji ve Tabii Kaynaklar', name: 'Alparslan Bayraktar', titleTR: 'Enerji ve Tabii Kaynaklar Bakanı', skill: 81, party: 'AK Parti' },
    { ministryTR: 'Gençlik ve Spor Bakanlığı', name: 'Osman Aşkın Bak', titleTR: 'Gençlik ve Spor Bakanı', skill: 73, party: 'AK Parti' },
    { ministryTR: 'Hazine ve Maliye Bakanlığı', name: 'Mehmet Şimşek', titleTR: 'Hazine ve Maliye Bakanı', skill: 84, party: 'AK Parti' },
    { ministryTR: 'İçişleri Bakanlığı', name: 'Ali Yerlikaya', titleTR: 'İçişleri Bakanı', skill: 78, party: 'AK Parti' },
    { ministryTR: 'Kültür ve Turizm Bakanlığı', name: 'Mehmet Nuri Ersoy', titleTR: 'Kültür ve Turizm Bakanı', skill: 77, party: 'Bağımsız' },
    { ministryTR: 'Millî Eğitim Bakanlığı', name: 'Yusuf Tekin', titleTR: 'Millî Eğitim Bakanı', skill: 74, party: 'AK Parti' },
    { ministryTR: 'Millî Savunma Bakanlığı', name: 'Yaşar Güler', titleTR: 'Millî Savunma Bakanı', skill: 82, party: 'Bağımsız' },
    { ministryTR: 'Sağlık Bakanlığı', name: 'Kemal Memişoğlu', titleTR: 'Sağlık Bakanı', skill: 77, party: 'Bağımsız' },
    { ministryTR: 'Sanayi ve Teknoloji Bakanlığı', name: 'Mehmet Fatih Kacır', titleTR: 'Sanayi ve Teknoloji Bakanı', skill: 81, party: 'AK Parti' },
    { ministryTR: 'Tarım ve Orman Bakanlığı', name: 'İbrahim Yumaklı', titleTR: 'Tarım ve Orman Bakanı', skill: 76, party: 'AK Parti' },
    { ministryTR: 'Ticaret Bakanlığı', name: 'Ömer Bolat', titleTR: 'Ticaret Bakanı', skill: 79, party: 'AK Parti' },
    { ministryTR: 'Ulaştırma ve Altyapı Bakanlığı', name: 'Abdulkadir Uraloğlu', titleTR: 'Ulaştırma ve Altyapı Bakanı', skill: 78, party: 'AK Parti' },
  ],
};

const TUR_1939_CABINET: RealCabinetRoster = {
  primaryMinisters: {
    economy: { name: 'Fuat Ağralı', skill: 76, ambition: 38 },
    defense: { name: 'Naci Tınaz', skill: 78, ambition: 44 },
    interior: { name: 'Faik Öztrak', skill: 75, ambition: 42 },
    foreign: { name: 'Şükrü Saracoğlu', skill: 86, ambition: 58 },
    intel: { name: 'Şükrü Ali Ögel', skill: 80, ambition: 35 },
  },
  fullCabinet: [
    { ministryTR: 'Başvekil', name: 'Refik Saydam', titleTR: 'Başbakan', skill: 84, party: 'CHP' },
    { ministryTR: 'Maliye Vekaleti', name: 'Fuat Ağralı', titleTR: 'Maliye Bakanı', skill: 76, party: 'CHP' },
    { ministryTR: 'Millî Müdafaa Vekaleti', name: 'Naci Tınaz', titleTR: 'Millî Savunma Bakanı', skill: 78, party: 'CHP' },
    { ministryTR: 'Dahiliye Vekaleti', name: 'Faik Öztrak', titleTR: 'İçişleri Bakanı', skill: 75, party: 'CHP' },
    { ministryTR: 'Hariciye Vekaleti', name: 'Şükrü Saracoğlu', titleTR: 'Dışişleri Bakanı', skill: 86, party: 'CHP' },
    { ministryTR: 'Maarif Vekaleti', name: 'Hasan Âli Yücel', titleTR: 'Millî Eğitim Bakanı', skill: 88, party: 'CHP' },
    { ministryTR: 'Adliye Vekaleti', name: 'Fethi Okyar', titleTR: 'Adalet Bakanı', skill: 82, party: 'CHP' },
    { ministryTR: 'İktisat Vekaleti', name: 'Hüsnü Çakır', titleTR: 'Ekonomi Bakanı', skill: 74, party: 'CHP' },
    { ministryTR: 'Nafia Vekaleti', name: 'Ali Fuat Cebesoy', titleTR: 'Bayındırlık Bakanı', skill: 84, party: 'CHP' },
    { ministryTR: 'Ziraat Vekaleti', name: 'Muhlis Erkmen', titleTR: 'Tarım Bakanı', skill: 75, party: 'CHP' },
  ],
};

const TUR_1920_CABINET: RealCabinetRoster = {
  primaryMinisters: {
    economy: { name: 'Hakkı Behiç Bayiç', skill: 72, ambition: 42 },
    defense: { name: 'Fevzi Çakmak', skill: 90, ambition: 35 },
    interior: { name: 'Cami Baykut', skill: 71, ambition: 40 },
    foreign: { name: 'Bekir Sami Kunduh', skill: 77, ambition: 48 },
    intel: { name: 'Hüsrev Gerede', skill: 79, ambition: 38 },
  },
  fullCabinet: [
    { ministryTR: 'TBMM ve İcra Vekilleri Reisi', name: 'Mustafa Kemal Paşa', titleTR: 'Başkomutan & Meclis Başkanı', skill: 95, party: 'Müdafaa-i Hukuk' },
    { ministryTR: 'Erkân-ı Harbiye-i Umumiye', name: 'İsmet İnönü', titleTR: 'Genelkurmay Reisi', skill: 88, party: 'Müdafaa-i Hukuk' },
    { ministryTR: 'Millî Müdafaa Vekili', name: 'Fevzi Çakmak', titleTR: 'Millî Savunma Vekili', skill: 90, party: 'Müdafaa-i Hukuk' },
    { ministryTR: 'Maliye Vekili', name: 'Hakkı Behiç Bayiç', titleTR: 'Maliye Vekili', skill: 72, party: 'Müdafaa-i Hukuk' },
    { ministryTR: 'Hariciye Vekili', name: 'Bekir Sami Kunduh', titleTR: 'Dışişleri Vekili', skill: 77, party: 'Müdafaa-i Hukuk' },
    { ministryTR: 'Dahiliye Vekili', name: 'Cami Baykut', titleTR: 'İçişleri Vekili', skill: 71, party: 'Müdafaa-i Hukuk' },
    { ministryTR: 'Maarif Vekili', name: 'Rıza Nur', titleTR: 'Eğitim Vekili', skill: 75, party: 'Müdafaa-i Hukuk' },
    { ministryTR: 'Sıhhiye Vekili', name: 'Adnan Adıvar', titleTR: 'Sağlık Vekili', skill: 81, party: 'Müdafaa-i Hukuk' },
  ],
};

const TUR_1914_CABINET: RealCabinetRoster = {
  primaryMinisters: {
    economy: { name: 'Mehmed Cavid Bey', skill: 82, ambition: 52 },
    defense: { name: 'Enver Paşa', skill: 78, ambition: 88 },
    interior: { name: 'Talat Paşa', skill: 81, ambition: 82 },
    foreign: { name: 'Said Halim Paşa', skill: 74, ambition: 46 },
    intel: { name: 'Süleyman Askerî Bey', skill: 80, ambition: 50 },
  },
  fullCabinet: [
    { ministryTR: 'Sadrazam & Hariciye Nazırı', name: 'Said Halim Paşa', titleTR: 'Sadrazam', skill: 74, party: 'İttihat ve Terakki' },
    { ministryTR: 'Harbiye Nazırı', name: 'Enver Paşa', titleTR: 'Harbiye Nazırı', skill: 78, party: 'İttihat ve Terakki' },
    { ministryTR: 'Dahiliye Nazırı', name: 'Talat Paşa', titleTR: 'Dahiliye Nazırı', skill: 81, party: 'İttihat ve Terakki' },
    { ministryTR: 'Bahriye Nazırı', name: 'Cemal Paşa', titleTR: 'Bahriye Nazırı', skill: 76, party: 'İttihat ve Terakki' },
    { ministryTR: 'Maliye Nazırı', name: 'Mehmed Cavid Bey', titleTR: 'Maliye Nazırı', skill: 82, party: 'İttihat ve Terakki' },
    { ministryTR: 'Maarif Nazırı', name: 'Ahmet Şükrü Bey', titleTR: 'Eğitim Nazırı', skill: 72, party: 'İttihat ve Terakki' },
  ],
};

const MAJOR_2026_CABINETS: Record<string, RealCabinetRoster> = {
  USA: {
    primaryMinisters: {
      economy: { name: 'Scott Bessent', skill: 85, ambition: 50 },
      defense: { name: 'Pete Hegseth', skill: 76, ambition: 58 },
      interior: { name: 'Kristi Noem', skill: 74, ambition: 55 },
      foreign: { name: 'Marco Rubio', skill: 84, ambition: 68 },
      intel: { name: 'John Ratcliffe', skill: 81, ambition: 48 },
    },
    fullCabinet: [
      { ministryTR: 'Başkan Yardımcısı', name: 'JD Vance', titleTR: 'Vice President', skill: 82 },
      { ministryTR: 'Dışişleri Bakanlığı', name: 'Marco Rubio', titleTR: 'Secretary of State', skill: 84 },
      { ministryTR: 'Hazine Bakanlığı', name: 'Scott Bessent', titleTR: 'Secretary of the Treasury', skill: 85 },
      { ministryTR: 'Savunma Bakanlığı', name: 'Pete Hegseth', titleTR: 'Secretary of Defense', skill: 76 },
      { ministryTR: 'Adalet Bakanlığı', name: 'Pam Bondi', titleTR: 'Attorney General', skill: 77 },
      { ministryTR: 'İç Güvenlik Bakanlığı', name: 'Kristi Noem', titleTR: 'Homeland Security', skill: 74 },
      { ministryTR: 'Ticaret Bakanlığı', name: 'Howard Lutnick', titleTR: 'Secretary of Commerce', skill: 80 },
      { ministryTR: 'Enerji Bakanlığı', name: 'Chris Wright', titleTR: 'Secretary of Energy', skill: 78 },
    ],
  },
  GBR: {
    primaryMinisters: {
      economy: { name: 'Rachel Reeves', skill: 79, ambition: 52 },
      defense: { name: 'John Healey', skill: 80, ambition: 44 },
      interior: { name: 'Yvette Cooper', skill: 78, ambition: 50 },
      foreign: { name: 'David Lammy', skill: 79, ambition: 56 },
      intel: { name: 'Richard Moore', skill: 86, ambition: 38 },
    },
    fullCabinet: [
      { ministryTR: 'Başbakan Yardımcısı', name: 'Angela Rayner', titleTR: 'Deputy Prime Minister', skill: 77 },
      { ministryTR: 'Maliye Şansölyesi', name: 'Rachel Reeves', titleTR: 'Chancellor of the Exchequer', skill: 79 },
      { ministryTR: 'Dışişleri Bakanlığı', name: 'David Lammy', titleTR: 'Foreign Secretary', skill: 79 },
      { ministryTR: 'Savunma Bakanlığı', name: 'John Healey', titleTR: 'Defence Secretary', skill: 80 },
      { ministryTR: 'İçişleri Bakanlığı', name: 'Yvette Cooper', titleTR: 'Home Secretary', skill: 78 },
      { ministryTR: 'Adalet Bakanlığı', name: 'Shabana Mahmood', titleTR: 'Lord Chancellor', skill: 76 },
    ],
  },
  DEU: {
    primaryMinisters: {
      economy: { name: 'Lars Klingbeil', skill: 80, ambition: 58 },
      defense: { name: 'Boris Pistorius', skill: 86, ambition: 62 },
      interior: { name: 'Alexander Dobrindt', skill: 77, ambition: 54 },
      foreign: { name: 'Johann Wadephul', skill: 81, ambition: 48 },
      intel: { name: 'Bruno Kahl', skill: 83, ambition: 35 },
    },
    fullCabinet: [
      { ministryTR: 'Maliye & Şansölye Vekili', name: 'Lars Klingbeil', titleTR: 'Finanzminister', skill: 80 },
      { ministryTR: 'Dışişleri Bakanlığı', name: 'Johann Wadephul', titleTR: 'Außenminister', skill: 81 },
      { ministryTR: 'Savunma Bakanlığı', name: 'Boris Pistorius', titleTR: 'Verteidigungsminister', skill: 86 },
      { ministryTR: 'İçişleri Bakanlığı', name: 'Alexander Dobrindt', titleTR: 'Innenminister', skill: 77 },
      { ministryTR: 'Ekonomi & Enerji', name: 'Katherina Reiche', titleTR: 'Wirtschaftsministerin', skill: 78 },
    ],
  },
  RUS: {
    primaryMinisters: {
      economy: { name: 'Anton Siluanov', skill: 84, ambition: 40 },
      defense: { name: 'Andrey Belousov', skill: 83, ambition: 48 },
      interior: { name: 'Vladimir Kolokoltsev', skill: 76, ambition: 38 },
      foreign: { name: 'Sergey Lavrov', skill: 89, ambition: 42 },
      intel: { name: 'Sergey Naryshkin', skill: 85, ambition: 46 },
    },
    fullCabinet: [
      { ministryTR: 'Başbakan', name: 'Mikhail Mishustin', titleTR: 'Hükümet Başkanı', skill: 86 },
      { ministryTR: 'Dışişleri Bakanlığı', name: 'Sergey Lavrov', titleTR: 'Dışişleri Bakanı', skill: 89 },
      { ministryTR: 'Savunma Bakanlığı', name: 'Andrey Belousov', titleTR: 'Savunma Bakanı', skill: 83 },
      { ministryTR: 'Maliye Bakanlığı', name: 'Anton Siluanov', titleTR: 'Maliye Bakanı', skill: 84 },
      { ministryTR: 'İçişleri Bakanlığı', name: 'Vladimir Kolokoltsev', titleTR: 'İçişleri Bakanı', skill: 76 },
      { ministryTR: 'Ekonomik Kalkınma', name: 'Maxim Reshetnikov', titleTR: 'Ekonomi Bakanı', skill: 78 },
    ],
  },
  FRA: {
    primaryMinisters: {
      economy: { name: 'Éric Lombard', skill: 81, ambition: 44 },
      defense: { name: 'Sébastien Lecornu', skill: 84, ambition: 62 },
      interior: { name: 'Bruno Retailleau', skill: 79, ambition: 65 },
      foreign: { name: 'Jean-Noël Barrot', skill: 80, ambition: 52 },
      intel: { name: 'Nicolas Lerner', skill: 83, ambition: 36 },
    },
    fullCabinet: [
      { ministryTR: 'Ekonomi ve Maliye', name: 'Éric Lombard', titleTR: 'Ministre de l’Économie', skill: 81 },
      { ministryTR: 'Silahlı Kuvvetler', name: 'Sébastien Lecornu', titleTR: 'Ministre des Armées', skill: 84 },
      { ministryTR: 'İçişleri Bakanlığı', name: 'Bruno Retailleau', titleTR: 'Ministre de l’Intérieur', skill: 79 },
      { ministryTR: 'Dışişleri Bakanlığı', name: 'Jean-Noël Barrot', titleTR: 'Ministre des Affaires étrangères', skill: 80 },
      { ministryTR: 'Adalet Bakanlığı', name: 'Gérald Darmanin', titleTR: 'Garde des Sceaux', skill: 78 },
    ],
  },
};

export function getRealCabinetRoster(countryId: string, scenarioId: ScenarioId): RealCabinetRoster | null {
  if (countryId === 'TUR') {
    if (scenarioId === '1914') return TUR_1914_CABINET;
    if (scenarioId === '1920') return TUR_1920_CABINET;
    if (scenarioId === '1939') return TUR_1939_CABINET;
    return TUR_2026_CABINET;
  }
  if (scenarioId === '2026' && MAJOR_2026_CABINETS[countryId]) {
    return MAJOR_2026_CABINETS[countryId];
  }
  return null;
}
