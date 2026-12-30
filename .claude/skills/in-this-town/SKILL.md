---
name: in-this-town
description: Make, change or fix a video in Animation Shorts Studio. Every video here is an "In this town" short, 30-45 s and vertical, in which one kid breaks a strange rule everyone else follows and the twist makes that save them. Use it for any request about a video, its script, voice, captions, look or sound, and whenever the owner gives a rule or a theme.
---

# In this town

The owner gives a rule or a theme. You give back a finished video, a post caption and a pinned comment. Only ask if there is no rule and no theme to make one from.

## 1. The prompt

This is the owner's. It is the brief for every video.

> You are a viral short-form video creator. Make a complete 30–45 second "In this town" video, vertical 9:16, ready to post on TikTok/Reels/Shorts. Your only goal is to keep viewers watching to the last second.
>
> Story structure:
> 1. HOOK (first 2 seconds): "In this town, everyone ____." Make the rule strange enough that people stop scrolling.
> 2. "Except me." Say it like it's a curse.
> 3. ESCALATION: 3 examples, each worse than the last. Start funny, then make it embarrassing, then make it actually scary.
> 4. THE TURN: "Then one night…" Something goes wrong, and only the narrator notices.
> 5. STAKES: someone the narrator loves is in real danger. Short, breathless sentences.
> 6. TWIST: the narrator's "curse" is the only reason everyone survives. It must follow the town's rule logically.
> 7. LAST LINE: a chill-inducing punchline, or a line that loops back to the first one so it rewatches seamlessly.
>
> Script rules: under 120 words, first person, sentences of 3–8 words, a new beat every 2 seconds, and a hint at the twist early. Intense, but no gore.
>
> Build the video:
> - Voiceover: a dramatic, intrigued storyteller voice. Whisper the scary lines, and punch the twist.
> - Visuals: blocky 3D cartoon characters in a small night-time town, with warm streetlights and moody lighting. Every sentence gets its own shot, with a camera cut or move every 1–2 seconds: slow push-ins on tension, shakes on impacts, a close-up on every reaction. Characters always face the camera or each other, never away.
> - Sound: a dark, building music bed that drops out right before the twist. Sound effects on every action (whooshes, thuds, heartbeats, a big hit on the reveal).
> - Captions: bold, centered, one word at a time, synced to the voice, with the key words bigger.
> - Flash or shake the screen on the biggest moment.
> - End on the loop line with no end card.
>
> Deliver the finished video file, plus a caption with hashtags and a pinned comment that starts a debate.
>
> My town's rule is: [THE OWNER'S IDEA]

## 2. The story comes first

The script decides whether the video works, so settle it before building. What has made the difference:

- The rule is something you can see in one shot, and the twist is that rule taken at its word. A viewer who rewatches should find it was there all along.
- The hint is said plainly in the first few lines, and comes back word for word at the twist.
- Every line has a picture, and most have a joke in the picture that the words don't mention.
- Nobody is likened to an animal or laughed at for their race, skin, hair, body or name. Brands by name and color, no logos.

## 3. What the prompt means here

`npm run short -- new <id>` writes `films/private/<id>.ts` with the voices set up. Every call is in [docs/story-shorts.md](../../../docs/story-shorts.md). These are starting points, not settings to keep:

| The prompt says | What does it |
|---|---|
| Storyteller voice | The trend's voice is a deep man's, sped up and pitched up: `am_adam`, `pitch: 5`, `speed: 1.28` |
| Punch the twist | A second speaker, the same voice slower (`speed: 1.08`), with a `gap` before it |
| Whisper | A third, the same voice with `whisper: true` |
| Key words bigger | `big: ['tacos']` on the line; captions are always one word at a time, at 72% of the frame's height |
| Night-time town | `cityNight`, its street at `CITY` |
| Dark, building music | `quirky`, then `suspense` from "Then one night", `none` just before the twist |
| Biggest moment | `d.impact(t, { shake: 1.2, sound: 'slam' })`, and one with `boom` on the reveal |
| The loop | The last shot's last camera key is the first shot's first, with everyone back in place |
| No end card | No `d.card`, `d.title` or fade |

A close-up that holds a face clear of the captions: `d.on(id, t, { dist: 2, sy: 0.28, fov: 44, crop: true })`.

## 4. Done means

- You have seen every shot, at more than one moment, and each shows what its line says: the face readable, nothing in front of it, no words cut off, nothing left over from the shot before.
- `clips --step 0.1` finds nobody inside anybody.
- You have read the rendered film's sheet and its loudness: the only silence is the one before the twist, and nothing is over -1 dB.
- The owner has the MP4, a post caption with hashtags, a pinned comment people will argue about, and a line or two on what you chose and what you couldn't check.
