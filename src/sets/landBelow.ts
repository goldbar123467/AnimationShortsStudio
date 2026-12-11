import * as THREE from 'three';
import { B } from '../world/blocks';
import { Rng } from '../util/rng';
import { BlockWorld } from './kit';

/**
 * The land far below the floating islands: a country of the
 * game's own blocks, built big and seen through haze: plains and woods under the islands, a river winding across
 * to a lake, three hamlets with their fields by the water, and a ring of mountains with snow on their peaks round
 * the edge, where the fog takes it. Between it and the islands, a layer of block cumulus.
 *
 * One mesh for the land, one for its water, one for the haze beyond its edge and one for its clouds. Each block is
 * several world units, so a mountain stands tens of units tall; the Performance preset builds the same country in
 * fewer, bigger blocks. Far off it fades into `HAZE`, which a scene gives its fog and the sky under its horizon, so
 * the country has no edge.
 */

/** The air over the land far below: the fog's color and the sky's under the horizon. */
export const HAZE = '#a9d2f4';
export interface LandBelow {
  group: THREE.Group;
  /** The clouds' material, so a scene can turn them toward storm slate. */
  clouds: THREE.MeshBasicMaterial;
}

/** Water's top, in blocks: a column whose top block is under it is under water. */
const WATER = 6;

/** A smooth value noise in [0, 1) over a lattice of hashed corners. */
function valueNoise(seed: number): (x: number, z: number) => number {
  const hash = (i: number, j: number) => {
    const s = Math.sin(i * 127.1 + j * 311.7 + seed * 74.7) * 43758.5453;
    return s - Math.floor(s);
  };
  return (x, z) => {
    const i = Math.floor(x);
    const j = Math.floor(z);
    const fx = x - i;
    const fz = z - j;
    const u = fx * fx * (3 - 2 * fx);
    const v = fz * fz * (3 - 2 * fz);
    const a = hash(i, j) + (hash(i + 1, j) - hash(i, j)) * u;
    const b = hash(i, j + 1) + (hash(i + 1, j + 1) - hash(i, j + 1)) * u;
    return a + (b - a) * v;
  };
}

/** Three octaves of value noise, in [0, 1): broad shapes without a step on every block (each step costs faces). */
function fbm(seed: number): (x: number, z: number) => number {
  const n = valueNoise(seed);
  return (x, z) => (n(x, z) + n(x * 2, z * 2) * 0.5 + n(x * 4, z * 4) * 0.25) / 1.75;
}

/** A tree as the land's scale wants it: a short trunk under a small crown (the islands' trees are far bigger). */
function smallTree(w: BlockWorld, x: number, base: number, z: number, trunk: number, leaves: number, log: number, rng: Rng): void {
  for (let y = base; y < base + trunk; y++) w.set(x, y, z, log);
  const top = base + trunk;
  for (let dx = -1; dx <= 1; dx++)
    for (let dz = -1; dz <= 1; dz++) {
      if (dx && dz && rng.chance(0.5)) continue;
      w.set(x + dx, top, z + dz, leaves);
    }
  w.set(x, top + 1, z, leaves);
  if (rng.chance(0.6)) w.set(x + rng.int(-1, 1), top + 1, z + rng.int(-1, 1), leaves);
}

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/**
 * Build it centred under (`cx`, `cz`) with its blocks' bottom at `y`. `span` is the country's width in world units.
 */
export function landBelow(quality: 'low' | 'high', o: { cx: number; cz: number; y: number; span: number; seed?: number }): LandBelow {
  const group = new THREE.Group();
  const seed = o.seed ?? 7;
  const n = quality === 'high' ? 200 : 128;
  const scale = o.span / n;
  // a block's length in the country's own lattice (the shapes stay the same at either detail)
  const u = 160 / n;
  const c = n / 2;
  const roll = fbm(seed);
  const ridge = fbm(seed + 9);
  const woods = fbm(seed + 21);
  const world = new BlockWorld(n, n, 44);
  const rng = new Rng(seed);

  // the river: across the whole country, swinging round under the islands; the lake off to one side
  const riverZ = (x: number) => c + (18 * Math.sin((x * u) / 19) + 7 * Math.sin((x * u) / 7.3 + 1)) / u;
  const lake = { x: c + 30 / u, z: c - 26 / u, r: 10 / u };
  const H = new Int16Array(n * n);
  const wet = new Uint8Array(n * n);
  for (let z = 0; z < n; z++)
    for (let x = 0; x < n; x++) {
      const X = x * u;
      const Z = z * u;
      const d = Math.hypot(x - c, z - c) * u;
      let h = 7.5 + roll(X / 24, Z / 24) * 6;
      // mountains rise toward the edge, a ridged noise so they have crests
      const ring = smoothstep(42, 74, d);
      const crest = 1 - Math.abs(2 * ridge(X / 28 + 9, Z / 28 + 3) - 1);
      h += ring * (5 + Math.pow(crest, 1.6) * 19);
      // the river's bed and banks, then the lake's
      const dr = (Math.abs(z - riverZ(x)) * u) / 1.15;
      if (dr < 3.2) h = Math.min(h, WATER - 1.5 + dr * 0.4);
      else if (dr < 7) h = Math.min(h, WATER + 0.6 + (dr - 3.2) * 0.8);
      const dl = Math.hypot(x - lake.x, z - lake.z) * u;
      if (dl < 10) h = Math.min(h, WATER - 2 + dl * 0.12);
      else if (dl < 14) h = Math.min(h, WATER + 0.6 + (dl - 10) * 0.7);
      H[z * n + x] = Math.max(1, Math.min(40, Math.round(h)));
      if (dr < 7 || dl < 14) wet[z * n + x] = 1;
    }

  // the columns: each filled only down to its lowest neighbour, so no buried block costs a face
  const at = (x: number, z: number) => (x < 0 || z < 0 || x >= n || z >= n ? 0 : H[z * n + x]);
  for (let z = 0; z < n; z++)
    for (let x = 0; x < n; x++) {
      const h = H[z * n + x];
      const low = Math.max(0, Math.min(at(x - 1, z), at(x + 1, z), at(x, z - 1), at(x, z + 1), h) - 1);
      const shore = wet[z * n + x] && h <= WATER + 1;
      const top = h >= 27 ? B.SNOW : h >= 22 ? (rng.chance(0.3) ? B.GRAVEL : B.STONE) : shore ? B.SAND : h >= 17 && rng.chance(0.25) ? B.COARSE : B.GRASS;
      for (let y = low; y <= h; y++) world.set(x, y, z, y === h ? top : y >= h - 2 && top !== B.STONE && top !== B.SNOW ? (shore ? B.SAND : B.DIRT) : B.STONE);
    }

  // woods: in patches over the plains and up the lower slopes, a tree's crown clear of the next
  const taken = new Uint8Array(n * n);
  const reach = Math.max(1, Math.round(1.6 / u));
  const near = (x: number, z: number) => {
    for (let dz = -reach; dz <= reach; dz++) for (let dx = -reach; dx <= reach; dx++) if (taken[(z + dz) * n + (x + dx)]) return true;
    return false;
  };
  let trees = 0;
  const treeCap = quality === 'high' ? 1400 : 600;
  for (let z = 4; z < n - 4 && trees < treeCap; z++)
    for (let x = 4; x < n - 4 && trees < treeCap; x++) {
      const h = H[z * n + x];
      if (wet[z * n + x] || h <= WATER + 1 || h > 19) continue;
      const patch = woods((x * u) / 15 + 40, (z * u) / 15 - 7);
      if (patch < 0.53 || !rng.chance(0.6) || near(x, z)) continue;
      taken[z * n + x] = 1;
      smallTree(world, x, h + 1, z, 1 + rng.int(0, 1), patch > 0.62 ? B.DARK_LEAVES : B.LEAVES, rng.chance(0.15) ? B.BIRCH_LOG : B.LOG, rng);
      trees++;
    }

  // three hamlets by the water: huts of planks under dark roofs, a few haystacks and striped fields round them
  const hamlets: [number, number][] = [];
  for (let tries = 0; tries < 400 && hamlets.length < 3; tries++) {
    const x = Math.floor(c + (rng.next() - 0.5) * 70 / u);
    const z = Math.floor(riverZ(x) + (rng.chance(0.5) ? 1 : -1) * (9 + rng.next() * 5) / u);
    if (x < 8 || z < 8 || x > n - 9 || z > n - 9) continue;
    const h = H[z * n + x];
    if (h <= WATER + 1 || h > 13 || hamlets.some(([hx, hz]) => Math.hypot(hx - x, hz - z) * u < 26)) continue;
    hamlets.push([x, z]);
    const huts = 3 + rng.int(0, 2);
    for (let k = 0; k < huts; k++) {
      const hx = x + rng.int(-4, 4);
      const hz = z + rng.int(-4, 4);
      const g = H[hz * n + hx];
      if (Math.abs(g - h) > 1 || wet[hz * n + hx]) continue;
      for (let dx = 0; dx < 2; dx++)
        for (let dz = 0; dz < 2; dz++) {
          taken[(hz + dz) * n + (hx + dx)] = 1;
          world.set(hx + dx, g + 1, hz + dz, B.PLANKS);
          world.set(hx + dx, g + 2, hz + dz, B.DARK_PLANKS);
        }
    }
    // fields: rows of earth and green beside the huts
    for (let fx = -6; fx <= 6; fx++)
      for (let fz = 5; fz <= 9; fz++) {
        const X = x + fx;
        const Z = z + (z < riverZ(x) ? -fz : fz);
        if (X < 0 || Z < 0 || X >= n || Z >= n || wet[Z * n + X] || taken[Z * n + X]) continue;
        const g = H[Z * n + X];
        if (Math.abs(g - h) > 1) continue;
        world.set(X, g, Z, fx % 2 === 0 ? B.DIRT : B.GRASS);
        if (rng.chance(0.06)) world.set(X, g + 1, Z, B.HAY);
      }
  }

  const land = world.mesh();
  // far below the islands, out of reach of their shadows: a shadow pass would only draw its every face a second time
  land.castShadow = false;
  land.receiveShadow = false;
  const holder = new THREE.Group();
  holder.add(land);
  // the mesh sits with its corner at -n/2; the holder scales it about the country's middle
  land.position.set(-n / 2, 0, -n / 2);
  holder.scale.setScalar(scale);
  holder.position.set(o.cx, o.y, o.cz);
  group.add(holder);

  // the water: one sheet at the river's and the lake's level, under every dry block
  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(o.span, o.span).rotateX(-Math.PI / 2),
    new THREE.MeshLambertMaterial({ color: '#3f86d8', emissive: '#1c4c8a', emissiveIntensity: 0.35 }),
  );
  water.position.set(o.cx, o.y + (WATER + 0.8) * scale, o.cz);
  group.add(water);

  // past the country's edge, a sheet of haze at its water's level, so nothing ends
  const skirt = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: HAZE, fog: false }));
  skirt.position.set(o.cx, o.y + WATER * scale, o.cz);
  group.add(skirt);

  // block cumulus between the islands and the land, in the game's own voxel manner: each cloud a patch of square
  // columns on one grid, tallest in its middle, shaded by face (white on top, pale blue under) and by height, without
  // lights, as the menu's are; none straight under the islands, so the country shows through there
  const crng = new Rng(seed + 3);
  const count = quality === 'high' ? 34 : 22;
  const v = 5;
  const cells: { x: number; y: number; z: number; h: number; k: number }[] = [];
  for (let i = 0; i < count; i++) {
    const a = crng.next() * Math.PI * 2;
    const r = 70 + crng.next() * o.span * 0.36;
    const cx = Math.round((o.cx + Math.cos(a) * r) / v) * v;
    const cz = Math.round((o.cz + Math.sin(a) * r) / v) * v;
    const y = o.y + 54 + crng.next() * 14;
    const ra = 3 + crng.next() * 3.5;
    const rb = 2 + crng.next() * 2.2;
    for (let j = -Math.ceil(rb); j <= Math.ceil(rb); j++)
      for (let k = -Math.ceil(ra); k <= Math.ceil(ra); k++) {
        const d = (k / ra) ** 2 + (j / rb) ** 2 + (crng.next() - 0.5) * 0.35;
        if (d > 1) continue;
        const h = 1 + Math.round((1 - d) * 3 + crng.next() * 0.8);
        cells.push({ x: cx + k * v, y, z: cz + j * v, h, k: 1 - d });
      }
  }
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const nrm = geo.attributes.normal;
  const shade = new Float32Array(nrm.count * 3);
  for (let k = 0; k < nrm.count; k++) {
    const ny = nrm.getY(k);
    shade.set(ny > 0.5 ? [1, 1, 1] : ny < -0.5 ? [0.8, 0.87, 0.97] : [0.93, 0.96, 1], k * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(shade, 3));
  const clouds = new THREE.MeshBasicMaterial({ vertexColors: true });
  const cloudMesh = new THREE.InstancedMesh(geo, clouds, Math.max(1, cells.length));
  const m = new THREE.Matrix4();
  const tint = new THREE.Color();
  cells.forEach((c, i) => {
    const hh = c.h * v * 0.55;
    cloudMesh.setMatrixAt(i, m.makeScale(v, hh, v).setPosition(c.x, c.y + hh / 2, c.z));
    // the heaped middle brightest, the thin rim a little blue
    cloudMesh.setColorAt(i, tint.setRGB(0.9 + c.k * 0.1, 0.93 + c.k * 0.07, 0.98 + c.k * 0.02));
  });
  group.add(cloudMesh);
  return { group, clouds };
}
