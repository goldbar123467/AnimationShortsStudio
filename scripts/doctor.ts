/**
 * What this machine renders with, and what is missing: Node, ffmpeg and NVENC, the NVIDIA cards and their driver,
 * Playwright's Chromium and what WebGL draws with through each way to the card, the voice. Then a film's frames
 * timed on the card and in software, so the speed-up is a number, not a hope.
 *
 *   npm run doctor                    everything; times homework-machine
 *   npm run doctor -- --film <id>     times another film
 *   npm run doctor -- --quick         no timing
 *   npm run doctor -- --scale 1.5     times 1080p frames
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { availableParallelism, cpus, totalmem } from 'node:os';
import { chromium } from 'playwright';
import { arg, defaultWorkers, devServer, gpuTries, openPage, pickEngine, rendererOf, SOFTWARE, type Browser, type Engine } from './lib/browser';
import { nvencTest } from './lib/encode';
import { KOKORO, kokoroReady } from './shorts/kokoro';

const win = process.platform === 'win32';
const wsl = process.platform === 'linux' && /microsoft/i.test(readFileSync('/proc/version', 'utf8'));
const fix: string[] = [];
const line = (ok: boolean | null, what: string, detail: string) => console.log(`${ok === null ? '--' : ok ? 'ok' : 'NO'}  ${what.padEnd(13)} ${detail}`);
const out = (bin: string, args: string[]) => {
  const r = spawnSync(bin, args, { encoding: 'utf8' });
  return r.status === 0 ? r.stdout.trim() : null;
};
const install = (pkg: { win: string; linux: string; mac: string }) => (win ? pkg.win : process.platform === 'darwin' ? pkg.mac : pkg.linux);

console.log(`${process.platform} ${process.arch}${wsl ? ' (WSL)' : ''} · ${cpus()[0]?.model.trim()} · ${availableParallelism()} threads · ${(totalmem() / 2 ** 30).toFixed(0)} GB`);

const [major, minor] = process.versions.node.split('.').map(Number);
const nodeOk = major > 20 || (major === 20 && minor >= 19);
line(nodeOk, 'node', process.versions.node);
if (!nodeOk) fix.push(`Node 20.19 or newer: ${install({ win: 'winget install OpenJS.NodeJS.LTS', linux: 'https://nodejs.org', mac: 'brew install node' })}`);

const version = (s: string | null) => (s ? (/^\S+ version \S+/.exec(s)?.[0] ?? s.split(/\r?\n/)[0]) : null);
const ff = version(out('ffmpeg', ['-hide_banner', '-version']));
line(!!ff, 'ffmpeg', ff ?? 'not on the PATH');
const probe = version(out('ffprobe', ['-hide_banner', '-version']));
line(!!probe, 'ffprobe', probe ?? 'not on the PATH');
if (!ff || !probe) fix.push(`ffmpeg and ffprobe: ${install({ win: 'winget install Gyan.FFmpeg (then open a new terminal)', linux: 'sudo apt install ffmpeg', mac: 'brew install ffmpeg' })}`);

const smi = out('nvidia-smi', ['--query-gpu=index,name,driver_version,memory.total', '--format=csv,noheader']);
if (smi) for (const g of smi.split(/\r?\n/)) line(true, 'nvidia', g.split(',').map((s) => s.trim()).join(' · '));
else line(null, 'nvidia', 'no nvidia-smi (no NVIDIA driver here, or it is not on the PATH)');

if (ff) {
  const nv = nvencTest();
  line(nv.ok ? true : smi ? false : null, 'nvenc', nv.ok ? 'h264_nvenc encodes: renders encode on the card' : `${nv.why}: renders encode with x264 on the CPU`);
  if (!nv.ok && smi) fix.push(/no NVENC/.test(nv.why) ? `an ffmpeg with NVENC: ${install({ win: 'winget install Gyan.FFmpeg', linux: 'a build from https://johnvansickle.com/ffmpeg or your distro\'s ffmpeg with nvenc', mac: '-' })}` : 'NVENC failed on the card: update the NVIDIA driver (an RTX 50 card needs a 570 driver or newer)');
}

let pwVersion = '?';
try {
  pwVersion = (JSON.parse(readFileSync('node_modules/playwright/package.json', 'utf8')) as { version: string }).version;
} catch {
  /* not installed */
}
const full = chromium.executablePath();
const haveFull = existsSync(full);
line(haveFull, 'chromium', haveFull ? `Playwright ${pwVersion} · ${full}` : `Playwright ${pwVersion}: no Chromium at ${full}`);
if (!haveFull) fix.push('Chromium for Playwright: npx playwright install chromium');

// every way to the card, not only the first that works: what each reports is what to fix
if (haveFull) {
  for (const t of gpuTries()) {
    let b: Browser | undefined;
    try {
      b = await chromium.launch({ channel: 'chromium', headless: true, args: t.args, timeout: 60000 });
      const r = await rendererOf(b);
      line(!SOFTWARE.test(r) ? true : smi || wsl ? false : null, t.name, r);
    } catch (e) {
      line(smi || wsl ? false : null, t.name, String((e as Error).message).split(/\r?\n/)[0].slice(0, 140));
    } finally {
      await b?.close().catch(() => {});
    }
  }
}
let gpu: Engine | null = null;
try {
  gpu = await pickEngine('on');
} catch {
  if (wsl) fix.push('Chromium under WSL does not reach the card: run the studio from Windows itself (PowerShell)');
  else if (smi) fix.push(`Chromium reached no card although NVIDIA's driver is here: update the driver${win ? '' : ', and check `vulkaninfo --summary` lists the card'}; npm run doctor again`);
}
// with no NVIDIA card here, software is what this machine has, not a fault
line(gpu ? true : smi || wsl ? false : null, 'renders', gpu ? `on the card: ${gpu.renderer}` : 'in software (SwiftShader): every frame drawn by the CPU');

const voice = kokoroReady();
line(voice ? true : null, 'voice', voice ? `Kokoro in ${KOKORO}` : `no Kokoro yet (story shorts need it): npm run short -- setup`);

if (!process.argv.includes('--quick') && haveFull) {
  const film = arg('film', 'homework-machine');
  const scale = Number(arg('scale', '1'));
  console.log(`\ntiming ${film} at scale ${scale}: 30 frames from its middle, one worker`);
  const server = await devServer(undefined);
  const engines: [string, Engine][] = [...(gpu ? ([['card', gpu]] as [string, Engine][]) : []), ['software', await pickEngine('off')]];
  const ms: Record<string, number> = {};
  for (const [label, e] of engines) {
    const b = await chromium.launch({ headless: true, channel: e.channel, args: e.args });
    const errors: string[] = [];
    try {
      const page = await openPage(b, server.url, `film=${encodeURIComponent(film)}&rec=1&scale=${scale}`, [1920, 1920], errors);
      const dur = (await page.evaluate('window.__studio.dur')) as number;
      await page.evaluate(`window.__studio.skip(${Math.round(dur * 15)}, 1 / 30)`);
      for (let i = 0; i < 5; i++) await page.evaluate('window.__studio.next(1 / 30)');
      const t0 = Date.now();
      for (let i = 0; i < 30; i++) await page.evaluate('window.__studio.next(1 / 30)');
      ms[label] = (Date.now() - t0) / 30;
      line(true, label, `${ms[label].toFixed(0)} ms a frame · ${(1000 / ms[label]).toFixed(1)} frames a second · a 30 s film's frames in about ${((900 * ms[label]) / 1000).toFixed(0)} s`);
    } catch (err) {
      line(false, label, String(err).split(/\r?\n/)[0]);
    } finally {
      await b.close();
      for (const e2 of errors) console.log(`    ${e2}`);
    }
  }
  if (ms.card && ms.software) console.log(`    the card draws ${(ms.software / ms.card).toFixed(1)}× faster than software`);
  console.log(`    npm run record splits a render between ${defaultWorkers(!!gpu)} workers here (--workers N to try others)`);
  server.stop();
}

if (fix.length) {
  console.log('\nto fix:');
  for (const f of fix) console.log(`  - ${f}`);
} else console.log('\nnothing to fix');
process.exit(0);
