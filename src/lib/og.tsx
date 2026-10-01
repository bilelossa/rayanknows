import { readFile } from "node:fs/promises";
import path from "node:path";

// Shared bits for the social preview images (opengraph-image.tsx files)
const asset = (...p: string[]) => path.join(process.cwd(), "src", ...p);

export async function ogFonts() {
  const [garamond, inter] = await Promise.all([
    readFile(asset("fonts", "eb-garamond-400-normal.ttf")),
    readFile(asset("fonts", "inter-600-normal.ttf")),
  ]);
  return [
    { name: "Garamond", data: garamond, style: "normal" as const, weight: 400 as const },
    { name: "Inter", data: inter, style: "normal" as const, weight: 600 as const },
  ];
}

export async function dataUri(file: string) {
  return `data:image/png;base64,${(await readFile(asset("assets", file))).toString("base64")}`;
}
