import * as THREE from 'three';
import { buildDragon, type DragonLook } from './dragonArt';
import type { HeroLook } from './looks';
import { SUPERS, bossRow, type Court } from './catalog';
import { clamp } from '../util/math';
import { BLOCKY_RIG, type RigPartId } from './blockyRig';
import { acquireHeroSkin, releaseHeroSkin } from './heroSkin';
import type { GearLook, SlotLook } from './looks';
import { armorRegions, buildShield, buildWeapon, dressHero, hair, weaponLookOf, type ArmorRegions } from './gearArt';
import { GearKit } from './gearMesh';
import { bakeModel, unbakeModel } from './bake';
import { MOVES, blankPose, channelAt, isMove, moveTime, strikeDelay, CHANNELS, type MoveDef } from './moves';

// ---------------------------------------------------------------------------
// Blocky rig (Kenney's Blocky Characters, CC0) and a shared material grain

const rigCache = new Map<RigPartId, THREE.BufferGeometry>();
function rigGeometry(part: RigPartId): THREE.BufferGeometry {
  let g = rigCache.get(part);
  if (!g) {
    const d = BLOCKY_RIG[part];
    g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(d.pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(d.uv, 2));
    g.computeVertexNormals(); // separate triangles: flat-shaded faces
    rigCache.set(part, g);
  }
  return g;
}

/** A color lightened (k > 0) or darkened (k < 0), as a hex string. */
function shade(hex: string, k: number): string {
  const c = new THREE.Color(hex);
  if (k < 0) c.multiplyScalar(1 + k);
  else c.lerp(new THREE.Color(1, 1, 1), k);
  return `#${c.getHexString()}`;
}

let grainTex: THREE.Texture | null = null;
/**
 * A faint 16×16 grain with darker edges for plain-colored parts (hats,
 * weapons, monsters), so every box reads as a material rather than flat plastic.
 */
function grain(): THREE.Texture {
  if (!grainTex) {
    const c = document.createElement('canvas');
    c.width = 16;
    c.height = 16;
    const ctx = c.getContext('2d')!;
    let s = 7;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let y = 0; y < 16; y++)
      for (let x = 0; x < 16; x++) {
        const edge = x === 0 || y === 0 || x === 15 || y === 15;
        const v = Math.round((edge ? 0.8 : 0.9) * 255 + rnd() * 0.1 * 255);
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(x, y, 1, 1);
      }
    grainTex = new THREE.CanvasTexture(c);
    grainTex.magFilter = THREE.NearestFilter;
    grainTex.colorSpace = THREE.SRGBColorSpace;
  }
  return grainTex;
}

// ---------------------------------------------------------------------------
// Shared geometry + face textures

const geoCache = new Map<string, THREE.BoxGeometry>();
function boxGeo(w: number, h: number, d: number): THREE.BoxGeometry {
  const k = `${w.toFixed(3)},${h.toFixed(3)},${d.toFixed(3)}`;
  let g = geoCache.get(k);
  if (!g) {
    g = new THREE.BoxGeometry(w, h, d);
    geoCache.set(k, g);
  }
  return g;
}

const faceCache = new Map<string, THREE.Texture>();

function faceTexture(key: string, rows: string[], pal: Record<string, string>): THREE.Texture {
  const cached = faceCache.get(key);
  if (cached) return cached;
  const c = document.createElement('canvas');
  c.width = 8;
  c.height = 8;
  const ctx = c.getContext('2d')!;
  for (let y = 0; y < 8; y++)
    for (let x = 0; x < 8; x++) {
      const ch = rows[y]?.[x] ?? '.';
      const col = pal[ch];
      if (!col) continue;
      ctx.fillStyle = col;
      ctx.fillRect(x, y, 1, 1);
    }
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.colorSpace = THREE.SRGBColorSpace;
  // a baked model draws these pixel by pixel (bake.ts)
  t.userData.pixels = true;
  faceCache.set(key, t);
  return t;
}

const FACES: Record<string, { rows: string[]; pal?: Record<string, string> }> = {
  hero: { rows: ['HHHHHHHH', 'HHSSSSHH', 'SSSSSSSS', 'SWPSSPWS', 'SSSSSSSS', 'SSSMMSSS', 'SSSSSSSS', 'SSSSSSSS'] },
  masked: { rows: ['HHHHHHHH', 'HHSSSSHH', 'SSSSSSSS', 'SWPSSPWS', 'KKKKKKKK', 'KKKKKKKK', 'KKKKKKKK', 'SSSSSSSS'] },
  freckles: { rows: ['HHHHHHHH', 'HHSSSSHH', 'SSSSSSSS', 'SWPSSPWS', 'SFSSSSFS', 'SSSMMSSS', 'SSSSSSSS', 'SSSSSSSS'] },
  beard: { rows: ['HHHHHHHH', 'HHSSSSHH', 'SSSSSSSS', 'SWPSSPWS', 'SSSSSSSS', 'SHHMMHHS', 'SHHHHHHS', 'SSHHHHSS'] },
  moustache: { rows: ['HHHHHHHH', 'HHSSSSHH', 'SSSSSSSS', 'SWPSSPWS', 'SSSSSSSS', 'SSHHHHSS', 'SSSMMSSS', 'SSSSSSSS'] },
  scar: { rows: ['HHHHHHHH', 'HHSSSRHH', 'SSSSSRSS', 'SWPSSRWS', 'SSSSSRSS', 'SSSMMSSS', 'SSSSSSSS', 'SSSSSSSS'] },
  warpaint: { rows: ['HHHHHHHH', 'HHSSSSHH', 'SRRSSRRS', 'SWPSSPWS', 'SRRSSRRS', 'SSSMMSSS', 'SSSSSSSS', 'SSSSSSSS'] },
  zombie: { rows: ['SSSSSSSS', 'SSSSSSSS', 'SSSSSSSS', 'SKKSSKKS', 'SSSSSSSS', 'SSSDDSSS', 'SSDDDDSS', 'SSSSSSSS'] },
  skeleton: { rows: ['SSSSSSSS', 'SSSSSSSS', 'SKKSSKKS', 'SKKSSKKS', 'SSSKKSSS', 'SSSSSSSS', 'SKSKSKSS', 'SSSSSSSS'] },
  spider: { rows: ['SSSSSSSS', 'SSSSSSSS', 'SRSSSSRS', 'SSRRRRSS', 'SRRSSRRS', 'SSSSSSSS', 'SSSSSSSS', 'SSSSSSSS'] },
  golem: { rows: ['SSSSSSSS', 'SSSSSSSS', 'SKKKKKKS', 'SRRSSRRS', 'SSSNNSSS', 'SSSNNSSS', 'SSSNNSSS', 'SSSSSSSS'] },
  wolf: { rows: ['SSSSSSSS', 'SSSSSSSS', 'SKSSSSKS', 'SSSSSSSS', 'SSSSSSSS', 'SSSKKSSS', 'SSSSSSSS', 'SSSSSSSS'] },
  // signature creatures and big bosses: S body, G eye, K and P #101010, W #e8e4d8
  stag: { rows: ['SSSSSSSS', 'SSSSSSSS', 'SGGSSGGS', 'SSSSSSSS', 'SSSSSSSS', 'SSSKKSSS', 'SSSKKSSS', 'SSSSSSSS'] },
  eye: { rows: ['SSSSSSSS', 'SSSSSSSS', 'SSGGGGSS', 'SGGPPGGS', 'SGGPPGGS', 'SSGGGGSS', 'SSSSSSSS', 'SSSSSSSS'] },
  wyrm: { rows: ['SSSSSSSS', 'SGGSSGGS', 'SGGSSGGS', 'SSSSSSSS', 'SKKKKKKS', 'SKWKKWKS', 'SKKKKKKS', 'SSSSSSSS'] },
  drake: { rows: ['SSSSSSSS', 'SSSSSSSS', 'SGGSSGGS', 'SSSSSSSS', 'SSSSSSSS', 'SKKKKKKS', 'SWSWWSWS', 'SSSSSSSS'] },
};

// ---------------------------------------------------------------------------

/** A model action: a keyed move of `moves.ts` or one drawn in code below. */
export type ActionType = 'swing' | 'swing2' | 'thrust' | 'shoot' | 'cast' | 'slam' | 'spin' | 'whirl' | EmoteId | (string & {});

/**
 * Where moves draw their trails and strike effects: the film playing sets it;
 * with none set (tests, the galleries) moves draw none.
 */
export interface MoveFxSink {
  moveStart(m: CharModel, id: string, def: MoveDef): void;
  moveStrike(m: CharModel, id: string, def: MoveDef): void;
}

/** Social emotes: plain model actions, so they mirror like attacks. */
export const EMOTES = ['wave', 'cheer', 'dance', 'sit', 'point', 'bow'] as const;
export type EmoteId = (typeof EMOTES)[number];
export const EMOTE_TIME: Record<EmoteId, number> = { wave: 1.6, cheer: 1.4, dance: 4.8, sit: 5, point: 1.5, bow: 1.4 };
export const EMOTE_ICON: Record<EmoteId, string> = { wave: '👋', cheer: '🙌', dance: '💃', sit: '🪑', point: '👉', bow: '🙇' };

export function isEmote(a: string): a is EmoteId {
  return (EMOTES as readonly string[]).includes(a);
}

/** `wyrm` is the Sand Wyrm's: a column of segments that sway, the head on top. */
export type ModelKind = 'humanoid' | 'spider' | 'quad' | 'flyer' | 'golem' | 'wyrm';

/** The rest pose and the sampled pose of a keyed move, reused every frame. */
const REST = blankPose();
const POSE = blankPose();

export class CharModel {
  readonly root = new THREE.Group();
  readonly body = new THREE.Group();
  head: THREE.Object3D | null = null;
  armL: THREE.Object3D | null = null;
  armR: THREE.Object3D | null = null;
  legL: THREE.Object3D | null = null;
  legR: THREE.Object3D | null = null;
  legs: THREE.Object3D[] = [];
  wings: THREE.Object3D[] = [];
  cape: THREE.Object3D | null = null;
  /** The pivots the weapon (and shield) hang on, so a swap can replace them (`setHeldWeapon`). */
  weaponParts: THREE.Object3D[] = [];
  /** The weapon hands (the pivots in `weaponParts` a move turns), and how far each hand's weapon reaches, tiles. */
  handR: THREE.Object3D | null = null;
  handL: THREE.Object3D | null = null;
  reachR = 0;
  reachL = 0;
  /** The trail's color for this model's moves (the hero sets it from its subclass and the weapon's element). */
  trailColor = '#ffffff';
  /** Its moves draw weapon trails and strike effects: heroes and what wears their look, not monsters. */
  trails = false;
  static fx: MoveFxSink | null = null;
  glow: THREE.Object3D | null = null;
  /** A jaw that snaps open on `swing` and `thrust` (the Bog Maw). */
  jaw: THREE.Object3D | null = null;
  /** The Elf Warden's shield or the Obsidian Eye's plates: dropped while its Guard is broken. */
  guard: THREE.Object3D | null = null;
  /** Emissive parts in the current element's color: the Rift Bosses' crystals, recolored by each shield. */
  elementParts: THREE.Mesh[] = [];
  /** The elemental shield's shell, made on first use. */
  private shell: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> | null = null;
  private shellFlash = 0;
  mats: THREE.MeshLambertMaterial[] = [];
  kind: ModelKind = 'humanoid';
  height = 1.8;
  armPose: 'normal' | 'zombie' | 'float' | 'cross' = 'normal';
  /** Where held items hang on the arm pivots. */
  handY = -0.52;
  /** A hero's painted skin, given back by dispose(). */
  skin: THREE.Texture | null = null;
  /** Built low-detail: each hand's items merged into one mesh, and no shield. */
  low = false;
  /** The Super pieces' glow pulse: once every 2 s, moved by `update`. */
  readonly pulse = { value: 1 };
  floatHeight = 0;
  walk = 0;
  time = Math.random() * 10;
  /** The action playing: its time, length, the strike frame's time (a melee move's, else null) and where the move was last frame. */
  action: { type: ActionType; t: number; dur: number; strike: number | null; u: number } | null = null;
  rollT = -1;
  private flashV = 0;
  private opacity = 1;
  private tint: THREE.Color | null = null;

  constructor() {
    this.root.add(this.body);
    // a keyed move's lean and tilt are the body's own, turned with it
    this.body.rotation.order = 'YXZ';
  }

  /** The model is gone for good: free what it holds that isn't shared (a hero's skin, its merged gear). */
  dispose(): void {
    if (this.skin) releaseHeroSkin(this.skin);
    this.skin = null;
    this.root.traverse((o) => {
      if (o.userData.gear) (o as THREE.Mesh).geometry.dispose();
    });
    this.baked?.skeleton.dispose();
    this.baked = null;
  }

  /** The skinned mesh drawing this model's plain boxes in one draw call (bake.ts). */
  baked: THREE.SkinnedMesh | null = null;

  /**
   * Draw the plain boxes as one skinned mesh (every model in a browser; the
   * server never draws). Baked already, it bakes again: a swapped weapon's
   * new pieces join (`setHeldWeapon`).
   */
  bake(): void {
    if (this.baked) unbakeModel(this, this.baked);
    this.baked = bakeModel(this, grain());
    if (!this.baked) return;
    // the new material takes the model's flash, tint and fade (an elite's tint, a stealthed hero's swap)
    this.applyEmissive();
    const o = this.opacity;
    this.opacity = -1;
    this.setOpacity(o);
  }

  /** A monster that's gone: free its baked buffers. Its painted skin stays cached for the next one of its kind. */
  releaseBaked(): void {
    if (!this.baked) return;
    this.baked.geometry.dispose();
    this.baked.skeleton.dispose();
    this.baked = null;
  }

  mat(color: string | number, opts: { emissive?: number | string; map?: THREE.Texture; transparent?: boolean; opacity?: number } = {}): THREE.MeshLambertMaterial {
    const m = new THREE.MeshLambertMaterial({
      color,
      map: opts.map ?? grain(),
      transparent: opts.transparent ?? false,
      opacity: opts.opacity ?? 1,
    });
    if (opts.emissive !== undefined) m.emissive = new THREE.Color(opts.emissive);
    m.userData.baseEmissive = m.emissive.clone();
    m.userData.baseOpacity = m.opacity;
    m.userData.baseTransparent = m.transparent;
    this.mats.push(m);
    return m;
  }

  box(
    w: number,
    h: number,
    d: number,
    material: THREE.Material | THREE.Material[],
    parent: THREE.Object3D,
    x = 0,
    y = 0,
    z = 0,
  ): THREE.Mesh {
    const m = new THREE.Mesh(boxGeo(w, h, d), material);
    m.position.set(x, y, z);
    m.castShadow = true;
    parent.add(m);
    return m;
  }

  /** A pivot group at a position, for limbs. */
  pivot(parent: THREE.Object3D, x: number, y: number, z: number): THREE.Group {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    parent.add(g);
    return g;
  }

  headMats(skin: string, faceKey: string, pal: Record<string, string>, sideColor?: string): THREE.Material[] {
    const f = FACES[faceKey];
    const tex = faceTexture(faceKey + JSON.stringify(pal), f.rows, pal);
    const side = this.mat(sideColor ?? skin);
    const front = this.mat('#ffffff', { map: tex });
    return [side, side, side, side, front, side];
  }

  /** Called on every animation (a hook for whoever wants to follow them). */
  onPlay: ((type: ActionType, dur: number) => void) | null = null;

  /**
   * Play an action for `dur` s. A keyed move whose `strike` is given lands its
   * strike frame then (a hero's melee hit, `strikeDelay`).
   */
  play(type: ActionType, dur: number, strike: number | null = null): void {
    this.action = { type, t: 0, dur, strike, u: -1 };
    this.onPlay?.(type, dur);
    const def = this.trails && isMove(type) ? MOVES[type] : null;
    if (def && CharModel.fx && (def.trail || def.fx)) CharModel.fx.moveStart(this, type, def);
  }

  /** A remote hero's action: as `play`, the strike frame placed as the hero's own would be. */
  playAs(type: ActionType, dur: number): void {
    const def = isMove(type) ? MOVES[type] : null;
    this.play(type, dur, def?.melee ? strikeDelay(type, dur) : null);
  }

  /** Where the playing keyed move is, 0 to 1, or −1. */
  moveAt(): number {
    return this.action && isMove(this.action.type) ? this.action.u : -1;
  }

  /** Cut the current action short (an emote when the hero walks off). */
  stopAction(): void {
    if (!this.action) return;
    const t = this.action.type;
    this.action = null;
    this.onPlay?.(t, 0);
  }

  /**
   * The elemental shield's look: one translucent box 1.15× the
   * model's bounds in the element's color at 0.35 opacity; null hides it.
   */
  setShield(color: string | null): void {
    if (!color) {
      if (this.shell) this.shell.visible = false;
      return;
    }
    if (!this.shell) {
      this.body.updateMatrixWorld(true);
      const b = new THREE.Box3().setFromObject(this.body).applyMatrix4(this.body.matrixWorld.clone().invert());
      const size = b.getSize(new THREE.Vector3()).multiplyScalar(1.15);
      const c = b.getCenter(new THREE.Vector3());
      const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.35, depthWrite: false });
      this.shell = new THREE.Mesh(boxGeo(Math.max(0.6, size.x), Math.max(0.6, size.y), Math.max(0.6, size.z)), mat);
      this.shell.position.copy(c);
      this.body.add(this.shell);
    }
    this.shell.material.color.set(color);
    this.shell.visible = true;
    for (const part of this.elementParts) {
      const mat = part.material as THREE.MeshLambertMaterial;
      mat.color.set(color);
      mat.emissive.set(color);
      (mat.userData.baseEmissive as THREE.Color).set(color);
    }
  }

  /** The shell flashes on a hit. */
  flashShield(): void {
    this.shellFlash = 1;
  }

  /** Guard Break: the shield arm hangs down, the Eye's plates swing open. */
  setGuardBroken(on: boolean): void {
    if (this.guard) this.guard.rotation.x = on ? 1.1 : 0;
  }

  /** The hit flash's strength, and (a new hit) its color: the hit's element, white for physical. */
  setFlash(v: number, color?: THREE.ColorRepresentation): void {
    if (color !== undefined) this.flashColor.set(color);
    if (Math.abs(v - this.flashV) < 0.01 && color === undefined) return;
    this.flashV = v;
    this.applyEmissive();
  }

  private readonly flashColor = new THREE.Color(1, 1, 1);

  setTint(c: THREE.Color | null): void {
    this.tint = c;
    this.applyEmissive();
  }

  private applyEmissive(): void {
    for (const m of this.mats) {
      const base = m.userData.baseEmissive as THREE.Color;
      m.emissive.copy(base);
      if (this.tint) m.emissive.add(this.tint);
      if (this.flashV > 0) m.emissive.lerp(this.flashColor, this.flashV);
    }
  }

  setOpacity(o: number): void {
    if (Math.abs(o - this.opacity) < 0.01) return;
    this.opacity = o;
    for (const m of this.mats) {
      const t = o < 1 || (m.userData.baseTransparent as boolean);
      if (m.transparent !== t) {
        m.transparent = t;
        m.needsUpdate = true;
      }
      m.opacity = (m.userData.baseOpacity as number) * o;
    }
  }

  update(dt: number, speed: number): void {
    this.time += dt;
    this.pulse.value = 0.75 + 0.55 * Math.sin(this.time * Math.PI);
    if (this.shell && this.shellFlash > 0) {
      this.shellFlash = Math.max(0, this.shellFlash - dt * 6);
      this.shell.material.opacity = 0.35 + 0.35 * this.shellFlash;
    }
    const moving = clamp(speed / 3, 0, 1.4);
    this.walk += dt * (2.5 + speed * 1.7) * (moving > 0.05 ? 1 : 0);
    const sw = Math.sin(this.walk) * 0.75 * Math.min(1, moving * 1.4);

    let act = 0;
    let at: ActionType | null = null;
    if (this.action) {
      this.action.t += dt;
      act = this.action.t / this.action.dur;
      at = this.action.type;
      if (act >= 1) {
        this.action = null;
        at = null;
      }
    }

    const breathe = Math.sin(this.time * 2.2) * 0.015;
    this.body.position.set(0, this.floatHeight + breathe + (this.kind === 'humanoid' ? Math.abs(Math.sin(this.walk)) * 0.05 * moving : 0), 0);
    this.body.rotation.set(0, 0, 0);

    switch (this.kind) {
      case 'humanoid':
      case 'golem': {
        if (this.legL && this.legR) {
          this.legL.rotation.set(sw, 0, 0);
          this.legR.rotation.set(-sw, 0, 0);
        }
        let aL = -sw * 0.7;
        let aR = sw * 0.7;
        let zL = 0;
        let zR = 0;
        // turns of the arms about the body's up axis (the whirl, keyed moves), the weapon hands, the head
        let yR = 0;
        let yL = 0;
        let hR = 0;
        let hRy = 0;
        let hL = 0;
        let hLy = 0;
        let hd = 0;
        if (this.armPose === 'zombie') {
          aL = -1.45 + sw * 0.15;
          aR = -1.45 - sw * 0.15;
        } else if (this.armPose === 'cross') {
          aL = -0.9;
          aR = -0.9;
          zL = -0.6;
          zR = 0.6;
        } else if (this.armPose === 'float') {
          aL = -0.3 + Math.sin(this.time * 2) * 0.1;
          aR = -0.3 - Math.sin(this.time * 2) * 0.1;
          zL = 0.25;
          zR = -0.25;
        }
        const def = at && isMove(at) ? MOVES[at] : null;
        if (def) {
          // a keyed move: every channel from its keys, round the rest pose
          const a = this.action!;
          const u = moveTime(def, a.t, a.dur, a.strike);
          if (CharModel.fx && this.trails && def.fx && a.u < def.hit && u >= def.hit) CharModel.fx.moveStrike(this, a.type, def);
          a.u = u;
          REST.aL = aL;
          REST.aR = aR;
          REST.zL = zL;
          REST.zR = zR;
          REST.lL = this.legL?.rotation.x ?? 0;
          REST.lR = this.legR?.rotation.x ?? 0;
          const P = POSE;
          for (const c of CHANNELS) P[c] = channelAt(def, c, u, REST[c]);
          aL = P.aL;
          zL = P.zL;
          yL = P.yL;
          aR = P.aR;
          zR = P.zR;
          yR = P.yR;
          hR = P.hR;
          hRy = P.hRy;
          hL = P.hL;
          hLy = P.hLy;
          hd = P.hd;
          this.body.rotation.set(P.tx, P.ty, P.tz);
          this.body.position.x = P.s;
          this.body.position.y += P.y;
          this.body.position.z = P.f;
          if (this.legL && this.legR) {
            this.legL.rotation.set(P.lL, 0, -P.sL);
            this.legR.rotation.set(P.lR, 0, P.sR);
          }
        } else if (at) {
          const e = act;
          switch (at) {
            case 'slam': {
              const up = e < 0.55;
              const k = up ? e / 0.55 : 1 - (e - 0.55) / 0.45;
              aL = up ? -2.9 * k : -2.9 * k + 0.3;
              aR = aL;
              this.body.rotation.x = up ? -0.15 * k : 0.25 * (1 - k);
              break;
            }
            case 'spin':
              this.body.rotation.y = e * Math.PI * 2;
              aL = -1.5;
              aR = -1.5;
              zL = 1.2;
              zR = -1.2;
              break;
            case 'whirl': {
              // Frostquake's swing: three turns with the hammer out wide and flat at chest height.
              // A weapon lies across the hand at right angles to the arm, so the arm goes straight out to the side (z),
              // turned a little back (y) and tipped down (x): the hammer then points forward and out, trailing the turn.
              // The other arm is out for balance, and the body leans away from the hammer's weight.
              const k = Math.min(1, e / 0.12, (1 - e) / 0.12);
              this.body.rotation.y = -e * e * (3 - 2 * e) * Math.PI * 6;
              this.body.rotation.z = -0.12 * k;
              this.body.position.y += Math.abs(Math.sin(e * Math.PI * 6)) * 0.07 * k;
              aR = aR * (1 - k) + 0.2 * k;
              yR = -0.4 * k;
              zR = -1.5 * k;
              aL = aL * (1 - k);
              zL = 1.2 * k;
              if (this.legL && this.legR) {
                this.legL.rotation.x = Math.sin(e * Math.PI * 12) * 0.5 * k;
                this.legR.rotation.x = -Math.sin(e * Math.PI * 12) * 0.5 * k;
              }
              break;
            }
            case 'wave':
              aR = -2.7;
              zR = -0.35 + Math.sin(this.action!.t * 12) * 0.4;
              break;
            case 'cheer': {
              const hop = Math.abs(Math.sin(e * Math.PI * 3));
              aL = -2.9;
              aR = -2.9;
              zL = 0.35 + hop * 0.2;
              zR = -0.35 - hop * 0.2;
              this.body.position.y += hop * 0.28;
              break;
            }
            case 'dance': {
              const b = Math.sin(e * Math.PI * 10);
              this.body.rotation.y = Math.sin(e * Math.PI * 4) * 0.6;
              this.body.position.y += Math.abs(b) * 0.12;
              aL = -1.5 + b * 1.2;
              aR = -1.5 - b * 1.2;
              zL = 0.4;
              zR = -0.4;
              if (this.legL && this.legR) {
                this.legL.rotation.x = b * 0.45;
                this.legR.rotation.x = -b * 0.45;
              }
              break;
            }
            case 'sit': {
              const k = Math.min(1, e * 8, (1 - e) * 8);
              this.body.position.y -= 0.42 * k;
              aL = -0.4 * k;
              aR = -0.4 * k;
              if (this.legL && this.legR) {
                this.legL.rotation.x = -1.5 * k;
                this.legR.rotation.x = -1.5 * k;
              }
              break;
            }
            case 'point': {
              const k = Math.min(1, e * 6, (1 - e) * 6);
              aR = -1.6 * k;
              this.body.rotation.y = -0.15 * k;
              break;
            }
            case 'bow': {
              const k = Math.sin(e * Math.PI);
              this.body.rotation.x = 0.55 * k;
              aL = 0.25 * k;
              aR = -0.9 * k;
              zR = 0.5 * k;
              break;
            }
          }
        }
        if (this.armL) this.armL.rotation.set(aL, yL, zL);
        if (this.armR) this.armR.rotation.set(aR, yR, zR);
        if (this.handR) this.handR.rotation.set(hR, hRy, 0);
        if (this.handL) this.handL.rotation.set(hL, hLy, 0);
        if (this.head) this.head.rotation.x = hd;
        if (this.cape) this.cape.rotation.x = 0.15 + moving * 0.35 + Math.sin(this.time * 3) * 0.04;
        break;
      }
      case 'spider': {
        this.legs.forEach((l, i) => {
          const side = i < 4 ? 1 : -1;
          const ph = this.walk * 1.6 + (i % 4) * 1.4 + (side > 0 ? 0 : Math.PI);
          l.rotation.y = (l.userData.baseY as number) + Math.sin(ph) * 0.35 * Math.min(1, moving * 1.5);
          l.rotation.z = (l.userData.baseZ as number) + Math.max(0, Math.cos(ph)) * 0.25 * Math.min(1, moving * 1.5) * side;
        });
        if (at === 'thrust' || at === 'swing') this.body.rotation.x = -0.35 * Math.sin(act * Math.PI);
        break;
      }
      case 'quad': {
        this.legs.forEach((l, i) => {
          const ph = this.walk + (i === 0 || i === 3 ? 0 : Math.PI);
          l.rotation.x = Math.sin(ph) * 0.7 * Math.min(1, moving * 1.3);
        });
        const strike = at === 'swing' || at === 'thrust' ? Math.sin(act * Math.PI) : 0;
        if (strike) {
          this.body.rotation.x = -0.3 * strike;
          this.body.position.z = 0.25 * strike;
        }
        if (this.jaw) this.jaw.rotation.x = -0.6 * strike;
        break;
      }
      case 'wyrm': {
        // segment i sways by sin(time × 2 + i × 0.6) × 0.12; the head lunges on an attack
        this.legs.forEach((seg, i) => (seg.rotation.z = Math.sin(this.time * 2 + i * 0.6) * 0.12));
        if (this.head) this.head.rotation.x = at ? -0.45 * Math.sin(act * Math.PI) : 0;
        if (this.jaw) this.jaw.rotation.x = at ? 0.5 * Math.sin(act * Math.PI) : 0;
        break;
      }
      case 'flyer': {
        this.body.position.y = this.floatHeight + Math.sin(this.time * 4) * 0.15;
        this.body.rotation.x = 0.25 * moving;
        for (const [i, wg] of this.wings.entries()) wg.rotation.y = ((wg.userData.flap as number | undefined) ?? (i ? -1 : 1)) * (0.4 + Math.sin(this.time * 18) * 0.5);
        if (this.armR) this.armR.rotation.x = at ? -2.0 * Math.sin(act * Math.PI) - 0.6 : -0.6;
        if (this.armL) this.armL.rotation.x = -0.4;
        break;
      }
    }

    if (this.rollT >= 0) {
      this.body.rotation.x = this.rollT * Math.PI * 2;
      this.body.position.y += Math.sin(this.rollT * Math.PI) * 0.3;
    }
    if (this.glow) this.glow.rotation.y += dt * 2;
  }
}

// ---------------------------------------------------------------------------
// Builders

interface HumanoidOpts {
  skin: string;
  shirt: string;
  pants: string;
  boots: string;
  arms?: string;
  face: keyof typeof FACES;
  facePal: Record<string, string>;
  headSide?: string;
  robe?: string;
  slim?: boolean;
  width?: number;
}

function humanoid(m: CharModel, o: HumanoidOpts): void {
  m.kind = 'humanoid';
  const b = m.body;
  const wide = o.width ?? 1;
  const limbW = o.slim ? 0.16 : 0.24;
  const legMat = m.mat(o.pants);
  const bootMat = m.mat(o.boots);
  const shirtMat = m.mat(o.shirt);
  const armMat = m.mat(o.arms ?? o.shirt);
  const handMat = m.mat(o.skin);

  m.legL = m.pivot(b, -0.14 * wide, 0.62, 0);
  m.legR = m.pivot(b, 0.14 * wide, 0.62, 0);
  for (const leg of [m.legL, m.legR]) {
    m.box(limbW + 0.02, 0.44, 0.28, legMat, leg, 0, -0.22, 0);
    m.box(limbW + 0.04, 0.18, 0.32, bootMat, leg, 0, -0.53, 0.01);
  }
  m.box(0.56 * wide, 0.64, 0.32, shirtMat, b, 0, 0.92, 0);
  if (o.robe) {
    const robe = m.mat(o.robe);
    m.box(0.62 * wide, 0.5, 0.38, robe, b, 0, 0.52, 0);
  }
  m.armL = m.pivot(b, -0.4 * wide, 1.18, 0);
  m.armR = m.pivot(b, 0.4 * wide, 1.18, 0);
  for (const arm of [m.armL, m.armR]) {
    m.box(limbW, 0.48, limbW + 0.02, armMat, arm, 0, -0.2, 0);
    m.box(limbW - 0.01, 0.14, limbW + 0.01, handMat, arm, 0, -0.5, 0);
  }
  const head = m.pivot(b, 0, 1.24, 0);
  m.head = head;
  m.box(0.56, 0.56, 0.56, m.headMats(o.skin, o.face, o.facePal, o.headSide), head, 0, 0.28, 0);
  m.height = 1.85;
}

/** The one-handed warrior Primaries, which carry a shield. */
const SHIELDED = new Set(['sword', 'axe', 'mace']);

/**
 * Replace the hero's weapon after a weapon swap: `kind` is the
 * weapon type, `item` its look (none draws today's). The shield
 * comes with the one-handed Primaries, in the Primary's set (`shieldItem`).
 */
export function setHeldWeapon(m: CharModel, kind: string, accent = '#ffd24a', item: SlotLook | null = null, element: string | null = null, shieldItem: SlotLook | null = item): void {
  for (const p of m.weaponParts) {
    p.parent?.remove(p);
    // merged meshes are this model's own: free them and drop their materials from the flash list
    p.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh || !mesh.userData.gear) return;
      mesh.geometry.dispose();
      m.mats = m.mats.filter((x) => x !== mesh.material);
    });
  }
  m.weaponParts = [];
  m.handR = m.handL = null;
  m.reachR = m.reachL = 0;
  attachWeapon(m, kind, accent, item, element);
  // one mesh per hand and no shield on the low-detail hero
  if (!m.low && SHIELDED.has(kind)) attachWeapon(m, 'shield', accent, shieldItem);
  // a drawn model takes the new pieces into its one mesh
  if (m.baked) m.bake();
}

/**
 * Merge every box under a pivot into one mesh colored per vertex, so a
 * low-detail hero's hand, or a whole summon, costs one draw call. The boxes' materials leave the model's list, so flashes and fades
 * skip them. A box with a material per face (a summon's face) takes its side
 * color all round.
 */
export function mergeBoxes(m: CharModel, pivot: THREE.Object3D): void {
  const meshes: THREE.Mesh[] = [];
  pivot.traverse((o) => {
    if (o !== pivot && (o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh);
  });
  if (!meshes.length) return;
  pivot.updateMatrixWorld(true);
  const inv = pivot.matrixWorld.clone().invert();
  const parts: Record<'position' | 'normal' | 'uv' | 'color', number[]> = { position: [], normal: [], uv: [], color: [] };
  const used = new Set<THREE.Material>();
  for (const mesh of meshes) {
    const mat = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as THREE.MeshLambertMaterial;
    for (const x of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) used.add(x);
    const g = mesh.geometry.toNonIndexed();
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, mesh.matrixWorld));
    parts.position.push(...g.attributes.position.array);
    parts.normal.push(...g.attributes.normal.array);
    parts.uv.push(...g.attributes.uv.array);
    for (let i = 0; i < g.attributes.position.count; i++) parts.color.push(mat.color.r, mat.color.g, mat.color.b);
    g.dispose();
    mesh.parent?.remove(mesh);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(parts.position, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(parts.normal, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(parts.uv, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(parts.color, 3));
  m.mats = m.mats.filter((x) => !used.has(x));
  const mat = m.mat('#ffffff');
  mat.vertexColors = true;
  const merged = new THREE.Mesh(geo, mat);
  merged.castShadow = true;
  merged.userData.gear = true;
  pivot.add(merged);
}

/**
 * A held weapon in the hands: each of the 24 weapon types (and
 * `shield`) in the set of `item`, merged into one mesh per hand. Without an
 * item it draws today's look with `accent` on the guard (elves, summons, the
 * Wanderer's stand).
 */
export function attachWeapon(m: CharModel, kind: string, accent = '#ffd24a', item: SlotLook | null = null, element: string | null = null): void {
  if (!m.armR || !m.armL) return;
  const kit = new GearKit(m);
  const w = weaponLookOf(item, accent, element);
  if (kind === 'shield') {
    const s = m.pivot(m.armL, m.skin ? -0.18 : -0.14, m.skin ? -0.32 : -0.28, 0.05);
    m.guard = s;
    m.weaponParts.push(s);
    buildShield(kit, s, w);
  } else {
    const hand = m.pivot(m.armR, 0, m.handY, 0.04);
    const handL = m.pivot(m.armL, 0, m.handY, 0.04);
    m.weaponParts.push(hand, handL);
    m.handR = hand;
    m.handL = handL;
    buildWeapon(kit, hand, handL, kind, w);
  }
  kit.merge();
  if (kind !== 'shield') {
    m.reachR = reachOf(m.handR!);
    m.reachL = reachOf(m.handL!);
  }
}

/** How far a hand's weapon reaches along the hand's forward axis, tiles (the trail's tip, ). */
function reachOf(hand: THREE.Object3D): number {
  let r = 0;
  hand.updateMatrixWorld(true);
  const inv = hand.matrixWorld.clone().invert();
  const box = new THREE.Box3();
  const mat = new THREE.Matrix4();
  hand.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
    box.copy(mesh.geometry.boundingBox!).applyMatrix4(mat.multiplyMatrices(inv, mesh.matrixWorld));
    r = Math.max(r, box.max.z, -box.min.z);
  });
  return r;
}

/** The blocky body (Kenney's proportions) wearing its look's painted skin, with the armor's colors. Returns the torso pivot. */
function blockyBody(m: CharModel, look: HeroLook, regions?: ArmorRegions): THREE.Group {
  m.kind = 'humanoid';
  m.skin = acquireHeroSkin(look, regions);
  const skin = m.mat('#ffffff', { map: m.skin });
  const part = (id: RigPartId): THREE.Group => {
    const [x, y, z] = BLOCKY_RIG[id].pivot;
    const g = m.pivot(m.body, x, y, z);
    const mesh = new THREE.Mesh(rigGeometry(id), skin);
    mesh.castShadow = true;
    g.add(mesh);
    return g;
  };
  m.legL = part('legL');
  m.legR = part('legR');
  const torso = part('torso');
  m.armL = part('armL');
  m.armR = part('armR');
  m.head = part('head');
  m.height = 1.85;
  m.handY = -0.6;
  return torso;
}

/**
 * A hero (or townsperson): the blocky body with a skin painted from the look
 * and its armor (face, hair, outfit colors, class clothes, each armor slot's
 * set), then the 3D pieces on top, merged into one mesh per body part
 *: hair volume, headgear or the head armor, shoulders,
 * chest, legs, the class item and cape, and the weapon. Without `gear` every
 * slot draws as Uncommon, today's look (townsfolk, the creator).
 */
export function buildHero(look: HeroLook, weapon: string, low = false, gear: GearLook | null = null): CharModel {
  const m = new CharModel();
  m.trails = true;
  const regions = armorRegions(gear, look);
  const torso = blockyBody(m, look, regions);
  // the weapon in hand is the gear's item of that type (a decoy can be holding its hero's Special or Heavy)
  const held = gear ? ([gear.primary, gear.special, gear.heavy].find((s) => (s.type ?? SUPERS[s.item]?.type) === weapon) ?? null) : null;
  const element = held ? (held.element ?? SUPERS[held.item]?.element ?? null) : null;
  const hold = () => setHeldWeapon(m, weapon, look.accent, held, element, gear?.primary ?? null);
  if (low) {
    // at most 8 draw calls, the six body parts (their skin shows the armor) and one mesh per hand
    m.low = true;
    hold();
    return m;
  }
  const kit = new GearKit(m);
  dressHero(
    kit,
    {
      head: m.head!,
      torso,
      armL: m.armL!,
      armR: m.armR!,
      legL: m.legL!,
      legR: m.legR!,
      body: m.body,
      cape: () => (m.cape ??= m.pivot(m.body, 0, 1.24, -0.215)),
    },
    look,
    regions,
  );
  kit.merge();
  hold();
  return m;
}

// ---------------------------------------------------------------------------
// The Elven Host: one builder per base unit,
// in its Court's palette. Court variants share a model; only colors change.


interface CourtPalette {
  elfSkin: string;
  elfHair: string;
  /** Elf shirts and skeleton tabards. */
  cloth: string;
  armor: string;
  accent: string;
  elfEyes: string;
  bone: string;
  skeletonEyes: string;
  zombieSkin: string;
  zombieCloth: string;
  spiderBody: string;
  spiderLeg: string;
  spiderEyes: string;
}

/** Helper units (Court `none`) use Thorn's. */
const COURT_PALETTES: Record<Court, CourtPalette> = {
  thorn: { elfSkin: '#d8e0c0', elfHair: '#3a5a1a', cloth: '#3d6a2a', armor: '#5a3a1a', accent: '#a8322a', elfEyes: '#7aff6a', bone: '#d0ccb8', skeletonEyes: '#2a2a2a', zombieSkin: '#6a9a3a', zombieCloth: '#5a4a2a', spiderBody: '#3a3230', spiderLeg: '#2a2220', spiderEyes: '#e01010' },
  mire: { elfSkin: '#c8d4dc', elfHair: '#d8e8f0', cloth: '#2a5a6a', armor: '#3a4a5a', accent: '#8ad8ff', elfEyes: '#aaf0ff', bone: '#b8c8c4', skeletonEyes: '#8ad8ff', zombieSkin: '#5a8a7a', zombieCloth: '#2a3a4a', spiderBody: '#2e3a44', spiderLeg: '#222c34', spiderEyes: '#8ad8ff' },
  ember: { elfSkin: '#b8aaa0', elfHair: '#1a1a1a', cloth: '#6a1a1a', armor: '#2a2626', accent: '#ff7a1a', elfEyes: '#ffb02e', bone: '#8a8078', skeletonEyes: '#ff7a1a', zombieSkin: '#6a5040', zombieCloth: '#2a2020', spiderBody: '#1e1a1a', spiderLeg: '#141010', spiderEyes: '#ff7a1a' },
  sun: { elfSkin: '#e8cfa0', elfHair: '#f4e8c8', cloth: '#3a7ad8', armor: '#e8e4d8', accent: '#ffd24a', elfEyes: '#fff08a', bone: '#ece4cc', skeletonEyes: '#ffe84a', zombieSkin: '#b0986a', zombieCloth: '#8a7a5a', spiderBody: '#a8844a', spiderLeg: '#806030', spiderEyes: '#ffe84a' },
  high: { elfSkin: '#e0d8ec', elfHair: '#f0f0f8', cloth: '#3a1a5a', armor: '#1a1426', accent: '#a060ff', elfEyes: '#c060ff', bone: '#7a7488', skeletonEyes: '#c060ff', zombieSkin: '#7a6a8a', zombieCloth: '#2a1a3a', spiderBody: '#1a1426', spiderLeg: '#120e1a', spiderEyes: '#c060ff' },
};

/** The Rift Bosses' palette; the accent stands in for the element until the first shield. */
const RIFT_PALETTE: CourtPalette = { elfSkin: '#d8d8e8', elfHair: '#2a2a3a', cloth: '#4a4a6a', armor: '#2a2a3a', accent: '#a0a0c8', elfEyes: '#c8c8e8', bone: '#9a98a8', skeletonEyes: '#c8c8e8', zombieSkin: '#6a6a7a', zombieCloth: '#2a2a3a', spiderBody: '#2a2a3a', spiderLeg: '#1a1a26', spiderEyes: '#c8c8e8' };

const WOOD = '#8a5a2a';
const STEEL = '#d8dce6';
const GRIP = '#3a2a1a';
const IRON = '#4a4a52';
const WEB = '#e8e4d8';

// ---------------------------------------------------------------------------
// the Courts' war machines. Chrome and gunmetal, the Court's accent as their light;
// no machine explodes on death.

const MACHINE_CHROME = '#c8ccd8';
const MACHINE_GUNMETAL = '#3a3e4a';

/** A probe: a gunmetal sphere with a chrome ring, an eye of the Court's light, an antenna and two stub thrusters. */
function buildProbeDrone(m: CharModel, p: CourtPalette): void {
  m.kind = 'flyer';
  m.floatHeight = 1.7;
  const metal = m.mat(MACHINE_GUNMETAL);
  const chrome = m.mat(MACHINE_CHROME);
  const light = m.mat(p.accent, { emissive: p.accent });
  m.box(0.5, 0.42, 0.5, metal, m.body, 0, 1.0, 0);
  m.box(0.62, 0.08, 0.62, chrome, m.body, 0, 1.0, 0);
  m.box(0.2, 0.16, 0.06, light, m.body, 0, 1.04, 0.26);
  m.box(0.04, 0.3, 0.04, chrome, m.body, 0.12, 1.34, -0.08);
  m.glow = m.box(0.07, 0.07, 0.07, light, m.body, 0.12, 1.5, -0.08);
  for (const s of [-1, 1]) {
    const w = m.pivot(m.body, s * 0.3, 0.98, -0.05);
    m.box(0.12, 0.12, 0.26, chrome, w, s * 0.06, 0, 0);
    m.box(0.08, 0.08, 0.04, light, w, s * 0.06, 0, -0.14);
    m.wings.push(w);
  }
  m.height = 1.7;
}

/** A trooper: a slim chrome robot on the humanoid rig, a visor of the Court's light, a rifle held forward. */
function buildTrooperDroid(m: CharModel, p: CourtPalette): void {
  humanoid(m, { skin: MACHINE_CHROME, shirt: MACHINE_GUNMETAL, pants: MACHINE_GUNMETAL, boots: '#22252e', arms: MACHINE_CHROME, face: 'zombie', facePal: { S: MACHINE_CHROME, K: p.accent, D: MACHINE_GUNMETAL }, slim: true });
  const light = m.mat(p.accent, { emissive: p.accent });
  const chrome = m.mat(MACHINE_CHROME);
  m.box(0.56, 0.1, 0.1, light, m.head!, 0, 0.3, 0.27);
  m.box(0.46, 0.2, 0.3, chrome, m.body, 0, 1.18, 0.02);
  m.box(0.14, 0.1, 0.04, light, m.body, 0, 1.18, 0.18);
  const h = m.pivot(m.armR!, 0, m.handY, 0.04);
  m.box(0.1, 0.12, 0.62, m.mat('#22252e'), h, 0, 0.02, 0.24);
  m.box(0.06, 0.06, 0.2, light, h, 0, 0.04, 0.6);
  m.armPose = 'zombie';
}

/** A walker: a heavy chrome hull with a front plate of armor (Guarded), a gun pod on each side and four piston legs. */
function buildAssaultWalker(m: CharModel, p: CourtPalette): void {
  m.kind = 'quad';
  const metal = m.mat(MACHINE_GUNMETAL);
  const chrome = m.mat(MACHINE_CHROME);
  const light = m.mat(p.accent, { emissive: p.accent });
  m.box(1.1, 0.6, 1.2, metal, m.body, 0, 1.0, 0);
  m.box(1.2, 0.16, 1.0, chrome, m.body, 0, 1.38, -0.05);
  m.box(1.0, 0.6, 0.16, chrome, m.body, 0, 1.0, 0.68);
  const head = m.pivot(m.body, 0, 1.1, 0.8);
  m.head = head;
  m.box(0.5, 0.26, 0.24, metal, head, 0, 0.06, 0.06);
  m.box(0.36, 0.08, 0.04, light, head, 0, 0.08, 0.19);
  for (const s of [-1, 1]) {
    m.box(0.24, 0.24, 0.6, metal, m.body, s * 0.7, 1.08, 0.2);
    m.box(0.1, 0.1, 0.1, light, m.body, s * 0.7, 1.08, 0.52);
  }
  m.box(0.3, 0.2, 0.3, light, m.body, 0, 1.52, -0.25);
  quadLegs(m, 0.46, 0.7, 0.45, 0.2, 0.7, chrome);
  m.height = 1.8;
}

/** A turret: a squat chrome base dropped by a pod, a turning gunmetal head and a long barrel lit at its muzzle. */
function buildLaserTurret(m: CharModel, p: CourtPalette): void {
  m.kind = 'quad';
  const metal = m.mat(MACHINE_GUNMETAL);
  const chrome = m.mat(MACHINE_CHROME);
  const light = m.mat(p.accent, { emissive: p.accent });
  m.box(1.0, 0.24, 1.0, chrome, m.body, 0, 0.12, 0);
  m.box(0.5, 0.5, 0.5, metal, m.body, 0, 0.5, 0);
  m.box(1.04, 0.06, 1.04, light, m.body, 0, 0.26, 0);
  const head = m.pivot(m.body, 0, 0.9, 0);
  m.head = head;
  m.box(0.56, 0.36, 0.56, chrome, head, 0, 0, 0);
  m.box(0.14, 0.14, 0.9, metal, head, 0, 0.02, 0.6);
  m.box(0.18, 0.18, 0.08, light, head, 0, 0.02, 1.06);
  m.box(0.3, 0.06, 0.04, light, head, 0, 0.1, 0.29);
  m.height = 1.3;
}

/** A unit row's model: its base unit's builder in its Court's palette, at the row's scale. */
export function buildEnemy(row: { baseId: string; court: Court | 'none'; scale: number }): CharModel {
  const m = new CharModel();
  const p = COURT_PALETTES[row.court === 'none' ? 'thorn' : row.court];
  const court = row.court;
  switch (row.baseId) {
    case 'elf_archer':
    case 'elf_marksman':
    case 'elf_duelist':
    case 'elf_warden':
    case 'elf_mystic':
    case 'elf_captain':
    case 'elf_trapper':
    case 'elf_raiser':
    case 'elf_stormcaster':
    case 'elf_knight':
      buildElf(m, row.baseId, p, court === 'thorn');
      break;
    // the Courts' war machines, chrome and gunmetal with the Court's accent
    case 'probe_drone':
      buildProbeDrone(m, p);
      break;
    case 'trooper_droid':
      buildTrooperDroid(m, p);
      break;
    case 'assault_walker':
      buildAssaultWalker(m, p);
      break;
    case 'laser_turret':
      buildLaserTurret(m, p);
      break;
    case 'star_knight':
      // a Star Court officer on the elf rig: chrome armor over the Court's dark cloth
      buildElf(m, 'star_knight', { ...p, cloth: shade(p.cloth, -0.35), armor: MACHINE_CHROME }, false);
      m.height = 1.85;
      break;
    case 'skeleton_legionnaire':
    case 'skeleton_bowman':
    case 'skeleton_standard_bearer':
    case 'skeleton_siegebreaker':
    case 'skeleton_bombardier':
      buildSkeleton(m, row.baseId, p);
      break;
    case 'zombie':
    case 'zombie_spitter':
    case 'zombie_hulk':
      buildZombie(m, row.baseId, p);
      break;
    case 'zombie_crawler':
      buildCrawler(m, p);
      break;
    case 'spiderling':
    case 'spider':
    case 'web_spinner':
    case 'broodmother':
      buildSpider(m, row.baseId, p);
      break;
    case 'bramble_stag':
      buildStag(m);
      break;
    case 'bog_maw':
      buildMaw(m);
      break;
    case 'kiln':
      buildKiln(m);
      break;
    case 'storm_kite':
      buildKite(m);
      break;
    case 'obsidian_eye':
      buildEye(m);
      break;
    // the Tundra's creatures
    case 'rime_hound':
      buildHound(m);
      break;
    case 'frost_wisp':
      buildWisp(m);
      break;
    case 'shardback':
      buildShardback(m);
      break;
    case 'shardling':
      buildShardling(m);
      break;
    // the Glowcaps' creatures
    case 'sporeling':
      buildSporeling(m);
      break;
    case 'puffcap':
      buildPuffcap(m);
      break;
    case 'gloomcap_lurker':
      buildLurker(m);
      break;
    case 'egg_sac':
      m.kind = 'quad';
      m.box(0.8, 0.7, 0.8, m.mat(WEB), m.body, 0, 0.35, 0);
      m.box(0.4, 0.4, 0.4, m.mat(p.spiderEyes, { emissive: p.spiderEyes }), m.body, 0, 0.4, 0);
      m.box(1.2, 0.04, 1.2, m.mat(WEB, { transparent: true, opacity: 0.6 }), m.body, 0, 0.02, 0);
      m.height = 0.8;
      break;
    case 'forge_brazier':
      m.kind = 'quad';
      m.box(0.3, 0.6, 0.3, m.mat('#2a2626'), m.body, 0, 0.3, 0);
      m.box(0.8, 0.3, 0.8, m.mat('#2a2626'), m.body, 0, 0.75, 0);
      m.box(0.6, 0.15, 0.6, m.mat('#ff7a1a', { emissive: '#ff7a1a' }), m.body, 0, 0.95, 0);
      m.glow = m.box(0.3, 0.3, 0.3, m.mat('#ffd24a', { emissive: '#ffd24a' }), m.body, 0, 1.2, 0);
      m.height = 1.4;
      break;
    case 'wild_totem':
      // a carved post on a stone foot, gold bands and a glowing gold top
      m.kind = 'quad';
      m.box(0.9, 0.25, 0.9, m.mat('#6a6a6a'), m.body, 0, 0.125, 0);
      m.box(0.5, 1.3, 0.5, m.mat('#7a5230'), m.body, 0, 0.9, 0);
      m.box(0.56, 0.12, 0.56, m.mat('#e8b828', { emissive: '#8a6a10' }), m.body, 0, 0.6, 0);
      m.box(0.56, 0.12, 0.56, m.mat('#e8b828', { emissive: '#8a6a10' }), m.body, 0, 1.2, 0);
      m.box(0.7, 0.2, 0.7, m.mat('#7a5230'), m.body, 0, 1.6, 0);
      m.glow = m.box(0.36, 0.36, 0.36, m.mat('#ffd24a', { emissive: '#ffd24a' }), m.body, 0, 1.9, 0);
      m.height = 2.1;
      break;
    case 'wyrm_decoy':
      // the Sand Wyrm without its glowing storm sac, the tell
      buildWyrm(m, false);
      break;
    default:
      // the Training Dummy and the Shield Dummies: burlap on a post
      humanoid(m, { skin: '#c8a868', shirt: '#b8945a', pants: '#5a3e22', boots: '#5a3e22', arms: '#c8a868', face: 'zombie', facePal: { S: '#c8a868', K: '#3a2a1a', D: '#8a6a3a' } });
      m.armPose = 'zombie';
  }
  m.root.scale.setScalar(row.scale);
  return m;
}

/** Which class's clothes an elf's painted skin shows. */
const ELF_KIT: Record<string, HeroLook['kit']> = {
  elf_archer: 'ranger',
  elf_marksman: 'ranger',
  elf_trapper: 'ranger',
  elf_duelist: 'rogue',
  elf_warden: 'warrior',
  elf_captain: 'warrior',
  elf_knight: 'warrior',
  // the Star Court's officer
  star_knight: 'warrior',
  elf_mystic: 'mage',
  elf_raiser: 'mage',
  elf_stormcaster: 'mage',
  thorn_huntress: 'ranger',
  mire_sorceress: 'mage',
  ember_forgemaster: 'warrior',
  sun_lancer: 'warrior',
  high_king: 'warrior',
  star_regent: 'warrior',
  rift_knight: 'warrior',
  rift_sorcerer: 'mage',
};

/**
 * An elf on the hero rig: the painted skin of its kit in
 * its Court's colors, ears, slender limbs, then the unit's parts. Units of one
 * kit in one Court share a skin (the look is the cache key).
 */
function buildElf(m: CharModel, base: string, p: CourtPalette, thorn: boolean): void {
  const bare = base === 'elf_duelist';
  const look: HeroLook = {
    skin: p.elfSkin,
    hair: p.elfHair,
    shirt: p.cloth,
    pants: p.armor,
    boots: shade(p.armor, -0.3),
    accent: p.accent,
    eyes: p.elfEyes,
    face: thorn ? 'warpaint' : 'plain',
    hairStyle: bare ? 'long' : 'short',
    noHat: bare,
    kit: ELF_KIT[base],
    hat: 'hood',
    hatColor: p.cloth,
  };
  const torso = blockyBody(m, look);
  const hairKit = new GearKit(m);
  hair(hairKit, m.head!, look);
  hairKit.merge();
  const head = m.head!;
  const earMat = m.mat(p.elfSkin);
  // tips up, back and out: the elf rig's angles with the x and y signs flipped (its own values point the tips down and in)
  for (const s of [-1, 1]) m.box(0.07, 0.12, 0.3, earMat, head, s * 0.33, 0.34, -0.02).rotation.set(0.6, -s * 0.5, s * 0.35);
  for (const part of [torso, m.armL!, m.armR!, m.legL!, m.legR!]) part.scale.set(0.84, 1, 0.84);
  head.scale.set(0.94, 1, 0.94);

  const cloth = m.mat(p.cloth);
  const armor = m.mat(p.armor);
  const accent = m.mat(p.accent);
  const glowing = m.mat(p.accent, { emissive: p.accent });
  const hand = () => m.pivot(m.armR!, 0, m.handY, 0.04);
  const handL = () => m.pivot(m.armL!, 0, m.handY, 0.04);
  const hood = (deep = false) => {
    const c = deep ? m.mat(shade(p.cloth, -0.3)) : cloth;
    m.box(deep ? 0.64 : 0.62, deep ? 0.34 : 0.32, deep ? 0.64 : 0.62, c, head, 0, 0.46, 0);
    m.box(deep ? 0.64 : 0.62, deep ? 0.5 : 0.44, 0.1, c, head, 0, deep ? 0.24 : 0.26, -0.28);
  };
  const robe = () => {
    m.box(0.6, 0.46, 0.46, cloth, m.body, 0, 0.5, 0);
    m.box(0.62, 0.05, 0.48, accent, m.body, 0, 0.29, 0);
  };
  const staff = (tip: THREE.Material, shaft = WOOD) => {
    const h = hand();
    m.box(0.07, 0.07, 1.4, m.mat(shaft), h, 0, 0, 0.1);
    m.box(0.18, 0.18, 0.18, tip, h, 0, 0, 0.85);
  };
  const cape = () => {
    const c = m.pivot(m.body, 0, 1.24, -0.215);
    m.box(0.52, 0.85, 0.05, cloth, c, 0, -0.42, -0.02);
    m.cape = c;
  };
  const pauldrons = (w: number, h: number) => {
    for (const arm of [m.armL!, m.armR!]) m.box(w, h, w, armor, arm, 0, 0.06, 0);
  };
  switch (base) {
    case 'elf_archer':
      hood();
      bow(m, handL(), false);
      break;
    case 'elf_marksman':
      m.box(0.6, 0.08, 0.6, glowing, head, 0, 0.36, 0);
      bow(m, handL(), true);
      m.box(0.5, 0.55, 0.05, cloth, m.body, 0, 1.2, -0.22);
      break;
    case 'star_knight': {
      // a plasma blade of the Court's light, a chrome visor across the eyes, chrome pauldrons
      const h = hand();
      m.box(0.07, 0.07, 0.24, m.mat(MACHINE_GUNMETAL), h, 0, 0, 0.04);
      m.box(0.16, 0.05, 0.05, armor, h, 0, 0, 0.18);
      m.box(0.07, 0.05, 1.0, glowing, h, 0, 0, 0.72);
      m.box(0.56, 0.1, 0.08, glowing, head, 0, 0.28, 0.29);
      for (const s of [-1, 1]) m.box(0.34, 0.14, 0.38, armor, s < 0 ? m.armL! : m.armR!, 0, 0.08, 0);
      break;
    }
    case 'elf_duelist': {
      for (const h of [hand(), handL()]) {
        m.box(0.05, 0.05, 0.16, m.mat(GRIP), h, 0, 0, 0.05);
        m.box(0.05, 0.04, 0.75, m.mat(STEEL), h, 0, 0, 0.45).rotation.y = 0.15;
      }
      m.box(0.6, 0.1, 0.4, accent, m.body, 0, 0.72, 0);
      m.box(0.34, 0.12, 0.34, armor, m.armL!, 0, 0.06, 0);
      break;
    }
    case 'elf_warden': {
      const shield = m.pivot(m.armL!, -0.16, -0.3, 0.08);
      m.guard = shield;
      m.box(0.1, 1.0, 0.62, armor, shield, 0, 0, 0);
      m.box(0.12, 0.2, 0.2, accent, shield, -0.06, 0, 0);
      const h = hand();
      m.box(0.05, 0.05, 1.5, m.mat(WOOD), h, 0, 0, 0.35);
      m.box(0.08, 0.08, 0.26, m.mat(STEEL), h, 0, 0, 1.15);
      m.box(0.62, 0.3, 0.62, armor, head, 0, 0.47, 0);
      m.box(0.08, 0.22, 0.5, accent, head, 0, 0.68, 0);
      break;
    }
    case 'elf_mystic':
      hood();
      robe();
      staff(glowing);
      m.armPose = 'float';
      break;
    case 'elf_captain':
      m.box(0.62, 0.3, 0.62, armor, head, 0, 0.47, 0);
      m.box(0.1, 0.3, 0.5, accent, head, 0, 0.72, -0.05);
      m.box(0.64, 0.05, 0.64, m.mat(shade(p.armor, -0.3)), head, 0, 0.34, 0);
      pauldrons(0.36, 0.14);
      cape();
      attachWeapon(m, 'sword', p.accent);
      break;
    case 'elf_trapper':
      hood();
      // a pouch at the hip and a bundle of thorn snares in the left hand
      m.box(0.22, 0.2, 0.14, m.mat('#6a4a2a'), m.body, 0.24, 0.78, 0.18);
      m.box(0.18, 0.18, 0.42, m.mat('#5a6a2a'), handL(), 0, 0, 0.16);
      break;
    case 'elf_raiser':
      hood(true);
      robe();
      staff(m.mat(WEB), p.bone);
      break;
    case 'elf_stormcaster':
      // a tall headdress with a gold disc
      m.box(0.5, 0.5, 0.5, cloth, head, 0, 0.62, 0);
      m.box(0.36, 0.36, 0.05, m.mat('#ffd24a', { emissive: '#8a6a10' }), head, 0, 0.78, 0.26);
      robe();
      staff(glowing);
      break;
    case 'thorn_huntress': {
      // hood, longbow, cape, leaf pauldrons, an antler crown and a quiver
      hood();
      bow(m, handL(), true);
      cape();
      for (const arm of [m.armL!, m.armR!]) m.box(0.36, 0.14, 0.36, m.mat('#3d7a1e'), arm, 0, 0.06, 0);
      const bark = m.mat(WOOD);
      for (const s of [-1, 1]) {
        m.box(0.1, 0.5, 0.1, bark, head, s * 0.18, 0.7, 0).rotation.z = s * 0.4;
        m.box(0.08, 0.25, 0.08, bark, head, s * 0.36, 0.85, 0);
      }
      m.box(0.16, 0.46, 0.12, m.mat('#5a3a1a'), m.body, 0.1, 1.0, -0.27);
      break;
    }
    case 'mire_sorceress': {
      // an ice crown, robe, crystal staff and cape, floating
      const ice = m.mat('#aaf0ff', { emissive: '#aaf0ff' });
      for (const [x, z] of [
        [-0.2, -0.2],
        [0.2, -0.2],
        [-0.2, 0.2],
        [0.2, 0.2],
      ])
        m.box(0.1, 0.35, 0.1, ice, head, x, 0.7, z);
      robe();
      const h = hand();
      m.box(0.07, 0.07, 1.4, m.mat(WOOD), h, 0, 0, 0.1);
      m.box(0.3, 0.3, 0.3, m.mat('#8ad8ff', { emissive: '#8ad8ff' }), h, 0, 0, 0.9);
      m.box(0.4, 0.06, 0.4, accent, h, 0, 0, 0.9);
      cape();
      m.armPose = 'float';
      m.floatHeight = 0.4;
      break;
    }
    case 'ember_forgemaster': {
      // a horned helm, chest plate, pauldrons and a forge hammer
      m.box(0.62, 0.3, 0.62, armor, head, 0, 0.47, 0);
      const horn = m.mat('#d8d0c0');
      for (const s of [-1, 1]) m.box(0.1, 0.32, 0.1, horn, head, s * 0.36, 0.62, 0).rotation.z = s * 0.4;
      m.box(0.6, 0.5, 0.36, armor, m.body, 0, 0.95, 0.02);
      pauldrons(0.38, 0.16);
      const h = hand();
      m.box(0.08, 0.08, 1.2, m.mat(WOOD), h, 0, 0, 0.45);
      m.box(0.45, 0.35, 0.35, m.mat('#2a2626'), h, 0, 0, 1.1);
      m.box(0.46, 0.36, 0.06, m.mat('#ff7a1a', { emissive: '#ff7a1a' }), h, 0, 0, 1.3);
      break;
    }
    case 'sun_lancer': {
      // a sun helm with an upright crest disc, a lance, a round shield, cape and pauldron
      m.box(0.62, 0.3, 0.62, m.mat('#e8e4d8'), head, 0, 0.47, 0);
      m.box(0.7, 0.06, 0.7, m.mat('#ffd24a'), head, 0, 0.6, -0.3).rotation.x = Math.PI / 2;
      m.box(0.08, 0.3, 0.08, m.mat('#e8e4d8'), head, 0, 0.75, 0);
      const h = hand();
      m.box(0.07, 0.07, 2.0, m.mat('#e8e4d8'), h, 0, 0, 0.6);
      m.box(0.12, 0.12, 0.45, m.mat('#ffe84a', { emissive: '#ffe84a' }), h, 0, 0, 1.8);
      m.box(0.3, 0.06, 0.06, m.mat('#ffd24a'), h, 0, 0, 0.1);
      const shield = m.pivot(m.armL!, -0.16, -0.3, 0.08);
      m.box(0.08, 0.6, 0.6, m.mat('#ffd24a'), shield, 0, 0, 0);
      m.box(0.1, 0.16, 0.16, m.mat('#e8e4d8'), shield, -0.05, 0, 0);
      cape();
      m.box(0.38, 0.15, 0.38, armor, m.armR!, 0, 0.06, 0);
      break;
    }
    case 'star_regent': {
      // the Star Court's ruler: a chrome crown of four lit spires, a visor, chrome pauldrons,
      // a long dark cape and a plasma greatblade
      const chrome = m.mat(MACHINE_CHROME);
      m.box(0.64, 0.1, 0.64, chrome, head, 0, 0.6, 0);
      for (const [x, z] of [
        [-0.25, -0.25],
        [0.25, -0.25],
        [-0.25, 0.25],
        [0.25, 0.25],
      ])
        m.box(0.07, 0.3, 0.07, glowing, head, x, 0.78, z);
      m.box(0.56, 0.1, 0.08, glowing, head, 0, 0.28, 0.29);
      pauldrons(0.4, 0.16);
      const c = m.pivot(m.body, 0, 1.24, -0.215);
      m.box(0.62, 1.15, 0.05, cloth, c, 0, -0.57, -0.02);
      m.cape = c;
      const h = hand();
      m.box(0.08, 0.08, 0.3, m.mat(MACHINE_GUNMETAL), h, 0, 0, 0.04);
      m.box(0.3, 0.06, 0.06, chrome, h, 0, 0, 0.2);
      m.box(0.1, 0.06, 1.5, glowing, h, 0, 0, 0.98);
      m.box(0.24, 0.24, 0.12, glowing, m.body, 0, 1.0, 0.22);
      break;
    }
    case 'high_king': {
      // a crown, pauldrons, a long cape, a claymore and a glow in the chest
      const silver = m.mat('#c8c8d8');
      m.box(0.64, 0.1, 0.64, silver, head, 0, 0.6, 0);
      for (const [x, z] of [
        [-0.25, -0.25],
        [0.25, -0.25],
        [-0.25, 0.25],
        [0.25, 0.25],
      ])
        m.box(0.08, 0.25, 0.08, silver, head, x, 0.75, z);
      pauldrons(0.38, 0.15);
      const c = m.pivot(m.body, 0, 1.24, -0.215);
      m.box(0.6, 1.1, 0.05, cloth, c, 0, -0.55, -0.02);
      m.cape = c;
      attachWeapon(m, 'claymore', p.accent);
      m.box(0.2, 0.2, 0.2, m.mat('#c060ff', { emissive: '#c060ff' }), m.body, 0, 1.0, 0.2);
      break;
    }
    case 'rift_knight': {
      // a full helm, pauldrons, cape, claymore, a chest crystal and two shards in the element's color
      m.box(0.62, 0.34, 0.62, armor, head, 0, 0.47, 0);
      m.box(0.56, 0.3, 0.06, m.mat(shade(p.armor, -0.3)), head, 0, 0.2, 0.3);
      m.box(0.08, 0.26, 0.55, accent, head, 0, 0.72, 0);
      pauldrons(0.38, 0.15);
      cape();
      attachWeapon(m, 'claymore', p.accent);
      m.elementParts.push(m.box(0.2, 0.2, 0.2, m.mat(p.accent, { emissive: p.accent }), m.body, 0, 1.0, 0.2));
      const ring = m.pivot(m.body, 0, 1.9, 0);
      for (const s of [-1, 1]) m.elementParts.push(m.box(0.16, 0.3, 0.16, m.mat(p.accent, { emissive: p.accent }), ring, s * 0.7, 0, 0));
      m.glow = ring;
      break;
    }
    case 'rift_sorcerer': {
      // hood, robe, a ringed staff and three shards in the element's color
      hood();
      robe();
      const h = hand();
      m.box(0.07, 0.07, 1.4, m.mat(p.armor), h, 0, 0, 0.1);
      m.elementParts.push(m.box(0.22, 0.22, 0.22, m.mat(p.accent, { emissive: p.accent }), h, 0, 0, 0.85));
      m.box(0.34, 0.05, 0.34, accent, h, 0, 0, 0.85);
      const ring = m.pivot(m.body, 0, 1.7, 0);
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        m.elementParts.push(m.box(0.16, 0.16, 0.16, m.mat(p.accent, { emissive: p.accent }), ring, Math.sin(a) * 0.7, 0, Math.cos(a) * 0.7));
      }
      m.glow = ring;
      m.armPose = 'float';
      break;
    }
    case 'elf_knight':
      // full helm with a faceplate and crest
      m.box(0.62, 0.34, 0.62, armor, head, 0, 0.47, 0);
      m.box(0.56, 0.3, 0.06, m.mat(shade(p.armor, -0.3)), head, 0, 0.2, 0.3);
      m.box(0.08, 0.26, 0.55, accent, head, 0, 0.72, 0);
      pauldrons(0.38, 0.15);
      attachWeapon(m, 'claymore', p.accent);
      cape();
      break;
  }
}

/** A bow in the left hand: two limbs, a grip and a string. */
function bow(m: CharModel, h: THREE.Object3D, long: boolean): void {
  const wood = m.mat(WOOD);
  const limb = long ? 0.55 : 0.42;
  const y = long ? 0.33 : 0.26;
  m.box(0.06, limb, 0.07, wood, h, 0, y, 0.1).rotation.x = -0.25;
  m.box(0.07, 0.16, 0.08, wood, h, 0, 0, 0.12);
  m.box(0.06, limb, 0.07, wood, h, 0, -y, 0.1).rotation.x = 0.25;
  m.box(0.015, long ? 1.1 : 0.86, 0.015, m.mat('#e8e8e8'), h, 0, 0, 0.02);
}

function buildSkeleton(m: CharModel, base: string, p: CourtPalette): void {
  humanoid(m, {
    skin: p.bone,
    shirt: p.cloth,
    pants: p.bone,
    boots: shade(p.bone, -0.3),
    arms: p.bone,
    face: 'skeleton',
    facePal: { S: p.bone, K: p.skeletonEyes },
    slim: true,
    width: base === 'skeleton_siegebreaker' ? 1.4 : base === 'bone_colossus' ? 1.5 : base === 'bone_warchief' ? 1.3 : 1,
  });
  const head = m.head!;
  const hand = () => m.pivot(m.armR!, 0, m.handY, 0.04);
  switch (base) {
    case 'skeleton_legionnaire': {
      m.box(0.6, 0.22, 0.6, m.mat('#6a6a72'), head, 0, 0.6, 0);
      const h = hand();
      m.box(0.05, 0.05, 0.16, m.mat(GRIP), h, 0, 0, 0.05);
      m.box(0.08, 0.04, 0.6, m.mat(STEEL), h, 0, 0, 0.42);
      m.box(0.06, 0.36, 0.36, m.mat(p.cloth), m.armL!, -0.14, -0.3, 0.05);
      break;
    }
    case 'skeleton_bowman':
      bow(m, m.pivot(m.armL!, 0, m.handY, 0.04), false);
      break;
    case 'skeleton_standard_bearer':
      // on the body, not the hand, so it does not swing
      m.box(0.07, 2.2, 0.07, m.mat(WOOD), m.body, 0.3, 1.3, 0.1);
      m.box(0.5, 0.7, 0.04, m.mat(p.cloth), m.body, 0.56, 2.0, 0.1);
      m.box(0.18, 0.18, 0.18, m.mat(p.accent, { emissive: p.accent }), m.body, 0.3, 2.45, 0.1);
      break;
    case 'skeleton_siegebreaker': {
      const h = hand();
      m.box(0.08, 0.08, 1.3, m.mat(WOOD), h, 0, 0, 0.4);
      m.box(0.5, 0.38, 0.38, m.mat(IRON), h, 0, 0, 1.05);
      m.box(0.64, 0.32, 0.64, m.mat(IRON), head, 0, 0.5, 0);
      const bone = m.mat(p.bone);
      for (const s of [-1, 1]) m.box(0.1, 0.3, 0.1, bone, head, s * 0.36, 0.65, 0).rotation.z = s * 0.4;
      break;
    }
    case 'bone_warchief': {
      // the Siegebreaker's horned helm, an axe, a back banner and one pauldron
      m.box(0.64, 0.32, 0.64, m.mat(IRON), head, 0, 0.5, 0);
      const bone = m.mat(p.bone);
      for (const s of [-1, 1]) m.box(0.1, 0.3, 0.1, bone, head, s * 0.36, 0.65, 0).rotation.z = s * 0.4;
      const h = hand();
      m.box(0.07, 0.07, 1.1, m.mat(WOOD), h, 0, 0, 0.35);
      m.box(0.08, 0.5, 0.4, m.mat(STEEL), h, 0, 0, 0.85);
      m.box(0.06, 1.0, 0.06, m.mat(WOOD), m.body, 0, 1.6, -0.25);
      m.box(0.4, 0.5, 0.04, m.mat(p.cloth), m.body, 0, 1.85, -0.29);
      m.box(0.38, 0.15, 0.38, m.mat(IRON), m.armR!, 0, 0.06, 0);
      break;
    }
    case 'skeleton_bombardier':
      // a satchel of pots, and a glowing one in the right hand
      m.box(0.3, 0.3, 0.16, m.mat(shade(p.cloth, -0.3)), m.body, -0.34, 0.8, 0.06);
      m.box(0.24, 0.24, 0.24, m.mat(p.accent, { emissive: p.accent }), hand(), 0, 0, 0.12);
      break;
  }
}

function buildZombie(m: CharModel, base: string, p: CourtPalette): void {
  humanoid(m, {
    skin: p.zombieSkin,
    shirt: p.zombieCloth,
    pants: shade(p.zombieCloth, -0.25),
    boots: shade(p.zombieCloth, -0.45),
    arms: p.zombieSkin,
    face: 'zombie',
    facePal: { S: p.zombieSkin, K: '#101010', D: shade(p.zombieSkin, -0.4) },
    width: base === 'zombie_hulk' ? 1.5 : base === 'grave_amalgam' || base === 'bog_giant' ? 1.6 : 1,
  });
  m.armPose = 'zombie';
  if (base === 'zombie_spitter' || base === 'bog_giant') m.box(0.6, 0.4, 0.42, m.mat(shade(p.zombieSkin, 0.15)), m.body, 0, 0.8, 0.08);
  if (base === 'grave_amalgam') {
    // two skeletal arms on the back, a skull cluster, spare bones and a crystal in the element's color
    const bone = m.mat(p.bone);
    for (const s of [-1, 1]) {
      const arm = m.pivot(m.body, s * 0.35, 1.5, -0.3);
      arm.rotation.set(-0.5, 0, s * 0.6);
      m.box(0.2, 0.8, 0.2, bone, arm, 0, 0.4, 0);
      m.box(0.18, 0.18, 0.18, bone, arm, 0, 0.85, 0);
    }
    for (const [x, y] of [
      [-0.2, 1.75],
      [0.18, 1.8],
      [0, 2.05],
    ])
      m.box(0.3, 0.3, 0.3, bone, m.body, x, y, -0.25);
    for (const s of [-1, 1]) m.box(0.08, 0.5, 0.08, bone, m.body, s * 0.3, 1.0, 0.28).rotation.z = s * 0.6;
    m.elementParts.push(m.box(0.24, 0.24, 0.24, m.mat(p.accent, { emissive: p.accent }), m.body, 0, 1.15, 0.27));
  }
  if (base === 'zombie_hulk') {
    m.box(0.8, 0.4, 0.5, m.mat(p.zombieSkin), m.body, 0, 1.35, -0.12);
    m.box(0.3, 0.1, 0.3, m.mat(IRON), m.armR!, 0, -0.35, 0);
  }
}

/** Torso, head and two dragging arms, animated as legs. */
function buildCrawler(m: CharModel, p: CourtPalette): void {
  m.kind = 'quad';
  m.box(0.5, 0.34, 0.6, m.mat(p.zombieCloth), m.body, 0, 0.32, 0);
  const head = m.pivot(m.body, 0, 0.42, 0.38);
  m.head = head;
  m.box(0.44, 0.44, 0.44, m.headMats(p.zombieSkin, 'zombie', { S: p.zombieSkin, K: '#101010', D: shade(p.zombieSkin, -0.4) }), head, 0, 0, 0);
  const skin = m.mat(p.zombieSkin);
  for (const s of [-1, 1]) {
    const arm = m.pivot(m.body, s * 0.22, 0.42, 0.25);
    m.box(0.16, 0.4, 0.16, skin, arm, 0, -0.2, 0);
    m.box(0.15, 0.12, 0.15, skin, arm, 0, -0.42, 0);
    m.legs.push(arm);
  }
  m.height = 0.8;
}

function buildSpider(m: CharModel, base: string, p: CourtPalette): void {
  m.kind = 'spider';
  const bm = m.mat(p.spiderBody);
  if (base === 'web_spinner') {
    m.box(1.0, 0.7, 1.2, bm, m.body, 0, 0.65, -0.6);
    m.box(0.2, 0.2, 0.2, m.mat(WEB), m.body, 0, 0.6, -1.25);
  } else m.box(0.9, 0.55, 1.0, bm, m.body, 0, 0.6, -0.55);
  m.box(0.5, 0.4, 0.5, bm, m.body, 0, 0.55, 0.1);
  const head = m.pivot(m.body, 0, 0.55, 0.45);
  m.head = head;
  m.box(0.6, 0.5, 0.45, m.headMats(p.spiderBody, 'spider', { S: p.spiderBody, R: p.spiderEyes }), head, 0, 0, 0);
  const legMat = m.mat(p.spiderLeg);
  for (let i = 0; i < 8; i++) {
    const side = i < 4 ? 1 : -1;
    const k = i % 4;
    const leg = m.pivot(m.body, side * 0.25, 0.6, 0.25 - k * 0.22);
    leg.userData.baseY = side * (0.6 - k * 0.4);
    leg.userData.baseZ = side * -0.35;
    m.box(1.0, 0.1, 0.1, legMat, leg, side * 0.5, -0.12, 0).rotation.z = side * -0.3;
    m.legs.push(leg);
  }
  if (base === 'broodmother') {
    m.box(0.7, 0.5, 0.7, m.mat(WEB), m.body, 0, 0.95, -0.55);
    m.box(0.36, 0.36, 0.36, m.mat(p.spiderEyes, { emissive: p.spiderEyes }), m.body, 0, 1.05, -0.55);
  }
  m.height = 1.0;
}

/** Four legs pushed in the order the `quad` gait pairs them (front-left with back-right). */
function quadLegs(m: CharModel, x: number, y: number, z: number, w: number, h: number, mat: THREE.Material): void {
  for (const [sx, sz] of [
    [-1, 1],
    [1, 1],
    [-1, -1],
    [1, -1],
  ]) {
    const leg = m.pivot(m.body, sx * x, y, sz * z);
    m.box(w, h, w, mat, leg, 0, -h / 2, 0);
    m.legs.push(leg);
  }
}

function buildStag(m: CharModel): void {
  m.kind = 'quad';
  const bark = m.mat('#5a3a1a');
  const leaf = m.mat('#3d7a1e');
  m.box(0.6, 0.6, 1.2, bark, m.body, 0, 0.95, 0);
  m.box(0.3, 0.5, 0.3, leaf, m.body, 0, 1.3, 0.5).rotation.x = -0.4;
  const head = m.pivot(m.body, 0, 1.55, 0.7);
  m.head = head;
  m.box(0.34, 0.34, 0.5, m.headMats('#5a3a1a', 'stag', { S: '#5a3a1a', G: '#7aff6a', K: '#101010' }), head, 0, 0, 0);
  for (const s of [-1, 1]) {
    m.box(0.08, 0.6, 0.08, bark, head, s * 0.14, 0.45, -0.05).rotation.z = s * 0.5;
    m.box(0.06, 0.3, 0.06, leaf, head, s * 0.32, 0.65, 0.05).rotation.z = -s * 0.4;
  }
  quadLegs(m, 0.2, 0.7, 0.4, 0.14, 0.7, bark);
  const thorn = m.mat('#a8322a');
  for (const z of [-0.2, 0.2]) m.box(0.08, 0.2, 0.08, thorn, m.body, 0, 1.3, z);
  m.height = 2.0;
}

/** A pale wolf of the snow, ice spikes down its back, frost-blue eyes. */
function buildHound(m: CharModel): void {
  m.kind = 'quad';
  const fur = m.mat('#d8e2ec');
  const dark = m.mat('#8a9cb0');
  const ice = m.mat('#8ad8ff', { emissive: '#4a9ad8' });
  m.box(0.5, 0.5, 1.1, fur, m.body, 0, 0.8, 0);
  m.box(0.52, 0.18, 0.9, dark, m.body, 0, 1.08, -0.05);
  const head = m.pivot(m.body, 0, 1.0, 0.62);
  m.head = head;
  m.box(0.4, 0.36, 0.36, fur, head, 0, 0, 0);
  m.box(0.22, 0.18, 0.3, dark, head, 0, -0.06, 0.3);
  const eye = m.mat('#aaf0ff', { emissive: '#aaf0ff' });
  for (const s of [-1, 1]) {
    m.box(0.08, 0.08, 0.04, eye, head, s * 0.12, 0.06, 0.19);
    m.box(0.1, 0.16, 0.06, dark, head, s * 0.14, 0.24, -0.06);
  }
  for (const z of [-0.3, 0, 0.3]) m.box(0.1, 0.22, 0.1, ice, m.body, 0, 1.25, z).rotation.x = -0.3;
  m.box(0.12, 0.12, 0.45, fur, m.body, 0, 0.95, -0.7).rotation.x = 0.5;
  quadLegs(m, 0.18, 0.6, 0.38, 0.13, 0.6, dark);
  m.height = 1.3;
}
/** A floating shard of ice in a cold glow, two fins of frost; it wards elves and shoots chilling orbs. */
function buildWisp(m: CharModel): void {
  m.kind = 'flyer';
  m.floatHeight = 1.6;
  const ice = m.mat('#bfe6ff', { emissive: '#5ab4f0' });
  m.box(0.4, 0.6, 0.4, ice, m.body, 0, 1.0, 0).rotation.y = Math.PI / 4;
  m.box(0.24, 0.24, 0.24, m.mat('#ffffff', { emissive: '#ffffff' }), m.body, 0, 1.0, 0.12);
  m.box(0.16, 0.3, 0.16, ice, m.body, 0, 0.55, 0).rotation.y = Math.PI / 4;
  const fin = m.mat('#e8f8ff', { transparent: true, opacity: 0.7 });
  for (const s of [-1, 1]) {
    const w = m.pivot(m.body, s * 0.15, 1.05, 0);
    m.box(0.45, 0.24, 0.03, fin, w, s * 0.25, 0, 0);
    m.wings.push(w);
  }
  m.height = 1.6;
}
/** A heavy beast under plates of blue ice; its front is Guarded, and it splits into Shardlings when it falls. */
function buildShardback(m: CharModel): void {
  m.kind = 'quad';
  const hide = m.mat('#4a5a6a');
  const plate = m.mat('#6aaaf0', { emissive: '#1a4a7a' });
  m.box(1.1, 0.7, 1.3, hide, m.body, 0, 0.75, 0);
  m.box(1.2, 0.3, 1.1, plate, m.body, 0, 1.2, -0.05);
  m.box(0.9, 0.5, 0.2, plate, m.body, 0, 0.9, 0.72);
  for (const [x, z] of [
    [-0.35, -0.3],
    [0.35, -0.3],
    [0, 0.1],
  ])
    m.box(0.22, 0.5, 0.22, plate, m.body, x, 1.55, z).rotation.z = x * 0.6;
  const head = m.pivot(m.body, 0, 0.7, 0.85);
  m.head = head;
  m.box(0.6, 0.4, 0.4, hide, head, 0, 0, 0.1);
  const eye = m.mat('#aaf0ff', { emissive: '#aaf0ff' });
  for (const s of [-1, 1]) m.box(0.1, 0.1, 0.05, eye, head, s * 0.18, 0.08, 0.31);
  quadLegs(m, 0.42, 0.45, 0.45, 0.24, 0.45, hide);
  m.height = 1.8;
}
/** A small six-legged shard of ice, quick and fragile. */
function buildShardling(m: CharModel): void {
  m.kind = 'spider';
  const ice = m.mat('#8ac8f0', { emissive: '#2a6aa8' });
  m.box(0.7, 0.5, 0.8, ice, m.body, 0, 0.55, -0.2).rotation.y = Math.PI / 4;
  const head = m.pivot(m.body, 0, 0.55, 0.35);
  m.head = head;
  m.box(0.4, 0.3, 0.3, m.mat('#4a6a8a'), head, 0, 0, 0);
  m.box(0.3, 0.08, 0.05, m.mat('#aaf0ff', { emissive: '#aaf0ff' }), head, 0, 0.05, 0.16);
  const legMat = m.mat('#4a6a8a');
  for (let i = 0; i < 6; i++) {
    const side = i < 3 ? 1 : -1;
    const k = i % 3;
    const leg = m.pivot(m.body, side * 0.25, 0.55, 0.2 - k * 0.3);
    leg.userData.baseY = side * (0.5 - k * 0.5);
    leg.userData.baseZ = side * -0.35;
    m.box(0.8, 0.1, 0.1, legMat, leg, side * 0.4, -0.12, 0).rotation.z = side * -0.3;
    m.legs.push(leg);
  }
  m.height = 0.9;
}
/** A small pale walker under a glowing magenta cap; it leaves a spore patch where it falls. */
function buildSporeling(m: CharModel): void {
  humanoid(m, { skin: '#e8dcc8', shirt: '#c8b8a0', pants: '#9a8a78', boots: '#6a5a4a', arms: '#e8dcc8', face: 'zombie', facePal: { S: '#e8dcc8', K: '#2a1a2a', D: '#9a7a9a' }, slim: true });
  m.armPose = 'zombie';
  m.box(1.0, 0.3, 1.0, m.mat('#8a1a72', { emissive: '#6a1058' }), m.head!, 0, 0.66, 0);
  m.box(0.5, 0.06, 0.5, m.mat('#ff9ae0', { emissive: '#ff9ae0' }), m.head!, 0, 0.83, 0);
}
/** A squat puffball on root legs that lobs spore bombs, and burrows away from a hero who comes close. */
function buildPuffcap(m: CharModel): void {
  m.kind = 'quad';
  const stem = m.mat('#d8ccb8');
  m.box(0.6, 0.5, 0.6, stem, m.body, 0, 0.5, 0);
  const cap = m.pivot(m.body, 0, 0.95, 0);
  m.head = cap;
  m.box(1.2, 0.7, 1.2, m.mat('#6a3a7a'), cap, 0, 0.2, 0);
  m.box(0.4, 0.18, 0.4, m.mat('#ff5ad0', { emissive: '#ff5ad0' }), cap, 0, 0.62, 0);
  const spot = m.mat('#c8fff4', { emissive: '#5affd8' });
  m.box(0.16, 0.16, 0.04, spot, cap, -0.3, 0.3, 0.61);
  m.box(0.16, 0.16, 0.04, spot, cap, 0.28, 0.1, 0.61);
  quadLegs(m, 0.32, 0.3, 0.32, 0.12, 0.3, m.mat('#8a7a68'));
  m.height = 1.6;
}
/** A hunched figure under a dark glowing cap, long clawed arms; it stands as one of the mushrooms until a hero comes near. */
function buildLurker(m: CharModel): void {
  humanoid(m, { skin: '#3a5a58', shirt: '#2a3a3a', pants: '#1e2a2a', boots: '#14201e', arms: '#3a5a58', face: 'zombie', facePal: { S: '#3a5a58', K: '#5affd8', D: '#1e2a2a' } });
  m.armPose = 'zombie';
  m.box(1.1, 0.34, 1.1, m.mat('#0e3a38', { emissive: '#0a4a46' }), m.head!, 0, 0.68, 0);
  const claw = m.mat('#c8fff4', { emissive: '#3ae8dc' });
  m.box(0.08, 0.3, 0.08, claw, m.armL!, 0, -0.66, 0.06);
  m.box(0.08, 0.3, 0.08, claw, m.armR!, 0, -0.66, 0.06);
}
function buildMaw(m: CharModel): void {
  m.kind = 'quad';
  const hide = m.mat('#3a4a3a');
  const teeth = m.mat(WEB);
  m.box(1.2, 0.7, 1.0, hide, m.body, 0, 0.45, 0);
  const jaw = m.pivot(m.body, 0, 0.25, 0.45);
  m.head = jaw;
  m.jaw = jaw;
  m.box(1.1, 0.22, 0.7, m.mat('#2a362a'), jaw, 0, -0.05, 0.2);
  m.box(1.0, 0.1, 0.06, teeth, m.body, 0, 0.15, 0.5);
  m.box(0.9, 0.08, 0.06, teeth, jaw, 0, 0.08, 0.52);
  const eye = m.mat('#aaf0ff', { emissive: '#aaf0ff' });
  for (const s of [-1, 1]) m.box(0.14, 0.14, 0.14, eye, m.body, s * 0.3, 0.85, 0.3);
  for (const s of [-1, 1]) {
    const flipper = m.pivot(m.body, s * 0.6, 0.2, 0.1);
    m.box(0.5, 0.1, 0.3, hide, flipper, 0, 0, 0);
    m.legs.push(flipper);
  }
  m.height = 1.0;
}

/**
 * The Sand Wyrm, kind `wyrm`: four sand segments standing up as a
 * column, the head and jaw on top, two spikes, and the glowing storm sac on
 * its back, which only the real Wyrm has (its decoys, ).
 */
/** A wyrm's colors: the Sand Wyrm's, the Rootwyrm's of rotted wood with glowing caps. */
interface WyrmLook {
  body: string;
  jaw: string;
  spike: string;
  eye: string;
  caps: boolean;
}
const SAND_WYRM: WyrmLook = { body: '#c8a060', jaw: '#a8844a', spike: '#806030', eye: '#ffe84a', caps: false };
const ROOTWYRM: WyrmLook = { body: '#a8865a', jaw: '#6a4e34', spike: '#3a2a1e', eye: '#5affd8', caps: true };

function buildWyrm(m: CharModel, sac: boolean, look: WyrmLook = SAND_WYRM): void {
  m.kind = 'wyrm';
  const sand = m.mat(look.body);
  for (const [w, h, d, y, z] of [
    [1.1, 1.0, 1.0, 0.5, -0.3],
    [1.0, 0.9, 0.9, 1.3, -0.15],
    [0.9, 0.85, 0.85, 2.05, 0],
    [0.8, 0.8, 0.8, 2.75, 0.15],
  ]) {
    const seg = m.pivot(m.body, 0, y, z);
    m.box(w, h, d, sand, seg, 0, 0, 0);
    m.legs.push(seg);
  }
  const head = m.pivot(m.body, 0, 3.45, 0.35);
  m.head = head;
  m.box(1.0, 0.8, 1.2, m.headMats(look.body, 'wyrm', { S: look.body, G: look.eye, K: '#101010', W: '#e8e4d8' }), head, 0, 0, 0);
  const jaw = m.pivot(head, 0, -0.45, 0.1);
  m.jaw = jaw;
  m.box(0.9, 0.25, 1.0, m.mat(look.jaw), jaw, 0, 0, 0);
  const spike = m.mat(look.spike);
  for (const s of [-1, 1]) m.box(0.15, 0.5, 0.15, spike, head, s * 0.3, 0.55, -0.2);
  if (sac) m.box(0.5, 0.5, 0.5, m.mat('#ffe84a', { emissive: '#ffe84a' }), m.body, 0, 1.3, -0.65);
  if (look.caps) {
    // glowing caps grown on its back, teal and magenta
    const teal = m.mat('#14908a', { emissive: '#0a6a66' });
    const mag = m.mat('#8a1a72', { emissive: '#6a1058' });
    for (const [i, y, z] of [
      [0, 1.0, -0.8],
      [1, 1.7, -0.6],
      [0, 2.4, -0.45],
    ] as const)
      m.box(0.7, 0.18, 0.7, i ? mag : teal, m.body, 0, y, z);
  }
  m.height = 3.9;
}

// ---------------------------------------------------------------------------
// the Star Siege's bosses (each within the boss cap of 24 meshes)

const CORE_DRILL: WyrmLook = { body: '#8a8e98', jaw: '#3a3e4a', spike: '#c8ccd8', eye: '#ffb040', caps: false };

/** A drill on the wyrm's head: three chrome rings narrowing to a glowing point. */
function drillHead(m: CharModel, glow: string): void {
  const chrome = m.mat(MACHINE_CHROME);
  for (const [i, s] of [1.1, 0.8, 0.5].entries()) m.box(s, s, 0.3, chrome, m.head!, 0, 0, 0.7 + i * 0.3).rotation.z = i * 0.4;
  m.box(0.22, 0.22, 0.3, m.mat(glow, { emissive: glow }), m.head!, 0, 0, 1.6);
}

/** The Siege Walker: a four-legged war machine, a chrome hull with a cockpit, twin cannons and a red sensor bar. */
function buildSiegeWalker(m: CharModel): void {
  m.kind = 'quad';
  const metal = m.mat(MACHINE_GUNMETAL);
  const chrome = m.mat(MACHINE_CHROME);
  const red = m.mat('#ff3a2a', { emissive: '#ff3a2a' });
  m.box(1.6, 0.8, 1.8, metal, m.body, 0, 1.6, 0);
  m.box(1.7, 0.2, 1.6, chrome, m.body, 0, 2.08, -0.1);
  m.box(1.2, 0.5, 0.2, chrome, m.body, 0, 1.6, 0.95);
  const head = m.pivot(m.body, 0, 1.8, 0.9);
  m.head = head;
  m.box(0.8, 0.5, 0.6, chrome, head, 0, 0.1, 0.2);
  m.box(0.6, 0.12, 0.05, red, head, 0, 0.16, 0.52);
  for (const s of [-1, 1]) {
    m.box(0.3, 0.3, 1.2, metal, m.body, s * 0.95, 1.7, 0.4);
    m.box(0.18, 0.18, 0.1, red, m.body, s * 0.95, 1.7, 1.02);
  }
  m.box(0.4, 0.3, 0.4, red, m.body, 0, 2.3, -0.4);
  quadLegs(m, 0.7, 1.2, 0.8, 0.32, 1.2, chrome);
  m.height = 2.6;
}

/** The Hover Tank: a wide gunmetal hull floating on glowing pads, a turning turret and a long barrel. */
function buildHoverTank(m: CharModel): void {
  m.kind = 'quad';
  const metal = m.mat(MACHINE_GUNMETAL);
  const chrome = m.mat(MACHINE_CHROME);
  const glow = m.mat('#7ad8ff', { emissive: '#7ad8ff' });
  m.box(2.0, 0.6, 2.4, metal, m.body, 0, 1.0, 0);
  m.box(1.8, 0.2, 2.2, chrome, m.body, 0, 1.38, 0);
  for (const [x, z] of [[-0.8, -0.9], [0.8, -0.9], [-0.8, 0.9], [0.8, 0.9]]) m.box(0.5, 0.12, 0.5, glow, m.body, x, 0.64, z);
  const head = m.pivot(m.body, 0, 1.7, 0);
  m.head = head;
  m.box(1.1, 0.5, 1.1, chrome, head, 0, 0, -0.1);
  m.box(0.22, 0.22, 1.6, metal, head, 0, 0.02, 1.2);
  m.box(0.3, 0.3, 0.12, glow, head, 0, 0.02, 2.0);
  m.box(0.6, 0.08, 0.05, glow, head, 0, 0.1, 0.46);
  for (const s of [-1, 1]) m.box(0.2, 0.3, 1.8, metal, m.body, s * 1.1, 1.0, 0);
  m.height = 2.2;
}

interface TitanLook {
  body: string;
  plate: string;
  glow: string;
  /** a hammer in the right hand */
  hammer?: boolean;
  /** cannons on the shoulders */
  cannons?: boolean;
}
const FORGE_TITAN: TitanLook = { body: '#3a3436', plate: '#8a8e98', glow: '#ff7a1a', hammer: true };
const CRYO_SENTINEL: TitanLook = { body: '#5a7a98', plate: '#e8f4ff', glow: '#7ae0ff' };
const WAR_MECH: TitanLook = { body: '#1a1426', plate: '#6a6278', glow: '#c060ff', cannons: true };
const SAND_CRAWLER: WyrmLook = { body: '#c8a868', jaw: '#6a5a3a', spike: '#c8ccd8', eye: '#ffe84a', caps: false };

/** The Gene Hulk: a hulking green mutant on the humanoid rig, glowing tubes into its back, chrome braces on its arms. */
function buildGeneHulk(m: CharModel): void {
  humanoid(m, { skin: '#6aa84a', shirt: '#3a5a2a', pants: '#2a3a22', boots: '#1a2218', arms: '#6aa84a', face: 'zombie', facePal: { S: '#6aa84a', K: '#c8ff5a', D: '#2a3a22' }, width: 1.5 });
  const chrome = m.mat(MACHINE_CHROME);
  const glow = m.mat('#7aff9a', { emissive: '#7aff9a' });
  for (const s of [-1, 1]) {
    m.box(0.6, 0.45, 0.55, m.mat('#5a9a3a'), m.body, s * 0.62, 1.45, 0);
    m.box(0.12, 0.7, 0.12, glow, m.body, s * 0.2, 1.4, -0.34).rotation.x = -0.3;
  }
  m.box(0.5, 0.3, 0.2, chrome, m.body, 0, 1.15, -0.32);
  for (const arm of [m.armL!, m.armR!]) {
    m.box(0.42, 0.12, 0.42, chrome, arm, 0, -0.3, 0);
    m.box(0.44, 0.38, 0.44, m.mat('#5a9a3a'), arm, 0, -0.64, 0);
  }
  m.armPose = 'zombie';
}

/** A titan on the humanoid rig: a wide machine body, a glowing core in its chest, plated shoulders and fists, a visor. */
function buildTitan(m: CharModel, look: TitanLook): void {
  humanoid(m, { skin: look.plate, shirt: look.body, pants: look.body, boots: '#22252e', arms: look.plate, face: 'zombie', facePal: { S: look.plate, K: look.glow, D: look.body }, width: 1.4 });
  const plate = m.mat(look.plate);
  const glow = m.mat(look.glow, { emissive: look.glow });
  m.box(0.4, 0.4, 0.12, glow, m.body, 0, 1.2, 0.24);
  m.box(0.64, 0.12, 0.08, glow, m.head!, 0, 0.3, 0.3);
  for (const s of [-1, 1]) m.box(0.55, 0.3, 0.55, plate, m.body, s * 0.62, 1.48, 0);
  for (const arm of [m.armL!, m.armR!]) m.box(0.4, 0.36, 0.4, plate, arm, 0, -0.62, 0);
  if (look.hammer) {
    const h = m.pivot(m.armR!, 0, m.handY, 0.04);
    m.box(0.1, 0.1, 1.2, m.mat(MACHINE_GUNMETAL), h, 0, 0, 0.4);
    m.box(0.6, 0.4, 0.4, plate, h, 0, 0, 1.05);
    m.box(0.62, 0.12, 0.12, glow, h, 0, 0, 1.05);
  }
  if (look.cannons) for (const s of [-1, 1]) {
    m.box(0.22, 0.22, 0.8, m.mat(MACHINE_GUNMETAL), m.body, s * 0.62, 1.78, 0.1);
    m.box(0.16, 0.16, 0.06, glow, m.body, s * 0.62, 1.78, 0.52);
  }
  m.armPose = 'zombie';
}

/** The Dropship: a white hull with swept wings, two engines glowing behind, a cockpit and a bay that opens beneath. */
function buildDropship(m: CharModel): void {
  m.kind = 'quad';
  const hull = m.mat('#e8ecf2');
  const metal = m.mat(MACHINE_GUNMETAL);
  const glow = m.mat('#ffd24a', { emissive: '#ffd24a' });
  m.box(1.2, 0.8, 2.6, hull, m.body, 0, 1.6, 0);
  m.box(1.0, 0.3, 2.2, metal, m.body, 0, 1.1, 0);
  const head = m.pivot(m.body, 0, 1.8, 1.3);
  m.head = head;
  m.box(0.8, 0.5, 0.8, hull, head, 0, 0, 0.2);
  m.box(0.6, 0.2, 0.05, m.mat('#4ad8ff', { emissive: '#1a6a8a' }), head, 0, 0.1, 0.62);
  for (const s of [-1, 1]) {
    m.box(1.6, 0.12, 1.2, hull, m.body, s * 1.3, 1.6, -0.3).rotation.y = s * 0.25;
    m.box(0.4, 0.4, 0.8, metal, m.body, s * 0.9, 1.6, -1.2);
    m.box(0.3, 0.3, 0.06, glow, m.body, s * 0.9, 1.6, -1.62);
    m.box(0.08, 0.5, 0.4, hull, m.body, s * 2.0, 1.85, -0.5);
  }
  m.box(0.6, 0.06, 1.0, glow, m.body, 0, 0.94, 0);
  m.height = 2.4;
}

/** A drake's colors: the Obsidian Drake's, the Glacier Drake's. */
interface DrakeLook {
  hide: string;
  dark: string;
  eye: string;
  horn: string;
  glow: string;
  /** Icicle wings and tail spikes (the Glacier Drake). */
  ice: boolean;
}
const OBSIDIAN_DRAKE: DrakeLook = { hide: '#1a1426', dark: '#2a1a3a', eye: '#c060ff', horn: '#c8c8d8', glow: '#c060ff', ice: false };
const GLACIER_DRAKE: DrakeLook = { hide: '#c8dcec', dark: '#7aa0c0', eye: '#8ad8ff', horn: '#ffffff', glow: '#5ab4f0', ice: true };

/** The Obsidian Drake on the `quad` gait: body, neck, head and jaw, horns, tail, legs, spines and folded wings; the Glacier Drake in ice. */
function buildDrake(m: CharModel, look: DrakeLook = OBSIDIAN_DRAKE): void {
  m.kind = 'quad';
  const hide = m.mat(look.hide);
  const dark = m.mat(look.dark);
  m.box(1.0, 0.8, 1.8, hide, m.body, 0, 1.1, 0);
  m.box(0.5, 0.5, 0.7, hide, m.body, 0, 1.5, 0.9).rotation.x = -0.5;
  m.box(0.5, 0.5, 0.7, hide, m.body, 0, 1.95, 1.25).rotation.x = -0.3;
  const head = m.pivot(m.body, 0, 2.2, 1.6);
  m.head = head;
  m.box(0.7, 0.55, 0.9, m.headMats(look.hide, 'drake', { S: look.hide, G: look.eye, K: '#101010', W: '#e8e4d8' }), head, 0, 0, 0);
  const jaw = m.pivot(head, 0, -0.3, 0.1);
  m.jaw = jaw;
  m.box(0.6, 0.15, 0.7, dark, jaw, 0, 0, 0);
  const horn = m.mat(look.horn);
  for (const s of [-1, 1]) m.box(0.1, 0.4, 0.1, horn, head, s * 0.25, 0.35, -0.3).rotation.x = 0.6;
  m.box(0.4, 0.35, 0.9, hide, m.body, 0, 1.0, -1.3);
  m.box(0.25, 0.25, 0.8, hide, m.body, 0, 0.9, -2.1);
  quadLegs(m, 0.4, 0.8, 0.6, 0.3, 0.8, hide);
  const glow = m.mat(look.glow, { emissive: look.glow });
  for (const z of [-0.5, 0, 0.5]) m.box(0.12, 0.3, 0.3, glow, m.body, 0, 1.6, z);
  for (const s of [-1, 1]) m.box(0.1, 0.6, 1.2, dark, m.body, s * 0.55, 1.4, 0);
  if (look.ice) {
    // icicle wings swept back, and two ice spikes down the tail
    const ice = m.mat('#bfe6ff', { emissive: '#2a6aa8' });
    for (const s of [-1, 1]) {
      const w = m.pivot(m.body, s * 0.5, 1.7, 0.2);
      w.rotation.z = s * -0.5;
      m.box(1.4, 0.08, 0.9, ice, w, s * 0.7, 0, -0.2).rotation.y = s * 0.3;
      m.wings.push(w);
    }
    for (const z of [-1.3, -1.9]) m.box(0.12, 0.35, 0.2, ice, m.body, 0, z === -1.3 ? 1.3 : 1.1, z);
  }
  m.height = 2.5;
}

/**
 * 's Dune Scorpion on the spider rig: a sand-gold carapace in
 * two plates, eight legs, two pincers held forward, and a tail of four
 * segments rising behind and curling over its back to a glowing storm stinger
 * (24 meshes, the boss cap).
 */
function buildScorpion(m: CharModel): void {
  m.kind = 'spider';
  const shell = m.mat('#dcb468');
  const dark = m.mat('#9a7438');
  const gold = m.mat('#ffd24a');
  const storm = m.mat('#ffe84a', { emissive: '#ffe84a' });
  m.box(1.0, 0.5, 1.3, shell, m.body, 0, 0.57, -0.35);
  m.box(0.8, 0.4, 0.5, dark, m.body, 0, 0.55, 0.45);
  const head = m.pivot(m.body, 0, 0.55, 0.78);
  m.head = head;
  m.box(0.6, 0.35, 0.4, m.headMats('#dcb468', 'spider', { S: '#dcb468', R: '#ffe84a' }), head, 0, 0, 0);
  const legMat = m.mat('#8a6a3a');
  for (let i = 0; i < 8; i++) {
    const side = i < 4 ? 1 : -1;
    const k = i % 4;
    const leg = m.pivot(m.body, side * 0.4, 0.55, 0.3 - k * 0.32);
    leg.userData.baseY = side * (0.6 - k * 0.4);
    leg.userData.baseZ = side * -0.35;
    m.box(1.0, 0.1, 0.1, legMat, leg, side * 0.5, -0.12, 0).rotation.z = side * -0.3;
    m.legs.push(leg);
  }
  // the pincers: an arm out of each side of the head, a heavy claw with two gold fingers
  for (const s of [-1, 1]) {
    const arm = m.pivot(m.body, s * 0.36, 0.55, 0.7);
    m.box(0.18, 0.18, 0.62, shell, arm, s * 0.12, 0, 0.3).rotation.y = -s * 0.35;
    m.box(0.34, 0.26, 0.42, dark, arm, s * 0.26, 0, 0.72);
    m.box(0.1, 0.12, 0.38, gold, arm, s * 0.38, 0.02, 1.0).rotation.y = s * 0.3;
    m.box(0.1, 0.12, 0.32, gold, arm, s * 0.14, -0.02, 0.98).rotation.y = -s * 0.3;
  }
  // the tail: each segment hangs off the last, rising behind at the root and curling forward over the back
  // (a turn about x lifts a segment that points back, −z, by its sine)
  let at: THREE.Object3D = m.pivot(m.body, 0, 0.72, -0.95);
  at.rotation.x = 0.9;
  const segs = [0.42, 0.38, 0.34, 0.3];
  segs.forEach((w, i) => {
    m.box(w, w * 0.8, 0.42, i % 2 ? dark : shell, at, 0, 0, -0.19);
    const next = m.pivot(at, 0, 0, -0.37);
    next.rotation.x = i === 0 ? 0.55 : 0.7;
    at = next;
  });
  m.box(0.14, 0.14, 0.42, storm, at, 0, -0.08, -0.2).rotation.x = 0.7;
  m.height = 1.5;
}

/**
 * 's Frost Hydra on the quad rig: a heavy body with frost
 * glowing in its chest and an ice ridge, a tail, four legs, and three necks
 * fanned out, each with a head, a jaw and two ice horns; the middle head is
 * the one the rig turns (24 meshes, the boss cap).
 */
function buildHydra(m: CharModel): void {
  m.kind = 'quad';
  const hide = m.mat('#5a8aa0');
  const belly = m.mat('#b8dce8');
  const ice = m.mat('#e8faff');
  const glow = m.mat('#8af0ff', { emissive: '#8af0ff' });
  m.box(1.4, 1.0, 1.9, hide, m.body, 0, 1.15, -0.1);
  m.box(1.1, 0.4, 1.5, belly, m.body, 0, 0.72, -0.05);
  m.box(0.6, 0.5, 0.12, glow, m.body, 0, 1.15, 0.86);
  m.box(0.18, 0.4, 1.3, ice, m.body, 0, 1.8, -0.1);
  m.box(0.55, 0.45, 1.5, hide, m.body, 0, 0.95, -1.65);
  quadLegs(m, 0.55, 0.85, 0.7, 0.36, 0.85, hide);
  const face = m.headMats('#5a8aa0', 'drake', { S: '#5a8aa0', G: '#8af0ff', K: '#101010', W: '#e8e4d8' });
  // the outer necks lean out to the sides (a turn about z), so the three heads stand apart
  for (const [x, lean, len] of [
    [-0.55, 0.55, 1.05],
    [0, 0, 1.4],
    [0.55, -0.55, 1.05],
  ] as const) {
    const neck = m.pivot(m.body, x, 1.45, 0.7);
    neck.rotation.set(0.35, 0, lean);
    m.box(0.42, len + 0.2, 0.42, hide, neck, 0, len / 2, 0);
    const head = m.pivot(neck, 0, len + 0.1, 0.1);
    head.rotation.set(-0.35, 0, -lean * 0.8);
    m.box(0.55, 0.42, 0.75, face, head, 0, 0, 0.22);
    const jaw = m.pivot(head, 0, -0.24, 0.1);
    m.box(0.48, 0.14, 0.62, belly, jaw, 0, 0, 0.22);
    for (const s of [-1, 1]) m.box(0.08, 0.36, 0.08, ice, head, s * 0.2, 0.32, -0.08).rotation.x = -0.5;
    if (x === 0) {
      m.head = head;
      m.jaw = jaw;
    }
  }
  m.height = 3.2;
}

function buildKiln(m: CharModel): void {
  m.kind = 'quad';
  const iron = m.mat('#2a2626');
  m.box(1.0, 1.0, 1.0, iron, m.body, 0, 1.0, 0);
  m.box(0.6, 0.4, 0.06, m.mat('#ff7a1a', { emissive: '#ff7a1a' }), m.body, 0, 0.85, 0.51);
  m.box(0.3, 0.6, 0.3, iron, m.body, 0, 1.8, -0.2);
  m.box(0.42, 0.1, 0.42, m.mat('#1a1616'), m.body, 0, 2.12, -0.2);
  m.glow = m.box(0.2, 0.2, 0.2, m.mat('#ffd24a', { emissive: '#ffd24a' }), m.body, 0, 2.25, -0.2);
  quadLegs(m, 0.35, 0.5, 0.35, 0.22, 0.55, iron);
  m.height = 2.3;
}

function buildKite(m: CharModel): void {
  m.kind = 'flyer';
  m.floatHeight = 1.4;
  m.box(0.6, 0.6, 0.06, m.mat('#3a7ad8'), m.body, 0, 0.9, 0).rotation.z = Math.PI / 4;
  m.box(0.9, 0.06, 0.06, m.mat('#ece4cc'), m.body, 0, 0.9, 0.02);
  m.box(0.22, 0.22, 0.22, m.mat('#ffe84a', { emissive: '#ffe84a' }), m.body, 0, 0.9, 0.08);
  const wing = m.mat(WEB);
  for (const s of [-1, 1]) {
    const w = m.pivot(m.body, s * 0.1, 0.9, -0.05);
    m.box(0.55, 0.3, 0.03, wing, w, s * 0.3, 0, 0);
    m.wings.push(w);
  }
  m.box(0.06, 0.6, 0.03, m.mat('#ffd24a'), m.body, 0, 0.4, 0);
  m.height = 1.4;
}

function buildEye(m: CharModel): void {
  m.kind = 'flyer';
  m.floatHeight = 1.2;
  m.box(0.7, 0.7, 0.7, m.headMats('#1a1426', 'eye', { S: '#1a1426', G: '#c060ff', P: '#101010' }), m.body, 0, 0, 0);
  // the front plates, which swing open on a Guard Break
  const plates = m.pivot(m.body, 0, 0, 0);
  m.guard = plates;
  const plate = m.mat('#2a2236');
  for (const s of [-1, 1]) m.box(0.45, 0.9, 0.1, plate, plates, s * 0.3, 0, 0.42).rotation.y = -s * 0.4;
  const shards = m.pivot(m.body, 0, 0, 0);
  const glow = m.mat('#c060ff', { emissive: '#c060ff' });
  for (const [x, z] of [
    [0.6, 0],
    [-0.6, 0],
    [0, 0.6],
    [0, -0.6],
  ])
    m.box(0.15, 0.15, 0.15, glow, shards, x, 0, z);
  m.glow = shards;
  m.height = 1.6;
}

function buildGolem(m: CharModel, stone: string, glow: string, s: number): void {
  m.kind = 'golem';
  const sm = m.mat(stone);
  const gm = m.mat(glow, { emissive: glow });
  const b = m.body;
  m.legL = m.pivot(b, -0.3, 0.7, 0);
  m.legR = m.pivot(b, 0.3, 0.7, 0);
  for (const l of [m.legL, m.legR]) m.box(0.4, 0.7, 0.4, sm, l, 0, -0.35, 0);
  m.box(1.2, 0.8, 0.7, sm, b, 0, 1.1, 0);
  m.box(0.9, 0.12, 0.6, gm, b, 0, 1.0, 0.06);
  m.box(1.0, 0.4, 0.5, sm, b, 0, 1.6, -0.05);
  m.armL = m.pivot(b, -0.78, 1.6, 0);
  m.armR = m.pivot(b, 0.78, 1.6, 0);
  for (const a of [m.armL, m.armR]) {
    m.box(0.36, 1.3, 0.36, sm, a, 0, -0.62, 0);
    m.box(0.1, 0.5, 0.38, gm, a, 0, -0.6, 0);
  }
  const head = m.pivot(b, 0, 1.75, 0.2);
  m.head = head;
  m.box(0.5, 0.5, 0.5, m.headMats(stone, 'golem', { S: stone, K: '#2a2a2a', R: glow, N: '#5a5a62' }), head, 0, 0.2, 0);
  m.root.scale.setScalar(s);
  m.height = 2.3 * s;
}

export type SummonModel = 'wolf' | 'bear' | 'skeleton_ally' | 'skeleton_archer' | 'hawk' | 'storm_totem' | 'fire_spirit' | 'iron_golem' | 'clone' | 'decoy' | 'dragon';

export type { DragonLook } from './dragonArt';

export function buildSummon(kind: SummonModel, heroLookArg?: HeroLook, weapon?: string, dragon?: DragonLook): CharModel {
  const m = new CharModel();
  switch (kind) {
    case 'wolf':
    case 'bear': {
      m.kind = 'quad';
      const isBear = kind === 'bear';
      const col = isBear ? '#6a4a2a' : '#d8d8d8';
      const bm = m.mat(col);
      const s = isBear ? 1.6 : 1;
      m.box(0.5, 0.45, 1.0, bm, m.body, 0, 0.6, -0.1);
      if (!isBear) m.box(0.56, 0.5, 0.4, bm, m.body, 0, 0.62, 0.2);
      const head = m.pivot(m.body, 0, 0.75, 0.5);
      m.head = head;
      m.box(0.44, 0.4, 0.36, m.headMats(col, 'wolf', { S: col, K: '#1a1a1a' }), head, 0, 0, 0);
      m.box(0.24, 0.18, 0.2, m.mat(isBear ? '#4a3a2a' : '#b8b8b8'), head, 0, -0.08, 0.26);
      m.box(0.1, 0.12, 0.08, bm, head, -0.14, 0.26, -0.05);
      m.box(0.1, 0.12, 0.08, bm, head, 0.14, 0.26, -0.05);
      if (!isBear) {
        m.box(0.12, 0.12, 0.45, bm, m.body, 0, 0.7, -0.75).rotation.x = 0.5;
        m.box(0.52, 0.1, 0.3, m.mat('#c82a2a'), m.body, 0, 0.62, 0.32);
      }
      for (const [x, z] of [
        [-0.17, 0.25],
        [0.17, 0.25],
        [-0.17, -0.45],
        [0.17, -0.45],
      ]) {
        const leg = m.pivot(m.body, x, 0.4, z);
        m.box(0.16, 0.42, 0.16, bm, leg, 0, -0.2, 0);
        m.legs.push(leg);
      }
      m.root.scale.setScalar(s);
      m.height = 1.0 * s;
      break;
    }
    case 'dragon':
      // a companion dragon: chibi, its species' colors, shape and size
      buildDragon(m, dragon ?? { color: '#c8361a', accent: '#ffb02e', size: 1 });
      break;
    case 'hawk': {
      // Call Hawk: it flies over terrain and dives
      m.kind = 'flyer';
      m.floatHeight = 1.8;
      const brown = m.mat('#8a6a4a');
      m.box(0.26, 0.24, 0.5, brown, m.body, 0, 0, 0);
      m.box(0.22, 0.22, 0.22, m.headMats('#ece4cc', 'eye', { S: '#ece4cc', G: '#ffd24a', P: '#101010' }), m.body, 0, 0.12, 0.3);
      m.box(0.08, 0.08, 0.12, m.mat('#ffd24a'), m.body, 0, 0.08, 0.46);
      m.box(0.2, 0.05, 0.22, brown, m.body, 0, 0.02, -0.34);
      for (const side of [-1, 1]) {
        const w = m.pivot(m.body, side * 0.12, 0.06, 0);
        m.box(0.5, 0.05, 0.3, m.mat('#6a4a2a'), w, side * 0.26, 0, 0);
        m.wings.push(w);
      }
      m.height = 2.0;
      break;
    }
    case 'storm_totem':
    case 'fire_spirit': {
      // stationary ranged summons (`ranged_summon`): Storm Totem and Fire Spirit
      const fire = kind === 'fire_spirit';
      const stone = m.mat(fire ? '#3a2a20' : '#5a5a66');
      m.box(0.5, 0.5, 0.5, stone, m.body, 0, 0.25, 0);
      m.box(0.4, 0.5, 0.4, stone, m.body, 0, 0.75, 0);
      m.glow = m.box(0.32, 0.32, 0.32, m.mat(fire ? '#ff7a1a' : '#ffe84a', { emissive: fire ? '#ff7a1a' : '#ffe84a' }), m.body, 0, 1.25, 0);
      m.height = 1.5;
      break;
    }
    case 'skeleton_archer':
    case 'skeleton_ally': {
      humanoid(m, {
        skin: '#d8f0d8',
        shirt: '#2a4a3a',
        pants: '#d8f0d8',
        boots: '#5a7a5a',
        arms: '#d8f0d8',
        face: 'skeleton',
        facePal: { S: '#d8f0d8', K: '#2aff8a' },
        slim: true,
      });
      attachWeapon(m, kind === 'skeleton_archer' ? 'bow' : 'sword', '#5ad88a');
      break;
    }
    case 'iron_golem':
      buildGolem(m, '#c8c8c0', '#ff6a6a', 0.85);
      m.box(0.3, 0.3, 0.1, m.mat('#4a8a2a'), m.body, 0.3, 1.3, 0.36);
      break;
    case 'clone':
    case 'decoy': {
      const look = heroLookArg!;
      const hm = buildHero(look, weapon ?? 'daggers');
      for (const mm of hm.mats) {
        mm.color.multiplyScalar(0.35).add(new THREE.Color(kind === 'clone' ? 0.25 : 0.15, 0.1, kind === 'clone' ? 0.4 : 0.3));
        mm.transparent = true;
        mm.opacity = 0.75;
        mm.userData.baseOpacity = 0.75;
        mm.userData.baseTransparent = true;
      }
      return hm;
    }
  }
  return m;
}

export function buildBoss(id: string): CharModel {
  // a wild zone's boss wears another boss's model at its own scale, tinted its colour
  const own = bossRow(id);
  if (own?.modelOf) {
    const src = bossRow(own.modelOf)!;
    const m = buildBoss(own.modelOf);
    m.root.scale.setScalar(own.scale);
    m.height = (m.height / src.scale) * own.scale;
    m.setTint(new THREE.Color(own.color).multiplyScalar(0.18));
    return m;
  }
  const m = new CharModel();
  switch (id) {
    case 'thorn_huntress':
      buildElf(m, 'thorn_huntress', COURT_PALETTES.thorn, true);
      m.height = 1.85;
      break;
    case 'mire_sorceress':
      buildElf(m, 'mire_sorceress', COURT_PALETTES.mire, false);
      m.height = 1.85;
      break;
    case 'thorn_captain': {
      // the Elf Captain with an antler crest on the helmet
      buildElf(m, 'elf_captain', COURT_PALETTES.thorn, true);
      const bark = m.mat(WOOD);
      for (const s of [-1, 1]) m.box(0.08, 0.35, 0.08, bark, m.head!, s * 0.15, 0.75, 0).rotation.z = s * 0.4;
      m.height = 1.85;
      break;
    }
    case 'bone_warchief':
      buildSkeleton(m, 'bone_warchief', COURT_PALETTES.thorn);
      break;
    case 'frost_warden': {
      // the Elf Warden in Mire colors with two ice spikes on the shield
      buildElf(m, 'elf_warden', COURT_PALETTES.mire, false);
      const ice = m.mat('#aaf0ff');
      for (const s of [-1, 1]) m.box(0.1, 0.3, 0.1, ice, m.guard!, -0.06, s * 0.3, 0);
      m.height = 1.85;
      break;
    }
    case 'ember_forgemaster':
      buildElf(m, 'ember_forgemaster', COURT_PALETTES.ember, false);
      m.height = 1.85;
      break;
    case 'ember_overseer': {
      // the Elf Captain in Ember colors with a chain whip in the left hand
      buildElf(m, 'elf_captain', COURT_PALETTES.ember, false);
      const h = m.pivot(m.armL!, 0, m.handY, 0.04);
      const chain = m.mat(IRON);
      m.box(0.05, 0.05, 0.6, chain, h, 0, 0, 0.3);
      m.box(0.05, 0.05, 0.6, chain, h, 0, -0.1, 0.85).rotation.x = 0.4;
      m.height = 1.85;
      break;
    }
    case 'great_kiln': {
      // the Ember Kiln with a second chimney
      buildKiln(m);
      const iron = m.mat('#2a2626');
      m.box(0.26, 0.45, 0.26, iron, m.body, 0.34, 1.72, -0.3);
      m.box(0.36, 0.08, 0.36, m.mat('#1a1616'), m.body, 0.34, 1.98, -0.3);
      break;
    }
    case 'sun_lancer':
      buildElf(m, 'sun_lancer', COURT_PALETTES.sun, false);
      m.height = 1.85;
      break;
    case 'storm_seer': {
      // the Elf Stormcaster with two storm crystals circling it
      buildElf(m, 'elf_stormcaster', COURT_PALETTES.sun, false);
      const ring = m.pivot(m.body, 0, 1.6, 0);
      const crystal = m.mat('#ffe84a', { emissive: '#ffe84a' });
      for (const s of [-1, 1]) m.box(0.2, 0.2, 0.2, crystal, ring, s * 0.6, 0, 0);
      m.glow = ring;
      m.height = 1.85;
      break;
    }
    case 'dune_broodmother':
      buildSpider(m, 'broodmother', COURT_PALETTES.sun);
      break;
    case 'high_king':
      buildElf(m, 'high_king', COURT_PALETTES.high, false);
      m.height = 1.85;
      break;
    case 'shadow_duelist':
      // the Elf Duelist in High colors with a mask band
      buildElf(m, 'elf_duelist', COURT_PALETTES.high, false);
      m.box(0.6, 0.12, 0.6, m.mat('#1a1426'), m.head!, 0, 0.28, 0);
      m.height = 1.85;
      break;
    case 'great_eye': {
      // the Obsidian Eye with two more orbit shards
      buildEye(m);
      const glow = m.mat('#c060ff', { emissive: '#c060ff' });
      for (const s of [-1, 1]) m.box(0.15, 0.15, 0.15, glow, m.glow!, s * 0.42, 0.3, s * 0.42);
      break;
    }
    case 'rift_knight':
    case 'rift_sorcerer':
      buildElf(m, id, RIFT_PALETTE, false);
      m.height = 1.85;
      break;
    case 'rift_matriarch': {
      // a spider with an egg sac and three crystal spikes in the element's color
      buildSpider(m, 'spider', RIFT_PALETTE);
      m.box(0.7, 0.5, 0.7, m.mat(WEB), m.body, 0, 0.95, -0.55);
      m.box(0.36, 0.36, 0.36, m.mat(RIFT_PALETTE.cloth), m.body, 0, 1.05, -0.55);
      for (const z of [-0.8, -0.5, -0.2]) m.elementParts.push(m.box(0.12, 0.35, 0.12, m.mat(RIFT_PALETTE.accent, { emissive: RIFT_PALETTE.accent }), m.body, 0, 1.3, z));
      break;
    }
    case 'grave_amalgam':
      buildZombie(m, 'grave_amalgam', RIFT_PALETTE);
      break;
    // the creature designs as bosses
    case 'brood_queen': {
      // a spider in Thorn colors with fangs and a crown of thorns
      buildSpider(m, 'spider', COURT_PALETTES.thorn);
      const fang = m.mat(WEB);
      for (const s of [-1, 1]) m.box(0.1, 0.3, 0.1, fang, m.head!, s * 0.12, -0.2, 0.25);
      const thorn = m.mat('#a8322a');
      for (const x of [-0.18, 0, 0.18]) m.box(0.12, 0.4, 0.12, thorn, m.head!, x, 0.4, -0.05);
      break;
    }
    case 'bog_giant': {
      // a wide zombie in Mire colors with mud shoulders, a belly and bones in its back
      buildZombie(m, 'bog_giant', COURT_PALETTES.mire);
      const mud = m.mat('#3a4a3a');
      for (const s of [-1, 1]) m.box(0.5, 0.4, 0.5, mud, m.body, s * 0.55, 1.55, 0);
      const bone = m.mat(COURT_PALETTES.mire.bone);
      for (const s of [-1, 1]) m.box(0.08, 0.5, 0.08, bone, m.body, s * 0.18, 1.3, -0.32).rotation.z = s * 0.6;
      break;
    }
    case 'bone_colossus': {
      // a wide skeleton in Ember colors: skull helm, glowing rib core, siege maul, spine plates
      buildSkeleton(m, 'bone_colossus', COURT_PALETTES.ember);
      const iron = m.mat(IRON);
      m.box(0.64, 0.3, 0.64, iron, m.head!, 0, 0.5, 0);
      m.box(0.12, 0.3, 0.5, iron, m.head!, 0, 0.75, 0);
      m.box(0.3, 0.3, 0.3, m.mat('#ff7a1a', { emissive: '#ff7a1a' }), m.body, 0, 1.0, 0.18);
      const h = m.pivot(m.armR!, 0, m.handY, 0.04);
      m.box(0.09, 0.09, 1.4, m.mat(WOOD), h, 0, 0, 0.45);
      m.box(0.55, 0.4, 0.4, iron, h, 0, 0, 1.15);
      const bone = m.mat(COURT_PALETTES.ember.bone);
      m.box(0.6, 0.1, 0.1, bone, h, 0, 0.25, 1.15);
      for (const y of [1.1, 1.4]) m.box(0.3, 0.12, 0.12, bone, m.body, 0, y, -0.3);
      break;
    }
    case 'sand_wyrm':
      buildWyrm(m, true);
      break;
    // the Onslaught missions' bosses
    case 'dune_scorpion':
      buildScorpion(m);
      break;
    case 'frost_hydra':
      buildHydra(m);
      break;
    case 'obsidian_drake':
      buildDrake(m);
      break;
    // the Tundra's and the Glowcaps' bosses
    case 'glacier_drake':
      buildDrake(m, GLACIER_DRAKE);
      break;
    case 'sporemother': {
      // a giant mushroom matron: pale body and root legs under a broad magenta cap with glowing spots, a teal collar
      humanoid(m, { skin: '#e8dcc8', shirt: '#c8b8a0', pants: '#9a8a78', boots: '#6a5a4a', arms: '#e8dcc8', face: 'zombie', facePal: { S: '#e8dcc8', K: '#ff5ad0', D: '#9a7a9a' }, width: 1.3, robe: '#8a6a8a' });
      m.box(2.0, 0.5, 2.0, m.mat('#8a1a72', { emissive: '#5a0e46' }), m.head!, 0, 0.7, 0);
      m.box(1.2, 0.3, 1.2, m.mat('#a02888', { emissive: '#6a1058' }), m.head!, 0, 1.05, 0);
      const spot = m.mat('#ffc8f0', { emissive: '#ff9ae0' });
      for (const [x, z] of [
        [0.6, 0.5],
        [-0.55, -0.4],
        [0.2, -0.7],
      ])
        m.box(0.26, 0.06, 0.26, spot, m.head!, x, 0.96, z);
      m.box(0.9, 0.2, 0.6, m.mat('#14908a', { emissive: '#0a6a66' }), m.body, 0, 1.25, 0);
      m.armPose = 'zombie';
      break;
    }
    case 'rootwyrm':
      buildWyrm(m, false, ROOTWYRM);
      break;
    // the Star Siege's bosses, war machines and the Star Court
    case 'siege_walker':
      buildSiegeWalker(m);
      break;
    case 'hover_tank':
      buildHoverTank(m);
      break;
    case 'core_drill':
      buildWyrm(m, false, CORE_DRILL);
      drillHead(m, CORE_DRILL.eye);
      break;
    case 'forge_titan':
      buildTitan(m, FORGE_TITAN);
      break;
    case 'dropship':
      buildDropship(m);
      break;
    case 'cryo_sentinel':
      buildTitan(m, CRYO_SENTINEL);
      break;
    case 'gene_hulk':
      buildGeneHulk(m);
      break;
    case 'war_mech':
      buildTitan(m, WAR_MECH);
      break;
    case 'sand_crawler':
      buildWyrm(m, false, SAND_CRAWLER);
      drillHead(m, SAND_CRAWLER.eye);
      break;
    case 'star_regent':
      // the Star Court's ruler on the elf rig, in the High Court's colors under chrome
      buildElf(m, 'star_regent', { ...COURT_PALETTES.high, armor: MACHINE_CHROME, accent: '#e8e8ff' }, false);
      m.height = 1.85;
      break;
    case 'rime_behemoth': {
      // a giant of packed ice and stone: blue ice shoulders and fists, three ice spikes down its back, glowing eyes
      humanoid(m, { skin: '#8aa0b4', shirt: '#6a8098', pants: '#4a5a6a', boots: '#3a4a58', arms: '#8aa0b4', face: 'zombie', facePal: { S: '#8aa0b4', K: '#aaf0ff', D: '#4a5a6a' }, width: 1.3 });
      const ice = m.mat('#8ac8f0', { emissive: '#2a6aa8' });
      for (const s of [-1, 1]) m.box(0.5, 0.42, 0.5, ice, m.body, s * 0.6, 1.3, 0);
      for (const arm of [m.armL!, m.armR!]) m.box(0.36, 0.34, 0.36, ice, arm, 0, -0.62, 0);
      for (const [y, z] of [
        [1.25, -0.2],
        [1.0, -0.22],
        [0.75, -0.2],
      ])
        m.box(0.14, 0.4, 0.14, ice, m.body, 0, y, z).rotation.x = -0.7;
      m.armPose = 'zombie';
      break;
    }
    case 'grave_hulk':
      // the Zombie Hulk in Mire colors with a gravestone on its back
      buildZombie(m, 'zombie_hulk', COURT_PALETTES.mire);
      m.box(0.6, 0.8, 0.15, m.mat('#6a6a72'), m.body, 0, 1.5, -0.35);
      m.box(0.7, 0.12, 0.2, m.mat('#6a6a72'), m.body, 0, 1.96, -0.35);
      break;
  }
  // bosses.csv bosses take their row's scale
  const row = bossRow(id);
  if (row) {
    m.root.scale.setScalar(row.scale);
    m.height *= row.scale;
  }
  return m;
}
