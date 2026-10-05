import { notFound } from "next/navigation";
import { CreatorsBoard } from "@/app/admin/creators/board";
import type { CreatorApplication } from "@/lib/store";

// Dev only: /admin/creators with made-up applications, nothing is read or saved

const base = { updatedAt: "", whatsapp: "+15551234567", ipCountry: null, notes: null, score: null, status: "new" as const, lang: "en" };
const sample = (now: number): CreatorApplication[] => [
  { ...base, id: "1", createdAt: new Date(now - 40 * 60_000).toISOString(), firstName: "Maya", email: "maya@example.com", country: "United Kingdom", ipCountry: "GB", languages: ["en"], tiktok: "maya.talks", instagram: null, videoUrl: "https://www.tiktok.com/@maya.talks/video/1", followers: "1k-10k", pitch: "I post storytimes about my situationships every week and my followers always ask me to read my texts out loud. I'd film the duo version with my best friend, she's chaos." },
  { ...base, id: "2", createdAt: new Date(now - 26 * 3600_000).toISOString(), firstName: "Lucía", email: "lucia@example.com", country: "Mexico", ipCountry: "MX", languages: ["es", "en"], tiktok: null, instagram: "lucia.dice", videoUrl: "https://www.instagram.com/p/xyz/", followers: "new", pitch: "No tengo seguidores todavía pero hago videos para marcas en Fiverr desde hace un año. Me encanta el drama de los chats.", lang: "es", status: "shortlist", score: 8 },
  { ...base, id: "3", createdAt: new Date(now - 3 * 86_400_000).toISOString(), firstName: "Inès", email: "ines@example.com", country: "France", ipCountry: "DE", languages: ["fr", "en"], tiktok: "ines.rlt", instagram: "ines.rlt", videoUrl: "https://youtu.be/abc", followers: "10k-50k", pitch: "Je fais du contenu couple avec mon copain depuis 2 ans. On a déjà testé ce genre d'appli en live, ça avait fait 200k vues.", lang: "fr", status: "trial", score: 9, notes: "WhatsApp +33… · PayPal ines@… · dispo semaine du 13/10" },
];

const clock = () => Date.now();

export default function DevCreators() {
  if (process.env.NODE_ENV === "production") notFound();
  async function update() {
    "use server";
  }
  const now = clock();
  return <CreatorsBoard applications={sample(now)} error={null} update={update} now={now} />;
}
