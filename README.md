# Project Mizuki — Live2D AI Companion

A real-time Live2D AI companion powered by Claude, PixiJS, and MediaPipe FaceMesh. Mizuki is an animated character who responds to conversation, mirrors your facial expressions through the webcam, and transitions fluidly between emotional states using custom spring-based physics.

---

## Table of Contents

- [Overview](#overview)
- [Repository Structure](#repository-structure)
- [Quick Start](#quick-start)
- [Main Companion App](#main-companion-app)
- [Live2D Debug Panel](#live2d-debug-panel)
- [Tech Stack](#tech-stack)
- [Live2D Parameters Reference](#live2d-parameters-reference)
- [Emotion Presets](#emotion-presets)
- [Architecture](#architecture)
- [Environment Variables](#environment-variables)
- [Development Workflow](#development-workflow)
- [Roadmap](#roadmap)

---

## Overview

Project Mizuki brings together four systems into one interactive experience:

1. **AI Chat** — Claude (claude-sonnet-4-6) provides Mizuki's personality and responses. A secondary model (claude-haiku-4-5) silently extracts persistent facts from conversation to build long-term memory.
2. **Live2D Rendering** — The Mizuki Live2D model is rendered in a full-viewport canvas via PixiJS 7 + pixi-live2d-display.
3. **Face Tracking** — MediaPipe FaceMesh reads the webcam in real time and drives Mizuki's gaze, brow, and mouth parameters to mirror the user's expressions.
4. **Emotion System** — An EmotionRig drives 19 Live2D parameters through spring interpolation, producing smooth, physically plausible transitions between emotional states.

---

## Repository Structure

```
project-mizuki/
├── server.js                        # Express backend — chat API, memory API
├── package.json                     # Root package (Node/Express dependencies)
├── memory.json                      # Runtime persistent memory (auto-generated)
├── .env                             # API keys (not committed — see Environment Variables)
│
├── public/                          # Main companion frontend (vanilla JS)
│   ├── index.html                   # Entry point — loads Live2D, MediaPipe, all modules
│   ├── models/
│   │   └── Mizuki/                  # Live2D model files (*.model3.json, *.moc3, textures)
│   └── js/
│       └── modules/
│           ├── spring.js            # Spring physics — Spring class, SPRING_SNAPPY/SMOOTH presets
│           ├── emotionRig.js        # Spring-driven facial expression controller
│           ├── idle.js              # Idle animation layer (breath, sway, blink)
│           ├── spin.js              # Spin animation layer
│           ├── faceTracker.js       # MediaPipe FaceMesh wrapper + NullFaceTracker fallback
│           ├── companion.js         # Chat + streaming integration
│           ├── chat.js              # Chat message handling
│           ├── config.js            # Frontend configuration constants
│           ├── input.js             # User input handling
│           ├── live2d.js            # Live2D model loading utilities
│           ├── memory.js            # Frontend memory API client
│           ├── rigController.js     # High-level rig command interface
│           └── ui.js                # UI helpers
│
├── mizuki/                          # Live2D model source (Cubism Editor project)
│   ├── tuzi mian.model3.json
│   ├── tuzi mian.moc3
│   ├── tuzi mian.physics3.json
│   └── ...
│
├── live2d-debug-panel/              # React/TypeScript debug UI (separate Vite app)
│   ├── index.html
│   ├── package.json
│   ├── vite.config.ts
│   ├── tsconfig.app.json
│   └── src/
│       ├── main.tsx
│       ├── App.tsx
│       └── features/live2d-debug/
│           ├── components/          # PreviewPanel, SliderPanel, EmotionGrid, PresetBar, ExpressionTimeline
│           ├── store/               # Zustand store + parameterDefinitions.ts (48 parameters)
│           ├── presets/             # builtInPresets.ts (9 built-in emotion presets)
│           ├── types/               # TypeScript type definitions
│           ├── utils/               # Utility functions
│           └── adapters/            # Live2D model adapters
│
└── src/                             # Tailwind CSS source
    └── input.css
```

---

## Quick Start

### Prerequisites

- Node.js 18+
- An Anthropic API key

### 1. Install root dependencies

```bash
npm install
```

### 2. Configure environment

```bash
cp .env.example .env
# Edit .env and add your ANTHROPIC_API_KEY
```

### 3. Start the backend server

```bash
node server.js
# or, for development with auto-reload:
npx nodemon server.js
```

The server starts at `http://localhost:3000`. The main companion app is served at the root (`/`).

### 4. Open the companion app

Navigate to `http://localhost:3000` in a browser that supports WebGL and MediaPipe. Grant camera permission when prompted — Mizuki will fall back to a null face tracker if the camera is unavailable.

### 5. Run the Live2D Debug Panel (optional)

The debug panel is a separate Vite app:

```bash
cd live2d-debug-panel
npm install
npm run dev
# Opens at http://localhost:5173/debug/expressions
```

To build for production:

```bash
npm run build
```

---

## Main Companion App

### How it works

The companion app (`public/index.html`) bootstraps all systems in sequence:

1. **Live2D model** is loaded from `/models/Mizuki/mizuki.model3.json` via `PIXI.live2d.Live2DModel`.
2. **EmotionRig** wraps the model and manages all 19 facial/body parameters via springs.
3. **IdleLayer** adds ambient animation (breathing, gentle body sway, periodic blinking) on top of the emotion state.
4. **FaceTracker** opens the webcam and streams MediaPipe FaceMesh landmarks 30+ fps. Gaze, brow raise, and mouth aperture are extracted and applied to the rig at up to 70% influence over the current emotion baseline. If the camera is unavailable, `NullFaceTracker` provides neutral data so the app still runs.
5. **Render loop** runs via PixiJS `app.ticker` — `emotionRig.update(dt)` is called each frame with the delta-time in seconds.

### Browser console debug API

A `window.debug` object is exposed for development:

| Command | Effect |
|---|---|
| `debug.setEmotion('joy')` | Spring-interpolate to a named emotion |
| `debug.snapEmotion('angry')` | Hard-cut to an emotion (no interpolation) |
| `debug.testAllEmotions()` | Cycle through all 9 emotions, 1.5 s each |
| `debug.calibrate()` | Re-calibrate face tracker neutral pose |
| `debug.toggleCamera()` | Toggle webcam on/off at runtime |
| `debug.spin('right')` | Trigger a spin animation |
| `debug.chat('Hello!')` | Send a test message through the AI pipeline |

### Chat API

The backend exposes three endpoints:

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/chat` | Send `{ message, history[] }`, receive `{ reply, model }` |
| `GET` | `/memory` | Retrieve Mizuki's persistent memory facts |
| `DELETE` | `/memory` | Clear all memory facts |

---

## Live2D Debug Panel

The debug panel is a standalone React application located in [`live2d-debug-panel/`](live2d-debug-panel/) that lets you inspect and manipulate every Live2D parameter in real time. It is completely independent of the Express backend.

### Accessing the panel

```
http://localhost:5173/debug/expressions
```

### Components

| Component | File | Description |
|---|---|---|
| `PreviewPanel` | `components/PreviewPanel.tsx` | Live2D canvas with real-time parameter preview |
| `SliderPanel` | `components/SliderPanel.tsx` | Sliders for all 48 parameters, grouped by tab |
| `EmotionGrid` | `components/EmotionGrid.tsx` | One-click buttons for all 9 built-in emotion presets |
| `PresetBar` | `components/PresetBar.tsx` | Save, load, and manage custom presets |
| `ExpressionTimeline` | `components/ExpressionTimeline.tsx` | Timeline scrubber for sequencing expression keyframes |

### Tabs

The SliderPanel organises all parameters into three tabs:

- **Face** — Eyes, Eyebrows, Mouth, Face General (24 parameters)
- **Body** — Upper Body, Arms/Hands, Hair/Physics (16 parameters)
- **Motion** — Idle Motion, Transition, Micro-Expressions (12 parameters)

### State management

The panel uses Zustand for global state. Parameter values, active presets, and timeline state all live in a single store. The `parameterDefinitions.ts` file is the single source of truth for all 48 parameters — range, default, step, group, tab, color, and linked parameter (for symmetric controls).

---

## Tech Stack

### Backend
| Technology | Version | Role |
|---|---|---|
| Node.js | 18+ | Runtime |
| Express | ^4.18 | HTTP server, static file serving |
| Anthropic SDK | ^0.36 | Claude API client |
| dotenv | ^16 | Environment variable loading |
| cors | ^2.8 | Cross-origin resource sharing |

### Frontend — Main Companion App
| Technology | Version | Role |
|---|---|---|
| PixiJS | 7 (CDN) | 2D WebGL renderer |
| pixi-live2d-display | 0.4.0 (CDN) | Live2D Cubism 4 integration for PixiJS |
| Live2D Cubism Core SDK | latest (CDN) | Low-level Live2D runtime |
| MediaPipe FaceMesh | latest (CDN) | Real-time 468-landmark face tracking |
| MediaPipe Camera Utils | latest (CDN) | Webcam stream management |
| Vanilla JavaScript | ES2020+ | Application logic |

### Frontend — Live2D Debug Panel
| Technology | Version | Role |
|---|---|---|
| React | 18 | UI framework |
| TypeScript | 5+ | Type safety |
| Vite | 5+ | Build tool and dev server |
| Zustand | latest | Global state management |
| Tailwind CSS | ^4 | Utility-first styling |
| DaisyUI | ^5 | Tailwind component library |

---

## Live2D Parameters Reference

All 48 parameters defined in [`live2d-debug-panel/src/features/live2d-debug/store/parameterDefinitions.ts`](live2d-debug-panel/src/features/live2d-debug/store/parameterDefinitions.ts).

### Face Tab — Eyes (7 parameters)

| Parameter ID | Label | Range | Default | Description |
|---|---|---|---|---|
| `ParamEyeLOpen` | Eye Open L | 0 – 1 | 1 | Left eye openness |
| `ParamEyeROpen` | Eye Open R | 0 – 1 | 1 | Right eye openness |
| `ParamEyeLSmile` | Eye Smile L | 0 – 1 | 0 | Left eye smile squint |
| `ParamEyeRSmile` | Eye Smile R | 0 – 1 | 0 | Right eye smile squint |
| `ParamEyeBallX` | Eye Ball X | -1 – 1 | 0 | Gaze horizontal |
| `ParamEyeBallY` | Eye Ball Y | -1 – 1 | 0 | Gaze vertical |
| `ParamPupilScale` | Pupil Scale | 0.5 – 1.5 | 1 | Pupil dilation |

### Face Tab — Eyebrows (6 parameters)

| Parameter ID | Label | Range | Default | Description |
|---|---|---|---|---|
| `ParamBrowLY` | Brow L Y | -1 – 1 | 0 | Left brow height |
| `ParamBrowRY` | Brow R Y | -1 – 1 | 0 | Right brow height |
| `ParamBrowLAngle` | Brow L Angle | -1 – 1 | 0 | Left brow tilt |
| `ParamBrowRAngle` | Brow R Angle | -1 – 1 | 0 | Right brow tilt |
| `ParamBrowLForm` | Brow L Form | -1 – 1 | 0 | Left brow curvature |
| `ParamBrowRForm` | Brow R Form | -1 – 1 | 0 | Right brow curvature |

### Face Tab — Mouth (5 parameters)

| Parameter ID | Label | Range | Default | Description |
|---|---|---|---|---|
| `ParamMouthOpenY` | Mouth Open Y | 0 – 1 | 0 | Mouth open amount |
| `ParamMouthForm` | Mouth Form | -1 – 1 | 0 | Smile (+1) to frown (-1) |
| `ParamMouthWidth` | Mouth Width | 0.5 – 1.5 | 1 | Mouth horizontal stretch |
| `ParamLipSync` | Lip Sync | 0 – 1 | 0 | Lip sync / speaking shape |
| `ParamMouthPuff` | Mouth Puff | 0 – 1 | 0 | Cheek puff |

### Face Tab — Face General (5 parameters)

| Parameter ID | Label | Range | Default | Description |
|---|---|---|---|---|
| `ParamAngleX` | Face Angle X | -30 – 30 | 0 | Head yaw |
| `ParamAngleY` | Face Angle Y | -30 – 30 | 0 | Head pitch |
| `ParamAngleZ` | Face Angle Z | -30 – 30 | 0 | Head roll |
| `ParamCheek` | Cheek Blush | 0 – 1 | 0 | Blush intensity |
| `ParamFaceTense` | Face Tense | 0 – 1 | 0 | Overall facial tension |

### Body Tab — Upper Body (6 parameters)

| Parameter ID | Label | Range | Default | Description |
|---|---|---|---|---|
| `ParamBodyAngleX` | Body Angle X | -10 – 10 | 0 | Torso lean left/right |
| `ParamBodyAngleY` | Body Angle Y | -10 – 10 | 0 | Torso lean forward/back |
| `ParamBodyAngleZ` | Body Angle Z | -10 – 10 | 0 | Torso rotation |
| `ParamShoulderL` | Shoulder L | -1 – 1 | 0 | Left shoulder raise/drop |
| `ParamShoulderR` | Shoulder R | -1 – 1 | 0 | Right shoulder raise/drop |
| `ParamBreath` | Breath | 0 – 1 | 0 | Breathing amplitude |

### Body Tab — Arms / Hands (4 parameters)

| Parameter ID | Label | Range | Default | Description |
|---|---|---|---|---|
| `ParamArmL` | Arm L | -1 – 1 | 0 | Left arm position |
| `ParamArmR` | Arm R | -1 – 1 | 0 | Right arm position |
| `ParamHandL` | Hand L | 0 – 1 | 0 | Left hand open/close |
| `ParamHandR` | Hand R | 0 – 1 | 0 | Right hand open/close |

### Body Tab — Hair / Physics (4 parameters)

| Parameter ID | Label | Range | Default | Description |
|---|---|---|---|---|
| `ParamHairFront` | Hair Front | -1 – 1 | 0 | Front hair sway |
| `ParamHairSide` | Hair Side | -1 – 1 | 0 | Side hair sway |
| `ParamHairBack` | Hair Back | -1 – 1 | 0 | Back hair sway |
| `ParamHairFluffy` | Hair Fluffy | 0 – 1 | 0 | Hair volume |

### Motion Tab — Idle Motion (4 parameters)

| Parameter ID | Label | Range | Default | Description |
|---|---|---|---|---|
| `IdleAmplitude` | Idle Amplitude | 0 – 1 | 0.3 | How much idle sway moves |
| `IdleSpeed` | Idle Speed | 0.1 – 3 | 1 | Speed of idle cycle |
| `BlinkInterval` | Blink Interval | 1 – 10 | 4 | Seconds between blinks |
| `BlinkSpeed` | Blink Speed | 0.05 – 0.5 | 0.15 | Duration of one blink |

### Motion Tab — Transition (3 parameters)

| Parameter ID | Label | Range | Default | Description |
|---|---|---|---|---|
| `TransitionDuration` | Transition Time | 0.1 – 2 | 0.5 | Blend time in seconds |
| `Overshoot` | Overshoot | 0 – 0.5 | 0 | Bounce on transitions |
| `Damping` | Damping | 0 – 1 | 0.5 | Spring damping coefficient |

### Motion Tab — Micro-Expressions (4 parameters)

| Parameter ID | Label | Range | Default | Description |
|---|---|---|---|---|
| `MicroJitter` | Jitter Amount | 0 – 0.1 | 0.02 | Random micro-movement amount |
| `MicroJitterSpeed` | Jitter Speed | 0.1 – 5 | 1 | Micro-jitter cycle speed |
| `GazeWander` | Gaze Wander | 0 – 1 | 0.1 | Random subtle eye movement |
| `GazeWanderSpeed` | Gaze Wander Spd | 0.1 – 3 | 0.5 | Gaze wandering speed |

> **Note on linked parameters:** Many bilateral parameters (e.g., `ParamEyeLOpen` / `ParamEyeROpen`) are linked in the debug panel — moving one slider moves both unless you disable linking. The `linkedWith` field in `parameterDefinitions.ts` controls this behaviour.

---

## Emotion Presets

Nine built-in presets are defined in [`live2d-debug-panel/src/features/live2d-debug/presets/builtInPresets.ts`](live2d-debug-panel/src/features/live2d-debug/presets/builtInPresets.ts) and mirrored in the EmotionRig for runtime use.

| Preset | Key Features |
|---|---|
| **Neutral** | All parameters at default — clean resting face |
| **Happy** | Eye smile, raised brows, mouth smile +0.8, slight cheek blush, slight body lean |
| **Sad** | Half-closed eyes, frowning mouth, downward brow angle, head pitched down |
| **Angry** | Heavy brow slam (-0.9 angle), lowered brows, tight mouth, high face tension, body lean back |
| **Surprised** | Fully open eyes, raised brows, open mouth, dilated pupils, head pitched up |
| **Wink Left** | Left eye closed, right eye fully open, slight smile, left brow down |
| **Thinking** | Eyes gazing upper-left, asymmetric brows, slight head tilt, light smile |
| **Talking Idle** | Mouth open for speech, active lip sync, body lean, active breath |
| **Sleepy** | Nearly closed eyes (0.2), drooping brows, head rolled and pitched down, slow breath |

The main companion app's EmotionRig uses a parallel set of 9 emotion tags (`joy`, `shy`, `sad`, `angry`, `surprised`, `thinking`, `excited`, `sleepy`, `neutral`) that map to the same conceptual states.

---

## Architecture

```
┌──────────────────────────────────────────────────────────────────┐
│                         Browser (Main App)                       │
│                                                                  │
│  ┌──────────────┐   ┌───────────────┐   ┌────────────────────┐  │
│  │  FaceTracker │   │   EmotionRig  │   │    IdleLayer /     │  │
│  │  (MediaPipe) │──>│  (Spring sys) │──>│    SpinLayer       │  │
│  └──────────────┘   └───────┬───────┘   └────────────────────┘  │
│                             │ writes parameters each frame       │
│                      ┌──────▼──────┐                            │
│                      │ Live2D Model│  (PixiJS + pixi-live2d)    │
│                      └─────────────┘                            │
│                                                                  │
│  ┌──────────────────────────────────────┐                        │
│  │  companion.js  (Chat UI + streaming) │                        │
│  └──────────────────┬───────────────────┘                        │
└─────────────────────┼────────────────────────────────────────────┘
                      │ POST /chat
┌─────────────────────▼────────────────────────────────────────────┐
│                       Express Backend (server.js)                 │
│                                                                  │
│  ┌────────────────────────────┐  ┌──────────────────────────┐   │
│  │  claude-sonnet-4-6         │  │  claude-haiku-4-5        │   │
│  │  (Mizuki persona / chat)   │  │  (memory extraction)     │   │
│  └────────────────────────────┘  └──────────────┬───────────┘   │
│                                                  │               │
│                                         ┌────────▼──────────┐   │
│                                         │   memory.json     │   │
│                                         └───────────────────┘   │
└──────────────────────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────────────────────┐
│              Live2D Debug Panel (separate Vite app)              │
│  React 18 + TypeScript + Zustand + Tailwind                      │
│  PreviewPanel | SliderPanel | EmotionGrid | PresetBar | Timeline │
│  Standalone — no backend dependency                              │
└──────────────────────────────────────────────────────────────────┘
```

### Layering model

The EmotionRig applies parameters in layers:

1. **Emotion baseline** — spring targets set by `setEmotion(tag)`, interpolated each frame
2. **Face tracking** — MediaPipe values blended in at up to 70% influence
3. **Idle / ambient** — `IdleLayer` adds breath, body sway, and blink on top

All values go through individual `Spring` instances so every parameter has its own velocity and damping. Two spring presets are used: `SPRING_SNAPPY` for facial parameters and `SPRING_SMOOTH` for body angles.

### Memory system

After every chat exchange, a background (non-blocking) call to claude-haiku-4-5 scans the conversation for new personal facts about the user (name, preferences, goals, relationships, etc.). New facts are appended to `memory.json`. On the next request the facts are injected into Mizuki's system prompt, giving her long-term memory without increasing the conversation history length.

---

## Environment Variables

Create a `.env` file in the project root:

```env
# Required
ANTHROPIC_API_KEY=sk-ant-...

# Optional
PORT=3000
```

Never commit `.env` to version control.

---

## Development Workflow

### Running both apps concurrently

Open two terminals:

```bash
# Terminal 1 — backend + main companion
node server.js

# Terminal 2 — debug panel
cd live2d-debug-panel && npm run dev
```

### CSS (Tailwind)

The root Tailwind config generates `public/css/style.css`:

```bash
npm run css:build    # one-time build
npm run css:watch    # watch mode
```

### Commit conventions

| Prefix | Use for |
|---|---|
| `feat:` | New features |
| `fix:` | Bug fixes |
| `refactor:` | Code restructuring without behaviour change |
| `chore:` | Dependency updates, config changes |
| `docs:` | Documentation only |
| `model:` | Live2D model changes |

---

## Roadmap

- [ ] **Phase 2 — AI-driven emotion selection:** Route Mizuki's Claude responses through a classifier that selects the matching emotion tag and drives `EmotionRig.setEmotion()` automatically
- [ ] **Phase 3 — Streaming text display:** Render Mizuki's reply text word-by-word in sync with lip-sync animation
- [ ] **Phase 4 — Voice I/O:** Web Speech API for speech-to-text input and TTS output with live lip-sync
- [ ] **Phase 5 — Hardware device:** Dedicated display + SBC deployment as a physical AI companion device
- [ ] **Debug panel integration:** Connect the debug panel directly to the main app's live parameter stream via WebSocket
- [ ] **Custom preset sharing:** Export/import preset JSON files from the debug panel
