// Captures screenshots/ from the real game: serves game/ with serve.ts, opens each query in
// shots.json at 1280x720 in headless Chromium and saves a JPEG under the 256 KiB cap.
// Needs Playwright, which is not a dependency of the entry: point PLAYWRIGHT_DIR at an install
// (default /tmp/pwtool/node_modules/playwright). Run: node scripts/captureShots.mjs
import { spawn } from 'node:child_process';
import { readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const pwDir = process.env.PLAYWRIGHT_DIR ?? '/tmp/pwtool/node_modules/playwright';
const { chromium } = await import(pathToFileURL(join(pwDir, 'index.mjs')).href);
const shots = JSON.parse(readFileSync(join(root, 'shots.json'), 'utf8'));
const port = 8790;
const server = spawn('node', [join(root, 'serve.ts'), '--port', String(port)], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 800));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
for (const shot of shots) {
  await page.goto(`http://127.0.0.1:${port}/${shot.query}`);
  await page.waitForFunction(() => window.__shotReady === true, null, { timeout: 20000 });
  const path = join(root, 'screenshots', shot.name);
  for (let q = 90; q >= 60; q -= 5) {
    await page.screenshot({ path, type: 'jpeg', quality: q });
    if (statSync(path).size <= 250 * 1024) break;
  }
  console.log(`${shot.name}: ${statSync(path).size} bytes`);
}
await browser.close();
server.kill();
