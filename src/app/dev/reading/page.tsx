import { readFile } from "node:fs/promises";
import { notFound } from "next/navigation";
import { loadExport } from "@/lib/chat/load";
import { computeStats } from "@/lib/chat/stats";
import { ReadingPreview } from "./preview";

// Dev only: the "Rayan reads" loader on a fake chat (the ad's Sarah & Yanis), no upload, no AI call
export default async function DevReading() {
  if (process.env.NODE_ENV === "production") notFound();
  const chat = await loadExport(new Uint8Array(await readFile("evals/cases/10-pub-sarah/_chat.txt")));
  return <ReadingPreview chat={chat} stats={computeStats(chat)} me="Sarah" />;
}
