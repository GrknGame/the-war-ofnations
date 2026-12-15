export interface PerfSampleEntry {
  name: string;
  category: string;
  lastMs: number;
  maxMs: number;
  avgMs: number;
  count: number;
  runsWhilePaused?: boolean;
}

export interface PerfStore {
  clicks: Array<{ target: string; fnName: string; durationMs: number; ts: number }>;
  longTasks: Array<{ entryType: string; durationMs: number; source: string; ts: number }>;
  samples: Record<string, PerfSampleEntry>;
}

declare global {
  interface Window {
    __TWON_PERF__?: PerfStore;
  }
}

function getStore(): PerfStore {
  if (typeof window === 'undefined') {
    return { clicks: [], longTasks: [], samples: {} };
  }
  if (!window.__TWON_PERF__) {
    window.__TWON_PERF__ = { clicks: [], longTasks: [], samples: {} };
  }
  return window.__TWON_PERF__;
}

function isPerfConsoleDebugEnabled(): boolean {
  try {
    return typeof window !== 'undefined' && window.localStorage?.getItem('twon_debug_perf') === '1';
  } catch {
    return false;
  }
}

export function recordPerfSample(
  category: string,
  name: string,
  durationMs: number,
  runsWhilePaused = false
) {
  const store = getStore();
  const key = `${category}:${name}`;
  const prev = store.samples[key];
  if (!prev) {
    store.samples[key] = {
      name,
      category,
      lastMs: durationMs,
      maxMs: durationMs,
      avgMs: durationMs,
      count: 1,
      runsWhilePaused,
    };
  } else {
    const count = prev.count + 1;
    prev.lastMs = durationMs;
    if (durationMs > prev.maxMs) prev.maxMs = durationMs;
    prev.avgMs = prev.avgMs + (durationMs - prev.avgMs) / count;
    prev.count = count;
    if (runsWhilePaused) prev.runsWhilePaused = true;
  }
}

export function describeElementTarget(target: EventTarget | null): string {
  if (!(target instanceof Element)) return 'unknown';
  const btn = target.closest('button, a, [role="button"], select, input, canvas') || target;
  const title = btn.getAttribute('title') || btn.getAttribute('aria-label');
  const txt = (btn.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 48);
  const tag = btn.tagName.toLowerCase();
  if (title && txt) return `${title} (${txt})`;
  if (title) return title;
  if (txt) return `${tag}:${txt}`;
  return btn.id ? `${tag}#${btn.id}` : tag;
}

export function measureSync<T>(
  category: string,
  name: string,
  fn: () => T,
  runsWhilePaused = false
): T {
  const t0 = performance.now();
  try {
    return fn();
  } finally {
    const dur = performance.now() - t0;
    recordPerfSample(category, name, dur, runsWhilePaused);
  }
}

export function measureClick<T>(
  buttonOrPanelName: string,
  fnName: string,
  fn: () => T
): T {
  const t0 = performance.now();
  try {
    return fn();
  } finally {
    const dur = performance.now() - t0;
    recordPerfSample('click', `${buttonOrPanelName}:${fnName}`, dur);
    if (dur > 200) {
      const rounded = Math.round(dur * 10) / 10;
      getStore().clicks.push({ target: buttonOrPanelName, fnName, durationMs: rounded, ts: Date.now() });
      if (isPerfConsoleDebugEnabled()) {
        console.warn('[PERF-CLICK]', buttonOrPanelName, fnName, `${rounded}ms`);
      }
    }
  }
}

export function wrapPointerHandler<E extends { currentTarget?: EventTarget | null; target?: EventTarget | null }>(
  label: string,
  fnName: string,
  handler: (e: E) => void
): (e: E) => void {
  return (e: E) => {
    const targetLabel = label || describeElementTarget(e.target || e.currentTarget || null);
    return measureClick(targetLabel, fnName, () => handler(e));
  };
}

let observersInstalled = false;

export function installGlobalPerfObservers() {
  if (observersInstalled || typeof window === 'undefined') return;
  observersInstalled = true;
  getStore();

  // 1. PerformanceObserver for 'longtask' and 'long-animation-frame'
  if (typeof PerformanceObserver !== 'undefined') {
    const supported = PerformanceObserver.supportedEntryTypes || [];
    const hasLoaf = supported.includes('long-animation-frame');

    if (hasLoaf) {
      try {
        const loafObserver = new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            if (entry.duration <= 100) continue;
            const anyEntry = entry as PerformanceEntry & {
              scripts?: Array<{
                invoker?: string;
                invokerType?: string;
                sourceFunctionName?: string;
                sourceURL?: string;
                duration?: number;
              }>;
            };
            const topScript = anyEntry.scripts?.slice().sort((a, b) => (b.duration || 0) - (a.duration || 0))[0];
            const src = topScript
              ? `${topScript.sourceFunctionName || topScript.invoker || topScript.invokerType || 'script'}${
                  topScript.sourceURL ? ` (${topScript.sourceURL.split('/').pop()})` : ''
                }`
              : entry.name || 'long-animation-frame';
            const rounded = Math.round(entry.duration * 10) / 10;
            getStore().longTasks.push({
              entryType: 'long-animation-frame',
              durationMs: rounded,
              source: src,
              ts: Date.now(),
            });
            if (isPerfConsoleDebugEnabled()) {
              console.warn('[PERF-LONG]', `${rounded}ms`, src);
            }
          }
        });
        loafObserver.observe({ type: 'long-animation-frame', buffered: true });
      } catch {}
    }

    if (supported.includes('longtask')) {
      try {
        const ltObserver = new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            if (entry.duration <= 100) continue;
            const anyEntry = entry as PerformanceEntry & {
              attribution?: Array<{ containerName?: string; containerSrc?: string; name?: string }>;
            };
            const attr = anyEntry.attribution?.[0];
            const src = attr?.name || attr?.containerName || entry.name || 'longtask';
            const rounded = Math.round(entry.duration * 10) / 10;
            getStore().longTasks.push({
              entryType: 'longtask',
              durationMs: rounded,
              source: src,
              ts: Date.now(),
            });
            if (!hasLoaf && isPerfConsoleDebugEnabled()) {
              console.warn('[PERF-LONG]', `${rounded}ms`, src);
            }
          }
        });
        ltObserver.observe({ entryTypes: ['longtask'] });
      } catch {}
    }
  }

  // 2. Global capture -> bubble duration probe for all click / pointerdown handlers (catches React root dispatch + sync commit)
  const pendingEvents = new Map<string, { label: string; t0: number }>();

  const onCapture = (ev: Event) => {
    pendingEvents.set(ev.type, {
      label: describeElementTarget(ev.target),
      t0: performance.now(),
    });
  };

  const onBubble = (ev: Event) => {
    const rec = pendingEvents.get(ev.type);
    if (!rec) return;
    pendingEvents.delete(ev.type);
    const dur = performance.now() - rec.t0;
    recordPerfSample('interaction', `${ev.type}:${rec.label}`, dur);
    if (dur > 200) {
      const rounded = Math.round(dur * 10) / 10;
      getStore().clicks.push({
        target: rec.label,
        fnName: `dom.${ev.type}`,
        durationMs: rounded,
        ts: Date.now(),
      });
      if (isPerfConsoleDebugEnabled()) {
        console.warn('[PERF-CLICK]', rec.label, `dom.${ev.type}`, `${rounded}ms`);
      }
    }
  };

  window.addEventListener('pointerdown', onCapture, { capture: true, passive: true });
  window.addEventListener('pointerdown', onBubble, { capture: false, passive: true });
  window.addEventListener('click', onCapture, { capture: true, passive: true });
  window.addEventListener('click', onBubble, { capture: false, passive: true });
}
