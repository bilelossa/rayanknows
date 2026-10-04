import "server-only";
import { getSession } from "./session";
import { getPortrait } from "./portrait/store";
import { getRecord } from "./store";

/** The record, only if it belongs to this browser's session */
export async function ownedRecord(id: string) {
  const [record, session] = await Promise.all([getRecord(id), getSession()]);
  return record && session && record.ownerSession === session ? record : null;
}

/** The portrait, only if it belongs to this browser's session */
export async function ownedPortrait(id: string) {
  const [portrait, session] = await Promise.all([getPortrait(id), getSession()]);
  return portrait && session && portrait.ownerSession === session ? portrait : null;
}
