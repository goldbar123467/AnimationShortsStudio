/**
 * The README's screenshots, taken from the running Studio in headless Chromium at 2× and saved to docs/img/ as
 * JPEGs 1920 wide. Re-run after a change to how the Studio looks.
 *
 *   npm run shots                       every screenshot
 *   npm run shots -- --only studio,rig  some of them
 *   --url http://localhost:5173         a running dev server (else one is started)
 */
import { mkdirSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { arg, devServer, launchBrowser, type Page } from './lib/browser';

const OUT = 'docs/img';
const only = arg('only', '').split(',').filter(Boolean);

interface Shot {
  name: string;
  query: string;
  size?: [number, number];
  /** sessionStorage to set before the page loads (the director's camera, saved state). */
  saved?: Record<string, unknown>;
  /** Clicks and waits once it is ready. */
  then?(page: Page): Promise<void>;
  full?: boolean;
  crop?: [number, number, number, number];
}

const SHOTS: Shot[] = [
  { name: 'films', query: 'public=1', size: [1280, 640] },
  { name: 'studio', query: 'film=the-glade&t=12.4&mode=shot' },
  {
    name: 'director',
    query: 'film=the-glade&t=8.2&mode=director',
    saved: { 'studio:the-glade': { t: 8.2, mode: 'director', speed: 1, guides: false, burn: false, orbit: { yaw: 0.75, pitch: 0.62, dist: 21, at: [1.5, 0.5, -6], fov: 40 } } },
  },
  { name: 'short', query: 'film=hatchling&t=13.9&mode=shot', then: async (p) => void (await p.keyboard.press('KeyG')) },
  { name: 'duel', query: 'film=frost-duel&t=13.1&mode=shot' },
  { name: 'story', query: 'film=homework-machine&t=8.9&mode=shot' },
  {
    name: 'moves',
    query: 'film=the-glade&t=12&mode=moves',
    then: async (p) => {
      await p.selectOption('.pose-ed select', 'cs_point_up');
      await p.$eval('.pose-ed input[type=range]', (el: HTMLInputElement) => {
        el.value = '0.5';
        el.dispatchEvent(new Event('input'));
      });
    },
  },
  {
    name: 'rig',
    query: 'film=frost-duel&t=1&mode=rig',
    then: async (p) => {
      await p.selectOption('.rig-ed select', 'q_slam');
      await p.click('.rig-ed h4:text-is("Key") + .row button >> nth=2');
    },
  },
  { name: 'cast', query: 'gallery=cast', size: [1400, 900], crop: [0, 0, 1400, 900] },
  { name: 'sets', query: 'gallery=sets', size: [1400, 900], crop: [0, 0, 1400, 900] },
];

mkdirSync(OUT, { recursive: true });
const server = await devServer(process.argv.includes('--url') ? arg('url', '') : undefined);
const browser = await launchBrowser();
const errors: string[] = [];
try {
  for (const s of SHOTS) {
    if (only.length && !only.includes(s.name)) continue;
    const [w, h] = s.size ?? [1440, 860];
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2 });
    const page = await ctx.newPage();
    page.on('pageerror', (e: Error) => errors.push(`${s.name}: ${e.message}`));
    page.on('console', (m: { type(): string; text(): string }) => m.type() === 'error' && errors.push(`${s.name}: ${m.text()}`));
    if (s.saved) await page.addInitScript((kv: Record<string, unknown>) => Object.entries(kv).forEach(([k, v]) => sessionStorage.setItem(k, JSON.stringify(v))), s.saved);
    await page.goto(`${server.url}/?${s.query}`);
    await page.waitForFunction(() => (window as unknown as { __ready?: boolean; __error?: string }).__ready || (window as unknown as { __error?: string }).__error, null, { timeout: 600000 });
    await page.waitForTimeout(800);
    await s.then?.(page);
    await page.waitForTimeout(600);
    const png = `${OUT}/${s.name}.png`;
    await page.screenshot({ path: png, ...(s.crop ? { clip: { x: s.crop[0], y: s.crop[1], width: s.crop[2], height: s.crop[3] } } : {}) });
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', png, '-vf', 'scale=1920:-1:flags=lanczos', '-q:v', '3', `${OUT}/${s.name}.jpg`]);
    rmSync(png);
    console.log(`${OUT}/${s.name}.jpg`);
    await ctx.close();
  }
} finally {
  await browser.close();
  server.stop();
}
for (const e of errors) console.error(e);
process.exit(errors.length ? 1 : 0);
