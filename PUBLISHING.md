# Publishing

**GitHub** (https://gordonkwanwork-spec.github.io/sgmts-drive/, public repository `gordonkwanwork-spec/sgmts-drive`, branch `main`)

1. Copy this folder somewhere else. Leave out `dist`, `assets/character-references/2026-11-17-pedestrians-and-pets`, `assets/character-source/tripo-presets-2026-11-18` and `public/lots/tpb`: they are private.
2. In the copy, run `node scripts/build-game.mjs`, then copy `dist/baked` to `public/baked`. Those start-up results only work with exactly these sources. Without them the game still runs but starts slowly.
3. Commit on top of `main` and push. The site builds itself. To keep the version that is online now, tag it first and add the pair to `SAVED_VERSIONS` in `.github/workflows/pages.yml`.

**Vercel** (https://sgmts-drive.vercel.app, project `sgmts-drive`)

Holds the page, code and small files. Models over 150 kB and longer sounds are left out and are fetched from the GitHub site (`scripts/vercel-game.json`, used there as `vercel.json`). So publish GitHub first, then deploy with `vercel deploy --prod`.
