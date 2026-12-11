# Animation Shorts Studio

Films with blocky 3D characters, written as TypeScript files in `films/` and rendered to MP4 in headless Chromium. Two kinds:

- **Films** (`defineFilm`, `src/engine/`): any shape (16:9, 9:16, 1:1, 2.39:1), people from the cast, sets, camera keys, typed lines, the synth's sound. Format: [docs/film-format.md](docs/film-format.md). Examples: `the-glade.ts`, `frost-duel.ts`, `hatchling.ts`.
- **Story shorts** (`defineShort`, `src/shorts/`): vertical story videos with Kokoro voices, word-by-word captions, stamped words, sound gags and music, written on a `Director`. Format: [docs/story-shorts.md](docs/story-shorts.md). Example: `homework-machine.ts`.

Use the skills in `.claude/skills/` (`story-short`, `film`) for the step-by-step work.

## Check everything by looking at it

Every change that shows on screen is checked with images before it is called done. Read each image; don't assume.

1. `npm run typecheck` and `npm test`: every film checked without a browser (tracks in order, cast and lines resolve, every gesture exists), every model and set built.
2. Stills before a render: `npm run review -- stills <id> --at <the middle of every shot> --cols 7` (`npm run review -- shots <id>` lists the shots). Read the sheet. Look for a face hidden behind a prop or a person, a camera inside a wall or a body, words cut off by the frame's edge, a stamp or title over the next shot, someone missing who should be there.
3. Fix, and take the stills again until they are right. Stills take seconds; a render takes minutes.
4. Render in the background: `npm run short -- all <id>` (a short) or `npm run record -- --film <id>` (a film).
5. Read the finished film: `npm run short -- sheet <id>` (a frame a second on one image, and the loudness), or `npm run review -- film out/<id>.mp4 --at …`.
6. Sound: `npm run review -- sound out/…mp4`. No silent second the film doesn't mean, nothing over -1 dB.
7. Tell the owner what changed, with the paths of the sheet and the MP4.

`npm run smoke` drives the Studio on every film and fails on any page error: run it after changing `src/studio/`. `npm run shots` retakes the README's screenshots.

## Rules

- Never edit `src/` or `films/` while a render, review or smoke run is going: a page opened mid-edit (a worker, a still) gets half a change, and `--url` to a running `npm run dev` reloads the page under the render.
- Renders take a minute or more (in software about 45 s of film a minute on 4 threads with 4 workers; on a graphics card `npm run doctor` times this machine), then a film's sound plays through in real time: run them in the background.
- A render's frames depend only on the film, the seed and the frame's number (`seedRandom`, `src/util/rng.ts`): never let a film's look depend on wall-clock time or on what was drawn before. A render split between workers must be byte for byte the render with one.
- Shorts and films about real people (classmates, teachers, family) go in `films/private/`, which git ignores. Never commit a real person's name or likeness to `films/`, `src/` or the docs: this repository is public.
- Numbers in a film come from its voices and lines: time cuts and stamps with `line.word(...)` and `lineTime(...)`, not by hand, so a changed line keeps its cuts.
- The repository's text is plain: no emoji, no marketing words. Comments say why, not what.
- Commits: `Area: what changed`, then a short body saying why. Commits are authored by the repository's owner: no co-author lines, no session links, no tool attribution.

## Commands

| Command | |
|---|---|
| `npm run dev` | The Studio at http://localhost:5173 |
| `npm run new -- <id> [--short]` | A new film from a template |
| `npm run short -- setup` | Once: the Kokoro voice model and its Python |
| `npm run short -- new <id>` | A new story short from a template |
| `npm run short -- voice\|render\|mix\|all\|sheet <id>` | Make a short: voices, frames, sound, the MP4, the check sheet |
| `npm run record -- --film <id>` | A film's MP4 with its sound (`--gpu`, `--workers`, `--encoder`, `--scale`: [docs/rendering.md](docs/rendering.md)) |
| `npm run doctor` | What this machine renders with (the graphics card, NVENC, ffmpeg, Chromium, the voice), what is missing, and frames timed on the card and in software |
| `npm run review -- check\|shots\|cuts\|stills\|bench\|film\|sound\|srt\|poster\|gif` | Look at a film without rendering it, or at a render |
| `npm test`, `npm run typecheck`, `npm run smoke` | Checks |

## Layout

| Path | |
|---|---|
| `films/` | Films and shorts; `films/voiced/` the shorts' word times; `films/private/` ignored by git |
| `src/engine/` | The script format, the player (`Film.ts`), the overlay, framing helpers |
| `src/cast/` | People, gear, creatures, bosses, dragons, the jointed rig (Tanek) |
| `src/shorts/` | The shorts: `director.ts`, `rig.ts` (their people), `captions.ts`, `props.ts`, `sets/`, `short.ts` |
| `src/sets/`, `src/props/` | The films' sets and props |
| `src/studio/` | The Studio, the film list, the galleries |
| `scripts/` | `record`, `review`, `short`, `new-film`, `shots`, `smoke`; `scripts/shorts/` the voice and the mix (Python) |
