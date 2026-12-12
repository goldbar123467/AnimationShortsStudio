import * as THREE from 'three';
import { audio, type Bed, type MusicSpec, type Sfx } from '../fx/Audio';
import { Effects } from '../fx/Effects';
import { Particles } from '../fx/Particles';
import { GradePass } from '../fx/Grade';
import { NEUTRAL_GRADE, type ColorFilter, type Grade } from '../fx/gradeMath';
import { buildCast } from '../cast/cast';
import { CharModel, EMOTE_TIME, isEmote, type MoveFxSink } from '../cast/Model';
import { MOVES } from '../cast/moves';
import { MercModel } from '../cast/MercModel';
import { THEME, DUCK, MOVE_SOUNDS, STEP_CAP, STEP_MIN_SPEED, STEP_SFX, heardAt, stride } from './sound';
import { ASPECTS, filmLines, type FilmDef, type FilmParts, type ShownLine } from './define';
import type { CutSet } from './set';
import { drawOverlay, type OverlayState } from './overlay';
import { WALK, camAt, faceAt, lineTime, placeAt, setAt, shotAt, typedAt, warpSpeed, type ActorDef, type FxCue } from './script';

export interface FilmOpts {
  /** The sets' detail (shadows, snow, particles). */
  quality: 'low' | 'high';
  /** Play its sounds, voice blips and music (off when recorded frame by frame). */
  sound: boolean;
}

interface Live {
  def: ActorDef;
  /** What stands in the scene: the model's root, or a prop in its holder. */
  root: THREE.Object3D;
  model: CharModel | null;
  merc: MercModel | null;
  x: number;
  z: number;
  facing: number;
  clip: number;
  ghost: number;
  fallT: number;
  fallDir: number;
  /** Meters walked since its last step. */
  stride: number;
}

/** A film's music if it names none: slow, low and minor; it quickens as the intensity track rises. */
const SCORE: MusicSpec = { root: 45, scale: [0, 2, 3, 5, 7, 8, 10], tempo: 72 };

/**
 * A film playing: its script on its sets (only the shot's set drawn), its cast built from their specs, the jointed
 * rig and props as actors, the typed lines with each speaker's voice blip and beats, fades, slow motion, the closing
 * card, its sound, and its look (a color grade and grain). The Studio steps it in real time or frame by frame; the
 * recorder steps it one frame at a time. It only runs forward: to go back, make a new one and step it there.
 */
export class Film {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 600);
  /** Story time, s. */
  t = 0;
  done = false;
  onEnd: (() => void) | null = null;
  readonly aspect: number;
  readonly letterbox: boolean;
  private readonly parts: FilmParts;
  private readonly sets: Record<string, CutSet>;
  private set = '';
  private readonly actors = new Map<string, Live>();
  private readonly particles = new Particles(1600);
  private readonly effects = new Effects();
  private readonly lines: Map<string, ShownLine>;
  private fxI = 0;
  private sfxI = 0;
  private lineI = 0;
  private scoreI = 0;
  private airI = 0;
  private air = 1;
  private beds: { bed: Bed; vol: number }[] = [];
  private steps: number[] = [];
  private pending: { at: number; sfx: Sfx; vol: number; a: Live }[] = [];
  private readonly ear = new THREE.Vector3();
  private shown: { id: string; at: number; dur: number; typed: number; comms: boolean; plain: string; who: string } | null = null;
  private shake = 0;
  private frost = 0;
  private arrows: { mesh: THREE.Mesh; from: THREE.Vector3; to: THREE.Vector3; t: number; dur: number }[] = [];
  private readonly focus = new THREE.Vector3();
  private grader: GradePass | null = null;
  /** People's weapon moves: a trail through the swing and the move's own strike-frame look. */
  private readonly moveSink: MoveFxSink = {
    moveStart: (m, _id, def) => {
      if (!def.trail || !m.root.parent || !m.root.visible) return;
      for (const k of def.hand === 'both' ? (['R', 'L'] as const) : ([def.hand ?? 'R'] as const)) {
        const hand = k === 'L' ? m.handL : m.handR;
        const reach = k === 'L' ? m.reachL : m.reachR;
        if (hand && reach > 0.25) this.effects.moveTrail(m, hand, reach, m.trailColor, def.trail[0], def.trail[1]);
      }
    },
    moveStrike: (m, _id, def) => {
      const fx = def.fx;
      if (!fx || !m.root.parent || !m.root.visible) return;
      const f = m.root.rotation.y;
      const x = m.root.position.x + Math.sin(f) * (fx.at ?? 0);
      const z = m.root.position.z + Math.cos(f) * (fx.at ?? 0);
      const col = fx.color ?? m.trailColor;
      if (fx.kind === 'flash') this.effects.flashDisc(x, z, fx.r, col, 0.3);
      else if (fx.kind === 'ring') this.effects.shockwave(x, z, fx.r, col, 0.35);
      else if (fx.kind === 'burst') this.particles.burst(x, 1, z, 14, [col, '#ffffff'], { glow: true, speed: 2 + fx.r * 2, up: 2 });
      else if (fx.kind === 'bolt') this.effects.lightning(x, z, col);
      else this.particles.burst(x, 0.2, z, 12, ['#b8a888', '#8a7a6a'], { speed: 1.5 + fx.r * 2, up: 2, size: 0.2 });
    },
  };

  constructor(
    readonly def: FilmDef,
    readonly opts: FilmOpts,
    parts?: FilmParts,
  ) {
    const S = def.script;
    this.parts = parts ?? def.build(opts.quality);
    this.aspect = ASPECTS[def.aspect ?? '16:9'];
    this.letterbox = def.letterbox ?? (def.aspect ?? '16:9') === '16:9';
    this.camera.aspect = this.aspect;
    this.camera.updateProjectionMatrix();
    this.sets = this.parts.sets;
    if (!Object.keys(this.sets).length) throw new Error(`film ${def.id}: build() made no sets`);
    for (const st of Object.values(this.sets)) this.scene.add(st.group);
    this.scene.add(this.particles.group, this.effects.group);
    this.air = (S.air ?? []).find((c) => c.at <= 0)?.vol ?? 1;
    this.showSet(setAt(S, 0) ?? Object.keys(this.sets)[0]);
    this.lines = filmLines(def);
    CharModel.fx = this.moveSink;
    for (const d of S.actors) this.castActor(d);
    if (opts.sound && this.parts.score !== null) {
      audio.startMusic(this.parts.score ?? SCORE);
      audio.intensity = 0;
    }
    this.step(0);
  }

  /** Draw only this set, with its fog and sky. */
  private showSet(id: string): void {
    if (id === this.set || !this.sets[id]) return;
    this.set = id;
    for (const [k, st] of Object.entries(this.sets)) st.group.visible = k === id;
    const st = this.sets[id];
    // its air: the last set's beds fade as this one's come in
    if (this.opts.sound) {
      this.stopAir(0.6);
      this.beds = (st.air ?? []).map((b) => ({ bed: audio.bed(b.kind, b.vol * this.air, 0.6), vol: b.vol }));
    }
    const f = st.fog;
    this.scene.fog = !f ? null : 'density' in f ? new THREE.FogExp2(f.color, f.density) : new THREE.Fog(f.color, f.near, f.far);
    this.scene.background = new THREE.Color(st.background);
  }

  /** The set in play. */
  get stage(): CutSet {
    return this.sets[this.set];
  }

  /** The id of the set in play. */
  get setId(): string {
    return this.set;
  }

  // ---- actors

  private castActor(d: ActorDef): void {
    let model: CharModel | null = null;
    let merc: MercModel | null = null;
    let root: THREE.Object3D;
    const entry = d.prop ? null : this.def.cast[d.cast ?? d.id];
    if (!d.prop && !entry) throw new Error(`film ${this.def.id}: actor ${d.id} has no cast entry`);
    if (entry && 'rig' in entry) {
      merc = new MercModel();
      merc.attach(this.scene);
      merc.onFx = (f) => this.clipFx(f.fx.kind, f.at, f.fx.r ?? 1, f.facing);
      model = merc.model;
      root = model.root;
    } else if (entry) {
      model = buildCast(entry, this.opts.quality === 'low');
      model.bake();
      root = model.root;
    } else {
      const make = this.parts.props?.[d.prop!];
      if (!make) throw new Error(`film ${this.def.id}: no prop '${d.prop}' in build().props`);
      // in a holder the player shows and hides by set: a prop's own glow or opening works on what is inside, so it
      // can never show the prop on a set it is not on
      const inner = make();
      root = new THREE.Group();
      root.add(inner);
      root.userData = inner.userData;
      // a prop's own sounds: as its glow lights past half and as it dies back
      const snd = inner.userData.sounds as { on?: Sfx; off?: Sfx } | undefined;
      const glow = inner.userData.glow as ((v: number) => void) | undefined;
      if (snd && glow) {
        let was = 0;
        const holder = root;
        inner.userData.glow = (v: number) => {
          if (snd.on && v > 0.5 && was <= 0.5) this.soundAt(snd.on, holder.position, 0.7);
          if (snd.off && v <= 0.5 && was > 0.5) this.soundAt(snd.off, holder.position, 0.7);
          was = v;
          glow(v);
        };
      }
    }
    if (d.scale) root.scale.multiplyScalar(d.scale);
    if (d.holo && model) {
      model.setTint(new THREE.Color(d.holo));
      model.setOpacity(0.55);
    }
    this.scene.add(root);
    const p = placeAt(d.path, 0);
    this.actors.set(d.id, { def: d, root, model, merc, x: p.x, z: p.z, facing: typeof d.path[0].face === 'number' ? d.path[0].face : 0, clip: 0, ghost: 0, fallT: -1, fallDir: 0, stride: 0.4 });
  }

  /** An actor's object by id (a film's `animate`, the Studio). */
  prop(id: string): THREE.Object3D | null {
    return this.actors.get(id)?.root ?? null;
  }

  /** An actor's model by id, for the Studio's inspector (null for a prop). */
  modelOf(id: string): CharModel | null {
    return this.actors.get(id)?.model ?? null;
  }

  private tickActor(a: Live, dt: number): void {
    const d = a.def;
    const t = this.t;
    const visible = (d.from === undefined || t >= d.from) && (d.until === undefined || t < d.until) && (!d.set || d.set === this.set);
    a.root.visible = visible;
    const p = placeAt(d.path, t);
    const dx = p.x - a.x;
    const dz = p.z - a.z;
    const moved = Math.hypot(dx, dz);
    const speed = dt > 0 ? moved / dt : 0;
    a.x = p.x;
    a.z = p.z;
    // a walker steps every stride, on its ground; a prop that rolls, its roll
    if (this.opts.sound && visible && speed > STEP_MIN_SPEED) {
      a.stride += moved;
      const roll = (a.root.userData.sounds as { roll?: Sfx } | undefined)?.roll;
      if (a.stride >= stride(speed) && (a.model || roll)) {
        a.stride = 0;
        this.footstep(a, roll);
      }
    } else if (speed <= STEP_MIN_SPEED) a.stride = 0.4;
    const f = faceAt(d.path, t);
    let want = a.facing;
    if (typeof f === 'number') want = f;
    else if (typeof f === 'string' && f !== WALK) {
      const o = this.actors.get(f);
      if (o) want = Math.atan2(o.x - a.x, o.z - a.z);
    } else if (moved > 0.002) want = Math.atan2(dx, dz);
    let turn = want - a.facing;
    while (turn > Math.PI) turn -= Math.PI * 2;
    while (turn < -Math.PI) turn += Math.PI * 2;
    // turns swiftly, a dash's at once
    const rate = speed > 12 ? 1 : Math.min(1, dt * 9);
    a.facing += turn * rate;
    const cues = d.clips;
    while (a.clip < cues.length && cues[a.clip].t <= t) {
      const c = cues[a.clip++];
      if (a.merc) a.merc.play(c.clip, c.dur ? { dur: c.dur } : {});
      else a.model?.play(c.clip as Parameters<CharModel['play']>[0], c.dur ?? (isEmote(c.clip) ? EMOTE_TIME[c.clip] : (MOVES[c.clip]?.dur ?? 0.45)));
      if (this.opts.sound && a.merc) this.clipSound(c.clip);
      // its sounds at their shares of its length
      const sounds = MOVE_SOUNDS[c.clip];
      if (this.opts.sound && sounds) {
        const dur = c.dur ?? MOVES[c.clip]?.dur ?? 1;
        for (const m of sounds) this.pending.push({ at: t + m.at * dur, sfx: m.sfx, vol: m.vol ?? 0.6, a });
      }
    }
    const g = d.ghosts ?? [];
    while (a.ghost < g.length && g[a.ghost] <= t) {
      a.ghost++;
      a.merc?.ghost(this.scene);
    }
    const r = a.root;
    const ground = (d.set && this.sets[d.set]) || this.stage;
    r.position.set(a.x, p.y + ground.heightAt(a.x, a.z), a.z);
    r.rotation.y = a.facing;
    // struck down: falls away from what struck it, sinks and fades
    if (d.fall && t >= d.fall.t) {
      if (a.fallT < 0) {
        a.fallT = 0;
        const o = this.actors.get(d.fall.from);
        a.fallDir = o ? Math.atan2(a.x - o.x, a.z - o.z) : a.facing + Math.PI;
        this.particles.burst(a.x, 1, a.z, 18, ['#8ff4ff', '#e0f8ff', '#4a5a6a'], { glow: true, speed: 4, up: 3 });
      }
      a.fallT += dt;
      const k = Math.min(1, a.fallT / 0.35);
      r.rotation.set(0, a.fallDir + Math.PI, 0);
      r.rotateX(-1.45 * (1 - (1 - k) * (1 - k)));
      r.position.y -= Math.max(0, a.fallT - 1.2) * 0.35;
      a.model?.setOpacity(Math.max(0, 1 - Math.max(0, a.fallT - 1.4) / 1.2));
      if (a.fallT > 2.6) r.visible = false;
      return;
    }
    if (a.merc) a.merc.update(dt, { speed: a.merc.mixer.action ? 0 : Math.min(speed, 9), accel: 0, turn: dt > 0 ? (turn * rate) / dt : 0, look: null });
    else a.model?.update(dt, Math.min(speed, 7));
    // a projection flickers: a steady shimmer and a drop every second or so, the same every time it plays
    if (d.holo && a.model) a.model.setOpacity(0.5 + 0.08 * Math.sin(t * 23) + (Math.sin(t * 2.7) > 0.93 ? -0.25 : 0));
  }

  // ---- sound

  /** A sound from a point in the scene, as loud as the camera is near it. */
  private soundAt(sfx: Sfx, at: THREE.Vector3, vol: number): void {
    if (!this.opts.sound) return;
    const v = vol * heardAt(this.camera.position.distanceTo(at));
    if (v > 0.02) audio.play(sfx, v);
  }

  /** A step of a walker the camera sees, on its ground; no more than `STEP_CAP` a second. */
  private footstep(a: Live, roll?: Sfx): void {
    const p = this.ear.set(a.x, 0.5, a.z);
    const heard = heardAt(this.camera.position.distanceTo(p));
    if (heard < 0.03) return;
    p.project(this.camera);
    if (p.z > 1 || Math.abs(p.x) > 1.15 || Math.abs(p.y) > 1.3) return;
    this.steps = this.steps.filter((at) => this.t - at < 1);
    if (this.steps.length >= STEP_CAP) return;
    this.steps.push(this.t);
    const ground = this.stage.groundAt?.(a.x, a.z) ?? 'grass';
    audio.play(roll ?? STEP_SFX[ground], (roll ? 0.5 : 0.7) * heard);
  }

  /** The beds of the set in play fade out over `fade` s. */
  private stopAir(fade: number): void {
    for (const b of this.beds) b.bed.stop(fade);
    this.beds = [];
  }

  // ---- looks

  /** The jointed rig's clips' own sounds. */
  private clipSound(clip: string): void {
    if (clip.startsWith('c_slash')) audio.play(clip === 'c_slash4' ? 'swingHeavy' : 'swing', 0.5);
    else if (clip === 'c_dash' || clip === 'blink_out') audio.play('blink', 0.6);
    else if (clip === 'c_flip') audio.play('dodge', 0.5);
    else if (clip === 'q_draw' || clip === 'look_up') audio.play('freeze', 0.6);
    else if (clip === 'q_whirl') audio.play('swingHeavy', 0.6);
    else if (clip === 'q_stow') audio.play('break', 0.5);
    else if (clip === 'extend') audio.play('swing', 0.4);
  }

  /** A clip's strike-frame look (the rig's `onFx`). */
  private clipFx(kind: string, at: THREE.Vector3, r: number, facing: number): void {
    this.fxAt({ at: this.t, kind: kind as FxCue['kind'], r, facing }, at);
  }

  private fxAt(c: FxCue, at: THREE.Vector3): void {
    const ice = c.color ? [c.color, '#ffffff', c.color] : ['#8ff4ff', '#e0f8ff', '#4fb4ea'];
    const r = c.r ?? 1;
    const P = this.particles;
    switch (c.kind) {
      case 'slash':
        this.effects.slash(at.x, Math.max(0.9, at.y), at.z, c.facing ?? 0, Math.max(1.2, r * 0.8), 1.7, c.color ?? '#8ff4ff', 0.18);
        P.burst(at.x, Math.max(0.9, at.y), at.z, 8, ice, { glow: true, speed: 3, up: 1, size: 0.07 });
        break;
      case 'cross':
        this.effects.slash(at.x, 1.0, at.z, (c.facing ?? 0) - 0.5, r * 0.8, 1.4, c.color ?? '#8ff4ff', 0.2);
        this.effects.slash(at.x, 1.3, at.z, (c.facing ?? 0) + 0.5, r * 0.8, 1.4, c.color ?? '#c8f8ff', 0.2);
        P.burst(at.x, 1.1, at.z, 14, ice, { glow: true, speed: 4, up: 2 });
        break;
      case 'ring':
        this.effects.shockwave(at.x, at.z, r, c.color ?? '#8ff4ff', 0.35);
        P.ring(at.x, 0.6, at.z, r * 0.8, 20, c.color ?? '#8ff4ff', true, 3);
        break;
      case 'frost':
        this.effects.shockwave(at.x, at.z, r, c.color ?? '#8ad8ff', 0.4);
        P.burst(at.x, 1, at.z, 18, ice, { glow: true, speed: 5, up: 2 });
        this.frost = Math.max(this.frost, 1.4);
        break;
      case 'shatter':
        this.effects.shockwave(at.x, at.z, r, c.color ?? '#bfefff', 0.5);
        P.burst(at.x, 0.5, at.z, 46, ice, { glow: true, speed: 8, up: 6 });
        P.burst(at.x, 0.3, at.z, 30, ['#ffffff', '#dfe9f4'], { speed: 6, up: 5 });
        this.frost = Math.max(this.frost, 2.6);
        this.shake = Math.max(this.shake, 0.4);
        break;
      case 'snowblast':
        P.burst(at.x, 0.3, at.z, 40, ['#ffffff', '#e6eef8', '#c8d6ea'], { speed: 5, up: 4 });
        break;
      case 'burst':
        P.burst(at.x, Math.max(0.8, at.y), at.z, 12, ice, { glow: true, speed: 2.4, up: 1.5, size: 0.05 });
        break;
      case 'blink':
        P.burst(at.x, 1, at.z, 24, ice, { glow: true, speed: 5, up: 2 });
        this.frost = Math.max(this.frost, 0.8);
        break;
      case 'sparks':
        // a smith's sparks (a colored cue) are small and quick; the rig's frost sparks keep their size
        P.burst(at.x, Math.max(1, at.y), at.z, 16, c.color ? [c.color, '#ffe0a0'] : ['#ffe680', '#ffffff', '#8ff4ff'], c.color ? { glow: true, speed: 2.2, up: 1.8, size: 0.018 } : { glow: true, speed: 6, up: 3 });
        break;
      case 'flash':
        this.frost = Math.max(this.frost, 3);
        break;
      case 'dust':
        // kicked up at the feet: low, the ground's color, quick
        this.effects.poof(at.x, 0.1 + Math.max(0, at.y), at.z, r, c.color ?? '#d9cfbf', 0.55);
        break;
      case 'jolt':
        // a hit: the camera knocked, settling (r is how hard)
        this.shake = Math.max(this.shake, c.r ?? 0.5);
        break;
      case 'poof':
        // round smoke at body height, a few small sparkles through it
        this.effects.poof(at.x, Math.max(0.6, at.y), at.z, r, c.color ?? '#f4f4f8');
        P.burst(at.x, Math.max(0.9, at.y + 0.3), at.z, 10, [c.color ?? '#ffffff', '#ffffff'], { glow: true, speed: 2.6, up: 2, size: 0.025 });
        break;
      case 'arrow':
        break;
    }
  }

  private runFx(c: FxCue): void {
    const a = c.actor ? this.actors.get(c.actor) : undefined;
    const at = new THREE.Vector3(c.x ?? a?.x ?? 0, c.y ?? 0.1, c.z ?? a?.z ?? 0);
    if (a && c.hand && a.merc) a.merc.rig.worldOf(c.hand === 'L' ? 'clawL' : 'clawR', at);
    if (c.kind === 'arrow' && a && c.to) {
      const to = this.actors.get(c.to);
      if (!to) return;
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.7), new THREE.MeshBasicMaterial({ color: c.color ?? '#d8e8ff' }));
      this.scene.add(mesh);
      this.arrows.push({ mesh, from: new THREE.Vector3(a.x, 1.3, a.z), to: new THREE.Vector3(to.x, 1.3, to.z), t: 0, dur: c.dur ?? 0.45 });
      return;
    }
    this.fxAt({ ...c, facing: c.facing ?? a?.facing }, at);
  }

  // ---- the line on screen

  private showLine(c: { id: string; at: number; dur?: number; comms?: boolean; who?: string }): void {
    const l = this.lines.get(c.id);
    if (!l) return;
    this.shown = { id: c.id, at: c.at, dur: c.dur ?? lineTime(l.text), typed: 0, comms: !!c.comms, plain: l.text.split('|').join(''), who: c.who ?? l.who };
    if (c.comms && this.opts.sound) audio.play('click', 0.5);
  }

  private tickLine(): void {
    const s = this.shown;
    if (!s) return;
    const l = this.lines.get(s.id)!;
    const n = Math.min(s.plain.length, typedAt(l.text, this.t - s.at));
    if (n > s.typed) {
      // a voice blip every other letter at the speaker's pitch; over the radio a little lower
      const v = l.voice * (s.comms ? 0.85 : 1);
      if (this.opts.sound && v > 0 && Math.floor(n / 2) > Math.floor(s.typed / 2) && /[a-z]/i.test(s.plain[n - 1] ?? '')) audio.blip(v * (1 + (n % 5) * 0.05), 0.09);
      s.typed = n;
    }
    if (this.t >= s.at + s.dur) this.shown = null;
  }

  // ---- the clock

  /** Advance by `real` seconds of real time (the warps stretch it). */
  step(real: number): void {
    if (this.done) return;
    const S = this.def.script;
    const dt = real * warpSpeed(S, this.t);
    this.t += dt;
    const set = setAt(S, this.t);
    if (set) this.showSet(set);
    for (const a of this.actors.values()) this.tickActor(a, dt);
    this.parts.animate?.(this.t, dt, (id) => this.prop(id));
    while (this.fxI < S.fx.length && S.fx[this.fxI].at <= this.t) this.runFx(S.fx[this.fxI++]);
    while (this.sfxI < S.sfx.length && S.sfx[this.sfxI].at <= this.t) {
      const c = S.sfx[this.sfxI++];
      if (this.opts.sound) audio.play(c.name, c.vol ?? 0.7);
    }
    // the moves' sounds now due, from where their actor stands
    if (this.pending.length && this.pending.some((m) => m.at <= this.t)) {
      for (const m of this.pending) if (m.at <= this.t && m.a.root.visible) this.soundAt(m.sfx, this.ear.set(m.a.x, 1.2, m.a.z), m.vol);
      this.pending = this.pending.filter((m) => m.at > this.t);
    }
    const score = S.score ?? [];
    while (this.scoreI < score.length && score[this.scoreI].at <= this.t) {
      const c = score[this.scoreI++];
      if (!this.opts.sound) continue;
      if (c.silence) audio.stopMusic();
      if (c.spec) audio.setMusic(c.spec);
      if (c.sting) audio.sting(c.sting, c.vol ?? 1);
      if (c.motif) audio.motif(c.motif === true ? THEME : c.motif, c.vol ?? 1);
    }
    const air = S.air ?? [];
    while (this.airI < air.length && air[this.airI].at <= this.t) {
      this.air = air[this.airI++].vol;
      for (const b of this.beds) b.bed.level(b.vol * this.air, 1.5);
    }
    while (this.lineI < S.lines.length && S.lines[this.lineI].at <= this.t) this.showLine(S.lines[this.lineI++]);
    this.tickLine();
    // a line ducks the music and the air
    if (this.opts.sound) audio.duck(this.shown ? 1 : 0, DUCK);
    for (const ar of this.arrows) {
      ar.t += dt;
      const k = Math.min(1, ar.t / ar.dur);
      ar.mesh.position.lerpVectors(ar.from, ar.to, k);
      ar.mesh.lookAt(ar.to);
      if (k >= 1) this.scene.remove(ar.mesh);
    }
    this.arrows = this.arrows.filter((a) => a.t < a.dur);
    this.particles.update(dt);
    this.effects.update(dt);
    // the set's flare light flashes with frost and fades
    this.frost = Math.max(0, this.frost - dt * 2.2);
    const merc = [...this.actors.values()].find((a) => a.merc);
    const flare = this.stage.flare;
    if (flare) {
      if (merc) flare.position.set(merc.x, 2, merc.z);
      flare.intensity = this.frost * 6;
    }
    if (this.opts.sound) audio.intensity = this.musicAt(this.t);
    // the camera
    const shot = shotAt(S, this.t);
    const c = camAt(shot, this.t);
    this.shake = Math.max(0, this.shake - dt * 1.6);
    const k = (shot.shake ?? 0) * 0.05 + this.shake * 0.12;
    const n = (f: number, o: number) => Math.sin(this.t * f + o) * Math.sin(this.t * f * 0.71 + o * 2.3);
    this.camera.position.set(c.p[0] + n(13, 1) * k, c.p[1] + n(11, 2) * k, c.p[2] + n(12, 3) * k);
    this.camera.lookAt(c.l[0], c.l[1], c.l[2]);
    if (Math.abs(this.camera.fov - c.fov) > 0.01) {
      this.camera.fov = c.fov;
      this.camera.updateProjectionMatrix();
    }
    this.focus.set(c.l[0], 0, c.l[2]);
    this.stage.update(dt, this.t, this.focus);
    if (this.t >= S.dur) this.finish();
  }

  /**
   * Step on to `t` without a sound (a seek fast-forwards every frame between), then take the sound up from there:
   * the set's air and the music's level. A film only runs forward; the Studio makes a new one to go back.
   */
  seekTo(t: number, fps = 30): void {
    const was = this.opts.sound;
    this.opts.sound = false;
    while (this.t < t - 1e-6 && !this.done) this.step(Math.min(1 / fps, t - this.t));
    this.opts.sound = was;
    if (!was || this.done) return;
    this.stopAir(0.2);
    this.beds = (this.stage.air ?? []).map((b) => ({ bed: audio.bed(b.kind, b.vol * this.air, 0.4), vol: b.vol }));
    audio.intensity = this.musicAt(this.t);
  }

  private musicAt(t: number): number {
    let v = 0;
    for (const k of this.def.script.music) if (k.at <= t) v = k.v;
    return v;
  }

  // ---- the overlay

  /** What the overlay shows now: the bars' share, the title's opacity, the line typed so far, the card, the fade. */
  overlayState(): OverlayState {
    const S = this.def.script;
    const t = this.t;
    const bars = this.letterbox ? Math.min(1, t / 0.8, Math.max(0, (S.dur - t) / 0.8)) : 0;
    const title = S.title ? { text: S.title.text, a: t < S.title.at ? 0 : Math.min(1, (t - S.title.at) / 0.8, Math.max(0, (S.title.at + S.title.dur - t) / 0.8)) } : null;
    let black = 0;
    for (const f of S.fades) {
      if (t < f.at) continue;
      const k = Math.min(1, (t - f.at) / f.dur);
      black = f.to === 1 ? k : 1 - k;
    }
    const sh = this.shown;
    const l = sh ? this.lines.get(sh.id) : undefined;
    const line = sh && l ? { who: sh.who, gold: l.gold, text: sh.plain.slice(0, sh.typed), comms: sh.comms, full: sh.plain } : null;
    const end = S.end && t >= S.end.at ? { text: S.end.text, a: Math.min(1, (t - S.end.at) / 0.8) } : null;
    return { bars, title, line, end, black, captions: this.def.look?.captions ?? 'box' };
  }

  /** Draw the overlay over a frame already on `ctx` (w × h), as the screen shows it. */
  drawOverlay(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const own = this.parts.overlay;
    if (!own) return drawOverlay(ctx, w, h, this.overlayState());
    own(ctx, w, h, this.t);
    const black = this.overlayState().black;
    if (black > 0) {
      ctx.fillStyle = `rgba(0,0,0,${black})`;
      ctx.fillRect(0, 0, w, h);
    }
  }

  // ---- the end

  private finish(): void {
    if (this.done) return;
    this.done = true;
    if (this.opts.sound) {
      audio.stopMusic();
      audio.intensity = 0;
      audio.duck(0);
      this.stopAir(1);
    }
    this.onEnd?.();
  }

  /** The camera's shape for a frame of `w` × `h` (the film's own aspect unless the Studio shows it otherwise). */
  resize(w: number, h: number): void {
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
  }

  /** The grade in play: the film's look, over the set's own grade where it asks. */
  private gradeNow(): { g: Grade; f: ColorFilter } | null {
    const want = this.def.look?.grade;
    if (!want || want === 'none') return null;
    if (want === 'set') return this.stage.grade ? { g: this.stage.grade, f: 'biome' } : null;
    if (typeof want === 'string') return { g: this.stage.grade ?? NEUTRAL_GRADE, f: want };
    return { g: want, f: 'biome' };
  }

  render(renderer: THREE.WebGLRenderer): void {
    const gr = this.gradeNow();
    const grain = this.def.look?.grain ?? 0;
    if (!gr && !grain) {
      renderer.render(this.scene, this.camera);
      return;
    }
    this.grader ??= new GradePass();
    this.grader.render(renderer, gr?.g ?? NEUTRAL_GRADE, gr?.f ?? 'off', () => renderer.render(this.scene, this.camera), grain, this.t);
  }

  /** Free it; `keepSets` leaves the sets standing for the next Film made on the same parts (the Studio's seeks). */
  dispose(keepSets = false): void {
    this.stopAir(0.3);
    if (CharModel.fx === this.moveSink) CharModel.fx = null;
    for (const a of this.actors.values()) {
      if (a.merc) a.merc.detach();
      else a.model?.dispose();
      a.root.parent?.remove(a.root);
    }
    for (const ar of this.arrows) this.scene.remove(ar.mesh);
    if (!keepSets) for (const st of Object.values(this.sets)) st.dispose();
    else for (const st of Object.values(this.sets)) this.scene.remove(st.group);
    this.particles.group.parent?.remove(this.particles.group);
    this.effects.group.parent?.remove(this.effects.group);
    this.grader?.dispose();
  }

  /** The actors as they stand, for the director's view. */
  actorPlaces(): { id: string; x: number; y: number; z: number; visible: boolean }[] {
    return [...this.actors.values()].map((a) => ({ id: a.def.id, x: a.x, y: a.root.position.y, z: a.z, visible: a.root.visible }));
  }
}
