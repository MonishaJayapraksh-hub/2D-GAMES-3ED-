# GravTrack — 2D Gravity-Switching Track Game

A single-screen, responsive 2D gravity-switching racing game built with plain **HTML**, **CSS**, and **JavaScript Canvas 2D** — with zero external libraries, images, or audio files.

## Running the Game

Because GravTrack uses plain `<script defer>` scripts under a shared `window.GravTrack` namespace (no ES module CORS restrictions or build step), you can run it immediately:

1. **Direct launch:** Open [index.html](index.html) directly in a modern desktop or mobile web browser (`file://`).
2. **Local static server (optional):** Serve this folder with any static file server (such as VS Code Live Server, `npx serve .`, or `python -m http.server`) and open the local URL in your browser.

No installation, build step, or internet connection is required.

## Controls

### Keyboard
| Action | Keys |
| --- | --- |
| Accelerate / Brake (or Reverse) | `W` / `S` or `ArrowUp` / `ArrowDown` |
| Steer & Choose Split Route | `A` / `D` or `ArrowLeft` / `ArrowRight` |
| Switch Gravity (`UP ▲` ↔ `DOWN ▼`) | `Space` or `G` |
| Start / Confirm Overlay Action | `Enter` (or `Space` on Start screen) |
| Pause / Resume | `P` or `Escape` |
| Restart Current Track | `R` |
| Toggle Audio Mute / Unmute | `M` |
| Open / Close Controls Guide | `H` |

### Pointer & Touch
- **Steering & Pedals:** Use the bottom touch control bar (`◄`, `►`, `DRIVE`, `BRAKE`) with hold support.
- **Gravity Flip:** Tap/click `FLIP` or tap directly on the canvas track during gameplay.
- **UI & Overlays:** Tap HUD buttons (`HELP`, `SOUND`, `PAUSE`/`RESUME`, `RESTART`) or overlay track/difficulty selectors.
- Page scrolling and touch panning on gameplay inputs are prevented during play.

## Gameplay & Mechanics

- **Gravity Lane Switching:** Each circuit features connected **Upper (`▲`)** and **Lower (`▼`)** surfaces with marked lane-transfer gates. Flip gravity with `Space` / `G` / `FLIP` to dodge hazards and hold tight racing lines.
- **Cornering & Apex Grip:** Aligning your gravity toward the inside of sharp bends stabilizes centrifugal drift into **APEX GRIP**, earning steady cornering bonus points and leaving twin apex tire tracks.
- **Alternate Routes (`ROUTE A` vs `ROUTE B`):** Every track splits into two connected alternate routes before rejoining the main circuit:
  - **Route A (`EXPRESS +SCORE`):** Faster top speed and `1.25x` score multiplier with lower cornering grip (`0.92x`).
  - **Route B (`STEADY +GRIP`):** Higher cornering grip (`1.18x`) and steadier handling (`0.98x` speed, `1.0x` score).
- **Hazards & Boundaries:** Avoid track rails/off-track zones, **barriers (`✕`)** (impact stun + hull damage), and **slick patches (`≈`)** (temporary speed reduction and reduced lane grip). Leaving the track slows the vehicle and triggers an off-track HUD alert until you steer back inside the rails.
- **Win / Failure States:** Cross the finish gate on `mainEnd` to earn remaining time (`15 pts/s`) and hull integrity (`5 pts/%`) bonuses and unlock the next track. Running out of hull integrity (`0%`) or time ends the run with a retry prompt.

## Tracks & Difficulty Settings

### Playable Tracks
1. **Track 1 — `NEON CIRCUIT`** (`54s` par on Normal): Balanced twin-hairpin circuit with `RIDGE` / `VALLEY` split.
2. **Track 2 — `SKYWAY SWITCHBACK`** (`56s` par on Normal): Descending switchbacks into an elevated `SKYWAY` / `PASS` split.
3. **Track 3 — `APEX GAUNTLET`** (`58s` par on Normal): High-speed serpentine climb with lower `BRIDGE` / `TRENCH` split.

### Difficulty Presets
- **`EASY`**: `0.86x` speed, `1.25x` time limit, `0.65x` damage, base hazards, `0.85x` score.
- **`NORMAL`**: Standard speed, time, damage, tier 1 hazards, `1.0x` score.
- **`HARD`**: `1.18x` speed, `0.84x` time limit, `1.35x` damage, all hazard tiers, `1.35x` score.

## Audio & Accessibility

- **Procedural Web Audio:** Engine synth, gravity-switch chimes, barrier/boundary impacts, slick skids, route selection tones, and finish/fail cues are generated cleanly via the browser Web Audio API. Sound starts muted until you start a race or toggle `SOUND` / press `M`.
- **Accessibility & Responsive HUD:** High-contrast HUD badges paired with non-color status symbols (`▲`/`▼`, `!`/`!!`, `⚠`, `★`), keyboard focus visibility (`Tab` + `Enter`), `prefers-reduced-motion` CSS support, and desktop/mobile layout scaling on a `1200×720` logical canvas.

## Project Structure

- [index.html](index.html) — Single-screen page structure, HUD, stage container, and control bar
- [styles.css](styles.css) — Responsive layout, overlays, HUD styling, mobile/landscape breakpoints, and reduced-motion rules
- [src/track.js](src/track.js) — Track splines, 3 level layouts, difficulty presets, splits, connection gates, hazards, and scenery generation
- [src/vehicle.js](src/vehicle.js) — Vehicle kinematics, gravity switching, cornering/centrifugal physics, boundary recovery, hazards, and motion trails
- [src/renderer.js](src/renderer.js) — Procedural Canvas 2D scenery, multi-lane track rendering, hazards, particle/ripple effects, and vehicle sprite drawing
- [src/input.js](src/input.js) — Unified keyboard, mouse, and multi-touch controls with scroll prevention
- [src/audio.js](src/audio.js) — Procedural Web Audio synthesizer and mute controller
- [src/hud.js](src/hud.js) — Live telemetry HUD, toast feedback, and Start / Help / Pause / Finish / Failed overlays
- [src/main.js](src/main.js) — Game loop, responsive canvas scaling, level progression, sound sync, and campaign state orchestration
