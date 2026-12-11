// –6, § 13: Tanek's clips name only rig channels and keep their times in range, his spins
// and flips end on whole turns, and his model bakes within 4 draw calls with every joint a bone.

import { describe, expect, it } from 'vitest';
import type * as THREE from 'three';
import { CHANNEL_NAMES, compile, newPose, restPose, sampleClip } from '../src/anim/clip';
import { CHAIN, TANEK_CLIPS, TANEK_LOCO } from '../src/cast/tanekClips';

const draws = (root: THREE.Object3D): number => {
  let n = 0;
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh && m.layers.mask === 1 && m.visible !== false) n += Array.isArray(m.material) ? m.material.length : 1;
  });
  return n;
};

describe("Tanek's clips", () => {
  it('every clip compiles onto the rig, with its times, strike frames and effects inside it', () => {
    for (const [id, def] of Object.entries(TANEK_CLIPS)) {
      expect(() => compile(def), id).not.toThrow();
      expect(def.dur, id).toBeGreaterThan(0);
      for (const k of def.keys) expect(k.t >= 0 && k.t <= 1, `${id} key ${k.t}`).toBe(true);
      for (const h of def.hits ?? []) expect(h > 0 && h < 1, `${id} hit ${h}`).toBe(true);
      for (const f of def.fx ?? []) expect(f.t >= 0 && f.t <= 1, `${id} fx ${f.t}`).toBe(true);
      for (const w of def.trail ?? []) expect(w.from < w.to, id).toBe(true);
      // every sample is a number
      const p = sampleClip(compile(def), 0.37, restPose(), newPose());
      expect(p.every((v) => Number.isFinite(v)), id).toBe(true);
    }
    expect(CHANNEL_NAMES.length).toBe(75);
  });

  it('has the chain, the dash, the flip, Frostquake and the cutscene clips 44 § 6 names', () => {
    for (const id of [...CHAIN, 'c_dash', 'c_flip', 'q_draw', 'q_whirl', 'q_slam', 'q_stow', 'down', 'rise', 'win', 'kneel', 'look_up', 'extend', 'deflect', 'arms_cross', 'point', 'talk_a', 'talk_b', 'turn_away', 'blink_out'])
      expect(TANEK_CLIPS[id], id).toBeDefined();
    for (const id of CHAIN) expect(TANEK_CLIPS[id].hits?.length, id).toBe(1);
    expect(TANEK_CLIPS.q_whirl.hits?.length).toBe(1);
    expect(TANEK_CLIPS.q_slam.hits?.length).toBe(1);
    // move ids cross the wire like `anim`'s: at most 12 characters
    for (const id of Object.keys(TANEK_CLIPS)) expect(id.length, id).toBeLessThanOrEqual(12);
  });

  it('ends a spin or a flip on a whole turn, so it never unwinds', () => {
    const TAU = Math.PI * 2;
    for (const id of ['c_slash4', 'c_flip', 'q_whirl']) {
      const def = TANEK_CLIPS[id];
      const last = def.keys[def.keys.length - 1];
      expect(last.t, id).toBe(1);
      const h = last.p.hips!;
      const start = TANEK_CLIPS.idle.keys[0].p.hips!;
      const turned = (id === 'c_flip' ? h[0] - 0.3 : h[1] - (id === 'q_whirl' ? 0 : start[1])) / TAU;
      expect(Math.abs(turned - Math.round(turned)), id).toBeLessThan(1e-6);
      expect(Math.abs(Math.round(turned)), id).toBe(1);
    }
  });

  it('keeps his feet on the ground standing: the guard and the run land a foot at y ≈ 0', async () => {
    await import('./shims');
    const { MercModel } = await import('../src/cast/MercModel');
    const m = new MercModel();
    const THREE = await import('three');
    const v = new THREE.Vector3();
    const lowest = (): number => {
      m.root.updateMatrixWorld(true);
      return Math.min(m.rig.joints.anL.getWorldPosition(v).y, m.rig.joints.anR.getWorldPosition(new THREE.Vector3()).y);
    };
    m.rig.apply(sampleClip(compile(TANEK_LOCO.idle), 0, restPose(), newPose()));
    expect(Math.abs(lowest() - 0.09)).toBeLessThan(0.08);
    m.rig.apply(sampleClip(compile(TANEK_LOCO.run), 0, restPose(), newPose()));
    expect(Math.abs(lowest() - 0.09)).toBeLessThan(0.1);
  });

  it('bakes into one skinned mesh and a few parts: at most 4 draw calls', async () => {
    await import('./shims');
    const { MercModel } = await import('../src/cast/MercModel');
    const m = new MercModel();
    let boxes = 0;
    m.root.traverse((o) => (boxes += (o as THREE.Mesh).isMesh ? 1 : 0));
    const before = draws(m.root);
    m.model.bake();
    expect(m.model.baked).not.toBeNull();
    const after = draws(m.root);
    expect(after, `${before} → ${after}`).toBeLessThanOrEqual(4);
    expect(m.model.baked!.skeleton.bones.length).toBeLessThanOrEqual(boxes);
  });
});
