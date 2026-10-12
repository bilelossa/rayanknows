"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import type { ChatKind } from "@/lib/chat/types";
import type { Payment } from "@/lib/store";
import { addDays, dayStart, daysBetween, parisDay } from "@/lib/paris";
import { InstagramIcon, WhatsAppIcon } from "@/app/[lang]/landing/demo";
import { priceOf, zoneOf, type ZoneId } from "@/lib/pricing";
import { DateRangePicker, rangeLabel, type DayRange } from "./date-range";

// Founder dashboard. Raw events come from the server (60 days); everything is bucketed here
// so switching dates is instant when the data is already there, and every number tweens to its new value.

export type DashboardData = {
  now: number;
  /** Chosen dates (Paris days, inclusive) and the first day the server loaded */
  range: DayRange;
  loadedFrom: string;
  stripeError: string | null;
  metaError: string | null;
  /** When the Meta spend was last read (live: now; hourly copy: its time); null when Meta isn't connected */
  metaUpdatedAt: number | null;
  /** Meta ad spend in euros per Paris day (t = midnight) and country */
  spend: { t: number; country: string | null; spend: number; clicks: number }[];
  /** Stripe's fee on each card payment */
  fees: { t: number; fee: number }[];
  /** amount in euros, as received; country from Vercel geolocation at checkout */
  checkouts: {
    t: number;
    amount: number;
    type: "report" | "followup" | "portrait";
    free: boolean;
    country: string | null;
    chatId: string | null;
    /** As charged, in the customer's currency */
    paid: { amount: number; currency: string };
  }[];
  /** Report checkouts opened on Stripe (several per chat when someone comes back) */
  starts: { t: number; chatId: string; country: string | null; done: boolean }[];
  chats: {
    id: string;
    t: number;
    names: string;
    email: string | null;
    kind: ChatKind;
    messages: number;
    preview: boolean;
    paid: boolean;
    country: string | null;
    /** App the export came from */
    source: "whatsapp" | "instagram";
    /** How it was really paid (null: not bought) */
    payment: Payment | null;
    status: "none" | "writing" | "done" | "error";
    /** Claude cost in $: Haiku (preview + reading) and the writer (report + follow-ups) */
    reader: number;
    writer: number;
  }[];
  followUps: { id: string; chatId: string; t: number; status: string; payment: Payment | null }[];
  /** "Ton portrait": one report from 2 to 5 conversations */
  portraits: {
    id: string;
    t: number;
    names: string;
    chats: number;
    sources: ("whatsapp" | "instagram")[];
    messages: number;
    preview: boolean;
    payment: Payment | null;
    country: string | null;
    /** Claude cost in $ */
    cost: number;
  }[];
  problems: { what: string; names: string; t: number; email: string | null; id: string }[];
  /** Customer reviews, newest first; approved + consent ones appear on the home page */
  reviews: { id: string; t: number; rating: number; text: string; name: string; country: string | null; consent: boolean; approved: boolean }[];
};

/** Claude bills in dollars, Stripe pays in euros */
const EUR_PER_USD = 0.86;
const HOUR = 3_600_000;

const C = {
  bg: "#0b0b0c",
  card: "#131315",
  line: "#232327",
  text: "#f4f4f5",
  muted: "#8b8b93",
  accent: "#ff5a1f",
  green: "#22c55e",
  red: "#f87171",
  blue: "#60a5fa",
  violet: "#a78bfa",
  amber: "#fbbf24",
  teal: "#2dd4bf",
};

const KINDS: Record<ChatKind, { label: string; color: string }> = {
  couple: { label: "Couple", color: C.accent },
  friend: { label: "Amis", color: C.blue },
  family: { label: "Famille", color: C.teal },
  group: { label: "Groupe", color: C.violet },
  work: { label: "Travail", color: C.amber },
  other: { label: "Autre", color: C.muted },
};

const eur = (n: number, digits = 2) =>
  n.toLocaleString("fr-FR", { style: "currency", currency: "EUR", minimumFractionDigits: digits, maximumFractionDigits: digits });
const usd = (n: number) => `${n.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} $`;
const int = (n: number) => Math.round(n).toLocaleString("fr-FR");
const pct = (n: number) => `${(n * 100).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} %`;

// ---------- numbers ----------

function reducedMotion() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Tweens from the value currently shown to `target` (so a refresh glides instead of restarting at 0) */
function useTween(target: number, ms = 1300, delay = 0) {
  const [value, setValue] = useState(0);
  const shown = useRef(0);
  useEffect(() => {
    let frame = 0;
    if (reducedMotion()) {
      frame = requestAnimationFrame(() => setValue((shown.current = target)));
      return () => cancelAnimationFrame(frame);
    }
    const from = shown.current;
    let start: number | null = null;
    const tick = (now: number) => {
      start ??= now + delay;
      const t = Math.min(1, Math.max(0, (now - start) / ms));
      const eased = 1 - Math.pow(1 - t, 4);
      shown.current = from + (target - from) * eased;
      setValue(shown.current);
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, ms, delay]);
  return value;
}

function Num({ value, format, delay }: { value: number; format: (n: number) => string; delay?: number }) {
  const v = useTween(value, 1300, delay);
  return <span className="tabular-nums">{format(v)}</span>;
}

/** True one frame after mount: CSS transitions then run from their initial state */
function useShown() {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setShown(true));
    return () => cancelAnimationFrame(id);
  }, []);
  return shown;
}

// ---------- periods ----------

type Bucket = { start: number; end: number; label: string };

/** Hours for a single day, days up to three months, weeks beyond */
function bucketsFor(range: DayRange): Bucket[] {
  const days = daysBetween(range.from, range.to);
  const start = dayStart(range.from);
  if (days === 1) return Array.from({ length: 24 }, (_, h) => ({ start: start + h * HOUR, end: start + (h + 1) * HOUR, label: `${h}h` }));
  const step = days > 92 ? 7 : 1;
  const out: Bucket[] = [];
  for (let d = range.from; d <= range.to; d = addDays(d, step)) {
    const next = addDays(d, step);
    out.push({
      start: dayStart(d),
      end: dayStart(next > range.to ? addDays(range.to, 1) : next),
      label: new Date(dayStart(d) + 12 * HOUR).toLocaleDateString("fr-FR", { day: "numeric", month: days > 14 ? "numeric" : "short", timeZone: "Europe/Paris" }),
    });
  }
  return out;
}

type Metrics = ReturnType<typeof metrics>;

function metrics(d: DashboardData, from: number, to: number) {
  const inRange = (t: number) => t >= from && t < to;
  const chats = d.chats.filter((c) => inRange(c.t));
  const checkouts = d.checkouts.filter((c) => inRange(c.t));
  // One per conversation: paid if any of its checkouts went through
  const starts = new Map<string, { country: string | null; done: boolean }>();
  for (const s of d.starts.filter((s) => inRange(s.t))) {
    const prev = starts.get(s.chatId);
    starts.set(s.chatId, { country: s.country, done: s.done || !!prev?.done });
  }
  const sales = checkouts.filter((c) => !c.free && c.amount > 0);
  const revenue = sales.reduce((a, c) => a + c.amount, 0);
  const fees = d.fees.filter((f) => inRange(f.t)).reduce((a, f) => a + f.fee, 0);
  const reader = chats.reduce((a, c) => a + c.reader, 0);
  const writer = chats.reduce((a, c) => a + c.writer, 0);
  // A report unlocked with a 100 % promo code is not a sale: counted apart
  // Only a recorded card payment is a sale (not a promo code, a Stripe test or a preview)
  const paid = chats.filter((c) => c.payment?.method === "card");
  const previews = chats.filter((c) => c.preview).length;
  const paidCost = paid.reduce((a, c) => a + c.reader + c.writer, 0);
  const aiEur = (reader + writer) * EUR_PER_USD;
  const spend = d.spend.filter((x) => inRange(x.t));
  const ads = spend.reduce((a, x) => a + x.spend, 0);
  const margin = revenue - fees - aiEur - ads;
  return {
    uploads: chats.length,
    previews,
    paid: paid.length,
    promo: chats.filter((c) => c.payment?.method === "promo").length,
    followUps: d.followUps.filter((f) => inRange(f.t) && f.payment?.method === "card").length,
    followUpList: d.followUps.filter((f) => inRange(f.t)),
    portraitList: (d.portraits ?? []).filter((p) => inRange(p.t)),
    revenue,
    reportRevenue: sales.filter((s) => s.type === "report").reduce((a, c) => a + c.amount, 0),
    followUpRevenue: sales.filter((s) => s.type === "followup").reduce((a, c) => a + c.amount, 0),
    sales: sales.length,
    freeCodes: checkouts.filter((c) => c.free).length,
    fees,
    reader,
    writer,
    ai: reader + writer,
    aiEur,
    ads,
    roas: ads ? revenue / ads : 0,
    costPerSale: sales.length ? ads / sales.length : 0,
    spendList: spend,
    margin,
    marginRate: revenue ? margin / revenue : 0,
    conversion: previews ? paid.length / previews : 0,
    basket: sales.length ? revenue / sales.length : 0,
    costPerReport: paid.length ? paidCost / paid.length : 0,
    freeCost: chats.filter((c) => !c.paid).reduce((a, c) => a + c.reader + c.writer, 0),
    chats,
    salesList: sales,
    checkouts,
    startedChats: new Set(d.starts.filter((x) => inRange(x.t)).map((x) => x.chatId)),
    starts: [...starts.values()],
    started: starts.size,
  };
}

// ---------- page ----------

export function Dashboard({
  data,
  logout,
  setApproved,
}: {
  data: DashboardData;
  logout: () => Promise<void>;
  setApproved: (id: string, approved: boolean) => Promise<void>;
}) {
  const router = useRouter();
  const [range, setRange] = useState<DayRange>(data.range);

  // Live: new numbers every 30 s, they glide to their new value
  useEffect(() => {
    const id = setInterval(() => router.refresh(), 30_000);
    return () => clearInterval(id);
  }, [router]);

  // New dates: instant when the server already sent that data, otherwise the server loads it
  const pick = (r: DayRange) => {
    setRange(r);
    // A period ending today is saved as "the last N days", so a reload tomorrow still ends on the new day
    const url = r.to === parisDay(Date.now()) ? `/admin?last=${daysBetween(r.from, r.to)}` : `/admin?from=${r.from}&to=${r.to}`;
    if (addDays(r.from, -daysBetween(r.from, r.to)) < data.loadedFrom) router.replace(url, { scroll: false });
    else window.history.replaceState(null, "", url);
  };

  const buckets = useMemo(() => bucketsFor(range), [range]);
  const from = buckets[0].start;
  // Today only counts up to now, and is compared with the same hours of the period before
  const to = Math.min(buckets.at(-1)!.end, data.now + 1);
  const len = to - from;
  const cur = useMemo(() => metrics(data, from, to), [data, from, to]);
  const prev = useMemo(() => metrics(data, from - len, from), [data, from, len]);
  const series = useMemo(() => buckets.map((b) => metrics(data, b.start, b.end)), [data, buckets]);
  const updated = new Date(data.now).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" });
  const today = parisDay(data.now);
  // The tab stays open overnight: a period that ended on the old day moves on to the new one
  const [seenToday, setSeenToday] = useState(today);
  if (seenToday !== today) {
    setSeenToday(today);
    if (range.to === seenToday) setRange({ from: addDays(range.from, daysBetween(seenToday, today) - 1), to: today });
  }
  const prevRange = { from: parisDay(from - len), to: parisDay(from - 1) };
  const compare = range.from === today ? "vs hier à la même heure" : `vs ${rangeLabel(prevRange, today)}`;
  const key = `${range.from}_${range.to}`;

  return (
    <div className="fixed inset-0 z-10 overflow-y-auto" style={{ background: C.bg, color: C.text }}>
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-[420px]"
        style={{ background: `radial-gradient(60% 100% at 20% 0%, ${C.accent}22, transparent 70%)` }}
      />
      <div className="relative mx-auto w-full max-w-6xl px-4 pb-24 pt-8 sm:px-6">
        {/* Header */}
        <header className="dash-rise relative z-30 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.25em]" style={{ color: C.accent }}>
              Rayan · Pilotage
            </p>
            <h1 className="mt-2 font-serif text-[2.4rem] leading-none sm:text-[2.8rem]">Tableau de bord</h1>
            <p className="mt-3 flex items-center gap-2 text-sm" style={{ color: C.muted }}>
              <span className="relative flex h-2.5 w-2.5">
                <span className="dash-ping absolute inline-flex h-full w-full rounded-full" style={{ background: C.green }} />
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full" style={{ background: C.green }} />
              </span>
              En direct · mis à jour à {updated}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/admin/creators" className="rounded-full px-3 py-2 text-sm" style={{ color: C.muted }}>
              Créateurs
            </Link>
            <DateRangePicker value={range} today={today} onChange={pick} />
            <form action={logout}>
              <button className="rounded-full px-3 py-2 text-sm" style={{ color: C.muted }}>
                Quitter
              </button>
            </form>
          </div>
        </header>

        {data.stripeError && (
          <p className="mt-4 rounded-xl px-4 py-2 text-sm" style={{ background: "#2a1414", color: C.red }}>
            Stripe : {data.stripeError}
          </p>
        )}

        {data.metaError && (
          <p className="mt-4 rounded-xl px-4 py-2 text-sm" style={{ background: "#2a1414", color: C.red }}>
            Meta : {data.metaError}
          </p>
        )}

        <Health problems={data.problems} />

        {/* KPIs */}
        <section key={key} className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Kpi i={0} label="Chiffre d'affaires" value={cur.revenue} prev={prev.revenue} format={(n) => eur(n)} spark={series.map((s) => s.revenue)} color={C.accent} compare={compare}
            foot={`${cur.sales} vente${cur.sales > 1 ? "s" : ""}${cur.freeCodes ? ` · ${cur.freeCodes} code${cur.freeCodes > 1 ? "s" : ""} 100 %` : ""}`} />
          <Kpi i={1} label="Marge nette" value={cur.margin} prev={prev.margin} format={(n) => eur(n)} spark={series.map((s) => s.margin)} color={C.green} compare={compare}
            foot={cur.revenue ? `${pct(cur.marginRate)} du CA, après pub, Stripe et Claude` : "après pub, Stripe et Claude"} />
          <Kpi i={2} label="Dépenses pub Meta" value={cur.ads} prev={prev.ads} format={(n) => eur(n)} spark={series.map((s) => s.ads)} color={C.red} compare={compare} lowerIsBetter
            foot={data.metaUpdatedAt === null ? "Meta pas encore connecté" : cur.ads ? `ROAS ${cur.roas.toLocaleString("fr-FR", { maximumFractionDigits: 2 })} · ${eur(cur.revenue)} pour ${eur(cur.ads)}` : "aucune dépense"} />
          <Kpi i={3} label="Coût pub par vente" value={cur.costPerSale} prev={prev.costPerSale} format={(n) => eur(n)} spark={series.map((s) => s.costPerSale)} color={C.amber} compare={compare} lowerIsBetter
            foot={cur.sales ? `${cur.sales} vente${cur.sales > 1 ? "s" : ""} · panier moyen ${eur(cur.basket)}` : "pas encore de vente"} />
          <Kpi i={4} label="Rapports payés" value={cur.paid} prev={prev.paid} format={int} spark={series.map((s) => s.paid)} color={C.blue} compare={compare}
            foot={`${cur.followUps} approfondissement${cur.followUps > 1 ? "s" : ""}`} />
          <Kpi i={5} label="Conversion aperçu → achat" value={cur.conversion} prev={prev.conversion} format={pct} spark={series.map((s) => s.conversion)} color={C.violet} compare={compare}
            foot={`${cur.paid} sur ${cur.previews} aperçus${cur.promo ? ` · + ${cur.promo} code${cur.promo > 1 ? "s" : ""} promo` : ""}`} />
          <Kpi i={6} label="Panier moyen" value={cur.basket} prev={prev.basket} format={(n) => eur(n)} spark={series.map((s) => s.basket)} color={C.amber} compare={compare}
            foot={cur.followUpRevenue ? `dont ${eur(cur.followUpRevenue)} d'approfondissements` : "rapport + approfondissements"} />
          <Kpi i={7} label="Coût Claude par rapport" value={cur.costPerReport} prev={prev.costPerReport} format={usd} spark={series.map((s) => s.costPerReport)} color={C.teal} compare={compare} lowerIsBetter
            foot={`aperçus gratuits : ${usd(cur.freeCost)}`} />
        </section>

        {/* Main chart */}
        <Card key={`chart-${key}`} className="mt-3" delay={6} title="Ventes et conversations" right={<Legend items={[["Chiffre d'affaires", C.accent], ["Conversations envoyées", "#3a3a40"]]} />}>
          <MainChart buckets={buckets} series={series} />
        </Card>

        <div key={`row-${key}`} className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-5">
          <Card className="lg:col-span-3" delay={7} title="Entonnoir">
            <Funnel m={cur} />
          </Card>
          <Card className="lg:col-span-2" delay={8} title="Types de conversations">
            <Kinds chats={cur.chats} />
          </Card>
          <Card className="lg:col-span-3" delay={9} title="Où part l'argent">
            <Waterfall m={cur} />
          </Card>
          <Card className="lg:col-span-2" delay={10} title="Quand ils arrivent" right={<span className="text-xs" style={{ color: C.muted }}>heure de Paris</span>}>
            <Hours chats={cur.chats} />
          </Card>
          <Card className="lg:col-span-5" delay={11} title="Clients : qui a acheté, qui s'est arrêté" right={<span className="text-xs" style={{ color: C.muted }}>période choisie · touche un filtre</span>}>
            <Customers m={cur} />
          </Card>
          <Card className="lg:col-span-3" delay={12} title="Taille des conversations et coût">
            <Sizes chats={cur.chats} />
          </Card>
          <Card className="lg:col-span-2" delay={12} title="WhatsApp ou Instagram">
            <Apps m={cur} />
          </Card>
          <Card className="lg:col-span-5" delay={13} title="Pays" right={<span className="text-xs" style={{ color: C.muted }}>en vert : les pays où quelqu&apos;un a vraiment payé</span>}>
            <Countries m={cur} />
          </Card>
          <Card className="lg:col-span-5" delay={14} title="Avis clients" right={<span className="text-xs" style={{ color: C.muted }}>3 avis publiés minimum pour afficher la section sur l&apos;accueil</span>}>
            <Reviews reviews={data.reviews} now={data.now} setApproved={setApproved} />
          </Card>
        </div>

        <p className="mt-6 text-center text-xs" style={{ color: C.muted }}>
          Coûts Claude convertis à {EUR_PER_USD.toLocaleString("fr-FR")} €/$ · frais Stripe réels · pub Meta par jour (heure de Paris){data.metaUpdatedAt && data.now - data.metaUpdatedAt > 5 * 60_000 ? `, relevée il y a ${ago(data.now - data.metaUpdatedAt)}` : ""} · actualisation toutes les 30 s
        </p>
      </div>

      <style>{`
        .dash-rise { animation: dash-rise .7s cubic-bezier(.2,.8,.2,1) both }
        @keyframes dash-rise { from { opacity: 0; transform: translateY(14px) } to { opacity: 1; transform: none } }
        .dash-wipe, .dash-wipe-g { animation: dash-wipe 1.4s cubic-bezier(.4,0,.2,1) both }
        @keyframes dash-wipe { from { clip-path: inset(0 100% 0 0) } to { clip-path: inset(0 0 0 0) } }
        .dash-fade { animation: dash-fade 1s ease both }
        @keyframes dash-fade { from { opacity: 0 } to { opacity: 1 } }
        .dash-grow { transform-box: fill-box; transform-origin: bottom; animation: dash-grow .9s cubic-bezier(.2,.8,.2,1) both }
        @keyframes dash-grow { from { transform: scaleY(0) } to { transform: scaleY(1) } }
        .dash-ping { animation: dash-ping 1.6s cubic-bezier(0,0,.2,1) infinite; opacity: .6 }
        @keyframes dash-ping { 75%, 100% { transform: scale(2.4); opacity: 0 } }
        @media (prefers-reduced-motion: reduce) {
          .dash-rise, .dash-fade, .dash-grow, .dash-ping { animation: none !important }
          .dash-wipe, .dash-wipe-g { animation: none !important }
        }
      `}</style>
    </div>
  );
}

// ---------- pieces ----------

/** Smooth curve through the points that never overshoots (monotone cubic, Fritsch–Carlson) */
function smooth(pts: (readonly [number, number])[]) {
  const n = pts.length;
  if (n < 3) return pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const dx = pts.slice(1).map((p, i) => p[0] - pts[i][0]);
  const slope = pts.slice(1).map((p, i) => (p[1] - pts[i][1]) / dx[i]);
  const m = pts.map((_, i) => (i === 0 ? slope[0] : i === n - 1 ? slope[n - 2] : slope[i - 1] * slope[i] <= 0 ? 0 : (slope[i - 1] + slope[i]) / 2));
  for (let i = 0; i < n - 1; i++) {
    if (slope[i] === 0) m[i] = m[i + 1] = 0;
    else {
      const a = m[i] / slope[i];
      const b = m[i + 1] / slope[i];
      const h = a * a + b * b;
      if (h > 9) {
        const t = 3 / Math.sqrt(h);
        m[i] = t * a * slope[i];
        m[i + 1] = t * b * slope[i];
      }
    }
  }
  let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < n - 1; i++) {
    const [x0, y0] = pts[i];
    const [x1, y1] = pts[i + 1];
    const k = dx[i] / 3;
    d += ` C${(x0 + k).toFixed(1)},${(y0 + m[i] * k).toFixed(1)} ${(x1 - k).toFixed(1)},${(y1 - m[i + 1] * k).toFixed(1)} ${x1.toFixed(1)},${y1.toFixed(1)}`;
  }
  return d;
}


function Health({ problems }: { problems: DashboardData["problems"] }) {
  const [open, setOpen] = useState(false);
  if (!problems.length) {
    return (
      <div className="dash-rise mt-6 flex items-center gap-3 rounded-2xl px-4 py-3 text-sm" style={{ background: "#0f2016", color: "#86efac", animationDelay: "80ms" }}>
        <span className="text-base">●</span> Tout roule : aucun rapport en erreur, tous les e-mails sont partis.
      </div>
    );
  }
  return (
    <div className="dash-rise mt-6 rounded-2xl px-4 py-3" style={{ background: "#241212", animationDelay: "80ms" }}>
      <button onClick={() => setOpen(!open)} className="flex w-full items-center justify-between text-left text-sm" style={{ color: C.red }}>
        <span>
          <span className="mr-2">●</span>
          {problems.length} point{problems.length > 1 ? "s" : ""} à regarder
        </span>
        <span style={{ transform: open ? "rotate(180deg)" : "none", transition: "transform .2s" }}>⌄</span>
      </button>
      {open && (
        <ul className="mt-3 flex flex-col gap-2 text-sm">
          {problems.map((p, i) => (
            <li key={i} className="dash-rise rounded-xl px-3 py-2" style={{ background: "#2e1717", animationDelay: `${i * 40}ms` }}>
              <span className="font-medium">{p.what}</span>
              <span className="block" style={{ color: C.muted }}>
                {p.names} · {when(p.t)} · {p.email ?? "sans e-mail"} · {p.id}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Card({ title, right, children, className, delay = 0 }: { title: string; right?: ReactNode; children: ReactNode; className?: string; delay?: number }) {
  return (
    <section
      className={`dash-rise rounded-3xl p-5 ${className ?? ""}`}
      style={{ background: C.card, border: `1px solid ${C.line}`, animationDelay: `${delay * 60}ms` }}
    >
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-sm font-medium" style={{ color: C.muted }}>
          {title}
        </h2>
        {right}
      </div>
      {children}
    </section>
  );
}

function Legend({ items }: { items: [string, string][] }) {
  return (
    <div className="flex flex-wrap gap-3 text-xs" style={{ color: C.muted }}>
      {items.map(([label, color]) => (
        <span key={label} className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full" style={{ background: color }} />
          {label}
        </span>
      ))}
    </div>
  );
}

function Delta({ value, prev, lowerIsBetter, compare }: { value: number; prev: number; lowerIsBetter?: boolean; compare: string }) {
  if (!prev && !value) return <span className="text-xs" style={{ color: C.muted }}>—</span>;
  if (!prev) return <span className="rounded-full px-2 py-0.5 text-xs font-medium" style={{ background: "#14251a", color: C.green }}>nouveau</span>;
  const change = (value - prev) / Math.abs(prev);
  const good = lowerIsBetter ? change <= 0 : change >= 0;
  return (
    <span
      className="rounded-full px-2 py-0.5 text-xs font-medium tabular-nums"
      style={{ background: good ? "#14251a" : "#2a1515", color: good ? C.green : C.red }}
      title={compare}
    >
      {change >= 0 ? "▲" : "▼"} {Math.abs(change * 100).toLocaleString("fr-FR", { maximumFractionDigits: 0 })} %
    </span>
  );
}

function Kpi(props: {
  i: number;
  label: string;
  value: number;
  prev: number;
  format: (n: number) => string;
  spark: number[];
  color: string;
  foot: string;
  compare: string;
  lowerIsBetter?: boolean;
}) {
  return (
    <div
      className="dash-rise relative overflow-hidden rounded-3xl p-4 sm:p-5"
      style={{ background: C.card, border: `1px solid ${C.line}`, animationDelay: `${props.i * 60}ms` }}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs leading-snug sm:text-sm" style={{ color: C.muted }}>
          {props.label}
        </p>
        <Delta value={props.value} prev={props.prev} lowerIsBetter={props.lowerIsBetter} compare={props.compare} />
      </div>
      <p className="mt-2 text-[1.55rem] font-semibold leading-tight tracking-tight sm:text-[2.1rem]">
        <Num value={props.value} format={props.format} delay={props.i * 60} />
      </p>
      <p className="mt-1 truncate text-xs" style={{ color: C.muted }}>
        {props.foot}
      </p>
      <Sparkline values={props.spark} color={props.color} />
    </div>
  );
}

function Sparkline({ values, color }: { values: number[]; color: string }) {
  const id = `spark${useId().replace(/:/g, "")}`;
  if (values.length < 2) return null;
  const max = Math.max(...values, 0);
  const min = Math.min(...values, 0);
  const span = max - min || 1;
  const pts = values.map((v, i) => [(i / (values.length - 1)) * 100, 28 - ((v - min) / span) * 24] as const);
  const line = smooth(pts);
  return (
    <svg viewBox="0 0 100 30" preserveAspectRatio="none" className="dash-wipe mt-3 h-9 w-full" aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor={color} stopOpacity="0.35" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${line} L100,30 L0,30 Z`} fill={`url(#${id})`} />
      <path d={line} fill="none" stroke={color} strokeWidth="1.6" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
    </svg>
  );
}

function MainChart({ buckets, series }: { buckets: Bucket[]; series: Metrics[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 1000;
  const H = 240;
  const n = buckets.length;
  const maxRev = Math.max(...series.map((s) => s.revenue), 1);
  const maxUp = Math.max(...series.map((s) => s.uploads), 1);
  const x = (i: number) => ((i + 0.5) / n) * W;
  const y = (v: number) => H - 12 - (v / maxRev) * (H - 40);
  const line = smooth(series.map((s, i) => [x(i), y(s.revenue)] as const));
  const area = `${line} L${x(n - 1)},${H} L${x(0)},${H} Z`;
  const bw = (W / n) * 0.56;
  const every = n > 12 ? Math.ceil(n / 8) : 1;
  const h = hover !== null ? series[hover] : null;

  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="h-56 w-full sm:h-64" onMouseLeave={() => setHover(null)}>
        <defs>
          <linearGradient id="rev" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor={C.accent} stopOpacity="0.32" />
            <stop offset="1" stopColor={C.accent} stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0.25, 0.5, 0.75].map((f) => (
          <line key={f} x1="0" x2={W} y1={H * f} y2={H * f} stroke={C.line} strokeDasharray="4 6" vectorEffect="non-scaling-stroke" />
        ))}
        {series.map((s, i) => (
          <rect
            key={i}
            x={x(i) - bw / 2}
            width={bw}
            y={H - (s.uploads / maxUp) * (H * 0.55)}
            height={(s.uploads / maxUp) * (H * 0.55)}
            rx="4"
            fill={hover === i ? "#4a4a52" : "#2b2b31"}
            className="dash-grow"
            style={{ animationDelay: `${i * 18}ms` }}
          />
        ))}
        <g className="dash-wipe-g">
          <path d={area} fill="url(#rev)" />
          <path d={line} fill="none" stroke={C.accent} strokeWidth="2.5" vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />
        </g>
        {hover !== null && <line x1={x(hover)} x2={x(hover)} y1="0" y2={H} stroke="#55555d" vectorEffect="non-scaling-stroke" />}
        {series.map((_, i) => (
          <rect key={i} x={(i / n) * W} width={W / n} y="0" height={H} fill="transparent" onMouseEnter={() => setHover(i)} onTouchStart={() => setHover(i)} />
        ))}
      </svg>
      {hover !== null && (
        <span
          className="pointer-events-none absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2"
          style={{ left: `${(x(hover) / W) * 100}%`, top: `${(y(series[hover].revenue) / H) * 100}%`, background: C.bg, borderColor: C.accent }}
        />
      )}
      {h && hover !== null && (
        <div
          className="pointer-events-none absolute top-0 z-10 min-w-40 -translate-x-1/2 rounded-xl px-3 py-2 text-xs shadow-xl"
          style={{ left: `${Math.min(85, Math.max(15, ((hover + 0.5) / n) * 100))}%`, background: "#1f1f23", border: `1px solid ${C.line}` }}
        >
          <p className="mb-1 font-medium">{buckets[hover].label}</p>
          <Row label="Chiffre d'affaires" value={eur(h.revenue)} color={C.accent} />
          {h.ads > 0 && <Row label="Pub Meta" value={eur(h.ads)} color={C.red} />}
          <Row label="Conversations" value={int(h.uploads)} />
          <Row label="Rapports payés" value={int(h.paid)} />
          <Row label="Coût Claude" value={usd(h.ai)} />
        </div>
      )}
      <div className="mt-2 flex text-[11px]" style={{ color: C.muted }}>
        {buckets.map((b, i) => (
          <span key={i} className="flex-1 text-center">
            {i % every === 0 ? b.label : ""}
          </span>
        ))}
      </div>
    </div>
  );
}

function Row({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <p className="flex justify-between gap-4 tabular-nums">
      <span style={{ color: C.muted }}>{label}</span>
      <span style={{ color }}>{value}</span>
    </p>
  );
}

function Funnel({ m }: { m: Metrics }) {
  const shown = useShown();
  const steps = [
    { label: "Conversations envoyées", value: m.uploads, color: "#3f3f46" },
    { label: "Aperçus lus", value: m.previews, color: C.violet },
    { label: "Paiements commencés", value: m.started, color: C.blue },
    { label: "Rapports payés", value: m.paid, color: C.accent },
    { label: "Approfondissements", value: m.followUps, color: C.amber },
  ];
  const max = Math.max(steps[0].value, 1);
  return (
    <div className="flex flex-col gap-3">
      {steps.map((s, i) => {
        const rate = i > 0 && steps[i - 1].value ? s.value / steps[i - 1].value : null;
        return (
          <div key={s.label}>
            <div className="mb-1 flex items-baseline justify-between text-sm">
              <span>{s.label}</span>
              <span className="tabular-nums">
                <Num value={s.value} format={int} delay={i * 120} />
                {rate !== null && (
                  <span className="ml-2 text-xs" style={{ color: C.muted }}>
                    {pct(rate)}
                  </span>
                )}
              </span>
            </div>
            <div className="h-3 overflow-hidden rounded-full" style={{ background: "#1c1c20" }}>
              <div
                className="h-full rounded-full"
                style={{
                  width: shown ? `${Math.max(1.5, (s.value / max) * 100)}%` : "0%",
                  background: s.color,
                  transition: `width 1.1s cubic-bezier(.2,.8,.2,1) ${i * 120}ms`,
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

const ZONE_LABEL: Partial<Record<ZoneId, string>> = { eur: "Standard", usd: "Standard", usdMid: "Intermédiaire", usdLow: "Bas" };
const zoneLabel = (z: ZoneId) => ZONE_LABEL[z] ?? (["pln", "czk", "ron", "brl", "mxn"].includes(z) ? "Intermédiaire" : "Premium");
const regionNames = typeof Intl.DisplayNames === "function" ? new Intl.DisplayNames(["fr"], { type: "region" }) : null;
const flag = (code: string) => String.fromCodePoint(...[...code.toUpperCase()].map((ch) => 0x1f1a5 + ch.charCodeAt(0)));

/** Per visitor country: who bought (in green) next to who stopped at the preview, then money, then the price shown there */
function Countries({ m }: { m: Metrics }) {
  const rows = new Map<string, { uploads: number; previews: number; started: number; left: number; paid: number; promo: number; revenue: number; ads: number; claude: number }>();
  const row = (c: string | null) => {
    const key = c ?? "?";
    if (!rows.has(key)) rows.set(key, { uploads: 0, previews: 0, started: 0, left: 0, paid: 0, promo: 0, revenue: 0, ads: 0, claude: 0 });
    return rows.get(key)!;
  };
  for (const c of m.chats) {
    const r = row(c.country);
    r.uploads++;
    if (c.preview) r.previews++;
    if (c.payment?.method === "card") r.paid++;
    if (c.payment?.method === "promo") r.promo++;
    r.claude += (c.reader + c.writer) * EUR_PER_USD;
  }
  for (const x of m.spendList) row(x.country).ads += x.spend;
  for (const s of m.salesList) row(s.country).revenue += s.amount;
  for (const s of m.starts) {
    const r = row(s.country);
    r.started++;
    if (!s.done) r.left++;
  }
  const list = [...rows.entries()].sort((a, b) => b[1].revenue - a[1].revenue || b[1].paid - a[1].paid || b[1].previews - a[1].previews);
  if (!list.length) return <p className="text-sm" style={{ color: C.muted }}>Pas encore de conversations.</p>;
  const th = "px-2 pb-2 font-normal";
  return (
    <div className="-mx-1 overflow-x-auto">
      <table className="w-full min-w-[1020px] text-sm tabular-nums">
        <thead>
          <tr className="text-left text-xs" style={{ color: C.muted }}>
            <th className={th}>Pays</th>
            <th className={`${th} text-center`} style={{ color: C.green }}>💳 Achats</th>
            <th className={`${th} text-center`} title="Ont lu l'aperçu sans acheter">👀 Aperçus seuls</th>
            <th className={`${th} text-right`}>Conversion</th>
            <th className={`${th} text-right`}>CA encaissé</th>
            <th className={`${th} text-right`}>CA par aperçu</th>
            <th className={`${th} text-right`} title="Ont ouvert la page de paiement Stripe sans payer">🚪 Partis au paiement</th>
            <th className={`${th} text-right`}>Pub Meta</th>
            <th className={`${th} text-right`} title="CA − pub Meta − Claude (hors frais Stripe)">Bénéfice</th>
            <th className={th} title="Le prix que voient les visiteurs de ce pays aujourd'hui">Prix affiché là-bas</th>
          </tr>
        </thead>
        <tbody>
          {list.map(([code, r]) => {
            const known = code !== "?";
            const price = known ? priceOf("report", code) : null;
            const sold = r.paid > 0;
            const previewOnly = r.previews - r.paid - r.promo;
            return (
              <tr key={code} className="border-t" style={{ borderColor: C.line, background: sold ? "rgba(34,197,94,0.06)" : undefined }}>
                <td className="px-2 py-2.5">
                  {known ? (
                    <span className="flex items-center gap-2">
                      <span className="text-xl leading-none">{flag(code)}</span>
                      <span style={{ fontWeight: sold ? 600 : 400 }}>{regionNames?.of(code) ?? code}</span>
                    </span>
                  ) : (
                    <span style={{ color: C.muted }}>Inconnu (avant le suivi)</span>
                  )}
                </td>
                <td className="px-2 py-2.5 text-center">
                  {sold ? (
                    <span className="inline-block min-w-[2.2rem] rounded-full px-2.5 py-1 font-semibold" style={{ background: "rgba(34,197,94,0.16)", color: C.green }}>
                      {int(r.paid)}
                    </span>
                  ) : (
                    <span style={{ color: C.muted }}>0</span>
                  )}
                  {r.promo > 0 && (
                    <span className="ml-1.5 text-xs" style={{ color: C.amber }} title="Réglés par un code promo, sans argent encaissé">
                      +{r.promo} 🎟️
                    </span>
                  )}
                </td>
                <td className="px-2 py-2.5 text-center" style={{ color: previewOnly ? C.text : C.muted }}>
                  {int(Math.max(0, previewOnly))}
                </td>
                <td className="px-2 py-2.5 text-right">{r.previews ? pct(r.paid / r.previews) : "—"}</td>
                <td className="px-2 py-2.5 text-right" style={{ color: r.revenue ? C.green : C.muted, fontWeight: r.revenue ? 600 : 400 }}>
                  {eur(r.revenue)}
                </td>
                <td className="px-2 py-2.5 text-right" style={{ color: r.revenue ? C.accent : C.muted }}>{r.previews ? eur(r.revenue / r.previews) : "—"}</td>
                <td className="px-2 py-2.5 text-right" style={{ color: r.left ? C.red : C.muted }}>
                  {r.left ? `${int(r.left)} / ${int(r.started)}` : "—"}
                </td>
                <td className="px-2 py-2.5 text-right">{r.ads ? eur(r.ads) : "—"}</td>
                <td className="px-2 py-2.5 text-right" style={{ color: r.revenue - r.ads - r.claude < 0 ? C.red : C.green }}>{eur(r.revenue - r.ads - r.claude)}</td>
                <td className="px-2 py-2.5" style={{ color: C.muted }}>
                  {price ? (
                    <>
                      {(price.amount / 100).toLocaleString("fr-FR", { style: "currency", currency: price.currency.toUpperCase() })}
                      <span className="ml-1.5 text-xs">{zoneLabel(zoneOf(code))}</span>
                    </>
                  ) : (
                    "—"
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** WhatsApp vs Instagram: who brings what, side by side */
function Apps({ m }: { m: Metrics }) {
  const shown = useShown();
  const apps = (["whatsapp", "instagram"] as const).map((a) => {
    const chats = m.chats.filter((c) => c.source === a);
    const ids = new Set(chats.map((c) => c.id));
    const sales = m.salesList.filter((x) => x.chatId && ids.has(x.chatId));
    const previews = chats.filter((c) => c.preview).length;
    const bought = chats.filter((c) => c.payment?.method === "card").length;
    const promo = chats.filter((c) => c.payment?.method === "promo").length;
    return { a, chats: chats.length, previews, bought, promo, revenue: sales.reduce((s, x) => s + x.amount, 0) };
  });
  const total = Math.max(1, apps[0].chats + apps[1].chats);
  const color = { whatsapp: "#25D366", instagram: "#d6249f" };
  return (
    <div>
      <div className="flex h-3 overflow-hidden rounded-full" style={{ background: "#1c1c20" }}>
        {apps.map((x) => (
          <div
            key={x.a}
            style={{ width: shown ? `${(x.chats / total) * 100}%` : "0%", background: color[x.a], transition: "width 1.1s cubic-bezier(.2,.8,.2,1)" }}
          />
        ))}
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3">
        {apps.map((x) => (
          <div key={x.a} className="rounded-2xl p-3.5" style={{ background: "#18181b" }}>
            <p className="flex items-center gap-2 text-sm font-semibold">
              {x.a === "whatsapp" ? <WhatsAppIcon className="h-5 w-5" /> : <InstagramIcon className="h-5 w-5" />}
              {x.a === "whatsapp" ? "WhatsApp" : "Instagram"}
              <span className="ml-auto text-xs font-normal tabular-nums" style={{ color: C.muted }}>
                {pct(x.chats / total)}
              </span>
            </p>
            <div className="mt-3 flex flex-col gap-1.5 text-sm tabular-nums">
              <Row label="Conversations" value={int(x.chats)} />
              <Row label="Aperçus" value={int(x.previews)} />
              <Row label="💳 Achats" value={`${int(x.bought)}${x.promo ? ` + ${x.promo} 🎟️` : ""}`} color={x.bought ? C.green : undefined} />
              <Row label="Conversion" value={x.previews ? pct(x.bought / x.previews) : "—"} />
              <Row label="CA" value={eur(x.revenue)} color={x.revenue ? C.green : undefined} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Kinds({ chats }: { chats: Metrics["chats"] }) {
  const shown = useShown();
  const counts = (Object.keys(KINDS) as ChatKind[])
    .map((k) => ({ kind: k, n: chats.filter((c) => c.kind === k).length, paid: chats.filter((c) => c.kind === k && c.payment?.method === "card").length }))
    .filter((k) => k.n)
    .sort((a, b) => b.n - a.n);
  const total = chats.length || 1;
  const R = 42;
  const L = 2 * Math.PI * R;
  const offsets = counts.map((_, i) => counts.slice(0, i).reduce((a, k) => a + (k.n / total) * L, 0));
  return (
    <div className="flex items-center gap-5">
      <svg viewBox="0 0 100 100" className="h-32 w-32 shrink-0 -rotate-90">
        <circle cx="50" cy="50" r={R} fill="none" stroke="#1c1c20" strokeWidth="12" />
        {counts.map((k, i) => {
          const len = (k.n / total) * L;
          const offset = offsets[i];
          return (
            <circle
              key={k.kind}
              cx="50"
              cy="50"
              r={R}
              fill="none"
              stroke={KINDS[k.kind].color}
              strokeWidth="12"
              strokeDasharray={`${shown ? Math.max(0, len - 1.5) : 0} ${L}`}
              strokeDashoffset={-offset}
              style={{ transition: `stroke-dasharray 1s cubic-bezier(.2,.8,.2,1) ${i * 150}ms` }}
            />
          );
        })}
      </svg>
      <ul className="flex flex-1 flex-col gap-1.5 text-sm">
        {counts.length ? (
          counts.map((k) => (
            <li key={k.kind} className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full" style={{ background: KINDS[k.kind].color }} />
                {KINDS[k.kind].label}
              </span>
              <span className="tabular-nums" style={{ color: C.muted }}>
                {k.n} · {pct(k.paid / k.n)} payent
              </span>
            </li>
          ))
        ) : (
          <li style={{ color: C.muted }}>Pas encore de conversations.</li>
        )}
      </ul>
    </div>
  );
}

function Waterfall({ m }: { m: Metrics }) {
  const shown = useShown();
  const total = Math.max(m.revenue, m.fees + m.aiEur + m.ads, 0.01);
  const parts = [
    { label: "Pub Meta", value: m.ads, color: C.red },
    { label: "Frais Stripe", value: m.fees, color: "#6366f1" },
    { label: "Claude · lecture (Haiku)", value: m.reader * EUR_PER_USD, color: C.teal },
    { label: "Claude · écriture (Opus)", value: m.writer * EUR_PER_USD, color: C.blue },
    { label: "Ta marge", value: Math.max(0, m.margin), color: C.green },
  ];
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <span className="text-[1.6rem] font-semibold tracking-tight">
          <Num value={m.revenue} format={(n) => eur(n)} />
        </span>
        <span className="text-sm" style={{ color: C.muted }}>
          encaissés
        </span>
      </div>
      <div className="mt-3 flex h-4 overflow-hidden rounded-full" style={{ background: "#1c1c20" }}>
        {parts.map((p, i) => (
          <div
            key={p.label}
            style={{
              width: shown ? `${(p.value / total) * 100}%` : "0%",
              background: p.color,
              transition: `width 1.1s cubic-bezier(.2,.8,.2,1) ${i * 140}ms`,
            }}
          />
        ))}
      </div>
      <ul className="mt-4 grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
        {parts.map((p, i) => (
          <li key={p.label} className="flex items-center justify-between gap-2 rounded-xl px-3 py-2" style={{ background: "#18181b" }}>
            <span className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full" style={{ background: p.color }} />
              {p.label}
            </span>
            <span className="tabular-nums">
              <Num value={p.value} format={(n) => eur(n)} delay={i * 140} />
            </span>
          </li>
        ))}
      </ul>
      {m.margin < 0 && (
        <p className="mt-3 text-xs" style={{ color: C.red }}>
          Marge négative sur la période : la pub et les aperçus gratuits coûtent plus que ce qui a été vendu.
        </p>
      )}
    </div>
  );
}

function Hours({ chats }: { chats: Metrics["chats"] }) {
  const counts = Array.from({ length: 24 }, () => 0);
  for (const c of chats) {
    const h = Number(new Date(c.t).toLocaleString("en-GB", { hour: "2-digit", hour12: false, timeZone: "Europe/Paris" })) % 24;
    counts[h]++;
  }
  const max = Math.max(...counts, 1);
  const peak = counts.indexOf(Math.max(...counts));
  return (
    <div>
      <svg viewBox="0 0 240 90" className="h-32 w-full" preserveAspectRatio="none">
        {counts.map((n, h) => (
          <rect
            key={h}
            x={h * 10 + 1.5}
            width="7"
            y={88 - (n / max) * 84}
            height={Math.max(1.5, (n / max) * 84)}
            rx="2"
            fill={n && h === peak ? C.accent : n ? "#4b4b55" : "#222226"}
            className="dash-grow"
            style={{ animationDelay: `${h * 25}ms` }}
          />
        ))}
      </svg>
      <div className="mt-1 flex justify-between text-[11px]" style={{ color: C.muted }}>
        <span>0h</span>
        <span>6h</span>
        <span>12h</span>
        <span>18h</span>
        <span>23h</span>
      </div>
      {chats.length > 0 && (
        <p className="mt-3 text-sm" style={{ color: C.muted }}>
          Pic à <span style={{ color: C.text }}>{peak}h</span> : le bon moment pour tes pubs.
        </p>
      )}
    </div>
  );
}

function Sizes({ chats }: { chats: Metrics["chats"] }) {
  const shown = useShown();
  const ranges = [
    { label: "< 2 000 messages", min: 0, max: 2_000 },
    { label: "2 000 – 10 000", min: 2_000, max: 10_000 },
    { label: "10 000 – 50 000", min: 10_000, max: 50_000 },
    { label: "50 000 et plus", min: 50_000, max: Infinity },
  ].map((r) => {
    const inside = chats.filter((c) => c.messages >= r.min && c.messages < r.max);
    const paid = inside.filter((c) => c.payment?.method === "card");
    return {
      ...r,
      n: inside.length,
      paid: paid.length,
      cost: paid.length ? paid.reduce((a, c) => a + c.reader + c.writer, 0) / paid.length : null,
    };
  });
  const max = Math.max(...ranges.map((r) => r.n), 1);
  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-[1fr_auto_auto] gap-x-4 text-xs" style={{ color: C.muted }}>
        <span />
        <span className="w-14 text-right">payés</span>
        <span className="w-24 text-right">coût / rapport</span>
      </div>
      {ranges.map((r, i) => (
        <div key={r.label} className="grid grid-cols-[1fr_auto_auto] items-center gap-x-4 text-sm">
          <div>
            <div className="mb-1 flex justify-between">
              <span>{r.label}</span>
              <span className="tabular-nums" style={{ color: C.muted }}>
                {r.n}
              </span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full" style={{ background: "#1c1c20" }}>
              <div
                className="h-full rounded-full"
                style={{ width: shown ? `${(r.n / max) * 100}%` : "0%", background: C.blue, transition: `width 1s cubic-bezier(.2,.8,.2,1) ${i * 120}ms` }}
              />
            </div>
          </div>
          <span className="w-14 text-right tabular-nums">{r.paid}</span>
          <span className="w-24 text-right tabular-nums" style={{ color: r.cost === null ? C.muted : r.cost > 1.5 ? C.amber : C.text }}>
            {r.cost === null ? "—" : usd(r.cost)}
          </span>
        </div>
      ))}
    </div>
  );
}

type Outcome = "bought" | "promo" | "test" | "left" | "preview" | "uploaded";

const OUTCOME: Record<Outcome, { label: string; short: string; icon: string; color: string; bg: string }> = {
  bought: { label: "Acheté", short: "Achats", icon: "💳", color: C.green, bg: "rgba(34,197,94,0.12)" },
  promo: { label: "Code promo", short: "Codes promo", icon: "🎟️", color: C.amber, bg: "rgba(251,191,36,0.12)" },
  test: { label: "Test, pas une vente", short: "Tests", icon: "🧪", color: C.violet, bg: "rgba(167,139,250,0.12)" },
  left: { label: "A vu le prix, parti", short: "Partis au paiement", icon: "🚪", color: C.red, bg: "rgba(248,113,113,0.12)" },
  preview: { label: "Aperçu seul", short: "Aperçus seuls", icon: "👀", color: "#b4b4bc", bg: "rgba(255,255,255,0.06)" },
  uploaded: { label: "Sans aperçu", short: "Sans aperçu", icon: "📥", color: C.muted, bg: "rgba(255,255,255,0.03)" },
};

const money = (amount: number, currency: string) => amount.toLocaleString("fr-FR", { style: "currency", currency });

const paidOutcome = (p: Payment): Outcome => (p.method === "card" ? "bought" : p.method === "promo" ? "promo" : "test");

/** "13,90 CHF" for a plain sale, "6,50 € · code AMIS (−6,49 €)" with a partial code, "Code CREATOR · 0 €" with a 100 % one */
function paymentLabel(p: Payment) {
  if (p.method === "card") return p.code ? `${money(p.amount, p.currency)} · code ${p.code} (−${money(p.discount, p.currency)})` : money(p.amount, p.currency);
  if (p.method === "promo") return `Code ${p.code ?? "promo"} · ${money(0, p.currency)}`;
  return p.method === "test" ? "Test Stripe" : "Sans paiement";
}

/** Every conversation of the period with what happened to it: bought (and how much, in which currency), promo code, left on Stripe, preview only */
function Customers({ m }: { m: Metrics }) {
  const [filter, setFilter] = useState<Outcome | "all">("all");
  const [app, setApp] = useState<"all" | "whatsapp" | "instagram">("all");
  const [all, setAll] = useState(false);
  const rows = useMemo(() => {
    const list: {
      key: string;
      t: number;
      outcome: Outcome;
      what: string;
      names: string;
      messages: number | null;
      kind: ChatKind | null;
      country: string | null;
      price: string | null;
      source: "whatsapp" | "instagram" | null;
    }[] = [];
    for (const c of m.chats) {
      const outcome: Outcome = c.payment ? paidOutcome(c.payment) : m.startedChats.has(c.id) ? "left" : c.preview ? "preview" : "uploaded";
      list.push({
        key: c.id,
        t: c.t,
        outcome,
        what: "Rapport",
        names: c.names,
        messages: c.messages,
        kind: c.kind,
        country: c.country,
        price: c.payment ? paymentLabel(c.payment) : null,
        source: c.source,
      });
    }
    for (const p of m.portraitList) {
      list.push({
        key: p.id,
        t: p.t,
        outcome: p.payment ? paidOutcome(p.payment) : p.preview ? "preview" : "uploaded",
        what: `Portrait · ${p.chats} convs`,
        names: p.names,
        messages: p.messages,
        kind: null,
        country: p.country,
        price: p.payment ? paymentLabel(p.payment) : null,
        source: p.sources.length === 1 ? p.sources[0] : null,
      });
    }
    for (const f of m.followUpList.filter((f) => f.payment)) {
      const c = m.chats.find((c) => c.id === f.chatId);
      list.push({
        key: f.id,
        t: f.t,
        outcome: paidOutcome(f.payment!),
        what: "Approfondissement",
        names: c?.names ?? "—",
        messages: null,
        kind: null,
        country: c?.country ?? null,
        price: paymentLabel(f.payment!),
        source: c?.source ?? null,
      });
    }
    return list.sort((a, b) => b.t - a.t);
  }, [m]);

  const byApp = rows.filter((r) => app === "all" || r.source === app);
  const count = (o: Outcome) => byApp.filter((r) => r.outcome === o).length;
  const shownRows = byApp.filter((r) => filter === "all" || r.outcome === filter);
  const visible = all ? shownRows : shownRows.slice(0, 12);
  const chips: (Outcome | "all")[] = ["all", "bought", "promo", "test", "left", "preview", "uploaded"];

  if (!rows.length) return <p className="text-sm" style={{ color: C.muted }}>Personne sur cette période.</p>;
  return (
    <div>
      <div className="mb-3 inline-flex rounded-full p-1" style={{ background: "#1c1c20" }}>
        {(["all", "whatsapp", "instagram"] as const).map((a) => (
          <button
            key={a}
            type="button"
            onClick={() => {
              setApp(a);
              setAll(false);
            }}
            className="flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm transition"
            style={{ background: app === a ? "#2c2c32" : "transparent", color: app === a ? C.text : C.muted }}
          >
            {a === "whatsapp" && <WhatsAppIcon className="h-4 w-4" />}
            {a === "instagram" && <InstagramIcon className="h-4 w-4" />}
            {a === "all" ? "Toutes les apps" : a === "whatsapp" ? "WhatsApp" : "Instagram"}
            <span className="tabular-nums" style={{ color: C.muted }}>
              {a === "all" ? rows.length : rows.filter((r) => r.source === a).length}
            </span>
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        {chips.map((k) => {
          const on = filter === k;
          const o = k === "all" ? null : OUTCOME[k];
          const n = k === "all" ? byApp.length : count(k);
          if (k !== "all" && !n) return null;
          return (
            <button
              key={k}
              type="button"
              onClick={() => {
                setFilter(k);
                setAll(false);
              }}
              className="flex items-center gap-2 rounded-full px-3.5 py-2 text-sm transition"
              style={{
                background: on ? (o ? o.bg : "#26262b") : "transparent",
                border: `1px solid ${on ? (o?.color ?? C.text) : C.line}`,
                color: o ? o.color : C.text,
              }}
            >
              {o && <span>{o.icon}</span>}
              <span className="font-semibold tabular-nums">{n}</span>
              <span style={{ color: on ? undefined : C.muted }}>{o ? o.short : "Tout"}</span>
            </button>
          );
        })}
      </div>

      <ul className="mt-4 flex flex-col gap-1.5">
        {visible.map((r, i) => {
          const o = OUTCOME[r.outcome];
          const country = r.country ? regionNames?.of(r.country) ?? r.country : "Pays inconnu";
          return (
            <li
              key={r.key}
              className="dash-rise flex items-center gap-3 rounded-2xl px-3 py-2.5"
              style={{ background: r.outcome === "bought" ? "rgba(34,197,94,0.06)" : "#17171a", boxShadow: `inset 3px 0 0 ${o.color}`, animationDelay: `${Math.min(i, 10) * 40}ms` }}
            >
              <span className="w-8 shrink-0 text-center text-2xl leading-none" title={country}>
                {r.country ? flag(r.country) : "🌐"}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1.5 text-sm font-medium">
                  {r.source === "instagram" ? <InstagramIcon className="h-4 w-4 shrink-0" /> : r.source === "whatsapp" ? <WhatsAppIcon className="h-4 w-4 shrink-0" /> : null}
                  <span className="truncate">{r.names}</span>
                </span>
                <span className="block truncate text-xs" style={{ color: C.muted }}>
                  {country} · {r.what}
                  {r.messages !== null && ` · ${int(r.messages)} msgs`}
                  {r.kind && ` · ${KINDS[r.kind].label}`} · {when(r.t)}
                  {/* The id scripts/export-chat.mts takes, to look at a conversation when checking a bug */}
                  {r.what === "Rapport" && <span className="select-all font-mono"> · {r.key.slice(0, 8)}</span>}
                </span>
              </span>
              <span
                className="shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold"
                style={{ color: o.color, background: o.bg, border: `1px solid ${o.color}33` }}
              >
                {o.icon} {r.price ?? o.label}
              </span>
            </li>
          );
        })}
      </ul>
      {shownRows.length > visible.length && (
        <button type="button" onClick={() => setAll(true)} className="mt-3 w-full rounded-xl py-2.5 text-sm" style={{ background: "#1c1c20", color: C.muted }}>
          Voir les {shownRows.length} lignes
        </button>
      )}
      <p className="mt-3 text-xs" style={{ color: C.muted }}>
        💳 vraie vente, montant réellement payé dans la devise du client (avec le code s&apos;il y en a un) · 🎟️ code promo à 100 %, rien encaissé · 🧪 test, pas une vente · 🚪 a ouvert la page de paiement sans payer
      </p>
    </div>
  );
}

function Reviews({
  reviews,
  now,
  setApproved,
}: {
  reviews: DashboardData["reviews"];
  now: number;
  setApproved: (id: string, approved: boolean) => Promise<void>;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  if (!reviews.length) return <p style={{ color: C.muted }}>Pas encore d&apos;avis. Ils arrivent sous chaque rapport terminé.</p>;
  const published = reviews.filter((r) => r.approved && r.consent).length;
  return (
    <div>
      <p className="mb-3 text-sm" style={{ color: C.muted }}>
        {published} publié{published > 1 ? "s" : ""} sur {reviews.length}
      </p>
      <ul className="grid grid-cols-1 gap-2 md:grid-cols-2">
        {reviews.map((r) => (
          <li key={r.id} className="rounded-2xl p-4" style={{ background: "#18181b", opacity: busy === r.id ? 0.5 : 1 }}>
            <div className="flex items-center justify-between gap-2 text-sm">
              <span>
                <span className="font-medium">{r.name}</span> <span style={{ color: C.amber }}>{"★".repeat(r.rating)}</span>
              </span>
              <span className="text-xs" style={{ color: C.muted }}>
                {r.country ?? "—"} · {ago(now - r.t)}
              </span>
            </div>
            <p className="mt-2 text-sm leading-relaxed">{r.text}</p>
            <div className="mt-3 flex items-center justify-between gap-2">
              <span className="text-xs" style={{ color: r.consent ? C.muted : C.red }}>
                {r.consent ? "OK pour publication" : "Ne veut pas être publié"}
              </span>
              {r.consent && (
                <button
                  type="button"
                  onClick={async () => {
                    setBusy(r.id);
                    await setApproved(r.id, !r.approved);
                    router.refresh();
                    setBusy(null);
                  }}
                  className="rounded-full px-3 py-1.5 text-xs font-medium"
                  style={r.approved ? { background: "#14251a", color: C.green } : { background: C.text, color: C.bg }}
                >
                  {r.approved ? "✓ Publié · retirer" : "Publier"}
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ago(ms: number) {
  const m = Math.round(ms / 60_000);
  if (m < 1) return "à l'instant";
  if (m < 60) return `${m} min`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h`;
  return `${Math.round(h / 24)} j`;
}

function when(t: number) {
  return new Date(t).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" });
}

