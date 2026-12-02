"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { checkRates, cookieNames, fontSize } from "../../lib/settings";
import { weathers } from "../../lib/solar";
import { saveSetting } from "../actions";
import type { Weather } from "../../lib/solar";

export function writeCookie(name: string, value: string) {
  document.cookie = name + "=" + encodeURIComponent(value) + "; path=/; max-age=31536000; samesite=lax";
}

function clockLabel(minutes: number) {
  const h = Math.floor(minutes / 60), m = minutes % 60;
  return (h % 12 === 0 ? 12 : h % 12) + ":" + String(m).padStart(2, "0") + (h < 12 ? " am" : " pm");
}

// The clock follows real time, rounded down to the latest 10-minute reading (12:37 shows 12:30 until
// 12:40) and refreshes the page when the reading changes. Dragging the slider looks at another time:
// later than now is an estimate, earlier is earlier today. Reset goes back to now. The weather picks
// the kind of day. The choice is kept in a cookie. A link's ?weather= and ?time= take over when present.
function karachiMinutes() {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Karachi", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(new Date());
  const get = (type: string) => Number(parts.find((part) => part.type === type)?.value);
  return get("hour") * 60 + Math.floor(get("minute") / 10) * 10;
}

export function PracticeBar({ initialWeather, realMinutes, pickedMinutes }: {
  initialWeather: Weather; realMinutes: number; pickedMinutes: number | null;
}) {
  const router = useRouter();
  const path = usePathname();
  const params = useSearchParams();
  const qWeather = params.get("weather");
  const qTime = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(params.get("time") ?? "");
  const [weather, setWeather] = useState<Weather>(
    qWeather && qWeather in weathers ? (qWeather as Weather) : initialWeather);
  const [picked, setPicked] = useState<number | null>(qTime ? Number(qTime[1]) * 60 + Number(qTime[2]) : pickedMinutes);
  const [real, setReal] = useState(realMinutes);
  const [pending, start] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const pickedRef = useRef(picked);
  pickedRef.current = picked;

  // Page colours, logo and tab icon follow the picked weather at once (visual only).
  useEffect(() => {
    document.documentElement.setAttribute("data-weather", weather);
    document.querySelectorAll<HTMLLinkElement>('link[rel~="icon"]').forEach((link) => {
      link.href = "/weather/" + weather + ".svg";
    });
  }, [weather]);

  // Keep the clock moving: when a new 10-minute reading arrives, show it (only while following now).
  useEffect(() => {
    const tick = setInterval(() => {
      const next = karachiMinutes();
      setReal((current) => {
        if (next !== current && pickedRef.current === null) start(() => router.refresh());
        return next;
      });
    }, 15_000);
    return () => clearInterval(tick);
  }, [router]);

  function commit(nextWeather: Weather, nextPicked: number | null) {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const hhmm = nextPicked === null ? "" :
        String(Math.floor(nextPicked / 60)).padStart(2, "0") + ":" + String(nextPicked % 60).padStart(2, "0");
      writeCookie(cookieNames.day, nextWeather + "|" + hhmm);
      const next = new URLSearchParams(params.toString());
      next.delete("weather"); next.delete("time");
      start(() => router.replace(path + (next.size ? "?" + next.toString() : "")));
    }, 220);
  }

  useEffect(() => () => clearTimeout(timer.current), []);

  const minutes = picked ?? real;
  const label = picked === null || picked === real ? "Now" : picked > real ? "Estimated" : "Earlier today";
  return (
    <section aria-label="Weather and time"
      className="z-20 border-b border-amber-900/10 md:sticky md:top-0 bg-white/80 px-4 py-3 backdrop-blur-md lg:px-8">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:gap-6">
        <div className="flex items-center gap-3">
          <label className="font-semibold" htmlFor="day-weather">Weather</label>
          <select id="day-weather" className="min-h-12 rounded-xl border border-stone-600 bg-white px-3"
            value={weather}
            onChange={(event) => { const next = event.target.value as Weather; setWeather(next); commit(next, picked); }}>
            {(Object.keys(weathers) as Weather[]).map((key) => <option key={key} value={key}>{weathers[key].label}</option>)}
          </select>
        </div>
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <label className="font-semibold" htmlFor="day-time">Time</label>
          <input id="day-time" type="range" min={0} max={1430} step={10} value={minutes}
            aria-valuetext={clockLabel(minutes) + ", " + label} className="h-12 min-w-0 flex-1 accent-amber-600"
            onChange={(event) => { const next = Number(event.target.value); setPicked(next); commit(weather, next); }} />
          <output htmlFor="day-time" className="w-24 shrink-0 text-right text-lg font-bold">{clockLabel(minutes)}</output>
        </div>
        <div className="flex items-center gap-3 md:w-72 md:justify-end" role="status">
          <span className={"rounded-full px-3 py-1 text-sm font-bold " +
            (label === "Now" ? "bg-green-200 text-green-950" : label === "Estimated" ? "bg-amber-200 text-amber-950" : "bg-sky-200 text-sky-950")}>
            {pending ? "Updating…" : label}
          </span>
          {picked !== null && (
            <button type="button" className="min-h-12 whitespace-nowrap rounded-full border border-stone-950 bg-white px-4 font-semibold transition active:scale-95"
              onClick={() => { setPicked(null); commit(weather, null); }}>
              Reset to now
            </button>
          )}
        </div>
      </div>
    </section>
  );
}

// Custom text size: a slider from 14 to 28 px with A- and A+ buttons. The page scales at once
// (everything is sized in rem) and the choice is remembered.
export function FontSizeControl({ initial, dark = false }: { initial: number; dark?: boolean }) {
  const [size, setSize] = useState(initial);
  function apply(next: number) {
    const value = Math.min(fontSize.max, Math.max(fontSize.min, next));
    setSize(value);
    document.documentElement.style.fontSize = value + "px";
    writeCookie(cookieNames.size, String(value));
  }
  const button = "inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border font-bold transition active:scale-90 " +
    (dark ? "border-white/60 bg-white/10 text-white hover:bg-white/20" : "border-stone-950 bg-white text-stone-950 hover:bg-stone-100");
  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={"font-size-" + (dark ? "side" : "main")} className="font-semibold">Text size</label>
        <output htmlFor={"font-size-" + (dark ? "side" : "main")} className="text-sm font-bold">{size} px</output>
      </div>
      <div className="flex items-center gap-2">
        <button type="button" className={button} aria-label="Smaller text" onClick={() => apply(size - 1)}>A−</button>
        <input id={"font-size-" + (dark ? "side" : "main")} type="range" min={fontSize.min} max={fontSize.max} step={1}
          value={size} onChange={(event) => apply(Number(event.target.value))}
          aria-valuetext={size + " pixels"} className="h-11 min-w-0 flex-1 accent-amber-500" />
        <button type="button" className={button} aria-label="Bigger text" onClick={() => apply(size + 1)}>A+</button>
      </div>
      {size !== fontSize.normal && (
        <button type="button" className={"text-sm font-semibold underline underline-offset-4 " + (dark ? "text-white" : "")}
          onClick={() => apply(fontSize.normal)}>Back to {fontSize.normal} px</button>
      )}
    </div>
  );
}

export function RatesForm({ buy, sell, own }: { buy: number; sell: number; own: boolean }) {
  const router = useRouter();
  const [errors, setErrors] = useState<string[]>([]);
  const [message, setMessage] = useState("");

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const nextBuy = Number(form.get("buy")), nextSell = Number(form.get("sell"));
    const problems = checkRates(nextBuy, nextSell);
    setErrors(problems);
    if (problems.length) return setMessage("");
    await saveSetting("rates", nextBuy + "," + nextSell);
    setMessage("Saved. Every page now uses Rs " + nextBuy + " to buy and Rs " + nextSell + " sent back.");
    router.refresh();
  }

  async function reset() {
    await saveSetting("rates", null);
    setErrors([]);
    setMessage("Back to the default rates.");
    router.refresh();
  }

  const field = "min-h-12 w-full rounded-xl border border-stone-600 px-3 transition focus:border-amber-600 focus:ring-2 focus:ring-amber-300";
  return (
    <form onSubmit={save} className="space-y-3" noValidate key={buy + "-" + sell}>
      <div className="space-y-1">
        <label className="block font-semibold" htmlFor="rate-buy">Price per unit you buy (Rs, required)</label>
        <input className={field} id="rate-buy" name="buy" type="number" inputMode="decimal" step="any" defaultValue={buy} />
      </div>
      <div className="space-y-1">
        <label className="block font-semibold" htmlFor="rate-sell">Price per unit you send back (Rs, required)</label>
        <input className={field} id="rate-sell" name="sell" type="number" inputMode="decimal" step="any" defaultValue={sell} />
      </div>
      {errors.length > 0 && (
        <ul role="alert" className="list-disc space-y-1 pl-5 font-semibold">
          {errors.map((item) => <li key={item}>{item}</li>)}
        </ul>
      )}
      <button className="button" type="submit">Save my rates</button>
      {own && <button type="button" className="action-link" onClick={reset}>Go back to the default rates</button>}
      <p className="font-semibold" role="status">{message}</p>
    </form>
  );
}
