import * as THREE from 'three';
import { BIOMES, type BiomeId } from './biomes';
import { B } from '../world/blocks';
import { Rng } from '../util/rng';
import type { BedKind } from '../fx/Audio';
import { BlockWorld, disposeSet, gradientSky, setLights, stars, voxTree } from './kit';
import type { CutSet } from '../engine/set';
import type { Ground } from '../engine/sound';

/**
 * A mission scene's set from its biome: the theme's own blocks on a ground the scene lays out,
 * the theme's growth (oaks, the fen's dark trees, rock, cacti, crystals, pines, giant caps) kept off where the scene
 * needs room, water where it says, and the theme's sky, fog, light and air unless the scene sets a time of day.
 */

export interface BiomePlan {
  /** The square world's side, in blocks. */
  size?: number;
  /** The ground's height at a point: the film's own layout. */
  ground(x: number, z: number): number;
  /** The top block at a point, where the film wants its own (a path, a nest's ground); else the biome's floor. */
  top?(x: number, z: number, rng: Rng): number | null;
  /** Standing water: its level, and where it is (the ground under it is the bed). */
  water?: { level: number; at(x: number, z: number): boolean; color?: string };
  /** The biome's growth: how many tries, and where none grows. */
  growth?: { count: number; clear(x: number, z: number): boolean; seed?: number };
  /** The film's own blocks and meshes, after the ground and growth. */
  dress?(w: BlockWorld, group: THREE.Group, rng: Rng): void;
  /** The light, where the film sets its own time of day over the biome's. */
  light?: { sky?: [string, string, string]; fog?: { color: string; density: number }; sun?: string; sunI?: number; sunAt?: [number, number, number]; fill?: number; hemi?: [string, string]; stars?: boolean; target?: [number, number, number] };
  /** Its air, and what a foot lands on. */
  air?: { kind: BedKind; vol: number }[];
  footing?: Ground;
}

const AIR: Record<BiomeId, { kind: BedKind; vol: number }[]> = {
  woods: [{ kind: 'forest', vol: 0.8 }],
  swamp: [{ kind: 'night', vol: 0.7 }, { kind: 'water', vol: 0.25 }],
  mines: [{ kind: 'cave', vol: 0.9 }],
  desert: [{ kind: 'wind', vol: 0.8 }],
  spire: [{ kind: 'wind', vol: 0.9 }],
  tundra: [{ kind: 'wind', vol: 1 }],
  glowcap: [{ kind: 'cave', vol: 0.6 }, { kind: 'forest', vol: 0.3 }],
};
const FOOTING: Record<BiomeId, Ground> = { woods: 'grass', swamp: 'grass', mines: 'stone', desert: 'gravel', spire: 'stone', tundra: 'gravel', glowcap: 'grass' };
const hex = (n: number) => `#${n.toString(16).padStart(6, '0')}`;

/** One of the theme's growths at a column, its foot at `g`. */
function grow(theme: BiomeId, w: BlockWorld, cx: number, g: number, cz: number, rng: Rng): void {
  switch (theme) {
    case 'woods':
      voxTree(w, cx, g, cz, 5 + Math.floor(rng.next() * 4), rng.chance(0.7) ? B.LEAVES : B.DARK_LEAVES, rng.chance(0.12) ? B.BIRCH_LOG : B.LOG);
      return;
    case 'swamp':
      voxTree(w, cx, g, cz, 4 + Math.floor(rng.next() * 3), B.DARK_LEAVES, B.LOG);
      return;
    case 'mines':
    case 'spire': {
      const h = 2 + Math.floor(rng.next() * (theme === 'spire' ? 4 : 3));
      for (let y = 0; y < h; y++) w.set(cx, g + y, cz, theme === 'spire' ? (y === h - 1 ? B.AMETHYST : B.OBSIDIAN) : rng.chance(0.3) ? B.COBBLE : B.STONE);
      return;
    }
    case 'desert': {
      const h = 2 + Math.floor(rng.next() * 3);
      for (let y = 0; y < h; y++) w.set(cx, g + y, cz, B.CACTUS);
      return;
    }
    case 'tundra': {
      // a pine: a tall trunk, a cone of dark needles
      const h = 6 + Math.floor(rng.next() * 4);
      for (let y = 0; y < h; y++) w.set(cx, g + y, cz, B.LOG);
      for (let y = 2; y <= h; y++) {
        const r = Math.max(0, Math.floor((h - y) / 2.2));
        for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) if (Math.abs(dx) + Math.abs(dz) <= r && (dx || dz || y === h)) w.set(cx + dx, g + y, cz + dz, B.DARK_LEAVES);
      }
      return;
    }
    case 'glowcap': {
      // a giant cap: a pale stem, a wide lit cap
      const h = 5 + Math.floor(rng.next() * 5);
      for (let y = 0; y < h; y++) w.set(cx, g + y, cz, B.BIRCH_LOG);
      const r = 2 + Math.floor(rng.next() * 2);
      const cap = rng.chance(0.5) ? B.CAP_TEAL : B.CAP_MAGENTA;
      for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) if (dx * dx + dz * dz <= r * r + 1) w.set(cx + dx, g + h, cz + dz, cap);
      return;
    }
  }
}

export function biomeSet(theme: BiomeId, quality: 'low' | 'high', plan: BiomePlan): CutSet {
  const T = BIOMES[theme];
  const size = plan.size ?? 120;
  const group = new THREE.Group();
  const rng = new Rng(plan.growth?.seed ?? 4242);
  const w = new BlockWorld(size, size, 40);
  const noise = (x: number, z: number) => 0.5 + 0.25 * Math.sin(x * 0.37 + z * 0.11) + 0.25 * Math.sin(z * 0.29 - x * 0.17);
  for (let cz = 0; cz < size; cz++)
    for (let cx = 0; cx < size; cx++) {
      const x = cx - size / 2 + 0.5;
      const z = cz - size / 2 + 0.5;
      const top = plan.ground(x, z) - 1;
      const wet = plan.water?.at(x, z) && top < plan.water.level;
      const own = plan.top?.(x, z, rng) ?? null;
      const block = own ?? (wet ? B.MUD : T.floor(noise(x, z), rng));
      w.column(cx, cz, top, block, T.sub, B.STONE, -3);
    }
  if (plan.growth) {
    const g = plan.growth;
    for (let i = 0; i < g.count; i++) {
      const x = (rng.next() - 0.5) * (size - 8);
      const z = (rng.next() - 0.5) * (size - 8);
      if (g.clear(x, z) || (plan.water?.at(x, z) && plan.ground(x, z) <= plan.water.level)) continue;
      const [cx, cz] = w.col(x, z);
      const h = plan.ground(x, z);
      if (w.grid.get(cx, h, cz)) continue;
      grow(theme, w, cx, h, cz, rng);
    }
  }
  plan.dress?.(w, group, rng);
  group.add(w.mesh());
  if (plan.water) {
    const water = new THREE.Mesh(new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: plan.water.color ?? '#2a4a3a', transparent: true, opacity: 0.82 }));
    water.position.y = plan.water.level + 0.85;
    water.receiveShadow = true;
    group.add(water);
  }

  // the biome's sky, fog and light, or the film's time of day
  const L = plan.light ?? {};
  const sky = L.sky ?? [hex(T.sky), hex(T.sky), hex(T.fog)];
  group.add(gradientSky(...sky));
  if (L.stars) group.add(stars(quality === 'high' ? 420 : 260, 280, 51, 0.8));
  const hemi = L.hemi ?? [hex(T.hemiSky), hex(T.hemiGround)];
  setLights(group, {
    sky: hemi[0],
    ground: hemi[1],
    fill: L.fill ?? T.hemiIntensity * 0.6,
    sun: L.sun ?? hex(T.sunColor),
    sunI: L.sunI ?? T.sunIntensity * 0.55,
    sunAt: L.sunAt ?? [40, 70, 30],
    target: L.target ?? [0, 0, 0],
    shadows: quality === 'high',
    shadowBox: 60,
  });
  const fog = L.fog ?? { color: hex(T.fog), density: 2.6 / Math.max(40, T.fogFar * 1.6) };

  return {
    group,
    fog,
    background: sky[1],
    air: plan.air ?? AIR[theme],
    grade: T.grade,
    groundAt: () => plan.footing ?? FOOTING[theme],
    heightAt: (x, z) => plan.ground(x, z),
    update() {},
    dispose: () => disposeSet(group),
  };
}
