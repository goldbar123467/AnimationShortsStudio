import * as THREE from 'three';
import { compile, scalarAt, type ClipFx } from '../anim/clip';
import { Mixer, type MixerInput } from '../anim/mixer';
import type { Rig } from '../anim/rig';
import { Ribbon } from '../fx/Ribbon';
import { TANEK_CLIPS, TANEK_LOCO } from './tanekClips';
import { TANEK_PAL, buildTanek } from './mercArt';
import type { CharModel } from './Model';

/** A strike-frame effect as it lands: the clip's, and where (world space) it comes from. */
export interface MercFx {
  fx: ClipFx;
  at: THREE.Vector3;
  facing: number;
}

/**
 * A mercenary as drawn: his model on the rig, the
 * mixer that poses it, the blades' trails, a dash's afterimages and his clips'
 * strike-frame effects (handed to `onFx`, which the game or a cutscene draws).
 * Tests read the clips' lengths and strike frames without building one.
 */
export class MercModel {
  readonly model: CharModel;
  readonly rig: Rig;
  readonly mixer: Mixer;
  readonly trails: [Ribbon, Ribbon];
  onFx: ((f: MercFx) => void) | null = null;
  private ghosts: { mesh: THREE.SkinnedMesh; t: number }[] = [];
  private lastU = -1;
  private lastClip = '';
  private glowFlicker = 0;

  constructor() {
    const p = buildTanek();
    this.model = p.model;
    this.rig = p.rig;
    this.mixer = new Mixer(TANEK_CLIPS, TANEK_LOCO);
    this.trails = [new Ribbon(TANEK_PAL.bladeGlow), new Ribbon(TANEK_PAL.bladeGlow)];
    this.mixer.update(0, { speed: 0, accel: 0, turn: 0, look: null });
    this.rig.apply(this.mixer.pose);
  }

  get root(): THREE.Object3D {
    return this.model.root;
  }

  /** Bake into one skinned mesh (a browser) and put the trails in `scene`. */
  attach(scene: THREE.Object3D): void {
    this.model.bake();
    for (const t of this.trails) scene.add(t.mesh);
  }

  detach(): void {
    for (const t of this.trails) {
      t.mesh.parent?.remove(t.mesh);
      t.dispose();
    }
    for (const g of this.ghosts) this.dropGhost(g.mesh);
    this.ghosts = [];
    this.model.dispose();
  }

  play(id: string, o: { dur?: number; fade?: number } = {}): void {
    this.mixer.play(id, o);
    this.lastU = -1;
    this.lastClip = id;
  }

  private readonly v1 = new THREE.Vector3();
  private readonly v2 = new THREE.Vector3();

  update(dt: number, inp: MixerInput): void {
    const pose = this.mixer.update(dt, inp);
    this.rig.apply(pose);
    this.glowFlicker += dt;
    this.model.pulse.value = Math.max(0, pose[scalarAt('glow')]) * (0.9 + 0.1 * Math.sin(this.glowFlicker * 9));
    this.model.root.updateMatrixWorld(true);
    // the trails and the strike-frame effects of the clip playing
    const a = this.mixer.action;
    const def = a ? TANEK_CLIPS[a.id] : null;
    const u = a ? a.t / a.dur : -1;
    for (const [i, side] of (['L', 'R'] as const).entries()) {
      const tr = this.trails[i];
      tr.on = !!def?.trail?.some((w) => (w.hand === side || w.hand === 'both') && u >= w.from && u <= w.to);
      if (tr.on && side === 'R' && pose[scalarAt('propS')] > 0.5) {
        // Frostquake drawn: the trail runs along the haft to the head, a disc through a whirl
        const prop = this.rig.joints.prop;
        prop.localToWorld(this.v1.set(0, 0, 0.6));
        prop.localToWorld(this.v2.set(0, 0, 1.55));
        tr.push(this.v1, this.v2);
      } else if (tr.on) {
        const claw = this.rig.joints[side === 'L' ? 'clawL' : 'clawR'];
        claw.localToWorld(this.v1.set(0, -0.05, 0));
        claw.localToWorld(this.v2.set(0, -0.5 * pose[scalarAt('claws')], 0));
        tr.push(this.v1, this.v2);
      }
      tr.update(dt);
    }
    if (def?.fx && a && this.onFx) {
      if (a.id !== this.lastClip) this.lastU = -1;
      for (const f of def.fx) if (this.lastU < f.t && u >= f.t) this.onFx({ fx: f, at: this.fxAt(f), facing: this.model.root.rotation.y });
    }
    this.lastU = u;
    this.lastClip = a?.id ?? '';
    for (const g of this.ghosts) {
      g.t += dt;
      (g.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.45 * (1 - g.t / 0.3));
    }
    for (const g of this.ghosts.filter((x) => x.t >= 0.3)) this.dropGhost(g.mesh);
    this.ghosts = this.ghosts.filter((x) => x.t < 0.3);
  }

  private fxAt(f: ClipFx): THREE.Vector3 {
    const out = new THREE.Vector3();
    if (f.from === 'L' || f.from === 'R') return this.rig.worldOf(f.from === 'L' ? 'clawL' : 'clawR', out);
    if (f.from === 'both') {
      const b = this.rig.worldOf('clawR');
      return this.rig.worldOf('clawL', out).add(b).multiplyScalar(0.5);
    }
    // the body: on the ground in front of him
    const r = this.model.root;
    return out.set(r.position.x + Math.sin(r.rotation.y) * (f.r ?? 0.8) * 0.6, r.position.y + 0.1, r.position.z + Math.cos(r.rotation.y) * (f.r ?? 0.8) * 0.6);
  }

  /** An afterimage where he stands now (a dash), fading in 0.3 s. Needs the baked mesh. */
  ghost(scene: THREE.Object3D): void {
    const baked = this.model.baked;
    if (!baked || this.ghosts.length >= 5) return;
    const mat = new THREE.MeshBasicMaterial({ color: TANEK_PAL.bladeGlow, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false });
    const mesh = new THREE.SkinnedMesh(baked.geometry, mat);
    mesh.bind(new FrozenSkeleton(baked.skeleton), baked.bindMatrix);
    mesh.frustumCulled = false;
    scene.add(mesh);
    this.ghosts.push({ mesh, t: 0 });
  }

  private dropGhost(mesh: THREE.SkinnedMesh): void {
    mesh.parent?.remove(mesh);
    (mesh.material as THREE.Material).dispose();
    mesh.skeleton.dispose();
  }

  /** How long a clip runs, s. */
  static clipDur(id: string): number {
    return TANEK_CLIPS[id]?.dur ?? 0;
  }

  /** A clip compiled, for the Studio. */
  static compiled(id: string) {
    const d = TANEK_CLIPS[id];
    return d ? compile(d) : null;
  }
}

/** A copy of a skeleton's bone matrices at one moment that never updates: an afterimage's pose. */
class FrozenSkeleton extends THREE.Skeleton {
  constructor(src: THREE.Skeleton) {
    super(src.bones, src.boneInverses);
    this.boneMatrices = src.boneMatrices!.slice();
  }

  override update(): void {}
}
