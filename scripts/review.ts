/**
 * Review a film without rendering it: its cut list, its problems, a still of any moment, every shot's first, middle
 * and last frame on one sheet, a frame's cost, frames pulled out of a rendered film, a rendered film's loudness,
 * and its lines as subtitles. Stills come from the Studio in headless Chromium, seeked and stepped half a second so
 * walkers face the way they walk.
 *
 *   npm run review -- check                          every film's problems (also run by npm test)
 *   npm run review -- shots the-glade                each shot's start, length and lens, each line's start and speaker
 *   npm run review -- cuts the-glade                 every shot: first, middle, last frame → out/the-glade-cuts.png
 *   npm run review -- cuts the-glade --from G3 --to G5
 *   npm run review -- stills the-glade --at 2,12.5 --cols 2
 *   npm run review -- clips homework-machine [--step 0.2] [--from 10 --to 20] [--allow a:b]   anyone into anyone, a prop or the ground
 *   npm run review -- bench the-glade --at 2,12 --gfx low      draw calls, triangles and ms a frame
 *   npm run review -- film out/the-glade.mp4 --at 3,10,20      frames out of a rendered film
 *   npm run review -- sound out/the-glade.mp4                  loudness and peak a second; silence and clipping flagged
 *   npm run review -- srt the-glade                            its lines as subtitles → out/the-glade-srt.srt
 *   npm run review -- poster the-glade [--at 12] [--scale 1.5] a full-size frame for an upload's thumbnail
 *   npm run review -- gif out/the-glade.mp4 --from 10 --to 14 [--width 480]   a looping GIF of a stretch
 *
 * `--url http://localhost:5173` uses a running dev server (else one is started). Needs ffmpeg on the PATH.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname } from 'node:path';
import { clipsIn, type Body, type Clip } from '../src/engine/clips';
import { filmProblems, frameSize } from '../src/engine/define';
import { lineTime } from '../src/engine/script';
import { arg, dataBytes, devServer, launchBrowser, openPage } from './lib/browser';
import { loadFilm, loadFilms } from './lib/films';

const [cmd, target] = process.argv.slice(2);
const EXT: Record<string, string> = { srt: 'srt', gif: 'gif' };
const out = arg('out', `out/${(target ?? 'review').replace(/.*\//, '').replace(/\.mp4$/, '')}-${cmd}.${EXT[cmd] ?? 'png'}`);
const cols = Number(arg('cols', '3'));
const USAGE = 'usage: npm run review -- check | shots|cuts|stills|clips|bench|srt|poster <film> [--at t,…] [--out f] | film <file.mp4> --at t,… | sound <file.mp4> | gif <file.mp4> --from a --to b';
/** A second quieter than this is silent; a peak over `HOT_DB` is too hot, one at full scale clips. */
const SILENT_DB = -50;
const HOT_DB = -1;

const mmss = (t: number) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
const times = () =>
  arg('at', '')
    .split(',')
    .filter(Boolean)
    .map(Number);

/** Tiles still images into one sheet, `c` across, each half size. */
function sheet(files: string[], w: number, h: number, c: number): void {
  mkdirSync(dirname(out), { recursive: true });
  const n = files.length;
  const layout = files.map((_, i) => `${(i % c) * w}_${Math.floor(i / c) * h}`).join('|');
  const inputs = files.flatMap((f) => ['-i', f]);
  const filter = n === 1 ? `scale=${Math.round(w / 2)}:-1` : `xstack=inputs=${n}:layout=${layout}:fill=black,scale=${Math.min(c, n) * Math.round(w / 2)}:-1`;
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...inputs, '-filter_complex', filter, '-frames:v', '1', out]);
  console.log(`${out} · ${n} frames, ${Math.ceil(n / c)} rows`);
}

/** Stills of a film at story times, stamped with each shot's name and time. */
async function stills(film: string, ts: number[], c: number): Promise<void> {
  const def = await loadFilm(film);
  const [w, h] = frameSize(def.aspect ?? '16:9', def.aspect === '9:16' ? 0.75 : 0.75);
  const server = await devServer(process.argv.includes('--url') ? arg('url', '') : undefined);
  const browser = await launchBrowser();
  const errors: string[] = [];
  const dir = out.replace(/\.png$/, '-frames');
  mkdirSync(dir, { recursive: true });
  try {
    const page = await openPage(browser, server.url, `film=${encodeURIComponent(film)}&rec=1&scale=0.75&burn=1`, [1920, 1920], errors);
    const files: string[] = [];
    for (const [i, t] of ts.entries()) {
      const url = (await page.evaluate(`(() => { window.__studio.seek(${Math.max(0, t - 0.5)}); window.__studio.skip(${t >= 0.5 ? 15 : Math.round(t * 30)}, 1 / 30); return window.__studio.frame(0); })()`)) as string;
      const f = `${dir}/${String(i).padStart(3, '0')}.jpg`;
      writeFileSync(f, dataBytes(url));
      files.push(f);
    }
    sheet(files, w, h, c);
  } finally {
    await browser.close();
    server.stop();
  }
  for (const e of errors) console.error(e);
}

/**
 * Every clip the camera sees, sampled every `step` s: people into people, into props, into the ground. Runs of the same
 * clip are joined into one span with its deepest point; `--allow a:b` passes a pair that is meant to touch (a hug).
 */
async function clips(film: string): Promise<number> {
  const def = await loadFilm(film);
  const s = def.script;
  const step = Number(arg('step', '0.2'));
  const from = Number(arg('from', '0'));
  const to = Math.min(s.dur, Number(arg('to', String(s.dur))));
  const allowed = new Set(arg('allow', '').split(',').filter(Boolean).flatMap((p) => [p, p.split(':').reverse().join(':')]));
  const server = await devServer(process.argv.includes('--url') ? arg('url', '') : undefined);
  const browser = await launchBrowser();
  const errors: string[] = [];
  const spans: (Clip & { from: number; to: number })[] = [];
  const open = new Map<string, Clip & { from: number; to: number }>();
  try {
    const page = await openPage(browser, server.url, `film=${encodeURIComponent(film)}&rec=1&scale=0.5`, [1920, 1920], errors);
    for (let t = from; t <= to + 1e-6; t += step) {
      const bodies = (await page.evaluate(`(() => { window.__studio.seek(${Math.max(0, t - 0.1)}); window.__studio.skip(${t >= 0.1 ? 3 : 0}, 1 / 30); return window.__studio.bodies(); })()`)) as Body[];
      for (const c of clipsIn(bodies)) {
        if (allowed.has(`${c.a}:${c.b}`)) continue;
        const key = `${c.kind}|${c.a}|${c.b}`;
        const run = open.get(key);
        if (run && t - run.to <= step * 1.6) {
          run.to = t;
          if (c.depth > run.depth) Object.assign(run, { depth: c.depth, parts: c.parts });
        } else {
          const span = { ...c, from: t, to: t };
          spans.push(span);
          open.set(key, span);
        }
      }
    }
  } finally {
    await browser.close();
    server.stop();
  }
  for (const e of errors) console.error(e);
  const shotAt = (t: number) => [...s.shots].reverse().find((sh) => sh.at <= t + 1e-6)?.name ?? '';
  const into = { ground: 'into the ground', person: 'into', prop: 'into' };
  console.log(`${def.title}: ${spans.length ? `${spans.length} clip${spans.length > 1 ? 's' : ''}` : 'no clips'} (every ${step} s, ${mmss(from)} to ${mmss(to)})`);
  for (const c of spans.sort((a, b) => a.from - b.from))
    console.log(`  ${mmss(c.from)}–${mmss(c.to)}  ${shotAt(c.from).padEnd(28)} ${c.a} ${into[c.kind]}${c.kind === 'ground' ? '' : ` ${c.b}`}  ${(c.depth * 100).toFixed(0)} cm  (${c.parts})`);
  return spans.length;
}

if (cmd === 'check') {
  let bad = 0;
  for (const f of await loadFilms()) {
    const p = filmProblems(f);
    bad += p.length;
    console.log(`${p.length ? 'FAIL' : 'ok  '}  ${f.id}${p.map((x) => `\n      ${x}`).join('')}`);
  }
  process.exit(bad ? 1 : 0);
} else if (cmd === 'clips') {
  process.exit((await clips(target)) ? 1 : 0);
} else if (cmd === 'shots') {
  const f = await loadFilm(target);
  const s = f.script;
  console.log(`${f.title} · ${f.aspect ?? '16:9'} · ${mmss(s.dur)}`);
  s.shots.forEach((sh, i) => {
    const end = i + 1 < s.shots.length ? s.shots[i + 1].at : s.dur;
    console.log(`  ${sh.name.padEnd(36)} ${mmss(sh.at).padStart(7)}  ${(end - sh.at).toFixed(1).padStart(4)} s  lens ${sh.cam[0].fov ?? 40}°${sh.set ? `  on ${sh.set}` : ''}`);
  });
  for (const l of s.lines) {
    const d = f.lines?.[l.id];
    console.log(`  ${(d?.by ?? '?').padEnd(10)} ${mmss(l.at).padStart(7)}  ${(l.dur ?? lineTime(d?.text ?? '')).toFixed(1).padStart(4)} s  ${(d?.text ?? '').split('|').join('')}`);
  }
} else if (cmd === 'cuts') {
  const s = (await loadFilm(target)).script;
  const from = arg('from', '');
  const to = arg('to', '');
  let on = !from;
  const ts: number[] = [];
  s.shots.forEach((sh, i) => {
    const id = sh.name.split(' ')[0];
    if (id === from) on = true;
    if (on) {
      const end = i + 1 < s.shots.length ? s.shots[i + 1].at : s.dur;
      ts.push(sh.at + 0.1, (sh.at + end) / 2, Math.max(sh.at + 0.1, end - 0.1));
    }
    if (id === to) on = false;
  });
  await stills(target, ts, 3);
} else if (cmd === 'stills') {
  await stills(target, times(), cols);
} else if (cmd === 'bench') {
  const server = await devServer(process.argv.includes('--url') ? arg('url', '') : undefined);
  const browser = await launchBrowser();
  const errors: string[] = [];
  try {
    const page = await openPage(browser, server.url, `film=${encodeURIComponent(target)}&rec=1&gfx=${arg('gfx', 'low')}`, [1920, 1920], errors);
    for (const t of times()) {
      const r = (await page.evaluate(`window.__studio.bench(${t}, 6)`)) as { calls: number; triangles: number; ms: number };
      console.log(`t ${t.toFixed(1).padStart(6)}  calls ${String(r.calls).padStart(4)}  triangles ${String(r.triangles).padStart(7)}  ${r.ms.toFixed(1)} ms`);
    }
  } finally {
    await browser.close();
    server.stop();
  }
  for (const e of errors) console.error(e);
} else if (cmd === 'film') {
  const dir = out.replace(/\.png$/, '-frames');
  mkdirSync(dir, { recursive: true });
  const probe = execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', target]).toString().trim().split(',').map(Number);
  const [w, h] = [Math.round(probe[0] / 2) * 2, Math.round(probe[1] / 2) * 2];
  const files = times().map((t, i) => {
    const f = `${dir}/${String(i).padStart(3, '0')}.jpg`;
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String(t), '-i', target, '-frames:v', '1', f]);
    return f;
  });
  sheet(files, w, h, cols);
} else if (cmd === 'sound') {
  // the film's sound as floats at its own rate, a second at a time; the left channel as it is
  const rate = 48000;
  const pcm = execFileSync('ffmpeg', ['-v', 'error', '-i', target, '-vn', '-af', 'pan=mono|c0=c0', '-ar', String(rate), '-f', 'f32le', '-'], { maxBuffer: 1 << 30 });
  const x = new Float32Array(pcm.buffer.slice(pcm.byteOffset, pcm.byteOffset + pcm.byteLength));
  const db = (v: number) => 20 * Math.log10(v + 1e-9);
  let silent = 0;
  let hot = 0;
  let clipped = 0;
  let loud = -Infinity;
  for (let i = 0; i * rate < x.length; i++) {
    const a = i * rate;
    const b = Math.min(x.length, a + rate);
    let sum = 0;
    let peak = 0;
    for (let k = a; k < b; k++) {
      const v = Math.abs(x[k]);
      sum += v * v;
      if (v > peak) peak = v;
    }
    const rms = db(Math.sqrt(sum / Math.max(1, b - a)));
    const pk = db(peak);
    loud = Math.max(loud, pk);
    const flag = rms < SILENT_DB ? '  SILENT' : pk >= 0 ? '  CLIPS' : pk > HOT_DB ? '  HOT' : '';
    if (rms < SILENT_DB) silent++;
    if (pk > HOT_DB) hot++;
    if (pk >= 0) clipped++;
    console.log(`${mmss(i).padStart(7)}  ${rms.toFixed(1).padStart(6)} dB  peak ${pk.toFixed(1).padStart(6)}  ${'#'.repeat(Math.max(0, Math.round((rms + 60) / 1.5)))}${flag}`);
  }
  mkdirSync(dirname(out), { recursive: true });
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', target, '-filter_complex', 'showwavespic=s=1600x240:colors=#7ab0ff', '-frames:v', '1', out]);
  console.log(`${Math.ceil(x.length / rate)} s · silent ${silent} · over ${HOT_DB} dB ${hot} · clipping ${clipped} · loudest peak ${loud.toFixed(1)} dB · waveform ${out}`);
} else if (cmd === 'srt') {
  // the lines as subtitles, timed as the film shows them (story time: a film with slow motion drifts after it)
  const f = await loadFilm(target);
  const ts = (t: number) => {
    const ms = Math.round(t * 1000);
    const p = (n: number, w = 2) => String(n).padStart(w, '0');
    return `${p(Math.floor(ms / 3600000))}:${p(Math.floor(ms / 60000) % 60)}:${p(Math.floor(ms / 1000) % 60)},${p(ms % 1000, 3)}`;
  };
  const speakers = { ...f.cast, ...f.speakers } as Record<string, { name?: string }>;
  const srt = f.script.lines
    .map((l, i) => {
      const d = f.lines?.[l.id];
      const text = (d?.text ?? '').split('|').join('');
      const who = l.who ?? speakers[d?.by ?? '']?.name ?? '';
      return `${i + 1}\n${ts(l.at)} --> ${ts(l.at + (l.dur ?? lineTime(d?.text ?? '')))}\n${who ? `${who}: ` : ''}${text}\n`;
    })
    .join('\n');
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, srt);
  console.log(`${out} · ${f.script.lines.length} lines${f.script.warps.length ? ' (the film has slow motion: times after it are story time)' : ''}`);
} else if (cmd === 'poster') {
  const def = await loadFilm(target);
  const at = Number(arg('at', String(def.poster ?? def.script.dur / 3)));
  const server = await devServer(process.argv.includes('--url') ? arg('url', '') : undefined);
  const browser = await launchBrowser();
  const errors: string[] = [];
  try {
    const page = await openPage(browser, server.url, `film=${encodeURIComponent(target)}&rec=1&scale=${arg('scale', '1.5')}`, [1920, 1920], errors);
    const url = (await page.evaluate(`(() => { window.__studio.seek(${Math.max(0, at - 0.5)}); window.__studio.skip(${at >= 0.5 ? 15 : Math.round(at * 30)}, 1 / 30); return window.__studio.frame(0, 0.97); })()`)) as string;
    mkdirSync(dirname(out), { recursive: true });
    const jpg = out.replace(/\.png$/, '.jpg');
    writeFileSync(jpg, dataBytes(url));
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', jpg, out]);
    console.log(`${out} · ${def.title} at ${at} s`);
  } finally {
    await browser.close();
    server.stop();
  }
  for (const e of errors) console.error(e);
} else if (cmd === 'gif') {
  // two passes: a palette from the stretch, then the GIF in it
  const from = arg('from', '0');
  const to = arg('to', String(Number(from) + 4));
  const width = arg('width', '480');
  const fps = arg('fps', '15');
  const vf = `fps=${fps},scale=${width}:-1:flags=lanczos`;
  mkdirSync(dirname(out), { recursive: true });
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', from, '-to', to, '-i', target, '-vf', `${vf},split[a][b];[a]palettegen=max_colors=128[p];[b][p]paletteuse=dither=bayer:bayer_scale=4`, '-loop', '0', out]);
  console.log(`${out} · ${from}–${to} s at ${width} px, ${fps} fps`);
} else {
  console.error(USAGE);
  process.exit(1);
}
