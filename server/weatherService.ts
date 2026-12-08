import type { HimachalDistrict } from '../src/shared/types.ts';
import {
  buildFallbackWeather,
  formatWeatherLabel,
  getIstClock,
  HIMACHAL_DISTRICT_COORDS,
  mapWmoToCondition,
  refreshWeatherClock,
  type LiveWeatherState,
} from '../src/shared/weather.ts';

interface CachedWeatherEntry {
  state: LiveWeatherState;
  fetchedAt: number;
}

const WEATHER_CACHE_TTL_MS = 5 * 60 * 1000;
const weatherCache = new Map<HimachalDistrict, CachedWeatherEntry>();
const pendingFetches = new Map<HimachalDistrict, Promise<LiveWeatherState>>();

export function getCachedOrFallbackWeather(district: HimachalDistrict): LiveWeatherState {
  const cached = weatherCache.get(district);
  if (cached) {
    return refreshWeatherClock(cached.state);
  }
  return buildFallbackWeather(district);
}

export async function fetchLiveHimachalWeather(
  district: HimachalDistrict
): Promise<LiveWeatherState> {
  const safeDistrict = district in HIMACHAL_DISTRICT_COORDS ? district : 'Shimla';
  const now = Date.now();
  const cached = weatherCache.get(safeDistrict);
  if (cached && now - cached.fetchedAt < WEATHER_CACHE_TTL_MS) {
    return refreshWeatherClock(cached.state);
  }

  const inflight = pendingFetches.get(safeDistrict);
  if (inflight) {
    return inflight;
  }

  const task = (async (): Promise<LiveWeatherState> => {
    const coords = HIMACHAL_DISTRICT_COORDS[safeDistrict];
    try {
      const url =
        `https://api.open-meteo.com/v1/forecast?latitude=${coords.lat}&longitude=${coords.lon}` +
        `&current=temperature_2m,precipitation,rain,snowfall,weather_code,cloud_cover,wind_speed_10m` +
        `&timezone=Asia%2FKolkata`;
      const res = await fetch(url, {
        signal: AbortSignal.timeout(4500),
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) {
        throw new Error(`Open-Meteo HTTP ${res.status}`);
      }
      const data = (await res.json()) as {
        current?: {
          temperature_2m?: number;
          precipitation?: number;
          rain?: number;
          snowfall?: number;
          weather_code?: number;
          cloud_cover?: number;
          wind_speed_10m?: number;
        };
      };
      const cur = data?.current;
      if (!cur || typeof cur.weather_code !== 'number') {
        throw new Error('Incomplete weather payload');
      }
      const clock = getIstClock();
      const cloudCoverPct = Math.max(0, Math.min(100, Math.round(Number(cur.cloud_cover ?? 0))));
      const precipitationMm = Math.max(0, Number(cur.precipitation ?? 0));
      const rainMm = Math.max(0, Number(cur.rain ?? 0));
      const snowfallCm = Math.max(0, Number(cur.snowfall ?? 0));
      const wmoCode = Math.round(Number(cur.weather_code ?? 0));
      const condition = mapWmoToCondition(
        wmoCode,
        cloudCoverPct,
        precipitationMm,
        rainMm,
        snowfallCm
      );
      const state: LiveWeatherState = {
        district: safeDistrict,
        condition,
        label: formatWeatherLabel(condition, clock.isNight),
        isNight: clock.isNight,
        istHour: clock.hour,
        istMinute: clock.minute,
        istTimeLabel: clock.timeLabel,
        temperatureC: Math.round(Number(cur.temperature_2m ?? 18)),
        cloudCoverPct,
        precipitationMm: Math.round(precipitationMm * 10) / 10,
        windKmh: Math.max(0, Math.round(Number(cur.wind_speed_10m ?? 8))),
        wmoCode,
        source: 'live',
        updatedAt: Date.now(),
      };
      weatherCache.set(safeDistrict, { state, fetchedAt: Date.now() });
      return state;
    } catch {
      const fallback = buildFallbackWeather(safeDistrict);
      if (!cached) {
        weatherCache.set(safeDistrict, { state: fallback, fetchedAt: Date.now() - WEATHER_CACHE_TTL_MS + 60_000 });
      }
      return cached ? refreshWeatherClock(cached.state) : fallback;
    } finally {
      pendingFetches.delete(safeDistrict);
    }
  })();

  pendingFetches.set(safeDistrict, task);
  return task;
}
