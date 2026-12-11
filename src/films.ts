/**
 * Every film in `films/` and `films/private/` (git ignores the second): each `.ts` file there that default-exports
 * `defineFilm(...)` or `defineShort(...)`. Drop a file in and it shows up in the Studio; Vite reloads the Studio
 * when one changes.
 */
import type { FilmDef } from './engine/define';

const mods = import.meta.glob<{ default?: FilmDef }>(['../films/*.ts', '../films/private/*.ts'], { eager: true });

export const FILMS: FilmDef[] = Object.entries(mods)
  .map(([path, m]) => {
    if (!m.default?.script) console.warn(`${path} has no default export from defineFilm()`);
    return m.default;
  })
  .filter((f): f is FilmDef => !!f?.script)
  .sort((a, b) => a.title.localeCompare(b.title));

/** The ids of the films in `films/private/` (the film list hides them for screenshots: `?public=1`). */
export const PRIVATE_IDS: ReadonlySet<string> = new Set(Object.entries(mods).filter(([path, m]) => path.includes('/private/') && m.default?.script).map(([, m]) => m.default!.id));

export function filmById(id: string): FilmDef | undefined {
  return FILMS.find((f) => f.id === id);
}
