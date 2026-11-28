import { cookies } from "next/headers";
import { loadDay } from "../../lib/day";
import type { DayQuery } from "../../lib/day";
import { cookieNames, parseFontSize } from "../../lib/settings";
import { Rise } from "../components/motion-kit";
import { FontSizeControl, RatesForm } from "../components/prefs";

export const dynamic = "force-dynamic";

export default async function Settings({ searchParams }: { searchParams: Promise<DayQuery> }) {
  const ctx = await loadDay(await searchParams);
  const size = parseFontSize((await cookies()).get(cookieNames.size)?.value);
  return (
    <>
      <title>Settings | WattWorth</title>
      <h1 className="text-3xl font-bold">Settings</h1>
      <div className="grid gap-5 lg:grid-cols-2 lg:items-start">
      <Rise as="section" className="card space-y-3" aria-labelledby="rates-set">
        <h2 id="rates-set" className="eyebrow">Your electricity rates</h2>
        <p>
          Every rupee figure in the app uses these two prices. Find them on your bill, or ask your installer.
          Until you save your own, the default rates are used.
        </p>
        <RatesForm buy={ctx.tariff.import_rate} sell={ctx.tariff.export_rate} own={ctx.ownRates} />
        <p className="text-sm">Saved on this device only. Estimates still leave out taxes and charges.</p>
      </Rise>
      <Rise as="section" order={1} className="card space-y-3" aria-labelledby="size-set">
        <h2 id="size-set" className="eyebrow">Text size</h2>
        <p>Drag the slider to make every word in the app bigger or smaller. It is also in the menu on the left.</p>
        <FontSizeControl initial={size} />
      </Rise>
      </div>
    </>
  );
}
