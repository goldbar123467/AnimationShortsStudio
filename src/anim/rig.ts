import * as THREE from 'three';
import { JOINTS, jointBase, scalarAt, type JointId, type Pose } from './clip';

/**
 * The jointed rig: one `THREE.Group` per joint, placed at
 * the joint, with the model's boxes under it. `apply` turns every joint by a
 * pose. The hips carry the whole body (their offset lifts, drops and slides
 * it); the hips, spine and chest turn yaw first (`YXZ`), so a flip or a lean
 * happens about the body's own axes whichever way it faces. Limbs keep
 * three.js's `XYZ`: for a hanging arm `z` raises it out to the side, then `y`
 * swings it forward and back, then `x` raises it forward (the hero rig's
 * convention).
 *
 * The pose's `glow` is the model's (MercModel drives the baked glow's pulse
 * with it). In a browser the model bakes into one skinned mesh with each joint as the
 * bone of its boxes (bake.ts), so the tree's depth costs no draw calls.
 */
export class Rig {
  readonly joints: Record<JointId, THREE.Group>;
  /** Where each joint sits at rest (the hips' offset adds to theirs). */
  private readonly rest = new Map<JointId, THREE.Vector3>();
  /** Blades scaled by `claws` along their length; the prop joint is scaled by `propS`. */
  readonly blades: THREE.Object3D[] = [];

  constructor(readonly root: THREE.Object3D) {
    this.joints = {} as Record<JointId, THREE.Group>;
  }

  /** A joint under `parent` (a joint id or the root) at (x, y, z) in the parent's space. */
  joint(id: JointId, parent: JointId | THREE.Object3D, x: number, y: number, z: number): THREE.Group {
    const g = new THREE.Group();
    g.name = id;
    g.position.set(x, y, z);
    if (id === 'hips' || id === 'spine' || id === 'chest') g.rotation.order = 'YXZ';
    (typeof parent === 'string' ? this.joints[parent] : parent).add(g);
    this.joints[id] = g;
    this.rest.set(id, g.position.clone());
    return g;
  }

  apply(p: Pose): void {
    for (const id of JOINTS) {
      const g = this.joints[id];
      if (!g) continue;
      const i = jointBase(id);
      g.rotation.set(p[i], p[i + 1], p[i + 2]);
    }
    const hips = this.joints.hips;
    if (hips) {
      const r = this.rest.get('hips')!;
      hips.position.set(r.x + p[scalarAt('px')], r.y + p[scalarAt('py')], r.z + p[scalarAt('pz')]);
    }
    const c = p[scalarAt('claws')];
    for (const b of this.blades) b.scale.set(1, c, 1);
    const prop = this.joints.prop;
    if (prop) {
      const s = p[scalarAt('propS')];
      prop.visible = s > 0.02;
      prop.scale.setScalar(Math.max(0.001, s));
    }
  }

  /** A joint's world position (effects at a hand or the head). */
  worldOf(id: JointId, out = new THREE.Vector3()): THREE.Vector3 {
    const g = this.joints[id];
    return g ? g.getWorldPosition(out) : out.set(0, 0, 0);
  }
}
