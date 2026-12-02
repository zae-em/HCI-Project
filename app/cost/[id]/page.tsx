import Link from "next/link";
import { notFound } from "next/navigation";
import { estimateCost, estimateCycleAt } from "../../../lib/cost";
import type { Appliance } from "../../../lib/cost";
import { loadDay, snapshot, whenLabel } from "../../../lib/day";
import { buildPlan, tomorrowSentence } from "../../../lib/rows";
import { clock as time, hourOf, kw, money } from "../../../lib/format";
import { peakKw, readingMinutes, solarKw, sunrise, sunset, weathers } from "../../../lib/solar";
import { CountUp, Rise, SunArc } from "../../components/motion-kit";
import { Stat } from "../../components/stat";
import { FollowButton } from "../../components/tally";
import { RunToggle } from "../../components/run-toggle";
import FamilyShare from "../share";
import ManualEstimate from "../manual-estimate";

export const dynamic = "force-dynamic";

type Query = {
  demo?: string; minutes?: string; start?: string; weather?: string; time?: string;
  name?: string; kw?: string; min?: string;
};

export default async function CostPage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  // Old shared links may still carry ?v=after. It is accepted and ignored.
  searchParams: Promise<Query>;
}) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const { minutes, start } = query;
  const ctx = await loadDay(query);
  const { tariff, samples, now, today, weather } = ctx;
  const custom = id === "custom";
  // Appliances added on the home page open here as /cost/custom with their values in the link.
  const customKw = Number(query.kw);
  const customMin = Number(query.min);
  const storedAppliance: Appliance | undefined = custom
    ? (query.name && customKw > 0 && Number.isInteger(customMin) && customMin >= 1 && customMin <= 720
      ? { id: "custom", name: query.name.slice(0, 40), power_kw: customKw, minutes: customMin } : undefined)
    : ctx.stored.find((item) => item.id === id);
  if (!storedAppliance) notFound();

  const requestedMinutes = typeof minutes === "string" ? Number(minutes) : NaN;
  const invalidMinutes = minutes !== undefined &&
    (!Number.isInteger(requestedMinutes) || requestedMinutes < 1 || requestedMinutes > 720);
  const cycleChanged = minutes !== undefined && !invalidMinutes && requestedMinutes !== storedAppliance.minutes;
  const appliance = {
    ...storedAppliance,
    minutes: minutes === undefined || invalidMinutes ? storedAppliance.minutes : requestedMinutes,
  };

  const { live, age, gridCost, nowCost, extraKw } = snapshot(ctx, appliance);
  // The best time comes from the day's plan: bigger appliances choose first and share the solar.
  const planList = custom ? [...ctx.appliances, appliance]
    : ctx.appliances.map((item) => (item.id === appliance.id ? appliance : item));
  const plan = live ? buildPlan(ctx, planList) : undefined;
  const best = plan?.today.get(appliance.id);
  const startsNow = best !== undefined && best.start - now < readingMinutes * 60_000;
  const waitSaving = best && nowCost !== undefined ? Math.max(0, nowCost - best.cost) : 0;
  const tomorrowSlot = plan?.tomorrow.windows.get(appliance.id);
  const previous = samples.findLast((row) => Date.parse(row.recorded_at) <= now - 86_400_000);
  const previousIsRecent = previous &&
    now - 86_400_000 - Date.parse(previous.recorded_at) < 20 * 60_000;
  const futureSlots = new Map(samples
    .map((reading) => [Date.parse(reading.recorded_at), reading] as const)
    .filter(([stamp]) => stamp > now && stamp < today + 86_400_000));
  const selectedStart = typeof start === "string" && start !== "" ? Number(start) : undefined;
  const hasSelectedStart = selectedStart !== undefined && futureSlots.has(selectedStart);
  const plannedStart = live && hasSelectedStart
    ? estimateCycleAt(appliance, tariff, futureSlots, selectedStart, readingMinutes)
    : undefined;
  // A-06: half-hour start times with the cost in each choice, only where a full cycle can be priced.
  const startOptions = live ? [...futureSlots.keys()].filter((stamp) => (stamp - today) % 1_800_000 === 0)
    .flatMap((stamp) => {
      const cycle = estimateCycleAt(appliance, tariff, futureSlots, stamp, readingMinutes);
      return cycle ? [{ stamp, cost: cycle.cost }] : [];
    }) : [];
  const bestStart = best ? (startsNow ? "Now" : time.format(best.start)) : "";
  const bestEnd = best ? time.format(best.end) : "";
  // Keep acronyms like AC in capitals ("Start the AC at ...").
  const isAcronym = appliance.name === appliance.name.toUpperCase();
  const name = isAcronym ? appliance.name : appliance.name.toLowerCase();
  const covers = (cost: number) => cost < 0.5;

  // D6 RB2: the saving is always measured against starting now, and says so.
  const summary = nowCost === undefined
    ? "Solar data is unavailable. Budget about " + money(gridCost) +
      " to run the " + name + " on grid power."
    : best && startsNow
      ? "Starting now is a good time. It costs about " + money(best.cost) + ", which is " +
        money(gridCost - best.cost) + " less than after sunset."
      : best && waitSaving >= 1
        ? "Waiting until " + bestStart + " saves about " + money(waitSaving) + " compared with starting now."
        : best
          ? "Bigger appliances take the solar first, so the best time for this one is " + bestStart + " to " + bestEnd + "."
          : (gridCost - nowCost >= 1 ? "On its own it would be cheap now, but bigger appliances take the solar first. " : "") +
            "No better time after this today. " + tomorrowSentence(tomorrowSlot);
  const familyAdvice = plannedStart
    ? "Starting the " + name + " at " + time.format(plannedStart.start) + " should cost about " +
      money(plannedStart.cost) + " for " + appliance.minutes + " minutes, compared with " +
      money(nowCost ?? gridCost) + " starting now."
    // A message is read later, so it names the clock time instead of saying "now".
    : summary.replace("Starting now is a good time.", "Starting at " + time.format(now) + " is a good time.")
        .replace("compared with starting now.", "compared with starting at " + time.format(now) + ".");
  const familySummary = familyAdvice + " (WattWorth estimate)";
  const validUntil = plannedStart ? time.format(plannedStart.end) : best ? bestEnd : time.format(now + 60 * 60_000);
  const familyPath = "/family?" + new URLSearchParams({
    n: appliance.name, a: familyAdvice,
    w: plannedStart ? time.format(plannedStart.start) + " to " + time.format(plannedStart.end) : best ? time.format(best.start) + " to " + bestEnd : "",
    u: validUntil,
  }).toString();
  const followKey = [id, weather, time.format(now), appliance.name].join("|");
  const followSaving = best ? Math.max(0, gridCost - best.cost) : 0;

  // Keep the demo reading state and the added appliance's values when a form or link reloads the page.
  const carry: Record<string, string> = {};
  for (const key of ["demo", "name", "kw", "min"] as const) {
    const value = query[key];
    if (value !== undefined && value !== "") carry[key] = value;
  }
  const withCarry = () => {
    const search = new URLSearchParams(carry).toString();
    return "/cost/" + id + (search ? "?" + search : "");
  };
  const stateLink = (state: string) => "/cost/" + id + "?" + new URLSearchParams({ ...carry, demo: state }).toString();
  const freshLink = (() => {
    const { demo: _drop, ...rest } = carry;
    void _drop;
    const search = new URLSearchParams(rest).toString();
    return "/cost/" + id + (search ? "?" + search : "");
  })();

  // Picture of the practice day for the sun arc: kW every quarter hour, sunrise to sunset.
  const curve = Array.from({ length: Math.round((sunset - sunrise) * 4) + 1 }, (_, i) => {
    const hour = sunrise + i / 4;
    return { hour, kw: solarKw(weather, hour) };
  });
  const stale = !(live && nowCost !== undefined);
  const warning = stale
    ? (samples.length === 0 ? "No solar readings yet" :
       age === null ? "Today’s solar reading is missing" :
       "Solar reading is " + age + " minutes old")
    : "";

  return (
    <>
      <title>{appliance.name + " cost | WattWorth"}</title>
      <Link className="action-link" href="/">← All appliances</Link>
      <div className="space-y-1">
        <h1 className="text-3xl font-bold">{appliance.name}</h1>
        <p>{appliance.minutes} min cycle · {kw(appliance.power_kw)} kW</p>
        <p className="text-sm">
          {whenLabel(ctx)} · {weathers[weather].label}
        </p>
        {!custom && (
          <div className="flex max-w-sm pt-2">
            <RunToggle id={id} name={appliance.name} running={ctx.running.has(id)} all={[...ctx.running]} />
          </div>
        )}
      </div>

      {stale && (
        <Rise as="section" id="reading-warning" role="alert" aria-labelledby="reading-state"
          className="card space-y-3 border-2 border-red-800 bg-red-50">
          <h2 id="reading-state" className="text-2xl font-bold"><span aria-hidden="true">⚠ </span>{warning}</h2>
          <p className="font-semibold">
            Do not use the figures below to decide now.
            {age === null ? "" : " The last reading is " + age + " minutes old."}
          </p>
          {previousIsRecent && (
            <p>For comparison only: yesterday at {time.format(Date.parse(previous.recorded_at))} this cycle
              would have cost {money(estimateCost(appliance, tariff, previous))}. Today’s sun may be different.</p>
          )}
          <ManualEstimate appliance={appliance} tariff={tariff} />
          <a className="button" href={freshLink}>
            Check for a fresh reading <span aria-hidden="true">↻</span>
          </a>
          <p className="text-sm">This reloads the page and looks for a newer reading. Try again in a few minutes.</p>
        </Rise>
      )}

      <div className="grid gap-5 lg:grid-cols-2 lg:items-start">
      <div className="space-y-5">
      <Rise as="section" order={1} dim={stale} id="best-time" className={(live ? "card-hero" : "card") + " space-y-3"} aria-labelledby="summary-heading">
        <h2 id="summary-heading" className="eyebrow">{ctx.when === "live" ? "Right now" : ctx.when === "estimated" ? "Estimated" : "Earlier today"}</h2>
        {live ? (
          <>
            <div>
              <p className="text-sm">{ctx.when === "live" ? "Solar right now (power at this moment, not today’s total)" : "Solar power at this time (not the day’s total)"}</p>
              <p className="text-4xl font-bold"><CountUp value={live.solar_kw} decimals={2} suffix=" kW" /></p>
            </div>
            <div>
              <p className="text-sm">Best time to run</p>
              <p className="text-3xl font-bold">{best ? (startsNow ? "Now to " + bestEnd : bestStart + " to " + bestEnd) : "No better time today"}</p>
              {!best && live && <p className="text-sm">{"Nothing cheaper is left today. " + tomorrowSentence(tomorrowSlot)}</p>}
              {best && <p className="text-sm">
                {covers(best.cost) ? "Your solar covers the whole cycle. " : "Estimated " + money(best.cost) + " for the cycle. "}
                Based on today’s forecast, real clouds can change it.</p>}
            </div>
            <SunArc curve={curve} peak={peakKw} nowHour={hourOf(now, today)}
              bestFrom={best ? hourOf(best.start, today) : undefined} bestTo={best ? hourOf(best.end, today) : undefined}
              weatherLabel={weathers[weather].label}
              label={"Chart of solar power across the day. " + weathers[weather].label + ". Now is " + time.format(now) +
                (best ? ". Best time to run is " + (startsNow ? "now to " : bestStart + " to ") + bestEnd + "." : ".")} />
          </>
        ) : (
          <p>Time-of-day advice needs a fresh solar reading. Use “Check for a fresh reading” above.</p>
        )}
        {live && (
          <>
            <p className={followSaving >= 1 ? "saving" : "text-lg font-bold"}>
              {followSaving >= 1 && <span aria-hidden="true">✓</span>}
              <span>{summary}</span>
            </p>
            <FamilyShare key={familySummary} summary={familySummary} familyPath={familyPath} />
            {followSaving >= 1 && ctx.when === "live" && (
              <FollowButton entryKey={followKey} name={appliance.name} saving={followSaving} />
            )}
          </>
        )}
      </Rise>

      </div>
      <div className="space-y-5">
      {live && nowCost !== undefined && (
        <>
          <Rise as="section" order={2} aria-label="Compare estimated costs" className="grid grid-cols-2 gap-3">
            <div className="card space-y-1">
              <h2 className="font-semibold">{ctx.when === "live" ? "Cost if you start now, on its own" : "Cost if you start at " + time.format(now)}</h2>
              <p className="text-2xl font-bold"><CountUp value={nowCost} prefix="Rs " /></p>
              {covers(nowCost) && <p className="text-sm">Your solar covers it</p>}
            </div>
            <div className="card space-y-1">
              <h2 className="font-semibold">Cost after sunset</h2>
              <p className="text-2xl font-bold"><CountUp value={gridCost} prefix="Rs " /></p>
            </div>
          </Rise>
          <p className="text-sm">
            Estimates only. Your bill adds taxes and charges. The start-now cost assumes this reading holds for the cycle.
            {ctx.ownRates ? " Using your rates." : " Using default rates."}
          </p>
          <Rise as="section" order={3} id="usage-costs" className="card space-y-2" aria-labelledby="usage-costs-heading">
            <h2 id="usage-costs-heading" className="eyebrow">Usage &amp; Costs</h2>
            <dl className="grid gap-3 sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3">
              <Stat icon="☀️" label="Solar making" tone="sun">{kw(live.solar_kw)} kW</Stat>
              <Stat icon="🏠" label="Your home using" tone="home">{kw(live.home_load_kw)} kW</Stat>
              <Stat icon="🔌" label="Taken from the grid" tone="grid">{kw(live.grid_import_kw)} kW</Stat>
            </dl>
            <p className="text-sm">
              {ctx.when === "live"
                ? "Latest reading, " + (age === 0 ? "just now" : age + (age === 1 ? " minute ago" : " minutes ago")) + "."
                : "Estimate for this time from the day’s forecast."}
              {live && ctx.when === "live" && extraKw > 0 ? " Includes " + extraKw.toFixed(1) + " kW from other appliances you marked as running." : ""}
            </p>
          </Rise>
        </>
      )}

      <Rise as="section" order={4} dim={stale} id="plan-cycle" className="card space-y-3" aria-labelledby="plan-heading">
        <h2 id="plan-heading" className="font-bold">Plan a cycle</h2>
        <p>Change how long it runs, or pick a later start. Each start time shows its cost.</p>
        <form action={"/cost/" + id + "#plan-result"} method="get" className="space-y-3">
          {Object.entries(carry).map(([key, value]) => <input key={key} type="hidden" name={key} value={value} />)}
          <div className="space-y-1">
            <label className="block font-semibold" htmlFor="cycle-minutes">Cycle length in minutes (1 to 720)</label>
            <input className="min-h-12 w-full rounded-xl border border-stone-600 px-3"
              id="cycle-minutes" name="minutes" type="number" inputMode="numeric"
              min="1" max="720" step="1" required defaultValue={appliance.minutes} />
            <p className="text-sm">Usual cycle · {storedAppliance.minutes} min</p>
          </div>
          {live && startOptions.length > 0 && (
            <div className="space-y-1">
              <label className="block font-semibold" htmlFor="planned-start">Try a later start</label>
              <select className="min-h-12 w-full rounded-xl border border-stone-600 px-3"
                id="planned-start" name="start" defaultValue={hasSelectedStart ? selectedStart : ""}>
                <option value="">No specific start</option>
                {startOptions.map(({ stamp, cost }) => (
                  <option key={stamp} value={stamp}>{time.format(stamp) + " · " + (covers(cost) ? "solar covers it" : money(cost))}</option>
                ))}
              </select>
            </div>
          )}
          <button className="button" type="submit">Update estimates</button>
        </form>
        <div id="plan-result" className="space-y-1" role="status">
          {invalidMinutes && <p>Enter a cycle length from 1 to 720 minutes. Showing the usual cycle for now.</p>}
          {cycleChanged && <p className="font-semibold">Updated for a {appliance.minutes} minute cycle. All figures on this page use it.</p>}
          {live && selectedStart !== undefined && (
            plannedStart ? (
              <>
                <p className="text-2xl font-bold">{covers(plannedStart.cost) ? "Solar covers it" : money(plannedStart.cost)}</p>
                <p>{time.format(plannedStart.start)} to {time.format(plannedStart.end)} · {appliance.minutes} min</p>
                <p>{nowCost !== undefined && Math.round(nowCost - plannedStart.cost) > 0
                  ? "Saves about " + money(nowCost - plannedStart.cost) + " compared with starting now."
                  : "About the same cost as starting now."}</p>
              </>
            ) : <p>There aren’t enough forecast readings to price that full cycle. Try an earlier start or a shorter cycle.</p>
          )}
        </div>
      </Rise>

      <Rise as="section" order={5} id="net-billing" className="card space-y-3" aria-labelledby="net-billing-heading">
        <h2 id="net-billing-heading" className="eyebrow">Selling extra solar</h2>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <p className="text-sm">You pay per unit you buy</p>
            <p className="text-2xl font-bold">{money(tariff.import_rate)}</p>
          </div>
          <div>
            <p className="text-sm">You get per unit you send back</p>
            <p className="text-2xl font-bold">{money(tariff.export_rate)}</p>
          </div>
        </div>
        <p>A unit is one kWh. Units sent back earn much less than units you buy cost, so using your own solar is worth more than selling it. Appliance costs above are separate.</p>
        {live && live.grid_export_kw > 0 && (
          <p className="font-semibold">Sending back {kw(live.grid_export_kw)} kW right now earns about {money(live.grid_export_kw * tariff.export_rate)} per hour.</p>
        )}
        <p className="text-sm">Estimate only. Your bill adds taxes and charges. {ctx.ownRates ? "Your rates." : "Default rates."}</p>
      </Rise>

      <details className="card text-sm">
        <summary className="flex min-h-12 cursor-pointer items-center font-semibold">Reading states (for testing)</summary>
        <p className="py-2">Show how this page looks when the solar feed is late. Weather and time are set in the bar at the top.</p>
        <div className="flex flex-wrap gap-x-4">
          <Link className="action-link" href={freshLink}>Fresh</Link>
          <Link className="action-link" href={stateLink("stale")}>Stale</Link>
          <Link className="action-link" href={stateLink("missing")}>Missing</Link>
          <Link className="action-link" href={stateLink("empty")}>Empty</Link>
        </div>
        <Link className="action-link" href={withCarry()}>Reload this page</Link>
      </details>
      </div>
      </div>
    </>
  );
}
