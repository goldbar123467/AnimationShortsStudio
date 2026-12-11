import * as THREE from 'three';
import type { HeroLook } from './looks';
import { BLOCKY_RIG, type FaceDir, type RigPartId } from './blockyRig';
import { gfx } from '../fx/gfx';
import { regionsKey, type ArmorRegions, type Region } from './gearArt';

/**
 * Painted hero skins: an HD pixel-art texture for the blocky rig (Kenney's
 * Blocky Characters layout, see blockyRig.ts), drawn from a hero's look: face,
 * hair, skin, outfit colors and class kit. One texture per distinct look,
 * shared and reference-counted (acquire/release) so preview churn in the
 * character creator doesn't leak GPU memory.
 */

/** Canvas size: 512, or 256 on Performance (the same art at a quarter of the memory). */
const skinSize = (): number => gfx().skinRes;
/** Canvas pixels per art pixel: a head face is ~29 art pixels across. */
const pxOf = (size: number): number => size / 256;

type RGB = [number, number, number];

// ---------------------------------------------------------------------------
// Colors

function rgb(hex: string): RGB {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.replace(/./g, (c) => c + c) : h, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}
/** Lighten (k > 0) toward white or darken (k < 0) toward black. */
function adj(c: RGB, k: number): RGB {
  return k >= 0 ? [c[0] + (1 - c[0]) * k, c[1] + (1 - c[1]) * k, c[2] + (1 - c[2]) * k] : [c[0] * (1 + k), c[1] * (1 + k), c[2] * (1 + k)];
}
function mix(a: RGB, b: RGB, t: number): RGB {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}
const css = (c: RGB): string => `rgb(${Math.round(Math.min(1, Math.max(0, c[0])) * 255)},${Math.round(Math.min(1, Math.max(0, c[1])) * 255)},${Math.round(Math.min(1, Math.max(0, c[2])) * 255)})`;
const lum = (c: RGB): number => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11;

/** Deterministic noise in [-1, 1] for a cell. */
function noise(a: number, b: number, c: number): number {
  let h = Math.imul(a * 374761393 + b * 668265263 + c * 2246822519, 3266489917) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0;
  return ((h ^ (h >>> 13)) % 2000) / 1000 - 1;
}

// ---------------------------------------------------------------------------
// Faces of the rig as art-pixel grids

interface Face {
  part: RigPartId;
  dir: FaceDir;
  x: number;
  y: number;
  w: number;
  h: number;
  cols: number;
  rows: number;
  id: number;
}

let faceId = 0;
const FACE_CACHE = new Map<string, Face>();
function face(part: RigPartId, dir: FaceDir): Face {
  const size = skinSize();
  const key = `${part}${dir}${size}`;
  let f = FACE_CACHE.get(key);
  if (!f) {
    const r = BLOCKY_RIG[part].faces[dir];
    const x = r.tl[0] * size;
    const y = r.tl[1] * size;
    const w = (r.tr[0] - r.tl[0]) * size;
    const h = (r.bl[1] - r.tl[1]) * size;
    f = { part, dir, x, y, w, h, cols: Math.max(1, Math.round(w / pxOf(size))), rows: Math.max(1, Math.round(h / pxOf(size))), id: ++faceId };
    FACE_CACHE.set(key, f);
  }
  return f;
}

/** Overall light per face direction (top lit, underside dark). */
const DIR_LIGHT: Record<FaceDir, number> = { '+y': 0.06, '+z': 0, '-z': -0.05, '+x': -0.03, '-x': -0.03, '-y': -0.18 };
const SIDES: FaceDir[] = ['+z', '+x', '-z', '-x'];

class Painter {
  f!: Face;
  constructor(readonly ctx: CanvasRenderingContext2D) {}

  on(f: Face): this {
    this.f = f;
    return this;
  }

  /** One art pixel. Out-of-face cells are ignored. */
  px(c: number, r: number, col: RGB): void {
    const f = this.f;
    c = Math.round(c);
    r = Math.round(r);
    if (c < 0 || r < 0 || c >= f.cols || r >= f.rows) return;
    this.ctx.fillStyle = css(col);
    const cw = f.w / f.cols;
    const rh = f.h / f.rows;
    this.ctx.fillRect(f.x + c * cw, f.y + r * rh, cw + 0.02, rh + 0.02);
  }

  /** A rectangle of cells (inclusive), each shaded like the base paint. */
  rect(c0: number, r0: number, c1: number, r1: number, col: RGB, grain = 0.03): void {
    for (let r = Math.max(0, Math.round(r0)); r <= Math.min(this.f.rows - 1, Math.round(r1)); r++)
      for (let c = Math.max(0, Math.round(c0)); c <= Math.min(this.f.cols - 1, Math.round(c1)); c++) this.px(c, r, this.lit(col, c, r, grain));
  }

  /** Cover the whole face (plus a bleed so seams never show) with shaded paint. */
  base(col: RGB, grain = 0.03): void {
    const f = this.f;
    const b = f.w / f.cols; // one art pixel at any skin size
    this.ctx.fillStyle = css(adj(col, DIR_LIGHT[f.dir] - 0.02));
    this.ctx.fillRect(f.x - b, f.y - b, f.w + 2 * b, f.h + 2 * b);
    this.rect(0, 0, f.cols - 1, f.rows - 1, col, grain);
  }

  /** The base shading for a cell: face light, a top-to-bottom gradient, darker rims, grain. */
  lit(col: RGB, c: number, r: number, grain: number): RGB {
    const f = this.f;
    const v = f.rows > 1 ? r / (f.rows - 1) : 0.5;
    let k = DIR_LIGHT[f.dir] + 0.05 - v * 0.12;
    if (c === 0 || c === f.cols - 1 || r === 0 || r === f.rows - 1) k -= 0.05;
    k += noise(f.id, c, r) * grain;
    return adj(col, k);
  }

  /** Cells along a line from (c0, r0) to (c1, r1). */
  line(c0: number, r0: number, c1: number, r1: number, col: RGB, w = 1): void {
    const n = Math.max(Math.abs(c1 - c0), Math.abs(r1 - r0), 1);
    for (let i = 0; i <= n; i++) {
      const c = c0 + ((c1 - c0) * i) / n;
      const r = r0 + ((r1 - r0) * i) / n;
      for (let k = 0; k < w; k++) this.px(c + k, r, this.lit(col, Math.round(c + k), Math.round(r), 0.02));
    }
  }
}

// ---------------------------------------------------------------------------
// Head

type Kit = 'warrior' | 'ranger' | 'mage' | 'rogue' | 'villager';

interface Pal {
  skin: RGB;
  hair: RGB;
  eyes: RGB;
  shirt: RGB;
  pants: RGB;
  boots: RGB;
  accent: RGB;
  mask: RGB | null;
  steel: RGB;
  leather: RGB;
  dark: RGB;
}

/** Distance from the front edge → column, on a side face (+x: front is column 0; -x: the last). */
function fromFront(f: Face, d: number): number {
  return f.dir === '+x' ? d : f.cols - 1 - d;
}

function paintHead(p: Painter, look: HeroLook, pal: Pal): void {
  const skin = pal.skin;
  for (const dir of ['+z', '-z', '+x', '-x', '+y', '-y'] as FaceDir[]) p.on(face('head', dir)).base(dir === '-y' ? adj(skin, -0.1) : skin, 0.015);

  // ears
  for (const dir of ['+x', '-x'] as FaceDir[]) {
    const f = face('head', dir);
    p.on(f);
    for (let r = 14; r <= 19; r++)
      for (let d = 12; d <= 15; d++) {
        const rim = r === 14 || r === 19 || d === 12 || d === 15;
        p.px(fromFront(f, d), r, adj(skin, rim ? -0.16 : d === 13 && r > 15 && r < 18 ? -0.22 : -0.04));
      }
  }

  paintFace(p, look, pal);
  paintHair(p, look, pal);
  if (pal.mask) paintMask(p, pal.mask);
}

function paintFace(p: Painter, look: HeroLook, pal: Pal): void {
  const f = face('head', '+z');
  p.on(f);
  const skin = pal.skin;
  const dark = adj(skin, -0.45);
  const brow = lum(pal.hair) > 0.75 ? adj(pal.hair, -0.35) : adj(pal.hair, -0.1);
  // cheeks and chin
  for (const c0 of [5, 21]) p.rect(c0, 19, c0 + 2, 20, mix(skin, rgb('#e86a6a'), 0.22), 0.01);
  p.rect(6, 26, 22, 28, adj(skin, -0.07), 0.01);
  // brows, eyes
  for (const [c0, s] of [
    [7, -1],
    [18, 1],
  ] as const) {
    // brows, rising toward the outer end
    for (let i = 0; i < 4; i++) p.px(c0 + i, 12, brow);
    p.px(c0 + (s < 0 ? 0 : 3), 11, brow);
    // lid line, white, iris, pupil, highlight
    for (let i = 0; i < 4; i++) p.px(c0 + i, 13, adj(skin, -0.28));
    p.rect(c0, 14, c0 + 3, 16, rgb('#f8f6f0'), 0.005);
    const ic = c0 + (s < 0 ? 2 : 0);
    p.rect(ic, 14, ic + 1, 16, pal.eyes, 0.02);
    p.px(ic + (s < 0 ? 1 : 0), 15, adj(pal.eyes, -0.6));
    p.px(ic + (s < 0 ? 1 : 0), 16, adj(pal.eyes, -0.4));
    p.px(ic + (s < 0 ? 0 : 1), 14, rgb('#ffffff'));
  }
  // nose
  p.px(14, 17, adj(skin, 0.1));
  p.rect(13, 18, 15, 18, adj(skin, -0.06), 0.005);
  p.px(13, 19, adj(skin, -0.2));
  p.px(15, 19, adj(skin, -0.2));
  p.px(14, 19, adj(skin, -0.12));
  // mouth
  p.rect(11, 22, 17, 22, mix(dark, rgb('#7a2a2a'), 0.5), 0.01);
  p.px(10, 21, adj(skin, -0.2));
  p.px(18, 21, adj(skin, -0.2));
  p.rect(12, 23, 16, 23, mix(skin, rgb('#c85a5a'), 0.35), 0.01);

  const hair = pal.hair;
  switch (look.face) {
    case 'freckles':
      for (const [c, r] of [
        [8, 18],
        [10, 19],
        [7, 20],
        [18, 18],
        [20, 19],
        [21, 20],
        [12, 20],
        [16, 20],
      ])
        p.px(c, r, mix(skin, rgb('#8a4a2a'), 0.45));
      break;
    case 'beard': {
      for (let r = 20; r <= 28; r++)
        for (let c = 3; c <= 25; c++) {
          const edge = Math.abs(c - 14) > 11 - (r - 20) * 0.4;
          if (edge && r < 25) continue;
          if (r >= 22 && r <= 23 && c >= 11 && c <= 17) continue; // mouth
          p.px(c, r, adj(hair, noise(9, c, r) * 0.08 - (r > 26 ? 0.1 : 0)));
        }
      for (const dir of ['+x', '-x'] as FaceDir[]) {
        const s = face('head', dir);
        p.on(s);
        for (let r = 15; r <= 28; r++) for (let d = 0; d <= Math.min(9, r - 12); d++) p.px(fromFront(s, d), r, adj(hair, noise(8, d, r) * 0.08));
      }
      break;
    }
    case 'moustache':
      p.rect(9, 20, 19, 21, hair, 0.05);
      p.px(9, 22, hair);
      p.px(19, 22, hair);
      p.px(14, 20, adj(hair, -0.2));
      break;
    case 'scar':
      for (let i = 0; i <= 8; i++) p.px(19 + i * 0.4, 10 + i, mix(skin, rgb('#a83a3a'), i % 2 ? 0.55 : 0.75));
      break;
    case 'warpaint':
      p.rect(6, 17, 10, 17, pal.accent, 0.03);
      p.rect(18, 17, 22, 17, pal.accent, 0.03);
      p.rect(7, 18, 9, 18, pal.accent, 0.03);
      p.rect(19, 18, 21, 18, pal.accent, 0.03);
      p.rect(14, 6, 14, 10, pal.accent, 0.03);
      break;
  }
}

function paintMask(p: Painter, mask: RGB): void {
  const fold = (c: number, r: number) => adj(mask, (r % 4 === 0 ? -0.12 : 0) + noise(5, c, r) * 0.04);
  p.on(face('head', '+z'));
  for (let r = 18; r <= 28; r++) for (let c = 0; c <= 28; c++) p.px(c, r, fold(c, r));
  for (let c = 0; c <= 28; c++) p.px(c, 18, adj(mask, 0.12));
  for (const dir of ['+x', '-x'] as FaceDir[]) {
    const s = face('head', dir);
    p.on(s);
    for (let r = 18; r <= 28; r++) for (let d = 0; d <= 28; d++) p.px(fromFront(s, d), r, fold(d, r));
  }
  p.on(face('head', '-z'));
  for (let r = 18; r <= 28; r++) for (let c = 0; c <= 28; c++) p.px(c, r, fold(c, r));
  // knot
  p.rect(12, 17, 16, 20, adj(mask, -0.25), 0.03);
}

/** Hair on the head's texture; the creator's 3D pieces (ponytail, braids, mohawk crest) come on top. */
function paintHair(p: Painter, look: HeroLook, pal: Pal): void {
  const style = look.hairStyle ?? 'short';
  if (style === 'bald') {
    p.on(face('head', '+y'));
    p.rect(9, 9, 13, 11, adj(pal.skin, 0.12), 0.01);
    return;
  }
  const hair = pal.hair;
  const strand = (f: Face, c: number, r: number): RGB => adj(hair, (c % 3 === 0 ? -0.1 : 0) + (r % 5 === 1 && c % 2 ? 0.08 : 0) + noise(f.id + 40, c, r) * 0.06);
  const stubble = (f: Face, c: number, r: number): RGB => ((c + r) % 2 ? adj(hair, noise(f.id, c, r) * 0.1) : mix(pal.skin, hair, 0.45));
  const fill = (f: Face, test: (c: number, r: number) => boolean, paint: (f: Face, c: number, r: number) => RGB) => {
    p.on(f);
    for (let r = 0; r < f.rows; r++) for (let c = 0; c < f.cols; c++) if (test(c, r)) p.px(c, r, paint(f, c, r));
  };
  const top = face('head', '+y');
  const front = face('head', '+z');
  const back = face('head', '-z');
  const sides = [face('head', '+x'), face('head', '-x')];
  const jag = (c: number) => (c % 4 === 1 ? 1 : c % 4 === 3 ? -1 : 0);

  switch (style) {
    case 'buzz':
      fill(top, () => true, stubble);
      fill(front, (_c, r) => r <= 2, stubble);
      for (const s of sides) fill(s, (c, r) => r <= 4 || (Math.abs(c - (s.dir === '+x' ? 3 : s.cols - 4)) <= 1 && r <= 9), stubble);
      fill(back, (_c, r) => r <= 13, stubble);
      return;
    case 'mohawk':
      fill(top, (c) => c >= 11 && c <= 17, strand);
      fill(top, (c) => c < 11 || c > 17, (f, c, r) => mix(stubble(f, c, r), pal.skin, 0.5));
      fill(front, (c, r) => c >= 11 && c <= 17 && r <= 3, strand);
      fill(back, (c, r) => c >= 11 && c <= 17 && r <= 24, strand);
      for (const s of sides) fill(s, (_c, r) => r <= 3, (f, c, r) => mix(stubble(f, c, r), pal.skin, 0.5));
      return;
  }

  // full heads of hair: top, then the hairline per style
  fill(top, () => true, strand);
  const fringe: Record<string, (c: number, r: number) => boolean> = {
    short: (c, r) => r <= 4 + jag(c),
    braids: (c, r) => r <= 4 || (c === 14 && r <= 5),
    ponytail: (_c, r) => r <= 3,
    swept: (c, r) => r <= 8 - Math.floor(c / 5) + (c % 3 === 0 ? 1 : 0),
    long: (c, r) => r <= 5 + jag(c) || ((c <= 3 || c >= 25) && r <= 22),
  };
  fill(front, fringe[style] ?? fringe.short, strand);
  if (style === 'braids' || style === 'ponytail') fill(front, (c, r) => c === 14 && r <= 4, (f, c, r) => adj(strand(f, c, r), -0.25));

  const sideTo: Record<string, (d: number, r: number) => boolean> = {
    short: (d, r) => r <= 10 || (d >= 3 && d <= 5 && r <= 16) || (d >= 17 && r <= 17 + jag(d)),
    swept: (d, r) => r <= 10 || (d >= 3 && d <= 5 && r <= 15) || (d >= 17 && r <= 17 + jag(d)),
    braids: (d, r) => r <= 10 || (d >= 17 && r <= 16),
    ponytail: (d, r) => r <= 8 || (d >= 18 && r <= 12),
    long: (_d, r) => r <= 26 + jag(_d),
  };
  for (const s of sides) {
    const test = sideTo[style] ?? sideTo.short;
    fill(
      s,
      (c, r) => test(s.dir === '+x' ? c : s.cols - 1 - c, r),
      strand,
    );
  }
  const backTo: Record<string, (c: number, r: number) => boolean> = {
    short: (c, r) => r <= 18 + jag(c),
    swept: (c, r) => r <= 18 + jag(c),
    braids: (c, r) => r <= 17 + jag(c),
    ponytail: (_c, r) => r <= 13,
    long: () => true,
  };
  fill(back, backTo[style] ?? backTo.short, strand);
  if (style === 'ponytail') {
    p.on(back);
    p.rect(12, 12, 16, 14, pal.accent, 0.04);
  }
}

// ---------------------------------------------------------------------------
// Body

/** Each body part's palette: the torso's from the chest and class item, the arms' and legs' from theirs. */
interface PartPals {
  torso: Pal;
  arms: Pal;
  legs: Pal;
}

function paintBody(p: Painter, kit: Kit, look: HeroLook, pals: PartPals): void {
  let pal = pals.torso;
  let { shirt, pants, boots, accent, skin } = pal;
  const belt = kit === 'mage' ? accent : adj(pal.leather, -0.1);
  const torsoBase = kit === 'warrior' ? pal.steel : shirt;
  const grain = kit === 'warrior' ? 0.02 : 0.035;

  // ---- torso
  for (const dir of [...SIDES, '+y', '-y'] as FaceDir[]) {
    const f = face('torso', dir);
    p.on(f).base(dir === '-y' ? pants : torsoBase, grain);
    if (kit === 'warrior' && dir !== '-y') {
      // chainmail rings
      for (let r = 0; r < f.rows; r++) for (let c = 0; c < f.cols; c++) if ((c + (r % 2)) % 2 === 0) p.px(c, r, p.lit(adj(pal.steel, (r % 2 ? -0.18 : 0.14)), c, r, 0.02));
    }
  }
  const front = face('torso', '+z');
  const backF = face('torso', '-z');
  const tRows = front.rows;
  const beltRow = Math.round(tRows * 0.7);

  // collar / neckline
  p.on(front);
  if (kit === 'mage') {
    for (const f of SIDES.map((d) => face('torso', d))) p.on(f).rect(0, 0, f.cols - 1, 2, accent, 0.03);
    p.on(front);
  } else {
    for (let r = 0; r <= 3; r++) for (let c = 14 - (3 - r); c <= 14 + (3 - r); c++) p.px(c, r, adj(skin, -0.08 - r * 0.02));
    for (let r = 0; r <= 4; r++) {
      p.px(14 - (4 - r), r, adj(kit === 'warrior' ? shirt : shirt, -0.25));
      p.px(14 + (4 - r), r, adj(kit === 'warrior' ? shirt : shirt, -0.25));
    }
  }

  switch (kit) {
    case 'warrior':
      for (const f of [front, backF]) {
        p.on(f);
        // tabard with trim
        p.rect(7, 3, 21, f.rows - 1, shirt, 0.03);
        for (let r = 3; r < f.rows; r++) {
          p.px(7, r, adj(accent, -0.1));
          p.px(21, r, adj(accent, -0.1));
        }
        p.rect(7, f.rows - 1, 21, f.rows - 1, adj(accent, -0.15));
        if (f === front) {
          // emblem: a diamond with a cross
          for (let r = 7; r <= 15; r++) {
            const w = 4 - Math.abs(r - 11);
            for (let c = 14 - w; c <= 14 + w; c++) p.px(c, r, Math.abs(c - 14) === w || Math.abs(r - 11) === 4 ? adj(accent, -0.2) : accent);
          }
          p.rect(14, 8, 14, 14, adj(shirt, -0.1), 0.01);
          p.rect(12, 11, 16, 11, adj(shirt, -0.1), 0.01);
        }
      }
      break;
    case 'ranger':
      p.on(front);
      // laces, center seam, diagonal quiver strap with buckle
      for (let r = 3; r <= 7; r++) p.px(r % 2 ? 13 : 15, r, adj(pal.leather, -0.2));
      for (let r = 8; r < beltRow; r += 2) p.px(14, r, adj(shirt, -0.2));
      p.line(2, 0, 24, beltRow - 1, pal.leather, 2);
      p.rect(12, 9, 14, 11, accent, 0.03);
      p.on(backF);
      p.line(26, 0, 4, beltRow - 1, pal.leather, 2);
      for (const f of [face('torso', '+x'), face('torso', '-x')]) {
        p.on(f);
        for (let r = 2; r < beltRow; r += 2) p.px(Math.floor(f.cols / 2), r, adj(shirt, -0.18));
      }
      break;
    case 'mage':
      for (const f of [front, backF]) {
        p.on(f);
        p.rect(13, 3, 15, f.rows - 1, accent, 0.03);
        for (let r = 5; r < f.rows; r += 4) p.px(14, r, adj(accent, 0.45));
      }
      break;
    case 'rogue':
      for (const f of [front, backF]) {
        p.on(f);
        p.line(1, 1, 24, beltRow - 1, pal.leather, 2);
        p.line(26, 1, 3, beltRow - 1, pal.leather, 2);
        if (f === front) p.rect(13, 10, 15, 12, accent, 0.03);
      }
      break;
    case 'villager':
      p.on(front);
      for (let r = 6; r < beltRow; r += 4) p.px(14, r, accent);
      break;
  }

  // belt around the waist, buckle in front; below it the hips
  for (const dir of SIDES) {
    const f = face('torso', dir);
    p.on(f);
    if (kit !== 'mage' && kit !== 'warrior') p.rect(0, beltRow + 2, f.cols - 1, f.rows - 1, kit === 'villager' || kit === 'ranger' ? adj(shirt, -0.12) : pants, 0.03);
    p.rect(0, beltRow, f.cols - 1, beltRow + 1, belt, 0.03);
  }
  p.on(front);
  p.rect(12, beltRow - 1, 16, beltRow + 2, kit === 'mage' ? adj(accent, -0.25) : accent, 0.02);
  p.rect(13, beltRow, 15, beltRow + 1, adj(kit === 'mage' ? accent : pal.leather, -0.3), 0.01);
  if (kit === 'rogue' || kit === 'ranger') {
    p.rect(4, beltRow + 2, 8, beltRow + 5, adj(pal.leather, 0.12), 0.04);
    p.rect(20, beltRow + 2, 24, beltRow + 5, adj(pal.leather, 0.12), 0.04);
    p.px(6, beltRow + 3, accent);
    p.px(22, beltRow + 3, accent);
  }

  // ---- arms
  pal = pals.arms;
  ({ shirt, pants, boots, accent, skin } = pal);
  for (const part of ['armL', 'armR'] as RigPartId[]) {
    for (const dir of [...SIDES, '+y', '-y'] as FaceDir[]) {
      const f = face(part, dir);
      p.on(f);
      const rows = f.rows;
      const handTop = Math.round(rows * 0.78);
      const sleeveEnd = kit === 'mage' ? Math.round(rows * 0.74) : kit === 'warrior' ? Math.round(rows * 0.6) : Math.round(rows * 0.62);
      if (dir === '+y') {
        p.base(kit === 'warrior' ? pal.steel : shirt, grain);
        continue;
      }
      const hand = kit === 'warrior' ? pal.steel : kit === 'rogue' ? adj(pal.leather, -0.35) : skin;
      if (dir === '-y') {
        p.base(hand, 0.02);
        continue;
      }
      p.base(kit === 'warrior' ? pal.steel : shirt, grain);
      if (kit === 'warrior') for (let r = 0; r < sleeveEnd; r++) for (let c = 0; c < f.cols; c++) if ((c + (r % 2)) % 2 === 0) p.px(c, r, p.lit(adj(pal.steel, r % 2 ? -0.18 : 0.14), c, r, 0.02));
      // cuffs, bracers / wraps, hands
      switch (kit) {
        case 'warrior':
          p.rect(0, sleeveEnd, f.cols - 1, rows - 1, adj(pal.steel, 0.12), 0.03);
          p.rect(0, sleeveEnd, f.cols - 1, sleeveEnd + 1, accent, 0.03);
          for (let c = 1; c < f.cols; c += 3) p.px(c, handTop + 1, adj(pal.steel, -0.25));
          break;
        case 'ranger':
          p.rect(0, sleeveEnd, f.cols - 1, handTop - 1, pal.leather, 0.04);
          for (let r = sleeveEnd + 1; r < handTop - 1; r += 2) p.px(Math.floor(f.cols / 2), r, adj(pal.leather, 0.25));
          p.rect(0, handTop, f.cols - 1, rows - 1, skin, 0.015);
          break;
        case 'mage':
          p.rect(0, sleeveEnd - 2, f.cols - 1, sleeveEnd, accent, 0.03);
          p.rect(0, handTop, f.cols - 1, rows - 1, skin, 0.015);
          break;
        case 'rogue':
          for (let r = sleeveEnd; r < handTop; r++) p.rect(0, r, f.cols - 1, r, r % 2 ? pants : adj(pants, -0.2), 0.03);
          p.rect(0, handTop, f.cols - 1, rows - 1, hand, 0.03);
          break;
        default:
          p.rect(0, sleeveEnd, f.cols - 1, sleeveEnd + 1, adj(shirt, -0.2), 0.03);
          p.rect(0, handTop, f.cols - 1, rows - 1, skin, 0.015);
      }
      // a thumb on the inner side
      if (kit !== 'warrior' && (dir === (part === 'armR' ? '-x' : '+x'))) p.rect(Math.floor(f.cols / 2) - 1, handTop + 2, Math.floor(f.cols / 2) + 1, handTop + 4, adj(hand, -0.12), 0.01);
    }
  }

  // ---- legs
  pal = pals.legs;
  ({ shirt, pants, boots, accent, skin } = pal);
  for (const part of ['legL', 'legR'] as RigPartId[]) {
    for (const dir of [...SIDES, '+y', '-y'] as FaceDir[]) {
      const f = face(part, dir);
      p.on(f);
      if (dir === '-y') {
        p.base(adj(boots, -0.35), 0.03);
        continue;
      }
      p.base(pants, 0.035);
      if (dir === '+y') continue;
      const rows = f.rows;
      const bootTop = Math.round(rows * (kit === 'warrior' ? 0.6 : 0.66));
      const knee = Math.round(rows * 0.4);
      if (kit === 'ranger' && dir === '+z') p.rect(3, knee - 2, f.cols - 4, knee + 1, adj(pants, -0.15), 0.04);
      if (kit === 'rogue') for (let r = bootTop - 7; r < bootTop; r += 2) p.rect(0, r, f.cols - 1, r, adj(pal.leather, -0.1), 0.03);
      p.rect(0, bootTop, f.cols - 1, rows - 1, boots, 0.035);
      p.rect(0, rows - 2, f.cols - 1, rows - 1, adj(boots, -0.35), 0.02);
      if (kit === 'warrior') {
        p.rect(0, bootTop, f.cols - 1, bootTop + 1, adj(pal.steel, 0.1), 0.02);
        if (dir === '+z') p.rect(3, knee - 1, f.cols - 4, knee + 2, adj(pal.steel, 0.15), 0.03);
      } else if (kit === 'ranger') p.rect(0, bootTop, f.cols - 1, bootTop + 1, adj(boots, 0.2), 0.03);
      if (dir === '+z' && kit !== 'warrior') for (let r = bootTop + 2; r < rows - 3; r += 2) p.rect(5, r, f.cols - 6, r, adj(boots, -0.2), 0.01);
    }
  }
  void look;
}

/**
 * The armor's own marks from Rare up, over the clothes: plate
 * bands and trim on the chest, gauntlet and bracer lines, greaves and boot
 * bands, each in its slot's set; Legendary and Super pieces add gem studs.
 */
function paintArmor(p: Painter, kit: Kit, pals: PartPals, R: ArmorRegions): void {
  const C = R.chest;
  if (C.tier >= 2) {
    const metal = rgb(C.metal);
    const trim = rgb(C.trim);
    const gem = rgb(C.gem);
    for (const dir of SIDES) {
      const f = face('torso', dir);
      p.on(f);
      const beltRow = Math.round(f.rows * 0.7);
      const front = dir === '+z' || dir === '-z';
      switch (kit) {
        case 'warrior':
          // plate bands across the mail beside the tabard, a trim edge round the tabard
          for (let r = 4; r < beltRow; r += 5) for (let c = 0; c < f.cols; c++) if (!front || c < 7 || c > 21) p.px(c, r, adj(metal, 0.22));
          if (front)
            for (let r = 3; r < f.rows; r++) {
              p.px(6, r, trim);
              p.px(22, r, trim);
            }
          break;
        case 'ranger':
          // leather side panels, stitched
          if (!front) p.rect(0, 2, f.cols - 1, beltRow - 1, rgb(C.leather), 0.04);
          for (let r = 3; r < beltRow; r += 3) p.px(front ? 1 : Math.floor(f.cols / 2), r, trim);
          break;
        case 'mage':
          // a diamond pattern down the robe's panel, runes beside it from Legendary
          if (front)
            for (let r = 5; r < f.rows - 2; r += 4) {
              p.px(14, r, gem);
              p.px(13, r + 1, trim);
              p.px(15, r + 1, trim);
              p.px(14, r + 2, gem);
              if (C.tier >= 3) {
                p.px(8, r + 1, gem);
                p.px(20, r + 1, gem);
              }
            }
          break;
        case 'rogue':
          // studs along the straps
          if (front) for (let i = 2; i < beltRow - 1; i += 3) p.px(2 + Math.round((i * 22) / (beltRow - 1)), i, trim);
          break;
      }
      if (C.tier >= 3 && dir === '+z') {
        p.rect(13, 1, 15, 2, gem, 0.01);
        p.px(14, 0, adj(gem, 0.3));
      }
    }
  }
  const A = R.arms;
  if (A.tier >= 2)
    for (const part of ['armL', 'armR'] as RigPartId[])
      for (const dir of SIDES) {
        const f = face(part, dir);
        p.on(f);
        const rows = f.rows;
        const handTop = Math.round(rows * 0.78);
        const trim = rgb(A.trim);
        // a band at the elbow and the cuff's top, studs from Legendary
        p.rect(0, Math.round(rows * 0.42), f.cols - 1, Math.round(rows * 0.42), trim, 0.02);
        p.rect(0, handTop - 1, f.cols - 1, handTop - 1, adj(trim, -0.1), 0.02);
        if (kit === 'warrior') for (let r = Math.round(rows * 0.62); r < handTop; r += 3) p.rect(0, r, f.cols - 1, r, adj(pals.arms.steel, 0.25), 0.02);
        if (A.tier >= 3 && dir === '+z') p.px(Math.floor(f.cols / 2), Math.round(rows * 0.5), rgb(A.gem));
      }
  const L = R.legs;
  if (L.tier >= 2)
    for (const part of ['legL', 'legR'] as RigPartId[])
      for (const dir of SIDES) {
        const f = face(part, dir);
        p.on(f);
        const rows = f.rows;
        const bootTop = Math.round(rows * (kit === 'warrior' ? 0.6 : 0.66));
        const trim = rgb(L.trim);
        p.rect(0, bootTop - 1, f.cols - 1, bootTop - 1, trim, 0.02);
        // a stripe down the outer side
        if (dir === (part === 'legL' ? '-x' : '+x')) p.rect(Math.floor(f.cols / 2), 1, Math.floor(f.cols / 2), bootTop - 2, adj(trim, -0.1), 0.02);
        if (L.tier >= 3 && dir === '+z') p.px(Math.floor(f.cols / 2), Math.round(rows * 0.4), rgb(L.gem));
      }
}

/** A body part's palette: today's from Common and Uncommon (in their own steel and trim), the set's from Rare up. */
function partPal(base: Pal, kit: Kit, r: Region, boots: boolean): Pal {
  const out: Pal = { ...base, steel: rgb(r.metal), accent: rgb(r.trim) };
  if (r.tier !== 1) out.leather = rgb(kit === 'rogue' && r.tier <= 1 ? '#3a2e26' : r.leather);
  if (boots && r.tier >= 2) out.boots = rgb(kit === 'warrior' ? r.dark : r.leather);
  return out;
}

// ---------------------------------------------------------------------------
// Texture cache

interface Entry {
  tex: THREE.Texture;
  refs: number;
}
const CACHE = new Map<string, Entry>();

function lookKey(look: HeroLook, regions?: ArmorRegions): string {
  return [look.kit ?? 'villager', look.skin, look.hair, look.hairStyle ?? '', look.face ?? '', look.eyes ?? '', look.shirt, look.pants, look.boots, look.accent, look.mask ?? '', skinSize(), regions ? regionsKey(regions) : ''].join('|');
}

function kitOf(look: HeroLook): Kit {
  return look.kit ?? 'villager';
}

function paint(look: HeroLook, regions?: ArmorRegions): HTMLCanvasElement {
  const size = skinSize();
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);
  const kit = kitOf(look);
  const shirt = rgb(look.shirt);
  const pal: Pal = {
    skin: rgb(look.skin),
    hair: rgb(look.hair),
    eyes: rgb(look.eyes ?? '#2a4a8a'),
    shirt,
    pants: rgb(look.pants),
    boots: rgb(look.boots),
    accent: rgb(look.accent),
    mask: look.mask ? rgb(look.mask) : null,
    steel: rgb('#aab0bc'),
    leather: kit === 'rogue' ? rgb('#3a2e26') : rgb('#6a4a2a'),
    dark: rgb('#1a1a22'),
  };
  const p = new Painter(ctx);
  // without armor (townsfolk, elves) every part keeps today's palette
  const pals: PartPals = regions
    ? {
        torso: { ...partPal(pal, kit, regions.chest, false), accent: rgb((regions.cls.tier >= 2 ? regions.cls : regions.chest).trim) },
        arms: partPal(pal, kit, regions.arms, false),
        legs: partPal(pal, kit, regions.legs, true),
      }
    : { torso: pal, arms: pal, legs: pal };
  paintBody(p, kit, look, pals);
  if (regions) paintArmor(p, kit, pals, regions);
  paintHead(p, look, pal);
  return c;
}

/** The skin texture for a look (shared between heroes that look alike). Pair with releaseHeroSkin. */
export function acquireHeroSkin(look: HeroLook, regions?: ArmorRegions): THREE.Texture {
  const key = lookKey(look, regions);
  let e = CACHE.get(key);
  if (!e) {
    const tex = new THREE.CanvasTexture(paint(look, regions));
    tex.colorSpace = THREE.SRGBColorSpace;
    // the rig's coordinates follow glTF (origin top left)
    tex.flipY = false;
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.anisotropy = 4;
    e = { tex, refs: 0 };
    CACHE.set(key, e);
  }
  e.refs++;
  return e.tex;
}

/** A model that used this skin is gone; the texture is freed once nothing uses it. */
export function releaseHeroSkin(tex: THREE.Texture): void {
  for (const [key, e] of CACHE) {
    if (e.tex !== tex) continue;
    if (--e.refs <= 0) {
      e.tex.dispose();
      CACHE.delete(key);
    }
    return;
  }
}
