"use client";

import { useEffect, useRef, useState } from "react";
import { addDays, weekday } from "@/lib/paris";

// Shopify-style date picker: shortcuts on the left, a two-month calendar (one on phones) and
// start/end fields. Days are Paris calendar days ("YYYY-MM-DD"), both ends included.

export type DayRange = { from: string; to: string };

const C = { bg: "#0b0b0c", card: "#131315", line: "#232327", text: "#f4f4f5", muted: "#8b8b93", accent: "#ff5a1f" };

const monthStart = (day: string) => `${day.slice(0, 7)}-01`;
const addMonths = (month: string, n: number) => {
  const d = new Date(Date.UTC(+month.slice(0, 4), +month.slice(5, 7) - 1 + n, 1));
  return d.toISOString().slice(0, 10);
};
const at = (day: string) => new Date(`${day}T12:00:00Z`);
const fmt = (day: string, opts: Intl.DateTimeFormatOptions) => at(day).toLocaleDateString("fr-FR", { timeZone: "UTC", ...opts });

/** Shortcuts, from the most used */
export function presets(today: string): { label: string; range: DayRange }[] {
  const monday = addDays(today, -weekday(today));
  const firstOfMonth = monthStart(today);
  const lastMonth = addMonths(firstOfMonth, -1);
  return [
    { label: "Aujourd'hui", range: { from: today, to: today } },
    { label: "Hier", range: { from: addDays(today, -1), to: addDays(today, -1) } },
    { label: "7 derniers jours", range: { from: addDays(today, -6), to: today } },
    { label: "30 derniers jours", range: { from: addDays(today, -29), to: today } },
    { label: "90 derniers jours", range: { from: addDays(today, -89), to: today } },
    { label: "Cette semaine", range: { from: monday, to: today } },
    { label: "Semaine dernière", range: { from: addDays(monday, -7), to: addDays(monday, -1) } },
    { label: "Ce mois-ci", range: { from: firstOfMonth, to: today } },
    { label: "Mois dernier", range: { from: lastMonth, to: addDays(firstOfMonth, -1) } },
    { label: "Cette année", range: { from: `${today.slice(0, 4)}-01-01`, to: today } },
  ];
}

/** "4 oct.", "1 – 4 oct.", "28 sept. – 4 oct.", with the year when it isn't this year */
export function rangeLabel(r: DayRange, today: string) {
  const year = r.from.slice(0, 4) !== today.slice(0, 4) || r.to.slice(0, 4) !== today.slice(0, 4);
  const full = (d: string) => fmt(d, { day: "numeric", month: "short", ...(year ? { year: "numeric" } : {}) });
  if (r.from === r.to) return full(r.from);
  if (r.from.slice(0, 7) === r.to.slice(0, 7)) return `${fmt(r.from, { day: "numeric" })} – ${full(r.to)}`;
  return `${full(r.from)} – ${full(r.to)}`;
}

export function DateRangePicker({ value, today, onChange }: { value: DayRange; today: string; onChange: (r: DayRange) => void }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<{ from: string; to: string | null }>(value);
  const [hover, setHover] = useState<string | null>(null);
  const [view, setView] = useState(() => addMonths(monthStart(value.to), -1));
  const box = useRef<HTMLDivElement>(null);
  const preset = presets(today).find((p) => p.range.from === value.from && p.range.to === value.to);

  const show = () => {
    setDraft(value);
    setView(addMonths(monthStart(value.to), -1));
    setOpen(true);
  };

  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => box.current && !box.current.contains(e.target as Node) && setOpen(false);
    const key = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", down);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("mousedown", down);
      document.removeEventListener("keydown", key);
    };
  }, [open]);

  const apply = (r: DayRange) => {
    onChange(r);
    setOpen(false);
  };

  /** First click picks the start, the second the end (in whichever order) */
  const clickDay = (day: string) => {
    if (draft.to !== null || day < draft.from) setDraft({ from: day, to: null });
    else setDraft({ from: draft.from, to: day });
  };

  const end = draft.to ?? (hover && hover >= draft.from ? hover : draft.from);
  const ready = draft.to !== null;
  const draftPreset = presets(today).find((p) => p.range.from === draft.from && p.range.to === draft.to);

  return (
    <div ref={box} className="relative">
      <button
        onClick={() => (open ? setOpen(false) : show())}
        aria-expanded={open}
        className="flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium"
        style={{ background: C.card, border: `1px solid ${open ? C.accent : C.line}`, color: C.text }}
      >
        <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
          <rect x="3" y="4.5" width="14" height="12.5" rx="2.5" />
          <path d="M3 8.5h14M7 3v3M13 3v3" strokeLinecap="round" />
        </svg>
        <span>{preset?.label ?? rangeLabel(value, today)}</span>
        {preset && preset.range.from !== preset.range.to && (
          <span className="hidden sm:inline" style={{ color: C.muted }}>
            {rangeLabel(value, today)}
          </span>
        )}
      </button>

      {open && (
        <div
          className="dash-rise fixed inset-x-4 top-24 z-30 flex max-h-[calc(100dvh-7rem)] flex-col overflow-y-auto rounded-2xl shadow-2xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-[680px] sm:flex-row"
          style={{ background: C.card, border: `1px solid ${C.line}`, animationDuration: ".25s" }}
        >
          {/* Shortcuts */}
          <ul className="flex shrink-0 gap-1 overflow-x-auto p-2 sm:w-44 sm:flex-col sm:overflow-visible sm:border-r" style={{ borderColor: C.line }}>
            {presets(today).map((p) => {
              const active = draftPreset?.label === p.label;
              return (
                <li key={p.label} className="shrink-0">
                  <button
                    onClick={() => {
                      setDraft(p.range);
                      setView(addMonths(monthStart(p.range.to), -1));
                    }}
                    onDoubleClick={() => apply(p.range)}
                    className="w-full whitespace-nowrap rounded-lg px-3 py-1.5 text-left text-sm"
                    style={{ background: active ? "#26262b" : "transparent", color: active ? C.text : C.muted }}
                  >
                    {p.label}
                  </button>
                </li>
              );
            })}
          </ul>

          <div className="flex-1 p-4">
            {/* Start / end fields */}
            <div className="mb-4 grid grid-cols-2 gap-2">
              {(["from", "to"] as const).map((k) => (
                <label key={k} className="flex flex-col gap-1 text-xs" style={{ color: C.muted }}>
                  {k === "from" ? "Début" : "Fin"}
                  <input
                    type="date"
                    max={today}
                    value={(k === "from" ? draft.from : draft.to) ?? ""}
                    onChange={(e) => {
                      const v = e.target.value;
                      if (!v || v > today) return;
                      if (k === "from") setDraft({ from: v, to: draft.to && draft.to >= v ? draft.to : v });
                      else setDraft({ from: v < draft.from ? v : draft.from, to: v });
                      setView(addMonths(monthStart(v), k === "from" ? 0 : -1));
                    }}
                    className="rounded-lg px-3 py-2 text-sm outline-none focus:ring-1"
                    style={{ background: C.bg, border: `1px solid ${C.line}`, color: C.text, colorScheme: "dark" }}
                  />
                </label>
              ))}
            </div>

            {/* Calendar */}
            <div className="relative grid grid-cols-1 gap-6 sm:grid-cols-2">
              <button
                onClick={() => setView(addMonths(view, -1))}
                aria-label="Mois précédent"
                className="absolute left-0 top-0 rounded-full p-1"
                style={{ color: C.muted }}
              >
                <Chevron dir="left" />
              </button>
              <button
                onClick={() => setView(addMonths(view, 1))}
                disabled={addMonths(view, 1) > monthStart(today)}
                aria-label="Mois suivant"
                className="absolute right-0 top-0 rounded-full p-1 disabled:opacity-25"
                style={{ color: C.muted }}
              >
                <Chevron dir="right" />
              </button>
              {[view, addMonths(view, 1)].map((month, i) => (
                <Month
                  key={month}
                  month={month}
                  today={today}
                  from={draft.from}
                  to={end}
                  onPick={clickDay}
                  onHover={setHover}
                  className={i === 0 ? "hidden sm:block" : ""}
                />
              ))}
            </div>

            <div className="mt-4 flex items-center justify-between gap-3 border-t pt-3" style={{ borderColor: C.line }}>
              <span className="text-sm tabular-nums" style={{ color: C.muted }}>
                {ready ? rangeLabel({ from: draft.from, to: draft.to! }, today) : "Choisis la date de fin"}
              </span>
              <div className="flex gap-2">
                <button onClick={() => setOpen(false)} className="rounded-full px-4 py-2 text-sm" style={{ color: C.muted }}>
                  Annuler
                </button>
                <button
                  disabled={!ready}
                  onClick={() => apply({ from: draft.from, to: draft.to! })}
                  className="rounded-full px-4 py-2 text-sm font-medium text-white disabled:opacity-40"
                  style={{ background: C.accent }}
                >
                  Appliquer
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Month({
  month,
  today,
  from,
  to,
  onPick,
  onHover,
  className,
}: {
  month: string;
  today: string;
  from: string;
  to: string;
  onPick: (day: string) => void;
  onHover: (day: string | null) => void;
  className?: string;
}) {
  const days: string[] = [];
  for (let d = month; d.slice(0, 7) === month.slice(0, 7); d = addDays(d, 1)) days.push(d);
  const blanks = weekday(month);
  return (
    <div className={className} onMouseLeave={() => onHover(null)}>
      <p className="mb-3 text-center text-sm font-medium capitalize">{fmt(month, { month: "long", year: "numeric" })}</p>
      <div className="grid grid-cols-7 text-center text-[11px]" style={{ color: C.muted }}>
        {["L", "M", "M", "J", "V", "S", "D"].map((d, i) => (
          <span key={i} className="pb-1">
            {d}
          </span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-y-1 text-sm">
        {Array.from({ length: blanks }, (_, i) => (
          <span key={`b${i}`} />
        ))}
        {days.map((d) => {
          const future = d > today;
          const edge = d === from || d === to;
          const inside = d > from && d < to;
          return (
            <span key={d} className="relative flex h-9 items-center justify-center">
              {(inside || (edge && from !== to)) && (
                <span
                  aria-hidden
                  className="absolute inset-y-0"
                  style={{
                    background: "#ff5a1f26",
                    left: d === from ? "50%" : 0,
                    right: d === to ? "50%" : 0,
                  }}
                />
              )}
              <button
                disabled={future}
                onClick={() => onPick(d)}
                onMouseEnter={() => onHover(d)}
                className="relative z-10 h-9 w-9 rounded-full tabular-nums disabled:opacity-25"
                style={{
                  background: edge ? C.accent : "transparent",
                  color: edge ? "#fff" : C.text,
                  boxShadow: d === today && !edge ? `inset 0 0 0 1px ${C.muted}` : undefined,
                }}
              >
                {+d.slice(8)}
              </button>
            </span>
          );
        })}
      </div>
    </div>
  );
}

function Chevron({ dir }: { dir: "left" | "right" }) {
  return (
    <svg viewBox="0 0 20 20" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
      <path d={dir === "left" ? "M12.5 5l-5 5 5 5" : "M7.5 5l5 5-5 5"} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
