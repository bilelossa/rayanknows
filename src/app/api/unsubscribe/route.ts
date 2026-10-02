import { messages } from "@/i18n";
import { checkUnsubscribeToken } from "@/lib/email";
import { optOut } from "@/lib/store";

// Unsubscribe from non-essential emails (nudges, announcements, review requests). Reports still go out.
// GET: the link in the email. POST: Gmail/Yahoo's one-click button (List-Unsubscribe-Post).

async function handle(request: Request) {
  const url = new URL(request.url);
  const email = url.searchParams.get("e") ?? "";
  const token = url.searchParams.get("t") ?? "";
  if (!email || !checkUnsubscribeToken(email, token)) return null;
  await optOut(email);
  return url.searchParams.get("l") ?? "en";
}

export async function POST(request: Request) {
  return (await handle(request)) ? new Response("ok") : new Response("invalid", { status: 400 });
}

export async function GET(request: Request) {
  const lang = await handle(request);
  if (!lang) return new Response("Invalid link", { status: 400 });
  const t = messages(lang).unsubscribed;
  return new Response(
    `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Rayan</title></head>
<body style="margin:0;background:#f6f6f6;font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#111">
<div style="max-width:440px;margin:80px auto;padding:32px;background:#fff;border-radius:20px;text-align:center">
<img src="/rayan/avatar.webp" width="64" height="64" alt="" style="border-radius:50%">
<h1 style="font-family:Georgia,serif;font-weight:400;font-size:30px;margin:16px 0 8px">${t.title}</h1>
<p style="font-size:16px;line-height:1.6;color:#555;margin:0">${t.text}</p>
<p style="margin-top:24px"><a href="/" style="color:#111">rayanknows.com</a></p>
</div></body></html>`,
    { headers: { "Content-Type": "text/html; charset=utf-8" } },
  );
}
