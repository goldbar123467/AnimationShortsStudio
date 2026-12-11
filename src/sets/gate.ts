import * as THREE from 'three';
import { B } from '../world/blocks';
import { Rng } from '../util/rng';
import { BlockWorld, Boxes, disposeSet, gradientSky, setLights, stars } from './kit';
import type { CutSet } from '../engine/set';

/**
 * The sealing: a sheer cliff with a carved
 * double gate at dusk, its runes lighting one by one as an elf caster seals
 * it (`gate`); and behind it the vault (`vault`), dark but for a Super on its
 * pedestal and the wedge of dusk light the doors let in, narrowing to a line
 * and then nothing as they close. Both sets close the same doors on the same
 * cue.
 */

/** The doorway, in the cliff face at z = GATE.z: x from −w/2 to w/2, h high. */
export const GATE = { z: -8, w: 4, h: 8 };
/** The Super on its pedestal in the vault. */
export const PEDESTAL = { x: 0, z: -16, top: 1.5 };

export interface GateCue {
  /** The runes light, one each, between these. */
  runesFrom: number;
  runesTo: number;
  /** The doors swing in to a last line of light between these (eased), */
  closeFrom: number;
  lineAt: number;
  /** then that line closes, steadily, to shut. */
  closeTo: number;
}

/** How much of the line of light is left when the last stretch begins. */
const LINE = 0.06;

/** How open the doors are at `t`, 1 (wide) to 0 (shut). */
export function doorsOpen(c: GateCue, t: number): number {
  if (t >= c.lineAt) return Math.max(0, LINE * (1 - (t - c.lineAt) / (c.closeTo - c.lineAt)));
  const k = Math.max(0, Math.min(1, (t - c.closeFrom) / (c.lineAt - c.closeFrom)));
  return 1 - (1 - LINE) * k * k * (3 - 2 * k);
}

const OPEN_ANGLE = 1.75;

/** Two door leaves hinged at the doorway's sides, swung in (−z, into the vault) when open. */
function doors(): { group: THREE.Group; set(open: number): void } {
  const group = new THREE.Group();
  const wood = new THREE.MeshLambertMaterial({ color: '#4a4248' });
  const band = new THREE.MeshLambertMaterial({ color: '#2a2630' });
  const leaf = (side: -1 | 1) => {
    const hinge = new THREE.Group();
    hinge.position.set(side * (GATE.w / 2), 0, GATE.z);
    const slab = new THREE.Mesh(new THREE.BoxGeometry(GATE.w / 2, GATE.h, 0.3), wood);
    slab.position.set(-side * (GATE.w / 4), GATE.h / 2, 0);
    slab.castShadow = slab.receiveShadow = true;
    hinge.add(slab);
    for (const y of [1.2, 4, 6.8]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(GATE.w / 2, 0.3, 0.36), band);
      b.position.set(-side * (GATE.w / 4), y, 0);
      hinge.add(b);
    }
    group.add(hinge);
    return hinge;
  };
  const l = leaf(-1);
  const r = leaf(1);
  return {
    group,
    set(open) {
      l.rotation.y = open * OPEN_ANGLE;
      r.rotation.y = -open * OPEN_ANGLE;
    },
  };
}

/** The cliff and the vault behind it, in blocks: the face at GATE.z, the room carved behind the doorway. */
function cliff(seed: number, outside: boolean): BlockWorld {
  const w = new BlockWorld(84, 72, 40);
  const rng = new Rng(seed);
  for (let cz = 0; cz < w.d; cz++)
    for (let cx = 0; cx < w.w; cx++) {
      const x = cx - w.w / 2 + 0.5;
      const z = cz - w.d / 2 + 0.5;
      // the ground: gravel and stone before the face
      w.column(cx, cz, -1, rng.chance(0.3) ? B.GRAVEL : rng.chance(0.4) ? B.COBBLE : B.STONE, B.STONE, B.STONE);
      if (z > GATE.z) continue;
      // the face: sheer to 26, ragged at its top, with ledges
      const top = 24 + Math.round(Math.sin(x * 0.4) * 1.5 + Math.sin(x * 0.13 + 1) * 2 + rng.next());
      for (let y = 0; y <= top; y++) {
        const ledge = y % 7 === 6 && z > GATE.z - 1.5;
        w.set(cx, y, cz, ledge ? B.MOSSY_COBBLE : rng.chance(0.12) ? B.DEEPSLATE : rng.chance(0.2) ? B.COBBLE : B.STONE);
      }
    }
  // the face's first column (its middle just inside the face), and the column standing out of it
  const [gx, face] = w.col(0, GATE.z - 0.5);
  const out = face + 1;
  // the gate's frame: polished jambs and a lintel standing out of the face
  for (let y = 0; y <= GATE.h + 1; y++) for (const x of [-GATE.w / 2 - 1, GATE.w / 2]) w.set(gx + x, y, out, B.POLISHED);
  for (let x = -GATE.w / 2 - 1; x <= GATE.w / 2; x++) w.set(gx + x, GATE.h, out, B.POLISHED), w.set(gx + x, GATE.h + 1, out, B.BLACKSTONE);
  // the doorway through the face, and the vault behind it
  for (let y = 0; y < GATE.h; y++) for (let x = -GATE.w / 2; x < GATE.w / 2; x++) w.set(gx + x, y, face, 0);
  const gz = face;
  for (let z = gz - 12; z < gz; z++)
    for (let x = -5; x < 5; x++)
      for (let y = 0; y < 7; y++) {
        const [vx] = [gx + x];
        w.set(vx, y, z, 0);
        if (y === 0) w.set(vx, -1, z, (x + z) % 2 ? B.POLISHED : B.BLACKSTONE);
      }
  // columns down the vault's sides and a heap of gold at its back
  if (!outside)
    for (const z of [gz - 3, gz - 7, gz - 11])
      for (const x of [-5, 4])
        for (let y = 0; y < 7; y++) w.set(gx + x, y, z, B.POLISHED);
  if (!outside) for (const [x, z, h] of [[-3, gz - 11, 1], [2, gz - 11, 2], [3, gz - 10, 1], [-4, gz - 10, 1]] as const) for (let y = 0; y < h; y++) w.set(gx + x, y, z, B.GOLD_ORE);
  return w;
}

/** The runes: a column of glyphs up each jamb and a row across the lintel, lit in order. */
function runes(color: string): { group: THREE.Group; set(t: number, c: GateCue): void } {
  const group = new THREE.Group();
  const mats: THREE.MeshLambertMaterial[] = [];
  const glow = new THREE.Color(color);
  const at: [number, number][] = [];
  for (let y = 0.8; y < GATE.h; y += 1.4) at.push([-GATE.w / 2 - 0.5, y], [GATE.w / 2 + 0.5, y]);
  for (let x = -GATE.w / 2 + 0.3; x < GATE.w / 2; x += 1.1) at.push([x, GATE.h + 0.5]);
  for (const [x, y] of at) {
    const m = new THREE.MeshLambertMaterial({ color: '#2a2a30', emissive: '#000000' });
    mats.push(m);
    const r = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.06), m);
    r.position.set(x, y, GATE.z + 1.04);
    group.add(r);
  }
  // lit from the ground up: the jambs' pairs, then the lintel
  const order = mats.map((_, i) => i).sort((a, b) => at[a][1] - at[b][1] || at[a][0] - at[b][0]);
  return {
    group,
    set(t, c) {
      order.forEach((i, k) => {
        const on = Math.max(0, Math.min(1, (t - c.runesFrom - (k / order.length) * (c.runesTo - c.runesFrom)) / 0.2));
        mats[i].emissive.copy(glow).multiplyScalar(on * 1.3);
      });
    },
  };
}

/** The outside: the cliff at dusk, the gate, its braziers and runes. */
export function gateSet(quality: 'low' | 'high', cue: GateCue, court: string): CutSet {
  const group = new THREE.Group();
  group.add(cliff(41, true).mesh());
  group.add(gradientSky('#1a1c38', '#5a3e66', '#f08a50'));
  group.add(stars(160, 280, 9, 0.45));
  setLights(group, { sky: '#8a82b0', ground: '#3a3036', fill: 0.85, sun: '#ff9858', sunI: 1.6, sunAt: [60, 18, 60], rim: '#7080c0', rimI: 0.3, shadows: quality === 'high', shadowBox: 40 });
  const d = doors();
  group.add(d.group);
  const r = runes(court);
  group.add(r.group);
  // two braziers flanking the gate, burning
  const fire = new Boxes();
  const ember = new THREE.Color('#ff9a3a');
  for (const x of [-5.5, 5.5]) {
    fire.add(x, 0.5, GATE.z + 3, 0.9, 1, 0.9, new THREE.Color('#3a3236'));
    fire.add(x, 1.2, GATE.z + 3, 0.6, 0.4, 0.6, ember);
    const l = new THREE.PointLight('#ff8a3a', 2.2, 9, 2);
    l.position.set(x, 1.8, GATE.z + 3);
    group.add(l);
  }
  group.add(fire.build(new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: '#3a1a08' }), quality === 'high'));
  return {
    group,
    fog: { color: '#4a3e5c', density: 0.012 },
    background: '#1a1c38',
    air: [{ kind: 'wind', vol: 0.8 }],
    groundAt: () => 'gravel',
    heightAt: () => 0,
    update(_dt, t) {
      d.set(doorsOpen(cue, t));
      r.set(t, cue);
    },
    dispose: () => disposeSet(group),
  };
}

/** The inside: dark, the Super on its pedestal glowing, the doorway's light a wedge that narrows to nothing. */
export function vaultSet(quality: 'low' | 'high', cue: GateCue): CutSet {
  const group = new THREE.Group();
  group.add(cliff(41, false).mesh());
  group.add(new THREE.HemisphereLight('#3a3448', '#0a0a10', 0.22));
  const d = doors();
  group.add(d.group);
  // the dusk beyond the doorway: a bright wall the gap shows
  const beyond = new THREE.Mesh(new THREE.PlaneGeometry(14, 12), new THREE.MeshBasicMaterial({ color: '#ffb478', fog: false }));
  beyond.position.set(0, 5, GATE.z + 1.8);
  beyond.rotation.y = Math.PI;
  group.add(beyond);
  // the last line of light where the leaves meet (W20): nearly shut, the gap the eye sees is a glowing seam,
  // its width the line that is left, with a soft glow round it
  const seamMat = new THREE.MeshBasicMaterial({ color: '#ffe0b8', fog: false });
  const seam = new THREE.Mesh(new THREE.PlaneGeometry(1, GATE.h - 0.2), seamMat);
  const glowMat = new THREE.MeshBasicMaterial({ color: '#ffb070', transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(1, GATE.h), glowMat);
  for (const m of [seam, glow]) {
    m.position.set(0, GATE.h / 2, GATE.z - 0.17);
    m.rotation.y = Math.PI;
    m.renderOrder = 6;
    group.add(m);
  }
  // the light through the doorway: a spot whose beam narrows with the gap, and its wedge on the floor
  const spot = new THREE.SpotLight('#ffb070', 14, 26, 0.5, 0.35, 1.2);
  spot.position.set(0, 4.5, GATE.z + 1.2);
  spot.target.position.set(0, 0, PEDESTAL.z);
  if (quality === 'high') {
    spot.castShadow = true;
    spot.shadow.mapSize.set(1024, 1024);
  }
  group.add(spot, spot.target);
  const wedgeGeo = new THREE.BufferGeometry();
  const wedgeMat = new THREE.MeshBasicMaterial({ color: '#ffb070', vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const wedge = new THREE.Mesh(wedgeGeo, wedgeMat);
  wedge.position.y = 0.02;
  wedge.renderOrder = 5;
  group.add(wedge);
  const setWedge = (half: number) => {
    const L = 11;
    const pos = [-half, 0, GATE.z, half, 0, GATE.z, half * 2.2, 0, GATE.z - L, -half * 2.2, 0, GATE.z - L];
    wedgeGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    wedgeGeo.setAttribute('color', new THREE.Float32BufferAttribute([0.85, 0.85, 0.85, 0.85, 0.85, 0.85, 0, 0, 0, 0, 0, 0], 3));
    wedgeGeo.setIndex([0, 1, 2, 0, 2, 3]);
    wedgeGeo.computeBoundingSphere();
  };
  // the pedestal and the Super on it: a blade of the Super rarity's gold, its own small light
  const gold = '#f0c030';
  const stone = new THREE.MeshLambertMaterial({ color: '#5a5660' });
  const ped = new THREE.Group();
  for (const [w, h, y] of [[1.4, 0.3, 0], [0.8, 0.9, 0.3], [1.15, 0.3, 1.2]] as const) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), stone);
    m.position.y = y + h / 2;
    m.castShadow = m.receiveShadow = true;
    ped.add(m);
  }
  const blade = new THREE.MeshLambertMaterial({ color: '#c8ced8', emissive: gold, emissiveIntensity: 0.12 });
  const guard = new THREE.MeshLambertMaterial({ color: '#b8902a', emissive: gold, emissiveIntensity: 0.22 });
  const hilt = new THREE.MeshLambertMaterial({ color: '#3a2a20', emissive: gold, emissiveIntensity: 0.08 });
  const sword = new THREE.Group();
  const part = (w: number, h: number, d2: number, m: THREE.Material, y: number) => {
    const p = new THREE.Mesh(new THREE.BoxGeometry(w, h, d2), m);
    p.position.y = y;
    sword.add(p);
  };
  // the blade down into the stone, the guard, grip and pommel above it
  part(0.18, 1.3, 0.06, blade, -0.35);
  part(0.06, 1.3, 0.07, guard, -0.35);
  part(0.62, 0.11, 0.16, guard, 0.36);
  part(0.09, 0.42, 0.09, hilt, 0.62);
  part(0.15, 0.15, 0.15, guard, 0.9);
  sword.rotation.set(0, 0.55, 0.05);
  sword.position.set(0, PEDESTAL.top + 0.4, 0);
  ped.add(sword);
  const own = new THREE.PointLight(gold, 1.6, 4, 2);
  own.position.set(0, PEDESTAL.top + 0.6, 0.3);
  ped.add(own);
  ped.position.set(PEDESTAL.x, 0, PEDESTAL.z);
  group.add(ped);
  return {
    group,
    fog: { color: '#060608', density: 0.04 },
    background: '#000000',
    air: [{ kind: 'cave', vol: 1 }],
    groundAt: () => 'stone',
    heightAt: () => 0,
    update(_dt, t) {
      const open = doorsOpen(cue, t);
      d.set(open);
      // the gap between the leaves' edges, as the light's width
      const half = Math.max(0, Math.sin(open * OPEN_ANGLE) * (GATE.w / 2));
      setWedge(Math.min(GATE.w / 2, half));
      wedgeMat.opacity = Math.min(1, half * 1.4);
      wedge.visible = half > 0.004;
      spot.angle = Math.max(0.005, 0.5 * Math.min(1, half / (GATE.w / 2)));
      spot.intensity = 14 * Math.min(1, half * 2.5);
      beyond.visible = half > 0.002;
      const line = open < LINE * 1.5 ? Math.min(1, open / LINE) : 0;
      seam.visible = glow.visible = line > 0.002;
      seam.scale.x = 0.2 * line;
      glow.scale.x = 0.9 * line;
    },
    dispose: () => disposeSet(group),
  };
}
