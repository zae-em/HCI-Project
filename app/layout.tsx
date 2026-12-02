import type { Metadata } from "next";
import { cookies } from "next/headers";
import { Suspense } from "react";
import "./globals.css";
import { accountsConfigured, currentSession } from "../lib/accounts";
import { liveNow } from "../lib/day";
import { cookieNames, parseDay, parseFontSize } from "../lib/settings";
import { weathers } from "../lib/solar";
import { MotionProvider } from "./components/motion-kit";
import { PracticeBar } from "./components/prefs";
import { MobileBar, Sidebar } from "./components/shell";

export const metadata: Metadata = {
  title: "WattWorth",
  description: "Compare the cost of running an appliance now or later.",
};

// A link's ?weather= wins over the cookie. This runs before the first paint so the page never
// shows the wrong colours first. Colours are visual only: the Weather and time bar still names the weather.
const weatherScript = "(function(){try{var w=new URLSearchParams(location.search).get('weather');" +
  "if(" + JSON.stringify(Object.keys(weathers)) + ".indexOf(w)>=0)document.documentElement.setAttribute('data-weather',w);}catch(e){}})();";

export default async function Layout({ children }: { children: React.ReactNode }) {
  const jar = await cookies();
  const session = await currentSession();
  const account = session ? { username: session.username, role: session.role } : null;
  const accountsOn = accountsConfigured();
  const size = parseFontSize(jar.get(cookieNames.size)?.value);
  let raw = "";
  try { raw = decodeURIComponent(jar.get(cookieNames.day)?.value ?? ""); } catch { raw = ""; }
  const day = parseDay(raw);
  const picked = day.time ? Number(day.time.slice(0, 2)) * 60 + Number(day.time.slice(3)) : null;
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Karachi", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
    .formatToParts(liveNow());
  const get = (type: string) => Number(parts.find((part) => part.type === type)?.value);
  const real = get("hour") * 60 + get("minute");

  return (
    <html lang="en" style={{ fontSize: size + "px" }} data-weather={day.weather ?? "sunny"} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: weatherScript }} />
      </head>
      <body>
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-3 focus:font-semibold">Skip to main content</a>
        <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
          <div className="blob blob-a" /><div className="blob blob-b" /><div className="blob blob-c" /><div className="rain" />
        </div>
        <MotionProvider>
          <div className="min-h-screen lg:flex">
            <Suspense fallback={null}>
              <Sidebar initialFont={size} account={account} accountsOn={accountsOn} />
              <MobileBar account={account} accountsOn={accountsOn} />
            </Suspense>
            <div className="min-w-0 flex-1 pb-24 lg:pb-0">
              <Suspense fallback={null}>
                <PracticeBar initialWeather={day.weather ?? "sunny"} realMinutes={real} pickedMinutes={picked} />
              </Suspense>
              <main id="main" className="mx-auto w-full max-w-6xl space-y-6 px-4 py-6 lg:px-8 lg:py-8">
                {children}
              </main>
            </div>
          </div>
        </MotionProvider>
      </body>
    </html>
  );
}
