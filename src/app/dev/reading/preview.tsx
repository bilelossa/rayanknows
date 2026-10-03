"use client";

import { Reading } from "@/app/[lang]/start/story";
import { colorFor } from "@/app/components/motion";
import type { ChatStats } from "@/lib/chat/stats";
import type { ParsedChat } from "@/lib/chat/types";

export function ReadingPreview({ chat, stats, me }: { chat: ParsedChat; stats: ChatStats; me: string }) {
  const order = stats.participants.map((p) => p.alias);
  return <Reading draft={{ chat, stats, me }} colors={(a) => colorFor(a, order)} />;
}
