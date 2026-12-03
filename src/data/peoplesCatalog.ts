export type PeopleGroupId =
  | 'asia'
  | 'eurasia_central_asia'
  | 'europe'
  | 'mena'
  | 'sub_saharan_africa'
  | 'americas_oceania';

export interface PeopleGroupDef {
  id: PeopleGroupId;
  nameTR: string;
}

export interface PeopleModifiers {
  taxMult?: number;
  researchMult?: number;
  militaryPower?: number;
  resourceMult?: number;
  assimilationMult?: number;
  diplomacyBonus?: number;
  stabilityBonus?: number;
  moraleBonus?: number;
}

export interface PeopleDef {
  id: string;
  nameTR: string;
  groupId: PeopleGroupId;
  regionTR: string;
  languageFamilyTR: string;
  descTR: string;
  legacyCivId: string;
  effects: PeopleModifiers;
  bonusSummaryTR: string;
}

export const PEOPLE_GROUPS: PeopleGroupDef[] = [
  { id: 'asia', nameTR: 'Asya' },
  { id: 'eurasia_central_asia', nameTR: 'Avrasya ve Orta Asya' },
  { id: 'europe', nameTR: 'Avrupa' },
  { id: 'mena', nameTR: 'Orta Doğu ve Kuzey Afrika' },
  { id: 'sub_saharan_africa', nameTR: 'Sahra Altı Afrika' },
  { id: 'americas_oceania', nameTR: 'Amerika ve Okyanusya' },
];

export const PEOPLES_CATALOG: PeopleDef[] = [
  // 1. ASYA (8)
  {
    id: 'han_chinese',
    nameTR: 'Çinli (Han)',
    groupId: 'asia',
    regionTR: 'Doğu Asya',
    languageFamilyTR: 'Çin-Tibet',
    descTR: 'Yoğun tarım havzaları ve köklü bürokrasi geleneğine sahip yerleşik Doğu Asya halkı.',
    legacyCivId: 'china',
    effects: { taxMult: 1.06, researchMult: 1.05, stabilityBonus: 2 },
    bonusSummaryTR: 'Vergi +%6, Araştırma +%5, İstikrar +2',
  },
  {
    id: 'japanese',
    nameTR: 'Japon',
    groupId: 'asia',
    regionTR: 'Doğu Asya Takımadaları',
    languageFamilyTR: 'Japonik',
    descTR: 'Ada denizciliği, yüksek zanaat disiplini ve imalat verimliliği ile öne çıkan ada halkı.',
    legacyCivId: 'china',
    effects: { researchMult: 1.07, militaryPower: 1.04 },
    bonusSummaryTR: 'Araştırma +%7, Ordu Disiplini +%4',
  },
  {
    id: 'korean',
    nameTR: 'Koreli',
    groupId: 'asia',
    regionTR: 'Kore Yarımadası',
    languageFamilyTR: 'Korenik',
    descTR: 'Yarımada coğrafyasında eğitim, mühendislik ve kıyı savunma geleneğini sürdüren halk.',
    legacyCivId: 'china',
    effects: { researchMult: 1.06, taxMult: 1.04, moraleBonus: 2 },
    bonusSummaryTR: 'Araştırma +%6, Ticaret/Vergi +%4, Moral +2',
  },
  {
    id: 'indian',
    nameTR: 'Hint (Indo-Aryan / Dravidian)',
    groupId: 'asia',
    regionTR: 'Güney Asya',
    languageFamilyTR: 'Hint-Avrupa / Dravid',
    descTR: 'Muson tarımı, deniz aşırı ticaret ağları ve zengin kültürel çeşitliliği barındıran Güney Asya toplulukları.',
    legacyCivId: 'hint',
    effects: { resourceMult: 1.06, taxMult: 1.05, diplomacyBonus: 2 },
    bonusSummaryTR: 'Kaynak Verimi +%6, Vergi +%5, Diplomasi +2',
  },
  {
    id: 'vietnamese',
    nameTR: 'Vietnamlı',
    groupId: 'asia',
    regionTR: 'Çinhindi / Güneydoğu Asya',
    languageFamilyTR: 'Avustroasya',
    descTR: 'Delta tarımı ve zorlu coğrafyada uzun soluklu savunma dayanıklılığı ile tanınan halk.',
    legacyCivId: 'china',
    effects: { moraleBonus: 4, militaryPower: 1.05, resourceMult: 1.04 },
    bonusSummaryTR: 'Ordu Savunma +%5, Kaynak +%4, Moral +4',
  },
  {
    id: 'indonesian_malay',
    nameTR: 'Endonezyalı / Malay',
    groupId: 'asia',
    regionTR: 'Malay Takımadaları',
    languageFamilyTR: 'Avustronezya',
    descTR: 'Boğaz ticareti ve takımada denizciliği üzerine kurulu canlı Güneydoğu Asya ticaret kültürü.',
    legacyCivId: 'hint',
    effects: { taxMult: 1.06, resourceMult: 1.05, diplomacyBonus: 2 },
    bonusSummaryTR: 'Deniz Ticareti/Vergi +%6, Kaynak +%5, Diplomasi +2',
  },
  {
    id: 'thai',
    nameTR: 'Taylandlı',
    groupId: 'asia',
    regionTR: 'Orta Çinhindi',
    languageFamilyTR: 'Kra-Dai',
    descTR: 'Verimli nehir vadileri ve dengeli bölgesel diplomasi geleneğiyle bilinen Güneydoğu Asya halkı.',
    legacyCivId: 'hint',
    effects: { diplomacyBonus: 4, resourceMult: 1.05, stabilityBonus: 2 },
    bonusSummaryTR: 'Diplomasi +4, Tarım/Kaynak +%5, İstikrar +2',
  },
  {
    id: 'filipino',
    nameTR: 'Filipinli',
    groupId: 'asia',
    regionTR: 'Batı Pasifik Adaları',
    languageFamilyTR: 'Avustronezya',
    descTR: 'Ada toplulukları arası deniz bağlantıları ve çok kültürlü ticaret etkileşimiyle şekillenmiş halk.',
    legacyCivId: 'hint',
    effects: { diplomacyBonus: 3, taxMult: 1.05, moraleBonus: 2 },
    bonusSummaryTR: 'Diplomasi +3, Vergi +%5, Moral +2',
  },

  // 2. AVRASYA VE ORTA ASYA (7)
  {
    id: 'turk_anadolu',
    nameTR: 'Türk (Anadolu / Oğuz)',
    groupId: 'eurasia_central_asia',
    regionTR: 'Anadolu ve Balkan Köprüsü',
    languageFamilyTR: 'Türk Dilleri (Oğuz)',
    descTR: 'Kıtalararası geçiş yollarında köklü devlet teşkilatı ve lojistik geleneğine sahip Avrasya halkı.',
    legacyCivId: 'ottoman',
    effects: { militaryPower: 1.06, taxMult: 1.04, moraleBonus: 3 },
    bonusSummaryTR: 'Askeri Güç +%6, Vergi +%4, Moral +3',
  },
  {
    id: 'azerbaijani',
    nameTR: 'Azerbaycanlı',
    groupId: 'eurasia_central_asia',
    regionTR: 'Güney Kafkasya ve Hazar',
    languageFamilyTR: 'Türk Dilleri (Oğuz)',
    descTR: 'Kafkas geçitleri ile Hazar enerji havzası arasında ticaret ve diplomasi köprüsü kuran halk.',
    legacyCivId: 'anatolian_seljuk',
    effects: { resourceMult: 1.06, diplomacyBonus: 3, moraleBonus: 2 },
    bonusSummaryTR: 'Enerji/Kaynak +%6, Diplomasi +3, Moral +2',
  },
  {
    id: 'kazakh',
    nameTR: 'Kazak',
    groupId: 'eurasia_central_asia',
    regionTR: 'Büyük Bozkır / Orta Asya',
    languageFamilyTR: 'Türk Dilleri (Kıpçak)',
    descTR: 'Geniş Avrasya bozkırlarında maden zenginliği ve kara ulaştırma hatlarını işleten halk.',
    legacyCivId: 'karahanid',
    effects: { resourceMult: 1.07, militaryPower: 1.04 },
    bonusSummaryTR: 'Maden/Kaynak +%7, Hareketli Ordu +%4',
  },
  {
    id: 'uzbek',
    nameTR: 'Özbek',
    groupId: 'eurasia_central_asia',
    regionTR: 'Maveraünnehir / Orta Asya',
    languageFamilyTR: 'Türk Dilleri (Karluk)',
    descTR: 'Tarihi İpek Yolu şehirleri, vaha tarımı ve ilmi miras etrafında şekillenmiş yerleşik Orta Asya halkı.',
    legacyCivId: 'timur',
    effects: { taxMult: 1.06, researchMult: 1.05 },
    bonusSummaryTR: 'Kervan/Vergi +%6, Araştırma +%5',
  },
  {
    id: 'kyrgyz',
    nameTR: 'Kırgız',
    groupId: 'eurasia_central_asia',
    regionTR: 'Tanrı Dağları',
    languageFamilyTR: 'Türk Dilleri (Kıpçak)',
    descTR: 'Yüksek dağ geçitleri ve su havzalarında dayanıklı toplum yapısını koruyan Orta Asya halkı.',
    legacyCivId: 'uyghur',
    effects: { militaryPower: 1.05, moraleBonus: 4, stabilityBonus: 2 },
    bonusSummaryTR: 'Dağ Savunması +%5, Moral +4, İstikrar +2',
  },
  {
    id: 'turkmen',
    nameTR: 'Türkmen',
    groupId: 'eurasia_central_asia',
    regionTR: 'Hazar Doğusu / Karakum',
    languageFamilyTR: 'Türk Dilleri (Oğuz)',
    descTR: 'Hazar kıyısı ve bozkır geçişlerinde tarafsız ticaret ile enerji kaynaklarını yöneten halk.',
    legacyCivId: 'great_seljuk',
    effects: { resourceMult: 1.06, diplomacyBonus: 3, stabilityBonus: 2 },
    bonusSummaryTR: 'Kaynak +%6, Diplomasi +3, İstikrar +2',
  },
  {
    id: 'mongol',
    nameTR: 'Moğol',
    groupId: 'eurasia_central_asia',
    regionTR: 'Doğu Avrasya Bozkırları',
    languageFamilyTR: 'Moğol Dilleri',
    descTR: 'Geniş bozkır lojistiği ve süvari hareketliliği geleneğini modern kara kuvvetlerine taşıyan halk.',
    legacyCivId: 'golden_horde',
    effects: { militaryPower: 1.06, moraleBonus: 4, resourceMult: 1.04 },
    bonusSummaryTR: 'Süvari/Zırhlı Güç +%6, Moral +4, Kaynak +%4',
  },

  // 3. AVRUPA (10)
  {
    id: 'british',
    nameTR: 'İngiliz / Britanyalı',
    groupId: 'europe',
    regionTR: 'Britanya Adaları',
    languageFamilyTR: 'Hint-Avrupa (Cermen)',
    descTR: 'Okyanus ötesi ticaret, finans merkezleri ve parlamenter süreklilik geleneğine sahip ada halkı.',
    legacyCivId: 'western',
    effects: { taxMult: 1.06, diplomacyBonus: 4, researchMult: 1.04 },
    bonusSummaryTR: 'Finans/Vergi +%6, Diplomasi +4, Araştırma +%4',
  },
  {
    id: 'french',
    nameTR: 'Fransız',
    groupId: 'europe',
    regionTR: 'Batı Avrupa',
    languageFamilyTR: 'Hint-Avrupa (Roman)',
    descTR: 'Merkezi idare, diplomasi ekolü ve tarım-sanayi dengesiyle öne çıkan Kıta Avrupası halkı.',
    legacyCivId: 'western',
    effects: { diplomacyBonus: 4, researchMult: 1.05, militaryPower: 1.04 },
    bonusSummaryTR: 'Diplomasi +4, Araştırma +%5, Askeri Güç +%4',
  },
  {
    id: 'german',
    nameTR: 'Alman',
    groupId: 'europe',
    regionTR: 'Orta Avrupa',
    languageFamilyTR: 'Hint-Avrupa (Cermen)',
    descTR: 'Mühendislik, ağır sanayi ve planlı üretim altyapısı üzerine odaklanan Orta Avrupa halkı.',
    legacyCivId: 'western',
    effects: { researchMult: 1.07, militaryPower: 1.05 },
    bonusSummaryTR: 'Sanayi/Araştırma +%7, Askeri Organizasyon +%5',
  },
  {
    id: 'italian',
    nameTR: 'İtalyan',
    groupId: 'europe',
    regionTR: 'Akdeniz Yarımadası',
    languageFamilyTR: 'Hint-Avrupa (Roman)',
    descTR: 'Akdeniz deniz ticareti, tasarım ve zanaat şehirlerinden beslenen tarihi yarımada halkı.',
    legacyCivId: 'roman',
    effects: { taxMult: 1.06, diplomacyBonus: 3, stabilityBonus: 2 },
    bonusSummaryTR: 'Ticaret/Vergi +%6, Diplomasi +3, İstikrar +2',
  },
  {
    id: 'spanish',
    nameTR: 'İspanyol',
    groupId: 'europe',
    regionTR: 'İber Yarımadası',
    languageFamilyTR: 'Hint-Avrupa (Roman)',
    descTR: 'Atlantik ve Akdeniz kapılarında denizcilik ile çok bölgeli kültürel bağlar kuran İber halkı.',
    legacyCivId: 'western',
    effects: { diplomacyBonus: 3, taxMult: 1.05, assimilationMult: 1.05 },
    bonusSummaryTR: 'Diplomasi +3, Vergi +%5, Uyum/Entegrasyon +%5',
  },
  {
    id: 'russian',
    nameTR: 'Rus',
    groupId: 'europe',
    regionTR: 'Doğu Avrupa ve Kuzey Avrasya',
    languageFamilyTR: 'Hint-Avrupa (Doğu Slav)',
    descTR: 'Geniş kara coğrafyası, yeraltı kaynakları ve derin savunma doktrini ile şekillenmiş halk.',
    legacyCivId: 'slavic',
    effects: { resourceMult: 1.07, militaryPower: 1.05 },
    bonusSummaryTR: 'Kaynak Üretimi +%7, Askeri Dayanıklılık +%5',
  },
  {
    id: 'ukrainian',
    nameTR: 'Ukraynalı',
    groupId: 'europe',
    regionTR: 'Karadeniz Kuzeyi / Doğu Avrupa',
    languageFamilyTR: 'Hint-Avrupa (Doğu Slav)',
    descTR: 'Verimli kara toprak tarımı ve sanayi havzalarıyla öne çıkan Doğu Avrupa halkı.',
    legacyCivId: 'slavic',
    effects: { resourceMult: 1.06, moraleBonus: 4, militaryPower: 1.04 },
    bonusSummaryTR: 'Tarım/Kaynak +%6, Askeri Güç +%4, Moral +4',
  },
  {
    id: 'polish',
    nameTR: 'Polonyalı',
    groupId: 'europe',
    regionTR: 'Orta-Doğu Avrupa Ovaları',
    languageFamilyTR: 'Hint-Avrupa (Batı Slav)',
    descTR: 'Tarihsel olarak açık ova savunması ve toplumsal direnç kültürü geliştirmiş Avrupa halkı.',
    legacyCivId: 'slavic',
    effects: { moraleBonus: 4, militaryPower: 1.05, taxMult: 1.04 },
    bonusSummaryTR: 'Ordu Gücü +%5, Vergi +%4, Moral +4',
  },
  {
    id: 'greek',
    nameTR: 'Yunan',
    groupId: 'europe',
    regionTR: 'Ege ve Doğu Akdeniz',
    languageFamilyTR: 'Hint-Avrupa (Helen)',
    descTR: 'Ege adaları, deniz filosu ticareti ve kadim Akdeniz şehir kültürü mirasına sahip halk.',
    legacyCivId: 'byzantine',
    effects: { taxMult: 1.06, diplomacyBonus: 4 },
    bonusSummaryTR: 'Deniz Ticareti/Vergi +%6, Diplomasi +4',
  },
  {
    id: 'scandinavian',
    nameTR: 'İskandinav',
    groupId: 'europe',
    regionTR: 'Kuzey Avrupa',
    languageFamilyTR: 'Hint-Avrupa (Kuzey Cermen)',
    descTR: 'Kurumsal güven, deniz mühendisliği ve refah yönetimi yüksek Kuzey Avrupa toplumları.',
    legacyCivId: 'viking',
    effects: { stabilityBonus: 4, researchMult: 1.06, taxMult: 1.04 },
    bonusSummaryTR: 'Araştırma +%6, Vergi +%4, İstikrar +4',
  },

  // 4. ORTA DOĞU VE KUZEY AFRİKA (5)
  {
    id: 'arab',
    nameTR: 'Arap',
    groupId: 'mena',
    regionTR: 'Arap Yarımadası, Maşrık ve Mağrip',
    languageFamilyTR: 'Afro-Asya (Sami)',
    descTR: 'Kızıldeniz, Basra ve Akdeniz ticaret yolları ile enerji havzalarında köklü şehir ve ticaret kültürü.',
    legacyCivId: 'islamic',
    effects: { resourceMult: 1.06, taxMult: 1.05, diplomacyBonus: 2 },
    bonusSummaryTR: 'Enerji/Kaynak +%6, Ticaret/Vergi +%5, Diplomasi +2',
  },
  {
    id: 'persian',
    nameTR: 'Fars (İranlı)',
    groupId: 'mena',
    regionTR: 'İran Platosu',
    languageFamilyTR: 'Hint-Avrupa (İranî)',
    descTR: 'Köklü devlet arşivi, plato savunması ve bölgesel ticaret koridorlarını yöneten halk.',
    legacyCivId: 'persian',
    effects: { taxMult: 1.05, researchMult: 1.05, diplomacyBonus: 3 },
    bonusSummaryTR: 'Vergi +%5, Araştırma +%5, Diplomasi +3',
  },
  {
    id: 'kurd',
    nameTR: 'Kürt',
    groupId: 'mena',
    regionTR: 'Yukarı Mezopotamya ve Zağros',
    languageFamilyTR: 'Hint-Avrupa (İranî)',
    descTR: 'Dağlık geçitlerde yerel topluluk dayanışması ve savunma direnciyle tanınan halk.',
    legacyCivId: 'persian',
    effects: { militaryPower: 1.05, moraleBonus: 4, stabilityBonus: 2 },
    bonusSummaryTR: 'Dağ Savunması +%5, Moral +4, İstikrar +2',
  },
  {
    id: 'jewish_israeli',
    nameTR: 'Yahudi / İsrailli',
    groupId: 'mena',
    regionTR: 'Doğu Akdeniz / Levant',
    languageFamilyTR: 'Afro-Asya (Sami)',
    descTR: 'Teknoloji odaklı araştırma, tarımsal su verimliliği ve savunma sanayisi organizasyonu yüksek topluluk.',
    legacyCivId: 'babylon',
    effects: { researchMult: 1.07, militaryPower: 1.04 },
    bonusSummaryTR: 'Araştırma +%7, Savunma Organizasyonu +%4',
  },
  {
    id: 'berber',
    nameTR: 'Berberî (Amazigh)',
    groupId: 'mena',
    regionTR: 'Atlas Dağları ve Kuzey Afrika',
    languageFamilyTR: 'Afro-Asya (Berberî)',
    descTR: 'Akdeniz kıyıları ile Sahra ticaret yolları arasındaki geçitleri asırlardır koruyan Kuzey Afrika halkı.',
    legacyCivId: 'islamic',
    effects: { resourceMult: 1.05, moraleBonus: 3, taxMult: 1.04 },
    bonusSummaryTR: 'Kervan/Vergi +%4, Kaynak +%5, Moral +3',
  },

  // 5. SAHRA ALTI AFRİKA (4)
  {
    id: 'bantu',
    nameTR: 'Bantu',
    groupId: 'sub_saharan_africa',
    regionTR: 'Orta, Doğu ve Güney Afrika',
    languageFamilyTR: 'Nijer-Kongo (Bantu)',
    descTR: 'Maden ve tropikal tarım havzalarında geniş yerleşim ağları kuran büyük Afrika halk topluluğu.',
    legacyCivId: 'african',
    effects: { resourceMult: 1.07, assimilationMult: 1.05 },
    bonusSummaryTR: 'Maden/Tarım Kaynağı +%7, Toplumsal Uyum +%5',
  },
  {
    id: 'yoruba_hausa',
    nameTR: 'Yoruba / Hausa',
    groupId: 'sub_saharan_africa',
    regionTR: 'Batı Afrika',
    languageFamilyTR: 'Nijer-Kongo / Afro-Asya',
    descTR: 'Batı Afrika şehir devletleri ve kıta içi ticaret pazarları geleneğine sahip dinamik ticaret halkı.',
    legacyCivId: 'african',
    effects: { taxMult: 1.06, diplomacyBonus: 3, resourceMult: 1.04 },
    bonusSummaryTR: 'Pazar/Vergi +%6, Kaynak +%4, Diplomasi +3',
  },
  {
    id: 'ethiopian',
    nameTR: 'Etiyopyalı (Amhara / Oromo)',
    groupId: 'sub_saharan_africa',
    regionTR: 'Afrika Boynuzu / Yüksek Yaylalar',
    languageFamilyTR: 'Afro-Asya (Sami / Kuşitik)',
    descTR: 'Yüksek yayla coğrafyasında kesintisiz bağımsızlık ve köklü devlet geleneğini sürdüren halk.',
    legacyCivId: 'african',
    effects: { moraleBonus: 5, militaryPower: 1.05, stabilityBonus: 2 },
    bonusSummaryTR: 'Yayla Savunması +%5, Moral +5, İstikrar +2',
  },
  {
    id: 'zulu',
    nameTR: 'Zulu',
    groupId: 'sub_saharan_africa',
    regionTR: 'Güney Afrika',
    languageFamilyTR: 'Nijer-Kongo (Nguni)',
    descTR: 'Disiplinli birlik düzeni ve yüksek saha moraliyle bilinen Güney Afrika halkı.',
    legacyCivId: 'african',
    effects: { militaryPower: 1.06, moraleBonus: 5 },
    bonusSummaryTR: 'Askeri Disiplin +%6, Moral +5',
  },

  // 6. AMERİKA VE OKYANUSYA (4)
  {
    id: 'american',
    nameTR: 'Amerikan / Anglo-Amerikan',
    groupId: 'americas_oceania',
    regionTR: 'Kuzey Amerika',
    languageFamilyTR: 'Hint-Avrupa (Cermen)',
    descTR: 'Büyük ölçekli sanayi üretimi, okyanus lojistiği ve teknolojik girişimcilik odaklı Kuzey Amerika toplumu.',
    legacyCivId: 'western',
    effects: { taxMult: 1.06, researchMult: 1.06 },
    bonusSummaryTR: 'Sanayi/Vergi +%6, Araştırma +%6',
  },
  {
    id: 'latin_mestizo',
    nameTR: 'Latin / Melez (Mestizo)',
    groupId: 'americas_oceania',
    regionTR: 'Latin Amerika',
    languageFamilyTR: 'Hint-Avrupa (İber-Roman)',
    descTR: 'Yerli ve İber kültürlerinin harmanlandığı, tarım ile maden zengini Güney ve Orta Amerika halkları.',
    legacyCivId: 'aztec',
    effects: { resourceMult: 1.06, diplomacyBonus: 3, assimilationMult: 1.05 },
    bonusSummaryTR: 'Tarım/Maden +%6, Entegrasyon +%5, Diplomasi +3',
  },
  {
    id: 'indigenous_americas',
    nameTR: 'Yerli Amerika Halkları',
    groupId: 'americas_oceania',
    regionTR: 'And Dağları, Mezoamerika ve Kuzey Ovaları',
    languageFamilyTR: 'Keçuva / Nahuatl / Algonkin',
    descTR: 'Doğal çevreyle uyumlu tarım, yüksek rakım adaptasyonu ve köklü yerel topluluk bağlarına sahip kadim halklar.',
    legacyCivId: 'maya',
    effects: { resourceMult: 1.06, stabilityBonus: 3, moraleBonus: 3 },
    bonusSummaryTR: 'Doğal Kaynak +%6, İstikrar +3, Moral +3',
  },
  {
    id: 'australian_oceanian',
    nameTR: 'Avustralyalı / Okyanusyalı',
    groupId: 'americas_oceania',
    regionTR: 'Avustralya ve Pasifik Okyanusyası',
    languageFamilyTR: 'Hint-Avrupa / Polinezya',
    descTR: 'Geniş kıta madenciliği ve Pasifik deniz taşımacılığına dayalı açık ekonomi topluluğu.',
    legacyCivId: 'western',
    effects: { resourceMult: 1.06, taxMult: 1.05, diplomacyBonus: 2 },
    bonusSummaryTR: 'Maden/Deniz Kaynağı +%6, Vergi +%5, Diplomasi +2',
  },
];

export const COUNTRY_DEFAULT_PEOPLE: Record<string, string> = {
  TUR: 'turk_anadolu',
  AZE: 'azerbaijani',
  KAZ: 'kazakh',
  UZB: 'uzbek',
  KGZ: 'kyrgyz',
  TKM: 'turkmen',
  MNG: 'mongol',
  CHN: 'han_chinese',
  TWN: 'han_chinese',
  JPN: 'japanese',
  KOR: 'korean',
  PRK: 'korean',
  IND: 'indian',
  PAK: 'indian',
  BGD: 'indian',
  LKA: 'indian',
  VNM: 'vietnamese',
  IDN: 'indonesian_malay',
  MYS: 'indonesian_malay',
  SGP: 'indonesian_malay',
  BRN: 'indonesian_malay',
  THA: 'thai',
  PHL: 'filipino',
  GBR: 'british',
  IRL: 'british',
  FRA: 'french',
  BEL: 'french',
  CHE: 'german',
  DEU: 'german',
  AUT: 'german',
  ITA: 'italian',
  ESP: 'spanish',
  PRT: 'spanish',
  RUS: 'russian',
  BLR: 'russian',
  UKR: 'ukrainian',
  POL: 'polish',
  GRC: 'greek',
  CYP: 'greek',
  SWE: 'scandinavian',
  NOR: 'scandinavian',
  DNK: 'scandinavian',
  FIN: 'scandinavian',
  ISL: 'scandinavian',
  SAU: 'arab',
  EGY: 'arab',
  IRQ: 'arab',
  SYR: 'arab',
  JOR: 'arab',
  LBN: 'arab',
  ARE: 'arab',
  QAT: 'arab',
  KWT: 'arab',
  OMN: 'arab',
  YEM: 'arab',
  LBY: 'arab',
  TUN: 'arab',
  DZA: 'berber',
  MAR: 'berber',
  IRN: 'persian',
  AFG: 'persian',
  TJK: 'persian',
  ISR: 'jewish_israeli',
  ETH: 'ethiopian',
  ERI: 'ethiopian',
  ZAF: 'zulu',
  NGA: 'yoruba_hausa',
  GHA: 'yoruba_hausa',
  SEN: 'yoruba_hausa',
  COD: 'bantu',
  COG: 'bantu',
  KEN: 'bantu',
  TZA: 'bantu',
  UGA: 'bantu',
  AGO: 'bantu',
  ZMB: 'bantu',
  ZWE: 'bantu',
  MOZ: 'bantu',
  CMR: 'bantu',
  USA: 'american',
  CAN: 'american',
  AUS: 'australian_oceanian',
  NZL: 'australian_oceanian',
  PNG: 'australian_oceanian',
  MEX: 'latin_mestizo',
  BRA: 'latin_mestizo',
  ARG: 'latin_mestizo',
  COL: 'latin_mestizo',
  CHL: 'latin_mestizo',
  PER: 'latin_mestizo',
  VEN: 'latin_mestizo',
  ECU: 'latin_mestizo',
  BOL: 'indigenous_americas',
  GTM: 'indigenous_americas',
  CUB: 'latin_mestizo',
};

export const LEGACY_CIV_TO_PEOPLE: Record<string, string> = {
  ottoman: 'turk_anadolu',
  anatolian_seljuk: 'turk_anadolu',
  great_seljuk: 'turkmen',
  karahanid: 'kazakh',
  khwarazm: 'uzbek',
  uyghur: 'kyrgyz',
  timur: 'uzbek',
  ghaznavid: 'persian',
  khazar: 'turk_anadolu',
  golden_horde: 'mongol',
  western: 'american',
  roman: 'italian',
  byzantine: 'greek',
  viking: 'scandinavian',
  islamic: 'arab',
  persian: 'persian',
  slavic: 'russian',
  chinese: 'han_chinese',
  china: 'han_chinese',
  hint: 'indian',
  mughal: 'indian',
  babylon: 'arab',
  sumer: 'arab',
  maya: 'indigenous_americas',
  aztec: 'latin_mestizo',
  african: 'bantu',
};

export function getPeopleById(peopleId?: string | null): PeopleDef {
  if (peopleId) {
    const exact = PEOPLES_CATALOG.find((p) => p.id === peopleId);
    if (exact) return exact;
    const mapped = LEGACY_CIV_TO_PEOPLE[peopleId];
    if (mapped) {
      const m = PEOPLES_CATALOG.find((p) => p.id === mapped);
      if (m) return m;
    }
  }
  return PEOPLES_CATALOG[0];
}

export function getDefaultPeopleForCountry(countryId: string, region?: string, legacyCiv?: string): PeopleDef {
  const byIso = COUNTRY_DEFAULT_PEOPLE[countryId];
  if (byIso) return getPeopleById(byIso);
  if (legacyCiv && LEGACY_CIV_TO_PEOPLE[legacyCiv]) {
    return getPeopleById(LEGACY_CIV_TO_PEOPLE[legacyCiv]);
  }
  switch (region) {
    case 'mena':
      return getPeopleById('arab');
    case 'asia':
      return getPeopleById('indian');
    case 'africa':
      return getPeopleById('bantu');
    case 'latam':
      return getPeopleById('latin_mestizo');
    case 'europe':
    case 'west':
      return getPeopleById('french');
    default:
      return getPeopleById('turk_anadolu');
  }
}

export function isAlternateHistoryPeople(
  countryId: string,
  selectedPeopleId: string,
  region?: string,
  legacyCiv?: string
): boolean {
  const def = getDefaultPeopleForCountry(countryId, region, legacyCiv);
  return def.id !== selectedPeopleId;
}

export function getPeopleLegacyCiv(peopleId?: string): string {
  return getPeopleById(peopleId).legacyCivId;
}
