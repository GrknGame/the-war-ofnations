import { ArmyUnit, GameSettings, GameState } from '../types/game';

export type ForeignUnitVisibilityMode = NonNullable<GameSettings['foreignUnitVisibility']>;

interface CachedVisibilityContext {
  revision: number;
  day: number;
  warCount: number;
  viewerId: string;
  enemies: Set<string>;
  coBelligerentAllies: Set<string>;
  adjacentHostileOwners: Set<string>;
  viewerFrontierProvIds: Set<number>;
}

let cachedCtx: CachedVisibilityContext | null = null;

export function bumpVisibilityRevision(state: GameState): void {
  state.visibilityRevision = (state.visibilityRevision || 0) + 1;
}

function getVisibilityContext(state: GameState, viewerCountryId: string): CachedVisibilityContext {
  const rev = state.visibilityRevision || 0;
  const warCount = Object.keys(state.wars).length;
  if (
    cachedCtx &&
    cachedCtx.revision === rev &&
    cachedCtx.day === state.day &&
    cachedCtx.warCount === warCount &&
    cachedCtx.viewerId === viewerCountryId
  ) {
    return cachedCtx;
  }

  const enemies = new Set<string>();
  const coBelligerentAllies = new Set<string>();
  enemies.add(`REB_${viewerCountryId}`);

  for (const war of Object.values(state.wars)) {
    const viewerAtk = war.attackers.includes(viewerCountryId);
    const viewerDef = war.defenders.includes(viewerCountryId);
    if (!viewerAtk && !viewerDef) continue;

    if (viewerAtk) {
      for (const e of war.defenders) enemies.add(e);
      for (const a of war.attackers) {
        if (a !== viewerCountryId) coBelligerentAllies.add(a);
      }
    } else {
      for (const e of war.attackers) enemies.add(e);
      for (const a of war.defenders) {
        if (a !== viewerCountryId) coBelligerentAllies.add(a);
      }
    }
  }

  const viewerC = state.countries[viewerCountryId];
  if (viewerC) {
    for (const [otherId, rel] of Object.entries(viewerC.relations || {})) {
      if (rel.atWar) enemies.add(otherId);
    }
  }

  // Border neighbor tracking for optional 'war_and_border' mode
  const viewerFrontierProvIds = new Set<number>();
  const adjacentHostileOwners = new Set<string>();
  for (const p of Object.values(state.provinces)) {
    const controller = p.occupiedBy || p.owner;
    if (controller !== viewerCountryId) continue;
    viewerFrontierProvIds.add(p.id);
    for (const nId of p.neighbors) {
      const np = state.provinces[nId];
      if (!np) continue;
      viewerFrontierProvIds.add(np.id);
      const nOwner = np.occupiedBy || np.owner;
      if (nOwner !== viewerCountryId) adjacentHostileOwners.add(nOwner);
    }
  }

  cachedCtx = {
    revision: rev,
    day: state.day,
    warCount,
    viewerId: viewerCountryId,
    enemies,
    coBelligerentAllies,
    adjacentHostileOwners,
    viewerFrontierProvIds,
  };
  return cachedCtx;
}

/**
 * Single authoritative unit map visibility check.
 * - Own units are ALWAYS visible.
 * - Default ('war_only'): strictly shows ONLY own units + enemies at active war + co-belligerent war allies.
 *   Neutral/peace/truce/unrelated-war foreign units AND their '?' Fog markers stay completely hidden.
 * - 'war_and_border': adds foreign units physically adjacent to the viewer's controlled provinces.
 * - 'all': reveals all map units (subject to existing Fog rules).
 */
export function isUnitVisibleToPlayer(
  state: GameState,
  unit: Pick<ArmyUnit, 'ownerId' | 'provinceId' | 'targetProvinceId'>,
  viewerCountryId: string,
  mode: ForeignUnitVisibilityMode = 'war_only'
): boolean {
  if (!viewerCountryId) return false;
  if (unit.ownerId === viewerCountryId) return true;
  if (mode === 'all') return true;

  const ctx = getVisibilityContext(state, viewerCountryId);
  if (ctx.enemies.has(unit.ownerId) || ctx.coBelligerentAllies.has(unit.ownerId)) {
    return true;
  }

  if (mode === 'war_and_border') {
    if (ctx.viewerFrontierProvIds.has(unit.provinceId)) return true;
    if (unit.targetProvinceId != null && ctx.viewerFrontierProvIds.has(unit.targetProvinceId)) return true;
  }

  return false;
}

export function sanitizeForeignLocationForNews(
  state: GameState,
  viewerCountryId: string,
  ownerCountryId: string,
  exactProvName: string
): string {
  if (ownerCountryId === viewerCountryId) return exactProvName;
  const ctx = getVisibilityContext(state, viewerCountryId);
  if (ctx.enemies.has(ownerCountryId) || ctx.coBelligerentAllies.has(ownerCountryId)) {
    return exactProvName;
  }
  const c = state.countries[ownerCountryId];
  return c?.region ? `${c.region} sınır hattı` : 'sınır bölgesi';
}
