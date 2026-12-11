import type { FilmDef } from '../engine/define';

export async function openStudio(def: FilmDef): Promise<void> {
  document.body.textContent = def.title;
}
