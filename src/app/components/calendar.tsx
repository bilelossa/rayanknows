"use client";

import { useI18n } from "@/i18n/client";

/** One square per day, one row per month, one block per year. Brighter = more messages. */
export function Calendar({ daily }: { daily: Record<string, number> }) {
  const { t, intl } = useI18n();
  // Month initials in the site language (J F M A… / E F M A… / J F M A…)
  const MONTHS = Array.from({ length: 12 }, (_, m) => new Date(Date.UTC(2024, m, 15)).toLocaleDateString(intl, { month: "narrow", timeZone: "UTC" }));
  const days = Object.keys(daily).sort();
  if (!days.length) return null;
  const firstYear = +days[0].slice(0, 4);
  const lastYear = +days[days.length - 1].slice(0, 4);
  const max = Math.max(...Object.values(daily));
  const years = Array.from({ length: lastYear - firstYear + 1 }, (_, i) => firstYear + i);
  let order = 0;

  return (
    <div className="rounded-3xl bg-[#141a33] p-5 text-[#f5e6b8] sm:p-6">
      <p className="text-xl font-semibold">{t.story.calendar}</p>
      {years.map((year) => (
        <div key={year} className="mt-5">
          <p className="mb-2 text-lg font-semibold text-white/60">{year}</p>
          <div className="flex flex-col gap-[3px]">
            {MONTHS.map((label, m) => {
              const daysInMonth = new Date(Date.UTC(year, m + 1, 0)).getUTCDate();
              return (
                <div key={m} className="flex items-center gap-[3px]">
                  <span className="w-3 text-[10px] text-white/50">{label}</span>
                  {Array.from({ length: 31 }, (_, d) => {
                    if (d >= daysInMonth) return <span key={d} className="aspect-square flex-1" />;
                    const key = `${year}-${String(m + 1).padStart(2, "0")}-${String(d + 1).padStart(2, "0")}`;
                    const count = daily[key] ?? 0;
                    // sqrt keeps quiet days visible next to record days
                    const level = count ? 0.35 + 0.65 * Math.sqrt(count / max) : 0;
                    const delay = count ? Math.min(2500, order++ * 4) : 0;
                    return (
                      <span
                        key={d}
                        title={count ? t.story.calendarDay(key, count) : key}
                        className={`aspect-square flex-1 rounded-[3px] ${count ? "pop" : ""}`}
                        style={{
                          background: count ? `rgba(240, 196, 92, ${level})` : "rgba(255,255,255,0.07)",
                          animation: count ? `pop 0.35s ease-out ${delay}ms both` : undefined,
                        }}
                      />
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
