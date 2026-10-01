import "server-only";
import { getSession } from "./session";
import { getRecord } from "./store";

/** The record, only if it belongs to this browser's session */
export async function ownedRecord(id: string) {
  const [record, session] = await Promise.all([getRecord(id), getSession()]);
  return record && session && record.ownerSession === session ? record : null;
}
