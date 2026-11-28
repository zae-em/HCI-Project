"use client";

import { useState } from "react";
import { estimateCost } from "../../lib/cost";
import type { Appliance, Tariff } from "../../lib/cost";

// D6 (A-03): three plain choices instead of asking for spare solar in kW.
const choices = [
  { id: "none", label: "No sun, or I am not sure", spareKw: 0 },
  { id: "little", label: "Little spare solar (cloudy)", spareKw: 0.5 },
  { id: "some", label: "Some spare solar", spareKw: 1.5 },
  { id: "lot", label: "A lot of spare solar (bright sun)", spareKw: 3 },
] as const;

export default function ManualEstimate({ appliance, tariff }: {
  appliance: Appliance;
  tariff: Tariff;
}) {
  const [picked, setPicked] = useState<(typeof choices)[number]["id"]>("none");
  const choice = choices.find((item) => item.id === picked) ?? choices[0];
  const estimate = estimateCost(appliance, tariff, { solar_kw: choice.spareKw, home_load_kw: 0 });

  return (
    <fieldset className="space-y-2">
      <legend className="font-semibold">Without a fresh reading, how much sun do you see?</legend>
      {choices.map((item) => (
        <label key={item.id} className="flex min-h-12 items-center gap-3">
          <input type="radio" name="sun" className="size-5" checked={picked === item.id}
            onChange={() => setPicked(item.id)} />
          {item.label}
        </label>
      ))}
      <output className="block text-lg font-bold" aria-live="polite">
        Rough estimate · Rs {Math.round(estimate)} per cycle
      </output>
      <p className="text-sm">A guess from your answer, not a measured value.</p>
    </fieldset>
  );
}
