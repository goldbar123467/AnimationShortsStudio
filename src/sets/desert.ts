import * as THREE from 'three';
import { B } from '../world/blocks';
import { Rng } from '../util/rng';
import { BlockWorld, disposeSet, glowTexture, gradientSky, setLights } from './kit';
import type { CutSet } from '../engine/set';

/**
 * The Landing's desert at noon: a flat plain in the north where the Sun Court lays out a
 * landing field (rings of lights in the sand, plates half laid, stacks of plates, a beacon on the main pad), dunes
 * round it, and in the south the dune the hero comes over, a rock on its crest. A hard white sun high in the south,
 * behind the cameras that look at the field, so the shadows fall black away from them; a haze over the far plain.
 */

/** The main pad, where the Dropship sets its walker down and the beacon stands. */
export const MAIN_PAD = { x: 0, z: -20, r: 8 };
/** The other pads: one laid, two only rings of lights. */
export const PADS = [
  { x: -26, z: -34, r: 6, laid: 1 },
  { x: 24, z: -38, r: 6, laid: 0 },
  { x: -4, z: -54, r: 6, laid: 0 },
];
/** Where the plates are stacked, and where the skeletons carry them from. */
export const STACKS = [
  { x: -15, z: -7 },
  { x: 14, z: -5 },
];
/** The dune's crest in the south, and the rock on it the hero crouches behind. */
export const DUNE = { z: 26, top: 6 };
export const ROCK = { x: 0, z: 25.2 };
/** The beacon on the main pad's laid west half, and its top, where the Regent's projector stands. */
export const BEACON = { x: MAIN_PAD.x - 3, z: MAIN_PAD.z - 1 };
export const BEACON_TOP = 3.2;
/** The sun's direction (from the field's middle), high in the south. */
export const SUN_AT: [number, number, number] = [12, 95, 62];

const SIZE = 150;
const smooth = (u: number) => {
  const k = Math.max(0, Math.min(1, u));
  return k * k * (3 - 2 * k);
};

/** The ground's height: the flat plain, the hero's dune in the south, dunes rising round the field's far sides. */
export function heightOf(x: number, z: number): number {
  const dune = z < 26 ? DUNE.top * smooth((z - 16) / 10) : DUNE.top - 3 * smooth((z - 26) / 16);
  const sides = Math.max(0, Math.abs(x) - 42) * 0.35 + Math.max(0, -64 - z) * 0.35;
  const ripple = (Math.sin(x * 0.13 + z * 0.05) + Math.sin(z * 0.17 - x * 0.04)) * 0.6 * smooth((Math.abs(x) - 38) / 8 + Math.max(0, -60 - z) / 8);
  return Math.round(Math.max(dune, Math.min(14, sides + ripple)));
}

export interface DesertCue {
  /** While the Dropship passes between the sun and the field (L3), the light dims. */
  shade: [number, number];
}

export function landingSet(quality: 'low' | 'high', cue: DesertCue): CutSet {
  const group = new THREE.Group();
  const rng = new Rng(808);
  const w = new BlockWorld(SIZE, SIZE, 24);
  for (let cz = 0; cz < SIZE; cz++)
    for (let cx = 0; cx < SIZE; cx++) {
      const x = cx - SIZE / 2 + 0.5;
      const z = cz - SIZE / 2 + 0.5;
      const top = heightOf(x, z) - 1;
      const block = rng.chance(0.12) ? B.RED_SAND : rng.chance(0.05) ? B.SANDSTONE : B.SAND;
      w.column(cx, cz, top, block, B.SAND, B.SANDSTONE, -3);
    }
  // the rock on the crest, the hero's cover: sandstone and terracotta, waist high on its north face
  const [rx, rz] = w.col(ROCK.x, ROCK.z);
  const rg = heightOf(ROCK.x, ROCK.z);
  for (const [dx, dz, h] of [[0, 0, 2], [1, 0, 2], [-1, 0, 1], [0, -1, 1], [1, -1, 1], [2, 0, 1]]) for (let y = 0; y < h; y++) w.set(rx + dx, rg + y, rz + dz, y === h - 1 && dx === 1 ? B.TERRACOTTA : B.SANDSTONE);
  group.add(w.mesh());

  // the pads: rings of gold lights in the sand, their plates laid in part; the beacon on the main pad
  const metal = new THREE.MeshLambertMaterial({ color: '#7a808c' });
  const lampMat = new THREE.MeshBasicMaterial({ color: '#ffd24a' });
  const lamps: THREE.Matrix4[] = [];
  const slabs: THREE.Matrix4[] = [];
  const at = (x: number, y: number, z: number, sx = 1, sy = 1, sz = 1, ry = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(sx, sy, sz));
  const pad = (p: { x: number; z: number; r: number }, laid: number) => {
    const n = Math.round(p.r * 3.2);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      lamps.push(at(p.x + Math.cos(a) * p.r, 0.08, p.z + Math.sin(a) * p.r, 0.6, 0.16, 0.6, -a));
    }
    // plates in a grid inside the ring, the first `laid` share of them down (west to east)
    for (let gx = -p.r + 1; gx <= p.r - 1; gx += 2)
      for (let gz = -p.r + 1; gz <= p.r - 1; gz += 2) {
        if (Math.hypot(gx, gz) > p.r - 0.8) continue;
        if ((gx + p.r) / (2 * p.r) > laid) continue;
        slabs.push(at(p.x + gx, 0.05, p.z + gz, 1.9, 0.12, 1.9));
      }
  };
  pad(MAIN_PAD, 0.55);
  for (const p of PADS) pad(p, p.laid);
  // the stacks of plates waiting
  for (const s of STACKS) for (let i = 0; i < 6; i++) slabs.push(at(s.x + (i % 2) * 0.1, 0.1 + i * 0.18, s.z, 1.8, 0.16, 1.8, i * 0.05));
  const inst = (geo: THREE.BufferGeometry, mat: THREE.Material, list: THREE.Matrix4[], shadows: boolean) => {
    const m = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((x, i) => m.setMatrixAt(i, x));
    m.receiveShadow = true;
    m.castShadow = shadows;
    return m;
  };
  group.add(inst(new THREE.BoxGeometry(1, 1, 1), lampMat, lamps, false), inst(new THREE.BoxGeometry(1, 1, 1), metal, slabs, true));
  const dark = new THREE.MeshLambertMaterial({ color: '#3a3f4a' });
  const beacon = new THREE.Mesh(new THREE.BoxGeometry(0.9, BEACON_TOP, 0.9), dark);
  beacon.position.set(BEACON.x, BEACON_TOP / 2, BEACON.z);
  beacon.castShadow = true;
  const beaconLamp = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.25, 1.0), lampMat);
  beaconLamp.position.set(BEACON.x, BEACON_TOP - 0.3, BEACON.z);
  group.add(beacon, beaconLamp);
  // light masts round the main pad, so the field reads as a works from far off
  for (const [dx, dz] of [[-7, 7], [7, 7], [-7, -7], [7, -7]]) {
    const mast = new THREE.Mesh(new THREE.BoxGeometry(0.4, 7, 0.4), dark);
    mast.position.set(MAIN_PAD.x + dx, 3.5, MAIN_PAD.z + dz);
    mast.castShadow = true;
    const head = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.4, 0.5), lampMat);
    head.position.set(MAIN_PAD.x + dx, 7.1, MAIN_PAD.z + dz);
    group.add(mast, head);
  }

  // noon: a deep blue overhead going pale at the sand; the sun's disc high in the south; black shadows toward the lens
  group.add(gradientSky('#2a64c0', '#7aa8e0', '#f0e2c4'));
  const sunDisc = new THREE.Mesh(new THREE.BoxGeometry(14, 14, 14), new THREE.MeshBasicMaterial({ color: '#fffbe8', fog: false }));
  const dir = new THREE.Vector3(...SUN_AT).normalize();
  sunDisc.position.copy(dir.multiplyScalar(240)).add(new THREE.Vector3(0, 0, -15));
  // its glare: a round soft glow facing the lens, painted in code
  const glare = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: '#fff4d0', transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  glare.scale.setScalar(110);
  glare.position.copy(sunDisc.position);
  group.add(sunDisc, glare);
  const sun = setLights(group, { sky: '#cfe2ff', ground: '#e8c890', fill: 0.75, sun: '#fff6e0', sunI: 1.6, sunAt: SUN_AT, target: [0, 0, -15], shadows: quality === 'high', shadowBox: 80 });
  // the haze over the far plain: thin bands at the horizon, breathing
  const hazeMat = new THREE.MeshBasicMaterial({ color: '#fff4dc', transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const haze = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(110 + i * 12, 110 + i * 12, 3 + i * 2, 48, 1, true), hazeMat);
    band.position.set(0, 1.5 + i * 1.2, -15);
    haze.add(band);
  }
  group.add(haze);
  const fill = group.children.find((c): c is THREE.HemisphereLight => c instanceof THREE.HemisphereLight)!;

  return {
    group,
    fog: { color: '#eadcc0', density: 0.006 },
    background: '#7aa8e0',
    // hot wind over the sand
    air: [{ kind: 'wind', vol: 0.8 }],
    groundAt: () => 'gravel',
    heightAt: (x, z) => heightOf(x, z),
    update(_dt, t) {
      // the Dropship between the sun and the field: the light drops for its passing, then comes back
      const [a, b] = cue.shade;
      const k = t > a && t < b ? Math.sin(((t - a) / (b - a)) * Math.PI) : 0;
      sun.intensity = 1.6 * (1 - 0.75 * k);
      fill.intensity = 0.75 * (1 - 0.45 * k);
      haze.children.forEach((band, i) => (band.position.y = 1.5 + i * 1.2 + Math.sin(t * 1.7 + i * 2) * 0.25));
      hazeMat.opacity = 0.16 + 0.04 * Math.sin(t * 2.3);
    },
    dispose: () => {
      glare.material.map?.dispose();
      disposeSet(group);
    },
  };
}
