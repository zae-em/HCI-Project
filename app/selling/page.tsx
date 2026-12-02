import Link from "next/link";
import { loadDay, snapshot } from "../../lib/day";
import type { DayQuery } from "../../lib/day";
import { kw, money } from "../../lib/format";
import { CountUp, Rise } from "../components/motion-kit";

export const dynamic = "force-dynamic";

// Selling Extra Solar as its own page (RB3): the two rates in large type, plainly labelled.
export default async function Selling({ searchParams }: { searchParams: Promise<DayQuery> }) {
  const ctx = await loadDay(await searchParams);
  const { live } = snapshot(ctx, { id: "x", name: "x", power_kw: 1, minutes: 60 });
  const sending = live ? Math.round(live.grid_export_kw * 100) / 100 : 0;

  return (
    <>
      <title>Selling Extra Solar | WattWorth</title>
      <h1 className="text-3xl font-bold">Selling Extra Solar</h1>
      <div className="grid gap-5 lg:grid-cols-2 lg:items-start">
      <Rise as="section" className="card-hero space-y-4" aria-labelledby="rates-heading">
        <h2 id="rates-heading" className="eyebrow">{ctx.ownRates ? "Your rates" : "Default rates"}</h2>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <p className="text-sm">You pay per unit you buy</p>
            <p className="text-3xl font-bold"><CountUp value={ctx.tariff.import_rate} prefix="Rs " /></p>
          </div>
          <div>
            <p className="text-sm">You get per unit you send back</p>
            <p className="text-3xl font-bold"><CountUp value={ctx.tariff.export_rate} prefix="Rs " /></p>
          </div>
        </div>
        <p>A unit is one kWh. Units sent back earn much less than units you buy cost, so using your own solar is worth more than selling it.</p>
        <p className="text-sm">Estimate only. Your bill adds taxes and charges.</p>
      </Rise>

      <Rise as="section" order={1} className="card space-y-2" aria-labelledby="export-heading">
        <h2 id="export-heading" className="eyebrow">Right now</h2>
        {live && sending > 0 ? (
          <p className="text-lg font-bold">Sending back {kw(sending)} kW earns about {money(sending * ctx.tariff.export_rate)} per hour.</p>
        ) : live ? (
          <p className="text-lg font-bold">Nothing is being sent back right now. Your home is using all the solar, or there is none.</p>
        ) : (
          <p className="text-lg font-bold">Needs a fresh solar reading.</p>
        )}
      </Rise>

      </div>
      <Link className="action-link" href="/settings">These are not your rates? Change them in Settings</Link>
    </>
  );
}
