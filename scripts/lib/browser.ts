/**
 * The scripts' browser: Vite in this process (or a running dev server with --url) and headless Chromium.
 *
 * Chromium draws on the graphics card when it can: Playwright's full Chromium in its new headless mode, through
 * Direct3D 11 on Windows, Vulkan (then OpenGL) on Linux, Metal on a Mac. What WebGL reports decides: a software
 * renderer (SwiftShader, llvmpipe) means no card answered.
 *
 *   --gpu auto   the card if one answers, else software (the default; STUDIO_GPU sets it)
 *   --gpu on     the card or nothing: fails and says what each try reported
 *   --gpu off    software only (SwiftShader), as on a machine with no card
 *
 * A frame looks the same either way; the card only draws it faster. `npm run doctor` shows what this machine gets.
 */
import { existsSync, readdirSync } from 'node:fs';
import { availableParallelism, totalmem } from 'node:os';
import { chromium, type Browser, type Page } from 'playwright';
import { createServer } from 'vite';

export type { Browser, Page };

export interface Server {
  url: string;
  stop(): void;
}

/**
 * `--url` if given, else Vite in this process on a free port. Its file watcher is off: an edit to src/ or films/
 * during a render can't reload a page under it, and a worker that opens later is served the same code.
 */
export async function devServer(url: string | undefined, port = 5199): Promise<Server> {
  if (url) return { url: url.replace(/\/$/, ''), stop() {} };
  const vite = await createServer({ logLevel: 'error', clearScreen: false, server: { port, strictPort: false, watch: null } });
  await vite.listen();
  const base = (vite.resolvedUrls?.local[0] ?? `http://localhost:${port}/`).replace(/\/$/, '');
  return { url: base, stop: () => void vite.close() };
}

export type GpuMode = 'auto' | 'on' | 'off';

/** How the scripts launch Chromium, and what it draws with. */
export interface Engine {
  gpu: boolean;
  /** What WebGL reports, e.g. `ANGLE (NVIDIA, NVIDIA GeForce RTX 5070 ... Direct3D11 ...)`. */
  renderer: string;
  channel?: 'chromium';
  args: string[];
  /** Each GPU try that didn't give a card, and what it gave instead. */
  tried: string[];
}

/** WebGL in software: SwiftShader, Mesa's llvmpipe and lavapipe, Windows' fallback adapter. */
export const SOFTWARE = /swiftshader|llvmpipe|softpipe|lavapipe|software|basic render|gdi generic/i;

const SOFTWARE_ARGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];

/** The ways to reach a card from headless Chromium here, in the order tried. */
export function gpuTries(): { name: string; args: string[] }[] {
  const common = ['--ignore-gpu-blocklist', '--enable-gpu-rasterization'];
  if (process.platform === 'win32') return [{ name: 'Direct3D 11', args: ['--use-angle=d3d11', ...common] }];
  if (process.platform === 'darwin') return [{ name: 'Metal', args: ['--use-angle=metal', ...common] }];
  return [
    // NVIDIA's own driver, with or without a display: Vulkan, drawing to no window
    { name: 'Vulkan', args: ['--use-angle=vulkan', '--enable-features=Vulkan,CDPScreenshotNewSurface', '--disable-vulkan-surface', ...common] },
    // Mesa (AMD, Intel) and other drivers: OpenGL through EGL
    { name: 'OpenGL (EGL)', args: ['--use-angle=gl-egl', ...common] },
  ];
}

/** On Linux, a card shows up as a device file; with none there is nothing to try (a container, a CI runner). */
function gpuDevice(): string | null {
  if (process.platform !== 'linux') return 'system';
  if (existsSync('/dev/nvidia0')) return '/dev/nvidia0';
  if (existsSync('/dev/dxg')) return '/dev/dxg';
  try {
    const dri = readdirSync('/dev/dri').find((f) => f.startsWith('renderD'));
    if (dri) return `/dev/dri/${dri}`;
  } catch {
    /* no /dev/dri */
  }
  return null;
}

export function gpuMode(): GpuMode {
  const v = arg('gpu', process.env.STUDIO_GPU ?? 'auto').toLowerCase();
  if (v === 'auto' || v === 'on' || v === 'off') return v;
  throw new Error(`--gpu ${v}: auto, on or off`);
}

/** What WebGL in this browser draws with. */
export async function rendererOf(browser: Browser): Promise<string> {
  const page = await browser.newPage();
  try {
    return (await page.evaluate(`(() => {
      const g = document.createElement('canvas').getContext('webgl2');
      if (!g) return 'no WebGL';
      const ext = g.getExtension('WEBGL_debug_renderer_info');
      return String(g.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : g.RENDERER));
    })()`)) as string;
  } finally {
    await page.close();
  }
}

const firstLine = (e: unknown) => String((e as Error)?.message ?? e).split(/\r?\n/)[0].slice(0, 160);

/** Try each way to the card; the first that WebGL says is not software wins. */
export async function pickEngine(mode: GpuMode = gpuMode()): Promise<Engine> {
  const tried: string[] = [];
  const device = gpuDevice();
  if (mode === 'on' || (mode === 'auto' && device)) {
    for (const t of gpuTries()) {
      let b: Browser | undefined;
      try {
        b = await chromium.launch({ channel: 'chromium', headless: true, args: t.args, timeout: 60000 });
        const renderer = await rendererOf(b);
        if (!SOFTWARE.test(renderer) && renderer !== 'no WebGL') return { gpu: true, renderer, channel: 'chromium', args: t.args, tried };
        tried.push(`${t.name}: ${renderer}`);
      } catch (e) {
        tried.push(`${t.name}: ${firstLine(e)}`);
      } finally {
        await b?.close().catch(() => {});
      }
    }
    if (mode === 'on') throw new Error(`no graphics card answered (${tried.join('; ')}). npm run doctor says more; --gpu off draws in software`);
  } else if (mode === 'auto') tried.push('no GPU device in /dev');
  return { gpu: false, renderer: 'SwiftShader (software)', args: SOFTWARE_ARGS, tried };
}

let chosen: Promise<Engine> | undefined;
/** The engine for this run, picked once. */
export const engine = (): Promise<Engine> => (chosen ??= pickEngine());

/** One line for a script's log: what draws the frames. */
export const engineLine = (e: Engine): string => (e.gpu ? `drawing on the GPU: ${e.renderer}` : `drawing in software (${e.tried.join('; ') || '--gpu off'})`);

/**
 * Workers a render splits its frames between, unless --workers says: in software one a CPU thread (a worker's
 * Chromium keeps about one busy, and four workers on four threads rendered 2.9 times one's frames); on a card one
 * for two threads, as the card does the drawing. At most 6, and 1.5 GB of memory each.
 */
export function defaultWorkers(gpu: boolean): number {
  const threads = availableParallelism();
  const byMemory = Math.floor(totalmem() / 2 ** 30 / 1.5);
  return Math.max(1, Math.min(6, byMemory, gpu ? Math.floor(threads / 2) : threads));
}

export async function launchBrowser(extra: string[] = []): Promise<Browser> {
  const e = await engine();
  return chromium.launch({ headless: true, channel: e.channel, args: [...e.args, ...extra] });
}

/** Open the Studio at `query` (e.g. `film=x&still=3`) in a window of `size`, and wait until it says it is ready. */
export async function openPage(browser: Browser, base: string, query: string, size: [number, number], errors: string[]): Promise<Page> {
  const ctx = await browser.newContext({ viewport: { width: size[0], height: size[1] }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('close', () => void ctx.close().catch(() => {}));
  page.on('pageerror', (e: Error) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`console.error: ${m.text()}`);
  });
  await page.goto(`${base}/?${query}`);
  await page.waitForFunction('window.__ready || window.__error', null, { timeout: 180000 });
  const err = await page.evaluate('window.__error');
  if (err) throw new Error(String(err));
  return page;
}

/** `--name value` from argv, or the default. */
export function arg(name: string, def: string): string {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : def;
}

/** A data URL's bytes. */
export const dataBytes = (url: string): Buffer => Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');
