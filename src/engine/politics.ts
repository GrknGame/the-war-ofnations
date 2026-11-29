import { Character, Faction, GameState, NewsItem } from '../types/game';
import { formatGameDate } from './dynasty';
import { generateRandomDNA } from '../visuals/portrait';
import { buildDynamicPartiesSet, generateRandomPartyName } from '../data/politicalParties';

export function processPoliticsDaily(state: GameState): NewsItem[] {
  const news: NewsItem[] = [];
  const dateStr = formatGameDate(state);

  for (const country of Object.values(state.countries)) {
    if (country.isExileMode) continue;

    // 1. Election Check (Republic / Constitutional Monarchy)
    if (
      (country.government === 'republic' || country.government === 'monarchy') &&
      state.day >= country.nextElectionDay &&
      state.day >= country.ohalUntilDay
    ) {
      const electionNews = runElection(state, country.id);
      news.push(...electionNews);
    }

    // 2. Opposition wait timer expiry
    if (country.isOppositionMode && country.oppositionWaitUntilDay && state.day >= country.oppositionWaitUntilDay) {
      const winChance = 0.52 + (country.stability > 50 ? -0.1 : 0.15);
      if (Math.random() < winChance) {
        country.isOppositionMode = false;
        country.oppositionWaitUntilDay = undefined;
        country.legitimacy = 62;
        if (country.isPlayer) {
          news.push({
            id: `n_opp_win_${state.day}`,
            day: state.day,
            dateStr,
            category: 'politics',
            title: `SANDIK ZAFERİ: Yeniden İktidardasınız!`,
            body: `5 yıllık muhalefet mücadelesinin ardından ${country.partyName} seçimi kazandı ve yönetimi devraldı.`,
            countryId: country.id,
          });
        }
      } else {
        country.oppositionWaitUntilDay = state.day + 365 * 5;
        if (country.isPlayer) {
          news.push({
            id: `n_opp_lose_${state.day}`,
            day: state.day,
            dateStr,
            category: 'politics',
            title: `Seçim Kaybedildi: Muhalefet Devam Ediyor`,
            body: `Halk desteği yetersiz kaldı. İsterseniz darbe veya iç savaş seçeneklerini değerlendirebilirsiniz.`,
            countryId: country.id,
          });
        }
      }
    }

    // 3. Faction Betrayal 30-day countdown & >75% Coup check
    for (const f of country.factions) {
      if (f.isPurged) continue;

      // Yellow alarm trigger (<40 loyalty) -> 30 day intervention window
      if (f.loyalty < 40 && f.betrayalWarningDays === undefined && !country.isOppositionMode) {
        f.betrayalWarningDays = 30;
        if (country.isPlayer) {
          news.push({
            id: `n_betrayal_warn_${state.day}_${f.id}`,
            day: state.day,
            dateStr,
            category: 'crisis',
            title: `İSTİHBARAT ALARMI: ${f.name} İhanet Hazırlığında!`,
            body: `Sadakati %${Math.round(f.loyalty)} seviyesine düşen örgüt 30 gün içinde saf değiştirebilir. Siyaset panelinden müdahale edin!`,
            countryId: country.id,
          });
        }
      }

      if (f.betrayalWarningDays !== undefined) {
        f.betrayalWarningDays -= 1;
        if (f.betrayalWarningDays <= 0) {
          f.betrayalWarningDays = undefined;
          // Betrayal executes!
          f.isTurncoat = true;
          country.unrest = Math.min(100, country.unrest + 24);
          const stronghold = f.strongholdProvinces[0];
          if (stronghold && state.provinces[stronghold]) {
            state.provinces[stronghold].loyalty = Math.max(10, state.provinces[stronghold].loyalty - 40);
          }
          // Spawn militia rebel unit in stronghold if high power
          if (f.power >= 45 && stronghold && state.provinces[stronghold]?.owner === country.id) {
            const rebId = `ARMY_REB_${state.day}_${f.id}`;
            state.armies[rebId] = {
              id: rebId,
              name: `${f.name} Milisleri`,
              ownerId: `REB_${country.id}`,
              provinceId: stronghold,
              targetProvinceId: null,
              moveProgress: 0,
              stance: 'attack',
              unitType: 'militia',
              manpower: 14000,
              morale: 80,
              supply: 90,
              generalId: null,
              isRebelMilitia: true,
              factionId: f.id,
            };
          }
          if (country.isPlayer) {
            news.push({
              id: `n_betrayal_exec_${state.day}_${f.id}`,
              day: state.day,
              dateStr,
              category: 'crisis',
              title: `İHANET GERÇEKLEŞTİ: ${f.name} ("Dönek") Başkaldırdı!`,
              body: `30 günlük sürede önlem alınamadı. Örgüt kalesinde ayaklanma ve sabotaj başlattı.`,
              countryId: country.id,
            });
          }
        }
      }

      // >75% Faction Power Coup Risk!
      if (f.power > 75 && Math.random() < 0.004 && !country.isOppositionMode) {
        const coupRes = executeFactionCoup(state, country.id, f, dateStr);
        if (coupRes) news.push(coupRes);
      }
    }

    // 4. Legitimacy Collapse (<20)
    if (country.legitimacy < 20 && Math.random() < 0.02 && !country.isOppositionMode) {
      country.stability = Math.max(15, country.stability - 12);
      country.unrest = Math.min(100, country.unrest + 18);
      if (country.government === 'republic' || country.government === 'monarchy') {
        country.nextElectionDay = state.day + 1;
      }
    }

    // 5. Regency Council Loyalty Risk (Underage Ruler)
    if (country.regentId && country.throneLoyalty !== undefined) {
      if (Math.random() < 0.025) {
        country.throneLoyalty = Math.max(0, country.throneLoyalty - 0.5);
      }
      if (country.throneLoyalty < 25 && Math.random() < 0.03) {
        // Regent usurps throne!
        country.throneLoyalty = 100;
        const rName = country.regentId === 'marshal' ? 'Mareşal Naip' : 'Başvezir Naip';
        country.government = 'military_dict';
        country.regentId = null;
        const usurpParty = generateRandomPartyName({
          kind: 'coup',
          government: 'military_dict',
          exclude: [country.partyName, ...country.parties.map((p) => p.name)],
        });
        country.partyName = usurpParty;
        country.parties = buildDynamicPartiesSet(country.id, usurpParty, 'military_dict', 'coup');
        if (country.isPlayer) {
          news.push({
            id: `n_usurp_${state.day}`,
            day: state.day,
            dateStr,
            category: 'crisis',
            title: `NAİP DARBESİ: ${rName} Tahtı Gasp Etti!`,
            body: `Taht sadakati %25'in altına düşünce Naip kendi askeri diktatörlüğünü ilan etti.`,
            countryId: country.id,
          });
        }
      }
    }
  }

  return news;
}

function executeFactionCoup(state: GameState, countryId: string, f: Faction, dateStr: string): NewsItem | null {
  const c = state.countries[countryId];
  if (!c) return null;
  const hqCount = Object.values(state.provinces)
    .filter((p) => p.owner === countryId)
    .reduce((acc, p) => acc + (p.buildings.dictatorship_hq || 0), 0);
  const defense = 0.4 + hqCount * 0.12 + (c.economy.spending.intel / 100) * 0.25;
  if (Math.random() < defense) {
    f.power = Math.max(45, f.power - 22);
    f.loyalty = Math.max(15, f.loyalty - 20);
    return {
      id: `n_coup_fail_${state.day}_${f.id}`,
      day: state.day,
      dateStr,
      category: 'politics',
      title: `Darbe Girişimi Bastırıldı (${f.name})`,
      body: `${c.nameTR} güvenlik birimleri %75 güce ulaşan ${f.name} darbesini önledi.`,
      countryId,
    };
  }
  c.government = f.archetype === 'bureaucracy' ? 'military_dict' : 'one_party';
  c.govLockedUntilDay = state.day + 365 * 5;
  const coupParty = generateRandomPartyName({
    kind: 'coup',
    government: c.government,
    exclude: [c.partyName, ...c.parties.map((p) => p.name)],
  });
  c.partyName = coupParty;
  c.parties = buildDynamicPartiesSet(countryId, coupParty, c.government, 'coup');
  c.legitimacy = 42;
  f.power = 65;
  f.loyalty = 85;
  return {
    id: `n_coup_ok_${state.day}_${f.id}`,
    day: state.day,
    dateStr,
    category: 'crisis',
    title: `DARBE: ${f.name} Yönetime El Koydu!`,
    body: `Kontrolsüz güçlenen örgüt hükümeti devirdi ve yeni rejim kurdu.`,
    countryId,
  };
}

export function runElection(state: GameState, countryId: string): NewsItem[] {
  const c = state.countries[countryId];
  if (!c) return [];
  const dateStr = formatGameDate(state);
  c.nextElectionDay = state.day + 365 * 5;

  const leader = state.characters[c.leaderId];
  const oratorBonus = leader?.traits.includes('charismatic_orator') ? 6 : 0;
  const mediaMask = c.mediaControl > 50 ? (c.mediaControl - 50) * 0.25 : 0;

  // Calculate ruling party score
  const rulingShare = Math.max(
    18,
    Math.min(72, 32 + (c.stability - 50) * 0.45 + (c.legitimacy - 50) * 0.25 - (c.economy.inflation - 15) * 0.2 + oratorBonus + mediaMask)
  );

  // Update party popularity
  const opposition = c.parties.filter((p) => !p.isRuling && !p.isBanned);
  const rem = 100 - rulingShare;
  const rulingParty = c.parties.find((p) => p.isRuling) || c.parties[0];
  if (rulingParty) rulingParty.popularity = Math.round(rulingShare);

  let topOpp = opposition[0];
  opposition.forEach((p, idx) => {
    const share = idx === 0 ? rem * 0.55 : (rem * 0.45) / Math.max(1, opposition.length - 1);
    p.popularity = Math.round(share);
    if (!topOpp || p.popularity > topOpp.popularity) topOpp = p;
  });

  if (topOpp && topOpp.popularity > (rulingParty?.popularity || 0)) {
    // Lost election!
    if (c.isPlayer) {
      c.isOppositionMode = true;
      c.oppositionWaitUntilDay = state.day + 365 * 5;
      c.legitimacy = 38;
      return [
        {
          id: `n_elec_lose_${state.day}`,
          day: state.day,
          dateStr,
          category: 'politics',
          title: `SEÇİM KAYBEDİLDİ: Muhalefet Dönemi Başladı!`,
          body: `${topOpp.name} %${topOpp.popularity} oyla iktidara geldi. Siyaset panelinden Darbe, İç Savaş veya 5 Yıl Bekleme seçebilirsiniz.`,
          countryId,
        },
      ];
    } else {
      c.partyName = topOpp.name;
      topOpp.isRuling = true;
      if (rulingParty) rulingParty.isRuling = false;
    }
  } else {
    c.legitimacy = Math.min(100, c.legitimacy + 12);
    if (c.isPlayer) {
      return [
        {
          id: `n_elec_win_${state.day}`,
          day: state.day,
          dateStr,
          category: 'politics',
          title: `SEÇİM ZAFERİ: ${c.partyName} %${Math.round(rulingShare)} ile Yeniden İktidarda!`,
          body: `Halk güven tazeledi (+12 Meşruiyet). Yeni 5 yıllık dönem başladı.`,
          countryId,
        },
      ];
    }
  }
  return [];
}

export function factionAction(
  state: GameState,
  countryId: string,
  factionId: string,
  action: 'bribe' | 'grant_ministry' | 'purge'
): { ok: boolean; msg: string } {
  const c = state.countries[countryId];
  const f = c?.factions.find((x) => x.id === factionId);
  if (!c || !f) return { ok: false, msg: 'Örgüt bulunamadı.' };

  if (action === 'bribe') {
    const cost = 2500;
    if (c.economy.secretTreasury < cost && c.economy.treasury < cost) {
      return { ok: false, msg: 'Yetersiz bakiye (2.500 gerekli).' };
    }
    if (c.economy.secretTreasury >= cost) c.economy.secretTreasury -= cost;
    else c.economy.treasury -= cost;

    f.loyalty = Math.min(100, f.loyalty + 22);
    f.power = Math.min(100, f.power + 6);
    if (f.loyalty >= 42) f.betrayalWarningDays = undefined;
    return { ok: true, msg: `${f.name} örgütüne gizli ödeme yapıldı (+22 Sadakat).` };
  }

  if (action === 'grant_ministry') {
    f.hasMinistry = f.demandedMinistry || 'İçişleri';
    f.loyalty = Math.min(100, f.loyalty + 28);
    f.power = Math.min(100, f.power + 16);
    f.betrayalWarningDays = undefined;
    return {
      ok: true,
      msg: `${f.demandedMinistry || 'Bakanlık'} ${f.name} örgütüne verildi (+28 Sadakat, +16 Güç).`,
    };
  }

  // Temiz Eller / Purge
  if (c.economy.treasury < 3000) return { ok: false, msg: 'Tasfiye operasyonu için 3.000 bütçe gerekli.' };
  c.economy.treasury -= 3000;
  f.power = Math.max(5, f.power - 32);
  f.loyalty = Math.max(0, f.loyalty - 25);
  if (f.power <= 10) {
    f.isPurged = true;
    f.betrayalWarningDays = undefined;
    return { ok: true, msg: `${f.name} tamamen tasfiye edildi!` };
  }
  return { ok: true, msg: `Temiz Eller operasyonu: ${f.name} gücü %${f.power} seviyesine indirildi.` };
}

export function resolveBetrayalIntervention(
  state: GameState,
  countryId: string,
  factionId: string,
  action: 'negotiate' | 'preemptive_strike' | 'replace_leader'
): { ok: boolean; msg: string } {
  const c = state.countries[countryId];
  const f = c?.factions.find((x) => x.id === factionId);
  if (!c || !f) return { ok: false, msg: 'Örgüt bulunamadı.' };

  if (action === 'negotiate') {
    if (c.economy.secretTreasury < 3500) return { ok: false, msg: 'Gizli kasada 3.500 bulunmalı.' };
    c.economy.secretTreasury -= 3500;
    f.loyalty = 65;
    f.betrayalWarningDays = undefined;
    return { ok: true, msg: `${f.name} ile gizli pazarlık yapıldı, ihanet önlendi.` };
  }
  if (action === 'preemptive_strike') {
    f.power = Math.max(10, f.power - 40);
    f.loyalty = 20;
    f.betrayalWarningDays = undefined;
    c.unrest = Math.min(100, c.unrest + 10);
    return { ok: true, msg: `Önleyici şafak baskınıyla ${f.name} hücreleri dağıtıldı.` };
  }
  // replace_leader
  if (c.economy.treasury < 4000) return { ok: false, msg: 'Hazine 4.000 olmalı.' };
  c.economy.treasury -= 4000;
  f.loyalty = 70;
  f.power = Math.max(15, f.power - 15);
  f.betrayalWarningDays = undefined;
  return { ok: true, msg: `${f.name} başına devlet yanlısı yeni başkan atandı.` };
}

export function triggerArtificialCrisis(state: GameState, countryId: string): { ok: boolean; msg: string } {
  const c = state.countries[countryId];
  if (!c || c.isOppositionMode) return { ok: false, msg: 'İktidar yetkisi gerekiyor.' };
  c.ohalUntilDay = state.day + 365;
  c.nextElectionDay = Math.max(c.nextElectionDay, state.day + 365);
  c.legitimacy = Math.max(0, c.legitimacy - 12);
  c.unrest = Math.min(100, c.unrest + 14);
  return { ok: true, msg: 'OHAL ilan edildi! Seçimler 1 yıl ertelendi (-12 Meşruiyet).' };
}

export function banPoliticalParty(state: GameState, countryId: string, partyId: string): { ok: boolean; msg: string } {
  const c = state.countries[countryId];
  const p = c?.parties.find((x) => x.id === partyId);
  if (!c || !p || p.isRuling) return { ok: false, msg: 'Geçersiz parti.' };
  p.isBanned = true;
  c.legitimacy = Math.max(0, c.legitimacy - 10);
  c.unrest = Math.min(100, c.unrest + 12);
  return { ok: true, msg: `${p.name} yargı kararıyla kapatıldı.` };
}

export function oppositionAttemptCoup(
  state: GameState,
  countryId: string,
  bribeSecretAmount: number,
  acceptForeignAid: boolean
): { ok: boolean; msg: string } {
  const c = state.countries[countryId];
  if (!c || !c.isOppositionMode) return { ok: false, msg: 'Muhalefette değilsiniz.' };
  const spend = Math.min(c.economy.secretTreasury, Math.max(0, bribeSecretAmount));
  c.economy.secretTreasury -= spend;

  const bonus = Math.min(0.22, spend / 50000) + (acceptForeignAid ? 0.14 : 0);
  const odds = Math.min(0.85, 0.45 + bonus);

  if (Math.random() < odds) {
    c.isOppositionMode = false;
    c.oppositionWaitUntilDay = undefined;
    c.government = 'military_dict';
    c.govLockedUntilDay = state.day + 365 * 10; // Locked 10 years!
    const coupParty = generateRandomPartyName({
      kind: 'coup',
      government: 'military_dict',
      exclude: [c.partyName, ...c.parties.map((p) => p.name)],
    });
    c.partyName = coupParty;
    c.parties = buildDynamicPartiesSet(countryId, coupParty, 'military_dict', 'coup');
    c.legitimacy = 46;
    c.stability = Math.max(30, c.stability - 12);
    if (acceptForeignAid) {
      c.vassalOf = null;
      c.economy.debt += 15000;
    }
    return {
      ok: true,
      msg: `DARBE BAŞARILI! ${coupParty} yönetiminde Askeri Diktatörlük ilan edildi (Rejim 10 yıl kilitli).`,
    };
  }
  c.economy.secretTreasury = Math.round(c.economy.secretTreasury * 0.5);
  c.legitimacy = Math.max(5, c.legitimacy - 15);
  return {
    ok: false,
    msg: `DARBE BAŞARISIZ! Komutanlar son anda vazgeçti; gizli kasanın yarısına el konuldu.`,
  };
}

export function oppositionStartCivilWar(
  state: GameState,
  countryId: string,
  investSecret: number,
  hireMercenaries: boolean
): { ok: boolean; msg: string } {
  const c = state.countries[countryId];
  if (!c || !c.isOppositionMode) return { ok: false, msg: 'Muhalefette değilsiniz.' };
  const spent = Math.min(c.economy.secretTreasury, Math.max(1000, investSecret));
  c.economy.secretTreasury -= spent;

  const owned = Object.values(state.provinces).filter((p) => p.owner === countryId);
  const splitCount = Math.max(1, Math.floor(owned.length * (0.28 + Math.min(0.25, spent / 60000))));
  const rebelProvs = owned.slice(-splitCount);

  const rebelTag = `REB_${countryId}`;
  c.isOppositionMode = false;
  c.oppositionWaitUntilDay = undefined;
  c.legitimacy = 50;

  const rebelParty = generateRandomPartyName({
    kind: 'civil_war',
    government: c.government,
    exclude: [c.partyName, ...c.parties.map((p) => p.name)],
  });
  const playerCivilWarParty = generateRandomPartyName({
    kind: 'civil_war',
    government: c.government,
    exclude: [rebelParty, c.partyName],
  });
  c.partyName = playerCivilWarParty;
  c.parties = buildDynamicPartiesSet(countryId, playerCivilWarParty, c.government, 'civil_war');

  // Create loyalist/provisional opponent country for civil war with random party name
  const govClone = {
    ...c,
    id: rebelTag,
    nameTR: `${c.nameTR} Geçici Hükümeti`,
    nameEN: `${c.nameEN} Provisional Gov`,
    partyName: rebelParty,
    parties: buildDynamicPartiesSet(rebelTag, rebelParty, c.government, 'civil_war'),
    color: '#991b1b',
    isPlayer: false,
    relations: { [countryId]: { score: -100, atWar: true, allianceUntilDay: 0, nonAggressionUntilDay: 0, militaryAccess: false, embargo: true, casusBelliUntilDay: 0, truceUntilDay: 0, lastEnvoyDay: 0 } },
  };
  state.countries[rebelTag] = govClone;
  c.relations[rebelTag] = {
    score: -100, atWar: true, allianceUntilDay: 0, nonAggressionUntilDay: 0,
    militaryAccess: false, embargo: true, casusBelliUntilDay: 0, truceUntilDay: 0, lastEnvoyDay: 0,
  };

  // Player controls rebel provinces + mercenary/volunteer armies!
  const govProvs = owned.slice(0, owned.length - splitCount);
  for (const gp of govProvs) gp.owner = rebelTag;

  const unitCount = 2 + Math.floor(spent / 12000) + (hireMercenaries ? 2 : 0);
  for (let i = 0; i < unitCount; i++) {
    const p = rebelProvs[i % rebelProvs.length];
    if (!p) continue;
    const aid = `ARMY_CW_${state.day}_${i}`;
    state.armies[aid] = {
      id: aid,
      name: hireMercenaries && i >= unitCount - 2 ? `Paralı Öncü Tugayı ${i + 1}` : `İhtilal Alayı ${i + 1}`,
      ownerId: countryId,
      provinceId: p.id,
      targetProvinceId: null,
      moveProgress: 0,
      stance: 'attack',
      unitType: i % 3 === 0 ? 'armor' : 'infantry',
      manpower: 15000,
      morale: 90,
      supply: 95,
      generalId: null,
    };
  }

  const warId = `WAR_CW_${state.day}_${countryId}`;
  state.wars[warId] = {
    id: warId,
    name: `${c.nameTR} İç Savaşı`,
    attackers: [countryId],
    defenders: [rebelTag],
    startDay: state.day,
    warScore: 0,
    isCivilWar: true,
    targetCountryId: countryId,
  };

  return {
    ok: true,
    msg: `İÇ SAVAŞ BAŞLADI! ${rebelProvs.length} il ve ${unitCount} tugayla başkent üzerine yürüyün!`,
  };
}

export function resolveExileChoice(state: GameState, countryId: string, hostCountryId: string) {
  const c = state.countries[countryId];
  if (!c) return;
  c.isExileMode = true;
  c.exileHostId = hostCountryId;
  state.pendingModals.exileChoice = undefined;
}

export function exileAction(
  state: GameState,
  countryId: string,
  action: 'sleeper_cell' | 'return_invasion'
): { ok: boolean; msg: string } {
  const c = state.countries[countryId];
  if (!c || !c.isExileMode) return { ok: false, msg: 'Sürgünde değilsiniz.' };
  if (action === 'sleeper_cell') {
    if (c.economy.secretTreasury < 3000) return { ok: false, msg: '3.000 gizli kasa gerekli.' };
    c.economy.secretTreasury -= 3000;
    const coreProvs = Object.values(state.provinces).filter((p) => p.core === countryId && p.owner !== countryId);
    for (const p of coreProvs.slice(0, 3)) {
      p.unrest = (p.unrest || 0) + 25;
      p.loyalty = Math.max(0, p.loyalty - 20);
    }
    return { ok: true, msg: 'Anavatandaki uyuyan hücreler sabotaj başlattı!' };
  }
  // Return invasion
  if (c.economy.secretTreasury < 12000) return { ok: false, msg: 'Dönüş çıkarması için 12.000 gizli kasa gerekli.' };
  c.economy.secretTreasury -= 12000;
  c.isExileMode = false;
  const targetProv =
    Object.values(state.provinces).find((p) => p.core === countryId) ||
    Object.values(state.provinces).find((p) => p.owner !== countryId);
  if (targetProv) {
    const prevOwner = targetProv.owner;
    targetProv.owner = countryId;
    for (let i = 0; i < 3; i++) {
      const aid = `ARMY_EX_${state.day}_${i}`;
      state.armies[aid] = {
        id: aid,
        name: `Sürgün Kurtuluş Tümeni ${i + 1}`,
        ownerId: countryId,
        provinceId: targetProv.id,
        targetProvinceId: null,
        moveProgress: 0,
        stance: 'attack',
        unitType: i === 0 ? 'armor' : 'infantry',
        manpower: 16000,
        morale: 95,
        supply: 100,
        generalId: null,
      };
    }
    if (prevOwner && prevOwner !== countryId) {
      c.relations[prevOwner] = {
        score: -100, atWar: true, allianceUntilDay: 0, nonAggressionUntilDay: 0,
        militaryAccess: false, embargo: true, casusBelliUntilDay: 0, truceUntilDay: 0, lastEnvoyDay: 0,
      };
      if (state.countries[prevOwner]) {
        state.countries[prevOwner].relations[countryId] = { ...c.relations[prevOwner] };
      }
      const warId = `WAR_RET_${state.day}`;
      state.wars[warId] = {
        id: warId,
        name: `${c.nameTR} Dönüş Savaşı`,
        attackers: [countryId],
        defenders: [prevOwner],
        startDay: state.day,
        warScore: 0,
      };
    }
  }
  return { ok: true, msg: 'Sürgün ordusu anavatana çıkarma yaptı!' };
}

export function resolveRegencyChoice(
  state: GameState,
  countryId: string,
  regentType: 'cleric' | 'economist' | 'marshal',
  hirePraetorian: boolean
) {
  const c = state.countries[countryId];
  if (!c) return;
  c.regentId = regentType;
  c.throneLoyalty = hirePraetorian ? 90 : 75;
  if (hirePraetorian) {
    c.economy.treasury = Math.max(0, c.economy.treasury - 4000);
  }
  state.pendingModals.regencyChoice = undefined;
}

export function attemptEarlyCoronation(state: GameState, countryId: string): { ok: boolean; msg: string } {
  const c = state.countries[countryId];
  const leader = c ? state.characters[c.leaderId] : null;
  if (!c || !leader || !c.regentId) return { ok: false, msg: 'Naip dönemi aktif değil.' };
  if (leader.age < 16) return { ok: false, msg: 'Erken tahta çıkış için varis en az 16 yaşında olmalı.' };

  if (Math.random() < (c.throneLoyalty || 70) / 100) {
    c.regentId = null;
    c.throneLoyalty = 100;
    return { ok: true, msg: `${leader.name} naibi görevden aldı ve tam yetkiyle tahta oturdu!` };
  }
  c.throneLoyalty = Math.max(10, (c.throneLoyalty || 50) - 25);
  return { ok: false, msg: 'Naip yetki devrini reddetti! Sarayda gerginlik arttı.' };
}

export function appointGeneralFromPool(state: GameState, countryId: string, name: string): Character {
  const id = `GEN_${Date.now()}_${Math.floor(Math.random() * 999)}`;
  const specs: Character['specialty'][] = ['blitzkrieg', 'defense', 'logistics', 'armor', 'charisma'];
  const c: Character = {
    id,
    name,
    age: 34 + Math.floor(Math.random() * 18),
    isAlive: true,
    role: 'general',
    countryId,
    fatherId: null,
    motherId: null,
    spouseId: null,
    childrenIds: [],
    specialty: specs[Math.floor(Math.random() * specs.length)],
    traits: [],
    stats: {
      management: 24,
      admin: 26,
      military: 36 + Math.floor(Math.random() * 14),
      finance: 20,
      diplomacy: 22,
      intrigue: 24,
    },
    ambition: 50,
    opinionOfLeader: 75,
    memories: {},
    dna: generateRandomDNA('male', 'military'),
  };
  state.characters[id] = c;
  return c;
}
