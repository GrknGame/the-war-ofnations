import { DecisionEventCategory, DecisionEventDef, DecisionEventEffectSpec, MinisterRole } from '../types/game';

export const DECISION_EVENT_CATEGORY_META: Record<DecisionEventCategory, { labelTR: string; labelEN: string; icon: string }> = {
  economy_finance: { labelTR: 'Ekonomi & Finans', labelEN: 'Economy & Finance', icon: '💰' },
  labor_union: { labelTR: 'İşçi & Sendikalar', labelEN: 'Labor & Unions', icon: '⚒️' },
  politics_opposition: { labelTR: 'Siyaset & Muhalefet', labelEN: 'Politics & Opposition', icon: '🏛️' },
  society_health: { labelTR: 'Toplum & Sağlık', labelEN: 'Society & Health', icon: '🏥' },
  education_science: { labelTR: 'Eğitim & Bilim', labelEN: 'Education & Science', icon: '🔬' },
  military_security: { labelTR: 'Ordu & Güvenlik', labelEN: 'Military & Security', icon: '🛡️' },
  foreign_affairs: { labelTR: 'Dış Politika', labelEN: 'Foreign Affairs', icon: '🌍' },
  energy_infra: { labelTR: 'Enerji & Altyapı', labelEN: 'Energy & Infra', icon: '⚡' },
  religion_culture: { labelTR: 'Din & Kültür', labelEN: 'Religion & Culture', icon: '🕊️' },
  media_justice: { labelTR: 'Medya & Adalet', labelEN: 'Media & Justice', icon: '📰' },
  nature_environment: { labelTR: 'Doğa & Çevre', labelEN: 'Nature & Environment', icon: '🌿' },
  intelligence: { labelTR: 'İstihbarat', labelEN: 'Intelligence', icon: '🕵️' },
};

interface CompactEventSeed {
  id: string;
  cat: DecisionEventCategory;
  t: string;
  b: string;
  m: MinisterRole;
  rec?: number;
  yr?: number;
  war?: boolean;
  peace?: boolean;
  opts: Array<{
    id: string;
    l: string;
    d: string;
    pro: string;
    con: string;
    fx: DecisionEventEffectSpec;
    reg?: 'democratic' | 'authoritarian';
    ch?: number;
    ffx?: DecisionEventEffectSpec;
    fs?: string;
    dm?: number;
    dfx?: DecisionEventEffectSpec;
    dn?: string;
    chain?: string;
  }>;
}

const COMPACT_SEEDS: CompactEventSeed[] = [
  // ── 1. EKONOMİ & FİNANS (7) ───────────────────────────────────────────────
  {
    id: 'ev_ec_currency_shock', cat: 'economy_finance', m: 'economy', rec: 0,
    t: 'Döviz Kuru Spekülasyon Dalgası',
    b: 'Yurt dışı piyasalarda ulusal para biriminize yönelik spekülatif satışlar hızlandı. Merkez Bankası acil talimat bekliyor.',
    opts: [
      { id: 'hike', l: 'Sert Faiz Artışı (+3 puan)', d: 'Kuru savunmak için para politikasını sıkılaştır.', pro: 'Enflasyon ve kur baskısı geriler', con: 'Büyüme ve iş dünyası yavaşlar', fx: { inflationDelta: -2.2, interestDelta: 3, stabilityDelta: -1.5, treasuryPctOfIncome: -0.1 } },
      { id: 'intervene', l: 'Döviz Rezerviyle Müdahale Et', d: 'Piyasaya doğrudan döviz likiditesi sür.', pro: 'Kur hızla dengelenir, meşruiyet artar', con: 'Hazine ve rezerv maliyeti yüksek', fx: { treasuryPctOfIncome: -0.55, inflationDelta: -1.0, legitimacyDelta: 2 } },
      { id: 'capital_ctrl', l: 'Sermaye Kontrolü Uygula', d: 'Döviz çıkışına geçici kısıtlama getir.', pro: 'Hazine çıkışı durur', con: 'Müttefik ve dış piyasa tepkisi doğar', fx: { relationAlliesDelta: -5, unrestDelta: 3, inflationDelta: 0.8 }, reg: 'authoritarian' },
    ],
  },
  {
    id: 'ev_ec_bank_insolvency', cat: 'economy_finance', m: 'economy', rec: 0,
    t: 'Orta Ölçekli Bankada Likidite Krizi',
    b: 'Ülkenin önemli ticari bankalarından biri mevduat çekilişleri yüzünden ödeme güçlüğüne düştü.',
    opts: [
      { id: 'bailout', l: 'Devlet Garantisi & Kurtarma', d: 'Mevduatları güvenceye al ve sermaye enjekte et.', pro: 'Sistemik panik önlenir, istikrar korunur', con: 'Bütçeye ağır yük ve enflasyon riski', fx: { treasuryPctOfIncome: -0.75, stabilityDelta: 3, inflationDelta: 1.4 } },
      { id: 'nationalize', l: 'Bankayı Kamulaştır', d: 'Yönetime el koy ve borçları yeniden yapılandır.', pro: 'Kamu kontrolü ve halk güveni artar', con: 'Orta vadede verimlilik düşebilir', fx: { treasuryPctOfIncome: -0.45, legitimacyDelta: 2, unrestDelta: -2 }, dm: 4, dfx: { treasuryPctOfIncome: -0.25 }, dn: 'Kamulaştırılan bankanın eski zararları bütçeye yansıdı.' },
      { id: 'let_fail', l: 'Piyasa Disiplinine Bırak', d: 'Müdahale etme, iflas prosedürünü başlat.', pro: 'Hazine korunur, ahlaki tehlike biter', con: 'Tasarruf sahipleri sokağa çıkabilir', fx: { unrestDelta: 7, stabilityDelta: -5, inflationDelta: -0.6 } },
    ],
  },
  {
    id: 'ev_ec_imf_mission', cat: 'economy_finance', m: 'economy', rec: 1,
    t: 'Uluslararası Kredi Heyeti Reform Talebi',
    b: 'Kredi kuruluşları düşük faizli finansman paketi karşılığında kamu harcamalarında kemer sıkma şartı sundu.',
    opts: [
      { id: 'accept_austerity', l: 'Kemer Sıkma & Kredi Paketi', d: 'Harcamaları kıs ve dış finansmanı kabul et.', pro: 'Nakit girişi ve düşük enflasyon', con: 'Sosyal hoşnutsuzluk artar', fx: { treasuryPctOfIncome: 0.85, inflationDelta: -1.8, unrestDelta: 5, legitimacyDelta: -3 } },
      { id: 'reject_domestic', l: 'Reddet & Yerli Üretime Dayan', d: 'Şartları egemenliğe aykırı bularak geri çevir.', pro: 'Siyasi meşruiyet ve halk desteği artar', con: 'Kredi maliyeti ve faiz yükselebilir', fx: { legitimacyDelta: 4, interestDelta: 1.5, relationAlliesDelta: -2 } },
    ],
  },
  {
    id: 'ev_ec_housing_bubble', cat: 'economy_finance', m: 'economy', rec: 0,
    t: 'Büyük Şehirlerde Konut & Kira Krizi',
    b: 'Başkent ve metropollerde kiralar bir yılda ikiye katlandı; genç çalışanlar kent merkezinden taşınıyor.',
    opts: [
      { id: 'rent_cap', l: 'Kira Artış Tavanı Yasalaştır', d: 'Yıllık kira artışını sabit bir sınırla kısıtla.', pro: 'Kiracılar rahatlar, huzursuzluk düşer', con: 'Yeni konut yatırımları yavaşlar', fx: { unrestDelta: -4, stabilityDelta: 2, treasuryPctOfIncome: -0.15 } },
      { id: 'public_housing', l: 'Toplu Sosyal Konut Seferberliği', d: 'Devlet arazilerinde hızlı konut üretimi başlat.', pro: 'Uzun vadeli istikrar ve istihdam', con: 'Hazine maliyeti yüksek', fx: { treasuryPctOfIncome: -0.6, legitimacyDelta: 3, unrestDelta: -3 }, dm: 6, dfx: { stabilityDelta: 4, treasuryPctOfIncome: 0.25 }, dn: 'Yeni sosyal konut etapları teslim edildi; kent kiraları dengelendi.' },
    ],
  },
  {
    id: 'ev_ec_tax_amnesty', cat: 'economy_finance', m: 'economy', rec: 1,
    t: 'Kayıt Dışı Ekonomi & Vergi Barışı Tartışması',
    b: 'İş dünyası birikmiş vergi cezalarının yapılandırılmasını talep ediyor; maliye bürokrasisi ise disiplin yanlısı.',
    opts: [
      { id: 'amnesty', l: 'Kapsamlı Vergi Barışı İlan Et', d: 'Gecikme faizlerini silerek hızlı tahsilat sağla.', pro: 'Hazineye anlık nakit girişi', con: 'Vergi adaletine güven zedelenir', fx: { treasuryPctOfIncome: 0.7, legitimacyDelta: -3, inflationDelta: 0.7 } },
      { id: 'audit_drive', l: 'Dijital Denetim & Sıkı Takip', d: 'Af yok; büyük şirketlere kapsamlı denetim başlat.', pro: 'Uzun vadeli adalet ve bütçe disiplini', con: 'Kısa vadede sermaye tepkisi', fx: { treasuryPctOfIncome: 0.2, legitimacyDelta: 3, unrestDelta: -1 }, ch: 72, ffx: { stabilityDelta: -2, treasuryPctOfIncome: -0.15 }, fs: 'Sermaye çevreleri denetimlere sert tepki gösterip yatırımları erteledi.' },
    ],
  },
  {
    id: 'ev_ec_crypto_fintech', cat: 'economy_finance', m: 'economy', rec: 0, yr: 2015,
    t: 'Dijital Ödeme & Fintek Düzenlemesi',
    b: 'Yeni nesil dijital finans platformları geleneksel bankacılık mevduatlarını hızla çekiyor.',
    opts: [
      { id: 'regulate_open', l: 'Lisanslı Fintek Ekosistemi Kur', d: 'Denetimli inovasyon çerçevesiyle sektörü aç.', pro: 'Ar-Ge ve finansal modernleşme', con: 'Kısa vadede denetim maliyeti', fx: { researchPointsDelta: 18, treasuryPctOfIncome: -0.2, inflationDelta: -0.3 } },
      { id: 'ban_strict', l: 'Katı Kısıtlama & Merkez Tekeli', d: 'Tüm dijital varlık işlemlerini devlet ağına çek.', pro: 'Sermaye kaçışı engellenir', con: 'Genç girişimciler ülkeyi terk edebilir', fx: { researchPointsDelta: -8, treasuryPctOfIncome: 0.15, unrestDelta: 2 } },
    ],
  },
  {
    id: 'ev_ec_tariff_dispute', cat: 'economy_finance', m: 'foreign', rec: 0,
    t: 'Komşu Ülke ile Çelik & Tarım Gümrük Krizi',
    b: 'Ticaret ortaklarından biri yerli sanayinizi zora sokan düşük fiyatlı ürün ihracatını artırdı.',
    opts: [
      { id: 'counter_tariff', l: 'Ek Gümrük Vergisi Koy', d: 'Yerli üreticiyi korumak için tarife duvarı ör.', pro: 'Yerli sanayi ve hazine geliri artar', con: 'Komşu ilişkileri gerilir, fiyatlar artar', fx: { treasuryPctOfIncome: 0.35, relationNeighborsDelta: -6, inflationDelta: 0.8 } },
      { id: 'negotiate_quota', l: 'Gönüllü Kota Anlaşması Müzakere Et', d: 'Diplomatik kanalla karşılıklı denge ara.', pro: 'Dış ilişkiler ve istikrar korunur', con: 'Yerli sanayiciler desteği yetersiz bulabilir', fx: { relationNeighborsDelta: 4, stabilityDelta: 1, unrestDelta: 2 } },
    ],
  },

  // ── 2. İŞÇİ & SENDİKALAR (7) ──────────────────────────────────────────────
  {
    id: 'ev_lb_general_strike', cat: 'labor_union', m: 'interior', rec: 0,
    t: 'Liman ve Demiryolu İşçileri Genel Grev Uyarısı',
    b: 'Ulaştırma sendikaları reel ücret kayıpları nedeniyle 48 saat içinde iş bırakma kararı almaya hazırlanıyor.',
    opts: [
      { id: 'grant_raise', l: 'Toplu Sözleşmeyi İmzala (+%18 Zam)', d: 'Sendika taleplerinin büyük kısmını kabul et.', pro: 'Lojistik durmaz, iş barışı sağlanır', con: 'Bütçe gideri ve enflasyon baskısı', fx: { treasuryPctOfIncome: -0.5, unrestDelta: -5, stabilityDelta: 3, inflationDelta: 1.1 } },
      { id: 'mediate', l: 'Kademeli Prim & Hakem Heyeti', d: 'Performans primi önererek grevi ertele.', pro: 'Orta yol maliyet, kısmi uzlaşma', con: 'Grev yine de patlak verebilir', fx: { treasuryPctOfIncome: -0.22, unrestDelta: -1 }, ch: 68, ffx: { unrestDelta: 7, treasuryPctOfIncome: -0.35 }, fs: 'Hakem önerisi reddedildi; limanlarda 10 günlük iş bırakma yaşandı.' },
      { id: 'ban_strike', l: 'Ulusal Güvenlik Gerekçesiyle Grev Yasağı', d: 'Stratejik sektörde iş bırakmayı yasakla.', pro: 'Hazine harcaması sıfır', con: 'Sert toplumsal tepki ve meşruiyet kaybı', fx: { unrestDelta: 9, legitimacyDelta: -6, stabilityDelta: -4 }, reg: 'authoritarian' },
    ],
  },
  {
    id: 'ev_lb_mine_safety', cat: 'labor_union', m: 'interior', rec: 0,
    t: 'Kömür Havzasında İş Güvenliği Denetimi Krizi',
    b: 'Müfettişler büyük bir maden bölgesinde ciddi havalandırma ve tahkimat eksikleri raporladı.',
    opts: [
      { id: 'halt_upgrade', l: 'Üretimi Durdur & Güvenliği Yenile', d: 'İşçi sağlığı için madenleri geçici olarak kapat.', pro: 'Meşruiyet ve işçi sadakati yükselir', con: 'Geçici bütçe maliyeti', fx: { treasuryPctOfIncome: -0.4, legitimacyDelta: 4, stabilityDelta: 2 } },
      { id: 'keep_open', l: 'Üretimi Sürdür & Uyarı Ver', d: 'Ekonomik kayıp olmaması için çalışmaya devam et.', pro: 'Bütçe kaybı olmaz', con: 'Kaza riski ciddi siyasi krize yol açabilir', fx: { treasuryPctOfIncome: 0.15, legitimacyDelta: -2 }, ch: 65, ffx: { unrestDelta: 10, legitimacyDelta: -8, stabilityDelta: -5 }, fs: 'Maden ocağında göçük meydana geldi; ülke genelinde protestolar başladı!' },
    ],
  },
  {
    id: 'ev_lb_automation_wave', cat: 'labor_union', m: 'economy', rec: 0, yr: 1995,
    t: 'Sanayide Otomasyon & İstihdam Kaygısı',
    b: 'Büyük fabrikalar robotik üretim hatlarına geçiyor; sendikalar toplu işten çıkarmalara karşı koruma istiyor.',
    opts: [
      { id: 'retrain_fund', l: 'Mesleki Dönüşüm & Teknopark Fonu', d: 'İşçilere yeni teknoloji eğitimi ve tazminat fonu kur.', pro: 'Bilim puanı ve uzun vadeli verimlilik', con: 'Kısa vadede kamu harcaması', fx: { treasuryPctOfIncome: -0.4, researchPointsDelta: 16, unrestDelta: -3 } },
      { id: 'robot_tax', l: 'Otomasyon Vergisi Uygula', d: 'İnsan yerine konan robot hatlarından ek vergi al.', pro: 'Bütçe geliri ve işçi koruması', con: 'Teknoloji yatırımları yavaşlar', fx: { treasuryPctOfIncome: 0.35, researchPointsDelta: -8, legitimacyDelta: 2 } },
    ],
  },
  {
    id: 'ev_lb_gig_workers', cat: 'labor_union', m: 'interior', rec: 0, yr: 2010,
    t: 'Kurye ve Platform Çalışanları Sosyal Güvence Talebi',
    b: 'Yüz binlerce esnek çalışan sigorta, iş kazası koruması ve örgütlenme hakkı için imza topladı.',
    opts: [
      { id: 'full_social', l: 'Tam Sigorta & Çalışan Statüsü Tanı', d: 'Platform şirketlerini tam sigorta primi ödemeye zorla.', pro: 'Toplumsal huzur ve meşruiyet artışı', con: 'Hizmet maliyetleri hafif artar', fx: { unrestDelta: -3, legitimacyDelta: 3, inflationDelta: 0.5 } },
      { id: 'flex_model', l: 'Esnek Prim & Serbest Piyasa Modeli', d: 'Şirket maliyetlerini artırmamak için isteğe bağlı fon kur.', pro: 'İş dünyası ve büyüme desteklenir', con: 'Sendika tabanında kırgınlık', fx: { treasuryPctOfIncome: 0.2, unrestDelta: 3 } },
    ],
  },
  {
    id: 'ev_lb_seasonal_agri', cat: 'labor_union', m: 'interior', rec: 0,
    t: 'Hasat Döneminde Tarım İşçisi Açığı',
    b: 'Verimli ovalarda hasat zamanı yaklaştı ancak genç işgücünün kentlere göçü nedeniyle işçi bulunamıyor.',
    opts: [
      { id: 'agri_subsidy', l: 'Hasat Teşviki & Gezici Barınma', d: 'Mevsimlik işçilere devlet desteği ve ulaşım sağla.', pro: 'Gıda üretimi korunur, kırsal sadakat artar', con: 'Bütçe gideri', fx: { treasuryPctOfIncome: -0.32, foodDelta: 45, stabilityDelta: 1 } },
      { id: 'mechanize_credit', l: 'Biçerdöver İthalatı & Mekanizasyon', d: 'Çiftçilere tarım makinesi kredisi aç.', pro: 'Kalıcı verimlilik', con: 'İlk aşamada gıda kaybı yaşanabilir', fx: { treasuryPctOfIncome: -0.45, foodDelta: 20, researchPointsDelta: 6 } },
    ],
  },
  {
    id: 'ev_lb_public_sector_bonus', cat: 'labor_union', m: 'economy', rec: 1,
    t: 'Kamu Memurları Bayram & Refah İkramiyesi',
    b: 'Seçim veya yıl dönümü yaklaşırken kamu sendikaları ek refah payı talebini masaya getirdi.',
    opts: [
      { id: 'approve_bonus', l: 'Tek Seferlik İkramiye Öde', d: 'Hazine imkanlarıyla memur ailelerini rahatlat.', pro: 'Hızlı sadakat ve istikrar artışı', con: 'Hazine harcaması ve küçük enflasyon', fx: { treasuryPctOfIncome: -0.42, stabilityDelta: 3, legitimacyDelta: 3, inflationDelta: 0.6 } },
      { id: 'defer_budget', l: 'Bütçe Disiplinini Koru', d: 'Ek ödemeyi gelecek mali yıla ertele.', pro: 'Hazine ve kur korunur', con: 'Memurlarda hoşnutsuzluk', fx: { unrestDelta: 3, inflationDelta: -0.4 } },
    ],
  },
  {
    id: 'ev_lb_brain_drain_nurses', cat: 'labor_union', m: 'interior', rec: 0,
    t: 'Sağlık Çalışanları Fazla Mesai & Göç Krizi',
    b: 'Hastanelerde yoğun çalışma koşulları nedeniyle deneyimli hekim ve hemşireler yurt dışına göç ediyor.',
    opts: [
      { id: 'health_package', l: 'Nöbet Ücretlerini Artır & Kadro Aç', d: 'Sağlık bütçesinden acil iyileştirme paketi geçir.', pro: 'Sağlık sistemi güçlenir, göç yavaşlar', con: 'Aylık gider baskısı', fx: { treasuryPctOfIncome: -0.48, stabilityDelta: 3, legitimacyDelta: 3 } },
      { id: 'mandatory_service', l: 'Zorunlu Devlet Hizmeti Uzat', d: 'Mezuniyet sonrası zorunlu hizmet süresini ikiye katla.', pro: 'Bütçe tasarrufu', con: 'Moral bozukluğu ve protestolar', fx: { unrestDelta: 5, legitimacyDelta: -4 } },
    ],
  },

  // ── 3. SİYASET & MUHALEFET (7) ────────────────────────────────────────────
  {
    id: 'ev_po_coalition_rift', cat: 'politics_opposition', m: 'interior', rec: 0,
    t: 'Mecliste Koalisyon & Grup Çatlağı',
    b: 'İktidar bloğundaki kritik milletvekilleri yeni ekonomi paketi oylamasında çekimser kalmakla tehdit ediyor.',
    opts: [
      { id: 'compromise_bill', l: 'Muhalif Vekillere Revizyon Sözü Ver', d: 'Tasarıda bölgesel yatırım maddeleri ekle.', pro: 'Meclis istikrarı ve meşruiyet korunur', con: 'Bölgesel harcama maliyeti', fx: { treasuryPctOfIncome: -0.35, legitimacyDelta: 3, stabilityDelta: 2 } },
      { id: 'party_whip', l: 'Sert Parti Disiplini Uygula', d: 'Çekimser kalanları komisyonlardan ihraç et.', pro: 'Hızlı karar alma', con: 'İstifa ve kopuş riski doğar', fx: { legitimacyDelta: -3, unrestDelta: 3 }, ch: 66, ffx: { stabilityDelta: -5, legitimacyDelta: -6 }, fs: 'On iki milletvekili istifa ederek muhalefetle yeni grup kurdu!' },
    ],
  },
  {
    id: 'ev_po_local_election_audit', cat: 'politics_opposition', m: 'interior', rec: 0,
    t: 'Büyükşehir Seçim Sonuçlarına İtiraz Krizi',
    b: 'Ana muhalefet partisi büyük bir metropolde oy sayımının bağımsız gözlemcilerle yenilenmesini talep ediyor.',
    opts: [
      { id: 'transparent_recount', l: 'Şeffaf Yeniden Sayım Yap', d: 'Yargı gözetiminde tüm sandıkları açıkça saydır.', pro: 'Demokratik meşruiyet ve dış itibar artar', con: 'Muhalefetin kazanma ihtimali', fx: { legitimacyDelta: 5, relationAlliesDelta: 4, unrestDelta: -4 } },
      { id: 'certify_immediate', l: 'İtirazları Reddet & Onayla', d: 'Seçim kuruluna sürecin hızlı kapatılmasını öner.', pro: 'Kısa vadede iktidar kontrolü', con: 'Sokak gösterileri ve uluslararası eleştiri', fx: { unrestDelta: 8, legitimacyDelta: -6, relationAlliesDelta: -5 } },
    ],
  },
  {
    id: 'ev_po_corruption_leak', cat: 'politics_opposition', m: 'interior', rec: 0,
    t: 'İhale Yolsuzluğu Ses Kaydı Sızıntısı',
    b: 'Bakanlıklardan birine yakın bir müteahhitin komisyon pazarlığı yaptığı iddia edilen kayıtlar basına düştü.',
    opts: [
      { id: 'prosecute_all', l: 'Bağımsız Savcılık Soruşturması Başlat', d: 'Adı geçen bürokratları derhal görevden al.', pro: 'Temiz siyaset mesajı, yüksek meşruiyet', con: 'Parti içi destekçiler rahatsız olur', fx: { legitimacyDelta: 6, stabilityDelta: 2, treasuryPctOfIncome: 0.15 } },
      { id: 'media_ban', l: 'Yayın Yasağı & İddiaları Yalanla', d: 'Kayıtların montaj olduğunu duyur ve sansür koy.', pro: 'Skandalın büyümesi anlık yavaşlar', con: 'Halk güveni ve medya özgürlüğü aşınır', fx: { mediaControlDelta: 6, legitimacyDelta: -6, unrestDelta: 5 } },
    ],
  },
  {
    id: 'ev_po_constitutional_panel', cat: 'politics_opposition', m: 'interior', rec: 0,
    t: 'Anayasa & Yönetim Reformu Komisyonu',
    b: 'Sivil toplum ve barolar yargı bağımsızlığı ve yerel yönetimleri güçlendiren bir reform taslağı sundu.',
    opts: [
      { id: 'adopt_reforms', l: 'Reform Taslağını Meclise Sun', d: 'Denetim ve denge mekanizmalarını genişlet.', pro: 'Meşruiyet ve müttefik ilişkileri yükselir', con: 'Merkezi karar hızı bir miktar azalır', fx: { legitimacyDelta: 6, relationAlliesDelta: 5, unrestDelta: -3 }, reg: 'democratic' },
      { id: 'centralize', l: 'Yürütme Yetkilerini Güçlendir', d: 'Kriz dönemlerinde hızlı karar için merkeziyetçiliği artır.', pro: 'Hızlı idari kontrol ve güvenlik', con: 'Muhalefet ve dış dünyada otoriterlik eleştirisi', fx: { stabilityDelta: 2, unrestDelta: 4, relationAlliesDelta: -5 } },
    ],
  },
  {
    id: 'ev_po_youth_protest', cat: 'politics_opposition', m: 'interior', rec: 0,
    t: 'Üniversite Meydanlarında Gençlik Yürüyüşü',
    b: 'Binlerce öğrenci ifade özgürlüğü ve gelecek kaygısı talepleriyle başkent meydanında barışçıl oturma eylemi başlattı.',
    opts: [
      { id: 'dialogue_forum', l: 'Gençlik Konseyi ile Doğrudan Diyalog', d: 'Temsilcileri saraya/meclise davet edip burs paketi açıkla.', pro: 'Gerginlik barışçıl biter, meşruiyet artar', con: 'Küçük burs bütçe maliyeti', fx: { treasuryPctOfIncome: -0.25, unrestDelta: -5, legitimacyDelta: 4, researchPointsDelta: 8 } },
      { id: 'disperse_force', l: 'Polis Müdahalesiyle Meydanı Boşalt', d: 'İzinsiz toplantıyı güvenlik güçleriyle dağıt.', pro: 'Anlık sokak kontrolü', con: 'Sert tepki, iç huzursuzluk ve imaj kaybı', fx: { unrestDelta: 8, legitimacyDelta: -6, relationAlliesDelta: -4 } },
    ],
  },
  {
    id: 'ev_po_regional_autonomy', cat: 'politics_opposition', m: 'interior', rec: 0,
    t: 'Sınır Eyaletinde Yerel Yetki Genişletme Talebi',
    b: 'Ekonomik açıdan güçlü bir bölge yönetimi, kendi vergisinin daha büyük payını yerel yatırımlarda tutmak istiyor.',
    opts: [
      { id: 'fiscal_devolution', l: 'Kısmi Mali Yerelleşme Tanı', d: 'Gelirin %15ini yerel altyapı fonuna devret.', pro: 'Bölgesel sadakat ve istikrar güçlenir', con: 'Merkezi vergi geliri biraz düşer', fx: { treasuryPctOfIncome: -0.28, unrestDelta: -4, stabilityDelta: 3 } },
      { id: 'reject_unitary', l: 'Üniter Mali Yapıyı Koru', d: 'Merkezi bütçe birliğinden taviz verilmeyeceğini ilan et.', pro: 'Merkezi hazine korunur', con: 'Bölgesel muhalefet sertleşebilir', fx: { unrestDelta: 4, legitimacyDelta: -2 } },
    ],
  },
  {
    id: 'ev_po_veteran_march', cat: 'politics_opposition', m: 'defense', rec: 0,
    t: 'Emekli Subaylar & Gaziler Derneği Bildirisi',
    b: 'Gaziler ve emekli askerler maaşların ve gazi sağlık haklarının iyileştirilmesi için meclis önünde toplandı.',
    opts: [
      { id: 'honor_package', l: 'Gazi Onur Paketi Kabul Et', d: 'Gazi aylıklarını ve sağlık imkanlarını artır.', pro: 'Ordu ve halk nezdinde büyük saygı', con: 'Bütçe gideri', fx: { treasuryPctOfIncome: -0.35, stabilityDelta: 3, legitimacyDelta: 4 } },
      { id: 'symbolic_medal', l: 'Onur Madalyası & Törenle Yetin', d: 'Bütçe kısıtı nedeniyle sembolik onurlandırma yap.', pro: 'Hazine harcaması yok', con: 'Askeri camiada soğukluk', fx: { unrestDelta: 2, legitimacyDelta: -2 } },
    ],
  },

  // ── 4. TOPLUM & SAĞLIK (7) ────────────────────────────────────────────────
  {
    id: 'ev_sh_flu_epidemic', cat: 'society_health', m: 'interior', rec: 0,
    t: 'Kış Mevsimi Solunum Yolu Salgını',
    b: 'Yeni bir solunum yolu virüsü liman kentlerinden başlayarak hızla yayılıyor; yoğun bakım doluluğu %82ye ulaştı.',
    opts: [
      { id: 'vaccine_campaign', l: 'Ücretsiz Aşı & Sahra Hastanesi Seferberliği', d: 'Acil sağlık bütçesiyle tüm illerde tarama başlat.', pro: 'Can kaybı ve panik önlenir', con: 'Yüksek acil sağlık maliyeti', fx: { treasuryPctOfIncome: -0.58, stabilityDelta: 3, legitimacyDelta: 4 } },
      { id: 'quarantine_lockdown', l: 'Bölgesel Kapanma & Seyahat Kısıtı', d: 'Salgın illerinde ticareti 14 gün yavaşlat.', pro: 'Az maliyetle bulaş hızı düşer', con: 'Ekonomik yavaşlama ve esnaf tepkisi', fx: { treasuryPctOfIncome: -0.3, unrestDelta: 4, stabilityDelta: 1 } },
    ],
  },
  {
    id: 'ev_sh_medicine_shortage', cat: 'society_health', m: 'economy', rec: 0,
    t: 'Kritik İlaç & Tıbbi Malzeme Tedarik Sıkıntısı',
    b: 'İthal ilaç fiyatlarındaki artış nedeniyle eczanelerde antibiyotik ve insülin kuyrukları oluştu.',
    opts: [
      { id: 'import_subsidy', l: 'Devlet Sübvansiyonlu Acil İthalat', d: 'Aradaki kur farkını hazineden karşıla.', pro: 'Halk sağlığı ve huzur korunur', con: 'Hazine yükü', fx: { treasuryPctOfIncome: -0.45, unrestDelta: -4, legitimacyDelta: 3 } },
      { id: 'domestic_pharma', l: 'Yerli İlaç Üretim Lisansı Ver', d: 'Jenerik ilaç üretimi için patent muafiyeti aç.', pro: 'Uzun vadeli yerli kapasite ve Ar-Ge', con: 'Dış ticaret ortaklarıyla patent gerilimi', fx: { researchPointsDelta: 12, relationAlliesDelta: -4, treasuryPctOfIncome: -0.2 }, dm: 5, dfx: { treasuryPctOfIncome: 0.25 }, dn: 'Yerli jenerik ilaç tesisleri devreye girdi; ithalat faturası düştü.' },
    ],
  },
  {
    id: 'ev_sh_birthrate_decline', cat: 'society_health', m: 'interior', rec: 0,
    t: 'Nüfus Yaşlanması & Doğum Oranı Düşüşü',
    b: 'İstatistik kurumu çalışma çağındaki nüfusun önümüzdeki 15 yılda keskin biçimde daralacağı uyarısında bulundu.',
    opts: [
      { id: 'family_grant', l: 'Çocuk Yardımı & Ücretsiz Kreş Paketi', d: 'Genç ailelere nakit desteği ve ebeveyn izni tanı.', pro: 'Uzun vadeli insan gücü ve aile refahı', con: 'Sürekli bütçe maliyeti', fx: { treasuryPctOfIncome: -0.4, manpowerDelta: 3500, legitimacyDelta: 3 } },
      { id: 'skilled_visa', l: 'Nitelikli İşgücü Göçü Vizesi Aç', d: 'Genç mühendis ve teknisyenlere hızlı vatandaşlık sun.', pro: 'Ekonomi ve bilim hızlanır', con: 'Bazı seçmenlerde göç tepkisi', fx: { researchPointsDelta: 14, manpowerDelta: 2500, unrestDelta: 3 } },
    ],
  },
  {
    id: 'ev_sh_blood_bank', cat: 'society_health', m: 'interior', rec: 0,
    t: 'Ulusal Kan & Organ Bağışı Kampanyası',
    b: 'Afet hazırlıkları kapsamında acil stokların yenilenmesi için sağlık bakanlığı ulusal seferberlik önerdi.',
    opts: [
      { id: 'nationwide_drive', l: 'Ulusal Dayanışma Seferberliği Başlat', d: 'Belediyeler ve okullarla gönüllü bağış haftası düzenle.', pro: 'Toplumsal birlik ve kriz dayanımı', con: 'Küçük organizasyon maliyeti', fx: { treasuryPctOfIncome: -0.15, stabilityDelta: 3, legitimacyDelta: 2 } },
      { id: 'standard_budget', l: 'Mevcut Hastane Bütçesinden Karşıla', d: 'Ek kampanya yapmadan rutin alımla yetin.', pro: 'Tasarruf sağlanır', con: 'Stoklar düşük kalır', fx: { stabilityDelta: -1 } },
    ],
  },
  {
    id: 'ev_sh_food_inflation', cat: 'society_health', m: 'economy', rec: 0,
    t: 'Temel Gıda Fiyatlarında Sert Sıçrama',
    b: 'Ekmek, süt ve yağ fiyatları son çeyrekte %28 yükseldi; dar gelirli mahallelerde geçim sıkıntısı artıyor.',
    opts: [
      { id: 'state_markets', l: 'Belediye Halk Marketleri & Stok Satışı', d: 'Devlet tahıl stoklarından sübvansiyonlu satış yap.', pro: 'Huzursuzluk hızla düşer, halk rahatlar', con: 'Gıda stoğu ve bütçe azalır', fx: { foodDelta: -30, treasuryPctOfIncome: -0.35, unrestDelta: -5, inflationDelta: -0.9 } },
      { id: 'tariffs_zero', l: 'Gıda İthalat Vergisini Sıfırla', d: 'Piyasayı rahatlatmak için dış alımı aç.', pro: 'Fiyatlar hızla iner', con: 'Yerli çiftçi tepki gösterir', fx: { inflationDelta: -1.3, foodDelta: 25, unrestDelta: 2 } },
    ],
  },
  {
    id: 'ev_sh_mental_health', cat: 'society_health', m: 'interior', rec: 0, yr: 2005,
    t: 'Kentlerde İş Stresi & Ruh Sağlığı Raporu',
    b: 'Metropol çalışanlarında tükenmişlik sendromu iş verimliliğini düşürüyor; sendikalar haftalık saat indirimi öneriyor.',
    opts: [
      { id: 'work_life', l: '4.5 Gün Mesai Pilot Programı', d: 'Kamu ve teknolojide esnek çalışma pilotu başlat.', pro: 'Mutluluk ve verimlilik artışı', con: 'Kısa vadede sanayi çıktısı düşebilir', fx: { stabilityDelta: 3, unrestDelta: -3, treasuryPctOfIncome: -0.2 } },
      { id: 'clinic_network', l: 'Ücretsiz Psikolojik Destek Klinikleri', d: 'Çalışma saatini koruyup sağlık desteği sun.', pro: 'Ekonomi kesintisiz sürer', con: 'Sağlık bütçesi gideri', fx: { treasuryPctOfIncome: -0.25, stabilityDelta: 2 } },
    ],
  },
  {
    id: 'ev_sh_earthquake_retro', cat: 'society_health', m: 'interior', rec: 0,
    t: 'Riskli Okul ve Hastanelerin Güçlendirilmesi',
    b: 'Jeoloji enstitüsü büyük kentlerdeki eski kamu binalarının %30unun ağır depreme dayanıksız olduğunu açıkladı.',
    opts: [
      { id: 'retrofit_all', l: 'Kapsamlı Deprem Dönüşüm Programı', d: 'Tüm riskli hastane ve okulları 1 yılda güçlendir.', pro: 'Afet güvenliği ve halk sevgisi', con: 'Ciddi bütçe maliyeti', fx: { treasuryPctOfIncome: -0.65, legitimacyDelta: 5, stabilityDelta: 3 } },
      { id: 'priority_hospitals', l: 'Sadece Kritik Hastaneleri Güçlendir', d: 'Bütçeyi koruyarak ilk etapta acil servisleri yenile.', pro: 'Dengeli maliyet', con: 'Okullar konusunda eleştiri', fx: { treasuryPctOfIncome: -0.28, legitimacyDelta: 1, unrestDelta: 2 } },
    ],
  },

  // ── 5. EĞİTİM & BİLİM (7) ─────────────────────────────────────────────────
  {
    id: 'ev_ed_quantum_grant', cat: 'education_science', m: 'economy', rec: 0, yr: 2010,
    t: 'Kuantum & Yapay Zeka Ulusal Enstitüsü Teklifi',
    b: 'Üniversite rektörleri yeni nesil hesaplama ve yarı iletken araştırmaları için büyük bir fon talep ediyor.',
    opts: [
      { id: 'fund_center', l: 'Büyük Araştırma Fonunu Onayla', d: 'Dünya çapında laboratuvar ve burs programı kur.', pro: 'Yüksek Ar-Ge puanı ve uzun vadeli prestij', con: 'Hazine maliyeti yüksek', fx: { treasuryPctOfIncome: -0.6, researchPointsDelta: 42 }, dm: 6, dfx: { researchPointsDelta: 25, treasuryPctOfIncome: 0.3 }, dn: 'Ulusal Teknoloji Enstitüsü ilk patentlerini tescilledi!' },
      { id: 'private_partner', l: 'Özel Sektör Eş-Finansmanı İste', d: 'Bütçe payını sınırlı tutup şirketleri ortak et.', pro: 'Düşük bütçe yükü', con: 'Daha düşük Ar-Ge çıktısı', fx: { treasuryPctOfIncome: -0.25, researchPointsDelta: 20 } },
    ],
  },
  {
    id: 'ev_ed_curriculum_clash', cat: 'education_science', m: 'interior', rec: 0,
    t: 'Ulusal Müfredatta Bilim & Gelenek Tartışması',
    b: 'Eğitim bakanlığının yeni müfredat taslağı modern STEM dersleri ile tarih/değerler eğitimi arasında yoğun tartışma başlattı.',
    opts: [
      { id: 'stem_focus', l: 'STEM, Kodlama ve Yabancı Dil Ağırlığı', d: 'Mühendislik ve analitik bilimleri merkeze al.', pro: 'Araştırma kapasitesi hızla yükselir', con: 'Muhafazakar kesimlerde tepki', fx: { researchPointsDelta: 26, unrestDelta: 2 } },
      { id: 'balanced_synth', l: 'Dengeli Bilim & Kültürel Miras', d: 'Her iki kesimin hassasiyetini gözeten karma program.', pro: 'Toplumsal uzlaşma ve istikrar', con: 'Daha yavaş Ar-Ge ivmesi', fx: { researchPointsDelta: 12, stabilityDelta: 3, legitimacyDelta: 2 } },
    ],
  },
  {
    id: 'ev_ed_space_mission', cat: 'education_science', m: 'defense', rec: 0, yr: 1960,
    t: 'İlk Yerli Gözlem Uydusu Fırlatma Penceresi',
    b: 'Mühendisler yüksek çözünürlüklü keşif ve meteoroloji uydusunun fırlatma maliyetleri için son onayı bekliyor.',
    opts: [
      { id: 'launch_now', l: 'Fırlatma Bütçesini Onayla', d: 'Yerli uyduyu yörüngeye gönder.', pro: 'İstihbarat, prestij ve bilim sıçraması', con: 'Pahalı görev ve fırlatma riski', fx: { treasuryPctOfIncome: -0.7, researchPointsDelta: 24, intelDelta: 15 }, ch: 78, ffx: { legitimacyDelta: -3, stabilityDelta: -2 }, fs: 'Fırlatma roketi kalkıştan 90 saniye sonra arızalandı; uydu kaybedildi.' },
      { id: 'delay_test', l: '6 Ay Ek Yer Testi Yap', d: 'Riski düşürmek için fırlatmayı ertele.', pro: 'Hazine bu ay korunur', con: 'Bilim insanları ivme kaybeder', fx: { researchPointsDelta: 8, treasuryPctOfIncome: -0.15 } },
    ],
  },
  {
    id: 'ev_ed_vocational_reform', cat: 'education_science', m: 'economy', rec: 0,
    t: 'Meslek Liseleri & Çıraklık Reformu',
    b: 'Fabrikalar nitelikli teknisyen ve kaynakçı bulamıyor; organize sanayi bölgeleri eğitim işbirliği istiyor.',
    opts: [
      { id: 'dual_system', l: 'Sanayi-Okul İkili Eğitim Modeli', d: 'Öğrencilere fabrikalarda maaşlı staj garantisi ver.', pro: 'Sanayi üretimi ve istihdam artar', con: 'Başlangıç teşvik bütçesi', fx: { treasuryPctOfIncome: -0.35, researchPointsDelta: 14, stabilityDelta: 2 } },
      { id: 'keep_academic', l: 'Akademik Lise Ağırlığını Koru', d: 'Mevcut üniversite odaklı yapıyı sürdür.', pro: 'Bütçe gideri yok', con: 'Sanayide ara eleman açığı sürer', fx: { treasuryPctOfIncome: -0.05 } },
    ],
  },
  {
    id: 'ev_ed_classified_lab_leak', cat: 'education_science', m: 'intel', rec: 0,
    t: 'Savunma Laboratuvarında Veri Sızıntısı Şüphesi',
    b: 'Üniversiteyle ortak çalışan bir malzeme laboratuvarının sunucularından yabancı IP adreslerine dosya transferi tespit edildi.',
    opts: [
      { id: 'lockdown_audit', l: 'Tam Siber Karantina & Güvenlik İzni', d: 'Yabancı ortaklıkları askıya al ve ağı kapat.', pro: 'Teknoloji sızıntısı önlenir, istihbarat artar', con: 'Akademik yayınlar ve dış işbirliği yavaşlar', fx: { intelDelta: 12, researchPointsDelta: -10, relationAlliesDelta: -3 } },
      { id: 'honeypot_trap', l: 'Sahte Veri Yemiyle Casusu Yakala', d: 'İzlemeye devam edip karşı istihbarat operasyonu kur.', pro: 'Büyük karşı-istihbarat başarısı şansı', con: 'Başarısız olursa gerçek teknoloji sızabilir', fx: { intelDelta: 18, researchPointsDelta: 6 }, ch: 70, ffx: { researchPointsDelta: -22, intelDelta: -8 }, fs: 'Casuslar sahte yemi fark edip kritik prototip dosyalarını çalarak kaçtı!' },
    ],
  },
  {
    id: 'ev_ed_scholarship_return', cat: 'education_science', m: 'economy', rec: 0,
    t: 'Tersine Beyin Göçü Burs Programı',
    b: 'Yurt dışındaki seçkin laboratuvarlarda çalışan yüzlerce yerli bilim insanı uygun imkan sağlanırsa dönmeye hazır.',
    opts: [
      { id: 'return_grants', l: 'Cazip Dönüş Bursu & Laboratuvar Kur', d: 'Rekabetçi maaş ve araştırma ödenekleri sağla.', pro: 'Araştırma hızı ciddi artar', con: 'Yüksek bütçe gideri', fx: { treasuryPctOfIncome: -0.5, researchPointsDelta: 35, legitimacyDelta: 2 } },
      { id: 'remote_advisory', l: 'Uzaktan Danışmanlık Ağı Kur', d: 'Düşük bütçeyle dijital işbirliği platformu aç.', pro: 'Az maliyetle kısmi katkı', con: 'Sınırlı Ar-Ge etkisi', fx: { treasuryPctOfIncome: -0.12, researchPointsDelta: 12 } },
    ],
  },
  {
    id: 'ev_ed_museum_archive', cat: 'education_science', m: 'interior', rec: 0,
    t: 'Dijital Milli Arşiv & Kültür Envanteri',
    b: 'Tarihi belgelerin ve arkeolojik koleksiyonların dijitalleştirilerek dünyaya açılması için fon talep ediliyor.',
    opts: [
      { id: 'digitize_all', l: 'Milli Arşivi Dijitalleştir & Aç', d: 'Tarihsel prestij ve akademik erişim projesi başlat.', pro: 'Kültürel prestij ve eğitim katkısı', con: 'Küçük bütçe gideri', fx: { treasuryPctOfIncome: -0.2, researchPointsDelta: 10, legitimacyDelta: 3 } },
      { id: 'archive_restricted', l: 'Sadece Fiziksel Koruma İle Yetin', d: 'Devlet arşivlerini kapalı tut ve bütçeyi sakla.', pro: 'Devlet sırları gizli kalır', con: 'Bilimsel ve kültürel fayda kaçırılır', fx: { intelDelta: 4 } },
    ],
  },

  // ── 6. ORDU & GÜVENLİK (7) ────────────────────────────────────────────────
  {
    id: 'ev_ms_doctrine_shift', cat: 'military_security', m: 'defense', rec: 0,
    t: 'Genelkurmay Doktrin Tartışması: Nicelik vs Teknoloji',
    b: 'Kuvvet komutanları gelecek on yılın savunma yatırımlarının kitlesel piyadeye mi yoksa akıllı sistemlere mi odaklanacağını soruyor.',
    opts: [
      { id: 'tech_army', l: 'Yüksek Teknoloji & İnsansız Sistemler', d: 'Ar-Ge ve modern mühimmatı öncele.', pro: 'Ar-Ge hızlanır, askeri kalite yükselir', con: 'Pahalı ve daha az insan gücü', fx: { treasuryPctOfIncome: -0.45, researchPointsDelta: 24, intelDelta: 6 } },
      { id: 'mass_reserve', l: 'Kitlesel Seferberlik & Yedek Ordu', d: 'Kışla ve yedek askerlik havuzunu genişlet.', pro: 'Yüksek insan gücü havuzu', con: 'Modernizasyon yavaşlar', fx: { treasuryPctOfIncome: -0.3, manpowerDelta: 9000 } },
    ],
  },
  {
    id: 'ev_ms_border_smugglers', cat: 'military_security', m: 'defense', rec: 0,
    t: 'Dağlık Sınır Hattında Kaçakçılık & Sızma',
    b: 'Sınır birlikleri gece görüşlü kaçakçı ve silahlı grup kervanlarının sınırı geçtiğini raporladı.',
    opts: [
      { id: 'smart_fence', l: 'Elektronik Sınır Duvarı & Termal Kule', d: 'Sensör ve SİHA destekli gözetleme hattı kur.', pro: 'Güvenlik ve istihbarat kalıcı artar', con: 'Bütçe gideri', fx: { treasuryPctOfIncome: -0.42, intelDelta: 10, unrestDelta: -2 } },
      { id: 'night_raids', l: 'Komando Pusu & Sıcak Takip', d: 'Mevcut birliklerle aktif saha operasyonu yap.', pro: 'Hızlı caydırıcılık, az bütçe', con: 'Çatışma ve komşu gerginliği riski', fx: { relationNeighborsDelta: -4, oilDelta: -8, legitimacyDelta: 2 } },
    ],
  },
  {
    id: 'ev_ms_ammunition_audit', cat: 'military_security', m: 'defense', rec: 0, war: true,
    t: 'Cephe Hattında Mühimmat & Topçu İkmali Baskısı',
    b: 'Aktif savaş nedeniyle depoların topçu mermisi ve yedek parça stokları planlanandan hızlı eriyor.',
    opts: [
      { id: 'triple_shift', l: 'Fabrikalarda 3 Vardiya Savaş Üretimi', d: 'Sivil harcamadan kısıp mühimmat üretimini üçe katla.', pro: 'Ordu ikmali ve morale güçlenir', con: 'İşçi yorgunluğu ve bütçe yükü', fx: { treasuryPctOfIncome: -0.65, unrestDelta: 3, stabilityDelta: 2 } },
      { id: 'urgent_buy', l: 'Müttefikten Acil Stok Satın Al', d: 'Döviz karşılığı hızlı teslimat paketi getir.', pro: 'İç üretim yorulmaz, hızlı çözüm', con: 'Yüksek maliyet ve dış bağımlılık', fx: { treasuryPctOfIncome: -0.8, relationAlliesDelta: 3 } },
    ],
  },
  {
    id: 'ev_ms_naval_exercise', cat: 'military_security', m: 'defense', rec: 0,
    t: 'Tartışmalı Sularda Büyük Deniz Tatbikatı',
    b: 'Donanma komutanlığı caydırıcılık göstermek için uluslararası sulara yakın bölgede gerçek atışlı tatbikat öneriyor.',
    opts: [
      { id: 'hold_drill', l: 'Büyük Gösteri Tatbikatını İcra Et', d: 'Bayrak göster ve donanma hazırlığını test et.', pro: 'Meşruiyet ve askeri prestij artışı', con: 'Komşu gerilimi ve yakıt tüketimi', fx: { oilDelta: -18, legitimacyDelta: 4, relationNeighborsDelta: -5, treasuryPctOfIncome: -0.25 } },
      { id: 'quiet_patrol', l: 'Rutin Kıyı Devriyesiyle Yetin', d: 'Diplomatik gerilimi tırmandırma.', pro: 'Yakıt ve diplomasi korunur', con: 'Şahin kanat pasiflikle suçlar', fx: { relationNeighborsDelta: 3, legitimacyDelta: -2 } },
    ],
  },
  {
    id: 'ev_ms_officer_discontent', cat: 'military_security', m: 'defense', rec: 0,
    t: 'Genç Subaylar Arasında Terfi Tıkanıklığı',
    b: 'Akademi mezunu genç yüzbaşı ve binbaşılar üst kademedeki terfi bekleme sürelerinden dolayı rahatsızlık bildiriyor.',
    opts: [
      { id: 'merit_reform', l: 'Liyakat Temelli Hızlı Terfi Reformu', d: 'Yaşlı kadroları onurlu emeklilikle yenile.', pro: 'Ordu dinamizmi ve genç subay sadakati', con: 'Kıdemli paşalarda kırgınlık ve emekli ikramiyesi', fx: { treasuryPctOfIncome: -0.35, stabilityDelta: 3, legitimacyDelta: 2 } },
      { id: 'keep_seniority', l: 'Geleneksel Kıdem Sistemini Koru', d: 'Hiyerarşiyi bozma ve düzeni muhafaza et.', pro: 'Üst komuta sadakati korunur', con: 'Genç subaylarda motivasyon kaybı', fx: { unrestDelta: 2 } },
    ],
  },
  {
    id: 'ev_ms_civil_defense', cat: 'military_security', m: 'defense', rec: 0,
    t: 'Şehir Sığınakları & Sivil Savunma Tatbikatı',
    b: 'Bölgesel gerilimler artarken kentlerin hava saldırısı ve KBRN sığınaklarının güncellenmesi gündeme geldi.',
    opts: [
      { id: 'upgrade_shelters', l: 'Tüm Metropollerde Sığınak Modernizasyonu', d: 'Metro ve kamu sığınaklarını erzakla donat.', pro: 'Yüksek sivil dayanıklılık ve güven', con: 'Bütçe ve gıda rezervi kullanımı', fx: { treasuryPctOfIncome: -0.4, foodDelta: -20, stabilityDelta: 3 } },
      { id: 'info_brochures', l: 'Dijital Siren & Bilgilendirme Yeterli', d: 'Düşük maliyetli erken uyarı yazılımıyla geç.', pro: 'Tasarruf', con: 'Kriz anında hazırlıksızlık', fx: { treasuryPctOfIncome: -0.08, legitimacyDelta: -1 } },
    ],
  },
  {
    id: 'ev_ms_arms_expo', cat: 'military_security', m: 'defense', rec: 0,
    t: 'Uluslararası Savunma Sanayii Fuarı Ev Sahipliği',
    b: 'Yerli savunma firmalarınız ihracat anlaşmaları imzalamak için başkentte büyük bir savunma fuarı düzenlemek istiyor.',
    opts: [
      { id: 'host_expo', l: 'Fuarı Devlet Himayesinde Düzenle', d: 'Yabancı heyetleri davet et ve prototipleri sergile.', pro: 'Hazine ve ihracat prestiji', con: 'Organizasyon gideri ve gizlilik sızıntı riski', fx: { treasuryPctOfIncome: 0.45, relationAlliesDelta: 3, intelDelta: -3 } },
      { id: 'closed_showcase', l: 'Sadece Müttefiklere Kapalı Sunum Yap', d: 'Teknolojiyi koruyarak kısıtlı tanıtım yap.', pro: 'Askeri sırlar korunur', con: 'Daha az ticari gelir', fx: { treasuryPctOfIncome: 0.12, intelDelta: 3 } },
    ],
  },

  // ── 7. DIŞ POLİTİKA (7) ───────────────────────────────────────────────────
  {
    id: 'ev_fa_embassy_incident', cat: 'foreign_affairs', m: 'foreign', rec: 0,
    t: 'Başkentte Yabancı Büyükelçilik Önünde Protesto',
    b: 'Komşu bir ülkenin sınır politikasını protesto eden kalabalık büyükelçilik kapısına kadar yürüdü.',
    opts: [
      { id: 'protect_embassy', l: 'Diplomatik Dokunulmazlığı Sıkı Koru', d: 'Polis kordonuyla elçiliği koru ve itidal çağrısı yap.', pro: 'Dış ilişkiler ve hukuk itibarı korunur', con: 'İçeride milliyetçi tepki', fx: { relationAlliesDelta: 4, relationNeighborsDelta: 4, unrestDelta: 3 } },
      { id: 'condemn_foreign', l: 'Sert Diplomatik Nota Ver & Geri Çek', d: 'Protestocuları yatıştırıp karşı ülkeyi suçla.', pro: 'İç kamuoyu memnuniyeti', con: 'İkili ilişkiler sertleşir', fx: { legitimacyDelta: 3, relationNeighborsDelta: -7, unrestDelta: -2 } },
    ],
  },
  {
    id: 'ev_fa_grain_corridor', cat: 'foreign_affairs', m: 'foreign', rec: 0,
    t: 'Bölgesel Tahıl & Deniz Koridoru Arabuluculuğu',
    b: 'Çatışan iki deniz gücü arasında gıda gemilerinin güvenli geçişi için ülkenizin garantörlüğü istendi.',
    opts: [
      { id: 'lead_mediation', l: 'Arabuluculuğu Üstlen & Ortak Merkez Kur', d: 'Diplomatik ve deniz gözlem ekibi görevlendir.', pro: 'Küresel prestij, gıda arzı ve diplomasi', con: 'Lojistik masraf ve güvenlik sorumluluğu', fx: { treasuryPctOfIncome: -0.25, foodDelta: 35, relationAlliesDelta: 6, legitimacyDelta: 4 } },
      { id: 'stay_neutral', l: 'Tarafsız Kal & Risk Alma', d: 'Karışık deniz güvenliği sorumluluğundan uzak dur.', pro: 'Sıfır maliyet ve sıfır risk', con: 'Diplomatik fırsat kaçırılır', fx: { stabilityDelta: 1 } },
    ],
  },
  {
    id: 'ev_fa_visa_free', cat: 'foreign_affairs', m: 'foreign', rec: 0,
    t: 'Bölgesel Ekonomik Bloktan Vize Muafiyeti Teklifi',
    b: 'Önemli ticaret ortaklarınız karşılıklı vizesiz seyahat ve iş insanı kolaylığı anlaşması önerdi.',
    opts: [
      { id: 'sign_visa_free', l: 'Karşılıklı Vize Serbestisi İmzala', d: 'Turizm ve iş seyahatlerini serbest bırak.', pro: 'Ticaret, bütçe geliri ve dostluk artar', con: 'İstihbarat/sınır kontrol yükü artar', fx: { treasuryPctOfIncome: 0.4, relationAlliesDelta: 5, intelDelta: -4 } },
      { id: 'business_only', l: 'Sadece İş & Resmi Pasaporta Aç', d: 'Güvenlik taramasını sıkı tut.', pro: 'Güvenlik korunur', con: 'Sınırlı ekonomik kazanç', fx: { treasuryPctOfIncome: 0.15, relationAlliesDelta: 2 } },
    ],
  },
  {
    id: 'ev_fa_sanction_pressure', cat: 'foreign_affairs', m: 'foreign', rec: 0,
    t: 'Büyük Güçten Üçüncü Ülke Yaptırımına Katılma Baskısı',
    b: 'Stratejik bir ortak, yaptırım uyguladığı bir devletle ticaretinizi tamamen kesmenizi istedi.',
    opts: [
      { id: 'join_sanctions', l: 'Yaptırımlara Tam Uyum Sağla', d: 'Müttefik blokla paralel hareket et.', pro: 'Müttefik ilişkileri güçlenir', con: 'Ticaret ve enerji geliri kaybı', fx: { relationAlliesDelta: 7, relationNeighborsDelta: -5, treasuryPctOfIncome: -0.35 } },
      { id: 'balanced_trade', l: 'Egemen Ticaret Hakkını Savun', d: 'Yalnızca Konsey kararlarına uyacağını bildir.', pro: 'Ticaret gelirleri ve meşruiyet korunur', con: 'Büyük güçle diplomatik soğukluk', fx: { treasuryPctOfIncome: 0.25, legitimacyDelta: 3, relationAlliesDelta: -5 } },
    ],
  },
  {
    id: 'ev_fa_diaspora_vote', cat: 'foreign_affairs', m: 'foreign', rec: 0,
    t: 'Yurt Dışı Vatandaşlar Konsolosluk & Seçim Krizi',
    b: 'Ev sahibi bir yabancı devlet kendi topraklarında seçim mitingi yapılmasını güvenlik gerekçesiyle kısıtladı.',
    opts: [
      { id: 'quiet_diplomacy', l: 'Konsolosluklarda Sessiz Çözüm Ara', d: 'Gerginliği büyütmeden dijital ve elçilik içi çözüm bul.', pro: 'İlişkiler korunur, oy hakkı sürer', con: 'İç siyasette yumuşaklık eleştirisi', fx: { relationAlliesDelta: 3, legitimacyDelta: -1 } },
      { id: 'public_protest', l: 'Büyükelçiyi Dışişlerine Çağır', d: 'Kararı sert şekilde kına ve misilleme sinyali ver.', pro: 'İçeride güçlü lider imajı', con: 'Dış ilişkilerde uzun süreli buzlanma', fx: { legitimacyDelta: 3, relationAlliesDelta: -6 } },
    ],
  },
  {
    id: 'ev_fa_cultural_summit', cat: 'foreign_affairs', m: 'foreign', rec: 0, peace: true,
    t: 'Kıtalararası Kültür & Ticaret Zirvesi Daveti',
    b: 'Barış ortamında ülkenize büyük bir uluslararası zirveye ev sahipliği yapma teklifi ulaştı.',
    opts: [
      { id: 'grand_summit', l: 'Görkemli Zirveye Ev Sahipliği Yap', d: 'Liderleri başkentte ağırla ve yeni anlaşma kapıları aç.', pro: 'Diplomatik ağ ve turizm geliri', con: 'Zirve protokol maliyeti', fx: { treasuryPctOfIncome: -0.3, relationAlliesDelta: 5, relationNeighborsDelta: 5, legitimacyDelta: 4 } },
      { id: 'send_envoy', l: 'Başka Ülkede Düzenlenen Zirveye Katıl', d: 'Maliyet üstlenmeden temsilci gönder.', pro: 'Hazine harcanmaz', con: 'Prestij artışı sınırlı', fx: { relationAlliesDelta: 2 } },
    ],
  },
  {
    id: 'ev_fa_hostage_negotiation', cat: 'foreign_affairs', m: 'intel', rec: 0,
    t: 'Yurt Dışında Kaçırılan Mühendisler Krizi',
    b: 'Bölge dışı bir ülkede altyapı şantiyesinde çalışan vatandaşlarınız silahlı bir grup tarafından rehin alındı.',
    opts: [
      { id: 'intel_rescue', l: 'Gizli İstihbarat & Özel Kurtarma Operasyonu', d: 'Ev sahibi devletle ortak gizli operasyon düzenle.', pro: 'Başarılı olursa büyük ulusal zafer', con: 'Başarısızlık ağır siyasi bedel getirir', fx: { treasuryPctOfIncome: -0.35, intelDelta: 6 }, ch: 72, ffx: { legitimacyDelta: -7, stabilityDelta: -4 }, fs: 'Kurtarma operasyonu sırasında çatışma çıktı; rehinelerden ikisi kaybedildi.' },
      { id: 'ransom_backchannel', l: 'Gizli Diplomatik Fidye & Takas Kanalı', d: 'Arabulucular üzerinden sessizce serbest bırakılmalarını sağla.', pro: 'Yüksek hayatta kalma ihtimali', con: 'Yüksek gizli maliyet ve örgüte kaynak', fx: { treasuryPctOfIncome: -0.6, legitimacyDelta: 2 } },
    ],
  },

  // ── 8. ENERJİ & ALTYAPI (7) ───────────────────────────────────────────────
  {
    id: 'ev_en_blackout_summer', cat: 'energy_infra', m: 'economy', rec: 0,
    t: 'Sıcak Hava Dalgasında Ulusal Şebeke Aşırı Yükü',
    b: 'Sanayi ve klima tüketiminin rekor kırmasıyla elektrik şebekesinde bölgesel kesintiler baş gösterdi.',
    opts: [
      { id: 'emergency_gen', l: 'Acil LNG/Yakıt Alımı & Şebeke Desteği', d: 'Santralleri tam kapasite çalıştır.', pro: 'Kesintiler biter, sanayi aksamaz', con: 'Petrol stoğu ve bütçe harcaması', fx: { oilDelta: -22, treasuryPctOfIncome: -0.35, stabilityDelta: 2 } },
      { id: 'rolling_cuts', l: 'Planlı Sanayi & Gece Kesintisi Uygula', d: 'Tüketimi zorunlu olarak dengele.', pro: 'Yakıt korunur', con: 'Üretim ve halk memnuniyeti düşer', fx: { unrestDelta: 4, treasuryPctOfIncome: -0.15 } },
    ],
  },
  {
    id: 'ev_en_deepwater_gas', cat: 'energy_infra', m: 'economy', rec: 0,
    t: 'Kıta Sahanlığında Doğal Gaz Rezervi Keşfi İhtimali',
    b: 'Sismik gemiler açık denizde büyük bir hidrokarbon yapısı tespit etti; derin deniz sondajı yüksek maliyetli.',
    opts: [
      { id: 'drill_now', l: 'Derin Deniz Sondajını Başlat', d: 'Kendi sondaj filonuzla rezervi kanıtla.', pro: 'Başarılı olursa büyük enerji ve bütçe kazancı', con: 'Pahalı sondaj boş çıkabilir', fx: { treasuryPctOfIncome: -0.55 }, ch: 68, ffx: { legitimacyDelta: -2 }, fs: 'İlk kuyuda ticari düzeyde rezerv bulunamadı; arama başka bloka kaydırıldı.', dm: 3, dfx: { oilDelta: 48, treasuryPctOfIncome: 0.6 }, dn: 'Açık deniz sondajı verimli gaz damarına ulaştı; üretim başladı!' },
      { id: 'consortium', l: 'Yabancı Enerji Deviyle Riski Paylaş', d: 'Maliyeti ve geliri yarı yarıya bölüş.', pro: 'Düşük risk, güvenli gelir', con: 'Rezervin yarısı dış şirkete gider', fx: { treasuryPctOfIncome: -0.2, oilDelta: 22, relationAlliesDelta: 3 } },
    ],
  },
  {
    id: 'ev_en_pipeline_sabotage', cat: 'energy_infra', m: 'defense', rec: 0,
    t: 'Ana Petrol Boru Hattında Patlama & Sızıntı',
    b: 'Sınıra yakın ana boru hattında sabotaj şüphesi taşıyan bir patlama meydana geldi.',
    opts: [
      { id: 'rapid_repair', l: 'Acil Onarım & Askeri Koruma Koridoru', d: 'Hattı hızla onar ve güzergahı askerle koru.', pro: 'İhracat ve yakıt akışı hızla döner', con: 'Yüksek onarım maliyeti', fx: { treasuryPctOfIncome: -0.42, oilDelta: -10, intelDelta: 5 } },
      { id: 'reroute_tanker', l: 'Geçici Tanker & Demiryolu Sevkiyatı', d: 'Onarımı zamana yay, taşıma modunu değiştir.', pro: 'Düşük anlık maliyet', con: 'Daha düşük akış ve daha uzun kesinti', fx: { treasuryPctOfIncome: -0.2, oilDelta: -18 } },
    ],
  },
  {
    id: 'ev_en_port_congestion', cat: 'energy_infra', m: 'economy', rec: 0,
    t: 'Ana Ticaret Limanında Konteyner Yığılması',
    b: 'Artan dış ticaret hacmi nedeniyle ana limanda gemiler 12 gün açıkta bekliyor; ihracatçılar zarar yazıyor.',
    opts: [
      { id: 'automate_cranes', l: 'Vinç Otomasyonu & 7/24 Gümrük Vardiya', d: 'Liman dijitalleştirme paketi uygula.', pro: 'İhracat hızı ve gümrük geliri artar', con: 'Yatırım gideri ve sendika tepkisi', fx: { treasuryPctOfIncome: -0.4, unrestDelta: 2 }, dm: 4, dfx: { treasuryPctOfIncome: 0.55 }, dn: 'Otomatik konteyner terminali bekleme süresini 24 saate indirdi.' },
      { id: 'divert_ports', l: 'Yükü Küçük Kıyı Limanlarına Yönlendir', d: 'Karayolu bağlantılarıyla geçici dağıtım yap.', pro: 'Sendika barışı korunur', con: 'Taşıma maliyeti artar', fx: { treasuryPctOfIncome: -0.18, oilDelta: -6 } },
    ],
  },
  {
    id: 'ev_en_nuclear_debate', cat: 'energy_infra', m: 'economy', rec: 0, yr: 1960,
    t: 'İlk Nükleer Enerji Santrali Yer Seçimi',
    b: 'Enerji bakanlığı baz yük elektrik açığını kapatmak için kıyı kentlerinden birinde nükleer santral kurulmasını öneriyor.',
    opts: [
      { id: 'approve_nuclear', l: 'Uluslararası Güvenlik Standartlarıyla Onayla', d: 'Yüksek yatırım ile kalıcı enerji bağımsızlığı kur.', pro: 'Bilim ve uzun vadeli ucuz enerji', con: 'Çevre protestoları ve büyük bütçe', fx: { treasuryPctOfIncome: -0.75, researchPointsDelta: 22, unrestDelta: 4 }, dm: 8, dfx: { treasuryPctOfIncome: 0.5 }, dn: 'Yeni nükleer reaktör şebekeye elektrik vermeye başladı.' },
      { id: 'solar_wind_alt', l: 'Yenilenebilir Güneş & Rüzgar Yatırımı Seç', d: 'Dağıtık güneş tarlaları kur.', pro: 'Halk desteği ve çevre dostu büyüme', con: 'Baz yük gücü daha sınırlı', fx: { treasuryPctOfIncome: -0.42, legitimacyDelta: 3, researchPointsDelta: 12 } },
    ],
  },
  {
    id: 'ev_en_high_speed_rail', cat: 'energy_infra', m: 'economy', rec: 0, yr: 1975,
    t: 'Başkent–Liman Yüksek Hızlı Tren Hattı',
    b: 'İki ana ekonomik merkezi 2 saatte bağlayacak hızlı demiryolu koridoru için fizibilite raporu hazır.',
    opts: [
      { id: 'build_hsr', l: 'Ulusal Prestij Hattını İnşa Et', d: 'Devlet tahviliyle projeyi hemen başlat.', pro: 'Lojistik, birlik ve uzun vadeli gelir', con: 'Yüksek başlangıç maliyeti', fx: { treasuryPctOfIncome: -0.68, legitimacyDelta: 4 }, dm: 6, dfx: { treasuryPctOfIncome: 0.45, stabilityDelta: 3 }, dn: 'Yüksek hızlı tren hattı açıldı; şehirler arası ticaret canlandı!' },
      { id: 'upgrade_freight', l: 'Mevcut Yük Hattını Çift Raylı Yap', d: 'Yolcu yerine ucuz sanayi yüküne odaklan.', pro: 'Daha ucuz ve pratik lojistik', con: 'Daha az kamuoyu heyecanı', fx: { treasuryPctOfIncome: -0.32, stabilityDelta: 1 } },
    ],
  },
  {
    id: 'ev_en_rare_earth_deal', cat: 'energy_infra', m: 'foreign', rec: 0, yr: 2010,
    t: 'Lityum & Nadir Toprak Elementi İşleme Teklifi',
    b: 'Batarya üreticileri ham madenlerinizi doğrudan işlemek üzere yurt dışından ortak tesis teklif etti.',
    opts: [
      { id: 'require_refining', l: 'Ülke İçinde Rafineri Kurma Şartı Koy', d: 'Ham cevher ihracatı yerine yerli katma değer zorunlu tut.', pro: 'Bilim ve sanayi gelirleri kalıcı artar', con: 'Anlaşma daha yavaş ilerler', fx: { treasuryPctOfIncome: -0.25, researchPointsDelta: 20, relationAlliesDelta: -2 } },
      { id: 'fast_export', l: 'Hızlı İhracat İmtiyazı Ver', d: 'Yabancı ortakların hemen çıkarıp ihraç etmesine izin ver.', pro: 'Anında hızlı nakit girişi', con: 'Yerli sanayi fırsatı kaçar', fx: { treasuryPctOfIncome: 0.65, legitimacyDelta: -2 } },
    ],
  },

  // ── 9. DİN & KÜLTÜR (6) ───────────────────────────────────────────────────
  {
    id: 'ev_rc_heritage_site', cat: 'religion_culture', m: 'interior', rec: 0,
    t: 'Metro Kazısında Antik Kent Kalıntısı Bulundu',
    b: 'Büyük şehirdeki kritik ulaşım tüneli kazısında 2.500 yıllık eşsiz bir antik tapınak ortaya çıktı.',
    opts: [
      { id: 'preserve_museum', l: 'Hattı Kaydır & Yeraltı Müzesi Kur', d: 'Mirasımızı korumak için inşaatı revize et.', pro: 'Kültürel prestij, turizm ve meşruiyet', con: 'Ulaşım projesi gecikir ve maliyet artar', fx: { treasuryPctOfIncome: -0.38, legitimacyDelta: 4, relationAlliesDelta: 3 } },
      { id: 'relocate_fast', l: 'Eserleri Taşı & Tüneli Zamanında Bitir', d: 'Kurtarma kazısıyla hızlıca ilerle.', pro: 'Ekonomi ve ulaşım aksamaz', con: 'Kültür ve tarih çevrelerinden sert eleştiri', fx: { treasuryPctOfIncome: 0.15, legitimacyDelta: -3, unrestDelta: 2 } },
    ],
  },
  {
    id: 'ev_rc_clergy_tax', cat: 'religion_culture', m: 'economy', rec: 0,
    t: 'Dini Vakıf & Mülklerin Vergilendirilmesi',
    b: 'Maliye bakanlığı ticari faaliyet yürüten büyük vakıf işletmelerinin vergi muafiyetinin kaldırılmasını öneriyor.',
    opts: [
      { id: 'tax_commercial', l: 'Ticari Vakıf Gelirlerini Vergilendir', d: 'İbadethaneleri muaf tut, ticari işletmeleri vergile.', pro: 'Bütçe geliri ve mali adalet', con: 'Muhafazakar kesimlerde gerilim', fx: { treasuryPctOfIncome: 0.45, unrestDelta: 4, legitimacyDelta: -2 } },
      { id: 'keep_exempt', l: 'Mevcut Vakıf Muafiyetlerini Koru', d: 'Sosyal yardımlaşma ağlarını ürkütme.', pro: 'Toplumsal huzur ve muhafazakar destek', con: 'Vergi kaçağı eleştirisi', fx: { stabilityDelta: 2, unrestDelta: -2 } },
    ],
  },
  {
    id: 'ev_rc_film_festival', cat: 'religion_culture', m: 'interior', rec: 0,
    t: 'Ulusal Sinema & Edebiyat Akımına Destek',
    b: 'Genç yönetmen ve yazarlar dünya çapında ödüller almaya başladı; Kültür Bakanlığı ulusal fon talep ediyor.',
    opts: [
      { id: 'fund_arts', l: 'Kültür & Yumuşak Güç Fonunu Artır', d: 'Sinema, çeviri ve uluslararası festivalleri destekle.', pro: 'Dış imaj, meşruiyet ve kültür puanı', con: 'Küçük bütçe gideri', fx: { treasuryPctOfIncome: -0.22, relationAlliesDelta: 4, legitimacyDelta: 3 } },
      { id: 'market_only', l: 'Sanat Piyasası Kendi Ayakta Dursun', d: 'Devlet bütçesini sadece temel hizmetlere ayır.', pro: 'Tasarruf', con: 'Yumuşak güç potansiyeli azalır', fx: { treasuryPctOfIncome: 0.05 } },
    ],
  },
  {
    id: 'ev_rc_holiday_law', cat: 'religion_culture', m: 'interior', rec: 0,
    t: 'Azınlık Bayramlarının Resmi Tatil Tanınması',
    b: 'Ülkedeki farklı inanç ve kültür toplulukları kendi büyük bayramlarının resmi idari izin sayılmasını talep ediyor.',
    opts: [
      { id: 'recognize_inclusive', l: 'Kapsayıcı İdari İzin Hakkı Tanı', d: 'Toplumsal çoğulculuğu hukuken güvence altına al.', pro: 'Toplumsal barış ve meşruiyet yükselir', con: 'Milliyetçi kanatta eleştiri', fx: { unrestDelta: -4, legitimacyDelta: 4, relationAlliesDelta: 3 } },
      { id: 'keep_status_quo', l: 'Mevcut Resmi Tatil Takvimini Koru', d: 'İş günü kaybı olmaması için talebi reddet.', pro: 'Sanayi çalışma günleri korunur', con: 'Azınlık kırgınlığı artabilir', fx: { unrestDelta: 3, stabilityDelta: -1 } },
    ],
  },
  {
    id: 'ev_rc_language_academy', cat: 'religion_culture', m: 'interior', rec: 0,
    t: 'Dil Kurumu & Dijital Terimler Tartışması',
    b: 'Teknoloji ve ticaret dilindeki yabancı terimlerin yerlileştirilmesi için kamu kurumlarına zorunluluk önerildi.',
    opts: [
      { id: 'encourage_voluntary', l: 'Gönüllü Terim Rehberi & Eğitim', d: 'Teşvik et ama ticareti zorlama.', pro: 'Uyumlu kültürel gelişim', con: 'Yavaş etki', fx: { legitimacyDelta: 2, researchPointsDelta: 5 } },
      { id: 'strict_law', l: 'Resmi Tabela & Yayınlarda Zorunluluk', d: 'Tüm yabancı markalara Türkçe/yerel ad şartı koy.', pro: 'Kültürel özgüven artışı', con: 'Yabancı yatırımcı şikayeti', fx: { legitimacyDelta: 3, relationAlliesDelta: -3, treasuryPctOfIncome: -0.1 } },
    ],
  },
  {
    id: 'ev_rc_sports_olympics', cat: 'religion_culture', m: 'economy', rec: 1,
    t: 'Büyük Uluslararası Spor Turnuvası Adaylığı',
    b: 'Spor federasyonu stadyumlar ve ulaşım yatırımlarıyla dev bir uluslararası turnuvaya ev sahipliği yapmayı önerdi.',
    opts: [
      { id: 'bid_host', l: 'Adaylığı Onayla & Stadyumları Kur', d: 'Uluslararası marka ve turizm yatırımı yap.', pro: 'Büyük ulusal coşku ve dış prestij', con: 'Çok yüksek altyapı harcaması', fx: { treasuryPctOfIncome: -0.65, legitimacyDelta: 5, stabilityDelta: 3, relationAlliesDelta: 4 } },
      { id: 'grassroots', l: 'Okul Sporları & Mahalle Tesislerine Yatır', d: 'Gösterişli turnuva yerine genç sağlığına odaklan.', pro: 'Ucuz, sağlıklı ve kalıcı fayda', con: 'Küresel şov prestiji yok', fx: { treasuryPctOfIncome: -0.22, stabilityDelta: 2, manpowerDelta: 2000 } },
    ],
  },

  // ── 10. MEDYA & ADALET (6) ────────────────────────────────────────────────
  {
    id: 'ev_mj_social_disinfo', cat: 'media_justice', m: 'intel', rec: 0, yr: 2012,
    t: 'Seçim Öncesi Sosyal Medya Bot & Dezenformasyon Ağı',
    b: 'Siber ekipler finans piyasaları ve kamu düzeni hakkında sahte haber yayan koordineli binlerce bot hesap saptadı.',
    opts: [
      { id: 'takedown_transparent', l: 'Bot Ağlarını Kapat & Bağımsız Rapor Yayınla', d: 'Gerçek kullanıcılara dokunmadan botları temizle.', pro: 'İstikrar ve şeffaflık güçlenir', con: 'Teknik müdahale maliyeti', fx: { treasuryPctOfIncome: -0.18, stabilityDelta: 3, intelDelta: 8 } },
      { id: 'throttle_all', l: 'Platformları Yavaşlat & Geniş Yasak Getir', d: 'Kriz süresince sosyal ağ erişimini kısıtla.', pro: 'Söylenti anında kesilir', con: 'Genç seçmende sert tepki ve sansür algısı', fx: { mediaControlDelta: 8, unrestDelta: 6, legitimacyDelta: -5, relationAlliesDelta: -4 } },
    ],
  },
  {
    id: 'ev_mj_supreme_court', cat: 'media_justice', m: 'interior', rec: 0,
    t: 'Anayasa Mahkemesi ile Hükümet Arasında Yetki Uyuşmazlığı',
    b: 'Yüksek Mahkeme, acil ekonomi kararnamesinin bir maddesini mülkiyet hakkına aykırı bularak iptal etti.',
    opts: [
      { id: 'respect_ruling', l: 'Yargı Kararına Uy & Yasayı Meclisten Geçir', d: 'Hukuk devletini onayla ve yasayı düzenle.', pro: 'Kredi notu, meşruiyet ve yatırım güveni artar', con: 'Karar süreci 1 ay uzar', fx: { legitimacyDelta: 6, relationAlliesDelta: 4, stabilityDelta: 2 } },
      { id: 'override_decree', l: 'Kararnameyi Israrla Yeniden Yayınla', d: 'Yüksek yargıyı bypass etmeye çalış.', pro: 'Anlık karar uygulanır', con: 'Yatırımcı kaçar, anayasal kriz çıkar', fx: { legitimacyDelta: -7, unrestDelta: 6, inflationDelta: 1.5, relationAlliesDelta: -5 } },
    ],
  },
  {
    id: 'ev_mj_investigative_press', cat: 'media_justice', m: 'interior', rec: 0,
    t: 'Araştırmacı Gazeteciler Büyük Çevre İhmali Dosyası Açtı',
    b: 'Bağımsız bir gazete büyük bir sanayi tesisinin nehre zehirli atık boşalttığını belgelerle yayınladı.',
    opts: [
      { id: 'shut_polluter', l: 'Tesisi Mühürle & Gazetecileri Koru', d: 'Çevre cezasını kes ve arıtma zorunlu tut.', pro: 'Yüksek halk meşruiyeti ve çevre koruması', con: 'Sanayi üretiminden kısa vadeli kesinti', fx: { legitimacyDelta: 5, stabilityDelta: 2, treasuryPctOfIncome: -0.25 } },
      { id: 'quiet_settlement', l: 'Gizli Para Cezasıyla Dosyayı Kapat', d: 'Fabrikayı kapatma, basında konuyu küçült.', pro: 'Üretim ve vergi durmaz', con: 'Skandal sızarsa ağır meşruiyet kaybı', fx: { treasuryPctOfIncome: 0.2, legitimacyDelta: -4, unrestDelta: 3 } },
    ],
  },
  {
    id: 'ev_mj_judicial_backlog', cat: 'media_justice', m: 'interior', rec: 0,
    t: 'Ticaret Mahkemelerinde Biriken Dosya Yığılması',
    b: 'Dava sürelerinin 3 yılı aşması nedeniyle yerli ve yabancı şirketler yatırım sözleşmelerinde tereddüt yaşıyor.',
    opts: [
      { id: 'e_justice', l: 'Dijital Adalet & Uzman Ticaret Daireleri', d: 'Yeni hakim kadrosu ve dijital duruşma kur.', pro: 'Ekonomi ve hukuk güveni yükselir', con: 'Adalet bütçesi gideri', fx: { treasuryPctOfIncome: -0.3, legitimacyDelta: 4, stabilityDelta: 2 }, dm: 4, dfx: { treasuryPctOfIncome: 0.3 }, dn: 'Hızlanan ticaret mahkemeleri yabancı yatırımı çekti.' },
      { id: 'mediation_only', l: 'Zorunlu Arabuluculuk Getir', d: 'Ek hakim almadan ön uzlaşmayı zorunlu yap.', pro: 'Sıfır ek maliyet', con: 'Kısmi çözüm', fx: { stabilityDelta: 1 } },
    ],
  },
  {
    id: 'ev_mj_whistleblower_law', cat: 'media_justice', m: 'interior', rec: 0,
    t: 'Kamu İhbarcısı (Whistleblower) Koruma Yasası',
    b: 'Bürokrasideki israf ve rüşveti bildiren memurları koruyacak yasa tasarısı meclis gündemine geldi.',
    opts: [
      { id: 'pass_shield', l: 'Güçlü Koruma Yasasını Onayla', d: 'İhbarcılara anonimlik ve iş güvencesi sağla.', pro: 'İsraf azalır, meşruiyet artar', con: 'Bürokraside kısa süreli tedirginlik', fx: { legitimacyDelta: 5, treasuryPctOfIncome: 0.25, mediaControlDelta: -3 } },
      { id: 'restrict_secret', l: 'Devlet Sırrı Çerçevesinde Sınırla', d: 'Kurum dışı bildirimleri sıkı izne bağla.', pro: 'Kurumsal disiplin ve gizlilik', con: 'Yolsuzluklar daha zor ortaya çıkar', fx: { intelDelta: 5, legitimacyDelta: -2 } },
    ],
  },
  {
    id: 'ev_mj_prison_reform', cat: 'media_justice', m: 'interior', rec: 0,
    t: 'Cezaevlerinde Aşırı Doluluk Krizi',
    b: 'Adli tutuklu sayısının kapasiteyi %135 aşması güvenlik ve insan hakları sorunlarına yol açıyor.',
    opts: [
      { id: 'probation_rehab', l: 'Denetimli Serbestlik & Meslek Atölyeleri', d: 'Hafif suçlarda toplumsal hizmet ve rehabilitasyon uygula.', pro: 'Bütçe yükü azalır, müttefik ilişkileri iyi kalır', con: 'Muhafazakar kesimde güvenlik endişesi', fx: { treasuryPctOfIncome: 0.1, relationAlliesDelta: 3, unrestDelta: 2 } },
      { id: 'build_prisons', l: 'Yeni Yüksek Güvenlikli Cezaevleri Kur', d: 'Kapasiteyi bütçeden yeni tesislerle artır.', pro: 'Sert suçla mücadele algısı', con: 'Yüksek inşaat maliyeti', fx: { treasuryPctOfIncome: -0.45, stabilityDelta: 2 } },
    ],
  },

  // ── 11. DOĞA & ÇEVRE (6) ──────────────────────────────────────────────────
  {
    id: 'ev_ne_river_pollution', cat: 'nature_environment', m: 'interior', rec: 0,
    t: 'Büyük Tarım Havzasında Kuraklık & Yeraltı Suyu Alarmı',
    b: 'Vahşi sulama nedeniyle su kaynakları kritik eşiğin altına indi; çiftçiler ile ekoloji uzmanları karşı karşıya.',
    opts: [
      { id: 'drip_irrigation', l: 'Basınçlı Damla Sulama Devlet Desteği', d: 'Modern sulama borularını %70 sübvanse et.', pro: 'Uzun vadeli gıda ve su güvencesi', con: 'Hazine harcaması', fx: { treasuryPctOfIncome: -0.42, foodDelta: 30, stabilityDelta: 2 } },
      { id: 'quota_wells', l: 'Kaçak Kuyuları Mühürle & Kota Koy', d: 'Su kullanımına katı devlet kotası getir.', pro: 'Hızlı su tasarrufu', con: 'Çiftçi protestoları ve hasat düşüşü', fx: { unrestDelta: 5, foodDelta: -18 } },
    ],
  },
  {
    id: 'ev_ne_forest_reforest', cat: 'nature_environment', m: 'interior', rec: 0,
    t: 'Ulusal Ağaçlandırma & Yangın Filosu Yatırımı',
    b: 'Yaz sıcakları öncesi orman bakanlığı amfibik yangın söndürme uçakları ve 10 milyon fidan dikimi için bütçe istedi.',
    opts: [
      { id: 'buy_planes', l: 'Yangın Uçakları Al & Ağaçlandır', d: 'Orman varlığını ve kırsal köyleri güvenceye al.', pro: 'Halk desteği ve afet direnci', con: 'Hazine maliyeti', fx: { treasuryPctOfIncome: -0.38, legitimacyDelta: 4, stabilityDelta: 2 } },
      { id: 'ground_crews', l: 'Sadece Yer Ekipleriyle Yetin', d: 'Hava filosunu ertele, yerel itfaiyeyi kullan.', pro: 'Tasarruf', con: 'Orman yangını hasar riski sürer', fx: { treasuryPctOfIncome: -0.1, legitimacyDelta: -1 } },
    ],
  },
  {
    id: 'ev_ne_carbon_border', cat: 'nature_environment', m: 'economy', rec: 0, yr: 2018,
    t: 'İhracat Pazarı Yeşil Karbon Sınır Vergisi',
    b: 'En büyük ticaret ortağınız yüksek karbonlu çelik ve çimento ihracatına sınırda ek çevre vergisi getireceğini bildirdi.',
    opts: [
      { id: 'green_transition', l: 'Yeşil Sanayi Dönüşüm Kredisi Aç', d: 'Fabrikalara temiz enerji ve filtre desteği ver.', pro: 'İhracat rekabeti ve Ar-Ge artar', con: 'Başlangıç bütçe maliyeti', fx: { treasuryPctOfIncome: -0.48, researchPointsDelta: 16, relationAlliesDelta: 4 } },
      { id: 'pivot_markets', l: 'Alternatif Asya/Afrika Pazarlarına Yönel', d: 'Mevcut ucuz üretimi koruyup başka müşteriler bul.', pro: 'Kısa vadede sanayi maliyeti artmaz', con: 'Kâr marjları düşer', fx: { relationAlliesDelta: -3, treasuryPctOfIncome: -0.15 } },
    ],
  },
  {
    id: 'ev_ne_coastal_erosion', cat: 'nature_environment', m: 'economy', rec: 0,
    t: 'Kıyı Şeridinde Taşkın & Deniz Yükselmesi Riski',
    b: 'Alçak kıyı şehirlerinde sonbahar fırtınaları liman yollarını ve tarım alanlarını su altında bırakmaya başladı.',
    opts: [
      { id: 'sea_walls', l: 'Kıyı Mendirek & Dalgakıran Hattı Kur', d: 'Liman kentlerini deniz duvarlarıyla koru.', pro: 'Altyapı ve halk güvenliği sağlanır', con: 'Yüksek mühendislik maliyeti', fx: { treasuryPctOfIncome: -0.45, stabilityDelta: 3 } },
      { id: 'zoning_retreat', l: 'Kıyı Yapılaşmasını Geri Çek', d: 'Yeni inşaatları yüksek kotlara taşı.', pro: 'Az maliyet', con: 'Mevcut kıyı esnafında huzursuzluk', fx: { unrestDelta: 3 } },
    ],
  },
  {
    id: 'ev_ne_plastic_recycling', cat: 'nature_environment', m: 'interior', rec: 0, yr: 2000,
    t: 'Şehir Atıkları & Sıfır Atık Geri Dönüşüm Yasası',
    b: 'Büyük metropollerin çöp depolama alanları doldu; plastik ambalaj vergisi ve depozito sistemi öneriliyor.',
    opts: [
      { id: 'deposit_system', l: 'Zorunlu Depozito & Geri Dönüşüm Tesisleri', d: 'Ambalaj döngüsel ekonomisini kur.', pro: 'Çevre kalitesi, uzun vadeli hammadde tasarrufu', con: 'Ambalaj şirketlerinin tepkisi ve küçük maliyet', fx: { treasuryPctOfIncome: -0.22, legitimacyDelta: 3, researchPointsDelta: 8 } },
      { id: 'landfill_expand', l: 'Yeni Depolama & Yakma Sahası Aç', d: 'Şirketlere ek yük bindirmeden sahayı büyüt.', pro: 'Hızlı ve düşük sanayi tepkisi', con: 'Kirlilik eleştirisi', fx: { treasuryPctOfIncome: -0.15, unrestDelta: 2 } },
    ],
  },
  {
    id: 'ev_ne_mining_protest', cat: 'nature_environment', m: 'interior', rec: 0,
    t: 'Altın Madeni İçin Orman Kesimi İtirazı',
    b: 'Zengin bir altın damarı üzerinde çalışacak maden şirketi için yüzlerce dönüm ormanın açılması gerekiyor; köylüler yolu kapattı.',
    opts: [
      { id: 'closed_strict', l: 'Sıkı Çevre Şartı & Sınırlı Galeri Kazısı', d: 'Açık ocak yerine doğayı koruyan kapalı galeri zorunlu tut.', pro: 'Altın çıkarılır, köy barışı korunur', con: 'Maden kârlılığı biraz düşer', fx: { treasuryPctOfIncome: -0.2, legitimacyDelta: 3, unrestDelta: -3 } },
      { id: 'full_open_pit', l: 'Tam Kapasite Açık İşletme İzni Ver', d: 'Hazine gelirini maksimize etmek için hızlı izin ver.', pro: 'Yüksek bütçe ve altın getirisi', con: 'Yerel isyan ve çevre tepkisi', fx: { treasuryPctOfIncome: 0.5, unrestDelta: 6, legitimacyDelta: -4 } },
    ],
  },

  // ── 12. İSTİHBARAT (6) ────────────────────────────────────────────────────
  {
    id: 'ev_in_double_agent', cat: 'intelligence', m: 'intel', rec: 0,
    t: 'Rakip Başkentte Çift Taraflı Ajan İhbarı',
    b: 'Rakip istihbarat teşkilatında görevli kıdemli bir şifreci büyük bir para ve iltica karşılığında ağ listesini satmayı öneriyor.',
    opts: [
      { id: 'recruit_asset', l: 'Parayı Öde & Ajanı Devşir', d: 'Gizli ödenekten fon aktar ve dosyayı al.', pro: 'Yüksek istihbarat puanı ve operasyon avantajı', con: 'Tuzak olabilir; bütçe gideri', fx: { treasuryPctOfIncome: -0.4, intelDelta: 24 }, ch: 74, ffx: { intelDelta: -10, legitimacyDelta: -3 }, fs: 'Çift taraflı ajan sahte bilgi vermiş; sahadaki bir hücreniz deşifre oldu!' },
      { id: 'verify_cautious', l: 'Önce Küçük Bilgi Testi İste', d: 'Büyük ödeme öncesi doğrulama yap.', pro: 'Güvenli ve risksiz bilgi akışı', con: 'Rakip yakalarsa fırsat kaçar', fx: { treasuryPctOfIncome: -0.15, intelDelta: 10 } },
    ],
  },
  {
    id: 'ev_in_cyber_grid', cat: 'intelligence', m: 'intel', rec: 0, yr: 2005,
    t: 'Bankacılık & Elektrik Ağına Fidye Yazılımı Saldırısı',
    b: 'Kimliği gizli bir APT hacker grubu kritik kamu sunucularını kilitlemekle tehdit ediyor.',
    opts: [
      { id: 'cyber_counter', l: 'Siber Komutanlıkla Karşı Saldırı & Yama', d: 'Fidye ödeme; ağı izole edip kaynağı vur.', pro: 'Caydırıcılık ve siber güç artışı', con: 'Kısa süreli kesinti maliyeti', fx: { treasuryPctOfIncome: -0.35, intelDelta: 16, researchPointsDelta: 10 } },
      { id: 'silent_recover', l: 'Sessizce Yedeklerden Geri Dön', d: 'Panik yaratmamak için olayı kamuoyundan gizle.', pro: 'Borsa paniğe kapılmaz', con: 'Saldırgan tekrar deneyebilir', fx: { treasuryPctOfIncome: -0.2, stabilityDelta: 1 } },
    ],
  },
  {
    id: 'ev_in_intercepted_cable', cat: 'intelligence', m: 'intel', rec: 0,
    t: 'Çözülen Diplomatik Şifreli Telgraf',
    b: 'Kripto analiz ekibi komşu bir devletin sizin sınır bölgeleriniz hakkında gizli bir değerlendirmesini ele geçirdi.',
    opts: [
      { id: 'exploit_quiet', l: 'Bilgiyi Gizli Tut & Karşı Hamle Hazırla', d: 'Kaynağı deşifre etmeden askeri/diplomatik önlem al.', pro: 'Uzun vadeli stratejik üstünlük', con: 'Halka açık siyasi puan getirmez', fx: { intelDelta: 14, stabilityDelta: 2 } },
      { id: 'leak_media', l: 'Belgeleri Uluslararası Basına Sızdır', d: 'Komşu ülkeyi Dünya Konseyi önünde utandır.', pro: 'İç meşruiyet ve diplomatik baskı', con: 'Şifre kaynağınız yanar ve komşu ilişkisi kopar', fx: { legitimacyDelta: 4, relationNeighborsDelta: -8, intelDelta: -6 } },
    ],
  },
  {
    id: 'ev_in_oligarch_network', cat: 'intelligence', m: 'intel', rec: 0,
    t: 'Yabancı Finansmanlı Paravan Şirket Ağı Tespit Edildi',
    b: 'Stratejik liman ve medya hisselerini toplayan paravan fonların arkasında rakip bir devlet istihbaratı izine rastlandı.',
    opts: [
      { id: 'freeze_assets', l: 'Varlıkları Dondur & Kayyum Ata', d: 'Ulusal güvenlik yasasıyla şirketleri devral.', pro: 'Egemenlik ve iç güvenlik sağlanır', con: 'Dış sermayede tedirginlik ve ilişkilerde gerilim', fx: { intelDelta: 12, stabilityDelta: 3, relationAlliesDelta: -3 } },
      { id: 'monitor_network', l: 'Gizlice İzle & Para Akışını Çöz', d: 'Müdahale etmeden tüm yerli ortakları tespit et.', pro: 'Büyük istihbarat haritası çıkar', con: 'Kısa vadede medya etkileri sürer', fx: { intelDelta: 20, unrestDelta: 2 } },
    ],
  },
  {
    id: 'ev_in_spy_exchange', cat: 'intelligence', m: 'foreign', rec: 0,
    t: 'Sınır Köprüsünde Gizli Ajan Takası Teklifi',
    b: 'Üçüncü bir ülke aracılığıyla rakip devletin elindeki kıdemli istihbarat subayınız için takas masası kuruldu.',
    opts: [
      { id: 'accept_swap', l: 'Sessiz Takası Onayla', d: 'Kendi subayını kurtar, yakaladığın rakip casusu ver.', pro: 'Teşkilat morali ve insan kaynağı korunur', con: 'Eleştirel medya zayıflık diyebilir', fx: { intelDelta: 8, stabilityDelta: 2, legitimacyDelta: 1 } },
      { id: 'refuse_interrogate', l: 'Reddet & Elindeki Casusu Konuştur', d: 'Takası kabul etmeyip stratejik bilgi almaya çalış.', pro: 'Ek istihbarat bilgisi ihtimali', con: 'Kendi subayınız tehlikeye düşer', fx: { intelDelta: 12, legitimacyDelta: -3, unrestDelta: 2 } },
    ],
  },
  {
    id: 'ev_in_satellite_blind', cat: 'intelligence', m: 'intel', rec: 0, yr: 1985,
    t: 'Stratejik Tesisler İçin Sahte Kamuflaj & Aldatma Projesi',
    b: 'Askeri istihbarat, düşman uydu ve keşif uçaklarını yanıltmak için sahte maket bataryalar ve sahte radyo trafiği öneriyor.',
    opts: [
      { id: 'decoy_program', l: 'Aldatma & Kamuflaj Birimini Kur', d: 'Kritik üslerin etrafına sahte hedefler yerleştir.', pro: 'Karşı-istihbarat güçlenir', con: 'Düşük bakım maliyeti', fx: { treasuryPctOfIncome: -0.22, intelDelta: 15, stabilityDelta: 1 } },
      { id: 'real_bunkers', l: 'Parayı Gerçek Beton Sığınaklara Harca', d: 'Aldatma yerine fiziksel koruma inşa et.', pro: 'Fiziksel dayanım', con: 'Daha pahalı', fx: { treasuryPctOfIncome: -0.35, stabilityDelta: 2 } },
    ],
  },
];

export const DECISION_EVENTS_CATALOG: DecisionEventDef[] = COMPACT_SEEDS.map((s) => ({
  id: s.id,
  category: s.cat,
  titleTR: s.t,
  titleEN: s.t,
  bodyTR: s.b,
  bodyEN: s.b,
  ministerRole: s.m,
  recommendedOptionIdx: s.rec ?? 0,
  minScenarioYear: s.yr,
  requiresWar: s.war,
  requiresAtPeace: s.peace,
  options: s.opts.map((o) => ({
    id: o.id,
    labelTR: o.l,
    labelEN: o.l,
    descTR: o.d,
    descEN: o.d,
    minRegime: o.reg,
    proSummaryTR: o.pro,
    conSummaryTR: o.con,
    effects: o.fx,
    successChancePct: o.ch,
    failEffects: o.ffx,
    failSummaryTR: o.fs,
    delayedMonths: o.dm,
    delayedEffects: o.dfx,
    delayedNewsTR: o.dn,
    chainEventId: o.chain,
  })),
}));
