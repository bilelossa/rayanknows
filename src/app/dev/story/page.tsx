import { readFile } from "node:fs/promises";
import { notFound } from "next/navigation";
import { loadExport } from "@/lib/chat/load";
import { computeStats } from "@/lib/chat/stats";
import { StoryPreview } from "./preview";

// Dev only: the story slides on a fake chat (the ad's Sarah & Yanis), no upload, no AI call
export default async function DevStory() {
  if (process.env.NODE_ENV === "production") notFound();
  const chat = await loadExport(new Uint8Array(await readFile("evals/cases/10-pub-sarah/_chat.txt")));
  return <StoryPreview chat={chat} stats={computeStats(chat)} me="Sarah" />;
}
