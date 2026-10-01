"use client";

import { useEffect, useState } from "react";

type Props = {
  participants: Record<string, string>;
  me: string | null;
  totalMessages: number;
  perPerson: { alias: string; messages: number }[];
  firstDate: string;
  /** Follow-up reports skip the "reading" steps */
  followUp?: boolean;
};

const FLOATERS = ["💬", "❤️", "😂", "🫣", "💔", "🌙", "📍", "🥹", "🔥", "✨"];

/** Shown between payment and the first words of the report. Long chats take a minute to read. */
export function WritingScreen({ participants, me, totalMessages, perPerson, firstDate, followUp }: Props) {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    const started = Date.now();
    const t = setInterval(() => setElapsed((Date.now() - started) / 1000), 250);
    return () => clearInterval(t);
  }, []);

  const name = (alias: string) => (alias === me ? "toi" : (participants[alias] ?? alias));
  const others = perPerson.filter((p) => p.alias !== me);
  const month = new Date(firstDate).toLocaleDateString("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" });
  const fmt = (n: number) => n.toLocaleString("fr-FR");

  const steps = followUp
    ? ["Rayan rouvre votre conversation…", "Il relit ce qu'il t'a déjà dit…", "Il cherche ce qu'il n'a pas encore vu…", "Il creuse ta question…", "Il commence à écrire…"]
    : [
        "Rayan ouvre votre conversation…",
        `Il remonte jusqu'à vos premiers messages, en ${month}…`,
        ...others.slice(0, 2).map((p) => `Il lit les ${fmt(p.messages)} messages de ${name(p.alias)}…`),
        me ? `Puis les tiens. Tous.` : `Il lit chaque message, un par un…`,
        "Il surligne les phrases qui comptent…",
        "Il cherche le moment où tout a basculé…",
        "Il note ce que personne n'ose dire…",
        "Il prend une grande inspiration…",
        "Il commence à écrire…",
      ];

  // Long chats are read in slices first, so they take longer before the first word
  const expected = followUp ? 25 : totalMessages > 15_000 ? 110 : 35;
  const progress = Math.min(0.96, 1 - Math.exp(-elapsed / (expected / 2.2)));
  const step = steps[Math.min(steps.length - 1, Math.floor((elapsed / expected) * steps.length))];

  return (
    <div className="pt-4">
      <div className="relative overflow-hidden rounded-3xl">
        {/* Rayan reading, looping; the still image shows while it loads or if motion is reduced */}
        <video autoPlay muted loop playsInline poster="/rayan/enquete.webp" className="block w-full" aria-label="Rayan lit votre conversation">
          <source src="/rayan/enquete.webm" type="video/webm" />
          <source src="/rayan/enquete.mp4" type="video/mp4" />
        </video>
        {FLOATERS.map((e, i) => (
          <span
            key={i}
            aria-hidden
            className="pointer-events-none absolute bottom-0 text-2xl"
            style={{ left: `${6 + i * 9.3}%`, animation: `floatup ${5 + (i % 4)}s ease-in ${i * 0.7}s infinite` }}
          >
            {e}
          </span>
        ))}
      </div>

      <h1 className="mt-8 text-center font-serif text-[2.2rem] leading-tight">Rayan est sur l&apos;affaire.</h1>
      <p key={step} className="rise mt-3 min-h-[3.5rem] text-center text-lg text-muted">
        {step}
      </p>

      <div className="mx-auto mt-4 h-2 max-w-sm overflow-hidden rounded-full bg-soft">
        <div className="h-full rounded-full bg-ink transition-[width] duration-500" style={{ width: `${progress * 100}%` }} />
      </div>
      {!followUp && (
        <p className="mt-3 text-center text-sm text-muted tabular-nums">{fmt(totalMessages)} messages à lire, sans en sauter un seul</p>
      )}

      <div className="mt-10 rounded-2xl bg-soft p-4 text-center text-muted">
        Tu peux fermer cette page : on t&apos;envoie le rapport par e-mail dès qu&apos;il est prêt.
        <br />
        <span className="text-sm">Pense à vérifier tes spams 📬</span>
      </div>

      <style>{`
        @keyframes floatup { 0% { transform: translateY(20px) scale(.6); opacity: 0 } 15% { opacity: 1 } 100% { transform: translateY(-260px) scale(1.1); opacity: 0 } }
        @media (prefers-reduced-motion: reduce) { img, span[aria-hidden] { animation: none !important } }
      `}</style>
    </div>
  );
}
