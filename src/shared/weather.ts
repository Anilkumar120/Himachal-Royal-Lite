import type { HimachalDistrict } from './types.ts';

export type WeatherCondition = 'clear' | 'cloudy' | 'rain' | 'storm' | 'snow' | 'fog';

export interface LiveWeatherState {
  district: HimachalDistrict;
  condition: WeatherCondition;
  label: string;
  isNight: boolean; // True 19:00..06:59 IST (7 PM - 6:59 AM), False 07:00..18:59 IST (7 AM - 6:59 PM)
  istHour: number;
  istMinute: number;
  istTimeLabel: string;
  temperatureC: number;
  cloudCoverPct: number;
  precipitationMm: number;
  windKmh: number;
  wmoCode: number;
  source: 'live' | 'fallback';
  updatedAt: number;
}

export const HIMACHAL_DISTRICT_COORDS: Record<
  HimachalDistrict,
  { lat: number; lon: number; elevationM: number }
> = {
  Shimla: { lat: 31.1048, lon: 77.1734, elevationM: 2276 },
  Manali: { lat: 32.2396, lon: 77.1887, elevationM: 2050 },
  Kangra: { lat: 32.0998, lon: 76.2691, elevationM: 733 },
  Dharamshala: { lat: 32.219, lon: 76.3234, elevationM: 1457 },
  Chamba: { lat: 32.5534, lon: 76.1258, elevationM: 1920 },
  Hamirpur: { lat: 31.6862, lon: 76.5213, elevationM: 785 },
  Una: { lat: 31.4685, lon: 76.2708, elevationM: 369 },
  Sujanpur: { lat: 31.835, lon: 76.506, elevationM: 562 },
  Mandi: { lat: 31.7088, lon: 76.9318, elevationM: 764 },
  Bilaspur: { lat: 31.3396, lon: 76.7568, elevationM: 673 },
  Solan: { lat: 30.9045, lon: 77.0967, elevationM: 1550 },
  Kinnaur: { lat: 31.5844, lon: 78.2738, elevationM: 2960 },
  LahaulSpiti: { lat: 32.5712, lon: 77.032, elevationM: 3800 },
};

export interface IstClockInfo {
  hour: number;
  minute: number;
  isNight: boolean;
  timeLabel: string;
}

export function getIstClock(now: Date = new Date()): IstClockInfo {
  let hour = 12;
  let minute = 0;
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Kolkata',
      hour12: false,
      hour: '2-digit',
      minute: '2-digit',
    }).formatToParts(now);
    const hRaw = Number(parts.find((p) => p.type === 'hour')?.value ?? '12');
    const mRaw = Number(parts.find((p) => p.type === 'minute')?.value ?? '0');
    hour = Number.isFinite(hRaw) ? hRaw % 24 : 12;
    minute = Number.isFinite(mRaw) ? mRaw % 60 : 0;
  } catch {
    // Fallback offset +05:30 UTC
    const utcMs = now.getTime() + now.getTimezoneOffset() * 60000;
    const ist = new Date(utcMs + 5.5 * 3600000);
    hour = ist.getHours();
    minute = ist.getMinutes();
  }

  // Night: 7:00 PM (19:00) through 6:59 AM (< 7)
  // Day:   7:00 AM (07:00) through 6:59 PM (18:59)
  const isNight = hour >= 19 || hour < 7;
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  const ampm = hour >= 12 ? 'PM' : 'AM';
  const timeLabel = `${h12}:${String(minute).padStart(2, '0')} ${ampm} IST`;
  return { hour, minute, isNight, timeLabel };
}

export function mapWmoToCondition(
  wmoCode: number,
  cloudCoverPct: number,
  precipitationMm: number,
  rainMm: number,
  snowfallCm: number
): WeatherCondition {
  if (wmoCode >= 95) return 'storm';
  if ((wmoCode >= 71 && wmoCode <= 77) || wmoCode === 85 || wmoCode === 86 || snowfallCm > 0.05) {
    return 'snow';
  }
  if (
    (wmoCode >= 51 && wmoCode <= 67) ||
    (wmoCode >= 80 && wmoCode <= 82) ||
    rainMm > 0.05 ||
    precipitationMm > 0.1
  ) {
    return 'rain';
  }
  if (wmoCode === 45 || wmoCode === 48) return 'fog';
  if (wmoCode === 2 || wmoCode === 3 || cloudCoverPct >= 45) return 'cloudy';
  return 'clear';
}

export function formatWeatherLabel(condition: WeatherCondition, isNight: boolean): string {
  switch (condition) {
    case 'storm':
      return isNight ? 'Night Storm' : 'Thunderstorm';
    case 'rain':
      return isNight ? 'Rainy Night' : 'Rainy';
    case 'snow':
      return isNight ? 'Snowfall Night' : 'Snowfall';
    case 'fog':
      return isNight ? 'Misty Night' : 'Valley Fog';
    case 'cloudy':
      return isNight ? 'Cloudy Night' : 'Cloudy';
    default:
      return isNight ? 'Clear Night' : 'Sunny Day';
  }
}

export function buildFallbackWeather(
  district: HimachalDistrict = 'Shimla',
  now: Date = new Date()
): LiveWeatherState {
  const clock = getIstClock(now);
  const info = HIMACHAL_DISTRICT_COORDS[district] ?? HIMACHAL_DISTRICT_COORDS.Shimla;
  const baseTemp = Math.max(-4, Math.round(25 - info.elevationM * 0.0062 - (clock.isNight ? 6 : 0)));
  const condition: WeatherCondition = 'clear';
  return {
    district,
    condition,
    label: formatWeatherLabel(condition, clock.isNight),
    isNight: clock.isNight,
    istHour: clock.hour,
    istMinute: clock.minute,
    istTimeLabel: clock.timeLabel,
    temperatureC: baseTemp,
    cloudCoverPct: 18,
    precipitationMm: 0,
    windKmh: 8,
    wmoCode: 0,
    source: 'fallback',
    updatedAt: now.getTime(),
  };
}

export function refreshWeatherClock(
  weather: LiveWeatherState,
  now: Date = new Date()
): LiveWeatherState {
  const clock = getIstClock(now);
  if (
    weather.isNight === clock.isNight &&
    weather.istHour === clock.hour &&
    weather.istMinute === clock.minute
  ) {
    return weather;
  }
  return {
    ...weather,
    isNight: clock.isNight,
    istHour: clock.hour,
    istMinute: clock.minute,
    istTimeLabel: clock.timeLabel,
    label: formatWeatherLabel(weather.condition, clock.isNight),
  };
}
