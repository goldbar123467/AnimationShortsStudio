/**
 * The galleries: `?gallery=cast` draws every model the cast can build (people from each preset and in each armor
 * set, each Super, every weapon, creature, boss, animal and dragon, and the jointed rig) with the spec that makes it;
 * click a card to copy the spec. `?gallery=sets` draws every set with the call that builds it. Each draws one card
 * at a time on one renderer.
 */
import * as THREE from 'three';
import { buildCast, ANIMALS, WEAPONS, type CastSpec } from '../cast/cast';
import { BOSSES, CLASS_LOOKS, CREATURES, DRAGONS, SUPERS, TOWNSFOLK } from '../cast/catalog';
import { GEAR_SETS, KITS } from '../cast/looks';
import { MercModel } from '../cast/MercModel';
import type { CutSet } from '../engine/set';
import { woodsSet, darkSet } from '../sets/woods';
import { crashSet } from '../sets/crash';
import { landingSet } from '../sets/desert';
import { spireSet } from '../sets/spire';
import { islandsSet } from '../sets/islands';
import { gateSet, vaultSet } from '../sets/gate';
import { fallSet } from '../sets/fall';
import { passSet } from '../sets/pass';
import { biomeSet } from '../sets/biome';
import { BIOMES_LIST } from '../sets/biomes';
import { lantern } from '../props/props';
import { h } from '../util/dom';
import { STUDIO_CSS } from './css';
import { plainRoom } from './stage';

const CSS = `
html, body { height: auto; overflow: auto; }
.gal { max-width: 1400px; margin: 0 auto; padding: 18px 20px 60px; }
.gal h1 { font: 600 22px 'Pixelify Sans', system-ui; margin: 0 0 4px; }
.gal h2 { font: 600 15px system-ui; color: var(--accent); margin: 26px 0 8px; }
.gal .sub { color: var(--dim); margin: 0 0 6px; }
.gal nav a { color: var(--cyan); margin-right: 12px; text-decoration: none; }
.gal .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 8px; }
.gal .grid.wide { grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); }
.gal .card { background: var(--panel); border: 1px solid var(--line); border-radius: 5px; overflow: hidden; cursor: copy; }
.gal .card:hover { border-color: #4a6280; }
.gal .pic { height: 170px; display: grid; place-items: center; background: #9fb6c8; }
.gal .wide .pic { height: 180px; background: #07090d; }
.gal canvas { max-width: 100%; max-height: 100%; display: block; }
.gal .name { padding: 5px 7px 0; font-weight: 600; font-size: 12px; }
.gal .spec { padding: 2px 7px 7px; font: 10px ui-monospace, monospace; color: var(--dim); word-break: break-all; }
`;

interface Entry {
  name: string;
  spec: string;
  draw(gl: THREE.WebGLRenderer): HTMLCanvasElement;
}

const js = (o: unknown) => JSON.stringify(o).replace(/"([a-z_]\w*)":/gi, '$1: ').replace(/"/g, "'").replace(/,/g, ', ');

/** A model in the plain room, framed by its size, snapped to a canvas. */
function modelShot(gl: THREE.WebGLRenderer, make: () => THREE.Object3D & { userData: { dispose?: () => void } }, w = 150, hh = 170): HTMLCanvasElement {
  const room = plainRoom();
  const root = make();
  room.scene.add(root);
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  const size = box.getSize(new THREE.Vector3());
  const mid = box.getCenter(new THREE.Vector3());
  const span = Math.max(size.y, size.x * 0.9, size.z * 0.6, 0.6);
  room.camera.aspect = w / hh;
  room.camera.fov = 30;
  room.camera.updateProjectionMatrix();
  const d = (span / 2 / Math.tan((15 * Math.PI) / 180)) * 1.15 + size.z * 0.5;
  room.camera.position.set(mid.x + d * 0.55, mid.y + span * 0.18, mid.z + d * 0.85);
  room.camera.lookAt(mid);
  gl.setSize(w, hh);
  gl.render(room.scene, room.camera);
  const c = h<HTMLCanvasElement>('canvas', { width: w, height: hh });
  c.getContext('2d')!.drawImage(gl.domElement, 0, 0);
  root.userData.dispose?.();
  return c;
}

function castEntry(name: string, spec: CastSpec): Entry {
  return {
    name,
    spec: js(spec),
    draw: (gl) =>
      modelShot(gl, () => {
        const m = buildCast(spec);
        m.bake();
        m.update(0, 0);
        m.root.rotation.y = 0.35;
        m.root.userData.dispose = () => m.dispose();
        return m.root;
      }),
  };
}

function castSections(): [string, Entry[]][] {
  const people: Entry[] = [];
  for (const k of KITS) {
    people.push(castEntry(k, { person: { preset: k } }));
    for (const r of Object.keys(CLASS_LOOKS[k].subclasses)) people.push(castEntry(`${k} · ${r}`, { person: { preset: k, regalia: r } }));
  }
  const rig: Entry = {
    name: 'Tanek (the jointed rig)',
    spec: "{ rig: 'tanek' }",
    draw: (gl) =>
      modelShot(gl, () => {
        const m = new MercModel();
        m.update(0, { speed: 0, accel: 0, turn: 0, look: null });
        m.root.rotation.y = 0.35;
        return m.root;
      }),
  };
  return [
    ['People', people],
    ['Townsfolk', Object.entries(TOWNSFOLK).map(([id, t]) => castEntry(`${t.name} (${id})`, { person: { preset: id } }))],
    ['Armor sets (tier 3)', GEAR_SETS.map((s) => castEntry(s, { person: { preset: 'warrior', armor: s, tier: 3 } }))],
    ['Weapons', WEAPONS.map((w) => castEntry(w, { person: { preset: 'ranger', weapon: w, look: { noHat: true } } }))],
    ['Supers', Object.entries(SUPERS).map(([id, s]) => castEntry(`${s.name} (${s.slot})`, { person: { preset: 'mage', supers: [id] } }))],
    ['Creatures', Object.entries(CREATURES).map(([id, courts]) => castEntry(id, courts[0] === 'none' ? { creature: id } : { creature: id, court: courts[0] }))],
    ['Bosses', BOSSES.map((b) => castEntry(b.name, { boss: b.id }))],
    ['Animals', ANIMALS.map((a) => castEntry(a, { animal: a }))],
    ['Dragons', Object.entries(DRAGONS).map(([id, d]) => castEntry(d.name, { dragon: id }))],
    ['The jointed rig', [rig]],
  ];
}

/** A set from a camera, snapped. */
function setEntry(name: string, spec: string, make: () => CutSet, p: [number, number, number], l: [number, number, number], fov = 50): Entry {
  return {
    name,
    spec,
    draw: (gl) => {
      const st = make();
      const scene = new THREE.Scene();
      scene.add(st.group);
      const f = st.fog;
      scene.fog = !f ? null : 'density' in f ? new THREE.FogExp2(f.color, f.density) : new THREE.Fog(f.color, f.near, f.far);
      scene.background = new THREE.Color(st.background);
      const cam = new THREE.PerspectiveCamera(fov, 16 / 9, 0.1, 800);
      cam.position.set(...p);
      cam.lookAt(...l);
      st.update(0.1, 2, new THREE.Vector3(l[0], 0, l[2]));
      const w = 320;
      const hh = 180;
      gl.setSize(w, hh);
      gl.render(scene, cam);
      const c = h<HTMLCanvasElement>('canvas', { width: w, height: hh });
      c.getContext('2d')!.drawImage(gl.domElement, 0, 0);
      st.dispose();
      return c;
    },
  };
}

function setSections(): [string, Entry[]][] {
  const gate = { runesFrom: 0, runesTo: 1, closeFrom: 50, lineAt: 51, closeTo: 52 };
  const sets = [
    setEntry('Woods at dusk', "woodsSet(quality, 'dusk')", () => woodsSet('high', 'dusk'), [8, 5, 16], [-6, 2, -4]),
    setEntry('Woods at morning', "woodsSet(quality, 'morning')", () => woodsSet('high', 'morning'), [6, 3, 26], [0, 2, 6]),
    setEntry('The crash site', 'crashSet(quality, { impact, wind })', () => crashSet('high', { impact: 1, wind: 99 }), [-6, 14, 48], [4, 4, -20]),
    setEntry('The landing field', 'landingSet(quality, { shade: [from, to] })', () => landingSet('high', { shade: [99, 100] }), [10, 7, 22], [0, 2, -18]),
    setEntry('The spire top', 'spireSet(quality)', () => spireSet('high'), [14, 36, 20], [0, 29, 0]),
    setEntry('The sky islands', 'islandsSet(quality, null)', () => islandsSet('high', null), [20, 14, 30], [0, 4, -6]),
    setEntry('The gate', "gateSet(quality, cue, '#8ad84a')", () => gateSet('high', gate, '#8ad84a'), [5, 4, 8], [0, 4, -8]),
    setEntry('The vault', 'vaultSet(quality, cue)', () => vaultSet('high', gate), [3, 3, 2], [0, 1.5, -16]),
    setEntry('The fallen islands at dawn', 'fallSet(quality, { sunrise, sinks })', () => fallSet('high', { sunrise: 0, sinks: [] }), [20, 10, 30], [0, 0, 0]),
    setEntry('Rimeheart Pass', 'passSet(quality)', () => passSet('high'), [5, 3.5, 14], [0, 2, -4]),
    setEntry('The dark (one light)', "darkSet('#8ad84a')", () => {
      const d = darkSet('#8ad84a');
      // a lantern in it, so there is something for its one light to find
      const l = lantern(1.6);
      l.userData.glow(1);
      d.group.add(l);
      d.light.position.set(0.6, 1.8, 1);
      d.light.intensity = 1.2;
      return d;
    }, [0, 1.6, 4], [0, 1, 0]),
  ];
  const biomes = BIOMES_LIST.map((b) =>
    setEntry(`${b} biome`, `biomeSet('${b}', quality, { ground, growth, water, light })`, () => biomeSet(b, 'high', { size: 70, ground: (x, z) => (z < -12 ? 3 : z < -6 ? 1 : 0), water: { level: 0, at: (x, z) => x > 8 && z > 0 && z < 14 }, growth: { count: 220, clear: (x, z) => Math.hypot(x, z - 4) < 7 || (z > 2 && Math.abs(x + z * 0.3) < 7) } }), [-6, 7, 24], [2, 1, -4]),
  );
  return [
    ['Sets', sets],
    ['Biome sets (biomeSet: your ground, the biome’s blocks, growth, sky and light)', biomes],
  ];
}

export async function openGallery(kind: string): Promise<void> {
  document.title = kind === 'sets' ? 'Sets · Animation Shorts Studio' : 'Cast · Animation Shorts Studio';
  document.head.append(h('style', null, STUDIO_CSS + CSS));
  const sections = kind === 'sets' ? setSections() : castSections();
  const gl = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  gl.setPixelRatio(1);
  gl.shadowMap.enabled = true;
  const jobs: [Entry, HTMLElement][] = [];
  const body = h(
    'div.gal',
    null,
    h('h1', null, kind === 'sets' ? 'Sets' : 'Cast'),
    h('p.sub', null, kind === 'sets' ? 'Every set, and the call in a film’s build() that makes it.' : 'Everything a film can cast, and the cast entry that makes it. Click a card to copy its entry.'),
    h('nav', null, h('a', { href: '/' }, '◀ Films'), h('a', { href: '?gallery=cast' }, 'Cast'), h('a', { href: '?gallery=sets' }, 'Sets'), ...sections.map(([title], i) => h('a', { href: `#s${i}` }, title.split(' (')[0]))),
    ...sections.flatMap(([title, entries], i) => [
      h('h2', { id: `s${i}` }, `${title} · ${entries.length}`),
      h(
        `div.grid${kind === 'sets' ? '.wide' : ''}`,
        null,
        ...entries.map((e) => {
          const pic = h('div.pic');
          jobs.push([e, pic]);
          return h(
            'div.card',
            {
              title: 'Click to copy',
              onclick: () => void navigator.clipboard?.writeText(e.spec).catch(() => {}),
            },
            pic,
            h('div.name', null, e.name),
            h('div.spec', null, e.spec),
          );
        }),
      ),
    ]),
  );
  document.body.append(body);
  for (const [e, pic] of jobs) {
    await new Promise((r) => setTimeout(r, 0));
    try {
      pic.replaceChildren(e.draw(gl));
    } catch (err) {
      pic.replaceChildren(h('span.spec', null, String((err as Error).message ?? err)));
    }
  }
  (window as unknown as { __ready: boolean }).__ready = true;
}
