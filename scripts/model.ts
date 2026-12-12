/**
 * Models from Blender, for shorts and films: a model's script (Python, building its scene with bpy and the helpers in
 * scripts/blender/studio.py) is run in Blender's Python module, and writes the model as JSON beside itself, which
 * src/shorts/models.ts turns into a three.js group.
 *
 *   npm run model -- setup               Blender as a Python module (bpy, from PyPI) in a venv: BLENDER_DIR, default
 *                                        ~/.cache/blender-venv. Needs a Python bpy is built for (3.13 for Blender 5).
 *   npm run model -- <script.py> [...]   run each script; with --look, also a picture of each in out/models/
 */
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';

const DIR = process.env.BLENDER_DIR ?? join(homedir(), '.cache', 'blender-venv');
const win = process.platform === 'win32';
const py = win ? join(DIR, 'Scripts', 'python.exe') : join(DIR, 'bin', 'python');

function run(bin: string, args: string[], env: NodeJS.ProcessEnv = process.env): void {
  const r = spawnSync(bin, args, { stdio: 'inherit', env });
  if (r.status !== 0) throw new Error(`${bin} ${args.join(' ')} failed${r.error ? `: ${r.error.message}` : ''}`);
}

const [cmd, ...rest] = process.argv.slice(2);
if (!cmd) {
  console.log('npm run model -- setup | <script.py> [more.py] [--look]');
  process.exit(1);
}
if (cmd === 'setup') {
  if (!existsSync(py)) run(process.env.PYTHON ?? (win ? 'python' : 'python3'), ['-m', 'venv', DIR]);
  run(py, ['-m', 'pip', 'install', '-q', 'bpy']);
  run(py, ['-c', 'import bpy; print("Blender", bpy.app.version_string)']);
  process.exit(0);
}
if (!existsSync(py)) throw new Error(`no Blender yet: npm run model -- setup (looked in ${DIR})`);
const look = process.argv.includes('--look');
for (const script of [cmd, ...rest].filter((a) => a.endsWith('.py'))) {
  // the helpers on the path; STUDIO_LOOK asks the script's `s.look()` for its picture
  const env = { ...process.env, PYTHONPATH: resolve('scripts/blender'), STUDIO_LOOK: look ? '1' : '' };
  run(py, [resolve(script)], env);
}
