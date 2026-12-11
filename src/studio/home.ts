/**
 * The film list: a card per file in `films/`, each with a thumbnail drawn from the film itself at its poster
 * moment, its shape and counts, and a link into the Studio. Thumbnails render one at a time on one renderer.
 */
import * as THREE from 'three';
import { Film } from '../engine/Film';
import { frameSize, type FilmDef } from '../engine/define';
import { h } from '../util/dom';
import { STUDIO_CSS } from './css';
import { fontsReady } from './fonts';
import { setGfx } from '../fx/gfx';

const HOME_CSS = `
html, body { height: auto; overflow: auto; }
.home { max-width: 1180px; margin: 0 auto; padding: 22px 20px 60px; }
.home h1 { font: 600 22px 'Pixelify Sans', system-ui; margin: 0 0 4px; }
.home .sub { color: var(--dim); margin: 0 0 18px; }
.home code { font: 12px ui-monospace, monospace; background: #1a212c; padding: 1px 5px; border-radius: 3px; }
.cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 14px; }
.card { background: var(--panel); border: 1px solid var(--line); border-radius: 6px; overflow: hidden; color: inherit; text-decoration: none; display: flex; flex-direction: column; }
.card:hover { border-color: #4a6280; }
.card .thumb { background: #07090d; display: grid; place-items: center; height: 170px; }
.card canvas { max-width: 100%; max-height: 170px; display: block; }
.card .body { padding: 8px 10px 10px; }
.card .t { font-weight: 600; }
.card .m { color: var(--dim); font: 11px ui-monospace, monospace; margin-top: 3px; }
.card .err { color: #ff8a8a; font: 11px ui-monospace, monospace; padding: 8px; }
`;

export async function openHome(films: FilmDef[]): Promise<void> {
  document.title = 'Animation Shorts Studio';
  // thumbnails are small: low detail draws them sooner
  setGfx('low');
  document.head.append(h('style', null, STUDIO_CSS + HOME_CSS));
  await fontsReady();
  const thumbs = new Map<string, HTMLElement>();
  const cards = films.map((f) => {
    const thumb = h('div.thumb', null, h('span.m', null, 'drawing…'));
    thumbs.set(f.id, thumb);
    const s = f.script;
    const short = (f as { short?: { lines: unknown[]; voiced?: Record<string, unknown>; planned: { looks: Record<string, unknown> } } }).short;
    const cast = short ? Object.keys(short.planned.looks).length : Object.keys(f.cast).length;
    const talk = short
      ? `${short.lines.length} voiced lines${Object.keys(short.voiced ?? {}).length < short.lines.length ? ' (not all voiced yet)' : ''}`
      : `${s.lines.length} lines · ${Object.keys(f.lines ?? {}).length ? 'dialogue' : 'no dialogue'}`;
    return h(
      'a.card',
      { href: `?film=${encodeURIComponent(f.id)}` },
      thumb,
      h('div.body', null, h('div.t', null, f.title), h('div.m', null, `${f.id} · ${f.aspect ?? '16:9'} · ${s.dur.toFixed(1)} s`), h('div.m', null, `${short ? 'story short · ' : ''}${s.shots.length} shots · ${cast} cast · ${talk}`)),
    );
  });
  document.body.append(
    h(
      'div.home',
      null,
      h('h1', null, 'Animation Shorts Studio'),
      h('p.sub', null, `${films.length} film${films.length === 1 ? '' : 's'} in films/. Open one to play, scrub and frame it. `, h('code', null, 'npm run new -- my-film'), ' starts a new one; ', h('code', null, 'npm run record -- --film <id>'), ' renders an MP4. Browse the ', h('a', { href: '?gallery=cast', style: { color: 'var(--cyan)' } }, 'cast'), ' and the ', h('a', { href: '?gallery=sets', style: { color: 'var(--cyan)' } }, 'sets'), '.'),
      films.length ? h('div.cards', null, ...cards) : h('p', null, 'No films yet. Run ', h('code', null, 'npm run new -- my-film'), '.'),
    ),
  );
  // one renderer draws every thumbnail, a film at a time
  const gl = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  gl.setPixelRatio(1);
  gl.shadowMap.enabled = true;
  for (const f of films) {
    await new Promise((r) => setTimeout(r, 0));
    const box = thumbs.get(f.id)!;
    try {
      const [w, hh] = frameSize(f.aspect ?? '16:9', 0.45);
      gl.setSize(w, hh);
      const film = new Film(f, { quality: 'low', sound: false });
      film.resize(w, hh);
      film.seekTo(f.poster ?? f.script.dur / 3, 15);
      film.render(gl);
      const c = h<HTMLCanvasElement>('canvas', { width: w, height: hh });
      const ctx = c.getContext('2d')!;
      ctx.drawImage(gl.domElement, 0, 0);
      film.drawOverlay(ctx, w, hh);
      box.replaceChildren(c);
      film.dispose();
    } catch (e) {
      box.replaceChildren(h('div.err', null, String((e as Error).message ?? e)));
    }
  }
  gl.dispose();
  (window as unknown as { __ready: boolean }).__ready = true;
}
