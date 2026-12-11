/** Every film in `films/`, read in Node (the review tool's cut list, the tests): the same files Vite globs. */
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { FilmDef } from '../../src/engine/define';

export async function loadFilms(dir = join(process.cwd(), 'films')): Promise<FilmDef[]> {
  const out: FilmDef[] = [];
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.ts')).sort()) {
    const m = (await import(pathToFileURL(join(dir, f)).href)) as { default?: FilmDef };
    if (m.default?.script) out.push(m.default);
  }
  return out;
}

export async function loadFilm(id: string): Promise<FilmDef> {
  const all = await loadFilms();
  const f = all.find((x) => x.id === id);
  if (!f) throw new Error(`no film '${id}' (have ${all.map((x) => x.id).join(', ')})`);
  return f;
}


export { realLength } from '../../src/engine/script';
