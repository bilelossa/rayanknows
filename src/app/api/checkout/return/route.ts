import { redirect } from "next/navigation";
import { confirmCheckout } from "@/lib/payments";

// Stripe sends the buyer back here; the generation starts (in after()) and we show the page
export const maxDuration = 800;

export async function GET(request: Request) {
  const sessionId = new URL(request.url).searchParams.get("session_id");
  const chatId = sessionId ? await confirmCheckout(sessionId).catch(() => null) : null;
  redirect(chatId ? `/c/${chatId}` : "/compte");
}
