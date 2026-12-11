/**
 * A story short's voice (src/shorts): Kokoro-82M v1.0 (Apache-2.0, hexgrad), an open text-to-speech model, and its
 * 28 English voices, in a folder outside the repo (KOKORO_DIR, default ~/.cache/shorts-kokoro), with a Python venv
 * that runs it (kokoro-onnx, MIT). The weights come through npm, so the registry npm already uses is all it needs:
 *
 *   kokoro-q8-shards@1.0.0          onnx-community's model_quantized.onnx in 6 pieces, joined and checked by its sha256
 *   @beatsheet/voice-kokoro@0.3.0   the voice files (voices/*.bin, byte-identical to onnx-community's), each checked
 *                                   against the package's SHA256SUMS, whose own sha256 is pinned here
 *
 * Nothing in the downloads is run: only their data files are read. Works on Windows, Linux and macOS; a Python
 * 3.10 to 3.13 (PYTHON names one) makes the venv.
 */
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';

const MODEL = { pack: 'kokoro-q8-shards@1.0.0', tgz: 'kokoro-q8-shards-1.0.0.tgz', sha256: 'fbae9257e1e05ffc727e951ef9b9c98418e6d79f1c9b6b13bd59f5c9028a1478' };
const VOICES = { pack: '@beatsheet/voice-kokoro@0.3.0', tgz: 'beatsheet-voice-kokoro-0.3.0.tgz', sums: 'd88cfbb263db15585c4a122a6f1eaaf7a80767ccafaae9466691a27f2aef437d' };
const PIP = ['kokoro-onnx==0.6.1', 'soundfile', 'scipy'];

const win = process.platform === 'win32';
export const KOKORO = process.env.KOKORO_DIR ?? join(homedir(), '.cache', 'shorts-kokoro');
/** The venv's Python: where `venv` puts it on this system. */
export const venvPython = (dir = KOKORO): string => (win ? join(dir, 'venv', 'Scripts', 'python.exe') : join(dir, 'venv', 'bin', 'python'));
/** Is everything the voice and the mix need in `dir`? */
export const kokoroReady = (dir = KOKORO): boolean => ['kokoro-q8.onnx', 'voices.npz'].every((f) => existsSync(join(dir, f))) && existsSync(venvPython(dir));

const sha256 = (b: Buffer | string) => createHash('sha256').update(b).digest('hex');

function run(bin: string, args: string[], cwd?: string): void {
  // npm is npm.cmd on Windows, which only a shell starts; every argument here is fixed
  // npm pack prints the tarball's name; the rest speak only when something goes wrong
  const r = spawnSync(bin, args, { cwd, stdio: bin === 'npm' ? ['ignore', 'ignore', 'inherit'] : 'inherit', shell: win && bin === 'npm' });
  if (r.status !== 0) throw new Error(`${bin} ${args.join(' ')} failed${r.error ? `: ${r.error.message}` : ''}`);
}

/** The files of an npm tarball whose names `want` keeps (ustar, as npm writes it, with pax and GNU long names). */
function untar(tgz: string, want: (name: string) => boolean): Map<string, Buffer> {
  const buf = gunzipSync(readFileSync(tgz));
  const out = new Map<string, Buffer>();
  let long: string | null = null;
  for (let o = 0; o + 512 <= buf.length; ) {
    const h = buf.subarray(o, o + 512);
    if (h.every((b) => b === 0)) break;
    const field = (at: number, n: number) => h.subarray(at, at + n).toString('utf8').replace(/\0[\s\S]*$/, '');
    const prefix = field(345, 155);
    let name = prefix ? `${prefix}/${field(0, 100)}` : field(0, 100);
    const size = parseInt(field(124, 12).trim() || '0', 8);
    const type = h[156] === 0 ? '0' : String.fromCharCode(h[156]);
    const body = buf.subarray(o + 512, o + 512 + size);
    if (type === 'x') long = /\d+ path=([^\n]*)\n/.exec(body.toString('utf8'))?.[1] ?? long;
    else if (type === 'L') long = body.toString('utf8').replace(/\0[\s\S]*$/, '');
    else {
      if (long) [name, long] = [long, null];
      if (type === '0' && want(name)) out.set(name, Buffer.from(body));
    }
    o += 512 + Math.ceil(size / 512) * 512;
  }
  return out;
}

function pack(spec: string, tgz: string, dl: string): string {
  const file = join(dl, tgz);
  if (!existsSync(file)) run('npm', ['pack', spec, '--silent'], dl);
  return file;
}

/** A Python 3.10 to 3.13 to make the venv with: PYTHON, else the first of the usual names that answers. */
function findPython(): string[] {
  const tries: string[][] = process.env.PYTHON ? [[process.env.PYTHON]] : win ? [['py', '-3.12'], ['py', '-3.11'], ['py', '-3.13'], ['py', '-3.10'], ['python']] : [['python3.12'], ['python3.11'], ['python3'], ['python']];
  const seen: string[] = [];
  for (const t of tries) {
    const r = spawnSync(t[0], [...t.slice(1), '-c', 'import sys; print("%d.%d" % sys.version_info[:2])'], { encoding: 'utf8' });
    if (r.status !== 0) continue;
    const v = r.stdout.trim();
    const [major, minor] = v.split('.').map(Number);
    if (major === 3 && minor >= 10 && minor <= 13) return t;
    seen.push(`${t.join(' ')} is ${v}`);
  }
  throw new Error(`no Python 3.10 to 3.13 (${seen.join(', ') || 'none found'}): install one (Windows: winget install Python.Python.3.12), or set PYTHON`);
}

export function setupKokoro(dir = KOKORO): void {
  const dl = join(dir, 'dl');
  mkdirSync(dl, { recursive: true });

  const model = join(dir, 'kokoro-q8.onnx');
  if (!existsSync(model)) {
    const parts = untar(pack(MODEL.pack, MODEL.tgz, dl), (n) => /^package\/kokoro-q8\.part\d\.bin$/.test(n));
    const names = [...parts.keys()].sort();
    if (names.length !== 6) throw new Error(`${MODEL.tgz}: ${names.length} model pieces, not 6`);
    writeFileSync(model, Buffer.concat(names.map((n) => parts.get(n)!)));
  }
  if (sha256(readFileSync(model)) !== MODEL.sha256) throw new Error(`${model}: not the pinned model (sha256 differs); delete it and run setup again`);
  console.log(`model ok · ${model}`);

  const npz = join(dir, 'voices.npz');
  const bins = join(dl, 'voices');
  if (!existsSync(npz)) {
    const files = untar(pack(VOICES.pack, VOICES.tgz, dl), (n) => n.startsWith('package/voices/'));
    const sums = files.get('package/voices/SHA256SUMS');
    if (!sums || sha256(sums) !== VOICES.sums) throw new Error(`${VOICES.tgz}: its SHA256SUMS is not the pinned one`);
    mkdirSync(bins, { recursive: true });
    for (const line of sums.toString('utf8').split(/\r?\n/).filter((l) => l.trim())) {
      const [sum, file] = line.trim().split(/\s+\*?/);
      const body = files.get(`package/voices/${file}`);
      if (!body || sha256(body) !== sum) throw new Error(`${VOICES.tgz}: ${file} is missing or does not match its sum`);
      writeFileSync(join(bins, file), body);
    }
  }

  const py = venvPython(dir);
  if (!existsSync(py)) {
    const sys = findPython();
    run(sys[0], [...sys.slice(1), '-m', 'venv', join(dir, 'venv')]);
    run(py, ['-m', 'pip', 'install', '-q', '--disable-pip-version-check', ...PIP]);
  }
  console.log(`python ok · ${py}`);

  if (!existsSync(npz)) {
    const voices = readdirSync(bins).filter((f) => f.endsWith('.bin'));
    if (voices.length !== 28) throw new Error(`${bins}: ${voices.length} voices, not 28`);
    const code = 'import glob, os, sys\nimport numpy as np\nsrc, out = sys.argv[1], sys.argv[2]\nnp.savez(out, **{os.path.basename(f)[:-4]: np.fromfile(f, dtype=np.float32).reshape(510, 1, 256) for f in sorted(glob.glob(os.path.join(src, "*.bin")))})';
    run(py, ['-I', '-c', code, bins, npz]);
  }
  console.log(`voices ok · ${npz}`);
  console.log(`Kokoro ready in ${dir}`);
}
