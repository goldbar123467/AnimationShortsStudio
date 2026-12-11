# Rendering on a graphics card

`npm run record` and `npm run short -- render` draw every frame in headless Chromium. On a machine with a graphics card, Chromium draws on the card; with none, it draws in software (SwiftShader) on the CPU. The frames come out the same either way; the card only makes them faster.

Two parts of a render can use an NVIDIA card:

- **Drawing.** WebGL in Chromium on the card: Direct3D 11 on Windows, Vulkan on Linux, Metal on a Mac.
- **Encoding.** ffmpeg's `h264_nvenc` makes the MP4 on the card's video encoder instead of x264 on the CPU. A short encodes in a few seconds either way; this matters more for long films at 1080p.

The voice (Kokoro) and the mix stay on the CPU. They take seconds.

Any GeForce card from the last ten years can do both. An RTX 2070 and an RTX 5070 each draw these films many times faster than a CPU and encode H.264 with NVENC. An RTX 50 card needs a 2025 driver (R570 or newer).

## Setting up a Windows PC

In PowerShell:

```powershell
winget install OpenJS.NodeJS.LTS
```

```powershell
winget install Git.Git
```

```powershell
winget install Gyan.FFmpeg
```

```powershell
winget install Python.Python.3.12
```

Python is only for story shorts' voices and mix. Close PowerShell and open a new one, so it finds the new programs. Then:

```powershell
git clone https://github.com/goldbar123467/AnimationShortsStudio
```

```powershell
cd AnimationShortsStudio
```

```powershell
npm install
```

```powershell
npx playwright install chromium
```

```powershell
npm run doctor
```

Gyan's ffmpeg builds include NVENC. Keep the NVIDIA driver current (GeForce Experience, the NVIDIA app, or nvidia.com).

Run the studio from Windows itself, not from WSL: Chromium under WSL does not reach the card.

## Setting up Linux

NVIDIA's own driver (not nouveau), with Vulkan working: `vulkaninfo --summary` should list the card. Then `npm install`, `npx playwright install --with-deps chromium`, an ffmpeg built with NVENC (most distributions' ffmpeg is), and `npm run doctor`.

## What the doctor says

`npm run doctor` checks each part and times a film's frames on the card and in software. Here it is on a 4-thread cloud machine with no graphics card:

```
linux x64 · Intel(R) Xeon(R) Processor @ 2.30GHz · 4 threads · 16 GB
ok  node          22.23.5
ok  ffmpeg        ffmpeg version 6.1.1-3ubuntu5
ok  ffprobe       ffprobe version 6.1.1-3ubuntu5
--  nvidia        no nvidia-smi (no NVIDIA driver here, or it is not on the PATH)
--  nvenc         Cannot load libcuda.so.1: renders encode with x264 on the CPU
ok  chromium      Playwright 1.63.0 · /opt/pw-browsers/chromium-1243/chrome-linux64/chrome
--  Vulkan        ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)
--  OpenGL (EGL)  ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)
--  renders       in software (SwiftShader): every frame drawn by the CPU
ok  voice         Kokoro in /root/.cache/shorts-kokoro

timing homework-machine at scale 1: 30 frames from its middle, one worker
ok  software      159 ms a frame · 6.3 frames a second · a 30 s film's frames in about 143 s
    npm run record splits a render between 4 workers here (--workers N to try others)

nothing to fix
```

On a Windows PC with an RTX card, `nvidia` lists each card with its driver, `nvenc` says `h264_nvenc encodes`, the `Direct3D 11` line names the card (`ANGLE (NVIDIA, NVIDIA GeForce RTX ...)`), `renders` says `on the card`, and a second timing line, `card`, says how much faster it draws than software.

A line starting `NO` is something to fix, and the end of the report says how. The line that matters most is `renders`: if it says software while `nvidia` lists a card, update the driver and run the doctor again. `--quick` skips the timing; `--film <id>` and `--scale 1.5` time another film or 1080p.

## Workers

A render is split between workers. Each is its own Chromium, skips ahead to its stretch of frames and renders it, and the stretches are joined in order. Every random number in a render (sparks, snow, idle poses) comes from a seed and the frame's number, so a frame is the same whichever worker draws it: a render with four workers is byte for byte the render with one. `--seed 2` gives other sparks; the default is 1.

By default a render uses one worker a CPU thread in software and one per two threads on a card, at most 6 and 1.5 GB of memory each. `--workers N` sets it. Each render prints its frames a second every 5 seconds, so try a few counts on a long film and keep the fastest.

Measured in software on a 4-thread machine with no card (720×1280, 30 fps):

| Workers | Frames a second | 20 s short |
|---|---|---|
| 1 | 7.6 | 83 s |
| 2 | 13.0 | 48 s |
| 3 | 17.2 | 36 s |
| 4 | 22.3 | 28 s |

The 1280×720 film `the-glade` ran at 7.1 frames a second with one worker and 16.8 with three.

## Flags

| Flag | Environment | |
|---|---|---|
| `--gpu auto` | `STUDIO_GPU` | the card if one answers, else software. `on`: the card or fail, saying what each try got. `off`: software only |
| `--workers N` | `STUDIO_WORKERS` | how many Chromiums share the frames |
| `--encoder auto` | `STUDIO_ENCODER` | NVENC if a test encode works, else x264. `nvenc`: NVENC or fail. `x264`: the CPU |
| `--scale 1.5` | | 1080p (a short 1080×1920). On a card this costs little |

`npm run short -- render` and `all` pass these on: `npm run short -- all my-short --scale 1.5 --workers 4`.

## Two cards

With two machines, each renders its own films from its own copy of the repository.

With both cards in one PC, Chromium draws on the card Windows gives it, usually the one the main monitor is plugged into. To choose, open Settings, System, Display, Graphics, add the `chrome.exe` that the doctor's `chromium` line names, and pick the card under its options. ffmpeg encodes on the first card that has NVENC.
