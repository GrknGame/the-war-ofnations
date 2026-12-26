import { BuildingCategory, Language } from '../../types/game';

export const BUILDING_CATEGORY_LABELS: Record<Language, Record<BuildingCategory | 'all', string>> = {
  tr: {
    all: 'Tümü',
    social: 'Halk & Sosyal',
    food: 'Gıda & Tarım',
    mining_energy: 'Maden & Enerji',
    industry: 'Envanter',
    military: 'Askeri',
    infrastructure: 'Altyapı & Ulaşım',
    finance: 'Finans & Ticaret',
    science: 'Bilim & Teknoloji',
    intel_security: 'İstihbarat & Güvenlik',
  },
  en: {
    all: 'All',
    social: 'Civic & Social',
    food: 'Food & Agriculture',
    mining_energy: 'Mining & Energy',
    industry: 'Inventory',
    military: 'Military',
    infrastructure: 'Infrastructure',
    finance: 'Finance & Trade',
    science: 'Science & Tech',
    intel_security: 'Intel & Security',
  },
};

export const GLOSSARY_ITEMS: Record<Language, Array<{ term: string; desc: string }>> = {
  tr: [
    { term: 'Meşruiyet (Legitimacy)', desc: '32 altına düşerse devlet krize girer; 20 altında hükümet devrilir veya darbe tetiklenir.' },
    { term: 'Merkez Bankası & Tahvil', desc: 'Bütçe açıklarını iç/dış tahvil ihracı veya acil altın satışıyla finanse edebilirsiniz. Temerrüt kredi notunu D yapar.' },
    { term: 'Bilgi Sisi (Fog of War)', desc: 'Düşman ve uzak ülkelerin verileri istihbarat bütçesi ve keşif operasyonları olmadan gizli veya yaklaşık görünür.' },
    { term: 'İnşaat Kuyruğu', desc: 'Binalar büyüklüğüne göre günler içinde tamamlanır. Kuşatma altında durur, işgalde iptal olur.' },
    { term: 'Yalancı Bahar Etkisi', desc: 'Medya kontrolü yüksekken halk refahı yapay yüksek görünür; gıda biterse veya enflasyon %150 aşarsa sansür çöker.' },
    { term: 'Baraj & Su Havzası Kontrolü', desc: 'Fırat-Dicle, Nil veya Tuna kaynağındaki eyaletleri tutan ülke akışı yönetebilir; nadir kuraklık dönemlerinde su krizi gerekçesi açılır.' },
  ],
  en: [
    { term: 'Legitimacy', desc: 'Below 32 triggers a crisis; below 20 causes regime collapse or military coup.' },
    { term: 'Central Bank & Bonds', desc: 'Finance deficits with treasury bills/bonds or gold sales. Defaulting drops sovereign rating to D.' },
    { term: 'Fog of War', desc: 'Foreign troop counts and exact budgets stay obscured until revealed by intel budget or Spy Recon.' },
    { term: 'Construction Queue', desc: 'Buildings take real campaign days based on size class. Sieges pause work; occupation cancels it.' },
    { term: 'False Spring Effect', desc: 'High media control masks discontent until food hits zero or inflation crosses 150%.' },
    { term: 'Dam & Basin Control', desc: 'Upstream provinces on Euphrates-Tigris, Nile, or Danube manage river flow; rare droughts unlock water-crisis war claims.' },
  ],
};
