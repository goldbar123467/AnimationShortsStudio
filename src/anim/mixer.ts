/**
 * The rig's mixer: what a jointed model's pose is each
 * frame, in layers.
 *
 * 1. **Base:** idle, walk and run, weighted by speed. Walk and run share one
 *    gait phase that advances by the distance moved over the stride, so the
 *    feet keep pace with the ground at any speed.
 * 2. **Action:** one clip at a time over the base, on the whole body or the
 *    upper body only (`mask`), so the legs keep running under a slash.
 * 3. **Crossfade:** starting or ending an action snapshots the pose shown and
 *    fades from it to the new layering, so no change pops.
 * 4. **Procedural:** a lean into acceleration, a bank into turns, the head and
 *    chest turned toward a look target, breathing, and springs on the scarf
 *    links driven by the body's motion.
 *
 * Pure (no THREE): `Rig.apply` puts the pose on the joints.
 */
import { CHANNEL_COUNT, JOINTS, UPPER_MASK, blendPose, compile, jointBase, newPose, restPose, sampleClip, scalarAt, type ClipDef, type Compiled, type Pose } from './clip';

const TAU = Math.PI * 2;
/** The joints' rotation channels come first in a pose. */
const ROT_CHANNELS = JOINTS.length * 3;

export interface Locomotion {
  idle: ClipDef;
  walk: ClipDef;
  run: ClipDef;
  /** Tiles a full gait cycle covers walking and running. */
  walkStride: number;
  runStride: number;
  /** The speeds (tiles a second) a walk is full by, and a run full by. */
  walkAt: number;
  runAt: number;
}

export interface MixerInput {
  /** Ground speed, tiles a second. */
  speed: number;
  /** Change of speed, tiles a second squared (lean). */
  accel: number;
  /** Turn rate of the facing, radians a second (bank, the scarf). */
  turn: number;
  /** A target's bearing relative to the facing, radians, or null. */
  look: number | null;
}

interface Playing {
  id: string;
  c: Compiled;
  t: number;
  dur: number;
  mask: Uint8Array | null;
  /** Seconds to fade out at the end (a held or looping clip stays until stopped). */
  out: number;
}

const smoothstep = (a: number, b: number, x: number) => {
  const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};

/** A damped spring on one angle. */
class Spring {
  v = 0;
  x = 0;
  constructor(
    private readonly k: number,
    private readonly c: number,
  ) {}
  step(dt: number, target: number, push = 0): number {
    const a = this.k * (target - this.x) - this.c * this.v + push;
    this.v += a * dt;
    this.x += this.v * dt;
    return this.x;
  }
}

export class Mixer {
  readonly pose: Pose = restPose();
  private readonly loco: { idle: Compiled; walk: Compiled; run: Compiled };
  private readonly a = newPose();
  private readonly b = newPose();
  private readonly base = newPose();
  private readonly layered = newPose();
  private readonly from = newPose();
  private fromW = 0;
  private fromRate = 0;
  private gait = 0;
  private idleT = 0;
  private time = 0;
  private act: Playing | null = null;
  private lookYaw = 0;
  private lean = 0;
  private bank = 0;
  private readonly scarf = [new Spring(90, 9), new Spring(70, 7), new Spring(55, 5.5)];
  private readonly scarfZ = [new Spring(90, 9), new Spring(70, 7), new Spring(55, 5.5)];
  private lastChestX = 0;
  private lastHipsY = 0;
  /** Seconds since the playing action started, and its id (for the Studio and tests). */
  get action(): { id: string; t: number; dur: number } | null {
    return this.act ? { id: this.act.id, t: this.act.t, dur: this.act.dur } : null;
  }

  constructor(readonly clips: Readonly<Record<string, ClipDef>>, private readonly l: Locomotion) {
    this.loco = { idle: compile(l.idle), walk: compile(l.walk), run: compile(l.run) };
  }

  /**
   * Play clip `id` (its own length, or `dur` s), crossfading over `fade` s.
   * An unknown id is ignored.
   */
  play(id: string, o: { dur?: number; fade?: number; out?: number } = {}): void {
    const def = this.clips[id];
    if (!def) return;
    this.snapshot(o.fade ?? 0.08);
    this.act = { id, c: compile(def), t: 0, dur: o.dur ?? def.dur, mask: def.mask === 'upper' ? UPPER_MASK : null, out: o.out ?? 0.14 };
  }

  /** End the action, fading back to the base over `fade` s. */
  stop(fade = 0.15): void {
    if (!this.act) return;
    this.snapshot(fade);
    this.act = null;
  }

  private snapshot(fade: number): void {
    this.from.set(this.pose);
    this.fromW = fade > 0 ? 1 : 0;
    this.fromRate = fade > 0 ? 1 / fade : 0;
  }

  /** Jump the playing action to `t` seconds (the Studio's scrubber). */
  seek(t: number): void {
    if (this.act) this.act.t = t;
  }

  update(dt: number, inp: MixerInput): Pose {
    this.time += dt;
    const P = this.pose;
    // 1. the base: idle, walk and run by speed, the gait cycled by distance
    const l = this.l;
    const wWalk = smoothstep(0.15, l.walkAt, inp.speed);
    const wRun = smoothstep(l.walkAt, l.runAt, inp.speed);
    const stride = l.walkStride + (l.runStride - l.walkStride) * wRun;
    this.gait = (this.gait + (inp.speed * dt) / stride) % 1;
    this.idleT += dt;
    restPose(this.base);
    sampleClip(this.loco.idle, this.idleT / l.idle.dur, this.base, this.base);
    if (wWalk > 0) {
      sampleClip(this.loco.walk, this.gait, restPose(this.a), this.a);
      sampleClip(this.loco.run, this.gait, restPose(this.b), this.b);
      blendPose(this.a, this.b, wRun, null, this.a);
      blendPose(this.base, this.a, wWalk, null, this.base);
    }
    // 2. the action over it
    this.layered.set(this.base);
    const act = this.act;
    if (act) {
      act.t += dt;
      const def = act.c.def;
      const u = act.t / act.dur;
      if (u >= 1 && !def.loop && !def.hold) {
        // ended: fade from where it stopped back to the base
        sampleClip(act.c, 1, this.base, this.a);
        blendPose(this.base, this.a, 1, act.mask, this.layered);
        this.from.set(this.layered);
        this.fromW = 1;
        this.fromRate = 1 / act.out;
        this.act = null;
      } else {
        sampleClip(act.c, u, this.base, this.a);
        blendPose(this.base, this.a, 1, act.mask, this.layered);
      }
    }
    // 3. the crossfade from the last pose shown
    if (this.fromW > 0) {
      // a spin or flip ends a whole turn round: fade from the nearest equal angle, not back through the turn
      for (let i = 0; i < ROT_CHANNELS; i++) {
        const d = this.from[i] - this.layered[i];
        if (Math.abs(d) > Math.PI) this.from[i] -= Math.round(d / TAU) * TAU;
      }
      this.fromW = Math.max(0, this.fromW - dt * this.fromRate);
      const w = this.fromW * this.fromW * (3 - 2 * this.fromW);
      blendPose(this.layered, this.from, w, null, P);
    } else P.set(this.layered);
    // 4. procedural
    const fullBody = !!this.act && !this.act.mask;
    const free = fullBody ? 0.3 : 1;
    this.lean += (Math.max(-1, Math.min(1, inp.accel * 0.05)) - this.lean) * Math.min(1, dt * 6);
    this.bank += (Math.max(-0.35, Math.min(0.35, -inp.turn * 0.05 * Math.min(1, inp.speed / 4))) - this.bank) * Math.min(1, dt * 8);
    P[jointBase('spine')] += this.lean * 0.25 * free;
    P[jointBase('hips') + 2] += this.bank * free;
    P[jointBase('chest') + 2] -= this.bank * 0.4 * free;
    const want = inp.look === null ? 0 : Math.max(-1.1, Math.min(1.1, inp.look));
    this.lookYaw += (want - this.lookYaw) * Math.min(1, dt * 10);
    const ly = this.lookYaw * (fullBody ? 0.25 : 1);
    P[jointBase('chest') + 1] += ly * 0.35;
    P[jointBase('neck') + 1] += ly * 0.3;
    P[jointBase('head') + 1] += ly * 0.35;
    const br = Math.sin(this.time * 2.1);
    P[jointBase('chest')] += br * 0.025;
    P[jointBase('shL') + 2] -= br * 0.02;
    P[jointBase('shR') + 2] += br * 0.02;
    // the scarf: it hangs, streams back with speed, flares in a spin, lags the chest
    const chestX = P[jointBase('chest')] + P[jointBase('spine')] + P[jointBase('hips')];
    const hipsY = P[jointBase('hips') + 1];
    const dChest = dt > 0 ? (chestX - this.lastChestX) / dt : 0;
    const spin = dt > 0 ? (hipsY - this.lastHipsY) / dt + inp.turn : 0;
    this.lastChestX = chestX;
    this.lastHipsY = hipsY;
    const stream = Math.min(1.25, inp.speed * 0.12);
    const flare = Math.min(1.2, Math.abs(spin) * 0.08);
    for (let i = 0; i < 3; i++) {
      const sx = this.scarf[i].step(Math.min(dt, 1 / 30), 0.15 + stream + flare * 0.6 - chestX * 0.6, -dChest * 6);
      const sz = this.scarfZ[i].step(Math.min(dt, 1 / 30), -Math.sign(spin) * flare * 0.5 - this.bank, 0);
      P[jointBase(`scarf${i + 1}` as 'scarf1')] += sx * (i === 0 ? 1 : 0.45);
      P[jointBase(`scarf${i + 1}` as 'scarf1') + 2] += sz * (i === 0 ? 1 : 0.4);
    }
    // the blades never shrink below a stub, nor the prop past full
    P[scalarAt('claws')] = Math.max(0.12, Math.min(1, P[scalarAt('claws')]));
    P[scalarAt('propS')] = Math.max(0, Math.min(1, P[scalarAt('propS')]));
    return P;
  }

  /** The base's gait phase (0–1), for footstep sounds and dust. */
  get phase(): number {
    return this.gait;
  }
}

export { CHANNEL_COUNT };
