---
name: film
description: Make, change or fix a film in Animation Shorts Studio (defineFilm, src/engine): any shape (16:9, 9:16, 1:1, 2.39:1), people and creatures from the cast, sets and props, camera keys and framing helpers, typed lines, effects, slow motion, the synth's sound and score. Covers blocking, framing by faces, checking with stills, rendering with sound, and reviewing the result. Use it for any film, cutscene, camera, shot, blocking or "the render looks wrong" request that is not a story short, and before touching src/engine/.
---

# Films

The format is [docs/film-format.md](../../../docs/film-format.md). The three films in `films/` each use a different part of it; read the one closest to what you are making.

## 1. Write it

1. `npm run new -- <id>` (`--short` for 9:16). Put real people's films in `films/private/`.
2. Cast from the gallery (`npm run dev`, then Cast): click a card to copy its entry.
3. Set: `biomeSet` on a ground you lay out, or one of the sets (Sets gallery). Keep the ground at height 0 where people talk: the framing helpers put faces at 1.62.
4. Frame by faces: `framing(aspect)` and its `ots`, `single`, `onFace`, `lens()` for a tall frame. Keep a conversation on one side of the line.
5. Time cuts and gestures from the lines: `lineTime`, `wordAt`.
6. `npm run typecheck` and `npm test`.

## 2. Look before rendering

1. `npm run review -- shots <id>`, then `npm run review -- stills <id> --at <the middle of every shot> --cols 4`. Read the image. `npm run review -- clips <id>` measures anyone into anyone, a prop or the ground (the anti-lazy skill).
2. In the Studio's director view (`D`), put the camera where you want it and press `C` to copy a key; double-click the ground for a path key.
3. Fix and repeat until a pass finds nothing.

## 3. Render and review

1. `npm run record -- --film <id>` in the background. It draws on the graphics card when there is one and splits the frames between workers; `npm run doctor` says which, and [docs/rendering.md](../../../docs/rendering.md) has the flags. A film's look must come only from its script, the seed and the frame (never `Date.now()`, never state left by drawing), or the workers' stretches won't meet.
2. `npm run review -- film out/<id>.mp4 --at …` for frames out of it, `npm run review -- sound out/<id>.mp4` for its loudness.
3. Give the owner the MP4 and a sheet, and say what changed between passes.

## 4. Checklist

- A tracking camera passing through a person or a tree (check the middle of a moving shot, not only its ends).
- An over-the-shoulder too tight: the near shoulder filling half the frame. Pull `back` and `side` out.
- A close-up cropping the head: more `dist`, or `lens()` in a tall frame.
- Something flying (a bird, a dragon) out of its shot: aim at where it is during the shot.
- A rock or cliff between the camera and the action in an orbit: try the other side.
- The line's box over what the shot is about.
- Pops: something appearing or jumping mid-shot. Check the render, not stills.
