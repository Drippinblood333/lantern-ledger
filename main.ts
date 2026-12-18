// Lantern Ledger — entry program (Node 22, standard library only).
//
// The game itself is the static site under game/ (open game/index.html in a
// desktop browser, or run `node serve.ts` and visit http://localhost:8080).
// This program hands the entry in: it copies game/ and screenshots/ beside
// this file into the output directory and writes dossier.json there with the
// vendored make.fun library, so the judge reads exactly what players play.
//
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, DossierError, GAME_PATH_MAX_BYTES, INDEX_HTML_MAX_BYTES, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps: four screenshots of at most 256 KiB each, a bounded
// game tree, and a dossier text budget the source outline must fit inside.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyTree(name: string): void {
  const from = join(here, name);
  if (!existsSync(from)) throw new Error(`missing ${name}/ beside main.ts`);
  cpSync(from, join(out, name), { recursive: true });
}

function describeTree(name: string): string {
  const root = join(here, name);
  if (!existsSync(root)) return `${name}/: missing`;
  let files = 0;
  let bytes = 0;
  const walk = (dir: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (entry.isFile()) { files += 1; bytes += statSync(path).size; }
    }
  };
  walk(root);
  return `${name}/: ${files} file(s), ${bytes.toLocaleString('en-US')} bytes`;
}

mkdirSync(out, { recursive: true });
copyTree('game');
copyTree('screenshots');
console.log(`Lantern Ledger: ${describeTree('game')}; ${describeTree('screenshots')}`);
console.log(`caps: index.html <= ${INDEX_HTML_MAX_BYTES} bytes, game paths <= ${GAME_PATH_MAX_BYTES} bytes, `
  + `screenshots <= ${Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES)} `
  + `of <= ${Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES)} bytes`);

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  console.log(`dossier.json written (${Buffer.byteLength(dossier).toLocaleString('en-US')} bytes)`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  console.error('check screenshots/ (3-4 PNG/JPEG, each under 256 KiB) and game/index.html first');
  process.exitCode = 1;
}
