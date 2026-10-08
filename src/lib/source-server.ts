import "server-only";
import { cookies } from "next/headers";
import { parseSource, SOURCE_COOKIE } from "./source";

/** This visitor's last tagged click (see lib/source.ts), to record on what they send */
export async function visitorSource() {
  return parseSource((await cookies()).get(SOURCE_COOKIE)?.value);
}
