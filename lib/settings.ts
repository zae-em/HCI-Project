import type { Appliance, Tariff } from "./cost";
import type { Weather } from "./solar";

// Small settings kept in cookies so server pages can read them. All parsers return a safe default.

export const cookieNames = { rates: "ww_rates", size: "ww_fs", apps: "ww_apps", day: "ww_day", run: "ww_run", fav: "ww_fav" } as const;

// Text size is a number of pixels for the page's base font, chosen with a slider.
export const fontSize = { min: 14, max: 28, normal: 16 } as const;

export function parseFontSize(value: string | undefined): number {
  const n = Number(value);
  return Number.isInteger(n) && n >= fontSize.min && n <= fontSize.max ? n : fontSize.normal;
}

function inRange(n: number, max: number) {
  return Number.isFinite(n) && n > 0 && n <= max;
}

// "52,11" means Rs 52 per unit bought and Rs 11 per unit sent back.
export function parseRates(value: string | undefined, fallback: Tariff): Tariff {
  const parts = (value ?? "").split(",");
  const [buy, sell] = parts.map(Number);
  return parts.length === 2 && inRange(buy, 500) && inRange(sell, 500)
    ? { import_rate: buy, export_rate: sell } : fallback;
}

export function checkRates(buy: number, sell: number) {
  const problems: string[] = [];
  if (!inRange(buy, 500)) problems.push("Price per unit you buy: enter a number above 0, up to 500.");
  if (!inRange(sell, 500)) problems.push("Price per unit you send back: enter a number above 0, up to 500.");
  return problems;
}

export type SavedAppliance = { name: string; kw: number; min: number };
export const maxSaved = 8;

export function parseSaved(value: string | undefined): SavedAppliance[] {
  try {
    const raw: unknown = JSON.parse(decodeURIComponent(value ?? "[]"));
    if (!Array.isArray(raw)) return [];
    return raw.flatMap((item) => {
      const { name, kw, min } = (item ?? {}) as Record<string, unknown>;
      return typeof name === "string" && name.trim() !== "" && inRange(Number(kw), 20)
        && Number.isInteger(Number(min)) && Number(min) >= 1 && Number(min) <= 720
        ? [{ name: name.trim().slice(0, 40), kw: Number(kw), min: Number(min) }] : [];
    }).slice(0, maxSaved);
  } catch {
    return [];
  }
}

export function savedToAppliances(saved: SavedAppliance[]): (Appliance & { saved: true })[] {
  return saved.map((item, index) => ({
    id: "saved-" + index, name: item.name, power_kw: item.kw, minutes: item.min, saved: true as const,
  }));
}

export function customHref(item: SavedAppliance) {
  return "/cost/custom?" + new URLSearchParams({ name: item.name, kw: String(item.kw), min: String(item.min) });
}

const weatherKeys: readonly string[] = ["sunny", "hazy", "partly-cloudy", "cloudy", "rainy"];

// Day settings: "weather|HH:MM". A link's ?weather= and ?time= win over the cookie.
export function parseDay(value: string | undefined): { weather?: Weather; time?: string } {
  const [w, t] = (value ?? "").split("|");
  return {
    weather: weatherKeys.includes(w) ? (w as Weather) : undefined,
    time: /^([01]\d|2[0-3]):([0-5]\d)$/.test(t ?? "") ? t : undefined,
  };
}

// Appliances the household says are running now: a list of appliance ids, kept on the device.
export function parseRunning(value: string | undefined): string[] {
  try {
    const raw: unknown = JSON.parse(value || "[]");
    return Array.isArray(raw)
      ? raw.filter((id): id is string => typeof id === "string" && /^[\w-]{1,40}$/.test(id)).slice(0, 20) : [];
  } catch {
    return [];
  }
}
