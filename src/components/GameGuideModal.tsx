import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Building2,
  Coins,
  Crown,
  Factory,
  FlaskConical,
  Globe,
  Search,
  Shield,
  Swords,
  X,
} from 'lucide-react';
import { Language } from '../types/game';

interface GuideSection {
  id: string;
  titleTR: string;
  titleEN: string;
  icon: React.ReactNode;
  items: Array<{
    headingTR: string;
    headingEN: string;
    bodyTR: string;
    bodyEN: string;
  }>;
}

const GUIDE_SECTIONS: GuideSection[] = [
  {
    id: 'basics',
    titleTR: 'Başlangıç & Harita',
    titleEN: 'Getting Started & Map',
    icon: <Globe className="w-4 h-4 text-sky-400" />,
    items: [
      {
        headingTR: '2B Düz Harita ve 3B Küre Dünya',
        headingEN: '2D Flat Map & 3D Globe World',
        bodyTR: 'Yeni Oyun Kur ekranında veya oyun içi üst çubuktan 2B Düz Harita ile 3B Küre Dünya arasında geçiş yapabilirsin. Fare tekerleğiyle yakınlaş, sürükleyerek dünyayı gez ve bir ile tıklayarak ayrıntılı il bilgilerini aç.',
        bodyEN: 'Switch between the 2D Flat Map and 3D Globe World from New Game setup or the in-game toolbar. Scroll to zoom, drag to pan, and click any province to open its detailed info card.',
      },
      {
        headingTR: 'Zaman Kontrolü ve Kayıt',
        headingEN: 'Time Speed & Saving',
        bodyTR: 'Sağ üstteki oynat/duraklat ve hız butonlarıyla günleri ilerletebilirsin. Savaş veya önemli olaylarda oyunu durdurup birliklerine emir vermek ve karar almak en verimli yöntemdir.',
        bodyEN: 'Advance or pause days using the speed controls in the top right. Pausing during wars or major crises helps you position armies and evaluate choices carefully.',
      },
    ],
  },
  {
    id: 'military',
    titleTR: 'Asker Basma & Ordu',
    titleEN: 'Recruiting & Military',
    icon: <Swords className="w-4 h-4 text-rose-400" />,
    items: [
      {
        headingTR: 'Kara Birlikleri Nasıl Basılır?',
        headingEN: 'How to Recruit Land Units',
        bodyTR: 'Bir ili seçip sol paneldeki "Ordu, İstihbarat & Cephe" sekmesini aç. Kışla ve silah fabrikası olan illerde birlik maliyeti %25\'e kadar düşer. Milis, Piyade, Makineli Timi, Mekanize, Topçu ve Tank birlikleri kontrol ettiğin illerde kurulur.',
        bodyEN: 'Select an owned province and open the Military tab. Barracks and Arms Factories reduce recruitment cost by up to 25%. Militia, Infantry, MG Teams, Mechanized, Artillery, and Armor can be raised in owned provinces.',
      },
      {
        headingTR: 'Hava ve Deniz Birlikleri',
        headingEN: 'Air & Naval Units',
        bodyTR: 'Hava kuvveti (savaş uçağı, SİHA, bombardıman) basmak için ilde "Hava Üssü", donanma (fırkateyn, denizaltı, taşıma gemisi) basmak için "Askeri Liman & Tersane" bulunmalıdır.',
        bodyEN: 'Air wings (fighters, UCAVs, bombers) require an Airbase (or capital for light wings). Naval fleets (frigates, submarines, transports) require a Naval Shipyard on a coast, strait, or large lake.',
      },
      {
        headingTR: 'İkmal, Moral ve Komutanlar',
        headingEN: 'Supply, Morale & Generals',
        bodyTR: 'Birliklerin savaştan önce ikmal hattına bağlı olmalı ve morali yüksek tutulmalıdır. Askeri akademili/deneyimli generalleri ordulara atamak muharebe gücünü ciddi biçimde artırır.',
        bodyEN: 'Keep armies linked to supply lines with strong morale. Assigning skilled generals directly improves combat efficiency and breakthrough odds.',
      },
    ],
  },
  {
    id: 'industry',
    titleTR: 'Envanter & Üretim',
    titleEN: 'Inventory & Production',
    icon: <Factory className="w-4 h-4 text-amber-400" />,
    items: [
      {
        headingTR: 'Hammadde ve Sanayi Zinciri',
        headingEN: 'Raw Materials & Industry Chain',
        bodyTR: 'Envanterindeki çelik, yakıt, mühimmat, elektronik ve hafif/ağır silah stokları fabrikalarda üretilir. "Şehir İnşaat & Dönüşüm" sekmesindeki Sanayi & Envanter bölümünden silah fabrikası, ağır sanayi, rafineri ve tersane kurarak üretimi büyüt.',
        bodyEN: 'Steel, fuel, ammo, electronics, and weaponry are produced by your industrial facilities. Build Arms Factories, Heavy Industry, Refineries, and Shipyards under the state Construction tab to expand output.',
      },
      {
        headingTR: 'Dış Ticaret & Stok Yönetimi',
        headingEN: 'Trade Center & Stock Management',
        bodyTR: 'Eksik kalan hammadde veya enerji kaynaklarını Ticaret Merkezi üzerinden ithal edebilir, üretim fazlası malları ihraç ederek hazineye ek döviz kazandırabilirsin.',
        bodyEN: 'Import scarce raw materials or energy via the Trade Center, and export surplus goods to generate additional foreign revenue.',
      },
      {
        headingTR: 'Savunma Üretimi ve Lojistik',
        headingEN: 'Defense Output & Logistics',
        bodyTR: 'Savaşta birliklerin cephane ve yakıt tüketir. Yakıtı biten mekanize/zırhlı birlikler ciddi hız ve güç kaybı yaşar; rafineri ve lojistik merkezleri cephe dayanıklılığını korur.',
        bodyEN: 'Active armies consume ammo and fuel. Mechanized and armored divisions suffer major penalties if out of fuel; refineries and depots keep offensives running.',
      },
    ],
  },
  {
    id: 'economy',
    titleTR: 'Ekonomi & Finans',
    titleEN: 'Economy & Finance',
    icon: <Coins className="w-4 h-4 text-emerald-400" />,
    items: [
      {
        headingTR: 'Bütçe, Vergiler ve Enflasyon',
        headingEN: 'Budget, Taxes & Inflation',
        bodyTR: 'Aylık gelirin vergi, ticaret, üretim ve işletme gelirlerinden oluşur. Vergi oranını aşırı artırmak kısa vadede gelir getirse de halk memnuniyetini ve büyümeyi düşürür.',
        bodyEN: 'Monthly income combines taxes, trade, industry, and fees. Raising taxes too high brings short-term revenue but reduces loyalty and economic growth.',
      },
      {
        headingTR: 'Merkez Bankası & Kabine',
        headingEN: 'Central Bank & Cabinet',
        bodyTR: 'Faiz oranı ve para politikasıyla enflasyonu ve kur dengesini yönet. Ekonomi, Savunma, İçişleri, Dışişleri ve İstihbarat bakanlarını yeteneklerine göre atayarak ülke genelinde bonuslar kazan.',
        bodyEN: 'Balance interest rates to stabilize inflation and exchange rates. Appoint capable ministers across Economy, Defense, Interior, Foreign Affairs, and Intelligence for national bonuses.',
      },
    ],
  },
  {
    id: 'municipalities',
    titleTR: 'İnşaat & Belediyeler',
    titleEN: 'Construction & Municipalities',
    icon: <Building2 className="w-4 h-4 text-cyan-400" />,
    items: [
      {
        headingTR: 'Merkezi Devlet İnşaatları',
        headingEN: 'Central State Construction',
        bodyTR: '"Şehir İnşaat & Dönüşüm" sekmesi yalnızca stratejik devlet yatırımlarını içerir: Sanayi & Envanter, Askeri Üsler (Liman, Hava Üssü, Kışla), Ekonomi & Finans ve İstihbarat & Güvenlik ile Kentsel Dönüşüm.',
        bodyEN: 'The central Construction tab focuses strictly on strategic state assets: Industry & Inventory, Military Bases (Port, Airbase, Barracks), Finance, Intel & Security, and Urban Renewal.',
      },
      {
        headingTR: 'Belediyeler Ne İnşa Eder?',
        headingEN: 'What Municipalities Auto-Build',
        bodyTR: 'Altyapı & Ulaşım, Bilim & Teknoloji, Maden & Enerji, Gıda & Tarım ile Halk & Sosyal projeleri doğrudan belediyelerin yetkisindedir. Belediyeler sekmesinden bütçe payı (%0–40) belirle ve istersen şehre ek bütçe veya öncelik ver; şehir ihtiyacına göre inşaat otomatik başlar.',
        bodyEN: 'Infrastructure & Transport, Science & Tech, Mining & Energy, Food & Agriculture, and Social projects are handled exclusively by Municipalities. Allocate a budget share (0–40%), send grants, or set a city priority for automatic construction.',
      },
    ],
  },
  {
    id: 'diplomacy',
    titleTR: 'Diplomasi & Savaş',
    titleEN: 'Diplomacy & Warfare',
    icon: <Shield className="w-4 h-4 text-indigo-400" />,
    items: [
      {
        headingTR: 'İttifak, Ambargo ve Antlaşmalar',
        headingEN: 'Alliances, Embargoes & Treaties',
        bodyTR: 'Ülkelere elçi gönderip ilişkiyi geliştirebilir, saldırmazlık paktı, askeri geçiş izni veya savunma ittifakı imzalayabilirsin. Boğazlar ve su kaynakları stratejik kaldıraç sağlar.',
        bodyEN: 'Send envoys to improve relations, sign non-aggression pacts, military access, or defense alliances. Straits and water corridors act as major strategic leverage.',
      },
      {
        headingTR: 'Savaş Skoru ve Barış',
        headingEN: 'War Score & Peace',
        bodyTR: 'Muharebe zaferleri ve vilayet işgalleri savaş skorunu artırır. Yeterli skora ulaşıldığında karşı taraftan toprak, tazminat veya ateşkes talep ederek savaşı sonlandırabilirsin.',
        bodyEN: 'Winning battles and occupying provinces raises war score. Once sufficient leverage is reached, negotiate territorial concessions, reparations, or peace.',
      },
    ],
  },
  {
    id: 'research',
    titleTR: 'Araştırma, Siyaset & Aile',
    titleEN: 'Research, Politics & Dynasty',
    icon: <FlaskConical className="w-4 h-4 text-purple-400" />,
    items: [
      {
        headingTR: 'Araştırma ve TRL Seviyesi',
        headingEN: 'Research & TRL Progression',
        bodyTR: 'Yeni askeri ve sivil teknolojiler TRL aşamalarından geçerek açılır. Özellikle 1914 döneminde zırhlı araçlar veya modern çağda ileri İHA sistemleri için ilgili teknolojilerin olgunlaşması gerekir.',
        bodyEN: 'Military and civilian technologies advance through TRL stages. Advanced hardware such as early tanks or modern unmanned aircraft unlock once their readiness level matures.',
      },
      {
        headingTR: 'Siyaset, Seçimler ve Varisler',
        headingEN: 'Politics, Elections & Heirs',
        bodyTR: 'Demokratik ülkelerde belirli aralıklarla seçim yapılır; otoriter yönetimlerde istikrar ve darbe riski öne çıkar. Kişi, Evlilik & Varisler bölümünden liderin ailesini ve ilişkilerini yönetebilirsin.',
        bodyEN: 'Democracies hold periodic elections while authoritarian regimes face coup and sanction risks. Manage family, marriages, and heirs inside the Dynasty & Relationships view.',
      },
    ],
  },
  {
    id: 'sect',
    titleTR: 'Tarikat & Örgüt Modu',
    titleEN: 'Sect & Organization Mode',
    icon: <Crown className="w-4 h-4 text-amber-300" />,
    items: [
      {
        headingTR: 'Dini (Tarikat) ve Askeri (Örgüt) Seçimi',
        headingEN: 'Religious (Sect) vs Military (Org)',
        bodyTR: 'Yeni Oyun Kur ekranında "Tarikat / Örgüt" rolünü seçtiğinde hareketinin Dini mi yoksa Askeri mi olacağını belirleyebilirsin. Dini seçildiğinde tarikatın inancını (10 din arasından) doğrudan belirleyebilirsin.',
        bodyEN: 'When selecting the Sect / Org role during setup, choose between Religious (Sect) and Military (Armed Org). Picking Religious lets you choose your movement\'s exact faith from 10 religions.',
      },
      {
        headingTR: 'Kiralık ve Satılık Merkezler',
        headingEN: 'Rented vs Purchased Centers',
        bodyTR: 'Ülkenin illerinde düşük ön ödemeli Kiralık Merkez ($1.200 + $450/ay kira) veya kirasız Satılık/Mülk Merkez ($4.200) açabilirsin. Kiralık merkezleri sonradan tapusunu alarak satın alabilirsin.',
        bodyEN: 'Establish either low-upfront Rented Centers ($1,200 + $450/mo rent) or permanent Purchased Centers ($4,200, no rent). Rented centers can be bought out later.',
      },
      {
        headingTR: 'Gelir/Gider, Kurallar ve Savaşabilir Üye Limiti',
        headingEN: 'Ledger, Rules & Combat-Eligible Limit',
        bodyTR: 'Finans & Bağış sekmesinde aylık aidat, bağış ve dış destek gelirleri ile kira ve bakım giderlerini net olarak görebilirsin. Erkek, kadın ve çocuk/genç üyeler için koyduğun kurallar savaşabilir üye oranını, büyümeyi ve gizliliği etkiler. Ordu kurma sayısı savaşabilir üye havuzunu aşamaz.',
        bodyEN: 'Track monthly dues, donations, external backing, rents, and upkeep in the Finance ledger. Rules enacted for men, women, and youth adjust combat eligibility, growth, and secrecy. Recruitment cannot exceed your remaining combat-eligible member pool.',
      },
      {
        headingTR: 'Silah/Teçhizat, Halk Tanınırlığı ve Ayaklanma',
        headingEN: 'Gear, Public Recognition & Uprising',
        bodyTR: 'Piyade tüfeği, ağır makineli, mühimmat, yelek ve sıhhiye çantalarını para ile satın alarak hafif piyade kurabilirsin. Halk ayaklanması başlatmak için önce bildiri, aşevi, mahalle sohbetleri ve esnaf dayanışması ile Halk Tanınırlığını (%40+) ve Örgüt Gücünü (%35+) yükseltmelisin. Bir vilayeti ele geçirince kendi isim, din ve yönetim şeklinle devletini ilan edebilirsin.',
        bodyEN: 'Buy rifles, machine guns, ammo, vests, and medkits with cash to equip light infantry. Raise Public Recognition (40%+) and Org Power (35%+) via outreach before sparking a popular uprising. Once you hold a province, proclaim your own nation with custom name, religion, and government.',
      },
    ],
  },
];

interface GameGuideModalProps {
  lang: Language;
  onClose: () => void;
}

export const GameGuideModal: React.FC<GameGuideModalProps> = ({ lang, onClose }) => {
  const isEn = lang === 'en';
  const [selectedId, setSelectedId] = useState<string>(GUIDE_SECTIONS[0].id);
  const [search, setSearch] = useState('');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const filteredSections = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return GUIDE_SECTIONS;
    return GUIDE_SECTIONS.map((sec) => ({
      ...sec,
      items: sec.items.filter(
        (it) =>
          it.headingTR.toLowerCase().includes(q) ||
          it.headingEN.toLowerCase().includes(q) ||
          it.bodyTR.toLowerCase().includes(q) ||
          it.bodyEN.toLowerCase().includes(q)
      ),
    })).filter(
      (sec) =>
        sec.items.length > 0 ||
        sec.titleTR.toLowerCase().includes(q) ||
        sec.titleEN.toLowerCase().includes(q)
    );
  }, [search]);

  const activeSection =
    filteredSections.find((s) => s.id === selectedId) || filteredSections[0] || GUIDE_SECTIONS[0];

  return (
    <div
      className="fixed inset-0 z-[130] bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[86vh] rounded-2xl bg-[#09111f] border border-white/15 shadow-2xl overflow-hidden flex flex-col text-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-4 bg-slate-950/80">
          <div className="flex items-center gap-2.5 min-w-0">
            <BookOpen className="w-5 h-5 text-amber-400 shrink-0" />
            <div>
              <h2 className="font-display text-base sm:text-lg font-bold text-white tracking-wide">
                {isEn ? 'Game Guide & Encyclopedia' : 'Oyun Rehberi & Bilgi Merkezi'}
              </h2>
              <p className="text-[11px] text-slate-400">
                {isEn
                  ? 'Everything from recruiting armies and factory production to municipalities and sect mode.'
                  : 'Asker basmadan fabrika üretimine, belediyelerden tarikat/örgüt moduna kadar tüm mekanikler.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? 'Close' : 'Kapat'}
            className="p-2 rounded-lg hover:bg-slate-800 text-slate-300 hover:text-white transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Search */}
        <div className="px-5 py-3 border-b border-white/8 bg-slate-950/45">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                isEn
                  ? 'Search topics (e.g. infantry, factory, rent, municipality, tax)...'
                  : 'Konu ara (ör: asker, fabrika, kira, belediye, vergi, ayaklanma)...'
              }
              className="w-full bg-slate-900 border border-slate-700/80 focus:border-amber-400 rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder:text-slate-500 outline-none"
            />
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-12 overflow-hidden">
          <aside className="md:col-span-4 border-b md:border-b-0 md:border-r border-white/10 p-3 space-y-1 overflow-y-auto bg-slate-950/35">
            {filteredSections.map((sec) => {
              const active = sec.id === activeSection.id;
              return (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => setSelectedId(sec.id)}
                  className={`w-full px-3 py-2.5 rounded-xl text-left text-xs font-semibold flex items-center gap-2.5 transition ${
                    active
                      ? 'bg-amber-500/18 text-amber-200 border border-amber-400/45'
                      : 'text-slate-300 hover:bg-slate-800/70 border border-transparent'
                  }`}
                >
                  <span className="shrink-0">{sec.icon}</span>
                  <span className="truncate">{isEn ? sec.titleEN : sec.titleTR}</span>
                </button>
              );
            })}
          </aside>

          <section className="md:col-span-8 p-5 overflow-y-auto space-y-5">
            <div className="flex items-center gap-2.5 pb-3 border-b border-white/10">
              {activeSection.icon}
              <h3 className="font-display text-lg font-bold text-white">
                {isEn ? activeSection.titleEN : activeSection.titleTR}
              </h3>
            </div>
            <div className="space-y-4">
              {activeSection.items.map((item, idx) => (
                <div key={idx} className="pb-4 border-b border-white/6 last:border-b-0 space-y-1.5">
                  <h4 className="text-sm font-semibold text-amber-200">
                    {isEn ? item.headingEN : item.headingTR}
                  </h4>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {isEn ? item.bodyEN : item.bodyTR}
                  </p>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
