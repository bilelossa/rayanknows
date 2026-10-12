import "server-only";

/**
 * Tells Trybe about a paid order. Trybe credits it to a creator only if this visitor came through one of
 * their links; it ignores the same orderId twice. Never throws: a failure is logged, the sale stands.
 */
export async function sendTrybeOrder(order: { orderId: string; vid: string; value: number; currency: string; at: Date }) {
  const apiKey = process.env.TRYBE_API_KEY;
  if (!apiKey) return;
  try {
    const res = await fetch("https://jointrybe.com/attribution/v1/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        apiKey,
        orderId: order.orderId,
        vid: order.vid,
        value: order.value,
        currency: order.currency.toUpperCase(),
        orderTime: order.at.toISOString(),
      }),
    });
    if (!res.ok) console.error("trybe order", order.orderId, res.status, (await res.text()).slice(0, 300));
  } catch (error) {
    console.error("trybe order", order.orderId, error);
  }
}
