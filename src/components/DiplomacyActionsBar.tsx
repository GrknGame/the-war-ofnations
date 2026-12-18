import React, { useMemo, useState } from 'react';
import { AlertTriangle, Lock, X } from 'lucide-react';
import {
  DiplomaticActionDescriptor,
  DiplomaticActionId,
  GameState,
  Language,
} from '../types/game';
import {
  breakTreaty,
  executeDiplomacyAction,
  getDiplomacyActions,
  getDiplomaticState,
} from '../engine/diplomacy';
import { triggerContextualLeaderDialogue } from '../engine/leaderDialogues';
import { getCountryNameIntl, t } from '../i18n/translations';
import { ActionButton, StatusBadge, StatusTone } from './ui/DesignPrimitives';

export interface DiplomacyActionsBarProps {
  state: GameState;
  targetCountryId: string;
  context?: 'diplomacy' | 'country_info' | 'military' | 'agreements' | 'council';
  lang?: Language;
  compact?: boolean;
  mutate: (fn: (draft: GameState) => string | void) => void;
  onOpenPeace?: (warId: string) => void;
  onRequestWarModal?: (targetId: string) => void;
}

const CONTEXT_ACTION_ALLOWLIST: Record<NonNullable<DiplomacyActionsBarProps['context']>, DiplomaticActionId[] | null> = {
  diplomacy: null,
  country_info: null,
  military: ['impose_arms_embargo', 'lift_arms_embargo', 'propose_peace', 'declare_war'],
  agreements: [
    'improve_relations',
    'stop_improve_relations',
    'propose_nap',
    'break_nap',
    'propose_alliance',
    'break_alliance',
    'impose_sanction',
    'lift_sanction',
    'close_military_base',
  ],
  council: [
    'improve_relations',
    'stop_improve_relations',
    'propose_nap',
    'break_nap',
    'propose_alliance',
    'break_alliance',
    'impose_sanction',
    'lift_sanction',
    'impose_arms_embargo',
    'lift_arms_embargo',
    'propose_peace',
    'declare_war',
  ],
};

function mapVariant(
  v: DiplomaticActionDescriptor['variant']
): 'primary' | 'secondary' | 'danger' | 'success' | 'ghost' {
  if (v === 'primary') return 'primary';
  if (v === 'danger' || v === 'warning') return 'danger';
  if (v === 'success') return 'success';
  return 'secondary';
}

export const DiplomacyActionsBar: React.FC<DiplomacyActionsBarProps> = ({
  state,
  targetCountryId,
  context = 'diplomacy',
  lang = 'tr',
  compact = false,
  mutate,
  onOpenPeace,
  onRequestWarModal,
}) => {
  const [pendingConfirm, setPendingConfirm] = useState<DiplomaticActionDescriptor | null>(null);
  const [mutualEnd, setMutualEnd] = useState(false);

  const playerC = state.countries[state.playerCountryId];
  const targetC = state.countries[targetCountryId];

  const ds = useMemo(() => {
    if (!playerC || !targetC || playerC.id === targetC.id) return null;
    return getDiplomaticState(state, playerC.id, targetC.id);
  }, [state, playerC, targetC]);

  const actions = useMemo(() => {
    if (!playerC || !targetC || playerC.id === targetC.id) return [];
    const engineCtx =
      context === 'military'
        ? 'military'
        : context === 'agreements'
        ? 'agreements'
        : context === 'council'
        ? 'council'
        : 'general';
    const raw = getDiplomacyActions(state, playerC.id, targetC.id, engineCtx);
    const allow = CONTEXT_ACTION_ALLOWLIST[context];
    if (!allow) return raw;
    return raw.filter((a) => allow.includes(a.id));
  }, [state, playerC, targetC, context]);

  if (!playerC || !targetC || !ds || playerC.id === targetC.id) return null;

  const activeWar = Object.values(state.wars || {}).find(
    (w) =>
      (w.attackers.includes(playerC.id) && w.defenders.includes(targetC.id)) ||
      (w.defenders.includes(playerC.id) && w.attackers.includes(targetC.id))
  );

  const statusChips: Array<{ key: string; tone: StatusTone; text: string }> = [];
  if (ds.atWar) statusChips.push({ key: 'war', tone: 'danger', text: t(lang, 'dipChipAtWar') });
  if (ds.hasAlliance)
    statusChips.push({
      key: 'ally',
      tone: 'success',
      text: `${t(lang, 'dipChipAlliance')} · ${ds.allianceDaysLeft}g`,
    });
  if (ds.hasNap)
    statusChips.push({
      key: 'nap',
      tone: 'info',
      text: `${t(lang, 'dipChipNap')} · ${ds.napDaysLeft}g`,
    });
  if (ds.napNoticeDaysLeft > 0)
    statusChips.push({
      key: 'nap_notice',
      tone: 'warning',
      text: `${t(lang, 'dipChipNapNotice')} · ${ds.napNoticeDaysLeft}g`,
    });
  if (ds.hasTruce)
    statusChips.push({
      key: 'truce',
      tone: 'warning',
      text: `${t(lang, 'dipChipTruce')} · ${ds.truceDaysLeft}g`,
    });
  if (ds.accessReceived)
    statusChips.push({ key: 'acc_in', tone: 'info', text: t(lang, 'dipChipAccessReceived') });
  if (ds.accessGiven)
    statusChips.push({ key: 'acc_out', tone: 'info', text: t(lang, 'dipChipAccessGiven') });
  if (ds.accessWithdrawalDaysLeft > 0)
    statusChips.push({
      key: 'acc_w',
      tone: 'warning',
      text: `Çekilme · ${ds.accessWithdrawalDaysLeft}g`,
    });
  if (ds.sanctionedByMe)
    statusChips.push({ key: 'sanc', tone: 'warning', text: t(lang, 'dipChipSanctioned') });
  if (ds.armsEmbargoByMe)
    statusChips.push({ key: 'arms', tone: 'danger', text: t(lang, 'dipChipArmsEmbargo') });
  if (ds.cbActive)
    statusChips.push({ key: 'cb', tone: 'warning', text: t(lang, 'dipChipCbReady') });
  else if (ds.cbBuilding)
    statusChips.push({ key: 'cb_b', tone: 'neutral', text: `CB %${ds.cbProgress}` });

  const warAction = actions.find((a) => a.id === 'declare_war');

  const handleActionClick = (act: DiplomaticActionDescriptor) => {
    if (act.disabled) return;
    if (act.id === 'propose_peace') {
      if (activeWar && onOpenPeace) {
        onOpenPeace(activeWar.id);
        return;
      }
      mutate((d) => executeDiplomacyAction(d, playerC.id, targetC.id, 'propose_peace').msg);
      return;
    }
    if (act.id === 'declare_war' && onRequestWarModal) {
      onRequestWarModal(targetC.id);
      return;
    }
    if (act.requiresConfirm) {
      setMutualEnd(false);
      setPendingConfirm(act);
      return;
    }
    mutate((d) => {
      const res = executeDiplomacyAction(d, playerC.id, targetC.id, act.id);
      if (res.ok) {
        triggerContextualLeaderDialogue(
          d,
          act.id === 'impose_sanction' || act.id === 'build_cb' ? 'war_crisis' : 'diplomatic_action',
          targetC.id,
          { actionId: act.id, lang }
        );
      }
      return res.msg;
    });
  };

  return (
    <div className="space-y-2">
      {statusChips.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {statusChips.map((ch) => (
            <StatusBadge key={ch.key} tone={ch.tone}>
              {ch.text}
            </StatusBadge>
          ))}
        </div>
      )}

      <div className={`grid ${compact ? 'grid-cols-2' : 'grid-cols-2'} gap-1.5`}>
        {actions.map((act) => {
          const translated = t(lang, act.labelKey as any);
          const baseLabel =
            translated && translated !== act.labelKey ? translated : act.fallbackLabel;
          const label =
            act.progressPct !== undefined && !baseLabel.includes('%')
              ? `${baseLabel} (%${act.progressPct})`
              : baseLabel;
          const isWarn = act.variant === 'warning';
          return (
            <button
              key={act.id}
              type="button"
              disabled={act.disabled}
              title={act.disabledReason || label}
              onClick={() => handleActionClick(act)}
              className={`px-2 py-1.5 rounded-lg border text-[11px] font-semibold flex items-center justify-center gap-1 transition leading-tight text-center ${
                act.disabled
                  ? 'bg-slate-900/70 border-slate-800 text-slate-500 cursor-not-allowed opacity-70'
                  : act.id === 'declare_war'
                  ? 'bg-rose-700 hover:bg-rose-600 border-rose-500 text-white'
                  : act.variant === 'success'
                  ? 'bg-emerald-700/80 hover:bg-emerald-600 border-emerald-500/50 text-white'
                  : act.variant === 'primary'
                  ? 'bg-amber-500 hover:bg-amber-400 border-amber-400 text-slate-950'
                  : act.variant === 'danger'
                  ? 'bg-rose-900/80 hover:bg-rose-800 border-rose-500/50 text-rose-100'
                  : isWarn
                  ? 'bg-amber-950/60 hover:bg-amber-900/70 border-amber-500/40 text-amber-200'
                  : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-100'
              }`}
            >
              {act.disabled && <Lock className="w-3 h-3 shrink-0 text-slate-400" />}
              <span className="truncate">{label}</span>
            </button>
          );
        })}
      </div>

      {warAction?.disabled && warAction.disabledReason && (
        <div className="px-2 py-1.5 rounded bg-slate-950 border border-slate-800 text-[10px] text-amber-300 flex items-start gap-1.5">
          <Lock className="w-3 h-3 shrink-0 mt-0.5 text-amber-400" />
          <span>{warAction.disabledReason}</span>
        </div>
      )}

      {pendingConfirm && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/80 p-4">
          <div className="w-full max-w-md rounded-xl bg-[#0f172a] border border-slate-700 shadow-2xl overflow-hidden text-xs">
            <div className="px-4 py-3 bg-[#131c31] border-b border-slate-800 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-semibold text-amber-300">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{pendingConfirm.confirmTitle || t(lang, 'dipConfirmTitle')}</span>
              </div>
              <button
                type="button"
                onClick={() => setPendingConfirm(null)}
                className="text-slate-400 hover:text-white p-0.5 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-3">
              <div className="text-slate-300">
                {getCountryNameIntl(targetC, lang)} ({targetC.id})
              </div>
              {pendingConfirm.confirmPreview && pendingConfirm.confirmPreview.length > 0 && (
                <ul className="space-y-1.5 rounded-lg bg-slate-950 border border-slate-800 p-3 text-[11px] text-slate-300">
                  {pendingConfirm.confirmPreview.map((line, i) => (
                    <li key={i} className="flex items-start gap-1.5">
                      <span className="text-amber-400 mt-0.5">•</span>
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
              )}

              {(pendingConfirm.id === 'break_nap' || pendingConfirm.id === 'break_alliance') && (
                <label className="flex items-center gap-2 p-2.5 rounded-lg bg-slate-900 border border-slate-800 cursor-pointer text-[11px] text-slate-200">
                  <input
                    type="checkbox"
                    checked={mutualEnd}
                    onChange={(e) => setMutualEnd(e.target.checked)}
                    className="accent-amber-500"
                  />
                  <span>{t(lang, 'dipMutualEnd')}</span>
                </label>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <ActionButton
                  size="sm"
                  variant="secondary"
                  onClick={() => setPendingConfirm(null)}
                >
                  {t(lang, 'dipConfirmCancel')}
                </ActionButton>
                <ActionButton
                  size="sm"
                  variant={mapVariant(pendingConfirm.variant)}
                  onClick={() => {
                    const act = pendingConfirm;
                    const useMutual = mutualEnd;
                    setPendingConfirm(null);
                    mutate((d) => {
                      if (
                        useMutual &&
                        (act.id === 'break_nap' || act.id === 'break_alliance')
                      ) {
                        const br = breakTreaty(d, playerC.id, targetC.id, act.id, { mutual: true });
                        if (br.ok) {
                          triggerContextualLeaderDialogue(d, 'diplomatic_action', targetC.id, { actionId: act.id, lang });
                        }
                        return br.msg;
                      }
                      const res = executeDiplomacyAction(d, playerC.id, targetC.id, act.id);
                      if (res.openPeaceModal && activeWar && onOpenPeace) {
                        onOpenPeace(activeWar.id);
                      } else if (res.ok) {
                        triggerContextualLeaderDialogue(
                          d,
                          act.id === 'impose_sanction' || act.id === 'build_cb' ? 'war_crisis' : 'diplomatic_action',
                          targetC.id,
                          { actionId: act.id, lang }
                        );
                      }
                      return res.msg;
                    });
                  }}
                >
                  {t(lang, 'dipConfirmProceed')}
                </ActionButton>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
