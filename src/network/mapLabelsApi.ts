import { safeApiFetch } from './apiClient';

export interface LabelCoord {
  x: number;
  y: number;
}

export interface MapLabelsPayload {
  countries: Record<string, LabelCoord>;
  provinces: Record<number, LabelCoord>;
  updatedAt: number;
}

const LOCAL_LABELS_KEY = 'twon_map_labels_v1';

export async function loadSavedMapLabels(): Promise<MapLabelsPayload> {
  const fallback: MapLabelsPayload = { countries: {}, provinces: {}, updatedAt: 0 };

  try {
    const rawLocal = localStorage.getItem(LOCAL_LABELS_KEY);
    if (rawLocal) {
      const parsed = JSON.parse(rawLocal) as Partial<MapLabelsPayload>;
      if (parsed.countries) fallback.countries = parsed.countries;
      if (parsed.provinces) {
        const provMap: Record<number, LabelCoord> = {};
        for (const [k, v] of Object.entries(parsed.provinces)) {
          provMap[Number(k)] = v as LabelCoord;
        }
        fallback.provinces = provMap;
      }
      fallback.updatedAt = Number(parsed.updatedAt || 0);
    }
  } catch {}

  try {
    const res = await safeApiFetch('/api/map-labels', { cache: 'no-store' });
    if (res && res.ok) {
      const data = (await res.json()) as {
        countries?: Record<string, LabelCoord>;
        provinces?: Record<string, LabelCoord>;
        updatedAt?: number;
      };
      const provMap: Record<number, LabelCoord> = {};
      if (data.provinces) {
        for (const [k, v] of Object.entries(data.provinces)) {
          const numId = Number(k);
          if (Number.isFinite(numId) && v) provMap[numId] = v;
        }
      }
      const serverPayload: MapLabelsPayload = {
        countries: data.countries || {},
        provinces: provMap,
        updatedAt: Number(data.updatedAt || 0),
      };
      // Prefer whichever is newer if server has data, otherwise merge
      if (serverPayload.updatedAt >= fallback.updatedAt || Object.keys(serverPayload.countries).length > 0 || Object.keys(serverPayload.provinces).length > 0) {
        try {
          localStorage.setItem(LOCAL_LABELS_KEY, JSON.stringify(serverPayload));
        } catch {}
        return serverPayload;
      }
    }
  } catch {}

  return fallback;
}

export async function saveMapLabelsToDatabase(
  countries: Record<string, LabelCoord>,
  provinces: Record<number, LabelCoord>
): Promise<{ ok: boolean; savedServer: boolean; updatedAt: number; countCountries: number; countProvinces: number }> {
  const updatedAt = Date.now();
  const payload = { countries, provinces, updatedAt };

  try {
    localStorage.setItem(LOCAL_LABELS_KEY, JSON.stringify(payload));
  } catch {}

  const provRecord: Record<string, LabelCoord> = {};
  for (const [k, v] of Object.entries(provinces)) {
    provRecord[String(k)] = v;
  }

  try {
    const res = await safeApiFetch('/api/map-labels', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ countries, provinces: provRecord }),
    });
    if (res && res.ok) {
      const data = (await res.json()) as {
        ok: boolean;
        countCountries: number;
        countProvinces: number;
        updatedAt: number;
      };
      return {
        ok: true,
        savedServer: true,
        updatedAt: data.updatedAt || updatedAt,
        countCountries: data.countCountries,
        countProvinces: data.countProvinces,
      };
    }
  } catch {}

  return {
    ok: true,
    savedServer: false,
    updatedAt,
    countCountries: Object.keys(countries).length,
    countProvinces: Object.keys(provinces).length,
  };
}

export async function resetAllMapLabelsInDatabase(): Promise<void> {
  try {
    localStorage.removeItem(LOCAL_LABELS_KEY);
  } catch {}
  try {
    await safeApiFetch('/api/map-labels', { method: 'DELETE' });
  } catch {}
}
