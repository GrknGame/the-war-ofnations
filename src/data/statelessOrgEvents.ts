import { DecisionEventCategory, MinisterRole } from '../types/game';

export interface StatelessOrgEventEffect {
  fundingDelta?: number;
  followersDelta?: number;
  militantsDelta?: number;
  covertDelta?: number;
  moraleDelta?: number;
}

export interface StatelessOrgEventOption {
  id: string;
  labelTR: string;
  labelEN: string;
  descTR: string;
  descEN: string;
  proTR: string;
  conTR: string;
  effects: StatelessOrgEventEffect;
}

export interface StatelessOrgEventDef {
  id: string;
  category: DecisionEventCategory;
  ministerRole: MinisterRole;
  titleTR: string;
  titleEN: string;
  bodyTR: string;
  bodyEN: string;
  recommendedIdx: number;
  options: StatelessOrgEventOption[];
}

export const STATELESS_ORG_EVENTS: StatelessOrgEventDef[] = [
  {
    id: 'org_ev_wealthy_donor',
    category: 'economy_finance',
    ministerRole: 'economy',
    titleTR: 'Gizli Hayırsever Bağışı',
    titleEN: 'Secret Benefactor Offer',
    bodyTR:
      'Tanınmış bir iş insanı hareketinizin davasını desteklediğini belirterek isimsiz büyük bir bağış teklif etti. Ancak istihbarat bu para trafiğini izleyebilir.',
    bodyEN:
      'A wealthy patron offered an anonymous donation to support your movement. Security services might trace the transfer.',
    recommendedIdx: 0,
    options: [
      {
        id: 'accept_split',
        labelTR: 'Paravan Kanallarla Parçalı Al',
        labelEN: 'Accept via Shell Channels',
        descTR: 'Fonları küçük bağışlara bölerek dikkat çekmeden kasaya aktar.',
        descEN: 'Split transfers quietly through local accounts.',
        proTR: 'Güvenli nakit girişi',
        conTR: 'Daha az tutar',
        effects: { fundingDelta: 3800, covertDelta: 2, moraleDelta: 2 },
      },
      {
        id: 'accept_all',
        labelTR: 'Tamamını Hemen Kasaya Al',
        labelEN: 'Take Full Sum Immediately',
        descTR: 'Risk alıp büyük meblağı tek seferde kullan.',
        descEN: 'Take the risk for immediate maximum funding.',
        proTR: 'Yüksek nakit artışı',
        conTR: 'Gizlilik düşüşü',
        effects: { fundingDelta: 7500, covertDelta: -10, moraleDelta: 4 },
      },
      {
        id: 'decline',
        labelTR: 'Reddet ve Temiz Kal',
        labelEN: 'Decline to Stay Safe',
        descTR: 'Takip edilme riskini sıfırla, tabanın güvenini artır.',
        descEN: 'Avoid exposure and bolster internal trust.',
        proTR: 'Gizlilik ve itibar',
        conTR: 'Para girişi yok',
        effects: { covertDelta: 6, followersDelta: 1200, moraleDelta: 3 },
      },
    ],
  },
  {
    id: 'org_ev_police_raid',
    category: 'intelligence',
    ministerRole: 'intel',
    titleTR: 'Hücre Evine Baskın İhbarı',
    titleEN: 'Raid Tip-Off on Safe House',
    bodyTR:
      'İçeriden gelen bir ihbara göre güvenlik güçleri bu gece merkezlerinizden birine şafak operasyonu düzenleyecek.',
    bodyEN:
      'An inside tip warns that security forces plan a dawn raid against one of your underground centers.',
    recommendedIdx: 0,
    options: [
      {
        id: 'evacuate',
        labelTR: 'Belgeleri Yakıp Evi Boşalt',
        labelEN: 'Burn Files & Evacuate',
        descTR: 'Üyeleri ve kayıtları hızla farklı mahallelere kaydır.',
        descEN: 'Relocate members and destroy records quietly.',
        proTR: 'Kayıpsız kurtuluş',
        conTR: 'Acil taşınma masrafı',
        effects: { fundingDelta: -1600, covertDelta: 7, moraleDelta: 1 },
      },
      {
        id: 'bribe_officer',
        labelTR: 'Yetkiliye Rüşvet Verip Ertelet',
        labelEN: 'Bribe Officer to Delay Raid',
        descTR: 'Operasyon bilgisini saptırarak zaman kazan.',
        descEN: 'Divert the raid by paying off a local contact.',
        proTR: 'Düzen bozulmaz',
        conTR: 'Yüksek maliyet',
        effects: { fundingDelta: -2900, covertDelta: 3, followersDelta: 900 },
      },
      {
        id: 'stand_ground',
        labelTR: 'Dağılmadan Direnç Göster',
        labelEN: 'Stand Ground Defiantly',
        descTR: 'Hücrede kalıp propaganda yap.',
        descEN: 'Stay put and turn it into a defiance symbol.',
        proTR: 'Militan motivasyonu',
        conTR: 'Gizlilik ve üye kaybı',
        effects: { militantsDelta: -1200, covertDelta: -12, moraleDelta: 6, followersDelta: 2200 },
      },
    ],
  },
  {
    id: 'org_ev_youth_surge',
    category: 'religion_culture',
    ministerRole: 'interior',
    titleTR: 'Gençler Arasında İlgi Patlaması',
    titleEN: 'Surge of Young Recruits',
    bodyTR:
      'Sohbetleriniz ve gizli broşürleriniz sayesinde yüzlerce genç hareketinize katılmak için başvurdu.',
    bodyEN:
      'Your sermons and underground pamphlets sparked a wave of young volunteers eager to join.',
    recommendedIdx: 0,
    options: [
      {
        id: 'train_militants',
        labelTR: 'Seçkinleri Eğitime Al',
        labelEN: 'Train Selective Volunteers',
        descTR: 'Disiplinli ve güvenilir gençleri militan kadrosuna ekle.',
        descEN: 'Induct the most disciplined youth into militant cadres.',
        proTR: 'Militan artışı',
        conTR: 'Küçük eğitim gideri',
        effects: { fundingDelta: -1200, militantsDelta: 2400, followersDelta: 2600, moraleDelta: 4 },
      },
      {
        id: 'mass_outreach',
        labelTR: 'Halka Yönelik Yardım Ekibi Kur',
        labelEN: 'Form Community Aid Circles',
        descTR: 'Gençleri yardım ve bağış toplama ağlarında görevlendir.',
        descEN: 'Assign newcomers to charity and donation outreach.',
        proTR: 'Taraftar ve bağış artışı',
        conTR: 'Sınırlı gizlilik etkisi',
        effects: { fundingDelta: 1800, followersDelta: 5200, covertDelta: -3 },
      },
    ],
  },
  {
    id: 'org_ev_splinter_group',
    category: 'politics_opposition',
    ministerRole: 'interior',
    titleTR: 'İçeride Ayrılıkçı Sesler',
    titleEN: 'Splinter Faction Rumors',
    bodyTR:
      'Hızlı büyümeyle birlikte bazı yerel sorumlular daha sert eylemler istiyor ve ayrı bir grup kurma tehdidinde bulunuyor.',
    bodyEN:
      'Some local captains demand bolder action and threaten to split into a rival faction.',
    recommendedIdx: 0,
    options: [
      {
        id: 'council_meeting',
        labelTR: 'Gizli Şura Topla ve İkna Et',
        labelEN: 'Hold Secret Council',
        descTR: 'Liderleri bir araya getirip ortak strateji belirle.',
        descEN: 'Unite captains behind a shared strategy.',
        proTR: 'Birlik ve moral',
        conTR: 'Zaman ve masraf',
        effects: { fundingDelta: -900, moraleDelta: 7, covertDelta: 2 },
      },
      {
        id: 'expel_rebels',
        labelTR: 'Bölücüleri İhraç Et',
        labelEN: 'Expel Dissidents',
        descTR: 'Otoriteni sertçe koru ve sızıntı riskini kes.',
        descEN: 'Purge troublemakers to protect discipline.',
        proTR: 'Güçlü gizlilik',
        conTR: 'Militan ve taraftar kaybı',
        effects: { covertDelta: 8, militantsDelta: -1000, followersDelta: -1500, moraleDelta: -2 },
      },
    ],
  },
  {
    id: 'org_ev_charity_kitchen',
    category: 'society_health',
    ministerRole: 'interior',
    titleTR: 'Mahallelerde Yardım & Aşevi Çağrısı',
    titleEN: 'Neighborhood Aid & Soup Kitchen Drive',
    bodyTR:
      'Ekonomik sıkıntı çeken mahallelerde halkın size olan sempatisi artıyor. Erzak yardımı dağıtırsanız tabanınız hızla büyüyebilir.',
    bodyEN:
      'Hard-hit neighborhoods are warming to your movement. Organizing food and relief drives could swell your ranks.',
    recommendedIdx: 0,
    options: [
      {
        id: 'fund_relief',
        labelTR: 'Geniş Çaplı Yardım Dağıt',
        labelEN: 'Launch Relief Drive',
        descTR: 'Kasadan destek vererek binlerce ailenin gönlünü kazan.',
        descEN: 'Spend funds to win broad public sympathy.',
        proTR: 'Büyük taraftar ve moral artışı',
        conTR: 'Kasa harcaması',
        effects: { fundingDelta: -2100, followersDelta: 6800, moraleDelta: 6 },
      },
      {
        id: 'collect_donations',
        labelTR: 'Yardım Kampanyasıyla Bağış Topla',
        labelEN: 'Organize Public Collection',
        descTR: 'Halktan ve esnaftan yardım toplayıp bir kısmını merkeze aktar.',
        descEN: 'Collect charity from supporters and retain a share.',
        proTR: 'Gelir ve destek',
        conTR: 'Daha görünür faaliyet',
        effects: { fundingDelta: 2600, followersDelta: 2200, covertDelta: -4 },
      },
    ],
  },
  {
    id: 'org_ev_smuggler_cache',
    category: 'military_security',
    ministerRole: 'defense',
    titleTR: 'Kaçakçıdan Hafif Silah Fırsatı',
    titleEN: 'Smuggler Offers Light Arms Cache',
    bodyTR:
      'Sınır hattındaki bir kaçakçı, piyade tüfekleri ve mühimmat dolu gizli bir depoyu piyasa değerinin altına satmayı teklif ediyor.',
    bodyEN:
      'A border smuggler offers a hidden cache of rifles and ammunition well below market price.',
    recommendedIdx: 0,
    options: [
      {
        id: 'buy_cache',
        labelTR: 'Depoyu Satın Al ve Dağıt',
        labelEN: 'Buy & Distribute Cache',
        descTR: 'Hücrelerin hafif silah gücünü ve moralini artır.',
        descEN: 'Boost infantry readiness and morale.',
        proTR: 'Militan & moral artışı',
        conTR: 'Nakit harcaması',
        effects: { fundingDelta: -2800, militantsDelta: 1900, moraleDelta: 8, covertDelta: -2 },
      },
      {
        id: 'tip_and_pass',
        labelTR: 'Şüpheli Bulup Vazgeç',
        labelEN: 'Walk Away Carefully',
        descTR: 'Tuzak ihtimaline karşı anlaşmadan çekil.',
        descEN: 'Avoid a potential sting operation.',
        proTR: 'Gizlilik artışı',
        conTR: 'Fırsat kaçar',
        effects: { covertDelta: 5 },
      },
    ],
  },
  {
    id: 'org_ev_informer_scare',
    category: 'intelligence',
    ministerRole: 'intel',
    titleTR: 'İçeride Köstebek Şüphesi',
    titleEN: 'Suspected Mole Inside Ranks',
    bodyTR:
      'Bazı toplantı saatleri güvenlik güçlerinin eline geçmiş gibi görünüyor. Üst kademede bir muhbir olabilir.',
    bodyEN:
      'Recent meeting schedules seem leaked. There may be an informer inside your inner circle.',
    recommendedIdx: 0,
    options: [
      {
        id: 'audit_quietly',
        labelTR: 'Sessiz İç Soruşturma Başlat',
        labelEN: 'Run Quiet Internal Audit',
        descTR: 'Sahte bilgi vererek köstebeği açığa çıkar.',
        descEN: 'Feed false info to expose the leak.',
        proTR: 'Güvenlik temizlenir',
        conTR: 'Küçük maliyet',
        effects: { fundingDelta: -1100, covertDelta: 11, moraleDelta: 2 },
      },
      {
        id: 'change_codes',
        labelTR: 'Tüm İletişim Ağını Yenile',
        labelEN: 'Rotate All Safe Channels',
        descTR: 'Hücreler arası bağlantıları sıfırdan kur.',
        descEN: 'Rebuild secret courier lines from scratch.',
        proTR: 'Riski azaltır',
        conTR: 'Geçici yavaşlama',
        effects: { covertDelta: 6, moraleDelta: -3 },
      },
    ],
  },
  {
    id: 'org_ev_elder_endorsement',
    category: 'religion_culture',
    ministerRole: 'foreign',
    titleTR: 'Bölge Kanaat Önderlerinin Desteği',
    titleEN: 'Local Elders Pledge Backing',
    bodyTR:
      'Taşrada sözü geçen bir grup kanaat önderi, hareketinizi meşru ve güvenilir bulduklarını duyurmak istiyor.',
    bodyEN:
      'Respected regional elders are ready to discreetly endorse your movement.',
    recommendedIdx: 0,
    options: [
      {
        id: 'accept_quiet',
        labelTR: 'Sessiz İttifak Kur',
        labelEN: 'Forge Discreet Alliance',
        descTR: 'Aşırı dikkat çekmeden köylerde destek ve bağış topla.',
        descEN: 'Gather rural backing and steady donations quietly.',
        proTR: 'Taraftar ve fon',
        conTR: 'Yok denecek kadar az',
        effects: { followersDelta: 4600, fundingDelta: 2100, covertDelta: 2, moraleDelta: 4 },
      },
      {
        id: 'public_call',
        labelTR: 'Açık Çağrıyla Güç Gösterisi Yap',
        labelEN: 'Call for Public Backing',
        descTR: 'Geniş kitlelere mesaj vererek katılımı patlat.',
        descEN: 'Broadcast widely to maximize recruitment.',
        proTR: 'Dev taraftar dalgası',
        conTR: 'Gizlilik düşüşü',
        effects: { followersDelta: 8500, militantsDelta: 1400, covertDelta: -9, moraleDelta: 6 },
      },
    ],
  },
  {
    id: 'org_ev_diaspora_funds',
    category: 'foreign_affairs',
    ministerRole: 'foreign',
    titleTR: 'Dışarıdaki Taraftarlardan Destek Fonu',
    titleEN: 'Diaspora Support Fund',
    bodyTR:
      'Yurt dışındaki sempatizanlar aralarında para toplayarak hareketinize düzenli yardım göndermek istiyor.',
    bodyEN:
      'Sympathizers abroad pooled funds to send assistance to your organization.',
    recommendedIdx: 0,
    options: [
      {
        id: 'bring_cash',
        labelTR: 'Kuryelerle Nakit Getirt',
        labelEN: 'Bring Cash via Couriers',
        descTR: 'Banka sistemini atlayarak doğrudan gizli kasaya ekle.',
        descEN: 'Bypass banks and add cash directly to secret funds.',
        proTR: 'Temiz ve güçlü fon',
        conTR: 'Kurye ücreti',
        effects: { fundingDelta: 4400, covertDelta: 1, moraleDelta: 3 },
      },
      {
        id: 'buy_propaganda',
        labelTR: 'Dijital Yayın & Broşüre Yatır',
        labelEN: 'Fund Media & Pamphlets',
        descTR: 'Dış fonu taraftar toplamak için propaganda kampanyasına ayır.',
        descEN: 'Turn foreign funds into rapid growth.',
        proTR: 'Hızlı üye artışı',
        conTR: 'Kasa artışı sınırlı',
        effects: { fundingDelta: 1600, followersDelta: 6200, moraleDelta: 5 },
      },
    ],
  },
  {
    id: 'org_ev_leaked_manifesto',
    category: 'media_justice',
    ministerRole: 'intel',
    titleTR: 'Gizli Manifesto Basına Sızdı',
    titleEN: 'Manifesto Leaked to Press',
    bodyTR:
      'İç kullanım için hazırladığınız bildiri yerel basında yayınlandı. Halkta merak ve tartışma başladı.',
    bodyEN:
      'An internal manifesto leaked to local journalists, sparking intense public debate.',
    recommendedIdx: 0,
    options: [
      {
        id: 'embrace_msg',
        labelTR: 'Sahiplen ve Halkı Çağır',
        labelEN: 'Own the Message',
        descTR: 'Krizden fırsat çıkararak yeni sempatizan kazan.',
        descEN: 'Turn attention into recruitment.',
        proTR: 'Büyük taraftar artışı',
        conTR: 'Gizlilik azalır',
        effects: { followersDelta: 5800, moraleDelta: 4, covertDelta: -7 },
      },
      {
        id: 'deny_and_hide',
        labelTR: 'Yalanla ve Sessizliğe Çekil',
        labelEN: 'Deny & Go Dark',
        descTR: 'Hücreleri bir süre pasife alıp baskıyı atlat.',
        descEN: 'Lay low until scrutiny fades.',
        proTR: 'Gizlilik korunur',
        conTR: 'Moral hafif düşer',
        effects: { covertDelta: 8, moraleDelta: -3 },
      },
    ],
  },
];
