import type { Appliance } from "./cost";
import { snapshot } from "./day";
import type { DayContext } from "./day";
import { clock, hourOf, money } from "./format";
import { planTomorrow, planWindows } from "./plan";
import { readingMinutes } from "./solar";
import { customHref } from "./settings";
import type { RunRow } from "../app/components/run-order";

// The day's plan for a list of appliances: today's windows (bigger appliances first, sharing the
// spare solar) and, for those with nothing better left today, tomorrow's windows if the same
// weather holds.
export function buildPlan(ctx: DayContext, list: Appliance[] = ctx.appliances) {
  const today = planWindows(list, ctx.tariff, ctx.samples, ctx.now - 1);
  const leftOver = list.filter((a) => !today.get(a.id));
  const tomorrow = planTomorrow(leftOver, ctx.tariff, ctx.today, ctx.weather);
  return { today, tomorrow };
}

const readingMs = readingMinutes * 60_000;

export const range = (start: number, end: number) => clock.format(start) + " to " + clock.format(end);

export function tomorrowSentence(slot: { start: number; end: number } | undefined) {
  return slot
    ? "If the same weather holds tomorrow, " + range(slot.start, slot.end) + " would be the cheapest time."
    : "If tomorrow has the same weather, waiting until then would not help either.";
}

// One card per appliance for the run order on the home and Recommendations pages.
export function buildRows(ctx: DayContext) {
  const plan = buildPlan(ctx);
  const rows: RunRow[] = ctx.appliances.map((a): RunRow => {
    const s = snapshot(ctx, a);
    const href = "saved" in a && a.saved ? customHref({ name: a.name, kw: a.power_kw, min: a.minutes }).toString() : "/cost/" + a.id;
    const slot = plan.today.get(a.id);
    const startsNow = slot !== undefined && slot.start - ctx.now < readingMs;
    const saving = slot ? Math.max(0, s.gridCost - slot.cost) : 0;
    if (slot && startsNow) {
      return { id: a.id, name: a.name, href, kw: a.power_kw, saving, cost: slot.cost, windowText: "Now to " + clock.format(slot.end),
        fromHour: hourOf(slot.start, ctx.today), toHour: hourOf(slot.end, ctx.today),
        note: slot.cost < 0.5 ? "Start now. Your solar covers it."
          : "Start now. About " + money(slot.cost) + " for the cycle, " + money(saving) + " less than after sunset." };
    }
    if (slot) {
      const later = s.nowCost !== undefined ? s.nowCost - slot.cost : 0;
      return { id: a.id, name: a.name, href, kw: a.power_kw, saving, cost: slot.cost, windowText: range(slot.start, slot.end),
        fromHour: hourOf(slot.start, ctx.today), toHour: hourOf(slot.end, ctx.today),
        note: (later >= 1 ? "Waiting saves about " + money(later) + " compared with starting now. "
          : "Bigger appliances take the solar first, so this one fits best later. ") +
          (slot.cost < 0.5 ? "Your solar covers it." : "Estimated " + money(slot.cost) + " for the cycle.") };
    }
    if (!s.live) {
      return { id: a.id, name: a.name, href, kw: a.power_kw, saving: 0, note: "Needs a fresh solar reading." };
    }
    return { id: a.id, name: a.name, href, kw: a.power_kw, saving: 0,
      note: (s.nowSaving >= 1 ? "On its own it would be cheap now, but bigger appliances take the solar first. " : "") +
        "No better time after this today. " + tomorrowSentence(plan.tomorrow.windows.get(a.id)) };
  });
  return rows.sort((a, b) => (a.fromHour ?? 99) - (b.fromHour ?? 99));
}
