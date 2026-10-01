# Banc de test

Pour chaque conversation de test, crée un dossier `evals/cases/<nom>/` avec :

- `chat.txt` ou `chat.zip` : l'export WhatsApp (sans médias)
- `case.json` : `{"kind": "couple", "lang": "fr", "me": "Bilel", "note": "facultatif"}`
  (`kind` : couple, group, friend, family, work, other ; `me` : ton prénom tel qu'il apparaît dans la conv)
- `reference.md` : le rapport Brandon de la même conversation, copié-collé (facultatif mais c'est la référence)

Ces dossiers ne sont jamais versionnés (gitignore).

```bash
npm run eval -- run --variants opus-high,sonnet-medium   # génère les rapports, mesure vitesse et coût
npm run eval -- judge --variants opus-high,sonnet-medium # compare chaque rapport à Brandon (juge IA)
npm run eval -- review                                   # page de comparaison à l'aveugle : evals/review.html
npm run eval                                             # tableau récapitulatif
```

Les moteurs testés sont dans `variants.json`.
