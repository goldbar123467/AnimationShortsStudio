/**
 * Render a film to an MP4 with its sound. The Studio runs in headless Chromium and is stepped one frame at a time
 * at a fixed rate, so a slow software renderer still makes a smooth film; each frame is drawn with its overlay and
 * saved, then ffmpeg joins them. The sound comes from a second pass that plays the film in real time with its sound
 * on and records it, laid under the frames and brought to -16 LUFS. Slow motion lengthens the film: frames run
 * until the story reaches its end.
 *
 *   npm run record -- --film the-glade                     1280×720 (or 720×1280 for a Short) at 30 fps → out/the-glade.mp4
 *   npm run record -- --film the-glade --scale 1.5         1080p (1920×1080; a Short 1080×1920)
 *   npm run record -- --film the-glade --burn --no-audio   a review copy: each frame stamped with its shot and time
 *   npm run record -- --film the-glade --sound-only        the sound again over the frames already rendered
 *   npm run record -- --film the-glade --resume 300        keep frames before 300 and render on from there
 *   npm run record -- --film the-glade --from 10 --to 20   a stretch (frames only)
 *   --fps 24|30|60   --gfx low   --out <dir>   --url http://localhost:5173 (a running dev server)
 *
 * Needs ffmpeg on the PATH and Playwright's Chromium. Frames go to <out>/<id>-frames/ (delete them after).
 * A sound track that peaks under -60 dB fails the run: a muted page records silence.
 */
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';
import { arg, dataBytes, devServer, launchBrowser, openPage } from './lib/browser';
import { loadFilm, realLength } from './lib/films';

const film = arg('film', process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : '');
if (!film) {
  console.error('usage: npm run record -- --film <id> [--scale 1.5] [--fps 30] [--burn] [--no-audio] [--out out]');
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
// a story short's sound is its own (voices, music, effects): `npm run short -- mix` lays it under these frames
const isShortFilm = !!(await loadFilm(film).catch(() => null) as { short?: unknown } | null)?.short;
if (isShortFilm && !process.argv.includes('--no-audio')) console.log(`${film} is a story short: frames only here; npm run short -- all ${film} makes its sound`);
const withAudio = !process.argv.includes('--no-audio') && !isShortFilm && from === 0 && to >= 9999;

const S = 'window.__studio';

mkdirSync(out, { recursive: true });
const server = await devServer(process.argv.includes('--url') ? arg('url', '') : undefined);
const browser = await launchBrowser(['--autoplay-policy=no-user-gesture-required']);
const errors: string[] = [];
let failed = false;
try {
  const page = await openPage(browser, server.url, `film=${encodeURIComponent(film)}&rec=1&scale=${scale}&gfx=${arg('gfx', 'high')}${burn ? '&burn=1' : ''}`, [1920, 1920], errors);
  const dur = (await page.evaluate(`${S}.dur`)) as number;
  const id = `${film}${burn ? '-burn' : ''}`;
  const dir = `${out}/${id}-frames`;
  mkdirSync(dir, { recursive: true });
  if (from > 0) await page.evaluate(`${S}.seek(${from})`);
  const end = Math.min(dur, to);
  // slow motion makes the film longer than the script: frames run until the story reaches the end
  const most = Math.ceil((end - from) * fps * 4) + fps;
  const t0 = Date.now();
  let frames = soundOnly ? readdirSync(dir).filter((f) => f.endsWith('.jpg')).length : 0;
  if (soundOnly && !frames) throw new Error(`--sound-only needs the frames in ${dir}`);
  if (!soundOnly && resume > 0) await page.evaluate(`${S}.skip(${resume - 1}, ${1 / fps})`);
  for (let i = resume; !soundOnly && i < most; i++) {
    const url = (await page.evaluate(`${S}.frame(${i === 0 ? 0 : 1 / fps})`)) as string;
    writeFileSync(`${dir}/f${String(i).padStart(5, '0')}.jpg`, dataBytes(url));
    const t = (await page.evaluate(`${S}.t`)) as number;
    if (i % (fps * 5) === 0) console.log(`frame ${i} · ${t.toFixed(1)} of ${end.toFixed(1)} s · ${((Date.now() - t0) / 1000).toFixed(0)} s so far`);
    frames = i + 1;
    if (t >= end) break;
  }
  const file = `${out}/${id}.mp4`;
  let sound: string | null = null;
  if (withAudio) {
    console.log(`sound: playing the film through in real time (${realLength((await loadFilm(film)).script).toFixed(0)} s)`);
    const pass = (await page.evaluate(`${S}.audioPass()`)) as { sound: string; real: number; story: number };
    // the pass must run in real time, or the sound drifts off its frames; slow motion makes the film longer than its story
    const want = realLength((await loadFilm(film)).script);
    if (pass.real > want * 1.03 + 0.5) throw new Error(`the sound pass ran slow: ${want.toFixed(1)} s of film took ${pass.real.toFixed(1)} s`);
    sound = `${out}/${id}-sound.webm`;
    writeFileSync(sound, Buffer.from(pass.sound, 'base64'));
    const probe = spawnSync('ffmpeg', ['-hide_banner', '-i', sound, '-af', 'volumedetect', '-f', 'null', '-'], { encoding: 'utf8' });
    const peak = Number(/max_volume: (-?[\d.]+) dB/.exec(probe.stderr)?.[1] ?? -Infinity);
    if (!(peak > -60)) throw new Error(`the sound track is silent (peak ${peak} dB)`);
    console.log(`sound: ${want.toFixed(1)} s of film in ${pass.real.toFixed(1)} s, peak ${peak} dB`);
  }
  const video = ['-framerate', String(fps), '-i', `${dir}/f%05d.jpg`];
  const audioIn = sound ? ['-i', sound] : [];
  // to a film's loudness (EBU R128, -16 LUFS), then a limiter 3 dB under full scale: the AAC encode adds near 2 dB on
  // sharp hits, and a film's peaks stay under -1 dB
  const audioOut = sound ? ['-af', 'loudnorm=I=-16:TP=-1.5:LRA=11,alimiter=limit=0.71:level=disabled', '-ar', '48000', '-c:a', 'aac', '-b:a', '192k', '-shortest'] : [];
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...video, ...audioIn, '-frames:v', String(frames), '-c:v', 'libx264', '-preset', 'medium', '-crf', '19', '-pix_fmt', 'yuv420p', ...audioOut, '-movflags', '+faststart', file], { stdio: 'inherit' });
  console.log(`${file} · ${frames} frames · ${(frames / fps).toFixed(1)} s`);
} catch (err) {
  failed = true;
  console.error(`FAIL  ${String(err)}`);
} finally {
  await browser.close();
  server.stop();
}
for (const e of errors) console.error(e);
process.exit(failed || errors.length ? 1 : 0);
