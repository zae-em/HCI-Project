"use client";

import { motion } from "motion/react";
import Link from "next/link";
import { sunrise, sunset } from "../../lib/solar";

export type RunRow = {
  id: string; name: string; href: string;
  windowText?: string; fromHour?: number; toHour?: number; cost?: number;
  note: string; saving: number; kw?: number;
};

const axisFrom = sunrise - 1, axisTo = sunset + 1;
const pct = (hour: number) => Math.min(100, Math.max(0, ((hour - axisFrom) / (axisTo - axisFrom)) * 100));

// Every appliance on one day line, best start first. The words carry the meaning, the bars only
// show where in the day each window sits.
export default function RunOrder({ rows, nowHour }: { rows: RunRow[]; nowHour: number }) {
  return (
    <div className="space-y-3">
      <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {rows.map((row, index) => (
          <motion.li key={row.id} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}
            transition={{ type: "spring", stiffness: 260, damping: 26, delay: Math.min(index, 8) * 0.06 }}>
            <Link href={row.href} className="card block h-full space-y-2 transition hover:-translate-y-0.5 hover:border-amber-500 hover:bg-amber-50 hover:shadow-xl active:scale-[0.99]">
              <span className="flex items-baseline justify-between gap-3">
                <span className="font-bold">{row.name}</span>
                <span className="text-right font-bold">{row.windowText ?? "No better time today"}</span>
              </span>
              <span aria-hidden="true" className="relative block h-3 rounded-full bg-stone-200">
                {row.fromHour !== undefined && row.toHour !== undefined && (
                  <motion.span className="absolute inset-y-0 rounded-full bg-green-700" style={{
                    left: pct(row.fromHour) + "%", width: Math.max(2, pct(row.toHour) - pct(row.fromHour)) + "%", originX: 0,
                  }} initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 0.6, delay: 0.25 + index * 0.06 }} />
                )}
                <span className="absolute -inset-y-1 w-1 rounded-full bg-amber-600" style={{ left: pct(nowHour) + "%" }} />
              </span>
              <span className="block text-sm">{row.note}</span>
            </Link>
          </motion.li>
        ))}
      </ul>
      <p className="flex justify-between text-sm" aria-hidden="true">
        <span>{Math.round(axisFrom)} am</span><span>12 pm</span><span>{Math.round(axisTo) - 12} pm</span>
      </p>
      <p className="text-sm">Green bar: when to run. Amber mark: now.</p>
    </div>
  );
}
