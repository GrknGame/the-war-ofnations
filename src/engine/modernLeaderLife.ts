import { Character, Country, GameState, LeaderPsychState, NewsItem } from '../types/game';
import { formatGameDate } from './dynasty';
import { formatCurrencyAmount } from './currency';
import { addCharacterMemory, adjustCharacterRelation, computeCharacterRelation } from './relations';
import { getCountryNewspaperProfile } from '../data/worldWaterAndDams';
import { generateChildDNA } from '../visuals/portrait';

function makeNews(
  state: GameState,
  countryId: string | undefined,
  category: NewsItem['category'],
  title: string,
  body: string,
  isHeadline = false
): NewsItem {
  const c = countryId ? state.countries[countryId] : undefined;
  const prof = getCountryNewspaperProfile(c);
  return {
    id: `n_life_${state.day}_${Math.floor(Math.random() * 99999)}`,
    day: state.day,
    dateStr: formatGameDate(state),
    category,
    title,
    body,
    countryId,
    isHeadline,
    newspaperMasthead: prof.masthead,
    editorialTone: prof.toneLabel,
  };
}

// ── 1. LEADER PSYCHOLOGY, HEALTH, AGING & LEGACY ─────────────────────────────

export function ensureLeaderPsych(char: Character): LeaderPsychState {
  if (!char.psych) {
    char.psych = {
      stress: 28,
      happiness: 64,
      anger: 18,
      fear: 14,
      termExtensions: 0,
      isRetired: false,
      wroteBook: false,
      testamentSuccessorId: null,
    };
  }
  return char.psych;
}

const ILLNESS_POOL = ['Hipertansiyon Krizi', 'Ağır Yorgunluk & Tükenmişlik', 'Kalp Ritim Bozukluğu', 'Kronik Migren'];

export function processLeaderLifeMonthly(state: GameState, country: Country): NewsItem[] {
  const news: NewsItem[] = [];
  const leader = state.characters[country.leaderId];
  if (!leader || !leader.isAlive) return news;
  const p = ensureLeaderPsych(leader);

  const inWar = Object.values(country.relations).some((r) => r.atWar);
  const stressTarget = 22 + (inWar ? 24 : 0) + Math.max(0, 60 - country.stability) * 0.6 + country.unrest * 0.35;
  p.stress = Math.round(Math.max(5, Math.min(100, p.stress * 0.72 + stressTarget * 0.28)));
  p.happiness = Math.round(Math.max(5, Math.min(100, 72 - p.stress * 0.45 + (country.stability - 50) * 0.35)));
  p.anger = Math.round(Math.max(0, Math.min(100, (inWar ? 35 : 12) + country.unrest * 0.45)));
  p.fear = Math.round(Math.max(0, Math.min(100, (country.legitimacy < 35 ? 55 : 12) + (country.lastCoupAttemptDay && state.day - country.lastCoupAttemptDay < 180 ? 25 : 0))));

  // High stress illness risk
  if (!p.illness && p.stress >= 72 && Math.random() < 0.22) {
    p.illness = ILLNESS_POOL[Math.floor(Math.random() * ILLNESS_POOL.length)];
    p.illnessSeverity = Math.round(35 + Math.random() * 40);
    if (country.isPlayer) {
      news.push(
        makeNews(
          state,
          country.id,
          'politics',
          `Sağlık Bülteni: ${leader.name} Rahatsızlandı`,
          `Yoğun devlet stresi nedeniyle ${leader.name} için "${p.illness}" teşhisi kondu. Kişi panelinden tedavi veya istirahat kararı alabilirsiniz.`
        )
      );
    }
  }

  // Age-based stat curve
  if (state.day % 365 === 0) {
    if (leader.age >= 68 && Math.random() < 0.4) {
      leader.stats.military = Math.max(10, leader.stats.military - 1);
      leader.stats.diplomacy = Math.min(60, leader.stats.diplomacy + 1);
    }
  }

  return news;
}

export function seekMedicalTreatment(state: GameState, countryId: string): { ok: boolean; msg: string } {
  const c = state.countries[countryId];
  const leader = c ? state.characters[c.leaderId] : null;
  if (!c || !leader) return { ok: false, msg: 'Lider bulunamadı.' };
  const p = ensureLeaderPsych(leader);
  if (c.economy.treasury < 1800) return { ok: false, msg: 'Tedavi için 1.800 hazine gerekiyor.' };
  c.economy.treasury -= 1800;
  p.illness = undefined;
  p.illnessSeverity = 0;
  p.stress = Math.max(10, p.stress - 22);
  p.happiness = Math.min(100, p.happiness + 14);
  return { ok: true, msg: `${leader.name} kapsamlı tıbbi tedavi gördü; sağlığı düzeldi ve stresi azaldı.` };
}

export function takeLeaderVacation(state: GameState, countryId: string): { ok: boolean; msg: string } {
  const c = state.countries[countryId];
  const leader = c ? state.characters[c.leaderId] : null;
  if (!c || !leader) return { ok: false, msg: 'Lider bulunamadı.' };
  const p = ensureLeaderPsych(leader);
  p.stress = Math.max(5, p.stress - 24);
  p.anger = Math.max(0, p.anger - 15);
  p.happiness = Math.min(100, p.happiness + 16);
  c.stability = Math.max(5, c.stability - 1);
  return { ok: true, msg: `${leader.name} kısa dinlenmeye çekildi. Stres düştü, mutluluk yükseldi.` };
}

export function attemptTermExtension(state: GameState, countryId: string): { ok: boolean; msg: string } {
  const c = state.countries[countryId];
  const leader = c ? state.characters[c.leaderId] : null;
  if (!c || !leader) return { ok: false, msg: 'Lider bulunamadı.' };
  const p = ensureLeaderPsych(leader);
  const seatsOk = !c.parliament || c.parliament.rulingSeats >= Math.round(c.parliament.totalSeats * 0.56);
  if (!seatsOk && c.government === 'republic') {
    c.legitimacy = Math.max(10, c.legitimacy - 8);
    return { ok: false, msg: 'Meclis çoğunluğu yetmediği için görev süresi uzatma girişimi reddedildi (-8 Meşruiyet).' };
  }
  p.termExtensions += 1;
  c.nextElectionDay += 365 * 2;
  c.legitimacy = Math.max(12, c.legitimacy - 7);
  c.unrest = Math.min(100, c.unrest + 7);
  state.news.unshift(
    makeNews(
      state,
      countryId,
      'politics',
      `${c.nameTR} Meclisinde Süre Uzatımı Kararı`,
      `${leader.name} anayasal düzenlemeyle görev süresini 2 yıl uzattı. Muhalefet tepkili.`
    )
  );
  return { ok: true, msg: 'Görev süresi 2 yıl uzatıldı (-7 Meşruiyet).' };
}

export function setPoliticalTestament(state: GameState, countryId: string, successorId: string, note: string): { ok: boolean; msg: string } {
  const c = state.countries[countryId];
  const leader = c ? state.characters[c.leaderId] : null;
  const succ = state.characters[successorId];
  if (!c || !leader || !succ) return { ok: false, msg: 'Varis veya lider bulunamadı.' };
  const p = ensureLeaderPsych(leader);
  p.testamentSuccessorId = successorId;
  p.testamentNote = note.trim() || 'Devletin birliğini ve istikrarını koruyun.';
  return { ok: true, msg: `${succ.name} siyasi vasiyetle halef ilan edildi.` };
}

export function resignToRetirement(state: GameState, countryId: string): { ok: boolean; msg: string } {
  const c = state.countries[countryId];
  const leader = c ? state.characters[c.leaderId] : null;
  if (!c || !leader) return { ok: false, msg: 'Lider bulunamadı.' };
  const p = ensureLeaderPsych(leader);

  // Pick heir / testament successor / party deputy
  const succId = p.testamentSuccessorId && state.characters[p.testamentSuccessorId]?.isAlive
    ? p.testamentSuccessorId
    : leader.childrenIds.find((id) => state.characters[id]?.isAlive && state.characters[id].age >= 18) || null;

  p.isRetired = true;
  p.retiredOnDay = state.day;
  leader.role = 'civilian';

  if (succId && state.characters[succId]) {
    const succ = state.characters[succId];
    succ.role = 'leader';
    c.leaderId = succ.id;
    c.stability = Math.min(100, c.stability + 5);
    state.news.unshift(
      makeNews(
        state,
        countryId,
        'politics',
        `${leader.name} Emekliye Ayrıldı — Yeni Lider: ${succ.name}`,
        `${c.nameTR} yönetiminde görev devri tamamlandı; ${leader.name} siyasi hayatına emekli devlet adamı olarak devam ediyor.`,
        true
      )
    );
    return { ok: true, msg: `${leader.name} emekliye ayrıldı ve koltuğu ${succ.name} devraldı.` };
  }

  return { ok: false, msg: 'Koltuğu devredecek uygun bir yetişkin halef bulunamadı.' };
}

export function retireActionPublishBook(state: GameState, countryId: string, retiredCharId: string): { ok: boolean; msg: string } {
  const c = state.countries[countryId];
  const ch = state.characters[retiredCharId];
  if (!c || !ch) return { ok: false, msg: 'Emekli lider bulunamadı.' };
  const p = ensureLeaderPsych(ch);
  if (p.wroteBook) return { ok: false, msg: 'Anı kitabı zaten yayımlandı.' };
  p.wroteBook = true;
  c.economy.secretTreasury += 6500;
  c.legitimacy = Math.min(100, c.legitimacy + 3);
  state.news.unshift(
    makeNews(state, countryId, 'politics', `${ch.name} Anı Kitabını Yayımladı`, `Eski liderin hatıraları çok satanlar listesine girdi (+6.500 kişisel servet).`)
  );
  return { ok: true, msg: `${ch.name} hatıratını yayımladı (+6.500 kişisel servet).` };
}

export function attemptRetiredComeback(state: GameState, countryId: string, retiredCharId: string): { ok: boolean; msg: string } {
  const c = state.countries[countryId];
  const ch = state.characters[retiredCharId];
  if (!c || !ch || !ch.isAlive) return { ok: false, msg: 'Karakter bulunamadı.' };
  const p = ensureLeaderPsych(ch);
  p.isRetired = false;
  ch.role = 'leader';
  c.leaderId = ch.id;
  c.legitimacy = Math.min(100, c.legitimacy + 6);
  state.news.unshift(
    makeNews(state, countryId, 'politics', `SİYASİ DÖNÜŞ: ${ch.name} Yeniden Yönetimde!`, `Emekli lider ${ch.name} aktif siyasete geri dönerek liderliği yeniden üstlendi.`, true)
  );
  return { ok: true, msg: `${ch.name} aktif siyasete ve liderliğe geri döndü!` };
}

// ── 2. POLITICAL FAMILY DYNAMICS ─────────────────────────────────────────────

export function enterChildIntoPolitics(
  state: GameState,
  countryId: string,
  childId: string,
  roleMode: 'mp' | 'minister' | 'party_leader'
): { ok: boolean; msg: string } {
  const c = state.countries[countryId];
  const child = state.characters[childId];
  if (!c || !child || !child.isAlive) return { ok: false, msg: 'Aile üyesi bulunamadı.' };
  if (child.age < 18) return { ok: false, msg: 'Siyasete atılmak için en az 18 yaşında olmalı.' };

  child.politicalCareerRole = roleMode;
  if (roleMode === 'mp') {
    child.stats.diplomacy += 4;
    if (c.parliament) c.parliament.supportBase = Math.min(90, c.parliament.supportBase + 3);
    return { ok: true, msg: `${child.name} milletvekili seçilerek meclise girdi (+4 Diplomasi).` };
  }
  if (roleMode === 'minister') {
    child.role = 'minister';
    child.stats.admin += 5;
    c.unrest = Math.min(100, c.unrest + 3); // slight nepotism criticism
    return { ok: true, msg: `${child.name} kabinede bakanlık görevine atandı (+5 İdare, hafif kayırmacılık eleştirisi).` };
  }
  child.stats.management += 6;
  c.parties.push({
    id: `PARTY_FAM_${childId}_${state.day}`,
    name: `${child.name.split(' ')[0]} Reform Hareketi`,
    leaderName: child.name,
    isPlayerCreated: true,
    ideology: 'center',
    popularity: 12,
    isRuling: false,
    isBanned: false,
  });
  return { ok: true, msg: `${child.name} kendi siyasi partisini kurdu; aile içi rekabet kızışıyor.` };
}

export function sendChildStudyAbroad(
  state: GameState,
  countryId: string,
  childId: string,
  targetCountryId: string
): { ok: boolean; msg: string } {
  const c = state.countries[countryId];
  const target = state.countries[targetCountryId];
  const child = state.characters[childId];
  if (!c || !target || !child) return { ok: false, msg: 'Bilgi eksik.' };
  if (c.economy.treasury < 2500) return { ok: false, msg: 'Yurtdışı eğitimi için 2.500 hazine gerekiyor.' };
  c.economy.treasury -= 2500;
  child.studyAbroadCountryId = targetCountryId;
  child.stats.diplomacy += 5;
  child.stats.finance += 4;
  if (c.relations[targetCountryId]) {
    c.relations[targetCountryId].score = Math.min(100, c.relations[targetCountryId].score + 12);
  }
  return { ok: true, msg: `${child.name}, ${target.nameTR} başkentinde eğitime gönderildi (+12 İlişki, +5 Diplomasi).` };
}

// ── 3. PARLIAMENTARY CRISES & ELECTIONS ──────────────────────────────────────

export function callSnapElection(state: GameState, countryId: string): { ok: boolean; msg: string } {
  const c = state.countries[countryId];
  if (!c) return { ok: false, msg: 'Ülke bulunamadı.' };
  if (c.government !== 'republic' && c.government !== 'monarchy') {
    return { ok: false, msg: 'Erken seçim sadece seçimli sistemlerde yapılabilir.' };
  }
  if (c.snapElectionCooldownDay && state.day < c.snapElectionCooldownDay) {
    return { ok: false, msg: 'Yakın zamanda zaten seçim takvimi güncellendi.' };
  }
  c.nextElectionDay = state.day + 14;
  c.snapElectionCooldownDay = state.day + 365;
  state.news.unshift(
    makeNews(state, countryId, 'politics', `${c.nameTR} Erken Seçime Gidiyor!`, `Sandıkların 14 gün içinde kurulacağı açıklandı; partiler meydanlara indi.`, true)
  );
  return { ok: true, msg: 'Erken seçim kararı alındı! 14 gün içinde sandığa gidilecek.' };
}

export function callNoConfidenceVote(state: GameState, countryId: string): { ok: boolean; msg: string } {
  const c = state.countries[countryId];
  if (!c || !c.parliament) return { ok: false, msg: 'Meclis bilgisi yok.' };
  if (c.noConfidenceCooldownDay && state.day < c.noConfidenceCooldownDay) {
    return { ok: false, msg: 'Güven oylaması için bekleme süresi dolmadı.' };
  }
  c.noConfidenceCooldownDay = state.day + 180;

  const rulingRatio = c.parliament.rulingSeats / Math.max(1, c.parliament.totalSeats);
  const passChance = Math.min(0.95, Math.max(0.15, rulingRatio + (c.legitimacy - 50) * 0.005));
  const survived = Math.random() < passChance;

  if (survived) {
    c.legitimacy = Math.min(100, c.legitimacy + 7);
    c.stability = Math.min(100, c.stability + 4);
    state.news.unshift(
      makeNews(state, countryId, 'politics', `Mecliste Güven Oylaması Geçti`, `${c.nameTR} hükümeti güven oyu alarak krizden güçlenerek çıktı.`)
    );
    return { ok: true, msg: 'Hükümet meclisten güven oyu aldı (+7 Meşruiyet).' };
  } else {
    c.legitimacy = Math.max(10, c.legitimacy - 18);
    c.unrest = Math.min(100, c.unrest + 14);
    c.nextElectionDay = state.day + 10;
    state.news.unshift(
      makeNews(state, countryId, 'crisis', `HÜKÜMET GÜVEN OYU ALAMADI!`, `${c.nameTR} meclisinde gensoru kabul edildi; 10 gün içinde zorunlu seçim yapılacak!`, true)
    );
    return { ok: false, msg: 'Meclis güvenoyu vermedi! 10 gün içinde zorunlu erken seçim yapılacak.' };
  }
}

// ── 4. MODERN ESPIONAGE & CYBER OPS ──────────────────────────────────────────

export function launchCyberAttack(state: GameState, actorId: string, targetId: string): { ok: boolean; msg: string } {
  const actor = state.countries[actorId];
  const target = state.countries[targetId];
  if (!actor || !target) return { ok: false, msg: 'Ülke bulunamadı.' };
  const cost = 3200;
  if (actor.economy.treasury < cost) return { ok: false, msg: `Siber operasyon için ${formatCurrencyAmount(cost, actor, { lang: 'tr' })} hazine gerekiyor.` };
  actor.economy.treasury -= cost;

  const mySkill = (state.characters[actor.leaderId]?.stats.intrigue || 25) + (actor.completedTechs.includes('res_int_2') ? 22 : 0);
  const def = target.cyberDefense ?? 40;
  const chance = Math.min(0.88, Math.max(0.22, 0.5 + (mySkill - def) * 0.008));

  if (Math.random() < chance) {
    target.economy.logisticsScore = Math.max(15, (target.economy.logisticsScore ?? 60) - 14);
    target.stability = Math.max(10, target.stability - 6);
    const baseFloor = Math.round((target.economy.stockIndexBaseline ?? 1000) * 0.4);
    target.economy.stockIndex = Math.max(baseFloor, Math.round((target.economy.stockIndex ?? 1000) * 0.91));
    state.news.unshift(
      makeNews(state, targetId, 'intrigue', `SİBER SALDIRI: ${target.nameTR} Altyapısı Hedef Alındı`, `Enerji, borsa ve ulaşım ağlarında ciddi kesintiler yaşanıyor.`)
    );
    return { ok: true, msg: `${target.nameTR} enerji ve borsa sistemlerine siber saldırı başarılı! (-14 Lojistik, -6 İstikrar).` };
  }
  if (actor.relations[targetId]) actor.relations[targetId].score = Math.max(-100, actor.relations[targetId].score - 18);
  return { ok: false, msg: `${target.nameTR} siber savunması saldırıyı engelledi ve izimizi tespit etti!` };
}

export function compileLeaderDossier(state: GameState, actorId: string, targetId: string): { ok: boolean; msg: string } {
  const actor = state.countries[actorId];
  const target = state.countries[targetId];
  const targetLeader = target ? state.characters[target.leaderId] : null;
  if (!actor || !target || !targetLeader) return { ok: false, msg: 'Hedef lider bulunamadı.' };
  const cost = 2400;
  if (actor.economy.treasury < cost) return { ok: false, msg: `İstihbarat dosyası için ${formatCurrencyAmount(cost, actor, { lang: 'tr' })} hazine gerekiyor.` };
  actor.economy.treasury -= cost;

  if (!actor.blackmailDossiers) actor.blackmailDossiers = {};
  const strength = Math.min(98, Math.round(42 + (state.characters[actor.leaderId]?.stats.intrigue || 25) * 0.9 + Math.random() * 20));
  actor.blackmailDossiers[targetId] = {
    strength,
    summary: `${targetLeader.name} hakkında gizli mali ve özel yazışma kayıtları.`,
    compiledDay: state.day,
  };
  return { ok: true, msg: `${targetLeader.name} hakkında %${strength} güçlü gizli dosya hazırlandı.` };
}

export function blackmailWithDossier(state: GameState, actorId: string, targetId: string): { ok: boolean; msg: string } {
  const actor = state.countries[actorId];
  const target = state.countries[targetId];
  const dossier = actor?.blackmailDossiers?.[targetId];
  if (!actor || !target || !dossier) return { ok: false, msg: 'Bu ülkeye ait şantaj dosyası yok.' };

  delete actor.blackmailDossiers![targetId];
  if (dossier.strength >= 58) {
    const tribute = Math.round(Math.min(12000, target.economy.treasury * 0.12 + 2500));
    target.economy.treasury = Math.max(0, target.economy.treasury - tribute);
    actor.economy.treasury += tribute;
    if (!target.relations[actorId]) {
      target.relations[actorId] = { score: 25, atWar: false, allianceUntilDay: 0, nonAggressionUntilDay: state.day + 730, militaryAccess: false, embargo: false, casusBelliUntilDay: 0, truceUntilDay: 0, lastEnvoyDay: state.day };
    } else {
      target.relations[actorId].nonAggressionUntilDay = Math.max(target.relations[actorId].nonAggressionUntilDay, state.day + 730);
    }
    return { ok: true, msg: `Şantaj işe yaradı! ${target.nameTR} sızıntıyı önlemek için ${formatCurrencyAmount(tribute, actor, { lang: 'tr' })} ödedi ve saldırmazlık imzaladı.` };
  }
  if (actor.relations[targetId]) actor.relations[targetId].score = Math.max(-100, actor.relations[targetId].score - 25);
  return { ok: false, msg: `Şantaj dosyası yetersiz kaldı; ${target.nameTR} teklifi reddetti ve ilişkiler gerildi (-25).` };
}

export function plantAgencyMole(state: GameState, actorId: string, targetId: string): { ok: boolean; msg: string } {
  const actor = state.countries[actorId];
  const target = state.countries[targetId];
  if (!actor || !target) return { ok: false, msg: 'Ülke bulunamadı.' };
  const cost = 3500;
  if (actor.economy.treasury < cost) return { ok: false, msg: `Köstebek yerleştirmek için ${formatCurrencyAmount(cost, actor, { lang: 'tr' })} hazine gerekiyor.` };
  actor.economy.treasury -= cost;
  if (!actor.foreignMoles) actor.foreignMoles = [];
  if (actor.foreignMoles.includes(targetId)) return { ok: false, msg: 'Bu ülkede zaten aktif köstebeğimiz var.' };

  if (Math.random() < 0.68) {
    actor.foreignMoles.push(targetId);
    return { ok: true, msg: `${target.nameTR} bakanlıklarına köstebek yerleştirildi! Artık ordularını Savaş Sisi olmadan görebilirsiniz.` };
  }
  if (actor.relations[targetId]) actor.relations[targetId].score = Math.max(-100, actor.relations[targetId].score - 20);
  return { ok: false, msg: `${target.nameTR} karşı istihbaratı ajanı yakaladı!` };
}

export function interfereForeignElection(state: GameState, actorId: string, targetId: string): { ok: boolean; msg: string } {
  const actor = state.countries[actorId];
  const target = state.countries[targetId];
  if (!actor || !target) return { ok: false, msg: 'Ülke bulunamadı.' };
  const cost = 3000;
  if (actor.economy.treasury < cost) return { ok: false, msg: `Seçim müdahalesi için ${formatCurrencyAmount(cost, actor, { lang: 'tr' })} hazine gerekiyor.` };
  actor.economy.treasury -= cost;

  if (Math.random() < 0.62) {
    target.legitimacy = Math.max(10, target.legitimacy - 12);
    target.unrest = Math.min(100, target.unrest + 11);
    target.disputedElectionActive = true;
    state.news.unshift(
      makeNews(state, targetId, 'politics', `${target.nameTR} Seçimlerinde Yabancı Müdahale İddiası`, `Seçim kampanyasına yönelik dış kaynaklı manipülasyon ülkede tartışma yarattı.`, true)
    );
    return { ok: true, msg: `${target.nameTR} seçimlerine müdahale başarılı (-12 Meşruiyet, +11 Huzursuzluk).` };
  }
  if (actor.relations[targetId]) actor.relations[targetId].score = Math.max(-100, actor.relations[targetId].score - 22);
  return { ok: false, msg: `Müdahale operasyonu ifşa oldu (-22 İlişki).` };
}

// ── 5. CONSENTING ADULT FORBIDDEN AFFAIRS, LETTERS & SCANDALS ────────────────

export function attemptConsentingForbiddenAffair(
  state: GameState,
  actorCountryId: string,
  targetCharId: string,
  actionMode: 'flirt_or_letter' | 'secret_meeting' | 'affair_night'
): { ok: boolean; accepted: boolean; leaked: boolean; msg: string } {
  const actorC = state.countries[actorCountryId];
  const actorLeader = actorC ? state.characters[actorC.leaderId] : null;
  const target = state.characters[targetCharId];
  if (!actorC || !actorLeader || !target || !target.isAlive) {
    return { ok: false, accepted: false, leaked: false, msg: 'Hedef kişi bulunamadı.' };
  }
  // Strict safety & adult checks
  if (target.age < 18 || actorLeader.age < 18) {
    return { ok: false, accepted: false, leaked: false, msg: 'Bu etkileşim yalnızca yetişkin (18+) kişiler arasında olabilir.' };
  }
  if (
    target.id === actorLeader.id ||
    target.fatherId === actorLeader.id ||
    target.motherId === actorLeader.id ||
    actorLeader.childrenIds.includes(target.id) ||
    actorLeader.fatherId === target.id ||
    actorLeader.motherId === target.id
  ) {
    return { ok: false, accepted: false, leaked: false, msg: 'Yakın aile bireyleriyle gizli ilişki kurulamaz.' };
  }

  const rel = computeCharacterRelation(state, actorLeader, target).total;
  const charisma = (actorLeader.stats.diplomacy + actorLeader.stats.intrigue) * 0.45;
  const targetSpouseBonus = target.spouseId && state.characters[target.spouseId]?.isAlive ? -16 : 8;
  const consentScore = rel + charisma + targetSpouseBonus + (actionMode === 'flirt_or_letter' ? 18 : actionMode === 'secret_meeting' ? 8 : 0);
  const acceptProb = Math.min(0.92, Math.max(0.14, (consentScore + 20) / 115));

  const accepted = Math.random() < acceptProb;
  const targetC = state.countries[target.countryId];

  if (!accepted) {
    adjustCharacterRelation(actorLeader, target, -18, 'Reddedilen gizli yaklaşım', 2035);
    const leakedOnReject = Math.random() < 0.25;
    if (leakedOnReject) {
      actorC.legitimacy = Math.max(10, actorC.legitimacy - 9);
      state.news.unshift(
        makeNews(
          state,
          actorCountryId,
          'intrigue',
          `SKANDAL İDDİASI: ${target.name} Gizli Yaklaşımı Reddetti ve İfşa Etti!`,
          `${actorLeader.name} tarafından gönderilen özel mesajların reddedilip basına sızdırılması başkentte krize yol açtı.`,
          true
        )
      );
      return { ok: true, accepted: false, leaked: true, msg: `${target.name} teklifi reddetti ve durumu basına sızdırdı (-9 Meşruiyet, -18 Kişi İlişkisi)!` };
    }
    return { ok: true, accepted: false, leaked: false, msg: `${target.name} yaklaşımınızı nazikçe reddetti (-18 Kişi İlişkisi).` };
  }

  // Accepted with mutual consent
  adjustCharacterRelation(actorLeader, target, 16, 'Karşılıklı gizli yakınlaşma', 2035);
  target.affairMessagesCount = (target.affairMessagesCount || 0) + 1;
  if (!actorLeader.affairPartnerIds) actorLeader.affairPartnerIds = [];
  if (!actorLeader.affairPartnerIds.includes(target.id)) actorLeader.affairPartnerIds.push(target.id);
  if (!target.affairPartnerIds) target.affairPartnerIds = [];
  if (!target.affairPartnerIds.includes(actorLeader.id)) target.affairPartnerIds.push(actorLeader.id);

  addCharacterMemory(target, actorLeader.id, 'Gizli yakınlaşma ve mektuplaşma', 15, 2035);

  if (actionMode === 'flirt_or_letter') {
    return { ok: true, accepted: true, leaked: false, msg: `${target.name} gizli mektuba olumlu yanıt verdi (+16 Kişi İlişkisi).` };
  }

  const leakProb = Math.max(0.08, 0.34 - (actorC.mediaControl || 30) * 0.002 - (actorLeader.stats.intrigue || 25) * 0.003);
  const leaked = Math.random() < leakProb;

  if (actionMode === 'affair_night' && target.dna.gender !== actorLeader.dna.gender && Math.random() < 0.35) {
    // Possible secret/illegitimate child
    const childGender = Math.random() < 0.5 ? 'male' : 'female';
    const childId = `CHAR_ILL_${state.day}_${Math.floor(Math.random() * 9999)}`;
    const firstName = childGender === 'male' ? 'Kerem' : 'Mira';
    const childName = `${firstName} ${target.name.split(' ').slice(-1)[0] || ''}`.trim();
    state.characters[childId] = {
      id: childId,
      name: childName,
      age: 0,
      isAlive: true,
      role: 'civilian',
      countryId: target.countryId,
      fatherId: actorLeader.dna.gender === 'male' ? actorLeader.id : target.id,
      motherId: actorLeader.dna.gender === 'female' ? actorLeader.id : target.id,
      spouseId: null,
      childrenIds: [],
      isSecret: !leaked,
      isIllegitimate: true,
      biologicalParentCountryId: actorCountryId,
      traits: [],
      stats: { management: 20, admin: 20, military: 18, finance: 20, diplomacy: 24, intrigue: 26 },
      ambition: 45,
      opinionOfLeader: 55,
      memories: {},
      dna: generateChildDNA(actorLeader.dna, target.dna, childGender),
    };
    actorLeader.childrenIds.push(childId);
    target.childrenIds.push(childId);
  }

  if (leaked) {
    actorC.legitimacy = Math.max(10, actorC.legitimacy - 14);
    actorC.unrest = Math.min(100, actorC.unrest + 10);
    if (actorLeader.spouseId && state.characters[actorLeader.spouseId]?.isAlive) {
      adjustCharacterRelation(actorLeader, state.characters[actorLeader.spouseId], -45, 'Gizli ilişki skandalı', 2035);
    }
    if (targetC && targetC.id !== actorCountryId && targetC.relations[actorCountryId]) {
      targetC.relations[actorCountryId].score = Math.max(-100, targetC.relations[actorCountryId].score - 22);
    }
    state.news.unshift(
      makeNews(
        state,
        actorCountryId,
        'intrigue',
        `GİZLİ İLİŞKİ FOTOĞRAFLARI SIZDIRILDI: ${actorLeader.name} & ${target.name}`,
        `Özel görüşme kareleri basına sızdı! Meşruiyet sarsıldı ve diplomatik gerilim tırmandı.`,
        true
      )
    );
    return {
      ok: true,
      accepted: true,
      leaked: true,
      msg: `${target.name} ile gizli buluşma gerçekleşti ancak fotoğraflar basına sızdı (-14 Meşruiyet)!`,
    };
  }

  return {
    ok: true,
    accepted: true,
    leaked: false,
    msg: `${target.name} ile gizli buluşma kimse fark etmeden gerçekleşti (+16 Kişi İlişkisi).`,
  };
}
