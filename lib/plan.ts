import { bestSolarWindow } from "./cost";
import type { Appliance, Reading, Tariff } from "./cost";
import { dayStart } from "./format";
import { dayReadings, readingMinutes } from "./solar";
import type { Weather } from "./solar";

export type Slot = { start: number; end: number; cost: number };

const readingMs = readingMinutes * 60_000;

// Bigger appliances pick their time first. Each one takes its share of the spare solar in the
// window it gets, so the next, smaller appliance sees less spare solar there and fits around it.
// Order: most kW first, then longer cycles first.
export function planWindows(
  list: Appliance[], tariff: Tariff, readings: Reading[], after: number,
): Map<string, Slot | undefined> {
  const work = readings.map((row) => ({ ...row }));
  const index = new Map(work.map((row) => [Date.parse(row.recorded_at), row]));
  const result = new Map<string, Slot | undefined>();
  const ordered = [...list].sort((a, b) => b.power_kw - a.power_kw || b.minutes - a.minutes);
  for (const appliance of ordered) {
    const best = bestSolarWindow(appliance, tariff, work, after, readingMinutes);
    result.set(appliance.id, best);
    if (!best) continue;
    for (let t = best.start; t < best.end; t += readingMs) {
      const row = index.get(t);
      if (!row) continue;
      const load = row.home_load_kw + appliance.power_kw;
      row.home_load_kw = load;
      row.grid_import_kw = Math.max(load - row.solar_kw, 0);
      row.grid_export_kw = Math.max(row.solar_kw - load, 0);
    }
  }
  return result;
}

// Tomorrow, if the same weather holds: the same plan on a fresh day.
export function planTomorrow(list: Appliance[], tariff: Tariff, today: number, weather: Weather) {
  const tomorrow = dayStart(today + 36 * 3_600_000);
  return { tomorrow, windows: planWindows(list, tariff, dayReadings(tomorrow, weather), tomorrow - 1) };
}
