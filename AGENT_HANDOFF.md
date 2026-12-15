# AI Agent Handoff — Himalayan Valley 3D World

This document gives another AI coding agent the exact stack, setup steps, architecture, asset inventory, and technical caveats needed to run, view, and continue developing this project cleanly.

---

## 1. Project Overview
An interactive, browser-explorable 3D Himalayan Valley (inspired by Nepal: Terai lowlands with stilted Tharu huts, watchtowers, banyan tree, and wading greater one-horned rhinos → terraced hills → Boudhanath Stupa with Buddha Wisdom Eyes & animated Tibetan prayer flags → Durbar Newari brick town & multi-tiered pagodas → cascading river gorge with waterfalls, dhara stone spout, suspension & stone arch bridges → Golden Temple courtyard → snow-capped Machapuchare peak).

---

## 2. Prerequisites & Installation
- **Runtime:** Node.js `>= 18` (tested on Node `v24.11.0`, npm `11.6.1`)
- **Dependencies** (`package.json`):
  - `@babylonjs/core` — Core 3D engine, PBR, `CascadedShadowGenerator`, `SSAO2RenderingPipeline`, `DefaultRenderingPipeline`, `GlowLayer`, `HDRCubeTexture`, `ParticleSystem`, thin instances
  - `@babylonjs/materials` — `WaterMaterial` (planar reflections/refractions) & `SkyMaterial` (Preetham atmospheric scattering)
  - `@babylonjs/loaders` — glTF 2.0 / `.glb` & Draco loader
  - `vite` (devDependency) — Dev server & production bundler
- **Optional (for custom hero `.glb` generation):** Blender 4.x / 5.x (`blender/generate_himalayan_assets.py`)

### Commands to Install, Run & View
```bash
npm install
npm run dev -- --host 127.0.0.1 --port 5173
```
Open **`http://127.0.0.1:5173/`** in a modern WebGL2-capable browser (Chrome, Safari, Edge, Firefox).

For a production build & preview:
```bash
npm run build
npm run preview
```

---

## 3. Repository Architecture

```text
├── index.html                           # App shell, HUD, loading overlay, .glb drop zone
├── src/
│   ├── main.js                          # UI wiring, keyboard shortcuts, POI cards, drag-and-drop .glb
│   ├── style.css                        # Glassmorphic HUD styling
│   ├── shared/
│   │   ├── geography.js                 # Analytical terrain heightfield, river curves, camera views, POIs
│   │   └── canvasTextures.js            # Bespoke cultural procedural canvases (Buddha Eyes, dome, windows, foliage)
│   └── babylon/
│       ├── BabylonWorld.js              # Engine boot (WebGL2 default / ?renderer=webgpu), camera, Walk Mode, loop
│       ├── babylonEnvironment.js        # HDRI IBL, Preetham Sky, 4-cascade CSM, SSAO2, terrain, WaterMaterial, particles
│       ├── babylonTextures.js           # Loads Poly Haven CC0 1K PBR textures + bespoke canvases into PBRMaterials
│       ├── babylonBuilders.js           # Temples, Boudhanath Stupa, Newari houses, bridges, flora, lofted rhinos
│       ├── babylonAudio.js              # Procedural spatial Web Audio (waterfalls, wind, temple bells)
│       └── assetRegistry.js             # Manifest-driven .glb landmark overrides & live drag-and-drop loader
├── public/
│   ├── assets/
│   │   ├── env/golden_sky.hdr           # Poly Haven CC0 1K outdoor golden-hour pure sky HDRI
│   │   ├── textures/                    # Poly Haven CC0 1K PBR sets (brick, roof, plaza, stone, plaster, terrain) + waterbump.png
│   │   └── models/                      # Poly Haven CC0 glTF models (boulder_01, shrub_01) + scanned pine bark textures
│   └── models/manifest.json             # Toggle enabled: true to override procedural landmarks with Blender .glb files
└── blender/
    ├── generate_himalayan_assets.py     # Headless Blender Python (bpy) Draco .glb exporter
    └── README.md                        # Blender -> Babylon.js export guidelines
```

---

## 4. Controls & Interactive Features
- **Viewpoints:** Keys `1`–`7` or bottom dock (*Full Panorama*, *Durbar Plaza*, *Boudhanath Stupa*, *Gorge & Bridge*, *Golden Temple*, *Terai & Rhinos*, *Machapuchare*).
- **First-Person Walk Mode:** Press `F` or click **Walk** (`W`/`A`/`S`/`D` or arrows, `Shift` sprint, drag mouse to look, `Esc` to exit).
- **Atmospheres:** Top-right selector (**Golden**, **Morning**, **Midday**, **Dusk** with selective `GlowLayer` on temple sanctuaries & courtyard lanterns).
- **Spatial Audio:** Press `M` or click **Sound** (synthesized via Web Audio API, no external MP3/WAV files needed).
- **Blender `.glb` Preview:** Drag-and-drop any `.glb`/`.gltf` onto the canvas or click **`.glb`** in the top bar.

---

## 5. Key Technical Caveats (Already Solved — Don't Regress!)
1. **Coordinate Convention:** `src/shared/geography.js` uses canonical coordinates where `-Z` is North (Machapuchare). Native Babylon.js is left-handed (`+Z` North), so all Babylon placement uses **`bz = -zCanonical`** and upward-facing custom mesh winding `(a, c, b)` / `(b, c, d)`.
2. **WebGL2 Default vs. WebGPU (`?renderer=webgpu`):** Default engine is `BABYLON.Engine` (WebGL2) because `WaterMaterial`, `SkyMaterial`, and the custom GLSL waterfall shader need `glslang`/`twgsl` WASM translators on `WebGPUEngine` (which render blank if external CDN WASM fails to load). Only make WebGPU default if self-hosting `glslang`/`twgsl` or porting custom shaders to native WGSL.
3. **Post-Process Pipeline Cameras:** `DefaultRenderingPipeline` and `SSAO2RenderingPipeline` expose `.cameras` as a **read-only getter** in Babylon.js. Both `[orbitCamera, walkCamera]` are passed at initialization in `setupBabylonEnvironment`—do **not** assign `pipeline.cameras = [...]` when switching cameras.
4. **Updatable Procedural Meshes:** Any Babylon `MeshBuilder` mesh modified via `updateVerticesData()` (e.g., curved waterfall curtains, radial-normal foliage cards) **must** be created with `updatable: true`.
5. **Web Asset Size Guardrail:** Avoid un-decimated Poly Haven cinema VFX tree `.bin` files (some exceed 50–900 MB). Keep individual `.glb`/`.bin` models under ~5 MB and use Draco compression for Blender exports.
6. **Vite Dependency Cache:** If adding/removing `@babylonjs/*` packages while Vite is running, restart Vite with `rm -rf node_modules/.vite && npm run dev -- --force` to avoid `504 Outdated Optimize Dep`.
