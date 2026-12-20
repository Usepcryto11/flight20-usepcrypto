// Sayap Pagi: Air untuk Lembah — hand-in program for the make.fun flight-game bounty.
// Copies this repository's game/ and screenshots/ into the output directory (the grader's
// /output, or MAKEFUN_OUTPUT_DIR locally) and writes dossier.json there with the vendored
// make.fun library. Node 22 standard library only; deterministic: the same repository
// always produces the same output bytes.
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoDir = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps: 160 KiB of dossier text, at most 4 screenshots of 256 KiB,
// at most 993 entries / 48 MiB under game/, paths at most 1000 bytes.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function clearInside(dir: string): void {
  // Empty the output directory without deleting the directory itself:
  // the grader owns /output, so only its contents are ours to replace.
  mkdirSync(dir, { recursive: true });
  for (const entry of readdirSync(dir)) {
    rmSync(join(dir, entry), { recursive: true, force: true });
  }
}

function copyEntryTree(): void {
  clearInside(outputDir);
  cpSync(join(repoDir, 'game'), join(outputDir, 'game'), { recursive: true });
  mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
  if (existsSync(join(repoDir, 'screenshots'))) {
    cpSync(join(repoDir, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });
  }
}

function writeDossierOrRefuse(): void {
  try {
    writeFileSync(join(outputDir, 'dossier.json'), buildDossier(outputDir, caps));
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    console.error('main.ts: no dossier.json written: buildDossier refuses this entry.');
    console.error(`  ${err.message}`);
    console.error('  Check screenshots/ (3-4 images, each at most 256 KiB) and game/ size caps, then run again.');
    process.exitCode = 1;
  }
}

copyEntryTree();
writeDossierOrRefuse();
