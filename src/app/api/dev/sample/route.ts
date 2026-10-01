import { readFile } from "node:fs/promises";
import path from "node:path";

// Dev only: serves a synthetic export so the upload flow can be tested in a browser
export async function GET() {
  if (process.env.NODE_ENV === "production") return new Response("Not found", { status: 404 });
  return new Response(await readFile(path.join(process.cwd(), ".data", "dev-sample.txt")), {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
