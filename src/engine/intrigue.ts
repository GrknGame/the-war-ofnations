import { Character, GameState, IntriguePlot, NewsItem } from '../types/game';
import { formatGameDate, getCurrentYear } from './dynasty';
import { addCharacterMemory, exposeForeignAffairScandal } from './relations';
import { generateChildDNA, generateRandomDNA } from '../visuals/portrait';
import { formatCurrencyAmount } from './currency';

export function launchIntriguePlot(
  state: GameState,
  ownerCountryId: string,
  type: IntriguePlot['type'],
  targetCharId?: string,
  targetCountryId?: string,
  budget = 2500
): { ok: boolean; msg: string } {
  const c = state.countries[ownerCountryId];
  if (!c) return { ok: false, msg: 'Ülke yok.' };
  if (c.economy.secretTreasury < budget && c.economy.treasury < budget) {
    return { ok: false, msg: `${formatCurrencyAmount(budget, c, { lang: 'tr' })} bütçe gerekli.` };
  }
  if (c.economy.secretTreasury >= budget) c.economy.secretTreasury -= budget;
  else c.economy.treasury -= budget;

  state.intrigues.push({
    id: `INT_${Date.now()}_${Math.floor(Math.random() * 999)}`,
    ownerCountryId,
    type,
    targetCharacterId: targetCharId,
    targetCountryId: targetCountryId,
    progress: 0,
    durationDays: type === 'accident' ? 18 : 12,
    elapsedDays: 0,
    budgetInvested: budget,
  });

  return { ok: true, msg: 'Gizli istihbarat operasyonu başlatıldı.' };
}

export function haveSecretAffair(
  state: GameState,
  countryId: string,
  partnerRole: 'minister' | 'faction_leader' | 'foreign_diplomat',
  childName?: string
): { ok: boolean; msg: string } {
  const c = state.countries[countryId];
  const leader = c ? state.characters[c.leaderId] : null;
  if (!c || !leader || !leader.isAlive) return { ok: false, msg: 'Lider yok.' };

  const gender = Math.random() > 0.5 ? 'male' : 'female';
  const partnerDna = generateRandomDNA(leader.dna.gender === 'male' ? 'female' : 'male', 'suit');
  const secretId = `CHAR_SEC_${Date.now()}`;
  const cleanName = childName?.trim() || (gender === 'male' ? 'Gizli Şehzade Kuzey' : 'Gizli Varis Mira');

  const secretChild: Character = {
    id: secretId,
    name: cleanName,
    age: 0,
    isAlive: true,
    role: 'civilian',
    countryId,
    fatherId: leader.dna.gender === 'male' ? leader.id : null,
    motherId: leader.dna.gender === 'female' ? leader.id : null,
    realFatherId: leader.id,
    spouseId: null,
    childrenIds: [],
    isSecret: true,
    secrecy: 88,
    isLegitimized: false,
    education: 'economics',
    traits: ['underground_ties'],
    stats: { management: 26, admin: 25, military: 24, finance: 27, diplomacy: 28, intrigue: 36 },
    ambition: 68,
    opinionOfLeader: 75,
    memories: {},
    dna: generateChildDNA(leader.dna, partnerDna, gender),
  };

  state.characters[secretId] = secretChild;
  leader.childrenIds.push(secretId);

  if (partnerRole === 'faction_leader' && c.factions.length > 0) {
    c.factions[0].loyalty = Math.min(100, c.factions[0].loyalty + 18);
  }
  return {
    ok: true,
    msg: `Gizli ilişki gizlilik altında yürütülüyor. Evlilik dışı çocuk (${cleanName}) kayıtlara gizli olarak eklendi.`,
  };
}

export function legitimizeSecretChild(state: GameState, countryId: string, childId: string): { ok: boolean; msg: string } {
  const c = state.countries[countryId];
  const child = state.characters[childId];
  if (!c || !child || !child.isSecret) return { ok: false, msg: 'Geçersiz karakter.' };
  child.isSecret = false;
  child.isLegitimized = true;
  child.role = 'heir';
  c.legitimacy = Math.max(0, c.legitimacy - 14);
  c.stability = Math.max(0, c.stability - 8);
  return { ok: true, msg: `${child.name} resmen tanındı ve hanedan varisi ilan edildi (-14 Meşruiyet).` };
}

export function processIntriguesDaily(state: GameState): NewsItem[] {
  const news: NewsItem[] = [];
  const dateStr = formatGameDate(state);
  const year = getCurrentYear(state);
  const remaining: IntriguePlot[] = [];

  for (const plot of state.intrigues) {
    plot.elapsedDays += 1;
    plot.progress = Math.min(100, Math.round((plot.elapsedDays / plot.durationDays) * 100));

    if (plot.elapsedDays < plot.durationDays) {
      remaining.push(plot);
      continue;
    }

    const owner = state.countries[plot.ownerCountryId];
    const ownerLeader = owner ? state.characters[owner.leaderId] : null;
    if (!owner || !ownerLeader) continue;

    const targetChar = plot.targetCharacterId ? state.characters[plot.targetCharacterId] : ownerLeader;
    const targetC = plot.targetCountryId ? state.countries[plot.targetCountryId] : owner;

    const intelDefense = (targetC?.economy.spending.intel || 20) * 0.004 + ((targetC?.cabinet.securityChiefSkill || 20) * 0.003);
    const attackSkill = ownerLeader.stats.intrigue * 0.007 + (owner.completedTechs.includes('res_int_1') ? 0.15 : 0);
    const successChance = Math.max(0.18, Math.min(0.9, 0.58 + attackSkill - intelDefense));
    const isSuccess = Math.random() < successChance;

    const effects: { label: string; value: string; positive: boolean }[] = [];
    let title = '';
    let desc = '';

    if (isSuccess) {
      if (plot.type === 'smear') {
        title = 'Karalama Kampanyası Başarılı!';
        desc = `Sızdırılan gizli belgeler rakibin itibarını sarstı.`;
        if (targetC) {
          targetC.legitimacy = Math.max(0, targetC.legitimacy - 16);
          effects.push({ label: 'Hedef Meşruiyet', value: '-16', positive: true });
        }
        owner.mediaControl = Math.min(100, owner.mediaControl + 8);
        effects.push({ label: 'Medya Hakimiyeti', value: '+8%', positive: true });
      } else if (plot.type === 'false_flag') {
        title = 'Sahte Bayrak Operasyonu Tamamlandı!';
        desc = `Gizli servis sınır olayı tezgahladı ve uluslararası meşruiyet üretti.`;
        if (targetC && owner.id !== targetC.id) {
          if (!owner.relations[targetC.id]) {
            owner.relations[targetC.id] = { score: -50, atWar: false, allianceUntilDay: 0, nonAggressionUntilDay: 0, militaryAccess: false, embargo: false, casusBelliUntilDay: state.day + 730, truceUntilDay: 0, lastEnvoyDay: 0 };
          } else {
            owner.relations[targetC.id].casusBelliUntilDay = state.day + 730;
          }
          effects.push({ label: 'Savaş Sebebi (Casus Belli)', value: '2 Yıl Açık', positive: true });
        }
      } else if (plot.type === 'split_faction') {
        title = 'Örgüt İçi Bölünme Sağlandı!';
        desc = `Ajanlarımız hedef örgütün üst kadrosunu birbirine düşürdü.`;
        const f = targetC?.factions[0];
        if (f) {
          f.power = Math.max(10, f.power - 25);
          effects.push({ label: `${f.name} Gücü`, value: '-25%', positive: true });
        }
      } else if (plot.type === 'accident') {
        title = 'Şüpheli Kaza Raporu: Hedef Tasfiye Edildi';
        desc = `${targetChar?.name || 'Hedef'} resmi kayıtlara "talihsiz kaza" olarak geçen olayda hayatını kaybetti.`;
        if (targetChar && targetChar.id !== ownerLeader.id) {
          targetChar.isAlive = false;
          effects.push({ label: 'Hedef Durumu', value: 'Etkisiz', positive: true });
        }
      } else if (plot.type === 'blackmail_marriage') {
        title = 'Şantaj & Gizli Dosya Ele Geçirildi!';
        const payoutStr = formatCurrencyAmount(25000, owner, { lang: 'tr' });
        desc = `Gizli kaset ve belgelerle ${payoutStr} sus payı tahsil edildi.`;
        owner.economy.secretTreasury += 25000;
        effects.push({ label: 'Gizli Kasa', value: `+${payoutStr}`, positive: true });
      }
    } else {
      // Counter-intelligence caught the plot! Trap reversal!
      title = 'OPERASYON DEŞİFRE OLDU: Karşı İstihbarat Tuzağı!';
      desc = `Ajanlarımız yakalandı ve belgeler basına sızdırıldı. Ağır diplomatik skandal patlak verdi.`;
      owner.legitimacy = Math.max(0, owner.legitimacy - 14);
      effects.push({ label: 'Meşruiyet', value: '-14', positive: false });
      if (targetChar) {
        addCharacterMemory(targetChar, ownerLeader.id, 'Suikast / Entrika Girişimi Yakalandı', -55, year + 15);
        effects.push({ label: 'Kişisel İlişki', value: '-55', positive: false });
      }
    }

    if (owner.isPlayer) {
      state.pendingModals.intrigueResult = {
        isSuccess,
        title,
        description: desc,
        leaderCharId: ownerLeader.id,
        targetCharId: targetChar?.id || ownerLeader.id,
        effects,
      };
      state.speed = 0;
    }

    news.push({
      id: `n_int_${state.day}_${plot.id}`,
      day: state.day,
      dateStr,
      category: 'intrigue',
      title,
      body: desc,
      countryId: owner.id,
    });
  }

  // Secret Child Secrecy Erosion & Scandal Check
  for (const ch of Object.values(state.characters)) {
    if (!ch.isAlive || !ch.isSecret || ch.secrecy === undefined) continue;
    const c = state.countries[ch.countryId];
    if (!c) continue;
    const isForeignAffairChild = Boolean(ch.isIllegitimate && ch.biologicalParentCountryId);
    if (Math.random() < (isForeignAffairChild ? 0.045 : 0.03)) {
      ch.secrecy = Math.max(0, ch.secrecy - (c.mediaControl < 40 ? 4 : 1.5));
    }
    if (ch.secrecy <= 18) {
      if (isForeignAffairChild) {
        const p1 = ch.realFatherId ? state.characters[ch.realFatherId] : undefined;
        const p2 = ch.realMotherId ? state.characters[ch.realMotherId] : undefined;
        const ownParent = p1?.countryId === c.id ? p1 : p2?.countryId === c.id ? p2 : state.characters[c.leaderId];
        const foreignParent = p1?.id === ownParent?.id ? p2 : p1;
        if (ownParent && foreignParent) {
          exposeForeignAffairScandal(state, c.id, ownParent, foreignParent, ch);
          continue;
        }
      }
      ch.isSecret = false;
      c.legitimacy = Math.max(0, c.legitimacy - 18);
      c.stability = Math.max(0, c.stability - 10);
      news.push({
        id: `n_scandal_${state.day}_${ch.id}`,
        day: state.day,
        dateStr,
        category: 'intrigue',
        isHeadline: true,
        title: `SKANDAL: Gizli İlişki ve Çocuk (${ch.name}) İfşa Oldu!`,
        body: `Basın gizli varis haberini manşete taşıdı (-18 Meşruiyet, -10 Refah).`,
        countryId: c.id,
      });
    }
  }

  state.intrigues = remaining;
  return news;
}
