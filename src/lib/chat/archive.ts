import { BlobReader, configure, TextWriter, ZipReader } from "@zip.js/zip.js";

// Reads a zip without loading it: only the table of contents (at the end of the file) and the
// entries we ask for are read. An Instagram export can weigh 2 GB of photos for a few MB of text,
// which a phone browser could never hold in memory.

configure({ useWebWorkers: false });

export type Archive = { names: string[]; text: (name: string) => Promise<string> };

export async function isZipBlob(blob: Blob) {
  const head = new Uint8Array(await blob.slice(0, 2).arrayBuffer());
  return head[0] === 0x50 && head[1] === 0x4b;
}

/** An export someone unzipped (Safari on Mac does it by itself): the files of the folder */
export function folderArchive(files: { path: string; file: File }[]): Archive {
  const byName = new Map(files.map((f) => [f.path.replace(/^\/+/, ""), f.file]));
  return {
    names: [...byName.keys()],
    text: async (name) => {
      const file = byName.get(name);
      if (!file) throw new Error(`missing ${name}`);
      return file.text();
    },
  };
}

export async function openZip(blob: Blob): Promise<Archive> {
  const reader = new ZipReader(new BlobReader(blob));
  const files = new Map<string, Awaited<ReturnType<typeof reader.getEntries>>[number]>();
  for (const entry of await reader.getEntries()) if (!entry.directory) files.set(entry.filename, entry);
  return {
    names: [...files.keys()],
    text: async (name) => {
      const entry = files.get(name);
      if (!entry || entry.directory) throw new Error(`missing ${name}`);
      return entry.getData(new TextWriter());
    },
  };
}
