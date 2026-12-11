/**
 * Render a film to an MP4 with its sound. The Studio runs in headless Chromium and is stepped one frame at a time
 * at a fixed rate, so a slow renderer still makes a smooth film; each frame is drawn with its overlay and saved,
 * then ffmpeg joins them. The sound comes from a second pass that plays the film in real time with its sound on and
 * records it, laid under the frames and brought to -16 LUFS. Slow motion lengthens the film: frames run until the
 * story reaches its end.
 *
 * Chromium draws on the graphics card when one answers (scripts/lib/browser.ts), and the frames are split between
 * workers, each its own Chromium that skips to its stretch: a render's random numbers are seeded by the step, so the
 * stretches meet without a seam. ffmpeg encodes on the card with NVENC when it can (scripts/lib/encode.ts).
 *
 *   npm run record -- --film the-glade                     1280×720 (or 720×1280 for a Short) at 30 fps → out/the-glade.mp4
 *   npm run record -- --film the-glade --scale 1.5         1080p (1920×1080; a Short 1080×1920)
 *   npm run record -- --film the-glade --burn --no-audio   a review copy: each frame stamped with its shot and time
 *   npm run record -- --film the-glade --sound-only        the sound again over the frames already rendered
 *   npm run record -- --film the-glade --resume 300        keep frames before 300 and render on from there
 *   npm run record -- --film the-glade --from 10 --to 20   a stretch (frames only, one worker)
 *   --gpu auto|on|off   --workers N   --encoder auto|nvenc|x264   --fps 24|30|60   --gfx low   --seed N
 *   --out <dir>   --url http://localhost:5173 (a running dev server)
 *
 * Workers: in software one a CPU thread, on a card one for two threads; at most 6, and 1.5 GB of memory each.
 * Needs ffmpeg on the PATH and Playwright's Chromium. Frames go to <out>/<id>-frames/ (delete them after).
 * A sound track that peaks under -60 dB fails the run: a muted page records silence.
 */
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';
import { arg, dataBytes, defaultWorkers, devServer, engine, engineLine, launchBrowser, openPage, type Browser, type Page } from './lib/browser';
import { pickEncoder } from './lib/encode';
import { loadFilm, realLength } from './lib/films';

const film = arg('film', process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : '');
if (!film) {
  console.error('usage: npm run record -- --film <id> [--scale 1.5] [--fps 30] [--burn] [--no-audio] [--gpu auto|on|off] [--workers N] [--out out]');
  process.exit(1);
}
const scale = Number(arg('scale', '1'));
const fps = Number(arg('fps', '30'));
const out = arg('out', 'out');
const from = Number(arg('from', '0'));
const to = Number(arg('to', '9999'));
const soundOnly = process.argv.includes('--sound-only');
const resume = Number(arg('resume', '0'));
const burn = process.argv.includes('--burn');
const seed = Number(arg('seed', '1'));
const def = await loadFilm(film);
// a story short's sound is its own (voices, music, effects): `npm run short -- mix` lays it under these frames
const isShortFilm = !!(def as { short?: unknown }).short;
if (isShortFilm && !process.argv.includes('--no-audio')) console.log(`${film} is a story short: frames only here; npm run short -- all ${film} makes its sound`);
const withAudio = !process.argv.includes('--no-audio') && !isShortFilm && from === 0 && to >= 9999;

const S = 'window.__studio';
const dt = 1 / fps;
const query = `film=${encodeURIComponent(film)}&rec=1&scale=${scale}&gfx=${arg('gfx', 'high')}&seed=${seed}${burn ? '&burn=1' : ''}`;
const VIEW: [number, number] = [1920, 1920];
const name = (dir: string, i: number) => `${dir}/f${String(i).padStart(5, '0')}.jpg`;

mkdirSync(out, { recursive: true });
const server = await devServer(process.argv.includes('--url') ? arg('url', '') : undefined);
const eng = await engine().catch((e: Error) => {
  console.error(`FAIL  ${e.message}`);
  server.stop();
  process.exit(1);
});
console.log(engineLine(eng));
const browsers: Browser[] = [await launchBrowser(['--autoplay-policy=no-user-gesture-required'])];
const errors: string[] = [];
let failed = false;
try {
  const page = await openPage(browsers[0], server.url, query, VIEW, errors);
  const dur = (await page.evaluate(`${S}.dur`)) as number;
  const id = `${film}${burn ? '-burn' : ''}`;
  const dir = `${out}/${id}-frames`;
  mkdirSync(dir, { recursive: true });
  const end = Math.min(dur, to);
  let frames: number;
  if (soundOnly) {
    frames = readdirSync(dir).filter((f) => f.endsWith('.jpg')).length;
    if (!frames) throw new Error(`--sound-only needs the frames in ${dir}`);
  } else frames = await renderFrames(page, dir, end);

  const file = `${out}/${id}.mp4`;
  let sound: string | null = null;
  if (withAudio) {
    const want = realLength(def.script);
    console.log(`sound: playing the film through in real time (${want.toFixed(0)} s)`);
    const pass = (await page.evaluate(`${S}.audioPass()`)) as { sound: string; real: number; story: number };
    // the pass must run in real time, or the sound drifts off its frames; slow motion makes the film longer than its story
    if (pass.real > want * 1.03 + 0.5) throw new Error(`the sound pass ran slow: ${want.toFixed(1)} s of film took ${pass.real.toFixed(1)} s`);
    sound = `${out}/${id}-sound.webm`;
    writeFileSync(sound, Buffer.from(pass.sound, 'base64'));
    const probe = spawnSync('ffmpeg', ['-hide_banner', '-i', sound, '-af', 'volumedetect', '-f', 'null', '-'], { encoding: 'utf8' });
    const peak = Number(/max_volume: (-?[\d.]+) dB/.exec(probe.stderr)?.[1] ?? -Infinity);
    if (!(peak > -60)) throw new Error(`the sound track is silent (peak ${peak} dB)`);
    console.log(`sound: ${want.toFixed(1)} s of film in ${pass.real.toFixed(1)} s, peak ${peak} dB`);
  }
  const enc = pickEncoder();
  console.log(`encoding with ${enc.name === 'nvenc' ? 'NVENC on the GPU' : `x264 on the CPU${enc.why ? ` (NVENC: ${enc.why})` : ''}`}`);
  const video = ['-framerate', String(fps), '-i', `${dir}/f%05d.jpg`];
  const audioIn = sound ? ['-i', sound] : [];
  // to a film's loudness (EBU R128, -16 LUFS), then a limiter 3 dB under full scale: the AAC encode adds near 2 dB on
  // sharp hits, and a film's peaks stay under -1 dB
  const audioOut = sound ? ['-af', 'loudnorm=I=-16:TP=-1.5:LRA=11,alimiter=limit=0.71:level=disabled', '-ar', '48000', '-c:a', 'aac', '-b:a', '192k', '-shortest'] : [];
  const t0 = Date.now();
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...video, ...audioIn, '-frames:v', String(frames), ...enc.args, ...audioOut, '-movflags', '+faststart', file], { stdio: 'inherit' });
  console.log(`${file} · ${frames} frames · ${(frames / fps).toFixed(1)} s · encoded in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
} catch (err) {
  failed = true;
  console.error(`FAIL  ${String(err)}`);
} finally {
  await Promise.all(browsers.map((b) => b.close().catch(() => {})));
  server.stop();
}
for (const e of errors) console.error(e);
process.exit(failed || errors.length ? 1 : 0);

/** How many workers: --workers, else `defaultWorkers` for what draws the frames. */
function workerCount(): number {
  const asked = arg('workers', process.env.STUDIO_WORKERS ?? 'auto');
  if (asked === 'auto') return defaultWorkers(eng.gpu);
  const n = Math.floor(Number(asked));
  if (!(n >= 1)) throw new Error(`--workers ${asked}: a whole number from 1`);
  return n;
}

/**
 * Every frame from `resume` on into `dir`, split into stretches, one a worker; the count of frames the film has.
 * The film's length in frames is known only once a page's story time reaches `end` (slow motion stretches it), so
 * the stretches are cut on an estimate and the last runs on until the end; a worker stops once any finds it.
 */
async function renderFrames(page: Page, dir: string, end: number): Promise<number> {
  const whole = from === 0 && to >= 9999;
  const most = Math.ceil((end - from) * fps * 4) + fps;
  const estimate = whole ? Math.ceil(realLength(def.script) * fps) + 1 : most;
  // at least two seconds of film a worker: a Chromium takes a few seconds to open
  const n = whole ? Math.max(1, Math.min(workerCount(), Math.floor((estimate - resume) / (fps * 2)))) : 1;
  const cuts = Array.from({ length: n + 1 }, (_, k) => (k === n ? most : resume + Math.round((k * (estimate - resume)) / n)));
  let endAt = Infinity;
  let done = 0;
  let stop = false;
  const t0 = Date.now();
  const left = Math.max(1, Math.min(estimate, most) - resume);
  console.log(`${n} worker${n > 1 ? 's' : ''} · about ${left} frames from ${resume}`);
  const tick = setInterval(() => {
    const s = (Date.now() - t0) / 1000;
    const rate = done / s;
    console.log(`frames ${done} of about ${left} · ${rate.toFixed(1)} a second · ${rate > 0 ? Math.max(0, (left - done) / rate).toFixed(0) : '?'} s left`);
  }, 5000);

  const work = async (p: Page, a: number, b: number) => {
    if (from > 0) await p.evaluate(`${S}.seek(${from})`);
    if (a > 0) await p.evaluate(`${S}.skip(${a - 1}, ${dt})`);
    for (let i = a; i < b && i <= endAt && !stop; i++) {
      const f = (await p.evaluate(`${S}.next(${i === 0 ? 0 : dt})`)) as { jpeg: string; t: number };
      writeFileSync(name(dir, i), dataBytes(f.jpeg));
      done++;
      if (f.t >= end) {
        endAt = Math.min(endAt, i);
        return;
      }
    }
  };
  const open = async (k: number): Promise<Page> => {
    if (k === 0) return page;
    const b = await launchBrowser();
    browsers.push(b);
    return openPage(b, server.url, query, VIEW, errors);
  };
  try {
    await Promise.all(
      cuts.slice(0, -1).map(async (a, k) => {
        try {
          await work(await open(k), a, cuts[k + 1]);
        } catch (e) {
          stop = true;
          throw e;
        }
      }),
    );
  } finally {
    clearInterval(tick);
  }
  const frames = Number.isFinite(endAt) ? endAt + 1 : most;
  // frames past the end (a stretch that began after it, or an older, longer render) would join the film
  for (const f of readdirSync(dir)) {
    const m = /^f(\d+)\.jpg$/.exec(f);
    if (m && Number(m[1]) >= frames) rmSync(`${dir}/${f}`);
  }
  const s = (Date.now() - t0) / 1000;
  console.log(`${frames - resume} frames in ${s.toFixed(0)} s · ${((frames - resume) / s).toFixed(1)} a second · ${(((frames - resume) / fps / s) * 60).toFixed(0)} s of film a minute`);
  return frames;
}
