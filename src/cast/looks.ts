/**
 * How a person looks: their skin, hair, face and clothes (`HeroLook`), and what they wear over them (`GearLook`:
 * each of the eight slots drawn in an armor set at a tier, or as a Super item). Types and palettes only; the art
 * that draws them is `heroSkin.ts`, `gearArt.ts` and `Model.ts`.
 */

/** Whose clothes the painted skin shows (chainmail, leathers, a robe, a rogue's wraps); townsfolk have none. */
export type Kit = 'warrior' | 'ranger' | 'mage' | 'rogue';
export const KITS: readonly Kit[] = ['warrior', 'ranger', 'mage', 'rogue'];

export type FaceId = 'plain' | 'freckles' | 'beard' | 'moustache' | 'scar' | 'warpaint';
export const FACES: readonly FaceId[] = ['plain', 'freckles', 'beard', 'moustache', 'scar', 'warpaint'];
export type HairStyleId = 'bald' | 'buzz' | 'short' | 'swept' | 'long' | 'ponytail' | 'braids' | 'mohawk';
export const HAIR_STYLES: readonly HairStyleId[] = ['bald', 'buzz', 'short', 'swept', 'long', 'ponytail', 'braids', 'mohawk'];
export type HatId = 'helmet' | 'hood' | 'wizard' | 'cowl' | 'horned' | 'crown' | 'feather' | 'fur' | 'skull' | 'jester' | 'hat';
export const HATS: readonly HatId[] = ['helmet', 'hood', 'wizard', 'cowl', 'horned', 'crown', 'feather', 'fur', 'skull', 'jester', 'hat'];

export interface HeroLook {
  skin: string;
  hair: string;
  shirt: string;
  pants: string;
  boots: string;
  accent: string;
  hat: HatId;
  hatColor: string;
  cape?: string;
  robe?: string;
  mask?: string;
  face?: FaceId;
  eyes?: string;
  hairStyle?: HairStyleId;
  /** Show hair instead of headgear. */
  noHat?: boolean;
  kit?: Kit;
  /** Show the headgear or hair over any head armor. */
  hideHelm?: boolean;
}

export const SKIN_TONES = ['#f6d2b4', '#f0c098', '#e0ac84', '#d8a078', '#c08460', '#a06a48', '#7e5034', '#5a3824', '#b8c0c8', '#8aa878'];
export const EYE_COLORS = ['#2a4a8a', '#3a7ad8', '#3a8a4a', '#6a4a2a', '#2a1a12', '#7a7a8a', '#8a3ad8', '#c8a02a'];
export const HAIR_COLORS = ['#1a1a1a', '#3a2a1a', '#5a3a1a', '#8a5a2a', '#c8945a', '#e8c878', '#f4e8c8', '#c8c8d0', '#a82a1a', '#d85a2a', '#3a5ad8', '#8a3ab8'];

export type WeaponSlot = 'primary' | 'special' | 'heavy';
export type ArmorSlot = 'head' | 'arms' | 'chest' | 'legs' | 'class_item';
export type GearSlot = WeaponSlot | ArmorSlot;
export const WEAPON_SLOTS: readonly WeaponSlot[] = ['primary', 'special', 'heavy'];
export const ARMOR_SLOTS: readonly ArmorSlot[] = ['head', 'arms', 'chest', 'legs', 'class_item'];
export const GEAR_SLOTS: readonly GearSlot[] = [...WEAPON_SLOTS, ...ARMOR_SLOTS];

/** An armor set: its palette and crest live in `gearArt.ts` (`SET_PAL`); `super` takes a Super item's own look. */
export type GearSetId =
  | 'iron'
  | 'steel'
  | 'heartwood'
  | 'bog_iron'
  | 'ember_ore'
  | 'sunstone'
  | 'obsidian'
  | 'thorn_court'
  | 'mire_court'
  | 'ember_court'
  | 'sun_court'
  | 'high_court'
  | 'rift'
  | 'cafeteria'
  | 'bastion'
  | 'hivewarden'
  | 'starweave'
  | 'duskrunner'
  | 'orbital'
  | 'turkey'
  | 'heritage'
  | 'super';

export const GEAR_SETS: readonly GearSetId[] = ['iron', 'steel', 'heartwood', 'bog_iron', 'ember_ore', 'sunstone', 'obsidian', 'thorn_court', 'mire_court', 'ember_court', 'sun_court', 'high_court', 'rift', 'cafeteria', 'bastion', 'hivewarden', 'starweave', 'duskrunner', 'orbital', 'turkey', 'heritage'];

/** 0 plain, 1 everyday (the creator's own accent), 2 a set's colors, 3 its full look with glow, 4 a Super. */
export type GearTier = 0 | 1 | 2 | 3 | 4;

/** One slot's look: its set and tier; `sup` is a Super item's id (its own model). `item` names it for caches. */
export interface SlotLook {
  item: string;
  set: GearSetId;
  tier: GearTier;
  sup: string | null;
  /** A weapon slot's kind (`sword`, `bow`) and element, where `item` is not a Super that says. */
  type?: string;
  element?: string | null;
}

export type GearLook = Record<GearSlot, SlotLook>;
