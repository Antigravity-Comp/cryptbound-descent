// Cryptbound Descent — deterministic make.fun program/v1 hand-in entrypoint (Node 22 stdlib only).
// Copies static offline browser files under game/ and genuine rendered captures under screenshots/
// to /output (or MAKEFUN_OUTPUT_DIR locally), then writes byte-exact /output/dossier.json.

import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const GATE_CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: {
    max: 4,
    max_bytes: 262144,
  },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

export function stageSubmissionOutput(sourceDir: string, targetDir: string): Buffer {
  mkdirSync(targetDir, { recursive: true });

  const destGameDir = join(targetDir, 'game');
  const destShotsDir = join(targetDir, 'screenshots');
  rmSync(destGameDir, { recursive: true, force: true });
  rmSync(destShotsDir, { recursive: true, force: true });

  cpSync(join(sourceDir, 'game'), destGameDir, { recursive: true });
  mkdirSync(destShotsDir, { recursive: true });
  const srcShotsDir = join(sourceDir, 'screenshots');
  if (existsSync(srcShotsDir)) {
    cpSync(srcShotsDir, destShotsDir, { recursive: true });
  }

  const dossierBytes = buildDossier(targetDir, GATE_CAPS);
  writeFileSync(join(targetDir, 'dossier.json'), dossierBytes);
  return dossierBytes;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  try {
    stageSubmissionOutput(repoRoot, outputDir);
  } catch (error) {
    if (error instanceof DossierError) {
      console.error(`Cryptbound Descent dossier validation failed (${error.limit ?? 'input'}): ${error.message}`);
      process.exitCode = 1;
    } else {
      throw error;
    }
  }
}
