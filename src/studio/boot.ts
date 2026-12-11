/**
 * Which page the URL asks for:
 *
 *   /                                   the film list
 *   /?film=<id>                         the Studio on a film: play, scrub, the director's view, the pose editors, Record
 *   /?film=<id>&still=<t>               one frame at t, drawn as a render draws it (the review tool's stills)
 *   /?film=<id>&rec=1                   the Studio held still for `npm run record` (window.__studio)
 *   /?gallery=cast                      every model the cast can build, with its spec
 *   /?gallery=sets                      every set, with the call that builds it
 *
 * Extra: &gfx=low (the sets' low detail), &scale=1.5 (1080p frames), &burn=1 (each frame stamped with its shot and time).
 */
import * as THREE from 'three';
import { Film } from '../engine/Film';
import { frameSize, type FilmDef } from '../engine/define';
import { shotAt } from '../engine/script';
import { FILMS, filmById } from '../films';
import { burnIn } from './burn';

export const params = new URLSearchParams(location.search);

/** Wait for the caption font, so the first frame's text is in it. */
async function fonts(): Promise<void> {
  try {
    await Promise.all([document.fonts.load("20px 'Pixelify Sans'"), document.fonts.load("600 20px 'Pixelify Sans'")]);
  } catch {
    /* a system font then */
  }
}

/** One frame of a film at `t`: stepped there at 30 frames a second, drawn with its overlay. */
async function still(def: FilmDef): Promise<void> {
  await fonts();
  const scale = Number(params.get('scale')) || 1;
  const [w, h] = frameSize(def.aspect ?? '16:9', scale);
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(w, h);
  renderer.shadowMap.enabled = true;
  const film = new Film(def, { quality: params.get('gfx') === 'low' ? 'low' : 'high', sound: false });
  film.resize(w, h);
  const t = Number(params.get('still')) || 0;
  while (film.t < t - 1e-6 && !film.done) film.step(Math.min(1 / 30, t - film.t));
  film.render(renderer);
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const ctx = out.getContext('2d')!;
  ctx.drawImage(renderer.domElement, 0, 0);
  film.drawOverlay(ctx, w, h);
  if (params.get('burn') === '1') burnIn(ctx, w, h, shotAt(def.script, film.t), film.t);
  out.style.cssText = 'display:block;max-width:100vw;max-height:100vh;margin:auto';
  document.body.style.cssText = 'margin:0;background:#000;display:grid;place-items:center;height:100vh';
  document.body.appendChild(out);
  (window as unknown as { __ready: boolean; __frame: () => string }).__frame = () => out.toDataURL('image/jpeg', 0.92);
  (window as unknown as { __ready: boolean }).__ready = true;
}

export async function boot(): Promise<void> {
  const gallery = params.get('gallery');
  if (gallery) {
    const { openGallery } = await import('./gallery');
    return openGallery(gallery);
  }
  const id = params.get('film');
  if (!id) {
    const { openHome } = await import('./home');
    return openHome(FILMS);
  }
  const def = filmById(id);
  if (!def) throw new Error(`no film '${id}' in films/ (have ${FILMS.map((f) => f.id).join(', ') || 'none'})`);
  if (params.has('still')) return still(def);
  const { openStudio } = await import('./Studio');
  return openStudio(def);
}
