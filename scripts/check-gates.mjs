// CAMBERLINE — scripts/check-gates.mjs
// Local gate checker: game_files, references, screenshots, dossier_matches
// (byte-identical rebuild + image parity), js_parses, dossier_text_cap, and
// CAMBERLINE pixel telemetry from the capture report. Writes a JSON report
// to the lab dir and exits 1 on any failure.

import { readdirSync, readFileSync, statSync, existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { join, resolve, dirname, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');
const labDir = resolve(root, '..', 'camberline-racing-game-lab');
const args = process.argv.slice(2);
const outIndex = args.indexOf('--out');
const outDir = outIndex === -1 ? join(root, 'out') : resolve(args[outIndex + 1]);
const gameDir = join(outDir, 'game');
const shotsDir = join(outDir, 'screenshots');
const dossierPath = join(outDir, 'dossier.json');

const results = { gates: {}, ok: true };
const fail = (gate, detail) => { results.gates[gate] = { pass: false, detail }; results.ok = false; };
const pass = (gate, detail) => { results.gates[gate] = { pass: true, detail }; };

function walk(dir) {
  const out = [];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) out.push(...walk(p));
    else if (e.isFile()) out.push(p);
  }
  return out;
}
const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');

function pngDims(buf) {
  if (buf.length < 24 || buf.readUInt32BE(0) !== 0x89504e47) return null;
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

{
  if (!existsSync(gameDir)) fail('game_files', 'out/game/ missing — run main.ts first');
  else {
    const files = walk(gameDir);
    const total = files.reduce((n, f) => n + statSync(f).size, 0);
    const indexSize = existsSync(join(gameDir, 'index.html')) ? statSync(join(gameDir, 'index.html')).size : -1;
    const detail = { entries: files.length, totalBytes: total, indexHtmlBytes: indexSize };
    if (files.length > 993) fail('game_files', { ...detail, why: 'over 993 entries' });
    else if (total > 48 * 1024 * 1024) fail('game_files', { ...detail, why: 'over 48 MiB' });
    else if (indexSize < 0) fail('game_files', { ...detail, why: 'index.html missing' });
    else if (indexSize > 1024 * 1024) fail('game_files', { ...detail, why: 'index.html over 1 MiB' });
    else pass('game_files', detail);
  }
}

{
  const files = existsSync(gameDir) ? walk(gameDir) : [];
  const problems = [];
  for (const f of files) {
    const rel = f.slice(gameDir.length + 1).split(sep).join('/');
    const text = readFileSync(f, 'utf8');
    if (/https?:\/\//.test(text)) problems.push(`${rel}: contains http(s)://`);
    if (/src\s*=\s*["']\/\//.test(text) || /href\s*=\s*["']\/\//.test(text)) problems.push(`${rel}: protocol-relative src/href`);
    for (const m of text.matchAll(/(?:from\s+|import\s+)["']([^"']+)["']/g)) {
      if (!m[1].startsWith('./') && !m[1].startsWith('../')) problems.push(`${rel}: non-relative import ${m[1]}`);
    }
    for (const m of text.matchAll(/(?:src|href)\s*=\s*["']([^"']+)["']/g)) {
      const v = m[1];
      if (v.startsWith('#') || v.startsWith('data:') || v.startsWith('./') || v.startsWith('../') || /^[A-Za-z0-9._-]+\.[a-z]+$/i.test(v)) continue;
      problems.push(`${rel}: non-relative src/href ${v}`);
    }
    for (const m of text.matchAll(/(?:src|href)\s*=\s*["'](\.[^"']+)["']/g)) {
      const target = resolve(dirname(f), m[1].split(/[?#]/)[0]);
      if (!existsSync(target)) problems.push(`${rel}: dangling ref ${m[1]}`);
    }
  }
  // AST import-path check (Rev 5 — the gap that let Rev 4's blocker
  // through): for every .js/.mjs module under game/, resolve EVERY static
  // import / export-from and every dynamic import('literal') specifier
  // against the importing file and FAIL if the resolved path climbs out
  // of game/ (or names no file inside game/). The kit's sealed
  // references gate fails any import naming no file inside game/, so a
  // local `../` escape is a Valid = 0, unranked entry.
  const jsModules = files.filter((f) => /\.(js|mjs)$/.test(f));
  let importViolations = 0;
  for (const f of jsModules) {
    const rel = f.slice(gameDir.length + 1).split(sep).join('/');
    const text = readFileSync(f, 'utf8');
    const specs = new Set();
    for (const m of text.matchAll(/(?:import\s+[^'";]*?from\s+|import\s+|export\s+[^'";]*?from\s+)["']([^"']+)["']/g)) specs.add(m[1]);
    for (const m of text.matchAll(/import\s*\(\s*["']([^"']+)["']\s*\)/g)) specs.add(m[1]);
    for (const spec of specs) {
      if (spec.startsWith('./') || spec.startsWith('../')) {
        const target = resolve(dirname(f), spec.split(/[?#]/)[0]);
        if (target !== gameDir && !target.startsWith(gameDir + sep)) {
          problems.push(`${rel}: import ${spec} climbs out of game/ -> ${target.slice(gameDir.length + 1)}`);
          importViolations += 1;
        } else if (!existsSync(target)) {
          problems.push(`${rel}: import ${spec} names no file inside game/`);
          importViolations += 1;
        }
      } else if (!spec.startsWith('data:')) {
        problems.push(`${rel}: non-relative import ${spec}`);
        importViolations += 1;
      }
    }
  }
  if (problems.length > 0) fail('references', problems);
  else pass('references', { files: files.length, externalRefs: 0, importPathViolations: 0, jsModules: jsModules.length });
}

{
  const names = existsSync(shotsDir) ? readdirSync(shotsDir).filter((n) => !n.startsWith('.')).sort() : [];
  const detail = { files: [] };
  const problems = [];
  if (names.length < 3 || names.length > 4) problems.push(`expected 3-4 screenshots, found ${names.length}`);
  for (const name of names) {
    const buf = readFileSync(join(shotsDir, name));
    const dims = pngDims(buf);
    const entry = { name, bytes: buf.length, dims };
    detail.files.push(entry);
    if (buf.length > 262144) problems.push(`${name} is ${buf.length} bytes, over 256 KiB`);
    if (!dims) problems.push(`${name}: not a decodable PNG`);
    else {
      if (dims.width !== 1280 || dims.height !== 720) problems.push(`${name}: dims ${dims.width}x${dims.height}, want 1280x720`);
    }
  }
  if (problems.length > 0) fail('screenshots', { ...detail, problems });
  else pass('screenshots', { ...detail, cover: names[0] });
}

{
  if (!existsSync(dossierPath)) fail('dossier_matches', 'out/dossier.json missing — run main.ts first');
  else {
    const tmp = mkdtempSync(join(tmpdir(), 'camberline-dossier-'));
    try {
      execFileSync('node', ['main.ts'], {
        cwd: root,
        env: { ...process.env, MAKEFUN_OUTPUT_DIR: tmp },
        stdio: 'pipe',
      });
      const fresh = readFileSync(join(tmp, 'dossier.json'));
      const current = readFileSync(dossierPath);
      const doc = JSON.parse(current.toString('utf8'));
      const diskShots = readdirSync(shotsDir).filter((n) => !n.startsWith('.')).sort();
      const parity = [];
      if (doc.images.length !== diskShots.length) parity.push(`dossier images ${doc.images.length} != disk ${diskShots.length}`);
      for (const img of doc.images) {
        const disk = existsSync(join(shotsDir, img.name)) ? readFileSync(join(shotsDir, img.name)) : null;
        if (!disk) parity.push(`dossier image ${img.name} missing on disk`);
        else if (sha256(disk) !== img.sha256) parity.push(`dossier image ${img.name} sha256 mismatch`);
        else if (Buffer.from(img.base64, 'base64').length !== disk.length) parity.push(`dossier image ${img.name} base64 length mismatch`);
      }
      const detail = {
        dossierBytes: current.length,
        textChars: doc.text.length,
        images: doc.images.map((i) => i.name),
        schema: doc.schema,
        cover: doc.cover,
        byteIdenticalRebuild: fresh.equals(current),
      };
      if (!fresh.equals(current)) fail('dossier_matches', { ...detail, why: 'fresh rebuild differs from out/dossier.json' });
      else if (parity.length > 0) fail('dossier_matches', { ...detail, parity });
      else if (doc.schema !== 'makefun/dossier/v1') fail('dossier_matches', { ...detail, why: 'wrong schema' });
      else if (current.length > 4 * 1024 * 1024) fail('dossier_matches', { ...detail, why: 'dossier over 4 MiB' });
      else pass('dossier_matches', detail);
    } catch (err) {
      fail('dossier_matches', `rebuild failed: ${err.message}`);
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  }
}

{
  const jsFiles = [];
  if (existsSync(gameDir)) jsFiles.push(...walk(gameDir).filter((f) => /\.(js|mjs)$/.test(f)));
  jsFiles.push(...walk(join(root, 'scripts')).filter((f) => /\.(js|mjs)$/.test(f)));
  const problems = [];
  for (const f of jsFiles) {
    try {
      execFileSync(process.execPath, ['--check', f], { stdio: 'pipe' });
    } catch (err) {
      problems.push(`${f.slice(root.length + 1)}: ${String(err.stderr ?? err.message).split('\n')[0]}`);
    }
  }
  if (problems.length > 0) fail('js_parses', problems);
  else pass('js_parses', { files: jsFiles.length });
}

{
  if (existsSync(dossierPath)) {
    const doc = JSON.parse(readFileSync(dossierPath, 'utf8'));
    const cut = /\[Cut at \d+ bytes:/.test(doc.text);
    const detail = { textChars: doc.text.length, cap: 163840, truncated: cut };
    if (doc.text.length > 145000) fail('dossier_text_cap', { ...detail, why: 'text over Rev 7 working target 145,000 chars' });
    else if (cut) fail('dossier_text_cap', { ...detail, why: 'dossier text is truncated (Cut marker present)' });
    else pass('dossier_text_cap', detail);
  } else {
    fail('dossier_text_cap', 'out/dossier.json missing');
  }
}

{
  const preview = join(labDir, 'rev15-contact.jpg');
  if (!existsSync(preview)) fail('contact_sheet_preview', `${preview} missing — run capture.mjs`);
  else pass('contact_sheet_preview', { path: preview, bytes: statSync(preview).size });
}

{
  const reportPath = join(labDir, 'rev15-capture-report.json');
  if (!existsSync(reportPath)) fail('pixel_telemetry', `${reportPath} missing — run capture.mjs`);
  else {
    const report = JSON.parse(readFileSync(reportPath, 'utf8'));
    const problems = [];
    const byName = {};
    for (const s of report.shots) byName[s.name] = s.telemetry;
    const t = (name) => byName[name];
    if (report.errors.length > 0) problems.push(`capture errors: ${report.errors.join('; ')}`);
    if (report.externalRequests.length > 0) problems.push(`external requests: ${report.externalRequests.join('; ')}`);
    // Every shot: tarmac present, cars present, no missing state.
    for (const [name, tele] of Object.entries(byName)) {
      if (!tele) { problems.push(`${name}: no telemetry`); continue; }
      if (tele.tarmac < 20000) problems.push(`${name}: tarmac px ${tele.tarmac} < 20000 (track not rendering?)`);
      if (tele.cars !== 6) problems.push(`${name}: cars ${tele.cars} != 6`);
      if (tele.raceState !== 'racing' && tele.raceState !== 'finished') problems.push(`${name}: raceState ${tele.raceState}`);
    }
    // Cover: vermilion hero car, smoke, kerbs, checkered gantry visible.
    const c = t('01-cover.png');
    if (c) {
      if (c.vermilion < 800) problems.push(`cover: vermilion px ${c.vermilion} < 800 (hero car missing?)`);
      if (c.smoke < 1500) problems.push(`cover: smoke px ${c.smoke} < 1500 (drift smoke missing?)`);
      if (c.kerbRed < 200) problems.push(`cover: kerbRed px ${c.kerbRed} < 200 (kerbs missing?)`);
      if (c.checkered < 800) problems.push(`cover: checkered px ${c.checkered} < 800 (finish gantry not in frame?)`);
      if (c.playerSpeed < 180 || c.playerSpeed > 260) problems.push(`cover: player speed ${c.playerSpeed} km/h, want ~214`);
      if (c.playerLap !== 2) problems.push(`cover: playerLap ${c.playerLap} != 2`);
      if (c.playerPos !== 2) problems.push(`cover: playerPos ${c.playerPos} != 2`);
    }
    // Apex: cobalt car, braking chevrons, kerbs.
    const a = t('02-brake-apex.png');
    if (a) {
      if (a.cobalt < 500) problems.push(`apex: cobalt px ${a.cobalt} < 500 (GT car missing?)`);
      if (a.chevGreen < 100 && a.chevAmber < 100) problems.push(`apex: chevrons missing (green ${a.chevGreen}, amber ${a.chevAmber})`);
      if (a.kerbRed < 200) problems.push(`apex: kerbRed px ${a.kerbRed} < 200`);
      if (a.playerLap !== 1) problems.push(`apex: playerLap ${a.playerLap} != 1`);
    }
    // Grid: 6 cars, smoke puffs, speed ~092.
    const g = t('03-grid-launch.png');
    if (g) {
      if (g.smoke < 1500) problems.push(`grid: smoke px ${g.smoke} < 1500 (launch puffs missing?)`);
      if (g.playerSpeed < 70 || g.playerSpeed > 120) problems.push(`grid: player speed ${g.playerSpeed} km/h, want ~092`);
      if (g.playerLap !== 1) problems.push(`grid: playerLap ${g.playerLap} != 1`);
    }
    // Finish: checkered stripe in frame, finished state, gap state.
    const f = t('04-photo-finish.png');
    if (f) {
      if (f.checkered < 800) problems.push(`finish: checkered px ${f.checkered} < 800 (finish stripe not in frame?)`);
      if (f.raceState !== 'finished') problems.push(`finish: raceState ${f.raceState} != finished`);
      if (f.playerLap !== 3) problems.push(`finish: playerLap ${f.playerLap} != 3`);
      if (f.playerPos !== 1) problems.push(`finish: playerPos ${f.playerPos} != 1`);
    }
    if (problems.length > 0) fail('pixel_telemetry', problems);
    else pass('pixel_telemetry', { shots: Object.keys(byName) });
  }
}

writeFileSync(join(labDir, 'rev15-gates.json'), JSON.stringify(results, null, 2));
console.log(JSON.stringify(results, null, 2));
if (!results.ok) process.exitCode = 1;
