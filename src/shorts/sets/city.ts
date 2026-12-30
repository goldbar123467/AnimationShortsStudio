import * as THREE from 'three';
import { Boxes, disposeSet, gradientSky, setLights } from '../../sets/kit';
import type { CutSet } from '../../engine/set';
import { CITY, NAP } from './schoolPlaces';
import { skyLife } from './life';

/**
 * A city street: a main street of houses and shops along x (their fronts on z = `FRONT`), a sidewalk with lampposts
 * and a bench, the road, and past a strip of grass a highway the plan's cars (and a runner on fire) race along. One building is
 * far taller than the rest (`TOWER`), its flat roof the highest in town. And a bedroom at one in the afternoon.
 */

const c = (x: string) => new THREE.Color(x);
const FONT = '"Arial Black", "Segoe UI Black", Arial, sans-serif';

/** The buildings' fronts (z), the sidewalk's middle and the road's (z), in the town's own space. */
export const STREET = { front: -0.2, walk: 0.95, road: 3.5, highway: 11.5 };
/** The tall building: its middle (x), width and height; its front wall is the street's front. */
export const TOWER = { x: 2, w: 5, h: 9 };
/** The lampposts along the sidewalk (x), at z. */
export const LAMPS = { x: [-12, -6.5, -1, 5, 11], z: 1.55, h: 3.4 };
/** The bench on the sidewalk (a runner can jump it). */
export const BENCH = { x: 9, z: 0.9 };
/** The highway's lanes' middles (z). */
export const LANES = [9.6, 11.5, 13.4];

function sign(w: number, h: number, bg: string, fg: string, text: string): THREE.Mesh {
  const cv = document.createElement('canvas');
  cv.width = Math.round(w * 160);
  cv.height = Math.round(h * 160);
  const g = cv.getContext('2d')!;
  g.fillStyle = bg;
  g.fillRect(0, 0, cv.width, cv.height);
  g.fillStyle = fg;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  let px = cv.height * 0.6;
  g.font = `900 ${px}px ${FONT}`;
  px *= Math.min(1, (cv.width * 0.9) / g.measureText(text).width);
  g.font = `900 ${px}px ${FONT}`;
  g.fillText(text, cv.width / 2, cv.height * 0.54);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex }));
}

/** The street's buildings, left to right: middle (x), height, wall, roof or trim, and whether it is a shop (flat). */
const ROW: [number, number, string, string, boolean][] = [
  [-36, 3.2, '#e8d6b0', '#7a3b2a', false],
  [-30.5, 4.4, '#9fc8e6', '#ffffff', true],
  [-25, 3.0, '#f0b0a0', '#3a3f4b', false],
  [-19.5, 3.4, '#c9e0c0', '#7a3b2a', false],
  [-14, 3.2, '#e8d6b0', '#3a3f4b', false],
  [-8.5, 4.6, '#7fb2e6', '#ffffff', true],
  [-3, 3.4, '#f3e0b0', '#7a3b2a', false],
  [7, 3.2, '#c9e0c0', '#3a3f4b', false],
  [12.5, 4.2, '#f0b0a0', '#ffffff', true],
  [18, 3.0, '#e8d6b0', '#7a3b2a', false],
  [23.5, 4.4, '#d9a0ff', '#ffffff', true],
  [29, 3.2, '#9fc8e6', '#3a3f4b', false],
  [34.5, 3.4, '#f3e0b0', '#7a3b2a', false],
];

/** The town by day, at night (`true`: a dark sky, lit windows, the lampposts glowing), or at dusk: the windows lit under a pink and violet sky. */
export function citySet(quality: 'low' | 'high', when: boolean | 'dusk' = false): CutSet {
  const dusk = when === 'dusk';
  const night = when !== false;
  const group = new THREE.Group();
  group.position.set(CITY.x, 0, CITY.z);
  const b = new Boxes();
  const F = STREET.front;
  // the road (its middle line dashed), the sidewalk with a curb, the highway past the grass with its rails
  b.add(0, 0.01, STREET.road, 120, 0.02, 3.6, c('#50555f'));
  for (let x = -58; x < 60; x += 3) b.add(x, 0.025, STREET.road, 1.4, 0.01, 0.12, c('#f4d24a'));
  b.add(0, 0.04, STREET.walk, 120, 0.08, 1.5, c('#c9cdd4'));
  b.add(0, 0.06, STREET.walk + 0.76, 120, 0.12, 0.08, c('#9aa3ad'));
  b.add(0, 0.012, STREET.highway, 120, 0.02, 6.2, c('#43474f'));
  for (const z of [LANES[0] + 0.95, LANES[1] + 0.95])
    for (let x = -58; x < 60; x += 4) b.add(x, 0.028, z, 2.0, 0.01, 0.12, c('#f4f4f0'));
  for (const z of [STREET.highway - 3.2, STREET.highway + 3.2]) {
    b.add(0, 0.55, z, 120, 0.25, 0.08, c('#c9cdd4'));
    for (let x = -58; x < 60; x += 2.5) b.add(x, 0.3, z, 0.1, 0.6, 0.1, c('#8a929c'));
  }
  // the buildings: walls, a stepped roof or a flat one with a trim, a door, windows
  for (const [x, h, wall, roof, shop] of ROW) {
    b.add(x, h / 2, F - 2.5, 5, h, 5, c(wall));
    if (shop) {
      b.add(x, h + 0.12, F - 2.5, 5.2, 0.24, 5.2, c(roof));
      b.add(x, 1.15, F + 0.02, 3.0, 1.5, 0.05, c('#bfe2f6'));
      b.add(x, 2.15, F + 0.35, 4.6, 0.12, 0.7, c(roof === '#ffffff' ? '#d8342a' : roof));
    } else {
      for (let i = 0; i < 4; i++) b.add(x, h + 0.16 + i * 0.3, F - 2.5, 5.4 - i * 1.3, 0.3, 5.4, c(roof));
      b.add(x - 1.3, 1.6, F + 0.02, 0.9, 0.8, 0.05, c(night ? '#ffd87a' : '#9fc8e6'));
      b.add(x + 1.3, 1.6, F + 0.02, 0.9, 0.8, 0.05, c(night ? '#ffd87a' : '#9fc8e6'));
    }
    b.add(x, 0.95, F + 0.03, 0.9, 1.9, 0.05, c('#5c3a20'));
  }
  // the tower: brick, rows of windows, a flat roof with a low wall round it, a door
  const T = TOWER;
  b.add(T.x, T.h / 2, F - 2.5, T.w, T.h, 5, c('#b8503a'));
  b.add(T.x, T.h + 0.05, F - 2.5, T.w + 0.1, 0.1, 5.1, c('#6b2d24'));
  for (const [dx, dz, w, d] of [
    [0, -0.05, T.w + 0.1, 0.2],
    [0, -4.95, T.w + 0.1, 0.2],
    [-T.w / 2, -2.5, 0.2, 5.1],
    [T.w / 2, -2.5, 0.2, 5.1],
  ] as const)
    b.add(T.x + dx, T.h + 0.3, F + dz, w, 0.5, d, c('#8a3a2a'));
  for (let y = 1.9; y < T.h - 0.6; y += 1.5) for (const dx of [-1.5, 0, 1.5]) b.add(T.x + dx, y, F + 0.02, 0.8, 0.9, 0.05, c(night && (dx + y) % 3 > 1 ? '#ffe08a' : night ? '#2c3550' : '#cfe6f6'));
  b.add(T.x, 0.95, F + 0.03, 1.1, 1.9, 0.05, c('#3a2414'));
  // lampposts
  for (const x of LAMPS.x) {
    b.add(x, LAMPS.h / 2, LAMPS.z, 0.14, LAMPS.h, 0.14, c('#2c3040'));
    b.add(x, LAMPS.h, LAMPS.z + 0.25, 0.1, 0.1, 0.6, c('#2c3040'));
    b.add(x, LAMPS.h - 0.12, LAMPS.z + 0.5, 0.36, 0.24, 0.36, c('#fff6d0'));
  }
  // the bench
  b.add(BENCH.x, 0.42, BENCH.z, 1.6, 0.08, 0.45, c('#8a5a32'));
  b.add(BENCH.x, 0.7, BENCH.z - 0.22, 1.6, 0.4, 0.08, c('#8a5a32'));
  for (const dx of [-0.7, 0.7]) b.add(BENCH.x + dx, 0.21, BENCH.z, 0.08, 0.42, 0.4, c('#2c3040'));
  // trees on the grass between the street and the highway, none in front of the tower: a camera across the street sees it
  for (let x = -42; x <= 38; x += 8) {
    b.add(x, 1.0, 6.9, 0.35, 2.0, 0.35, c('#7a5232'));
    b.add(x, 2.4, 6.9, 1.8, 1.4, 1.8, c('#3f9a3a'));
  }
  const solid = b.build(new THREE.MeshLambertMaterial(), quality === 'high');
  solid.receiveShadow = true;
  group.add(solid);
  const name = sign(3.6, 0.7, '#f3efe4', '#6b2d24', 'TALLEST BUILDING');
  name.position.set(T.x, T.h - 0.5, F + 0.04);
  group.add(name);
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), new THREE.MeshLambertMaterial({ color: dusk ? '#56813f' : night ? '#35633a' : '#78c25a' }));
  grass.rotation.x = -Math.PI / 2;
  grass.position.y = -0.005;
  grass.receiveShadow = true;
  group.add(grass);
  if (dusk) {
    group.add(gradientSky('#3b2f78', '#a8528c', '#ffb27a', 220));
    // the last of the sun, low and gold from across the street: it lights the faces turned to the camera
    setLights(group, { sky: '#d9b8e8', ground: '#7a5a50', fill: 1.0, sun: '#ffc98a', sunI: 1.9, sunAt: [9, 9, 20], shadows: false });
    for (const x of LAMPS.x) {
      const lamp = new THREE.PointLight('#ffcf80', 5, 7, 1.6);
      lamp.position.set(x, LAMPS.h - 0.3, LAMPS.z + 0.5);
      group.add(lamp);
    }
    return { group, fog: { color: '#d98a8a', near: 45, far: 200 }, background: '#a8528c', heightAt: () => 0, update() {}, dispose: () => disposeSet(group) };
  }
  if (night) {
    group.add(gradientSky('#060a1e', '#141c44', '#2a2a5a', 220));
    // the key light comes low and warm from across the street, like lamps there: it lights the faces turned to the camera
    setLights(group, { sky: '#7f8fd8', ground: '#2a3050', fill: 0.75, sun: '#ffd9a8', sunI: 1.5, sunAt: [5, 9, 22], shadows: false });
    // the lampposts' warm pools
    for (const x of LAMPS.x) {
      const lamp = new THREE.PointLight('#ffcf80', 7, 7, 1.6);
      lamp.position.set(x, LAMPS.h - 0.3, LAMPS.z + 0.5);
      group.add(lamp);
    }
    const moon = new THREE.Mesh(new THREE.SphereGeometry(3, 16, 12), new THREE.MeshBasicMaterial({ color: '#fff6d0' }));
    moon.position.set(-40, 50, -120);
    group.add(moon);
    return { group, fog: { color: '#141c44', near: 40, far: 180 }, background: '#0b1030', heightAt: () => 0, update() {}, dispose: () => disposeSet(group) };
  }
  group.add(gradientSky('#2f86e6', '#8fd2ff', '#e8f7ff', 220));
  const sky = skyLife(group, { y: [34, 50] });
  setLights(group, { sky: '#eef8ff', ground: '#6f9a58', fill: 1.2, sun: '#fff1d6', sunI: 1.5, sunAt: [8, 22, 16], shadows: quality === 'high', shadowBox: 24 });
  return { group, fog: { color: '#d6eeff', near: 60, far: 220 }, background: '#9fd6ff', heightAt: () => 0, update: (_dt, t) => sky(t), dispose: () => disposeSet(group) };
}

/** The bedroom's bed (its head toward −z): its middle and its top. */
export const NAP_BED = { x: 0, z: -0.6, top: 0.5 };

export function napSet(quality: 'low' | 'high'): CutSet {
  const group = new THREE.Group();
  group.position.set(NAP.x, 0, NAP.z);
  const b = new Boxes();
  for (let x = -4; x < 4; x += 0.5) b.add(x + 0.25, -0.05, 0, 0.5, 0.1, 8, c(Math.round(x * 2) % 2 ? '#b08a62' : '#a07a54'));
  b.add(0, 1.5, -3.2, 8, 3, 0.15, c('#9fd0c0'));
  for (const x of [-4, 4]) b.add(x, 1.5, 0, 0.15, 3, 8, c('#8cc2b2'));
  // the window on a bright day, the sun in it
  b.add(-1.8, 1.9, -3.1, 1.7, 1.2, 0.04, c('#ffffff'));
  b.add(-1.8, 1.9, -3.08, 1.55, 1.05, 0.02, c('#8fd2ff'));
  b.add(-1.4, 2.15, -3.06, 0.3, 0.3, 0.02, c('#ffe066'));
  // the bed, its pillow and headboard; a nightstand
  const B = NAP_BED;
  b.add(B.x, 0.22, B.z, 1.2, 0.44, 2.3, c('#5c3a20'));
  b.add(B.x, 0.5, B.z + 0.3, 1.15, 0.12, 1.6, c('#2a9d8f'));
  b.add(B.x, 0.52, B.z - 0.82, 0.75, 0.14, 0.42, c('#f6f6f6'));
  b.add(B.x, 0.65, B.z - 1.15, 1.2, 0.9, 0.1, c('#5c3a20'));
  b.add(1.2, 0.3, B.z - 0.9, 0.6, 0.6, 0.5, c('#8a5a32'));
  // posters on the wall
  b.add(2.0, 1.9, -3.1, 0.8, 1.0, 0.03, c('#ff6c0e'));
  b.add(3.0, 1.7, -3.1, 0.6, 0.8, 0.03, c('#3fa7ff'));
  const solid = b.build(new THREE.MeshLambertMaterial(), quality === 'high');
  solid.receiveShadow = true;
  group.add(solid);
  const clock = sign(0.5, 0.22, '#111318', '#ff4a3a', '1:00 PM');
  clock.position.set(1.2, 0.72, B.z - 0.9 + 0.26);
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.28, 0.2), new THREE.MeshLambertMaterial({ color: '#1f222b' }));
  box.position.set(1.2, 0.72, B.z - 0.9 + 0.15);
  group.add(box, clock);
  setLights(group, { sky: '#ffffff', ground: '#a07a54', fill: 1.3, sun: '#fff4e0', sunI: 1.1, sunAt: [-4, 6, 5], shadows: quality === 'high', shadowBox: 6 });
  return { group, fog: null, background: '#8fd2ff', heightAt: () => 0, update() {}, dispose: () => disposeSet(group) };
}
