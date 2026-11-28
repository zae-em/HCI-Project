import Link from "next/link";
import { Rise } from "../components/motion-kit";

export const dynamic = "force-dynamic";

type Query = { n?: string; a?: string; w?: string; u?: string };
const cut = (value: string | undefined, max: number) => (value ?? "").slice(0, max);

// For the person who gets the WhatsApp message and may never open the app (R4, D5 I5 and I8):
// big type, the advice, how long it holds, and a plain statement that it is advice, not a rule.
export default async function Family({ searchParams }: { searchParams: Promise<Query> }) {
  const q = await searchParams;
  const name = cut(q.n, 40), advice = cut(q.a, 240), window = cut(q.w, 40), until = cut(q.u, 20);
  return (
    <div className="mx-auto w-full max-w-xl space-y-6">
      <title>Message from your family | WattWorth</title>
      <h1 className="text-3xl font-bold">Message from your family</h1>
      {advice ? (
        <Rise as="section" className="card-hero space-y-4" aria-labelledby="family-advice">
          <h2 id="family-advice" className="eyebrow">{name || "Appliance"}</h2>
          {window && (
            <div>
              <p className="text-lg">Best time to run</p>
              <p className="text-4xl font-bold">{window}</p>
            </div>
          )}
          <p className="text-2xl font-bold">{advice}</p>
          {until && <p className="text-xl font-semibold">Good until {until}. After that, ask again.</p>}
        </Rise>
      ) : (
        <p className="card text-xl">This link has no message in it. Ask your family to send it again.</p>
      )}
      <Rise as="section" order={1} className="card space-y-2">
        <h2 className="text-xl font-bold">This is advice, not a rule</h2>
        <p className="text-xl">If guests come, someone is unwell or the house needs it earlier, run it when you need to. Sunny hours just cost less.</p>
        <p className="text-lg">It is an estimate, and real clouds can change it.</p>
      </Rise>
      <Link className="button justify-center text-xl" href="/">Open WattWorth</Link>
    </div>
  );
}
