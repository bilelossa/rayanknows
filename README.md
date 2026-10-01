# Rayan Knows

Le client exporte une conversation WhatsApp, l'importe sur le site, et Rayan (l'IA) lit tout puis écrit ce qu'il en pense vraiment.

## Démarrer

```bash
npm install
cp .env.example .env.local   # puis colle ta clé ANTHROPIC_API_KEY
npm run dev                  # http://localhost:3000
```

Tester sur une vraie conversation, sans passer par le site :

```bash
npm run try -- ~/Downloads/export.zip --kind couple --lang fr --me Bilel --note "c'est mon ex"
npm run try -- ~/Downloads/export.txt --preview-only   # seulement l'aperçu (~0,05 $)
npm run try -- ~/Downloads/export.txt --stats-only     # 0 appel IA
```

Le script écrit `stats.json`, `preview.md`, `report.md` et `usage.json` (coût réel) dans `out/`.

## Comment ça marche

| Étape | Qui | Quand | Coût visé |
|---|---|---|---|
| Lecture de l'export (.txt / .zip, iOS + Android, toutes langues) | code — `src/lib/chat/parse.ts` | à l'upload | 0 $ |
| Statistiques (parts de messages, qui relance, temps de réponse, emojis…) | code — `src/lib/chat/stats.ts` | à l'upload | 0 $ |
| Aperçu gratuit sur un échantillon de ~25k tokens | Haiku 4.5 | avant paiement | ~0,04 $ |
| Notes de lecture, tranche par tranche (si conversation > 150k tokens) | Haiku 4.5 | après paiement | ~0,1–0,8 $ |
| Rapport complet (notes + stats + extraits bruts) | Opus 5.5 | après paiement | ~0,4–0,6 $ |

Règle d'or : rien de cher ne tourne avant le paiement.

Les modèles se changent sans toucher au code (`RAYAN_WRITER_MODEL`, `RAYAN_READER_MODEL`, `RAYAN_PREVIEW_MODEL`), par exemple pour comparer Opus 5.5 et Sonnet 5.5 à l'aveugle.

**Le personnage, c'est le produit** : tout le ton est dans `src/lib/ai/prompts.ts`. C'est le fichier à itérer en priorité, conversation réelle après conversation réelle.

## Fichiers

- `src/lib/chat/` — parsing, stats, compactage et échantillonnage (testés : `npm test`)
- `src/lib/ai/` — prompts et pipeline Claude
- `src/lib/store.ts` — stockage local dans `.data/` (prototype)
- `src/app/` — site : accueil + upload, page `/c/[id]` (stats, aperçu, rapport en streaming)

## Reste à faire avant la mise en ligne

- Paiement Stripe Checkout + webhook qui passe `paid` à `true` (le rapport est gratuit en dev)
- Supabase à la place de `.data/`, suppression auto des exports bruts
- Génération en tâche de fond (Trigger.dev ou Inngest) au lieu d'une requête longue
- Traduction de l'interface (next-intl), prix par pays
- Questions de suivi après le rapport
