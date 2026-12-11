import * as THREE from 'three';
import { Boxes, disposeSet, gradientSky } from '../../sets/kit';
import type { CutSet } from '../../engine/set';
import { COURT, PARTY } from './schoolPlaces';

/**
 * Sports and parties: a basketball gym (a court the long way along x, its hoops the plan's props at `HOOPS`, bleachers,
 * a clock on 4:30, a weights corner) and a street at night where everyone parties (houses with coloured windows,
 * strings of lights over the road, a dance floor that flashes).
 */

const c = (x: string) => new THREE.Color(x);
const FONT = 'Inter, "DejaVu Sans", sans-serif';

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

/** The court's hoops: their rims' middles (x, z) in the gym's own space, each facing the middle of the court. */
export const HOOPS = { east: { x: 11.2, z: 0 }, west: { x: -11.2, z: 0 } };

export function courtSet(quality: 'low' | 'high'): CutSet {
  const group = new THREE.Group();
  group.position.set(COURT.x, 0, COURT.z);
  const b = new Boxes();
  for (let x = -14; x < 14; x += 0.7) b.add(x + 0.35, -0.05, 0, 0.7, 0.1, 17, c(Math.round(x / 0.7) % 2 ? '#e0b070' : '#d6a462'));
  const line = (x: number, z: number, w: number, d: number, col = '#ffffff') => b.add(x, 0.003, z, w, 0.006, d, c(col));
  line(0, 7.5, 28, 0.08);
  line(0, -7.5, 28, 0.08);
  line(14, 0, 0.08, 15);
  line(-14, 0, 0.08, 15);
  line(0, 0, 0.08, 15);
  for (const sx of [-1, 1]) {
    // the key painted orange, its free-throw line, a three-point line in steps
    b.add(sx * 11.1, 0.002, 0, 5.8, 0.004, 4.9, c('#e8742a'));
    line(sx * 8.2, 0, 0.08, 4.9);
    for (let i = 0; i <= 16; i++) {
      const a = -Math.PI / 2 + (i / 16) * Math.PI;
      line(sx * (12.4 - Math.cos(a) * 6.7), Math.sin(a) * 6.7, 0.25, 0.08);
    }
  }
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    line(Math.cos(a) * 1.8, Math.sin(a) * 1.8, 0.3, 0.3);
  }
  // walls, bleachers along the far side, a weights corner
  for (const [x, z, w, d] of [
    [0, -11, 32, 0.3],
    [-16, 0, 0.3, 22],
    [16, 0, 0.3, 22],
  ] as const) {
    b.add(x, 1.2, z, w, 2.4, d, c('#1b3a8a'));
    b.add(x, 5.4, z, w, 6, d, c('#e8e2d2'));
  }
  for (let i = 0; i < 6; i++) b.add(0, 0.25 + i * 0.5, -8.6 - i * 0.4, 24, 0.5, 0.45, c(i % 2 ? '#8a5a32' : '#7a4e2a'));
  b.add(13.0, 0.45, 9.0, 1.4, 0.12, 0.45, c('#2c3040'));
  b.add(13.0, 0.22, 9.0, 0.2, 0.45, 0.2, c('#3a3f4b'));
  for (let i = 0; i < 5; i++) b.add(10.5 + i * 0.45, 0.2, 10.2, 0.16, 0.16, 0.5, c('#1f222b'));
  b.add(11.4, 0.6, 10.4, 2.6, 0.08, 0.6, c('#9aa3ad'));
  const solid = b.build(new THREE.MeshLambertMaterial(), quality === 'high');
  solid.receiveShadow = true;
  group.add(solid);
  const clock = sign(2.2, 0.9, '#111318', '#ff4a3a', '4:30');
  clock.position.set(0, 6.0, -10.84);
  group.add(clock);
  const banner = sign(7, 1.1, '#1b3a8a', '#ff6c0e', 'HUSS HOUSE');
  banner.position.set(0, 4.6, -10.84);
  group.add(banner);
  const hemi = new THREE.HemisphereLight('#fff8ec', '#8a6a44', 1.1);
  const sun = new THREE.DirectionalLight('#fff4e0', 1.0);
  sun.position.set(4, 14, 9);
  sun.target.position.set(0, 0, 0);
  if (quality === 'high') {
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 12, bottom: -12, near: 0.5, far: 40 });
    sun.shadow.bias = -0.0008;
  }
  group.add(hemi, sun, sun.target);
  for (const x of [-9, -3, 3, 9])
    for (const z of [-4, 4]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(2, 0.08, 1), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
      p.position.set(x, 8.3, z);
      group.add(p);
    }
  return { group, fog: null, background: '#e8e2d2', heightAt: () => 0, update() {}, dispose: () => disposeSet(group) };
}

/** The party street at night; `bright` lifts the light so faces read away from the dance floor (Party Poopers). */
export function partySet(quality: 'low' | 'high', bright = false): CutSet {
  const group = new THREE.Group();
  group.position.set(PARTY.x, 0, PARTY.z);
  const b = new Boxes();
  b.add(0, 0.01, 2.5, 40, 0.02, 5, c('#2c3040'));
  b.add(0, 0.04, -0.6, 40, 0.08, 1.2, c('#5a5f6a'));
  const houses: [number, string, string][] = [
    [-9, '#3a3f5c', '#ff6fae'],
    [-3, '#2f4a5c', '#7fd0ff'],
    [3, '#4a3a5c', '#ffd24a'],
    [9, '#33424f', '#5ad18a'],
  ];
  for (const [x, wall, glow] of houses) {
    b.add(x, 1.8, -4.5, 5, 3.6, 5, c(wall));
    for (let k = 0; k < 4; k++) b.add(x, 3.75 + k * 0.3, -4.5, 5.4 - k * 1.3, 0.3, 5.4, c('#1f222b'));
    for (const dx of [-1.4, 1.4]) b.add(x + dx, 1.9, -1.98, 1.2, 1.0, 0.04, c(glow));
    b.add(x, 1.0, -1.98, 0.9, 2.0, 0.04, c('#5c3a20'));
  }
  const solid = b.build(new THREE.MeshLambertMaterial(), quality === 'high');
  solid.receiveShadow = true;
  group.add(solid);
  // the dance floor's tiles, flashing; strings of lights over the road
  const tiles: THREE.MeshBasicMaterial[] = [];
  const cols = ['#ff4a3a', '#ffd24a', '#3fa7ff', '#5ad18a', '#d9a0ff', '#ff8a3c'];
  for (let i = 0; i < 6; i++)
    for (let k = 0; k < 4; k++) {
      const m = new THREE.MeshBasicMaterial({ color: cols[(i + k) % cols.length] });
      tiles.push(m);
      const t = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.04, 0.95), m);
      t.position.set(-2.5 + i, 0.03, 1.0 + k);
      group.add(t);
    }
  const bulbs: THREE.Mesh[] = [];
  for (const z of [0.5, 4.5])
    for (let i = 0; i < 40; i++) {
      const x = -19.5 + i;
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 4), new THREE.MeshBasicMaterial({ color: cols[i % cols.length] }));
      bulb.position.set(x, 4.2 - 0.5 * Math.sin(((i % 8) / 8) * Math.PI), z);
      bulbs.push(bulb);
      group.add(bulb);
    }
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), new THREE.MeshLambertMaterial({ color: '#1f3a28' }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.005;
  group.add(ground);
  group.add(gradientSky('#05060c', '#141a3a', '#2a2050', 200));
  const hemi = new THREE.HemisphereLight(bright ? '#c8c0f0' : '#8a7ad0', bright ? '#4a4060' : '#241c38', bright ? 2.0 : 1.15);
  const party = new THREE.PointLight('#ff6fae', 14, 12, 1.4);
  party.position.set(0, 3, 2.5);
  const party2 = new THREE.PointLight('#3fa7ff', 14, 12, 1.4);
  party2.position.set(4, 3, 2.5);
  group.add(hemi, party, party2);
  if (bright) {
    const warm = new THREE.PointLight('#ffe0c0', 16, 14, 1.3);
    warm.position.set(-4.5, 3.2, 4.5);
    group.add(warm);
  }
  return {
    group,
    fog: { color: '#141a3a', near: 30, far: 120 },
    background: '#05060c',
    heightAt: () => 0,
    update(_dt, t) {
      const beat = Math.floor(t * 4);
      tiles.forEach((m, i) => m.color.set(cols[(i + beat) % cols.length]));
      party.intensity = 10 + 6 * Math.sin(t * 8);
      party2.intensity = 10 + 6 * Math.sin(t * 8 + 2);
      bulbs.forEach((bl, i) => (bl.visible = (i + beat) % 3 !== 0));
    },
    dispose: () => disposeSet(group),
  };
}
