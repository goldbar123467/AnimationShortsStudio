/**
 * Where each of the shorts' sets stands: each its own place, far apart so their people never meet (a classroom, the
 * chess club's room, the dark arena, the gym, the street…), and the names the school's signs carry. Pure.
 */

/** The names on the school's signs: its name, its club's, its team's, an assembly's banner. A short sets its own. */
export const SCHOOL = { name: 'OUR SCHOOL', club: 'CHESS CLUB', team: 'TIGERS', assembly: 'ASSEMBLY' };

/** Put a short's own names on the school's signs (before its sets are built). */
export function setSchool(names: Partial<typeof SCHOOL> | undefined): void {
  Object.assign(SCHOOL, { name: 'OUR SCHOOL', club: 'CHESS CLUB', team: 'TIGERS', assembly: 'ASSEMBLY' }, names ?? {});
}
export const CLASS = { x: 0, z: 0 };
export const CLUB = { x: 60, z: 0 };
export const ARENA = { x: 120, z: 0 };
/** A room's half width (x) and half depth (z), m; its walls' height. */
export const ROOM = { w: 6, d: 5, h: 3.2 };
/** A desk's chair is this far behind it (a student sits there facing the desk). */
export const CHAIR = 0.55;
/** A first-grade room, a coding class, and the playground (recess). */
export const FIRST = { x: 180, z: 0 };
export const LAB = { x: 240, z: 0 };
export const PLAY = { x: 300, z: 0 };
/** Three more classrooms: English, math, science. */
export const ENGLISH = { x: 360, z: 0 };
export const MATH = { x: 420, z: 0 };
export const SCIENCE = { x: 480, z: 0 };
/** First graders' desks are the school desk at this size. */
export const SMALL_DESK = 0.68;
/** Where the playground's circus cannon fires from, in its own space (its barrel up toward +z). */
export const CANNON_MOUTH = { y: 1.55, z: 1.05 };
/** The zipline's cable off the school's roof, in the playground's own space: its top and foot. */
export const ZIP = { top: [-8.0, 7.6, -11.0] as const, foot: [-2.6, 2.2, -6.1] as const };
/** A trampoline's mat, m up. */
export const TRAMP_TOP = 0.78;
/** The gym (an assembly), the cafeteria, the hallway with the custodian's closet, an algebra room, a social studies
 * room, and the room where test results go up. */
export const GYM = { x: 540, z: 0 };
export const CAFE = { x: 600, z: 0 };
export const HALL = { x: 660, z: 0 };
export const AMATH = { x: 720, z: 0 };
export const SOCIAL = { x: 780, z: 0 };
export const CHECK = { x: 840, z: 0 };
/** An SEL room, a study hall, and a family's home (the living room, the street outside). */
export const SEL = { x: 900, z: 0 };
export const STUDY_HALL = { x: 960, z: 0 };
export const HOME = { x: 1020, z: 0 };
export const STREET = { x: 1080, z: 0 };
/** In the study hall: where the light from the sky comes down (in the room's own space). */
export const BEAM = { x: 1.1, z: -2.5 };
/** Days out: a snowy street, a beach, a park, an amusement park, and a sleepover's bedroom. */
export const WINTER = { x: 1140, z: 0 };
export const BEACH = { x: 1200, z: 0 };
export const PARK = { x: 1260, z: 0 };
export const AMUSE = { x: 1320, z: 0 };
export const BEDROOM = { x: 1380, z: 0 };
/** A basketball court, and a street where everyone parties. */
export const COURT = { x: 1440, z: 0 };
export const PARTY = { x: 1500, z: 0 };
/** A homeroom. */
export const HOMEROOM = { x: 1560, z: 0 };
/** A city street (shops, the tall building, the highway) and a bedroom for a nap. */
export const CITY = { x: 1620, z: 0 };
export const NAP = { x: 1700, z: 0 };
/** A reading room, and an island inside a video game. */
export const READING = { x: 1760, z: 0 };
export const GAME = { x: 1840, z: 0 };
/** A basement. */
export const BASEMENT = { x: 1920, z: 0 };
/** Inside an alien ship. */
export const UFO = { x: 1980, z: 0 };
