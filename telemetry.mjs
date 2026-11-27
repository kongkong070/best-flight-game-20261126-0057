// Telemetry run: autopilot sortie, log position/AGL/speed every 500ms until the
// sortie ends, to find where the autopilot crashes.
// Usage: node telemetry.mjs

import { chromium } from '/home/hatch/.npm/_npx/f0a362733743bae2/node_modules/playwright/index.mjs';

const browser = await chromium.launch({
  executablePath: '/home/hatch/.cache/ms-playwright/chromium-1148/chrome-linux/chrome',
  args: ['--no-sandbox', '--disable-gpu', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
await page.goto('http://localhost:8080/?demo=1', { waitUntil: 'networkidle' });

const t0 = Date.now();
let lastRings = 0;
for (let i = 0; i < 800; i++) {
  await page.waitForTimeout(500);
  const s = await page.evaluate(() => {
    const r = window.__ridge;
    if (!r) return null;
    const f = r.flight;
    return {
      state: r.state,
      x: f.pos.x.toFixed(0), y: f.pos.y.toFixed(0), z: f.pos.z.toFixed(0),
      agl: (f.pos.y - r.heightAt(f.pos.x, f.pos.z)).toFixed(0),
      speed: Math.round(f.speed * 3.6),
      nextRing: r.nextRing, rings: r.ringsPassed, fuel: Math.round(f.fuel),
      score: r.score,
    };
  });
  if (!s) { console.log('no __ridge yet'); continue; }
  s.t = ((Date.now() - t0) / 1000).toFixed(1);
  if (s.rings !== lastRings || s.state !== 'flying') {
    console.log('EVENT', JSON.stringify(s));
    lastRings = s.rings;
  }
  if (s.state !== 'flying') break;
  if (i % 40 === 0) console.log('TICK', JSON.stringify(s));
}
console.log('DONE');
await browser.close();
