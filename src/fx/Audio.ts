/** Tiny WebAudio synthesizer for sound effects and generative music. */

/** Every sound `play` knows, by name (the type below is read from it, so a test can walk them all). */
export const SFX_NAMES = [
  'swing',
  'swingHeavy',
  'hit',
  'crit',
  'arrow',
  'magic',
  'explosion',
  'hurt',
  'die',
  'emerald',
  'item',
  'unique',
  'levelup',
  'potion',
  'dodge',
  'blink',
  'lightning',
  'fire',
  'freeze',
  'click',
  'gate',
  'chest',
  'roar',
  'spawn',
  'heal',
  'denied',
  'summon',
  'break',
  'fuse',
  'shout',
  'victory',
  'defeat',
  'key',
  'whistle',
  // a laser bolt fired
  'laser',
  // the film kit: steps on four grounds, a heel and a toe
  'stepGrass',
  'stepStone',
  'stepWood',
  'stepGravel',
  // body and cloth
  'cloth',
  'whoosh',
  'kneel',
  // materials
  'clank',
  'knock',
  'creak',
  'coins',
  'scratch',
  'paper',
  // weapons
  'draw',
  'twang',
  'thunk',
  // the score's hits
  'chime',
  'boom',
  'swell',
] as const;
export type Sfx = (typeof SFX_NAMES)[number];

/** The ambience beds, a place's air. */
export const BED_KINDS = ['wind', 'forest', 'night', 'fire', 'water', 'town', 'cave'] as const;
export type BedKind = (typeof BED_KINDS)[number];

/** A bed playing: its level (eased over `ramp` s) and its end (faded out over `fade` s). */
export interface Bed {
  readonly kind: BedKind;
  level(vol: number, ramp?: number): void;
  stop(fade?: number): void;
}

/** Sounds alive at once. Past `VOICE_SOFT` a quiet one (under `VOICE_QUIET`) is dropped; past `VOICE_HARD`, any. */
export const VOICE_SOFT = 40;
export const VOICE_HARD = 64;
export const VOICE_QUIET = 0.12;
/** The beds' bus under the effects, so a place's air sits under the music and the steps. */
export const AIR_LEVEL = 0.5;

export interface MusicSpec {
  root: number;
  scale: number[];
  tempo: number;
  /** The synth style: a pulsing bass, a sawtooth arpeggio, the beat from the start. */
  style?: 'synth';
}

/** The synth style's arpeggio: chord degrees up and back down, one a step (eighths; sixteenths in a fight). */
const SYNTH_ARP = [0, 2, 4, 7, 4, 2];

const mtof = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

export class AudioSys {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private sfxGain!: GainNode;
  private musicGain!: GainNode;
  /** The beds' bus, under the effects' volume. */
  private airGain!: GainNode;
  /** The music's share under a line; the beds' is `airGain` itself. */
  private musicDuck!: GainNode;
  /** The last stage before the speakers: what a recording taps. */
  private limit!: DynamicsCompressorNode;
  private ducked = 0;
  /** A spec waiting for the next bar. */
  private nextSpec: MusicSpec | null = null;
  private readonly beds = new Set<BedState>();
  private bedTimer: number | null = null;
  /** Sounds alive now. */
  alive = 0;
  private noiseBuf!: AudioBuffer;
  private last = new Map<string, number>();
  private musicTimer: number | null = null;
  private music: MusicSpec | null = null;
  private nextNote = 0;
  private step = 0;
  intensity = 0;
  private vol = { master: 0.8, music: 0.5, sfx: 0.8 };

  ensure(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    this.ctx = ctx;
    this.master = ctx.createGain();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 4;
    // a limiter after it, so a boom over a full mix never clips
    const limit = ctx.createDynamicsCompressor();
    limit.threshold.value = -3;
    limit.knee.value = 0;
    limit.ratio.value = 20;
    limit.attack.value = 0.003;
    limit.release.value = 0.12;
    this.master.connect(comp).connect(limit).connect(ctx.destination);
    this.limit = limit;
    this.sfxGain = ctx.createGain();
    this.musicGain = ctx.createGain();
    this.musicDuck = ctx.createGain();
    this.sfxGain.connect(this.master);
    this.musicGain.connect(this.musicDuck).connect(this.master);
    this.airGain = ctx.createGain();
    this.airGain.gain.value = AIR_LEVEL;
    this.airGain.connect(this.sfxGain);
    this.applyVolumes();
    if (this.music) this.startMusic(this.music);
    const len = ctx.sampleRate;
    this.noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  }

  /** The volumes in use (the Studio's sound pass plays at the defaults and puts these back). */
  volumes(): { master: number; music: number; sfx: number } {
    return { ...this.vol };
  }

  setVolumes(master: number, music: number, sfx: number): void {
    this.vol = { master, music, sfx };
    this.applyVolumes();
  }

  private applyVolumes(): void {
    if (!this.ctx) return;
    this.master.gain.value = this.vol.master;
    this.musicGain.gain.value = this.vol.music * 0.35;
    this.sfxGain.gain.value = this.vol.sfx * 0.6;
  }

  /** Room for one more sound of this level; counted until it ends. */
  private voice(vol: number, node: AudioScheduledSourceNode): boolean {
    if (this.alive >= VOICE_HARD || (this.alive >= VOICE_SOFT && vol < VOICE_QUIET)) return false;
    this.alive++;
    node.onended = () => this.alive--;
    return true;
  }

  private tone(freq: number, dur: number, type: OscillatorType, vol: number, opts: { slide?: number; attack?: number; delay?: number; dest?: AudioNode } = {}): void {
    const ctx = this.ctx!;
    const t0 = ctx.currentTime + (opts.delay ?? 0);
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    if (opts.slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, opts.slide), t0 + dur);
    const a = opts.attack ?? 0.005;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    if (!this.voice(vol, o)) return;
    o.connect(g).connect(opts.dest ?? this.sfxGain);
    o.start(t0);
    o.stop(t0 + dur + 0.05);
  }

  private noise(dur: number, vol: number, freq: number, opts: { type?: BiquadFilterType; slide?: number; delay?: number; q?: number; attack?: number; dest?: AudioNode } = {}): void {
    const ctx = this.ctx!;
    const t0 = ctx.currentTime + (opts.delay ?? 0);
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.playbackRate.value = 0.8 + Math.random() * 0.4;
    const f = ctx.createBiquadFilter();
    f.type = opts.type ?? 'lowpass';
    f.frequency.setValueAtTime(freq, t0);
    if (opts.slide) f.frequency.exponentialRampToValueAtTime(Math.max(20, opts.slide), t0 + dur);
    f.Q.value = opts.q ?? 1;
    const g = ctx.createGain();
    // a rustle or a swell fades in; a hit starts at full
    if (opts.attack) {
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(vol, t0 + Math.min(opts.attack, dur * 0.95));
    } else g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    if (!this.voice(vol, src)) return;
    src.connect(f).connect(g).connect(opts.dest ?? this.sfxGain);
    src.start(t0, Math.random() * 0.5);
    src.stop(t0 + dur + 0.05);
  }

  /** Everything that plays, as a stream to record (the recorder's sound track). */
  capture(): MediaStream | null {
    this.ensure();
    if (!this.ctx) return null;
    const dest = this.ctx.createMediaStreamDestination();
    // after the compressor and the limiter, as the speakers hear it (the master itself peaked over full scale)
    this.limit.connect(dest);
    return dest.stream;
  }

  /** Whether the audio clock runs (a page may start it only after a gesture). */
  get running(): boolean {
    return this.ctx?.state === 'running';
  }

  /** A voice blip as a line types out: a short soft square note and its octave. */
  blip(freq: number, vol = 0.1): void {
    if (!this.ctx || this.ctx.state !== 'running') return;
    this.tone(freq, 0.055, 'square', vol * 0.55);
    this.tone(freq * 2, 0.04, 'triangle', vol * 0.3);
  }

  play(name: Sfx, vol = 1): void {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const now = performance.now();
    const minGap = name === 'hit' || name === 'die' || name === 'emerald' ? 35 : 25;
    if (now - (this.last.get(name) ?? 0) < minGap) return;
    this.last.set(name, now);
    const r = 0.92 + Math.random() * 0.16;
    switch (name) {
      case 'swing':
        this.noise(0.12, 0.25 * vol, 2400 * r, { type: 'bandpass', slide: 700, q: 1.2 });
        break;
      case 'swingHeavy':
        this.noise(0.22, 0.35 * vol, 1400 * r, { type: 'bandpass', slide: 300, q: 1 });
        break;
      case 'hit':
        this.tone(160 * r, 0.12, 'square', 0.18 * vol, { slide: 60 });
        this.noise(0.08, 0.3 * vol, 3000, { type: 'lowpass', slide: 400 });
        break;
      case 'crit':
        this.tone(320 * r, 0.16, 'square', 0.16 * vol, { slide: 90 });
        this.noise(0.12, 0.35 * vol, 6000, { type: 'highpass' });
        this.tone(1200, 0.12, 'triangle', 0.12 * vol, { slide: 1800, delay: 0.02 });
        break;
      case 'arrow':
        this.noise(0.1, 0.22 * vol, 5000 * r, { type: 'bandpass', slide: 1500, q: 2 });
        this.tone(900 * r, 0.06, 'triangle', 0.08 * vol, { slide: 400 });
        break;
      case 'laser':
        // a short falling zap
        this.tone(1700 * r, 0.09, 'square', 0.085 * vol, { slide: 420 });
        this.tone(2600 * r, 0.05, 'sawtooth', 0.04 * vol, { slide: 900 });
        break;
      case 'magic':
        this.tone(660 * r, 0.18, 'sine', 0.12 * vol, { slide: 1320 });
        this.tone(990 * r, 0.14, 'triangle', 0.06 * vol, { slide: 1980, delay: 0.03 });
        break;
      case 'explosion':
        this.noise(0.7, 0.7 * vol, 900, { type: 'lowpass', slide: 60 });
        this.tone(90, 0.5, 'sine', 0.5 * vol, { slide: 30 });
        break;
      case 'hurt':
        this.tone(220, 0.18, 'sawtooth', 0.15 * vol, { slide: 110 });
        this.noise(0.1, 0.25 * vol, 1200);
        break;
      case 'die':
        this.tone(300 * r, 0.25, 'square', 0.1 * vol, { slide: 70 });
        this.noise(0.18, 0.2 * vol, 1600, { slide: 200 });
        break;
      case 'emerald':
        this.tone(1568 * r, 0.08, 'square', 0.06 * vol);
        this.tone(2093 * r, 0.12, 'square', 0.06 * vol, { delay: 0.05 });
        break;
      case 'item':
        [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.18, 'triangle', 0.12 * vol, { delay: i * 0.06 }));
        break;
      case 'unique':
        [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => this.tone(f, 0.3, 'triangle', 0.13 * vol, { delay: i * 0.07 }));
        this.tone(262, 0.8, 'sine', 0.15 * vol, { attack: 0.05 });
        break;
      case 'levelup':
        [392, 523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.35, 'square', 0.08 * vol, { delay: i * 0.08 }));
        [523, 659, 784].forEach((f) => this.tone(f, 0.9, 'triangle', 0.08 * vol, { delay: 0.42, attack: 0.02 }));
        break;
      case 'potion':
        for (let i = 0; i < 4; i++) this.tone(400 + i * 120, 0.08, 'sine', 0.12 * vol, { slide: 700 + i * 100, delay: i * 0.07 });
        break;
      case 'heal':
        this.tone(660, 0.3, 'sine', 0.1 * vol, { slide: 990, attack: 0.03 });
        break;
      case 'dodge':
        this.noise(0.18, 0.2 * vol, 900, { type: 'bandpass', slide: 2400, q: 0.8 });
        break;
      case 'blink':
        this.tone(1400, 0.18, 'sine', 0.12 * vol, { slide: 300 });
        this.tone(300, 0.18, 'sine', 0.08 * vol, { slide: 1600, delay: 0.05 });
        break;
      case 'lightning':
        this.noise(0.5, 0.6 * vol, 8000, { type: 'highpass', slide: 600 });
        this.tone(70, 0.4, 'sawtooth', 0.25 * vol, { slide: 35 });
        break;
      case 'fire':
        this.noise(0.4, 0.3 * vol, 1500, { type: 'lowpass', slide: 300 });
        break;
      case 'freeze':
        this.tone(2400, 0.4, 'triangle', 0.08 * vol, { slide: 1200 });
        this.noise(0.4, 0.2 * vol, 6000, { type: 'highpass' });
        break;
      case 'click':
        this.tone(880, 0.05, 'square', 0.06 * vol);
        break;
      case 'gate':
        this.tone(110, 0.5, 'sawtooth', 0.12 * vol, { slide: 70 });
        this.noise(0.5, 0.25 * vol, 600);
        break;
      case 'chest':
        this.tone(200, 0.12, 'square', 0.1 * vol, { slide: 120 });
        [784, 988, 1175].forEach((f, i) => this.tone(f, 0.25, 'triangle', 0.1 * vol, { delay: 0.12 + i * 0.07 }));
        break;
      case 'roar':
        this.tone(80, 1.2, 'sawtooth', 0.3 * vol, { slide: 45, attack: 0.1 });
        this.noise(1.2, 0.4 * vol, 500, { slide: 150 });
        break;
      case 'spawn':
        this.noise(0.35, 0.18 * vol, 300, { type: 'lowpass', slide: 2000 });
        break;
      case 'summon':
        [330, 440, 554].forEach((f, i) => this.tone(f, 0.4, 'sine', 0.1 * vol, { delay: i * 0.06, slide: f * 1.5 }));
        break;
      case 'denied':
        this.tone(140, 0.12, 'square', 0.08 * vol);
        break;
      case 'break':
        this.noise(0.18, 0.35 * vol, 1800, { slide: 300 });
        this.tone(180, 0.1, 'square', 0.08 * vol, { slide: 90 });
        break;
      case 'fuse':
        this.noise(1.1, 0.2 * vol, 5000, { type: 'highpass' });
        break;
      case 'shout':
        this.tone(180, 0.5, 'sawtooth', 0.2 * vol, { slide: 140, attack: 0.03 });
        this.noise(0.4, 0.2 * vol, 900);
        break;
      case 'key':
        [1047, 1319, 1568, 2093].forEach((f, i) => this.tone(f, 0.15, 'triangle', 0.1 * vol, { delay: i * 0.05 }));
        break;
      case 'whistle':
        // two notes rising, a hero's call to a horse
        this.tone(1400, 0.18, 'sine', 0.12 * vol, { slide: 2100 });
        this.tone(1500, 0.3, 'sine', 0.12 * vol, { delay: 0.22, slide: 2400 });
        break;
      case 'victory':
        [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => this.tone(f, 0.4, 'square', 0.07 * vol, { delay: i * 0.12 }));
        break;
      case 'defeat':
        [392, 349, 311, 262].forEach((f, i) => this.tone(f, 0.5, 'triangle', 0.12 * vol, { delay: i * 0.2 }));
        break;
      default:
        this.kit(name, vol, r);
    }
  }

  /** the cutscenes' sounds; `r` jitters each one's pitch so repeats differ. */
  private kit(name: Sfx, vol: number, r: number): void {
    const j = () => 0.85 + Math.random() * 0.3;
    switch (name) {
      // steps: a heel, then the toe a beat after, each ground its own filter
      case 'stepGrass':
        this.noise(0.08, 0.16 * vol * j(), 900 * r, { slide: 350, attack: 0.008 });
        this.noise(0.05, 0.09 * vol, 700 * r, { slide: 300, delay: 0.06 });
        break;
      case 'stepStone':
        this.noise(0.035, 0.2 * vol * j(), 2300 * r, { type: 'bandpass', q: 1.4 });
        this.tone(150 * r, 0.05, 'sine', 0.1 * vol, { slide: 85 });
        this.noise(0.03, 0.1 * vol, 3200 * r, { type: 'bandpass', q: 1.6, delay: 0.065 });
        break;
      case 'stepWood':
        this.tone(230 * r, 0.07, 'triangle', 0.12 * vol * j(), { slide: 150 });
        this.noise(0.04, 0.1 * vol, 1300 * r, { type: 'bandpass', q: 1.2 });
        this.tone(260 * r, 0.05, 'triangle', 0.06 * vol, { slide: 170, delay: 0.07 });
        break;
      case 'stepGravel':
        this.noise(0.1, 0.17 * vol * j(), 2600 * r, { type: 'highpass', attack: 0.01 });
        this.noise(0.07, 0.11 * vol, 4200 * r, { type: 'bandpass', q: 0.9, delay: 0.05 });
        break;
      // body and cloth
      case 'cloth':
        this.noise(0.24, 0.09 * vol, 1400 * r, { type: 'bandpass', slide: 2600, q: 0.7, attack: 0.06 });
        break;
      case 'whoosh':
        this.noise(0.26, 0.2 * vol, 480 * r, { type: 'bandpass', slide: 2300, q: 1.6, attack: 0.09 });
        break;
      case 'kneel':
        this.noise(0.22, 0.08 * vol, 1300 * r, { type: 'bandpass', slide: 2200, q: 0.7, attack: 0.05 });
        this.tone(95 * r, 0.14, 'sine', 0.16 * vol, { slide: 60, delay: 0.14 });
        this.noise(0.06, 0.1 * vol, 800, { delay: 0.14 });
        break;
      // materials
      case 'clank':
        // metal on metal: a few inharmonic partials ringing, and the strike's tick
        [1240, 1860, 2650, 3420].forEach((f, i) => this.tone(f * r, 0.45 - i * 0.08, i % 2 ? 'triangle' : 'square', (0.045 - i * 0.007) * vol));
        this.noise(0.03, 0.18 * vol, 5200, { type: 'highpass' });
        break;
      case 'knock':
        this.tone(320 * r, 0.08, 'triangle', 0.15 * vol, { slide: 210 });
        this.noise(0.03, 0.12 * vol, 950 * r, { type: 'bandpass', q: 1.3 });
        break;
      case 'creak':
        // a hinge or a seat: two rough saws a little apart, drifting up
        this.tone(150 * r, 0.34, 'sawtooth', 0.03 * vol, { slide: 235, attack: 0.04 });
        this.tone(163 * r, 0.3, 'sawtooth', 0.025 * vol, { slide: 250, attack: 0.05 });
        break;
      case 'coins':
        [0, 0.07, 0.11, 0.19].forEach((d) => this.tone((2600 + Math.random() * 1100) * r, 0.07, 'triangle', 0.05 * vol, { delay: d }));
        break;
      case 'scratch':
        this.noise(0.11, 0.06 * vol, 3600 * r, { type: 'highpass', attack: 0.02 });
        this.noise(0.09, 0.05 * vol, 3900 * r, { type: 'highpass', attack: 0.02, delay: 0.15 });
        break;
      case 'paper':
        this.noise(0.16, 0.08 * vol, 3000 * r, { type: 'bandpass', q: 0.6, attack: 0.02 });
        break;
      // weapons
      case 'draw':
        // a blade leaving its sheath: a rising rasp, then its ring
        this.noise(0.34, 0.11 * vol, 3400 * r, { type: 'bandpass', slide: 6200, q: 4, attack: 0.03 });
        this.tone(2450 * r, 0.45, 'triangle', 0.035 * vol, { slide: 2600, delay: 0.16 });
        break;
      case 'twang':
        this.tone(196 * r, 0.36, 'sawtooth', 0.07 * vol, { slide: 184 });
        this.tone(392 * r, 0.24, 'triangle', 0.05 * vol, { slide: 370 });
        break;
      case 'thunk':
        this.tone(125 * r, 0.12, 'sine', 0.26 * vol, { slide: 70 });
        this.noise(0.05, 0.2 * vol, 1500, { slide: 300 });
        this.tone(2050 * r, 0.14, 'triangle', 0.03 * vol, { delay: 0.01 });
        break;
      // the score's hits: a bright reveal, a low drum, a rise into a cut
      case 'chime':
        [1568, 2093, 2637].forEach((f, i) => this.tone(f, 0.95, 'triangle', 0.05 * vol, { delay: i * 0.03, attack: 0.01 }));
        break;
      case 'boom':
        this.tone(56, 1.4, 'sine', 0.5 * vol, { slide: 38, attack: 0.01 });
        this.noise(0.6, 0.3 * vol, 230, { slide: 70 });
        break;
      case 'swell':
        this.noise(1.2, 0.15 * vol, 380, { type: 'bandpass', slide: 3000, q: 0.8, attack: 1.0 });
        break;
      default:
        break;
    }
  }

  // ---- Beds: a place's air -------------------------------

  /** Start a bed at `vol` (faded in over `fade` s); its handle sets its level and ends it. */
  bed(kind: BedKind, vol = 1, fade = 1.2): Bed {
    const st: BedState = { kind, gain: null, nodes: [], filter: null, drift: Math.random() * 10, level: vol };
    const handle: Bed = {
      kind,
      level: (v, ramp = 1) => {
        st.level = v;
        if (st.gain && this.ctx) st.gain.gain.setTargetAtTime(Math.max(0.0001, v), this.ctx.currentTime, ramp / 3);
      },
      stop: (f = 1.2) => {
        this.beds.delete(st);
        if (!st.gain || !this.ctx) return;
        const t = this.ctx.currentTime;
        st.gain.gain.setTargetAtTime(0.0001, t, f / 3);
        for (const n of st.nodes) n.stop(t + f + 0.1);
      },
    };
    if (!this.ctx) return handle;
    const ctx = this.ctx;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, ctx.currentTime);
    g.gain.setTargetAtTime(vol, ctx.currentTime, fade / 3);
    g.connect(this.airGain);
    st.gain = g;
    // the bed's steady part: looped noise through its filter, and the cave's hum
    const loop = (type: BiquadFilterType, freq: number, q: number, level: number): BiquadFilterNode => {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      src.loop = true;
      const f = ctx.createBiquadFilter();
      f.type = type;
      f.frequency.value = freq;
      f.Q.value = q;
      const lg = ctx.createGain();
      lg.gain.value = level;
      src.connect(f).connect(lg).connect(g);
      src.start(ctx.currentTime, Math.random());
      st.nodes.push(src);
      return f;
    };
    const B = BED_SOUND[kind];
    st.filter = loop(B.type, B.freq, B.q, B.level);
    if (B.under) loop('lowpass', B.under, 0.7, B.level * 0.7);
    if (kind === 'cave') {
      const o = ctx.createOscillator();
      o.frequency.value = 55;
      const og = ctx.createGain();
      og.gain.value = 0.05;
      o.connect(og).connect(g);
      o.start();
      st.nodes.push(o);
    }
    this.beds.add(st);
    if (this.bedTimer === null) this.bedTimer = window.setInterval(() => this.tickBeds(), 100);
    return handle;
  }

  /** Every bed now (tests, the Studio's sound board). */
  get bedsPlaying(): BedKind[] {
    return [...this.beds].map((b) => b.kind);
  }

  /** A tenth of a second of every bed: its filter's drift and its random events. */
  private tickBeds(): void {
    if (!this.beds.size) {
      if (this.bedTimer !== null) clearInterval(this.bedTimer);
      this.bedTimer = null;
      return;
    }
    if (!this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    for (const st of this.beds) {
      const B = BED_SOUND[st.kind];
      st.drift += 0.1;
      // the steady part breathes: a slow wander of its filter
      const w = 0.5 + 0.5 * Math.sin(st.drift * 0.37) * Math.sin(st.drift * 0.11 + 1);
      st.filter?.frequency.setTargetAtTime(B.freq * (1 - B.wander + 2 * B.wander * w), now, 0.6);
      for (const [ev, rate] of B.events) if (Math.random() < rate * 0.1) this.bedEvent(ev, st);
    }
  }

  private bedEvent(ev: BedEvent, st: BedState): void {
    const dest = st.gain!;
    const v = 0.6 + Math.random() * 0.4;
    switch (ev) {
      case 'bird': {
        // a call of two to four notes sliding
        const n = 2 + Math.floor(Math.random() * 3);
        const base = 2400 + Math.random() * 1800;
        for (let i = 0; i < n; i++) this.tone(base * (0.9 + Math.random() * 0.3), 0.07, 'sine', 0.03 * v, { slide: base * (1.1 + Math.random() * 0.3), delay: i * 0.1, dest });
        break;
      }
      case 'cricket':
        for (let i = 0; i < 6; i++) this.tone(4400, 0.025, 'sine', 0.014 * v, { delay: i * 0.05, dest });
        break;
      case 'crackle':
        this.noise(0.015 + Math.random() * 0.02, 0.05 + 0.09 * Math.random(), 2600 + Math.random() * 2000, { type: 'highpass', dest });
        break;
      case 'drip':
        this.tone(1700 + Math.random() * 500, 0.06, 'sine', 0.04 * v, { slide: 2700, dest });
        this.tone(1700 + Math.random() * 500, 0.06, 'sine', 0.015 * v, { slide: 2700, delay: 0.28, dest });
        break;
      case 'hammer':
        // a smith far off: a dull clank
        [1100, 1650].forEach((f) => this.tone(f, 0.22, 'triangle', 0.012 * v, { dest }));
        break;
      case 'cart':
        for (let i = 0; i < 4; i++) this.tone(300 + Math.random() * 60, 0.06, 'triangle', 0.02 * v, { slide: 200, delay: i * 0.21, dest });
        break;
      case 'gust':
        this.noise(1.6, 0.1 * v, 420, { slide: 900, attack: 0.7, dest });
        break;
    }
  }

  // ---- Music ----------------------------------------------------------------

  startMusic(spec: MusicSpec): void {
    this.music = spec;
    if (!this.ctx) return;
    this.nextNote = this.ctx.currentTime + 0.2;
    this.step = 0;
    if (this.musicTimer === null) this.musicTimer = window.setInterval(() => this.schedule(), 80);
  }

  /** a new spec from the next bar (or now, if nothing plays). */
  setMusic(spec: MusicSpec): void {
    if (!this.music || this.musicTimer === null) this.startMusic(spec);
    else this.nextSpec = spec;
  }

  /** duck the music and the beds while a line is up (`k` 1), back when it is gone (0). */
  duck(k: number, share = 0.5): void {
    if (!this.ctx || k === this.ducked) return;
    this.ducked = k;
    const v = 1 - k * (1 - share);
    const t = this.ctx.currentTime;
    this.musicDuck.gain.setTargetAtTime(v, t, k ? 0.08 : 0.35);
    this.airGain.gain.setTargetAtTime(v * AIR_LEVEL, t, k ? 0.08 : 0.35);
  }

  /** The time to the next beat (a quarter), s, on the music's grid; now if none plays. */
  private toBeat(): number {
    if (!this.ctx || !this.music) return 0;
    const stepDur = 60 / (this.music.tempo * (1 + this.intensity * 0.12)) / 2;
    let t = this.nextNote - this.ctx.currentTime;
    let s = this.step;
    while (s % 2 !== 0 || t < 0) {
      t += stepDur;
      s++;
    }
    return Math.max(0, t);
  }

  /**
   * a stinger on the nearest beat: the chord of the music's key held over a low drum (`reveal`),
   * or a low minor cluster and the drum alone (`dark`).
   */
  sting(kind: 'reveal' | 'dark' = 'reveal', vol = 1): void {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const d = this.toBeat();
    const root = this.music?.root ?? 57;
    const chord = kind === 'reveal' ? [0, 4, 7, 12] : [0, 3, 6];
    for (const [i, c] of chord.entries()) {
      this.tone(mtof(root + c), 1.8, 'triangle', 0.06 * vol, { attack: 0.02, delay: d + i * 0.012, dest: this.musicGain });
      this.tone(mtof(root + c - 12), 1.6, 'sawtooth', 0.018 * vol, { attack: 0.03, delay: d, dest: this.musicGain });
    }
    this.tone(56, 1.3, 'sine', 0.42 * vol, { slide: 38, delay: d, dest: this.musicGain });
    this.noise(0.5, 0.22 * vol, 240, { slide: 70, delay: d, dest: this.musicGain });
    if (kind === 'reveal') this.tone(mtof(root + 24), 1.2, 'triangle', 0.025 * vol, { attack: 0.01, delay: d + 0.04, dest: this.musicGain });
  }

  /** D8: a phrase (scale degrees and their lengths in eighths) over the music, in its key, from the next beat. */
  motif(phrase: readonly (readonly [number, number])[], vol = 1): void {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const spec = this.music ?? { root: 57, scale: [0, 2, 4, 5, 7, 9, 11], tempo: 80 };
    const stepDur = 60 / spec.tempo / 2;
    const n = spec.scale.length;
    let d = this.toBeat();
    for (const [deg, len] of phrase) {
      const o = Math.floor(deg / n);
      const note = spec.root + spec.scale[((deg % n) + n) % n] + (o + 1) * 12;
      this.tone(mtof(note), stepDur * len * 0.95, 'triangle', 0.07 * vol, { attack: 0.03, delay: d, dest: this.musicGain });
      this.tone(mtof(note + 12), stepDur * len * 0.6, 'sine', 0.025 * vol, { attack: 0.02, delay: d, dest: this.musicGain });
      d += stepDur * len;
    }
  }

  stopMusic(): void {
    this.music = null;
    this.nextSpec = null;
    if (this.musicTimer !== null) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private note(deg: number, octave: number): number {
    const s = this.music!.scale;
    const n = s.length;
    const o = Math.floor(deg / n);
    const d = ((deg % n) + n) % n;
    return this.music!.root + s[d] + (o + octave) * 12;
  }

  private schedule(): void {
    if (!this.ctx || !this.music || this.ctx.state !== 'running') return;
    const spec = this.music;
    const tempo = spec.tempo * (1 + this.intensity * 0.12);
    const stepDur = 60 / tempo / 2; // eighth notes
    const now = this.ctx.currentTime;
    if (this.nextNote < now) this.nextNote = now + 0.05;
    while (this.nextNote < now + 0.35) {
      // a waiting spec takes over on a bar's first step
      if (this.nextSpec && this.step % 8 === 0) {
        this.music = this.nextSpec;
        this.nextSpec = null;
      }
      const s = this.step;
      const bar = Math.floor(s / 8);
      const prog = [0, 5, 3, 4][Math.floor(bar / 2) % 4];
      const t = this.nextNote - now;
      if (spec.style === 'synth') {
        this.synthStep(s, t, stepDur, prog);
        this.nextNote += stepDur;
        this.step++;
        continue;
      }
      if (s % 16 === 0) {
        for (const deg of [0, 2, 4]) this.tone(mtof(this.note(prog + deg, 0)), stepDur * 15, 'triangle', 0.05, { attack: 0.4, delay: t, dest: this.musicGain });
      }
      if (s % 4 === 0) this.tone(mtof(this.note(prog, -1)), stepDur * 3.5, 'sine', 0.16, { attack: 0.02, delay: t, dest: this.musicGain });
      const arpChance = 0.25 + this.intensity * 0.5;
      if (Math.random() < arpChance && s % 2 === (this.intensity > 0.5 ? s % 2 : 0)) {
        const deg = prog + [0, 2, 4, 6, 7][Math.floor(Math.random() * 5)];
        this.tone(mtof(this.note(deg, 1)), stepDur * 1.6, 'square', 0.025 + this.intensity * 0.015, { delay: t, dest: this.musicGain });
      }
      if (this.intensity > 0.3) {
        if (s % 4 === 0) this.kick(t);
        if (s % 2 === 1) this.hat(t, 0.04 * this.intensity);
        if (this.intensity > 0.75 && s % 8 === 4) this.snare(t);
      }
      this.nextNote += stepDur;
      this.step++;
    }
  }

  /** One eighth note of the synth style: the pad as today's, the bass on every step, the arpeggio, the beat. */
  private synthStep(s: number, t: number, stepDur: number, prog: number): void {
    const dest = this.musicGain;
    const i = this.intensity;
    if (s % 16 === 0) for (const deg of [0, 2, 4]) this.tone(mtof(this.note(prog + deg, 0)), stepDur * 15, 'triangle', 0.04, { attack: 0.5, delay: t, dest });
    // the bass: root eighths jumping an octave on the off-beats, a sine under the beats
    this.tone(mtof(this.note(prog, s % 2 ? 0 : -1)), stepDur * 0.8, 'square', 0.045 + i * 0.015, { delay: t, dest });
    if (s % 2 === 0) this.tone(mtof(this.note(prog, -1)), stepDur * 1.6, 'sine', 0.12, { attack: 0.01, delay: t, dest });
    // the arpeggio, a step a note; in a fight a second note between
    const arp = (k: number) => mtof(this.note(prog + SYNTH_ARP[k % SYNTH_ARP.length], 1));
    this.tone(arp(s), stepDur * 0.7, 'sawtooth', 0.016 + i * 0.012, { delay: t, dest });
    if (i > 0.5) this.tone(arp(s + 3), stepDur * 0.35, 'sawtooth', 0.012 + i * 0.008, { delay: t + stepDur / 2, dest });
    // the beat from the first bar; hats, then the snare, as the fight grows
    if (s % 4 === 0) this.kick(t, 0.16 + i * 0.19);
    if (i > 0.15 && s % 2 === 1) this.hat(t, 0.025 + 0.03 * i);
    if (i > 0.5 && s % 8 === 4) this.snare(t);
    // a falling blip every four bars in a big fight
    if (i > 0.6 && s % 32 === 30) this.tone(1400, stepDur * 1.5, 'square', 0.02, { slide: 260, delay: t, dest });
  }

  private kick(delay: number, vol = 0.35): void {
    this.tone(120, 0.18, 'sine', vol, { slide: 40, delay, dest: this.musicGain });
  }

  private hat(delay: number, vol: number): void {
    this.noise(0.04, vol, 8000, { type: 'highpass', delay, dest: this.musicGain });
  }

  private snare(delay: number): void {
    this.noise(0.15, 0.12, 2500, { type: 'bandpass', delay, dest: this.musicGain });
  }
}

type BedEvent = 'bird' | 'cricket' | 'crackle' | 'drip' | 'hammer' | 'cart' | 'gust';

interface BedState {
  kind: BedKind;
  gain: GainNode | null;
  nodes: AudioScheduledSourceNode[];
  filter: BiquadFilterNode | null;
  drift: number;
  level: number;
}

/**
 * each bed's steady part (looped noise: its filter, Q and level, how far its filter wanders,
 * a low-passed layer under it) and its random events, each with a rate a second.
 */
const BED_SOUND: Record<BedKind, { type: BiquadFilterType; freq: number; q: number; level: number; wander: number; under?: number; events: [BedEvent, number][] }> = {
  wind: { type: 'lowpass', freq: 520, q: 0.7, level: 0.22, wander: 0.45, events: [['gust', 0.08]] },
  forest: { type: 'lowpass', freq: 600, q: 0.7, level: 0.1, wander: 0.35, events: [['bird', 0.55]] },
  night: { type: 'lowpass', freq: 380, q: 0.7, level: 0.08, wander: 0.3, events: [['cricket', 1.3]] },
  fire: { type: 'lowpass', freq: 190, q: 0.9, level: 0.3, wander: 0.25, events: [['crackle', 9]] },
  water: { type: 'bandpass', freq: 1450, q: 0.8, level: 0.16, wander: 0.3, under: 3200, events: [] },
  town: { type: 'bandpass', freq: 480, q: 1.2, level: 0.09, wander: 0.35, events: [['bird', 0.18], ['hammer', 0.09], ['cart', 0.05]] },
  cave: { type: 'lowpass', freq: 130, q: 0.8, level: 0.12, wander: 0.2, events: [['drip', 0.35]] },
};

export const audio = new AudioSys();
