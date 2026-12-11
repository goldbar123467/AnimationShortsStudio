/**
 * Drive the Studio the way a person does, on every film, and fail on any page error: play and pause, step, jump
 * between shots, scrub the timeline, the director's view (turn, zoom, jump to the shot camera, compose, copy a camera
 * key, double-click a path key, click an actor), the move and rig editors, guides, burn-in, sound, the key list.
 *
 *   npm run smoke                    every film
 *   npm run smoke -- --films a,b     some
 *   --url http://localhost:5173      a running dev server (else one is started)
 */
import { arg, devServer, launchBrowser } from './lib/browser';
import { loadFilms } from './lib/films';

const pick = arg('films', '').split(',').filter(Boolean);
const films = (await loadFilms()).map((f) => f.id).filter((id) => !pick.length || pick.includes(id));
const server = await devServer(process.argv.includes('--url') ? arg('url', '') : undefined);
const browser = await launchBrowser(['--autoplay-policy=no-user-gesture-required']);
const errors: string[] = [];
try {
  for (const film of films) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, permissions: ['clipboard-read', 'clipboard-write'] });
    const page = await ctx.newPage();
    page.on('pageerror', (e: Error) => errors.push(`${film}: ${e.message}`));
    page.on('console', (m: { type(): string; text(): string }) => m.type() === 'error' && errors.push(`${film}: ${m.text()}`));
    await page.goto(`${server.url}/?film=${film}`);
    await page.waitForFunction(() => (window as unknown as { __ready?: boolean }).__ready, null, { timeout: 180000 });
    const key = async (k: string, wait = 200) => {
      await page.keyboard.press(k);
      await page.waitForTimeout(wait);
    };
    await key('Space', 1200);
    await key('Space');
    for (const k of ['Period', 'Comma', 'Shift+Period', 'KeyN', 'KeyN', 'Shift+KeyN', 'BracketRight', 'BracketLeft', 'End', 'Home', 'KeyG', 'KeyB']) await key(k, 120);
    const box = async (sel: string) => {
      const r = await page.locator(sel).first().boundingBox();
      if (!r) throw new Error(`${film}: no ${sel} on the page`);
      return r;
    };
    const b = await box('.tl');
    await page.mouse.click(b.x + b.width * 0.6, b.y + 30);
    await key('KeyD', 400);
    const v = await box('.view');
    await page.mouse.move(v.x + v.width / 2, v.y + v.height / 2);
    await page.mouse.down();
    await page.mouse.move(v.x + v.width / 2 + 80, v.y + v.height / 2 + 30);
    await page.mouse.up();
    await page.mouse.wheel(0, 200);
    for (const k of ['KeyV', 'KeyF', 'KeyC']) await key(k);
    await page.mouse.dblclick(v.x + v.width / 2, v.y + v.height * 0.7);
    await page.waitForTimeout(300);
    const copied = (await page.$eval('.side textarea', (t: HTMLTextAreaElement) => t.value)) as string;
    if (!/cam\(/.test(copied)) errors.push(`${film}: Copy camera key copied nothing`);
    await page.click('.side .actor');
    await key('KeyM', 500);
    await page.click('.pose-ed button:has-text("Play")');
    await page.waitForTimeout(500);
    await key('KeyP', 500);
    await page.click('.rig-ed button:has-text("Play")');
    await page.waitForTimeout(600);
    await key('Escape');
    await key('KeyS', 600);
    await key('Space', 1000);
    await key('Space');
    await key('KeyS', 300);
    await key('Shift+Slash');
    await key('Escape');
    console.log(`ok  ${film}`);
    await ctx.close();
  }
} finally {
  await browser.close();
  server.stop();
}
for (const e of errors) console.error(`FAIL  ${e}`);
process.exit(errors.length ? 1 : 0);
