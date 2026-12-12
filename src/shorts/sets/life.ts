import * as THREE from 'three';

/**
 * The life in an outdoor set's sky, so a shot that holds on someone still has something moving behind them: blocky
 * clouds drifting on the wind, and flocks of birds circling the set, now flapping, now gliding. Everything is placed
 * by `t` alone (the same frame in every worker and every playing). Add it to the set's group and call the update it
 * returns from the set's own.
 */
export interface SkyLife {
  /** How many clouds (default 14; 0 for none). */
  clouds?: number;
  /** How many flocks of birds (default 2; 0 for none). */
  flocks?: number;
  /** Birds in a flock (default 4). */
  birds?: number;
  /** The wind along x, m/s (default 0.9): the clouds drift with it. */
  wind?: number;
  /** How far out the clouds are (default 70 to 130 m from the middle) and how high (default 28 to 42 m). */
  r?: [number, number];
  y?: [number, number];
  /** The clouds' color (a grey day, a sunset) and the birds'. */
  cloud?: THREE.ColorRepresentation;
  bird?: THREE.ColorRepresentation;
  /** Turns the whole sky's layout (default 1). */
  seed?: number;
}

/** A seeded share in [0, 1) for the i-th thing. */
const hash = (i: number, k: number) => {
  const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
  return x - Math.floor(x);
};

/** Clouds wrap round past this far along x: by then the fog has them. */
const WRAP = 170;

export function skyLife(group: THREE.Object3D, o: SkyLife = {}): (t: number) => void {
  const seed = o.seed ?? 1;
  const wind = o.wind ?? 0.9;
  const [r0, r1] = o.r ?? [70, 130];
  const [y0, y1] = o.y ?? [28, 42];
  const white = new THREE.Color(o.cloud ?? '#ffffff');
  const shade = white.clone().lerp(new THREE.Color('#c8d6ea'), 0.35);

  // the clouds: three or four flat-bottomed blocks each, one instanced mesh, each cloud moved on its own so it can
  // wrap round far off in the fog without the rest jumping
  const n = o.clouds ?? 14;
  const parts: { cloud: number; m: THREE.Matrix4; color: THREE.Color }[] = [];
  const base: THREE.Vector3[] = [];
  const block = (cloud: number, x: number, y: number, z: number, w: number, h: number, d: number, color: THREE.Color) =>
    parts.push({ cloud, m: new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion(), new THREE.Vector3(w, h, d)), color });
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + hash(i, seed) * 0.5;
    const r = r0 + hash(i, seed + 1) * (r1 - r0);
    base.push(new THREE.Vector3(Math.sin(a) * r, y0 + hash(i, seed + 2) * (y1 - y0), Math.cos(a) * r));
    const s = 0.7 + hash(i, seed + 3) * 0.9;
    block(i, 0, 0, 0, 14 * s, 2.6 * s, 7 * s, white);
    block(i, 2.5 * s, 1.8 * s, 0.4 * s, 8 * s, 2.6 * s, 5.4 * s, white);
    block(i, -4.2 * s, 0.9 * s, -0.6 * s, 6 * s, 2.2 * s, 4.6 * s, shade);
    if (hash(i, seed + 4) > 0.5) block(i, 6.4 * s, 0.6 * s, 0.8 * s, 4 * s, 1.6 * s, 3.6 * s, shade);
  }
  const clouds = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshLambertMaterial({ emissive: '#9fb4cc', emissiveIntensity: 0.6 }),
    Math.max(1, parts.length),
  );
  clouds.count = parts.length;
  parts.forEach((p, k) => clouds.setColorAt(k, p.color));
  clouds.castShadow = false;
  clouds.receiveShadow = false;
  clouds.frustumCulled = false;
  if (parts.length) group.add(clouds);

  // the birds: a body and two wings on hinges, in flocks that circle the set at their own heights and speeds
  const flocks = o.flocks ?? 2;
  const perFlock = o.birds ?? 4;
  const birdMat = new THREE.MeshBasicMaterial({ color: o.bird ?? '#2a2f3a' });
  const bodyGeo = new THREE.BoxGeometry(0.14, 0.1, 0.42);
  const wingGeo = new THREE.BoxGeometry(0.5, 0.03, 0.2);
  wingGeo.translate(0.25, 0, 0);
  const birds: { root: THREE.Group; wings: [THREE.Group, THREE.Group]; f: number; k: number }[] = [];
  for (let f = 0; f < flocks; f++)
    for (let k = 0; k < perFlock; k++) {
      const root = new THREE.Group();
      root.add(new THREE.Mesh(bodyGeo, birdMat));
      const wings: THREE.Group[] = [];
      for (const side of [1, -1]) {
        const hinge = new THREE.Group();
        hinge.position.x = side * 0.06;
        const w = new THREE.Mesh(wingGeo, birdMat);
        w.scale.x = side;
        hinge.add(w);
        root.add(hinge);
        wings.push(hinge);
      }
      group.add(root);
      birds.push({ root, wings: wings as [THREE.Group, THREE.Group], f, k });
    }

  const m = new THREE.Matrix4();
  const shift = new THREE.Matrix4();
  return (t: number) => {
    for (let p = 0; p < parts.length; p++) {
      const { cloud, m: local } = parts[p];
      const at = base[cloud];
      // each cloud drifts a little faster or slower than the wind, so they pass one another
      const x = at.x + wind * t * (0.8 + 0.4 * hash(cloud, seed + 5));
      const wrapped = ((((x + WRAP) % (2 * WRAP)) + 2 * WRAP) % (2 * WRAP)) - WRAP;
      shift.makeTranslation(wrapped, at.y, at.z);
      m.multiplyMatrices(shift, local);
      clouds.setMatrixAt(p, m);
    }
    clouds.instanceMatrix.needsUpdate = true;
    for (const { root, wings, f, k } of birds) {
      const dir = f % 2 ? -1 : 1;
      const R = 26 + f * 17 + hash(f, seed + 6) * 6;
      const w = (dir * (4.2 + f * 0.8)) / R;
      // a loose V: each bird a little behind and to one side of the one before
      const lag = k * 0.05 * dir;
      const a = w * t + f * 2.1 + hash(f, seed + 7) * 6 - lag;
      const side = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 1.1;
      const rr = R + side;
      const y = 14 + f * 6 + Math.sin(t * 0.5 + f + k) * 0.6 + k * 0.15;
      root.position.set(Math.sin(a) * rr, y, Math.cos(a) * rr);
      // heading along the circle, banked into the turn
      root.rotation.set(0, a + (dir > 0 ? Math.PI / 2 : -Math.PI / 2), 0);
      root.rotateZ(-dir * 0.25);
      // flap for a while, then glide with the wings held a little up
      const glide = 0.5 + 0.5 * Math.sin(t * 0.45 + f * 1.7 + k * 0.3);
      const flap = Math.sin(t * 11 + k * 1.3 + f) * 0.75 * (1 - glide) + 0.18 * glide;
      wings[0].rotation.z = flap;
      wings[1].rotation.z = -flap;
    }
  };
}
