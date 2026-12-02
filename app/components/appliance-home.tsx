"use client";

import { AnimatePresence, motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Appliance } from "../../lib/cost";
import { kw } from "../../lib/format";
import { customHref, maxSaved } from "../../lib/settings";
import type { SavedAppliance } from "../../lib/settings";
import { PressLink } from "./motion-kit";
import { saveSetting } from "../actions";
import { RunToggle } from "./run-toggle";

function icon(name: string) {
  const n = name.toLowerCase();
  if (n.includes("wash")) return "🧺";
  if (n === "ac" || n.includes("air con")) return "❄️";
  if (n.includes("geyser") || n.includes("heater")) return "🔥";
  if (n.includes("iron")) return "👔";
  if (n.includes("motor") || n.includes("pump")) return "💧";
  return "🔌";
}

type Row = { key: string; name: string; kw: number; min: number; href: string; index: number };

// Usage groups for a long list: the appliances that draw the most power come first.
const groups = [
  { title: "High use (2 kW and above)", test: (kw: number) => kw >= 2 },
  { title: "Everyday (1 to 2 kW)", test: (kw: number) => kw >= 1 && kw < 2 },
  { title: "Light (under 1 kW)", test: (kw: number) => kw < 1 },
];

// D6 (A-10): appliances you add are kept on this device (a cookie), so they are still there next
// time and open a real cost page. Running ones, and the ones you star, come first.
export default function ApplianceHome({ stored, saved, running, favorites }: {
  stored: Appliance[]; saved: SavedAppliance[]; running: string[]; favorites: string[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");

  async function keep(next: SavedAppliance[]) {
    await saveSetting("apps", JSON.stringify(next));
    router.refresh();
  }

  async function star(key: string) {
    const next = favorites.includes(key) ? favorites.filter((id) => id !== key) : [...favorites, key];
    await saveSetting("fav", JSON.stringify(next));
    router.refresh();
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const name = String(form.get("name") ?? "").trim();
    const min = Number(form.get("minutes"));
    const kw = Number(form.get("kw"));
    const problems: string[] = [];
    if (name === "") problems.push("Name: enter a name.");
    if (!Number.isInteger(min) || min < 1 || min > 720) problems.push("Cycle minutes: enter a whole number from 1 to 720.");
    if (!Number.isFinite(kw) || kw <= 0 || kw > 20) problems.push("Power: enter kW above 0, up to 20.");
    if (saved.length >= maxSaved) problems.push("You can keep up to " + maxSaved + " added appliances. Remove one first.");
    if (problems.length > 0) return setErrors(problems);
    keep([...saved, { name: name.slice(0, 40), kw, min }]);
    setErrors([]);
    setOpen(false);
    setNotice(name + " was added and is saved on this device.");
  }

  const field = "min-h-12 w-full rounded-xl border border-stone-600 px-3 transition focus:border-amber-600 focus:ring-2 focus:ring-amber-300";
  const allRows: Row[] = [
    ...stored.map((a) => ({ key: a.id, name: a.name, kw: a.power_kw, min: a.minutes, href: "/cost/" + a.id, index: -1 })),
    ...saved.map((a, index) => ({ key: "saved-" + index, name: a.name, kw: a.kw, min: a.min, href: customHref(a), index })),
  ];
  const needle = search.trim().toLowerCase();
  const rows = allRows
    .filter((row) => row.name.toLowerCase().includes(needle))
    .sort((a, b) => Number(running.includes(b.key)) - Number(running.includes(a.key)) || b.kw - a.kw);
  const faved = rows.filter((row) => favorites.includes(row.key));
  const rest = rows.filter((row) => !favorites.includes(row.key));
  const grouped = allRows.length > 6;

  function card(row: Row, index: number) {
    const isFav = favorites.includes(row.key);
    return (
      <motion.li key={row.key} layout initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 260, damping: 26, delay: Math.min(index, 8) * 0.06 }}
        className="space-y-2">
        <div className="relative">
          <PressLink whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }} href={row.href}
            className="card flex min-h-20 items-center justify-between gap-4 pr-16 hover:border-amber-500 hover:bg-amber-50 hover:shadow-xl">
            <span className="flex items-center gap-3">
              <span aria-hidden="true" className="flex h-10 w-10 items-center justify-center rounded-full bg-amber-100 text-lg">
                {icon(row.name)}
              </span>
              <span>
                <span className="block font-bold">{row.name}</span>
                <span className="text-sm">{row.min} min cycle · {kw(row.kw)} kW{row.index >= 0 ? " · added by you" : ""}</span>
              </span>
            </span>
          </PressLink>
          <button type="button" aria-pressed={isFav} aria-label={(isFav ? "Remove from favourites: " : "Add to favourites: ") + row.name}
            onClick={() => star(row.key)}
            className="absolute right-3 top-1/2 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full text-2xl transition hover:bg-amber-100 active:scale-90">
            <span aria-hidden="true" className={isFav ? "text-amber-500" : "text-stone-400"}>{isFav ? "★" : "☆"}</span>
          </button>
        </div>
        <div className="flex gap-2">
          <RunToggle id={row.key} name={row.name} running={running.includes(row.key)} all={running} />
          {row.index >= 0 && (
            <button type="button" className="min-h-12 rounded-2xl border border-stone-400 bg-white px-4 font-semibold hover:bg-red-50"
              aria-label={"Remove " + row.name}
              onClick={() => keep(saved.filter((_, i) => i !== row.index))}>
              Remove
            </button>
          )}
        </div>
      </motion.li>
    );
  }

  const gridClass = "grid gap-3 sm:grid-cols-2 xl:grid-cols-3";
  return (
    <div className="space-y-6">
      {allRows.length > 6 && (
        <div className="space-y-1">
          <label className="block font-semibold" htmlFor="appliance-search">Search your appliances</label>
          <input id="appliance-search" type="search" value={search} onChange={(event) => setSearch(event.target.value)}
            className="min-h-12 w-full rounded-xl border border-stone-600 bg-white px-3" placeholder="For example: AC" />
        </div>
      )}

      {rows.length === 0 && (
        <p className="card" role="status">{allRows.length === 0 ? "No appliances are set up for this household yet." : "No appliance matches that search."}</p>
      )}

      {faved.length > 0 && (
        <section className="space-y-2" aria-labelledby="fav-heading">
          <h3 id="fav-heading" className="font-bold">★ Favourites</h3>
          <ul className={gridClass} aria-label="Favourite appliances">{faved.map(card)}</ul>
        </section>
      )}

      {grouped
        ? groups.map((group) => {
            const inGroup = rest.filter((row) => group.test(row.kw));
            return inGroup.length === 0 ? null : (
              <section key={group.title} className="space-y-2" aria-label={group.title}>
                <h3 className="font-bold">{group.title}</h3>
                <ul className={gridClass}>{inGroup.map(card)}</ul>
              </section>
            );
          })
        : rest.length > 0 && (
          <section className="space-y-2" aria-label="Appliances">
            {faved.length > 0 && <h3 className="font-bold">Everything else</h3>}
            <ul className={gridClass}>{rest.map(card)}</ul>
          </section>
        )}

      <motion.section layout className="card space-y-3" aria-label="Add an appliance">
        {open && <h2 id="add-heading" className="font-bold">Add an appliance</h2>}
        {open && <p className="text-sm">All three fields are required. Typical power: iron 1 to 2 kW, washing machine 0.5 to 1 kW, AC 1.5 to 2.5 kW.</p>}
        {!open && (
          <button type="button" className="button sm:max-w-sm" aria-expanded={false}
            onClick={() => { setOpen(true); setNotice(""); }}>
            Add an appliance <span aria-hidden="true">+</span>
          </button>
        )}
        <AnimatePresence initial={false}>
          {open && (
            <motion.form key="add-form" onSubmit={submit} className="grid gap-3 sm:grid-cols-3" noValidate
              initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }}
              style={{ overflow: "hidden" }}>
              <div className="space-y-1">
                <label className="block font-semibold" htmlFor="add-name">Name (required)</label>
                <input className={field} id="add-name" name="name" type="text" autoComplete="off" />
              </div>
              <div className="space-y-1">
                <label className="block font-semibold" htmlFor="add-minutes">Cycle minutes (required, 1 to 720)</label>
                <input className={field} id="add-minutes" name="minutes" type="number" inputMode="numeric"
                  min="1" max="720" step="1" />
              </div>
              <div className="space-y-1">
                <label className="block font-semibold" htmlFor="add-kw">Power in kW (required, above 0, up to 20)</label>
                <input className={field} id="add-kw" name="kw" type="number" inputMode="decimal" min="0" step="any" />
              </div>
              {errors.length > 0 && (
                <ul role="alert" className="list-disc space-y-1 pl-5 font-semibold sm:col-span-3">
                  {errors.map((message) => <li key={message}>{message}</li>)}
                </ul>
              )}
              <div className="flex flex-wrap items-center gap-3 sm:col-span-3">
                <button className="button sm:max-w-xs" type="submit">Add to my appliances</button>
                <button type="button" className="action-link" onClick={() => { setOpen(false); setErrors([]); }}>Cancel</button>
              </div>
            </motion.form>
          )}
        </AnimatePresence>
        <p className="text-sm" role="status" hidden={!notice}>{notice}</p>
      </motion.section>
    </div>
  );
}
