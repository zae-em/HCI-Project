import Link from "next/link";
import { loadDay, snapshot, whenLabel } from "../lib/day";
import type { DayQuery } from "../lib/day";
import { clock, hourOf, kw, money } from "../lib/format";
import { buildRows } from "../lib/rows";
import { weathers } from "../lib/solar";
import ApplianceHome from "./components/appliance-home";
import { RunToggle } from "./components/run-toggle";
import { CountUp, Rise } from "./components/motion-kit";
import RunOrder from "./components/run-order";
import type { RunRow } from "./components/run-order";
import { Stat } from "./components/stat";
import { SavingsTally } from "./components/tally";

export const dynamic = "force-dynamic";

// The hub: current power first (D5 I4), the whole day's run order (A-05), then the appliance list.
// Old shared links may still carry ?v=after. It is accepted and ignored.
export default async function Home({ searchParams }: { searchParams: Promise<DayQuery> }) {
  const ctx = await loadDay(await searchParams);
  const status = snapshot(ctx, { id: "none", name: "none", power_kw: 1, minutes: 60 });
  const runningNow = ctx.appliances.filter((a) => ctx.running.has(a.id));
  const runningKw = runningNow.reduce((sum, a) => sum + a.power_kw, 0);
  const runningIds = [...ctx.running];
  // Spare solar goes to the biggest running appliances first, after the house's normal use.
  let spare = status.live && status.baseKw !== undefined ? Math.max(0, status.live.solar_kw - status.baseKw) : 0;
  const shares = new Map<string, number>();
  for (const a of [...runningNow].sort((x, y) => y.power_kw - x.power_kw)) {
    const used = Math.min(a.power_kw, spare);
    shares.set(a.id, used);
    spare -= used;
  }
  const rows: RunRow[] = buildRows(ctx);
  const possible = rows.reduce((sum, row) => sum + row.saving, 0);
  const live = status.live;

  return (
    <>
      <title>My Appliances | WattWorth</title>
      <div>
        <h1 className="text-3xl font-bold">My Appliances</h1>
        <p>Pick an appliance, or see when each one is cheapest to run today.</p>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        {live ? (
          <Rise as="section" className="card-hero space-y-4 lg:col-span-2" aria-labelledby="now-heading">
            <div aria-hidden="true" className="pointer-events-none absolute -right-12 -top-12 h-52 w-52 rounded-full bg-[var(--hero-glow)] blur-3xl motion-safe:animate-pulse" />
            <h2 id="now-heading" className="eyebrow relative">{whenLabel(ctx)} · {weathers[ctx.weather].label}</h2>
            <div className="relative">
              <p className="text-sm">{ctx.when === "live" ? "Solar power at this moment, not today’s total" : "Solar power at this time, not the day’s total"}</p>
              <p className="text-5xl font-bold"><CountUp value={live.solar_kw} decimals={2} suffix=" kW" /></p>
            </div>
            <dl className="relative grid gap-3 sm:grid-cols-2">
              <Stat icon="🏠" label="Your home using" tone="home">{kw(live.home_load_kw)} kW</Stat>
              <Stat icon="🔌" label="Taken from the grid" tone="grid">{kw(live.grid_import_kw)} kW</Stat>
            </dl>
            {possible >= 1 ? (
              <p className="saving relative"><span aria-hidden="true">✓</span>
                <span>Following today’s plan could save about {money(possible)} compared with running everything on grid power, one cycle each.</span></p>
            ) : (
              <p className="relative font-semibold">No appliance has a better time left today. Tomorrow’s best times are in the run order below.</p>
            )}
          </Rise>
        ) : (
          <Rise as="section" role="alert" className="card space-y-2 border-2 border-red-800 bg-red-50 lg:col-span-2">
            <h2 className="text-2xl font-bold"><span aria-hidden="true">⚠ </span>
              {ctx.samples.length === 0 ? "No solar readings yet" : status.age === null ? "Today’s solar reading is missing"
                : "Solar reading is " + status.age + " minutes old"}</h2>
            <p className="font-semibold">Do not use any appliance advice until a fresh reading arrives.</p>
            <Link className="action-link" href="/">Check for a fresh reading ↻</Link>
          </Rise>
        )}
        <div className="space-y-5">
          <Rise order={1} as="section" className="card space-y-3" aria-labelledby="running-heading">
            <h2 id="running-heading" className="eyebrow">Running now</h2>
            {ctx.when !== "live" ? (
              <p>Running appliances count at the current time only. Press “Reset to now” to see them.</p>
            ) : runningNow.length === 0 ? (
              <p>Nothing is marked as running. Use “Mark as running” on an appliance below and it will count towards your home’s use. Solar goes to the biggest running appliances first.</p>
            ) : (
              <>
                <p className="text-2xl font-bold">{runningKw.toFixed(1)} kW <span className="text-base font-semibold">from {runningNow.length} appliance{runningNow.length === 1 ? "" : "s"}</span></p>
                <ul className="space-y-2">
                  {runningNow.map((a) => (
                    <li key={a.id} className="flex items-center justify-between gap-2">
                      <span>
                        <span className="block font-semibold">{a.name} · {kw(a.power_kw)} kW</span>
                        <span className="block text-sm">
                          {(shares.get(a.id) ?? 0) >= a.power_kw - 0.05 ? "All on solar"
                            : (shares.get(a.id) ?? 0) < 0.05 ? "All from the grid"
                            : (shares.get(a.id) ?? 0).toFixed(1) + " kW solar, " + (a.power_kw - (shares.get(a.id) ?? 0)).toFixed(1) + " kW grid"}
                        </span>
                      </span>
                      <RunToggle id={a.id} name={a.name} running all={runningIds} />
                    </li>
                  ))}
                </ul>
              </>
            )}
          </Rise>
          <Rise order={2}><SavingsTally /></Rise>
        </div>
      </div>

      <Rise as="section" order={2} className="space-y-3" aria-labelledby="order-heading">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="order-heading" className="text-xl font-bold">Run order for today</h2>
          <Link className="action-link" href="/advice">See the details</Link>
        </div>
        {live ? <RunOrder rows={rows} nowHour={hourOf(ctx.now, ctx.today)} />
          : <p className="card">Run order appears once a fresh solar reading is available.</p>}
      </Rise>

      <section className="space-y-3" aria-labelledby="pick-heading">
        <h2 id="pick-heading" className="text-xl font-bold">Pick an appliance</h2>
        <ApplianceHome stored={ctx.stored} saved={ctx.saved} running={runningIds} favorites={ctx.favorites} />
      </section>
    </>
  );
}
