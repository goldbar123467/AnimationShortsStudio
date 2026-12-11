import * as THREE from 'three';
import { Rig } from '../anim/rig';
import { buildWeapon, weaponLookOf } from './gearArt';
import { GearKit, type BoxOpts } from './gearMesh';
import { CharModel } from './Model';

/**
 * Tanek's model, built in code on the jointed rig: a
 * hooded long coat over plate, a frost-blue scarf in three links, a pauldron
 * on the left shoulder, wrapped forearms ending in claw gauntlets with three
 * blades a hand, a dark face plate with two glowing eye slits. Every joint's
 * boxes merge into one mesh (GearKit), and in a browser the whole model bakes
 * into one skinned mesh (bake.ts); the eyes, blade edges and Frostquake's ice
 * glow through the model's pulse, which the pose's `glow` drives.
 *
 * Taller and leaner than a hero (about 2.1 tiles to the hood), so he reads as
 * someone else beside the party from the isometric camera.
 */

/** His palette: colors live in the art code (17's rule). */
export const TANEK_PAL = {
  coat: '#1f2733',
  coatHi: '#2c384a',
  hood: '#18202a',
  plate: '#5b6b80',
  plateHi: '#8c9db3',
  trim: '#b9c7d6',
  scarf: '#4fb4ea',
  scarfDark: '#2d7fb6',
  wrap: '#cfc4aa',
  leather: '#4a3a2e',
  pants: '#262b36',
  boot: '#1c2028',
  skin: '#c49a76',
  face: '#232b36',
  eye: '#35505c',
  eyeGlow: '#8ff4ff',
  blade: '#dff7ff',
  bladeGlow: '#6fe0ff',
  ice: '#a8ecff',
} as const;

export interface TanekParts {
  model: CharModel;
  rig: Rig;
}

/** Glow that follows the model's pulse (the pose's `glow`). */
const lit = (color: string, k = 1): BoxOpts => ({ glow: color, k, pulse: true });

export function buildTanek(): TanekParts {
  const m = new CharModel();
  m.kind = 'humanoid';
  m.height = 2.1;
  m.trails = true;
  const P = TANEK_PAL;
  const rig = new Rig(m.body);
  const k = new GearKit(m);

  // ---- hips, pelvis, belt and the coat's tails (open at the front, so the legs stride clear)
  const hips = rig.joint('hips', m.body, 0, 0.96, 0);
  k.box(hips, 0.42, 0.2, 0.26, 0, -0.02, 0, P.pants);
  k.box(hips, 0.46, 0.08, 0.29, 0, 0.08, 0, P.leather);
  k.box(hips, 0.1, 0.07, 0.04, 0, 0.08, 0.15, P.trim);
  // a pouch and a sheath strap on the belt
  k.box(hips, 0.1, 0.12, 0.08, -0.2, -0.02, 0.08, P.leather);
  k.box(hips, 0.44, 0.56, 0.05, 0, -0.27, -0.16, P.coat);
  k.box(hips, 0.42, 0.04, 0.055, 0, -0.53, -0.16, P.coatHi);
  for (const s of [-1, 1]) {
    k.box(hips, 0.06, 0.5, 0.24, s * 0.23, -0.24, -0.05, P.coat);
    k.box(hips, 0.065, 0.04, 0.24, s * 0.23, -0.47, -0.05, P.coatHi);
  }

  // ---- spine and chest: the coat, a breastplate, the high collar
  const spine = rig.joint('spine', 'hips', 0, 0.1, 0);
  k.box(spine, 0.38, 0.28, 0.24, 0, 0.12, 0, P.coat);
  k.box(spine, 0.34, 0.08, 0.26, 0, 0.04, 0.0, P.leather);
  const chest = rig.joint('chest', 'spine', 0, 0.27, 0);
  k.box(chest, 0.5, 0.36, 0.28, 0, 0.15, 0, P.coat);
  k.box(chest, 0.4, 0.26, 0.05, 0, 0.17, 0.15, P.plate);
  k.box(chest, 0.3, 0.05, 0.06, 0, 0.27, 0.16, P.plateHi);
  k.box(chest, 0.04, 0.22, 0.06, 0, 0.15, 0.17, P.trim);
  // a strap across the chest to the right hip
  k.box(chest, 0.06, 0.5, 0.04, 0.02, 0.12, 0.17, P.leather, { rz: 0.75 });
  // the collar, high at the back and sides
  k.box(chest, 0.48, 0.16, 0.07, 0, 0.38, -0.12, P.coatHi);
  for (const s of [-1, 1]) k.box(chest, 0.07, 0.14, 0.24, s * 0.21, 0.37, -0.02, P.coatHi);
  // the scarf's wrap round the neck
  k.box(chest, 0.34, 0.11, 0.3, 0, 0.36, 0.02, P.scarf);
  k.box(chest, 0.35, 0.03, 0.31, 0, 0.32, 0.02, P.scarfDark);

  // ---- neck and head: a hood, a face plate, two eye slits
  const neck = rig.joint('neck', 'chest', 0, 0.36, 0);
  k.box(neck, 0.15, 0.12, 0.15, 0, 0.04, 0, P.skin);
  const head = rig.joint('head', 'neck', 0, 0.09, 0.01);
  k.box(head, 0.36, 0.38, 0.36, 0, 0.18, 0, P.skin);
  k.box(head, 0.32, 0.2, 0.05, 0, 0.21, 0.17, P.face);
  for (const s of [-1, 1]) k.box(head, 0.09, 0.03, 0.03, s * 0.075, 0.23, 0.2, P.eye, lit(P.eyeGlow, 1.7));
  k.box(head, 0.03, 0.12, 0.03, 0, 0.17, 0.2, P.plateHi);
  // the jaw shows under the plate; a scar line on it
  k.box(head, 0.26, 0.04, 0.03, 0, 0.06, 0.18, '#a87e5e');
  // the hood: a crown, a back and sides, a peak over the brow
  k.box(head, 0.44, 0.1, 0.44, 0, 0.4, -0.01, P.hood);
  k.box(head, 0.44, 0.42, 0.08, 0, 0.2, -0.2, P.hood);
  for (const s of [-1, 1]) k.box(head, 0.07, 0.42, 0.4, s * 0.21, 0.2, 0.0, P.hood);
  k.box(head, 0.4, 0.07, 0.1, 0, 0.38, 0.19, P.hood);
  k.box(head, 0.36, 0.03, 0.03, 0, 0.35, 0.235, P.scarfDark);

  // ---- arms: shoulder, elbow, wrist, the blades at the knuckles
  for (const s of [-1, 1] as const) {
    const L = s < 0;
    const sh = rig.joint(L ? 'shL' : 'shR', 'chest', s * 0.31, 0.27, 0);
    k.box(sh, 0.16, 0.34, 0.16, 0, -0.15, 0, P.coat);
    k.box(sh, 0.17, 0.06, 0.17, 0, -0.3, 0, P.coatHi);
    if (L) {
      // the pauldron: two plates and the ice crystals grown through them
      k.box(sh, 0.26, 0.11, 0.26, -0.03, 0.03, 0, P.plate);
      k.box(sh, 0.24, 0.09, 0.24, -0.05, -0.06, 0, P.plateHi);
      k.box(sh, 0.27, 0.025, 0.27, -0.03, 0.085, 0, P.trim);
      k.box(sh, 0.05, 0.16, 0.05, -0.08, 0.15, 0.04, P.ice, { ...lit(P.bladeGlow, 0.6), rz: 0.35 });
      k.box(sh, 0.04, 0.12, 0.04, -0.02, 0.13, -0.06, P.ice, { ...lit(P.bladeGlow, 0.6), rz: -0.2, rx: 0.3 });
    } else {
      k.box(sh, 0.18, 0.06, 0.18, 0, 0.04, 0, P.leather);
    }
    const el = rig.joint(L ? 'elL' : 'elR', sh, 0, -0.33, 0);
    k.box(el, 0.14, 0.3, 0.14, 0, -0.14, 0, P.wrap);
    for (const y of [-0.06, -0.14, -0.22]) k.box(el, 0.145, 0.025, 0.145, 0, y, 0, '#b3a88e');
    k.box(el, 0.16, 0.15, 0.16, 0, -0.2, 0.0, P.plate);
    k.box(el, 0.17, 0.03, 0.17, 0, -0.13, 0.0, P.trim);
    const wr = rig.joint(L ? 'wrL' : 'wrR', el, 0, -0.3, 0);
    // the gauntlet: a fist with a knuckle plate on its front
    k.box(wr, 0.15, 0.13, 0.15, 0, -0.06, 0, P.boot);
    k.box(wr, 0.16, 0.05, 0.08, 0, -0.1, 0.05, P.plateHi);
    const claw = rig.joint(L ? 'clawL' : 'clawR', wr, 0, -0.11, 0.035);
    // the blades: a pivot of their own that `claws` scales along their length
    const blades = new THREE.Group();
    claw.add(blades);
    rig.blades.push(blades);
    for (const i of [-1, 0, 1]) {
      k.box(blades, 0.026, 0.44, 0.045, i * 0.048, -0.22, 0, P.blade, { rz: i * 0.05 });
      k.box(blades, 0.012, 0.4, 0.05, i * 0.048 + 0.008, -0.24, 0.002, P.bladeGlow, { ...lit(P.bladeGlow, 1.3), rz: i * 0.05 });
      k.box(blades, 0.02, 0.08, 0.035, i * 0.05, -0.47, 0, P.blade, { rz: i * 0.05 + 0.35, ...lit(P.bladeGlow, 0.6) });
    }
  }

  // ---- legs: hip, knee, ankle
  for (const s of [-1, 1] as const) {
    const L = s < 0;
    const hip = rig.joint(L ? 'hipL' : 'hipR', 'hips', s * 0.12, -0.07, 0);
    k.box(hip, 0.18, 0.44, 0.2, 0, -0.21, 0, P.pants);
    k.box(hip, 0.15, 0.2, 0.04, 0, -0.17, 0.11, P.plate);
    const kn = rig.joint(L ? 'knL' : 'knR', hip, 0, -0.44, 0);
    k.box(kn, 0.15, 0.1, 0.06, 0, 0, 0.1, P.plateHi);
    k.box(kn, 0.17, 0.4, 0.19, 0, -0.2, 0, P.boot);
    k.box(kn, 0.18, 0.05, 0.2, 0, -0.04, 0, P.leather);
    const an = rig.joint(L ? 'anL' : 'anR', kn, 0, -0.41, 0);
    k.box(an, 0.18, 0.1, 0.32, 0, -0.04, 0.05, P.boot);
    k.box(an, 0.19, 0.03, 0.08, 0, 0.0, 0.17, P.plate);
  }

  // ---- the scarf: three links down the back from the neck
  const sc1 = rig.joint('scarf1', 'chest', 0.06, 0.36, -0.16);
  k.box(sc1, 0.17, 0.28, 0.05, 0, -0.14, 0, P.scarf);
  const sc2 = rig.joint('scarf2', sc1, 0, -0.28, 0);
  k.box(sc2, 0.16, 0.28, 0.045, 0, -0.14, 0, P.scarf);
  k.box(sc2, 0.165, 0.04, 0.05, 0, -0.06, 0, P.scarfDark);
  const sc3 = rig.joint('scarf3', sc2, 0, -0.28, 0);
  k.box(sc3, 0.15, 0.22, 0.04, 0, -0.11, 0, P.scarf);
  k.box(sc3, 0.155, 0.06, 0.045, 0, -0.21, 0, P.scarfDark);

  // ---- the prop: Frostquake in the right hand, hidden until drawn (`propS`)
  const prop = rig.joint('prop', 'wrR', 0, -0.06, 0);
  buildWeapon(k, prop, new THREE.Group(), 'war_hammer', weaponLookOf({ item: 'frostquake', set: 'super', tier: 4, sup: 'frostquake' }, P.bladeGlow, 'frost'));
  prop.visible = false;

  k.merge();
  return { model: m, rig };
}
