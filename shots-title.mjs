// One-off: re-take only the title screenshot.
// Usage: node shots-title.mjs

import { chromium } from '/home/hatch/.npm/_npx/f0a362733743bae2/node_modules/playwright/index.mjs';

const errors = [];
const browser = await chromium.launch({
  executablePath: '/home/hatch/.cache/ms-playwright/chromium-1148/chrome-linux/chrome',
  args: ['--no-sandbox', '--disable-gpu', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
await page.goto('http://localhost:8080/', { waitUntil: 'networkidle' });
await page.waitForTimeout(9000);
await page.screenshot({ path: 'screenshots/3-title.jpg', type: 'jpeg', quality: 82 });
console.log('ERRORS', errors.length ? errors.join('\n') : 'none');
await browser.close();
