import fs from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  try {
    ({ chromium } = require('playwright-core'));
  } catch {
    ({ chromium } = require('/tmp/pw/node_modules/playwright'));
  }
}

const outDir = '.pw_tmp';
fs.mkdirSync(outDir, { recursive: true });
const bust = Date.now();
const errors = [];

const browser = await chromium.launch({
  headless: true,
  args: [
    '--no-sandbox',
    '--disable-dev-shm-usage',
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-webgl',
    '--enable-unsafe-swiftshader',
    '--ignore-gpu-blocklist',
  ],
});

try {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push('CONSOLE: ' + m.text());
  });
  page.on('pageerror', (e) => errors.push('PAGE: ' + e.message));

  await page.route('**/src/**', async (route) => {
    const url = route.request().url();
    if (url.includes('/src/main.tsx') || url.includes('?bust=') || url.includes('&bust=')) {
      return route.continue();
    }
    const sep = url.includes('?') ? '&' : '?';
    return route.continue({ url: url + sep + 'bust=' + bust });
  });

  await page.goto('http://127.0.0.1:3000/', { waitUntil: 'domcontentloaded', timeout: 45000 });
  await page.waitForTimeout(3500);

  // Enter lobby quickly by clicking guest/play buttons if present
  for (let i = 0; i < 4; i++) {
    const btn = page.locator('button').filter({ hasText: /continue|play as guest|enter lobby|guest|tap to start|skip/i }).first();
    if (await btn.isVisible().catch(() => false)) {
      await btn.click({ timeout: 5000 }).catch(() => {});
      await page.waitForTimeout(1800);
    } else {
      break;
    }
  }
  await page.waitForTimeout(4500);

  const camBarBtns = await page.locator('button').evaluateAll((els) =>
    els.map((e) => (e.textContent || '').trim()).filter((t) => /^(Hero|Close|Weapon|Car|Pet|Wide)$/i.test(t))
  );
  console.log('CAM_BAR_BTNS:', JSON.stringify(camBarBtns));

  await page.screenshot({ path: `${outDir}/p_golden.jpg`, type: 'jpeg', quality: 88 });

  // Capture close-up zoom crop of hero face + Glacier M416 + Fox pet
  await page.screenshot({
    path: `${outDir}/p_zoom.jpg`,
    type: 'jpeg',
    quality: 92,
    clip: { x: 340, y: 120, width: 620, height: 520 },
  });

  // Test Lights button toggle
  const lightsBtn = page.getByRole('button', { name: 'Toggle Parked Car Lights' });
  const hasLights = await lightsBtn.isVisible().catch(() => false);
  console.log('HAS_LIGHTS_BTN:', hasLights);
  if (hasLights) {
    await lightsBtn.click();
    await page.waitForTimeout(1200);
  }
  await page.screenshot({ path: `${outDir}/p_lights.jpg`, type: 'jpeg', quality: 88 });

  // Test Quality cycle button
  const qualBtn = page.getByRole('button', { name: 'Cycle Graphics Quality' });
  const hasQual = await qualBtn.isVisible().catch(() => false);
  console.log('HAS_QUAL_BTN:', hasQual);
  if (hasQual) {
    const before = (await qualBtn.textContent())?.trim();
    await qualBtn.click();
    await page.waitForTimeout(400);
    const after = (await qualBtn.textContent())?.trim();
    console.log('QUAL_CYCLE:', before, '->', after);
  }

  // Test zoomed car front headlights crop after Lights ON
  await page.screenshot({
    path: `${outDir}/p_car_lights.jpg`,
    type: 'jpeg',
    quality: 92,
    clip: { x: 40, y: 260, width: 480, height: 340 },
  });

  console.log('ERRORS:', JSON.stringify(errors));
} finally {
  await browser.close();
}
