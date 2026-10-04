// Finds the uploader across several conversations: the one person present in all of them.
// Names differ between apps ("Bilel" on WhatsApp, "bilel sayy" on Instagram, "Bilel 🦁"), so they are
// compared on letters only, then on their first word.

const norm = (name: string) =>
  name
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N} ]+/gu, " ")
    .trim()
    .replace(/\s+/g, " ");

const firstWord = (name: string) => norm(name).split(" ")[0] ?? "";

function sameName(a: string, b: string) {
  const [x, y] = [norm(a), norm(b)];
  if (!x || !y) return false;
  if (x === y) return true;
  const [fx, fy] = [firstWord(a), firstWord(b)];
  return fx.length >= 3 && fx === fy;
}

export type MeGuess = {
  /** Alias of the uploader in each conversation, null where nobody matches */
  aliases: (string | null)[];
  /** A clean display name for them (the shortest matching name) */
  name: string | null;
};

/**
 * `chats[i]` maps alias -> display name. `owners[i]` is the known account holder of that chat
 * (Instagram export owner), which wins when present.
 */
export function guessMe(chats: Record<string, string>[], owners: (string | null)[] = []): MeGuess {
  if (!chats.length) return { aliases: [], name: null };
  let best: { aliases: (string | null)[]; hits: number } | null = null;
  const candidates = new Set<string>();
  chats.forEach((c, i) => {
    for (const [alias, display] of Object.entries(c)) {
      candidates.add(display);
      candidates.add(alias);
    }
    if (owners[i]) candidates.add(owners[i]!);
  });
  for (const cand of candidates) {
    const aliases = chats.map((c, i) => {
      const owner = owners[i];
      if (owner) {
        const own = Object.entries(c).find(([a, d]) => sameName(d, owner) || sameName(a, owner));
        if (own && (sameName(own[1], cand) || sameName(own[0], cand))) return own[0];
      }
      return Object.entries(c).find(([a, d]) => sameName(d, cand) || sameName(a, cand))?.[0] ?? null;
    });
    const hits = aliases.filter(Boolean).length;
    if (!best || hits > best.hits) best = { aliases, hits };
  }
  if (!best || best.hits < Math.min(2, chats.length)) return { aliases: chats.map(() => null), name: null };
  const names = best.aliases.map((a, i) => (a ? chats[i][a] : null)).filter((x): x is string => !!x);
  const name = names.sort((a, b) => norm(a).length - norm(b).length)[0] ?? null;
  return { aliases: best.aliases, name: name ? name.replace(/[^\p{L}\p{N}' -]+/gu, "").trim() || name : null };
}
