# Rayan Knows — direction artistique des vidéos

Référence validée par le fondateur : `brand/rayan-pub-fr.mp4` et `brand/rayan-pub-en.mp4` (pub 20 s, oct. 2026).
Tout le code est dans ce dossier (`video/`), monté avec Remotion. Rendu : `npm run render:fr` / `npm run render:en`.

## Format
- Vertical 1080×1920, 30 i/s, 20 s (600 images). Une version par langue, mêmes timings (textes dans `src/copy.ts`).
- Réseaux visés : Snapchat, TikTok, Reels, stories d'influenceurs.

## Musique et rythme
- Morceau original synthétisé en code (`music/make_music.py`), libre de droits : 120 BPM, la mineur, Am–F–C–G.
- 1 temps = 15 images. Repères : drop 1 à 4 s (image 120), drop 2 à 12 s (360), coup final à 18 s (540).
- Chaque entrée d'élément tombe sur un temps ; chaque drop = flash blanc (orange pour la fin) + secousse caméra.
- Intro : un « ding » de notification par message ; montée (riser) de 2 à 4 s et de 10,5 à 12 s.

## Structure (à réutiliser)
1. Accroche 0–2 s : vrais messages WhatsApp qui pop un par temps.
2. Question 2–4 s : typo cinétique mot par mot, mot fort en orange géant, fond qui passe au noir.
3. Drop 1 : Rayan détouré sur fond orange qui pulse, bulles emoji en orbite, éléments qui sortent de son téléphone.
4. Démonstration produit : composants du site reconstruits (fichier export, compteur, cartes de stats).
5. Drop 2 : le rapport (feuille 3D, titre tapé, bulle citée, surlignage, défilement jusqu'au verdict), Rayan qui pointe.
6. Fin : fond encre + halo orange, logo lettre par lettre, Rayan clin d'œil, bouton « Aperçu gratuit → ».

## Charte
- Couleurs : encre #111111, crème #faf7f2, orange #ff5a1f, bulles WhatsApp #ffffff / #d9fdd3, fond chat #efeae2,
  cartes de stats violet #dccbff, pêche #ffd3b5, menthe #bff0de, beurre #fde8a8 (textes foncés assortis).
- Typo : EB Garamond (titres, rapport, voix « éditoriale »), Inter 800–900 (chiffres, typo cinétique, UI).
- Grain de pellicule léger + vignettage sur tout le film.
- Ne jamais coller de capture d'écran brute : reconstruire chaque élément du site en composant pour l'animer.

## Mouvement
- Ressorts (springs) avec léger dépassement pour les entrées ; jamais d'animation linéaire.
- Transitions : glissé rapide avec flou de mouvement, zoom à travers une page blanche, flash sur les drops.
- Tout ce qui est « vivant » respire : pulsation sur la grosse caisse, flottement des bulles, grille de points qui défile.

## Rayan animé
- Généré avec Higgsfield : image de départ (gpt_image_2_5, fond vert #00B140, à partir de `public/rayan/avatar.webp` et
  `accueil.webp`), puis animation kling3_0 mode std 5 s, 9:16, caméra fixe, sans son.
- Détourage : `chromakey=0x0FB043:0.13:0.06,despill=type=green:mix=0.6:expand=0.1` → WebM VP9 avec transparence
  (`public/rayan/*.webm`). Clips existants : surprise (téléphone), laugh, point (pointe en haut à droite), wink.
- Le placer pour qu'il interagisse : éléments qui sortent de son téléphone, doigt qui pointe le contenu, jamais devant un texte clé.

## Déclinaison « Nouveauté Instagram » (oct. 2026)
`brand/rayan-pub-instagram-{fr,en}.mp4`, compositions `AdIGFR` / `AdIGEN` (`src/ig/`), musique `VARIANT=ig python3 music/make_music.py`
(fa# mineur, F#m–D–A–E, nouvelle mélodie, mêmes repères 4 / 12 / 18 s).
- Accroche : vrai écran de DM Instagram (avatar avec anneau de story, bulles dégradé violet→bleu, « Vu »).
- Drop 1 : fond dégradé Instagram, pastille « NOUVEAU », Rayan tourne son téléphone vers nous (`rayan/show.webm`)
  et le logo Instagram + les DM sortent de son écran.
- Les 3 étapes en cartes (interrupteurs Messages / JSON, zip qui tombe, liste avec « Didi ? »), Rayan qui rit.
- Rapport aux stats propres à Instagram (vocaux, réponses en story, reels), surlignage rose.
- Fin : WhatsApp + Instagram sous le logo, « .com » en dégradé Instagram.

## Version 25 s « WhatsApp + nouveauté Instagram » (oct. 2026, préférée par le fondateur)
`brand/rayan-pub-whatsapp-instagram-{fr,en}.mp4`, compositions `AdMixFR` / `AdMixEN` (`src/ig2/`), musique `VARIANT=ig2`.
- Retours du fondateur : la fausse conversation doit sonner vraie (dispute de couple ou d'amis, pas du flirt creux), et
  WhatsApp doit rester visible : Instagram est présenté comme une nouveauté, pas comme le seul usage.
- Accroche : la dispute commence sur WhatsApp, glissé d'app, et continue le lendemain en DM Instagram (étiquette d'app sur chaque écran).
- Drop 1 en deux temps : fond orange + bulles WhatsApp, puis à 6 s (impact dédié dans la musique) un balayage circulaire
  dégradé Instagram depuis le téléphone de Rayan, pastille NOUVEAU, logo Instagram qui sort de l'écran.
- Fin de 5 s : logos WhatsApp + Instagram, pastille « Nouveau : tes DM Instagram », CTA qui pulse sur les deux derniers « ding ».
- Repère final à 20 s (`src/ig2/timing.ts`), à ne pas confondre avec FINAL = 18 s des pubs de 20 s.
