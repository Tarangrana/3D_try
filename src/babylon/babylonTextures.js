import * as BABYLON from '@babylonjs/core';
import { getProceduralCanvases } from '../shared/canvasTextures.js';

/**
 * Hybrid Asset Texture & PBR Material Loader:
 * - Uses REAL Poly Haven CC0 1K Photogrammetry PBR textures (Brick, Clay Roof Tiles,
 *   Sandstone Plaza, Mossy Stone, Clay Plaster, Terrain Rock/Grass, Tree Bark, Water Normal)
 *   for clean, authentic, noise-free real-world material cohesion!
 * - Uses our bespoke cultural procedural canvases for unique Nepalese artwork
 *   (Boudhanath Saffron Lotus Dome, Buddha Wisdom Eyes Harmika, Carved Ankhijhyal Windows,
 *   Rhododendron Blossom Cards, Pine/Broadleaf Foliage Cards, Clouds & Mist).
 */
export function createBabylonTexturesAndMaterials(scene) {
  const raw = getProceduralCanvases();
  const tex = {};

  // Helper to load real scanned CC0 image textures from /assets/textures/
  function loadFileTex(name, path, rx = 1, ry = 1) {
    const t = new BABYLON.Texture(path, scene, false, true, BABYLON.Texture.TRILINEAR_SAMPLINGMODE);
    t.name = name;
    t.uScale = rx;
    t.vScale = ry;
    t.wrapU = BABYLON.Texture.WRAP_ADDRESSMODE;
    t.wrapV = BABYLON.Texture.WRAP_ADDRESSMODE;
    t.anisotropicFilteringLevel = 8;
    return t;
  }

  // Helper to wrap bespoke Nepalese cultural canvases
  function wrapCanvas(key) {
    const desc = raw[key];
    const dt = new BABYLON.DynamicTexture(
      `btex_${key}`,
      { width: desc.canvas.width, height: desc.canvas.height },
      scene,
      true
    );
    const ctx = dt.getContext();
    ctx.clearRect(0, 0, desc.canvas.width, desc.canvas.height);
    ctx.drawImage(desc.canvas, 0, 0);
    dt.update(true);
    dt.uScale = desc.rx || 1;
    dt.vScale = desc.ry || 1;
    dt.wrapU = BABYLON.Texture.WRAP_ADDRESSMODE;
    dt.wrapV = BABYLON.Texture.WRAP_ADDRESSMODE;
    dt.anisotropicFilteringLevel = 8;
    if (desc.hasAlpha) dt.hasAlpha = true;
    return dt;
  }

  // 1. REAL PHOTOGRAMMETRY CC0 PBR TEXTURES (Poly Haven + Official Babylon Water Normal)
  tex.brickMap = loadFileTex('brick_diff', '/assets/textures/brick_diff.jpg', 1.5, 1.5);
  tex.brickNormal = loadFileTex('brick_nor', '/assets/textures/brick_nor.jpg', 1.5, 1.5);
  tex.brickRough = loadFileTex('brick_rough', '/assets/textures/brick_rough.jpg', 1.5, 1.5);

  tex.roofMap = loadFileTex('roof_diff', '/assets/textures/roof_diff.jpg', 2.2, 1.6);
  tex.roofNormal = loadFileTex('roof_nor', '/assets/textures/roof_nor.jpg', 2.2, 1.6);
  tex.roofRough = loadFileTex('roof_rough', '/assets/textures/roof_rough.jpg', 2.2, 1.6);

  tex.plazaMap = loadFileTex('plaza_diff', '/assets/textures/plaza_diff.jpg', 2.0, 2.0);
  tex.plazaNormal = loadFileTex('plaza_nor', '/assets/textures/plaza_nor.jpg', 2.0, 2.0);
  tex.plazaRough = loadFileTex('plaza_rough', '/assets/textures/plaza_rough.jpg', 2.0, 2.0);

  tex.stoneMap = loadFileTex('stone_diff', '/assets/textures/stone_diff.jpg', 2.0, 1.5);
  tex.stoneNormal = loadFileTex('stone_nor', '/assets/textures/stone_nor.jpg', 2.0, 1.5);
  tex.stoneRough = loadFileTex('stone_rough', '/assets/textures/stone_rough.jpg', 2.0, 1.5);

  tex.plasterMap = loadFileTex('plaster_diff', '/assets/textures/plaster_diff.jpg', 1.2, 1.2);
  tex.plasterNormal = loadFileTex('plaster_nor', '/assets/textures/plaster_nor.jpg', 1.2, 1.2);
  tex.plasterRough = loadFileTex('plaster_rough', '/assets/textures/plaster_rough.jpg', 1.2, 1.2);

  tex.terrainDetailMap = loadFileTex('terrain_diff', '/assets/textures/terrain_diff.jpg', 26, 26);
  tex.terrainNormalMap = loadFileTex('terrain_nor', '/assets/textures/terrain_nor.jpg', 26, 26);

  // Real scanned tree bark from Poly Haven pine_tree_01
  tex.barkMap = loadFileTex('bark_diff', '/assets/models/pine_tree/textures/pine_tree_01_bark_diff_1k.jpg', 1.0, 2.0);
  tex.barkNormal = loadFileTex('bark_nor', '/assets/models/pine_tree/textures/pine_tree_01_bark_nor_gl_1k.jpg', 1.0, 2.0);

  // Official seamless real water wave normal map!
  tex.waterNormal = loadFileTex('waterbump', '/assets/textures/waterbump.png', 1.0, 1.0);

  // 2. BESPOKE NEPALESE CULTURAL & FOLIAGE CANVASES
  for (const key of [
    'goldRoofMap',
    'stupaDomeMap',
    'buddhaEyesMap',
    'windowMap',
    'thatchMap',
    'thatchNormal',
    'woodMap',
    'woodNormal',
    'rockMap',
    'rockNormal',
    'broadleafCard',
    'pineBoughCard',
    'rhodoRedCard',
    'rhodoPinkCard',
    'cloudSprite',
    'mistSprite',
  ]) {
    tex[key] = wrapCanvas(key);
  }

  // Helper for clean, realistic PBR materials (no noisy artifacts!)
  function makePBR(name, opts) {
    const m = new BABYLON.PBRMaterial(name, scene);
    if (opts.albedo) m.albedoTexture = opts.albedo;
    if (opts.color) m.albedoColor = BABYLON.Color3.FromHexString(opts.color);
    if (opts.bump) {
      m.bumpTexture = opts.bump;
      m.bumpTexture.level = opts.bumpLevel ?? 0.85;
    }
    if (opts.roughTex) {
      m.metallicTexture = opts.roughTex;
      m.useRoughnessFromMetallicTextureGreen = true;
      m.useMetallnessFromMetallicTextureBlue = false;
      m.useRoughnessFromMetallicTextureAlpha = false;
    }
    m.metallic = opts.metallic ?? 0.02;
    m.roughness = opts.roughness ?? 0.86;
    if (opts.envIntensity !== undefined) m.environmentIntensity = opts.envIntensity;
    if (opts.backFaceCulling !== undefined) m.backFaceCulling = opts.backFaceCulling;
    if (opts.translucency) {
      m.subSurface.isTranslucencyEnabled = true;
      m.subSurface.translucencyIntensity = opts.translucency;
      m.subSurface.tintColor = BABYLON.Color3.FromHexString(opts.translucencyTint || '#cce46a');
    }
    if (opts.alphaCutOff !== undefined) {
      m.albedoTexture.hasAlpha = true;
      m.useAlphaFromAlbedoTexture = true;
      m.transparencyMode = BABYLON.PBRMaterial.PBRMATERIAL_ALPHATEST;
      m.alphaCutOff = opts.alphaCutOff;
      m.backFaceCulling = false;
    }
    return m;
  }

  const mats = {
    // REAL Scanned Warm Red Clay Brick (clean, cohesive, zero messy noise!)
    brickMat: makePBR('brickMat', {
      albedo: tex.brickMap,
      color: '#f2d6c4', // warm Himalayan sunlit clay boost
      bump: tex.brickNormal,
      bumpLevel: 0.72,
      roughTex: tex.brickRough,
      roughness: 0.9,
      envIntensity: 0.7,
    }),
    // REAL Scanned Curved Terracotta Clay Roof Tiles!
    roofMat: makePBR('roofMat', {
      albedo: tex.roofMap,
      color: '#f5ded0',
      bump: tex.roofNormal,
      bumpLevel: 0.85,
      roughTex: tex.roofRough,
      roughness: 0.82,
      backFaceCulling: false,
      envIntensity: 0.75,
    }),
    goldRoofMat: makePBR('goldRoofMat', {
      albedo: tex.goldRoofMap,
      bump: tex.roofNormal,
      bumpLevel: 0.65,
      metallic: 0.88,
      roughness: 0.24,
      envIntensity: 1.45,
      backFaceCulling: false,
    }),
    goldMat: makePBR('goldMat', {
      color: '#ecc048',
      metallic: 0.92,
      roughness: 0.2,
      envIntensity: 1.6,
    }),
    // REAL Scanned Light Dressed Sandstone Blocks for Plazas, Stairs & Chaityas!
    stoneMat: makePBR('stoneMat', {
      albedo: tex.plazaMap,
      color: '#f2ece2',
      bump: tex.plazaNormal,
      bumpLevel: 0.78,
      roughTex: tex.plazaRough,
      roughness: 0.88,
      envIntensity: 0.72,
    }),
    // REAL Scanned Mossy Canyon Retaining Wall Stone (for Gorge Dhara & Bridge Abutments!)
    mossyStoneMat: makePBR('mossyStoneMat', {
      albedo: tex.stoneMap,
      color: '#e8e4da',
      bump: tex.stoneNormal,
      bumpLevel: 0.9,
      roughTex: tex.stoneRough,
      roughness: 0.92,
    }),
    // REAL Scanned Warm Clay Plaster
    plasterMat: makePBR('plasterMat', {
      albedo: tex.plasterMap,
      color: '#faf4e8',
      bump: tex.plasterNormal,
      bumpLevel: 0.45,
      roughTex: tex.plasterRough,
      roughness: 0.92,
    }),
    stupaDomeMat: makePBR('stupaDomeMat', {
      albedo: tex.stupaDomeMap,
      bump: tex.plasterNormal,
      bumpLevel: 0.28,
      roughness: 0.88,
    }),
    buddhaEyesMat: makePBR('buddhaEyesMat', {
      albedo: tex.buddhaEyesMap,
      metallic: 0.2,
      roughness: 0.42,
    }),
    darkWoodMat: makePBR('darkWoodMat', {
      color: '#4c3020',
      bump: tex.woodNormal,
      bumpLevel: 0.6,
      roughness: 0.82,
    }),
    woodMat: makePBR('woodMat', {
      albedo: tex.woodMap,
      bump: tex.woodNormal,
      bumpLevel: 0.75,
      roughness: 0.85,
    }),
    brightPlankMat: makePBR('brightPlankMat', {
      albedo: tex.woodMap,
      color: '#d8ae82',
      bump: tex.woodNormal,
      bumpLevel: 0.8,
      roughness: 0.8,
    }),
    windowMat: makePBR('windowMat', {
      albedo: tex.windowMap,
      metallic: 0.32,
      roughness: 0.2,
      envIntensity: 1.35,
    }),
    thatchMat: makePBR('thatchMat', {
      albedo: tex.thatchMap,
      bump: tex.thatchNormal,
      bumpLevel: 0.9,
      roughness: 0.96,
      backFaceCulling: false,
    }),
    rockMat: makePBR('rockMat', {
      albedo: tex.rockMap,
      bump: tex.rockNormal,
      bumpLevel: 1.1,
      roughness: 0.9,
    }),
    rockDarkMat: makePBR('rockDarkMat', {
      albedo: tex.rockMap,
      color: '#9b948b',
      bump: tex.rockNormal,
      bumpLevel: 1.2,
      roughness: 0.92,
    }),
    barkMat: makePBR('barkMat', {
      albedo: tex.barkMap,
      bump: tex.barkNormal,
      bumpLevel: 1.0,
      roughness: 0.94,
    }),
    cableMat: makePBR('cableMat', {
      color: '#3f3833',
      metallic: 0.45,
      roughness: 0.55,
    }),
    bambooWallMat: makePBR('bambooWallMat', {
      albedo: tex.plasterMap,
      color: '#d6c198',
      roughness: 0.92,
    }),
    // Soft Ghibli/Summer-Afternoon backlit organic foliage materials
    leafMats: [
      makePBR('leafMat0', { albedo: tex.broadleafCard, color: '#e6f0d8', alphaCutOff: 0.42, roughness: 0.86, translucency: 0.35, translucencyTint: '#c8df6a' }),
      makePBR('leafMat1', { albedo: tex.broadleafCard, color: '#d8e8c8', alphaCutOff: 0.42, roughness: 0.86, translucency: 0.35, translucencyTint: '#d4e876' }),
      makePBR('leafMat2', { albedo: tex.broadleafCard, color: '#ebe4c0', alphaCutOff: 0.42, roughness: 0.86, translucency: 0.32, translucencyTint: '#e8d474' }),
    ],
    pineMats: [
      makePBR('pineMat0', { albedo: tex.pineBoughCard, color: '#e4eee2', alphaCutOff: 0.42, roughness: 0.88, translucency: 0.24, translucencyTint: '#8cbc68' }),
      makePBR('pineMat1', { albedo: tex.pineBoughCard, color: '#d2e2d0', alphaCutOff: 0.42, roughness: 0.88, translucency: 0.24, translucencyTint: '#9ac874' }),
    ],
    rhodoRedMat: makePBR('rhodoRedMat', {
      albedo: tex.rhodoRedCard,
      alphaCutOff: 0.42,
      roughness: 0.82,
      translucency: 0.35,
      translucencyTint: '#ff8e96',
    }),
    rhodoPinkMat: makePBR('rhodoPinkMat', {
      albedo: tex.rhodoPinkCard,
      alphaCutOff: 0.42,
      roughness: 0.82,
      translucency: 0.35,
      translucencyTint: '#ffbed2',
    }),
    palmFrondMat: makePBR('palmFrondMat', {
      color: '#4c7536',
      roughness: 0.78,
      backFaceCulling: false,
    }),
    reedMat: makePBR('reedMat', {
      color: '#5b7e3c',
      roughness: 0.9,
      backFaceCulling: false,
    }),
    // Realistic Deep Wet-Slate Charcoal Greater One-Horned Rhino Hide
    rhinoHideMat: makePBR('rhinoHideMat', {
      color: '#3c3a36',
      bump: tex.stoneNormal,
      bumpLevel: 0.7,
      roughness: 0.88,
      metallic: 0.02,
      envIntensity: 0.28,
    }),
    rhinoFoldMat: makePBR('rhinoFoldMat', {
      color: '#2c2a27',
      bump: tex.stoneNormal,
      bumpLevel: 0.8,
      roughness: 0.92,
      envIntensity: 0.24,
    }),
    rhinoHornMat: makePBR('rhinoHornMat', {
      color: '#3c3730',
      roughness: 0.55,
      metallic: 0.06,
    }),
    rhinoEyeMat: makePBR('rhinoEyeMat', {
      color: '#141210',
      roughness: 0.12,
      metallic: 0.1,
    }),
    potMat: makePBR('potMat', {
      color: '#a85a3c',
      roughness: 0.8,
    }),
  };

  return { tex, mats };
}
