/**
 * Make a story short: from its lines to an MP4 with voices, music and sound gags. A short is a film in films/ made
 * with `defineShort` (src/shorts). Each step's files go to out/shorts/<id>/.
 *
 *   npm run short -- setup                 once: the Kokoro voice model and a Python for it (scripts/shorts/kokoro.ts)
 *   npm run short -- new <id>              a new short in films/private/<id>.ts from a template, and its empty voiced file
 *   npm run short -- list                  the shorts, their length and lines
 *   npm run short -- voice <id>            every line spoken by Kokoro (a WAV a line) and each word's time into
 *                                          films/voiced/<id>.json (films/private/voiced/ for a short in films/private/),
 *                                          which times the film; again after any line changes
 *   npm run short -- render <id>           the frames, 720×1280 at 30 fps (npm run record, no sound); --scale 1.5 for
 *                                          1080×1920, and record's --gpu, --workers, --encoder, --fps, --gfx, --burn
 *   npm run short -- mix <id>              the voices, music and effects (scripts/shorts/mix.py) under the frames:
 *                                          out/shorts/<id>.mp4 at -14 LUFS
 *   npm run short -- all <id>              voice, render, mix
 *   npm run short -- sheet <id>            the finished film at a frame a second on one image (out/shorts/<id>-sheet.jpg),
 *                                          and its loudness: the check after a render
 *   npm run short -- lines|timeline <id>   what the voice reads / what the mix reads, as JSON
 *
 * The voice and the mix run in the Python `setup` makes (KOKORO_DIR, default ~/.cache/shorts-kokoro).
 * `--url http://localhost:5173` renders through a running dev server. Never edit src/ or films/ while a render runs.
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';
import { airTrack, foley, isShort, type ShortFilm } from '../src/shorts/short';
import { loadFilms } from './lib/films';
import { KOKORO, kokoroReady, setupKokoro, venvPython } from './shorts/kokoro';

const [cmd, id] = process.argv.slice(2);
const py = venvPython();
const argOf = (name: string, def: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : def;
};
const run = (bin: string, args: string[]) => execFileSync(bin, args, { stdio: 'inherit' });
// another of the scripts, in this Node with tsx: no npx, which Windows only starts through a shell
const script = (file: string, args: string[]) => spawnSync(process.execPath, ['--import', 'tsx', file, ...args], { stdio: 'inherit' });
const needKokoro = () => {
  if (!kokoroReady()) throw new Error(`no Kokoro in ${KOKORO}: run npm run short -- setup`);
};
// the recorder's options a render passes on
const RENDER_FLAGS = ['url', 'scale', 'fps', 'gfx', 'gpu', 'workers', 'encoder', 'seed'];

if (cmd === 'setup') {
  setupKokoro(id ?? KOKORO);
  process.exit(0);
}
if (cmd === 'new') {
  if (!id || !/^[a-z0-9][a-z0-9-]*$/.test(id)) throw new Error('usage: npm run short -- new <id> (lowercase letters, digits, dashes)');
  process.exit(script('scripts/new-film.ts', [id, '--story']).status ?? 1);
}

const shorts = (await loadFilms()).filter(isShort) as ShortFilm[];
if (cmd === 'list') {
  for (const s of shorts) console.log(`${s.id.padEnd(22)} ${s.script.dur.toFixed(1).padStart(5)} s  ${String(s.short.lines.length).padStart(3)} lines  ${s.title}`);
  process.exit(0);
}
const short = shorts.find((s) => s.id === id);
if (!short) {
  console.error(`usage: npm run short -- setup | new <id> | list | voice|render|mix|all|sheet|lines|timeline <id>  (shorts: ${shorts.map((s) => s.id).join(', ') || 'none yet'})`);
  process.exit(1);
}
const dir = `out/shorts/${short.id}`;
mkdirSync(dir, { recursive: true });

function lines(): string {
  const s = short!.short;
  const out = s.lines.map((l) => {
    const sp = s.speakers[l.who];
    if (!sp) throw new Error(`line ${l.id}: no speaker '${l.who}'`);
    return { id: l.id, voice: sp.voice, lang: sp.lang, speed: sp.speed ?? 1, pitch: sp.pitch ?? 0, whisper: sp.whisper ?? false, text: l.text, say: l.say };
  });
  const file = `${dir}/lines.json`;
  writeFileSync(file, JSON.stringify(out, null, 1));
  console.log(`${file} · ${out.length} lines`);
  return file;
}

function voice(): void {
  needKokoro();
  const file = lines();
  // a short about real people keeps its word times beside it in films/private/ (they hold its words, names and all)
  const voiced = existsSync(`films/private/${short!.id}.ts`) ? 'films/private/voiced' : 'films/voiced';
  mkdirSync(voiced, { recursive: true });
  run(py, ['-I', '-X', 'utf8', 'scripts/shorts/voice.py', file, `${dir}/voice`, `${voiced}/${short!.id}.json`, '--kokoro', KOKORO]);
}

function timeline(): string {
  // the plan as the voices now time it (a fresh load: `voice` may have just rewritten them)
  const p = short!.short.planned;
  const file = `${dir}/timeline.json`;
  // each place's background sound under its shots, and a swish where the story jumps to a new place
  const { air, swishes } = airTrack(short!.short);
  // and footsteps under whoever walks near the camera
  const steps = foley(short!.short);
  writeFileSync(file, JSON.stringify({ id: p.id, dur: p.dur, voices: p.voices, sounds: [...p.sounds, ...swishes, ...steps].sort((a, b) => a.at - b.at), music: p.music, air }, null, 1));
  console.log(`${file} · ${p.dur.toFixed(1)} s, ${p.voices.length} lines, ${p.sounds.length} sounds, ${steps.length} steps, ${p.music.length} music cues`);
  return file;
}

function render(): void {
  const pass = RENDER_FLAGS.flatMap((f) => (process.argv.includes(`--${f}`) ? [`--${f}`, argOf(f, '')] : []));
  const r = script('scripts/record.ts', ['--film', short!.id, '--no-audio', '--out', dir, ...pass, ...(process.argv.includes('--burn') ? ['--burn'] : [])]);
  if (r.status !== 0) throw new Error('render failed');
}

function mix(): void {
  needKokoro();
  const t = timeline();
  const wav = `${dir}/mix.wav`;
  run(py, ['-I', '-X', 'utf8', 'scripts/shorts/mix.py', t, `${dir}/voice`, wav]);
  const video = `${dir}/${short!.id}.mp4`;
  if (!existsSync(video)) throw new Error(`no frames yet: npm run short -- render ${short!.id}`);
  const out = `out/shorts/${short!.id}.mp4`;
  // loud enough for a phone's speaker (a short's -14 LUFS), peaks a little under full scale
  run('ffmpeg', ['-y', '-loglevel', 'error', '-i', video, '-i', wav, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11,alimiter=limit=0.79:level=disabled', '-ar', '48000', '-c:a', 'aac', '-b:a', '160k', '-shortest', '-movflags', '+faststart', out]);
  console.log(`film ${out}`);
}

/** The finished film at a frame a second on one sheet, and its loudness: what to look at after a render. */
function sheet(): void {
  const film = `out/shorts/${short!.id}.mp4`;
  if (!existsSync(film)) throw new Error(`no film yet: npm run short -- all ${short!.id}`);
  const dur = Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', film]).toString());
  const cols = 10;
  const rows = Math.ceil(dur / cols);
  const out = `out/shorts/${short!.id}-sheet.jpg`;
  run('ffmpeg', ['-y', '-loglevel', 'error', '-i', film, '-vf', `fps=1,scale=180:-1,tile=${cols}x${rows}`, '-frames:v', '1', out]);
  console.log(`${out} · ${Math.ceil(dur)} frames, a second apart, ${cols} a row`);
  if (script('scripts/review.ts', ['sound', film, '--out', `out/shorts/${short!.id}-wave.png`]).status !== 0) throw new Error('the sound check failed');
}

try {
  if (cmd === 'lines') lines();
  else if (cmd === 'voice') voice();
  else if (cmd === 'timeline') timeline();
  else if (cmd === 'render') render();
  else if (cmd === 'mix') mix();
  else if (cmd === 'sheet') sheet();
  else if (cmd === 'all') {
    voice();
    // the voices just changed: the plan's times come from them, so render and mix in a fresh process
    const again = (step: string) => script('scripts/short.ts', [step, short.id, ...process.argv.slice(4)]);
    if (again('render').status !== 0) throw new Error('render failed');
    if (again('mix').status !== 0) throw new Error('mix failed');
  } else throw new Error(`unknown step '${cmd}'`);
} catch (e) {
  console.error(`FAIL  ${(e as Error).message}`);
  process.exit(1);
}
