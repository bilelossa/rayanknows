"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { PRICES, PROGRAM } from "@/i18n/creators";
import type { CreatorApplication, CreatorStatus } from "@/lib/store";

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
};

const STATUS: Record<CreatorStatus, { label: string; color: string }> = {
  new: { label: "Nouvelle", color: C.blue },
  shortlist: { label: "Présélection", color: C.amber },
  trial: { label: "Essai", color: C.violet },
  team: { label: "Équipe", color: C.green },
  rejected: { label: "Refusée", color: C.muted },
};
const ORDER: CreatorStatus[] = ["new", "shortlist", "trial", "team", "rejected"];

const FOLLOWERS: Record<string, string> = { new: "Nouveau compte", lt1k: "< 1 000", "1k-10k": "1k – 10k", "10k-50k": "10k – 50k", "50k+": "50k +" };
const LANGS: Record<string, string> = { en: "🇬🇧 EN", fr: "🇫🇷 FR", es: "🇪🇸 ES", other: "Autre" };

type Patch = { status?: CreatorStatus; score?: number | null; notes?: string | null };

export function CreatorsBoard({
  applications,
  error,
  update,
  now,
}: {
  applications: CreatorApplication[];
  error: string | null;
  update: (id: string, patch: Patch) => Promise<void>;
  now: number;
}) {
  const [list, setList] = useState(applications);
  const [tab, setTab] = useState<CreatorStatus | "all">("all");
  const [sort, setSort] = useState<"recent" | "score">("recent");
  const [lang, setLang] = useState<string>("all");
  const [copied, setCopied] = useState(false);

  const counts = useMemo(() => Object.fromEntries(ORDER.map((s) => [s, list.filter((a) => a.status === s).length])) as Record<CreatorStatus, number>, [list]);
  const shown = useMemo(() => {
    const rows = list.filter((a) => (tab === "all" ? a.status !== "rejected" : a.status === tab)).filter((a) => lang === "all" || a.languages.includes(lang));
    return sort === "score" ? [...rows].sort((a, b) => (b.score ?? 0) - (a.score ?? 0)) : rows;
  }, [list, tab, sort, lang]);

  async function patch(id: string, p: Patch) {
    setList((rows) => rows.map((r) => (r.id === id ? { ...r, ...p } : r)));
    await update(id, p);
  }

  const publicUrl = typeof window === "undefined" ? "https://rayanknows.com/en/creators" : `${window.location.origin}/en/creators`;

  return (
    <div className="min-h-screen w-full" style={{ background: C.bg, color: C.text }}>
      <div className="mx-auto max-w-6xl px-4 pb-20 pt-8 sm:px-6">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.25em]" style={{ color: C.accent }}>
              Rayan · Créateurs
            </p>
            <h1 className="mt-2 font-serif text-[2.4rem] leading-none sm:text-[2.8rem]">Candidatures</h1>
            <p className="mt-3 text-sm" style={{ color: C.muted }}>
              {list.length} au total · {counts.team} dans l&apos;équipe · {counts.trial} à l&apos;essai
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <button
              type="button"
              onClick={async () => {
                await navigator.clipboard.writeText(publicUrl);
                setCopied(true);
                setTimeout(() => setCopied(false), 1600);
              }}
              className="rounded-full px-3.5 py-2"
              style={{ background: C.card, border: `1px solid ${C.line}` }}
            >
              {copied ? "✓ Lien copié" : "Copier le lien de la page"}
            </button>
            <a href="/en/creators" target="_blank" rel="noreferrer" className="rounded-full px-3.5 py-2" style={{ background: C.card, border: `1px solid ${C.line}` }}>
              Voir la page ↗
            </a>
            <Link href="/admin" className="rounded-full px-3.5 py-2" style={{ color: C.muted }}>
              ← Tableau de bord
            </Link>
          </div>
        </header>

        {error && (
          <div className="mt-6 rounded-2xl px-4 py-3 text-sm" style={{ background: "#2a1414", color: C.red }}>
            {/creator_applications/.test(error) ? (
              <>La table des candidatures n&apos;existe pas encore dans Supabase. Exécute la fin de <code>supabase/schema.sql</code> (bloc « Creator program ») dans l&apos;éditeur SQL de Supabase.</>
            ) : (
              <>Supabase : {error}</>
            )}
          </div>
        )}

        {/* Filters */}
        <div className="mt-6 flex flex-wrap items-center gap-2">
          <Tab on={tab === "all"} onClick={() => setTab("all")} label="À traiter et suivies" count={list.length - counts.rejected} color={C.text} />
          {ORDER.map((s) => (
            <Tab key={s} on={tab === s} onClick={() => setTab(s)} label={STATUS[s].label} count={counts[s]} color={STATUS[s].color} />
          ))}
          <span className="mx-1 hidden h-6 w-px sm:block" style={{ background: C.line }} />
          <select value={lang} onChange={(e) => setLang(e.target.value)} className="rounded-full px-3 py-2 text-sm outline-none" style={{ background: C.card, border: `1px solid ${C.line}` }}>
            <option value="all">Toutes les langues</option>
            {Object.entries(LANGS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
          <select value={sort} onChange={(e) => setSort(e.target.value as "recent" | "score")} className="rounded-full px-3 py-2 text-sm outline-none" style={{ background: C.card, border: `1px solid ${C.line}` }}>
            <option value="recent">Plus récentes</option>
            <option value="score">Meilleure note</option>
          </select>
        </div>

        <p className="mt-4 text-xs" style={{ color: C.muted }}>
          Grille sur 10 : naturel face caméra 3 · niche couple/relations 2 · engagement réel 2 · régularité 1 · audience anglophone 20-40 ans 1 · image et son 1. On prend à
          partir de 7.
        </p>

        {!shown.length && !error && (
          <p className="mt-10 text-center" style={{ color: C.muted }}>
            {list.length ? "Rien dans ce filtre." : "Pas encore de candidature. Partage le lien de la page (Reddit, Collabstr, SideShift, e-mails)."}
          </p>
        )}

        <ul className="mt-5 grid grid-cols-1 gap-3 lg:grid-cols-2">
          {shown.map((a) => (
            <Card key={a.id} a={a} now={now} patch={(p) => patch(a.id, p)} />
          ))}
        </ul>
      </div>
    </div>
  );
}

function Tab({ on, onClick, label, count, color }: { on: boolean; onClick: () => void; label: string; count: number; color: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex items-center gap-2 rounded-full px-3.5 py-2 text-sm transition"
      style={on ? { background: C.text, color: C.bg } : { background: C.card, border: `1px solid ${C.line}` }}
    >
      <span className="h-2 w-2 rounded-full" style={{ background: color }} />
      {label}
      <span style={{ opacity: 0.6 }}>{count}</span>
    </button>
  );
}

function Card({ a, now, patch }: { a: CreatorApplication; now: number; patch: (p: Patch) => Promise<void> }) {
  const [notes, setNotes] = useState(a.notes ?? "");
  const [open, setOpen] = useState(false);
  const long = a.pitch.length > 320;
  const mismatch = !sameCountry(a.country, a.ipCountry);
  const status = STATUS[a.status];

  return (
    <li className="flex flex-col rounded-2xl p-4 sm:p-5" style={{ background: C.card, border: `1px solid ${C.line}` }}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-lg font-semibold leading-tight">{a.firstName}</p>
          <p className="mt-1 text-xs" style={{ color: C.muted }}>
            {a.country ?? "—"}
            {mismatch && <span title="Pays de connexion"> · connexion {a.ipCountry}</span>} · {ago(now - Date.parse(a.createdAt))} · {a.email}
          </p>
        </div>
        <span className="shrink-0 rounded-full px-2.5 py-1 text-xs font-medium" style={{ background: `${status.color}22`, color: status.color }}>
          {status.label}
        </span>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5 text-xs">
        {a.languages.map((l) => (
          <span key={l} className="rounded-full px-2 py-1" style={{ background: "#1c1c1f" }}>
            {LANGS[l] ?? l}
          </span>
        ))}
        {a.followers && (
          <span className="rounded-full px-2 py-1" style={{ background: "#1c1c1f" }}>
            👥 {FOLLOWERS[a.followers] ?? a.followers}
          </span>
        )}
      </div>

      <div className="mt-3 flex flex-wrap gap-2 text-sm">
        {a.tiktok && <Ext href={`https://www.tiktok.com/@${a.tiktok}`} label={`TikTok @${a.tiktok}`} />}
        {a.instagram && <Ext href={`https://www.instagram.com/${a.instagram}/`} label={`Insta @${a.instagram}`} />}
        {a.whatsapp && <Ext href={`https://wa.me/${a.whatsapp.slice(1)}`} label={`WhatsApp ${a.whatsapp}`} />}
        {a.videoUrl && <Ext href={a.videoUrl} label="▶ Sa vidéo" accent />}
      </div>

      <p className="mt-3 whitespace-pre-line text-sm leading-relaxed" style={{ color: "#d4d4d8" }}>
        {long && !open ? `${a.pitch.slice(0, 320)}…` : a.pitch}
        {long && (
          <button type="button" onClick={() => setOpen(!open)} className="ml-1 underline" style={{ color: C.muted }}>
            {open ? "moins" : "lire tout"}
          </button>
        )}
      </p>

      {/* Score */}
      <div className="mt-4">
        <p className="mb-1.5 text-xs" style={{ color: C.muted }}>
          Note {a.score ? <b style={{ color: a.score >= 7 ? C.green : C.amber }}>{a.score}/10</b> : "—"}
        </p>
        <div className="grid grid-cols-10 gap-1">
          {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => {
            const on = a.score !== null && n <= a.score;
            return (
              <button
                key={n}
                type="button"
                onClick={() => patch({ score: a.score === n ? null : n })}
                className="h-8 rounded-md text-xs font-semibold transition"
                style={on ? { background: a.score! >= 7 ? C.green : C.amber, color: C.bg } : { background: "#1c1c1f", color: C.muted }}
              >
                {n}
              </button>
            );
          })}
        </div>
      </div>

      {/* Status */}
      <div className="mt-3 flex flex-wrap gap-1.5">
        {ORDER.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => patch({ status: s })}
            className="rounded-full px-3 py-1.5 text-xs font-medium transition"
            style={a.status === s ? { background: STATUS[s].color, color: C.bg } : { background: "#1c1c1f", color: C.muted }}
          >
            {STATUS[s].label}
          </button>
        ))}
      </div>

      <textarea
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        onBlur={() => notes !== (a.notes ?? "") && patch({ notes: notes.trim() || null })}
        placeholder="Notes (WhatsApp, moyen de paiement, dispo, impressions…)"
        rows={2}
        className="mt-3 w-full resize-y rounded-xl px-3 py-2 text-sm outline-none"
        style={{ background: "#0f0f11", border: `1px solid ${C.line}`, color: C.text }}
      />

      {/* Replies: open the mail app with a ready message in the applicant's language */}
      <div className="mt-3 flex flex-wrap gap-2">
        <a
          href={mailto(a, "trial")}
          onClick={() => a.status !== "trial" && a.status !== "team" && patch({ status: "trial" })}
          className="rounded-full px-3.5 py-2 text-sm font-medium"
          style={{ background: C.accent, color: "#fff" }}
        >
          ✉ Proposer la chauffe
        </a>
        <a
          href={mailto(a, "reject")}
          onClick={() => patch({ status: "rejected" })}
          className="rounded-full px-3.5 py-2 text-sm"
          style={{ background: "#1c1c1f", color: C.muted }}
        >
          ✉ Refuser poliment
        </a>
        <a href={`mailto:${a.email}`} className="rounded-full px-3.5 py-2 text-sm" style={{ color: C.muted }}>
          Écrire
        </a>
      </div>
    </li>
  );
}

function Ext({ href, label, accent }: { href: string; label: string; accent?: boolean }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer noopener"
      className="rounded-full px-3 py-1.5"
      style={accent ? { background: `${C.accent}22`, color: C.accent } : { background: "#1c1c1f", color: C.text }}
    >
      {label}
    </a>
  );
}

/** Ready-made replies, in the language of the page they applied from */
function mailto(a: CreatorApplication, kind: "trial" | "reject") {
  const p = { ...PROGRAM, ...(a.lang === "fr" || a.lang === "es" ? PRICES.eur : PRICES.usd) };
  const name = a.firstName.split(" ")[0];
  const lang = a.lang === "fr" || a.lang === "es" ? a.lang : "en";
  const T = {
    en: {
      trial: {
        subject: "Rayan Knows creators: let's start your warm-up week 🎬",
        body: `Hi ${name},\n\nLoved your application, we'd like to start with you!\n\nHow it works:\n• Warm-up week ($${p.warmupPay}): open a new TikTok + Instagram account just for this, spend 15-20 min a day for 5 days on relationship / texting content, then post ${p.warmupVideos} test videos reacting to a ready-made Rayan report we send you (made-up chat, nothing personal)\n• Trial week ($${p.trialPay}): ${p.weeklyVideos} videos on the warmed-up account, paid if they reach ${p.trialMinViews.toLocaleString("en-US")} views in total\n• Then: ${p.weeklyVideos} videos a week for $${p.weeklyPay}, paid every week\n• Bonuses: +$${p.bonus100k} for a video over 100k views, +$${p.bonus1m} over 1 million\n\nCould you reply with:\n1. The week you can start\n2. Your WhatsApp number (for the creators group)\n3. How you'd like to be paid (PayPal, Wise, bank transfer…)\n\nI'll then send you the brief and a one-page agreement.\n\nBilel\nFounder, Rayan Knows`,
      },
      reject: {
        subject: "Your Rayan Knows creator application",
        body: `Hi ${name},\n\nThanks a lot for applying to the Rayan Knows creator team. We're keeping the team very small for now, so we won't move forward this time.\n\nWe'll keep your application and reach out if a spot opens up.\n\nBilel\nRayan Knows`,
      },
    },
    fr: {
      trial: {
        subject: "Créateurs Rayan Knows : on démarre ta semaine de chauffe 🎬",
        body: `Coucou ${name},\n\nJ'ai adoré ta candidature, on aimerait commencer avec toi !\n\nComment ça marche :\n• Semaine de chauffe (${p.warmupPay} €) : tu ouvres un nouveau compte TikTok + Instagram rien que pour ça, tu passes 15-20 min par jour pendant 5 jours sur du contenu couple / messages, puis tu postes ${p.warmupVideos} vidéos test en réagissant à un rapport Rayan tout prêt (conversation inventée, rien de perso)\n• Semaine d'essai (${p.trialPay} €) : ${p.weeklyVideos} vidéos sur le compte chauffé, payées si elles font ${p.trialMinViews.toLocaleString("fr-FR")} vues au total\n• Ensuite : ${p.weeklyVideos} vidéos par semaine pour ${p.weeklyPay} €, payées chaque semaine\n• Bonus : +${p.bonus100k} € pour une vidéo à plus de 100 000 vues, +${p.bonus1m} € au-delà du million\n\nTu peux me répondre avec :\n1. La semaine où tu peux commencer\n2. Ton numéro WhatsApp (pour le groupe des créateurs)\n3. Comment tu veux être payé·e (PayPal, Wise, virement…)\n\nJe t'enverrai ensuite le brief et un accord d'une page.\n\nBilel\nFondateur, Rayan Knows`,
      },
      reject: {
        subject: "Ta candidature créateur Rayan Knows",
        body: `Coucou ${name},\n\nMerci beaucoup pour ta candidature à l'équipe de créateurs Rayan Knows. On garde une toute petite équipe pour l'instant, donc on ne va pas continuer cette fois-ci.\n\nOn garde ta candidature et on revient vers toi si une place se libère.\n\nBilel\nRayan Knows`,
      },
    },
    es: {
      trial: {
        subject: "Creadores Rayan Knows: empecemos tu semana de calentamiento 🎬",
        body: `¡Hola ${name}!\n\nNos encantó tu candidatura, ¡queremos empezar contigo!\n\nAsí funciona:\n• Semana de calentamiento (${p.warmupPay} €): abres una cuenta nueva de TikTok + Instagram solo para esto, pasas 15-20 min al día durante 5 días con contenido de pareja / mensajes, y luego publicas ${p.warmupVideos} videos de prueba reaccionando a un informe de Rayan ya hecho (conversación inventada, nada personal)\n• Semana de prueba (${p.trialPay} €): ${p.weeklyVideos} videos en la cuenta calentada, pagados si llegan a ${p.trialMinViews.toLocaleString("es-ES")} visualizaciones en total\n• Luego: ${p.weeklyVideos} videos a la semana por ${p.weeklyPay} €, pagados cada semana\n• Bonos: +${p.bonus100k} € por un video con más de 100.000 visualizaciones, +${p.bonus1m} € a partir del millón\n\nRespóndeme con:\n1. La semana en la que puedes empezar\n2. Tu número de WhatsApp (para el grupo de creadores)\n3. Cómo quieres cobrar (PayPal, Wise, transferencia…)\n\nLuego te mando el brief y un acuerdo de una página.\n\nBilel\nFundador, Rayan Knows`,
      },
      reject: {
        subject: "Tu candidatura de creador en Rayan Knows",
        body: `¡Hola ${name}!\n\nMuchas gracias por postular al equipo de creadores de Rayan Knows. De momento mantenemos un equipo muy pequeño, así que esta vez no vamos a seguir adelante.\n\nGuardamos tu candidatura y te escribimos si se abre un hueco.\n\nBilel\nRayan Knows`,
      },
    },
  }[lang][kind];
  return `mailto:${a.email}?subject=${encodeURIComponent(T.subject)}&body=${encodeURIComponent(T.body)}`;
}

/** Does the country they typed match where they connected from? (any of our languages, "UK" for GB…) */
function sameCountry(typed: string | null, code: string | null) {
  if (!typed || !code || code.length !== 2) return true;
  const t = typed.trim().toLowerCase();
  if (t === code.toLowerCase() || (code === "GB" && /\b(uk|england|scotland|wales)\b/.test(t)) || (code === "US" && /\b(usa|us|america)\b/.test(t))) return true;
  return ["en", "fr", "es"].some((l) => {
    try {
      const name = new Intl.DisplayNames([l], { type: "region" }).of(code)?.toLowerCase();
      return !!name && (t.includes(name) || name.includes(t));
    } catch {
      return true;
    }
  });
}

function ago(ms: number) {
  const m = Math.round(ms / 60_000);
  if (m < 1) return "à l'instant";
  if (m < 60) return `il y a ${m} min`;
  const h = Math.round(m / 60);
  if (h < 24) return `il y a ${h} h`;
  return `il y a ${Math.round(h / 24)} j`;
}
