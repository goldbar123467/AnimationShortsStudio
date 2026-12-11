import type { FilmDef } from '../engine/define';

export async function openHome(films: FilmDef[]): Promise<void> {
  document.body.innerHTML = films.map((f) => `<p><a href="?film=${f.id}">${f.title}</a></p>`).join('');
}
