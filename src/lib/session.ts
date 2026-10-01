import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";

// No accounts: the browser keeps a long-lived random token, like Brandon.
// The email is only used to send the report (and, later, a magic link to log in elsewhere).
const COOKIE = "rk_session";
const ONE_YEAR = 60 * 60 * 24 * 365;

export async function getSession(): Promise<string | null> {
  const value = (await cookies()).get(COOKIE)?.value;
  return value && /^[a-f0-9]{48}$/.test(value) ? value : null;
}

const cookieOptions = () => ({
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  maxAge: ONE_YEAR,
  path: "/",
});

/** Adopts an existing session (magic link opened on a new device). Route handlers only. */
export async function setSession(token: string) {
  (await cookies()).set(COOKIE, token, cookieOptions());
}

/** Returns the current session, creating it if needed. Only callable from route handlers / server actions. */
export async function ensureSession(): Promise<string> {
  const existing = await getSession();
  if (existing) return existing;
  const token = randomBytes(24).toString("hex");
  (await cookies()).set(COOKIE, token, cookieOptions());
  return token;
}
