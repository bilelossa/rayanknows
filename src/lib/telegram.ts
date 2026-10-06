import "server-only";

// Messages to the founder's Telegram (the evening recap). Env: TELEGRAM_BOT_TOKEN (from @BotFather),
// TELEGRAM_CHAT_ID (the founder's chat with the bot, see scripts/telegram-chat-id.mts).

export async function sendTelegram(html: string) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chat = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chat) return { ok: false, error: "TELEGRAM_BOT_TOKEN ou TELEGRAM_CHAT_ID manquant" };
  const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ chat_id: chat, text: html, parse_mode: "HTML", disable_web_page_preview: true }),
  }).catch((e: unknown) => e);
  if (!(res instanceof Response) || !res.ok) {
    const error = res instanceof Response ? await res.text() : String(res);
    console.error("telegram", error.slice(0, 300));
    return { ok: false, error };
  }
  return { ok: true, error: null };
}
