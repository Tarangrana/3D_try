import * as BABYLON from '@babylonjs/core';
import { SkyMaterial } from '@babylonjs/materials/sky';
import { WaterMaterial } from '@babylonjs/materials/water';
import {
  getTerrainHeight,
  gorgeX,
  getGorgeWaterHeight,
  teraiRiverX,
  teraiStreamX,
  noise2D,
  smoothstep,
} from '../shared/geography.js';

export const BABYLON_ATMOSPHERES = {
  golden: {
    sunDir: new BABYLON.Vector3(0.58, -0.46, -0.54).normalize(),
    sunPosSky: new BABYLON.Vector3(-140, 58, 125),
    sunColor: new BABYLON.Color3(1.0, 0.91, 0.76),
    sunIntensity: 3.1,
    hemiDiffuse: new BABYLON.Color3(0.58, 0.78, 0.96),
    hemiGround: new BABYLON.Color3(0.48, 0.4, 0.31),
    hemiIntensity: 0.92,
    fogColor: new BABYLON.Color3(0.91, 0.88, 0.82),
    fogDensity: 0.00145,
    skyTurbidity: 3.8,
    skyLuminance: 0.96,
    skyRayleigh: 1.65,
    skyMie: 0.0045,
    exposure: 1.06,
    envIntensity: 0.95,
    glowIntensity: 0.38,
    windowEmissive: 0.12,
    lanternEmissive: 0.32,
    duskLightIntensity: 0.0,
    cloudTint: new BABYLON.Color3(1.0, 0.97, 0.92),
  },
  morning: {
    sunDir: new BABYLON.Vector3(-0.66, -0.4, -0.48).normalize(),
    sunPosSky: new BABYLON.Vector3(140, 52, 115),
    sunColor: new BABYLON.Color3(1.0, 0.93, 0.84),
    sunIntensity: 2.75,
    hemiDiffuse: new BABYLON.Color3(0.68, 0.84, 0.96),
    hemiGround: new BABYLON.Color3(0.44, 0.5, 0.44),
    hemiIntensity: 1.0,
    fogColor: new BABYLON.Color3(0.84, 0.9, 0.94),
    fogDensity: 0.0028,
    skyTurbidity: 3.6,
    skyLuminance: 0.98,
    skyRayleigh: 1.4,
    skyMie: 0.0038,
    exposure: 1.04,
    envIntensity: 0.9,
    glowIntensity: 0.25,
    windowEmissive: 0.06,
    lanternEmissive: 0.18,
    duskLightIntensity: 0.0,
    cloudTint: new BABYLON.Color3(0.97, 0.99, 1.0),
  },
  midday: {
    sunDir: new BABYLON.Vector3(0.25, -0.92, 0.22).normalize(),
    sunPosSky: new BABYLON.Vector3(-45, 175, -35),
    sunColor: new BABYLON.Color3(1.0, 0.98, 0.95),
    sunIntensity: 3.15,
    hemiDiffuse: new BABYLON.Color3(0.56, 0.8, 0.98),
    hemiGround: new BABYLON.Color3(0.5, 0.48, 0.42),
    hemiIntensity: 1.02,
    fogColor: new BABYLON.Color3(0.79, 0.88, 0.95),
    fogDensity: 0.0013,
    skyTurbidity: 2.4,
    skyLuminance: 1.02,
    skyRayleigh: 1.2,
    skyMie: 0.0022,
    exposure: 1.0,
    envIntensity: 1.0,
    glowIntensity: 0.2,
    windowEmissive: 0.02,
    lanternEmissive: 0.1,
    duskLightIntensity: 0.0,
    cloudTint: new BABYLON.Color3(1.0, 1.0, 1.0),
  },
  dusk: {
    sunDir: new BABYLON.Vector3(0.78, -0.14, -0.52).normalize(),
    sunPosSky: new BABYLON.Vector3(-165, 8, 125),
    sunColor: new BABYLON.Color3(0.96, 0.56, 0.32),
    sunIntensity: 1.05,
    hemiDiffuse: new BABYLON.Color3(0.22, 0.28, 0.48),
    hemiGround: new BABYLON.Color3(0.2, 0.15, 0.14),
    hemiIntensity: 0.62,
    fogColor: new BABYLON.Color3(0.14, 0.16, 0.25),
    fogDensity: 0.003,
    skyTurbidity: 12.0,
    skyLuminance: 0.58,
    skyRayleigh: 3.2,
    skyMie: 0.012,
    exposure: 1.06,
    envIntensity: 0.26,
    glowIntensity: 0.65,
    windowEmissive: 1.05,
    lanternEmissive: 2.1,
    duskLightIntensity: 24.0,
    cloudTint: new BABYLON.Color3(0.52, 0.42, 0.48),
  },
};

/**
 * Sets up REAL Poly Haven Golden-Hour HDRI Environment IBL + Physically-Based Preetham Sky,
 * Crisp Realistic Sun Disc (NO washed-out white blob!), 4-Cascade Shadows, SSAO2,
 * Selective GlowLayer, and DefaultRenderingPipeline (4x MSAA HDR + ACES + Subtle Grain).
 */
export function setupBabylonEnvironment(scene, camera, extraCameras = []) {
  const allCameras = [camera, ...extraCameras];
  // 1. REAL Poly Haven Outdoor Golden-Hour Sky HDRI for Photorealistic PBR IBL Reflections!
  try {
    const hdrTex = new BABYLON.HDRCubeTexture(
      '/assets/env/golden_sky.hdr',
      scene,
      256,
      false,
      true,
      false,
      true
    );
    scene.environmentTexture = hdrTex;
    scene.environmentIntensity = BABYLON_ATMOSPHERES.golden.envIntensity;
  } catch (err) {
    console.warn('HDRCubeTexture fallback:', err.message);
  }

  // 2. Physically-Based Preetham Atmospheric Sky Dome (crisp solar halo, zero giant white blob!)
  const skyMat = new SkyMaterial('skyMaterial', scene);
  skyMat.backFaceCulling = false;
  skyMat.useSunPosition = true;
  skyMat.sunPosition = BABYLON_ATMOSPHERES.golden.sunPosSky.clone();
  skyMat.turbidity = BABYLON_ATMOSPHERES.golden.skyTurbidity;
  skyMat.luminance = BABYLON_ATMOSPHERES.golden.skyLuminance;
  skyMat.rayleigh = BABYLON_ATMOSPHERES.golden.skyRayleigh;
  skyMat.mieCoefficient = BABYLON_ATMOSPHERES.golden.skyMie;
  skyMat.mieDirectionalG = 0.94; // tight, realistic solar aureole instead of muddy washout!

  const skybox = BABYLON.MeshBuilder.CreateBox('skyBox', { size: 650 }, scene);
  skybox.material = skyMat;
  skybox.infiniteDistance = true;

  // 3. Directional Sun Light + 4-Cascade Shadow Generator (CSM)
  const sunLight = new BABYLON.DirectionalLight('sunLight', BABYLON_ATMOSPHERES.golden.sunDir.clone(), scene);
  sunLight.position = new BABYLON.Vector3(-80, 65, 70);
  sunLight.diffuse = BABYLON_ATMOSPHERES.golden.sunColor.clone();
  sunLight.specular = BABYLON_ATMOSPHERES.golden.sunColor.clone();
  sunLight.intensity = BABYLON_ATMOSPHERES.golden.sunIntensity;

  const csm = new BABYLON.CascadedShadowGenerator(2048, sunLight);
  csm.numCascades = 4;
  csm.stabilizeCascades = true;
  csm.lambda = 0.72;
  csm.cascadeBlendPercentage = 0.08;
  csm.shadowMaxZ = 185;
  csm.bias = 0.0006;
  csm.normalBias = 0.02;
  csm.filteringQuality = BABYLON.ShadowGenerator.QUALITY_HIGH;
  csm.autoCalcDepthBounds = false;

  // 4. Clean Sky-Blue / Warm-Ground Hemispheric Bounce
  const hemiLight = new BABYLON.HemisphericLight('hemiLight', new BABYLON.Vector3(0, 1, 0), scene);
  hemiLight.diffuse = BABYLON_ATMOSPHERES.golden.hemiDiffuse.clone();
  hemiLight.groundColor = BABYLON_ATMOSPHERES.golden.hemiGround.clone();
  hemiLight.intensity = BABYLON_ATMOSPHERES.golden.hemiIntensity;

  // 5. Dusk Warm Point Lights at Major Shrines
  const duskPointLights = [];
  const shrineCoords = [
    [-15.5, 20.5, 10.5],
    [-0.5, 16.5, 4.5],
    [29.5, 12.2, -21.0],
    [-3.0, 10.5, -14.0],
  ];
  shrineCoords.forEach(([x, y, z], i) => {
    const pt = new BABYLON.PointLight(`duskLight_${i}`, new BABYLON.Vector3(x, y, z), scene);
    pt.diffuse = new BABYLON.Color3(1.0, 0.62, 0.25);
    pt.intensity = 0;
    pt.range = 30;
    duskPointLights.push(pt);
  });

  // 6. Clean Atmospheric Fog
  scene.fogMode = BABYLON.Scene.FOGMODE_EXP2;
  scene.fogColor = BABYLON_ATMOSPHERES.golden.fogColor.clone();
  scene.fogDensity = BABYLON_ATMOSPHERES.golden.fogDensity;

  // 7. Selective GlowLayer for Warm Temple Doorways & Lanterns at Dusk
  const glowLayer = new BABYLON.GlowLayer('duskGlow', scene, {
    mainTextureFixedSize: 512,
    blurKernelSize: 36,
  });
  glowLayer.intensity = BABYLON_ATMOSPHERES.golden.glowIntensity;

  // 8. Real-Time SSAO2 (Gentle, crisp contact shadows in wall corners, stairs & eaves!)
  let ssao = null;
  try {
    if (BABYLON.SSAO2RenderingPipeline.IsSupported) {
      ssao = new BABYLON.SSAO2RenderingPipeline(
        'ssao2',
        scene,
        { ssaoRatio: 0.65, blurRatio: 1.0 },
        allCameras,
        false
      );
      ssao.radius = 1.65;
      ssao.totalStrength = 1.05;
      ssao.expensiveBlur = true;
      ssao.samples = 16;
      ssao.maxZ = 175;
      ssao.base = 0.18;
      ssao.minZAspect = 0.25;
    }
  } catch (err) {
    console.warn('SSAO2 skipped:', err.message);
  }

  // 9. AAA DefaultRenderingPipeline (4x MSAA HDR + ACES Filmic + Subtle Bloom + Fine Grain)
  const pipeline = new BABYLON.DefaultRenderingPipeline('defaultPipeline', true, scene, allCameras);
  pipeline.samples = 4;
  pipeline.fxaaEnabled = true;
  pipeline.imageProcessingEnabled = true;
  pipeline.imageProcessing.toneMappingEnabled = true;
  pipeline.imageProcessing.toneMappingType = BABYLON.ImageProcessingConfiguration.TONEMAPPING_ACES;
  pipeline.imageProcessing.exposure = BABYLON_ATMOSPHERES.golden.exposure;
  pipeline.imageProcessing.contrast = 1.1;
  pipeline.imageProcessing.vignetteEnabled = true;
  pipeline.imageProcessing.vignetteWeight = 0.85;
  pipeline.imageProcessing.vignetteStretch = 0.5;
  pipeline.imageProcessing.vignetteColor = new BABYLON.Color4(0.05, 0.06, 0.09, 0);

  pipeline.grainEnabled = true;
  pipeline.grain.intensity = 4.5;
  pipeline.grain.animated = false;

  pipeline.bloomEnabled = true;
  pipeline.bloomThreshold = 0.9;
  pipeline.bloomWeight = 0.18;
  pipeline.bloomKernel = 44;
  pipeline.bloomScale = 0.5;

  pipeline.sharpenEnabled = true;
  pipeline.sharpen.edgeAmount = 0.14;
  pipeline.sharpen.colorAmount = 1.0;

  return {
    skybox,
    skyMat,
    sunLight,
    hemiLight,
    csm,
    duskPointLights,
    glowLayer,
    ssao,
    pipeline,
  };
}

/**
 * Builds the high-detail vertex-colored + real scanned terrain-normal Himalayan Valley
 * AND loads real photogrammetry-scanned Poly Haven CC0 boulders (`boulder_01.gltf`)!
 */
export async function buildBabylonTerrain(scene, tex, mats, csm) {
  const segX = 260;
  const segZ = 240;
  const sizeX = 270;
  const sizeZ = 250;
  const zOffsetCanonical = -24;

  const positions = [];
  const uvs = [];
  const colors = [];
  const indices = [];

  const vertsX = segX + 1;
  const vertsZ = segZ + 1;

  for (let iz = 0; iz <= segZ; iz++) {
    const vz = iz / segZ;
    const zCan = (vz - 0.5) * sizeZ + zOffsetCanonical;
    const bz = -zCan;
    for (let ix = 0; ix <= segX; ix++) {
      const vx = ix / segX;
      const x = (vx - 0.5) * sizeX;
      const y = getTerrainHeight(x, zCan);
      positions.push(x, y, bz);
      uvs.push(vx, vz);
    }
  }

  for (let iz = 0; iz < segZ; iz++) {
    for (let ix = 0; ix < segX; ix++) {
      const a = iz * vertsX + ix;
      const b = a + 1;
      const c = a + vertsX;
      const d = c + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const normals = [];
  BABYLON.VertexData.ComputeNormals(positions, indices, normals);

  // Deep, rich Himalayan meadow, riverbed pebble, golden terrace & crisp alpine snow palette
  const cSnowSun = new BABYLON.Color3(0.96, 0.95, 0.92);
  const cSnowShade = new BABYLON.Color3(0.56, 0.67, 0.8);
  const cAlpineRockWarm = new BABYLON.Color3(0.54, 0.4, 0.3);
  const cAlpineRockSlate = new BABYLON.Color3(0.28, 0.32, 0.38);
  const cCliffWarm = new BABYLON.Color3(0.45, 0.38, 0.31);
  const cCliffDark = new BABYLON.Color3(0.28, 0.26, 0.24);
  const cLushGrass = new BABYLON.Color3(0.28, 0.45, 0.18);
  const cGoldenTerrace = new BABYLON.Color3(0.52, 0.54, 0.22);
  const cDeepForest = new BABYLON.Color3(0.17, 0.31, 0.15);
  const cTeraiGrass = new BABYLON.Color3(0.32, 0.47, 0.2);
  const cDirtTrail = new BABYLON.Color3(0.58, 0.47, 0.34);
  const cRiverBed = new BABYLON.Color3(0.34, 0.32, 0.27);
  const cPlazaStone = new BABYLON.Color3(0.58, 0.53, 0.46);

  const tmp = new BABYLON.Color3();
  const tmp2 = new BABYLON.Color3();
  const totalVerts = vertsX * vertsZ;

  for (let i = 0; i < totalVerts; i++) {
    const x = positions[i * 3];
    const y = positions[i * 3 + 1];
    const zCan = -positions[i * 3 + 2];
    const nx = normals[i * 3];
    const ny = normals[i * 3 + 1];
    const slope = 1.0 - ny;
    const nVal = noise2D(x * 0.08, zCan * 0.08);
    const micro = noise2D(x * 0.28, zCan * 0.28);

    BABYLON.Color3.LerpToRef(cLushGrass, cDeepForest, nVal * 0.5 + micro * 0.15, tmp);

    const inWestTerrace = x > -31 && x < -14 && zCan > -24 && zCan < 16 && y > 2.6 && y < 14.6;
    const inEastTerrace = x > 24 && x < 64 && zCan > -40 && zCan < 8 && y > 8.5 && y < 27.0;
    if (inWestTerrace || inEastTerrace) {
      if (slope < 0.24) {
        const band = Math.sin(y * 3.6) * 0.5 + 0.5;
        BABYLON.Color3.LerpToRef(cLushGrass, cGoldenTerrace, 0.3 + band * 0.45, tmp);
      } else {
        BABYLON.Color3.LerpToRef(cDeepForest, cCliffWarm, 0.55, tmp);
      }
    }

    if (x < -22) {
      const tBlend = smoothstep(-22, -38, x);
      BABYLON.Color3.LerpToRef(tmp, cTeraiGrass, tBlend * 0.65, tmp);
      if (y < 1.35) BABYLON.Color3.LerpToRef(tmp, cRiverBed, smoothstep(1.35, 0.3, y), tmp);
    }

    const eastPathDist = Math.abs(x - (37 + Math.sin(zCan * 0.12) * 5.5));
    if (zCan > -44 && zCan < 14 && eastPathDist < 1.75 && slope < 0.35) {
      BABYLON.Color3.LerpToRef(tmp, cDirtTrail, 1 - smoothstep(0.55, 1.75, eastPathDist), tmp);
    }
    const southPathDist = Math.abs(zCan - (26 + Math.sin(x * 0.1) * 3.0));
    if (x > -24 && x < 8 && southPathDist < 1.8 && slope < 0.3) {
      BABYLON.Color3.LerpToRef(tmp, cDirtTrail, 1 - smoothstep(0.55, 1.8, southPathDist), tmp);
    }

    if (x > -22 && x < 12 && zCan > -18 && zCan < 26 && slope < 0.14) {
      BABYLON.Color3.LerpToRef(tmp, cPlazaStone, 0.38, tmp);
    }

    const gx = gorgeX(zCan);
    if (Math.abs(x - gx) < 12 && zCan > -46 && zCan < 62) {
      if (slope > 0.24) {
        BABYLON.Color3.LerpToRef(cCliffWarm, cCliffDark, micro * 0.6 + slope * 0.32, tmp);
      } else if (y < getGorgeWaterHeight(zCan) + 0.8) {
        BABYLON.Color3.LerpToRef(cCliffDark, cRiverBed, 0.5, tmp);
      }
    } else if (slope > 0.3 && y < 29) {
      BABYLON.Color3.LerpToRef(tmp, cCliffWarm, smoothstep(0.3, 0.55, slope), tmp);
    }

    if (zCan < -38 && y > 19) {
      const mFactor = smoothstep(19, 28, y);
      const sunFace = smoothstep(-0.3, 0.55, -nx * 0.78 + 0.36);
      const strata = noise2D(x * 0.14, y * 0.35);
      BABYLON.Color3.LerpToRef(cAlpineRockSlate, cAlpineRockWarm, sunFace * 0.72 + strata * 0.22, tmp2);

      const ridgeCrest = smoothstep(0.42, 0.8, noise2D(x * 0.045, zCan * 0.045));
      const snowLine = 23.5 + nVal * 5.0 + slope * 15.0 - ridgeCrest * 8.5;
      const snowAmount = smoothstep(snowLine - 3.0, snowLine + 3.8, y);
      const snowCol = BABYLON.Color3.Lerp(cSnowShade, cSnowSun, sunFace * 0.85 + 0.15);

      BABYLON.Color3.LerpToRef(tmp2, snowCol, snowAmount, tmp2);
      BABYLON.Color3.LerpToRef(tmp, tmp2, mFactor, tmp);
    }

    colors.push(tmp.r, tmp.g, tmp.b, 1.0);
  }

  const terrainMesh = new BABYLON.Mesh('himalayanTerrain', scene);
  const vd = new BABYLON.VertexData();
  vd.positions = positions;
  vd.indices = indices;
  vd.normals = normals;
  vd.uvs = uvs;
  vd.colors = colors;
  vd.applyToMesh(terrainMesh);

  const terrainMat = new BABYLON.PBRMaterial('terrainMat', scene);
  terrainMat.bumpTexture = tex.terrainNormalMap;
  terrainMat.bumpTexture.level = 0.65;
  terrainMat.metallic = 0.01;
  terrainMat.roughness = 0.96;
  terrainMat.environmentIntensity = 0.24;
  terrainMesh.useVertexColors = true;
  terrainMesh.material = terrainMat;
  terrainMesh.receiveShadows = true;
  csm.addShadowCaster(terrainMesh, false);

  // Load REAL Photogrammetry-Scanned Poly Haven CC0 Granite Boulder (`boulder_01.gltf`)!
  const cliffLocations = [
    { x: 11.2, z: 11.0, s: 2.3 },
    { x: 20.6, z: 12.2, s: 2.6 },
    { x: 13.5, z: 13.8, s: 1.5 },
    { x: 18.8, z: 15.2, s: 1.85 },
    { x: 6.0, z: 25.8, s: 2.1 },
    { x: 20.6, z: 25.5, s: 2.2 },
    { x: 6.2, z: 32.5, s: 2.1 },
    { x: 16.5, z: 33.2, s: 2.5 },
    { x: 11.6, z: 34.8, s: 1.4 },
    { x: 15.5, z: -6.5, s: 2.2 },
    { x: 25.8, z: -5.8, s: 2.4 },
    { x: 18.0, z: -27.5, s: 2.8 },
    { x: 27.6, z: -28.0, s: 3.0 },
    { x: -24.5, z: 6.5, s: 3.2 },
    { x: -26.5, z: -3.5, s: 3.0 },
    { x: -22.5, z: 16.5, s: 2.7 },
  ];

  const boulders = [];
  try {
    const boulderContainer = await BABYLON.SceneLoader.LoadAssetContainerAsync(
      '/assets/models/boulder/',
      'boulder_01.gltf',
      scene
    );
    cliffLocations.forEach((r, i) => {
      const inst = boulderContainer.instantiateModelsToScene((n) => `phBoulder_${i}_${n}`);
      const root = inst.rootNodes[0];
      const gy = getTerrainHeight(r.x, r.z);
      root.position.set(r.x, gy - r.s * 0.25, -r.z);
      root.scaling.set(r.s * 1.15, r.s * 0.9, r.s * 1.1);
      root.rotation = new BABYLON.Vector3(0, i * 1.25, 0);
      root.getChildMeshes().forEach((m) => {
        m.receiveShadows = true;
        csm.addShadowCaster(m, false);
        boulders.push(m);
      });
    });
  } catch (err) {
    console.warn('Boulder glTF load skipped:', err.message);
  }

  // Subtle, slender, natural meadow reeds/grass concentrated along riverbanks (NO pale spiky blocks!)
  const meadowMesh = buildSubtleRiverbankGrass(scene);

  return { terrainMesh, boulders, meadowMesh };
}

/**
 * Natural slender deep-green riverside grass & wildflower tufts (blends softly into banks!)
 */
function buildSubtleRiverbankGrass(scene) {
  const positions = [];
  const normals = [];
  const indices = [];
  const uvs = [];
  const bladeCount = 5;
  for (let b = 0; b < bladeCount; b++) {
    const ang = (b / bladeCount) * Math.PI * 2;
    const c = Math.cos(ang), s = Math.sin(ang);
    const ox = c * 0.08, oz = s * 0.08;
    const w = 0.055; // truly slender grass blade!
    const h = 0.34 + (b % 2) * 0.1;
    const bend = 0.1;
    const base = b * 4;
    positions.push(ox - w * s, 0, oz + w * c);
    positions.push(ox + w * s, 0, oz - w * c);
    positions.push(ox + w * 0.2 * s + bend * c, h, oz - w * 0.2 * c + bend * s);
    positions.push(ox - w * 0.2 * s + bend * c, h, oz + w * 0.2 * c + bend * s);
    normals.push(0, 1, 0, 0, 1, 0, 0.1 * c, 0.99, 0.1 * s, 0.1 * c, 0.99, 0.1 * s);
    uvs.push(0, 0, 1, 0, 1, 1, 0, 1);
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  const tuft = new BABYLON.Mesh('riverbankGrassTuft', scene);
  const vd = new BABYLON.VertexData();
  vd.positions = positions;
  vd.indices = indices;
  vd.normals = normals;
  vd.uvs = uvs;
  vd.applyToMesh(tuft);

  const grassMat = new BABYLON.PBRMaterial('riverGrassMat', scene);
  grassMat.albedoColor = new BABYLON.Color3(0.32, 0.48, 0.22); // rich natural deep meadow green!
  grassMat.roughness = 0.92;
  grassMat.metallic = 0.0;
  grassMat.backFaceCulling = false;
  tuft.material = grassMat;
  tuft.receiveShadows = true;

  let seed = 9001;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const maxCount = 3600;
  const matrices = new Float32Array(maxCount * 16);
  const colors = new Float32Array(maxCount * 4);
  const mTmp = new BABYLON.Matrix();
  const qTmp = new BABYLON.Quaternion();
  const sTmp = new BABYLON.Vector3();
  const pTmp = new BABYLON.Vector3();

  let count = 0;
  for (let i = 0; i < 12000 && count < maxCount; i++) {
    const x = -66 + rand() * 124;
    const zCan = -36 + rand() * 78;

    if (x > -22 && x < 12 && zCan > -18 && zCan < 23) continue;
    if (x > 21 && x < 42 && zCan > 12 && zCan < 29) continue;
    if (Math.abs(x - gorgeX(zCan)) < 7.0) continue;
    if (x < -18 && Math.abs(x - teraiRiverX(zCan)) < 7.8) continue;
    if (x < -18 && zCan > 4 && Math.abs(x - teraiStreamX(zCan)) < 3.6) continue;

    const y = getTerrainHeight(x, zCan);
    if (y < 1.15 || y > 22.0) continue;
    if (Math.abs(getTerrainHeight(x + 0.8, zCan) - y) > 0.65) continue;

    const sc = 0.75 + rand() * 0.85;
    sTmp.set(sc, sc * (0.8 + rand() * 0.6), sc);
    BABYLON.Quaternion.RotationYawPitchRollToRef(rand() * Math.PI * 2, (rand() - 0.5) * 0.18, (rand() - 0.5) * 0.18, qTmp);
    pTmp.set(x, y - 0.04, -zCan);
    BABYLON.Matrix.ComposeToRef(sTmp, qTmp, pTmp, mTmp);
    mTmp.copyToArray(matrices, count * 16);

    const shade = 0.78 + rand() * 0.34;
    colors[count * 4] = 0.82 * shade;
    colors[count * 4 + 1] = 0.96 * shade;
    colors[count * 4 + 2] = 0.76 * shade;
    colors[count * 4 + 3] = 1.0;
    count++;
  }

  tuft.thinInstanceSetBuffer('matrix', matrices.subarray(0, count * 16), 16, true);
  tuft.thinInstanceSetBuffer('color', colors.subarray(0, count * 4), 4, true);
  tuft.alwaysSelectAsActiveMesh = true;
  return tuft;
}

/**
 * CRYSTAL-CLEAR REFRACTIVE & REFLECTIVE WATER (Official waterbump.png + Real Planar Reflections!)
 * + Natural Frothy Waterfalls & Billowing Plunge-Pool Mist!
 */
export function buildBabylonWaterAndParticles(scene, tex, skybox, terrainMesh, reflectMeshes, glowLayer) {
  const makeWaterMat = (name, windForce, waveHeight, bumpHeight) => {
    const wm = new WaterMaterial(name, scene, new BABYLON.Vector2(1024, 1024));
    wm.bumpTexture = tex.waterNormal; // Official crisp seamless waterbump.png!
    wm.windForce = windForce;
    wm.waveHeight = waveHeight;
    wm.bumpHeight = bumpHeight;
    wm.windDirection = new BABYLON.Vector2(0.12, -1.0);
    // Low colorBlendFactor (0.16) = crystal-clear riverbed refraction + true sky/mountain reflections!
    wm.waterColor = new BABYLON.Color3(0.08, 0.34, 0.42);
    wm.colorBlendFactor = 0.16;
    wm.waveLength = 0.24;
    wm.alpha = 0.92;
    wm.addToRenderList(skybox);
    wm.addToRenderList(terrainMesh);
    for (const rm of reflectMeshes) {
      wm.addToRenderList(rm);
    }
    return wm;
  };

  function createBabylonRiverRibbon(name, zStart, zEnd, steps, xFunc, yFunc, widthFunc) {
    const positions = [];
    const uvs = [];
    const indices = [];

    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const zCan = zStart + (zEnd - zStart) * t;
      const cx = xFunc(zCan);
      const cy = yFunc(zCan);
      const halfW = widthFunc(zCan) * 0.5;
      const bz = -zCan;

      positions.push(cx - halfW, cy, bz);
      positions.push(cx + halfW, cy, bz);
      uvs.push(0, t * 5.0);
      uvs.push(1, t * 5.0);

      if (i < steps) {
        const base = i * 2;
        indices.push(base, base + 2, base + 1);
        indices.push(base + 1, base + 2, base + 3);
      }
    }

    const normals = [];
    BABYLON.VertexData.ComputeNormals(positions, indices, normals);
    const mesh = new BABYLON.Mesh(name, scene);
    const vd = new BABYLON.VertexData();
    vd.positions = positions;
    vd.indices = indices;
    vd.normals = normals;
    vd.uvs = uvs;
    vd.applyToMesh(mesh);
    return mesh;
  }

  // Wide oversized water planes neatly tucked BELOW the carved banks so terrain shapes natural organic shorelines!
  const teraiWaterMat = makeWaterMat('teraiWaterMat', -4.2, 0.035, 0.22);
  const teraiRiver = createBabylonRiverRibbon(
    'teraiRiver',
    -46,
    58,
    70,
    (z) => teraiRiverX(z),
    () => 0.72,
    (z) => 17.5 + Math.sin(z * 0.08) * 2.5
  );
  teraiRiver.material = teraiWaterMat;

  const teraiStream = createBabylonRiverRibbon(
    'teraiStream',
    6,
    56,
    40,
    (z) => teraiStreamX(z),
    () => 0.7,
    () => 7.2
  );
  teraiStream.material = teraiWaterMat;

  const gorgeWaterUpperMat = makeWaterMat('gorgeWaterUpper', -6.0, 0.05, 0.28);
  const gorgeWaterMidMat = makeWaterMat('gorgeWaterMid', -7.2, 0.055, 0.32);
  const gorgeWaterLowerMat = makeWaterMat('gorgeWaterLower', -6.8, 0.05, 0.3);

  const gorgeUpper = createBabylonRiverRibbon('gorgeUpper', -44, -28.0, 18, (z) => gorgeX(z), () => 15.05, () => 10.5);
  gorgeUpper.material = gorgeWaterUpperMat;

  const gorgeMidUpper = createBabylonRiverRibbon(
    'gorgeMidUpper',
    -28,
    11.6,
    42,
    (z) => gorgeX(z),
    (z) => 10.0 - smoothstep(-28, 11.6, z) * 1.2,
    () => 11.8
  );
  gorgeMidUpper.material = gorgeWaterMidMat;

  const gorgePool = createBabylonRiverRibbon('gorgePool', 11.4, 32.3, 24, (z) => gorgeX(z), () => 3.22, () => 13.0);
  gorgePool.material = gorgeWaterLowerMat;

  const gorgeExit = createBabylonRiverRibbon('gorgeExit', 32.0, 58, 24, (z) => gorgeX(z), () => 0.78, () => 13.8);
  gorgeExit.material = teraiWaterMat;

  // Natural aerated waterfall shader (more transparent glassy core + organic whitewater streaks!)
  BABYLON.Effect.ShadersStore['waterfallVertexShader'] = `
    precision highp float;
    attribute vec3 position;
    attribute vec2 uv;
    uniform mat4 worldViewProjection;
    uniform float uTime;
    varying vec2 vUv;
    void main() {
      vUv = uv;
      vec3 p = position;
      p.z += sin(uv.y * 16.0 - uTime * 9.0) * 0.04;
      gl_Position = worldViewProjection * vec4(p, 1.0);
    }
  `;
  BABYLON.Effect.ShadersStore['waterfallFragmentShader'] = `
    precision highp float;
    uniform float uTime;
    varying vec2 vUv;

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(41.2, 289.1))) * 43758.5453);
    }
    float noise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
        mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
        f.y
      );
    }
    void main() {
      float n1 = noise(vec2(vUv.x * 14.0, vUv.y * 4.2 + uTime * 3.1));
      float n2 = noise(vec2(vUv.x * 28.0, vUv.y * 8.5 + uTime * 4.8));
      float n3 = noise(vec2(vUv.x * 56.0, vUv.y * 14.0 + uTime * 6.8));
      float aerated = n1 * 0.48 + n2 * 0.34 + n3 * 0.18;

      float crest = smoothstep(0.78, 0.96, vUv.y);
      float plunge = smoothstep(0.26, 0.02, vUv.y);
      float ribbon = smoothstep(0.42, 0.74, aerated);
      float foam = clamp(ribbon * 0.85 + crest * 0.65 + plunge * 0.88, 0.0, 1.0);

      vec3 col = mix(vec3(0.45, 0.68, 0.72), vec3(0.96, 0.98, 0.99), foam);
      float hEdge = smoothstep(0.0, 0.22, vUv.x) * smoothstep(1.0, 0.78, vUv.x);
      float vEdge = smoothstep(0.0, 0.1, vUv.y) * smoothstep(1.0, 0.9, vUv.y);
      gl_FragColor = vec4(col, (0.34 + foam * 0.52) * hEdge * vEdge);
    }
  `;

  const waterfallMat = new BABYLON.ShaderMaterial(
    'waterfallShader',
    scene,
    { vertex: 'waterfall', fragment: 'waterfall' },
    {
      attributes: ['position', 'uv'],
      uniforms: ['worldViewProjection', 'uTime'],
      needAlphaBlending: true,
    }
  );
  waterfallMat.backFaceCulling = false;

  function addCurvedWaterfall(name, x, yTop, yBottom, zCan, width, rotY = 0) {
    const h = yTop - yBottom + 0.7;
    const plane = BABYLON.MeshBuilder.CreateGround(
      name,
      { width, height: h, subdivisions: 14, updatable: true },
      scene
    );
    const pos = plane.getVerticesData(BABYLON.VertexBuffer.PositionKind);
    for (let i = 0; i < pos.length; i += 3) {
      const px = pos[i];
      const pz = pos[i + 2];
      const fracTop = Math.max(0, Math.min(1, (pz + h * 0.5) / h));
      pos[i] = px;
      pos[i + 1] = pz;
      pos[i + 2] = Math.pow(fracTop, 2.8) * 1.25;
    }
    plane.updateVerticesData(BABYLON.VertexBuffer.PositionKind, pos);
    plane.refreshBoundingInfo();
    plane.position.set(x, yBottom + (yTop - yBottom) * 0.5, -(zCan + 0.5));
    plane.rotation.y = -rotY;
    plane.material = waterfallMat;
    if (glowLayer) glowLayer.addExcludedMesh(plane);
    return plane;
  }

  addCurvedWaterfall('wfUpper', gorgeX(-28), 15.1, 9.9, -28.0, 5.4, 0.08);
  addCurvedWaterfall('wfMain', gorgeX(11.6) + 0.9, 8.85, 3.15, 11.6, 5.6, -0.18);
  addCurvedWaterfall('wfDhara', 13.8, 7.6, 3.15, 13.2, 1.25, 0.35);
  addCurvedWaterfall('wfLower', gorgeX(32.5), 3.2, 0.72, 32.5, 6.0, -0.15);

  function createMistEmitter(name, x, y, bz, radius, emitRate, minSize, maxSize, isIncense = false) {
    const ps = new BABYLON.ParticleSystem(name, isIncense ? 55 : 95, scene);
    ps.particleTexture = tex.mistSprite;
    ps.emitter = new BABYLON.Vector3(x, y, bz);
    ps.minEmitBox = new BABYLON.Vector3(-radius, 0, -radius * 0.5);
    ps.maxEmitBox = new BABYLON.Vector3(radius, 0.3, radius * 0.5);
    ps.color1 = isIncense
      ? new BABYLON.Color4(0.98, 0.95, 0.88, 0.22)
      : new BABYLON.Color4(0.95, 0.98, 1.0, 0.36);
    ps.color2 = isIncense
      ? new BABYLON.Color4(0.95, 0.92, 0.85, 0.12)
      : new BABYLON.Color4(0.88, 0.96, 0.99, 0.2);
    ps.colorDead = new BABYLON.Color4(0.95, 0.98, 1.0, 0.0);
    ps.minSize = minSize;
    ps.maxSize = maxSize;
    ps.minLifeTime = isIncense ? 3.5 : 1.5;
    ps.maxLifeTime = isIncense ? 6.0 : 2.7;
    ps.emitRate = emitRate;
    ps.blendMode = BABYLON.ParticleSystem.BLENDMODE_STANDARD;
    ps.gravity = new BABYLON.Vector3(isIncense ? 0.25 : 0.05, isIncense ? 0.55 : 0.7, 0);
    ps.direction1 = new BABYLON.Vector3(-0.35, 0.8, -0.35);
    ps.direction2 = new BABYLON.Vector3(0.45, 1.7, 0.35);
    ps.minEmitPower = 0.4;
    ps.maxEmitPower = isIncense ? 0.7 : 1.25;
    ps.updateSpeed = 0.015;
    ps.start();
    return ps;
  }

  createMistEmitter('mistUpper', gorgeX(-27), 10.1, 27.0, 2.4, 18, 2.4, 4.4);
  createMistEmitter('mistMain', gorgeX(12.8), 3.3, -13.0, 3.0, 26, 2.6, 5.4);
  createMistEmitter('mistLower', gorgeX(33.2), 0.95, -33.4, 2.8, 22, 2.4, 4.6);
  createMistEmitter('incenseStupa', -15.5, 17.8, 10.5, 1.4, 6, 1.4, 3.0, true);
  createMistEmitter('incenseGolden', 29.5, 9.8, -21.0, 1.0, 5, 1.2, 2.5, true);

  return { waterfallMat };
}
