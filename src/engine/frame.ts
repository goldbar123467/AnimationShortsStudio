/**
 * Camera helpers for writing shots: frame by where faces sit on screen, not by where the lens points. `aim` turns a
 * screen position into a look point; `ots` and `single` build the usual two-person setups on the right side of the
 * line; `onFace`, `lowUp` and `walk` are the close-up, the low hero shot and an actor's walk. Every helper takes the
 * film's aspect (`framing('9:16')` binds it), since where a face lands across the frame depends on its width.
 */
import { WALK, placeAt, type CamKey, type PathKey, type Shot, type V3 } from './script';
import { ASPECTS, type Aspect } from './define';

export type XZ = { x: number; z: number };

/** A face's height for framing (the middle of a person's head); seated about 1.12. */
export const FACE = 1.62;

export const cam = (t: number, p: V3, l: V3, fov = 40): CamKey => ({ t, p, l, fov });
export const faceTo = (a: XZ, b: XZ) => Math.atan2(b.x - a.x, b.z - a.z);
const norm = (a: XZ, b: XZ) => {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const L = Math.hypot(dx, dz) || 1;
  return { x: dx / L, z: dz / L };
};

/** A shot on one set (each film's sets by id). */
export const shotOn = (set: string) => (at: number, name: string, keys: CamKey[], shake?: number): Shot => ({ at, name, set, cam: keys, ...(shake ? { shake } : {}) });

/** A point `dist` from `p` toward `q` (on the ground plan), turned `side` radians round `p`, at height `y`. */
export function toward(p: XZ, q: XZ, dist: number, y: number, side = 0): V3 {
  const a = faceTo(p, q) + side;
  return [p.x + Math.sin(a) * dist, y, p.z + Math.cos(a) * dist];
}

/** Keys walking an actor from `a` to `b` between two times, facing the way it goes. */
export function walk(t0: number, t1: number, a: XZ, b: XZ): PathKey[] {
  return [
    { t: t0, x: a.x, z: a.z, face: WALK },
    { t: t1, x: b.x, z: b.z, e: 'linear' },
  ];
}

export interface Framing {
  aspect: number;
  /**
   * A lens for this frame that covers about what `fov` covers in a wide frame: unchanged for 16:9 and wider; wider
   * for a tall frame, halfway (geometrically) between keeping its height and keeping its width, so a close-up in a
   * Short still has room round the face.
   */
  lens(fov: number): number;
  /** The look point from `p` that puts `q` at (`sx`, `sy`) on screen, each −1 to 1 across the frame. */
  aim(p: V3, q: V3, sx: number, sy: number, fov: number): V3;
  /**
   * Over `hero`'s right shoulder onto `other`: `back` behind them and `side` to their right, the other's face right
   * of the middle in the upper third, so the hero's head and shoulder hold the left.
   */
  ots(hero: XZ, other: XZ, fov: number, o?: { back?: number; side?: number; y?: number; sx?: number; sy?: number; faceY?: number }): { p: V3; l: V3 };
  /**
   * A single on `subject`, who faces `toward`: from in front of them on `hero`'s side of the line, `dist` along it
   * and `side` across, the face off the middle with room to look into (the hero looks screen right, whoever they
   * talk to screen left).
   */
  single(subject: XZ, toward: XZ, hero: XZ, fov: number, o?: { dist?: number; side?: number; y?: number; sx?: number; sy?: number; faceY?: number }): { p: V3; l: V3 };
  /** A close shot of a face: the lens `dist` in front of `subject` toward `lookingAt`, turned `side` radians off it, the face at `sx`. */
  onFace(t: number, subject: XZ, faceY: number, lookingAt: XZ, dist: number, fov: number, side?: number, sx?: number, camY?: number): CamKey;
  /** A low shot up at something tall: `dist` off it toward `from`, a little over the ground, looking up its height. */
  lowUp(t: number, subject: XZ, ground: number, height: number, from: XZ, dist: number, fov: number, side?: number): CamKey;
}

/** The helpers for a frame of this shape. */
export function framing(aspect: Aspect | number = '16:9'): Framing {
  const ar = typeof aspect === 'number' ? aspect : ASPECTS[aspect];
  const aim = (p: V3, q: V3, sx: number, sy: number, fov: number): V3 => {
    const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
    const len = Math.hypot(d[0], d[1], d[2]);
    const t = Math.tan(((fov / 2) * Math.PI) / 180);
    const yaw = Math.atan2(d[0], d[2]) + Math.atan(sx * t * ar);
    const pitch = Math.atan2(d[1], Math.hypot(d[0], d[2])) - Math.atan(sy * t);
    return [p[0] + Math.sin(yaw) * Math.cos(pitch) * len, p[1] + Math.sin(pitch) * len, p[2] + Math.cos(yaw) * Math.cos(pitch) * len];
  };
  // a narrow frame has little room beside a face: hold faces nearer the middle
  const across = Math.min(1, ar / (16 / 9));
  const lens = (fov: number) => {
    if (ar >= 16 / 9) return fov;
    const k = Math.sqrt(16 / 9 / ar);
    return Math.round(((2 * Math.atan(Math.tan(((fov / 2) * Math.PI) / 180) * k) * 180) / Math.PI) * 10) / 10;
  };
  return {
    aspect: ar,
    lens,
    aim,
    ots(hero, other, fov, o = {}) {
      const f = norm(hero, other);
      const r = { x: -f.z, z: f.x };
      const back = o.back ?? 1.8;
      const side = (o.side ?? 1.4) * (0.6 + 0.4 * across);
      const p: V3 = [hero.x - f.x * back + r.x * side, o.y ?? 1.85, hero.z - f.z * back + r.z * side];
      return { p, l: aim(p, [other.x, o.faceY ?? FACE, other.z], o.sx ?? 0.24 * across, o.sy ?? 0.2, fov) };
    },
    single(subject, toward_, hero, fov, o = {}) {
      const f = norm(subject, toward_);
      const h = norm(hero, subject === hero ? toward_ : subject);
      const r = { x: -h.z, z: h.x };
      const dist = o.dist ?? 2.0;
      const side = (o.side ?? 1.3) * (0.6 + 0.4 * across);
      const p: V3 = [subject.x + f.x * dist + r.x * side, o.y ?? 1.78, subject.z + f.z * dist + r.z * side];
      return { p, l: aim(p, [subject.x, o.faceY ?? FACE, subject.z], o.sx ?? (subject === hero ? -0.22 : 0.22) * across, o.sy ?? 0.1, fov) };
    },
    onFace(t, subject, faceY, lookingAt, dist, fov, side = 0.35, sx = 0.1, camY = faceY - 0.05) {
      const p = toward(subject, lookingAt, dist, camY, side);
      return cam(t, p, aim(p, [subject.x, faceY, subject.z], sx * across, 0.1, fov), fov);
    },
    lowUp(t, subject, ground, height, from, dist, fov, side = 0) {
      return cam(t, toward(subject, from, dist, ground + 0.7, side), [subject.x, ground + height * 0.55, subject.z], fov);
    },
  };
}

/** A wide frame's helpers, for films that don't say. */
export const { aim, ots, single, onFace, lowUp } = framing('16:9');

/** A clip repeated from `from` to `to` every `every` s (someone at work behind a shot). */
export function loop(clip: string, from: number, to: number, every: number, dur?: number): { t: number; clip: string; dur?: number }[] {
  const out: { t: number; clip: string; dur?: number }[] = [];
  for (let t = from; t < to; t += every) out.push({ t, clip, ...(dur ? { dur } : {}) });
  return out;
}

/** An orbit round a point: `n` keys from angle `a0` to `a1` (radians) at radius `r` and height `y`, looking at it. */
export function orbit(t0: number, t1: number, c: { x: number; y: number; z: number }, r: number, y: number, a0: number, a1: number, fov = 40, n = 5): CamKey[] {
  return Array.from({ length: n }, (_, i) => {
    const k = i / (n - 1);
    const a = a0 + (a1 - a0) * k;
    return cam(t0 + (t1 - t0) * k, [c.x + Math.sin(a) * r, y, c.z + Math.cos(a) * r], [c.x, c.y, c.z], fov);
  });
}

/** A push in: from `dist0` to `dist1` off a point along a bearing, the lens narrowing from `fov0` to `fov1`. */
export function dolly(t0: number, t1: number, c: { x: number; y: number; z: number }, bearing: number, y: number, dist0: number, dist1: number, fov0 = 40, fov1 = fov0): CamKey[] {
  const at = (d: number): V3 => [c.x + Math.sin(bearing) * d, y, c.z + Math.cos(bearing) * d];
  return [cam(t0, at(dist0), [c.x, c.y, c.z], fov0), cam(t1, at(dist1), [c.x, c.y, c.z], fov1)];
}

/**
 * A camera that follows an actor along its path from `t0` to `t1`: `back` behind it (along the way it moves) and
 * `side` to its right, at `height`, looking at it `ahead` along its way at `lookY`. Returns keys every `every` s,
 * which the shot glides through. Negative `back` leads it from in front.
 */
export function follow(t0: number, t1: number, path: PathKey[], o: { back?: number; side?: number; height?: number; lookY?: number; ahead?: number; fov?: number; every?: number } = {}): CamKey[] {
  const back = o.back ?? 4;
  const side = o.side ?? 1.2;
  const height = o.height ?? 1.9;
  const every = o.every ?? 0.5;
  const out: CamKey[] = [];
  const n = Math.max(1, Math.round((t1 - t0) / every));
  let dir = { x: 0, z: 1 };
  for (let i = 0; i <= n; i++) {
    const t = t0 + ((t1 - t0) * i) / n;
    const p = placeAt(path, t);
    const q = placeAt(path, Math.min(t1, t + 0.25));
    const d = Math.hypot(q.x - p.x, q.z - p.z);
    // the way it moves, held when it stops
    if (d > 0.01) dir = { x: (q.x - p.x) / d, z: (q.z - p.z) / d };
    const r = { x: -dir.z, z: dir.x };
    const ahead = o.ahead ?? 1;
    out.push(cam(t, [p.x - dir.x * back + r.x * side, p.y + height, p.z - dir.z * back + r.z * side], [p.x + dir.x * ahead, p.y + (o.lookY ?? 1.3), p.z + dir.z * ahead], o.fov ?? 40));
  }
  return out;
}

/** A crane: rising (or falling) from `y0` to `y1` while it moves from `p0` to `p1`, looking at `at`. */
export function crane(t0: number, t1: number, p0: XZ, p1: XZ, y0: number, y1: number, at: V3, fov0 = 40, fov1 = fov0): CamKey[] {
  return [cam(t0, [p0.x, y0, p0.z], at, fov0), cam(t1, [p1.x, y1, p1.z], at, fov1)];
}
