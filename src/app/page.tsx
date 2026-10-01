import Image from "next/image";
import Link from "next/link";
import { getSession } from "@/lib/session";
import { RayanAvatar } from "./components/rayan";

const KINDS = ["💔 Mon ex", "🌀 Situationship", "💌 Mon couple", "🤝 Meilleure amie", "🐐 Groupe des potes", "🏠 Groupe famille", "👀 Mon crush", "👫 Frères et sœurs"];

export default async function Home() {
  const returning = !!(await getSession());
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-xl flex-col px-5 pb-10 pt-10">
      <div className="flex items-center gap-3">
        <RayanAvatar size={40} />
        <span className="flex-1 font-serif text-2xl">Rayan</span>
        {returning && (
          <Link href="/compte" className="rounded-full border border-line px-4 py-2 text-sm">
            Ouvrir ton compte →
          </Link>
        )}
      </div>

      <Image src="/rayan/accueil.webp" alt="" width={1200} height={900} priority className="mx-auto mt-6 w-full max-w-sm" />
      <h1 className="mt-4 font-serif text-[3.2rem] leading-[1.02] sm:text-6xl">
        Rayan a lu votre conv.
        <br />
        Il sait.
      </h1>
      <p className="mt-5 text-xl leading-relaxed text-muted">
        Envoie ton export WhatsApp. Rayan lit chaque message et te dit ce qu&apos;il pense vraiment de vous : drôle, juste, et
        parfois beaucoup trop vrai.
      </p>

      <Link href="/start" className="mt-9 rounded-2xl bg-ink px-6 py-4 text-center text-lg font-medium text-white">
        Essayer maintenant →
      </Link>
      <p className="mt-3 text-center text-sm text-muted">Aperçu gratuit · lu en privé · rien n&apos;est envoyé aux autres</p>

      <div className="mt-12 flex flex-wrap gap-2">
        {KINDS.map((k) => (
          <span key={k} className="rounded-full border border-line px-4 py-2 text-muted">
            {k}
          </span>
        ))}
      </div>
    </main>
  );
}
