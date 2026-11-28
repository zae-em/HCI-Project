"use client";

import { motion } from "motion/react";
import { useRouter } from "next/navigation";
import { cookieNames } from "../../lib/settings";
import { writeCookie } from "./prefs";

// Tell the app an appliance is on. It adds that appliance's power to "your home using", so the
// advice for everything else reflects what is really running. It does not switch anything off:
// WattWorth cannot control a real appliance. Kept on this device.
export function RunToggle({ id, name, running, all }: { id: string; name: string; running: boolean; all: string[] }) {
  const router = useRouter();
  function toggle() {
    const next = running ? all.filter((item) => item !== id) : [...all, id];
    writeCookie(cookieNames.run, JSON.stringify(next));
    router.refresh();
  }
  return (
    <motion.button type="button" whileTap={{ scale: 0.96 }} aria-pressed={running} onClick={toggle}
      aria-label={(running ? "Stop " : "Mark as running: ") + name}
      className={"inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl border px-4 font-semibold transition " +
        (running ? "border-green-800 bg-green-100 text-green-950 hover:bg-green-200" : "border-stone-950 bg-white hover:bg-amber-50")}>
      <span aria-hidden="true" className={"h-2.5 w-2.5 rounded-full " + (running ? "bg-green-700 motion-safe:animate-pulse" : "bg-stone-400")} />
      {running ? "Running · tap to stop" : "Mark as running"}
    </motion.button>
  );
}
