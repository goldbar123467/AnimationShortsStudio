/**
 * The Studio: a film to play, scrub and step frame by frame; a timeline of its tracks; a director's view from a free
 * camera that shows the shot camera's path and frustum and where everyone stands, and copies a camera key from
 * wherever you put it; the move editor for people and the clip editor for the jointed rig; guides for a frame's safe
 * areas; recording in the browser (a WebM, with sound when it is on); and `window.__studio`, which the recorder and
 * the review tool drive. Edit a film's file and the page reloads where you were.
 *
 * Keys are listed under ? on the page.
 */
import * as THREE from 'three';
import { Film } from '../engine/Film';
import { filmProblems, frameSize, type FilmDef, type FilmParts } from '../engine/define';
import { camAt, placeAt, realLength, shotAt } from '../engine/script';
import { layoutOf } from '../engine/overlay';
import { audio } from '../fx/Audio';
import { buildCast, type CastSpec } from '../cast/cast';
import { EMOTE_TIME, isEmote, type CharModel } from '../cast/Model';
import { MOVES } from '../cast/moves';
import { MercModel } from '../cast/MercModel';
import { TANEK_CLIPS } from '../cast/tanekClips';
import { compile, newPose, restPose, sampleClip, scalarAt } from '../anim/clip';
import { h } from '../util/dom';
import { seedRandom } from '../util/rng';
import { STUDIO_CSS } from './css';
import { plainRoom } from './stage';
import { timeline } from './timeline';
import { openMoveEditor } from './moveEditor';
import { openRigEditor } from './rigEditor';
import { burnIn } from './burn';
import { installHook } from './hook';
import { params } from './boot';
import { fontsReady } from './fonts';

const FPS = 30;
const SPEEDS = [1, 0.5, 0.25, 0.1, 2];
type Mode = 'shot' | 'director' | 'moves' | 'rig';

interface Saved {
  t: number;
  mode: Mode;
  speed: number;
  guides: boolean;
  burn: boolean;
  orbit: { yaw: number; pitch: number; dist: number; at: [number, number, number]; fov: number };
}

const r2 = (n: number) => Math.round(n * 100) / 100;
const v3 = (v: THREE.Vector3 | readonly number[]) => `[${(Array.isArray(v) ? v : [(v as THREE.Vector3).x, (v as THREE.Vector3).y, (v as THREE.Vector3).z]).map((n) => r2(n as number)).join(', ')}]`;

export async function openStudio(def: FilmDef): Promise<void> {
  const rec = params.has('rec');
  const quality = params.get('gfx') === 'low' ? 'low' : 'high';
  const key = `studio:${def.id}`;
  const saved: Partial<Saved> = rec ? {} : JSON.parse(sessionStorage.getItem(key) ?? '{}');
  document.title = `${def.title} · Studio`;
  document.head.append(h('style', null, STUDIO_CSS));
  await fontsReady();

  // ---- the film, its sets built once and kept across seeks; a render's random numbers come from a seed
  const reseed = rec ? seedRandom(Number(params.get('seed')) || 1) : undefined;
  const parts: FilmParts = def.build(quality);
  let sound = false;
  let film = new Film(def, { quality, sound }, parts);
  const S = def.script;
  const problems = filmProblems(def, Object.keys(parts.sets));

  // ---- the page
  const gl = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  gl.shadowMap.enabled = true;
  gl.setPixelRatio(rec ? 1 : Math.min(devicePixelRatio, 2));
  const over = h<HTMLCanvasElement>('canvas');
  const octx = over.getContext('2d')!;
  const labels = h('div.labels');
  const hud = h('div.hud');
  const view = h('div.view', null, gl.domElement, over, labels, hud);
  if (problems.length) view.append(h('div.problems', { onclick: (e: Event) => (e.currentTarget as HTMLElement).remove(), title: 'click to hide' }, `This film has problems (npm test names them too):\n${problems.map((p) => `· ${p}`).join('\n')}`));
  const side = h('div.side');
  const play = h<HTMLButtonElement>('button', { title: 'Play or pause (Space)', onclick: () => toggle() }, '▶');
  const time = h('span.time');
  const shotName = h('span.shot');
  const speedBtn = h<HTMLButtonElement>('button', { title: 'Speed ([ and ])', onclick: () => cycleSpeed(1) }, '1×');
  const modeBtns: Record<Mode, HTMLButtonElement> = {
    shot: h('button', { title: 'The film as it renders (Esc)', onclick: () => setMode('shot') }, 'Shot'),
    director: h('button', { title: "The director's view (D)", onclick: () => setMode('director') }, 'Director'),
    moves: h('button', { title: 'Move editor for people (M)', onclick: () => setMode('moves') }, 'Moves'),
    rig: h('button', { title: 'Clip editor for the jointed rig (P)', onclick: () => setMode('rig') }, 'Rig'),
  };
  const guidesBtn = h<HTMLButtonElement>('button', { title: 'Safe areas and thirds (G)', onclick: () => ((guides = !guides), syncButtons()) }, 'Guides');
  const burnBtn = h<HTMLButtonElement>('button', { title: 'Shot name and timecode on the frame (B)', onclick: () => ((burn = !burn), syncButtons()) }, 'Burn-in');
  const soundBtn = h<HTMLButtonElement>('button', { title: 'Play with sound (S)', onclick: () => setSound(!sound) }, 'Sound');
  const recBtn = h<HTMLButtonElement>('button.rec', { title: 'Record a WebM in the browser (R); `npm run record` makes the MP4', onclick: () => void record() }, '● Record');
  const tl = timeline(def, (t) => {
    if (playing) toggle();
    seek(t);
  });
  const real = realLength(S);
  const shortLines = (def as { short?: { lines: unknown[] } }).short?.lines.length;
  const shape = `${def.aspect ?? '16:9'} · ${S.dur.toFixed(1)} s${Math.abs(real - S.dur) > 0.05 ? ` (${real.toFixed(1)} s with slow motion)` : ''} · ${S.shots.length} shots · ${shortLines ?? S.lines.length} ${shortLines !== undefined ? 'voiced lines' : 'lines'} · ${S.actors.length} actors`;
  const page = h(
    'div.studio',
    null,
    h(
      'div.top',
      null,
      h('a', { href: '/', title: 'All films' }, '◀ Films'),
      h('span.title', null, def.title),
      h('span.meta', null, shape),
      h('span.gap'),
      ...Object.values(modeBtns),
      h('span', { style: { width: '8px' } }),
      guidesBtn,
      burnBtn,
      soundBtn,
      recBtn,
      h('button', { title: 'Keys (?)', onclick: () => help.classList.toggle('open') }, '?'),
    ),
    h('div.mid', null, view, side),
    h(
      'div.bottom',
      null,
      h(
        'div.transport',
        null,
        play,
        h('button', { title: 'A frame back (,)', onclick: () => stepBy(-1) }, '‹'),
        h('button', { title: 'A frame on (.)', onclick: () => stepBy(1) }, '›'),
        h('button', { title: 'Previous shot (Shift+N)', onclick: () => jumpShot(-1) }, '⇤'),
        h('button', { title: 'Next shot (N)', onclick: () => jumpShot(1) }, '⇥'),
        speedBtn,
        time,
        shotName,
      ),
      tl.el,
    ),
  );
  const help = h(
    'div.help',
    { onclick: () => help.classList.remove('open') },
    h(
      'div',
      null,
      h('h3', { style: { marginTop: '0' } }, 'Studio keys'),
      h(
        'table',
        null,
        ...[
          ['Space', 'play or pause'],
          [', and .', 'a frame back or on (Shift: a second)'],
          ['N, Shift+N', 'next or previous shot'],
          ['[ and ]', 'slower or faster'],
          ['Home, End', 'the start or the end'],
          ['Esc', 'back to the shot as it renders'],
          ['D', "the director's view: drag to turn, right-drag or Shift-drag to pan, wheel to come closer"],
          ['F', "director: compose in the film's frame shape, through the director's lens"],
          ['V', "director: jump to the shot camera"],
          ['C', 'director: copy a camera key at this time (paste into the script)'],
          ['double-click', 'director: copy a path key where you clicked on the ground'],
          ['M', 'move editor (people); P clip editor (the jointed rig)'],
          ['G', 'guides: thirds, the line box, a Short’s app overlays'],
          ['B', 'burn-in: shot name and timecode'],
          ['S', 'sound on or off (it plays from here)'],
          ['R', 'record a WebM in the browser'],
        ].map(([k, v]) => h('tr', null, h('td', null, k), h('td', null, v))),
      ),
      h('p', { style: { color: 'var(--dim)', marginBottom: '0' } }, 'Edit the film’s file and the Studio reloads at the same moment. `npm run record -- --film ' + def.id + '` renders the MP4 with sound.'),
    ),
  );
  if (!rec) document.body.append(page, help);
  else {
    document.body.style.cssText = 'margin:0;background:#000';
    document.body.append(gl.domElement);
  }

  // ---- state
  let playing = false;
  let speed = saved.speed && SPEEDS.includes(saved.speed) ? saved.speed : 1;
  let mode: Mode = 'shot';
  let guides = !!saved.guides;
  let burn = rec ? params.get('burn') === '1' : !!saved.burn;
  let compose = false;
  const dcam = new THREE.PerspectiveCamera(saved.orbit?.fov ?? 40, 1, 0.1, 800);
  const firstLook = camAt(S.shots[0], 0);
  const orbit = saved.orbit ? { ...saved.orbit, at: new THREE.Vector3(...saved.orbit.at) } : { yaw: -0.6, pitch: 0.55, dist: 26, at: new THREE.Vector3(...firstLook.l), fov: 40 };

  const save = () => {
    if (rec) return;
    const o: Saved = { t: film.t, mode, speed, guides, burn, orbit: { yaw: orbit.yaw, pitch: orbit.pitch, dist: orbit.dist, at: [orbit.at.x, orbit.at.y, orbit.at.z], fov: dcam.fov } };
    sessionStorage.setItem(key, JSON.stringify(o));
  };
  addEventListener('beforeunload', save);

  const toast = (text: string) => {
    const t = h('div.toast', null, text);
    document.body.append(t);
    setTimeout(() => (t.style.opacity = '0'), 1400);
    setTimeout(() => t.remove(), 1800);
  };

  // ---- the clock
  /** Back to the start and on to `t` (a film only runs forward), a frame at a time. */
  const seek = (t: number) => {
    t = Math.max(0, Math.min(S.dur, t));
    if (t < film.t - 1e-6 || film.done) {
      film.dispose(true);
      film = new Film(def, { quality, sound }, parts);
      helper.camera = film.camera;
    }
    film.seekTo(t, FPS);
    if (track) track.currentTime = film.t;
  };
  const toggle = () => {
    if (film.done) seek(0);
    playing = !playing;
    play.textContent = playing ? '❚❚' : '▶';
    if (!playing && sound) audio.intensity = 0;
    syncTrack();
  };
  const cycleSpeed = (dir: number) => {
    speed = SPEEDS[(SPEEDS.indexOf(speed) + dir + SPEEDS.length) % SPEEDS.length];
    speedBtn.textContent = `${speed}×`;
    syncTrack();
  };
  const stepBy = (n: number) => {
    if (playing) toggle();
    seek(film.t + n / FPS);
  };
  const jumpShot = (dir: number) => {
    const i = S.shots.indexOf(shotAt(S, film.t + 1e-4));
    const to = S.shots[Math.max(0, Math.min(S.shots.length - 1, i + dir))];
    if (playing) toggle();
    seek(to.at + 1e-3);
  };
  // a story short's sound is its mix (`npm run short -- mix`), played in step with the picture
  const shortId = (def as { short?: unknown }).short ? def.id : null;
  let track: HTMLAudioElement | null = null;
  const syncTrack = () => {
    if (!track) return;
    track.playbackRate = speed;
    if (playing && sound) {
      if (Math.abs(track.currentTime - film.t) > 0.12) track.currentTime = film.t;
      if (track.paused) void track.play().catch(() => {});
    } else if (!track.paused) track.pause();
  };
  const loadTrack = async () => {
    if (!shortId || track) return;
    const url = `/out/shorts/${shortId}/mix.wav`;
    const head = await fetch(url, { method: 'HEAD' }).catch(() => null);
    if (!head?.ok || !(head.headers.get('content-type') ?? '').startsWith('audio')) {
      toast(`No sound yet: npm run short -- all ${shortId}`);
      return;
    }
    track = new Audio(url);
    track.preload = 'auto';
  };
  const setSound = (on: boolean) => {
    if (on === sound) return;
    sound = on;
    if (shortId) {
      if (on) void loadTrack().then(syncTrack);
      else syncTrack();
      syncButtons();
      return;
    }
    // the film again with its sound, picked up where it was
    const t = film.t;
    film.dispose(true);
    if (!on) audio.stopMusic();
    film = new Film(def, { quality, sound }, parts);
    helper.camera = film.camera;
    film.seekTo(t, FPS);
    syncButtons();
  };

  // ---- the director's view
  const helper = new THREE.CameraHelper(film.camera);
  const pathMat = new THREE.LineBasicMaterial({ color: '#ffd24a' });
  const keyMat = new THREE.MeshBasicMaterial({ color: '#ffd24a' });
  const keyGeo = new THREE.SphereGeometry(0.18, 8, 6);
  let pathShot = '';
  const pathGroup = new THREE.Group();
  const marks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.35, 0.35, 0.06, 12), new THREE.MeshBasicMaterial({ color: '#ff5a8a' }), 64);
  const directorBits = new THREE.Group();
  // every actor's way across the set, and the spot a double-click picked
  const actorPaths = new THREE.Group();
  let pathsFor = '';
  const picked = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.6, 8).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: '#7affc0' }));
  picked.visible = false;
  directorBits.add(helper, pathGroup, marks, actorPaths, picked);
  const drawPaths = () => {
    const key = `${film.setId}#${film.t < 0.05 ? 0 : 1}`;
    if (pathsFor === key && actorPaths.children.length) return;
    pathsFor = key;
    actorPaths.clear();
    S.actors.forEach((a, i) => {
      if (a.path.length < 2) return;
      const ground = (a.set && parts.sets[a.set]) || film.stage;
      const color = new THREE.Color().setHSL((i * 0.137) % 1, 0.7, 0.6);
      const pts: THREE.Vector3[] = [];
      const t0 = a.path[0].t;
      const t1 = a.path[a.path.length - 1].t;
      for (let t = t0; t <= t1 + 1e-6; t += Math.max(0.05, (t1 - t0) / 300)) {
        const p = placeAt(a.path, t);
        pts.push(new THREE.Vector3(p.x, ground.heightAt(p.x, p.z) + p.y + 0.08, p.z));
      }
      actorPaths.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color })));
      for (const k of a.path) {
        const dot = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.14), new THREE.MeshBasicMaterial({ color }));
        dot.position.set(k.x, ground.heightAt(k.x, k.z) + (k.y ?? 0) + 0.1, k.z);
        actorPaths.add(dot);
      }
    });
  };
  const ray = new THREE.Raycaster();
  /** Double-click the set: the spot under the cursor as a path key at this time, copied. */
  const pickGround = (e: MouseEvent) => {
    const r = gl.domElement.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), dcam);
    // solid ground only: not snow or stars (points), not the sky's dome (seen from inside), nothing under the lens
    const hit = ray.intersectObject(film.stage.group, true).find((x) => {
      const o = x.object as THREE.Mesh;
      const m = (Array.isArray(o.material) ? o.material[0] : o.material) as THREE.Material | undefined;
      return o.isMesh && x.distance > 0.3 && m?.side !== THREE.BackSide && !(m?.transparent && m.opacity < 0.5);
    });
    if (!hit) return toast('Nothing solid there');
    const p = hit.point;
    picked.position.set(p.x, p.y + 0.3, p.z);
    picked.visible = true;
    const text = `{ t: ${r2(film.t)}, x: ${r2(p.x)}, z: ${r2(p.z)} },`;
    void navigator.clipboard?.writeText(text).catch(() => {});
    camOut.value = `${camOut.value}${camOut.value ? '\n' : ''}${text}`;
    toast(`Path key copied: x ${r2(p.x)}, z ${r2(p.z)} (ground ${r2(film.stage.heightAt(p.x, p.z))})`);
  };
  const placeDirector = () => {
    dcam.position.set(orbit.at.x + Math.sin(orbit.yaw) * Math.cos(orbit.pitch) * orbit.dist, orbit.at.y + Math.sin(orbit.pitch) * orbit.dist, orbit.at.z + Math.cos(orbit.yaw) * Math.cos(orbit.pitch) * orbit.dist);
    dcam.lookAt(orbit.at);
  };
  /** The director's camera onto the shot camera, keeping where it looks. */
  const snapToShot = () => {
    const c = camAt(shotAt(S, film.t), film.t);
    const p = new THREE.Vector3(...c.p);
    const l = new THREE.Vector3(...c.l);
    const d = p.clone().sub(l);
    orbit.at.copy(l);
    orbit.dist = Math.max(0.5, d.length());
    orbit.yaw = Math.atan2(d.x, d.z);
    orbit.pitch = Math.asin(Math.max(-1, Math.min(1, d.y / orbit.dist)));
    dcam.fov = c.fov;
    dcam.updateProjectionMatrix();
  };
  const camKeyText = () => `cam(${r2(film.t)}, ${v3(dcam.position)}, ${v3(orbit.at)}, ${r2(dcam.fov)}),`;
  const copyCam = () => {
    const t = camKeyText();
    void navigator.clipboard?.writeText(t).catch(() => {});
    camOut.value = `${camOut.value}${camOut.value ? '\n' : ''}${t}`;
    toast('Camera key copied');
  };
  let drag: { x: number; y: number; pan: boolean } | null = null;
  view.addEventListener('contextmenu', (e) => e.preventDefault());
  view.addEventListener('dblclick', (e) => mode === 'director' && pickGround(e));
  view.addEventListener('pointerdown', (e) => {
    if (mode === 'shot') return;
    drag = { x: e.clientX, y: e.clientY, pan: e.button === 2 || e.shiftKey };
    view.setPointerCapture(e.pointerId);
  });
  view.addEventListener('pointerup', () => ((drag = null), save()));
  view.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    drag.x = e.clientX;
    drag.y = e.clientY;
    if (drag.pan && mode === 'director') {
      // along the screen: right and up as the camera sees them
      const k = orbit.dist * 0.0016;
      const right = new THREE.Vector3().setFromMatrixColumn(dcam.matrixWorld, 0);
      const up = new THREE.Vector3().setFromMatrixColumn(dcam.matrixWorld, 1);
      orbit.at.addScaledVector(right, -dx * k).addScaledVector(up, dy * k);
    } else {
      orbit.yaw -= dx * 0.006;
      orbit.pitch = Math.max(-1.2, Math.min(1.5, orbit.pitch + dy * 0.005));
    }
  });
  view.addEventListener('wheel', (e) => {
    if (mode === 'shot') return;
    e.preventDefault();
    if (e.altKey && mode === 'director') {
      dcam.fov = Math.max(8, Math.min(90, dcam.fov + Math.sign(e.deltaY) * 2));
      dcam.updateProjectionMatrix();
    } else orbit.dist = Math.max(0.6, Math.min(160, orbit.dist * (e.deltaY > 0 ? 1.1 : 0.9)));
  }, { passive: false });

  // ---- the side panels
  const camOut = h<HTMLTextAreaElement>('textarea', { readOnly: true, placeholder: 'Copied camera and path keys gather here.' });
  const fovOut = h('b', null, String(dcam.fov));
  const fovIn = h<HTMLInputElement>('input', {
    type: 'range',
    min: '8',
    max: '90',
    step: '1',
    value: String(dcam.fov),
    oninput: () => {
      dcam.fov = Number(fovIn.value);
      dcam.updateProjectionMatrix();
      fovOut.textContent = fovIn.value;
    },
  });
  const actorList = h('div');
  const directorPanel = h(
    'div',
    null,
    h('h4', null, "Director's camera"),
    h('div.hint', null, 'Drag to turn, right-drag or Shift-drag to pan, wheel to come closer, Alt+wheel for the lens. Double-click the ground to copy a path key there.'),
    h('div.row', null, h('button', { onclick: () => snapToShot() }, 'Jump to shot camera (V)'), h('button', { onclick: () => ((compose = !compose), syncButtons()) }, 'Compose (F)')),
    h('label.slider', null, h('span', null, 'lens °'), fovIn, fovOut),
    h('div.row', null, h('button', { onclick: copyCam }, 'Copy camera key (C)')),
    camOut,
    h('h4', null, 'Actors'),
    h('div.hint', null, 'Click one to look at it.'),
    actorList,
  );
  /** The actors list: built once, its rows' places and visibility updated in place (a rebuild would eat clicks). */
  const actorRows = new Map<string, { row: HTMLElement; at: HTMLElement }>();
  const drawActors = () => {
    const places = film.actorPlaces();
    if (actorRows.size !== places.length || places.some((p) => !actorRows.has(p.id))) {
      actorRows.clear();
      actorList.replaceChildren(
        ...places.map((a) => {
          const at = h('span');
          const row = h(
            'div.actor',
            {
              onclick: () => {
                const p = film.actorPlaces().find((x) => x.id === a.id);
                if (!p) return;
                orbit.at.set(p.x, p.y + 1.2, p.z);
                orbit.dist = Math.min(orbit.dist, 9);
              },
            },
            h('span', null, a.id),
            at,
          );
          actorRows.set(a.id, { row, at });
          return row;
        }),
      );
    }
    for (const a of places) {
      const r = actorRows.get(a.id)!;
      r.at.textContent = `${r2(a.x)}, ${r2(a.z)}`;
      r.row.classList.toggle('off', !a.visible);
    }
  };
  const movesMount = h('div');
  const rigMount = h('div.rig-ed');
  side.append(directorPanel, movesMount, rigMount);

  // ---- the move editor: a person of the film's cast in the plain room
  const room = plainRoom();
  const people = Object.entries(def.cast).filter(([, c]) => !('rig' in c)) as [string, CastSpec][];
  let poser: CharModel | null = null;
  let poserId = people.find(([, c]) => 'person' in c)?.[0] ?? people[0]?.[0] ?? '';
  const mst = { move: 'cs_wave', scrub: null as number | null };
  let held = false;
  const buildPoser = () => {
    if (poser) {
      room.scene.remove(poser.root);
      poser.dispose();
    }
    const spec: CastSpec = people.find(([id]) => id === poserId)?.[1] ?? { person: { preset: 'warrior' } };
    poser = buildCast(spec);
    poser.bake();
    room.scene.add(poser.root);
  };
  const playTime = (id: string) => MOVES[id]?.dur ?? (isEmote(id) ? EMOTE_TIME[id] : 0.45);
  const moveEd = openMoveEditor(
    {
      st: mst,
      holdAt: (id, u) => {
        mst.move = id;
        mst.scrub = Math.max(0, Math.min(1, u));
        held = true;
        if (!poser) return;
        const d = playTime(id);
        poser.action = { type: id, t: Math.min(0.999, mst.scrub) * d, dur: d, strike: null, u: Math.min(0.999, mst.scrub) };
        poser.update(0, 0);
      },
      release: () => ((mst.scrub = null), (held = false)),
      play: (id) => {
        held = false;
        poser?.play(id, playTime(id));
      },
      moves: () => Object.keys(MOVES),
    },
    movesMount,
  );
  const pick = h<HTMLSelectElement>(
    'select',
    {
      onchange: () => {
        poserId = pick.value;
        buildPoser();
        moveEd.refresh();
      },
    },
    ...people.map(([id]) => h('option', { value: id, selected: id === poserId }, id)),
  );
  movesMount.prepend(h('h4', null, 'Who'), h('div.row', null, pick));

  // ---- the rig editor: the jointed rig in the plain room
  let rigModel: MercModel | null = null;
  const rigEd = openRigEditor(rigMount, () => {
    rigModel?.play(rigEd.st.clip, { fade: 0 });
  });

  const setMode = (m: Mode) => {
    mode = m;
    side.classList.toggle('open', m !== 'shot');
    directorPanel.style.display = m === 'director' ? '' : 'none';
    movesMount.style.display = m === 'moves' ? '' : 'none';
    rigMount.style.display = m === 'rig' ? '' : 'none';
    moveEd.show(m === 'moves');
    if (m === 'moves' && !poser) buildPoser();
    if (m === 'rig') {
      if (!rigModel) {
        rigModel = new MercModel();
        rigModel.attach(room.scene);
        room.scene.add(rigModel.root);
      }
      rigEd.draw();
    }
    if (m === 'director') drawActors();
    if (m === 'moves' || m === 'rig') {
      orbit.at.set(0, 1, 0);
      orbit.dist = 5.5;
      orbit.pitch = 0.18;
    }
    if (poser) poser.root.visible = m === 'moves';
    if (rigModel) rigModel.root.visible = m === 'rig';
    syncButtons();
    fit();
  };
  const syncButtons = () => {
    for (const [k, b] of Object.entries(modeBtns)) b.classList.toggle('on', k === mode);
    guidesBtn.classList.toggle('on', guides);
    burnBtn.classList.toggle('on', burn);
    soundBtn.classList.toggle('on', sound);
    recBtn.classList.toggle('on', recording);
    fit();
    save();
  };

  // ---- sizing: the film's frame fitted into the view, or the whole view
  let fw = 0;
  let fh = 0;
  const fit = () => {
    if (rec) {
      const [w, h2] = frameSize(def.aspect ?? '16:9', Number(params.get('scale')) || 1);
      fw = w;
      fh = h2;
      gl.setSize(w, h2);
      return;
    }
    const W = view.clientWidth;
    const H = view.clientHeight;
    const framed = mode === 'shot' || (mode === 'director' && compose);
    let w = W;
    let h2 = H;
    if (framed) {
      w = Math.min(W - 16, (H - 16) * film.aspect);
      h2 = w / film.aspect;
    }
    w = Math.max(16, Math.floor(w));
    h2 = Math.max(16, Math.floor(h2));
    gl.setSize(w, h2);
    const left = `${Math.floor((W - w) / 2)}px`;
    const top = `${Math.floor((H - h2) / 2)}px`;
    for (const c of [gl.domElement, over]) Object.assign(c.style, { left, top, width: `${w}px`, height: `${h2}px` });
    over.width = Math.floor(w * gl.getPixelRatio());
    over.height = Math.floor(h2 * gl.getPixelRatio());
    fw = w;
    fh = h2;
  };
  new ResizeObserver(() => fit()).observe(view);

  // ---- guides over the frame (the Studio's only; never in a render)
  const drawGuides = (ctx: CanvasRenderingContext2D, w: number, h2: number) => {
    const L = layoutOf(w, h2);
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    for (const k of [1 / 3, 2 / 3]) {
      ctx.beginPath();
      ctx.moveTo(w * k, 0);
      ctx.lineTo(w * k, h2);
      ctx.moveTo(0, h2 * k);
      ctx.lineTo(w, h2 * k);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    // title-safe: 90 % of the frame
    ctx.strokeStyle = 'rgba(143,244,255,0.5)';
    ctx.strokeRect(w * 0.05, h2 * 0.05, w * 0.9, h2 * 0.9);
    ctx.fillStyle = 'rgba(255, 90, 138, 0.16)';
    if (L.tall) {
      // a Short's app: its caption and buttons along the bottom, its column of buttons on the right
      ctx.fillRect(0, h2 * 0.8, w, h2 * 0.2);
      ctx.fillRect(w * 0.84, h2 * 0.38, w * 0.16, h2 * 0.42);
      ctx.fillRect(0, 0, w, h2 * 0.06);
    } else if (film.letterbox) {
      ctx.fillRect(0, 0, w, L.barH);
      ctx.fillRect(0, h2 - L.barH, w, L.barH);
    }
    // where a line's box sits
    ctx.strokeStyle = 'rgba(255, 210, 74, 0.6)';
    const bw = L.boxW;
    ctx.strokeRect((w - bw) / 2, h2 - L.boxBottom - 100 * L.unit, bw, 100 * L.unit);
    ctx.restore();
  };

  // ---- drawing
  const v = new THREE.Vector3();
  const m4 = new THREE.Matrix4();
  const draw = () => {
    const t = film.t;
    const sh = shotAt(S, t);
    time.textContent = `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')} / ${Math.floor(S.dur / 60)}:${(S.dur % 60).toFixed(1).padStart(4, '0')}`;
    shotName.textContent = `${sh.name}${sh.set ? `  ·  ${sh.set}` : ''}`;
    tl.setTime(t);
    labels.replaceChildren();
    octx.clearRect(0, 0, over.width, over.height);
    if (mode === 'moves' || mode === 'rig') {
      if (mode === 'rig' && rigModel) {
        const def2 = TANEK_CLIPS[rigEd.st.clip];
        if (!rigEd.st.playing) {
          const pose = sampleClip(compile(def2), def2.keys[rigEd.st.key]?.t ?? 0, sampleClip(compile(TANEK_CLIPS.idle), 0, restPose(), newPose()), newPose());
          rigModel.rig.apply(pose);
          rigModel.model.pulse.value = pose[scalarAt('glow')];
        }
      }
      room.camera.aspect = fw / fh;
      room.camera.fov = 30;
      room.camera.updateProjectionMatrix();
      room.camera.position.set(orbit.at.x + Math.sin(orbit.yaw) * Math.cos(orbit.pitch) * orbit.dist, orbit.at.y + Math.sin(orbit.pitch) * orbit.dist, orbit.at.z + Math.cos(orbit.yaw) * Math.cos(orbit.pitch) * orbit.dist);
      room.camera.lookAt(orbit.at);
      gl.render(room.scene, room.camera);
      hud.textContent = mode === 'moves' ? `${mst.move}${held ? ` held at ${mst.scrub?.toFixed(2)}` : ''}\ndrag to turn · wheel to come closer` : `${rigEd.st.clip} · key ${rigEd.st.key}\ndrag to turn · wheel to come closer`;
      return;
    }
    if (mode === 'director') {
      if (pathShot !== `${sh.name}@${sh.at}`) {
        pathShot = `${sh.name}@${sh.at}`;
        pathGroup.clear();
        const pts: THREE.Vector3[] = [];
        const t0 = sh.cam[0].t;
        const t1 = Math.max(t0 + 0.01, sh.cam[sh.cam.length - 1].t);
        for (let k = 0; k <= 60; k++) pts.push(new THREE.Vector3(...camAt(sh, t0 + ((t1 - t0) * k) / 60).p));
        pathGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), pathMat));
        for (const k of sh.cam) {
          const s = new THREE.Mesh(keyGeo, keyMat);
          s.position.set(...k.p);
          pathGroup.add(s);
        }
      }
      const places = film.actorPlaces();
      places.forEach((p, i) => {
        if (i >= 64) return;
        marks.setMatrixAt(i, m4.makeTranslation(p.x, film.stage.heightAt(p.x, p.z) + 0.04, p.z));
      });
      marks.count = Math.min(64, places.length);
      marks.instanceMatrix.needsUpdate = true;
      drawPaths();
      film.camera.updateMatrixWorld();
      helper.update();
      film.scene.add(directorBits);
      dcam.aspect = fw / fh;
      dcam.updateProjectionMatrix();
      placeDirector();
      gl.render(film.scene, dcam);
      film.scene.remove(directorBits);
      // names over the actors
      for (const p of places) {
        v.set(p.x, p.y + 2.3, p.z).project(dcam);
        if (v.z > 1 || Math.abs(v.x) > 1.1 || Math.abs(v.y) > 1.1) continue;
        labels.append(h(`span${p.visible ? '' : '.off'}`, { style: { left: `${gl.domElement.offsetLeft + ((v.x + 1) / 2) * fw}px`, top: `${gl.domElement.offsetTop + ((1 - v.y) / 2) * fh}px` } }, p.id));
      }
      if (compose) {
        octx.save();
        octx.scale(gl.getPixelRatio(), gl.getPixelRatio());
        drawGuides(octx, fw, fh);
        octx.restore();
      }
      hud.textContent = `director  ${v3(dcam.position)} → ${v3(orbit.at)}  lens ${r2(dcam.fov)}°${compose ? '  (composing in the film’s frame)' : ''}`;
      return;
    }
    film.render(gl);
    const pr = gl.getPixelRatio();
    octx.save();
    octx.scale(pr, pr);
    film.drawOverlay(octx, fw, fh);
    if (burn) burnIn(octx, fw, fh, sh, t);
    if (guides) drawGuides(octx, fw, fh);
    octx.restore();
    // a recording in the browser takes the frame as a render has it (no guides), each frame
    if (recording) composite();
    const c = camAt(sh, t);
    hud.textContent = `${v3(c.p)} → ${v3(c.l)}  lens ${r2(c.fov)}°`;
  };

  // ---- recording in the browser: the frame and its overlay into one canvas, to a WebM (with sound if it is on)
  const comp = document.createElement('canvas');
  const cctx = comp.getContext('2d')!;
  /** The frame as a render has it: the scene, the overlay, a burn-in if asked. */
  const composite = (): HTMLCanvasElement => {
    // a resize clears the canvas and drops its buffer: only when the frame's size changes
    if (comp.width !== gl.domElement.width || comp.height !== gl.domElement.height) {
      comp.width = gl.domElement.width;
      comp.height = gl.domElement.height;
    }
    cctx.drawImage(gl.domElement, 0, 0);
    film.drawOverlay(cctx, comp.width, comp.height);
    if (burn) burnIn(cctx, comp.width, comp.height, shotAt(S, film.t), film.t);
    return comp;
  };
  let recording = false;
  const record = async () => {
    if (recording || typeof MediaRecorder === 'undefined') return;
    setMode('shot');
    recording = true;
    syncButtons();
    seek(0);
    const stream = comp.captureStream(FPS);
    const audioStream = sound ? audio.capture() : null;
    for (const tr of audioStream?.getAudioTracks() ?? []) stream.addTrack(tr);
    const mimeType = ['video/webm;codecs=vp9,opus', 'video/webm'].find((m) => MediaRecorder.isTypeSupported(m)) ?? 'video/webm';
    const mr = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 8_000_000 });
    const chunks: Blob[] = [];
    mr.ondataavailable = (e) => chunks.push(e.data);
    mr.start(500);
    if (!playing) toggle();
    await new Promise<void>((res) => {
      const check = () => (film.done ? res() : setTimeout(check, 100));
      check();
    });
    mr.stop();
    await new Promise((r) => (mr.onstop = r));
    if (playing) toggle();
    const a = h<HTMLAnchorElement>('a', { href: URL.createObjectURL(new Blob(chunks, { type: 'video/webm' })), download: `${def.id}.webm` });
    a.click();
    recording = false;
    syncButtons();
    toast(`Saved ${def.id}.webm`);
  };

  // ---- keys
  addEventListener('keydown', (e) => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement || e.target instanceof HTMLTextAreaElement) return;
    if (e.ctrlKey || e.metaKey) return;
    const k = e.code;
    if (k === 'Space') {
      e.preventDefault();
      toggle();
    } else if (e.key === ',' || e.key === '<') stepBy(e.shiftKey ? -FPS : -1);
    else if (e.key === '.' || e.key === '>') stepBy(e.shiftKey ? FPS : 1);
    else if (e.key === '[') cycleSpeed(-1);
    else if (e.key === ']') cycleSpeed(1);
    else if (k === 'Home') seek(0);
    else if (k === 'End') seek(S.dur - 1 / FPS);
    else if (k === 'KeyN') jumpShot(e.shiftKey ? -1 : 1);
    else if (k === 'Escape') {
      setMode('shot');
      help.classList.remove('open');
    } else if (k === 'KeyD') setMode(mode === 'director' ? 'shot' : 'director');
    else if (k === 'KeyM') setMode(mode === 'moves' ? 'shot' : 'moves');
    else if (k === 'KeyP') setMode(mode === 'rig' ? 'shot' : 'rig');
    else if (k === 'KeyG') ((guides = !guides), syncButtons());
    else if (k === 'KeyB') ((burn = !burn), syncButtons());
    else if (k === 'KeyS') setSound(!sound);
    else if (k === 'KeyR') void record();
    else if (k === 'KeyV' && mode === 'director') snapToShot();
    else if (k === 'KeyC' && mode === 'director') copyCam();
    else if (k === 'KeyF' && mode === 'director') ((compose = !compose), syncButtons());
    else if (e.key === '?') help.classList.toggle('open');
  });

  // ---- the hook the recorder and the review tool drive
  installHook({ film: () => film, seek, draw, composite, make: (snd) => new Film(def, { quality, sound: snd }, def.build(quality)), gl, reseed });

  // ---- start where the last visit left off (a reload after an edit), or at &t=
  const t0 = params.has('t') ? Number(params.get('t')) : (saved.t ?? 0);
  fit();
  if (t0 > 0) seek(t0);
  if (!rec) {
    const asked = params.get('mode') ?? saved.mode;
    setMode(asked === 'moves' || asked === 'rig' || asked === 'director' ? asked : 'shot');
    speedBtn.textContent = `${speed}×`;
  }
  let last = performance.now();
  let lastActors = 0;
  const loop = () => {
    const now = performance.now();
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (playing && !film.done && mode !== 'moves' && mode !== 'rig') film.step(dt * speed);
    if (playing && film.done && !recording) toggle();
    if (track && playing) syncTrack();
    if (mode === 'moves' && poser && !held) poser.update(dt, 0);
    if (mode === 'rig' && rigModel && rigEd.st.playing) {
      rigModel.update(dt, { speed: 0, accel: 0, turn: 0, look: null });
      if (!rigModel.mixer.action) rigEd.st.playing = false;
    }
    if (mode === 'director' && now - lastActors > 500) {
      lastActors = now;
      drawActors();
    }
    draw();
    requestAnimationFrame(loop);
  };
  if (!rec) requestAnimationFrame(loop);
  else draw();
  (window as unknown as { __ready: boolean }).__ready = true;
}
