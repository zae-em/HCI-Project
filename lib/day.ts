import { cookies } from "next/headers";
import { bestSolarWindow, estimateCost, staleMinutes } from "./cost";
import type { Appliance, Reading, Tariff } from "./cost";
import { adminDb, currentSession, getUserState } from "./accounts";
import { database, householdId } from "./database";
import { clock, dayStart } from "./format";
import { cookieNames, parseDay, parseRates, parseRunning, parseSaved, savedToAppliances } from "./settings";
import { dayReadings, parseWeather, readingMinutes } from "./solar";
import type { Weather } from "./solar";

export type DayQuery = { demo?: string; weather?: string; time?: string };
export type When = "live" | "earlier" | "estimated";

const clean = (value: string | undefined) => {
  try { return decodeURIComponent(value ?? ""); } catch { return ""; }
};

const readingMs = readingMinutes * 60_000;

// The current time, rounded down to the latest reading: 12:37 counts as 12:30 until 12:40.
export const liveNow = () => Math.floor(Date.now() / readingMs) * readingMs;

// Everything a page needs to describe the day: stored appliances and rates (with the household's own
// rates and saved appliances laid over them), what is running now, and the readings for the day.
// The clock follows real time. A time picked on the slider is "earlier today" if it has passed and
// "estimated" if it has not, using the weather chosen for the day.
export async function loadDay(query: DayQuery) {
  const jar = await cookies();
  // Signed in: the household and these four settings come from the account. Otherwise: the demo
  // household and cookies on this device.
  const session = await currentSession();
  const state = session ? await getUserState(session.uid) : null;
  const setting = (key: "apps" | "rates" | "run" | "fav", cookie: string) =>
    state ? state[key] : clean(jar.get(cookie)?.value);
  const saved = parseSaved(setting("apps", cookieNames.apps));
  const stored = parseDay(clean(jar.get(cookieNames.day)?.value));
  const running = new Set(parseRunning(setting("run", cookieNames.run)));
  const favorites = parseRunning(setting("fav", cookieNames.fav));
  const hid = session?.household ?? householdId;
  const db = session && hid !== householdId ? adminDb() : database();
  const [apps, tariffs] = await Promise.all([
    db.from("appliances").select("id, name, power_kw, minutes").eq("household_id", hid)
      .order("name").returns<Appliance[]>(),
    db.from("tariffs").select("import_rate, export_rate").eq("household_id", hid).single().returns<Tariff>(),
  ]);
  const error = apps.error ?? tariffs.error;
  if (error) throw new Error(error.message);
  if (!tariffs.data) throw new Error("Setup is incomplete.");

  const demoTariff = tariffs.data;
  const tariff = parseRates(setting("rates", cookieNames.rates), demoTariff);
  const ownRates = tariff !== demoTariff;
  const weather: Weather = query.weather ? parseWeather(query.weather) : stored.weather ?? "sunny";
  const realNow = liveNow();
  const today = dayStart(realNow);
  const yesterday = today - 86_400_000;
  const clockText = /^([01]\d|2[0-3]):([0-5]\d)$/.test(query.time ?? "") ? query.time : stored.time;
  const asked = clockText ? /^(\d\d):(\d\d)$/.exec(clockText) : null;
  const picked = asked ? today + (Number(asked[1]) * 60 + Number(asked[2])) * 60_000 : undefined;
  const now = picked ?? realNow;
  const when: When = now > realNow ? "estimated" : now < realNow ? "earlier" : "live";
  const demo = query.demo;
  const samples: Reading[] = demo === "empty" ? [] : [...dayReadings(yesterday, "sunny"), ...dayReadings(today, weather)];
  const appliances = [...(apps.data ?? []), ...savedToAppliances(saved)] as (Appliance & { saved?: true })[];
  return {
    appliances, stored: apps.data ?? [], saved, tariff, demoTariff, ownRates, weather, today, yesterday,
    now, realNow, when, running, favorites, demo, samples, session,
  };
}

export type DayContext = Awaited<ReturnType<typeof loadDay>>;

// "Now · 12:30 pm", "Estimated · 8:00 pm" or "Earlier today · 9:00 am".
export function whenLabel(ctx: Pick<DayContext, "when" | "now">) {
  const head = ctx.when === "live" ? "Now" : ctx.when === "estimated" ? "Estimated" : "Earlier today";
  return head + " · " + clock.format(ctx.now);
}

// The same reading and advice logic the cost page uses, for one appliance. Appliances marked as
// running (only at the live time) add to the home's use, except the one being asked about.
export function snapshot(ctx: DayContext, appliance: Appliance) {
  const { samples, now, today, demo, tariff } = ctx;
  const cutoff = demo === "stale" ? now - 45 * 60_000 : now;
  const latest = samples.findLast((row) => {
    const stamp = Date.parse(row.recorded_at);
    return demo !== "missing" && stamp >= today && stamp <= cutoff;
  });
  const age = latest ? Math.floor((now - Date.parse(latest.recorded_at)) / 60_000) : null;
  const fresh = age !== null && age < staleMinutes ? latest : undefined;
  const extraKw = fresh && ctx.when === "live"
    ? ctx.appliances.filter((a) => ctx.running.has(a.id) && a.id !== appliance.id).reduce((sum, a) => sum + a.power_kw, 0) : 0;
  const live = fresh && extraKw > 0 ? withLoad(fresh, extraKw) : fresh;
  const gridCost = estimateCost(appliance, tariff);
  const nowCost = live ? estimateCost(appliance, tariff, live) : undefined;
  const best = live ? bestSolarWindow(appliance, tariff, samples, now, readingMinutes) : undefined;
  const waitSaving = best && nowCost !== undefined ? Math.max(0, nowCost - best.cost) : 0;
  const nowSaving = nowCost !== undefined ? Math.max(0, gridCost - nowCost) : 0;
  return { live, baseKw: fresh?.home_load_kw, extraKw, age, gridCost, nowCost, best, waitSaving, nowSaving };
}

function withLoad(reading: Reading, extraKw: number): Reading {
  const load = Math.round((reading.home_load_kw + extraKw) * 100) / 100;
  return {
    ...reading, home_load_kw: load,
    grid_import_kw: Math.round(Math.max(load - reading.solar_kw, 0) * 100) / 100,
    grid_export_kw: Math.round(Math.max(reading.solar_kw - load, 0) * 100) / 100,
  };
}
