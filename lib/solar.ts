import type { Reading } from "./cost";

// Practice-day solar data for the demo. Nothing here is measured. Every value is generated
// from a fixed clear-sky curve and a hand-written table of cloud banks per weather, so the
// same weather always gives the same numbers at every 10-minute reading of the day.

export const readingMinutes = 10;
const readingMs = readingMinutes * 60_000;

export type Weather = "sunny" | "hazy" | "partly-cloudy" | "cloudy" | "rainy";

type Bank = readonly [fromHour: number, toHour: number, factor: number];

// base: share of clear-sky output all day. banks: hour ranges where it drops (or rises) further.
export const weathers: Record<Weather, { label: string; note: string; base: number; banks: Bank[] }> = {
  sunny: { label: "Sunny", note: "Clear sky all day.", base: 1, banks: [] },
  hazy: { label: "Hazy", note: "Smog or dust, steady 70% of clear sky.", base: 0.7, banks: [] },
  "partly-cloudy": {
    label: "Partly cloudy", note: "Four cloud banks pass over.", base: 0.95,
    banks: [[9.5, 10.5, 0.45], [11.25, 12, 0.35], [13.25, 14.5, 0.5], [15.25, 16, 0.4]],
  },
  cloudy: {
    label: "Cloudy", note: "Thick cloud, about 28% of clear sky.", base: 0.28,
    banks: [[10.5, 11.5, 0.7], [14.5, 15.5, 0.7]],
  },
  rainy: {
    label: "Rainy", note: "Rain and heavy cloud, about 10% of clear sky.", base: 0.1,
    banks: [[7, 9, 0.5]],
  },
};

export const defaultWeather: Weather = "sunny";

export function parseWeather(value: unknown): Weather {
  return typeof value === "string" && value in weathers ? (value as Weather) : defaultWeather;
}

export const sunrise = 6.5;
export const sunset = 17.5;
export const peakKw = 3.8;

function clearSky(hour: number) {
  if (hour <= sunrise || hour >= sunset) return 0;
  return peakKw * Math.pow(Math.sin((Math.PI * (hour - sunrise)) / (sunset - sunrise)), 1.7);
}

// Cloud banks fade in and out over 12 minutes at each edge so output does not jump.
function bankFactor(hour: number, [from, to, factor]: Bank) {
  const ramp = 0.2;
  const weight = Math.max(0, Math.min(1, (hour - (from - ramp)) / ramp, (to + ramp - hour) / ramp));
  return 1 - weight * (1 - factor);
}

export function solarKw(weather: Weather, hour: number) {
  const { base, banks } = weathers[weather];
  const factor = banks.reduce((lowest, bank) => Math.min(lowest, bankFactor(hour, bank)), 1);
  return Math.round(clearSky(hour) * base * factor * 100) / 100;
}

// The household's own use. A short spike near 10:00 (motor, iron) and an evening spike.
export function homeLoadKw(hour: number) {
  const spike = hour >= 9.75 && hour <= 10.25 ? 2 : hour >= 18.5 && hour <= 19.5 ? 1.7 : 0;
  return Math.round((0.65 + spike) * 100) / 100;
}

/** One reading every 10 minutes for a whole local day, starting at local midnight. */
export function dayReadings(dayStart: number, weather: Weather): Reading[] {
  const rows: Reading[] = [];
  for (let k = 0; k < (24 * 60) / readingMinutes; k++) {
    const stamp = dayStart + k * readingMs;
    const hour = (k * readingMinutes) / 60;
    const solar = solarKw(weather, hour);
    const load = homeLoadKw(hour);
    rows.push({
      recorded_at: new Date(stamp).toISOString(),
      solar_kw: solar,
      home_load_kw: load,
      grid_import_kw: Math.max(load - solar, 0),
      grid_export_kw: Math.max(solar - load, 0),
    });
  }
  return rows;
}
