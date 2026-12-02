"use client";

import { motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { logout } from "../actions";
import { FontSizeControl } from "./prefs";

// The app frame: a sidebar on laptops, a tab bar on phones. Every item is its own page (A-05).
const icons: Record<string, string> = {
  home: "M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z",
  usage: "M13 2L3 14h9l-1 8 10-12h-9z",
  selling: "M3 17l6-6 4 4 8-8M15 7h6v6",
  advice: "M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7c.6.5 1 1.3 1 2.1V17h6v-.2c0-.8.4-1.6 1-2.1A7 7 0 0 0 12 2z",
  admin: "M12 2l8 4v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10V6z",
  account: "M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z",
  settings: "M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6",
};

const baseItems = [
  { label: "My Appliances", short: "Home", href: "/", icon: "home" },
  { label: "Usage & Costs", short: "Usage", href: "/usage", icon: "usage" },
  { label: "Selling Extra Solar", short: "Selling", href: "/selling", icon: "selling" },
  { label: "Recommendations", short: "Advice", href: "/advice", icon: "advice" },
  { label: "Settings", short: "Settings", href: "/settings", icon: "settings" },
];
const adminItem = { label: "Admin", short: "Admin", href: "/admin", icon: "admin" };

function Icon({ name, className = "h-5 w-5" }: { name: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={icons[name]} /></svg>
  );
}

export function Logo() {
  return (
    <span className="flex items-center gap-2 text-2xl font-bold tracking-tight">
      {/* One glyph per weather; CSS shows the one that matches data-weather on <html>. */}
      <svg viewBox="0 0 32 32" className="h-9 w-9" aria-hidden="true">
        <g className="wx-glyph wx-sunny">
          <g className="logo-spin">
            <circle cx="16" cy="16" r="7" fill="#fbbf24" stroke="#78350f" strokeWidth="2" />
            {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
              <line key={deg} x1="16" y1="3" x2="16" y2="6.5" stroke="#fbbf24" strokeWidth="2.2" strokeLinecap="round"
                transform={`rotate(${deg} 16 16)`} />
            ))}
          </g>
        </g>
        <g className="wx-glyph wx-hazy">
          <circle cx="16" cy="12" r="6" fill="#fcd34d" stroke="#78350f" strokeWidth="2" />
          <g stroke="#e7e5e4" strokeWidth="2.2" strokeLinecap="round">
            <line x1="5" y1="22" x2="27" y2="22" />
            <line x1="8" y1="27" x2="24" y2="27" />
          </g>
        </g>
        <g className="wx-glyph wx-partly-cloudy">
          <circle cx="12" cy="11" r="5.5" fill="#fbbf24" stroke="#78350f" strokeWidth="2" />
          <path transform="translate(5 8) scale(1.1)" d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"
            fill="#f1f5f9" stroke="#475569" strokeWidth="1.6" strokeLinejoin="round" />
        </g>
        <g className="wx-glyph wx-cloudy">
          <path transform="translate(0 -1) scale(1.33)" d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"
            fill="#e2e8f0" stroke="#475569" strokeWidth="1.5" strokeLinejoin="round" />
        </g>
        <g className="wx-glyph wx-rainy">
          <path transform="translate(1 -5) scale(1.25)" d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"
            fill="#cbd5e1" stroke="#475569" strokeWidth="1.6" strokeLinejoin="round" />
          <g stroke="#7dd3fc" strokeWidth="2.2" strokeLinecap="round">
            <line x1="11" y1="23" x2="9.5" y2="28" />
            <line x1="17" y1="23" x2="15.5" y2="28" />
            <line x1="23" y1="23" x2="21.5" y2="28" />
          </g>
        </g>
      </svg>
      WattWorth
    </span>
  );
}

function isCurrent(href: string, path: string) {
  return href === "/" ? path === "/" || path.startsWith("/cost") : path.startsWith(href);
}

export type Account = { username: string; role: "admin" | "member" } | null;

function AccountBox({ account, accountsOn }: { account: Account; accountsOn: boolean }) {
  if (!accountsOn) return null;
  return account ? (
    <div className="space-y-2 rounded-2xl bg-white/10 p-4">
      <p className="text-sm">Signed in as</p>
      <p className="break-all font-bold">{account.username}{account.role === "admin" ? " · admin" : ""}</p>
      <form action={logout}>
        <button type="submit" className="min-h-12 w-full rounded-xl border border-white/60 font-semibold text-white transition hover:bg-white/10 active:scale-95">Log out</button>
      </form>
    </div>
  ) : (
    <div className="space-y-2 rounded-2xl bg-white/10 p-4">
      <p className="text-sm">You are using the demo house.</p>
      <div className="grid grid-cols-2 gap-2">
        <Link href="/login" className="flex min-h-12 items-center justify-center rounded-xl bg-amber-400 font-semibold text-stone-950 transition hover:bg-amber-300 active:scale-95">Log in</Link>
        <Link href="/signup" className="flex min-h-12 items-center justify-center rounded-xl border border-white/60 font-semibold text-white transition hover:bg-white/10 active:scale-95">Sign up</Link>
      </div>
    </div>
  );
}

export function Sidebar({ initialFont, account, accountsOn }: { initialFont: number; account: Account; accountsOn: boolean }) {
  const path = usePathname();
  const items = account?.role === "admin" ? [...baseItems, adminItem] : baseItems;
  return (
    <aside className="sticky top-0 hidden h-screen w-[280px] shrink-0 flex-col gap-6 overflow-y-auto bg-gradient-to-b from-stone-950 via-stone-900 to-amber-950 p-5 text-white lg:flex">
      <Link href="/" className="rounded-xl text-white focus-visible:outline-white"><Logo /></Link>
      <nav aria-label="Main" className="flex-1">
        <ul className="space-y-1">
          {items.map((item) => {
            const current = isCurrent(item.href, path);
            return (
              <li key={item.href} className="relative">
                {current && (
                  <motion.span layoutId="nav-pill" className="absolute inset-0 rounded-2xl bg-amber-400"
                    transition={{ type: "spring", stiffness: 380, damping: 32 }} />
                )}
                <Link href={item.href} aria-current={current ? "page" : undefined}
                  className={"relative flex min-h-12 items-center gap-3 rounded-2xl px-4 font-semibold transition-colors focus-visible:outline-white " +
                    (current ? "text-stone-950" : "text-stone-200 hover:bg-white/10")}>
                  <Icon name={item.icon} />{item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      <AccountBox account={account} accountsOn={accountsOn} />
      <div className="rounded-2xl bg-white/10 p-4"><FontSizeControl initial={initialFont} dark /></div>
    </aside>
  );
}

export function MobileBar({ account, accountsOn }: { account: Account; accountsOn: boolean }) {
  const path = usePathname();
  const items = account?.role === "admin" ? [...baseItems, adminItem] : baseItems;
  return (
    <>
      <header className="flex items-center justify-between bg-gradient-to-r from-stone-950 to-amber-950 px-4 py-3 text-white lg:hidden">
        <Logo />
        {accountsOn && (account ? (
          <form action={logout}><button type="submit" className="min-h-12 rounded-xl border border-white/60 px-4 font-semibold">Log out</button></form>
        ) : (
          <span className="flex gap-2">
            <Link href="/signup" className="flex min-h-12 items-center rounded-xl border border-white/60 px-4 font-semibold">Sign up</Link>
            <Link href="/login" className="flex min-h-12 items-center rounded-xl bg-amber-400 px-4 font-semibold text-stone-950">Log in</Link>
          </span>
        ))}
      </header>
      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 border-t border-stone-300 bg-white/95 backdrop-blur lg:hidden">
        <ul className="mx-auto flex max-w-lg">
          {items.map((item) => {
            const current = isCurrent(item.href, path);
            return (
              <li key={item.href} className="flex-1">
                <Link href={item.href} aria-current={current ? "page" : undefined}
                  className={"flex min-h-14 flex-col items-center justify-center gap-0.5 px-1 py-1 text-xs font-semibold " +
                    (current ? "text-amber-800" : "text-stone-700")}>
                  <span className={"rounded-full px-4 py-1 transition-colors " + (current ? "bg-amber-200" : "")}>
                    <Icon name={item.icon} />
                  </span>
                  {item.short}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}
