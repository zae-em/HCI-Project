import Link from "next/link";
import { loadDay, snapshot, whenLabel } from "../../lib/day";
import type { DayQuery } from "../../lib/day";
import { kw, money } from "../../lib/format";
import { customHref } from "../../lib/settings";
import { weathers } from "../../lib/solar";
import { CountUp, Rise } from "../components/motion-kit";
import { Stat } from "../components/stat";

export const dynamic = "force-dynamic";

const probe = { id: "x", name: "x", power_kw: 1, minutes: 60 };

// Usage & Costs as its own page: what the home is using now, and what one cycle of every
// appliance costs now and after sunset, in rupees (R2).
export default async function Usage({ searchParams }: { searchParams: Promise<DayQuery> }) {
  const ctx = await loadDay(await searchParams);
  const { live, age, extraKw, baseKw } = snapshot(ctx, probe);
  const rows = ctx.appliances.map((a) => ({
    a, s: snapshot(ctx, a),
    href: "saved" in a && a.saved ? customHref({ name: a.name, kw: a.power_kw, min: a.minutes }).toString() : "/cost/" + a.id,
  }));

  return (
    <>
      <title>Usage &amp; Costs | WattWorth</title>
      <h1 className="text-3xl font-bold">Usage &amp; Costs</h1>
      <p className="text-sm">{whenLabel(ctx)} · {weathers[ctx.weather].label}</p>
      <Rise as="section" className="card space-y-2" aria-labelledby="usage-help">
        <h2 id="usage-help" className="eyebrow">How to read this page</h2>
        <ul className="list-disc space-y-1 pl-5">
          <li><strong>Right now</strong> is what your home is doing this moment: how much power your solar panels make, how much your home uses, and how much has to come from the grid.</li>
          <li><strong>Your home using</strong> is the house’s normal use plus any appliance you marked as running.</li>
          <li>The list below shows what one run of each appliance would cost if you start it now, next to what it would cost after sunset on grid power only.</li>
          <li>If the “start now” cost is low or says “solar covers it”, your panels are making enough to run it.</li>
        </ul>
      </Rise>

      <div className="grid gap-5 lg:grid-cols-3 lg:items-start">
      {live ? (
        <Rise as="section" className="card-hero space-y-3" aria-labelledby="usage-now">
          <h2 id="usage-now" className="eyebrow">Right now</h2>
          <dl className="grid gap-3">
            <Stat icon="☀️" label="Solar making" tone="sun"><CountUp value={live.solar_kw} decimals={2} suffix=" kW" /></Stat>
            <Stat icon="🏠" label="Your home using" tone="home">{kw(live.home_load_kw)} kW{extraKw > 0 && baseKw !== undefined ? <span className="block text-sm font-normal">{kw(baseKw)} kW normal use + {extraKw.toFixed(1)} kW running</span> : null}</Stat>
            <Stat icon="🔌" label="Taken from the grid" tone="grid">{kw(live.grid_import_kw)} kW</Stat>
          </dl>
          <p className="text-sm">{ctx.when === "live" ? "Latest reading, " + (age === 0 ? "just now" : age + (age === 1 ? " minute ago" : " minutes ago")) + "." : "Estimate for this time from the day’s forecast."}</p>
        </Rise>
      ) : (
        <Rise as="section" role="alert" className="card space-y-2 border-2 border-red-800 bg-red-50">
          <h2 className="text-2xl font-bold"><span aria-hidden="true">⚠ </span>Solar reading is {age === null ? "missing" : age + " minutes old"}</h2>
          <p className="font-semibold">Do not use the figures below to decide now.</p>
        </Rise>
      )}

      <Rise as="section" order={1} dim={!live} className="card space-y-3 lg:col-span-2" aria-labelledby="costs-heading">
        <h2 id="costs-heading" className="eyebrow">One cycle of each appliance</h2>
        <ul className="divide-y divide-stone-200">
          {rows.map(({ a, s, href }) => (
            <li key={a.id}>
              <Link href={href} className="flex min-h-14 items-center justify-between gap-3 py-2 hover:bg-amber-50">
                <span><span className="block font-bold">{a.name}</span><span className="text-sm">{a.minutes} min · {kw(a.power_kw)} kW</span></span>
                <span className="text-right">
                  <span className="block text-sm">Start now</span>
                  <span className="block text-xl font-bold">{s.nowCost === undefined ? "Not sure" : money(s.nowCost)}</span>
                  <span className="block text-sm">{s.nowCost !== undefined && s.nowCost < 0.5 ? "solar covers it" : "after sunset " + money(s.gridCost)}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
        <p className="text-sm">Estimates only. Your bill adds taxes and charges. {ctx.ownRates ? "Using your rates." : "Using default rates."}</p>
      </Rise>
      </div>
    </>
  );
}
