/**
 * The seven biomes a set can be built in (`biomeSet`): each one's ground blocks, the block under them, its sky, fog,
 * light and color grade. Taken from IMSAcraft's mission themes.
 */
import { B } from '../world/blocks';
import type { Rng } from '../util/rng';
import type { Grade } from '../fx/gradeMath';

export type BiomeId = 'woods' | 'swamp' | 'mines' | 'desert' | 'spire' | 'tundra' | 'glowcap';
export const BIOMES_LIST: readonly BiomeId[] = ['woods', 'swamp', 'mines', 'desert', 'spire', 'tundra', 'glowcap'];

export interface Biome {
  /** The top block at a point from a smooth noise value in [0, 1]. */
  floor: (n: number, rng: Rng) => number;
  /** The blocks below the top. */
  sub: number;
  sky: number;
  fog: number;
  fogFar: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  sunColor: number;
  sunIntensity: number;
  /** The finished frame's color grade in this biome (`Grade.ts`). */
  grade: Grade;
}

export const BIOMES: Record<BiomeId, Biome> = {
  woods: {
    floor: (n, r) => (n > 0.72 ? B.COARSE : n < 0.18 && r.chance(0.6) ? B.MOSS : B.GRASS),
    sub: B.DIRT,
    sky: 0x9fd4ff,
    fog: 0xa8d8ff,
    fogFar: 70,
    hemiSky: 0xd8ecff,
    hemiGround: 0x6a5a3a,
    hemiIntensity: 1.6,
    sunColor: 0xfff0d0,
    sunIntensity: 2.4,
    grade: { lift: [-0.02, 0.022, 0.045], gain: [1.04, 1.03, 0.96], warmth: 0.28, saturation: 1.2, contrast: 1.08, vignette: 0.28 },
  },
  swamp: {
    floor: (n, r) => (n > 0.7 ? B.MUD : n < 0.25 && r.chance(0.5) ? B.MOSS : B.SWAMP_GRASS),
    sub: B.MUD,
    sky: 0x5a6a4a,
    fog: 0x5f7050,
    fogFar: 58,
    hemiSky: 0xb8d0a0,
    hemiGround: 0x3a3a2a,
    hemiIntensity: 1.25,
    sunColor: 0xe8f0c0,
    sunIntensity: 1.4,
    grade: { lift: [-0.01, 0.045, 0.03], gain: [0.95, 1.02, 0.95], warmth: -0.15, saturation: 0.9, contrast: 1.05, vignette: 0.45 },
  },
  mines: {
    floor: (n, r) => (n > 0.7 ? B.GRAVEL : n < 0.2 ? B.COBBLE : r.chance(0.04) ? B.REDSTONE_ORE : B.STONE),
    sub: B.STONE,
    sky: 0x0c0a0a,
    fog: 0x0c0a0a,
    fogFar: 54,
    hemiSky: 0x605870,
    hemiGround: 0x2a2020,
    hemiIntensity: 0.55,
    sunColor: 0xffc890,
    sunIntensity: 0.35,
    grade: { lift: [-0.015, 0.006, 0.055], gain: [1.08, 1.0, 0.9], warmth: 0.05, saturation: 1.05, contrast: 1.16, vignette: 0.38 },
  },
  desert: {
    floor: (n, r) => (n > 0.75 ? B.RED_SAND : n < 0.15 ? B.SANDSTONE : r.chance(0.02) ? B.GRAVEL : B.SAND),
    sub: B.SANDSTONE,
    sky: 0xf4d8a0,
    fog: 0xf0d8a8,
    fogFar: 72,
    hemiSky: 0xfff0d0,
    hemiGround: 0x9a7a4a,
    hemiIntensity: 1.6,
    sunColor: 0xffe8c0,
    sunIntensity: 2.8,
    grade: { lift: [0.05, 0.03, 0], gain: [1.05, 1.02, 0.97], warmth: 0.22, saturation: 1.1, contrast: 0.96, vignette: 0.2 },
  },
  spire: {
    floor: (n, r) => (n > 0.72 ? B.BLACKSTONE : n < 0.2 ? B.CRYING : r.chance(0.05) ? B.AMETHYST : B.OBSIDIAN),
    sub: B.BLACKSTONE,
    sky: 0x140a24,
    fog: 0x1a0e2e,
    fogFar: 60,
    hemiSky: 0x8a6ac0,
    hemiGround: 0x201030,
    hemiIntensity: 0.8,
    sunColor: 0xc8a0ff,
    sunIntensity: 0.8,
    grade: { lift: [0.06, -0.01, 0.08], gain: [0.96, 0.95, 1.08], warmth: -0.35, saturation: 1.12, contrast: 1.14, vignette: 0.48 },
  },
  tundra: {
    floor: (n, r) => (n > 0.7 ? B.ICE : n < 0.22 ? B.PACKED_SNOW : r.chance(0.04) ? B.PACKED_SNOW : B.SNOW),
    sub: B.STONE,
    sky: 0xcfe4f4,
    fog: 0xdceaf6,
    fogFar: 64,
    hemiSky: 0xe8f4ff,
    hemiGround: 0x8a98a8,
    hemiIntensity: 1.35,
    sunColor: 0xe8f0ff,
    sunIntensity: 1.7,
    grade: { lift: [0, 0.015, 0.05], gain: [0.95, 0.97, 1.01], warmth: -0.3, saturation: 0.98, contrast: 1.08, vignette: 0.25 },
  },
  glowcap: {
    floor: (n, r) => (n > 0.78 ? B.GLOW_MOSS : n < 0.22 && r.chance(0.6) ? B.CAVE_STONE : B.MYCELIUM),
    sub: B.CAVE_STONE,
    sky: 0x0c1418,
    fog: 0x10202a,
    fogFar: 54,
    hemiSky: 0x5a9aa0,
    hemiGround: 0x2a1430,
    hemiIntensity: 0.9,
    sunColor: 0xb0a0ff,
    sunIntensity: 0.75,
    grade: { lift: [0, 0.04, 0.05], gain: [1.04, 0.97, 1.03], warmth: -0.1, saturation: 1.16, contrast: 1.12, vignette: 0.45 },
  },
};
