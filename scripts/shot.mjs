#!/usr/bin/env node
// Visual QA screenshot: node scripts/shot.mjs <url> <out.png> [--sel CSS] [--w 1400] [--h 900] [--wait ms] [--full]
// Waits for the gallery's __galleryReady flag when the page sets one. Uses the installed Chrome.
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
const [url, out, ...rest] = process.argv.slice(2);
const opt = (k, d) => { const i = rest.indexOf('--' + k); return i < 0 ? d : rest[i + 1]; };
const chrome = ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/opt/pw-browsers/chromium'].find(existsSync);
const browser = await chromium.launch({ executablePath: chrome, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: Number(opt('w', 1400)), height: Number(opt('h', 900)) } });
  page.on('pageerror', (e) => console.error('[pageerror]', e.message));
  page.on('console', (m) => { if (m.type() === 'error') console.error('[console]', m.text()); });
  await page.goto(url, { waitUntil: 'load', timeout: 45_000 });
  if (/gallery/.test(url)) await page.waitForFunction(() => window.__galleryReady === true, null, { timeout: 55_000 });
  await page.waitForTimeout(Number(opt('wait', 200)));
  const sel = opt('sel');
  if (sel) await page.locator(sel).first().screenshot({ path: out });
  else await page.screenshot({ path: out, fullPage: rest.includes('--full') });
  console.log('saved', out);
} finally { await browser.close(); }
