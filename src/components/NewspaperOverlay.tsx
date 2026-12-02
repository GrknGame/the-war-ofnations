import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Anchor, ChevronDown, ChevronUp, MapPin, Newspaper, X } from 'lucide-react';
import { GameState, NewsItem } from '../types/game';
import { formatGameDate } from '../engine/dynasty';
import { getCountryNewspaperProfile } from '../data/worldWaterAndDams';

interface Props {
  state: GameState;
  isOpen: boolean;
  onToggleOpen: () => void;
  onClose: () => void;
  onFocusCountry: (iso3: string) => void;
  onFocusProvince: (pid: number) => void;
  onOpenDiplomacyWith: (countryId: string) => void;
}

const CATEGORY_LABELS_TR: Record<NewsItem['category'], string> = {
  war: 'Savaş & Cephe',
  maritime: 'Denizcilik & Karasuları',
  diplomacy: 'Diplomasi',
  politics: 'İç Siyaset',
  economy: 'Ekonomi',
  intrigue: 'İstihbarat',
  crisis: 'Kriz & Rejim',
};

function isImportantItem(item: NewsItem): boolean {
  return Boolean(
    item.isHeadline ||
      item.category === 'war' ||
      item.category === 'maritime' ||
      item.category === 'crisis' ||
      item.category === 'diplomacy'
  );
}

export const NewspaperOverlay: React.FC<Props> = ({
  state,
  isOpen,
  onToggleOpen,
  onClose,
  onFocusCountry,
  onFocusProvince,
  onOpenDiplomacyWith,
}) => {
  const [filterCat, setFilterCat] = useState<'all' | 'headlines' | 'war' | 'maritime' | 'diplomacy' | 'politics'>('all');
  const [dismissedBannerId, setDismissedBannerId] = useState<string | null>(null);
  const [lastSeenCount, setLastSeenCount] = useState<number>(state.news.length);
  const lastTopHeadlineRef = useRef<string | null>(null);

  const playerC = state.countries[state.playerCountryId];
  const dateStr = formatGameDate(state);
  const paperProfile = getCountryNewspaperProfile(playerC);

  const headlineItems = useMemo(
    () => state.news.filter((n) => isImportantItem(n)),
    [state.news]
  );

  const latestBreaking = useMemo(
    () => state.news.find((n) => n.isHeadline) || headlineItems[0] || null,
    [state.news, headlineItems]
  );

  // Auto-surface compact breaking broadsheet strip on the map when a brand-new headline arrives
  useEffect(() => {
    if (!latestBreaking) return;
    if (lastTopHeadlineRef.current === null) {
      lastTopHeadlineRef.current = latestBreaking.id;
      setDismissedBannerId(latestBreaking.id);
      return;
    }
    if (latestBreaking.id !== lastTopHeadlineRef.current) {
      lastTopHeadlineRef.current = latestBreaking.id;
      setDismissedBannerId(null);
    }
  }, [latestBreaking]);

  useEffect(() => {
    if (isOpen) {
      setLastSeenCount(state.news.length);
      if (latestBreaking) setDismissedBannerId(latestBreaking.id);
    }
  }, [isOpen, state.news.length, latestBreaking]);

  const unreadCount = isOpen ? 0 : Math.max(0, state.news.length - lastSeenCount);
  const myNavalWarnings = (state.navalWarnings || []).filter(
    (w) => w.trespasserCountryId === state.playerCountryId || w.ownerCountryId === state.playerCountryId
  );

  const filteredNews = useMemo(() => {
    if (filterCat === 'all') return state.news;
    if (filterCat === 'headlines') return headlineItems;
    if (filterCat === 'politics') return state.news.filter((n) => n.category === 'politics' || n.category === 'crisis' || n.category === 'intrigue');
    return state.news.filter((n) => n.category === filterCat);
  }, [state.news, headlineItems, filterCat]);

  const leadStory = filteredNews[0] || null;
  const secondaryStories = filteredNews.slice(1, 5);
  const wireStories = filteredNews.slice(5, 22);

  const showBreakingStrip =
    !isOpen &&
    Boolean(latestBreaking) &&
    dismissedBannerId !== latestBreaking?.id &&
    state.tutorialStep < 0;

  return (
    <>
      {/* Compact Map Press Bar + Collapsible Breaking Broadsheet Alert */}
      {state.tutorialStep < 0 && (
      <div className="pointer-events-none fixed top-[60px] left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-1.5 max-w-[92vw]">
        <div className="pointer-events-auto flex items-center gap-1.5 bg-[#12161f]/95 border border-stone-700/80 rounded-lg px-2.5 py-1 shadow-xl">
          <button
            type="button"
            onClick={onToggleOpen}
            className="flex items-center gap-2 text-xs font-medium text-amber-100 hover:text-amber-300 transition whitespace-nowrap shrink-0"
          >
            <Newspaper className="w-3.5 h-3.5 text-amber-400" />
            <span className="font-display tracking-wide font-semibold">Dünya Postası</span>
            <span className="text-[11px] text-stone-400 font-mono-num">
              {unreadCount > 0 ? `${unreadCount} Yeni` : `Sayı #${state.day + 1}`}
            </span>
            {isOpen ? <ChevronUp className="w-3.5 h-3.5 text-stone-400" /> : <ChevronDown className="w-3.5 h-3.5 text-stone-400" />}
          </button>

          {myNavalWarnings.length > 0 && (
            <>
              <span className="text-stone-600" aria-hidden="true">·</span>
              <button
                type="button"
                onClick={onToggleOpen}
                className="flex items-center gap-1 text-[11px] text-orange-300 hover:text-orange-200 font-semibold whitespace-nowrap shrink-0"
              >
                <Anchor className="w-3 h-3" />
                <span>Karasuları Uyarısı ({Math.max(0, myNavalWarnings[0].deadlineDay - state.day)}g)</span>
              </button>
            </>
          )}
        </div>

        {/* Collapsible Breaking Broadsheet Strip on Map */}
        {showBreakingStrip && latestBreaking && (
          <div className="pointer-events-auto w-[460px] max-w-[92vw] bg-[#16181d]/95 border border-amber-500/45 rounded-lg px-3.5 py-2.5 shadow-2xl space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-[10px] text-stone-400">
              <div className="flex items-center gap-1.5 truncate">
                <span className="text-amber-400 font-semibold tracking-wider uppercase">Son Dakika</span>
                <span aria-hidden="true">·</span>
                <span>{CATEGORY_LABELS_TR[latestBreaking.category] || latestBreaking.category}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-num">{latestBreaking.dateStr}</span>
              </div>
              <button
                type="button"
                onClick={() => setDismissedBannerId(latestBreaking.id)}
                title="Kapat"
                className="text-stone-400 hover:text-white p-0.5 shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="font-display text-sm font-bold text-stone-100 leading-snug">
              {latestBreaking.title}
            </div>
            <p className="text-[11px] text-stone-300 leading-relaxed line-clamp-2">
              {latestBreaking.body}
            </p>
            <div className="flex items-center justify-end gap-2 pt-0.5">
              {latestBreaking.countryId && state.countries[latestBreaking.countryId] && (
                <button
                  type="button"
                  onClick={() => onFocusCountry(latestBreaking.countryId!)}
                  className="px-2.5 py-1 rounded bg-stone-800 hover:bg-stone-700 text-stone-200 text-[11px] font-medium whitespace-nowrap shrink-0"
                >
                  Bölgeye Odaklan
                </button>
              )}
              <button
                type="button"
                onClick={onToggleOpen}
                className="px-3 py-1 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 text-[11px] font-semibold whitespace-nowrap shrink-0"
              >
                Gazeteyi Aç
              </button>
            </div>
          </div>
        )}
      </div>
      )}

      {/* Expanded Broadsheet Newspaper Overlay */}
      {isOpen && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/65 p-4 pointer-events-auto">
          <div className="w-full max-w-4xl max-h-[84vh] flex flex-col bg-[#12141a] border border-stone-700/80 rounded-xl shadow-2xl overflow-hidden text-stone-200">
            {/* Editorial Masthead */}
            <header className="px-6 pt-5 pb-3.5 border-b border-stone-800 space-y-3 bg-[#151820]">
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-[11px] text-stone-400 font-mono-num">
                    <span>Sayı #{state.day + 1}</span>
                    <span aria-hidden="true">·</span>
                    <span>{dateStr}</span>
                    <span aria-hidden="true">·</span>
                    <span>{paperProfile.tagline} · {paperProfile.toneLabel}</span>
                  </div>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-wide text-amber-100">
                    {paperProfile.masthead}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3 py-1.5 rounded border border-stone-700 bg-stone-900 hover:bg-stone-800 text-stone-200 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                  Kapat
                </button>
              </div>

              {/* Filter Tabs */}
              <div className="flex flex-wrap items-center gap-1 pt-1">
                {(
                  [
                    ['all', 'Tüm Haberler'],
                    ['headlines', 'Manşetler'],
                    ['war', 'Savaş'],
                    ['maritime', 'Denizcilik'],
                    ['diplomacy', 'Diplomasi'],
                    ['politics', 'İç Siyaset'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setFilterCat(key)}
                    className={`px-3 py-1.5 rounded text-xs font-medium transition whitespace-nowrap shrink-0 ${
                      filterCat === key
                        ? 'bg-amber-500 text-slate-950 font-semibold'
                        : 'text-stone-300 hover:bg-stone-800'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </header>

            {/* Broadsheet Body */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {/* Active Naval Territorial Waters Crises */}
              {myNavalWarnings.length > 0 && (
                <section className="p-4 rounded-lg bg-orange-950/35 border border-orange-500/45 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-semibold text-orange-200">
                      <Anchor className="w-4 h-4 text-orange-400" />
                      <span>Aktif Karasuları Krizleri ({myNavalWarnings.length})</span>
                    </div>
                    <span className="text-[11px] text-orange-300/90">
                      Süre dolmadan çekilin veya Askeri Geçiş / İttifak imzalayın
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {myNavalWarnings.map((w) => {
                      const remDays = Math.max(0, w.deadlineDay - state.day);
                      const otherId =
                        w.trespasserCountryId === state.playerCountryId ? w.ownerCountryId : w.trespasserCountryId;
                      const otherName = state.countries[otherId]?.nameTR || otherId;
                      return (
                        <div
                          key={w.id}
                          className="p-3 rounded bg-slate-950/75 border border-stone-800 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0 space-y-0.5">
                            <div className="text-xs font-semibold text-stone-100 truncate">
                              {otherName} · {w.provinceName}
                            </div>
                            <div className="text-[11px] text-orange-300 font-mono-num">
                              Kalan Süre: {remDays} gün
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                onFocusProvince(w.provinceId);
                                onClose();
                              }}
                              className="px-2.5 py-1 rounded bg-stone-800 hover:bg-stone-700 text-stone-200 text-[11px] whitespace-nowrap shrink-0"
                            >
                              Konum
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                onOpenDiplomacyWith(otherId);
                                onClose();
                              }}
                              className="px-2.5 py-1 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-[11px] whitespace-nowrap shrink-0"
                            >
                              Diplomasi
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* Lead Story (Manşet) */}
              {leadStory ? (
                <article className="pb-5 border-b border-stone-800 space-y-2.5">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-stone-400">
                    <span className="text-amber-400 font-semibold">Günün Manşeti</span>
                    {leadStory.newspaperMasthead && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-stone-300 font-medium">{leadStory.newspaperMasthead}</span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span>{CATEGORY_LABELS_TR[leadStory.category] || leadStory.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-num">{leadStory.dateStr}</span>
                  </div>
                  <h3 className="font-display text-xl sm:text-2xl font-bold text-stone-50 leading-snug">
                    {leadStory.title}
                  </h3>
                  <p className="text-sm text-stone-300 leading-relaxed max-w-3xl">
                    {leadStory.body}
                  </p>
                  {leadStory.countryId && state.countries[leadStory.countryId] && (
                    <div className="pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          onFocusCountry(leadStory.countryId!);
                          onClose();
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded bg-stone-800 hover:bg-stone-700 text-xs text-amber-200 whitespace-nowrap shrink-0"
                      >
                        <MapPin className="w-3.5 h-3.5" />
                        <span>{state.countries[leadStory.countryId].nameTR} Haritada Göster</span>
                      </button>
                    </div>
                  )}
                </article>
              ) : (
                <div className="py-10 text-center text-sm text-stone-400">
                  Bu kategoride henüz yayımlanmış haber bulunmuyor.
                </div>
              )}

              {/* Secondary Dispatches (2-column Broadsheet Grid) */}
              {secondaryStories.length > 0 && (
                <section className="grid grid-cols-1 md:grid-cols-2 gap-5 pb-5 border-b border-stone-800">
                  {secondaryStories.map((item) => (
                    <article key={item.id} className="space-y-1.5">
                      <div className="flex items-center gap-2 text-[11px] text-stone-400">
                        <span className="text-amber-300/90 font-medium">
                          {CATEGORY_LABELS_TR[item.category] || item.category}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-num">{item.dateStr}</span>
                      </div>
                      <h4 className="font-display text-base font-semibold text-stone-100 leading-snug">
                        {item.title}
                      </h4>
                      <p className="text-xs text-stone-300 leading-relaxed">
                        {item.body}
                      </p>
                    </article>
                  ))}
                </section>
              )}

              {/* Wire Archive List */}
              {wireStories.length > 0 && (
                <section className="space-y-2">
                  <div className="text-xs font-semibold text-stone-400">Telgraf & Arşiv Bülteni</div>
                  <div className="divide-y divide-stone-800/80">
                    {wireStories.map((item) => (
                      <div key={item.id} className="py-2 flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1">
                        <div className="text-xs text-stone-200 font-medium">{item.title}</div>
                        <div className="flex items-center gap-2 text-[11px] text-stone-400 shrink-0">
                          <span>{CATEGORY_LABELS_TR[item.category] || item.category}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-num">{item.dateStr}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
