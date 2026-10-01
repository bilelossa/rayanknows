import { confirmCheckout, payments } from "@/lib/payments";

// Backup path in case the buyer closes the tab before returning from Stripe.
// Configure in Stripe → Developers → Webhooks: checkout.session.completed → /api/stripe/webhook
export const maxDuration = 800;

export async function POST(request: Request) {
  const client = payments();
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!client || !secret) return new Response("not configured", { status: 501 });
  let event;
  try {
    event = client.webhooks.constructEvent(await request.text(), request.headers.get("stripe-signature") ?? "", secret);
  } catch {
    return new Response("bad signature", { status: 400 });
  }
  if (event.type === "checkout.session.completed") await confirmCheckout(event.data.object.id);
  return new Response("ok");
}
