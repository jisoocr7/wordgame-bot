// Ember Words — entry hand-in.
//
// Copies game/ and screenshots/ from this repository to /output (or to
// MAKEFUN_OUTPUT_DIR outside the grader) and writes /output/dossier.json
// with buildDossier from vendor/makefun-game.ts. Node 22 standard library
// only; no install, no network, no build step.

import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = resolve(dirname(new URL(import.meta.url).pathname));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const gameOut = join(outDir, 'game');
const shotsOut = join(outDir, 'screenshots');
mkdirSync(gameOut, { recursive: true });
mkdirSync(shotsOut, { recursive: true });

// cpSync into an existing directory copies the source's contents into it.
cpSync(join(repoRoot, 'game'), gameOut, { recursive: true });
cpSync(join(repoRoot, 'screenshots'), shotsOut, { recursive: true });

const dossier = buildDossier(outDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
});
writeFileSync(join(outDir, 'dossier.json'), dossier);
console.log(`wrote ${join(outDir, 'dossier.json')} (${dossier.length} bytes)`);
