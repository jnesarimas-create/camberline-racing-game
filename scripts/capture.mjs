// CAMBERLINE — scripts/capture.mjs
// Captures the 4 choreographed screenshots via headless Chromium Playwright
// over a local static server (0 console errors, 0 external requests), then
// post-processes each PNG (libimagequant 256-colour + oxipng -o max) and
// builds the judge-layout contact sheet. Writes a JSON telemetry report.

import { createReadStream, statSync, mkdirSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve, sep, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');
const labDir = resolve(root, '..', 'camberline-racing-game-lab');
const gameDir = join(root, 'game');
const shotsDir = join(root, 'screenshots');
const args = process.argv.slice(2);
const outIndex = args.indexOf('--out');
const outDir = outIndex === -1 ? shotsDir : resolve(args[outIndex + 1]);
mkdirSync(outDir, { recursive: true });
mkdirSync(labDir, { recursive: true });

const require = createRequire(import.meta.url);
const { chromium } = require('/home/hatch/workspace/cindermoor-tools/node_modules/playwright-core/index.js');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
};

const CHROME = '/home/hatch/.cache/ms-playwright/chromium-1148/chrome-linux/chrome';

const SHOTS = [
  { name: '01-cover.png', query: '?shot=cover&seed=1' },
  { name: '02-brake-apex.png', query: '?shot=apex&seed=1' },
  { name: '03-grid-launch.png', query: '?shot=grid&seed=1' },
  { name: '04-photo-finish.png', query: '?shot=finish&seed=1' },
];

function serve() {
  return new Promise((resolveListen) => {
    const server = createServer((request, response) => {
      const url = new URL(request.url ?? '/', 'http://localhost');
      let pathname;
      try { pathname = decodeURIComponent(url.pathname); } catch { response.writeHead(400).end('bad request'); return; }
      if (pathname.endsWith('/')) pathname += 'index.html';
      if (pathname === '/favicon.ico') { response.writeHead(204).end(); return; }
      const file = resolve(join(gameDir, normalize(pathname)));
      if (file !== gameDir && !file.startsWith(gameDir + sep)) { response.writeHead(403).end('forbidden'); return; }
      let size;
      try { const s = statSync(file); if (!s.isFile()) throw new Error('not a file'); size = s.size; }
      catch { response.writeHead(404).end('not found'); return; }
      response.writeHead(200, { 'content-type': MIME[extname(file).toLowerCase()] ?? 'application/octet-stream', 'content-length': size, 'cache-control': 'no-store' });
      createReadStream(file).pipe(response);
    });
    server.listen(0, '127.0.0.1', () => resolveListen(server));
  });
}

const errors = [];
const externalRequests = [];

const server = await serve();
const port = server.address().port;
const base = `http://127.0.0.1:${port}`;

const browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const report = { shots: [], errors, externalRequests };

for (const shot of SHOTS) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push(`${shot.name}: console: ${msg.text()}`); });
  page.on('pageerror', (err) => errors.push(`${shot.name}: pageerror: ${err.message}`));
  page.on('request', (req) => {
    const u = req.url();
    if (!u.startsWith('http://127.0.0.1') && !u.startsWith('http://localhost') && !u.startsWith('data:')) {
      externalRequests.push(`${shot.name}: ${u}`);
    }
  });
  await page.goto(`${base}/index.html${shot.query}`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__shotReady === true, null, { timeout: 20000 });
  // Pixel telemetry: count livery / smoke / kerb / tarmac pixels on the shot.
  const telemetry = await page.evaluate(() => {
    const canvas = document.getElementById('game');
    const c = document.createElement('canvas');
    c.width = canvas.width;
    c.height = canvas.height;
    const g = c.getContext('2d');
    g.drawImage(canvas, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height).data;
    let vermilion = 0; let cobalt = 0; let lime = 0; let gold = 0;
    let smoke = 0; let tarmac = 0; let kerbRed = 0; let kerbWhite = 0;
    let chevGreen = 0; let chevAmber = 0; let checkered = 0;
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i]; const g2 = d[i + 1]; const b = d[i + 2];
      // Rev 7: gradient bodies (light -> body -> dark) spread livery
      // pixels across a wider RGB range than the old flat fills, so the
      // counters are widened to catch the light and dark gradient stops
      // as well as the mid body colour.
      if (r > 200 && g2 < 140 && b < 110) vermilion += 1;
      if (r < 110 && g2 > 90 && b > 200) cobalt += 1;
      if (r > 120 && g2 > 190 && b < 140) lime += 1;
      if (r > 230 && g2 > 160 && b < 120) gold += 1;
      if (r > 235 && g2 > 232 && b > 215) smoke += 1;
      if (r >= 30 && r <= 42 && g2 >= 36 && g2 <= 48 && b >= 48 && b <= 60) tarmac += 1;
      if (r > 200 && g2 > 40 && g2 < 90 && b < 70) kerbRed += 1;
      if (r > 240 && g2 > 240 && b > 225) kerbWhite += 1;
      if (r > 30 && r < 90 && g2 > 160 && b < 120) chevGreen += 1;
      if (r > 230 && g2 > 150 && g2 < 200 && b < 90) chevAmber += 1;
      if ((r < 25 && g2 < 25 && b < 25) || (r > 245 && g2 > 245 && b > 245)) checkered += 1;
    }
    const G = window.__CAMBERLINE__;
    return {
      vermilion, cobalt, lime, gold, smoke, tarmac, kerbRed, kerbWhite,
      chevGreen, chevAmber, checkered,
      playerSpeed: G && G.player ? Math.round(G.player.speed * 0.36) : null,
      playerLap: G && G.player ? G.player.lap : null,
      playerPos: G && G.state ? G.state.race.playerPos : null,
      raceState: G && G.state ? G.state.race.state : null,
      cars: G && G.state ? G.state.cars.length : null,
      skids: G && G.state ? G.state.fx.skids.length : null,
      smokeParticles: G && G.state ? G.state.fx.smoke.length : null,
    };
  });
  // Raw screenshot goes to the LAB (never screenshots/ — buildDossier
  // refuses the entry when screenshots/ holds more than the 4 finals).
  const rawPath = join(labDir, shot.name.replace('.png', '.raw.png'));
  await page.screenshot({ path: rawPath });
  // Post-process in place: libimagequant + oxipng.
  const out = execFileSync('python3', [join(here, 'postprocess.py'), 'quantize', rawPath, join(outDir, shot.name)], { encoding: 'utf8' }).trim();
  const size = statSync(join(outDir, shot.name)).size;
  report.shots.push({ name: shot.name, bytes: size, telemetry });
  console.log(`${shot.name}: ${size} bytes`, JSON.stringify(telemetry));
  await page.close();
}

await browser.close();
server.close();

// Contact sheet: judge layout (cover 768x480 + 3 x 256x160).
execFileSync('python3', [
  join(here, 'contact.py'),
  join(outDir, '01-cover.png'),
  join(outDir, '02-brake-apex.png'),
  join(outDir, '03-grid-launch.png'),
  join(outDir, '04-photo-finish.png'),
  join(labDir, 'rev15-contact.jpg'),
], { stdio: 'inherit' });

writeFileSync(join(labDir, 'rev15-capture-report.json'), JSON.stringify(report, null, 2));
console.log(`errors: ${errors.length}, external requests: ${externalRequests.length}`);
if (errors.length > 0 || externalRequests.length > 0) {
  console.log(JSON.stringify({ errors, externalRequests }, null, 2));
  process.exitCode = 1;
}
