// Ridge Runner — Volcano Circuit: hand-in program (Node 22, standard library only).
// It copies this repository's game/ and screenshots/ into the grader's output
// directory and writes dossier.json there with the vendored make.fun library.
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const gameDir = join(repoRoot, 'game');
const shotsDir = join(repoRoot, 'screenshots');

// Validate the hand-in before copying: the gate refuses an entry whose
// index.html is missing or whose screenshots fall outside 3..4 images.
if (!existsSync(join(gameDir, 'index.html'))) {
  throw new Error('game/index.html is missing — cannot hand in an unplayable game');
}
const shotCount = existsSync(shotsDir)
  ? readdirSync(shotsDir).filter((n) => !n.startsWith('.')).length
  : 0;
if (shotCount < 3 || shotCount > 4) {
  throw new Error(`expected 3 or 4 screenshots, found ${shotCount}`);
}
const gameBytes = readdirSync(gameDir, { recursive: true })
  .map((p) => statSync(join(gameDir, p.toString())))
  .filter((s) => s.isFile())
  .reduce((sum, s) => sum + s.size, 0);
if (gameBytes > 50331648) throw new Error('game/ is over the 48 MiB cap');

mkdirSync(outDir, { recursive: true });
cpSync(gameDir, join(outDir, 'game'), { recursive: true });
mkdirSync(join(outDir, 'screenshots'), { recursive: true });
if (existsSync(shotsDir)) {
  cpSync(shotsDir, join(outDir, 'screenshots'), { recursive: true });
}

writeFileSync(
  join(outDir, 'dossier.json'),
  buildDossier(outDir, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  }),
);
