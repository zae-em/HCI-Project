const tones = {
  sun: "bg-amber-200 text-amber-950",
  home: "bg-sky-200 text-sky-950",
  grid: "bg-stone-200 text-stone-950",
  money: "bg-green-200 text-green-950",
} as const;

// One labelled figure with a small coloured icon. Use inside a <dl>. The icon is decoration only.
export function Stat({ icon, label, tone, children }: {
  icon: string; label: string; tone: keyof typeof tones; children: React.ReactNode;
}) {
  return (
    <div className="tile">
      <dt className="flex items-center gap-2 text-sm">
        <span aria-hidden="true" className={"flex h-8 w-8 shrink-0 items-center justify-center rounded-full " + tones[tone]}>{icon}</span>
        {label}
      </dt>
      <dd className="mt-1 text-xl font-bold">{children}</dd>
    </div>
  );
}
