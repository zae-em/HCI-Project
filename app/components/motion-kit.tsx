"use client";

import { animate, motion, MotionConfig, useInView, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

// One place for the app's motion. Motion respects the visitor's "reduce motion" setting
// (MotionConfig below), so people who turn animation off get the finished page at once.
export function MotionProvider({ children }: { children: React.ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}

// Fade and rise into place. `order` staggers neighbours so the page builds top to bottom.
// `dim` keeps a section greyed (stale or missing readings) once it has finished appearing.
export function Rise({ children, order = 0, dim = false, className, as = "div", ...rest }: {
  children: React.ReactNode;
  order?: number;
  dim?: boolean;
  className?: string;
  as?: "div" | "section" | "p";
} & React.HTMLAttributes<HTMLElement>) {
  const Tag = motion[as] as typeof motion.div;
  return (
    <Tag
      className={className}
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: dim ? 0.5 : 1, y: 0 }}
      transition={{ type: "spring", stiffness: 260, damping: 28, delay: Math.min(order, 8) * 0.06 }}
      {...(rest as object)}
    >
      {children}
    </Tag>
  );
}

// Counts up to the real value. Screen readers get the final number, never the in-between ones.
export function CountUp({ value, decimals = 0, prefix = "", suffix = "", className }: {
  value: number; decimals?: number; prefix?: string; suffix?: string; className?: string;
}) {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLSpanElement>(null);
  const seen = useInView(ref, { once: true });
  const final = prefix + value.toFixed(decimals) + suffix;
  const [shown, setShown] = useState(final);

  useEffect(() => {
    if (reduce || !seen) return;
    const controls = animate(0, value, {
      duration: 0.9, ease: [0.22, 1, 0.36, 1],
      onUpdate: (latest) => setShown(prefix + latest.toFixed(decimals) + suffix),
      onComplete: () => setShown(final),
    });
    return () => controls.stop();
  }, [reduce, seen, value, decimals, prefix, suffix, final]);

  return (
    <span ref={ref} className={className}>
      <span aria-hidden="true">{shown}</span>
      <span className="sr-only">{final}</span>
    </span>
  );
}

// Link and button chips that press down a little when tapped.
export const PressLink = motion.create(Link);

type Point = { hour: number; kw: number };

// The practice day as a picture: the solar curve, the sun at the current time, and the best
// window highlighted. The numbers around it carry the meaning, so it is hidden from screen readers
// and described in one sentence instead.
export function SunArc({ curve, nowHour, bestFrom, bestTo, peak, label, weatherLabel }: {
  curve: Point[]; nowHour: number; bestFrom?: number; bestTo?: number;
  peak: number; label: string; weatherLabel: string;
}) {
  const width = 320, height = 120, padX = 12, top = 12, base = 100;
  const first = curve[0].hour, last = curve[curve.length - 1].hour;
  const x = (hour: number) => padX + ((hour - first) / (last - first)) * (width - padX * 2);
  const y = (kw: number) => base - (kw / peak) * (base - top);
  const path = (points: Point[]) => points.map((p, i) => (i === 0 ? "M" : "L") + x(p.hour).toFixed(1) + " " + y(p.kw).toFixed(1)).join(" ");
  const nowPoint = curve.reduce((a, b) => (Math.abs(b.hour - nowHour) < Math.abs(a.hour - nowHour) ? b : a));
  const inDay = nowHour >= first && nowHour <= last;
  const bestPoints = bestFrom !== undefined && bestTo !== undefined
    ? curve.filter((p) => p.hour >= bestFrom && p.hour <= bestTo) : [];

  return (
    <figure className="space-y-1">
      <svg viewBox={`0 0 ${width} ${height}`} className="h-auto w-full" role="img" aria-label={label}>
        <defs>
          <linearGradient id="sun-fill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
          </linearGradient>
        </defs>
        <line x1={padX} x2={width - padX} y1={base} y2={base} stroke="#a8a29e" strokeWidth="1" />
        <motion.path d={path(curve) + ` L${x(last)} ${base} L${x(first)} ${base} Z`} fill="url(#sun-fill)"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.8, delay: 0.3 }} />
        <motion.path d={path(curve)} fill="none" stroke="#b45309" strokeWidth="2.5" strokeLinecap="round"
          initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.1, ease: "easeInOut" }} />
        {bestPoints.length > 1 && (
          <motion.path d={path(bestPoints)} fill="none" stroke="#15803d" strokeWidth="6" strokeLinecap="round"
            initial={{ pathLength: 0, opacity: 0 }} animate={{ pathLength: 1, opacity: 1 }}
            transition={{ duration: 0.7, delay: 1 }} />
        )}
        {inDay && (
          <motion.g initial={{ opacity: 0, scale: 0.4 }} animate={{ opacity: 1, scale: 1 }}
            transition={{ type: "spring", stiffness: 220, damping: 14, delay: 0.9 }}
            style={{ transformOrigin: `${x(nowPoint.hour)}px ${y(nowPoint.kw)}px` }}>
            <motion.circle cx={x(nowPoint.hour)} cy={y(nowPoint.kw)} r="11" fill="#f59e0b" opacity="0.3"
              animate={{ r: [10, 15, 10], opacity: [0.35, 0.1, 0.35] }}
              transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }} />
            <circle cx={x(nowPoint.hour)} cy={y(nowPoint.kw)} r="7" fill="#f59e0b" stroke="#78350f" strokeWidth="2" />
          </motion.g>
        )}
        {[6, 9, 12, 15, 18].filter((h) => h >= first && h <= last).map((h) => (
          <text key={h} x={x(h)} y={height - 2} textAnchor="middle" fontSize="10" fill="#44403c">
            {h === 12 ? "12 pm" : h < 12 ? h + " am" : h - 12 + " pm"}
          </text>
        ))}
      </svg>
      <figcaption className="text-sm">
        {weatherLabel} day. <span aria-hidden="true">Sun dot: the time shown. </span>
        {bestPoints.length > 1 && <span>Green stretch: best time to run.</span>}
      </figcaption>
    </figure>
  );
}
