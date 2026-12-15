# Blender → Babylon.js WebGPU `.glb` Asset Pipeline

This project supports a **hybrid procedural + Blender `.glb` workflow**:

## 1. Live Drag-and-Drop Preview (Fastest!)
Drag and drop **any `.glb` or `.gltf` file** exported from Blender directly onto the browser window (or click **📦 Load .glb** in the top bar). It is automatically grounded on the terrain, lit by the Preetham Sky & IBL reflection probe, and casts 4-cascade shadows.

## 2. Generate Hero Models Headlessly with Blender
Since Blender is installed on this Mac, run:

```bash
/Applications/Blender.app/Contents/MacOS/Blender --background --python blender/generate_himalayan_assets.py
```

This exports Draco-compressed `.glb` hero assets directly into `public/models/`.

## 3. Permanently Override Any Landmark Slot
Open `public/models/manifest.json` and set `"enabled": true` on any landmark slot (`boudhanath_stupa`, `durbar_pagoda`, `golden_temple`, `rhino_1`). On page load, `src/babylon/assetRegistry.js` loads your Blender `.glb`, auto-scales it to `targetHeight`, registers planar river reflections + 4-cascade shadows, and hides the procedural placeholder automatically.

### Recommended Blender Export Settings for WebGPU/WebGL2
- Format: **glTF Binary (`.glb`)**
- Check **+Y Up** and **Apply Modifiers**
- Enable **Draco Mesh Compression** (level 6)
- Texture format: **WebP** or **JPEG** (max 2048px for hero landmarks, 1024px for props)
- Bake Ambient Occlusion into the ORM (`Occlusion-Roughness-Metallic`) map for crisp carved-wood crevices!
