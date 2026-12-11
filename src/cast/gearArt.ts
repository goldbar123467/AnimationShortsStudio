import * as THREE from 'three';
import type { HeroLook } from './looks';
import type { GearLook, GearSetId, GearTier, SlotLook } from './looks';
import type { GearKit } from './gearMesh';

/**
 * Gear looks' art: each set's palette and crest, and
 * the 3D pieces a hero wears per class, armor slot and tier. The painted skin
 * (`heroSkin.ts`) reads the same regions, so both layers agree. Tier 1
 * (Uncommon, the starter kit) is today's look: the creator's headgear, hair,
 * robe and cape and the class's pauldrons or quiver.
 */

// ---------------------------------------------------------------------------
// Palettes

/** The shape a set puts on helms and shoulders. */
export type Crest = 'none' | 'leaf' | 'moss' | 'vent' | 'disc' | 'shard' | 'thorn' | 'fin' | 'flame' | 'ray' | 'crown' | 'crystal' | 'prong' | 'pelt' | 'wing' | 'bone' | 'rune' | 'antenna' | 'tailfan' | 'feathers';

export interface SetPal {
  /** Plates, helms, the warrior's mail. */
  metal: string;
  dark: string;
  /** Edges, bands and the crest. */
  trim: string;
  leather: string;
  /** Capes and sashes when the creator chose no cape color. */
  cloth: string;
  gem: string;
  glow: string | null;
  crest: Crest;
}

export const SET_PAL: Record<Exclude<GearSetId, 'super'>, SetPal> = {
  iron: { metal: '#8a8e96', dark: '#5a5e66', trim: '#6e727a', leather: '#5a4630', cloth: '#6a6458', gem: '#8a8e96', glow: null, crest: 'none' },
  steel: { metal: '#aab0bc', dark: '#7a808c', trim: '#c8ccd8', leather: '#6a4a2a', cloth: '#7a2a2a', gem: '#c8ccd8', glow: null, crest: 'none' },
  heartwood: { metal: '#7a5232', dark: '#4e3420', trim: '#5aa83a', leather: '#6a4a2a', cloth: '#3f6a2a', gem: '#9ae05a', glow: null, crest: 'leaf' },
  bog_iron: { metal: '#5e6c60', dark: '#36423a', trim: '#8a9a5a', leather: '#3e3a2a', cloth: '#4a5a3a', gem: '#7a9a4a', glow: null, crest: 'moss' },
  ember_ore: { metal: '#3c3436', dark: '#221c1e', trim: '#c8642a', leather: '#3a2a22', cloth: '#5a2a1a', gem: '#ff8a2a', glow: '#ff5a10', crest: 'vent' },
  sunstone: { metal: '#d8b878', dark: '#a8844a', trim: '#f4dc98', leather: '#8a6a3a', cloth: '#c8a060', gem: '#ffcc4a', glow: null, crest: 'disc' },
  obsidian: { metal: '#2c2634', dark: '#16121c', trim: '#9a6ad8', leather: '#2a2230', cloth: '#3a2a4a', gem: '#b88aff', glow: null, crest: 'shard' },
  thorn_court: { metal: '#4e3c22', dark: '#2a2014', trim: '#3aa83a', leather: '#3a2a1a', cloth: '#2a5a2a', gem: '#8aff5a', glow: '#40e030', crest: 'thorn' },
  mire_court: { metal: '#3a7a7a', dark: '#24504e', trim: '#bfe8ff', leather: '#2e4a4a', cloth: '#2a5a6a', gem: '#8af0ff', glow: '#30c8ff', crest: 'fin' },
  ember_court: { metal: '#8a1a1a', dark: '#4e0e0e', trim: '#ffb02e', leather: '#4a1a12', cloth: '#a8281a', gem: '#ff8a2a', glow: '#ff6010', crest: 'flame' },
  sun_court: { metal: '#ece4d0', dark: '#b8a888', trim: '#ffd24a', leather: '#a8844a', cloth: '#f4f0e0', gem: '#ffe880', glow: '#ffc830', crest: 'ray' },
  high_court: { metal: '#24242c', dark: '#121218', trim: '#c8ccd8', leather: '#1e1e26', cloth: '#2a1a3a', gem: '#c070ff', glow: '#9040ff', crest: 'crown' },
  rift: { metal: '#1e2230', dark: '#10121a', trim: '#4af0ff', leather: '#1a1a26', cloth: '#2a2a4a', gem: '#ff4af0', glow: '#30d8ff', crest: 'crystal' },
  // the Cafeteria set: tray steel, an apron's white, ketchup red and mustard
  cafeteria: { metal: '#c8ccd4', dark: '#7e828c', trim: '#e0322e', leather: '#f2eee4', cloth: '#e0322e', gem: '#ffd23a', glow: '#ffb020', crest: 'disc' },
  // the loot surge's sets: Bastion's grey plate and blue, Hivewarden's amber and black, Starweave's night blue and violet, Duskrunner's black and teal
  bastion: { metal: '#8a929e', dark: '#4a5260', trim: '#3a7ad8', leather: '#3a3a46', cloth: '#2a4a8a', gem: '#9ac8ff', glow: '#4a9aff', crest: 'prong' },
  hivewarden: { metal: '#e0a020', dark: '#2a2218', trim: '#1a1a1a', leather: '#4a3a1a', cloth: '#f0c040', gem: '#ffe070', glow: '#ffc020', crest: 'disc' },
  starweave: { metal: '#2a2a6a', dark: '#14143a', trim: '#b080ff', leather: '#1e1e3a', cloth: '#3a2a8a', gem: '#e0d0ff', glow: '#a070ff', crest: 'rune' },
  duskrunner: { metal: '#1e2226', dark: '#0e1012', trim: '#30c8b8', leather: '#1a1e22', cloth: '#18403c', gem: '#80fff0', glow: '#20e0c8', crest: 'shard' },
  // the Star Siege's set: white and chrome plate, gunmetal, cyan trim and glow
  orbital: { metal: '#e6ebf2', dark: '#4a505c', trim: '#4ad8ff', leather: '#3a3f4a', cloth: '#c8d0dc', gem: '#a8f4ff', glow: '#30d0ff', crest: 'antenna' },
  // the Thanksgiving event's sets: a turkey's bronze and chestnut feathers with a wattle red and
  // a fanned tail; and the Heritage set, the owner's Native American set made with the tribes' approval: bright buckskin
  // and fringe, beadwork in turquoise, red, yellow and white, and a full feathered headdress (names in armor.csv)
  turkey: { metal: '#8a5a2e', dark: '#4a2c18', trim: '#d8892e', leather: '#5a3a1e', cloth: '#a83a2a', gem: '#ff5a3a', glow: '#ffb04a', crest: 'tailfan' },
  heritage: { metal: '#d2a56a', dark: '#3a2416', trim: '#20c8b8', leather: '#9a6a3e', cloth: '#d83a2a', gem: '#f6f2e8', glow: '#ffcf6a', crest: 'feathers' },
};

/** Each Super's colors; its own shapes come from `superPiece`. */
export const SUPER_PAL: Record<string, SetPal> = {
  // Super armor
  ironvow: { metal: '#c8ccd8', dark: '#7a808c', trim: '#ffd24a', leather: '#5a3a1a', cloth: '#f4f0e0', gem: '#fff2a0', glow: '#ffd040', crest: 'crown' },
  emberclasp: { metal: '#3a2a26', dark: '#1e1412', trim: '#ff8a2a', leather: '#3a2218', cloth: '#7a1a10', gem: '#ffb02e', glow: '#ff5010', crest: 'flame' },
  stormcrown: { metal: '#d8e4f0', dark: '#8a9aac', trim: '#8ad8ff', leather: '#3a4a5a', cloth: '#2a4a6a', gem: '#c8f4ff', glow: '#60c8ff', crest: 'prong' },
  packleader: { metal: '#8a8278', dark: '#5a544c', trim: '#c8945a', leather: '#5a4630', cloth: '#6a5a4a', gem: '#ffd24a', glow: '#ffb020', crest: 'pelt' },
  twostep: { metal: '#e8f0f4', dark: '#a8b8c0', trim: '#6ad8a8', leather: '#4a5a4a', cloth: '#2a6a5a', gem: '#8affd0', glow: '#40f0b0', crest: 'wing' },
  farsight: { metal: '#c8945a', dark: '#6a4a2a', trim: '#e8d8b0', leather: '#3a4a2a', cloth: '#2f4a26', gem: '#8af0ff', glow: '#40d8ff', crest: 'none' },
  ashcrown: { metal: '#2a2222', dark: '#141010', trim: '#ff9a3a', leather: '#2a1a14', cloth: '#5a1a10', gem: '#ffb02e', glow: '#ff5a10', crest: 'flame' },
  bonebinder: { metal: '#e8e4d4', dark: '#a8a494', trim: '#5ad88a', leather: '#2a2a32', cloth: '#1a2a22', gem: '#8affb0', glow: '#30ff80', crest: 'bone' },
  spellweave: { metal: '#2a2a6a', dark: '#16163a', trim: '#b080ff', leather: '#2a2a4a', cloth: '#3a2a8a', gem: '#e0c0ff', glow: '#a060ff', crest: 'rune' },
  nightveil: { metal: '#1a1a22', dark: '#0c0c10', trim: '#8a3ab8', leather: '#141418', cloth: '#1e1028', gem: '#d8a0ff', glow: '#a040e0', crest: 'shard' },
  rimehand: { metal: '#bfe8ff', dark: '#7ab0d0', trim: '#ffffff', leather: '#2a3a4a', cloth: '#3a5a7a', gem: '#e8f8ff', glow: '#60d8ff', crest: 'crystal' },
  blinkstep: { metal: '#3a2a4a', dark: '#1e1428', trim: '#d8a0ff', leather: '#2a1e34', cloth: '#4a2a6a', gem: '#f0d0ff', glow: '#b060ff', crest: 'wing' },
  // Super weapons
  brightline: { metal: '#fff6e0', dark: '#c8b890', trim: '#ffb02e', leather: '#5a2a1a', cloth: '#a8281a', gem: '#fff2a0', glow: '#ff9a20', crest: 'ray' },
  bellhammer: { metal: '#c8944a', dark: '#8a5a2a', trim: '#e8d8b0', leather: '#3a2a1a', cloth: '#2a4a6a', gem: '#c8f4ff', glow: '#60c8ff', crest: 'prong' },
  frostquake: { metal: '#dff4ff', dark: '#2a3a5a', trim: '#ffffff', leather: '#2a4a7a', cloth: '#3a5a7a', gem: '#8af0ff', glow: '#40c8ff', crest: 'crystal' },
  hailfeather: { metal: '#dff4ff', dark: '#8ab8d8', trim: '#ffffff', leather: '#3a4a5a', cloth: '#3a5a7a', gem: '#e8f8ff', glow: '#60d8ff', crest: 'crystal' },
  farglass: { metal: '#2a3a4a', dark: '#16202a', trim: '#c8d8e8', leather: '#3a2a1a', cloth: '#2a4a6a', gem: '#c8f4ff', glow: '#60c8ff', crest: 'prong' },
  cinderfall: { metal: '#3a2a26', dark: '#1e1412', trim: '#ff8a2a', leather: '#3a2218', cloth: '#7a1a10', gem: '#ffd060', glow: '#ff5010', crest: 'flame' },
  gravemark: { metal: '#e8e4d4', dark: '#a8a494', trim: '#8a3ab8', leather: '#1a1a22', cloth: '#1e1028', gem: '#d8a0ff', glow: '#a040e0', crest: 'bone' },
  mirrorblade: { metal: '#f0f6ff', dark: '#a8b8c8', trim: '#c8ccd8', leather: '#2a2a3a', cloth: '#3a3a4a', gem: '#ffffff', glow: '#c8e0ff', crest: 'shard' },
  needlewind: { metal: '#e8f4ff', dark: '#8ab8d8', trim: '#bfe8ff', leather: '#2a3a4a', cloth: '#3a5a7a', gem: '#e8f8ff', glow: '#60d8ff', crest: 'crystal' },
  stormjaw: { metal: '#2a2a3a', dark: '#16161e', trim: '#e8e4d4', leather: '#3a2a1a', cloth: '#2a4a6a', gem: '#c8f4ff', glow: '#60c8ff', crest: 'prong' },
  longwatch: { metal: '#6a7a8a', dark: '#3a4a5a', trim: '#dff4ff', leather: '#3a2a1a', cloth: '#3a5a7a', gem: '#e8f8ff', glow: '#60d8ff', crest: 'crystal' },
  undertow: { metal: '#1a2a3a', dark: '#0c141e', trim: '#4a8ad8', leather: '#1a1a26', cloth: '#1a2a4a', gem: '#8ab8ff', glow: '#4060e0', crest: 'fin' },
  sunwheel: { metal: '#ffd24a', dark: '#c8943a', trim: '#fff2a0', leather: '#5a3a1a', cloth: '#a8281a', gem: '#fff2a0', glow: '#ff8a20', crest: 'ray' },
  // the Cafeteria's Supers
  grillmaster: { metal: '#3a3a40', dark: '#1a1a1e', trim: '#c8ccd4', leather: '#4a2a1a', cloth: '#a8281a', gem: '#ffb02e', glow: '#ff6010', crest: 'flame' },
  skewer: { metal: '#d8dce4', dark: '#8a8e98', trim: '#ffffff', leather: '#5a3a1a', cloth: '#a8281a', gem: '#ffd23a', glow: '#fff2a0', crest: 'prong' },
  simmer: { metal: '#c8ccd4', dark: '#6a6e78', trim: '#ff8a2a', leather: '#3a2218', cloth: '#7a1a10', gem: '#ffd060', glow: '#ff5010', crest: 'flame' },
  carvers: { metal: '#eef2f8', dark: '#9aa0aa', trim: '#ffd23a', leather: '#2a2a3a', cloth: '#2a4a6a', gem: '#c8f4ff', glow: '#60c8ff', crest: 'shard' },
  lunch_lady: { metal: '#eef1f6', dark: '#9ca2ae', trim: '#ffd23a', leather: '#e0322e', cloth: '#f2eee4', gem: '#ffffff', glow: '#e8f4ff', crest: 'ray' },
  // the blasters' Supers
  starfall: { metal: '#e8ecf4', dark: '#2a2e3a', trim: '#ffd23a', leather: '#1a1c24', cloth: '#2a3a6a', gem: '#fff6c0', glow: '#ffd84a', crest: 'ray' },
  nova: { metal: '#f2f4f8', dark: '#3a3e4a', trim: '#4ad8ff', leather: '#22242c', cloth: '#1a3a5a', gem: '#e0f8ff', glow: '#7a5aff', crest: 'ray' },
  ion_lance: { metal: '#2a3442', dark: '#141a22', trim: '#8af0ff', leather: '#1a1e26', cloth: '#1a3a5a', gem: '#c8f8ff', glow: '#40d8ff', crest: 'prong' },
  skybloom: { metal: '#e85a9a', dark: '#a83a6a', trim: '#ffd24a', leather: '#5a3a2a', cloth: '#e85a9a', gem: '#fff2a0', glow: '#ffb030', crest: 'ray' },
  stitcher: { metal: '#3a3a4a', dark: '#1e1e28', trim: '#c8ccd8', leather: '#3a2a1a', cloth: '#2a4a6a', gem: '#c8f4ff', glow: '#60c8ff', crest: 'prong' },
  cliffbreaker: { metal: '#8a8a8a', dark: '#5a5a5a', trim: '#c8b890', leather: '#4a3a2a', cloth: '#6a5a4a', gem: '#fff0c0', glow: '#ffd890', crest: 'none' },
  sinkhole: { metal: '#2a2a32', dark: '#16161c', trim: '#8a3ab8', leather: '#1a1a22', cloth: '#1e1028', gem: '#d8a0ff', glow: '#8030c0', crest: 'shard' },
  // the Shadow Claws' Supers: Penumbra night black and pale violet, Eclipse a dark disc with a gold corona
  penumbra: { metal: '#1a1622', dark: '#0c0a10', trim: '#c8a0ff', leather: '#1a1622', cloth: '#2a1a3a', gem: '#f4e8ff', glow: '#b060ff', crest: 'shard' },
  eclipse: { metal: '#2a2430', dark: '#100c14', trim: '#ffb040', leather: '#1a141e', cloth: '#3a1a2a', gem: '#fff0c0', glow: '#ff9a2a', crest: 'ray' },
  // the Star Siege's mission Supers: chrome and gunmetal with each one's light
  photon_edge: { metal: '#e8f0ff', dark: '#3a4252', trim: '#8af0ff', leather: '#1a1e28', cloth: '#1a3a5a', gem: '#ffffff', glow: '#4af0ff', crest: 'ray' },
  pulse_carbine: { metal: '#dfe6f0', dark: '#2a3040', trim: '#5affd0', leather: '#1c2028', cloth: '#1a4a4a', gem: '#e0fff4', glow: '#30ffc0', crest: 'prong' },
  graviton: { metal: '#2a2636', dark: '#14121c', trim: '#b070ff', leather: '#1a1824', cloth: '#2a1a4a', gem: '#f0e0ff', glow: '#9a40ff', crest: 'shard' },
  fusion_maul: { metal: '#3a3438', dark: '#1a1618', trim: '#ffb040', leather: '#2a1a14', cloth: '#6a1a10', gem: '#fff0c0', glow: '#ff6a10', crest: 'flame' },
  railspike: { metal: '#c8d0dc', dark: '#30343e', trim: '#ffe84a', leather: '#1e2028', cloth: '#2a3a5a', gem: '#fffbe0', glow: '#ffd020', crest: 'prong' },
  zero_point: { metal: '#e8f8ff', dark: '#5a7a98', trim: '#ffffff', leather: '#2a3a4a', cloth: '#2a4a6a', gem: '#e8fbff', glow: '#7ae0ff', crest: 'crystal' },
  quasar: { metal: '#24283a', dark: '#10121c', trim: '#ff6ad8', leather: '#1a1a26', cloth: '#3a1a4a', gem: '#ffe0f8', glow: '#ff40c0', crest: 'prong' },
  void_rake: { metal: '#18161e', dark: '#08070c', trim: '#6a40ff', leather: '#141218', cloth: '#1e1430', gem: '#d8c8ff', glow: '#5a30ff', crest: 'shard' },
  comet_glaive: { metal: '#f0f6ff', dark: '#6a8aa8', trim: '#a8e8ff', leather: '#2a3446', cloth: '#2a4a7a', gem: '#ffffff', glow: '#8ad8ff', crest: 'ray' },
  singularity: { metal: '#141418', dark: '#060608', trim: '#ff9a2a', leather: '#1a1414', cloth: '#3a1410', gem: '#ffffff', glow: '#ff7a1a', crest: 'ray' },
  // the Thanksgiving event's Supers
  wishbone: { metal: '#f0e6d2', dark: '#5a3a22', trim: '#c8962e', leather: '#6a3a1e', cloth: '#8a2a1a', gem: '#e0f6ff', glow: '#8ad8ff', crest: 'bone' },
  the_carver: { metal: '#dfe4ea', dark: '#3a2a1e', trim: '#c8962e', leather: '#7a4424', cloth: '#8a2a1a', gem: '#ffd27a', glow: '#ff8a3a', crest: 'flame' },
  cornpopper: { metal: '#f2d24a', dark: '#4a5a22', trim: '#8ac83a', leather: '#5a3a1e', cloth: '#3a5a1a', gem: '#fff6c8', glow: '#ffe680', crest: 'leaf' },
  the_gobbler: { metal: '#8a5a2e', dark: '#3a2414', trim: '#d8892e', leather: '#4a2a14', cloth: '#a83a2a', gem: '#ff5a3a', glow: '#ff7a3a', crest: 'wing' },
};

/** A color lightened (k > 0) or darkened (k < 0), as a hex string. */
export function shade(hex: string, k: number): string {
  const c = new THREE.Color(hex);
  if (k < 0) c.multiplyScalar(1 + k);
  else c.lerp(new THREE.Color(1, 1, 1), k);
  return `#${c.getHexString()}`;
}

// ---------------------------------------------------------------------------
// Regions: what one armor slot paints and builds

export interface Region extends SetPal {
  tier: GearTier;
  set: GearSetId;
  /** The Super's own id. */
  sup: string | null;
}

const DEFAULT_LEATHER = '#6a4a2a';

/** Tier 1 when there is no gear (townsfolk, the creator): today's look. */
const TODAY: SlotLook = { item: '' as SlotLook['item'], set: 'steel', tier: 1, sup: null };

/**
 * The colors a slot draws with. Common and Uncommon use the creator's accent
 * for trim and today's steel and leather; Rare and up their set's.
 */
export function regionOf(s: SlotLook | null | undefined, look: HeroLook): Region {
  const slot = s ?? TODAY;
  const leather = look.kit === 'rogue' ? '#3a2e26' : DEFAULT_LEATHER;
  if (slot.tier <= 1) {
    const pal = SET_PAL[slot.tier === 0 ? 'iron' : 'steel'];
    return { ...pal, trim: slot.tier === 0 ? pal.trim : look.accent, gem: look.accent, leather: slot.tier === 0 ? pal.leather : leather, cloth: look.cape ?? pal.cloth, tier: slot.tier, set: slot.set, sup: null };
  }
  const pal = (slot.sup ? SUPER_PAL[slot.sup] : null) ?? SET_PAL[slot.set === 'super' ? 'sun_court' : slot.set];
  return { ...pal, tier: slot.tier, set: slot.set, sup: slot.sup };
}

/** The five armor regions of a hero. */
export interface ArmorRegions {
  head: Region;
  arms: Region;
  chest: Region;
  legs: Region;
  cls: Region;
}

export function armorRegions(gear: GearLook | null | undefined, look: HeroLook): ArmorRegions {
  return {
    head: regionOf(gear?.head, look),
    arms: regionOf(gear?.arms, look),
    chest: regionOf(gear?.chest, look),
    legs: regionOf(gear?.legs, look),
    cls: regionOf(gear?.class_item, look),
  };
}

/** The painted skin's part of a cache key: each armor region's set and tier. */
export function regionsKey(r: ArmorRegions): string {
  return [r.head, r.arms, r.chest, r.legs, r.cls].map((x) => `${x.sup ?? x.set}${x.tier}`).join('.');
}

// ---------------------------------------------------------------------------
// Builders

/** The pivots gear hangs on (the blocky rig's, Model.ts `blockyBody`), and the cape's, made on first use. */
export interface Rig {
  head: THREE.Object3D;
  torso: THREE.Object3D;
  armL: THREE.Object3D;
  armR: THREE.Object3D;
  legL: THREE.Object3D;
  legR: THREE.Object3D;
  body: THREE.Object3D;
  cape(): THREE.Object3D;
}

interface Ctx {
  k: GearKit;
  r: Rig;
  look: HeroLook;
  R: ArmorRegions;
}

/** Size of the 3D pieces per tier. */
const SIZE = [0.92, 1, 1.12, 1.26, 1.3] as const;

const glowOf = (R: Region, k = 1) => (R.glow ? { glow: R.glow, k, pulse: R.tier === 4 } : {});

/**
 * A set's crest, growing up from (x, y, z) on pivot `p`; `s` scales it (1 is a
 * helm's). Rare crests are plain; Legendary and Super ones glow at the tips.
 */
export function crest(k: GearKit, p: THREE.Object3D, x: number, y: number, z: number, s: number, R: Region): void {
  const tr = R.trim;
  const tip = R.tier >= 3 ? glowOf(R) : {};
  const b = (w: number, h: number, d: number, dx: number, dy: number, dz: number, col: string, o = {}) => k.box(p, w * s, h * s, d * s, x + dx * s, y + dy * s, z + dz * s, col, o);
  switch (R.crest) {
    case 'leaf':
      b(0.06, 0.24, 0.13, -0.07, 0.1, 0, tr, { rz: 0.55 });
      b(0.06, 0.24, 0.13, 0.07, 0.1, 0, tr, { rz: -0.55 });
      b(0.05, 0.3, 0.11, 0, 0.14, 0, shade(tr, 0.2), tip);
      break;
    case 'moss':
      b(0.2, 0.08, 0.16, 0, 0.03, 0, tr);
      b(0.12, 0.08, 0.1, 0.05, 0.08, 0.03, shade(tr, -0.15));
      b(0.08, 0.06, 0.08, -0.06, 0.07, -0.04, shade(tr, 0.15));
      break;
    case 'vent':
      for (const dx of [-0.07, 0.07]) {
        b(0.07, 0.16, 0.07, dx, 0.08, 0, R.dark);
        b(0.05, 0.04, 0.05, dx, 0.17, 0, R.gem, glowOf(R, 1.2));
      }
      break;
    case 'disc':
      b(0.05, 0.12, 0.05, 0, 0.06, 0, R.dark);
      b(0.26, 0.26, 0.05, 0, 0.24, 0, R.gem, tip);
      b(0.3, 0.04, 0.06, 0, 0.38, 0, tr);
      b(0.3, 0.04, 0.06, 0, 0.1, 0, tr);
      break;
    case 'shard':
      b(0.06, 0.3, 0.06, 0, 0.14, 0, R.dark, { rz: 0.15 });
      b(0.05, 0.22, 0.05, -0.08, 0.1, 0.02, R.dark, { rz: 0.5 });
      b(0.05, 0.22, 0.05, 0.08, 0.1, -0.02, R.dark, { rz: -0.5 });
      b(0.02, 0.28, 0.07, 0.03, 0.14, 0, tr, R.tier >= 3 ? glowOf(R) : {});
      break;
    case 'thorn':
      for (const [dx, rz] of [[-0.12, 0.7], [-0.05, 0.25], [0.05, -0.25], [0.12, -0.7]] as const) {
        b(0.05, 0.22, 0.05, dx, 0.1, 0, R.dark, { rz });
        b(0.03, 0.06, 0.03, dx - Math.sin(rz) * 0.12, 0.22, 0, tr, tip);
      }
      break;
    case 'fin':
      b(0.05, 0.22, 0.36, 0, 0.11, -0.02, R.metal);
      b(0.06, 0.06, 0.4, 0, 0.24, -0.02, tr, tip);
      b(0.05, 0.12, 0.12, 0, 0.3, -0.12, tr, tip);
      break;
    case 'flame':
      b(0.2, 0.12, 0.16, 0, 0.06, 0, R.trim, glowOf(R, 0.6));
      b(0.14, 0.12, 0.12, 0.02, 0.16, 0, R.gem, glowOf(R, 0.9));
      b(0.08, 0.1, 0.08, -0.01, 0.26, 0, '#fff2a0', glowOf(R, 1.2));
      break;
    case 'ray':
      for (const rz of [-0.9, -0.45, 0, 0.45, 0.9]) b(0.04, 0.26, 0.05, -Math.sin(rz) * 0.12, Math.cos(rz) * 0.12, 0, tr, { ...tip, rz });
      b(0.12, 0.12, 0.06, 0, 0.03, 0.01, R.gem, tip);
      break;
    case 'crown':
      for (let i = 0; i < 5; i++) {
        const a = -0.6 + i * 0.3;
        b(0.05, i === 2 ? 0.22 : 0.15, 0.05, Math.sin(a) * 0.2, i === 2 ? 0.11 : 0.075, 0, tr);
      }
      b(0.07, 0.07, 0.06, 0, 0.27, 0, R.gem, tip);
      break;
    case 'crystal':
      b(0.08, 0.3, 0.08, 0, 0.15, 0, R.trim, { ...glowOf(R, 0.7), rz: 0.15 });
      b(0.06, 0.2, 0.06, -0.08, 0.1, 0, R.gem, { ...glowOf(R, 0.7), rz: 0.55 });
      b(0.06, 0.18, 0.06, 0.08, 0.09, 0, R.gem, { ...glowOf(R, 0.7), rz: -0.55 });
      break;
    case 'prong':
      for (const [dx, h] of [[-0.12, 0.18], [0, 0.3], [0.12, 0.18]] as const) {
        b(0.05, h, 0.05, dx, h / 2, 0, R.metal);
        b(0.06, 0.06, 0.06, dx, h + 0.02, 0, R.gem, glowOf(R, 1.1));
      }
      break;
    case 'pelt':
      b(0.24, 0.1, 0.24, 0, 0.05, 0, R.metal);
      b(0.08, 0.1, 0.06, -0.08, 0.13, 0.06, R.dark);
      b(0.08, 0.1, 0.06, 0.08, 0.13, 0.06, R.dark);
      break;
    case 'wing':
      b(0.04, 0.12, 0.3, 0, 0.08, -0.06, R.metal, { rx: -0.4 });
      b(0.04, 0.08, 0.22, 0, 0.16, -0.12, tr, { ...glowOf(R, 0.8), rx: -0.6 });
      break;
    case 'bone':
      b(0.16, 0.14, 0.14, 0, 0.08, 0, R.metal);
      b(0.04, 0.04, 0.02, -0.04, 0.09, 0.07, R.gem, glowOf(R, 1.2));
      b(0.04, 0.04, 0.02, 0.04, 0.09, 0.07, R.gem, glowOf(R, 1.2));
      break;
    case 'rune':
      b(0.16, 0.16, 0.04, 0, 0.12, 0, R.trim, { ...glowOf(R, 0.9), rz: Math.PI / 4 });
      b(0.08, 0.08, 0.05, 0, 0.12, 0, R.gem, glowOf(R, 1.2));
      break;
    case 'antenna':
      // a thin mast with a glowing tip to one side, a short fin to the other
      b(0.03, 0.34, 0.03, 0.08, 0.17, -0.02, R.dark);
      b(0.06, 0.06, 0.06, 0.08, 0.36, -0.02, R.gem, glowOf(R, 1.2));
      b(0.03, 0.12, 0.18, -0.06, 0.06, -0.02, R.metal);
      b(0.035, 0.03, 0.14, -0.06, 0.13, -0.02, tr, tip);
      break;
    case 'tailfan':
      // a turkey's tail: seven feathers fanned up and out behind, banded chestnut, orange and cream, glowing at the tips
      for (let i = 0; i < 7; i++) {
        const a = (i - 3) * 0.32;
        const col = i % 2 ? R.cloth : R.metal;
        b(0.07, 0.34, 0.03, Math.sin(a) * 0.15, 0.14 + Math.cos(a) * 0.12, -0.1, col, { rz: -a });
        b(0.075, 0.07, 0.035, Math.sin(a) * 0.3, 0.27 + Math.cos(a) * 0.24, -0.1, '#f0e2c4', { rz: -a });
        b(0.05, 0.04, 0.04, Math.sin(a) * 0.36, 0.3 + Math.cos(a) * 0.3, -0.1, tr, { ...tip, rz: -a });
      }
      break;
    case 'feathers': {
      // a feathered headdress: a browband of beads in turquoise, red, yellow and white, and a full crown of
      // nine long white feathers fanning out from it, tallest at the middle, each with a dark tip and a bright wrapped base
      const beads = [tr, R.cloth, '#f2c230', R.gem];
      for (let i = 0; i < 8; i++) b(0.05, 0.065, 0.06, (i - 3.5) * 0.05, 0.02, 0.05, beads[i % 4], i % 2 ? {} : glowOf(R, 0.6));
      for (let i = 0; i < 9; i++) {
        const a = (i - 4) * 0.24;
        const len = 0.5 - Math.abs(i - 4) * 0.03;
        const at = (d: number) => [Math.sin(a) * d, 0.06 + Math.cos(a) * d] as const;
        const [mx, my] = at(len / 2);
        b(0.055, len, 0.02, mx, my, -0.03, R.gem, { rz: -a });
        const [tx, ty] = at(len - 0.04);
        b(0.058, 0.09, 0.024, tx, ty, -0.03, R.dark, { ...tip, rz: -a });
        const [wx, wy] = at(0.06);
        b(0.065, 0.07, 0.03, wx, wy, -0.03, beads[i % 4], { rz: -a });
      }
      break;
    }
    case 'none':
      break;
  }
}

// ---------------------------------------------------------------------------
// Tier 1: today's pieces (the creator's headgear and hair, the class's gear)

/**
 * Volume for the creator's hair styles. The hairline itself is painted on the
 * hero's skin (heroSkin.ts); these add the parts that stick out: a cap of hair
 * on a bare head, the mohawk crest, a swept tuft, long hair, the ponytail and braids.
 */
export function hair(k: GearKit, head: THREE.Object3D, look: HeroLook, covered = !look.noHat): void {
  const style = look.hairStyle;
  if (!style || style === 'bald') return;
  const col = look.hair;
  if (!covered) {
    switch (style) {
      case 'buzz':
        break;
      case 'mohawk':
        k.box(head, 0.14, 0.2, 0.6, 0, 0.64, 0, col);
        break;
      case 'swept':
        k.box(head, 0.58, 0.07, 0.58, 0, 0.58, 0, col);
        k.box(head, 0.3, 0.1, 0.2, 0.16, 0.63, 0.18, col, { rz: -0.3 });
        break;
      default:
        k.box(head, 0.58, 0.07, 0.58, 0, 0.58, 0, col);
    }
  }
  switch (style) {
    case 'long':
      k.box(head, 0.58, 0.62, 0.06, 0, 0.26, -0.3, col);
      break;
    case 'ponytail':
      k.box(head, 0.14, 0.42, 0.14, 0, 0.2, -0.34, col);
      break;
    case 'braids':
      for (const s of [-1, 1]) k.box(head, 0.1, 0.5, 0.1, s * 0.3, 0.1, -0.12, col);
      break;
  }
}

/** The creator's headgear. */
function hat(c: Ctx): void {
  const { k, look } = c;
  const head = c.r.head;
  const col = look.hatColor;
  const acc = look.accent;
  switch (look.hat) {
    case 'helmet': {
      // dome, neck guard, a brow band and a crest that reads from above
      k.box(head, 0.62, 0.3, 0.62, 0, 0.47, 0, col);
      k.box(head, 0.62, 0.24, 0.1, 0, 0.36, -0.27, col);
      k.box(head, 0.64, 0.05, 0.64, 0, 0.34, 0, shade(col, -0.3));
      k.box(head, 0.08, 0.06, 0.66, 0, 0.64, 0, acc);
      k.box(head, 0.1, 0.2, 0.1, 0, 0.66, 0.2, acc);
      k.box(head, 0.08, 0.16, 0.05, 0, 0.27, 0.3, shade(col, -0.2));
      break;
    }
    case 'horned':
      k.box(head, 0.62, 0.3, 0.62, 0, 0.47, 0, col);
      for (const s of [-1, 1]) {
        k.box(head, 0.12, 0.12, 0.12, s * 0.36, 0.55, 0, '#e8e0c8');
        k.box(head, 0.1, 0.22, 0.1, s * 0.42, 0.72, 0, '#e8e0c8');
      }
      break;
    case 'crown':
      k.box(head, 0.62, 0.3, 0.62, 0, 0.47, 0, col);
      for (const [x, z] of [
        [-0.25, -0.25],
        [0.25, -0.25],
        [-0.25, 0.25],
        [0.25, 0.25],
        [0, 0.27],
      ])
        k.box(head, 0.1, 0.16, 0.1, x, 0.68, z, acc);
      break;
    case 'hood':
    case 'cowl':
      hood(k, head, col, shade(col, -0.35), look.hat === 'hood');
      break;
    case 'wizard':
      k.box(head, 0.86, 0.06, 0.86, 0, 0.6, 0, col);
      k.box(head, 0.52, 0.26, 0.52, 0, 0.76, 0, col);
      k.box(head, 0.36, 0.24, 0.36, 0.03, 0.98, -0.03, col);
      k.box(head, 0.2, 0.2, 0.2, 0.08, 1.16, -0.08, col);
      k.box(head, 0.54, 0.06, 0.54, 0, 0.66, 0, acc);
      break;
    case 'feather':
      k.box(head, 0.66, 0.16, 0.66, 0, 0.6, 0, col);
      k.box(head, 0.46, 0.14, 0.46, 0, 0.72, 0, col);
      k.box(head, 0.06, 0.4, 0.14, 0.24, 0.86, -0.1, acc, { rz: -0.4 });
      break;
    case 'fur':
      k.box(head, 0.64, 0.3, 0.64, 0, 0.47, 0, col);
      k.box(head, 0.16, 0.16, 0.16, -0.24, 0.66, 0, col);
      k.box(head, 0.16, 0.16, 0.16, 0.24, 0.66, 0, col);
      k.box(c.r.armL, 0.34, 0.16, 0.34, 0, 0.04, 0, col);
      k.box(c.r.armR, 0.34, 0.16, 0.34, 0, 0.04, 0, col);
      break;
    case 'skull':
      k.box(head, 0.62, 0.62, 0.62, 0, 0.3, -0.03, '#1a1a22');
      k.box(head, 0.46, 0.4, 0.06, 0, 0.5, 0.3, '#e8e4d4');
      k.box(head, 0.1, 0.1, 0.07, -0.1, 0.52, 0.31, '#1a1a22');
      k.box(head, 0.1, 0.1, 0.07, 0.1, 0.52, 0.31, '#1a1a22');
      break;
    case 'jester':
      k.box(head, 0.62, 0.22, 0.62, 0, 0.6, 0, col);
      k.box(head, 0.16, 0.36, 0.16, -0.26, 0.8, 0, col, { rz: 0.5 });
      k.box(head, 0.16, 0.36, 0.16, 0.26, 0.8, 0, acc, { rz: -0.5 });
      k.box(head, 0.12, 0.12, 0.12, -0.4, 0.98, 0, '#ffd24a');
      k.box(head, 0.12, 0.12, 0.12, 0.4, 0.98, 0, '#ffd24a');
      break;
    case 'hat':
      k.box(head, 0.8, 0.06, 0.8, 0, 0.58, 0, col);
      k.box(head, 0.5, 0.3, 0.5, 0, 0.74, 0, col);
      break;
  }
}

/** A hood over the head: crown, back, sides, a darker lining round the face and a seam over the crown. */
function hood(k: GearKit, head: THREE.Object3D, col: string, lining: string, peak: boolean, s = 1): void {
  k.box(head, 0.64 * s, 0.36, 0.64 * s, 0, 0.44, -0.02, col);
  k.box(head, 0.64 * s, 0.5, 0.12, 0, 0.24, -0.3 * s, col);
  k.box(head, 0.1, 0.5, 0.6 * s, -0.31 * s, 0.24, -0.02, col);
  k.box(head, 0.1, 0.5, 0.6 * s, 0.31 * s, 0.24, -0.02, col);
  k.box(head, 0.64 * s, 0.05, 0.04, 0, 0.28, 0.31 * s, lining);
  for (const x of [-1, 1]) k.box(head, 0.06, 0.5, 0.04, x * 0.3 * s, 0.24, 0.29 * s, lining);
  k.box(head, 0.04, 0.02, 0.62 * s, 0, 0.625, -0.02, lining);
  if (peak) k.box(head, 0.3, 0.2, 0.3, 0, 0.66, -0.15, col);
}

// ---------------------------------------------------------------------------
// Heads from Rare up

function warriorHelm(c: Ctx): void {
  const { k } = c;
  const R = c.R.head;
  const h = c.r.head;
  const s = SIZE[R.tier];
  // dome, brow band, neck guard and cheek guards
  k.box(h, 0.62 * s, 0.3, 0.62 * s, 0, 0.47, 0, R.metal);
  k.box(h, 0.64 * s, 0.06, 0.64 * s, 0, 0.34, 0, R.trim);
  k.box(h, 0.62 * s, 0.26, 0.1, 0, 0.34, -0.28 * s, R.metal);
  for (const x of [-1, 1]) k.box(h, 0.08, 0.28, 0.3, x * 0.31 * s, 0.22, 0.12, R.dark);
  // a nose guard; Legendary a full face guard with eye slits and a brow gem
  k.box(h, 0.08, 0.18, 0.05, 0, 0.25, 0.31 * s, R.dark);
  if (R.tier >= 3) {
    k.box(h, 0.56 * s, 0.07, 0.05, 0, 0.17, 0.31 * s, R.dark);
    k.box(h, 0.56 * s, 0.05, 0.05, 0, 0.35, 0.32 * s, R.trim);
    k.box(h, 0.1, 0.08, 0.04, 0, 0.36, 0.34 * s, R.gem, glowOf(R, 1.1));
    // a ridge over the dome front to back
    k.box(h, 0.1, 0.06, 0.66 * s, 0, 0.64, 0, R.trim);
  }
  crest(k, h, 0, 0.62, 0.02, R.tier >= 3 ? 1.25 : 1, R);
}

function rangerHood(c: Ctx): void {
  const { k } = c;
  const R = c.R.head;
  const h = c.r.head;
  const s = R.tier >= 3 ? 1.04 : 1;
  hood(k, h, R.leather === DEFAULT_LEATHER ? shade(R.cloth, -0.1) : R.cloth, R.dark, false, s);
  // a band round the crown with the crest on the side; Legendary a mask and the crest on top
  k.box(h, 0.66 * s, 0.06, 0.66 * s, 0, 0.42, -0.02, R.trim);
  if (R.tier >= 3) {
    // a mask over the nose and mouth, below the eyes (y 0.23–0.30)
    k.box(h, 0.56, 0.15, 0.05, 0, 0.125, 0.31, R.dark);
    k.box(h, 0.56, 0.03, 0.06, 0, 0.205, 0.32, R.trim);
    k.box(h, 0.08, 0.08, 0.04, 0, 0.5, 0.34, R.gem, glowOf(R, 1.1));
    crest(k, h, 0, 0.62, -0.04, 1.1, R);
  } else crest(k, h, 0.3, 0.44, 0.05, 0.7, R);
}

function mageHat(c: Ctx): void {
  const { k } = c;
  const R = c.R.head;
  const h = c.r.head;
  const col = R.cloth;
  const t3 = R.tier >= 3;
  // brim, a stack of shrinking tiers leaning back, a band with the crest in front
  k.box(h, t3 ? 0.96 : 0.88, 0.06, t3 ? 0.96 : 0.88, 0, 0.6, 0, col);
  k.box(h, 0.54, 0.28, 0.54, 0, 0.77, 0, col);
  k.box(h, 0.38, 0.26, 0.38, 0, 1.0, -0.04, shade(col, 0.06));
  k.box(h, 0.24, 0.24, 0.24, 0, 1.22, -0.1, col);
  k.box(h, 0.14, 0.18, 0.14, 0, 1.4, -0.17, shade(col, 0.06));
  k.box(h, 0.56, 0.07, 0.56, 0, 0.66, 0, R.trim);
  if (t3) {
    k.box(h, 0.98, 0.04, 0.98, 0, 0.635, 0, R.trim);
    // a crystal floating over the brim
    k.box(h, 0.12, 0.18, 0.12, 0, 0.98, 0.4, R.gem, { ...glowOf(R, 1.1), ry: Math.PI / 4 });
  }
  crest(k, h, 0, 0.66, 0.3, t3 ? 0.8 : 0.6, R);
}

function rogueHood(c: Ctx): void {
  const { k } = c;
  const R = c.R.head;
  const h = c.r.head;
  hood(k, h, R.cloth, R.dark, true, R.tier >= 3 ? 1.04 : 1);
  // a face mask over the nose and mouth, below the eyes (y 0.23–0.30)
  k.box(h, 0.58, 0.15, 0.05, 0, 0.125, 0.3, R.leather);
  k.box(h, 0.58, 0.03, 0.06, 0, 0.205, 0.31, R.trim);
  if (R.tier >= 3) {
    // blades or horns from the brow, by the set's crest
    for (const x of [-1, 1]) {
      k.box(h, 0.06, 0.26, 0.08, x * 0.24, 0.66, 0.12, R.dark, { rz: -x * 0.5, rx: -0.3 });
      k.box(h, 0.03, 0.1, 0.05, x * 0.31, 0.76, 0.16, R.trim, { ...glowOf(R), rz: -x * 0.5 });
    }
    crest(k, h, 0, 0.62, -0.1, 0.8, R);
  } else crest(k, h, 0, 0.62, -0.12, 0.6, R);
}

// ---------------------------------------------------------------------------
// Shoulders and arms

type Side = -1 | 1;

function pauldron(k: GearKit, arm: THREE.Object3D, x: Side, R: Region, layers: number, w: number): void {
  k.box(arm, w, 0.14, w, x * 0.02, 0.06, 0, R.metal);
  k.box(arm, w + 0.02, 0.04, w + 0.02, x * 0.02, -0.02, 0, R.trim);
  if (layers > 1) {
    k.box(arm, w - 0.06, 0.1, w - 0.04, x * 0.04, 0.16, 0, shade(R.metal, 0.1));
    k.box(arm, 0.06, 0.06, 0.06, x * (w / 2 + 0.01), 0.06, 0.08, R.gem, glowOf(R, 1));
  }
}

function warriorArms(c: Ctx): void {
  const { k } = c;
  const R = c.R.arms;
  if (R.tier === 0) return;
  if (R.tier === 1) {
    // today's: steel pauldrons with an accent band (none under the fur headgear's shoulders)
    if (c.look.hat === 'fur' && !c.look.noHat) return;
    for (const arm of [c.r.armL, c.r.armR]) {
      k.box(arm, 0.34, 0.12, 0.34, 0, 0.06, 0, R.metal);
      k.box(arm, 0.36, 0.04, 0.36, 0, -0.01, 0, R.trim);
    }
    return;
  }
  const t3 = R.tier >= 3;
  for (const [arm, x] of [[c.r.armL, -1], [c.r.armR, 1]] as const) {
    pauldron(k, arm, x, R, t3 ? 2 : 1, t3 ? 0.44 : 0.4);
    crest(k, arm, x * 0.08, t3 ? 0.2 : 0.13, 0, t3 ? 0.7 : 0.55, R);
    // gauntlet cuffs
    k.box(arm, 0.3, 0.1, 0.3, 0, -0.42, 0, R.metal);
    k.box(arm, 0.31, 0.03, 0.31, 0, -0.37, 0, R.trim);
  }
}

function rangerArms(c: Ctx): void {
  const { k } = c;
  const R = c.R.arms;
  if (R.tier <= 1) return;
  const t3 = R.tier >= 3;
  // bracers on both forearms, a shoulder guard on the bow arm
  for (const arm of [c.r.armL, c.r.armR]) {
    k.box(arm, 0.3, 0.2, 0.3, 0, -0.42, 0, R.leather);
    k.box(arm, 0.31, 0.04, 0.31, 0, -0.34, 0, R.trim);
    if (t3) k.box(arm, 0.06, 0.06, 0.03, 0, -0.44, 0.16, R.gem, glowOf(R));
  }
  k.box(c.r.armL, 0.36, 0.12, 0.36, -0.02, 0.06, 0, R.leather);
  k.box(c.r.armL, 0.38, 0.04, 0.38, -0.02, -0.01, 0, R.trim);
  if (t3) {
    k.box(c.r.armL, 0.3, 0.08, 0.32, -0.04, 0.14, 0, R.metal);
    crest(k, c.r.armL, -0.08, 0.17, 0, 0.55, R);
  }
}

function mageArms(c: Ctx): void {
  const { k } = c;
  const R = c.R.arms;
  if (R.tier <= 1) return;
  const t3 = R.tier >= 3;
  for (const [arm, x] of [[c.r.armL, -1], [c.r.armR, 1]] as const) {
    k.box(arm, 0.3, 0.08, 0.3, 0, -0.4, 0, R.trim);
    k.box(arm, 0.32, 0.08, 0.32, 0, 0.05, 0, R.cloth);
    k.box(arm, 0.34, 0.03, 0.34, 0, 0.0, 0, R.trim);
    // Legendary: an orb floating off each shoulder
    if (t3) k.box(arm, 0.12, 0.12, 0.12, x * 0.3, 0.2, -0.04, R.gem, { ...glowOf(R, 1.1), ry: Math.PI / 4, rx: Math.PI / 4 });
  }
}

function rogueArms(c: Ctx): void {
  const { k } = c;
  const R = c.R.arms;
  if (R.tier <= 1) return;
  const t3 = R.tier >= 3;
  for (const [arm, x] of [[c.r.armL, -1], [c.r.armR, 1]] as const) {
    k.box(arm, 0.29, 0.05, 0.29, 0, -0.3, 0, R.trim);
    k.box(arm, 0.29, 0.05, 0.29, 0, -0.42, 0, R.trim);
    if (t3) {
      k.box(arm, 0.32, 0.1, 0.32, x * 0.02, 0.06, 0, R.metal);
      crest(k, arm, x * 0.06, 0.11, 0, 0.45, R);
    }
  }
  // a blade along the right forearm
  k.box(c.r.armR, 0.03, 0.08, 0.42, 0.16, -0.38, -0.12, R.metal);
  k.box(c.r.armR, 0.02, 0.03, 0.42, 0.17, -0.34, -0.12, R.trim, t3 ? glowOf(R) : {});
}

// ---------------------------------------------------------------------------
// Chests

function warriorChest(c: Ctx): void {
  const { k } = c;
  const R = c.R.chest;
  if (R.tier <= 1) return;
  const t = c.r.torso;
  const t3 = R.tier >= 3;
  // a breastplate front and back over the painted mail, a trim edge, a gorget
  k.box(t, 0.5, 0.34, 0.05, 0, 0.62, 0.225, R.metal);
  k.box(t, 0.5, 0.04, 0.06, 0, 0.45, 0.228, R.trim);
  k.box(t, 0.5, 0.34, 0.05, 0, 0.62, -0.225, R.metal);
  k.box(t, 0.38, 0.08, 0.36, 0, 0.8, 0, R.dark);
  if (t3) {
    k.box(t, 0.18, 0.18, 0.04, 0, 0.64, 0.255, R.trim, { rz: Math.PI / 4 });
    k.box(t, 0.09, 0.09, 0.05, 0, 0.64, 0.265, R.gem, glowOf(R, 1.1));
    // faulds below the belt
    k.box(t, 0.6, 0.12, 0.46, 0, 0.3, 0, R.metal);
    k.box(t, 0.62, 0.03, 0.48, 0, 0.24, 0, R.trim);
  }
}

/** The quiver: on the back, or on the right hip under a cloak. */
function quiver(c: Ctx, R: Region): void {
  const { k } = c;
  const cloaked = !!c.look.cape || c.R.cls.tier >= 2;
  // today's: no quiver under the creator's cape
  if (cloaked && R.tier <= 1 && c.R.cls.tier <= 1) return;
  const q = cloaked ? c.r.torso : c.r.body;
  const leather = R.tier <= 1 ? DEFAULT_LEATHER : R.leather;
  const band = R.tier <= 1 ? c.look.accent : R.trim;
  const fletch = R.tier >= 2 ? R.gem : '#e8e8e8';
  const [x, y, z, rz] = cloaked ? [0.32, 0.36, 0.06, 0.25] : [0.1, 1.0, -0.27, -0.35];
  const at = (dx: number, dy: number) => [x + Math.cos(rz) * dx - Math.sin(rz) * dy, y + Math.sin(rz) * dx + Math.cos(rz) * dy] as const;
  const put = (w: number, h: number, d: number, dx: number, dy: number, col: string, o = {}) => {
    const [px, py] = at(dx, dy);
    k.box(q, w, h, d, px, py, z, col, { rz, ...o });
  };
  put(0.16, 0.46, 0.12, 0, 0, leather);
  put(0.18, 0.05, 0.14, 0, 0.2, band);
  if (R.tier >= 2) put(0.18, 0.05, 0.14, 0, -0.18, band);
  for (const [dx, col] of [[-0.04, fletch], [0.01, R.tier >= 2 ? R.trim : '#c84a3a'], [0.05, fletch]] as const) put(0.03, 0.14, 0.03, dx, 0.3, col, R.tier >= 3 ? glowOf(R, 0.6) : {});
}

function rangerChest(c: Ctx): void {
  const R = c.R.chest;
  quiver(c, R);
  if (R.tier <= 1) return;
  const { k } = c;
  const t = c.r.torso;
  // the strap's buckle stands out; Legendary a short mantle on the shoulders
  k.box(t, 0.1, 0.1, 0.04, -0.06, 0.66, 0.22, R.trim);
  if (R.tier >= 3) {
    k.box(t, 0.6, 0.1, 0.46, 0, 0.8, 0, R.leather);
    k.box(t, 0.62, 0.04, 0.48, 0, 0.74, 0, R.trim);
    k.box(t, 0.06, 0.06, 0.04, -0.06, 0.66, 0.245, R.gem, glowOf(R));
  }
}

function mageChest(c: Ctx): void {
  const R = c.R.chest;
  if (R.tier <= 1) return;
  const { k } = c;
  const t = c.r.torso;
  const t3 = R.tier >= 3;
  // a high collar behind the neck; Legendary flared and with a chest gem
  k.box(t, 0.5, t3 ? 0.26 : 0.18, 0.06, 0, t3 ? 0.92 : 0.88, -0.16, R.trim);
  for (const x of [-1, 1]) k.box(t, 0.06, t3 ? 0.24 : 0.16, 0.22, x * 0.24, t3 ? 0.91 : 0.87, -0.06, R.trim, { rz: x * (t3 ? -0.3 : 0) });
  if (t3) {
    k.box(t, 0.14, 0.14, 0.04, 0, 0.64, 0.225, R.trim, { rz: Math.PI / 4 });
    k.box(t, 0.08, 0.08, 0.05, 0, 0.64, 0.235, R.gem, glowOf(R, 1.1));
  }
}

function rogueChest(c: Ctx): void {
  const R = c.R.chest;
  if (R.tier <= 1) return;
  const { k } = c;
  const t = c.r.torso;
  // a scarf round the neck with a tail behind; Legendary a bandolier of knives
  k.box(t, 0.48, 0.1, 0.36, 0, 0.8, 0, R.cloth);
  k.box(t, 0.12, 0.3, 0.04, 0.1, 0.62, -0.22, R.cloth, { rz: 0.15 });
  if (R.tier >= 3)
    for (let i = 0; i < 4; i++) {
      const y = 0.72 - i * 0.09;
      const x = -0.18 + i * 0.12;
      k.box(t, 0.04, 0.12, 0.03, x, y, 0.225, R.metal, { rz: -0.9 });
      k.box(t, 0.02, 0.05, 0.035, x - 0.03, y + 0.05, 0.226, R.trim, { ...glowOf(R, 0.7), rz: -0.9 });
    }
}

// ---------------------------------------------------------------------------
// Legs

function legPlates(c: Ctx, knee: boolean): void {
  const { k } = c;
  const R = c.R.legs;
  const t3 = R.tier >= 3;
  for (const leg of [c.r.legL, c.r.legR]) {
    if (knee) {
      k.box(leg, 0.22, 0.14, 0.06, 0, -0.3, 0.15, R.metal);
      k.box(leg, 0.24, 0.03, 0.07, 0, -0.24, 0.152, R.trim);
    }
    k.box(leg, 0.24, 0.22, 0.04, 0, -0.5, 0.155, shade(R.metal, -0.06));
    if (t3) {
      k.box(leg, 0.06, 0.06, 0.03, 0, -0.3, 0.19, R.gem, glowOf(R));
      k.box(leg, 0.28, 0.08, 0.12, 0, -0.64, 0.1, R.metal);
      k.box(leg, 0.04, 0.16, 0.16, 0.15, -0.34, 0.02, R.trim);
    }
  }
}

function warriorLegs(c: Ctx): void {
  if (c.R.legs.tier >= 2) legPlates(c, true);
}

function rangerLegs(c: Ctx): void {
  const R = c.R.legs;
  if (R.tier <= 1) return;
  const { k } = c;
  for (const leg of [c.r.legL, c.r.legR]) {
    k.box(leg, 0.3, 0.08, 0.3, 0, -0.42, 0, R.tier >= 3 ? shade(R.leather, 0.25) : R.leather);
    k.box(leg, 0.2, 0.12, 0.05, 0, -0.28, 0.15, R.leather);
    k.box(leg, 0.22, 0.03, 0.06, 0, -0.23, 0.152, R.trim);
    if (R.tier >= 3) k.box(leg, 0.06, 0.06, 0.03, 0, -0.29, 0.18, R.gem, glowOf(R));
  }
}

/** The robe skirt: today's from the look's robe color; from Rare longer and hemmed in the set's trim. */
function mageLegs(c: Ctx): void {
  const { k, look } = c;
  const R = c.R.legs;
  const robe = look.robe ?? look.shirt;
  if (R.tier <= 1) {
    if (!look.robe) return;
    const w = R.tier === 0 ? 0.58 : 0.6;
    k.box(c.r.body, w, 0.46, 0.46, 0, 0.5, 0, robe);
    k.box(c.r.body, w + 0.02, 0.05, 0.48, 0, 0.29, 0, R.tier === 0 ? R.trim : look.accent);
    return;
  }
  const t3 = R.tier >= 3;
  const h = t3 ? 0.58 : 0.5;
  k.box(c.r.body, 0.62, h, 0.48, 0, 0.73 - h / 2, 0, robe);
  k.box(c.r.body, 0.64, 0.06, 0.5, 0, 0.73 - h + 0.03, 0, R.trim);
  k.box(c.r.body, 0.16, h - 0.06, 0.02, 0, 0.73 - h / 2 + 0.03, 0.245, R.trim);
  if (t3)
    for (let i = 0; i < 3; i++) k.box(c.r.body, 0.06, 0.06, 0.02, 0, 0.62 - i * 0.14, 0.258, R.gem, { ...glowOf(R, 0.9), rz: Math.PI / 4 });
}

function rogueLegs(c: Ctx): void {
  const R = c.R.legs;
  if (R.tier <= 1) return;
  const { k } = c;
  for (const leg of [c.r.legL, c.r.legR]) {
    k.box(leg, 0.29, 0.05, 0.29, 0, -0.3, 0, R.trim);
    k.box(leg, 0.29, 0.05, 0.29, 0, -0.4, 0, R.leather);
    if (R.tier >= 3) {
      k.box(leg, 0.22, 0.2, 0.04, 0, -0.52, 0.155, R.metal);
      k.box(leg, 0.03, 0.18, 0.05, 0, -0.52, 0.18, R.trim, glowOf(R));
    }
  }
}

// ---------------------------------------------------------------------------
// Class items

/** A cape from the shoulders; the creator's cape color first, else the set's cloth. */
function cape(c: Ctx, R: Region, len: number, width: number, trimmed: boolean): void {
  const { k } = c;
  const p = c.r.cape();
  const col = c.look.cape ?? R.cloth;
  k.box(p, width, len, 0.05, 0, -len / 2, -0.02, col);
  if (trimmed) {
    k.box(p, width + 0.02, 0.06, 0.06, 0, -len + 0.03, -0.02, R.trim);
    for (const x of [-1, 1]) k.box(p, 0.04, len, 0.06, x * (width / 2), -len / 2, -0.02, R.trim);
    k.box(p, 0.12, 0.12, 0.03, 0, -0.18, -0.05, R.gem, glowOf(R, 0.9));
  }
}

function classItem(c: Ctx): void {
  const { k, look } = c;
  const R = c.R.cls;
  if (R.tier <= 1) {
    // today's cape, when the creator chose one
    if (look.cape) cape(c, R, 0.85, 0.52, false);
    return;
  }
  const t3 = R.tier >= 3;
  const t = c.r.torso;
  switch (look.kit) {
    case 'warrior':
      // a cloth panel below the belt; Legendary a cape too
      k.box(t, 0.24, 0.32, 0.03, 0, 0.26, 0.222, look.shirt);
      for (const x of [-1, 1]) k.box(t, 0.03, 0.32, 0.035, x * 0.12, 0.26, 0.223, R.trim);
      k.box(t, 0.27, 0.04, 0.035, 0, 0.11, 0.223, R.trim);
      if (t3 || look.cape) cape(c, R, t3 ? 0.95 : 0.85, t3 ? 0.56 : 0.52, t3);
      break;
    case 'ranger':
      cape(c, R, t3 ? 1.0 : 0.88, t3 ? 0.56 : 0.52, t3);
      // the clasp at the collar
      k.box(t, 0.08, 0.08, 0.04, -0.16, 0.78, 0.215, R.trim, t3 ? glowOf(R) : {});
      break;
    case 'mage': {
      // a mantle over the shoulders and a short cape; Legendary a long one
      k.box(t, 0.62, 0.08, 0.48, 0, 0.84, 0, R.cloth);
      k.box(t, 0.64, 0.03, 0.5, 0, 0.8, 0, R.trim);
      cape(c, R, t3 ? 1.0 : 0.6, t3 ? 0.58 : 0.54, t3);
      break;
    }
    case 'rogue': {
      // two sash tails behind; Legendary longer, with a knot gem
      const p = c.r.cape();
      const col = look.cape ?? R.cloth;
      const len = t3 ? 0.9 : 0.62;
      k.box(p, 0.1, len, 0.03, -0.08, -0.5 - len / 2, -0.01, col, { rz: 0.08 });
      k.box(p, 0.1, len * 0.85, 0.03, 0.06, -0.5 - len * 0.42, -0.01, shade(col, -0.12), { rz: -0.06 });
      k.box(t, 0.58, 0.07, 0.43, 0, 0.42, 0, col);
      if (t3) k.box(p, 0.1, 0.1, 0.04, 0, -0.5, -0.03, R.gem, glowOf(R, 0.9));
      break;
    }
    default:
      if (look.cape) cape(c, R, 0.85, 0.52, false);
  }
}

// ---------------------------------------------------------------------------

/**
 * Everything a hero wears over its painted skin, into `k`: hair, the head
 * (the creator's headgear at Common and Uncommon or when the helm is hidden,
 * else the head armor's), the arms, chest, legs and class item.
 */
export function dressHero(k: GearKit, r: Rig, look: HeroLook, R: ArmorRegions): void {
  const c: Ctx = { k, r, look, R };
  const helm = R.head.tier >= 2 && !look.hideHelm && !!look.kit;
  // Ashcrown is a circlet: the hair shows under it
  hair(k, r.head, look, helm ? R.head.sup !== 'ashcrown' : !look.noHat);
  if (helm) {
    if (superArmor(c, R.head)) {
      /* its own piece */
    } else if (look.kit === 'warrior') warriorHelm(c);
    else if (look.kit === 'ranger') rangerHood(c);
    else if (look.kit === 'mage') mageHat(c);
    else rogueHood(c);
  } else if (!look.noHat) hat(c);
  // a Super piece replaces its slot's set piece
  const slot = (reg: Region, set: (c: Ctx) => void) => superArmor(c, reg) || set(c);
  switch (look.kit) {
    case 'warrior':
      slot(R.arms, warriorArms);
      slot(R.chest, warriorChest);
      slot(R.legs, warriorLegs);
      break;
    case 'ranger':
      slot(R.arms, rangerArms);
      slot(R.chest, rangerChest);
      slot(R.legs, rangerLegs);
      break;
    case 'mage':
      slot(R.arms, mageArms);
      slot(R.chest, mageChest);
      slot(R.legs, mageLegs);
      break;
    case 'rogue':
      slot(R.arms, rogueArms);
      slot(R.chest, rogueChest);
      slot(R.legs, rogueLegs);
      break;
    default:
      // townsfolk: today's robe
      if (look.robe) {
        k.box(r.body, 0.6, 0.46, 0.46, 0, 0.5, 0, look.robe);
        k.box(r.body, 0.62, 0.05, 0.48, 0, 0.29, 0, look.accent);
      }
  }
  classItem(c);
}

// ---------------------------------------------------------------------------
// Weapons: each type's silhouette, in its set's materials

/** Blade and wood per set: a blade must read as an edge at any set, so it is lighter than the set's plate. */
const BLADE: Record<Exclude<GearSetId, 'super'>, string> = {
  iron: '#a8acb4',
  steel: '#d8dce6',
  heartwood: '#d8dcc8',
  bog_iron: '#9aa89c',
  ember_ore: '#5a4e50',
  sunstone: '#f2deaa',
  obsidian: '#3a3046',
  thorn_court: '#cfe6b8',
  mire_court: '#d0f2ff',
  ember_court: '#ffd08a',
  sun_court: '#fff6e0',
  high_court: '#d8dce8',
  rift: '#4a5878',
  cafeteria: '#e8ecf2',
  bastion: '#c8d0dc',
  hivewarden: '#ffe9a8',
  starweave: '#c8c0ff',
  duskrunner: '#9af0e4',
  orbital: '#eef4fa',
  turkey: '#e8d8c0',
  heritage: '#efe6d8',
};
const WOOD: Record<Exclude<GearSetId, 'super'>, string> = {
  iron: '#7a5a3a',
  steel: '#8a5a2a',
  heartwood: '#6a4a2a',
  bog_iron: '#4a4030',
  ember_ore: '#3a2a26',
  sunstone: '#c8a060',
  obsidian: '#2a2232',
  thorn_court: '#3e2e1a',
  mire_court: '#2e5a5a',
  ember_court: '#6a1a12',
  sun_court: '#e8dcc0',
  high_court: '#1e1e26',
  rift: '#1a1e2c',
  cafeteria: '#e0322e',
  bastion: '#3a3a46',
  hivewarden: '#3a2a10',
  starweave: '#1e1e3a',
  duskrunner: '#14181c',
  orbital: '#3a3f4a',
  turkey: '#5a3a1e',
  heritage: '#7a5232',
};

/**
 * The Shadow Claws' two sets: each type keeps its own colors from Rare up instead of
 * its pool's (the global pool would dress it in Heartwood and Thorn Court): the quick claws black steel and
 * violet, the slow talons gunmetal and magenta. `edge` is the Legendary's darker blade under its glow.
 */
export const CLAW_PAL: Record<'shadow_claws' | 'shadow_talons', { metal: string; dark: string; wrap: string; blade: string; edge: string; trim: string; gem: string; glow: string }> = {
  shadow_claws: { metal: '#2a2632', dark: '#16121c', wrap: '#1e1a26', blade: '#b8b4cc', edge: '#8a7aa8', trim: '#8a5ad8', gem: '#d8b0ff', glow: '#a050ff' },
  shadow_talons: { metal: '#3a3440', dark: '#1a1620', wrap: '#2a2230', blade: '#c4b8c8', edge: '#7a6080', trim: '#c03a8a', gem: '#ff9ad8', glow: '#ff3aa8' },
};

/** What a weapon draws with: its slot's region, and the element a Special or Heavy (or a Super) shows on its gem. */
export interface WeaponLook {
  R: Region;
  blade: string;
  wood: string;
  grip: string;
  /** The element's color (`DAMAGE_COLORS`), null for Physical. */
  element: string | null;
}

const ELEMENT_COLOR: Record<string, string | null> = { physical: null, fire: '#ff8a3a', frost: '#8ad8ff', storm: '#ffe84a', shadow: '#c080ff' };

/** A weapon's look; no item draws today's (the accent on the guard). */
export function weaponLookOf(s: SlotLook | null | undefined, accent: string, element?: string | null): WeaponLook {
  const R = regionOf(s, { accent, kit: undefined } as unknown as HeroLook);
  const set = R.set === 'super' ? null : R.set;
  const el = element ? (ELEMENT_COLOR[element] ?? null) : null;
  return {
    R,
    blade: R.sup ? R.metal : BLADE[set ?? 'steel'],
    wood: R.sup ? R.dark : WOOD[set ?? 'steel'],
    grip: R.tier <= 1 ? '#4a3a2a' : R.sup ? R.leather : R.leather,
    element: el,
  };
}

/** Bow limbs: `segs` boxes on a curve in the left hand, and the string. */
function limbs(k: GearKit, p: THREE.Object3D, len: number, curve: number, col: string, string: string, w: WeaponLook, o: { glowString?: boolean } = {}): void {
  const segs = 5;
  for (let i = 0; i < segs; i++) {
    const t = (i / (segs - 1)) * 2 - 1;
    k.box(p, 0.06, len / segs + 0.04, 0.07, 0, t * len * 0.45, -Math.abs(t) * curve + curve, col);
  }
  k.box(p, 0.015, len * 0.9, 0.015, 0, 0, 0.0, string, o.glowString && w.R.glow ? { glow: w.R.glow, k: 0.8, pulse: w.R.tier === 4 } : {});
}

/**
 * A weapon into the hand pivots: `hand` (right) and `handL` (left). Tier 1 is
 * today's shape and colors; Common drops the gold; Rare uses the set's
 * materials with a bigger guard or head; Legendary is longer and ornate with
 * a glow on its edge or gem.
 */
export function buildWeapon(k: GearKit, hand: THREE.Object3D, handL: THREE.Object3D, kind: string, w: WeaponLook): void {
  if (superWeapon(k, hand, handL, w)) return;
  const R = w.R;
  const t = R.tier;
  const today = t <= 1;
  const steel = w.blade;
  const dark = w.grip;
  const gold = t === 0 ? R.trim : today ? R.gem : R.trim;
  const wood = w.wood;
  const glow = R.glow && t >= 3 ? { glow: R.glow, k: 1, pulse: t === 4 } : {};
  const gem = (p: THREE.Object3D, s: number, x: number, y: number, z: number) => {
    if (today && !w.element) return;
    const col = t >= 3 || !w.element ? R.gem : w.element;
    k.box(p, s, s, s, x, y, z, col, t >= 3 ? { glow: R.glow ?? col, k: 1, pulse: t === 4 } : w.element ? { glow: w.element, k: 0.5 } : {});
  };
  const L = t >= 3 ? 1.1 : 1;
  switch (kind) {
    case 'sword': {
      const len = 0.85 * L;
      k.box(hand, 0.05, 0.05, 0.22, 0, 0, 0.05, dark);
      k.box(hand, today ? 0.3 : 0.36, 0.06, 0.06, 0, 0, 0.17, gold);
      k.box(hand, today ? 0.08 : 0.1, 0.04, len, 0, 0, 0.2 + len / 2, steel);
      if (!today) {
        k.box(hand, 0.03, 0.045, len - 0.15, 0, 0, 0.18 + len / 2, R.dark);
        k.box(hand, 0.07, 0.07, 0.07, 0, 0, -0.08, R.trim);
        gem(hand, 0.06, 0, 0, 0.17);
      }
      if (t >= 3) {
        for (const x of [-1, 1]) k.box(hand, 0.06, 0.06, 0.1, x * 0.2, 0, 0.21, R.trim, { ry: x * 0.5 });
        for (const x of [-1, 1]) k.box(hand, 0.012, 0.03, len - 0.1, x * 0.052, 0, 0.2 + len / 2, R.glow ?? R.gem, glow);
      }
      break;
    }
    case 'axe': {
      k.box(hand, 0.06, 0.06, 0.9 * L, 0, 0, 0.35, wood);
      k.box(hand, 0.06, today ? 0.38 : 0.44, today ? 0.26 : 0.3, 0, 0.12, 0.7 * L, steel);
      if (!today) {
        k.box(hand, 0.07, 0.04, 0.32, 0, 0.36, 0.7 * L, R.trim);
        k.box(hand, 0.065, 0.065, 0.06, 0, 0, 0.5, R.trim);
        k.box(hand, 0.05, 0.12, 0.12, 0, -0.12, 0.7 * L, R.dark);
        gem(hand, 0.07, 0, 0.06, 0.7 * L);
      }
      if (t >= 3) {
        k.box(hand, 0.06, 0.3, 0.22, 0, -0.22, 0.7 * L, steel);
        k.box(hand, 0.02, 0.4, 0.03, 0, 0.12, 0.86 * L, R.glow ?? R.gem, glow);
      }
      break;
    }
    case 'claymore': {
      const len = 1.3 * L;
      k.box(hand, 0.06, 0.06, 0.3, 0, 0, 0.08, dark);
      k.box(hand, today ? 0.42 : 0.5, 0.08, 0.08, 0, 0, 0.24, gold);
      k.box(hand, 0.13, 0.05, len, 0, 0, 0.27 + len / 2, steel);
      if (!today) {
        k.box(hand, 0.04, 0.055, len - 0.2, 0, 0, 0.25 + len / 2, R.dark);
        k.box(hand, 0.09, 0.09, 0.09, 0, 0, -0.1, R.trim);
        gem(hand, 0.07, 0, 0, 0.24);
      }
      if (t >= 3) {
        for (const x of [-1, 1]) k.box(hand, 0.08, 0.08, 0.14, x * 0.27, 0, 0.29, R.trim, { ry: x * 0.6 });
        for (let i = 0; i < 3; i++) k.box(hand, 0.03, 0.06, 0.1, 0, 0, 0.55 + i * 0.32, R.glow ?? R.gem, glow);
      }
      break;
    }
    case 'mace': {
      k.box(hand, 0.06, 0.06, 0.6, 0, 0, 0.22, wood);
      k.box(hand, 0.24, 0.24, 0.24, 0, 0, 0.6, today ? '#6a6a72' : steel);
      if (!today) {
        // flanges round the head, a trim collar
        for (const [x, y] of [[0.14, 0], [-0.14, 0], [0, 0.14], [0, -0.14]]) k.box(hand, x ? 0.06 : 0.04, y ? 0.06 : 0.04, 0.2, x, y, 0.6, R.dark);
        k.box(hand, 0.1, 0.1, 0.05, 0, 0, 0.46, R.trim);
        gem(hand, 0.08, 0, 0, 0.73);
      }
      if (t >= 3) for (const [x, y] of [[0.18, 0.18], [-0.18, 0.18], [0.18, -0.18], [-0.18, -0.18]]) k.box(hand, 0.05, 0.05, 0.05, x, y, 0.6, R.glow ?? R.gem, glow);
      break;
    }
    case 'war_hammer': {
      // a long two-handed haft and a block head across it, a striking face at each end
      const len = 1.0 * L;
      const hz = 0.25 + len;
      k.box(hand, 0.08, 0.08, len, 0, 0, 0.25 + len / 2 - 0.12, wood);
      k.box(hand, today ? 0.3 : 0.34, today ? 0.6 : 0.66, 0.38, 0, 0, hz, today ? '#6a6a72' : steel);
      for (const y of [-1, 1]) k.box(hand, today ? 0.32 : 0.36, 0.06, 0.4, 0, y * (today ? 0.32 : 0.35), hz, today ? '#4a4a52' : R.dark);
      if (!today) {
        // a band round the head, a collar under it, a cap on the haft's end
        k.box(hand, 0.36, 0.14, 0.4, 0, 0, hz, R.trim);
        k.box(hand, 0.12, 0.12, 0.08, 0, 0, hz - 0.23, R.trim);
        k.box(hand, 0.1, 0.1, 0.08, 0, 0, 0.14, R.trim);
        gem(hand, 0.09, 0.18, 0, hz);
      }
      if (t >= 3) for (const y of [-1, 1]) k.box(hand, 0.06, 0.06, 0.06, 0.19, y * 0.22, hz, R.glow ?? R.gem, glow);
      break;
    }
    case 'bow':
    case 'longbow':
    case 'twin_bow': {
      const bowCol = kind === 'twin_bow' && today ? '#5a3a8a' : today ? wood : wood;
      const len = (kind === 'longbow' ? 1.25 : 0.95) * (t >= 3 ? 1.08 : 1);
      limbs(k, handL, len, 0.12, bowCol, '#e8e8e8', w, { glowString: t >= 3 });
      if (!today) {
        k.box(handL, 0.08, 0.16, 0.09, 0, 0, 0.12, R.leather);
        for (const s of [-1, 1]) k.box(handL, 0.08, 0.08, 0.08, 0, s * len * 0.45, 0.02, R.trim);
        gem(handL, 0.06, 0, 0, 0.18);
      }
      if (t >= 3) for (const s of [-1, 1]) crest(k, handL, 0, s * len * 0.46 + (s > 0 ? 0.02 : -0.2), 0.0, 0.45, R);
      break;
    }
    case 'crossbow':
    case 'repeating_crossbow':
    case 'arbalest': {
      const big = kind === 'arbalest' ? 1.25 : 1;
      k.box(hand, 0.08 * big, 0.08 * big, 0.7 * big, 0, 0, 0.25 * big, today && kind === 'crossbow' ? wood : wood);
      k.box(hand, 0.75 * big, 0.06, 0.08, 0, 0.02, 0.5 * big, today ? dark : steel);
      k.box(hand, 0.7 * big, 0.012, 0.012, 0, 0.03, 0.44 * big, '#e8e8e8');
      if (kind === 'repeating_crossbow') k.box(hand, 0.14, 0.18, 0.26, 0, 0.13, 0.32, today ? dark : R.dark);
      if (kind === 'arbalest') {
        k.box(hand, 0.14, 0.12, 0.12, 0, 0, -0.08, today ? dark : R.dark);
        k.box(hand, 0.03, 0.03, 0.6, 0, 0.07, 0.5, steel);
      }
      if (!today) {
        for (const s of [-1, 1]) k.box(hand, 0.08, 0.1, 0.1, s * 0.37 * big, 0.02, 0.5 * big, R.trim);
        k.box(hand, 0.09 * big, 0.09 * big, 0.05, 0, 0, 0.15, R.trim);
      }
      gem(hand, 0.07, 0, 0.07, 0.18 * big);
      if (t >= 3) k.box(hand, 0.03, 0.03, 0.5 * big, 0, 0.06, 0.52 * big, R.glow ?? R.gem, glow);
      break;
    }
    case 'blaster':
    case 'blaster_rifle': {
      //: a blocky bolt gun: a grip at the hand, a body forward, a barrel, a glowing emitter at the muzzle;
      // the rifle longer, with a stock behind the hand and a scope on top
      const rifle = kind === 'blaster_rifle';
      const len = (rifle ? 0.62 : 0.38) * L;
      const beam = w.element ?? R.glow ?? '#4ad8ff';
      k.box(hand, 0.08, 0.2, 0.1, 0, -0.1, 0.02, today ? '#2a2a32' : dark);
      k.box(hand, 0.13, 0.15, len, 0, 0.04, 0.06 + len / 2, today ? '#5a5e6a' : steel);
      k.box(hand, 0.07, 0.07, rifle ? 0.34 : 0.22, 0, 0.06, 0.08 + len + (rifle ? 0.17 : 0.11), today ? '#2a2a32' : R.dark);
      k.box(hand, 0.09, 0.09, 0.05, 0, 0.06, 0.1 + len + (rifle ? 0.34 : 0.22), beam, { glow: beam, k: t >= 3 ? 1.2 : 0.8, pulse: t === 4 });
      // a power cell under the body
      k.box(hand, 0.1, 0.08, 0.14, 0, -0.07, 0.16 + len * 0.4, beam, { glow: beam, k: 0.5 });
      if (rifle) {
        k.box(hand, 0.09, 0.16, 0.3, 0, -0.02, -0.18, today ? '#2a2a32' : dark);
        k.box(hand, 0.06, 0.06, 0.24, 0, 0.16, 0.1 + len * 0.45, today ? '#1a1a22' : R.dark);
        k.box(hand, 0.07, 0.07, 0.03, 0, 0.16, 0.22 + len * 0.45, beam, { glow: beam, k: 0.6 });
      }
      if (!today) {
        for (const x of [-1, 1]) k.box(hand, 0.02, 0.05, len * 0.8, x * 0.075, 0.04, 0.06 + len / 2, R.trim);
        k.box(hand, 0.05, 0.05, 0.06, 0, 0.14, 0.06 + len * 0.8, R.trim);
      }
      if (t >= 3) for (const x of [-1, 1]) k.box(hand, 0.04, 0.12, 0.12, x * 0.09, 0.04, 0.06 + len * 0.25, R.glow ?? R.gem, glow);
      break;
    }
    case 'staff': {
      k.box(hand, 0.07, 0.07, 1.5 * (t >= 3 ? 1.06 : 1), 0, 0, 0.1, wood);
      if (today) {
        k.box(hand, 0.18, 0.18, 0.18, 0, 0, 0.9, '#b080ff', { glow: '#6a30c0', k: 1 });
        break;
      }
      // a cage of four prongs round the set's gem
      for (const [x, y] of [[0.1, 0.1], [-0.1, 0.1], [0.1, -0.1], [-0.1, -0.1]]) k.box(hand, 0.04, 0.04, 0.26, x, y, 0.92, R.trim);
      k.box(hand, 0.12, 0.12, 0.05, 0, 0, 0.8, R.trim);
      k.box(hand, 0.17, 0.17, 0.17, 0, 0, 0.95, w.element ?? R.gem, { glow: R.glow ?? w.element ?? R.gem, k: t >= 3 ? 1.1 : 0.6, pulse: t === 4, rz: Math.PI / 4 });
      if (t >= 3) crest(k, hand, 0, 0.1, 1.1, 0.5, R);
      break;
    }
    case 'wand': {
      k.box(hand, 0.05, 0.05, 0.55 * L, 0, 0, 0.2, today ? '#e8d8b8' : wood);
      if (today) {
        k.box(hand, 0.1, 0.1, 0.1, 0, 0, 0.5, '#8af0ff', { glow: '#30a0c0', k: 1 });
        break;
      }
      k.box(hand, 0.08, 0.08, 0.04, 0, 0, 0.43 * L, R.trim);
      k.box(hand, 0.11, 0.11, 0.11, 0, 0, 0.52 * L, R.gem, { glow: R.glow ?? R.gem, k: t >= 3 ? 1.1 : 0.6, pulse: t === 4, rz: Math.PI / 4 });
      if (t >= 3) for (const s of [-1, 1]) k.box(hand, 0.03, 0.03, 0.14, s * 0.07, 0, 0.5 * L, R.trim);
      break;
    }
    case 'tome': {
      k.box(handL, 0.32, 0.4, 0.12, 0, 0.05, 0.12, today ? '#7a2a2a' : R.leather);
      k.box(handL, 0.28, 0.36, 0.13, 0.03, 0.05, 0.12, '#e8e0c8');
      if (today) break;
      for (const [x, y] of [[-0.15, 0.23], [-0.15, -0.13]]) k.box(handL, 0.06, 0.06, 0.14, x, y, 0.12, R.trim);
      k.box(handL, 0.02, 0.14, 0.14, -0.17, 0.05, 0.12, R.gem, R.glow && t >= 3 ? { glow: R.glow, k: 1, pulse: t === 4 } : {});
      if (t >= 3) k.box(handL, 0.1, 0.1, 0.03, -0.05, 0.38, 0.12, R.gem, { glow: R.glow ?? R.gem, k: 1, pulse: t === 4, rz: Math.PI / 4 });
      break;
    }
    case 'scepter':
    case 'focus_orb': {
      const orb = kind === 'focus_orb';
      k.box(hand, 0.06, 0.06, orb ? 0.3 : 0.9, 0, 0, orb ? 0.08 : 0.3, today ? gold : R.trim);
      const at = orb ? 0.38 : 0.8;
      const col = today ? (orb ? w.element ?? '#8ad8ff' : '#ff5a8a') : w.element ?? R.gem;
      k.box(hand, orb ? 0.26 : 0.22, orb ? 0.26 : 0.22, orb ? 0.26 : 0.22, 0, orb ? 0.06 : 0, at, col, { glow: today ? (orb ? col : '#a02050') : R.glow ?? col, k: today ? 0.6 : t >= 3 ? 1.1 : 0.7, pulse: t === 4, rz: orb ? Math.PI / 4 : 0, rx: orb ? Math.PI / 4 : 0 });
      if (!today) {
        for (const s of [-1, 1]) k.box(hand, 0.04, 0.04, 0.3, s * 0.15, 0, at, R.dark);
        k.box(hand, 0.12, 0.12, 0.05, 0, 0, at - 0.16, R.trim);
      }
      if (t >= 3) crest(k, hand, 0, 0.14, at, 0.45, R);
      break;
    }
    case 'daggers':
      for (const h of [hand, handL]) {
        const len = 0.42 * L;
        k.box(h, 0.05, 0.05, 0.14, 0, 0, 0.04, dark);
        k.box(h, 0.05, 0.03, len, 0, 0, 0.11 + len / 2, steel);
        if (!today) k.box(h, 0.16, 0.04, 0.04, 0, 0, 0.12, R.trim);
        if (t >= 3) k.box(h, 0.012, 0.035, len - 0.06, 0.03, 0, 0.12 + len / 2, R.glow ?? R.gem, glow);
      }
      if (!today) gem(hand, 0.05, 0, 0, -0.04);
      break;
    case 'shadow_claws':
    case 'shadow_talons': {
      // a claw on each hand, its blades over the knuckles; each type its own set's colors
      const P = CLAW_PAL[kind];
      const blade = t >= 3 ? P.edge : t === 2 ? P.blade : '#9aa0aa';
      const shell = t >= 2 ? P.metal : '#3a3a44';
      const band = t >= 2 ? P.trim : '#5a5e68';
      const shine = { glow: P.glow, k: t >= 3 ? 1.2 : 0.7, pulse: t === 4 };
      const talons = kind === 'shadow_talons';
      for (const h of [hand, handL]) {
        if (!talons) {
          // three thin curved blades from a wrapped fist
          k.box(h, 0.12, 0.12, 0.17, 0, 0, 0.02, t >= 2 ? P.wrap : '#2a2a32');
          k.box(h, 0.18, 0.07, 0.05, 0, 0.01, 0.12, band);
          for (const x of [-0.062, 0, 0.062]) {
            const len = (x ? 0.34 : 0.4) * L;
            k.box(h, 0.028, 0.06, len, x, 0.01, 0.14 + len / 2, blade);
            k.box(h, 0.026, 0.055, 0.18 * L, x, -0.03, 0.14 + len + 0.07 * L, blade, { rx: 0.42 });
            if (t >= 3) {
              k.box(h, 0.012, 0.016, len, x, 0.046, 0.14 + len / 2, P.glow, shine);
              k.box(h, 0.012, 0.016, 0.14 * L, x, 0.0, 0.14 + len + 0.08 * L, P.glow, { ...shine, rx: 0.42 });
            }
          }
          if (t >= 2) k.box(h, 0.13, 0.13, 0.035, 0, 0, -0.07, band);
        } else {
          // a heavy gauntlet with three long hooked blades
          k.box(h, 0.17, 0.17, 0.22, 0, 0, 0, shell);
          k.box(h, 0.2, 0.2, 0.06, 0, 0, -0.12, band);
          k.box(h, 0.22, 0.1, 0.08, 0, 0.02, 0.13, t >= 2 ? P.dark : '#2a2a32');
          for (const x of [-0.075, 0, 0.075]) {
            const len = (x ? 0.36 : 0.42) * L;
            k.box(h, 0.034, 0.075, len, x, 0.02, 0.16 + len / 2, blade);
            k.box(h, 0.03, 0.065, 0.2 * L, x, -0.04, 0.16 + len + 0.08 * L, blade, { rx: 0.6 });
            k.box(h, 0.026, 0.05, 0.1 * L, x, -0.12, 0.16 + len + 0.15 * L, blade, { rx: 1.15 });
            if (t >= 3) {
              k.box(h, 0.014, 0.02, len, x, 0.064, 0.16 + len / 2, P.glow, shine);
              k.box(h, 0.014, 0.02, 0.18 * L, x, -0.005, 0.16 + len + 0.09 * L, P.glow, { ...shine, rx: 0.6 });
            }
          }
          if (t >= 2) for (const x of [-0.06, 0.06]) k.box(h, 0.04, 0.07, 0.05, x, 0.11, -0.02, band);
        }
      }
      if (t >= 2) for (const h of [hand, handL]) k.box(h, 0.05, 0.05, 0.05, 0, talons ? 0.1 : 0.07, 0.03, P.gem, shine);
      break;
    }
    case 'katana': {
      const len = 1.0 * L;
      k.box(hand, 0.05, 0.05, 0.26, 0, 0, 0.06, today ? '#2a1a3a' : R.leather);
      k.box(hand, 0.16, 0.05, 0.05, 0, 0, 0.2, gold);
      k.box(hand, 0.04, 0.06, len, 0, 0.02, 0.22 + len / 2, today ? '#e8eef8' : steel);
      if (!today) for (let i = 0; i < 3; i++) k.box(hand, 0.055, 0.055, 0.025, 0, 0, -0.03 + i * 0.07, R.trim);
      if (t >= 3) k.box(hand, 0.042, 0.015, len - 0.08, 0, 0.055, 0.24 + len / 2, R.glow ?? R.gem, glow);
      break;
    }
    case 'sickles':
      for (const h of [hand, handL]) {
        k.box(h, 0.05, 0.05, 0.3, 0, 0, 0.1, wood);
        k.box(h, 0.05, 0.04, today ? 0.3 : 0.36, 0.1, 0, 0.32, steel, { ry: 0.8 });
        if (!today) k.box(h, 0.065, 0.065, 0.05, 0, 0, 0.24, R.trim);
        if (t >= 3) k.box(h, 0.015, 0.05, 0.3, 0.13, 0, 0.35, R.glow ?? R.gem, { ...glow, ry: 0.8 });
      }
      break;
    case 'rapier': {
      const len = 1.1 * L;
      k.box(hand, 0.16, 0.1, 0.1, 0, 0, 0.1, gold);
      k.box(hand, 0.025, 0.025, len, 0, 0, 0.15 + len / 2, steel);
      if (!today) {
        // a basket guard: a ring of bars round the hand
        for (const [x, y] of [[0.09, 0], [-0.09, 0], [0, 0.09], [0, -0.09]]) k.box(hand, 0.025, 0.025, 0.16, x, y, 0.04, R.trim);
        gem(hand, 0.06, 0, 0, 0.1);
      }
      if (t >= 3) k.box(hand, 0.035, 0.035, 0.25, 0, 0, 0.15 + len - 0.12, R.glow ?? R.gem, glow);
      break;
    }
    case 'scatterbow':
      limbs(k, handL, 0.85, 0.2, wood, '#e8e8e8', w, { glowString: t >= 3 });
      // three arrows nocked in a fan
      for (const ry of [-0.25, 0, 0.25]) k.box(handL, 0.025, 0.025, 0.5, Math.sin(ry) * 0.2, 0, 0.18, today ? '#c8c0a8' : R.trim, { ry });
      k.box(handL, 0.1, 0.18, 0.1, 0, 0, 0.18, today ? dark : R.leather);
      gem(handL, 0.07, 0, 0.1, 0.22);
      break;
    case 'glaive': {
      // a polearm with a curved blade (it throws the blade)
      k.box(hand, 0.06, 0.06, 1.25, 0, 0, 0.3, wood);
      k.box(hand, 0.05, 0.32, 0.24, 0, 0.1, 1.02, steel);
      k.box(hand, 0.05, 0.12, 0.14, 0, 0.3, 0.94, steel, { rx: 0.5 });
      k.box(hand, 0.08, 0.08, 0.06, 0, 0, 0.9, today ? dark : R.trim);
      gem(hand, 0.07, 0, 0, 0.9);
      if (t >= 3) k.box(hand, 0.02, 0.32, 0.03, 0, 0.12, 1.14, R.glow ?? R.gem, glow);
      break;
    }
    case 'firework_launcher': {
      // a tube on the forearm, a rocket's head at its mouth
      const tube = today ? '#8a3a2a' : R.metal;
      k.box(hand, 0.2, 0.2, 0.9, 0, 0.1, 0.18, tube);
      for (const z of [-0.18, 0.18, 0.5]) k.box(hand, 0.22, 0.22, 0.05, 0, 0.1, z, today ? '#ffd24a' : R.trim);
      k.box(hand, 0.12, 0.12, 0.1, 0, 0.1, 0.66, w.element ?? R.gem, w.element || t >= 3 ? { glow: R.glow && t >= 3 ? R.glow : (w.element ?? R.gem), k: 0.7, pulse: t === 4 } : {});
      k.box(hand, 0.05, 0.12, 0.08, 0, -0.02, 0.05, dark);
      break;
    }
    case 'greatsword': {
      const len = 1.55 * L;
      k.box(hand, 0.07, 0.07, 0.36, 0, 0, 0.08, dark);
      k.box(hand, today ? 0.5 : 0.58, 0.1, 0.1, 0, 0, 0.28, gold);
      k.box(hand, 0.18, 0.06, len, 0, 0, 0.33 + len / 2, steel);
      k.box(hand, 0.05, 0.065, len - 0.25, 0, 0, 0.3 + len / 2, today ? '#9aa0ac' : R.dark);
      gem(hand, 0.08, 0, 0, 0.28);
      if (t >= 3) for (const x of [-1, 1]) k.box(hand, 0.015, 0.04, len - 0.15, x * 0.085, 0, 0.33 + len / 2, R.glow ?? R.gem, glow);
      break;
    }
    case 'bombard': {
      // a short barrel with a muzzle ring and a grip
      const barrel = today ? '#4a4a52' : R.metal;
      k.box(hand, 0.24, 0.24, 0.62, 0, 0.08, 0.3, barrel);
      k.box(hand, 0.3, 0.3, 0.08, 0, 0.08, 0.6, today ? '#6a6a72' : R.trim);
      k.box(hand, 0.26, 0.26, 0.06, 0, 0.08, 0.04, today ? '#6a6a72' : R.trim);
      k.box(hand, 0.06, 0.16, 0.08, 0, -0.06, 0.12, wood);
      k.box(hand, 0.14, 0.14, 0.02, 0, 0.08, 0.645, '#1a1a1a', w.element ? { glow: w.element, k: 0.6 } : {});
      break;
    }
  }
}

/** The one-handed warrior Primaries' shield, in the Primary's set. */
export function buildShield(k: GearKit, s: THREE.Object3D, w: WeaponLook): void {
  const R = w.R;
  if (R.tier <= 1) {
    k.box(s, 0.06, 0.5, 0.42, 0, 0, 0, R.tier === 0 ? '#6a5040' : '#7a5a3a');
    k.box(s, 0.07, 0.12, 0.12, -0.01, 0, 0, R.tier === 0 ? R.trim : R.gem);
    return;
  }
  const t3 = R.tier >= 3;
  const hgt = t3 ? 0.6 : 0.54;
  const wid = t3 ? 0.48 : 0.44;
  k.box(s, 0.06, hgt, wid, 0, 0, 0, R.metal);
  // a rim, a boss and the set's crest on the face
  k.box(s, 0.07, 0.04, wid + 0.02, 0, hgt / 2, 0, R.trim);
  k.box(s, 0.07, 0.04, wid + 0.02, 0, -hgt / 2, 0, R.trim);
  for (const z of [-1, 1]) k.box(s, 0.07, hgt, 0.04, 0, 0, (z * wid) / 2, R.trim);
  k.box(s, 0.08, 0.12, 0.12, -0.02, 0, 0, R.gem, t3 ? { glow: R.glow ?? R.gem, k: 1, pulse: R.tier === 4 } : {});
  if (t3) for (const y of [-1, 1]) k.box(s, 0.06, 0.1, 0.06, -0.03, (y * hgt) / 2, 0, R.dark);
}

// ---------------------------------------------------------------------------
// Supers: each its own piece, glowing and pulsing

/** A Super's glow (always pulsing), `k` its strength. */
const sg = (R: Region, k = 1, col?: string) => ({ glow: col ?? R.glow ?? R.gem, k, pulse: true });

type SuperArmor = (c: Ctx, R: Region) => void;

/** The 12 Super armor pieces, each in place of its slot's piece. */
const SUPER_ARMOR: Record<string, SuperArmor> = {
  stormcrown(c, R) {
    const { k } = c;
    const h = c.r.head;
    k.box(h, 0.66, 0.32, 0.66, 0, 0.48, 0, R.metal);
    k.box(h, 0.68, 0.06, 0.68, 0, 0.34, 0, R.trim, sg(R, 0.5));
    for (const x of [-1, 1]) k.box(h, 0.08, 0.28, 0.3, x * 0.33, 0.22, 0.1, R.dark);
    // a crown of prongs round the crown of the helm, a bolt up each side
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
      const x = Math.sin(a) * 0.27;
      const z = Math.cos(a) * 0.27;
      const tall = i === 0 || i === 5 ? 0.3 : 0.2;
      k.box(h, 0.06, tall, 0.06, x, 0.64 + tall / 2, z, R.metal);
      k.box(h, 0.07, 0.07, 0.07, x, 0.66 + tall, z, R.gem, sg(R, 1.2));
    }
    for (const x of [-1, 1]) {
      k.box(h, 0.05, 0.14, 0.05, x * 0.37, 0.44, 0.0, R.trim, { ...sg(R), rz: x * 0.4 });
      k.box(h, 0.05, 0.14, 0.05, x * 0.4, 0.56, -0.04, R.trim, { ...sg(R), rz: -x * 0.4 });
      k.box(h, 0.05, 0.12, 0.05, x * 0.43, 0.67, -0.06, R.gem, { ...sg(R, 1.2), rz: x * 0.4 });
    }
  },
  emberclasp(c, R) {
    const { k } = c;
    for (const [arm, x] of [[c.r.armL, -1], [c.r.armR, 1]] as const) {
      // heavy pauldrons crowned with flame, gauntlets with burning vents
      k.box(arm, 0.44, 0.16, 0.44, x * 0.02, 0.07, 0, R.metal);
      k.box(arm, 0.46, 0.04, 0.46, x * 0.02, -0.02, 0, R.trim, sg(R, 0.5));
      crest(k, arm, x * 0.06, 0.15, 0, 1.0, R);
      k.box(arm, 0.34, 0.22, 0.34, 0, -0.44, 0, R.metal);
      for (const dz of [-0.08, 0, 0.08]) k.box(arm, 0.36, 0.04, 0.04, 0, -0.4, dz, R.trim, sg(R, 0.9));
      k.box(arm, 0.3, 0.06, 0.3, 0, -0.56, 0, R.dark);
    }
  },
  ironvow(c, R) {
    const { k } = c;
    const t = c.r.torso;
    // a heavy breastplate with a glowing seal, crossed gold bands and a chain
    k.box(t, 0.58, 0.44, 0.08, 0, 0.6, 0.235, R.metal);
    k.box(t, 0.58, 0.44, 0.08, 0, 0.6, -0.235, R.metal);
    k.box(t, 0.44, 0.12, 0.46, 0, 0.82, 0, R.dark);
    for (const s of [-1, 1]) k.box(t, 0.05, 0.5, 0.09, s * 0.12, 0.6, 0.24, R.trim, { rz: s * 0.5 });
    k.box(t, 0.2, 0.2, 0.06, 0, 0.62, 0.28, R.trim, { rz: Math.PI / 4 });
    k.box(t, 0.12, 0.12, 0.07, 0, 0.62, 0.29, R.gem, sg(R, 1.3));
    for (let i = 0; i < 6; i++) k.box(t, 0.05, 0.05, 0.05, -0.24 + i * 0.09, 0.42 + Math.abs(i - 2.5) * 0.03, 0.28, R.dark);
    k.box(t, 0.64, 0.14, 0.5, 0, 0.3, 0, R.metal);
    k.box(t, 0.66, 0.04, 0.52, 0, 0.23, 0, R.trim, sg(R, 0.5));
  },
  farsight(c, R) {
    const { k } = c;
    const h = c.r.head;
    hood(k, h, R.cloth, R.dark, false);
    k.box(h, 0.66, 0.06, 0.66, 0, 0.42, -0.02, R.trim);
    // a lens over the right eye on a brass frame, and its sight tube along the side
    for (const [x, y, w, hh] of [[0.12, 0.33, 0.16, 0.03], [0.12, 0.2, 0.16, 0.03], [0.035, 0.265, 0.03, 0.16], [0.205, 0.265, 0.03, 0.16]] as const) k.box(h, w, hh, 0.04, x, y, 0.32, R.metal);
    k.box(h, 0.12, 0.1, 0.03, 0.12, 0.265, 0.31, R.gem, sg(R, 1.1));
    k.box(h, 0.06, 0.06, 0.3, 0.33, 0.32, 0.12, R.metal);
    k.box(h, 0.05, 0.05, 0.04, 0.33, 0.32, 0.28, R.gem, sg(R, 0.9));
  },
  packleader(c, R) {
    const { k } = c;
    // a wolf pelt over both shoulders, the wolf's head on the left with amber eyes
    for (const [arm, x] of [[c.r.armL, -1], [c.r.armR, 1]] as const) {
      k.box(arm, 0.42, 0.16, 0.42, x * 0.02, 0.07, 0, R.metal);
      k.box(arm, 0.38, 0.08, 0.3, x * 0.04, -0.04, -0.06, R.dark);
      k.box(arm, 0.32, 0.18, 0.32, 0, -0.44, 0, R.metal);
      k.box(arm, 0.33, 0.04, 0.33, 0, -0.34, 0, R.trim);
    }
    const a = c.r.armL;
    k.box(a, 0.28, 0.24, 0.3, -0.05, 0.27, 0.03, R.metal);
    k.box(a, 0.16, 0.12, 0.18, -0.05, 0.21, 0.25, R.dark);
    k.box(a, 0.06, 0.05, 0.04, -0.05, 0.25, 0.34, '#1a1a1a');
    for (const dx of [-0.09, 0.09]) {
      k.box(a, 0.07, 0.12, 0.06, -0.05 + dx, 0.44, -0.04, R.dark);
      k.box(a, 0.05, 0.04, 0.02, -0.05 + dx, 0.31, 0.185, R.gem, sg(R, 1.4));
    }
  },
  twostep(c, R) {
    const { k } = c;
    for (const [leg, x] of [[c.r.legL, -1], [c.r.legR, 1]] as const) {
      k.box(leg, 0.3, 0.06, 0.3, 0, -0.42, 0, R.metal);
      k.box(leg, 0.31, 0.03, 0.31, 0, -0.38, 0, R.trim, sg(R, 0.6));
      // a pair of wing fins at each heel
      k.box(leg, 0.04, 0.16, 0.3, x * 0.16, -0.52, -0.14, R.metal, { rx: -0.5 });
      k.box(leg, 0.04, 0.1, 0.24, x * 0.17, -0.44, -0.2, R.trim, { ...sg(R), rx: -0.7 });
      k.box(leg, 0.04, 0.08, 0.16, x * 0.18, -0.36, -0.24, R.gem, { ...sg(R, 1.2), rx: -0.9 });
    }
  },
  ashcrown(c, R) {
    const { k } = c;
    const h = c.r.head;
    // a circlet, and a ring of embers floating over the head round a flame
    k.box(h, 0.6, 0.06, 0.6, 0, 0.5, 0, R.metal);
    k.box(h, 0.1, 0.1, 0.04, 0, 0.5, 0.31, R.gem, sg(R, 1.2));
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      k.box(h, 0.08, i % 2 ? 0.1 : 0.16, 0.08, Math.sin(a) * 0.3, 0.84 + (i % 2 ? 0 : 0.03), Math.cos(a) * 0.3, i % 2 ? R.trim : R.gem, sg(R, i % 2 ? 0.9 : 1.2));
    }
    crest(k, h, 0, 0.9, 0, 0.9, R);
  },
  bonebinder(c, R) {
    const { k } = c;
    for (const [arm, x] of [[c.r.armL, -1], [c.r.armR, 1]] as const) {
      // bone gauntlets with knuckle ridges, a skull floating off each shoulder
      k.box(arm, 0.32, 0.24, 0.32, 0, -0.46, 0, R.metal);
      for (let i = 0; i < 4; i++) k.box(arm, 0.04, 0.08, 0.06, -0.09 + i * 0.06, -0.62, 0.15, R.metal);
      k.box(arm, 0.33, 0.03, 0.33, 0, -0.36, 0, R.trim, sg(R, 0.6));
      k.box(arm, 0.16, 0.14, 0.16, x * 0.32, 0.24, -0.02, R.metal);
      k.box(arm, 0.12, 0.05, 0.1, x * 0.32, 0.15, 0.01, R.dark);
      for (const dx of [-0.035, 0.035]) k.box(arm, 0.04, 0.04, 0.02, x * 0.32 + dx, 0.25, 0.08, R.gem, sg(R, 1.3));
    }
  },
  spellweave(c, R) {
    const { k } = c;
    const t = c.r.torso;
    // a high collar, woven runes across the chest, threads circling the waist
    k.box(t, 0.52, 0.26, 0.06, 0, 0.92, -0.16, R.trim);
    for (const x of [-1, 1]) k.box(t, 0.06, 0.24, 0.22, x * 0.24, 0.91, -0.06, R.trim, { rz: x * -0.3 });
    for (const [x, y, rz] of [[-0.09, 0.66, 0.8], [0.09, 0.66, -0.8], [-0.09, 0.52, -0.8], [0.09, 0.52, 0.8]] as const) k.box(t, 0.03, 0.2, 0.02, x, y, 0.218, R.trim, { ...sg(R, 0.9), rz });
    k.box(t, 0.1, 0.1, 0.04, 0, 0.59, 0.225, R.gem, { ...sg(R, 1.3), rz: Math.PI / 4 });
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      k.box(t, 0.06, 0.06, 0.06, Math.sin(a) * 0.42, 0.45 + (i % 2) * 0.08, Math.cos(a) * 0.34, R.gem, { ...sg(R, 1.1), ry: a });
    }
  },
  nightveil(c, R) {
    const { k } = c;
    const h = c.r.head;
    hood(k, h, R.metal, R.dark, true, 1.04);
    // a veil over the face below glowing eyes, horns swept back
    k.box(h, 0.58, 0.2, 0.04, 0, 0.12, 0.31, R.dark);
    for (const x of [-1, 1]) {
      k.box(h, 0.08, 0.04, 0.02, x * 0.1, 0.265, 0.3, R.gem, sg(R, 1.4));
      k.box(h, 0.08, 0.24, 0.08, x * 0.24, 0.68, -0.04, R.dark, { rz: -x * 0.35, rx: 0.5 });
      k.box(h, 0.06, 0.18, 0.06, x * 0.3, 0.84, -0.16, R.trim, { ...sg(R, 0.7), rz: -x * 0.2, rx: 1.0 });
    }
  },
  rimehand(c, R) {
    const { k } = c;
    const a = c.r.armR;
    // the right arm sheathed in ice: crystals round the forearm and the fist, frost spikes on the shoulder
    k.box(a, 0.34, 0.3, 0.34, 0, -0.5, 0, R.metal, sg(R, 0.4));
    for (const [x, y, z, rz, rx] of [[0.16, -0.42, 0.08, -0.6, 0.2], [-0.15, -0.5, 0.1, 0.6, -0.2], [0.05, -0.62, 0.18, 0.2, 0.7], [0.14, -0.58, -0.12, -0.5, -0.5]] as const)
      k.box(a, 0.07, 0.24, 0.07, x, y, z, R.trim, { ...sg(R, 0.9), rz, rx });
    for (const [x, rz] of [[0.06, -0.5], [0.14, -0.9], [-0.02, -0.1]] as const) k.box(a, 0.06, 0.22, 0.06, x, 0.16, 0, R.metal, { ...sg(R, 0.7), rz });
    k.box(c.r.armL, 0.29, 0.05, 0.29, 0, -0.42, 0, R.trim);
  },
  blinkstep(c, R) {
    const { k } = c;
    for (const [leg, x] of [[c.r.legL, -1], [c.r.legR, 1]] as const) {
      k.box(leg, 0.29, 0.05, 0.29, 0, -0.4, 0, R.trim, sg(R, 0.5));
      // violet afterimages trailing each boot, and heel fins
      for (const [dz, w] of [[-0.22, 0.24], [-0.32, 0.18]] as const) k.box(leg, w, 0.1, 0.05, 0, -0.62, dz, R.gem, sg(R, dz < -0.3 ? 0.6 : 0.9));
      k.box(leg, 0.04, 0.14, 0.22, x * 0.15, -0.5, -0.14, R.metal, { rx: -0.6 });
      k.box(leg, 0.03, 0.08, 0.16, x * 0.16, -0.42, -0.2, R.trim, { ...sg(R), rx: -0.8 });
    }
  },
};

/** Draws a slot's Super piece if it has one; false leaves the slot to its set builder. */
function superArmor(c: Ctx, R: Region): boolean {
  const draw = R.sup ? SUPER_ARMOR[R.sup] : undefined;
  if (!draw) return false;
  draw(c, R);
  return true;
}

type SuperWeapon = (k: GearKit, hand: THREE.Object3D, handL: THREE.Object3D, w: WeaponLook) => void;

/** The 13 active Super weapons; the shelved three take their type's Legendary build in their colors. */
const SUPER_WEAPON: Record<string, SuperWeapon> = {
  brightline(k, hand, _l, w) {
    const R = w.R;
    k.box(hand, 0.06, 0.06, 0.24, 0, 0, 0.05, R.leather);
    k.box(hand, 0.08, 0.08, 0.08, 0, 0, -0.1, R.trim, sg(R, 0.8));
    crest(k, hand, 0, -0.06, 0.18, 0.6, R);
    k.box(hand, 0.34, 0.07, 0.07, 0, 0, 0.18, R.trim);
    k.box(hand, 0.12, 0.045, 1.0, 0, 0, 0.72, R.metal);
    for (const x of [-1, 1]) k.box(hand, 0.02, 0.05, 0.96, x * 0.065, 0, 0.72, R.glow!, sg(R, 1.2));
    k.box(hand, 0.07, 0.05, 0.12, 0, 0, 1.25, R.gem, sg(R, 1.4));
  },
  bellhammer(k, hand, _l, w) {
    const R = w.R;
    k.box(hand, 0.06, 0.06, 0.7, 0, 0, 0.25, R.leather);
    // a bell-shaped head, mouth forward, ringed with storm
    k.box(hand, 0.3, 0.3, 0.12, 0, 0, 0.74, R.metal);
    k.box(hand, 0.24, 0.24, 0.12, 0, 0, 0.64, R.metal);
    k.box(hand, 0.16, 0.16, 0.1, 0, 0, 0.55, R.dark);
    k.box(hand, 0.34, 0.34, 0.03, 0, 0, 0.8, R.gem, sg(R, 1));
    k.box(hand, 0.28, 0.28, 0.03, 0, 0, 0.6, R.gem, sg(R, 0.8));
    k.box(hand, 0.08, 0.08, 0.06, 0, 0, 0.82, R.trim);
  },
  frostquake(k, hand, _l, w) {
    const R = w.R;
    // a long dark haft wrapped in blue leather and a glacier-ice head twice the War Hammer's,
    // a glowing core band, frost spikes on both striking faces and crystals on top
    const hz = 1.3;
    k.box(hand, 0.09, 0.09, 1.2, 0, 0, 0.55, R.leather);
    // a glowing vein up the haft, so it reads against a dark floor
    k.box(hand, 0.03, 0.1, 1.0, 0.05, 0, 0.6, R.glow!, sg(R, 1.1));
    for (const z of [0.05, 0.35, 0.65, 0.95]) k.box(hand, 0.12, 0.12, 0.07, 0, 0, z, R.dark);
    k.box(hand, 0.12, 0.12, 0.1, 0, 0, -0.1, R.trim, sg(R, 0.8));
    k.box(hand, 0.14, 0.14, 0.08, 0, 0, hz - 0.4, R.trim);
    k.box(hand, 0.4, 0.7, 0.4, 0, 0, hz, R.metal, sg(R, 0.35));
    k.box(hand, 0.44, 0.14, 0.44, 0, 0, hz, R.gem, sg(R, 1.4));
    for (const y of [-1, 1]) {
      k.box(hand, 0.44, 0.06, 0.44, 0, y * 0.38, hz, R.dark);
      for (const [x, z] of [[0.12, 0.12], [-0.12, 0.12], [0.12, -0.12], [-0.12, -0.12], [0, 0]]) k.box(hand, 0.07, 0.12, 0.07, x, y * 0.46, hz + z, R.trim, sg(R, 0.9));
    }
    k.box(hand, 0.09, 0.09, 0.2, 0.1, 0, hz + 0.28, R.gem, { ...sg(R, 1.2), rz: 0.3 });
    k.box(hand, 0.07, 0.07, 0.14, -0.09, 0.07, hz + 0.25, R.trim, { ...sg(R, 1), rz: -0.4 });
  },
  hailfeather(k, _h, handL, w) {
    const R = w.R;
    limbs(k, handL, 1.05, 0.14, R.metal, R.gem, w, { glowString: true });
    // ice feathers along both limbs
    for (const s of [-1, 1]) for (let i = 1; i <= 3; i++) k.box(handL, 0.03, 0.06, 0.18, 0, s * i * 0.13, 0.14 - i * 0.03 + 0.12, R.trim, { ...sg(R, 0.8), rx: s * 0.7 });
    k.box(handL, 0.08, 0.16, 0.09, 0, 0, 0.12, R.dark);
  },
  farglass(k, _h, handL, w) {
    const R = w.R;
    limbs(k, handL, 1.4, 0.12, R.metal, R.trim, w, { glowString: true });
    // a sight above the grip: a tube and its lens
    k.box(handL, 0.08, 0.16, 0.09, 0, 0, 0.12, R.dark);
    k.box(handL, 0.06, 0.06, 0.32, 0, 0.14, 0.18, R.dark);
    k.box(handL, 0.08, 0.08, 0.03, 0, 0.14, 0.35, R.gem, sg(R, 1.3));
    for (const s of [-1, 1]) crest(k, handL, 0, s * 0.64 + (s > 0 ? 0.02 : -0.2), 0, 0.4, R);
  },
  cinderfall(k, hand, _l, w) {
    const R = w.R;
    k.box(hand, 0.07, 0.07, 1.55, 0, 0, 0.12, R.dark);
    // a cage of six bars round a fire core, embers drifting above
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      k.box(hand, 0.035, 0.035, 0.34, Math.sin(a) * 0.12, Math.cos(a) * 0.12, 0.98, R.metal);
    }
    k.box(hand, 0.16, 0.16, 0.16, 0, 0, 0.98, R.gem, { ...sg(R, 1.4), rz: Math.PI / 4 });
    k.box(hand, 0.14, 0.14, 0.04, 0, 0, 0.8, R.trim, sg(R, 0.6));
    k.box(hand, 0.06, 0.06, 0.06, 0.06, 0.12, 1.2, R.trim, sg(R, 1.2));
    k.box(hand, 0.04, 0.04, 0.04, -0.05, 0.18, 1.28, R.gem, sg(R, 1.2));
  },
  gravemark(k, hand, _l, w) {
    const R = w.R;
    k.box(hand, 0.06, 0.06, 0.95, 0, 0, 0.3, R.metal);
    for (const z of [0.1, 0.3, 0.5]) k.box(hand, 0.08, 0.08, 0.04, 0, 0, z, R.dark);
    // a skull with burning eyes under a shadow flame
    k.box(hand, 0.2, 0.2, 0.2, 0, 0, 0.86, R.metal);
    k.box(hand, 0.14, 0.06, 0.06, 0, -0.08, 0.95, R.dark);
    for (const x of [-0.05, 0.05]) k.box(hand, 0.05, 0.05, 0.02, x, 0.02, 0.965, R.gem, sg(R, 1.4));
    k.box(hand, 0.14, 0.14, 0.1, 0, 0.14, 0.86, R.trim, sg(R, 0.9));
    k.box(hand, 0.08, 0.1, 0.06, 0, 0.24, 0.86, R.gem, sg(R, 1.2));
  },
  mirrorblade(k, hand, _l, w) {
    const R = w.R;
    k.box(hand, 0.05, 0.05, 0.28, 0, 0, 0.06, R.leather);
    k.box(hand, 0.18, 0.06, 0.06, 0, 0, 0.21, R.trim);
    k.box(hand, 0.045, 0.07, 1.1, 0, 0.02, 0.78, R.metal, sg(R, 0.35));
    // its ghost copy beside it
    k.box(hand, 0.03, 0.06, 0.95, 0.14, 0.06, 0.74, R.gem, sg(R, 0.9));
  },
  needlewind(k, hand, handL, w) {
    const R = w.R;
    for (const h of [hand, handL]) {
      k.box(h, 0.05, 0.05, 0.14, 0, 0, 0.04, R.leather);
      k.box(h, 0.12, 0.03, 0.03, 0, 0, 0.12, R.trim);
      k.box(h, 0.022, 0.022, 0.6, 0, 0, 0.42, R.metal, sg(R, 0.5));
      for (const [x, y, z] of [[0.05, 0.03, 0.3], [-0.04, -0.03, 0.5], [0.03, 0.05, 0.66]] as const) k.box(h, 0.03, 0.03, 0.03, x, y, z, R.gem, sg(R, 1.1));
    }
  },
  stormjaw(k, _h, handL, w) {
    const R = w.R;
    // jaw-shaped limbs, teeth along their inner edge
    limbs(k, handL, 0.9, 0.22, R.metal, R.trim, w, { glowString: true });
    for (const s of [-1, 1]) for (let i = 1; i <= 3; i++) k.box(handL, 0.04, 0.06, 0.05, 0, s * i * 0.11, 0.24 - i * 0.04, R.trim, sg(R, 0.9));
    k.box(handL, 0.1, 0.18, 0.1, 0, 0, 0.18, R.dark);
    for (const ry of [-0.25, 0, 0.25]) k.box(handL, 0.025, 0.025, 0.5, Math.sin(ry) * 0.2, 0, 0.18, R.gem, { ...sg(R, 0.6), ry });
  },
  longwatch(k, hand, _l, w) {
    const R = w.R;
    k.box(hand, 0.1, 0.1, 1.1, 0, 0, 0.35, R.dark);
    k.box(hand, 1.0, 0.06, 0.1, 0, 0.02, 0.78, R.metal);
    k.box(hand, 0.9, 0.012, 0.012, 0, 0.03, 0.7, R.gem, sg(R, 0.9));
    // a scope along the top
    k.box(hand, 0.07, 0.07, 0.4, 0, 0.12, 0.3, R.metal);
    k.box(hand, 0.09, 0.09, 0.03, 0, 0.12, 0.51, R.gem, sg(R, 1.3));
    for (const s of [-1, 1]) k.box(hand, 0.1, 0.12, 0.12, s * 0.48, 0.02, 0.78, R.trim, sg(R, 0.6));
  },
  sunwheel(k, hand, _l, w) {
    const R = w.R;
    k.box(hand, 0.06, 0.06, 1.0, 0, 0, 0.25, R.leather);
    // a wheel of blades at the end, its rim burning
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      k.box(hand, 0.05, 0.18, 0.08, 0, Math.sin(a) * 0.24, 0.92 + Math.cos(a) * 0.24, R.metal, { rx: -a });
      k.box(hand, 0.055, 0.06, 0.06, 0, Math.sin(a) * 0.33, 0.92 + Math.cos(a) * 0.33, R.gem, sg(R, 1.1));
    }
    k.box(hand, 0.08, 0.12, 0.12, 0, 0, 0.92, R.trim, sg(R, 0.8));
  },
  skybloom(k, hand, _l, w) {
    const R = w.R;
    k.box(hand, 0.05, 0.12, 0.08, 0, -0.02, 0.05, R.leather);
    k.box(hand, 0.16, 0.16, 0.6, 0, 0.1, 0.2, R.dark);
    // five petal tubes round a glowing bloom
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      k.box(hand, 0.1, 0.1, 0.3, Math.sin(a) * 0.12, 0.1 + Math.cos(a) * 0.12, 0.55, R.metal, { rx: -Math.cos(a) * 0.35, ry: Math.sin(a) * 0.35 });
    }
    k.box(hand, 0.14, 0.14, 0.1, 0, 0.1, 0.62, R.gem, sg(R, 1.4));
  },
  grillmaster(k, hand, _l, w) {
    const R = w.R;
    k.box(hand, 0.06, 0.06, 0.75, 0, 0, 0.25, R.leather);
    // a grill grate for a head: a dark frame, its bars glowing, a steel spike on top
    k.box(hand, 0.36, 0.1, 0.36, 0, 0, 0.82, R.dark);
    for (const x of [-0.12, -0.04, 0.04, 0.12]) k.box(hand, 0.025, 0.12, 0.3, x, 0, 0.82, R.glow!, sg(R, 1.2));
    k.box(hand, 0.4, 0.04, 0.04, 0, 0, 1.0, R.trim);
    k.box(hand, 0.06, 0.06, 0.16, 0, 0, 1.08, R.trim, sg(R, 0.6));
  },
  skewer(k, _h, handL, w) {
    const R = w.R;
    limbs(k, handL, 1.2, 0.1, R.metal, R.trim, w, { glowString: true });
    // a long steel spit through the grip, a gold tip at each end
    k.box(handL, 0.04, 1.3, 0.04, 0, 0, 0.16, R.trim, sg(R, 0.5));
    for (const s of [-1, 1]) k.box(handL, 0.06, 0.08, 0.06, 0, s * 0.68, 0.16, R.gem, sg(R, 1.2));
    k.box(handL, 0.08, 0.16, 0.09, 0, 0, 0.12, R.dark);
  },
  simmer(k, hand, _l, w) {
    const R = w.R;
    k.box(hand, 0.07, 0.07, 1.5, 0, 0, 0.12, R.dark);
    // a steel pot on the staff's end, its fire showing over the rim, a lid tilted on it
    k.box(hand, 0.28, 0.28, 0.24, 0, 0, 0.98, R.metal);
    k.box(hand, 0.22, 0.22, 0.06, 0, 0, 1.1, R.gem, sg(R, 1.4));
    k.box(hand, 0.3, 0.3, 0.03, 0.04, 0, 1.16, R.metal, { rz: 0.25 });
    for (const s of [-1, 1]) k.box(hand, 0.08, 0.04, 0.04, s * 0.18, 0, 1.0, R.trim);
  },
  carvers(k, hand, handL, w) {
    const R = w.R;
    for (const h of [hand, handL]) {
      k.box(h, 0.06, 0.06, 0.16, 0, 0, 0.04, R.leather);
      k.box(h, 0.14, 0.03, 0.03, 0, 0, 0.13, R.trim);
      // a broad carving blade with a storm edge
      k.box(h, 0.03, 0.1, 0.55, 0, 0.02, 0.42, R.metal, sg(R, 0.4));
      k.box(h, 0.02, 0.02, 0.5, 0, 0.075, 0.42, R.glow!, sg(R, 1.1));
    }
  },
  starfall(k, hand, _l, w) {
    const R = w.R;
    // a white pistol with gold fins: a long glowing barrel, a star-shaped emitter, a power cell
    k.box(hand, 0.08, 0.2, 0.1, 0, -0.1, 0.02, R.leather);
    k.box(hand, 0.14, 0.16, 0.42, 0, 0.04, 0.26, R.metal);
    k.box(hand, 0.06, 0.06, 0.34, 0, 0.06, 0.62, R.glow!, sg(R, 1.1));
    for (const [x, y] of [[0.1, 0], [-0.1, 0], [0, 0.1], [0, -0.1]]) k.box(hand, x ? 0.08 : 0.03, y ? 0.08 : 0.03, 0.05, x, 0.06 + y, 0.8, R.trim, sg(R, 0.8));
    k.box(hand, 0.1, 0.1, 0.06, 0, 0.06, 0.82, R.gem, sg(R, 1.5));
    for (const x of [-1, 1]) k.box(hand, 0.03, 0.14, 0.2, x * 0.09, 0.12, 0.2, R.trim);
    k.box(hand, 0.1, 0.08, 0.14, 0, -0.07, 0.3, R.glow!, sg(R, 0.6));
  },
  ion_lance(k, hand, _l, w) {
    const R = w.R;
    // a long dark rifle, three glowing coils round its barrel, a stock, a scope with a cyan lens
    k.box(hand, 0.08, 0.2, 0.1, 0, -0.1, 0.02, R.leather);
    k.box(hand, 0.14, 0.16, 0.7, 0, 0.04, 0.4, R.metal);
    k.box(hand, 0.1, 0.16, 0.32, 0, -0.02, -0.18, R.dark);
    k.box(hand, 0.06, 0.06, 0.44, 0, 0.06, 0.96, R.dark);
    for (const z of [0.82, 0.96, 1.1]) k.box(hand, 0.12, 0.12, 0.04, 0, 0.06, z, R.glow!, sg(R, 1.2));
    k.box(hand, 0.08, 0.08, 0.05, 0, 0.06, 1.2, R.gem, sg(R, 1.5));
    k.box(hand, 0.07, 0.07, 0.28, 0, 0.17, 0.4, R.dark);
    k.box(hand, 0.08, 0.08, 0.03, 0, 0.17, 0.55, R.trim, sg(R, 0.8));
  },
  nova(k, hand, handL, w) {
    const R = w.R;
    // a white carbine: a grip, a long body with blue trim, a violet barrel glowing at three vents, a short stock, a sight, a fore-grip for the off hand
    k.box(hand, 0.08, 0.2, 0.1, 0, -0.1, 0.02, R.leather);
    k.box(hand, 0.14, 0.17, 0.62, 0, 0.04, 0.34, R.metal);
    for (const x of [-1, 1]) k.box(hand, 0.02, 0.06, 0.56, x * 0.075, 0.06, 0.34, R.trim, sg(R, 0.7));
    k.box(hand, 0.07, 0.07, 0.4, 0, 0.06, 0.84, R.dark);
    for (const z of [0.72, 0.84, 0.96]) k.box(hand, 0.09, 0.03, 0.05, 0, 0.11, z, R.glow!, sg(R, 1.2));
    k.box(hand, 0.1, 0.1, 0.06, 0, 0.06, 1.06, R.gem, sg(R, 1.6));
    k.box(hand, 0.1, 0.15, 0.24, 0, -0.02, -0.14, R.dark);
    k.box(hand, 0.05, 0.07, 0.12, 0, 0.17, 0.3, R.dark);
    k.box(hand, 0.04, 0.04, 0.02, 0, 0.17, 0.37, R.trim, sg(R, 0.9));
    k.box(hand, 0.06, 0.14, 0.08, 0, -0.08, 0.56, R.leather);
    void handL;
  },
  lunch_lady(k, hand, _l, w) {
    const R = w.R;
    // a long silver sword: a red-wrapped grip, a gold guard and pommel, a blade half again Brightline's, a white glow down its middle
    k.box(hand, 0.07, 0.07, 0.34, 0, 0, 0.04, R.leather);
    k.box(hand, 0.1, 0.1, 0.1, 0, 0, -0.16, R.trim, sg(R, 0.8));
    k.box(hand, 0.44, 0.08, 0.08, 0, 0, 0.22, R.trim, sg(R, 0.5));
    for (const x of [-1, 1]) k.box(hand, 0.08, 0.1, 0.1, x * 0.24, 0, 0.22, R.trim, sg(R, 0.7));
    k.box(hand, 0.14, 0.05, 1.6, 0, 0, 1.04, R.metal, sg(R, 0.35));
    k.box(hand, 0.03, 0.06, 1.5, 0, 0, 1.02, R.glow!, sg(R, 1.2));
    k.box(hand, 0.08, 0.045, 0.16, 0, 0, 1.9, R.metal, sg(R, 0.6));
  },
  penumbra(k, hand, handL, w) {
    const R = w.R;
    // on each hand a black gauntlet and three long crescent blades, curving in three steps, their edges glowing pale violet;
    // a shard of light floats over the back of each hand
    for (const h of [hand, handL]) {
      k.box(h, 0.13, 0.13, 0.2, 0, 0, 0.02, R.metal);
      k.box(h, 0.19, 0.08, 0.06, 0, 0.01, 0.13, R.trim, sg(R, 0.6));
      for (const x of [-0.065, 0, 0.065]) {
        const len = x ? 0.42 : 0.5;
        k.box(h, 0.026, 0.062, len, x, 0.01, 0.15 + len / 2, R.dark);
        k.box(h, 0.012, 0.02, len, x, 0.05, 0.15 + len / 2, R.glow!, sg(R, 1.2));
        k.box(h, 0.024, 0.056, 0.2, x, -0.035, 0.15 + len + 0.08, R.dark, { rx: 0.45 });
        k.box(h, 0.011, 0.018, 0.18, x, 0.0, 0.15 + len + 0.09, R.glow!, { ...sg(R, 1.2), rx: 0.45 });
        k.box(h, 0.02, 0.045, 0.12, x, -0.12, 0.15 + len + 0.2, R.gem, { ...sg(R, 1.4), rx: 0.95 });
      }
      k.box(h, 0.07, 0.07, 0.07, 0, 0.16, -0.02, R.gem, { ...sg(R, 1.5), rz: Math.PI / 4, rx: Math.PI / 4 });
    }
  },
  eclipse(k, hand, handL, w) {
    const R = w.R;
    // on each hand a heavy dark gauntlet with a black disc on its back ringed by a gold corona, and three long hooked talons
    // edged in gold
    for (const h of [hand, handL]) {
      k.box(h, 0.19, 0.19, 0.24, 0, 0, 0, R.metal);
      k.box(h, 0.22, 0.22, 0.06, 0, 0, -0.13, R.trim, sg(R, 0.5));
      k.box(h, 0.2, 0.03, 0.2, 0, 0.13, 0.0, R.dark);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        k.box(h, 0.05, 0.03, 0.05, Math.sin(a) * 0.13, 0.135, Math.cos(a) * 0.13, R.glow!, sg(R, 1.3));
      }
      for (const x of [-0.08, 0, 0.08]) {
        const len = x ? 0.42 : 0.5;
        k.box(h, 0.04, 0.085, len, x, 0.02, 0.17 + len / 2, R.dark);
        k.box(h, 0.014, 0.022, len, x, 0.07, 0.17 + len / 2, R.trim, sg(R, 1));
        k.box(h, 0.034, 0.075, 0.24, x, -0.05, 0.17 + len + 0.1, R.dark, { rx: 0.6 });
        k.box(h, 0.03, 0.06, 0.13, x, -0.15, 0.17 + len + 0.19, R.gem, { ...sg(R, 1.2), rx: 1.15 });
      }
    }
  },
  cliffbreaker(k, hand, _l, w) {
    const R = w.R;
    k.box(hand, 0.08, 0.08, 0.38, 0, 0, 0.08, R.leather);
    k.box(hand, 0.4, 0.12, 0.14, 0, 0, 0.3, R.dark);
    // a stone slab with cracks of light
    k.box(hand, 0.28, 0.1, 1.5, 0, 0, 1.1, R.metal);
    for (const [x, z, ry] of [[0.04, 0.6, 0.5], [-0.04, 0.82, -0.6], [0.05, 1.08, 0.4], [-0.03, 1.32, -0.5], [0.02, 1.55, 0.3]] as const) k.box(hand, 0.02, 0.11, 0.26, x, 0, z, R.glow!, { ...sg(R, 1.2), ry });
  },
  // the Star Siege's mission Supers
  photon_edge(k, hand, _l, w) {
    const R = w.R;
    // a chrome hilt with two cyan emitters and a long blade of light: a white core inside a cyan glow
    k.box(hand, 0.08, 0.08, 0.36, 0, 0, 0.04, R.metal);
    for (const z of [-0.06, 0.08]) k.box(hand, 0.1, 0.1, 0.03, 0, 0, z, R.dark);
    k.box(hand, 0.16, 0.06, 0.06, 0, 0, 0.22, R.trim, sg(R, 0.8));
    k.box(hand, 0.1, 0.06, 1.5, 0, 0, 1.0, R.glow!, sg(R, 1.6));
    k.box(hand, 0.04, 0.03, 1.46, 0, 0, 1.0, R.gem, sg(R, 2));
  },
  pulse_carbine(k, hand, _l, w) {
    const R = w.R;
    // a short white carbine, a teal pulse chamber of three rings, a twin barrel
    k.box(hand, 0.08, 0.2, 0.1, 0, -0.1, 0.02, R.leather);
    k.box(hand, 0.14, 0.16, 0.48, 0, 0.04, 0.28, R.metal);
    for (const z of [0.2, 0.3, 0.4]) k.box(hand, 0.17, 0.17, 0.03, 0, 0.04, z, R.glow!, sg(R, 1.2));
    for (const x of [-0.035, 0.035]) k.box(hand, 0.04, 0.04, 0.32, x, 0.06, 0.66, R.dark);
    k.box(hand, 0.12, 0.06, 0.05, 0, 0.06, 0.82, R.gem, sg(R, 1.4));
    k.box(hand, 0.03, 0.08, 0.16, 0, 0.14, 0.26, R.trim);
  },
  graviton(k, hand, _l, w) {
    const R = w.R;
    // a squat dark launcher with a violet sphere held in a ring of four prongs at its mouth
    k.box(hand, 0.08, 0.18, 0.1, 0, -0.1, 0.02, R.leather);
    k.box(hand, 0.24, 0.24, 0.5, 0, 0.08, 0.22, R.metal);
    k.box(hand, 0.28, 0.28, 0.06, 0, 0.08, 0.48, R.trim, sg(R, 0.6));
    for (const [x, y] of [[0.12, 0], [-0.12, 0], [0, 0.12], [0, -0.12]]) k.box(hand, 0.04, 0.04, 0.2, x, 0.08 + y, 0.6, R.dark);
    k.box(hand, 0.16, 0.16, 0.16, 0, 0.08, 0.66, R.glow!, sg(R, 1.6));
  },
  fusion_maul(k, hand, _l, w) {
    const R = w.R;
    // a long gunmetal haft and a heavy block head round a glowing fusion core, vents on each face
    k.box(hand, 0.07, 0.07, 1.0, 0, 0, 0.35, R.leather);
    k.box(hand, 0.5, 0.32, 0.34, 0, 0, 0.98, R.metal);
    k.box(hand, 0.2, 0.36, 0.2, 0, 0, 0.98, R.glow!, sg(R, 1.5));
    for (const s of [-1, 1]) {
      k.box(hand, 0.06, 0.26, 0.28, s * 0.27, 0, 0.98, R.dark);
      k.box(hand, 0.02, 0.18, 0.04, s * 0.31, 0, 0.98, R.trim, sg(R, 1));
    }
    k.box(hand, 0.08, 0.08, 0.12, 0, 0, -0.18, R.trim, sg(R, 0.6));
  },
  railspike(k, hand, _l, w) {
    const R = w.R;
    // a long rail gun: two parallel rails over a dark body, yellow coils between them, a scope
    k.box(hand, 0.08, 0.2, 0.1, 0, -0.1, 0.02, R.leather);
    k.box(hand, 0.14, 0.14, 0.6, 0, 0.02, 0.3, R.dark);
    for (const x of [-0.06, 0.06]) k.box(hand, 0.03, 0.05, 0.9, x, 0.1, 0.62, R.metal);
    for (const z of [0.5, 0.7, 0.9]) k.box(hand, 0.1, 0.03, 0.04, 0, 0.1, z, R.glow!, sg(R, 1.3));
    k.box(hand, 0.06, 0.06, 0.24, 0, 0.18, 0.28, R.metal);
    k.box(hand, 0.05, 0.05, 0.02, 0, 0.18, 0.41, R.gem, sg(R, 1));
  },
  zero_point(k, hand, _l, w) {
    const R = w.R;
    // a frost-white sphere inside two crossed chrome rings, a pale core
    k.box(hand, 0.06, 0.06, 0.22, 0, 0, 0.0, R.leather);
    k.box(hand, 0.22, 0.22, 0.22, 0, 0, 0.32, R.gem, sg(R, 1.2));
    k.box(hand, 0.12, 0.12, 0.12, 0, 0, 0.32, R.glow!, sg(R, 1.8));
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      k.box(hand, 0.04, 0.04, 0.04, Math.sin(a) * 0.2, Math.cos(a) * 0.2, 0.32, R.metal);
      k.box(hand, 0.04, 0.04, 0.04, Math.sin(a) * 0.2, 0, 0.32 + Math.cos(a) * 0.2, R.trim);
    }
  },
  quasar(k, hand, _l, w) {
    const R = w.R;
    // a heavy dark rifle, a magenta core in a cage, three barrels round a glowing muzzle
    k.box(hand, 0.08, 0.2, 0.1, 0, -0.1, 0.02, R.leather);
    k.box(hand, 0.18, 0.18, 0.66, 0, 0.04, 0.36, R.metal);
    k.box(hand, 0.12, 0.12, 0.2, 0, 0.04, 0.3, R.glow!, sg(R, 1.5));
    for (const x of [-1, 1]) k.box(hand, 0.03, 0.2, 0.24, x * 0.1, 0.04, 0.3, R.dark);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      k.box(hand, 0.05, 0.05, 0.42, Math.sin(a) * 0.06, 0.04 + Math.cos(a) * 0.06, 0.88, R.dark);
    }
    k.box(hand, 0.1, 0.1, 0.05, 0, 0.04, 1.1, R.gem, sg(R, 1.6));
    k.box(hand, 0.1, 0.15, 0.24, 0, -0.02, -0.14, R.dark);
  },
  void_rake(k, hand, handL, w) {
    const R = w.R;
    // on each hand a black gauntlet with a violet core and three long straight blades of dark glass, their edges lit
    for (const h of [hand, handL]) {
      k.box(h, 0.17, 0.17, 0.22, 0, 0, 0, R.metal);
      k.box(h, 0.08, 0.08, 0.08, 0, 0.11, 0, R.glow!, sg(R, 1.6));
      for (const x of [-0.07, 0, 0.07]) {
        const len = x ? 0.5 : 0.62;
        k.box(h, 0.03, 0.07, len, x, 0.02, 0.16 + len / 2, R.dark);
        k.box(h, 0.012, 0.02, len, x, 0.065, 0.16 + len / 2, R.trim, sg(R, 1.3));
      }
    }
  },
  comet_glaive(k, hand, _l, w) {
    const R = w.R;
    // a white ring blade with four comet tails swept round it, a frost core in the grip
    k.box(hand, 0.06, 0.06, 0.3, 0, 0, 0.1, R.leather);
    k.box(hand, 0.1, 0.1, 0.1, 0, 0, 0.3, R.glow!, sg(R, 1.4));
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      k.box(hand, 0.05, 0.08, 0.32, Math.sin(a) * 0.3, Math.cos(a) * 0.3, 0.3, R.metal, { rx: -a });
      k.box(hand, 0.03, 0.03, 0.24, Math.sin(a + 0.6) * 0.36, Math.cos(a + 0.6) * 0.36, 0.3, R.trim, { ...sg(R, 1.1), rx: -a - 0.6 });
    }
  },
  singularity(k, hand, _l, w) {
    const R = w.R;
    // a black launcher tube banded in orange, its mouth a ring round a white point of light
    k.box(hand, 0.08, 0.18, 0.1, 0, -0.1, 0.02, R.leather);
    k.box(hand, 0.22, 0.22, 0.8, 0, 0.1, 0.3, R.metal);
    for (const z of [0.05, 0.35, 0.6]) k.box(hand, 0.25, 0.25, 0.04, 0, 0.1, z, R.trim, sg(R, 0.8));
    k.box(hand, 0.3, 0.3, 0.06, 0, 0.1, 0.72, R.glow!, sg(R, 1.4));
    k.box(hand, 0.08, 0.08, 0.06, 0, 0.1, 0.74, R.gem, sg(R, 2));
  },
  // the Thanksgiving event's Supers
  wishbone(k, hand, _l, w) {
    const R = w.R;
    // a long wooden haft with gold bands and, at its head, a bone-white forked blade like a wishbone, its two prongs
    // curving apart with a frost glow along their inner edges
    k.box(hand, 0.07, 0.07, 1.3, 0, 0, 0.45, R.dark);
    for (const z of [0.0, 0.5, 1.02]) k.box(hand, 0.09, 0.09, 0.05, 0, 0, z, R.trim, sg(R, 0.6));
    k.box(hand, 0.2, 0.12, 0.22, 0, 0, 1.16, R.metal);
    for (const x of [-1, 1]) {
      k.box(hand, 0.12, 0.09, 0.5, x * 0.15, 0, 1.46, R.metal, { ry: -x * 0.34 });
      k.box(hand, 0.1, 0.085, 0.38, x * 0.28, 0, 1.84, R.metal, { ry: x * 0.1 });
      k.box(hand, 0.035, 0.095, 0.74, x * 0.17, 0, 1.62, R.glow!, { ...sg(R, 1.3), ry: -x * 0.2 });
    }
    k.box(hand, 0.12, 0.12, 0.12, 0, 0, 1.3, R.gem, sg(R, 1.4));
  },
  the_carver(k, hand, _l, w) {
    const R = w.R;
    // a great carving knife: a wooden handle with brass rivets, a short gold bolster, a wide steel blade with a straight
    // spine and an edge glowing ember orange
    k.box(hand, 0.09, 0.08, 0.36, 0, 0, 0.04, R.leather);
    for (const z of [-0.06, 0.04, 0.14]) k.box(hand, 0.1, 0.03, 0.03, 0, 0.045, z, R.trim, sg(R, 0.6));
    k.box(hand, 0.16, 0.1, 0.08, 0, 0, 0.24, R.trim, sg(R, 0.6));
    k.box(hand, 0.07, 0.24, 1.3, 0, 0.06, 0.94, R.metal, sg(R, 0.35));
    k.box(hand, 0.074, 0.04, 1.26, 0, -0.07, 0.92, R.glow!, sg(R, 1.3));
    k.box(hand, 0.07, 0.16, 0.14, 0, 0.02, 1.64, R.metal, { ...sg(R, 0.35), rx: 0.5 });
  },
  cornpopper(k, hand, _l, w) {
    const R = w.R;
    // a blaster like a cob of corn: a grip and stock in husk green, a yellow barrel studded with kernels, husk leaves
    // folded back over it, and a muzzle of warm light
    k.box(hand, 0.08, 0.2, 0.1, 0, -0.1, 0.02, R.leather);
    k.box(hand, 0.1, 0.14, 0.22, 0, -0.02, -0.12, R.dark);
    k.box(hand, 0.17, 0.17, 0.66, 0, 0.05, 0.38, R.metal);
    for (const z of [0.14, 0.26, 0.38, 0.5, 0.62]) for (const [x, y] of [[0.09, 0.05], [-0.09, 0.05], [0, 0.14]] as const) k.box(hand, 0.035, 0.035, 0.07, x, y, z, R.gem);
    for (const x of [-1, 1]) k.box(hand, 0.03, 0.15, 0.4, x * 0.1, 0.03, 0.2, R.trim, { ry: x * 0.18 });
    k.box(hand, 0.12, 0.12, 0.05, 0, 0.05, 0.74, R.glow!, sg(R, 1.4));
  },
  the_gobbler(k, hand, _l, w) {
    const R = w.R;
    // a heavy bronze blaster with a wide bell muzzle ringed in red, and at its back a fanned tail of feathers in
    // chestnut, orange and cream
    k.box(hand, 0.09, 0.2, 0.11, 0, -0.1, 0.02, R.leather);
    k.box(hand, 0.24, 0.22, 0.7, 0, 0.08, 0.36, R.metal);
    k.box(hand, 0.26, 0.24, 0.04, 0, 0.08, 0.18, R.trim, sg(R, 0.6));
    k.box(hand, 0.34, 0.32, 0.12, 0, 0.08, 0.76, R.dark);
    k.box(hand, 0.3, 0.28, 0.04, 0, 0.08, 0.83, R.gem, sg(R, 1.2));
    k.box(hand, 0.16, 0.16, 0.04, 0, 0.08, 0.85, R.glow!, sg(R, 1.5));
    for (let i = 0; i < 7; i++) {
      const a = (i - 3) * 0.38;
      const c = i % 3 === 0 ? R.cloth : i % 3 === 1 ? R.trim : '#f0e2c4';
      k.box(hand, 0.07, 0.03, 0.42, Math.sin(a) * 0.2, 0.18 + Math.cos(a) * 0.22, -0.18, c, { rz: -a });
    }
  },
};

/** Draws a Super weapon's own model; false leaves it to its type's build. */
export function superWeapon(k: GearKit, hand: THREE.Object3D, handL: THREE.Object3D, w: WeaponLook): boolean {
  const draw = w.R.sup ? SUPER_WEAPON[w.R.sup] : undefined;
  if (!draw) return false;
  draw(k, hand, handL, w);
  return true;
}

/** Which Supers have their own model (tests). */
export function hasSuperLook(id: string): boolean {
  return id in SUPER_ARMOR || id in SUPER_WEAPON;
}
