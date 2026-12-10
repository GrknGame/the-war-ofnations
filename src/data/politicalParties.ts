import { GameState, GovernmentType, PoliticalParty, ScenarioId } from '../types/game';

export interface PartyTemplate {
  name: string;
  ideology: PoliticalParty['ideology'];
  popularity?: number;
  leaderName?: string;
}

/**
 * Real-world political parties for all 195 countries (first entry = primary ruling/incumbent force).
 */
export const REAL_COUNTRY_PARTIES: Record<string, PartyTemplate[]> = {
  TUR: [
    { name: 'Adalet ve Kalkınma Partisi (AK Parti)', ideology: 'religious', popularity: 31 },
    { name: 'Cumhuriyet Halk Partisi (CHP)', ideology: 'socialist', popularity: 30 },
    { name: 'Milliyetçi Hareket Partisi (MHP)', ideology: 'nationalist', popularity: 9 },
    { name: 'DEM Parti (Halkların Eşitlik ve Demokrasi Partisi)', ideology: 'socialist', popularity: 8 },
    { name: 'İYİ Parti', ideology: 'center', popularity: 5 },
    { name: 'Yeniden Refah Partisi (YRP)', ideology: 'religious', popularity: 5 },
    { name: 'Zafer Partisi', ideology: 'nationalist', popularity: 4 },
    { name: 'Anahtar Parti (A Parti)', ideology: 'center', popularity: 2 },
    { name: 'Saadet Partisi', ideology: 'religious', popularity: 2 },
    { name: 'Türkiye İşçi Partisi (TİP)', ideology: 'socialist', popularity: 1 },
    { name: 'DEVA Partisi', ideology: 'liberal', popularity: 1 },
    { name: 'Gelecek Partisi', ideology: 'center', popularity: 1 },
    { name: 'Büyük Birlik Partisi (BBP)', ideology: 'nationalist', popularity: 1 },
    { name: 'HÜDA PAR', ideology: 'religious', popularity: 0 },
    { name: 'Demokrat Parti (DP)', ideology: 'center', popularity: 0 },
    { name: 'Vatan Partisi', ideology: 'nationalist', popularity: 0 },
  ],
  USA: [
    { name: 'Cumhuriyetçi Parti (GOP)', ideology: 'nationalist', popularity: 48 },
    { name: 'Demokrat Parti', ideology: 'center', popularity: 46 },
    { name: 'Liberteryen Parti', ideology: 'liberal', popularity: 4 },
    { name: 'Yeşiller Partisi', ideology: 'socialist', popularity: 2 },
  ],
  CHN: [
    { name: 'Çin Komünist Partisi (ÇKP)', ideology: 'socialist', popularity: 72 },
    { name: 'Çin Demokratik Birliği', ideology: 'center', popularity: 10 },
    { name: 'Kuomintang Devrimci Komitesi', ideology: 'nationalist', popularity: 10 },
    { name: 'Jiusan Cemiyeti', ideology: 'liberal', popularity: 8 },
  ],
  IND: [
    { name: 'Bharatiya Janata Partisi (BJP)', ideology: 'nationalist', popularity: 44 },
    { name: 'Hindistan Ulusal Kongresi (INC)', ideology: 'center', popularity: 28 },
    { name: 'Aam Aadmi Partisi (AAP)', ideology: 'liberal', popularity: 15 },
    { name: 'Hindistan Komünist Partisi (CPI-M)', ideology: 'socialist', popularity: 13 },
  ],
  IDN: [
    { name: 'Gerindra (Büyük Endonezya Hareketi)', ideology: 'nationalist', popularity: 35 },
    { name: 'PDI-P (Demokratik Mücadele Partisi)', ideology: 'center', popularity: 28 },
    { name: 'Golkar Partisi', ideology: 'liberal', popularity: 20 },
    { name: 'Refah ve Adalet Partisi (PKS)', ideology: 'religious', popularity: 17 },
  ],
  PAK: [
    { name: 'Pakistan Müslüman Birliği (PML-N)', ideology: 'center', popularity: 34 },
    { name: 'Pakistan Adalet Hareketi (PTI)', ideology: 'nationalist', popularity: 33 },
    { name: 'Pakistan Halk Partisi (PPP)', ideology: 'socialist', popularity: 20 },
    { name: 'Cemaat-i İslami Pakistan', ideology: 'religious', popularity: 13 },
  ],
  NGA: [
    { name: 'Tüm İlericiler Kongresi (APC)', ideology: 'center', popularity: 40 },
    { name: 'Halkın Demokratik Partisi (PDP)', ideology: 'liberal', popularity: 32 },
    { name: 'İşçi Partisi (Labour Party)', ideology: 'socialist', popularity: 18 },
    { name: 'Yeni Nijerya Halk Partisi (NNPP)', ideology: 'nationalist', popularity: 10 },
  ],
  BRA: [
    { name: 'İşçi Partisi (PT)', ideology: 'socialist', popularity: 36 },
    { name: 'Liberal Parti (PL)', ideology: 'nationalist', popularity: 34 },
    { name: 'Brezilya Demokratik Hareketi (MDB)', ideology: 'center', popularity: 18 },
    { name: 'União Brasil', ideology: 'liberal', popularity: 12 },
  ],
  BGD: [
    { name: 'Bangladeş Milliyetçi Partisi (BNP)', ideology: 'nationalist', popularity: 38 },
    { name: 'Avami Birliği', ideology: 'center', popularity: 32 },
    { name: 'Cemaat-i İslami Bangladeş', ideology: 'religious', popularity: 18 },
    { name: 'Jatiya Partisi', ideology: 'liberal', popularity: 12 },
  ],
  RUS: [
    { name: 'Birleşik Rusya (Yedinaya Rossiya)', ideology: 'nationalist', popularity: 56 },
    { name: 'Rusya Federasyonu Komünist Partisi (KPRF)', ideology: 'socialist', popularity: 19 },
    { name: 'Rusya Liberal Demokrat Partisi (LDPR)', ideology: 'nationalist', popularity: 14 },
    { name: 'Adil Rusya — Gerçek İçin', ideology: 'center', popularity: 11 },
  ],
  ETH: [
    { name: 'Refah Partisi (Prosperity Party)', ideology: 'center', popularity: 54 },
    { name: 'Ulusal Amhara Hareketi (NaMA)', ideology: 'nationalist', popularity: 18 },
    { name: 'Etiyopya Sosyal Demokrat Partisi', ideology: 'socialist', popularity: 15 },
    { name: 'Oromo Federalist Kongresi', ideology: 'liberal', popularity: 13 },
  ],
  MEX: [
    { name: 'MORENA (Ulusal Yenilenme Hareketi)', ideology: 'socialist', popularity: 48 },
    { name: 'Ulusal Eylem Partisi (PAN)', ideology: 'center', popularity: 24 },
    { name: 'Kurumsal Devrimci Parti (PRI)', ideology: 'nationalist', popularity: 16 },
    { name: 'Yurttaş Hareketi (MC)', ideology: 'liberal', popularity: 12 },
  ],
  JPN: [
    { name: 'Liberal Demokrat Parti (LDP)', ideology: 'center', popularity: 41 },
    { name: 'Japonya Anayasal Demokrat Partisi (CDP)', ideology: 'liberal', popularity: 27 },
    { name: 'Nippon Ishin no Kai', ideology: 'nationalist', popularity: 18 },
    { name: 'Komeito', ideology: 'religious', popularity: 14 },
  ],
  EGY: [
    { name: 'Ulusun Geleceği Partisi (Mostaqbal Watan)', ideology: 'nationalist', popularity: 49 },
    { name: 'Cumhuriyetçi Halk Partisi', ideology: 'center', popularity: 21 },
    { name: 'El-Vefd Partisi', ideology: 'liberal', popularity: 16 },
    { name: 'El-Nur Partisi', ideology: 'religious', popularity: 14 },
  ],
  PHL: [
    { name: 'Partido Federal ng Pilipinas (PFP)', ideology: 'nationalist', popularity: 38 },
    { name: 'Lakas-CMD', ideology: 'center', popularity: 26 },
    { name: 'PDP-Laban', ideology: 'socialist', popularity: 20 },
    { name: 'Filipinler Liberal Partisi', ideology: 'liberal', popularity: 16 },
  ],
  COD: [
    { name: 'Demokrasi ve Sosyal İlerleme Birliği (UDPS)', ideology: 'center', popularity: 42 },
    { name: 'Kongo İçin Birlik (UNC)', ideology: 'liberal', popularity: 22 },
    { name: 'Birleşik Lumumba Partisi (PALU)', ideology: 'socialist', popularity: 19 },
    { name: 'Kalkınma İçin Ortak Cephe (FCC)', ideology: 'nationalist', popularity: 17 },
  ],
  VNM: [
    { name: 'Vietnam Komünist Partisi', ideology: 'socialist', popularity: 76 },
    { name: 'Vietnam Vatan Cephesi Reform Kanadı', ideology: 'center', popularity: 12 },
    { name: 'Vietnam Demokratik Bloku', ideology: 'liberal', popularity: 7 },
    { name: 'Ulusal Yenilik Hareketi', ideology: 'nationalist', popularity: 5 },
  ],
  IRN: [
    { name: 'İslami İran İstikrar Cephesi (Principlistler)', ideology: 'religious', popularity: 46 },
    { name: 'İslami İran Halk Birliği (Reformistler)', ideology: 'liberal', popularity: 24 },
    { name: 'İtidal ve Kalkınma Partisi', ideology: 'center', popularity: 18 },
    { name: 'İslami Koalisyon Partisi', ideology: 'nationalist', popularity: 12 },
  ],
  DEU: [
    { name: 'Hristiyan Demokrat Birliği (CDU/CSU)', ideology: 'center', popularity: 33 },
    { name: 'Almanya Sosyal Demokrat Partisi (SPD)', ideology: 'socialist', popularity: 24 },
    { name: 'Almanya İçin Alternatif (AfD)', ideology: 'nationalist', popularity: 22 },
    { name: 'Birlik 90 / Yeşiller', ideology: 'liberal', popularity: 21 },
  ],
  TZA: [
    { name: 'Chama Cha Mapinduzi (CCM)', ideology: 'center', popularity: 54 },
    { name: 'CHADEMA', ideology: 'liberal', popularity: 24 },
    { name: 'ACT-Wazalendo', ideology: 'socialist', popularity: 13 },
    { name: 'Civic United Front (CUF)', ideology: 'nationalist', popularity: 9 },
  ],
  THA: [
    { name: 'Pheu Thai Partisi', ideology: 'center', popularity: 35 },
    { name: 'Halk Partisi (Move Forward)', ideology: 'liberal', popularity: 32 },
    { name: 'Bhumjaithai Partisi', ideology: 'nationalist', popularity: 20 },
    { name: 'Birleşik Tayland Ulusu Partisi', ideology: 'religious', popularity: 13 },
  ],
  GBR: [
    { name: 'İşçi Partisi (Labour Party)', ideology: 'socialist', popularity: 36 },
    { name: 'Muhafazakâr Parti (Conservative)', ideology: 'center', popularity: 26 },
    { name: 'Reform UK', ideology: 'nationalist', popularity: 22 },
    { name: 'Liberal Demokratlar', ideology: 'liberal', popularity: 16 },
  ],
  FRA: [
    { name: 'Rönesans (Renaissance)', ideology: 'center', popularity: 28 },
    { name: 'Ulusal Birlik (Rassemblement National)', ideology: 'nationalist', popularity: 33 },
    { name: 'Boyun Eğmeyen Fransa (LFI)', ideology: 'socialist', popularity: 23 },
    { name: 'Cumhuriyetçiler (Les Républicains)', ideology: 'liberal', popularity: 16 },
  ],
  ZAF: [
    { name: 'Afrika Ulusal Kongresi (ANC)', ideology: 'socialist', popularity: 40 },
    { name: 'Demokratik İttifak (DA)', ideology: 'liberal', popularity: 24 },
    { name: 'uMkhonto weSizwe (MK)', ideology: 'nationalist', popularity: 20 },
    { name: 'Ekonomik Özgürlük Savaşçıları (EFF)', ideology: 'center', popularity: 16 },
  ],
  ITA: [
    { name: 'İtalya’nın Kardeşleri (Fratelli d’Italia)', ideology: 'nationalist', popularity: 34 },
    { name: 'Demokratik Parti (PD)', ideology: 'socialist', popularity: 26 },
    { name: 'Beş Yıldız Hareketi (M5S)', ideology: 'center', popularity: 21 },
    { name: 'Forza Italia', ideology: 'liberal', popularity: 19 },
  ],
  KEN: [
    { name: 'Birleşik Demokratik İttifak (UDA)', ideology: 'center', popularity: 43 },
    { name: 'Turuncu Demokratik Hareket (ODM)', ideology: 'socialist', popularity: 32 },
    { name: 'Wiper Demokratik Hareketi', ideology: 'liberal', popularity: 14 },
    { name: 'Jubilee Partisi', ideology: 'nationalist', popularity: 11 },
  ],
  MMR: [
    { name: 'Birlik Dayanışma ve Kalkınma Partisi (USDP)', ideology: 'nationalist', popularity: 44 },
    { name: 'Ulusal Demokrasi Birliği (NLD)', ideology: 'liberal', popularity: 34 },
    { name: 'Shan Ulusları Demokrasi Birliği', ideology: 'center', popularity: 12 },
    { name: 'Ulusal Birlik Partisi', ideology: 'socialist', popularity: 10 },
  ],
  COL: [
    { name: 'Tarihsel Pakt (Pacto Histórico)', ideology: 'socialist', popularity: 35 },
    { name: 'Demokratik Merkez (Centro Democrático)', ideology: 'nationalist', popularity: 27 },
    { name: 'Kolombiya Liberal Partisi', ideology: 'liberal', popularity: 21 },
    { name: 'Kolombiya Muhafazakâr Partisi', ideology: 'religious', popularity: 17 },
  ],
  SDN: [
    { name: 'Egemenlik Konseyi Ulusal Cephesi', ideology: 'nationalist', popularity: 45 },
    { name: 'Ümmet Partisi (Umma)', ideology: 'religious', popularity: 23 },
    { name: 'Demokratik Birlik Partisi (DUP)', ideology: 'center', popularity: 18 },
    { name: 'Sudan Kongre Partisi', ideology: 'liberal', popularity: 14 },
  ],
  UGA: [
    { name: 'Ulusal Direniş Hareketi (NRM)', ideology: 'nationalist', popularity: 52 },
    { name: 'Ulusal Birlik Platformu (NUP)', ideology: 'liberal', popularity: 26 },
    { name: 'Demokratik Değişim Forumu (FDC)', ideology: 'center', popularity: 13 },
    { name: 'Demokratik Parti (DP)', ideology: 'religious', popularity: 9 },
  ],
  KOR: [
    { name: 'Kore Demokratik Partisi (DPK)', ideology: 'liberal', popularity: 45 },
    { name: 'Halkın Gücü Partisi (PPP)', ideology: 'center', popularity: 40 },
    { name: 'Anavatanı Yeniden İnşa Partisi', ideology: 'socialist', popularity: 9 },
    { name: 'Yeni Reform Partisi', ideology: 'nationalist', popularity: 6 },
  ],
  DZA: [
    { name: 'Ulusal Kurtuluş Cephesi (FLN)', ideology: 'nationalist', popularity: 42 },
    { name: 'Ulusal Demokratik Ralli (RND)', ideology: 'center', popularity: 25 },
    { name: 'Barış Toplumu Hareketi (MSP)', ideology: 'religious', popularity: 20 },
    { name: 'Sosyalist Güçler Cephesi (FFS)', ideology: 'socialist', popularity: 13 },
  ],
  IRQ: [
    { name: 'Koordinasyon Çerçevesi (Devlet Hukuku)', ideology: 'religious', popularity: 36 },
    { name: 'Takaddüm Partisi', ideology: 'center', popularity: 24 },
    { name: 'Kürdistan Demokrat Partisi (KDP)', ideology: 'nationalist', popularity: 22 },
    { name: 'Irak Ulusal Hikmet Akımı', ideology: 'liberal', popularity: 18 },
  ],
  ESP: [
    { name: 'İspanyol Sosyalist İşçi Partisi (PSOE)', ideology: 'socialist', popularity: 34 },
    { name: 'Halk Partisi (Partido Popular)', ideology: 'center', popularity: 35 },
    { name: 'Vox', ideology: 'nationalist', popularity: 16 },
    { name: 'Sumar', ideology: 'liberal', popularity: 15 },
  ],
  ARG: [
    { name: 'Özgürlük İlerliyor (La Libertad Avanza)', ideology: 'liberal', popularity: 39 },
    { name: 'Vatan Birliği (Peronist Cephe)', ideology: 'socialist', popularity: 34 },
    { name: 'Cumhuriyetçi Teklif (PRO)', ideology: 'center', popularity: 16 },
    { name: 'Radikal Sivil Birlik (UCR)', ideology: 'nationalist', popularity: 11 },
  ],
  AFG: [
    { name: 'Afganistan İslam Emirliği Şurası', ideology: 'religious', popularity: 62 },
    { name: 'Cemiyet-i İslami', ideology: 'nationalist', popularity: 16 },
    { name: 'Afgan Millî Cephesi', ideology: 'center', popularity: 12 },
    { name: 'Hizb-i Vahdet', ideology: 'socialist', popularity: 10 },
  ],
  YEM: [
    { name: 'Genel Halk Kongresi (GPC)', ideology: 'center', popularity: 38 },
    { name: 'El-İslah Partisi', ideology: 'religious', popularity: 28 },
    { name: 'Ensarullah Hareketi', ideology: 'nationalist', popularity: 21 },
    { name: 'Yemen Sosyalist Partisi', ideology: 'socialist', popularity: 13 },
  ],
  CAN: [
    { name: 'Kanada Liberal Partisi', ideology: 'liberal', popularity: 35 },
    { name: 'Kanada Muhafazakâr Partisi', ideology: 'center', popularity: 38 },
    { name: 'Yeni Demokrat Parti (NDP)', ideology: 'socialist', popularity: 17 },
    { name: 'Bloc Québécois', ideology: 'nationalist', popularity: 10 },
  ],
  AGO: [
    { name: 'MPLA (Angola Kurtuluş Halk Hareketi)', ideology: 'socialist', popularity: 52 },
    { name: 'UNITA', ideology: 'center', popularity: 36 },
    { name: 'Sosyal Yenilenme Partisi (PRS)', ideology: 'liberal', popularity: 7 },
    { name: 'FNLA', ideology: 'nationalist', popularity: 5 },
  ],
  UKR: [
    { name: 'Halkın Hizmetkârı (Sluha Narodu)', ideology: 'center', popularity: 45 },
    { name: 'Avrupa Dayanışması', ideology: 'nationalist', popularity: 24 },
    { name: 'Anavatan (Batkivşçina)', ideology: 'socialist', popularity: 17 },
    { name: 'Ses (Holos)', ideology: 'liberal', popularity: 14 },
  ],
  MAR: [
    { name: 'Ulusal Bağımsızlar Birliği (RNI)', ideology: 'liberal', popularity: 34 },
    { name: 'İstiklal Partisi', ideology: 'nationalist', popularity: 26 },
    { name: 'Özgünlük ve Modernite Partisi (PAM)', ideology: 'center', popularity: 23 },
    { name: 'Adalet ve Kalkınma Partisi (PJD)', ideology: 'religious', popularity: 17 },
  ],
  POL: [
    { name: 'Sivil Koalisyon (KO)', ideology: 'center', popularity: 35 },
    { name: 'Hukuk ve Adalet (PiS)', ideology: 'nationalist', popularity: 34 },
    { name: 'Üçüncü Yol (Polonya 2050 / PSL)', ideology: 'liberal', popularity: 16 },
    { name: 'Yeni Sol (Nowa Lewica)', ideology: 'socialist', popularity: 15 },
  ],
  UZB: [
    { name: 'Özbekistan Liberal Demokrat Partisi (OʻzLiDeP)', ideology: 'liberal', popularity: 48 },
    { name: 'Millî Şahlanış Demokrat Partisi', ideology: 'nationalist', popularity: 22 },
    { name: 'Özbekistan Halk Demokratik Partisi', ideology: 'socialist', popularity: 16 },
    { name: 'Adalet Sosyal Demokrat Partisi', ideology: 'center', popularity: 14 },
  ],
  MOZ: [
    { name: 'FRELIMO (Mozambik Kurtuluş Cephesi)', ideology: 'socialist', popularity: 56 },
    { name: 'RENAMO', ideology: 'center', popularity: 22 },
    { name: 'PODEMOS', ideology: 'nationalist', popularity: 14 },
    { name: 'MDM (Mozambik Demokratik Hareketi)', ideology: 'liberal', popularity: 8 },
  ],
  MYS: [
    { name: 'Halkın Adaleti Partisi (PKR / PH)', ideology: 'liberal', popularity: 38 },
    { name: 'Birleşik Malay Ulusal Örgütü (UMNO)', ideology: 'center', popularity: 25 },
    { name: 'Malezya İslam Partisi (PAS)', ideology: 'religious', popularity: 24 },
    { name: 'Bersatu', ideology: 'nationalist', popularity: 13 },
  ],
  GHA: [
    { name: 'Ulusal Demokratik Kongre (NDC)', ideology: 'socialist', popularity: 48 },
    { name: 'Yeni Vatansever Parti (NPP)', ideology: 'center', popularity: 42 },
    { name: 'Kongre Halk Partisi (CPP)', ideology: 'nationalist', popularity: 6 },
    { name: 'İlerici Halk Partisi (PPP)', ideology: 'liberal', popularity: 4 },
  ],
  SAU: [
    { name: 'Suud Kraliyet Divanı ve Şura Konseyi', ideology: 'religious', popularity: 72 },
    { name: 'Vizyon 2030 Reform Bloğu', ideology: 'center', popularity: 16 },
    { name: 'Hicaz Ticaret Loncaları', ideology: 'liberal', popularity: 7 },
    { name: 'Necd Muhafazakâr Meclisi', ideology: 'nationalist', popularity: 5 },
  ],
  PER: [
    { name: 'Özgür Peru (Perú Libre)', ideology: 'socialist', popularity: 28 },
    { name: 'Halk Gücü (Fuerza Popular)', ideology: 'nationalist', popularity: 29 },
    { name: 'Halk Yenilenmesi', ideology: 'religious', popularity: 23 },
    { name: 'İlerleme İçin İttifak (APP)', ideology: 'center', popularity: 20 },
  ],
  MDG: [
    { name: 'TGV (Genç Madagaskarlılar)', ideology: 'center', popularity: 46 },
    { name: 'TIM (Madagaskar’ı Seviyorum)', ideology: 'liberal', popularity: 26 },
    { name: 'Firaisankina Koalisyonu', ideology: 'socialist', popularity: 16 },
    { name: 'MTS', ideology: 'nationalist', popularity: 12 },
  ],
  CIV: [
    { name: 'Demokrasi ve Barış İçin Houphouëtist Birlik (RHDP)', ideology: 'center', popularity: 52 },
    { name: 'Fildişi Sahili Demokratik Partisi (PDCI)', ideology: 'liberal', popularity: 24 },
    { name: 'Afrika Halkları Partisi (PPA-CI)', ideology: 'socialist', popularity: 16 },
    { name: 'Fildişi Halk Cephesi (FPI)', ideology: 'nationalist', popularity: 8 },
  ],
  CMR: [
    { name: 'Kamerun Halk Demokratik Hareketi (CPDM)', ideology: 'center', popularity: 55 },
    { name: 'Kamerun Yeniden Doğuş Hareketi (MRC)', ideology: 'liberal', popularity: 21 },
    { name: 'Sosyal Demokratik Cephe (SDF)', ideology: 'socialist', popularity: 14 },
    { name: 'Ulusal Demokrasi ve İlerleme Birliği', ideology: 'nationalist', popularity: 10 },
  ],
  NPL: [
    { name: 'Nepal Kongresi', ideology: 'center', popularity: 33 },
    { name: 'Nepal Komünist Partisi (UML)', ideology: 'socialist', popularity: 32 },
    { name: 'Maoist Merkez Partisi', ideology: 'nationalist', popularity: 19 },
    { name: 'Rastriya Swatantra Partisi', ideology: 'liberal', popularity: 16 },
  ],
  NER: [
    { name: 'Vatanı Koruma Ulusal Konseyi (CNSP)', ideology: 'nationalist', popularity: 48 },
    { name: 'Nijer Demokrasi ve Sosyalizm Partisi (PNDS)', ideology: 'socialist', popularity: 24 },
    { name: 'Nijer Demokratik Hareketi (MODEN)', ideology: 'center', popularity: 16 },
    { name: 'Toplumsal Kalkınma İçin Ulusal Hareket', ideology: 'liberal', popularity: 12 },
  ],
  VEN: [
    { name: 'Venezuela Birleşik Sosyalist Partisi (PSUV)', ideology: 'socialist', popularity: 44 },
    { name: 'Üniter Platform (Vente Venezuela / MUD)', ideology: 'liberal', popularity: 38 },
    { name: 'Önce Adalet (Primero Justicia)', ideology: 'center', popularity: 11 },
    { name: 'Halk İradesi', ideology: 'nationalist', popularity: 7 },
  ],
  AUS: [
    { name: 'Avustralya İşçi Partisi (ALP)', ideology: 'socialist', popularity: 37 },
    { name: 'Avustralya Liberal Partisi', ideology: 'center', popularity: 35 },
    { name: 'Avustralya Yeşilleri', ideology: 'liberal', popularity: 15 },
    { name: 'Ulusal Parti', ideology: 'nationalist', popularity: 13 },
  ],
  PRK: [
    { name: 'Kore İşçi Partisi', ideology: 'socialist', popularity: 82 },
    { name: 'Kore Sosyal Demokrat Partisi', ideology: 'center', popularity: 10 },
    { name: 'Chondoist Chongu Partisi', ideology: 'religious', popularity: 5 },
    { name: 'Askerî Savunma Komitesi Kanadı', ideology: 'nationalist', popularity: 3 },
  ],
  SYR: [
    { name: 'Suriye Ulusal Geçiş ve İnşa Cephesi', ideology: 'center', popularity: 44 },
    { name: 'Suriye Demokratik Halk Hareketi', ideology: 'liberal', popularity: 22 },
    { name: 'Şam Muhafazakâr Birliği', ideology: 'religious', popularity: 20 },
    { name: 'Arap Sosyalist Baas Kalıntı Kanadı', ideology: 'nationalist', popularity: 14 },
  ],
  MLI: [
    { name: 'Mali Dayanışma ve Adalet Partisi (ADEMA)', ideology: 'center', popularity: 38 },
    { name: 'Mali İçin Birlik (RPM)', ideology: 'socialist', popularity: 26 },
    { name: 'Vatansever Yenilenme Cephesi', ideology: 'nationalist', popularity: 22 },
    { name: 'Demokrasi İçin Cumhuriyet Birliği', ideology: 'liberal', popularity: 14 },
  ],
  BFA: [
    { name: 'Vatansever Koruma ve Restorasyon Hareketi', ideology: 'nationalist', popularity: 46 },
    { name: 'İlerleme İçin Halk Hareketi (MPP)', ideology: 'socialist', popularity: 24 },
    { name: 'Demokrasi ve İlerleme Kongresi (CDP)', ideology: 'center', popularity: 18 },
    { name: 'İlerleme ve Değişim Birliği (UPC)', ideology: 'liberal', popularity: 12 },
  ],
  LKA: [
    { name: 'Ulusal Halk Gücü (NPP / JVP)', ideology: 'socialist', popularity: 44 },
    { name: 'Samagi Jana Balawegaya (SJB)', ideology: 'center', popularity: 28 },
    { name: 'Birleşik Ulusal Parti (UNP)', ideology: 'liberal', popularity: 16 },
    { name: 'Sri Lanka Podujana Peramuna (SLPP)', ideology: 'nationalist', popularity: 12 },
  ],
  MWI: [
    { name: 'Malavi Kongre Partisi (MCP)', ideology: 'center', popularity: 41 },
    { name: 'Demokratik İlerici Parti (DPP)', ideology: 'nationalist', popularity: 32 },
    { name: 'Birleşik Dönüşüm Hareketi (UTM)', ideology: 'liberal', popularity: 16 },
    { name: 'Birleşik Demokratik Cephe (UDF)', ideology: 'socialist', popularity: 11 },
  ],
  ZMB: [
    { name: 'Ulusal Kalkınma İçin Birleşik Parti (UPND)', ideology: 'liberal', popularity: 48 },
    { name: 'Vatansever Cephe (PF)', ideology: 'socialist', popularity: 32 },
    { name: 'Demokrasi ve Kalkınma Forumu (FDD)', ideology: 'center', popularity: 11 },
    { name: 'Sosyalist Parti Zambiya', ideology: 'nationalist', popularity: 9 },
  ],
  TCD: [
    { name: 'Vatansever Kurtuluş Hareketi (MPS)', ideology: 'nationalist', popularity: 51 },
    { name: 'Dönüşümcüler Partisi (Les Transformateurs)', ideology: 'liberal', popularity: 24 },
    { name: 'Demokrasi ve Yenilenme İçin Ulusal Birlik', ideology: 'center', popularity: 15 },
    { name: 'Çad Sosyalist Eylem Partisi', ideology: 'socialist', popularity: 10 },
  ],
  KAZ: [
    { name: 'Amanat Partisi', ideology: 'center', popularity: 54 },
    { name: 'Ak Jol Demokratik Partisi', ideology: 'liberal', popularity: 18 },
    { name: 'Kazakistan Halk Partisi (QHP)', ideology: 'socialist', popularity: 15 },
    { name: 'Auyl Halk Demokratik Vatansever Partisi', ideology: 'nationalist', popularity: 13 },
  ],
  SOM: [
    { name: 'Barış ve Kalkınma Birliği (UPD)', ideology: 'center', popularity: 42 },
    { name: 'Nabad & Nolol Partisi', ideology: 'nationalist', popularity: 26 },
    { name: 'Himilo Qaran', ideology: 'liberal', popularity: 18 },
    { name: 'İslami Dayanışma Forumu', ideology: 'religious', popularity: 14 },
  ],
  CHL: [
    { name: 'Geniş Cephe (Frente Amplio)', ideology: 'socialist', popularity: 34 },
    { name: 'Cumhuriyetçi Parti (Partido Republicano)', ideology: 'nationalist', popularity: 29 },
    { name: 'Bağımsız Demokratik Birlik (UDI)', ideology: 'center', popularity: 21 },
    { name: 'Ulusal Yenilenme (RN)', ideology: 'liberal', popularity: 16 },
  ],
  SEN: [
    { name: 'PASTEF (Çalışma, Etik ve Kardeşlik İçin Vatanseverler)', ideology: 'socialist', popularity: 49 },
    { name: 'Cumhuriyet İçin İttifak (APR)', ideology: 'center', popularity: 25 },
    { name: 'Senegal Demokratik Partisi (PDS)', ideology: 'liberal', popularity: 16 },
    { name: 'Taxawu Sénégal', ideology: 'nationalist', popularity: 10 },
  ],
  GTM: [
    { name: 'Movimiento Semilla', ideology: 'liberal', popularity: 40 },
    { name: 'Ulusal Umut Birliği (UNE)', ideology: 'center', popularity: 26 },
    { name: 'Vamos', ideology: 'nationalist', popularity: 20 },
    { name: 'Valor', ideology: 'religious', popularity: 14 },
  ],
  ROU: [
    { name: 'Sosyal Demokrat Parti (PSD)', ideology: 'socialist', popularity: 31 },
    { name: 'Ulusal Liberal Parti (PNL)', ideology: 'center', popularity: 22 },
    { name: 'Rumenlerin Birliği İçin İttifak (AUR)', ideology: 'nationalist', popularity: 26 },
    { name: 'Romanya’yı Kurtar Birliği (USR)', ideology: 'liberal', popularity: 21 },
  ],
  NLD: [
    { name: 'Özgürlük Partisi (PVV)', ideology: 'nationalist', popularity: 28 },
    { name: 'Yeşil Sol – İşçi Partisi (GroenLinks-PvdA)', ideology: 'socialist', popularity: 25 },
    { name: 'Özgürlük ve Demokrasi İçin Halk Partisi (VVD)', ideology: 'liberal', popularity: 24 },
    { name: 'Yeni Sosyal Sözleşme (NSC)', ideology: 'center', popularity: 23 },
  ],
  ECU: [
    { name: 'Ulusal Demokratik Eylem (ADN)', ideology: 'center', popularity: 42 },
    { name: 'Yurttaş Devrimi Hareketi (RC5)', ideology: 'socialist', popularity: 36 },
    { name: 'Hristiyan Sosyal Parti (PSC)', ideology: 'religious', popularity: 12 },
    { name: 'Pachakutik', ideology: 'nationalist', popularity: 10 },
  ],
  KHM: [
    { name: 'Kamboçya Halk Partisi (CPP)', ideology: 'center', popularity: 68 },
    { name: 'FUNCINPEC', ideology: 'nationalist', popularity: 14 },
    { name: 'Mum Işığı Partisi (Candlelight)', ideology: 'liberal', popularity: 12 },
    { name: 'Halk İradesi Partisi', ideology: 'socialist', popularity: 6 },
  ],
  ZWE: [
    { name: 'ZANU-PF', ideology: 'nationalist', popularity: 54 },
    { name: 'Değişim İçin Yurttaş Koalisyonu (CCC)', ideology: 'liberal', popularity: 33 },
    { name: 'Demokratik Değişim Hareketi (MDC)', ideology: 'center', popularity: 8 },
    { name: 'ZAPU', ideology: 'socialist', popularity: 5 },
  ],
  GIN: [
    { name: 'Gine Halkının Birliği (RPG)', ideology: 'socialist', popularity: 40 },
    { name: 'Gine Demokratik Güçler Birliği (UFDG)', ideology: 'liberal', popularity: 32 },
    { name: 'Cumhuriyetçi Güçler Birliği (UFR)', ideology: 'center', popularity: 16 },
    { name: 'Ulusal Uzlaşma ve Kalkınma Komitesi', ideology: 'nationalist', popularity: 12 },
  ],
  BEN: [
    { name: 'Yenilenme İçin İlerici Birlik (UPR)', ideology: 'center', popularity: 46 },
    { name: 'Cumhuriyetçi Blok (BR)', ideology: 'liberal', popularity: 28 },
    { name: 'Demokratlar (Les Démocrates)', ideology: 'socialist', popularity: 18 },
    { name: 'Yükselen Benin İttifakı', ideology: 'nationalist', popularity: 8 },
  ],
  RWA: [
    { name: 'Ruanda Vatansever Cephesi (RPF)', ideology: 'center', popularity: 69 },
    { name: 'Sosyal Demokrat Parti (PSD)', ideology: 'socialist', popularity: 13 },
    { name: 'Ruanda Liberal Partisi (PL)', ideology: 'liberal', popularity: 10 },
    { name: 'Demokratik Yeşil Parti', ideology: 'nationalist', popularity: 8 },
  ],
  BDI: [
    { name: 'CNDD-FDD', ideology: 'nationalist', popularity: 58 },
    { name: 'Özgürlük İçin Ulusal Kongre (CNL)', ideology: 'liberal', popularity: 24 },
    { name: 'UPRONA', ideology: 'center', popularity: 11 },
    { name: 'FRODEBU', ideology: 'socialist', popularity: 7 },
  ],
  BOL: [
    { name: 'Sosyalizm Hareketi (MAS)', ideology: 'socialist', popularity: 44 },
    { name: 'Yurttaş Topluluğu (Comunidad Ciudadana)', ideology: 'center', popularity: 30 },
    { name: 'Creemos', ideology: 'nationalist', popularity: 16 },
    { name: 'Devrimci Sol Cephe', ideology: 'liberal', popularity: 10 },
  ],
  SSD: [
    { name: 'Sudan Halk Kurtuluş Hareketi (SPLM)', ideology: 'nationalist', popularity: 54 },
    { name: 'SPLM-IO (Muhalefet Kanadı)', ideology: 'socialist', popularity: 25 },
    { name: 'Güney Sudan Muhalefet İttifakı (SSOA)', ideology: 'center', popularity: 12 },
    { name: 'Ulusal Demokratik İttifak', ideology: 'liberal', popularity: 9 },
  ],
  TUN: [
    { name: '25 Temmuz Halk Hareketi', ideology: 'nationalist', popularity: 44 },
    { name: 'Nahda Hareketi (Ennahda)', ideology: 'religious', popularity: 24 },
    { name: 'Özgür Anayasa Partisi (PDL)', ideology: 'center', popularity: 18 },
    { name: 'Demokratik Akım', ideology: 'liberal', popularity: 14 },
  ],
  HTI: [
    { name: 'PHTK (Haiti Tèt Kale Partisi)', ideology: 'center', popularity: 36 },
    { name: 'Fanmi Lavalas', ideology: 'socialist', popularity: 28 },
    { name: 'Pitit Desalin', ideology: 'nationalist', popularity: 20 },
    { name: 'OPL (Mücadeleci Halk Örgütü)', ideology: 'liberal', popularity: 16 },
  ],
  BEL: [
    { name: 'Yeni Flaman İttifakı (N-VA)', ideology: 'nationalist', popularity: 28 },
    { name: 'Vlaams Belang', ideology: 'nationalist', popularity: 22 },
    { name: 'Reformcu Hareket (MR)', ideology: 'liberal', popularity: 26 },
    { name: 'Sosyalist Parti (PS / Vooruit)', ideology: 'socialist', popularity: 24 },
  ],
  DOM: [
    { name: 'Modern Devrimci Parti (PRM)', ideology: 'center', popularity: 50 },
    { name: 'Halk Gücü (Fuerza del Pueblo)', ideology: 'nationalist', popularity: 25 },
    { name: 'Dominik Kurtuluş Partisi (PLD)', ideology: 'socialist', popularity: 17 },
    { name: 'Sosyal Hristiyan Reformist Parti', ideology: 'religious', popularity: 8 },
  ],
  JOR: [
    { name: 'İslami Eylem Cephesi (IAF)', ideology: 'religious', popularity: 34 },
    { name: 'Ulusal Şart Partisi (Mithaq)', ideology: 'center', popularity: 32 },
    { name: 'İrade Partisi (Eradeh)', ideology: 'liberal', popularity: 20 },
    { name: 'Ürdün Ulusal Birliği', ideology: 'nationalist', popularity: 14 },
  ],
  ARE: [
    { name: 'Federal Ulusal Konsey Birliği', ideology: 'center', popularity: 66 },
    { name: 'Emirlikler Kalkınma ve Ticaret Bloğu', ideology: 'liberal', popularity: 18 },
    { name: 'Körfez Gelenek Meclisi', ideology: 'religious', popularity: 10 },
    { name: 'Vatansever Emirlikler Hareketi', ideology: 'nationalist', popularity: 6 },
  ],
  HND: [
    { name: 'Özgürlük ve Yeniden Kuruluş Partisi (LIBRE)', ideology: 'socialist', popularity: 42 },
    { name: 'Honduras Ulusal Partisi (PNH)', ideology: 'nationalist', popularity: 30 },
    { name: 'Honduras Liberal Partisi (PLH)', ideology: 'liberal', popularity: 20 },
    { name: 'Kurtarıcı Parti (PSH)', ideology: 'center', popularity: 8 },
  ],
  TJK: [
    { name: 'Tacikistan Halk Demokratik Partisi (PDPT)', ideology: 'center', popularity: 62 },
    { name: 'Tacikistan Tarım Partisi', ideology: 'nationalist', popularity: 15 },
    { name: 'Ekonomik Reform Partisi', ideology: 'liberal', popularity: 13 },
    { name: 'Tacikistan Komünist Partisi', ideology: 'socialist', popularity: 10 },
  ],
  PNG: [
    { name: 'Pangu Pati', ideology: 'center', popularity: 44 },
    { name: 'Halkın Ulusal Kongresi (PNC)', ideology: 'nationalist', popularity: 24 },
    { name: 'Birleşik Kaynaklar Partisi', ideology: 'liberal', popularity: 18 },
    { name: 'Ulusal İttifak Partisi', ideology: 'socialist', popularity: 14 },
  ],
  CUB: [
    { name: 'Küba Komünist Partisi (PCC)', ideology: 'socialist', popularity: 74 },
    { name: 'Küba Demokrasi Hareketi', ideology: 'liberal', popularity: 11 },
    { name: 'Küba Hristiyan Kurtuluş Hareketi', ideology: 'religious', popularity: 8 },
    { name: 'Vatansever Reform Birliği', ideology: 'center', popularity: 7 },
  ],
  SWE: [
    { name: 'Ilımlı Parti (Moderaterna)', ideology: 'center', popularity: 28 },
    { name: 'İsveç Sosyal Demokrat Partisi (SAP)', ideology: 'socialist', popularity: 34 },
    { name: 'İsveç Demokratları (SD)', ideology: 'nationalist', popularity: 22 },
    { name: 'Merkez Partisi (Centerpartiet)', ideology: 'liberal', popularity: 16 },
  ],
  CZE: [
    { name: 'SPOLU (Sivil Demokratlar / TOP 09)', ideology: 'center', popularity: 32 },
    { name: 'ANO 2011', ideology: 'nationalist', popularity: 36 },
    { name: 'Belediye Başkanları ve Bağımsızlar (STAN)', ideology: 'liberal', popularity: 18 },
    { name: 'Çek Korsan Partisi', ideology: 'socialist', popularity: 14 },
  ],
  AZE: [
    { name: 'Yeni Azerbaycan Partisi (YAP)', ideology: 'center', popularity: 58 },
    { name: 'Vatandaş Dayanışması Partisi', ideology: 'nationalist', popularity: 16 },
    { name: 'Müsavat Partisi', ideology: 'liberal', popularity: 14 },
    { name: 'Bütün Azerbaycan Halk Cephesi Partisi', ideology: 'socialist', popularity: 12 },
  ],
  PRT: [
    { name: 'Demokratik İttifak (AD / PSD)', ideology: 'center', popularity: 34 },
    { name: 'Sosyalist Parti (PS)', ideology: 'socialist', popularity: 32 },
    { name: 'Chega!', ideology: 'nationalist', popularity: 21 },
    { name: 'Liberal Girişim (IL)', ideology: 'liberal', popularity: 13 },
  ],
  TGO: [
    { name: 'Cumhuriyet İçin Birlik (UNIR)', ideology: 'center', popularity: 54 },
    { name: 'Değişim İçin Ulusal İttifak (ANC)', ideology: 'liberal', popularity: 20 },
    { name: 'Togo Dinamiği (DMK)', ideology: 'socialist', popularity: 15 },
    { name: 'Değişim Güçleri Birliği', ideology: 'nationalist', popularity: 11 },
  ],
  GRC: [
    { name: 'Yeni Demokrasi (Nea Dimokratia)', ideology: 'center', popularity: 39 },
    { name: 'PASOK — Değişim Hareketi', ideology: 'socialist', popularity: 24 },
    { name: 'SYRIZA', ideology: 'liberal', popularity: 20 },
    { name: 'Yunan Çözümü (Elliniki Lisi)', ideology: 'nationalist', popularity: 17 },
  ],
  ISR: [
    { name: 'Likud', ideology: 'nationalist', popularity: 34 },
    { name: 'Yesh Atid (Gelecek Var)', ideology: 'liberal', popularity: 27 },
    { name: 'Ulusal Birlik (HaMahane HaMamlakhti)', ideology: 'center', popularity: 23 },
    { name: 'Shas', ideology: 'religious', popularity: 16 },
  ],
  HUN: [
    { name: 'Fidesz — Macar Yurttaş Birliği', ideology: 'nationalist', popularity: 48 },
    { name: 'Tisza Partisi (Saygı ve Özgürlük)', ideology: 'center', popularity: 32 },
    { name: 'Demokratik Koalisyon (DK)', ideology: 'socialist', popularity: 11 },
    { name: 'Mi Hazánk (Vatanımız Hareketi)', ideology: 'religious', popularity: 9 },
  ],
  AUT: [
    { name: 'Avusturya Özgürlük Partisi (FPÖ)', ideology: 'nationalist', popularity: 32 },
    { name: 'Avusturya Halk Partisi (ÖVP)', ideology: 'center', popularity: 28 },
    { name: 'Avusturya Sosyal Demokrat Partisi (SPÖ)', ideology: 'socialist', popularity: 24 },
    { name: 'NEOS — Yeni Avusturya', ideology: 'liberal', popularity: 16 },
  ],
  CHE: [
    { name: 'İsviçre Halk Partisi (SVP/UDC)', ideology: 'nationalist', popularity: 31 },
    { name: 'İsviçre Sosyal Demokrat Partisi (SP/PS)', ideology: 'socialist', popularity: 23 },
    { name: 'Merkez (Die Mitte / Le Centre)', ideology: 'center', popularity: 24 },
    { name: 'FDP Liberaller', ideology: 'liberal', popularity: 22 },
  ],
  SLE: [
    { name: 'Sierra Leone Halk Partisi (SLPP)', ideology: 'center', popularity: 51 },
    { name: 'Tüm Halklar Kongresi (APC)', ideology: 'nationalist', popularity: 39 },
    { name: 'Ulusal Büyük Koalisyon (NGC)', ideology: 'liberal', popularity: 6 },
    { name: 'PMDC', ideology: 'socialist', popularity: 4 },
  ],
  BLR: [
    { name: 'Belaya Rus Partisi', ideology: 'nationalist', popularity: 58 },
    { name: 'Belarus Komünist Partisi', ideology: 'socialist', popularity: 18 },
    { name: 'Belarus Liberal Demokrat Partisi', ideology: 'liberal', popularity: 13 },
    { name: 'Cumhuriyetçi Emek ve Adalet Partisi', ideology: 'center', popularity: 11 },
  ],
  LAO: [
    { name: 'Lao Halkın Devrimci Partisi (LPRP)', ideology: 'socialist', popularity: 75 },
    { name: 'Ulusal İnşa Cephesi', ideology: 'center', popularity: 12 },
    { name: 'Laos Özgürlük Hareketi', ideology: 'liberal', popularity: 8 },
    { name: 'Kraliyet Gelenek Grubu', ideology: 'nationalist', popularity: 5 },
  ],
  TKM: [
    { name: 'Türkmenistan Demokratik Partisi', ideology: 'center', popularity: 64 },
    { name: 'Sanayiciler ve Girişimciler Partisi', ideology: 'liberal', popularity: 16 },
    { name: 'Türkmenistan Tarım Partisi', ideology: 'nationalist', popularity: 12 },
    { name: 'Vatansever Aydınlar Birliği', ideology: 'socialist', popularity: 8 },
  ],
  LBY: [
    { name: 'Ulusal Güçler İttifakı', ideology: 'liberal', popularity: 36 },
    { name: 'Adalet ve İnşa Partisi', ideology: 'religious', popularity: 24 },
    { name: 'Libya Ulusal Hareketi', ideology: 'nationalist', popularity: 24 },
    { name: 'El-Vatan Partisi', ideology: 'center', popularity: 16 },
  ],
  KGZ: [
    { name: 'Ata-Jurt Kırgızistan', ideology: 'nationalist', popularity: 41 },
    { name: 'Ishenim Partisi', ideology: 'center', popularity: 25 },
    { name: 'Yntymak', ideology: 'liberal', popularity: 19 },
    { name: 'Butun Kırgızistan', ideology: 'socialist', popularity: 15 },
  ],
  NIC: [
    { name: 'Sandinista Ulusal Kurtuluş Cephesi (FSLN)', ideology: 'socialist', popularity: 58 },
    { name: 'Anayasalcı Liberal Parti (PLC)', ideology: 'liberal', popularity: 18 },
    { name: 'Bağımsız Liberal Parti (PLI)', ideology: 'center', popularity: 14 },
    { name: 'Nikaragua Muhafazakâr Partisi', ideology: 'religious', popularity: 10 },
  ],
  PRY: [
    { name: 'Colorado Partisi (ANR)', ideology: 'nationalist', popularity: 48 },
    { name: 'Otantik Radikal Liberal Parti (PLRA)', ideology: 'liberal', popularity: 30 },
    { name: 'Ulusal Haçlı Partisi', ideology: 'center', popularity: 13 },
    { name: 'Guasú Cephesi', ideology: 'socialist', popularity: 9 },
  ],
  BGR: [
    { name: 'GERB — SDS', ideology: 'center', popularity: 34 },
    { name: 'Değişime Devam (PP-DB)', ideology: 'liberal', popularity: 24 },
    { name: 'Vazrazhdane (Uyanış)', ideology: 'nationalist', popularity: 22 },
    { name: 'Bulgaristan Sosyalist Partisi (BSP)', ideology: 'socialist', popularity: 20 },
  ],
  SRB: [
    { name: 'Sırp İlerleme Partisi (SNS)', ideology: 'nationalist', popularity: 47 },
    { name: 'Sırbistan Şiddete Karşı (SPN)', ideology: 'liberal', popularity: 27 },
    { name: 'Sırbistan Sosyalist Partisi (SPS)', ideology: 'socialist', popularity: 15 },
    { name: 'NADA Koalisyonu', ideology: 'center', popularity: 11 },
  ],
  COG: [
    { name: 'Kongo İşçi Partisi (PCT)', ideology: 'socialist', popularity: 56 },
    { name: 'Panafrican Sosyal Demokrasi Birliği (UPADS)', ideology: 'center', popularity: 22 },
    { name: 'Kongo Hümanist Demokratlar Birliği', ideology: 'liberal', popularity: 13 },
    { name: 'Demokrasi İçin Birlik', ideology: 'nationalist', popularity: 9 },
  ],
  SLV: [
    { name: 'Yeni Fikirler (Nuevas Ideas)', ideology: 'nationalist', popularity: 64 },
    { name: 'ARENA (Milliyetçi Cumhuriyetçi İttifak)', ideology: 'center', popularity: 15 },
    { name: 'FMLN', ideology: 'socialist', popularity: 12 },
    { name: 'GANA (Ulusal Birlik İçin Büyük İttifak)', ideology: 'liberal', popularity: 9 },
  ],
  DNK: [
    { name: 'Danimarka Sosyal Demokratları', ideology: 'socialist', popularity: 32 },
    { name: 'Venstre (Liberal Parti)', ideology: 'liberal', popularity: 24 },
    { name: 'Ilımlılar (Moderaterne)', ideology: 'center', popularity: 22 },
    { name: 'Danimarka Demokratları', ideology: 'nationalist', popularity: 22 },
  ],
  SGP: [
    { name: 'Halkın Eylem Partisi (PAP)', ideology: 'center', popularity: 61 },
    { name: 'Singapur İşçi Partisi (WP)', ideology: 'socialist', popularity: 21 },
    { name: 'Singapur İlerleme Partisi (PSP)', ideology: 'liberal', popularity: 12 },
    { name: 'Singapur Demokratik Partisi (SDP)', ideology: 'nationalist', popularity: 6 },
  ],
  LBN: [
    { name: 'Özgür Yurtsever Hareket (FPM)', ideology: 'nationalist', popularity: 28 },
    { name: 'Lübnan Güçleri (Lebanese Forces)', ideology: 'center', popularity: 27 },
    { name: 'Emel & Direniş Bloğu', ideology: 'religious', popularity: 25 },
    { name: 'İlerici Sosyalist Parti (PSP)', ideology: 'socialist', popularity: 20 },
  ],
  LBR: [
    { name: 'Birlik Partisi (Unity Party)', ideology: 'center', popularity: 48 },
    { name: 'Demokratik Değişim Kongresi (CDC)', ideology: 'nationalist', popularity: 36 },
    { name: 'Özgürlük Partisi', ideology: 'liberal', popularity: 9 },
    { name: 'Alternatif Ulusal Kongre', ideology: 'socialist', popularity: 7 },
  ],
  CAF: [
    { name: 'Birleşik Kalpler Hareketi (MCU)', ideology: 'center', popularity: 52 },
    { name: 'Orta Afrika’nın Yenilenmesi İçin Birlik (URCA)', ideology: 'liberal', popularity: 21 },
    { name: 'Orta Afrika Halkının Kurtuluş Hareketi (MLPC)', ideology: 'socialist', popularity: 16 },
    { name: 'Kwa Na Kwa', ideology: 'nationalist', popularity: 11 },
  ],
  PSE: [
    { name: 'El-Fetih (Fatah)', ideology: 'nationalist', popularity: 42 },
    { name: 'Hamas (İslami Direniş Hareketi)', ideology: 'religious', popularity: 35 },
    { name: 'Filistin Halk Kurtuluş Cephesi (FHKC)', ideology: 'socialist', popularity: 13 },
    { name: 'Filistin Ulusal Girişimi', ideology: 'liberal', popularity: 10 },
  ],
  OMN: [
    { name: 'Umman Şura Meclisi Birliği', ideology: 'religious', popularity: 64 },
    { name: 'Maskat Kalkınma ve Ticaret Konseyi', ideology: 'liberal', popularity: 18 },
    { name: 'Dhofar Aşiret Meclisi', ideology: 'nationalist', popularity: 10 },
    { name: 'Umman Reform Forumu', ideology: 'center', popularity: 8 },
  ],
  NOR: [
    { name: 'Norveç İşçi Partisi (Arbeiderpartiet)', ideology: 'socialist', popularity: 31 },
    { name: 'Muhafazakâr Parti (Høyre)', ideology: 'center', popularity: 28 },
    { name: 'İlerleme Partisi (Fremskrittspartiet)', ideology: 'nationalist', popularity: 24 },
    { name: 'Merkez Parti (Senterpartiet)', ideology: 'liberal', popularity: 17 },
  ],
  FIN: [
    { name: 'Ulusal Koalisyon Partisi (Kokoomus)', ideology: 'center', popularity: 28 },
    { name: 'Finler Partisi (Perussuomalaiset)', ideology: 'nationalist', popularity: 26 },
    { name: 'Finlandiya Sosyal Demokrat Partisi (SDP)', ideology: 'socialist', popularity: 27 },
    { name: 'Finlandiya Merkez Partisi', ideology: 'liberal', popularity: 19 },
  ],
  MRT: [
    { name: 'El-İnsaf Partisi (Eşitlik)', ideology: 'center', popularity: 52 },
    { name: 'Tevasul (Ulusal Reform ve Kalkınma)', ideology: 'religious', popularity: 22 },
    { name: 'Demokratik Güçler Birliği (RFD)', ideology: 'liberal', popularity: 15 },
    { name: 'İlerleme Güçleri İttifakı', ideology: 'socialist', popularity: 11 },
  ],
  SVK: [
    { name: 'SMER — Sosyal Demokrasi', ideology: 'socialist', popularity: 32 },
    { name: 'İlerici Slovakya (PS)', ideology: 'liberal', popularity: 27 },
    { name: 'HLAS — Sosyal Demokrasi', ideology: 'center', popularity: 22 },
    { name: 'Slovak Ulusal Partisi (SNS)', ideology: 'nationalist', popularity: 19 },
  ],
  IRL: [
    { name: 'Fianna Fáil', ideology: 'center', popularity: 31 },
    { name: 'Fine Gael', ideology: 'liberal', popularity: 28 },
    { name: 'Sinn Féin', ideology: 'nationalist', popularity: 27 },
    { name: 'İrlanda İşçi Partisi', ideology: 'socialist', popularity: 14 },
  ],
  NZL: [
    { name: 'Yeni Zelanda Ulusal Partisi', ideology: 'center', popularity: 39 },
    { name: 'Yeni Zelanda İşçi Partisi', ideology: 'socialist', popularity: 31 },
    { name: 'ACT Yeni Zelanda', ideology: 'liberal', popularity: 16 },
    { name: 'Yeşiller Partisi Aotearoa', ideology: 'nationalist', popularity: 14 },
  ],
  CRI: [
    { name: 'Sosyal Demokratik İlerleme Partisi (PPSD)', ideology: 'center', popularity: 40 },
    { name: 'Ulusal Kurtuluş Partisi (PLN)', ideology: 'liberal', popularity: 28 },
    { name: 'Sosyal Hristiyan Birlik Partisi (PUSC)', ideology: 'religious', popularity: 18 },
    { name: 'Geniş Cephe (Frente Amplio)', ideology: 'socialist', popularity: 14 },
  ],
  KWT: [
    { name: 'Kuveyt Emîrlik Konseyi', ideology: 'religious', popularity: 52 },
    { name: 'İslami Anayasal Hareket (Hadas)', ideology: 'nationalist', popularity: 20 },
    { name: 'Halk Eylem Bloğu', ideology: 'socialist', popularity: 16 },
    { name: 'Ulusal Demokratik İttifak', ideology: 'liberal', popularity: 12 },
  ],
  PAN: [
    { name: 'Hedeflere Ulaşma Partisi (Realizando Metas)', ideology: 'nationalist', popularity: 38 },
    { name: 'Demokratik Devrimci Parti (PRD)', ideology: 'socialist', popularity: 24 },
    { name: 'Panameñista Partisi', ideology: 'center', popularity: 20 },
    { name: 'Otro Camino Hareketi (MOCA)', ideology: 'liberal', popularity: 18 },
  ],
  HRV: [
    { name: 'Hırvat Demokrat Birliği (HDZ)', ideology: 'center', popularity: 39 },
    { name: 'Hırvatistan Sosyal Demokrat Partisi (SDP)', ideology: 'socialist', popularity: 28 },
    { name: 'Vatan Hareketi (Domovinski Pokret)', ideology: 'nationalist', popularity: 18 },
    { name: 'Možemo! (Yapabiliriz)', ideology: 'liberal', popularity: 15 },
  ],
  GEO: [
    { name: 'Gürcü Rüyası (Georgian Dream)', ideology: 'nationalist', popularity: 46 },
    { name: 'Birleşik Ulusal Hareket (UNM)', ideology: 'liberal', popularity: 26 },
    { name: 'Değişim Koalisyonu', ideology: 'center', popularity: 16 },
    { name: 'Güçlü Gürcistan (Lelo)', ideology: 'socialist', popularity: 12 },
  ],
  ERI: [
    { name: 'Demokrasi ve Adalet İçin Halk Cephesi (PFDJ)', ideology: 'nationalist', popularity: 74 },
    { name: 'Eritre Demokratik İttifakı', ideology: 'center', popularity: 11 },
    { name: 'Eritre Kurtuluş Cephesi', ideology: 'socialist', popularity: 9 },
    { name: 'Kızıldeniz Reform Hareketi', ideology: 'liberal', popularity: 6 },
  ],
  MNG: [
    { name: 'Moğolistan Halk Partisi (MPP)', ideology: 'socialist', popularity: 48 },
    { name: 'Demokratik Parti (DP)', ideology: 'liberal', popularity: 34 },
    { name: 'HUN Partisi', ideology: 'center', popularity: 11 },
    { name: 'Sivil İrade — Yeşiller Partisi', ideology: 'nationalist', popularity: 7 },
  ],
  URY: [
    { name: 'Geniş Cephe (Frente Amplio)', ideology: 'socialist', popularity: 45 },
    { name: 'Ulusal Parti (Partido Nacional)', ideology: 'center', popularity: 32 },
    { name: 'Colorado Partisi', ideology: 'liberal', popularity: 16 },
    { name: 'Cabildo Abierto', ideology: 'nationalist', popularity: 7 },
  ],
  QAT: [
    { name: 'Katar Şura ve Al-Sani Meclisi', ideology: 'religious', popularity: 68 },
    { name: 'Doha Kalkınma ve İnovasyon Konseyi', ideology: 'liberal', popularity: 16 },
    { name: 'Körfez Ticaret Birliği', ideology: 'center', popularity: 10 },
    { name: 'Ulusal Gelenek Forumu', ideology: 'nationalist', popularity: 6 },
  ],
  NAM: [
    { name: 'SWAPO (Güneybatı Afrika Halk Örgütü)', ideology: 'socialist', popularity: 54 },
    { name: 'Değişim İçin Bağımsız Vatanseverler (IPC)', ideology: 'liberal', popularity: 24 },
    { name: 'Popüler Demokratik Hareket (PDM)', ideology: 'center', popularity: 13 },
    { name: 'Topraksız Halk Hareketi (LPM)', ideology: 'nationalist', popularity: 9 },
  ],
  BIH: [
    { name: 'Demokratik Eylem Partisi (SDA)', ideology: 'religious', popularity: 33 },
    { name: 'Bağımsız Sosyal Demokratlar İttifakı (SNSD)', ideology: 'nationalist', popularity: 28 },
    { name: 'Bosna Hersek Sosyal Demokrat Partisi (SDP BiH)', ideology: 'socialist', popularity: 22 },
    { name: 'Hırvat Demokrat Birliği (HDZ BiH)', ideology: 'center', popularity: 17 },
  ],
  MDA: [
    { name: 'Eylem ve Dayanışma Partisi (PAS)', ideology: 'liberal', popularity: 44 },
    { name: 'Moldova Cumhuriyeti Sosyalistler Partisi (PSRM)', ideology: 'socialist', popularity: 28 },
    { name: 'Moldova Komünistler Partisi (PCRM)', ideology: 'nationalist', popularity: 15 },
    { name: 'Avrupa Sosyal Demokrat Partisi', ideology: 'center', popularity: 13 },
  ],
  ARM: [
    { name: 'Sivil Sözleşme (Civil Contract)', ideology: 'liberal', popularity: 46 },
    { name: 'Ermenistan İttifakı (Hayastan)', ideology: 'nationalist', popularity: 26 },
    { name: 'Onurum Var İttifakı', ideology: 'center', popularity: 15 },
    { name: 'Müreffeh Ermenistan Partisi', ideology: 'socialist', popularity: 13 },
  ],
  GMB: [
    { name: 'Ulusal Halk Partisi (NPP)', ideology: 'center', popularity: 46 },
    { name: 'Birleşik Demokratik Parti (UDP)', ideology: 'liberal', popularity: 32 },
    { name: 'Gambiya Demokratik Kongresi (GDC)', ideology: 'nationalist', popularity: 13 },
    { name: 'PDOIS', ideology: 'socialist', popularity: 9 },
  ],
  JAM: [
    { name: 'Jamaika İşçi Partisi (JLP)', ideology: 'center', popularity: 51 },
    { name: 'Halkın Ulusal Partisi (PNP)', ideology: 'socialist', popularity: 39 },
    { name: 'Birleşik Bağımsızlar Cephesi', ideology: 'liberal', popularity: 6 },
    { name: 'Jamaika Milliyetçi Hareketi', ideology: 'nationalist', popularity: 4 },
  ],
  LTU: [
    { name: 'Litvanya Sosyal Demokrat Partisi (LSDP)', ideology: 'socialist', popularity: 33 },
    { name: 'Anavatan Birliği — Litvanya Hristiyan Demokratları', ideology: 'center', popularity: 28 },
    { name: 'Nemunas Şafağı', ideology: 'nationalist', popularity: 21 },
    { name: 'Liberal Hareket', ideology: 'liberal', popularity: 18 },
  ],
  ALB: [
    { name: 'Arnavutluk Sosyalist Partisi (PS)', ideology: 'socialist', popularity: 48 },
    { name: 'Arnavutluk Demokratik Partisi (PD)', ideology: 'center', popularity: 34 },
    { name: 'Özgürlük Partisi', ideology: 'nationalist', popularity: 10 },
    { name: 'Sosyal Demokrat Parti (PSD)', ideology: 'liberal', popularity: 8 },
  ],
  GAB: [
    { name: 'Gabon Demokratik Partisi (PDG)', ideology: 'center', popularity: 44 },
    { name: 'Kurumların Geçiş ve Restorasyon Komitesi', ideology: 'nationalist', popularity: 28 },
    { name: 'Demokrasi İçin Birlik (UN)', ideology: 'liberal', popularity: 17 },
    { name: 'Gabon İlerleme Partisi', ideology: 'socialist', popularity: 11 },
  ],
  BWA: [
    { name: 'Demokratik Değişim Şemsiyesi (UDC)', ideology: 'socialist', popularity: 46 },
    { name: 'Botsvana Demokratik Partisi (BDP)', ideology: 'center', popularity: 34 },
    { name: 'Botsvana Kongre Partisi (BCP)', ideology: 'liberal', popularity: 13 },
    { name: 'Botsvana Vatansever Cephesi', ideology: 'nationalist', popularity: 7 },
  ],
  LSO: [
    { name: 'Refah İçin Devrim (RFP)', ideology: 'liberal', popularity: 44 },
    { name: 'Demokratik Kongre (DC)', ideology: 'socialist', popularity: 27 },
    { name: 'Tüm Basotho Kongresi (ABC)', ideology: 'center', popularity: 18 },
    { name: 'Basotho Ulusal Partisi', ideology: 'nationalist', popularity: 11 },
  ],
  GNB: [
    { name: 'PAIGC', ideology: 'socialist', popularity: 45 },
    { name: 'Madem G15', ideology: 'center', popularity: 30 },
    { name: 'Sosyal Yenilenme Partisi (PRS)', ideology: 'liberal', popularity: 15 },
    { name: 'Halkın Birleşik Meclisi', ideology: 'nationalist', popularity: 10 },
  ],
  SVN: [
    { name: 'Özgürlük Hareketi (Gibanje Svoboda)', ideology: 'liberal', popularity: 38 },
    { name: 'Sloven Demokratik Partisi (SDS)', ideology: 'nationalist', popularity: 32 },
    { name: 'Yeni Slovenya (NSi)', ideology: 'religious', popularity: 16 },
    { name: 'Sosyal Demokratlar (SD)', ideology: 'socialist', popularity: 14 },
  ],
  GNQ: [
    { name: 'Ekvator Ginesi Demokratik Partisi (PDGE)', ideology: 'nationalist', popularity: 72 },
    { name: 'Sosyal Demokrasi İçin Yakınsama (CPDS)', ideology: 'socialist', popularity: 12 },
    { name: 'Demokratik Yenilik Koalisyonu', ideology: 'liberal', popularity: 9 },
    { name: 'Halk Birliği', ideology: 'center', popularity: 7 },
  ],
  LVA: [
    { name: 'Yeni Birlik (Jaunā Vienotība)', ideology: 'center', popularity: 31 },
    { name: 'Yeşiller ve Çiftçiler Birliği (ZZS)', ideology: 'liberal', popularity: 25 },
    { name: 'Ulusal İttifak (NA)', ideology: 'nationalist', popularity: 24 },
    { name: 'İlericiler (Progresīvie)', ideology: 'socialist', popularity: 20 },
  ],
  MKD: [
    { name: 'VMRO-DPMNE', ideology: 'nationalist', popularity: 43 },
    { name: 'Makedonya Sosyal Demokrat Birliği (SDSM)', ideology: 'socialist', popularity: 27 },
    { name: 'Demokratik Bütünleşme Birliği (DUI)', ideology: 'center', popularity: 17 },
    { name: 'VLEN Koalisyonu', ideology: 'liberal', popularity: 13 },
  ],
  BHR: [
    { name: 'El-Halife Meclis İttifakı', ideology: 'religious', popularity: 54 },
    { name: 'El-Asalah İslami Cemiyeti', ideology: 'nationalist', popularity: 20 },
    { name: 'El-Minber Ulusal İslami Cemiyeti', ideology: 'center', popularity: 16 },
    { name: 'İlerici Demokratik Kürsü', ideology: 'socialist', popularity: 10 },
  ],
  TTO: [
    { name: 'Halkın Ulusal Hareketi (PNM)', ideology: 'center', popularity: 48 },
    { name: 'Birleşik Ulusal Kongre (UNC)', ideology: 'socialist', popularity: 41 },
    { name: 'Vatansever Güçler Cephesi', ideology: 'nationalist', popularity: 6 },
    { name: 'İlerici Güçlendirme Partisi', ideology: 'liberal', popularity: 5 },
  ],
  TLS: [
    { name: 'CNRT (Timor Yeniden İnşa Ulusal Kongresi)', ideology: 'center', popularity: 45 },
    { name: 'FRETILIN', ideology: 'socialist', popularity: 31 },
    { name: 'Demokratik Parti (PD)', ideology: 'liberal', popularity: 13 },
    { name: 'KHUNTO', ideology: 'nationalist', popularity: 11 },
  ],
  CYP: [
    { name: 'Demokratik Seferberlik (DISY)', ideology: 'center', popularity: 32 },
    { name: 'Emekçi Halkın İlerici Partisi (AKEL)', ideology: 'socialist', popularity: 28 },
    { name: 'Demokratik Parti (DIKO)', ideology: 'liberal', popularity: 21 },
    { name: 'ELAM', ideology: 'nationalist', popularity: 19 },
  ],
  EST: [
    { name: 'Estonya Reform Partisi', ideology: 'liberal', popularity: 34 },
    { name: 'EKRE (Estonya Muhafazakâr Halk Partisi)', ideology: 'nationalist', popularity: 23 },
    { name: 'Estonya Merkez Partisi', ideology: 'center', popularity: 22 },
    { name: 'Sosyal Demokrat Parti (SDE)', ideology: 'socialist', popularity: 21 },
  ],
  SWZ: [
    { name: 'Tinkhundla Kraliyet Meclisi', ideology: 'religious', popularity: 58 },
    { name: 'PUDEMO (Birleşik Demokratik Hareket)', ideology: 'socialist', popularity: 19 },
    { name: 'Ngwane Ulusal Kurtuluş Kongresi', ideology: 'nationalist', popularity: 13 },
    { name: 'Sive Siyinqaba', ideology: 'center', popularity: 10 },
  ],
  MUS: [
    { name: 'Değişim İttifakı (Mauritius İşçi Partisi)', ideology: 'socialist', popularity: 49 },
    { name: 'Militan Sosyalist Hareket (MSM)', ideology: 'center', popularity: 31 },
    { name: 'Mauritius Militan Hareketi (MMM)', ideology: 'liberal', popularity: 12 },
    { name: 'Parti Mauricien Social Démocrate', ideology: 'nationalist', popularity: 8 },
  ],
  DJI: [
    { name: 'İlerleme İçin Halk Birliği (RPP)', ideology: 'center', popularity: 62 },
    { name: 'Demokrasi İçin Birlik (ARD)', ideology: 'liberal', popularity: 16 },
    { name: 'Ulusal Kurtuluş Birliği (USN)', ideology: 'socialist', popularity: 13 },
    { name: 'Cibuti Kalkınma Partisi', ideology: 'nationalist', popularity: 9 },
  ],
  FJI: [
    { name: 'Halk İttifakı (People’s Alliance)', ideology: 'center', popularity: 42 },
    { name: 'FijiFirst', ideology: 'nationalist', popularity: 33 },
    { name: 'Ulusal Federasyon Partisi (NFP)', ideology: 'liberal', popularity: 15 },
    { name: 'SODELPA', ideology: 'religious', popularity: 10 },
  ],
  COM: [
    { name: 'Komorların Yenilenmesi İçin Sözleşme (CRC)', ideology: 'center', popularity: 54 },
    { name: 'Juwa Partisi', ideology: 'liberal', popularity: 22 },
    { name: 'Komorların Kalkınması İçin Birlik', ideology: 'socialist', popularity: 14 },
    { name: 'Turuncu Parti', ideology: 'nationalist', popularity: 10 },
  ],
  SLB: [
    { name: 'Ulusal Birlik ve Dönüşüm Partisi (GNUT)', ideology: 'center', popularity: 44 },
    { name: 'Solomon Adaları Demokratik Partisi', ideology: 'liberal', popularity: 26 },
    { name: 'KADERE Partisi', ideology: 'nationalist', popularity: 17 },
    { name: 'Birleşik Parti', ideology: 'socialist', popularity: 13 },
  ],
  GUY: [
    { name: 'Halkın İlerici Partisi / Sivil (PPP/C)', ideology: 'socialist', popularity: 49 },
    { name: 'APNU + AFC Koalisyonu', ideology: 'center', popularity: 41 },
    { name: 'Özgürlük ve Adalet Partisi', ideology: 'liberal', popularity: 6 },
    { name: 'Yeni ve Birleşik Guyana', ideology: 'nationalist', popularity: 4 },
  ],
  BTN: [
    { name: 'Halkın Demokratik Partisi (PDP)', ideology: 'center', popularity: 47 },
    { name: 'Butan Tendrel Partisi (BTP)', ideology: 'liberal', popularity: 26 },
    { name: 'Druk Phuensum Tshogpa (DPT)', ideology: 'nationalist', popularity: 16 },
    { name: 'Druk Nyamrup Tshogpa (DNT)', ideology: 'socialist', popularity: 11 },
  ],
  LUX: [
    { name: 'Hristiyan Sosyal Halk Partisi (CSV)', ideology: 'center', popularity: 33 },
    { name: 'Demokratik Parti (DP)', ideology: 'liberal', popularity: 24 },
    { name: 'Lüksemburg Sosyalist İşçi Partisi (LSAP)', ideology: 'socialist', popularity: 23 },
    { name: 'ADR (Alternatif Demokratik Reform)', ideology: 'nationalist', popularity: 20 },
  ],
  SUR: [
    { name: 'İlerici Reform Partisi (VHP)', ideology: 'center', popularity: 41 },
    { name: 'Ulusal Demokratik Parti (NDP)', ideology: 'nationalist', popularity: 32 },
    { name: 'ABOP', ideology: 'liberal', popularity: 16 },
    { name: 'Surinam Ulusal Partisi (NPS)', ideology: 'socialist', popularity: 11 },
  ],
  MNE: [
    { name: 'Şimdi Avrupa! Hareketi (PES)', ideology: 'liberal', popularity: 35 },
    { name: 'Karadağ Sosyalistleri Demokratik Partisi (DPS)', ideology: 'center', popularity: 29 },
    { name: 'Karadağ’ın Geleceği İçin Koalisyon', ideology: 'nationalist', popularity: 21 },
    { name: 'Demokratik Karadağ', ideology: 'socialist', popularity: 15 },
  ],
  MLT: [
    { name: 'Malta İşçi Partisi (Partit Laburista)', ideology: 'socialist', popularity: 52 },
    { name: 'Milliyetçi Parti (Partit Nazzjonalista)', ideology: 'center', popularity: 39 },
    { name: 'ADPD Yeşiller Partisi', ideology: 'liberal', popularity: 5 },
    { name: 'Volt Malta', ideology: 'nationalist', popularity: 4 },
  ],
  MDV: [
    { name: 'Halkın Ulusal Kongresi (PNC)', ideology: 'nationalist', popularity: 48 },
    { name: 'Maldiv Demokratik Partisi (MDP)', ideology: 'liberal', popularity: 33 },
    { name: 'Cumhuriyetçi Parti (Jumhooree)', ideology: 'center', popularity: 11 },
    { name: 'Adhaalath Partisi', ideology: 'religious', popularity: 8 },
  ],
  CPV: [
    { name: 'Demokrasi Hareketi (MpD)', ideology: 'liberal', popularity: 47 },
    { name: 'Yeşil Burun Bağımsızlık Afrika Partisi (PAICV)', ideology: 'socialist', popularity: 39 },
    { name: 'Bağımsız ve Demokratik Yeşil Burun Birliği (UCID)', ideology: 'center', popularity: 10 },
    { name: 'İşçi ve Dayanışma Partisi', ideology: 'nationalist', popularity: 4 },
  ],
  BRN: [
    { name: 'Brunei Sultanlık ve Melayu İslam Beraja Konseyi', ideology: 'religious', popularity: 72 },
    { name: 'Ulusal Kalkınma Partisi (NDP)', ideology: 'nationalist', popularity: 14 },
    { name: 'Brunei Halk Dayanışma Partisi', ideology: 'socialist', popularity: 8 },
    { name: 'Reform ve Ticaret Forumu', ideology: 'liberal', popularity: 6 },
  ],
  BLZ: [
    { name: 'Birleşik Halk Partisi (PUP)', ideology: 'center', popularity: 51 },
    { name: 'Birleşik Demokratik Parti (UDP)', ideology: 'nationalist', popularity: 39 },
    { name: 'Belize İlerici Partisi', ideology: 'socialist', popularity: 6 },
    { name: 'Belize Halk Cephesi', ideology: 'liberal', popularity: 4 },
  ],
  BHS: [
    { name: 'İlerici Liberal Parti (PLP)', ideology: 'liberal', popularity: 50 },
    { name: 'Özgür Ulusal Hareket (FNM)', ideology: 'center', popularity: 40 },
    { name: 'Demokratik Ulusal İttifak (DNA)', ideology: 'nationalist', popularity: 6 },
    { name: 'Bahamalar Özgürlük Koalisyonu', ideology: 'socialist', popularity: 4 },
  ],
  ISL: [
    { name: 'Sosyal Demokrat İttifak (Samfylkingin)', ideology: 'socialist', popularity: 31 },
    { name: 'Bağımsızlık Partisi (Sjálfstæðisflokkurinn)', ideology: 'center', popularity: 28 },
    { name: 'Reform Partisi (Viðreisn)', ideology: 'liberal', popularity: 23 },
    { name: 'Merkez Partisi (Miðflokkurinn)', ideology: 'nationalist', popularity: 18 },
  ],
  VUT: [
    { name: 'Vanua’aku Pati', ideology: 'socialist', popularity: 36 },
    { name: 'Ilımlı Partiler Birliği (UMP)', ideology: 'center', popularity: 27 },
    { name: 'Toprak ve Adalet Partisi', ideology: 'nationalist', popularity: 21 },
    { name: 'Ulusal Birleşik Parti', ideology: 'liberal', popularity: 16 },
  ],
  BRB: [
    { name: 'Barbados İşçi Partisi (BLP)', ideology: 'socialist', popularity: 56 },
    { name: 'Demokratik İşçi Partisi (DLP)', ideology: 'center', popularity: 32 },
    { name: 'Birleşik İlerici Parti', ideology: 'liberal', popularity: 7 },
    { name: 'Barbados Egemenlik İttifakı', ideology: 'nationalist', popularity: 5 },
  ],
  STP: [
    { name: 'Bağımsız Demokratik Eylem (ADI)', ideology: 'center', popularity: 48 },
    { name: 'MLSTP-PSD', ideology: 'socialist', popularity: 35 },
    { name: 'Basta Hareketi', ideology: 'liberal', popularity: 11 },
    { name: 'MDFM-PL', ideology: 'nationalist', popularity: 6 },
  ],
  WSM: [
    { name: 'FAST (Samoa’da Tek Gerçek Tanrıya İnanç)', ideology: 'religious', popularity: 48 },
    { name: 'İnsan Haklarını Koruma Partisi (HRPP)', ideology: 'center', popularity: 40 },
    { name: 'Tautua Samoa Partisi', ideology: 'socialist', popularity: 7 },
    { name: 'Samoa Ulusal Kalkınma Partisi', ideology: 'nationalist', popularity: 5 },
  ],
  LCA: [
    { name: 'Saint Lucia İşçi Partisi (SLP)', ideology: 'socialist', popularity: 51 },
    { name: 'Birleşik İşçi Partisi (UWP)', ideology: 'center', popularity: 39 },
    { name: 'Lucian Halk Hareketi', ideology: 'liberal', popularity: 6 },
    { name: 'Ulusal Yeşil Hareket', ideology: 'nationalist', popularity: 4 },
  ],
  KIR: [
    { name: 'Tobwaan Kiribati Partisi', ideology: 'center', popularity: 52 },
    { name: 'Boutokaan Kiribati Moa Partisi', ideology: 'liberal', popularity: 36 },
    { name: 'Maurin Kiribati Partisi', ideology: 'socialist', popularity: 7 },
    { name: 'Kamea Kiribati Hareketi', ideology: 'nationalist', popularity: 5 },
  ],
  SYC: [
    { name: 'Linyon Demokratik Seselwa (LDS)', ideology: 'liberal', popularity: 51 },
    { name: 'Birleşik Seyşeller (United Seychelles)', ideology: 'socialist', popularity: 38 },
    { name: 'One Seychelles', ideology: 'center', popularity: 7 },
    { name: 'Seyşeller İttifakı', ideology: 'nationalist', popularity: 4 },
  ],
  GRD: [
    { name: 'Ulusal Demokratik Kongre (NDC)', ideology: 'liberal', popularity: 50 },
    { name: 'Yeni Ulusal Parti (NNP)', ideology: 'center', popularity: 40 },
    { name: 'Grenada Birleşik İşçi Partisi', ideology: 'socialist', popularity: 6 },
    { name: 'İlerici Hareket', ideology: 'nationalist', popularity: 4 },
  ],
  FSM: [
    { name: 'Mikronezya Federal Kongresi Bağımsızlar Bloğu', ideology: 'center', popularity: 56 },
    { name: 'Pohnpei Kalkınma İttifakı', ideology: 'liberal', popularity: 20 },
    { name: 'Chuuk ve Yap Bölge Koalisyonu', ideology: 'nationalist', popularity: 14 },
    { name: 'Pasifik Topluluk Partisi', ideology: 'socialist', popularity: 10 },
  ],
  TON: [
    { name: 'Dost Adalar Demokratik Partisi (PTOA)', ideology: 'liberal', popularity: 46 },
    { name: 'Tonga Soylular Meclisi', ideology: 'religious', popularity: 30 },
    { name: 'Tonga Halk Partisi', ideology: 'center', popularity: 14 },
    { name: 'Sürdürülebilir Kalkınma İttifakı', ideology: 'socialist', popularity: 10 },
  ],
  VCT: [
    { name: 'Birlik İşçi Partisi (ULP)', ideology: 'socialist', popularity: 50 },
    { name: 'Yeni Demokratik Parti (NDP)', ideology: 'center', popularity: 41 },
    { name: 'Yeşiller Partisi SVG', ideology: 'liberal', popularity: 5 },
    { name: 'Demokratik Cumhuriyetçi Parti', ideology: 'nationalist', popularity: 4 },
  ],
  ATG: [
    { name: 'Antigua ve Barbuda İşçi Partisi (ABLP)', ideology: 'socialist', popularity: 48 },
    { name: 'Birleşik İlerici Parti (UPP)', ideology: 'center', popularity: 38 },
    { name: 'Barbuda Halk Hareketi (BPM)', ideology: 'nationalist', popularity: 8 },
    { name: 'Demokratik Ulusal İttifak', ideology: 'liberal', popularity: 6 },
  ],
  AND: [
    { name: 'Andorra İçin Demokratlar (Demòcrates per Andorra)', ideology: 'center', popularity: 45 },
    { name: 'Concord (Concòrdia)', ideology: 'liberal', popularity: 26 },
    { name: 'Andorra Sosyal Demokrat Partisi (PS)', ideology: 'socialist', popularity: 19 },
    { name: 'Andorra Liberalleri', ideology: 'nationalist', popularity: 10 },
  ],
  DMA: [
    { name: 'Dominika İşçi Partisi (DLP)', ideology: 'socialist', popularity: 54 },
    { name: 'Birleşik İşçi Partisi (UWP)', ideology: 'center', popularity: 34 },
    { name: 'Dominika Özgürlük Partisi', ideology: 'liberal', popularity: 7 },
    { name: 'Halkın Gücü Hareketi', ideology: 'nationalist', popularity: 5 },
  ],
  KNA: [
    { name: 'Saint Kitts-Nevis İşçi Partisi (SKNLP)', ideology: 'socialist', popularity: 48 },
    { name: 'Halk Eylem Hareketi (PAM)', ideology: 'center', popularity: 24 },
    { name: 'Halk İşçi Partisi (PLP)', ideology: 'liberal', popularity: 16 },
    { name: 'İlgili Yurttaşlar Hareketi (CCM)', ideology: 'nationalist', popularity: 12 },
  ],
  LIE: [
    { name: 'Vatansever Birlik (Vaterländische Union)', ideology: 'center', popularity: 41 },
    { name: 'İlerici Yurttaşlar Partisi (FBP)', ideology: 'liberal', popularity: 38 },
    { name: 'Demokratlar İçin Lihtenştayn (DpL)', ideology: 'nationalist', popularity: 13 },
    { name: 'Özgür Liste (Freie Liste)', ideology: 'socialist', popularity: 8 },
  ],
  MCO: [
    { name: 'Ulusal Birlik Monako (Union Nationale Monégasque)', ideology: 'center', popularity: 68 },
    { name: 'Horizon Monaco', ideology: 'liberal', popularity: 16 },
    { name: 'Monako Önceliği (Priorité Monaco)', ideology: 'nationalist', popularity: 10 },
    { name: 'Rönesans Monako', ideology: 'socialist', popularity: 6 },
  ],
  MHL: [
    { name: 'Aelon Kein Ad Koalisyonu', ideology: 'center', popularity: 52 },
    { name: 'Birleşik Demokratik Parti (UDP)', ideology: 'liberal', popularity: 26 },
    { name: 'Kabinlar Gelenek İttifakı', ideology: 'nationalist', popularity: 13 },
    { name: 'Pasifik Reform Grubu', ideology: 'socialist', popularity: 9 },
  ],
  SMR: [
    { name: 'San Marino Hristiyan Demokrat Partisi (PDCS)', ideology: 'religious', popularity: 38 },
    { name: 'Özgürler — Sosyalistler ve Demokratlar Partisi', ideology: 'socialist', popularity: 26 },
    { name: 'RETE Hareketi', ideology: 'liberal', popularity: 20 },
    { name: 'Gelecek Cumhuriyeti', ideology: 'center', popularity: 16 },
  ],
  PLW: [
    { name: 'Palau Ulusal Kongresi Bağımsızları', ideology: 'center', popularity: 55 },
    { name: 'Belau İlerleme Koalisyonu', ideology: 'liberal', popularity: 22 },
    { name: 'Koror Kalkınma Birliği', ideology: 'nationalist', popularity: 14 },
    { name: 'Pasifik Dayanışma Grubu', ideology: 'socialist', popularity: 9 },
  ],
  NRU: [
    { name: 'Nauru İlk Partisi (Nauru First)', ideology: 'center', popularity: 54 },
    { name: 'Nauru Önce Halk Koalisyonu', ideology: 'liberal', popularity: 22 },
    { name: 'Yaren Reform Grubu', ideology: 'socialist', popularity: 14 },
    { name: 'Ada Gelenek Bloğu', ideology: 'nationalist', popularity: 10 },
  ],
  TUV: [
    { name: 'Tuvalu Ulusal Birlik Meclisi', ideology: 'center', popularity: 58 },
    { name: 'Funafuti Reform Grubu', ideology: 'liberal', popularity: 20 },
    { name: 'Okyanus İklim Koalisyonu', ideology: 'socialist', popularity: 13 },
    { name: 'Geleneksel Şefler Konseyi', ideology: 'nationalist', popularity: 9 },
  ],
  VAT: [
    { name: 'Papalık Devlet Sekreterliği', ideology: 'religious', popularity: 78 },
    { name: 'Kardinaller Konseyi', ideology: 'center', popularity: 14 },
    { name: 'Vatikan Valilik Yönetimi', ideology: 'liberal', popularity: 5 },
    { name: 'Roma Kürisi Reform Kanadı', ideology: 'nationalist', popularity: 3 },
  ],
};

// Real-world political party leaders for all 195 countries (aligned 1:1 with REAL_COUNTRY_PARTIES)
export const REAL_PARTY_LEADERS: Record<string, string[]> = {
  TUR: [
    'Recep Tayyip Erdoğan',
    'Özgür Özel',
    'Devlet Bahçeli',
    'Tuncer Bakırhan & Tülay Hatimoğulları',
    'Müsavat Dervişoğlu',
    'Fatih Erbakan',
    'Ümit Özdağ',
    'Yavuz Ağıralioğlu',
    'Mahmut Arıkan',
    'Erkan Baş',
    'Ali Babacan',
    'Ahmet Davutoğlu',
    'Mustafa Destici',
    'Zekeriya Yapıcıoğlu',
    'Gültekin Uysal',
    'Doğu Perinçek',
  ],
  USA: ['Donald Trump', 'Kamala Harris', 'Chase Oliver', 'Jill Stein'],
  CHN: ['Xi Jinping', 'Ding Zhongli', 'Zheng Jianbang', 'Wu Weihua'],
  IND: ['Narendra Modi', 'Mallikarjun Kharge', 'Arvind Kejriwal', 'Sitaram Yechury'],
  IDN: ['Prabowo Subianto', 'Megawati Sukarnoputri', 'Bahlil Lahadalia', 'Ahmad Syaikhu'],
  PAK: ['Shehbaz Sharif', 'Imran Khan', 'Bilawal Bhutto Zardari', 'Hafiz Naeem ur Rehman'],
  NGA: ['Bola Tinubu', 'Atiku Abubakar', 'Peter Obi', 'Rabiu Kwankwaso'],
  BRA: ['Luiz Inácio Lula da Silva', 'Jair Bolsonaro', 'Baleia Rossi', 'Antônio Rueda'],
  BGD: ['Tarique Rahman', 'Sheikh Hasina', 'Shafiqur Rahman', 'GM Quader'],
  RUS: ['Dmitri Medvedev', 'Gennadi Zyuganov', 'Leonid Slutsky', 'Sergey Mironov'],
  ETH: ['Abiy Ahmed', 'Belete Molla', 'Chane Kebede', 'Merera Gudina'],
  MEX: ['Claudia Sheinbaum', 'Jorge Romero Herrera', 'Alejandro Moreno', 'Jorge Álvarez Máynez'],
  JPN: ['Shigeru Ishiba', 'Yoshihiko Noda', 'Hirofumi Yoshimura', 'Tetsuo Saito'],
  EGY: ['Abdel Fattah el-Sisi', 'Hazem Omar', 'Abdel-Sanad Yamama', 'Younes Makhioun'],
  PHL: ['Ferdinand Marcos Jr.', 'Martin Romualdez', 'Rodrigo Duterte', 'Edcel Lagman'],
  COD: ['Félix Tshisekedi', 'Vital Kamerhe', 'Lugi Gizenga', 'Joseph Kabila'],
  VNM: ['Tô Lâm', 'Đỗ Văn Chiến', 'Lê Văn Hiếu', 'Nguyễn Văn Mười'],
  IRN: ['Morteza Agha-Tehrani', 'Mohammad Khatami', 'Hassan Rouhani', 'Asadollah Badamchian'],
  DEU: ['Friedrich Merz', 'Olaf Scholz', 'Alice Weidel', 'Franziska Brantner'],
  TZA: ['Samia Suluhu Hassan', 'Freeman Mbowe', 'Zitto Kabwe', 'Ibrahim Lipumba'],
  THA: ['Paetongtarn Shinawatra', 'Natthaphong Ruengpanyawut', 'Anutin Charnvirakul', 'Pirapan Salirathavibhaga'],
  GBR: ['Keir Starmer', 'Kemi Badenoch', 'Nigel Farage', 'Ed Davey'],
  FRA: ['Emmanuel Macron', 'Marine Le Pen', 'Jean-Luc Mélenchon', 'Bruno Retailleau'],
  ZAF: ['Cyril Ramaphosa', 'John Steenhuisen', 'Jacob Zuma', 'Julius Malema'],
  ITA: ['Giorgia Meloni', 'Elly Schlein', 'Giuseppe Conte', 'Antonio Tajani'],
  KEN: ['William Ruto', 'Raila Odinga', 'Kalonzo Musyoka', 'Uhuru Kenyatta'],
  MMR: ['Min Aung Hlaing', 'Aung San Suu Kyi', 'Sai Nyunt Lwin', 'Than Tin'],
  COL: ['Gustavo Petro', 'Álvaro Uribe', 'César Gaviria', 'Efraín Cepeda'],
  SDN: ['Abdel Fattah al-Burhan', 'Fadlallah Burma Nasir', 'Mohammed Osman al-Mirghani', 'Omer el-Digair'],
  UGA: ['Yoweri Museveni', 'Bobi Wine', 'Patrick Oboi Amuriat', 'Norbert Mao'],
  KOR: ['Lee Jae-myung', 'Han Dong-hoon', 'Cho Kuk', 'Lee Jun-seok'],
  DZA: ['Abdelkrim Benmbarek', 'Mustapha Yahi', 'Abdelaali Hassani Cherif', 'Youcef Aouchiche'],
  IRQ: ['Nouri al-Maliki', 'Mohammed al-Halbousi', 'Masoud Barzani', 'Ammar al-Hakim'],
  ESP: ['Pedro Sánchez', 'Alberto Núñez Feijóo', 'Santiago Abascal', 'Yolanda Díaz'],
  ARG: ['Javier Milei', 'Cristina Fernández de Kirchner', 'Mauricio Macri', 'Martín Lousteau'],
  AFG: ['Hibatullah Akhundzada', 'Salahuddin Rabbani', 'Hamid Karzai', 'Karim Khalili'],
  YEM: ['Rashad al-Alimi', 'Mohammed al-Yadumi', 'Abdul-Malik al-Houthi', 'Abdulrahman al-Saqqaf'],
  CAN: ['Mark Carney', 'Pierre Poilievre', 'Jagmeet Singh', 'Yves-François Blanchet'],
  AGO: ['João Lourenço', 'Adalberto Costa Júnior', 'Benedito Daniel', 'Nimi a Simbi'],
  UKR: ['Volodymyr Zelenskyy', 'Petro Poroshenko', 'Yulia Tymoshenko', 'Kira Rudyk'],
  MAR: ['Aziz Akhannouch', 'Nizar Baraka', 'Fatima Ezzahra El Mansouri', 'Abdelilah Benkirane'],
  POL: ['Donald Tusk', 'Jarosław Kaczyński', 'Szymon Hołownia', 'Włodzimierz Czarzasty'],
  UZB: ['Shavkat Mirziyoyev', 'Alisher Qodirov', 'Ulugbek Inoyatov', 'Robaxon Mahmudova'],
  MOZ: ['Daniel Chapo', 'Ossufo Momade', 'Venâncio Mondlane', 'Lutero Simango'],
  MYS: ['Anwar Ibrahim', 'Ahmad Zahid Hamidi', 'Abdul Hadi Awang', 'Muhyiddin Yassin'],
  GHA: ['John Dramani Mahama', 'Mahamudu Bawumia', 'Nana Frimpomaa', 'Kofi Asamoah-Siaw'],
  SAU: ['Mohammed bin Salman', 'Khalid bin Salman', 'Majid al-Qasabi', 'Abdullah Al ash-Sheikh'],
  PER: ['Vladimir Cerrón', 'Keiko Fujimori', 'Rafael López Aliaga', 'César Acuña'],
  MDG: ['Andry Rajoelina', 'Marc Ravalomanana', 'Siteny Randrianasoloniaiko', 'Roland Ratsiraka'],
  CIV: ['Alassane Ouattara', 'Tidjane Thiam', 'Laurent Gbagbo', 'Pascal Affi N’Guessan'],
  CMR: ['Paul Biya', 'Maurice Kamto', 'Joshua Osih', 'Bello Bouba Maigari'],
  NPL: ['Sher Bahadur Deuba', 'KP Sharma Oli', 'Pushpa Kamal Dahal', 'Rabi Lamichhane'],
  NER: ['Abdourahamane Tchiani', 'Mohamed Bazoum', 'Hama Amadou', 'Seini Oumarou'],
  VEN: ['Nicolás Maduro', 'María Corina Machado', 'Henrique Capriles', 'Leopoldo López'],
  AUS: ['Anthony Albanese', 'Peter Dutton', 'Adam Bandt', 'David Littleproud'],
  PRK: ['Kim Jong-un', 'Pak Yong-il', 'Ri Myong-chol', 'Choe Ryong-hae'],
  SYR: ['Ahmed al-Sharaa', 'Hadi al-Bahra', 'Anas al-Abdah', 'Fares al-Shihabi'],
  MLI: ['Assimi Goïta', 'Bocary Tréta', 'Choguel Kokalla Maïga', 'Tiébilé Dramé'],
  BFA: ['Ibrahim Traoré', 'Roch Marc Christian Kaboré', 'Eddie Komboïgo', 'Zéphirin Diabré'],
  LKA: ['Anura Kumara Dissanayake', 'Sajith Premadasa', 'Ranil Wickremesinghe', 'Namal Rajapaksa'],
  MWI: ['Lazarus Chakwera', 'Peter Mutharika', 'Dalitso Kabambe', 'Atupele Muluzi'],
  ZMB: ['Hakainde Hichilema', 'Edgar Lungu', 'Edith Nawakwi', 'Fred M’membe'],
  TCD: ['Mahamat Déby', 'Succès Masra', 'Saleh Kebzabo', 'Ngarlejy Yorongar'],
  KAZ: ['Kassym-Jomart Tokayev', 'Azat Peruashev', 'Yermukhamet Yertysbayev', 'Serik Egizbayev'],
  SOM: ['Hassan Sheikh Mohamud', 'Mohamed Abdullahi Mohamed', 'Sharif Sheikh Ahmed', 'Abdirahman Abdishakur'],
  CHL: ['Gabriel Boric', 'José Antonio Kast', 'Guillermo Ramírez', 'Rodrigo Galilea'],
  SEN: ['Ousmane Sonko', 'Macky Sall', 'Karim Wade', 'Khalifa Sall'],
  GTM: ['Bernardo Arévalo', 'Sandra Torres', 'Alejandro Giammattei', 'Zury Ríos'],
  ROU: ['Marcel Ciolacu', 'Ilie Bolojan', 'George Simion', 'Elena Lasconi'],
  NLD: ['Geert Wilders', 'Frans Timmermans', 'Dilan Yeşilgöz', 'Nicolien van Vroonhoven'],
  ECU: ['Daniel Noboa', 'Luisa González', 'Jaime Nebot', 'Leonidas Iza'],
  KHM: ['Hun Manet', 'Norodom Chakravuth', 'Teav Vannol', 'Kong Monika'],
  ZWE: ['Emmerson Mnangagwa', 'Nelson Chamisa', 'Douglas Mwonzora', 'Sibangilizwe Nkomo'],
  GIN: ['Mamady Doumbouya', 'Cellou Dalein Diallo', 'Sidya Touré', 'Alpha Condé'],
  BEN: ['Patrice Talon', 'Abdoulaye Bio Tchané', 'Boni Yayi', 'Sébastien Ajavon'],
  RWA: ['Paul Kagame', 'Vincent Biruta', 'Donatille Mukabalisa', 'Frank Habineza'],
  BDI: ['Évariste Ndayishimiye', 'Agathon Rwasa', 'Olivier Nkurunziza', 'Léonce Ngendakumana'],
  BOL: ['Luis Arce', 'Carlos Mesa', 'Luis Fernando Camacho', 'Evo Morales'],
  SSD: ['Salva Kiir Mayardit', 'Riek Machar', 'Josephine Lagu', 'Lam Akol'],
  TUN: ['Kais Saied', 'Rached Ghannouchi', 'Abir Moussi', 'Mohamed Abbou'],
  HTI: ['Ariel Henry', 'Jean-Bertrand Aristide', 'Moïse Jean-Charles', 'Edgard Leblanc Fils'],
  BEL: ['Bart De Wever', 'Tom Van Grieken', 'Georges-Louis Bouchez', 'Paul Magnette'],
  DOM: ['Luis Abinader', 'Leonel Fernández', 'Danilo Medina', 'Federico Antún Batlle'],
  JOR: ['Wael Al-Saqqa', 'Mohammad Al-Momani', 'Nidal Al-Bataineh', 'Mazen Al-Qadi'],
  ARE: ['Mohamed bin Zayed Al Nahyan', 'Mohammed bin Rashid Al Maktoum', 'Saqr Ghobash', 'Mansour bin Zayed Al Nahyan'],
  HND: ['Xiomara Castro', 'Nasry Asfura', 'Yani Rosenthal', 'Salvador Nasralla'],
  TJK: ['Emomali Rahmon', 'Rustam Latifzoda', 'Rustam Rahmatzoda', 'Miroj Abdulloev'],
  PNG: ['James Marape', 'Peter O’Neill', 'William Duma', 'Patrick Pruaitch'],
  CUB: ['Miguel Díaz-Canel', 'José Daniel Ferrer', 'Oswaldo Payá', 'Manuel Cuesta Morúa'],
  SWE: ['Ulf Kristersson', 'Magdalena Andersson', 'Jimmie Åkesson', 'Muharrem Demirok'],
  CZE: ['Petr Fiala', 'Andrej Babiš', 'Vít Rakušan', 'Zdeněk Hřib'],
  AZE: ['İlham Aliyev', 'Sabir Rüstemhanlı', 'İsa Gambar', 'Gudrat Hasanguliyev'],
  PRT: ['Luís Montenegro', 'Pedro Nuno Santos', 'André Ventura', 'Rui Rocha'],
  TGO: ['Faure Gnassingbé', 'Jean-Pierre Fabre', 'Brigitte Adjamagbo-Johnson', 'Paul Dodji Apévon'],
  GRC: ['Kyriakos Mitsotakis', 'Nikos Androulakis', 'Sokratis Famellos', 'Kyriakos Velopoulos'],
  ISR: ['Benjamin Netanyahu', 'Yair Lapid', 'Benny Gantz', 'Aryeh Deri'],
  HUN: ['Viktor Orbán', 'Péter Magyar', 'Ferenc Gyurcsány', 'László Toroczkai'],
  AUT: ['Herbert Kickl', 'Christian Stocker', 'Andreas Babler', 'Beate Meinl-Reisinger'],
  CHE: ['Marcel Dettling', 'Mattea Meyer', 'Gerhard Pfister', 'Thierry Burkart'],
  SLE: ['Julius Maada Bio', 'Samura Kamara', 'Kandeh Yumkella', 'Charles Margai'],
  BLR: ['Alexander Lukashenko', 'Aleksei Sokol', 'Oleg Gaidukevich', 'Alexander Khizhnyak'],
  LAO: ['Thongloun Sisoulith', 'Sinlavong Khoutphaythoune', 'Khamphoui Keoboualapha', 'Soulivong Savang'],
  TKM: ['Serdar Berdimuhamedov', 'Saparmyrat Ovganov', 'Begench Myradov', 'Gurbanguly Berdimuhamedov'],
  LBY: ['Abdul Hamid Dbeibeh', 'Mohamed Sowan', 'Khalifa Haftar', 'Abdulhakim Belhadj'],
  KGZ: ['Sadyr Japarov', 'Azamat Doroev', 'Marlen Mamataliyev', 'Adakhan Madumarov'],
  NIC: ['Daniel Ortega', 'María Haydée Osuna', 'Mario Asensio', 'Alfredo César'],
  PRY: ['Santiago Peña', 'Hugo Fleitas', 'Paraguayo Cubas', 'Fernando Lugo'],
  BGR: ['Boyko Borisov', 'Kiril Petkov', 'Kostadin Kostadinov', 'Atanas Zafirov'],
  SRB: ['Aleksandar Vučić', 'Marinika Tepić', 'Ivica Dačić', 'Miloš Jovanović'],
  COG: ['Denis Sassou Nguesso', 'Pascal Tsaty Mabiala', 'Guy Brice Parfait Kolélas', 'Clément Mierassa'],
  SLV: ['Nayib Bukele', 'Carlos García Saade', 'Manuel Flores', 'Nelson Guardado'],
  DNK: ['Mette Frederiksen', 'Troels Lund Poulsen', 'Lars Løkke Rasmussen', 'Inger Støjberg'],
  SGP: ['Lawrence Wong', 'Pritam Singh', 'Tan Cheng Bock', 'Chee Soon Juan'],
  LBN: ['Gebran Bassil', 'Samir Geagea', 'Nabih Berri', 'Teymur Jumblatt'],
  LBR: ['Joseph Boakai', 'George Weah', 'Nyonblee Karnga-Lawrence', 'Alexander Cummings'],
  CAF: ['Faustin-Archange Touadéra', 'Anicet-Georges Dologuélé', 'Martin Ziguélé', 'François Bozizé'],
  PSE: ['Mahmoud Abbas', 'Khalil al-Hayya', 'Ahmad Sa’adat', 'Mustafa Barghouti'],
  OMN: ['Haitham bin Tariq', 'Khalid Al Maawali', 'Said Al Harthy', 'Tarek Al Busaidi'],
  NOR: ['Jonas Gahr Støre', 'Erna Solberg', 'Sylvi Listhaug', 'Trygve Slagsvold Vedum'],
  FIN: ['Petteri Orpo', 'Riikka Purra', 'Antti Lindtman', 'Antti Kaikkonen'],
  MRT: ['Mohamed Ould Ghazouani', 'Hamadi Ould Sid’El Moctar', 'Ahmed Ould Daddah', 'Moustapha Ould Bedredine'],
  SVK: ['Robert Fico', 'Michal Šimečka', 'Matúš Šutaj Eštok', 'Andrej Danko'],
  IRL: ['Micheál Martin', 'Simon Harris', 'Mary Lou McDonald', 'Ivana Bacik'],
  NZL: ['Christopher Luxon', 'Chris Hipkins', 'David Seymour', 'Chlöe Swarbrick'],
  CRI: ['Rodrigo Chaves Robles', 'Álvaro Ramos', 'Juan Carlos Hidalgo', 'Sofía Guillén'],
  KWT: ['Mishal Al-Ahmad Al-Jaber Al-Sabah', 'Mohammed Al-Dallal', 'Ahmed Al-Saadoun', 'Saleh Al-Mulla'],
  PAN: ['José Raúl Mulino', 'Benicio Robinson', 'José Isabel Blandón', 'Ricardo Lombana'],
  HRV: ['Andrej Plenković', 'Siniša Hajdaš Dončić', 'Ivan Penava', 'Sandra Benčić'],
  GEO: ['Irakli Kobakhidze', 'Tina Bokuchava', 'Nika Gvaramia', 'Mamuka Khazaradze'],
  ERI: ['Isaias Afwerki', 'Tewelde Ghebreselassie', 'Abdella Adem', 'Mesfin Hagos'],
  MNG: ['Luvsannamsrain Oyun-Erdene', 'Luvsannyam Gantömör', 'Tserenpuntsag Dorjkhand', 'Batbaatar Bat'],
  URY: ['Yamandú Orsi', 'Álvaro Delgado', 'Andrés Ojeda', 'Guido Manini Ríos'],
  QAT: ['Tamim bin Hamad Al Thani', 'Hassan bin Abdulla Al-Ghanim', 'Saad Sherida Al-Kaabi', 'Khalid bin Khalifa Al Thani'],
  NAM: ['Netumbo Nandi-Ndaitwah', 'Panduleni Itula', 'McHenry Venaani', 'Bernadus Swartbooi'],
  BIH: ['Bakir Izetbegović', 'Milorad Dodik', 'Nermin Nikšić', 'Dragan Čović'],
  MDA: ['Maia Sandu', 'Igor Dodon', 'Vladimir Voronin', 'Ion Sula'],
  ARM: ['Nikol Pashinyan', 'Robert Kocharyan', 'Artur Vanetsyan', 'Gagik Tsarukyan'],
  GMB: ['Adama Barrow', 'Ousainou Darboe', 'Mamma Kandeh', 'Halifa Sallah'],
  JAM: ['Andrew Holness', 'Mark Golding', 'Dennis Meadows', 'Damion Crawford'],
  LTU: ['Gintautas Paluckas', 'Laurynas Kasčiūnas', 'Remigijus Žemaitaitis', 'Viktorija Čmilytė-Nielsen'],
  ALB: ['Edi Rama', 'Sali Berisha', 'Ilir Meta', 'Tom Doshi'],
  GAB: ['Brice Oligui Nguema', 'Alain Claude Bilie-By-Nze', 'Paulette Missambo', 'Alexandre Barro Chambrier'],
  BWA: ['Duma Boko', 'Mokgweetsi Masisi', 'Dumelang Saleshando', 'Mephato Reatile'],
  LSO: ['Sam Matekane', 'Mathibeli Mokhothu', 'Nkaku Kabi', 'Machesetsa Mofomobe'],
  GNB: ['Umaro Sissoco Embaló', 'Braima Camará', 'Fernando Dias', 'Nuno Gomes Nabiam'],
  SVN: ['Robert Golob', 'Janez Janša', 'Matej Tonin', 'Matjaž Han'],
  GNQ: ['Teodoro Obiang Nguema Mbasogo', 'Andrés Esono Ondó', 'Gabriel Nse Obiang', 'Severo Moto'],
  LVA: ['Evika Siliņa', 'Armands Krauze', 'Raivis Dzintars', 'Andris Šuvajevs'],
  MKD: ['Hristijan Mickoski', 'Venko Filipče', 'Ali Ahmeti', 'Izet Mexhiti'],
  BHR: ['Hamad bin Isa Al Khalifa', 'Ali Al-Muqla', 'Ali Ahmed', 'Hassan Madan'],
  TTO: ['Keith Rowley', 'Kamla Persad-Bissessar', 'Ancel Roget', 'Mickela Panday'],
  TLS: ['Xanana Gusmão', 'Mari Alkatiri', 'Mariano Sabino Lopes', 'Armanda Berta dos Santos'],
  CYP: ['Nikos Christodoulides', 'Stefanos Stefanou', 'Nikolas Papadopoulos', 'Christos Christou'],
  EST: ['Kristen Michal', 'Martin Helme', 'Mihhail Kõlvart', 'Lauri Läänemets'],
  SWZ: ['Mswati III', 'Wandile Dludlu', 'Sibongile Mazibuko', 'Jan Sithole'],
  MUS: ['Navin Ramgoolam', 'Pravind Jugnauth', 'Paul Bérenger', 'Xavier-Luc Duval'],
  DJI: ['Ismaïl Omar Guelleh', 'Ahmed Youssouf Houmed', 'Daher Ahmed Farah', 'Mohamed Daoud Chehem'],
  FJI: ['Sitiveni Rabuka', 'Inia Seruiratu', 'Biman Prasad', 'Aseri Radrodro'],
  COM: ['Azali Assoumani', 'Ahmed Abdallah Sambi', 'Mouigni Baraka', 'Mohamed Daoudou'],
  SLB: ['Jeremiah Manele', 'Matthew Wale', 'Peter Kenilorea Jr.', 'Rick Houenipwela'],
  GUY: ['Irfaan Ali', 'Aubrey Norton', 'Mark France', 'Khemraj Ramjattan'],
  BTN: ['Tshering Tobgay', 'Pema Chewang', 'Dorji Wangdi', 'Lotay Tshering'],
  LUX: ['Luc Frieden', 'Xavier Bettel', 'Francine Closener', 'Alexandra Schoos'],
  SUR: ['Chan Santokhi', 'Desi Bouterse', 'Ronnie Brunswijk', 'Gregory Rusland'],
  MNE: ['Milojko Spajić', 'Danijel Živković', 'Andrija Mandić', 'Aleksa Bečić'],
  MLT: ['Robert Abela', 'Bernard Grech', 'Sandra Gauci', 'Alexia DeBono'],
  MDV: ['Mohamed Muizzu', 'Abdulla Shahid', 'Qasim Ibrahim', 'Imran Abdulla'],
  CPV: ['Ulisses Correia e Silva', 'Rui Semedo', 'António Monteiro', 'Gilson Alves'],
  BRN: ['Hassanal Bolkiah', 'Abdul Aziz Juned', 'Yusof Hamid', 'Bahrin Abbas'],
  BLZ: ['Johnny Briceño', 'Moses Barrow', 'Patrick Rogers', 'Wil Maheia'],
  BHS: ['Philip Davis', 'Michael Pintard', 'Arinthia Komolafe', 'Lincoln Bain'],
  ISL: ['Kristrún Frostadóttir', 'Guðrún Hafsteinsdóttir', 'Þorgerður Katrín Gunnarsdóttir', 'Sigmundur Davíð Gunnlaugsson'],
  VUT: ['Charlot Salwai', 'Ishmael Kalsakau', 'Ralph Regenvanu', 'Bob Loughman'],
  BRB: ['Mia Mottley', 'Ralph Thorne', 'Verla De Peiza', 'Lynroy Scantlebury'],
  STP: ['Patrice Trovoada', 'Jorge Bom Jesus', 'Delfim Neves', 'Fradique de Menezes'],
  WSM: ['Fiamē Naomi Mataʻafa', 'Tuilaʻepa Saʻilele Malielegaoi', 'Afualo Wood Salele', 'Palusalue Faʻapo II'],
  LCA: ['Philip J. Pierre', 'Allen Chastanet', 'Therold Prudent', 'Mary Francis'],
  KIR: ['Taneti Maamau', 'Tessie Lambourne', 'Banuera Berina', 'Ieremia Tabai'],
  SYC: ['Wavel Ramkalawan', 'Patrick Herminie', 'Alain St. Ange', 'Danny Faure'],
  GRD: ['Dickon Mitchell', 'Keith Mitchell', 'Peter David', 'Chester Humphrey'],
  FSM: ['Wesley Simina', 'Aren Palik', 'Peter Christian', 'David Panuelo'],
  TON: ['Siaosi Sovaleni', 'Lord Tuʻivakano', 'Aisake Eke', 'Semisi Sika'],
  VCT: ['Ralph Gonsalves', 'Godwin Friday', 'Ivan O’Neal', 'Arnhim Eustace'],
  ATG: ['Gaston Browne', 'Jamale Pringle', 'Trevor Walker', 'Harold Lovell'],
  AND: ['Xavier Espot Zamora', 'Cerni Escalé', 'Pere Baró', 'Judith Pallarés'],
  DMA: ['Roosevelt Skerrit', 'Thomson Fontaine', 'Ronald Green', 'Hector John'],
  KNA: ['Terrance Drew', 'Shawn Richards', 'Timothy Harris', 'Mark Brantley'],
  LIE: ['Brigitte Haas', 'Daniel Oehry', 'Thomas Rehak', 'Manuela Haldner-Schierscher'],
  MCO: ['Brigitte Boccone-Pagès', 'Laurent Nouvion', 'Jean-Louis Grinda', 'Christophe Steiner'],
  MHL: ['Hilda Heine', 'David Kabua', 'Kenneth Kedi', 'Christopher Loeak'],
  SMR: ['Giancarlo Venturini', 'Gerardo Giovagnoli', 'Matteo Zeppa', 'Nicola Renzi'],
  PLW: ['Surangel Whipps Jr.', 'Tommy Remengesau Jr.', 'Johnson Toribiong', 'Jerrlyn Uduch Sengebau'],
  NRU: ['David Adeang', 'Russ Kun', 'Lionel Aingimea', 'Marcus Stephen'],
  TUV: ['Feleti Teo', 'Kausea Natano', 'Enele Sopoaga', 'Simon Kofe'],
  VAT: ['Pietro Parolin', 'Giovanni Battista Re', 'Fernando Vérgez Alzaga', 'Matteo Zuppi'],
};

// Historical scenario full party + real opposition leader sets (1914, 1920, 1939)
const HISTORICAL_PARTIES_BY_SCENARIO: Partial<Record<ScenarioId, Record<string, PartyTemplate[]>>> = {
  '1914': {
    TUR: [
      { name: 'İttihat ve Terakki Fırkası', ideology: 'nationalist', popularity: 52, leaderName: 'Said Halim Paşa / Enver Paşa' },
      { name: 'Hürriyet ve İtilaf Fırkası', ideology: 'liberal', popularity: 24, leaderName: 'Prens Sabahaddin' },
      { name: 'Osmanlı Ahrar Fırkası', ideology: 'center', popularity: 14, leaderName: 'Damat Ferit Paşa' },
      { name: 'Osmanlı Sosyalist Fırkası', ideology: 'socialist', popularity: 10, leaderName: 'Hüseyin Hilmi' },
    ],
    DEU: [
      { name: 'Alman İmparatorluk Hükümeti (Zentrum)', ideology: 'center', popularity: 38, leaderName: 'Theobald von Bethmann Hollweg' },
      { name: 'Almanya Sosyal Demokrat Partisi (SPD)', ideology: 'socialist', popularity: 34, leaderName: 'Friedrich Ebert' },
      { name: 'Alman Muhafazakâr Partisi (DKP)', ideology: 'nationalist', popularity: 16, leaderName: 'Ernst von Heydebrand' },
      { name: 'Ulusal Liberal Parti (NLP)', ideology: 'liberal', popularity: 12, leaderName: 'Ernst Bassermann' },
    ],
    RUS: [
      { name: 'Rusya İmparatorluk Meclisi (Oktobristler)', ideology: 'nationalist', popularity: 42, leaderName: 'Çar II. Nikolay' },
      { name: 'Anayasal Demokrat Parti (Kadetler)', ideology: 'liberal', popularity: 24, leaderName: 'Pavel Milyukov' },
      { name: 'Rusya Sosyal Demokrat İşçi Partisi', ideology: 'socialist', popularity: 20, leaderName: 'Vladimir Lenin' },
      { name: 'Sosyalist Devrimci Parti (SR)', ideology: 'center', popularity: 14, leaderName: 'Viktor Chernov' },
    ],
    GBR: [
      { name: 'Liberal Parti', ideology: 'liberal', popularity: 44, leaderName: 'H. H. Asquith' },
      { name: 'Muhafazakâr Parti (Unionist)', ideology: 'center', popularity: 40, leaderName: 'Bonar Law' },
      { name: 'İşçi Partisi (Labour)', ideology: 'socialist', popularity: 10, leaderName: 'Ramsay MacDonald' },
      { name: 'İrlanda Parlamenter Partisi', ideology: 'nationalist', popularity: 6, leaderName: 'John Redmond' },
    ],
    USA: [
      { name: 'Demokrat Parti', ideology: 'center', popularity: 45, leaderName: 'Woodrow Wilson' },
      { name: 'Cumhuriyetçi Parti (GOP)', ideology: 'nationalist', popularity: 41, leaderName: 'William Howard Taft' },
      { name: 'İlerici Parti (Bull Moose)', ideology: 'liberal', popularity: 9, leaderName: 'Theodore Roosevelt' },
      { name: 'Amerika Sosyalist Partisi', ideology: 'socialist', popularity: 5, leaderName: 'Eugene V. Debs' },
    ],
    FRA: [
      { name: 'Radikal-Sosyalist Parti', ideology: 'liberal', popularity: 36, leaderName: 'Raymond Poincaré' },
      { name: 'SFIO (İşçi Enternasyonali)', ideology: 'socialist', popularity: 28, leaderName: 'Jean Jaurès' },
      { name: 'Demokratik Cumhuriyetçi İttifak', ideology: 'center', popularity: 22, leaderName: 'Aristide Briand' },
      { name: 'Action Française', ideology: 'nationalist', popularity: 14, leaderName: 'Charles Maurras' },
    ],
    ITA: [
      { name: 'İtalya Liberal Birliği', ideology: 'liberal', popularity: 44, leaderName: 'Antonio Salandra' },
      { name: 'İtalya Sosyalist Partisi (PSI)', ideology: 'socialist', popularity: 26, leaderName: 'Filippo Turati' },
      { name: 'İtalyan Milliyetçi Birliği', ideology: 'nationalist', popularity: 16, leaderName: 'Enrico Corradini' },
      { name: 'Katolik Seçmen Birliği', ideology: 'religious', popularity: 14, leaderName: 'Luigi Sturzo' },
    ],
    AUT: [
      { name: 'Hristiyan Sosyal Parti', ideology: 'religious', popularity: 38, leaderName: 'Karl von Stürgkh' },
      { name: 'Avusturya Sosyal Demokrat İşçi Partisi', ideology: 'socialist', popularity: 28, leaderName: 'Victor Adler' },
      { name: 'Alman Ulusal Birliği', ideology: 'nationalist', popularity: 20, leaderName: 'Karl Hermann Wolf' },
      { name: 'Anayasal Liberal Parti', ideology: 'liberal', popularity: 14, leaderName: 'Ernst von Plener' },
    ],
    JPN: [
      { name: 'Rikken Seiyūkai', ideology: 'center', popularity: 44, leaderName: 'Ōkuma Shigenobu' },
      { name: 'Rikken Dōshikai', ideology: 'liberal', popularity: 30, leaderName: 'Katō Takaaki' },
      { name: 'Rikken Kokumintō', ideology: 'nationalist', popularity: 16, leaderName: 'Inukai Tsuyoshi' },
      { name: 'Genrō İmparatorluk Konseyi', ideology: 'religious', popularity: 10, leaderName: 'Yamagata Aritomo' },
    ],
    CHN: [
      { name: 'Beiyang Hükümeti (Anfu / Zhili)', ideology: 'nationalist', popularity: 52, leaderName: 'Yuan Shikai' },
      { name: 'Çin Milliyetçi Partisi (Kuomintang)', ideology: 'center', popularity: 28, leaderName: 'Sun Yat-sen' },
      { name: 'İlerici Parti (Jinbudang)', ideology: 'liberal', popularity: 12, leaderName: 'Liang Qichao' },
      { name: 'Birleşik Meclis Grubu', ideology: 'socialist', popularity: 8, leaderName: 'Song Jiaoren' },
    ],
    ESP: [
      { name: 'Muhafazakâr Parti', ideology: 'center', popularity: 40, leaderName: 'Eduardo Dato' },
      { name: 'İspanya Liberal Partisi', ideology: 'liberal', popularity: 34, leaderName: 'Álvaro de Figueroa' },
      { name: 'İspanyol Sosyalist İşçi Partisi (PSOE)', ideology: 'socialist', popularity: 16, leaderName: 'Pablo Iglesias' },
      { name: 'Karlist Gelenekçi Cemaat', ideology: 'religious', popularity: 10, leaderName: 'Juan Vázquez de Mella' },
    ],
    GRC: [
      { name: 'Liberal Parti (Komma Fileleftheron)', ideology: 'liberal', popularity: 48, leaderName: 'Eleftherios Venizelos' },
      { name: 'Halk Partisi (Laikon Komma)', ideology: 'center', popularity: 30, leaderName: 'Dimitrios Gounaris' },
      { name: 'Ulusal Muhafazakâr Blok', ideology: 'nationalist', popularity: 14, leaderName: 'Nikolaos Stratos' },
      { name: 'Yunan Sosyalist İşçi Partisi', ideology: 'socialist', popularity: 8, leaderName: 'Georgios Skliros' },
    ],
  },
  '1920': {
    TUR: [
      { name: 'Müdafaa-i Hukuk Cemiyeti', ideology: 'nationalist', popularity: 58, leaderName: 'Mustafa Kemal Paşa' },
      { name: 'İkinci Grup (Muhalefet Kanadı)', ideology: 'liberal', popularity: 18, leaderName: 'Ali Şükrü Bey' },
      { name: 'Hürriyet ve İtilaf Fırkası', ideology: 'religious', popularity: 14, leaderName: 'Damat Ferit Paşa' },
      { name: 'Türkiye Halk İştirakiyun Fırkası', ideology: 'socialist', popularity: 10, leaderName: 'Mustafa Suphi' },
    ],
    RUS: [
      { name: 'Rusya Komünist Partisi (Bolşevik)', ideology: 'socialist', popularity: 62, leaderName: 'Vladimir Lenin' },
      { name: 'Sol Sosyalist Devrimciler', ideology: 'center', popularity: 15, leaderName: 'Maria Spiridonova' },
      { name: 'Menşevikler', ideology: 'liberal', popularity: 13, leaderName: 'Julius Martov' },
      { name: 'Beyaz Ordu Ulusal Konseyi', ideology: 'nationalist', popularity: 10, leaderName: 'Pyotr Wrangel' },
    ],
    DEU: [
      { name: 'Almanya Sosyal Demokrat Partisi (SPD)', ideology: 'socialist', popularity: 36, leaderName: 'Friedrich Ebert' },
      { name: 'Merkez Partisi (Zentrum)', ideology: 'center', popularity: 24, leaderName: 'Matthias Erzberger' },
      { name: 'Alman Ulusal Halk Partisi (DNVP)', ideology: 'nationalist', popularity: 22, leaderName: 'Oskar Hergt' },
      { name: 'Alman Demokrat Partisi (DDP)', ideology: 'liberal', popularity: 18, leaderName: 'Hugo Preuß' },
    ],
    USA: [
      { name: 'Demokrat Parti', ideology: 'center', popularity: 42, leaderName: 'Woodrow Wilson' },
      { name: 'Cumhuriyetçi Parti (GOP)', ideology: 'nationalist', popularity: 46, leaderName: 'Warren G. Harding' },
      { name: 'Amerika Sosyalist Partisi', ideology: 'socialist', popularity: 7, leaderName: 'Eugene V. Debs' },
      { name: 'Çiftçi-İşçi Partisi', ideology: 'liberal', popularity: 5, leaderName: 'Parley P. Christensen' },
    ],
    GBR: [
      { name: 'Liberal — Muhafazakâr Koalisyon', ideology: 'liberal', popularity: 44, leaderName: 'David Lloyd George' },
      { name: 'Muhafazakâr Parti', ideology: 'center', popularity: 28, leaderName: 'Bonar Law' },
      { name: 'İşçi Partisi (Labour)', ideology: 'socialist', popularity: 20, leaderName: 'Arthur Henderson' },
      { name: 'Bağımsız Liberaller', ideology: 'nationalist', popularity: 8, leaderName: 'H. H. Asquith' },
    ],
    FRA: [
      { name: 'Ulusal Blok (Bloc National)', ideology: 'center', popularity: 44, leaderName: 'Alexandre Millerand' },
      { name: 'SFIO (Fransız Sosyalist Partisi)', ideology: 'socialist', popularity: 24, leaderName: 'Léon Blum' },
      { name: 'Radikal Parti', ideology: 'liberal', popularity: 20, leaderName: 'Édouard Herriot' },
      { name: 'Fransız Komünist Partisi (PCF)', ideology: 'nationalist', popularity: 12, leaderName: 'Marcel Cachin' },
    ],
    ITA: [
      { name: 'İtalya Liberal Partisi', ideology: 'liberal', popularity: 34, leaderName: 'Giovanni Giolitti' },
      { name: 'İtalya Sosyalist Partisi (PSI)', ideology: 'socialist', popularity: 30, leaderName: 'Giacomo Matteotti' },
      { name: 'İtalya Halk Partisi (PPI)', ideology: 'religious', popularity: 22, leaderName: 'Luigi Sturzo' },
      { name: 'Fasci Italiani di Combattimento', ideology: 'nationalist', popularity: 14, leaderName: 'Benito Mussolini' },
    ],
    GRC: [
      { name: 'Liberal Parti (Venizelistler)', ideology: 'liberal', popularity: 44, leaderName: 'Eleftherios Venizelos' },
      { name: 'Birleşik Muhalefet (Kralcılar)', ideology: 'nationalist', popularity: 42, leaderName: 'Dimitrios Gounaris' },
      { name: 'İlerici Parti', ideology: 'center', popularity: 8, leaderName: 'Georgios Kafantaris' },
      { name: 'Yunanistan Sosyalist İşçi Partisi', ideology: 'socialist', popularity: 6, leaderName: 'Avraam Benaroya' },
    ],
    POL: [
      { name: 'Polonya Halk Partisi (Piast)', ideology: 'center', popularity: 38, leaderName: 'Józef Piłsudski' },
      { name: 'Ulusal Halk Birliği (Endecja)', ideology: 'nationalist', popularity: 34, leaderName: 'Roman Dmowski' },
      { name: 'Polonya Sosyalist Partisi (PPS)', ideology: 'socialist', popularity: 18, leaderName: 'Ignacy Daszyński' },
      { name: 'Hristiyan Ulusal Partisi', ideology: 'religious', popularity: 10, leaderName: 'Wojciech Korfanty' },
    ],
    JPN: [
      { name: 'Rikken Seiyūkai', ideology: 'center', popularity: 46, leaderName: 'Hara Takashi' },
      { name: 'Kenseikai', ideology: 'liberal', popularity: 32, leaderName: 'Katō Takaaki' },
      { name: 'Rikken Kokumintō', ideology: 'nationalist', popularity: 14, leaderName: 'Inukai Tsuyoshi' },
      { name: 'Shōkō Kulübü', ideology: 'socialist', popularity: 8, leaderName: 'Kōtoku Shūsui' },
    ],
  },
  '1939': {
    TUR: [
      { name: 'Cumhuriyet Halk Partisi (CHP)', ideology: 'center', popularity: 66, leaderName: 'İsmet İnönü' },
      { name: 'Müstakil Grup (Meclis Denetimi)', ideology: 'liberal', popularity: 16, leaderName: 'Ali Rana Tarhan' },
      { name: 'Muhafazakâr Muhalefet Kanadı', ideology: 'religious', popularity: 10, leaderName: 'Kâzım Karabekir' },
      { name: 'Sosyal Reform Çevresi', ideology: 'socialist', popularity: 8, leaderName: 'Şevket Süreyya Aydemir' },
    ],
    DEU: [
      { name: 'Nasyonal Sosyalist Alman İşçi Partisi (NSDAP)', ideology: 'nationalist', popularity: 74, leaderName: 'Adolf Hitler' },
      { name: 'Sopade (SPD Yeraltı Örgütü)', ideology: 'socialist', popularity: 12, leaderName: 'Otto Wels' },
      { name: 'Katolik Merkez Muhalefeti', ideology: 'religious', popularity: 8, leaderName: 'Ludwig Kaas' },
      { name: 'Kreisau Direniş Çevresi', ideology: 'liberal', popularity: 6, leaderName: 'Carl Friedrich Goerdeler' },
    ],
    RUS: [
      { name: 'Sovyetler Birliği Komünist Partisi (SBKP)', ideology: 'socialist', popularity: 78, leaderName: 'Joseph Stalin' },
      { name: 'Sol Muhalefet Kalıntıları', ideology: 'liberal', popularity: 9, leaderName: 'Lev Troçki' },
      { name: 'Sağ Muhalefet Akımı', ideology: 'center', popularity: 7, leaderName: 'Nikolai Buharin' },
      { name: 'Rusya Ulusal Göçmen Birliği', ideology: 'nationalist', popularity: 6, leaderName: 'Anton Denikin' },
    ],
    ITA: [
      { name: 'Ulusal Faşist Parti (PNF)', ideology: 'nationalist', popularity: 70, leaderName: 'Benito Mussolini' },
      { name: 'Giustizia e Libertà (Direniş)', ideology: 'liberal', popularity: 12, leaderName: 'Ferruccio Parri' },
      { name: 'İtalya Komünist Partisi (PCI)', ideology: 'socialist', popularity: 10, leaderName: 'Palmiro Togliatti' },
      { name: 'Katolik Demokrasi Çevresi', ideology: 'religious', popularity: 8, leaderName: 'Alcide De Gasperi' },
    ],
    GBR: [
      { name: 'Muhafazakâr Parti (Conservative)', ideology: 'center', popularity: 45, leaderName: 'Winston Churchill' },
      { name: 'İşçi Partisi (Labour)', ideology: 'socialist', popularity: 35, leaderName: 'Clement Attlee' },
      { name: 'Liberal Parti', ideology: 'liberal', popularity: 13, leaderName: 'Archibald Sinclair' },
      { name: 'Ulusal Liberal Parti', ideology: 'nationalist', popularity: 7, leaderName: 'John Simon' },
    ],
    USA: [
      { name: 'Demokrat Parti', ideology: 'center', popularity: 54, leaderName: 'Franklin D. Roosevelt' },
      { name: 'Cumhuriyetçi Parti (GOP)', ideology: 'nationalist', popularity: 39, leaderName: 'Robert A. Taft' },
      { name: 'Amerika Sosyalist Partisi', ideology: 'socialist', popularity: 4, leaderName: 'Norman Thomas' },
      { name: 'İlerici Parti', ideology: 'liberal', popularity: 3, leaderName: 'Robert M. La Follette Jr.' },
    ],
    FRA: [
      { name: 'Radikal-Sosyalist Parti', ideology: 'center', popularity: 34, leaderName: 'Édouard Daladier' },
      { name: 'SFIO (Sosyalist Parti)', ideology: 'socialist', popularity: 29, leaderName: 'Léon Blum' },
      { name: 'Fransız Sosyal Partisi (PSF)', ideology: 'nationalist', popularity: 21, leaderName: 'François de La Rocque' },
      { name: 'Fransız Komünist Partisi (PCF)', ideology: 'liberal', popularity: 16, leaderName: 'Maurice Thorez' },
    ],
    JPN: [
      { name: 'Taisei Yokusankai (İmparatorluk Birliği)', ideology: 'nationalist', popularity: 64, leaderName: 'Fumimaro Konoe' },
      { name: 'Rikken Minseitō', ideology: 'liberal', popularity: 16, leaderName: 'Machida Chūji' },
      { name: 'Rikken Seiyūkai', ideology: 'center', popularity: 12, leaderName: 'Kuhara Fusanosuke' },
      { name: 'Shakai Taishūtō', ideology: 'socialist', popularity: 8, leaderName: 'Abe Isoo' },
    ],
    POL: [
      { name: 'Ulusal Birlik Kampı (Sanacja)', ideology: 'nationalist', popularity: 52, leaderName: 'Ignacy Mościcki' },
      { name: 'Ulusal Parti (Stronnictwo Narodowe)', ideology: 'center', popularity: 22, leaderName: 'Tadeusz Bielecki' },
      { name: 'Polonya Sosyalist Partisi (PPS)', ideology: 'socialist', popularity: 16, leaderName: 'Mieczysław Niedziałkowski' },
      { name: 'Halk Partisi (Stronnictwo Ludowe)', ideology: 'liberal', popularity: 10, leaderName: 'Wincenty Witos' },
    ],
    ESP: [
      { name: 'FET y de las JONS (Ulusal Hareket)', ideology: 'nationalist', popularity: 62, leaderName: 'Francisco Franco' },
      { name: 'PSOE (Sürgün Cumhuriyetçileri)', ideology: 'socialist', popularity: 16, leaderName: 'Juan Negrín' },
      { name: 'Cumhuriyetçi Sol (Izquierda Republicana)', ideology: 'liberal', popularity: 12, leaderName: 'Manuel Azaña' },
      { name: 'Karlist Gelenekçi Kanat', ideology: 'religious', popularity: 10, leaderName: 'Manuel Fal Conde' },
    ],
    CHN: [
      { name: 'Çin Milliyetçi Partisi (Kuomintang)', ideology: 'nationalist', popularity: 56, leaderName: 'Chiang Kai-shek' },
      { name: 'Çin Komünist Partisi (ÇKP)', ideology: 'socialist', popularity: 28, leaderName: 'Mao Zedong' },
      { name: 'Çin Gençlik Partisi', ideology: 'center', popularity: 9, leaderName: 'Zeng Qi' },
      { name: 'Ulusal Sosyalist Parti', ideology: 'liberal', popularity: 7, leaderName: 'Carsun Chang' },
    ],
  },
};

const HISTORICAL_COUNTRY_LEADERS: Partial<Record<ScenarioId, Record<string, string>>> = {
  '1914': {
    TUR: 'Sultan V. Mehmed',
    AUT: 'İmparator I. Franz Joseph',
    ITA: 'III. Vittorio Emanuele',
    JPN: 'İmparator Taishō',
    CHN: 'Yuan Shikai',
    BEL: 'I. Albert',
    NLD: 'Pieter Cort van der Linden',
    SWE: 'Hjalmar Hammarskjöld',
    NOR: 'Gunnar Knudsen',
    DNK: 'Carl Theodor Zahle',
    CHE: 'Arthur Hoffmann',
    PRT: 'Bernardino Machado',
    ROU: 'Ion I. C. Brătianu',
    BGR: 'Vasil Radoslavov',
    SRB: 'Nikola Pašić',
    HUN: 'István Tisza',
    CAN: 'Robert Borden',
    AUS: 'Joseph Cook',
    BRA: 'Hermes da Fonseca',
    ARG: 'Roque Sáenz Peña',
    MEX: 'Venustiano Carranza',
    IRN: 'Ahmed Şah Kaçar',
    ETH: 'Lij Iyasu',
    THA: 'Kral VI. Rama',
    AFG: 'Habibullah Han',
    EGY: 'Hüseyin Kamil',
  },
  '1920': {
    CHN: 'Sun Yat-sen',
    ESP: 'Eduardo Dato',
    BEL: 'Léon Delacroix',
    NLD: 'Charles Ruijs de Beerenbrouck',
    SWE: 'Hjalmar Branting',
    NOR: 'Otto Bahr Halvorsen',
    DNK: 'Niels Neergaard',
    CHE: 'Giuseppe Motta',
    PRT: 'António Granjo',
    ROU: 'Alexandru Averescu',
    BGR: 'Aleksandar Stamboliyski',
    SRB: 'Milenko Vesnić',
    HUN: 'Miklós Horthy',
    AUT: 'Karl Renner',
    CAN: 'Arthur Meighen',
    AUS: 'Billy Hughes',
    BRA: 'Epitácio Pessoa',
    ARG: 'Hipólito Yrigoyen',
    MEX: 'Álvaro Obregón',
    IRN: 'Ahmed Şah Kaçar',
    AFG: 'Amanullah Han',
    SAU: 'Abdülaziz İbn Suud',
    EGY: 'I. Fuad',
    ETH: 'Zewditu',
  },
  '1939': {
    JPN: 'İmparator Hirohito',
    BEL: 'Hubert Pierlot',
    NLD: 'Dirk Jan de Geer',
    SWE: 'Per Albin Hansson',
    NOR: 'Johan Nygaardsvold',
    DNK: 'Thorvald Stauning',
    CHE: 'Philipp Etter',
    PRT: 'António de Oliveira Salazar',
    ROU: 'Kral II. Carol',
    BGR: 'Georgi Kyoseivanov',
    SRB: 'Dragiša Cvetković',
    HUN: 'Miklós Horthy',
    GRC: 'Ioannis Metaxas',
    FIN: 'Aimo Cajander',
    CAN: 'William Lyon Mackenzie King',
    AUS: 'Robert Menzies',
    BRA: 'Getúlio Vargas',
    ARG: 'Roberto Marcelino Ortiz',
    MEX: 'Lázaro Cárdenas',
    IRN: 'Rıza Şah Pehlevi',
    SAU: 'Abdülaziz İbn Suud',
    EGY: 'Kral Faruk',
    ETH: 'Haile Selassie',
    AFG: 'Muhammed Zahir Şah',
    IND: 'Mahatma Gandhi',
    IRQ: 'Nuri al-Said',
  },
};

export function getScenarioRealLeaderName(
  iso3: string,
  scenarioId: ScenarioId,
  region?: string,
  civilizationId?: string
): string {
  const histLead = HISTORICAL_COUNTRY_LEADERS[scenarioId]?.[iso3];
  if (histLead) return histLead;
  const histParties = HISTORICAL_PARTIES_BY_SCENARIO[scenarioId]?.[iso3];
  if (histParties?.[0]?.leaderName) return histParties[0].leaderName;
  if (scenarioId === '2026' && REAL_PARTY_LEADERS[iso3]?.[0]) {
    return REAL_PARTY_LEADERS[iso3][0];
  }
  // Deterministic culturally matched historical leader name so 2026 politicians never appear in 1914/1920/1939
  return generateDeterministicCulturalName(iso3, scenarioId, 0, region, civilizationId);
}

export type CultureNamePoolKey =
  | 'turkish'
  | 'turkic_central_asia'
  | 'persian'
  | 'arabic_mashriq'
  | 'arabic_maghreb'
  | 'israeli'
  | 'caucasian'
  | 'germanic'
  | 'dutch'
  | 'french'
  | 'anglo'
  | 'iberian'
  | 'latam_spanish'
  | 'lusophone'
  | 'italian'
  | 'east_slavic'
  | 'west_slavic'
  | 'south_slavic'
  | 'baltic'
  | 'nordic'
  | 'greek'
  | 'hungarian'
  | 'romanian'
  | 'albanian'
  | 'chinese'
  | 'japanese'
  | 'korean'
  | 'vietnamese'
  | 'mongolian'
  | 'south_asian'
  | 'southeast_asian'
  | 'west_african'
  | 'east_central_african'
  | 'ethiopian_horn'
  | 'pacific';

interface CultureNamePool {
  firstMale: string[];
  firstFemale: string[];
  last: string[];
  familyFirst?: boolean;
}

const CULTURE_NAME_POOLS: Record<CultureNamePoolKey, CultureNamePool> = {
  turkish: {
    firstMale: ['Alparslan', 'Barış', 'Cemil', 'Doğan', 'Emre', 'Faruk', 'Gökhan', 'Halil', 'İbrahim', 'Kaan', 'Levent', 'Murat', 'Necdet', 'Oğuz', 'Selim', 'Tarık', 'Uğur', 'Volkan', 'Yavuz', 'Zeki'],
    firstFemale: ['Aylin', 'Defne', 'Elif', 'Selin', 'Meral', 'Zeynep', 'Nihal', 'Hande', 'Canan', 'Esra'],
    last: ['Aksoy', 'Albayrak', 'Aydın', 'Başaran', 'Çelik', 'Demirtaş', 'Erdoğan', 'Güneş', 'Karahan', 'Kaya', 'Kılıç', 'Korkmaz', 'Öztürk', 'Sancak', 'Şahin', 'Turan', 'Yalçın', 'Yıldırım'],
  },
  turkic_central_asia: {
    firstMale: ['Nursultan', 'Shavkat', 'Almazbek', 'Serdar', 'Timur', 'Baurzhan', 'Azamat', 'Erlan', 'Rustam', 'Temir', 'Kanat', 'Daniyar', 'Murat', 'Batyr'],
    firstFemale: ['Dariga', 'Gulnara', 'Aigul', 'Madina', 'Saida', 'Cholpon', 'Dinara'],
    last: ['Nazarbayev', 'Mirziyoyev', 'Atambayev', 'Berdimuhamedov', 'Tashiyev', 'Suleymenov', 'Kasymov', 'Akhmetov', 'Karimov', 'Orazov', 'Tolegenov', 'Bekov', 'Alimov', 'Sadykov'],
  },
  persian: {
    firstMale: ['Dariush', 'Cyrus', 'Farhad', 'Reza', 'Bahram', 'Mehrdad', 'Hossein', 'Javad', 'Masoud', 'Kaveh', 'Saeed', 'Emomali', 'Rahim', 'Hamid'],
    firstFemale: ['Shirin', 'Parisa', 'Mitra', 'Nazanin', 'Soraya', 'Laleh', 'Fatemeh'],
    last: ['Pahlavi', 'Amini', 'Zarif', 'Khatami', 'Shirazi', 'Hedayat', 'Rahmon', 'Kazemi', 'Bakhtiari', 'Tehrani', 'Mansouri', 'Nouri', 'Azizi', 'Farrokhzad'],
  },
  arabic_mashriq: {
    firstMale: ['Tariq', 'Faisal', 'Nasser', 'Karim', 'Zaid', 'Omar', 'Khalid', 'Samir', 'Walid', 'Mustafa', 'Mansour', 'Adel', 'Youssef', 'Rashid'],
    firstFemale: ['Rania', 'Leila', 'Nadia', 'Huda', 'Salma', 'Amira', 'Samira'],
    last: ['Al-Mansoor', 'Al-Hashimi', 'El-Masri', 'Al-Hariri', 'Al-Khatib', 'Al-Sabah', 'Al-Saud', 'Al-Qasimi', 'Al-Douri', 'Al-Nasser', 'Al-Tamimi', 'Haddad', 'Farouk', 'Barakat'],
  },
  arabic_maghreb: {
    firstMale: ['Abdelaziz', 'Rachid', 'Yassine', 'Mehdi', 'Karim', 'Mourad', 'Brahim', 'Tarek', 'Hicham', 'Nabil', 'Sami', 'Lotfi'],
    firstFemale: ['Khadija', 'Fatima', 'Amina', 'Soraya', 'Meriem', 'Nawal'],
    last: ['Benali', 'Benslimane', 'El-Fassi', 'Benjelloun', 'Bourguiba', 'Belhaj', 'Zitouni', 'Amrani', 'Chraibi', 'Khelifi', 'Mansouri', 'Bouazizi'],
  },
  israeli: {
    firstMale: ['Ehud', 'Yitzhak', 'Avi', 'Noam', 'Gideon', 'Dov', 'Yair', 'Amir', 'Eitan', 'Shimon'],
    firstFemale: ['Tzipi', 'Merav', 'Ayelet', 'Orna', 'Dalia', 'Yael'],
    last: ['Rabin', 'Livni', 'Barak', 'Shamir', 'Herzog', 'Ben-Ami', 'Edelstein', 'Galant', 'Ashkenazi', 'Dayan'],
  },
  caucasian: {
    firstMale: ['Levan', 'Giorgi', 'Irakli', 'Zurab', 'Davit', 'Tigran', 'Armen', 'Vardan', 'Sargis', 'Hayk', 'Mikheil'],
    firstFemale: ['Nino', 'Salome', 'Tamar', 'Ketevan', 'Anahit', 'Lilit'],
    last: ['Kipiani', 'Chavchavadze', 'Maisuradze', 'Gogoladze', 'Sargsyan', 'Petrosyan', 'Grigoryan', 'Melikyan', 'Beridze', 'Abashidze'],
  },
  germanic: {
    firstMale: ['Friedrich', 'Lukas', 'Heinrich', 'Wolfgang', 'Stefan', 'Matthias', 'Klaus', 'Martin', 'Sebastian', 'Tobias', 'Alexander', 'Christian'],
    firstFemale: ['Ursula', 'Annalena', 'katrin', 'Franziska', 'Sabine', 'Heike', 'Claudia'],
    last: ['Weber', 'Hoffmann', 'Schäfer', 'Bauer', 'Richter', 'Wagner', 'Becker', 'Klein', 'Wolf', 'Neumann', 'Zimmermann', 'Krüger', 'Baumann', 'Hartmann'],
  },
  dutch: {
    firstMale: ['Willem', 'Pieter', 'Hendrik', 'Jeroen', 'Bram', 'Klaas', 'Dirk', 'Bart', 'Sander', 'Maarten'],
    firstFemale: ['Sophie', 'Anouk', 'Sigrid', 'Marjolijn', 'Femke', 'Lotte'],
    last: ['Van Dijk', 'De Vries', 'Bakker', 'Jansen', 'Visser', 'Smit', 'Meijer', 'De Boer', 'Van den Berg', 'Peeters', 'Maes', 'Vermeulen'],
  },
  french: {
    firstMale: ['Jean-Baptiste', 'Henri', 'François', 'Laurent', 'Olivier', 'Philippe', 'Antoine', 'Édouard', 'Sébastien', 'Thierry', 'Pascal', 'Nicolas'],
    firstFemale: ['Claire', 'Valérie', 'Élisabeth', 'Camille', 'Ségolène', 'Sophie', 'Hélène'],
    last: ['Delacroix', 'Moreau', 'Lefèvre', 'Rousseau', 'Beaumont', 'Girard', 'Chevalier', 'Mercier', 'Lemaire', 'Fontaine', 'Marchand', 'Vasseur'],
  },
  anglo: {
    firstMale: ['Arthur', 'Edward', 'James', 'William', 'Robert', 'Thomas', 'George', 'Henry', 'Charles', 'Richard', 'Michael', 'David'],
    firstFemale: ['Margaret', 'Eleanor', 'Claire', 'Victoria', 'Sarah', 'Catherine', 'Rachel'],
    last: ['Bennett', 'Whitaker', 'Ashford', 'Harrison', 'Crawford', 'Mitchell', 'Sterling', 'Donovan', 'Caldwell', 'Campbell', 'Hamilton', 'Fletcher'],
  },
  iberian: {
    firstMale: ['Alejandro', 'Carlos', 'Javier', 'Fernando', 'Mateo', 'Pablo', 'Rafael', 'Ignacio', 'Rodrigo', 'Álvaro', 'Diego'],
    firstFemale: ['Carmen', 'Isabel', 'Beatriz', 'Lucía', 'Elena', 'Pilar'],
    last: ['Serrano', 'Mendoza', 'Navarro', 'Ortega', 'Delgado', 'Herrera', 'Domínguez', 'Vázquez', 'Castillo', 'Morales', 'Iglesias', 'Pardo'],
  },
  latam_spanish: {
    firstMale: ['Mateo', 'Sebastián', 'Emiliano', 'Andrés', 'Rodrigo', 'Patricio', 'Esteban', 'Mauricio', 'Hernán', 'Gonzalo', 'Guillermo', 'Ernesto'],
    firstFemale: ['Valeria', 'Camila', 'Sofía', 'Mariana', 'Gabriela', 'Patricia'],
    last: ['Vargas', 'Salazar', 'Montoya', 'Echeverría', 'Rojas', 'Cárdenas', 'Alvarado', 'Peñaloza', 'Quintero', 'Figueroa', 'Ibarra', 'Pacheco'],
  },
  lusophone: {
    firstMale: ['João', 'Henrique', 'Gonçalo', 'Tiago', 'Diogo', 'Afonso', 'Eduardo', 'Marcelo', 'Vasco', 'Duarte', 'António', 'Bernardo'],
    firstFemale: ['Beatriz', 'Inês', 'Mariana', 'Catarina', 'Sofia', 'Teresa'],
    last: ['Almeida', 'Ferreira', 'Monteiro', 'Oliveira', 'Cardoso', 'Ribeiro', 'Teixeira', 'Nogueira', 'Carvalho', 'Sousa', 'Mendes', 'Barbosa'],
  },
  italian: {
    firstMale: ['Marco', 'Lorenzo', 'Matteo', 'Alessandro', 'Federico', 'Gianluca', 'Niccolò', 'Pietro', 'Enrico', 'Claudio', 'Roberto'],
    firstFemale: ['Chiara', 'Federica', 'Elena', 'Giulia', 'Beatrice', 'Alessandra'],
    last: ['Moretti', 'Conti', 'Bellini', 'Ferrara', 'Marchetti', 'Lombardi', 'Visconti', 'Rinaldi', 'De Luca', 'Galli', 'Fontana', 'Leone'],
  },
  east_slavic: {
    firstMale: ['Viktor', 'Aleksey', 'Sergey', 'Nikolay', 'Andrey', 'Mikhail', 'Dmitri', 'Pavel', 'Oleg', 'Igor', 'Boris', 'Artem'],
    firstFemale: ['Svetlana', 'Natalia', 'Tatiana', 'Irina', 'Oksana', 'Elena'],
    last: ['Volkov', 'Morozov', 'Sokolov', 'Lebedev', 'Kozlov', 'Kovalenko', 'Bondarenko', 'Shevchenko', 'Melnyk', 'Orlov', 'Pavlov', 'Kuznetsov'],
  },
  west_slavic: {
    firstMale: ['Marek', 'Tomasz', 'Krzysztof', 'Jan', 'Piotr', 'Jakub', 'Václav', 'Ondřej', 'Michal', 'Lukáš', 'Martin'],
    firstFemale: ['Katarzyna', 'Agnieszka', 'Zuzana', 'Klára', 'Petra', 'Magdalena'],
    last: ['Nowak', 'Kowalski', 'Wiśniewski', 'Novák', 'Dvořák', 'Svoboda', 'Kováč', 'Zieliński', 'Kaminski', 'Černý', 'Horák', 'Procházka'],
  },
  south_slavic: {
    firstMale: ['Marko', 'Nikola', 'Dragan', 'Luka', 'Ivan', 'Zoran', 'Stefan', 'Goran', 'Miroslav', 'Boris', 'Petar', 'Dejan'],
    firstFemale: ['Jelena', 'Milica', 'Ana', 'Vesna', 'Marija', 'Ivana'],
    last: ['Kovačević', 'Petrović', 'Marković', 'Horvat', 'Babić', 'Novak', 'Georgiev', 'Dimitrov', 'Nikolić', 'Stojanović', 'Popović', 'Vuković'],
  },
  baltic: {
    firstMale: ['Mindaugas', 'Vytautas', 'Darius', 'Jānis', 'Māris', 'Andris', 'Tõnis', 'Margus', 'Kaspars', 'Gediminas'],
    firstFemale: ['Rasa', 'Laima', 'Ilze', 'Dace', 'Katri', 'Kadri'],
    last: ['Kazlauskas', 'Petrauskas', 'Jankauskas', 'Bērziņš', 'Kalniņš', 'Ozoliņš', 'Tamm', 'Saar', 'Kask', 'Mägi'],
  },
  nordic: {
    firstMale: ['Henrik', 'Sven', 'Anders', 'Mikkel', 'Lars', 'Mads', 'Eirik', 'Olli', 'Pekka', 'Jón', 'Magnus', 'Fredrik'],
    firstFemale: ['Astrid', 'Freja', 'Ingrid', 'Sanna', 'Katrin', 'Signe'],
    last: ['Lindqvist', 'Sørensen', 'Johansson', 'Bergström', 'Nyström', 'Møller', 'Halvorsen', 'Virtanen', 'Korhonen', 'Jónsson', 'Lindholm', 'Hansen'],
  },
  greek: {
    firstMale: ['Nikos', 'Kostas', 'Georgios', 'Dimitris', 'Panagiotis', 'Vasilis', 'Stavros', 'Alexandros', 'Christos', 'Evangelos'],
    firstFemale: ['Eleni', 'Sofia', 'Maria', 'Katerina', 'Ioanna', 'Dora'],
    last: ['Papadopoulos', 'Nikolaidis', 'Georgiou', 'Karamanlis', 'Venizelos', 'Vlahos', 'Anagnostopoulos', 'Economou', 'Makris', 'Pappas'],
  },
  hungarian: {
    firstMale: ['István', 'Zoltán', 'Attila', 'Gábor', 'László', 'Tamás', 'Balázs', 'Ferenc', 'János', 'Miklós'],
    firstFemale: ['Katalin', 'Ágnes', 'Eszter', 'Judit', 'Réka', 'Zsuzsanna'],
    last: ['Kovács', 'Nagy', 'Szabó', 'Tóth', 'Varga', 'Kiss', 'Molnár', 'Németh', 'Farkas', 'Balogh'],
  },
  romanian: {
    firstMale: ['Mihai', 'Andrei', 'Alexandru', 'Radu', 'Ștefan', 'Vlad', 'Cristian', 'Bogdan', 'Nicolae', 'Florin'],
    firstFemale: ['Ioana', 'Andreea', 'Raluca', 'Simona', 'Gabriela', 'Alina'],
    last: ['Popescu', 'Ionescu', 'Popa', 'Dumitru', 'Stan', 'Stoica', 'Gheorghe', 'Rusu', 'Munteanu', 'Marin'],
  },
  albanian: {
    firstMale: ['Arben', 'Ilir', 'Bujar', 'Fatos', 'Besnik', 'Kujtim', 'Dritan', 'Erion', 'Shkëlzen', 'Lulzim'],
    firstFemale: ['Lindita', 'Mimoza', 'Teuta', 'Elona', 'Albana', 'Blerta'],
    last: ['Hoxha', 'Basha', 'Krasniqi', 'Gashi', 'Berisha', 'Shehu', 'Frashëri', 'Kelmendi', 'Xhafa', 'Dervishi'],
  },
  chinese: {
    firstMale: ['Wei', 'Ming', 'Jun', 'Qiang', 'Zhiyuan', 'Jianhua', 'Wenbo', 'Haoran', 'Chunlei', 'Guoliang'],
    firstFemale: ['Fang', 'Lihua', 'Jing', 'Xiaoyan', 'Meiling', 'Ying'],
    last: ['Zhang', 'Wang', 'Li', 'Chen', 'Liu', 'Yang', 'Zhao', 'Huang', 'Zhou', 'Wu', 'Sun', 'Xu'],
    familyFirst: true,
  },
  japanese: {
    firstMale: ['Kenji', 'Takashi', 'Hiroshi', 'Shinji', 'Taro', 'Koichi', 'Daisuke', 'Masato', 'Kazuo', 'Yoshihiro'],
    firstFemale: ['Yuriko', 'Sanae', 'Keiko', 'Aiko', 'Haruka', 'Naoko'],
    last: ['Takahashi', 'Sato', 'Suzuki', 'Tanaka', 'Watanabe', 'Kobayashi', 'Nakamura', 'Yamamoto', 'Kato', 'Yoshida'],
  },
  korean: {
    firstMale: ['Min-ho', 'Seung-hwan', 'Jae-hyun', 'Dong-wook', 'Young-soo', 'Hyun-woo', 'Tae-young', 'Sang-hoon', 'Kyung-soo', 'Jin-woo'],
    firstFemale: ['Ji-hyun', 'Eun-jung', 'Hye-jin', 'Soo-yeon', 'Mi-young', 'Yeon-hee'],
    last: ['Kim', 'Lee', 'Park', 'Choi', 'Jung', 'Kang', 'Cho', 'Yoon', 'Jang', 'Lim'],
    familyFirst: true,
  },
  vietnamese: {
    firstMale: ['Văn Hùng', 'Minh Tuấn', 'Quốc Bảo', 'Hải Nam', 'Đức Thắng', 'Thanh Tùng', 'Hoàng Long', 'Quang Huy', 'Anh Dũng', 'Xuân Phúc'],
    firstFemale: ['Thị Lan', 'Thu Hương', 'Ngọc Ánh', 'Minh Châu', 'Thanh Hà', 'Kim Ngân'],
    last: ['Nguyễn', 'Trần', 'Lê', 'Phạm', 'Hoàng', 'Vũ', 'Đặng', 'Bùi', 'Đỗ', 'Ngô'],
    familyFirst: true,
  },
  mongolian: {
    firstMale: ['Batbayar', 'Ganbaatar', 'Enkhbat', 'Munkhbat', 'Tuvshinbayar', 'Sukhbaatar', 'Batzorig', 'Otgonbayar', 'Temuulen', 'Altangerel'],
    firstFemale: ['Oyunchimeg', 'Narantsetseg', 'Altantsetseg', 'Enkhtuya', 'Sarantuya'],
    last: ['Damdin', 'Dorj', 'Gombo', 'Namsrai', 'Tseren', 'Chuluun', 'Bold', 'Erdenebat', 'Lkhagva', 'Purev'],
  },
  south_asian: {
    firstMale: ['Rajesh', 'Vikram', 'Arjun', 'Siddharth', 'Rohan', 'Anil', 'Deepak', 'Tariq', 'Imran', 'Kamran', 'Prakash', 'Suresh'],
    firstFemale: ['Priya', 'Ananya', 'Sunita', 'Kavita', 'Ayesha', 'Nusrat'],
    last: ['Sharma', 'Patel', 'Verma', 'Mehta', 'Kapoor', 'Desai', 'Nair', 'Rao', 'Khan', 'Qureshi', 'Chowdhury', 'Rahman'],
  },
  southeast_asian: {
    firstMale: ['Budi', 'Agus', 'Hendra', 'Wijaya', 'Somchai', 'Niran', 'Thaksin', 'Kyaw', 'Htun', 'Ramon', 'Rafael', 'Danilo'],
    firstFemale: ['Siti', 'Sri', 'Ratna', 'Siriporn', 'Khin', 'Marisol'],
    last: ['Santoso', 'Wibowo', 'Pratama', 'Kusuma', 'Charoenpura', 'Sukhum', 'Aung', 'Win', 'Santos', 'Reyes', 'Bautista', 'Mendoza'],
  },
  west_african: {
    firstMale: ['Kwame', 'Kofi', 'Chukwuemeka', 'Tunde', 'Babacar', 'Moussa', 'Ibrahima', 'Sékou', 'Ousmane', 'Amadou', 'Koffi', 'Bakary'],
    firstFemale: ['Amina', 'Ngozi', 'Fatoumata', 'Mariama', 'Adjoa', 'Kadiatou'],
    last: ['Mensah', 'Adeyemi', 'Okafor', 'Diallo', 'Ndiaye', 'Touré', 'Traoré', 'Keïta', 'Coulibaly', 'Cissé', 'Boateng', 'Ouattara'],
  },
  east_central_african: {
    firstMale: ['Joseph', 'Samuel', 'Daniel', 'Patrick', 'Emmanuel', 'Juma', 'Amani', 'Tendai', 'Thabo', 'Sipho', 'Chisomo', 'Jean-Paul'],
    firstFemale: ['Grace', 'Wanjiku', 'Neema', 'Nomsa', 'Chantal', 'Esther'],
    last: ['Kenyatta', 'Odinga', 'Moyo', 'Ndlovu', 'Dlamini', 'Kamau', 'Mwangi', 'Phiri', 'Banda', 'Nkurunziza', 'Mukasa', 'Kagame'],
  },
  ethiopian_horn: {
    firstMale: ['Dawit', 'Haile', 'Tadesse', 'Abebe', 'Girma', 'Yohannes', 'Bereket', 'Mohamed', 'Abdi', 'Farah', 'Hassan', 'Ismail'],
    firstFemale: ['Tigist', 'Selamawit', 'Mekdes', 'Halima', 'Fadumo', 'Hawa'],
    last: ['Tesfaye', 'Bekele', 'Gebre', 'Mekonnen', 'Tadesse', 'Alemu', 'Warsame', 'Gelle', 'Barre', 'Roble', 'Duale', 'Afwerki'],
  },
  pacific: {
    firstMale: ['Tui', 'Semi', 'Mikaele', 'Ratu', 'Pita', 'Kitione', 'Tevita', 'Sione', 'Viliami', 'Manu'],
    firstFemale: ['Sina', 'Leilani', 'Mere', 'Losa', 'Mele', 'Moana'],
    last: ['Mara', 'Bavadra', 'Tupou', 'Malielegaoi', 'Vunibaka', 'Koro', 'Naitoko', 'Somare', 'Namaliu', 'Lini'],
  },
};

const ISO3_CULTURE_MAP: Record<string, CultureNamePoolKey> = {
  TUR: 'turkish', AZE: 'turkish',
  KAZ: 'turkic_central_asia', UZB: 'turkic_central_asia', KGZ: 'turkic_central_asia', TKM: 'turkic_central_asia',
  IRN: 'persian', AFG: 'persian', TJK: 'persian',
  EGY: 'arabic_mashriq', SAU: 'arabic_mashriq', IRQ: 'arabic_mashriq', SYR: 'arabic_mashriq',
  JOR: 'arabic_mashriq', LBN: 'arabic_mashriq', PSE: 'arabic_mashriq', YEM: 'arabic_mashriq',
  OMN: 'arabic_mashriq', ARE: 'arabic_mashriq', QAT: 'arabic_mashriq', KWT: 'arabic_mashriq',
  BHR: 'arabic_mashriq', SDN: 'arabic_mashriq',
  MAR: 'arabic_maghreb', DZA: 'arabic_maghreb', TUN: 'arabic_maghreb', LBY: 'arabic_maghreb', MRT: 'arabic_maghreb',
  ISR: 'israeli',
  GEO: 'caucasian', ARM: 'caucasian',
  DEU: 'germanic', AUT: 'germanic', CHE: 'germanic', LIE: 'germanic', LUX: 'germanic',
  NLD: 'dutch', BEL: 'dutch', SUR: 'dutch',
  FRA: 'french', MCO: 'french', HTI: 'french',
  USA: 'anglo', GBR: 'anglo', CAN: 'anglo', AUS: 'anglo', NZL: 'anglo', IRL: 'anglo',
  JAM: 'anglo', BHS: 'anglo', BRB: 'anglo', BLZ: 'anglo', TTO: 'anglo', GUY: 'anglo',
  LCA: 'anglo', GRD: 'anglo', VCT: 'anglo', ATG: 'anglo', DMA: 'anglo', KNA: 'anglo', MLT: 'anglo',
  ESP: 'iberian', AND: 'iberian',
  MEX: 'latam_spanish', COL: 'latam_spanish', ARG: 'latam_spanish', PER: 'latam_spanish',
  VEN: 'latam_spanish', CHL: 'latam_spanish', ECU: 'latam_spanish', GTM: 'latam_spanish',
  CUB: 'latam_spanish', BOL: 'latam_spanish', DOM: 'latam_spanish', HND: 'latam_spanish',
  PRY: 'latam_spanish', SLV: 'latam_spanish', NIC: 'latam_spanish', CRI: 'latam_spanish',
  PAN: 'latam_spanish', URY: 'latam_spanish',
  BRA: 'lusophone', PRT: 'lusophone', AGO: 'lusophone', MOZ: 'lusophone',
  CPV: 'lusophone', GNB: 'lusophone', STP: 'lusophone', TLS: 'lusophone',
  ITA: 'italian', SMR: 'italian', VAT: 'italian',
  RUS: 'east_slavic', UKR: 'east_slavic', BLR: 'east_slavic',
  POL: 'west_slavic', CZE: 'west_slavic', SVK: 'west_slavic',
  SRB: 'south_slavic', HRV: 'south_slavic', BIH: 'south_slavic', SVN: 'south_slavic',
  MKD: 'south_slavic', MNE: 'south_slavic', BGR: 'south_slavic',
  LTU: 'baltic', LVA: 'baltic', EST: 'baltic',
  SWE: 'nordic', NOR: 'nordic', DNK: 'nordic', FIN: 'nordic', ISL: 'nordic',
  GRC: 'greek', CYP: 'greek',
  HUN: 'hungarian', ROU: 'romanian', MDA: 'romanian', ALB: 'albanian',
  CHN: 'chinese', SGP: 'chinese',
  JPN: 'japanese',
  KOR: 'korean', PRK: 'korean',
  VNM: 'vietnamese',
  MNG: 'mongolian',
  IND: 'south_asian', PAK: 'south_asian', BGD: 'south_asian', NPL: 'south_asian',
  LKA: 'south_asian', BTN: 'south_asian', MDV: 'south_asian',
  IDN: 'southeast_asian', MYS: 'southeast_asian', BRN: 'southeast_asian', PHL: 'southeast_asian',
  THA: 'southeast_asian', MMR: 'southeast_asian', KHM: 'southeast_asian', LAO: 'southeast_asian',
  NGA: 'west_african', GHA: 'west_african', CIV: 'west_african', SEN: 'west_african',
  MLI: 'west_african', BFA: 'west_african', NER: 'west_african', GIN: 'west_african',
  BEN: 'west_african', TGO: 'west_african', SLE: 'west_african', LBR: 'west_african',
  GMB: 'west_african', CMR: 'west_african', GNQ: 'west_african', GAB: 'west_african',
  COG: 'west_african', TCD: 'west_african', CAF: 'west_african',
  COD: 'east_central_african', TZA: 'east_central_african', KEN: 'east_central_african',
  UGA: 'east_central_african', ZAF: 'east_central_african', MWI: 'east_central_african',
  ZMB: 'east_central_african', ZWE: 'east_central_african', RWA: 'east_central_african',
  BDI: 'east_central_african', SSD: 'east_central_african', NAM: 'east_central_african',
  BWA: 'east_central_african', LSO: 'east_central_african', SWZ: 'east_central_african',
  MDG: 'east_central_african', MUS: 'east_central_african', SYC: 'east_central_african', COM: 'east_central_african',
  ETH: 'ethiopian_horn', ERI: 'ethiopian_horn', SOM: 'ethiopian_horn', DJI: 'ethiopian_horn',
  PNG: 'pacific', FJI: 'pacific', SLB: 'pacific', VUT: 'pacific', WSM: 'pacific',
  KIR: 'pacific', FSM: 'pacific', TON: 'pacific', MHL: 'pacific', PLW: 'pacific', NRU: 'pacific', TUV: 'pacific',
};

export function resolveCulturePoolKey(opts?: {
  countryId?: string;
  region?: string;
  civilizationId?: string;
}): CultureNamePoolKey {
  if (opts?.countryId) {
    const stripped = opts.countryId
      .replace(/^(REB|PUP|VAS)_/, '')
      .split('_')[0]
      .toUpperCase();
    if (ISO3_CULTURE_MAP[stripped]) return ISO3_CULTURE_MAP[stripped];
  }
  switch (opts?.civilizationId) {
    case 'turk_anadolu':
    case 'azerbaijani':
    case 'ottoman':
    case 'anatolian_seljuk':
    case 'great_seljuk':
      return 'turkish';
    case 'kazakh':
    case 'uzbek':
    case 'kyrgyz':
    case 'turkmen':
    case 'mongol':
    case 'karahanid':
    case 'khwarazm':
    case 'uyghur':
    case 'timur':
    case 'ghaznavid':
      return 'turkic_central_asia';
    case 'han_chinese':
    case 'japanese':
    case 'korean':
    case 'china':
      return 'chinese';
    case 'indian':
    case 'hint':
    case 'mughal':
      return 'south_asian';
    case 'vietnamese':
    case 'indonesian_malay':
    case 'thai':
    case 'filipino':
      return 'southeast_asian';
    case 'arab':
    case 'persian':
    case 'kurd':
    case 'jewish_israeli':
    case 'berber':
    case 'babylon':
    case 'sumer':
      return 'arabic_mashriq';
    case 'latin_mestizo':
    case 'indigenous_americas':
    case 'maya':
    case 'aztec':
      return 'latam_spanish';
    case 'russian':
    case 'ukrainian':
    case 'polish':
    case 'khazar':
    case 'golden_horde':
      return 'east_slavic';
    case 'british':
    case 'american':
    case 'australian_oceanian':
      return 'anglo';
    case 'bantu':
    case 'yoruba_hausa':
    case 'ethiopian':
    case 'zulu':
      return 'west_african';
    default:
      break;
  }
  switch (opts?.region) {
    case 'mena':
      return 'arabic_mashriq';
    case 'latam':
      return 'latam_spanish';
    case 'africa':
      return 'west_african';
    case 'asia':
      return 'southeast_asian';
    case 'west':
    default:
      return 'anglo';
  }
}

export function generateRandomPartyLeaderName(opts?: {
  countryId?: string;
  region?: string;
  civilizationId?: string;
  gender?: 'male' | 'female';
  exclude?: string[];
}): string {
  const poolKey = resolveCulturePoolKey(opts);
  const pool = CULTURE_NAME_POOLS[poolKey];
  const exclude = new Set(
    (opts?.exclude || [])
      .map((x) => x.trim().toLowerCase())
      .filter(Boolean)
  );
  const firstPool =
    opts?.gender === 'female'
      ? pool.firstFemale
      : opts?.gender === 'male'
        ? pool.firstMale
        : [...pool.firstMale, ...pool.firstMale, ...pool.firstFemale];

  for (let attempt = 0; attempt < 40; attempt++) {
    const first = firstPool[Math.floor(Math.random() * firstPool.length)];
    const last = pool.last[Math.floor(Math.random() * pool.last.length)];
    const rawFirst = first.charAt(0).toUpperCase() + first.slice(1);
    const candidate = pool.familyFirst ? `${last} ${rawFirst}` : `${rawFirst} ${last}`;
    if (!exclude.has(candidate.toLowerCase())) {
      return candidate;
    }
  }
  const fallbackFirst = pool.firstMale[0];
  const fallbackLast = pool.last[0];
  return pool.familyFirst ? `${fallbackLast} ${fallbackFirst}` : `${fallbackFirst} ${fallbackLast}`;
}

/**
 * Collects all player-created party leader names (and active custom leader name)
 * so dynamic randomization during coups, civil wars, and splits never overwrites
 * or reuses names created by the player.
 */
export function getExcludedPlayerLeaderNames(
  state: Pick<GameState, 'playerCountryId' | 'countries' | 'characters'>
): string[] {
  const excluded = new Set<string>();
  const playerCountry = state.countries[state.playerCountryId];
  if (playerCountry) {
    const activeLeader = state.characters[playerCountry.leaderId]?.name;
    if (activeLeader && playerCountry.parties.some((p) => p.isPlayerCreated)) {
      excluded.add(activeLeader.trim());
    }
    for (const p of playerCountry.parties) {
      if (p.isPlayerCreated && p.leaderName?.trim()) {
        excluded.add(p.leaderName.trim());
      }
    }
  }
  for (const c of Object.values(state.countries)) {
    for (const p of c.parties || []) {
      if (p.isPlayerCreated && p.leaderName?.trim()) {
        excluded.add(p.leaderName.trim());
      }
    }
  }
  return Array.from(excluded);
}

function generateDeterministicCulturalName(
  iso3: string,
  scenarioId: ScenarioId,
  slot: number,
  region?: string,
  civilizationId?: string
): string {
  const poolKey = resolveCulturePoolKey({ countryId: iso3, region, civilizationId });
  const pool = CULTURE_NAME_POOLS[poolKey];
  const seedStr = `${iso3}_${scenarioId}_${slot}`;
  let h = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const idxA = Math.abs(h) % pool.firstMale.length;
  const idxB = Math.abs(h >> 7) % pool.last.length;
  const first = pool.firstMale[idxA];
  const last = pool.last[idxB];
  const rawFirst = first.charAt(0).toUpperCase() + first.slice(1);
  return pool.familyFirst ? `${last} ${rawFirst}` : `${rawFirst} ${last}`;
}

export function getRealCountryParties(
  iso3: string,
  countryNameTR: string,
  scenarioId: ScenarioId,
  customRulingParty?: string,
  customRulingLeader?: string,
  region?: string,
  civilizationId?: string
): PoliticalParty[] {
  const histSet = HISTORICAL_PARTIES_BY_SCENARIO[scenarioId]?.[iso3];
  const baseTemplates: PartyTemplate[] = histSet || REAL_COUNTRY_PARTIES[iso3] || [
    { name: `${countryNameTR} Demokratik Birliği`, ideology: 'center' as const, popularity: 42 },
    { name: `${countryNameTR} Halk Partisi`, ideology: 'socialist' as const, popularity: 25 },
    { name: `${countryNameTR} Ulusal İttifakı`, ideology: 'nationalist' as const, popularity: 19 },
    { name: `${countryNameTR} Reform Hareketi`, ideology: 'liberal' as const, popularity: 14 },
  ];

  const isHistoricalScenario = scenarioId !== '2026';
  const histLead = HISTORICAL_COUNTRY_LEADERS[scenarioId]?.[iso3];
  const realLeaders = !isHistoricalScenario ? REAL_PARTY_LEADERS[iso3] : undefined;
  const usedLeaders: string[] = [];
  if (customRulingLeader?.trim()) usedLeaders.push(customRulingLeader.trim());

  return baseTemplates.map((tpl, idx) => {
    const defaultLeader =
      tpl.leaderName ||
      (idx === 0 && histLead ? histLead : undefined) ||
      realLeaders?.[idx] ||
      (isHistoricalScenario
        ? generateDeterministicCulturalName(iso3, scenarioId, idx, region, civilizationId)
        : generateRandomPartyLeaderName({ countryId: iso3, region, civilizationId, exclude: usedLeaders }));

    if (idx === 0 && (customRulingParty || customRulingLeader)) {
      const lead =
        customRulingLeader?.trim() ||
        (customRulingParty
          ? generateRandomPartyLeaderName({ countryId: iso3, region, civilizationId, exclude: usedLeaders })
          : defaultLeader);
      usedLeaders.push(lead);
      return {
        id: `P_${iso3}_${idx}`,
        name: customRulingParty || tpl.name,
        leaderName: lead,
        isPlayerCreated: Boolean(customRulingParty || customRulingLeader),
        ideology: tpl.ideology,
        popularity: tpl.popularity ?? 42,
        isRuling: true,
        isBanned: false,
      };
    }

    usedLeaders.push(defaultLeader);
    return {
      id: `P_${iso3}_${idx}`,
      name: tpl.name,
      leaderName: defaultLeader,
      ideology: tpl.ideology,
      popularity: tpl.popularity ?? (idx === 0 ? 42 : idx === 1 ? 24 : idx === 2 ? 19 : 15),
      isRuling: idx === 0,
      isBanned: false,
    };
  });
}

const PREFIXES_CUSTOM = [
  'Yeni',
  'Özgür',
  'Büyük',
  'Birleşik',
  'Anayasal',
  'Ulusal',
  'Cumhuriyetçi',
  'Demokratik',
  'İlerici',
  'Aydınlık',
  'Adil',
  'Egemen',
];
const CORES_CUSTOM = [
  'Kalkınma',
  'Diriliş',
  'Reform',
  'Halk',
  'Adalet',
  'İrade',
  'Hürriyet',
  'Yenilenme',
  'Gelecek',
  'Refah',
  'İstikbal',
  'Birlik',
];
const SUFFIXES_CUSTOM = ['Partisi', 'Hareketi', 'İttifakı', 'Cephesi', 'Birliği', 'Kongresi'];

const CIVIL_WAR_NAMES = [
  'Halk İhtilal Cephesi',
  'Ulusal Kurtuluş Konseyi',
  'Özgürlük ve Devrim Hareketi',
  'Geçici Halk Birliği',
  'Anayasal Direniş Cephesi',
  'Yeni Cumhuriyet Konseyi',
  'Demokratik Başkaldırı Partisi',
  'Vatan Kurtuluş İttifakı',
  'Halk Egemenliği Cephesi',
  'Devrimci Yeniden Kuruluş Partisi',
];

const COUP_NAMES = [
  'Milli Güvenlik ve Reform Partisi',
  'Vatansever Düzen Konseyi',
  'Ulusal İstikrar ve Onarım Cephesi',
  'Anayasal Yeniden Doğuş Partisi',
  'Milli İrade ve Güvenlik Hareketi',
  'Disiplin ve Kalkınma Partisi',
  'Merkezi Restorasyon Konseyi',
  'Cumhuriyet Muhafızları Partisi',
  'Devlet ve Millet Birliği Partisi',
];

const SPLIT_NAMES = [
  'Yeni Düzen ve Egemenlik Partisi',
  'Özerk Halk İttifakı',
  'Bölgesel Kurtuluş Cephesi',
  'Bağımsız Cumhuriyet Hareketi',
  'Kardeşlik ve Kalkınma Partisi',
  'Özgür Topraklar Birliği',
  'Halkçı Reform Cephesi',
  'Yeni Şafak Demokrat Partisi',
  'Ulusal Uyanış ve İnşa Partisi',
];

export function generateRandomPartyName(opts?: {
  kind?: 'custom' | 'civil_war' | 'coup' | 'split';
  government?: GovernmentType;
  exclude?: string[];
}): string {
  const kind = opts?.kind || 'custom';
  const exclude = new Set((opts?.exclude || []).map((x) => x.toLowerCase()));

  for (let attempt = 0; attempt < 16; attempt++) {
    let candidate = '';
    if (kind === 'civil_war') {
      candidate = CIVIL_WAR_NAMES[Math.floor(Math.random() * CIVIL_WAR_NAMES.length)];
    } else if (kind === 'coup') {
      if (opts?.government === 'military_dict' && attempt % 2 === 0) {
        candidate = COUP_NAMES[Math.floor(Math.random() * COUP_NAMES.length)];
      } else {
        const p = PREFIXES_CUSTOM[Math.floor(Math.random() * PREFIXES_CUSTOM.length)];
        const c = CORES_CUSTOM[Math.floor(Math.random() * CORES_CUSTOM.length)];
        const s = SUFFIXES_CUSTOM[Math.floor(Math.random() * SUFFIXES_CUSTOM.length)];
        candidate = `${p} ${c} ${s}`;
      }
    } else if (kind === 'split') {
      if (attempt < 8) {
        candidate = SPLIT_NAMES[Math.floor(Math.random() * SPLIT_NAMES.length)];
      } else {
        const p = PREFIXES_CUSTOM[Math.floor(Math.random() * PREFIXES_CUSTOM.length)];
        const c = CORES_CUSTOM[Math.floor(Math.random() * CORES_CUSTOM.length)];
        const s = SUFFIXES_CUSTOM[Math.floor(Math.random() * SUFFIXES_CUSTOM.length)];
        candidate = `${p} ${c} ${s}`;
      }
    } else {
      const p = PREFIXES_CUSTOM[Math.floor(Math.random() * PREFIXES_CUSTOM.length)];
      const c = CORES_CUSTOM[Math.floor(Math.random() * CORES_CUSTOM.length)];
      const s = SUFFIXES_CUSTOM[Math.floor(Math.random() * SUFFIXES_CUSTOM.length)];
      candidate = `${p} ${c} ${s}`;
    }

    if (!exclude.has(candidate.toLowerCase())) {
      return candidate;
    }
  }

  return `${PREFIXES_CUSTOM[0]} ${CORES_CUSTOM[0]} ${SUFFIXES_CUSTOM[0]}`;
}

export interface RandomizePoliticalShiftOptions {
  countryId: string;
  government: GovernmentType;
  kind: 'custom' | 'civil_war' | 'coup' | 'split';
  rulingPartyName?: string;
  rulingLeaderName?: string;
  isPlayerCreatedRuling?: boolean;
  region?: string;
  civilizationId?: string;
  existingParties?: PoliticalParty[];
  excludeLeaderNames?: string[];
  preservePlayerCreatedParties?: boolean;
}

/**
 * Randomizes political party names and culturally authentic leader names upon
 * coups, civil wars, internal regime shifts, or country splits while preserving
 * and excluding any existing player-created party leader names.
 */
export function randomizePartiesOnPoliticalShift(
  opts: RandomizePoliticalShiftOptions
): PoliticalParty[] {
  const {
    countryId,
    government,
    kind,
    rulingPartyName,
    rulingLeaderName,
    isPlayerCreatedRuling = false,
    region,
    civilizationId,
    existingParties = [],
    excludeLeaderNames = [],
    preservePlayerCreatedParties = true,
  } = opts;

  const rulingIdeology: PoliticalParty['ideology'] =
    government === 'absolute_monarchy' || government === 'monarchy'
      ? 'religious'
      : government === 'military_dict' || government === 'one_party'
        ? 'nationalist'
        : 'center';

  const preservedPlayerParty = preservePlayerCreatedParties
    ? existingParties.find((p) => p.isPlayerCreated)
    : undefined;

  const excludedLeaders = new Set<string>(
    excludeLeaderNames.map((n) => n.trim()).filter(Boolean)
  );
  for (const p of existingParties) {
    if (p.isPlayerCreated && p.leaderName?.trim()) {
      excludedLeaders.add(p.leaderName.trim());
    }
  }

  const usedNames: string[] = [];
  if (preservedPlayerParty?.name) usedNames.push(preservedPlayerParty.name);

  const resolvedRulingName =
    rulingPartyName?.trim() ||
    generateRandomPartyName({ kind, government, exclude: usedNames });
  usedNames.push(resolvedRulingName);

  const opp1 = generateRandomPartyName({ kind: 'custom', exclude: usedNames });
  usedNames.push(opp1);
  const opp2 = generateRandomPartyName({ kind, exclude: usedNames });
  usedNames.push(opp2);
  const opp3 = generateRandomPartyName({ kind: 'custom', exclude: usedNames });

  const usedLeaderNames = Array.from(excludedLeaders);
  const nextLeader = (): string => {
    const name = generateRandomPartyLeaderName({
      countryId,
      region,
      civilizationId,
      exclude: usedLeaderNames,
    });
    usedLeaderNames.push(name);
    return name;
  };

  const lead0 = rulingLeaderName?.trim() || nextLeader();
  if (!usedLeaderNames.includes(lead0)) usedLeaderNames.push(lead0);

  const lead1 =
    preservedPlayerParty && preservedPlayerParty.name !== resolvedRulingName
      ? preservedPlayerParty.leaderName || nextLeader()
      : nextLeader();
  if (!usedLeaderNames.includes(lead1)) usedLeaderNames.push(lead1);

  const opp1Name =
    preservedPlayerParty && preservedPlayerParty.name !== resolvedRulingName
      ? preservedPlayerParty.name
      : opp1;
  const opp1IsPlayer = Boolean(
    preservedPlayerParty && preservedPlayerParty.name !== resolvedRulingName
  );

  const lead2 = nextLeader();
  const lead3 = nextLeader();

  return [
    {
      id: `P_${countryId}_0`,
      name: resolvedRulingName,
      leaderName: lead0,
      isPlayerCreated: isPlayerCreatedRuling,
      ideology: rulingIdeology,
      popularity: 46,
      isRuling: true,
      isBanned: false,
    },
    {
      id: `P_${countryId}_1`,
      name: opp1Name,
      leaderName: lead1,
      isPlayerCreated: opp1IsPlayer || undefined,
      ideology: opp1IsPlayer ? preservedPlayerParty!.ideology : 'liberal',
      popularity: 23,
      isRuling: false,
      isBanned: false,
    },
    {
      id: `P_${countryId}_2`,
      name: opp2,
      leaderName: lead2,
      ideology: 'socialist',
      popularity: 18,
      isRuling: false,
      isBanned: false,
    },
    {
      id: `P_${countryId}_3`,
      name: opp3,
      leaderName: lead3,
      ideology: 'nationalist',
      popularity: 13,
      isRuling: false,
      isBanned: false,
    },
  ];
}

export function buildDynamicPartiesSet(
  countryId: string,
  rulingName: string,
  government: GovernmentType,
  kind: 'custom' | 'civil_war' | 'coup' | 'split',
  rulingLeaderName?: string,
  opts?: {
    region?: string;
    civilizationId?: string;
    excludeLeaderNames?: string[];
    existingParties?: PoliticalParty[];
    isPlayerCreatedRuling?: boolean;
  }
): PoliticalParty[] {
  return randomizePartiesOnPoliticalShift({
    countryId,
    government,
    kind,
    rulingPartyName: rulingName,
    rulingLeaderName,
    isPlayerCreatedRuling: opts?.isPlayerCreatedRuling,
    region: opts?.region,
    civilizationId: opts?.civilizationId,
    existingParties: opts?.existingParties,
    excludeLeaderNames: opts?.excludeLeaderNames,
  });
}
