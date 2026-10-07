import "server-only";
import { cookies } from "next/headers";
import { AB_COOKIE, AB_TEST, parseAb, randomAb, serializeAb, type Ab } from "./ab";
import { getSession } from "./session";
import { sessionAb } from "./store";

/** This visitor's arm: their session's chats first (it follows them across devices), else this browser's draw */
export async function visitorAb(): Promise<Ab | null> {
  const fromSession = parseAb(await sessionAb(await getSession()));
  if (fromSession) return fromSession;
  return AB_TEST ? parseAb((await cookies()).get(AB_COOKIE)?.value) : null;
}

/** The arm a new chat is sent with (route handlers only: keeps the cookie in line with it) */
export async function armForNewChat(): Promise<string | null> {
  if (!AB_TEST) return null;
  const ab = serializeAb((await visitorAb()) ?? randomAb());
  await keepAbCookie(ab);
  return ab;
}

/** Makes this browser show a given arm (a chat opened from an email on another device). Route handlers only */
export async function keepAbCookie(ab: string | null) {
  if (!parseAb(ab)) return;
  (await cookies()).set(AB_COOKIE, ab!, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
}
