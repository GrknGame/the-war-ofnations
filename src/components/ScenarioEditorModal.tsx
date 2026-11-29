import React, { useState } from 'react';
import { X, Plus, Zap } from 'lucide-react';
import { CustomEventRule, GameState } from '../types/game';

interface Props {
  state: GameState;
  onClose: () => void;
  onUpdateState: (next: GameState) => void;
}

export const ScenarioEditorModal: React.FC<Props> = ({ state, onClose, onUpdateState }) => {
  const countries = Object.values(state.countries).sort((a, b) => a.rank - b.rank);
  const provinces = Object.values(state.provinces);

  const [selectedProvId, setSelectedProvId] = useState<number>(provinces[0]?.id || 0);
  const [newOwnerId, setNewOwnerId] = useState<string>(state.playerCountryId);

  const [evName, setEvName] = useState('Özel Sınır Krizi');
  const [evProvId, setEvProvId] = useState<number>(provinces[0]?.id || 0);
  const [evOwnerId, setEvOwnerId] = useState<string>('TUR');
  const [evAction, setEvAction] = useState<CustomEventRule['actionType']>('declare_war');
  const [evActor, setEvActor] = useState<string>('RUS');
  const [evTarget, setEvTarget] = useState<string>('TUR');

  const handleTransferProvince = () => {
    const p = state.provinces[selectedProvId];
    if (!p) return;
    const next = { ...state, provinces: { ...state.provinces } };
    next.provinces[selectedProvId] = { ...p, owner: newOwnerId };
    onUpdateState(next);
  };

  const handleAddEvent = () => {
    const rule: CustomEventRule = {
      id: `CEV_${Date.now()}`,
      name: evName,
      triggerProvinceId: evProvId,
      triggerOwnerId: evOwnerId,
      actionType: evAction,
      actorCountryId: evActor,
      targetCountryId: evTarget,
      triggered: false,
    };
    onUpdateState({
      ...state,
      customEvents: [...state.customEvents, rule],
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-700 rounded-lg max-w-3xl w-full max-h-[88vh] overflow-y-auto p-6 space-y-5">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <h3 className="font-display text-lg text-amber-400">Senaryo & Kodsuz Olay Editörü</h3>
          <button onClick={onClose} className="text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Territory Painter */}
        <div className="p-4 rounded bg-slate-950 border border-slate-800 space-y-3">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-300">
            1. Harita Sınırlarını Düzenle (İl Devri)
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
            <select
              value={selectedProvId}
              onChange={(e) => setSelectedProvId(Number(e.target.value))}
              className="bg-slate-900 border border-slate-700 rounded px-2.5 py-2 text-xs text-slate-100"
            >
              {provinces.slice(0, 600).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.owner})
                </option>
              ))}
            </select>
            <select
              value={newOwnerId}
              onChange={(e) => setNewOwnerId(e.target.value)}
              className="bg-slate-900 border border-slate-700 rounded px-2.5 py-2 text-xs text-slate-100"
            >
              {countries.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nameTR} ({c.id})
                </option>
              ))}
            </select>
            <button
              onClick={handleTransferProvince}
              className="px-3 py-2 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs"
            >
              Toprağı Devret
            </button>
          </div>
        </div>

        {/* No-Code Triggered Event Creator */}
        <div className="p-4 rounded bg-slate-950 border border-slate-800 space-y-3">
          <div className="text-xs font-semibold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
            <Zap className="w-3.5 h-3.5" />
            2. Koşullu Senaryo Olayı Ekle ("Eğer X İli Y Ülkesine Geçerse...")
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <input
              value={evName}
              onChange={(e) => setEvName(e.target.value)}
              placeholder="Olay Başlığı"
              className="col-span-2 bg-slate-900 border border-slate-700 rounded px-2.5 py-2 text-slate-100"
            />
            <select
              value={evProvId}
              onChange={(e) => setEvProvId(Number(e.target.value))}
              className="bg-slate-900 border border-slate-700 rounded px-2.5 py-2 text-slate-100"
            >
              {provinces.slice(0, 500).map((p) => (
                <option key={p.id} value={p.id}>
                  İl: {p.name}
                </option>
              ))}
            </select>
            <select
              value={evOwnerId}
              onChange={(e) => setEvOwnerId(e.target.value)}
              className="bg-slate-900 border border-slate-700 rounded px-2.5 py-2 text-slate-100"
            >
              {countries.map((c) => (
                <option key={c.id} value={c.id}>
                  Sahibi Olursa: {c.nameTR}
                </option>
              ))}
            </select>
            <select
              value={evAction}
              onChange={(e) => setEvAction(e.target.value as CustomEventRule['actionType'])}
              className="bg-slate-900 border border-slate-700 rounded px-2.5 py-2 text-slate-100"
            >
              <option value="declare_war">Otomatik Savaş İlan Et</option>
              <option value="spawn_rebellion">Büyük İsyan Başlat</option>
              <option value="grant_aid">+25.000 Dış Yardım Gönder</option>
            </select>
            <div className="flex gap-1">
              <select
                value={evActor}
                onChange={(e) => setEvActor(e.target.value)}
                className="flex-1 bg-slate-900 border border-slate-700 rounded px-2 py-2 text-slate-100"
              >
                {countries.slice(0, 50).map((c) => (
                  <option key={c.id} value={c.id}>
                    Aktör: {c.id}
                  </option>
                ))}
              </select>
              <select
                value={evTarget}
                onChange={(e) => setEvTarget(e.target.value)}
                className="flex-1 bg-slate-900 border border-slate-700 rounded px-2 py-2 text-slate-100"
              >
                {countries.slice(0, 50).map((c) => (
                  <option key={c.id} value={c.id}>
                    Hedef: {c.id}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <button
            onClick={handleAddEvent}
            className="px-4 py-2 rounded bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            Olay Kuralını Ekle
          </button>

          {state.customEvents.length > 0 && (
            <div className="space-y-1 pt-2 border-t border-slate-800">
              {state.customEvents.map((ev) => (
                <div key={ev.id} className="text-xs text-slate-300 flex justify-between py-1">
                  <span>
                    {ev.name} ({ev.actorCountryId} → {ev.targetCountryId})
                  </span>
                  <span className={ev.triggered ? 'text-emerald-400' : 'text-amber-400'}>
                    {ev.triggered ? 'Tetiklendi' : 'Bekliyor'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
