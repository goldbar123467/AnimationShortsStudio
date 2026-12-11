import * as THREE from 'three';
import { Rng } from '../util/rng';
import { T } from './blocks';

/** Procedurally painted pixel-art texture atlas (16x16 tiles of 16px). */
export const ATLAS_COLS = 16;
export const TILE_PX = 16;
const SIZE = ATLAS_COLS * TILE_PX;

type RGBA = [number, number, number, number];

function hex(h: string, a = 255): RGBA {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255, a];
}

function shade(c: RGBA, f: number): RGBA {
  return [Math.min(255, c[0] * f), Math.min(255, c[1] * f), Math.min(255, c[2] * f), c[3]];
}

class Painter {
  data: Uint8ClampedArray;
  ox = 0;
  oy = 0;
  rng: Rng;

  constructor(data: Uint8ClampedArray, seed: number) {
    this.data = data;
    this.rng = new Rng(seed);
  }

  at(tile: number): this {
    this.ox = (tile % ATLAS_COLS) * TILE_PX;
    this.oy = Math.floor(tile / ATLAS_COLS) * TILE_PX;
    this.rng = new Rng(tile * 7919 + 13);
    return this;
  }

  px(x: number, y: number, c: RGBA): void {
    if (x < 0 || y < 0 || x >= TILE_PX || y >= TILE_PX) return;
    const i = ((this.oy + y) * SIZE + this.ox + x) * 4;
    this.data[i] = c[0];
    this.data[i + 1] = c[1];
    this.data[i + 2] = c[2];
    this.data[i + 3] = c[3];
  }

  get(x: number, y: number): RGBA {
    const i = ((this.oy + y) * SIZE + this.ox + x) * 4;
    return [this.data[i], this.data[i + 1], this.data[i + 2], this.data[i + 3]];
  }

  clear(): void {
    for (let y = 0; y < TILE_PX; y++) for (let x = 0; x < TILE_PX; x++) this.px(x, y, [0, 0, 0, 0]);
  }

  noise(colors: string[], weights?: number[]): void {
    const cs = colors.map((c) => hex(c));
    const entries = cs.map((c, i) => [c, weights ? weights[i] : 1] as const);
    for (let y = 0; y < TILE_PX; y++)
      for (let x = 0; x < TILE_PX; x++) this.px(x, y, this.rng.weighted(entries));
  }

  rect(x0: number, y0: number, w: number, h: number, c: RGBA): void {
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) this.px(x, y, c);
  }

  speckle(colors: string[], count: number): void {
    for (let i = 0; i < count; i++) {
      this.px(this.rng.int(0, 15), this.rng.int(0, 15), hex(this.rng.pick(colors)));
    }
  }

  clusters(colors: string[], count: number, size = 2): void {
    for (let i = 0; i < count; i++) {
      const cx = this.rng.int(1, 14);
      const cy = this.rng.int(1, 14);
      for (let j = 0; j < size + 2; j++) {
        this.px(cx + this.rng.int(-1, 1), cy + this.rng.int(-1, 1), hex(this.rng.pick(colors)));
      }
    }
  }

  /** Voronoi-like stones with dark mortar. */
  cells(colors: string[], mortar: string, count = 8): void {
    const pts: [number, number, RGBA][] = [];
    for (let i = 0; i < count; i++) pts.push([this.rng.range(0, 16), this.rng.range(0, 16), hex(this.rng.pick(colors))]);
    const m = hex(mortar);
    for (let y = 0; y < TILE_PX; y++)
      for (let x = 0; x < TILE_PX; x++) {
        let d1 = 1e9;
        let d2 = 1e9;
        let c: RGBA = m;
        for (const [px, py, pc] of pts) {
          for (let ox = -16; ox <= 16; ox += 16)
            for (let oy = -16; oy <= 16; oy += 16) {
              const dx = x + 0.5 - (px + ox);
              const dy = y + 0.5 - (py + oy);
              const d = dx * dx + dy * dy;
              if (d < d1) {
                d2 = d1;
                d1 = d;
                c = pc;
              } else if (d < d2) d2 = d;
            }
        }
        const edge = Math.sqrt(d2) - Math.sqrt(d1) < 1.1;
        this.px(x, y, edge ? m : shade(c, this.rng.range(0.92, 1.08)));
      }
  }

  bricks(colors: string[], mortar: string, bw = 8, bh = 4): void {
    const m = hex(mortar);
    for (let y = 0; y < TILE_PX; y++) {
      const row = Math.floor(y / bh);
      const off = row % 2 ? bw / 2 : 0;
      for (let x = 0; x < TILE_PX; x++) {
        const lx = (x + off) % bw;
        if (y % bh === bh - 1 || lx === bw - 1) this.px(x, y, m);
        else this.px(x, y, shade(hex(this.rng.pick(colors)), this.rng.range(0.94, 1.06)));
      }
    }
  }

  border(c: string, inset = 0): void {
    const col = hex(c);
    for (let i = inset; i < TILE_PX - inset; i++) {
      this.px(i, inset, col);
      this.px(i, TILE_PX - 1 - inset, col);
      this.px(inset, i, col);
      this.px(TILE_PX - 1 - inset, i, col);
    }
  }

  topBand(colors: string[], depth: number): void {
    for (let x = 0; x < TILE_PX; x++) {
      const d = depth + (this.rng.chance(0.5) ? 1 : 0) + (this.rng.chance(0.15) ? 1 : 0);
      for (let y = 0; y < d; y++) this.px(x, y, hex(this.rng.pick(colors)));
    }
  }

  /** Draw a sprite from a char grid (centered); '.' is transparent. */
  sprite(rows: string[], pal: Record<string, string>): void {
    this.clear();
    const h = rows.length;
    const w = rows[0].length;
    const ox = Math.floor((TILE_PX - w) / 2);
    const oy = TILE_PX - h;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const ch = rows[y][x];
        if (ch !== '.' && pal[ch]) this.px(ox + x, oy + y, hex(pal[ch]));
      }
  }
}

const GRASS = ['#5fa83a', '#4e9a2e', '#6cb544', '#58a034', '#4a922b'];
const DIRT = ['#866043', '#79553a', '#96704f', '#6b4a32'];
const STONE = ['#7f7f7f', '#747474', '#8a8a8a', '#6e6e6e'];
const COBBLE = ['#8c8c8c', '#7a7a7a', '#9a9a9a', '#6c6c6c'];
const LOG = ['#6b5231', '#5a4428', '#7a5f3a'];
const LEAF = ['#3d7a1e', '#4a8c25', '#2f6618', '#468522'];
const SAND = ['#dbd3a0', '#d6cc94', '#e3dbab', '#cfc48a'];
const PLANK = ['#a2824e', '#96764a', '#ad8c56'];
const OBS = ['#140f1e', '#1c1428', '#0f0b16', '#22183a'];

function paintAll(p: Painter): void {
  p.at(T.GRASS_TOP).noise(GRASS);
  p.speckle(['#7ac24f', '#3f8a26'], 10);

  p.at(T.DIRT).noise(DIRT);
  p.at(T.GRASS_SIDE).noise(DIRT);
  p.topBand(GRASS, 3);

  p.at(T.PATH_TOP).noise(['#9b7b4f', '#8c6d43', '#a88a5a', '#937345']);
  p.speckle(['#7a5c36', '#b39566'], 14);

  p.at(T.COARSE).noise(DIRT);
  p.speckle(['#8f8f8f', '#6a6a6a', '#5a4030'], 26);

  p.at(T.STONE).noise(STONE, [3, 3, 2, 2]);
  for (let i = 0; i < 5; i++) {
    const y = p.rng.int(0, 15);
    const x = p.rng.int(0, 10);
    for (let k = 0; k < p.rng.int(2, 5); k++) p.px(x + k, y, hex('#626262'));
  }

  p.at(T.COBBLE).cells(COBBLE, '#4f4f4f', 9);
  p.at(T.MOSSY_COBBLE).cells(COBBLE, '#4f4f4f', 9);
  p.clusters(['#5b8a2a', '#4a7a22', '#6a9a33'], 6, 3);

  p.at(T.BRICKS).bricks(['#8a8a8a', '#808080', '#939393'], '#5a5a5a');
  p.at(T.MOSSY_BRICKS).bricks(['#8a8a8a', '#808080', '#939393'], '#5a5a5a');
  p.clusters(['#5b8a2a', '#4a7a22', '#6a9a33'], 6, 3);

  p.at(T.SAND).noise(SAND);
  p.at(T.SANDSTONE_TOP).noise(['#d8cc92', '#d2c48a', '#ddd29c']);
  p.border('#c4b67c');
  p.at(T.SANDSTONE_SIDE).noise(['#d8cc92', '#d2c48a', '#ddd29c']);
  p.rect(0, 0, 16, 3, hex('#e0d6a2'));
  p.rect(0, 12, 16, 1, hex('#bfae74'));
  p.rect(0, 14, 16, 2, hex('#c8b980'));
  p.at(T.CUT_SANDSTONE).noise(['#d8cc92', '#d2c48a']);
  p.border('#b8a86e', 1);
  p.rect(5, 5, 6, 6, hex('#c4b47a'));
  p.rect(6, 6, 4, 4, hex('#e0d6a2'));

  p.at(T.GRAVEL).noise(['#857f7c', '#6f6a68', '#968f8b', '#5e5958', '#a39a92']);
  p.at(T.PODZOL_TOP).noise(['#5a3d1d', '#6b4a24', '#4d3418', '#7a5a2a']);
  p.speckle(['#8a6a3a', '#3a2810'], 14);
  p.at(T.PODZOL_SIDE).noise(DIRT);
  p.topBand(['#5a3d1d', '#6b4a24'], 3);
  p.at(T.MUD).noise(['#3c3837', '#45403e', '#353130', '#4a4442']);

  p.at(T.LOG_SIDE).clear();
  for (let x = 0; x < 16; x++) {
    const base = hex(LOG[(x * 7) % 3]);
    for (let y = 0; y < 16; y++) p.px(x, y, shade(base, p.rng.range(0.85, 1.1)));
  }
  p.at(T.LOG_TOP).noise(['#b8945f', '#a8844f']);
  p.border('#5a4428');
  p.border('#8a6a3c', 3);
  p.border('#9a7a48', 6);

  p.at(T.LEAVES).noise(LEAF);
  p.speckle(['#1e4a0e', '#24520f'], 22);
  p.at(T.DARK_LEAVES).noise(['#2f5a2a', '#3b6b33', '#244a20', '#466a2a']);
  p.speckle(['#18321a'], 22);
  p.at(T.PURPLE_LEAVES).noise(['#6a3a8a', '#7c4aa0', '#5a2e78', '#8c5ab0']);
  p.speckle(['#3a1a50'], 20);

  p.at(T.PLANKS).noise(PLANK);
  for (let y = 3; y < 16; y += 4) p.rect(0, y, 16, 1, hex('#6e5430'));
  for (let r = 0; r < 4; r++) p.px(r % 2 ? 3 : 11, r * 4 + 1, hex('#6e5430'));
  p.at(T.DARK_PLANKS).noise(['#4a3420', '#523a24', '#42301c']);
  for (let y = 3; y < 16; y += 4) p.rect(0, y, 16, 1, hex('#2a1c10'));

  p.at(T.OBSIDIAN).noise(OBS);
  p.speckle(['#3b2a5a', '#4a3570'], 10);
  p.at(T.CRYING).noise(OBS);
  p.clusters(['#8f3cff', '#b06aff', '#6a20d0'], 5, 2);
  p.at(T.BLACKSTONE).noise(['#2a2830', '#33303a', '#252229', '#3a3742']);
  p.at(T.DEEPSLATE).noise(['#4a4a50', '#404046', '#525258', '#3a3a40']);
  for (let y = 2; y < 16; y += 5) p.rect(0, y, 16, 1, hex('#36363c'));

  p.at(T.REDSTONE_ORE).noise(STONE);
  p.clusters(['#c81010', '#ff3030', '#a00808'], 5, 2);
  p.at(T.GOLD_ORE).noise(STONE);
  p.clusters(['#fcee4b', '#d8af23', '#fff59a'], 5, 2);

  p.at(T.CACTUS_SIDE).noise(['#5a8a2a', '#527f26', '#629430']);
  for (let x = 1; x < 16; x += 4) for (let y = 0; y < 16; y++) p.px(x, y, hex('#3f6a1a'));
  p.speckle(['#d8e8a0'], 8);
  p.at(T.CACTUS_TOP).noise(['#6a9a35', '#5a8a2a']);
  p.border('#3f6a1a', 1);

  p.at(T.MAGMA).noise(['#5a1608', '#4a1206', '#6a1a0a']);
  for (let i = 0; i < 6; i++) {
    let x = p.rng.int(0, 15);
    let y = p.rng.int(0, 15);
    for (let k = 0; k < 6; k++) {
      p.px(x, y, hex(k % 2 ? '#ff8a1e' : '#ffb347'));
      x += p.rng.int(-1, 1);
      y += p.rng.int(-1, 1);
    }
  }
  p.at(T.AMETHYST).noise(['#8a5cd6', '#a77ff0', '#6d44b0', '#9a6ae0']);
  for (let i = 0; i < 16; i++) p.px(i, (i * 2) % 16, hex('#cdb0ff'));

  p.at(T.SWAMP_TOP).noise(['#4f6b2a', '#5a7a30', '#455f24', '#52702c']);
  p.at(T.SWAMP_SIDE).noise(['#3c3837', '#45403e', '#353130']);
  p.topBand(['#4f6b2a', '#5a7a30'], 3);

  p.at(T.GLOW).noise(['#ffd27a', '#f5b94a', '#fff0b3', '#e8a43a']);
  p.cells(['#ffd27a', '#ffe9a8', '#f5b94a'], '#a0662a', 6);

  p.at(T.MOSS).noise(['#4d7a28', '#5a8a2f', '#426d22']);
  p.at(T.RED_SAND).noise(['#b5582a', '#a84f24', '#c26432', '#9c4820']);

  p.at(T.BIRCH_SIDE).noise(['#d8d7cf', '#e2e1da', '#cfcec5']);
  for (let i = 0; i < 9; i++) {
    const y = p.rng.int(0, 15);
    const x = p.rng.int(0, 12);
    p.rect(x, y, p.rng.int(2, 4), 1, hex('#2a2a2a'));
  }
  p.at(T.BIRCH_TOP).noise(['#c8b88a', '#bfae7e']);
  p.border('#d8d7cf');

  p.at(T.POLISHED).noise(['#5a5560', '#625d68', '#55505a']);
  p.border('#3e3a44');
  p.border('#6c6772', 1);

  p.at(T.HAY_SIDE).noise(['#c9a52a', '#b8941e', '#d8b43a']);
  p.rect(0, 4, 16, 2, hex('#8a2a1a'));
  p.rect(0, 11, 16, 2, hex('#8a2a1a'));
  p.at(T.HAY_TOP).noise(['#c9a52a', '#b8941e', '#d8b43a']);

  // The Tundra
  const SNOW = ['#dfe7ef', '#d6dfe9', '#e8eef4', '#cfd9e4'];
  p.at(T.SNOW).noise(SNOW, [3, 3, 2, 2]);
  p.speckle(['#bccada', '#f4f8fc'], 12);
  p.at(T.SNOW_SIDE).noise(DIRT);
  p.topBand(SNOW, 4);
  p.at(T.PACKED_SNOW).noise(['#c4d0dc', '#bccad8', '#cbd6e1', '#b2c0ce']);
  for (let i = 0; i < 5; i++) p.rect(p.rng.int(0, 9), p.rng.int(0, 15), p.rng.int(3, 7), 1, hex('#a6b6c6'));
  p.at(T.ICE).noise(['#9ccbf0', '#a8d4f4', '#8ec0ea', '#b4dcf8']);
  for (let i = 0; i < 3; i++) {
    const x0 = p.rng.int(0, 10);
    const y0 = p.rng.int(4, 15);
    for (let k = 0; k < 6; k++) p.px(x0 + k, y0 - k, hex(k % 3 ? '#e8f6ff' : '#ffffff'));
  }
  p.speckle(['#7aaedc'], 6);
  p.at(T.BLUE_ICE).noise(['#4a8ad8', '#5a9ae4', '#3c7ccc', '#6aaaf0']);
  for (let i = 0; i < 4; i++) {
    const x0 = p.rng.int(0, 10);
    const y0 = p.rng.int(4, 15);
    for (let k = 0; k < 5; k++) p.px(x0 + k, y0 - k, hex('#9ccef8'));
  }
  p.at(T.ICE_BRICKS).bricks(['#a8cfee', '#b4d8f2', '#9cc4e6'], '#6a9ac8');
  p.at(T.SPRUCE_SIDE).clear();
  for (let x = 0; x < 16; x++) {
    const base = hex(['#4a3220', '#3e2a1a', '#56392a'][(x * 5) % 3]);
    for (let y = 0; y < 16; y++) p.px(x, y, shade(base, p.rng.range(0.85, 1.1)));
  }
  p.at(T.SPRUCE_TOP).noise(['#8a6a44', '#7a5c3a']);
  p.border('#3e2a1a');
  p.border('#6a4e30', 3);
  p.at(T.SNOWY_LEAVES).noise(['#2a4a2e', '#22402a', '#30563a', '#1c3624']);
  p.clusters(['#f2f6fa', '#e2eaf2', '#ffffff'], 5, 3);

  // The Glowcap caverns
  const CAVE = ['#3a3640', '#433e4a', '#34303a', '#4a4552'];
  const MYCEL = ['#6e5a6e', '#7a6478', '#625064', '#857087'];
  p.at(T.CAVE_STONE).noise(CAVE);
  p.speckle(['#2a2630', '#55505e'], 14);
  p.at(T.MYCELIUM_TOP).noise(MYCEL);
  p.speckle(['#b8a0c0', '#4a3a4a', '#9ae8e0'], 16);
  p.at(T.MYCELIUM_SIDE).noise(CAVE);
  p.topBand(MYCEL, 3);
  p.at(T.SHROOM_STEM).noise(['#e8dcc8', '#ddd0ba', '#f0e6d4']);
  for (let x = 1; x < 16; x += 3) for (let y = 0; y < 16; y++) if (p.rng.chance(0.6)) p.px(x, y, hex('#c8b8a0'));
  p.at(T.CAP_TEAL).noise(['#0e7c78', '#0a6c68', '#14908a', '#085a58']);
  p.clusters(['#8afff0', '#c8fff8', '#3ae8dc'], 5, 2);
  p.at(T.CAP_MAGENTA).noise(['#7a165e', '#6a1252', '#8c1e6c', '#5a0e46']);
  p.clusters(['#ff9ae0', '#ffc8f0', '#ff5ad0'], 5, 2);
  p.at(T.GLOW_MOSS).noise(['#1a4a44', '#205a50', '#163e3a']);
  p.speckle(['#5affd8', '#3ae8c0', '#c8fff0'], 18);

  // Fluids
  p.at(T.WATER).noise(['#2f5fd0', '#3466d6', '#2a58c4'], [3, 2, 2]);
  for (let i = 0; i < 6; i++) {
    const y = p.rng.int(0, 15);
    const x = p.rng.int(0, 10);
    p.rect(x, y, p.rng.int(3, 6), 1, hex('#5a8af0'));
  }
  p.at(T.LAVA).noise(['#d94c0c', '#ff7a1a', '#e85a10'], [3, 2, 3]);
  p.clusters(['#ffb02e', '#ffd060'], 7, 3);

  // Props
  p.at(T.CHEST_SIDE).noise(['#a0702e', '#94662a', '#aa7834']);
  p.border('#4a3010');
  p.rect(0, 6, 16, 1, hex('#4a3010'));
  p.at(T.CHEST_FRONT).noise(['#a0702e', '#94662a', '#aa7834']);
  p.border('#4a3010');
  p.rect(0, 6, 16, 1, hex('#4a3010'));
  p.rect(6, 5, 4, 4, hex('#c8c8c8'));
  p.rect(7, 6, 2, 2, hex('#3a3a3a'));
  p.at(T.CHEST_TOP).noise(['#a0702e', '#94662a', '#aa7834']);
  p.border('#4a3010');

  p.at(T.OBS_CHEST_SIDE).noise(OBS);
  p.border('#b08a2a');
  p.rect(0, 6, 16, 1, hex('#b08a2a'));
  p.at(T.OBS_CHEST_FRONT).noise(OBS);
  p.border('#b08a2a');
  p.rect(0, 6, 16, 1, hex('#b08a2a'));
  p.rect(6, 4, 4, 5, hex('#ffd24a'));
  p.rect(7, 5, 2, 2, hex('#8f3cff'));
  p.at(T.OBS_CHEST_TOP).noise(OBS);
  p.border('#b08a2a');
  p.clusters(['#8f3cff'], 2, 1);

  p.at(T.BARREL_SIDE).clear();
  for (let x = 0; x < 16; x++) {
    const c = hex(['#7a5530', '#6e4c2a', '#86603a'][Math.floor(x / 3) % 3]);
    for (let y = 0; y < 16; y++) p.px(x, y, shade(c, p.rng.range(0.9, 1.08)));
  }
  p.rect(0, 2, 16, 1, hex('#3a3a3a'));
  p.rect(0, 13, 16, 1, hex('#3a3a3a'));
  p.at(T.BARREL_TOP).noise(['#86603a', '#7a5530']);
  p.border('#3a3a3a');
  p.border('#5a3e22', 1);

  p.at(T.SPAWNER).clear();
  for (let i = 0; i < 16; i++) {
    for (const k of [0, 5, 10, 15]) {
      p.px(k, i, hex('#2a2f3a'));
      p.px(i, k, hex('#2a2f3a'));
    }
  }
  p.at(T.IRON_BARS).clear();
  for (let i = 0; i < 16; i++) {
    for (const k of [1, 5, 9, 13]) p.px(k, i, hex(i % 5 === 0 ? '#c8c8c8' : '#8a8a8a'));
    if (i === 1 || i === 14) for (let x = 0; x < 16; x++) p.px(x, i, hex('#9a9a9a'));
  }
  p.at(T.POT).noise(['#a8583a', '#9a4e32', '#b46244']);
  p.rect(0, 3, 16, 1, hex('#5a2a1a'));
  p.rect(0, 9, 16, 2, hex('#d8a060'));
  p.at(T.TNT_SIDE).noise(['#d0281c', '#c02018']);
  p.rect(0, 5, 16, 6, hex('#e8e8e8'));
  p.rect(2, 7, 12, 2, hex('#222222'));
  p.at(T.TNT_TOP).noise(['#d0281c', '#c02018']);
  p.rect(6, 6, 4, 4, hex('#3a3a3a'));
  p.at(T.BOOKSHELF).noise(PLANK);
  for (const y0 of [1, 9]) {
    for (let x = 1; x < 15; x++) {
      const c = hex(p.rng.pick(['#8a2020', '#2a4a8a', '#2a7a3a', '#c8a030', '#6a3a8a']));
      for (let y = y0; y < y0 + 6; y++) p.px(x, y, c);
    }
  }
  p.at(T.PORTAL).noise(['#6a1ad0', '#8a3cf0', '#5010b0', '#a060ff']);
  p.at(T.RAIL).clear();
  for (let y = 0; y < 16; y += 3) p.rect(1, y, 14, 2, hex('#6a4a2a'));
  p.rect(3, 0, 1, 16, hex('#a0a0a0'));
  p.rect(12, 0, 1, 16, hex('#a0a0a0'));

  // Cutout sprites
  p.at(T.FLOWER_RED).sprite(
    ['..r.r..', '.rryrr.', '..rrr..', '...g...', '.g.g...', '..gg.g.', '...gg..', '...g...'],
    { r: '#d8262a', y: '#f8d838', g: '#3f8a26' },
  );
  p.at(T.FLOWER_YELLOW).sprite(
    ['...y...', '..yoy..', '...y...', '...g...', '..gg...', '...g.g.', '...gg..', '...g...'],
    { y: '#f8e038', o: '#e88a18', g: '#3f8a26' },
  );
  p.at(T.MUSHROOM_RED).sprite(
    ['..rrrr..', '.rwrrwr.', 'rrrrrrrr', '...ww...', '...ww...', '...ww...'],
    { r: '#c8201c', w: '#e8e0d0' },
  );
  p.at(T.TALL_GRASS).sprite(
    ['.g....g..', '.g..g.g..', '.gg.g.g.g', '..g.gg.g.', 'g.g.g..g.', '.gg.g.gg.', '..ggggg..', '...ggg...'],
    { g: '#4e9a2e' },
  );
  p.at(T.WEB).clear();
  for (let i = 0; i < 16; i++) {
    p.px(i, i, hex('#e8e8e8', 220));
    p.px(15 - i, i, hex('#e8e8e8', 220));
    p.px(8, i, hex('#e8e8e8', 200));
    p.px(i, 8, hex('#e8e8e8', 200));
  }
  for (const r of [3, 6]) for (let a = 0; a < 24; a++) {
    const ang = (a / 24) * Math.PI * 2;
    p.px(Math.round(8 + Math.cos(ang) * r), Math.round(8 + Math.sin(ang) * r), hex('#dcdcdc', 200));
  }
  p.at(T.CRYSTAL).sprite(
    ['....c....', '...cl....', '...cc..c.', '.c.clc.cl', '.lccccccc', '.cclccclc', '..ccccc..'],
    { c: '#9a6ae0', l: '#e0c8ff' },
  );
  p.at(T.BONE).sprite(
    ['ww......', 'www.....', '.www....', '..www...', '...www..', '....wwww', '.....ww.'],
    { w: '#e8e4d4' },
  );
  p.at(T.FROST_FERN).sprite(
    ['.w...w..', '.wb.bw.w', '..wbw.wb', 'w.bwb.w.', '.wbwbwb.', '..wbbw..', '...bb...', '...b....'],
    { w: '#f2f8ff', b: '#8ab8d8' },
  );
  p.at(T.ICICLE).sprite(
    ['....l....', '...lc....', '...cc..l.', '.l.clc.cl', '.cccccccc', '.cclccclc', '..ccccc..'],
    { c: '#8ac8f0', l: '#f0faff' },
  );
  p.at(T.GLOW_SHROOM).sprite(
    ['.tt.....', 'tlttt...', '.ww..tt.', '.ww.tltt', '.ww..ww.', '.ww..ww.'],
    { t: '#2ae8d8', l: '#c8fff8', w: '#e8dcc8' },
  );
  p.at(T.SPORE_STALK).sprite(
    ['..m....', '.mlm...', '..m..m.', '..s.mlm', '..s..m.', '..s..s.', '.ss..s.', '..s.ss.'],
    { m: '#e84ac0', l: '#ffd0f4', s: '#9a7a9a' },
  );
  p.at(T.LILY).clear();
  for (let y = 3; y < 13; y++) for (let x = 3; x < 13; x++) {
    const dx = x - 7.5;
    const dy = y - 7.5;
    if (dx * dx + dy * dy < 24 && !(x > 7 && Math.abs(y - 7.5) < 1)) p.px(x, y, hex(p.rng.chance(0.3) ? '#2a6a1a' : '#3a8a24'));
  }
}

/** The Cafeteria's ground: asphalt, lane paint, crosswalks, paving and concrete. */
function paintCity(p: Painter): void {
  const ASPHALT = ['#3a3b40', '#35363b', '#404147', '#323338'];
  const asphalt = () => {
    p.noise(ASPHALT, [3, 3, 2, 2]);
    p.speckle(['#4c4d53', '#2b2c30'], 14);
  };
  p.at(T.ASPHALT);
  asphalt();
  // a dashed centre line, along x (rows) or along z (columns)
  p.at(T.LANE_X);
  asphalt();
  p.rect(2, 7, 12, 2, hex('#e8c84a'));
  p.at(T.LANE_Z);
  asphalt();
  p.rect(7, 2, 2, 12, hex('#e8c84a'));
  // a crosswalk's bars run with the traffic: across x for a road along x, so walkers cross along z
  p.at(T.CROSS_X);
  asphalt();
  p.rect(0, 2, 16, 5, hex('#e6e6e2'));
  p.rect(0, 10, 16, 5, hex('#e6e6e2'));
  p.at(T.CROSS_Z);
  asphalt();
  p.rect(2, 0, 5, 16, hex('#e6e6e2'));
  p.rect(10, 0, 5, 16, hex('#e6e6e2'));
  p.at(T.PAVING).noise(['#a9a7a2', '#a3a19c', '#b0aea9']);
  for (let i = 0; i < 16; i++) {
    p.px(i, 7, hex('#8e8c88'));
    p.px(i, 15, hex('#8e8c88'));
    p.px(7, i, hex('#8e8c88'));
    p.px(15, i, hex('#8e8c88'));
  }
  p.at(T.CURB).noise(['#c4c2bc', '#bebcb6', '#cac8c2']);
  p.border('#9a9893');
  p.at(T.PLAZA).noise(['#c9c2b4', '#c2bbad', '#d0c9bb']);
  for (let i = 0; i < 16; i++) {
    p.px(i, 0, hex('#a59e90'));
    p.px(0, i, hex('#a59e90'));
  }
  p.speckle(['#b5ae9f', '#dad3c5'], 10);
  p.at(T.CONCRETE).noise(['#9b9b98', '#959592', '#a1a19e']);
  p.speckle(['#8a8a87', '#acaca9'], 12);

  // buildings (D22): glass with a mullion frame and a sky streak
  const glass = (tile: number, base: string[], streak: string, frame: string) => {
    p.at(tile).noise(base);
    for (let i = 0; i < 16; i++) {
      const y = 15 - i;
      if (y - 3 >= 0) p.px(i, y - 3, hex(streak));
      if (y - 4 >= 0) p.px(i, y - 4, hex(streak));
    }
    p.border(frame);
  };
  glass(T.GLASS, ['#5c8fb8', '#5689b2', '#6296be'], '#9cc4e0', '#3c4a58');
  glass(T.TINT_GLASS, ['#1f3a44', '#1c353f', '#23404a'], '#3f6874', '#151c22');
  p.at(T.GLASS_LIT).noise(['#ffd68a', '#ffcf7a', '#ffdc96']);
  p.rect(2, 9, 12, 5, hex('#f0b860'));
  p.border('#3c3a38');
  p.at(T.STEEL).noise(['#8c939c', '#868d96', '#929aa3']);
  for (let y = 0; y < 16; y += 4) for (let x = 0; x < 16; x++) p.px(x, y, hex('#a7aeb7'));
  p.at(T.WHITE_PANEL).noise(['#e4e6e8', '#dee0e2', '#e8eaec']);
  for (let i = 0; i < 16; i++) {
    p.px(i, 0, hex('#b8bcc0'));
    p.px(0, i, hex('#b8bcc0'));
  }
  p.at(T.SIDING).noise(['#6f8494', '#6a7f8f', '#748999']);
  for (let x = 0; x < 16; x += 3) for (let y = 0; y < 16; y++) p.px(x, y, hex('#566a78'));
  // neon: a lit tube along a dark panel, its glow spilling either side
  const neon = (tile: number, tube: string, glow: string) => {
    p.at(tile).noise(['#1c1e26', '#191b22', '#20222a']);
    p.rect(0, 5, 16, 6, hex(glow));
    p.rect(0, 6, 16, 4, hex(tube));
    for (let x = 0; x < 16; x += 2) p.px(x, 7, hex('#ffffff'));
  };
  neon(T.NEON, '#3cf0ff', '#1a8fa0');
  neon(T.NEON_PINK, '#ff4ad8', '#a01a86');
  neon(T.NEON_AMBER, '#ffb83c', '#a0661a');
  neon(T.NEON_GREEN, '#7aff4a', '#3a8a1a');
  neon(T.NEON_RED, '#ff4a4a', '#8a1a1a');
  p.at(T.ROOFING).noise(['#4a4c50', '#45474b', '#505256']);
  p.speckle(['#5c5e62', '#3c3e42'], 20);
  p.at(T.RED_BRICK).bricks(['#9a4a3c', '#8e4436', '#a65242'], '#5e3a30');
  p.at(T.TERRACOTTA).noise(['#c4683a', '#bc6234', '#cc7040']);
  for (let y = 3; y < 16; y += 4) for (let x = 0; x < 16; x++) p.px(x, y, hex('#9a4a26'));
  p.at(T.STUCCO).noise(['#e2d6be', '#dccfb6', '#e6dbc4']);
  p.speckle(['#cfc2a8', '#ece2cd'], 12);
}

let atlasTexture: THREE.CanvasTexture | null = null;

export function getAtlas(): THREE.CanvasTexture {
  if (atlasTexture) return atlasTexture;
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(SIZE, SIZE);
  const painter = new Painter(img.data, 1);
  paintAll(painter);
  paintCity(painter);
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  atlasTexture = tex;
  return tex;
}

/** UV rectangle [u0, v0, u1, v1] for an atlas tile (v increasing upward). */
export function tileUV(tile: number): [number, number, number, number] {
  const c = tile % ATLAS_COLS;
  const r = Math.floor(tile / ATLAS_COLS);
  const e = 0.02 / SIZE;
  const u0 = c / ATLAS_COLS + e;
  const u1 = (c + 1) / ATLAS_COLS - e;
  const v1 = 1 - r / ATLAS_COLS - e;
  const v0 = 1 - (r + 1) / ATLAS_COLS + e;
  return [u0, v0, u1, v1];
}

/** Standalone texture for a single tile, repeated (used for fluids). */
export function tileTexture(tile: number): THREE.CanvasTexture {
  const atlas = getAtlas();
  const src = atlas.image as HTMLCanvasElement;
  const canvas = document.createElement('canvas');
  canvas.width = TILE_PX;
  canvas.height = TILE_PX;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(src, (tile % ATLAS_COLS) * TILE_PX, Math.floor(tile / ATLAS_COLS) * TILE_PX, TILE_PX, TILE_PX, 0, 0, TILE_PX, TILE_PX);
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Apply atlas tiles to a BoxGeometry's faces (+x,-x,+y,-y,+z,-z). */
export function boxGeometryWithTiles(
  w: number,
  h: number,
  d: number,
  tiles: { top: number; side: number; bottom?: number; front?: number },
): THREE.BoxGeometry {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.getAttribute('uv') as THREE.BufferAttribute;
  const faces = [tiles.side, tiles.side, tiles.top, tiles.bottom ?? tiles.side, tiles.front ?? tiles.side, tiles.side];
  for (let f = 0; f < 6; f++) {
    const [u0, v0, u1, v1] = tileUV(faces[f]);
    for (let i = 0; i < 4; i++) {
      const idx = f * 4 + i;
      const u = uv.getX(idx);
      const v = uv.getY(idx);
      uv.setXY(idx, u0 + (u1 - u0) * u, v0 + (v1 - v0) * v);
    }
  }
  uv.needsUpdate = true;
  return g;
}
