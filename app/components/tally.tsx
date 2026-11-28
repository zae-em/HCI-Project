"use client";

import { AnimatePresence, motion } from "motion/react";
import { useSyncExternalStore } from "react";
import { CountUp } from "./motion-kit";

// A simple log kept on this device only: each time someone taps "I followed this advice" the
// estimated saving against starting now is added. Tapping again takes it back out.
type Entry = { key: string; name: string; saved: number };
const storeKey = "ww_log";
const changed = "ww-log-changed";

function read(): string {
  try { return window.localStorage.getItem(storeKey) ?? "[]"; } catch { return "[]"; }
}

function entries(raw: string): Entry[] {
  try {
    const list: unknown = JSON.parse(raw);
    return Array.isArray(list) ? list.filter((e): e is Entry => typeof e?.key === "string" && Number.isFinite(e?.saved)) : [];
  } catch { return []; }
}

function write(list: Entry[]) {
  try { window.localStorage.setItem(storeKey, JSON.stringify(list)); } catch { /* storage blocked */ }
  window.dispatchEvent(new Event(changed));
}

function subscribe(callback: () => void) {
  window.addEventListener(changed, callback);
  window.addEventListener("storage", callback);
  return () => { window.removeEventListener(changed, callback); window.removeEventListener("storage", callback); };
}

function useLog() {
  const raw = useSyncExternalStore(subscribe, read, () => "[]");
  return entries(raw);
}

export function FollowButton({ entryKey, name, saving }: { entryKey: string; name: string; saving: number }) {
  const list = useLog();
  const done = list.some((e) => e.key === entryKey);
  const total = list.reduce((sum, e) => sum + e.saved, 0);
  return (
    <div className="space-y-1">
      <button type="button" aria-pressed={done}
        className={"button justify-center " + (done ? "!bg-white !text-stone-950" : "")}
        onClick={() => write(done ? list.filter((e) => e.key !== entryKey)
          : [...list, { key: entryKey, name, saved: Math.round(saving) }])}>
        {done ? "✓ Logged. Tap to undo" : "I followed this advice"}
      </button>
      <p className="text-sm" role="status">
        {done ? "Added about Rs " + Math.round(saving) + " to your log. Total so far: Rs " + Math.round(total) + "."
          : "Adds the saving to your log on this device."}
      </p>
    </div>
  );
}

export function SavingsTally() {
  const list = useLog();
  const total = list.reduce((sum, e) => sum + e.saved, 0);
  return (
    <section className="card space-y-2" aria-labelledby="tally-heading">
      <h2 id="tally-heading" className="eyebrow">Your log</h2>
      <AnimatePresence mode="wait" initial={false}>
        {list.length === 0 ? (
          <motion.p key="empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            Nothing logged yet. Open an appliance and tap “I followed this advice” to start a running total.
          </motion.p>
        ) : (
          <motion.div key="full" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-1">
            <p className="text-3xl font-bold"><CountUp key={total} value={total} prefix="Rs " /></p>
            <p>
              Estimated saved by following the advice {list.length} {list.length === 1 ? "time" : "times"},
              compared with running on grid power. {list.map((e) => e.name).join(", ")}.
            </p>
            <button type="button" className="action-link" onClick={() => write([])}>Clear my log</button>
          </motion.div>
        )}
      </AnimatePresence>
      <p className="text-sm">Estimates, kept on this device. A monthly total needs real days of readings.</p>
    </section>
  );
}
