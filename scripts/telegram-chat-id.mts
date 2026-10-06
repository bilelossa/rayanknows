// Finds the chat id of whoever wrote to the bot last (send it any message first). Prints the id only.
//   npx tsx --env-file=.env.local scripts/telegram-chat-id.mts
const res = await fetch(`https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/getUpdates`);
const data = (await res.json()) as { ok: boolean; result?: { message?: { chat: { id: number; first_name?: string } } }[] };
if (!data.ok) throw new Error("Token refusé par Telegram : vérifie TELEGRAM_BOT_TOKEN dans .env.local");
const last = data.result?.map((u) => u.message?.chat).filter(Boolean).pop();
console.log(last ? `TELEGRAM_CHAT_ID=${last.id}` : "Aucun message reçu : écris « salut » à ton bot dans Telegram puis relance.");
