import * as THREE from 'three';
import { B } from '../world/blocks';
import { Rng } from '../util/rng';
import { BlockWorld, disposeSet, gradientSky, setLights, stars, voxTree } from './kit';
import type { CutSet } from '../engine/set';

/**
 * Crash Site's woods at night: a ridge in the south where the hero sits by a
 * small fire, high enough over the woods to see the far clearing over their tops, its slope bare; the woods below it,
 * a glade in them under the ship's way in (S5), and far to the north the clearing the burning ship comes down in,
 * with its scar of broken trees. Moonlight from the east (screen right looking north); the campfire's orange; from
 * the impact on, the wreck's fire as the clearing's key.
 */

/** The hero's ridge: its crest and where they sit by the fire. */
export const RIDGE = { z: 30, top: 10 };
export const CAMP = { x: 0, z: 31.5 };
export const CAMPFIRE = { x: 0.9, z: 30.6 };
/** Where the ship comes to rest, and the scar it cuts on the way in (from `SCAR_FROM`, south-west of it). */
export const CRASH = { x: 4, z: -34 };
export const SCAR_FROM = { x: -14, z: -12 };
/** The glade under the ship's way in, where S5 looks straight up through a ring of trees. */
export const GLADE = { x: -35, z: -1, r: 5.5 };

/** The wreck at rest: its nose along the scar (`REST`, a facing), and a point by its length and out from its near side. */
export const REST = Math.atan2(CRASH.x - SCAR_FROM.x, CRASH.z - SCAR_FROM.z);
const NOSE = { x: Math.sin(REST), z: Math.cos(REST) };
/** The hull's side toward the ridge, where the Courts gather and the cameras stand. */
const NEAR = { x: -NOSE.z, z: NOSE.x };
export function wreckAt(along: number, out: number): { x: number; z: number } {
  return { x: CRASH.x + along * NOSE.x + out * NEAR.x, z: CRASH.z + along * NOSE.z + out * NEAR.z };
}
/** The wreck is the ship drawn larger than it flew at (a wreck to walk round); its torn back end burns. */
export const SHIP_SCALE = 1.4;
export const WRECK_FIRE = wreckAt(-4.6 * SHIP_SCALE, 0.6 * SHIP_SCALE);

const SIZE = 120;

/** The ground's height: the woods' floor, rising south into the ridge. */
export function heightOf(x: number, z: number): number {
  const ridge = Math.max(0, Math.min(1, (z - 14) / 14));
  return Math.round(ridge * ridge * (3 - 2 * ridge) * RIDGE.top + Math.sin(x * 0.21) * 0.4 * ridge);
}

export interface CrashCue {
  /** When the ship hits (its fire lights the clearing from here). */
  impact: number;
  /** When its wind reaches the ridge and lays the campfire flat (S7, on screen). */
  wind: number;
}

export function crashSet(quality: 'low' | 'high', cue: CrashCue): CutSet {
  const group = new THREE.Group();
  const rng = new Rng(707);
  const w = new BlockWorld(SIZE, SIZE, 36);
  // the scar: a trench of churned earth along the ship's line into the clearing
  const scar = (x: number, z: number) => {
    const ax = CRASH.x - SCAR_FROM.x;
    const az = CRASH.z - SCAR_FROM.z;
    const len = Math.hypot(ax, az);
    const u = ((x - SCAR_FROM.x) * ax + (z - SCAR_FROM.z) * az) / (len * len);
    if (u < 0 || u > 1.08) return 0;
    const off = Math.abs((x - SCAR_FROM.x) * az - (z - SCAR_FROM.z) * ax) / len;
    const width = 1.5 + u * 3.5;
    return off < width ? 1 - off / width : 0;
  };
  const clearing = (x: number, z: number) => Math.hypot(x - CRASH.x, (z - CRASH.z) * 0.8) < 15;
  const glade = (x: number, z: number) => Math.hypot(x - GLADE.x, z - GLADE.z) < GLADE.r;
  for (let cz = 0; cz < SIZE; cz++)
    for (let cx = 0; cx < SIZE; cx++) {
      const x = cx - SIZE / 2 + 0.5;
      const z = cz - SIZE / 2 + 0.5;
      const top = heightOf(x, z) - 1;
      const s = scar(x, z);
      const block = s > 0.25 ? (rng.chance(0.4) ? B.BLACKSTONE : B.COARSE) : clearing(x, z) ? (rng.chance(0.3) ? B.COARSE : B.PODZOL) : z > RIDGE.z - 4 ? (rng.chance(0.25) ? B.COARSE : B.GRASS) : rng.chance(0.2) ? B.PODZOL : B.GRASS;
      w.column(cx, cz, top, block, B.DIRT, B.STONE, -4);
    }
  // the woods: dense below the ridge, none on its slope or crest (the ridge sees over them), none in the clearing or the
  // glade; along the scar only stumps and fallen trunks
  for (let i = 0; i < 700; i++) {
    const x = (rng.next() - 0.5) * (SIZE - 8);
    const z = (rng.next() - 0.5) * (SIZE - 8);
    if (z > 13 || clearing(x, z) || glade(x, z)) continue;
    const [cx, cz] = w.col(x, z);
    const g = heightOf(x, z);
    if (w.grid.get(cx, g, cz)) continue;
    if (scar(x, z) > 0) {
      // snapped: a stump, and the rest of it lying along the ship's line
      if (rng.chance(0.5)) {
        w.set(cx, g, cz, B.LOG);
        if (rng.chance(0.5)) w.set(cx, g + 1, cz, B.LOG);
      }
      continue;
    }
    voxTree(w, cx, g, cz, 5 + Math.floor(rng.next() * 4), rng.chance(0.8) ? B.DARK_LEAVES : B.LEAVES, rng.chance(0.1) ? B.BIRCH_LOG : B.LOG);
  }
  group.add(w.mesh());
  // the hero's fire on the ridge: a ring of small stones and two crossed logs, low enough to sit beside
  const fg = heightOf(CAMPFIRE.x, CAMPFIRE.z);
  const pit = new THREE.Group();
  const stone = new THREE.MeshLambertMaterial({ color: '#6a6a72' });
  const wood = new THREE.MeshLambertMaterial({ color: '#5a3a22' });
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.22, 0.26), stone);
    s.position.set(Math.cos(a) * 0.55, 0.11, Math.sin(a) * 0.55);
    s.rotation.y = -a;
    pit.add(s);
  }
  for (const r of [0.5, -0.6]) {
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.16, 0.16), wood);
    l.position.y = 0.1;
    l.rotation.y = r;
    pit.add(l);
  }
  pit.position.set(CAMPFIRE.x, fg, CAMPFIRE.z);
  group.add(pit);

  // the night: a deep sky full of stars; moonlight from the east; the campfire; the wreck's fire, dark until it lands
  group.add(gradientSky('#03050d', '#0a1330', '#1c2a52'));
  group.add(stars(quality === 'high' ? 520 : 320, 280, 41, 0.9));
  setLights(group, { sky: '#3a4a7a', ground: '#06080e', fill: 0.85, sun: '#9cb8ff', sunI: 1.2, sunAt: [90, 55, 6], target: [0, 0, 0], rim: '#5a6aa8', rimI: 0.35, shadows: quality === 'high', shadowBox: 80 });
  const camp = new THREE.PointLight('#ff9a48', 1.6, 9, 1.6);
  camp.position.set(CAMPFIRE.x, fg + 0.8, CAMPFIRE.z);
  // the campfire's tongues on the log: small see-through boxes rising, shrinking and flickering
  const tongueMats = ['#ffd070', '#ff9a40', '#ff6a20'].map((c) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
  const flames = new THREE.Group();
  flames.position.set(CAMPFIRE.x, fg + 0.15, CAMPFIRE.z);
  const tongues = Array.from({ length: 6 }, (_, i) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.2), tongueMats[i % 3]);
    flames.add(m);
    return m;
  });
  const wreckLight = new THREE.PointLight('#ff7a30', 0, 40, 1);
  wreckLight.position.set(WRECK_FIRE.x, 4, WRECK_FIRE.z);
  group.add(camp, flames, wreckLight);

  return {
    group,
    fog: { color: '#0a1024', density: 0.008 },
    background: '#03050d',
    // crickets under the trees and the campfire's crackle near it
    air: [
      { kind: 'night', vol: 0.6 },
      { kind: 'fire', vol: 0.3 },
    ],
    groundAt: () => 'grass',
    heightAt: (x, z) => heightOf(x, z),
    update(_dt, t) {
      // the campfire breathes; the wreck burns from its landing, a flare, then a steady flicker
      camp.intensity = 1.45 + 0.25 * Math.sin(t * 11) * Math.sin(t * 7.3 + 1);
      const k = t - cue.impact;
      // the shockwave's wind reaches the ridge and lays the fire flat, away from the crash, for a breath
      const w = t - cue.wind;
      const wind = w > 0 && w < 1.8 ? Math.sin((w / 1.8) * Math.PI) : 0;
      tongues.forEach((m, i) => {
        const u = (t * 1.7 + i / tongues.length) % 1;
        const s = Math.max(0.05, (1.5 - u * 1.2) * (0.8 + 0.3 * Math.sin(t * 13 + i * 2.3)));
        m.scale.set(s * (1 + wind), s * (1 - wind * 0.6), s);
        m.position.set(Math.sin(i * 2.4 + t * 3) * 0.12, u * 0.6 * (1 - wind * 0.7), Math.cos(i * 1.9 + t * 2.6) * 0.12 + wind * u * 0.7);
      });
      wreckLight.intensity = k < 0 ? 0 : (k < 0.4 ? 40 * (1 - k / 0.4) : 0) + 7 + 1.5 * Math.sin(t * 8.7) * Math.sin(t * 5.1);
    },
    dispose: () => disposeSet(group),
  };
}
