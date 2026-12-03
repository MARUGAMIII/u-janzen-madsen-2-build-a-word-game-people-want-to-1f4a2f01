// Word Peel — the program that hands this entry in.
//
// The game itself lives in game/ as plain static files: game/index.html and the ES
// modules it loads, no library, nothing fetched over the network. screenshots/ holds
// three JPEGs of the game being played, the first by name the cover. This file only
// does the hand-in: it copies both folders into the output directory and asks the
// vendored make.fun library to write dossier.json there, the summary the judge
// reads. It runs on Node 22 with nothing but the standard library.
//
// Try it outside the grader with:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Inside the grader the output directory is /output instead.

import {
  closeSync,
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  openSync,
  readdirSync,
  readSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  buildDossier,
  type DossierCaps,
} from './vendor/makefun-game.ts';

// Where this file sits, and where the hand-in goes: /output in the grader, or
// whatever MAKEFUN_OUTPUT_DIR names when run by hand.
const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own limits (its gate.json): only text_max_bytes changes the bytes
// buildDossier writes; the rest stop an entry the scorer would refuse anyway —
// too many screenshots or one too big, too many files or bytes under game/, or a
// path under game/ too long. game/ also shares /output's own 1,000-entry cap with
// screenshots/ and dossier.json, so these leave it room.
const ENTRY_LIMITS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

copyIntoPlace();
handInDossier();

// Copies game/ and screenshots/ from beside this file into the output directory.
function copyIntoPlace(): void {
  mkdirSync(outputDir, { recursive: true });
  cpSync(join(repoRoot, 'game'), join(outputDir, 'game'), { recursive: true });
  mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
  if (existsSync(join(repoRoot, 'screenshots'))) {
    cpSync(join(repoRoot, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });
  }
}

// Builds dossier.json in the output directory. When buildDossier refuses the
// entry, every reason it would give is printed to stderr and the run fails;
// any other error is thrown as-is.
function handInDossier(): void {
  try {
    writeFileSync(join(outputDir, 'dossier.json'), buildDossier(outputDir, ENTRY_LIMITS));
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    console.error(describeRefusal(outputDir, ENTRY_LIMITS, err));
    process.exitCode = 1;
  }
}

// ---- when buildDossier refuses: the same checks, run to the end ----

/** A number with thousands separators, for the refusal report. */
function grouped(value: number): string {
  return value.toLocaleString('en-US');
}

/** True when `path` exists and is a directory; false when it is missing or unreadable. */
function isFolder(path: string): boolean {
  try {
    return lstatSync(path).isDirectory();
  } catch {
    return false;
  }
}

/**
 * The entries of a directory, or an empty list when it cannot be read — with a
 * refusal line recorded for the unreadable one.
 */
function readEntries(path: string, label: string, problems: string[]) {
  try {
    return readdirSync(path, { withFileTypes: true });
  } catch {
    problems.push(`dossier: ${label} cannot be read`);
    return [];
  }
}

/**
 * Every refusal buildDossier would make of the game/ tree under `caps`, one line
 * each: over-long paths first, then the entry and byte caps, then index.html.
 * Only directory listings and file sizes are read.
 */
function scanGameTree(base: string, caps: DossierCaps): string[] {
  const problems: string[] = [];
  const gameDir = join(base, 'game');
  const mostFiles = caps.game_max_files ?? Infinity;
  const mostBytes = caps.game_max_bytes ?? Infinity;
  const longestPath = caps.game_path_max_bytes ?? GAME_PATH_MAX_BYTES;

  if (!isFolder(gameDir)) {
    problems.push('dossier: game/ is missing or not a directory (it is a directory of static files, its index.html at its root)');
    return problems;
  }

  const plainFiles: { path: string; bytes: number }[] = [];
  const folders: string[] = [];
  const overlong: string[] = [];
  const perTop: Map<string, number> = new Map();
  let entries = 0;

  // A depth-first walk, the way buildDossier walks the tree: every file, folder
  // and link counts as an entry, and the files' sizes add up.
  const walk = (rel: string): void => {
    const shown = rel === '' ? 'game/' : `game/${rel}/`;
    for (const entry of readEntries(rel === '' ? gameDir : join(gameDir, rel), shown, problems)) {
      const path = rel === '' ? entry.name : `${rel}/${entry.name}`;
      const pathBytes = Buffer.byteLength(path);
      if (pathBytes > longestPath) {
        overlong.push(`dossier cap: game/${path} is a path of ${grouped(pathBytes)} bytes (max ${grouped(longestPath)})`);
      }
      entries += 1;
      const stats = lstatSync(join(gameDir, path));
      if (stats.isDirectory()) {
        folders.push(path);
        walk(path);
      } else if (stats.isFile()) {
        plainFiles.push({ path, bytes: stats.size });
      } else {
        problems.push(`dossier: game/${path} is a symbolic link or special file (game/ holds plain files and directories only)`);
      }
      if (rel !== '') {
        const top = path.split('/')[0]!;
        perTop.set(top, (perTop.get(top) ?? 0) + 1);
      }
    }
  };
  walk('');

  problems.push(...overlong.slice(0, 5));
  if (overlong.length > 5) {
    problems.push(`dossier cap: ... and ${grouped(overlong.length - 5)} more paths under game/ over ${grouped(longestPath)} bytes`);
  }
  if (entries > mostFiles) {
    const busiest = [...perTop.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([top, count]) => `game/${top}/ (${grouped(count)})`);
    problems.push(
      `dossier cap: game/ has ${grouped(entries)} files and directories (max ${grouped(mostFiles)})` +
        (busiest.length > 0 ? `; the most in ${busiest.join(', ')}` : ''),
    );
  }
  const totalBytes = plainFiles.reduce((sum, file) => sum + file.bytes, 0);
  if (totalBytes > mostBytes) {
    const biggest = [...plainFiles]
      .sort((a, b) => b.bytes - a.bytes)
      .slice(0, 3)
      .map((file) => `game/${file.path} (${grouped(file.bytes)} bytes)`);
    problems.push(`dossier cap: game/'s files come to ${grouped(totalBytes)} bytes (max ${grouped(mostBytes)}); the largest: ${biggest.join(', ')}`);
  }
  const index = plainFiles.find((file) => file.path === 'index.html');
  if (folders.includes('index.html')) {
    problems.push('dossier: game/index.html is a directory, not the page');
  } else if (index === undefined) {
    problems.push("dossier: game/index.html is missing (the page a browser opens, at game/'s root)");
  } else if (index.bytes > INDEX_HTML_MAX_BYTES) {
    problems.push(`dossier cap: game/index.html is ${grouped(index.bytes)} bytes (max ${grouped(INDEX_HTML_MAX_BYTES)})`);
  }
  return problems;
}

/**
 * Every refusal buildDossier would make of screenshots/ under `caps`: the count,
 * the names, the size and the file type of each image. Reads only the directory
 * listing and each file's first 8 bytes.
 */
function scanScreenshots(base: string, caps: DossierCaps): string[] {
  const problems: string[] = [];
  const shotsDir = join(base, 'screenshots');
  const mostShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const mostShotBytes = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);

  if (!isFolder(shotsDir)) {
    problems.push('dossier: screenshots/ is missing or not a directory (it holds your PNG or JPEG screenshots, the first by name the cover)');
    return problems;
  }

  const names = readEntries(shotsDir, 'screenshots/', problems)
    .filter((entry) => entry.isFile() && !entry.name.startsWith('.'))
    .map((entry) => entry.name)
    .sort();
  if (names.length === 0) {
    problems.push('dossier: screenshots/ holds no image (the first by name is the cover)');
  }
  if (names.length > mostShots) {
    problems.push(`dossier cap: screenshots/ has ${grouped(names.length)} files (max ${grouped(mostShots)}): ${names.join(', ')}`);
  }

  const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  for (const name of names) {
    const path = join(shotsDir, name);
    if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
      problems.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
    }
    const shotBytes = lstatSync(path).size;
    if (shotBytes > mostShotBytes) {
      problems.push(`dossier cap: screenshots/${name} is ${grouped(shotBytes)} bytes (max ${grouped(mostShotBytes)})`);
    }
    const head = Buffer.alloc(8);
    const fd = openSync(path, 'r');
    try {
      readSync(fd, head, 0, 8, 0);
    } finally {
      closeSync(fd);
    }
    const isPng = head.equals(pngMagic);
    const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
    if (!isPng && !isJpeg) {
      problems.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG (screenshots/ holds only the images: keep a file such as shots.json beside it)`);
    }
  }
  return problems;
}

/** Every refusal buildDossier would make of the output directory, game/ then screenshots/. */
function findProblems(base: string, caps: DossierCaps): string[] {
  return [...scanGameTree(base, caps), ...scanScreenshots(base, caps)];
}

/**
 * What main.ts prints on stderr when buildDossier refuses: every refusal found,
 * then buildDossier's own words. A file that vanished mid-scan still leaves the
 * library's own message below.
 */
function describeRefusal(base: string, caps: DossierCaps, err: Error): string {
  let problems: string[] = [];
  try {
    problems = findProblems(base, caps);
  } catch {
    // Fall through: buildDossier's own words below still name what it refused.
  }
  if (problems.length === 0) return `main.ts: no dossier.json written: ${err.message}`;
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${problems.length === 1 ? '1 reason' : `${problems.length} reasons`}):`,
    ...problems.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join('\n');
}
