import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

// The founder's private dashboard (/admin), behind one password (ADMIN_PASSWORD).
// The cookie holds a hash of the password, so changing the password logs everyone out.

const COOKIE = "rk_admin";

function token() {
  const password = process.env.ADMIN_PASSWORD;
  return password ? createHash("sha256").update(`rk-admin:${password}`).digest("hex") : null;
}

function same(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export async function isAdmin() {
  const expected = token();
  const got = (await cookies()).get(COOKIE)?.value;
  return !!expected && !!got && same(got, expected);
}

/** Returns false on a wrong password */
export async function adminLogin(password: string) {
  const expected = token();
  if (!expected || !same(createHash("sha256").update(`rk-admin:${password}`).digest("hex"), expected)) return false;
  (await cookies()).set(COOKIE, expected, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/admin",
    maxAge: 60 * 60 * 24 * 30,
  });
  return true;
}

export async function adminLogout() {
  (await cookies()).delete({ name: COOKIE, path: "/admin" });
}
