import Link from "next/link";
import { loadDay, snapshot, whenLabel } from "../../lib/day";
import type { DayQuery } from "../../lib/day";
import { clock, hourOf, money } from "../../lib/format";
import { buildRows } from "../../lib/rows";
import { weathers } from "../../lib/solar";
import { Rise } from "../components/motion-kit";
import RunOrder from "../components/run-order";
import type { RunRow } from "../components/run-order";

export const dynamic = "force-dynamic";

// Recommendations as its own page (A-05): every appliance's best time, earliest first.
export default async function Advice({ searchParams }: { searchParams: Promise<DayQuery> }) {
  const ctx = await loadDay(await searchParams);
  const rows: RunRow[] = buildRows(ctx);
  const live = snapshot(ctx, { id: "x", name: "x", power_kw: 1, minutes: 60 }).live;

  return (
    <>
      <title>Recommendations | WattWorth</title>
      <h1 className="text-3xl font-bold">Recommendations</h1>
      <p className="text-sm">{whenLabel(ctx)} · {weathers[ctx.weather].label}</p>
      <Rise as="section" className="card space-y-2" aria-labelledby="advice-help">
        <h2 id="advice-help" className="eyebrow">How to read this page</h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>Each card is one appliance. The time on the card is the cheapest stretch left today, when your solar panels make most of the power it needs.</li>
          <li>“Waiting saves” compares that stretch with starting the appliance straight away.</li>
          <li>The green bar shows where in the day that stretch sits. The amber mark is the time now.</li>
          <li>The plan assumes you run each appliance once today. Bigger appliances pick their time first. Each one takes its share of your solar, and smaller ones fit around it, so two big appliances are not planned into the same sunshine.</li>
          <li>“No better time today” means nothing left today is cheaper than starting now. The card then tells you the best time tomorrow if the same weather holds.</li>
          <li>It is advice only. You decide when it runs, and real clouds can change it.</li>
        </ul>
      </Rise>
      {live ? (
        <Rise as="section" aria-label="Run order"><RunOrder rows={rows} nowHour={hourOf(ctx.now, ctx.today)} /></Rise>
      ) : (
        <Rise as="section" role="alert" className="card space-y-2 border-2 border-red-800 bg-red-50">
          <h2 className="text-2xl font-bold"><span aria-hidden="true">⚠ </span>Needs a fresh solar reading</h2>
          <p className="font-semibold">Do not use any appliance advice until one arrives.</p>
          <Link className="action-link" href="/advice">Check for a fresh reading ↻</Link>
        </Rise>
      )}
    </>
  );
}
