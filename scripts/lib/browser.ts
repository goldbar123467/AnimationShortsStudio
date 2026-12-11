/**
 * The scripts' browser: a Vite dev server (or a running one with --url) and headless Chromium with WebGL in
 * software (SwiftShader), so renders work on a machine with no GPU. Playwright is found locally or globally.
 */
import { spawn, execSync, type ChildProcess } from 'node:child_process';
import { createRequire } from 'node:module';

/* eslint-disable @typescript-eslint/no-explicit-any -- Playwright is optional here, so its types are not a dependency */
export type Page = any;
export type Browser = any;

export interface Server {
  url: string;
  stop(): void;
}

/** `--url` if given, else a fresh `vite` dev server on a free port. */
export async function devServer(url: string | undefined, port = 5199): Promise<Server> {
  if (url) return { url: url.replace(/\/$/, ''), stop() {} };
  const child: ChildProcess = spawn('npx', ['vite', '--port', String(port), '--strictPort'], { stdio: 'ignore', detached: true });
  const base = `http://localhost:${port}`;
  for (let i = 0; i < 80; i++) {
    try {
      if ((await fetch(base)).ok) break;
    } catch {
      /* not up yet */
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  return {
    url: base,
    stop() {
      // the whole group: npx, vite and esbuild
      if (child.pid) {
        try {
          process.kill(-child.pid);
        } catch {
          /* already gone */
        }
      }
    },
  };
}

export async function launchBrowser(extra: string[] = []): Promise<Browser> {
  let pw: any;
  try {
    pw = await import(/* @vite-ignore */ 'playwright' as string);
  } catch {
    try {
      const require = createRequire(import.meta.url);
      pw = require(`${execSync('npm root -g').toString().trim()}/playwright`);
    } catch {
      throw new Error('Playwright is not installed: npm i -D playwright && npx playwright install chromium');
    }
  }
  return pw.chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', ...extra] });
}

/** Open the Studio at `query` (e.g. `film=x&still=3`) in a window of `size`, and wait until it says it is ready. */
export async function openPage(browser: Browser, base: string, query: string, size: [number, number], errors: string[]): Promise<Page> {
  const ctx = await browser.newContext({ viewport: { width: size[0], height: size[1] }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('close', () => void ctx.close().catch(() => {}));
  page.on('pageerror', (e: Error) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m: any) => {
    if (m.type() === 'error') errors.push(`console.error: ${m.text()}`);
  });
  await page.goto(`${base}/?${query}`);
  await page.waitForFunction(() => (window as any).__ready || (window as any).__error, null, { timeout: 180000 });
  const err = await page.evaluate(() => (window as any).__error);
  if (err) throw new Error(err);
  return page;
}

/** `--name value` from argv, or the default. */
export function arg(name: string, def: string): string {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : def;
}

/** A data URL's bytes. */
export const dataBytes = (url: string): Buffer => Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');
