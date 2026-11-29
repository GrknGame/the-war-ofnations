import React, { useMemo, useState } from 'react';
import { Move, RotateCcw, Save, Search, Trash2, X } from 'lucide-react';
import { GameState } from '../types/game';
import { EditLabelTarget } from './WorldMapCanvas';
import { LabelCoord } from '../network/mapLabelsApi';

interface Props {
  state: GameState;
  filter: 'both' | 'countries' | 'provinces';
  countryOverrides: Record<string, LabelCoord>;
  provinceOverrides: Record<number, LabelCoord>;
  selectedTarget: EditLabelTarget;
  dirty: boolean;
  saving: boolean;
  statusMsg: string | null;
  onChangeFilter: (f: 'both' | 'countries' | 'provinces') => void;
  onSelectTarget: (t: EditLabelTarget) => void;
  onUpdateCoord: (t: NonNullable<EditLabelTarget>, x: number, y: number) => void;
  onResetTarget: (t: NonNullable<EditLabelTarget>) => void;
  onSaveDatabase: () => void;
  onResetAll: () => void;
  onFocusCountry: (iso3: string) => void;
  onFocusProvince: (pid: number) => void;
  onClose: () => void;
}

export const MapLabelEditorPanel: React.FC<Props> = ({
  state,
  filter,
  countryOverrides,
  provinceOverrides,
  selectedTarget,
  dirty,
  saving,
  statusMsg,
  onChangeFilter,
  onSelectTarget,
  onUpdateCoord,
  onResetTarget,
  onSaveDatabase,
  onResetAll,
  onFocusCountry,
  onFocusProvince,
  onClose,
}) => {
  const [query, setQuery] = useState('');
  const [confirmResetAll, setConfirmResetAll] = useState(false);

  const searchResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return { countries: [], provinces: [] };

    const countries =
      filter === 'provinces'
        ? []
        : Object.values(state.countries)
            .filter(
              (c) =>
                !c.id.startsWith('REB_') &&
                (c.nameTR.toLowerCase().includes(q) ||
                  c.nameEN.toLowerCase().includes(q) ||
                  c.id.toLowerCase().includes(q))
            )
            .sort((a, b) => a.globalRank - b.globalRank)
            .slice(0, 6);

    const provinces =
      filter === 'countries'
        ? []
        : Object.values(state.provinces)
            .filter((p) => p.name.toLowerCase().includes(q) || p.code.toLowerCase().includes(q))
            .slice(0, 8);

    return { countries, provinces };
  }, [query, filter, state.countries, state.provinces]);

  const selectedInfo = useMemo(() => {
    if (!selectedTarget) return null;
    if (selectedTarget.kind === 'country') {
      const c = state.countries[selectedTarget.id];
      if (!c) return null;
      const ov = countryOverrides[c.id];
      return {
        label: c.customName || c.nameTR,
        sub: `${c.iso2 || c.id} · Ülke Etiketi`,
        x: ov?.x,
        y: ov?.y,
        hasOverride: Boolean(ov),
      };
    } else {
      const p = state.provinces[selectedTarget.id];
      if (!p) return null;
      const ov = provinceOverrides[p.id];
      const owner = state.countries[p.owner];
      return {
        label: p.name,
        sub: `${owner?.nameTR || p.owner} · İl / Eyalet`,
        x: ov?.x ?? p.labelX ?? p.cx,
        y: ov?.y ?? p.labelY ?? p.cy,
        hasOverride: Boolean(ov || p.labelX !== undefined),
      };
    }
  }, [selectedTarget, state.countries, state.provinces, countryOverrides, provinceOverrides]);

  const countryCount = Object.keys(countryOverrides).length;
  const provCount = Object.keys(provinceOverrides).length;

  return (
    <aside className="pointer-events-auto w-80 max-w-[90vw] max-h-[75vh] flex flex-col bg-slate-950/95 border border-amber-500/50 rounded-lg shadow-2xl text-xs overflow-hidden">
      <div className="px-3.5 py-2.5 border-b border-slate-800 flex items-center justify-between gap-2 bg-slate-900/90">
        <div className="flex items-center gap-1.5 min-w-0">
          <Move className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span className="font-display font-bold text-amber-400 truncate">Harita Etiket Düzenleyici</span>
        </div>
        <button onClick={onClose} title="Düzenleyiciyi Kapat" className="text-slate-400 hover:text-white p-0.5 rounded">
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-3 space-y-3 overflow-y-auto">
        <div className="p-2 rounded bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-200 leading-snug">
          Haritadaki ülke ve (2.6x+ yakında) il isimlerini sürükleyip bırakarak yeni konumuna taşıyın, ardından veritabanına kaydedin.
        </div>

        {/* Filter */}
        <div className="grid grid-cols-3 gap-1 text-[11px]">
          {(
            [
              ['both', 'Tümü'],
              ['countries', 'Ülkeler'],
              ['provinces', 'İl & Eyalet'],
            ] as const
          ).map(([key, lbl]) => (
            <button
              key={key}
              onClick={() => onChangeFilter(key)}
              className={`py-1.5 rounded border font-medium transition ${
                filter === key
                  ? 'bg-amber-500 text-slate-950 border-amber-400 font-bold'
                  : 'bg-slate-900 border-slate-800 text-slate-300 hover:bg-slate-800'
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>

        {/* Search & Focus */}
        <div className="space-y-1.5">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-2" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Ülke veya il ara ve odaklan..."
              className="w-full bg-slate-900 border border-slate-700 rounded pl-8 pr-2.5 py-1.5 text-[11px] text-slate-100 focus:outline-none focus:border-amber-500"
            />
          </div>

          {(searchResults.countries.length > 0 || searchResults.provinces.length > 0) && (
            <div className="max-h-36 overflow-y-auto rounded bg-slate-900 border border-slate-800 divide-y divide-slate-800/70">
              {searchResults.countries.map((c) => (
                <button
                  key={c.id}
                  onClick={() => {
                    onSelectTarget({ kind: 'country', id: c.id });
                    onFocusCountry(c.id);
                  }}
                  className="w-full text-left px-2.5 py-1.5 hover:bg-slate-800 flex justify-between items-center"
                >
                  <span className="text-slate-100 font-medium truncate">{c.nameTR}</span>
                  <span className="text-[10px] text-amber-400 font-mono-num shrink-0 ml-1">ÜLKE · {c.id}</span>
                </button>
              ))}
              {searchResults.provinces.map((p) => (
                <button
                  key={p.id}
                  onClick={() => {
                    onSelectTarget({ kind: 'province', id: p.id });
                    onFocusProvince(p.id);
                  }}
                  className="w-full text-left px-2.5 py-1.5 hover:bg-slate-800 flex justify-between items-center"
                >
                  <span className="text-slate-100 truncate">{p.name}</span>
                  <span className="text-[10px] text-sky-400 font-mono-num shrink-0 ml-1">
                    {state.countries[p.owner]?.iso2 || p.owner} · İL
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Selected Label Coordinate Fine-Tuning */}
        <div className="p-2.5 rounded bg-slate-900 border border-slate-800 space-y-2">
          {selectedTarget && selectedInfo ? (
            <>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-semibold text-amber-300 truncate">{selectedInfo.label}</div>
                  <div className="text-[10px] text-slate-400">{selectedInfo.sub}</div>
                </div>
                {selectedInfo.hasOverride && (
                  <button
                    onClick={() => onResetTarget(selectedTarget)}
                    title="Varsayılan konuma döndür"
                    className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-[10px] text-slate-300 flex items-center gap-1 shrink-0"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Sıfırla
                  </button>
                )}
              </div>

              {selectedInfo.x !== undefined && selectedInfo.y !== undefined ? (
                <div className="grid grid-cols-2 gap-2 font-mono-num">
                  <label className="space-y-0.5">
                    <span className="text-[10px] text-slate-400 block">X Koordinatı</span>
                    <input
                      type="number"
                      step={0.5}
                      min={0}
                      max={2200}
                      value={selectedInfo.x}
                      onChange={(e) => {
                        const nx = Number(e.target.value);
                        if (Number.isFinite(nx)) {
                          onUpdateCoord(selectedTarget, nx, selectedInfo.y!);
                        }
                      }}
                      className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1 text-[11px] text-slate-100"
                    />
                  </label>
                  <label className="space-y-0.5">
                    <span className="text-[10px] text-slate-400 block">Y Koordinatı</span>
                    <input
                      type="number"
                      step={0.5}
                      min={0}
                      max={1100}
                      value={selectedInfo.y}
                      onChange={(e) => {
                        const ny = Number(e.target.value);
                        if (Number.isFinite(ny)) {
                          onUpdateCoord(selectedTarget, selectedInfo.x!, ny);
                        }
                      }}
                      className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1 text-[11px] text-slate-100"
                    />
                  </label>
                </div>
              ) : (
                <div className="text-[10px] text-slate-400">
                  İnce ayar için etiketi harita üzerinde sürükleyin.
                </div>
              )}
            </>
          ) : (
            <div className="text-[11px] text-slate-400 text-center py-1">
              Düzenlemek için haritadaki bir ülke veya il etiketine dokunup sürükleyin.
            </div>
          )}
        </div>

        {/* Summary & Save Actions */}
        <div className="p-2.5 rounded bg-slate-900 border border-slate-800 space-y-2">
          <div className="flex justify-between items-center text-[11px] font-mono-num">
            <span className="text-slate-400">Özel Etiketler:</span>
            <span className="text-sky-300 font-semibold">
              {countryCount} Ülke · {provCount} İl
            </span>
          </div>

          {statusMsg && (
            <div className="px-2 py-1 rounded bg-emerald-950/70 border border-emerald-600/50 text-[11px] text-emerald-300">
              {statusMsg}
            </div>
          )}

          <button
            onClick={onSaveDatabase}
            disabled={saving}
            className="w-full py-2 px-3 rounded bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-semibold flex items-center justify-center gap-1.5"
          >
            <Save className="w-3.5 h-3.5" />
            {saving ? 'Kaydediliyor...' : dirty ? 'Değişiklikleri Veritabanına Kaydet *' : 'Veritabanına Kaydet'}
          </button>

          {!confirmResetAll ? (
            <button
              onClick={() => setConfirmResetAll(true)}
              disabled={countryCount === 0 && provCount === 0}
              className="w-full py-1.5 px-3 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-rose-300 text-[11px] flex items-center justify-center gap-1.5"
            >
              <Trash2 className="w-3 h-3" />
              Tüm Özel Konumları Sıfırla
            </button>
          ) : (
            <div className="grid grid-cols-2 gap-1.5">
              <button
                onClick={() => {
                  onResetAll();
                  setConfirmResetAll(false);
                }}
                className="py-1.5 rounded bg-rose-700 hover:bg-rose-600 text-white font-semibold text-[11px]"
              >
                Evet, Sıfırla
              </button>
              <button
                onClick={() => setConfirmResetAll(false)}
                className="py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px]"
              >
                Vazgeç
              </button>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
};
