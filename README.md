# Himalayan Valley — Interactive 3D World (Babylon.js)

An interactive, browser-explorable 3D Himalayan Valley inspired by Nepal—spanning the Terai lowlands (stilted Tharu huts, wildlife watchtowers, banyan tree, and wading greater one-horned rhinos), terraced hills, Boudhanath Stupa with Buddha Wisdom Eyes and fluttering Tibetan prayer flags, Durbar Newari brick townhouses and multi-tiered pagodas, a cascading river gorge with waterfalls and bridges, a golden-roofed temple courtyard, and snow-capped Machapuchare.

## Features
- **Babylon.js WebGL2 Engine** (with opt-in `?renderer=webgpu`): Real planar-reflective & refractive `WaterMaterial`, 4-cascade `CascadedShadowGenerator`, real-time `SSAO2`, selective `GlowLayer`, `DefaultRenderingPipeline` (4× MSAA HDR + ACES Filmic + bloom + subtle grain), and GPU particle mist & incense.
- **CC0 Photogrammetry Assets (Poly Haven)**: Real 1K scanned brick, curved terracotta roof tiles, sandstone plazas, mossy canyon walls, golden-hour sky HDRI, scanned granite boulders (`boulder_01.gltf`), and shrubs (`shrub_01.gltf`).
- **Interactive Exploration**:
  - **7 Camera Viewpoints** (keys `1`–`7`) + Orbit / Pan / Zoom + Cinematic Auto-Tour
  - **First-Person Walk Mode** (press `F` or click **Walk**, move with `WASD`/Arrows, drag mouse to look)
  - **4 Atmosphere Presets**: Golden Hour, Morning Mist, Alpine Midday, and Lantern Dusk
  - **Spatial Web Audio** (press `M` or click **Sound**): distance-reactive waterfalls, mountain wind, and temple bells
  - **Blender `.glb` Hybrid Pipeline**: Drag-and-drop any `.glb`/`.gltf` onto the browser viewport or override landmarks in `public/models/manifest.json` (see `blender/README.md`).

## Quick Start (Run on Any Machine)

Requirements: **Node.js 18+**

```bash
git clone <your-repo-url>
cd <repo-folder>
npm install
npm run dev
```

Open `http://localhost:5173/` in your browser.

### Production Build
```bash
npm run build
npm run preview
```
