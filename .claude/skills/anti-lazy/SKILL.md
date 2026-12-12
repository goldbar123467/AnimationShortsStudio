---
name: anti-lazy
description: The anti-lazy, anti-clipping pass over a story short or a film in Animation Shorts Studio, before it is called done. Measures clipping (people into people, into props, into the ground) with `npm run review -- clips`, fixes blocking that clips, and checks the words, the backgrounds and every second of every shot. Use it before rendering anything, after any change to where people stand or move, and whenever the owner says clipping, people in the ground, people inside each other, lazy, slop, empty background or bad line.
---

# Anti-lazy: no clipping, no slop

A short that reads on its middle stills can still have people inside each other, feet in the blacktop and a line that hurts a child. Stills of the middle of each shot don't catch any of that. This pass does: run it before every render, and say in the report that it ran.

## 1. The words

- People are never likened to animals. No "I'm a monkey", no monkey or ape noises or moves from or at a person, no animal names for a child. Said by or about a Black child it is a racist insult, whoever wrote the line. The same goes for jokes about anyone's race, skin, hair, body, disability or name.
- A line the owner didn't write is an addition to their story. Keep it plain and kind, and let the action carry the fun (a swing, a race, a slip), not a put-down.
- Real brands and characters are generic stand-ins (a gold sports car, a blocky YouTuber with no logo); the narration can say the name.

## 2. Bodies: measure, don't eyeball

1. `npm run review -- clips <id>` samples the film every 0.2 s and prints each clip the camera sees: its time span, shot, who into whom or what, how deep, and the parts (`head/bars 70x5x5`: a prop's piece by its size in cm). It must print `no clips`.
2. Before the render: `npm run review -- clips <id> --step 0.1`. Fast moves (a sprint past someone, a hop off the bars) slip between 0.2 s samples.
3. `--from 12 --to 16` measures one stretch while fixing it.
4. The limits (`src/engine/clips.ts`): 4 cm person into person, 9 cm person into a prop (a hand round a rung, a seat under someone), 6 cm into the ground (a toe as a leg swings). Fix the blocking, never the limits. `--allow a:b` passes a pair only when touching is the point (a hug, a high five), and the owner's report says so.

What clipped before, and what fixed it:

- **Sitting on the ground**: lowered by `-0.27 × scale` the legs lie flat on the grass; `-0.42` sank them 12 cm. Measure a new sitting height with `clips`, don't guess it.
- **At a desk**: the desk prop's seat is at the rig's sitting height and the resting arms land on the desk top. If clapping hands go into the desk, sit them a few centimetres further back.
- **Neighbours with arms out** (celebrate, shock, clap, wave): kids 1.3 m apart, grown-ups 1.6 m, or calmer acts for the ones side by side. A ring of sitters: 1.6 m between neighbours.
- **Hanging from bars**: the rig's raised hands reach only as high as its hair, so a kid facing the camera under rungs has rungs through the head. Hang facing along the bars, hands on the side rails, rungs on top of the rails. Move along them with `glide`, not `walk`: a walk turns them to face the way they go.
- **Getting on or off bars, under rails**: walk in under the rail standing (heads clear it), then rise; to get off, drop to the feet first, step out, then cheer. Arms up while passing under a rail put them through it.
- **Carrying a person**: arms and heads go through each other. Swoop them down beside, a metre or more apart.
- **Paths**: a `walk` is a straight line from where they are now. Check it passes nobody: people, posts, desks, the goal. A doorway or a pair of posts only if the shoulders and arms fit.
- **Dives, knee slides, upside-down acts**: they sink into the ground. A hop or a cheer instead, or set `y` and measure.
- **Runners side by side**: arms swing wide. Start them a metre and a half apart, and have the second one set off a beat later.
- **In a chair made in Blender**: a model's color is one mesh, so `clips` saw a grandma inside the whole rocking chair's box. `model(data, { pieces: true })` makes each piece (seat, arms, back, runners) its own box; then sit them on the cushion and measure.
- **Something small on a ledge** (a bird on a wall): a `hop` starts from the ground, so it dropped the bird to the street. Two `arc`s from the ledge's height, up then down.
- **A waving arm over a neighbour**: `wave` lifts the right arm up and across; a kid beside the waver's right side gets it through the head. 1.25 m between them.
- **Cuts**: an act that starts where someone was cut to a new place doesn't blend from the last one (`src/shorts/short.ts`), so a seated pose never half-stands on the playground. Don't change an act just before a cut to work round it.

## 3. Every shot, every second

- The middle of a shot isn't the shot. Look at its first and last moments too (`npm run review -- cuts <id>`), and read the rendered sheet frame by frame.
- No dead seconds. When someone runs out of a shot, cut to where they go.
- Every line has its picture: who or what it names is in the shot, the face visible, not behind a stamp, a caption, a prop or another person.
- No empty backgrounds. A shot that looks off the set must still see a place: no flat grass to the horizon, no bare sky. Outdoor sets bring their surroundings (`src/shorts/sets/surroundings.ts`: a fence, a street, parked cars, houses, trees, hills, clouds). A new outdoor set calls `surroundings()`, or the camera turns.
- A stamp never covers a face. Move it up (`y: 0.1`), shrink it, or lower the camera's aim.
- Anyone moving faces the way they go, unless they're hanging, backing away or meant to.

## 4. Before saying done

1. `npm run review -- clips <id> --step 0.1`: no clips.
2. Stills of every shot, read; fixed; read again.
3. Render; the sheet read frame by frame; the loudness: no silent second it doesn't mean, nothing over -1 dB.
4. Tell the owner what this pass found and fixed, and anything it couldn't check.
