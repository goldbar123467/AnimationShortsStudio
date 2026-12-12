import * as THREE from 'three';
import { Boxes, disposeSet, gradientSky, setLights } from '../../sets/kit';
import type { CutSet } from '../../engine/set';
import { surroundings } from './surroundings';
import { skyLife } from './life';
import { AMUSE, BEACH, BEDROOM, PARK, WINTER } from './schoolPlaces';

/**
 * The winter break short's places: a snowy street of houses (snow falling, friends' faces at the windows the plan
 * puts there), a beach, a park with a pond, an amusement park (a roller coaster's track the plan's car rides along
 * `COASTER`, a turning Ferris wheel, striped tents), and a bedroom of four beds for the sleepless night.
 */

const c = (x: string) => new THREE.Color(x);

/** A snowfall round a point: flakes that drift down and wrap round, `n` of them in a box `w` × `h` × `d`. */
function snowfall(n: number, w: number, h: number, d: number): { points: THREE.Points; update(t: number): void } {
  const pos = new Float32Array(n * 3);
  const seed = Array.from({ length: n }, (_, i) => [Math.sin(i * 12.9898) * 43758.5453, Math.sin(i * 78.233) * 12543.123, Math.sin(i * 39.425) * 98731.77].map((x) => x - Math.floor(x)));
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const points = new THREE.Points(geo, new THREE.PointsMaterial({ color: '#ffffff', size: 0.09, transparent: true, opacity: 0.9, depthWrite: false }));
  points.frustumCulled = false;
  const update = (t: number) => {
    for (let i = 0; i < n; i++) {
      const [a, b, k] = seed[i];
      pos[i * 3] = (a - 0.5) * w + Math.sin(t * 0.8 + i) * 0.3;
      pos[i * 3 + 1] = h - ((b * h + t * (0.7 + k * 0.5)) % h);
      pos[i * 3 + 2] = (k - 0.5) * d;
    }
    geo.attributes.position.needsUpdate = true;
  };
  update(0);
  return { points, update };
}

/** The houses' fronts on the snowy street (z) and their windows' middles (x, y): the plan's friends look out of them. */
export const WINDOWS = { z: -4.0, at: [-7.2, -2.4, 2.4, 7.2].map((x) => ({ x, y: 1.75 })) };

export function winterSet(quality: 'low' | 'high'): CutSet {
  const group = new THREE.Group();
  group.position.set(WINTER.x, 0, WINTER.z);
  const b = new Boxes();
  // a snowy road with its tracks, a snowy sidewalk, four houses with snow on their roofs
  b.add(0, 0.01, 2.6, 40, 0.02, 4, c('#c9cdd4'));
  for (const z of [2.0, 3.2]) b.add(0, 0.022, z, 40, 0.01, 0.35, c('#9aa3ad'));
  b.add(0, 0.05, 0.0, 40, 0.1, 1.4, c('#eef2f6'));
  const colors = ['#e8d6b0', '#c9e0f0', '#f0c9c9', '#d6e8c0'];
  WINDOWS.at.forEach(({ x }, i) => {
    b.add(x, 1.5, WINDOWS.z - 2.4, 4.0, 3.0, 4.8, c(colors[i]));
    for (let k = 0; k < 4; k++) b.add(x, 3.15 + k * 0.3, WINDOWS.z - 2.4, 4.4 - k * 1.05, 0.3, 5.2, c(k === 0 ? '#ffffff' : '#7a3b2a'));
    b.add(x, 3.15 + 4 * 0.3, WINDOWS.z - 2.4, 0.4, 0.12, 5.2, c('#ffffff'));
    // the window's frame round where a face looks out; a door beside it
    b.add(x, 1.75 + 0.5, WINDOWS.z + 0.02, 1.2, 0.1, 0.1, c('#ffffff'));
    b.add(x, 1.75 - 0.5, WINDOWS.z + 0.02, 1.3, 0.12, 0.2, c('#ffffff'));
    for (const dx of [-0.58, 0.58]) b.add(x + dx, 1.75, WINDOWS.z + 0.02, 0.1, 1.1, 0.1, c('#ffffff'));
    b.add(x + 1.3, 0.95, WINDOWS.z + 0.01, 0.8, 1.9, 0.06, c('#5c3a20'));
  });
  // snowbanks and a snowman
  for (const x of [-9.6, -4.8, 0, 4.8, 9.6]) b.add(x, 0.18, -0.9, 1.6, 0.36, 0.8, c('#ffffff'));
  const solid = b.build(new THREE.MeshLambertMaterial(), quality === 'high');
  solid.receiveShadow = true;
  group.add(solid);
  // the windows' glass: dark, warm inside
  for (const { x, y } of WINDOWS.at) {
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(1.06, 0.9), new THREE.MeshBasicMaterial({ color: '#f3d9a0' }));
    glass.position.set(x, y, WINDOWS.z + 0.005);
    group.add(glass);
  }
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), new THREE.MeshLambertMaterial({ color: '#f4f7fb' }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.005;
  ground.receiveShadow = true;
  group.add(ground);
  const snow = snowfall(quality === 'high' ? 900 : 400, 30, 9, 16);
  group.add(snow.points);
  group.add(gradientSky('#8a9db8', '#c9d6e6', '#eef2f6', 200));
  const sky = skyLife(group, { cloud: '#e4e9f0', flocks: 0, wind: 0.5 });
  setLights(group, { sky: '#f0f4ff', ground: '#c9d0da', fill: 1.3, sun: '#fff6ec', sunI: 1.0, sunAt: [6, 16, 12], shadows: quality === 'high', shadowBox: 14 });
  return { group, fog: { color: '#e6ecf4', near: 25, far: 120 }, background: '#c9d6e6', heightAt: () => 0, update: (_dt, t) => {
      snow.update(t);
      sky(t);
    }, dispose: () => disposeSet(group) };
}

export function beachSet(quality: 'low' | 'high'): CutSet {
  const group = new THREE.Group();
  group.position.set(BEACH.x, 0, BEACH.z);
  const b = new Boxes();
  // palm trees (a trunk of leaning blocks, leaves), an umbrella, towels, a sandcastle
  for (const [x, z] of [
    [-4.5, -3.5],
    [4.8, -4.2],
  ] as const) {
    for (let i = 0; i < 7; i++) b.add(x + i * 0.08, 0.3 + i * 0.6, z, 0.4, 0.6, 0.4, c(i % 2 ? '#8a6a3a' : '#7a5a30'));
    for (const [dx, dz] of [
      [1.2, 0],
      [-1.2, 0],
      [0, 1.2],
      [0, -1.2],
    ])
      b.add(x + 0.5 + dx * 0.6, 4.3, z + dz * 0.6, Math.abs(dx) ? 2.0 : 0.5, 0.15, Math.abs(dz) ? 2.0 : 0.5, c('#3fa94a'));
  }
  b.add(2.0, 1.1, -1.8, 0.08, 2.2, 0.08, c('#f3efe4'));
  for (let i = 0; i < 4; i++) b.add(2.0, 2.2 - i * 0.07, -1.8, 2.4 - i * 0.5, 0.08, 2.4 - i * 0.5, c(i % 2 ? '#ffffff' : '#ff4a3a'));
  b.add(-1.8, 0.02, -1.0, 1.0, 0.03, 2.0, c('#3fa7ff'));
  b.add(-0.4, 0.02, -1.0, 1.0, 0.03, 2.0, c('#ffd24a'));
  b.add(0.8, 0.25, 0.6, 0.6, 0.5, 0.6, c('#e8cf8a'));
  b.add(0.8, 0.6, 0.6, 0.3, 0.3, 0.3, c('#e8cf8a'));
  const solid = b.build(new THREE.MeshLambertMaterial(), quality === 'high');
  solid.receiveShadow = true;
  group.add(solid);
  const sand = new THREE.Mesh(new THREE.PlaneGeometry(120, 30), new THREE.MeshLambertMaterial({ color: '#f0dca0' }));
  sand.rotation.x = -Math.PI / 2;
  sand.position.set(0, -0.005, 5);
  sand.receiveShadow = true;
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(200, 120), new THREE.MeshLambertMaterial({ color: '#2a8cd8' }));
  sea.rotation.x = -Math.PI / 2;
  sea.position.set(0, -0.02, -70);
  group.add(sand, sea);
  const sun = new THREE.Mesh(new THREE.CircleGeometry(4, 24), new THREE.MeshBasicMaterial({ color: '#ffe680' }));
  sun.position.set(18, 22, -90);
  group.add(sun);
  group.add(gradientSky('#1f78e0', '#7fc8ff', '#e8f7ff', 200));
  // gulls over the sea
  const sky = skyLife(group, { bird: '#e8ecf0', wind: 1.4 });
  setLights(group, { sky: '#eef8ff', ground: '#d8c08a', fill: 1.2, sun: '#fff1d6', sunI: 1.6, sunAt: [8, 20, 10], shadows: quality === 'high', shadowBox: 12 });
  return { group, fog: { color: '#d6eeff', near: 60, far: 200 }, background: '#9fd6ff', heightAt: () => 0, update: (_dt, t) => sky(t), dispose: () => disposeSet(group) };
}

export function parkSet(quality: 'low' | 'high'): CutSet {
  const group = new THREE.Group();
  group.position.set(PARK.x, 0, PARK.z);
  const b = new Boxes();
  // a path, a pond with a fountain, trees, benches, a lamp post
  b.add(0, 0.015, 1.0, 30, 0.02, 1.6, c('#d8c8a8'));
  b.add(-3.5, 0.02, -4.0, 5.0, 0.02, 3.2, c('#3f8fd8'));
  b.add(-3.5, 0.4, -4.0, 0.3, 0.8, 0.3, c('#c9cdd4'));
  for (const [x, z, h] of [
    [3.5, -3.5, 2.6],
    [6.5, -2.0, 2.2],
    [-7.5, -1.5, 2.8],
    [1.0, -6.5, 3.0],
    [8.5, -6.0, 2.5],
  ] as const) {
    b.add(x, h / 2, z, 0.45, h, 0.45, c('#7a5232'));
    b.add(x, h + 0.7, z, 2.4, 1.6, 2.4, c('#3f9a3a'));
    b.add(x, h + 1.6, z, 1.5, 0.8, 1.5, c('#4aab45'));
  }
  for (const x of [-1.5, 2.5]) {
    b.add(x, 0.42, -0.6, 1.6, 0.08, 0.45, c('#8a5a32'));
    b.add(x, 0.7, -0.82, 1.6, 0.4, 0.08, c('#8a5a32'));
    for (const dx of [-0.7, 0.7]) b.add(x + dx, 0.21, -0.6, 0.08, 0.42, 0.4, c('#2c3040'));
  }
  b.add(0.5, 1.4, -0.8, 0.1, 2.8, 0.1, c('#2c3040'));
  b.add(0.5, 2.85, -0.8, 0.35, 0.3, 0.35, c('#fff6d0'));
  // the town round the park, so a shot looking out of it still has a place in it
  surroundings(b, { front: 20, side: 14, sideZ: [16, -14], back: -13, noFence: true });
  const solid = b.build(new THREE.MeshLambertMaterial(), quality === 'high');
  solid.receiveShadow = true;
  group.add(solid);
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(260, 260), new THREE.MeshLambertMaterial({ color: '#78c25a' }));
  grass.rotation.x = -Math.PI / 2;
  grass.position.y = -0.005;
  grass.receiveShadow = true;
  group.add(grass);
  group.add(gradientSky('#2f86e6', '#8fd2ff', '#e8f7ff', 200));
  const sky = skyLife(group);
  setLights(group, { sky: '#eef8ff', ground: '#6f9a58', fill: 1.2, sun: '#fff1d6', sunI: 1.5, sunAt: [10, 20, 14], shadows: quality === 'high', shadowBox: 14 });
  return { group, fog: { color: '#d6eeff', near: 50, far: 200 }, background: '#9fd6ff', heightAt: () => 0, update: (_dt, t) => sky(t), dispose: () => disposeSet(group) };
}

/**
 * The roller coaster's track (in the amusement park's own space): a loop of points the plan's car follows, up a lift
 * hill, down the drop and round.
 */
export const COASTER: [number, number, number][] = [
  [-8, 1.2, 1.0],
  [-4, 1.2, 1.0],
  [-1, 4.5, 0.5],
  [1.5, 6.0, 0.0],
  [3.5, 5.6, -0.5],
  [6.0, 1.0, -1.5],
  [8.5, 2.6, -3.5],
  [7.5, 4.0, -6.0],
  [4.0, 3.2, -7.0],
  [0.0, 2.0, -6.5],
  [-4.0, 3.0, -5.5],
  [-8.0, 2.0, -3.0],
  [-9.0, 1.4, -0.5],
];

export function amusementSet(quality: 'low' | 'high'): CutSet {
  const group = new THREE.Group();
  group.position.set(AMUSE.x, 0, AMUSE.z);
  const b = new Boxes();
  // the coaster's track: rails between its points, posts down to the ground
  const pts = COASTER.map(([x, y, z]) => new THREE.Vector3(x, y, z));
  const curve = new THREE.CatmullRomCurve3(pts, true);
  const rails = new THREE.Group();
  const railMat = new THREE.MeshLambertMaterial({ color: '#d8342a' });
  const steps = 120;
  for (let i = 0; i < steps; i++) {
    const a = curve.getPointAt(i / steps);
    const n = curve.getPointAt((i + 1) / steps);
    const len = a.distanceTo(n);
    const m = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.1, len + 0.02), railMat);
    m.position.copy(a).add(n).multiplyScalar(0.5);
    m.lookAt(m.position.clone().add(n.clone().sub(a)));
    m.position.y -= 0.35;
    rails.add(m);
    if (i % 6 === 0) b.add(a.x, (a.y - 0.4) / 2, a.z, 0.15, a.y - 0.4, 0.15, c('#f3efe4'));
  }
  group.add(rails);
  // striped tents, a ticket booth, balloons on strings
  for (const [x, z, col] of [
    [-3.0, 5.0, '#ff4a3a'],
    [3.5, 5.5, '#3fa7ff'],
  ] as const) {
    for (let i = 0; i < 6; i++) b.add(x - 1.25 + i * 0.5, 1.0, z, 0.5, 2.0, 2.4, c(i % 2 ? '#ffffff' : col));
    for (let k = 0; k < 3; k++) b.add(x, 2.15 + k * 0.3, z, 3.0 - k * 0.9, 0.3, 2.6 - k * 0.8, c(k % 2 ? '#ffffff' : col));
  }
  b.add(6.8, 0.9, 6.0, 1.4, 1.8, 1.0, c('#ffd24a'));
  const solid = b.build(new THREE.MeshLambertMaterial(), quality === 'high');
  solid.receiveShadow = true;
  group.add(solid);
  // the Ferris wheel: a ring of spokes and cars that turns
  const wheel = new THREE.Group();
  wheel.position.set(-6.5, 6.0, -10.0);
  const ringMat = new THREE.MeshLambertMaterial({ color: '#ffffff' });
  wheel.add(new THREE.Mesh(new THREE.TorusGeometry(4.5, 0.12, 8, 48), ringMat));
  const colors = ['#ff4a3a', '#ffd24a', '#3fa7ff', '#5ad18a', '#d9a0ff', '#ff8a3c', '#ff6fae', '#7fd0ff'];
  const cars: THREE.Mesh[] = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.08, 4.5, 0.08), ringMat);
    spoke.position.set(Math.cos(a) * 2.25, Math.sin(a) * 2.25, 0);
    spoke.rotation.z = a - Math.PI / 2;
    wheel.add(spoke);
    const car = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.7, 0.8), new THREE.MeshLambertMaterial({ color: colors[i] }));
    cars.push(car);
    wheel.add(car);
  }
  for (const x of [-1.5, 1.5]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.2, 6.6, 0.2), ringMat);
    leg.position.set(-6.5 + x, 3.0, -10.0);
    leg.rotation.z = x > 0 ? 0.24 : -0.24;
    group.add(leg);
  }
  group.add(wheel);
  const balloons = ['#ff4a3a', '#ffd24a', '#3fa7ff', '#5ad18a'];
  balloons.forEach((col, i) => {
    const bl = new THREE.Mesh(new THREE.SphereGeometry(0.25, 12, 10), new THREE.MeshLambertMaterial({ color: col }));
    bl.position.set(6.4 + i * 0.25, 2.6 + (i % 2) * 0.2, 6.6);
    group.add(bl);
  });
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), new THREE.MeshLambertMaterial({ color: '#7cc65a' }));
  grass.rotation.x = -Math.PI / 2;
  grass.position.y = -0.005;
  grass.receiveShadow = true;
  group.add(grass);
  const path = new THREE.Mesh(new THREE.PlaneGeometry(30, 4), new THREE.MeshLambertMaterial({ color: '#d8c8a8' }));
  path.rotation.x = -Math.PI / 2;
  path.position.set(0, 0.002, 3.5);
  group.add(path);
  group.add(gradientSky('#2f86e6', '#8fd2ff', '#e8f7ff', 200));
  const sky = skyLife(group);
  setLights(group, { sky: '#eef8ff', ground: '#6f9a58', fill: 1.2, sun: '#fff1d6', sunI: 1.5, sunAt: [10, 20, 14], shadows: quality === 'high', shadowBox: 16 });
  return {
    group,
    fog: { color: '#d6eeff', near: 50, far: 200 },
    background: '#9fd6ff',
    heightAt: () => 0,
    update(_dt, t) {
      sky(t);
      const a = t * 0.25;
      wheel.rotation.z = a;
      // the cars hang level as the wheel turns
      cars.forEach((car, i) => {
        const k = (i / 8) * Math.PI * 2;
        car.position.set(Math.cos(k) * 4.5, Math.sin(k) * 4.5 - 0.5, 0);
        car.rotation.z = -a;
      });
    },
    dispose: () => disposeSet(group),
  };
}

/** The bedroom's four beds, two by two (their heads toward −z): each bed's middle, and the beds' top. */
export const BEDS = {
  at: [
    [-0.8, -1.0],
    [0.8, -1.0],
    [-0.8, 1.6],
    [0.8, 1.6],
  ] as [number, number][],
  top: 0.5,
};

export function bedroomSet(quality: 'low' | 'high'): CutSet {
  // (no shadows at night: the quality only thins the snow elsewhere)
  const group = new THREE.Group();
  group.position.set(BEDROOM.x, 0, BEDROOM.z);
  const b = new Boxes();
  for (let x = -4; x < 4; x += 0.5) b.add(x + 0.25, -0.05, 0, 0.5, 0.1, 8, c(Math.round(x * 2) % 2 ? '#8a6a4a' : '#7a5c3e'));
  b.add(0, 1.5, -3.2, 8, 3, 0.15, c('#3a4a7a'));
  for (const x of [-4, 4]) b.add(x, 1.5, 0, 0.15, 3, 8, c('#33426c'));
  // the window on the night, the moon in it
  b.add(0, 2.0, -3.1, 1.6, 1.0, 0.04, c('#ffffff'));
  b.add(0, 2.0, -3.08, 1.45, 0.85, 0.02, c('#0b1430'));
  b.add(0.45, 2.15, -3.06, 0.2, 0.2, 0.02, c('#fff6d0'));
  for (const [i, [x, z]] of BEDS.at.entries()) {
    const quilt = ['#ff4a3a', '#3fa7ff', '#5ad18a', '#d9a0ff'][i];
    b.add(x, 0.22, z, 1.1, 0.44, 2.2, c('#5c3a20'));
    b.add(x, 0.5, z + 0.25, 1.05, 0.12, 1.6, c(quilt));
    b.add(x, 0.52, z - 0.8, 0.7, 0.14, 0.4, c('#f6f6f6'));
    b.add(x, 0.6, z - 1.1, 1.1, 0.8, 0.1, c('#5c3a20'));
  }
  const solid = b.build(new THREE.MeshLambertMaterial(), quality === 'high');
  solid.receiveShadow = true;
  group.add(solid);
  // night: a cold dim room, a nightlight's warm pool
  const hemi = new THREE.HemisphereLight('#9fb0e8', '#3a3460', 1.0);
  const moon = new THREE.DirectionalLight('#c4d0f8', 1.2);
  moon.position.set(-2, 6, 6);
  const lamp = new THREE.PointLight('#ffcf80', 9, 8, 1.4);
  lamp.position.set(2.6, 0.8, 0.3);
  group.add(hemi, moon, lamp);
  return { group, fog: null, background: '#1b2450', heightAt: () => 0, update() {}, dispose: () => disposeSet(group) };
}
