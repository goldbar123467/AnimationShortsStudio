/**
 * Every film in `films/`: each `.ts` file there that default-exports `defineFilm(...)`. Drop a file in and it shows
 * up in the Studio; Vite reloads the Studio when one changes.
 */
import type { FilmDef } from './engine/define';

const mods = import.meta.glob<{ default?: FilmDef }>('../films/*.ts', { eager: true });

export const FILMS: FilmDef[] = Object.entries(mods)
  .map(([path, m]) => {
    if (!m.default?.script) console.warn(`${path} has no default export from defineFilm()`);
    return m.default;
  })
  .filter((f): f is FilmDef => !!f?.script)
  .sort((a, b) => a.title.localeCompare(b.title));

export function filmById(id: string): FilmDef | undefined {
  return FILMS.find((f) => f.id === id);
}
