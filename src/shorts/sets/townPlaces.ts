/** Chess Town's measures and landmarks (`town.ts` builds them; the shorts' plans stand people by them). Pure. */

/** A square's side, m: the board runs ±`BOARD` in x and z, a1 at −x, +z. */
export const SQ = 3;
export const BOARD = 4 * SQ;
/** The bush beyond a8, the restroom booth off h6 (its door toward the board), the castle's gate, the promotion's beam (e8). */
export const BUSH = { x: -15.2, z: -15.2 };
export const BOOTH = { x: 16.2, z: -4.5 };
export const GATE = { x: 0, z: -19.2 };
export const BEAM = { x: 1.5, z: -10.5 };
