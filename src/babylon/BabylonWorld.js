import * as BABYLON from '@babylonjs/core';
import {
  CAMERA_VIEWS,
  LANDMARKS,
  getTerrainHeight,
  getWalkElevation,
} from '../shared/geography.js';
import { createBabylonTexturesAndMaterials } from './babylonTextures.js';
import {
  BABYLON_ATMOSPHERES,
  setupBabylonEnvironment,
  buildBabylonTerrain,
  buildBabylonWaterAndParticles,
} from './babylonEnvironment.js';
import { buildBabylonWorldObjects } from './babylonBuilders.js';
import { createAssetRegistry } from './assetRegistry.js';
import { createHimalayanAudio } from './babylonAudio.js';

/**
 * Boots Babylon.js on native WebGL2 by default (100% native GLSL support for WaterMaterial
 * planar reflections, Preetham SkyMaterial, 4-Cascade Shadows, God Rays, and GlowLayer with
 * zero external WASM CDN dependencies). Opt-in WebGPU via ?renderer=webgpu.
 */
async function createBestBabylonEngine(canvas) {
  const params = new URLSearchParams(window.location.search);
  const wantWebGPU = params.get('renderer') === 'webgpu';

  if (wantWebGPU && typeof navigator !== 'undefined' && 'gpu' in navigator) {
    try {
      const supported = await BABYLON.WebGPUEngine.IsSupportedAsync;
      if (supported) {
        const webgpu = new BABYLON.WebGPUEngine(canvas, {
          antialias: true,
          adaptToDeviceRatio: true,
          powerPreference: 'high-performance',
        });
        await webgpu.initAsync();
        return { engine: webgpu, backend: 'WebGPU' };
      }
    } catch (err) {
      console.warn('[HimalayanValley] WebGPU init failed, falling back to WebGL2:', err?.message || err);
    }
  }

  const webgl = new BABYLON.Engine(canvas, true, {
    preserveDrawingBuffer: true,
    stencil: true,
    antialias: true,
    powerPreference: 'high-performance',
  });
  webgl.setHardwareScalingLevel(1 / Math.min(window.devicePixelRatio || 1, 2));
  return { engine: webgl, backend: 'WebGL2' };
}

/**
 * Production Babylon.js WebGPU / WebGL2 + Blender .glb Hybrid Himalayan Valley Engine
 */
export async function createBabylonWorld(container, callbacks) {
  const { setProgress, onUserInterruptTour, onProjectPois, onBackendReady } = callbacks;

  const canvas = document.createElement('canvas');
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  canvas.style.display = 'block';
  canvas.style.outline = 'none';
  container.appendChild(canvas);

  setProgress(12, 'Probing WebGPU / WebGL2 hardware acceleration…');
  const { engine, backend } = await createBestBabylonEngine(canvas);
  onBackendReady?.(backend);

  const scene = new BABYLON.Scene(engine);
  scene.clearColor = new BABYLON.Color4(0.85, 0.88, 0.9, 1);

  // Orbit Camera (ArcRotateCamera) — initialized to Panorama (bz = -zCanonical)
  const initPos = new BABYLON.Vector3(CAMERA_VIEWS.panorama.pos[0], CAMERA_VIEWS.panorama.pos[1], -CAMERA_VIEWS.panorama.pos[2]);
  const initTgt = new BABYLON.Vector3(CAMERA_VIEWS.panorama.target[0], CAMERA_VIEWS.panorama.target[1], -CAMERA_VIEWS.panorama.target[2]);

  const orbitCamera = new BABYLON.ArcRotateCamera('orbitCam', 0, 0, 100, initTgt, scene);
  orbitCamera.setPosition(initPos);
  orbitCamera.fov = 0.84;
  orbitCamera.minZ = 0.4;
  orbitCamera.maxZ = 750;
  orbitCamera.lowerRadiusLimit = 8;
  orbitCamera.upperRadiusLimit = 160;
  orbitCamera.upperBetaLimit = Math.PI * 0.485;
  orbitCamera.wheelDeltaPercentage = 0.015;
  orbitCamera.inertia = 0.85;
  orbitCamera.panningSensibility = 120;
  orbitCamera.attachControl(canvas, true);

  // First-Person Walk Camera
  const walkCamera = new BABYLON.FreeCamera('walkCam', new BABYLON.Vector3(-2.2, 8.3, -20.5), scene);
  walkCamera.fov = 0.92;
  walkCamera.minZ = 0.25;
  walkCamera.maxZ = 750;

  setProgress(26, `Synthesizing 1024px PBR & Sobel normal maps (${backend})…`);
  await new Promise((r) => setTimeout(r, 16));
  const { tex, mats } = createBabylonTexturesAndMaterials(scene);

  setProgress(44, 'Configuring Golden-Hour HDRI Sky, 4-Cascade Shadows & SSAO2…');
  await new Promise((r) => setTimeout(r, 16));
  const env = setupBabylonEnvironment(scene, orbitCamera, [walkCamera]);

  setProgress(58, 'Sculpting Himalayas & loading Poly Haven CC0 granite boulders…');
  await new Promise((r) => setTimeout(r, 16));
  const { terrainMesh, boulders } = await buildBabylonTerrain(scene, tex, mats, env.csm);

  setProgress(74, 'Constructing temples, scanned shrubs & sculpted rhinos…');
  await new Promise((r) => setTimeout(r, 16));
  const worldObjs = await buildBabylonWorldObjects(scene, tex, mats, env.csm, env.glowLayer);
  for (const b of boulders) worldObjs.reflectMeshes.push(b);

  setProgress(86, 'Checking Blender .glb hero overrides & planar reflections…');
  await new Promise((r) => setTimeout(r, 16));
  const assetRegistry = createAssetRegistry(scene, env.csm, worldObjs.reflectMeshes);
  await assetRegistry.loadManifestOverrides(worldObjs.slotNodes);

  setProgress(93, 'Activating planar-reflective WaterMaterial & GPU mist…');
  await new Promise((r) => setTimeout(r, 16));
  const waterRefs = buildBabylonWaterAndParticles(
    scene,
    tex,
    env.skybox,
    terrainMesh,
    worldObjs.reflectMeshes,
    env.glowLayer
  );

  // Spatial Web Audio Ambience
  const audio = createHimalayanAudio();

  // State
  let currentAtmoKey = 'golden';
  let targetAtmo = BABYLON_ATMOSPHERES.golden;
  let probeRefreshTimer = 0;
  let cameraTransition = null;
  let autoTour = false;
  let walkMode = false;

  const walkState = {
    yaw: 0.35,
    pitch: -0.06,
    keys: new Set(),
    isDragging: false,
    lastX: 0,
    lastY: 0,
    eyeHeight: 2.1,
  };

  const onPointerDown = (e) => {
    cameraTransition = null;
    if (autoTour) {
      autoTour = false;
      onUserInterruptTour?.();
    }
    if (walkMode) {
      walkState.isDragging = true;
      walkState.lastX = e.clientX;
      walkState.lastY = e.clientY;
    }
  };
  const onPointerMove = (e) => {
    if (!walkMode || !walkState.isDragging) return;
    const dx = e.clientX - walkState.lastX;
    const dy = e.clientY - walkState.lastY;
    walkState.lastX = e.clientX;
    walkState.lastY = e.clientY;
    walkState.yaw += dx * 0.0042;
    walkState.pitch = Math.max(-1.12, Math.min(1.12, walkState.pitch + dy * 0.0042));
  };
  const onPointerUp = () => {
    walkState.isDragging = false;
  };
  const onKeyDown = (e) => walkState.keys.add(e.key.toLowerCase());
  const onKeyUp = (e) => walkState.keys.delete(e.key.toLowerCase());
  const onResize = () => engine.resize();

  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('resize', onResize);

  function setTimeOfDay(key) {
    if (!BABYLON_ATMOSPHERES[key]) return;
    currentAtmoKey = key;
    targetAtmo = BABYLON_ATMOSPHERES[key];
  }

  function flyToView(viewKey, duration = 1.45) {
    const preset = CAMERA_VIEWS[viewKey];
    if (!preset) return;
    if (walkMode) setWalkMode(false);
    cameraTransition = {
      startPos: orbitCamera.position.clone(),
      endPos: new BABYLON.Vector3(preset.pos[0], preset.pos[1], -preset.pos[2]),
      startTarget: orbitCamera.target.clone(),
      endTarget: new BABYLON.Vector3(preset.target[0], preset.target[1], -preset.target[2]),
      elapsed: 0,
      duration,
    };
  }

  function setAutoTour(enabled) {
    if (enabled && walkMode) setWalkMode(false);
    autoTour = enabled;
  }

  function setWalkMode(enabled) {
    walkMode = enabled;
    cameraTransition = null;
    if (enabled) {
      autoTour = false;
      orbitCamera.detachControl();
      const sx = -2.2, szCan = 20.5;
      walkCamera.position.set(sx, getWalkElevation(sx, szCan) + walkState.eyeHeight, -szCan);
      walkState.yaw = 0.35;
      walkState.pitch = -0.06;
      scene.activeCamera = walkCamera;
    } else {
      scene.activeCamera = orbitCamera;
      orbitCamera.attachControl(canvas, true);
    }
  }

  async function importGlbFile(file) {
    // Drop right in front of the active camera target on the ground!
    const tgt = walkMode ? walkCamera.position : orbitCamera.target;
    const x = Math.max(-45, Math.min(45, tgt.x));
    const zCan = Math.max(-30, Math.min(30, -tgt.z));
    const dropPos = new BABYLON.Vector3(x, getTerrainHeight(x, zCan), -zCan);
    return assetRegistry.loadDroppedFile(file, dropPos);
  }

  // Real-Time Animation Loop
  let elapsed = 0;
  let lastTime = performance.now();

  engine.runRenderLoop(() => {
    const now = performance.now();
    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;
    elapsed += dt;
    const t = elapsed;

    waterRefs.waterfallMat.setFloat('uTime', t);

    // 1. Atmosphere & Volumetric Sun God Rays Interpolation
    const sp = Math.min(1, dt * 2.8);
    BABYLON.Vector3.LerpToRef(env.sunLight.direction, targetAtmo.sunDir, sp, env.sunLight.direction);
    env.sunLight.direction.normalize();
    BABYLON.Color3.LerpToRef(env.sunLight.diffuse, targetAtmo.sunColor, sp, env.sunLight.diffuse);
    env.sunLight.specular.copyFrom(env.sunLight.diffuse);
    env.sunLight.intensity += (targetAtmo.sunIntensity - env.sunLight.intensity) * sp;

    BABYLON.Color3.LerpToRef(env.hemiLight.diffuse, targetAtmo.hemiDiffuse, sp, env.hemiLight.diffuse);
    BABYLON.Color3.LerpToRef(env.hemiLight.groundColor, targetAtmo.hemiGround, sp, env.hemiLight.groundColor);
    env.hemiLight.intensity += (targetAtmo.hemiIntensity - env.hemiLight.intensity) * sp;

    BABYLON.Color3.LerpToRef(scene.fogColor, targetAtmo.fogColor, sp, scene.fogColor);
    scene.fogDensity += (targetAtmo.fogDensity - scene.fogDensity) * sp;

    BABYLON.Vector3.LerpToRef(env.skyMat.sunPosition, targetAtmo.sunPosSky, sp, env.skyMat.sunPosition);
    env.skyMat.turbidity += (targetAtmo.skyTurbidity - env.skyMat.turbidity) * sp;
    env.skyMat.luminance += (targetAtmo.skyLuminance - env.skyMat.luminance) * sp;
    env.skyMat.rayleigh += (targetAtmo.skyRayleigh - env.skyMat.rayleigh) * sp;
    env.skyMat.mieCoefficient += (targetAtmo.skyMie - env.skyMat.mieCoefficient) * sp;

    scene.environmentIntensity += (targetAtmo.envIntensity - scene.environmentIntensity) * sp;
    env.pipeline.imageProcessing.exposure += (targetAtmo.exposure - env.pipeline.imageProcessing.exposure) * sp;
    env.glowLayer.intensity += (targetAtmo.glowIntensity - env.glowLayer.intensity) * sp;
    BABYLON.Color3.LerpToRef(worldObjs.cloudMat.emissiveColor, targetAtmo.cloudTint, sp, worldObjs.cloudMat.emissiveColor);

    for (const wm of worldObjs.emissiveWindowMats) {
      wm.emissiveIntensity += (targetAtmo.windowEmissive - wm.emissiveIntensity) * sp;
    }
    for (const lm of worldObjs.emissiveLanternMats) {
      lm.emissiveIntensity += (targetAtmo.lanternEmissive - lm.emissiveIntensity) * sp;
    }
    for (const pt of env.duskPointLights) {
      pt.intensity += (targetAtmo.duskLightIntensity - pt.intensity) * sp;
    }

    // 2. Fluttering Tibetan prayer flags
    for (let i = 0; i < worldObjs.animatedPrayerFlags.length; i++) {
      const f = worldObjs.animatedPrayerFlags[i];
      f.mesh.rotation.z = f.baseRotZ + Math.sin(t * 4.2 + f.phase) * 0.24;
      f.mesh.rotation.x = Math.cos(t * 3.1 + f.phase * 0.7) * 0.14;
    }

    // 3. Wading Terai Rhinos & Subtle Natural Ripples
    for (const r of worldObjs.rhinos) {
      r.headGroup.rotation.z = Math.sin(t * 0.9 + r.phase) * 0.09;
      r.headGroup.rotation.y = Math.cos(t * 0.65 + r.phase) * 0.12;
      const pulse = 1 + ((t * 0.42 + r.phase) % 1) * 0.35;
      r.ripple.scaling.set(1.15 * pulse, 0.08, 0.92 * pulse);
      r.rippleMat.alpha = (1 - ((t * 0.42 + r.phase) % 1)) * 0.28;
    }

    // 4. Soaring Himalayan Eagles
    for (const b of worldObjs.birds) {
      const angle = t * b.speed + b.phase;
      b.root.position.set(
        b.centerX + Math.cos(angle) * b.radius,
        b.height + Math.sin(angle * 2.0) * 2.2,
        b.centerZ + Math.sin(angle) * b.radius * 0.75
      );
      b.root.rotation.y = -angle;
      const flap = Math.sin(t * b.flapSpeed + b.phase) * 0.48;
      b.leftWing.rotation.z = flap;
      b.rightWing.rotation.z = -flap;
    }

    // 5. Drifting Cumulus Clouds
    for (const c of worldObjs.clouds) {
      c.root.position.x += c.speed * dt;
      if (c.root.position.x > 145) c.root.position.x = -145;
    }

    // 6. Camera Control Modes
    if (walkMode) {
      walkCamera.rotation.set(walkState.pitch, walkState.yaw, 0);
      const speed = (walkState.keys.has('shift') ? 16 : 9) * dt;
      const fwdX = Math.sin(walkState.yaw);
      const fwdZ = Math.cos(walkState.yaw);
      const rightX = Math.cos(walkState.yaw);
      const rightZ = -Math.sin(walkState.yaw);

      if (walkState.keys.has('w') || walkState.keys.has('arrowup')) {
        walkCamera.position.x += fwdX * speed;
        walkCamera.position.z += fwdZ * speed;
      }
      if (walkState.keys.has('s') || walkState.keys.has('arrowdown')) {
        walkCamera.position.x -= fwdX * speed;
        walkCamera.position.z -= fwdZ * speed;
      }
      if (walkState.keys.has('d') || walkState.keys.has('arrowright')) {
        walkCamera.position.x += rightX * speed;
        walkCamera.position.z += rightZ * speed;
      }
      if (walkState.keys.has('a') || walkState.keys.has('arrowleft')) {
        walkCamera.position.x -= rightX * speed;
        walkCamera.position.z -= rightZ * speed;
      }

      walkCamera.position.x = Math.max(-68, Math.min(62, walkCamera.position.x));
      walkCamera.position.z = Math.max(-54, Math.min(52, walkCamera.position.z));

      const targetY = getWalkElevation(walkCamera.position.x, -walkCamera.position.z) + walkState.eyeHeight;
      walkCamera.position.y += (targetY - walkCamera.position.y) * Math.min(1, dt * 10);
    } else if (cameraTransition) {
      cameraTransition.elapsed += dt;
      const p = Math.min(1, cameraTransition.elapsed / cameraTransition.duration);
      const ease = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
      const pos = BABYLON.Vector3.Lerp(cameraTransition.startPos, cameraTransition.endPos, ease);
      const tgt = BABYLON.Vector3.Lerp(cameraTransition.startTarget, cameraTransition.endTarget, ease);
      orbitCamera.setTarget(tgt);
      orbitCamera.setPosition(pos);
      if (p >= 1) cameraTransition = null;
    } else {
      if (autoTour) {
        const radius = 78;
        const a = t * 0.1;
        orbitCamera.setTarget(new BABYLON.Vector3(2, 14, 10));
        orbitCamera.setPosition(new BABYLON.Vector3(
          Math.sin(a) * radius * 0.92,
          32 + Math.sin(a * 1.4) * 8,
          -(22 + Math.cos(a) * radius * 0.78)
        ));
      }
      const floorY = getTerrainHeight(orbitCamera.position.x, -orbitCamera.position.z) + 2.5;
      if (orbitCamera.position.y < floorY) orbitCamera.position.y = floorY;
    }

    // 7. Update Spatial Web Audio based on live camera coordinates
    const activeCam = scene.activeCamera;
    audio.update(activeCam.position.x, activeCam.position.y, activeCam.position.z, t);

    // 8. Project Landmark POI Pins
    if (onProjectPois) {
      const w = engine.getRenderWidth();
      const h = engine.getRenderHeight();
      const vp = activeCam.viewport.toGlobal(w, h);
      const transform = scene.getTransformMatrix();
      const cssScaleX = canvas.clientWidth / w;
      const cssScaleY = canvas.clientHeight / h;

      const projected = LANDMARKS.map((lm) => {
        const wp = new BABYLON.Vector3(lm.pos[0], lm.pos[1], -lm.pos[2]);
        const sp = BABYLON.Vector3.Project(wp, BABYLON.Matrix.Identity(), transform, vp);
        const visible = sp.z >= 0 && sp.z <= 1 && sp.x >= -40 && sp.x <= w + 40 && sp.y >= -40 && sp.y <= h + 40;
        return { id: lm.id, visible, x: sp.x * cssScaleX, y: sp.y * cssScaleY };
      });
      onProjectPois(projected);
    }

    scene.render();
  });

  function dispose() {
    audio.dispose();
    canvas.removeEventListener('pointerdown', onPointerDown);
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', onPointerUp);
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('resize', onResize);
    engine.stopRenderLoop();
    scene.dispose();
    engine.dispose();
    if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
  }

  return {
    backend,
    setTimeOfDay,
    flyToView,
    setAutoTour,
    setWalkMode,
    setAudioEnabled: (flag) => audio.setEnabled(flag),
    importGlbFile,
    dispose,
  };
}
