// Screenshot run for Ridge Runner: captures 3 real renders of the game.
// 1-flight.jpg — chase view just after take-off, HUD lit, ring ahead (cover).
// 2-rings.jpg — mid-course over the ridge, volcano and lake in view.
// 3-lake.jpg — later in the course, low over the lake with the volcano behind.
// Usage: node shots.mjs  (serve.ts must be running on :8080)

import { chromium } from '/home/hatch/.npm/_npx/f0a362733743bae2/node_modules/playwright/index.mjs';

const errors = [];
const browser = await chromium.launch({
  executablePath: '/home/hatch/.cache/ms-playwright/chromium-1148/chrome-linux/chrome',
  args: ['--no-sandbox', '--disable-gpu', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('requestfailed', (r) => errors.push('reqfail: ' + r.url()));

// 1+2. Demo flight: airborne chase view, then mid-course.
await page.goto('http://localhost:8080/?demo=1', { waitUntil: 'networkidle' });
await page.waitForTimeout(20000);
await page.screenshot({ path: 'screenshots/1-flight.jpg', type: 'jpeg', quality: 82 });
await page.waitForTimeout(25000);
await page.screenshot({ path: 'screenshots/2-rings.jpg', type: 'jpeg', quality: 82 });

// 3. Later in the course: low over the lake with the volcano behind.
await page.waitForTimeout(55000);
await page.screenshot({ path: 'screenshots/3-lake.jpg', type: 'jpeg', quality: 82 });

// Report live game state for the playtest log.
const state = await page.evaluate(() => {
  const speed = document.getElementById('hud-speed')?.textContent;
  const alt = document.getElementById('hud-alt')?.textContent;
  const rings = document.getElementById('hud-rings')?.textContent;
  const score = document.getElementById('hud-score')?.textContent;
  const fuel = document.getElementById('hud-fuel')?.textContent;
  return { speed, alt, rings, score, fuel };
});
console.log('STATE', JSON.stringify(state));
console.log('ERRORS', errors.length ? errors.join('\n') : 'none');
await browser.close();
