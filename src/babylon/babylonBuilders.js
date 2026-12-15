import * as BABYLON from '@babylonjs/core';
import {
  getTerrainHeight,
  gorgeX,
  teraiRiverX,
  teraiStreamX,
  mulberry32,
} from '../shared/geography.js';

/**
 * Helper to create a curved flared Newari Pagoda roof mesh with upturned corner eaves!
 */
function createBabylonPagodaRoof(name, scene, baseW, baseD, topW, topD, height, flare = 0.26) {
  const seg = 6;
  const positions = [];
  const uvs = [];
  const indices = [];

  // Build 4 sloped curved faces (North, South, East, West) + flat top cap
  const addQuadGrid = (faceFn) => {
    const startIdx = positions.length / 3;
    for (let iy = 0; iy <= seg; iy++) {
      const ty = iy / seg;
      for (let ix = 0; ix <= seg; ix++) {
        const tx = ix / seg;
        const p = faceFn(tx, ty);
        positions.push(p.x, p.y, p.z);
        uvs.push(tx, 1 - ty);
      }
    }
    const stride = seg + 1;
    for (let iy = 0; iy < seg; iy++) {
      for (let ix = 0; ix < seg; ix++) {
        const a = startIdx + iy * stride + ix;
        const b = a + 1;
        const c = a + stride;
        const d = c + 1;
        indices.push(a, c, b);
        indices.push(b, c, d);
      }
    }
  };

  const sampleRoofPt = (u, v, ty) => {
    const profile = Math.pow(1 - ty, 1.38);
    const w = topW + (baseW - topW) * profile;
    const d = topD + (baseD - topD) * profile;
    const cornerDist = Math.hypot(u, v);
    const eaveLift = Math.max(0, cornerDist - 0.85) * flare * (1 - ty) * Math.min(baseW, baseD) * 0.45;
    return { x: u * w * 0.5, y: ty * height + eaveLift, z: v * d * 0.5 };
  };

  // Front (-Z), Right (+X), Back (+Z), Left (-X)
  addQuadGrid((tx, ty) => sampleRoofPt(-1 + tx * 2, -1, ty));
  addQuadGrid((tx, ty) => sampleRoofPt(1, -1 + tx * 2, ty));
  addQuadGrid((tx, ty) => sampleRoofPt(1 - tx * 2, 1, ty));
  addQuadGrid((tx, ty) => sampleRoofPt(-1, 1 - tx * 2, ty));
  // Top cap
  addQuadGrid((tx, ty) => ({
    x: (-0.5 + tx) * topW,
    y: height,
    z: (-0.5 + ty) * topD,
  }));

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

/**
 * Helper to create a Box easily at local position with parent, material & shadows
 */
function makeBox(name, w, h, d, mat, parent, x, y, z, scene, csm = null) {
  const m = BABYLON.MeshBuilder.CreateBox(name, { width: w, height: h, depth: d }, scene);
  m.material = mat;
  m.parent = parent;
  m.position.set(x, y, z);
  m.receiveShadows = true;
  if (csm) csm.addShadowCaster(m, false);
  return m;
}

function makeCyl(name, dTop, dBot, h, tess, mat, parent, x, y, z, scene, csm = null) {
  const m = BABYLON.MeshBuilder.CreateCylinder(
    name,
    { diameterTop: dTop, diameterBottom: dBot, height: h, tessellation: tess },
    scene
  );
  m.material = mat;
  m.parent = parent;
  m.position.set(x, y, z);
  m.receiveShadows = true;
  if (csm) csm.addShadowCaster(m, false);
  return m;
}

function buildMiniChaitya(name, scene, stoneMat, goldMat, scale, csm) {
  const root = new BABYLON.TransformNode(name, scene);
  makeBox(`${name}_b1`, 1.5, 0.35, 1.5, stoneMat, root, 0, 0.175, 0, scene, csm);
  makeBox(`${name}_b2`, 1.15, 0.55, 1.15, stoneMat, root, 0, 0.62, 0, scene, csm);
  makeBox(`${name}_c`, 1.3, 0.14, 1.3, stoneMat, root, 0, 0.94, 0, scene);

  const dome = BABYLON.MeshBuilder.CreateSphere(
    `${name}_d`,
    { diameter: 0.92, segments: 12, slice: 0.62 },
    scene
  );
  dome.material = stoneMat;
  dome.parent = root;
  dome.position.y = 0.98;
  if (csm) csm.addShadowCaster(dome, false);

  makeBox(`${name}_h`, 0.32, 0.24, 0.32, stoneMat, root, 0, 1.46, 0, scene);
  makeCyl(`${name}_s`, 0, 0.36, 0.55, 8, goldMat, root, 0, 1.85, 0, scene, csm);

  root.scaling.setAll(scale);
  return root;
}

/**
 * Builds Boudhanath Stupa with 4-sided Buddha Wisdom Eyes & 160+ animated fluttering prayer flags!
 */
function buildBoudhanathStupa(scene, mats, csm, animatedPrayerFlags, reflectMeshes) {
  const root = new BABYLON.TransformNode('BoudhanathStupa', scene);
  const { plasterMat, stoneMat, stupaDomeMat, buddhaEyesMat, goldMat, darkWoodMat } = mats;

  makeBox('stupa_fnd', 16.5, 3.0, 16.5, stoneMat, root, 0, -1.45, 0, scene);

  const tiers = [
    { w: 14.8, h: 0.9, y: 0.45 },
    { w: 12.2, h: 0.85, y: 1.32 },
    { w: 9.8, h: 0.78, y: 2.13 },
  ];
  tiers.forEach((t, idx) => {
    const m = makeBox(`stupa_t${idx}`, t.w, t.h, t.w, plasterMat, root, 0, t.y, 0, scene, csm);
    if (idx === 0) reflectMeshes.push(m);
    makeBox(`stupa_r${idx}`, t.w + 0.24, 0.12, t.w + 0.24, stoneMat, root, 0, t.y + t.h * 0.5, 0, scene);
  });

  // 4 Cardinal staircases
  for (let side = 0; side < 4; side++) {
    const sg = new BABYLON.TransformNode(`stupa_st_${side}`, scene);
    sg.parent = root;
    sg.rotation.y = (side * Math.PI) / 2;
    for (let s = 0; s < 8; s++) {
      makeBox(`st_${side}_${s}`, 2.3, 0.32, 0.52, stoneMat, sg, 0, 0.16 + s * 0.3, -7.6 + s * 0.38, scene);
    }
    for (const bx of [-1.25, 1.25]) {
      const rail = makeBox(`st_rail_${side}_${bx}`, 0.24, 1.0, 3.2, plasterMat, sg, bx, 1.15, -6.3, scene);
      rail.rotation.x = -0.65;
    }
  }

  // 4 Mini gilded corner stupas
  for (const cx of [-5.4, 5.4]) {
    for (const cz of [-5.4, 5.4]) {
      const mini = buildMiniChaitya(`stupa_c_${cx}_${cz}`, scene, plasterMat, goldMat, 0.92, csm);
      mini.parent = root;
      mini.position.set(cx, 0.9, cz);
    }
  }

  // Grand Whitewashed Dome with Saffron-Gold Lotus Garlands!
  const dome = BABYLON.MeshBuilder.CreateSphere(
    'stupaDome',
    { diameter: 9.3, segments: 32, slice: 0.56 },
    scene
  );
  dome.material = stupaDomeMat;
  dome.parent = root;
  dome.position.y = 2.45;
  dome.scaling.set(1, 0.96, 1);
  dome.receiveShadows = true;
  csm.addShadowCaster(dome, false);
  reflectMeshes.push(dome);

  makeCyl('stupaBaseRing', 9.56, 9.76, 0.38, 32, plasterMat, root, 0, 2.66, 0, scene);

  // Harmika Cube with Authentic Buddha Wisdom Eyes on ALL 4 vertical faces!
  const harmikaCore = makeBox('harmikaCore', 2.32, 1.55, 2.32, goldMat, root, 0, 7.45, 0, scene, csm);
  reflectMeshes.push(harmikaCore);
  for (let side = 0; side < 4; side++) {
    const face = BABYLON.MeshBuilder.CreatePlane(`eyes_${side}`, { width: 2.34, height: 1.54 }, scene);
    face.material = buddhaEyesMat;
    face.parent = root;
    const ang = (side * Math.PI) / 2;
    face.position.set(Math.sin(ang) * 1.18, 7.45, -Math.cos(ang) * 1.18);
    face.rotation.y = -ang;
  }
  makeBox('harmikaCap', 2.68, 0.24, 2.68, goldMat, root, 0, 8.28, 0, scene);

  // 13-Stepped Golden Spire (Chhatravali)
  for (let i = 0; i < 13; i++) {
    const t = i / 12;
    const dBot = 2.48 * (1 - t * 0.62);
    const ring = makeCyl(`spire_${i}`, dBot * 0.92, dBot, 0.28, 16, goldMat, root, 0, 8.52 + i * 0.265, 0, scene, csm);
    if (i === 5) reflectMeshes.push(ring);
  }
  makeCyl('stupaCanopy', 1.9, 2.3, 0.26, 20, goldMat, root, 0, 12.1, 0, scene, csm);
  const pinnacle = makeCyl('stupaPinnacle', 0, 0.64, 1.35, 12, goldMat, root, 0, 12.88, 0, scene, csm);
  reflectMeshes.push(pinnacle);

  const orb = BABYLON.MeshBuilder.CreateSphere('stupaOrb', { diameter: 0.48, segments: 10 }, scene);
  orb.material = goldMat;
  orb.parent = root;
  orb.position.y = 13.55;

  // 8 Catenary Tibetan Prayer Flag Lines!
  const flagHex = ['#2d6bc4', '#f6f4ec', '#d13d2e', '#328f52', '#ebb834'];
  const flagMats = flagHex.map((hex, i) => {
    const m = new BABYLON.PBRMaterial(`flagMat_${i}`, scene);
    m.albedoColor = BABYLON.Color3.FromHexString(hex);
    m.roughness = 0.78;
    m.metallic = 0.02;
    m.backFaceCulling = false;
    return m;
  });

  const ropeMat = new BABYLON.StandardMaterial('flagRopeMat', scene);
  ropeMat.diffuseColor = BABYLON.Color3.FromHexString('#473c32');

  const spireY = 11.75;
  const numLines = 8;
  const anchorR = 8.4;

  for (let l = 0; l < numLines; l++) {
    const ang = (l / numLines) * Math.PI * 2 + Math.PI / 8;
    const ex = Math.cos(ang) * anchorR;
    const ez = Math.sin(ang) * anchorR;
    makeCyl(`fpole_${l}`, 0.12, 0.18, 3.2, 6, darkWoodMat, root, ex, 2.4, ez, scene, csm);

    const start = new BABYLON.Vector3(Math.cos(ang) * 0.5, spireY, Math.sin(ang) * 0.5);
    const end = new BABYLON.Vector3(ex, 3.9, ez);
    const mid = BABYLON.Vector3.Lerp(start, end, 0.5);
    mid.y -= 1.85;

    const pts = [];
    for (let s = 0; s <= 18; s++) {
      const t = s / 18;
      const omt = 1 - t;
      pts.push(
        new BABYLON.Vector3(
          omt * omt * start.x + 2 * omt * t * mid.x + t * t * end.x,
          omt * omt * start.y + 2 * omt * t * mid.y + t * t * end.y,
          omt * omt * start.z + 2 * omt * t * mid.z + t * t * end.z
        )
      );
    }
    const rope = BABYLON.MeshBuilder.CreateTube(`frope_${l}`, { path: pts, radius: 0.025, tessellation: 4 }, scene);
    rope.material = ropeMat;
    rope.parent = root;

    const flagCount = 20;
    for (let f = 1; f < flagCount; f++) {
      const t = f / flagCount;
      const omt = 1 - t;
      const px = omt * omt * start.x + 2 * omt * t * mid.x + t * t * end.x;
      const py = omt * omt * start.y + 2 * omt * t * mid.y + t * t * end.y;
      const pz = omt * omt * start.z + 2 * omt * t * mid.z + t * t * end.z;

      const flag = BABYLON.MeshBuilder.CreatePlane(`fl_${l}_${f}`, { width: 0.38, height: 0.48 }, scene);
      flag.material = flagMats[(f + l) % flagMats.length];
      flag.parent = root;
      flag.position.set(px, py - 0.24, pz);
      flag.rotation.y = Math.atan2(ex, ez) + Math.PI / 2;

      animatedPrayerFlags.push({
        mesh: flag,
        baseRotZ: flag.rotation.z,
        phase: l * 1.3 + f * 0.45,
      });
    }
  }

  return root;
}

/**
 * Builds an Authentic Multi-Tiered Newari Pagoda Temple (Terracotta OR Reflective Metallic Gold!)
 */
function buildPagodaTemple(name, scene, mats, csm, opts, emissiveWindowMats, reflectMeshes) {
  const { tiers = 3, goldRoof = false, plinthSteps = 4, baseWidth = 6.2, scale = 1.0 } = opts;
  const root = new BABYLON.TransformNode(name, scene);
  const { brickMat, stoneMat, darkWoodMat, roofMat, goldRoofMat, goldMat } = mats;
  const activeRoofMat = goldRoof ? goldRoofMat : roofMat;

  makeBox(`${name}_fnd`, baseWidth + 3.4, 3.2, baseWidth + 3.4, stoneMat, root, 0, -1.6, 0, scene);

  let curY = 0;
  for (let s = 0; s < plinthSteps; s++) {
    const w = baseWidth + 2.8 - s * 0.82;
    const h = 0.56;
    const p = makeBox(`${name}_p${s}`, w, h, w, brickMat, root, 0, curY + h * 0.5, 0, scene, csm);
    if (s === 0) reflectMeshes.push(p);
    makeBox(`${name}_l${s}`, w + 0.14, 0.1, w + 0.14, stoneMat, root, 0, curY + h, 0, scene);
    curY += h;
  }

  const stairSides = goldRoof ? 4 : 2;
  for (let side = 0; side < stairSides; side++) {
    const sg = new BABYLON.TransformNode(`${name}_st_${side}`, scene);
    sg.parent = root;
    sg.rotation.y = (side * Math.PI) / 2;
    const numSteps = plinthSteps * 2;
    for (let i = 0; i < numSteps; i++) {
      makeBox(
        `${name}_s_${side}_${i}`,
        1.85,
        0.28,
        0.42,
        stoneMat,
        sg,
        0,
        0.14 + i * (curY / numSteps),
        -(baseWidth * 0.5 + 1.55 - i * 0.22),
        scene
      );
    }
    if (side === 0) {
      for (const lx of [-1.25, 1.25]) {
        makeBox(`${name}_lb_${lx}`, 0.55, 0.55, 0.55, stoneMat, sg, lx, 0.28, -(baseWidth * 0.5 + 1.7), scene);
        const lion = BABYLON.MeshBuilder.CreateSphere(`${name}_ln_${lx}`, { diameter: 0.6, segments: 8 }, scene);
        lion.material = stoneMat;
        lion.parent = sg;
        lion.position.set(lx, 0.72, -(baseWidth * 0.5 + 1.7));
      }
    }
  }

  const storyW = baseWidth * 0.72;
  for (let t = 0; t < tiers; t++) {
    const shrink = Math.pow(0.74, t);
    const coreW = storyW * shrink;
    const storyH = t === 0 ? 2.55 : 1.75 * Math.pow(0.88, t - 1);

    const core = makeBox(`${name}_c${t}`, coreW, storyH, coreW, brickMat, root, 0, curY + storyH * 0.5, 0, scene, csm);
    if (t === 0) reflectMeshes.push(core);

    if (t === 0) {
      const colDist = coreW * 0.5 + 0.52;
      for (let side = 0; side < 4; side++) {
        const cg = new BABYLON.TransformNode(`${name}_col_${side}`, scene);
        cg.parent = root;
        cg.rotation.y = (side * Math.PI) / 2;
        for (let p = 0; p < 4; p++) {
          const px = -colDist + (p / 3) * colDist * 2;
          makeBox(`${name}_p_${side}_${p}`, 0.22, storyH, 0.22, darkWoodMat, cg, px, curY + storyH * 0.5, -colDist, scene, csm);
        }
        makeBox(`${name}_bm_${side}`, colDist * 2 + 0.3, 0.26, 0.28, darkWoodMat, cg, 0, curY + storyH - 0.14, -colDist, scene);
        makeBox(`${name}_df_${side}`, 1.35, 1.85, 0.16, darkWoodMat, cg, 0, curY + 0.92, -(coreW * 0.5 + 0.05), scene);

        // Warm sanctuary glow doorway (glows selectively via Babylon GlowLayer in Dusk!)
        const glowMat = new BABYLON.PBRMaterial(`${name}_glow_${side}`, scene);
        glowMat.albedoColor = BABYLON.Color3.FromHexString('#2c180e');
        glowMat.emissiveColor = new BABYLON.Color3(1.0, 0.68, 0.26);
        glowMat.emissiveIntensity = 0.12;
        glowMat.roughness = 0.5;
        emissiveWindowMats.push(glowMat);

        const dp = BABYLON.MeshBuilder.CreatePlane(`${name}_di_${side}`, { width: 0.95, height: 1.45 }, scene);
        dp.material = glowMat;
        dp.parent = cg;
        dp.position.set(0, curY + 0.85, -(coreW * 0.5 + 0.15));
      }
    }

    const roofW = coreW * (t === 0 ? 1.82 : 1.76);
    const roofTopW = coreW * 0.72;
    const roofH = 1.48 * Math.pow(0.88, t);

    // Angled Tundal wooden struts
    for (let side = 0; side < 4; side++) {
      const sg = new BABYLON.TransformNode(`${name}_stut_${t}_${side}`, scene);
      sg.parent = root;
      sg.rotation.y = (side * Math.PI) / 2;
      const strutCount = t === 0 ? 4 : 3;
      for (let k = 0; k < strutCount; k++) {
        const sx = ((k + 0.5) / strutCount - 0.5) * coreW * 0.85;
        const strut = makeBox(
          `${name}_str_${t}_${side}_${k}`,
          0.11,
          1.25,
          0.14,
          darkWoodMat,
          sg,
          sx,
          curY + storyH - 0.32,
          -(coreW * 0.5 + 0.45),
          scene
        );
        strut.rotation.x = -0.62;
      }
    }

    // Flared Pagoda Roof Tier with upturned corners!
    const roof = createBabylonPagodaRoof(`${name}_rf_${t}`, scene, roofW, roofW, roofTopW, roofTopW, roofH, 0.28);
    roof.material = activeRoofMat;
    roof.parent = root;
    roof.position.y = curY + storyH - 0.28;
    roof.receiveShadows = true;
    csm.addShadowCaster(roof, false);
    reflectMeshes.push(roof);

    for (const cx of [-1, 1]) {
      for (const cz of [-1, 1]) {
        makeCyl(`${name}_bl_${t}_${cx}_${cz}`, 0, 0.22, 0.24, 6, goldMat, root, cx * roofW * 0.48, curY + storyH - 0.18, cz * roofW * 0.48, scene);
      }
    }

    curY += storyH + roofH * 0.58;
  }

  // Golden Gajur Spire
  makeCyl(`${name}_spb`, 0.9, 1.3, 0.45, 12, goldMat, root, 0, curY + 0.48, 0, scene, csm);
  const spire = makeCyl(`${name}_spc`, 0, 0.72, 1.45, 12, goldMat, root, 0, curY + 1.4, 0, scene, csm);
  reflectMeshes.push(spire);
  const orb = BABYLON.MeshBuilder.CreateSphere(`${name}_spo`, { diameter: 0.4, segments: 10 }, scene);
  orb.material = goldMat;
  orb.parent = root;
  orb.position.y = curY + 2.15;

  root.scaling.setAll(scale);
  return root;
}

/**
 * Builds an authentic Multi-Story Newari Brick/Plaster House with Sanjhyal Balcony & Market Stall
 */
function buildNewariHouse(name, scene, mats, csm, opts, emissiveWindowMats, reflectMeshes) {
  const {
    width = 5.4,
    depth = 4.2,
    stories = 3,
    whiteUpper = false,
    hasBalcony = true,
    hasAwning = false,
    awningColor = '#e2cca3',
  } = opts;

  const root = new BABYLON.TransformNode(name, scene);
  const { brickMat, plasterMat, roofMat, darkWoodMat, woodMat, windowMat, stoneMat, potMat } = mats;
  const storyH = 2.05;
  const totalH = stories * storyH;

  // Clean Protruding Stone Foundation Plinth Collar (NO cluttered LEGO corner quoin blocks!)
  makeBox(`${name}_fnd`, width + 0.36, 3.6, depth + 0.36, stoneMat, root, 0, -1.75, 0, scene);
  makeBox(`${name}_curb`, width + 0.24, 0.24, depth + 0.24, stoneMat, root, 0, 0.12, 0, scene, csm);

  for (let s = 0; s < stories; s++) {
    const mat = whiteUpper && s >= stories - 1 ? plasterMat : brickMat;
    const b = makeBox(`${name}_b${s}`, width, storyH, depth, mat, root, 0, s * storyH + storyH * 0.5, 0, scene, csm);
    if (s === 0) reflectMeshes.push(b);
    // Clean carved dark-timber horizontal belt separating stories
    makeBox(`${name}_belt${s}`, width + 0.18, 0.14, depth + 0.18, darkWoodMat, root, 0, (s + 1) * storyH, 0, scene, csm);
  }

  // Row of projecting timber roof rafter tails (Kadal) under eaves casting sawtooth shadows!
  const rafterCount = Math.max(5, Math.floor(width * 1.45));
  for (let r = 0; r < rafterCount; r++) {
    const rx = -width * 0.46 + (r / (rafterCount - 1)) * width * 0.92;
    makeBox(`${name}_raf_${r}`, 0.12, 0.14, depth + 0.85, darkWoodMat, root, rx, totalH - 0.12, 0, scene, csm);
  }

  // Front (-Z faces South toward viewer!) recessed timber doorway with chunky lintel & columns
  makeBox(`${name}_door`, 1.15, 1.65, 0.24, darkWoodMat, root, 0, 0.85, -(depth * 0.5 + 0.05), scene, csm);
  makeBox(`${name}_dlint`, 1.65, 0.2, 0.36, darkWoodMat, root, 0, 1.72, -(depth * 0.5 + 0.12), scene, csm);
  for (const px of [-width * 0.35, -width * 0.14, width * 0.14, width * 0.35]) {
    makeBox(`${name}_col_${px}`, 0.2, storyH - 0.15, 0.28, darkWoodMat, root, px, storyH * 0.5, -(depth * 0.5 + 0.12), scene, csm);
  }

  for (let s = 1; s < stories; s++) {
    const wy = s * storyH + storyH * 0.52;
    if (hasBalcony && s === stories - 1) {
      const balcW = width * 0.74;
      // Projecting Sanjhyal carved balcony with deep shadow eaves, sill & vertical mullions!
      makeBox(`${name}_balc`, balcW, 1.32, 0.68, darkWoodMat, root, 0, wy - 0.05, -(depth * 0.5 + 0.32), scene, csm);
      makeBox(`${name}_bsill`, balcW + 0.34, 0.16, 0.88, darkWoodMat, root, 0, wy - 0.74, -(depth * 0.5 + 0.38), scene, csm);
      makeBox(`${name}_bhead`, balcW + 0.38, 0.18, 0.92, darkWoodMat, root, 0, wy + 0.66, -(depth * 0.5 + 0.4), scene, csm);

      const pane = BABYLON.MeshBuilder.CreatePlane(`${name}_lat`, { width: balcW - 0.22, height: 1.02 }, scene);
      pane.material = windowMat;
      pane.parent = root;
      pane.position.set(0, wy, -(depth * 0.5 + 0.67));

      // 3D Carved Timber Mullion Bars across the Sanjhyal bay for genuine physical depth!
      for (const mx of [-balcW * 0.18, balcW * 0.18]) {
        makeBox(`${name}_bmul_${mx}`, 0.11, 1.15, 0.16, darkWoodMat, root, mx, wy, -(depth * 0.5 + 0.68), scene, csm);
      }
      // Cozy Townscaper windowsill terracotta flower pots on balcony ledge!
      for (const fpx of [-balcW * 0.32, balcW * 0.32]) {
        makeCyl(`${name}_fpot_${fpx}`, 0.22, 0.16, 0.22, 7, potMat, root, fpx, wy - 0.56, -(depth * 0.5 + 0.72), scene);
      }

      const gMat = new BABYLON.PBRMaterial(`${name}_wglow`, scene);
      gMat.albedoColor = BABYLON.Color3.FromHexString('#2c1b10');
      gMat.emissiveColor = new BABYLON.Color3(1.0, 0.68, 0.28);
      gMat.emissiveIntensity = 0.1;
      gMat.alpha = 0.55;
      emissiveWindowMats.push(gMat);

      const gPane = BABYLON.MeshBuilder.CreatePlane(`${name}_gp`, { width: balcW - 0.34, height: 0.86 }, scene);
      gPane.material = gMat;
      gPane.parent = root;
      gPane.position.set(0, wy, -(depth * 0.5 + 0.68));
    } else {
      // Deep 3D Carved Townscaper/Newari Window Casements (protruding lintel, sill, jambs & mullion!)
      for (const side of [-1, 1]) {
        for (const wx of [-width * 0.24, width * 0.24]) {
          const wz = side * (depth * 0.5 + 0.08);
          makeBox(`${name}_wf_${s}_${side}_${wx}`, 1.16, 1.08, 0.22, darkWoodMat, root, wx, wy, wz, scene, csm);
          // Protruding carved wooden windowsill & overhanging header lintel!
          makeBox(`${name}_ws_${s}_${side}_${wx}`, 1.4, 0.13, 0.36, darkWoodMat, root, wx, wy - 0.56, side * (depth * 0.5 + 0.14), scene, csm);
          makeBox(`${name}_wh_${s}_${side}_${wx}`, 1.48, 0.15, 0.38, darkWoodMat, root, wx, wy + 0.58, side * (depth * 0.5 + 0.15), scene, csm);
          // 3D Center mullion bar
          makeBox(`${name}_wm_${s}_${side}_${wx}`, 0.08, 0.96, 0.12, darkWoodMat, root, wx, wy, side * (depth * 0.5 + 0.21), scene);

          const wp = BABYLON.MeshBuilder.CreatePlane(`${name}_wp_${s}_${side}_${wx}`, { width: 0.88, height: 0.82 }, scene);
          wp.material = windowMat;
          wp.parent = root;
          wp.position.set(wx, wy, side * (depth * 0.5 + 0.2));
          if (side > 0) wp.rotation.y = Math.PI;
        }
      }
    }
  }

  // Overhanging Terracotta Roof
  const roofH = 1.65;
  const roof = createBabylonPagodaRoof(`${name}_rf`, scene, width + 1.45, depth + 1.45, width * 0.55, 0.25, roofH, 0.09);
  roof.material = roofMat;
  roof.parent = root;
  roof.position.y = totalH - 0.05;
  roof.receiveShadows = true;
  csm.addShadowCaster(roof, false);
  reflectMeshes.push(roof);

  makeBox(`${name}_ridge`, width * 0.58, 0.22, 0.32, darkWoodMat, root, 0, totalH + roofH - 0.04, 0, scene);

  if (hasAwning) {
    const aMat = new BABYLON.PBRMaterial(`${name}_awnMat`, scene);
    aMat.albedoColor = BABYLON.Color3.FromHexString(awningColor);
    aMat.roughness = 0.9;
    const stallW = width * 0.52;
    const stallZ = -(depth * 0.5 + 0.95);

    const cloth = makeBox(`${name}_awn`, stallW, 0.06, 1.65, aMat, root, width * 0.15, 2.05, stallZ, scene, csm);
    cloth.rotation.x = -0.28;

    for (const px of [width * 0.15 - stallW * 0.45, width * 0.15 + stallW * 0.45]) {
      makeCyl(`${name}_ap_${px}`, 0.1, 0.1, 1.9, 6, darkWoodMat, root, px, 0.95, stallZ - 0.72, scene);
    }
    makeBox(`${name}_tbl`, stallW * 0.85, 0.72, 0.78, woodMat, root, width * 0.15, 0.36, stallZ - 0.15, scene, csm);

    const basketCols = ['#e08b2c', '#cc422d', '#7da83c'];
    basketCols.forEach((col, b) => {
      const bm = new BABYLON.PBRMaterial(`${name}_bk_${b}`, scene);
      bm.albedoColor = BABYLON.Color3.FromHexString(col);
      bm.roughness = 0.85;
      makeCyl(`${name}_bkm_${b}`, 0.48, 0.36, 0.22, 8, bm, root, width * 0.15 + (b - 1) * 0.62, 0.82, stallZ - 0.18, scene);
    });

    for (let k = 0; k < 2; k++) {
      const pot = BABYLON.MeshBuilder.CreateSphere(`${name}_pot_${k}`, { diameter: 0.52 - k * 0.1, segments: 10 }, scene);
      pot.material = potMat;
      pot.parent = root;
      pot.scaling.set(1, 1.15, 1);
      pot.position.set(-width * 0.34 + k * 0.46, 0.28, -(depth * 0.5 + 0.55));
    }
  }

  return root;
}

/**
 * Builds the Himalayan Cable Suspension Bridge across the gorge!
 */
function buildSuspensionBridge(scene, mats, csm, startVec, endVec, reflectMeshes) {
  const root = new BABYLON.TransformNode('SuspensionBridge', scene);
  const { darkWoodMat, brightPlankMat, stoneMat, cableMat } = mats;

  const span = BABYLON.Vector3.Distance(startVec, endVec);
  const dir = endVec.subtract(startVec).normalize();
  const angleY = Math.atan2(dir.x, dir.z);

  root.position.copyFrom(startVec);
  root.rotation.y = angleY;

  const width = 2.05;
  const sag = 1.15;
  const pylonH = 3.1;

  for (const zPos of [0, span]) {
    makeBox(`sb_base_${zPos}`, width + 0.9, 2.8, 1.3, stoneMat, root, 0, -1.2, zPos, scene);
    for (const side of [-1, 1]) {
      makeBox(`sb_post_${zPos}_${side}`, 0.28, pylonH, 0.28, darkWoodMat, root, side * (width * 0.5 + 0.14), pylonH * 0.5 - 0.1, zPos, scene, csm);
    }
    makeBox(`sb_cb_${zPos}`, width + 0.75, 0.22, 0.24, darkWoodMat, root, 0, pylonH - 0.35, zPos, scene);
  }

  const plankCount = Math.floor(span * 2.2);
  for (let i = 0; i <= plankCount; i++) {
    const t = i / plankCount;
    const yDip = -Math.sin(t * Math.PI) * sag + (endVec.y - startVec.y) * t;
    const pl = makeBox(`sb_pl_${i}`, width, 0.18, 0.38, brightPlankMat, root, 0, yDip, t * span, scene, csm);
    if (i % 4 === 0) reflectMeshes.push(pl);
  }

  for (const side of [-1, 1]) {
    const sx = side * (width * 0.5 + 0.12);
    const topPts = [];
    const railPts = [];
    for (let s = 0; s <= 24; s++) {
      const t = s / 24;
      const yOff = (endVec.y - startVec.y) * t;
      const cat = Math.sin(t * Math.PI);
      topPts.push(new BABYLON.Vector3(sx, pylonH - 0.35 - cat * 1.9 + yOff, t * span));
      railPts.push(new BABYLON.Vector3(sx, 1.05 - cat * sag + yOff, t * span));
    }
    const c1 = BABYLON.MeshBuilder.CreateTube(`sb_c1_${side}`, { path: topPts, radius: 0.055, tessellation: 6 }, scene);
    c1.material = cableMat;
    c1.parent = root;

    const c2 = BABYLON.MeshBuilder.CreateTube(`sb_c2_${side}`, { path: railPts, radius: 0.035, tessellation: 5 }, scene);
    c2.material = cableMat;
    c2.parent = root;

    for (let h = 1; h < 14; h++) {
      const t = h / 14;
      const cat = Math.sin(t * Math.PI);
      const yOff = (endVec.y - startVec.y) * t;
      const topY = pylonH - 0.35 - cat * 1.9 + yOff;
      const deckY = -cat * sag + yOff;
      const hLen = Math.max(0.4, topY - deckY);
      makeCyl(`sb_h_${side}_${h}`, 0.045, 0.045, hLen, 4, cableMat, root, sx, deckY + hLen * 0.5, t * span, scene);
    }
  }

  return root;
}

/**
 * Builds the Curved Stone Arch Bridge spanning the upper turquoise gorge!
 */
function buildStoneArchBridge(scene, mats, csm, pos, rotY, span, reflectMeshes) {
  const root = new BABYLON.TransformNode('StoneArchBridge', scene);
  root.position.copyFrom(pos);
  root.rotation.y = rotY;
  const width = 2.8;
  const segments = 14;

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const x = (t - 0.5) * span;
    const archY = Math.sin(t * Math.PI) * 2.15;
    const nextT = Math.min(1, (i + 1) / segments);
    const slope = Math.atan2(Math.sin(nextT * Math.PI) * 2.15 - archY, (nextT - t) * span || 0.5);

    const b = makeBox(`ab_b_${i}`, span / segments + 0.25, 0.55, width, mats.stoneMat, root, x, archY, 0, scene, csm);
    b.rotation.z = slope * 0.7;
    if (i % 3 === 0) reflectMeshes.push(b);

    for (const pz of [-width * 0.45, width * 0.45]) {
      const w = makeBox(`ab_w_${i}_${pz}`, span / segments + 0.22, 0.78, 0.28, mats.stoneMat, root, x, archY + 0.58, pz, scene, csm);
      w.rotation.z = slope * 0.7;
    }
  }
  for (const sx of [-span * 0.48, span * 0.48]) {
    makeBox(`ab_a_${sx}`, 2.2, 4.2, width + 0.4, mats.stoneMat, root, sx, -1.8, 0, scene, csm);
  }
  return root;
}

/**
 * Builds a Stilted Thatched-Roof Tharu Hut (Terai Lowlands!)
 */
function buildTeraiHut(name, scene, mats, csm, scale, reflectMeshes) {
  const root = new BABYLON.TransformNode(name, scene);
  const { woodMat, darkWoodMat, thatchMat, bambooWallMat } = mats;
  const stiltH = 1.65, w = 3.8, d = 3.2;

  for (const sx of [-w * 0.45, 0, w * 0.45]) {
    for (const sz of [-d * 0.45, d * 0.45]) {
      makeCyl(`${name}_st_${sx}_${sz}`, 0.22, 0.26, stiltH + 1.6, 6, darkWoodMat, root, sx, stiltH * 0.5 - 0.8, sz, scene, csm);
    }
  }
  makeBox(`${name}_deck`, w + 0.5, 0.18, d + 1.1, woodMat, root, 0, stiltH, -0.3, scene, csm);
  const cab = makeBox(`${name}_cab`, w - 0.3, 2.0, d - 0.4, bambooWallMat, root, 0, stiltH + 1.05, 0.15, scene, csm);
  reflectMeshes.push(cab);
  makeBox(`${name}_dr`, 0.85, 1.45, 0.12, darkWoodMat, root, 0, stiltH + 0.78, -(d * 0.5 - 0.32), scene);

  const roof = createBabylonPagodaRoof(`${name}_rf`, scene, w + 1.5, d + 1.8, w * 0.58, 0.25, 1.9, 0.04);
  roof.material = thatchMat;
  roof.parent = root;
  roof.position.set(0, stiltH + 1.9, -0.1);
  roof.receiveShadows = true;
  csm.addShadowCaster(roof, false);
  reflectMeshes.push(roof);

  // Front wooden ladder
  for (const lx of [-0.32, 0.32]) {
    const rail = makeCyl(`${name}_lr_${lx}`, 0.09, 0.09, 2.1, 5, darkWoodMat, root, lx, stiltH * 0.48, -(d * 0.5 + 1.1), scene);
    rail.rotation.x = 0.45;
  }
  for (let r = 0; r < 5; r++) {
    const rung = makeCyl(`${name}_rg_${r}`, 0.07, 0.07, 0.68, 5, woodMat, root, 0, 0.25 + r * 0.34, -(d * 0.5 + 1.38 - r * 0.15), scene);
    rung.rotation.z = Math.PI / 2;
  }
  makeBox(`${name}_crt`, 0.75, 0.62, 0.75, woodMat, root, w * 0.55, 0.31, -d * 0.3, scene, csm);

  root.scaling.setAll(scale);
  return root;
}

/**
 * Builds a Wooden Wildlife Watchtower (Terai Lowlands!)
 */
function buildWatchtower(name, scene, mats, csm, height, reflectMeshes) {
  const root = new BABYLON.TransformNode(name, scene);
  const { darkWoodMat, woodMat, thatchMat } = mats;
  const bHalf = 1.25, tHalf = 0.88;

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const start = new BABYLON.Vector3(sx * bHalf, -0.8, sz * bHalf);
      const end = new BABYLON.Vector3(sx * tHalf, height, sz * tHalf);
      const leg = BABYLON.MeshBuilder.CreateTube(
        `${name}_leg_${sx}_${sz}`,
        { path: [start, end], radius: 0.1, tessellation: 6 },
        scene
      );
      leg.material = darkWoodMat;
      leg.parent = root;
      csm.addShadowCaster(leg, false);
    }
  }

  for (const f of [0.35, 0.68]) {
    const y = height * f;
    const r = bHalf + (tHalf - bHalf) * f;
    for (let s = 0; s < 4; s++) {
      const a = (s * Math.PI) / 2;
      const bar = makeBox(`${name}_b_${f}_${s}`, r * 2, 0.1, 0.1, woodMat, root, Math.sin(a) * r, y, Math.cos(a) * r, scene);
      bar.rotation.y = a;
    }
  }

  makeBox(`${name}_dk`, 2.3, 0.18, 2.3, woodMat, root, 0, height, 0, scene, csm);
  for (const sx of [-1.05, 1.05]) {
    for (const sz of [-1.05, 1.05]) {
      makeBox(`${name}_p_${sx}_${sz}`, 0.11, 1.85, 0.11, darkWoodMat, root, sx, height + 0.92, sz, scene);
    }
  }
  for (let s = 0; s < 4; s++) {
    const a = (s * Math.PI) / 2;
    const rl = makeBox(`${name}_rl_${s}`, 2.2, 0.09, 0.09, darkWoodMat, root, Math.sin(a) * 1.05, height + 0.9, Math.cos(a) * 1.05, scene);
    rl.rotation.y = a;
  }

  const roof = makeCyl(`${name}_rf`, 0, 3.8, 1.25, 4, thatchMat, root, 0, height + 2.35, 0, scene, csm);
  roof.rotation.y = Math.PI / 4;
  reflectMeshes.push(roof);

  return root;
}

/**
 * Vicente Lucendo (Summer Afternoon) Ghibli Foliage Technique:
 * Overrides leaf-card vertex normals so they radiate SMOOTHLY OUTWARD from the canopy center
 * (with upward sky bias), turning intersecting planes into a soft, sunlit painterly cloud dome!
 */
function createFoliageCluster(name, scene, material, radius, parent, x, y, z, csm) {
  const grp = new BABYLON.TransformNode(name, scene);
  grp.parent = parent;
  grp.position.set(x, y, z);

  const angles = [
    [0.15, 0, 0.1],
    [-0.22, Math.PI / 3, -0.15],
    [0.2, (2 * Math.PI) / 3, 0.12],
    [Math.PI / 2 - 0.25, 0.4, 0],
  ];
  angles.forEach(([rx, ry, rz], i) => {
    const p = BABYLON.MeshBuilder.CreatePlane(`${name}_p${i}`, { size: radius, updatable: true }, scene);
    // Compute radial spherical normals pointing outward from the cluster center + gentle upward sky bias!
    const pos = p.getVerticesData(BABYLON.VertexBuffer.PositionKind);
    const nrm = new Float32Array(pos.length);
    for (let v = 0; v < pos.length; v += 3) {
      const vx = pos[v], vy = pos[v + 1] + radius * 0.35, vz = pos[v + 2];
      const len = Math.hypot(vx, vy, vz) || 1;
      nrm[v] = vx / len;
      nrm[v + 1] = vy / len;
      nrm[v + 2] = vz / len;
    }
    p.updateVerticesData(BABYLON.VertexBuffer.NormalKind, nrm);
    p.material = material;
    p.parent = grp;
    p.rotation.set(rx, ry, rz);
    p.receiveShadows = true;
    if (csm && i < 2) csm.addShadowCaster(p, false);
  });
  return grp;
}

/**
 * Anatomically Lofted Greater One-Horned Indian/Nepali Rhinoceros (Rhinoceros unicornis)
 * Uses multi-station anatomical spine-ribbon lofting, distinct riveted dermal armor folds,
 * jointed 4-leg anatomy with broad 3-toed hooves, cupped ears, brow ridges, dark glossy eyes,
 * and a sweeping curved dark keratin horn!
 */
function buildRhino(name, scene, mats, csm, scale, reflectMeshes) {
  const root = new BABYLON.TransformNode(name, scene);
  const { rhinoHideMat, rhinoFoldMat, rhinoHornMat, rhinoEyeMat } = mats;

  // 1. Anatomically lofted torso along X-axis (tail -> rump -> barrel belly -> shoulder hump -> neck)
  // Each station: [x, centerY, halfWidthZ, halfHeightY, topBias]
  const bodyStations = [
    [-1.48, 1.24, 0.14, 0.16, 0.0],  // tail root
    [-1.34, 1.32, 0.44, 0.42, 0.06], // rear rump curve
    [-1.08, 1.38, 0.68, 0.64, 0.12], // high muscular haunch
    [-0.78, 1.36, 0.74, 0.72, 0.08], // hip armor crease
    [-0.32, 1.30, 0.84, 0.80, 0.02], // deep barrel belly mid
    [0.24, 1.34, 0.82, 0.82, 0.08],  // ribcage forward
    [0.68, 1.44, 0.76, 0.84, 0.18],  // prominent muscular shoulder hump!
    [0.98, 1.38, 0.62, 0.68, 0.12],  // heavy armor neck fold
    [1.22, 1.30, 0.44, 0.48, 0.04],  // neck collar joining head
  ];

  const ringSegs = 20;
  const bodyPaths = [];
  for (const [sx, sy, wz, hy, topBias] of bodyStations) {
    const ring = [];
    for (let k = 0; k <= ringSegs; k++) {
      const a = (k / ringSegs) * Math.PI * 2;
      const ca = Math.cos(a); // +1 top, -1 belly
      const sa = Math.sin(a); // left/right
      // Flatter dorsal spine ridge + rounded deep belly
      const yOff = ca * hy + (ca > 0 ? topBias * ca : 0);
      const zOff = sa * wz * (ca > 0 ? 0.92 : 1.04);
      ring.push(new BABYLON.Vector3(sx, sy + yOff, zOff));
    }
    bodyPaths.push(ring);
  }
  const torso = BABYLON.MeshBuilder.CreateRibbon(
    `${name}_torso`,
    { pathArray: bodyPaths, closePath: true, sideOrientation: BABYLON.Mesh.DOUBLESIDE },
    scene
  );
  torso.material = rhinoHideMat;
  torso.parent = root;
  torso.receiveShadows = true;
  csm.addShadowCaster(torso, false);
  reflectMeshes.push(torso);

  // Distinctive Greater One-Horned Rhino raised skin armor folds (shoulder & haunch shields!)
  for (const [fx, fy, fr, fz] of [
    [0.86, 1.34, 0.66, 0.66],   // heavy neck armor fold
    [0.36, 1.32, 0.81, 0.82],   // shoulder plate seam
    [-0.64, 1.32, 0.74, 0.75],  // haunch plate seam
  ]) {
    const fold = BABYLON.MeshBuilder.CreateTorus(
      `${name}_fld_${fx}`,
      { diameter: fr * 2, thickness: 0.085, tessellation: 20 },
      scene
    );
    fold.material = rhinoFoldMat;
    fold.parent = root;
    fold.position.set(fx, fy, 0);
    fold.rotation.z = Math.PI / 2;
    fold.scaling.set(1.04, 1.0, fz / fr);
  }

  // 2. Anatomically lofted Head Group (heavy jaw, concave forehead saddle, prehensile lip, horn, eyes, ears)
  const headGroup = new BABYLON.TransformNode(`${name}_hd`, scene);
  headGroup.parent = root;
  headGroup.position.set(1.12, 1.28, 0);

  const headStations = [
    [0.0, 0.04, 0.42, 0.44],   // occiput
    [0.24, 0.02, 0.40, 0.42],  // heavy cheek / jaw
    [0.52, -0.10, 0.33, 0.34], // brow / eye socket bridge
    [0.82, -0.22, 0.25, 0.26], // nasal bridge (horn base)
    [1.06, -0.32, 0.20, 0.20], // broad square snout
    [1.18, -0.38, 0.11, 0.12], // prehensile upper lip tip!
  ];
  const headPaths = [];
  for (const [hx, hy, hw, hh] of headStations) {
    const ring = [];
    for (let k = 0; k <= 16; k++) {
      const a = (k / 16) * Math.PI * 2;
      ring.push(new BABYLON.Vector3(hx, hy + Math.cos(a) * hh, Math.sin(a) * hw));
    }
    headPaths.push(ring);
  }
  const headMesh = BABYLON.MeshBuilder.CreateRibbon(
    `${name}_head`,
    { pathArray: headPaths, closePath: true, sideOrientation: BABYLON.Mesh.DOUBLESIDE },
    scene
  );
  headMesh.material = rhinoHideMat;
  headMesh.parent = headGroup;
  csm.addShadowCaster(headMesh, false);
  reflectMeshes.push(headMesh);

  // Curved dark keratin single horn sweeping upward from nasal bridge!
  const hornCurve = [
    new BABYLON.Vector3(0.84, -0.02, 0),
    new BABYLON.Vector3(0.92, 0.18, 0),
    new BABYLON.Vector3(0.91, 0.38, 0),
    new BABYLON.Vector3(0.86, 0.56, 0),
  ];
  const horn = BABYLON.MeshBuilder.CreateTube(
    `${name}_horn`,
    {
      path: hornCurve,
      radiusFunction: (i) => [0.115, 0.085, 0.05, 0.015][i] || 0.02,
      tessellation: 12,
      cap: BABYLON.Mesh.CAP_END,
    },
    scene
  );
  horn.material = rhinoHornMat;
  horn.parent = headGroup;
  csm.addShadowCaster(horn, false);

  // Cupped tubular ears & glossy dark eyes under brow ridges
  for (const side of [-1, 1]) {
    const ear = makeCyl(`${name}_er_${side}`, 0.14, 0.08, 0.34, 8, rhinoFoldMat, headGroup, 0.12, 0.42, side * 0.28, scene);
    ear.rotation.set(side * 0.38, 0, -0.18);

    const eye = BABYLON.MeshBuilder.CreateSphere(`${name}_ey_${side}`, { diameter: 0.09, segments: 8 }, scene);
    eye.material = rhinoEyeMat;
    eye.parent = headGroup;
    eye.position.set(0.48, -0.04, side * 0.32);
  }

  // 3. Four Sturdy Jointed Anatomical Legs (Upper Thigh/Shoulder -> Knee -> Lower Shin -> Broad Foot!)
  const legConfigs = [
    { x: 0.64, z: -0.44, front: true },
    { x: 0.64, z: 0.44, front: true },
    { x: -0.84, z: -0.44, front: false },
    { x: -0.84, z: 0.44, front: false },
  ];
  legConfigs.forEach((lc, idx) => {
    const upper = makeCyl(`${name}_lu_${idx}`, 0.46, 0.34, 0.68, 12, rhinoHideMat, root, lc.x, 0.82, lc.z, scene, csm);
    upper.rotation.z = lc.front ? 0.08 : -0.14;
    const lower = makeCyl(`${name}_ll_${idx}`, 0.32, 0.3, 0.56, 12, rhinoFoldMat, root, lc.x + (lc.front ? 0.04 : -0.05), 0.34, lc.z, scene, csm);
    lower.rotation.z = lc.front ? -0.04 : 0.06;
    makeCyl(`${name}_ft_${idx}`, 0.32, 0.38, 0.14, 10, rhinoHornMat, root, lc.x + (lc.front ? 0.05 : -0.04), 0.07, lc.z, scene);
  });

  // Tapered tail hanging naturally behind rump
  const tail = makeCyl(`${name}_tl`, 0.08, 0.04, 0.58, 6, rhinoFoldMat, root, -1.52, 0.96, 0, scene);
  tail.rotation.z = 0.26;

  // Subtle translucent concentric water ripple (soft natural ring, NOT a harsh white donut!)
  const rippleMat = new BABYLON.StandardMaterial(`${name}_ripM`, scene);
  rippleMat.emissiveColor = new BABYLON.Color3(0.82, 0.92, 0.95);
  rippleMat.disableLighting = true;
  rippleMat.alpha = 0.26;
  rippleMat.backFaceCulling = false;

  const ripple = BABYLON.MeshBuilder.CreateTorus(
    `${name}_rip`,
    { diameter: 3.3, thickness: 0.07, tessellation: 32 },
    scene
  );
  ripple.material = rippleMat;
  ripple.parent = root;
  ripple.scaling.set(1.15, 0.08, 0.92);
  ripple.position.y = 0.3;

  root.scaling.setAll(scale);
  return { root, headGroup, ripple, rippleMat };
}

/**
 * Main Babylon.js World Populator — builds ALL architecture, bridges, organic foliage,
 * wildlife, soaring eagles, and volumetric cumulus cloud banks!
 */
export async function buildBabylonWorldObjects(scene, tex, mats, csm, glowLayer) {
  const animatedPrayerFlags = [];
  const emissiveWindowMats = [];
  const emissiveLanternMats = [];
  const reflectMeshes = [];
  const rhinos = [];
  const birds = [];
  const clouds = [];
  const rand = mulberry32(2026);

  // 1. BOUDHANATH STUPA & SHRINE PAVILION
  const stupa = buildBoudhanathStupa(scene, mats, csm, animatedPrayerFlags, reflectMeshes);
  stupa.position.set(-15.5, getTerrainHeight(-15.5, -10.5) - 0.1, 10.5);
  stupa.rotation.y = -0.22;

  // Small shrine pavilion
  {
    const sh = new BABYLON.TransformNode('ShrinePavilion', scene);
    sh.position.set(-8.6, getTerrainHeight(-8.6, -2.5) - 0.1, 2.5);
    sh.rotation.y = -0.3;
    makeBox('sh_pl', 2.8, 0.9, 2.8, mats.stoneMat, sh, 0, 0.45, 0, scene, csm);
    for (const sx of [-1.05, 1.05]) {
      for (const sz of [-1.05, 1.05]) {
        makeBox(`sh_c_${sx}_${sz}`, 0.18, 1.9, 0.18, mats.darkWoodMat, sh, sx, 1.85, sz, scene);
      }
    }
    const stat = BABYLON.MeshBuilder.CreateSphere('sh_stat', { diameter: 0.95, segments: 10 }, scene);
    stat.material = mats.stoneMat;
    stat.parent = sh;
    stat.scaling.set(0.95, 1.35, 0.85);
    stat.position.y = 1.45;
    const rf = createBabylonPagodaRoof('sh_rf', scene, 3.4, 3.4, 0.6, 0.6, 1.15, 0.22);
    rf.material = mats.roofMat;
    rf.parent = sh;
    rf.position.y = 2.7;
    csm.addShadowCaster(rf, false);
    makeCyl('sh_tip', 0, 0.32, 0.55, 8, mats.goldMat, sh, 0, 4.05, 0, scene);
  }

  // 2. PAGODA TEMPLES (3-Tiered Center, 2-Tiered Golden Foreground, 2-Tiered North, 4-Tiered Back)
  const mainPagoda = buildPagodaTemple('MainPagoda', scene, mats, csm, {
    tiers: 3, goldRoof: false, plinthSteps: 4, baseWidth: 6.4, scale: 1.02,
  }, emissiveWindowMats, reflectMeshes);
  mainPagoda.position.set(-0.5, getTerrainHeight(-0.5, -4.5) - 0.15, 4.5);
  mainPagoda.rotation.y = -0.16;

  const goldenTemple = buildPagodaTemple('GoldenTemple', scene, mats, csm, {
    tiers: 2, goldRoof: true, plinthSteps: 4, baseWidth: 6.6, scale: 1.06,
  }, emissiveWindowMats, reflectMeshes);
  goldenTemple.position.set(29.5, getTerrainHeight(29.5, 21.0) - 0.15, -21.0);
  goldenTemple.rotation.y = 0.32;

  const northPagoda = buildPagodaTemple('NorthPagoda', scene, mats, csm, {
    tiers: 2, goldRoof: false, plinthSteps: 2, baseWidth: 4.8, scale: 0.92,
  }, emissiveWindowMats, reflectMeshes);
  northPagoda.position.set(10.5, getTerrainHeight(10.5, -15.5) - 0.25, 15.5);
  northPagoda.rotation.y = 0.2;

  const tallPagoda = buildPagodaTemple('TallPagoda', scene, mats, csm, {
    tiers: 4, goldRoof: false, plinthSteps: 2, baseWidth: 4.9, scale: 0.88,
  }, emissiveWindowMats, reflectMeshes);
  tallPagoda.position.set(-7.5, getTerrainHeight(-7.5, -24.5) - 0.2, 24.5);
  tallPagoda.rotation.y = -0.1;

  // 3. TIERED STONE PLAZAS, STAIRCASES, DHARA WATER SPOUT, CHAITYAS & LANTERNS
  const plazas = [
    { x: -15.5, z: -10.5, w: 18.5, d: 18.5, h: 1.8, yTop: 15.15, rot: 0.22 },
    { x: -0.5, z: -4.5, w: 13.5, d: 13.5, h: 2.2, yTop: 12.15, rot: 0.16 },
    { x: -3.2, z: 9.5, w: 15.0, d: 10.5, h: 2.5, yTop: 9.3, rot: 0.12 },
    { x: -1.5, z: 20.5, w: 15.5, d: 9.5, h: 2.8, yTop: 6.15, rot: 0.1 },
    { x: 29.5, z: 21.0, w: 16.0, d: 15.5, h: 2.2, yTop: 7.55, rot: -0.32 },
  ];
  plazas.forEach((p, idx) => {
    const m = makeBox(`plaza_${idx}`, p.w, p.h, p.d, mats.stoneMat, null, p.x, p.yTop - p.h * 0.5, -p.z, scene, csm);
    m.rotation.y = -p.rot;
  });

  function addStaircase(name, x, zCan, yBot, yTop, width, length, rotY) {
    const sg = new BABYLON.TransformNode(name, scene);
    sg.position.set(x, yBot, -zCan);
    sg.rotation.y = -rotY;
    const totalH = yTop - yBot;
    const steps = Math.max(5, Math.round(totalH * 3.4));
    for (let i = 0; i < steps; i++) {
      const t = i / steps;
      makeBox(`${name}_s${i}`, width, totalH / steps + 0.18, length / steps + 0.2, mats.stoneMat, sg, 0, t * totalH + (totalH / steps) * 0.5, -(0.5 - t) * length, scene, csm);
    }
    for (const bx of [-width * 0.5 - 0.2, width * 0.5 + 0.2]) {
      makeBox(`${name}_w_${bx}`, 0.36, totalH + 0.9, length + 0.4, mats.stoneMat, sg, bx, totalH * 0.5, 0, scene, csm);
    }
  }
  addStaircase('stair_stupa', -8.2, -7.2, 12.1, 15.2, 3.4, 4.2, -1.22);
  addStaircase('stair_mid', -1.2, 3.2, 9.3, 12.2, 3.8, 4.4, 0.14);
  addStaircase('stair_low', -1.8, 15.2, 6.1, 9.3, 4.0, 4.4, 0.1);
  addStaircase('stair_sw', -9.6, 22.8, 3.5, 6.2, 2.8, 3.6, -1.15);

  // Carved Mossy Stone Retaining Wall & Dhara Water Spout
  const dharaWall = makeBox('dharaWall', 4.2, 4.6, 2.4, mats.mossyStoneMat, null, 11.6, 6.8, -11.8, scene, csm);
  dharaWall.rotation.y = -0.35;
  const dharaSpout = makeBox('dharaSpout', 0.65, 0.45, 1.9, mats.stoneMat, null, 13.2, 7.6, -12.6, scene, csm);
  dharaSpout.rotation.y = -0.55;

  // 4. 19 NEWARI HERITAGE HOUSES & MARKET STALLS
  const houseSpecs = [
    { x: -8.6, z: 6.8, rot: 0.25, w: 5.2, d: 4.0, stories: 3, whiteUpper: false, hasBalcony: true, hasAwning: true, awningColor: '#e8d4ac' },
    { x: 4.2, z: 7.4, rot: -0.22, w: 5.6, d: 4.2, stories: 3, whiteUpper: false, hasBalcony: true, hasAwning: true, awningColor: '#d9a473' },
    { x: 8.8, z: 1.5, rot: -0.35, w: 5.0, d: 3.8, stories: 2, whiteUpper: true, hasBalcony: true, hasAwning: false },
    { x: 6.2, z: -7.2, rot: -0.15, w: 4.8, d: 3.8, stories: 3, whiteUpper: false, hasBalcony: false, hasAwning: false },
    { x: -11.5, z: 13.5, rot: 0.48, w: 5.0, d: 4.0, stories: 2, whiteUpper: false, hasBalcony: true, hasAwning: true, awningColor: '#e2c99b' },
    { x: -6.8, z: 18.8, rot: 0.18, w: 5.4, d: 4.0, stories: 3, whiteUpper: false, hasBalcony: true, hasAwning: true, awningColor: '#ebd9b4' },
    { x: 1.8, z: 18.2, rot: -0.18, w: 4.6, d: 3.8, stories: 2, whiteUpper: false, hasBalcony: true, hasAwning: true, awningColor: '#cfa172' },
    { x: -14.2, z: 2.8, rot: 0.55, w: 4.4, d: 3.6, stories: 2, whiteUpper: false, hasBalcony: false, hasAwning: false },
    { x: -2.2, z: -15.2, rot: 0.1, w: 5.2, d: 3.8, stories: 3, whiteUpper: true, hasBalcony: true, hasAwning: false },
    { x: 4.4, z: -16.2, rot: -0.15, w: 4.6, d: 3.6, stories: 2, whiteUpper: false, hasBalcony: false, hasAwning: false },
    { x: 38.8, z: 12.2, rot: -0.58, w: 5.6, d: 4.0, stories: 3, whiteUpper: true, hasBalcony: true, hasAwning: false },
    { x: 42.8, z: 19.2, rot: -0.72, w: 5.4, d: 4.0, stories: 3, whiteUpper: false, hasBalcony: true, hasAwning: true, awningColor: '#e4cea3' },
    { x: 35.8, z: 5.5, rot: -0.45, w: 4.8, d: 3.8, stories: 2, whiteUpper: true, hasBalcony: false, hasAwning: false },
    { x: 45.2, z: 27.0, rot: -0.85, w: 5.2, d: 4.0, stories: 2, whiteUpper: false, hasBalcony: true, hasAwning: false },
    { x: 34.5, z: -14.5, rot: -0.4, w: 3.8, d: 3.2, stories: 2, whiteUpper: true, hasBalcony: false, hasAwning: false },
    { x: 25.5, z: -34.5, rot: -0.2, w: 3.4, d: 2.8, stories: 1, whiteUpper: true, hasBalcony: false, hasAwning: false },
    { x: 49.5, z: -26.5, rot: -0.6, w: 3.6, d: 3.0, stories: 1, whiteUpper: true, hasBalcony: false, hasAwning: false },
    { x: -24.5, z: 12.5, rot: 0.72, w: 4.2, d: 3.4, stories: 2, whiteUpper: true, hasBalcony: false, hasAwning: false },
    { x: -21.0, z: 24.5, rot: 0.45, w: 4.5, d: 3.6, stories: 2, whiteUpper: true, hasBalcony: false, hasAwning: false },
  ];
  houseSpecs.forEach((hp, i) => {
    const h = buildNewariHouse(`house_${i}`, scene, mats, csm, {
      width: hp.w, depth: hp.d, stories: hp.stories, whiteUpper: hp.whiteUpper,
      hasBalcony: hp.hasBalcony, hasAwning: hp.hasAwning, awningColor: hp.awningColor,
    }, emissiveWindowMats, reflectMeshes);
    h.position.set(hp.x, getTerrainHeight(hp.x, hp.z) - 0.1, -hp.z);
    h.rotation.y = -hp.rot;
  });

  // Chaityas & Glowing Courtyard Lanterns
  const chaityas = [
    [5.8, 23.2, 1.15], [20.6, 26.8, 1.1], [24.4, 29.8, 1.25],
    [27.6, 31.2, 1.0], [-5.2, 12.8, 0.95], [2.5, 12.5, 0.9],
  ];
  chaityas.forEach(([x, z, s], i) => {
    const ch = buildMiniChaitya(`ch_${i}`, scene, mats.stoneMat, mats.goldMat, s, csm);
    ch.position.set(x, getTerrainHeight(x, z) - 0.05, -z);
  });

  const lanternCoords = [
    [-6.2, -2.5], [4.5, -2.0], [-4.5, 11.8], [2.5, 13.5],
    [-4.8, 22.8], [4.2, 20.5], [22.2, 22.2], [35.0, 17.5],
    [-11.0, -5.0], [-19.5, -5.5], [28.0, 28.5],
  ];
  lanternCoords.forEach(([lx, lz], i) => {
    const g = new BABYLON.TransformNode(`lamp_${i}`, scene);
    g.position.set(lx, getTerrainHeight(lx, lz) - 0.05, -lz);
    makeCyl(`lp_${i}`, 0.16, 0.26, 1.6, 6, mats.stoneMat, g, 0, 0.8, 0, scene, csm);

    const lm = new BABYLON.PBRMaterial(`lm_${i}`, scene);
    lm.albedoColor = new BABYLON.Color3(1.0, 0.9, 0.65);
    lm.emissiveColor = new BABYLON.Color3(1.0, 0.62, 0.22);
    lm.emissiveIntensity = 0.35;
    emissiveLanternMats.push(lm);

    makeBox(`lb_${i}`, 0.34, 0.38, 0.34, lm, g, 0, 1.78, 0, scene);
    const cap = makeCyl(`lc_${i}`, 0, 0.68, 0.26, 4, mats.darkWoodMat, g, 0, 2.08, 0, scene);
    cap.rotation.y = Math.PI / 4;
  });

  // 5. BRIDGES (Suspension Bridge, Stone Arch Bridge, Terai Footbridges)
  const suspStart = new BABYLON.Vector3(5.6, getTerrainHeight(5.6, 21.2) + 0.35, -21.2);
  const suspEnd = new BABYLON.Vector3(20.2, getTerrainHeight(20.2, 23.0) + 0.35, -23.0);
  buildSuspensionBridge(scene, mats, csm, suspStart, suspEnd, reflectMeshes);

  buildStoneArchBridge(scene, mats, csm, new BABYLON.Vector3(19.8, 10.1, 6.2), -0.14, 11.4, reflectMeshes);

  const addFootbridge = (name, x, y, zCan, rotY, len, wid) => {
    const bg = new BABYLON.TransformNode(name, scene);
    bg.position.set(x, y, -zCan);
    bg.rotation.y = -rotY;
    makeBox(`${name}_dk`, wid, 0.16, len, mats.woodMat, bg, 0, 0, 0, scene, csm);
    for (const sx of [-wid * 0.45, wid * 0.45]) {
      for (const sz of [-len * 0.42, 0, len * 0.42]) {
        makeBox(`${name}_p_${sx}_${sz}`, 0.11, 0.85, 0.11, mats.darkWoodMat, bg, sx, 0.42, sz, scene);
      }
      makeBox(`${name}_r_${sx}`, 0.08, 0.08, len * 0.9, mats.darkWoodMat, bg, sx, 0.78, 0, scene);
    }
  };
  addFootbridge('fb_terai1', -30.5, 1.35, 34.5, 1.4, 5.2, 1.5);
  addFootbridge('fb_terai2', -35.2, 1.3, 18.5, 1.25, 4.6, 1.4);

  // 6. TERAI VILLAGE HUTS & WATCHTOWERS (Dry Riverbanks!)
  const hutSpots = [
    { x: teraiRiverX(31) + 11.5, z: 31.0, rot: -0.65, s: 1.05 },
    { x: -24.5, z: 31.5, rot: -0.45, s: 0.96 },
    { x: teraiRiverX(19) - 11.8, z: 19.0, rot: 1.1, s: 0.95 },
    { x: teraiRiverX(-3) - 12.2, z: -3.0, rot: 0.85, s: 0.84 },
  ];
  hutSpots.forEach((h, i) => {
    const hut = buildTeraiHut(`hut_${i}`, scene, mats, csm, h.s, reflectMeshes);
    hut.position.set(h.x, getTerrainHeight(h.x, h.z), -h.z);
    hut.rotation.y = -h.rot;
  });

  const t1x = teraiRiverX(12.5) - 10.5;
  const tower1 = buildWatchtower('watchtower_1', scene, mats, csm, 6.4, reflectMeshes);
  tower1.position.set(t1x, getTerrainHeight(t1x, 12.5), -12.5);
  tower1.rotation.y = -0.45;

  const t2x = teraiRiverX(-6.0) - 10.8;
  const tower2 = buildWatchtower('watchtower_2', scene, mats, csm, 5.4, reflectMeshes);
  tower2.position.set(t2x, getTerrainHeight(t2x, -6.0), 6.0);
  tower2.rotation.y = -0.25;

  // 7. TWO HILLTOP WHITE STUPAS ALONG NORTHEAST MOUNTAIN RIDGE
  const addHilltopStupa = (name, x, zCan, s) => {
    const g = new BABYLON.TransformNode(name, scene);
    g.position.set(x, getTerrainHeight(x, zCan) - 0.1, -zCan);
    makeBox(`${name}_b`, 5.2, 1.8, 5.2, mats.stoneMat, g, 0, -0.3, 0, scene);
    makeBox(`${name}_p1`, 4.4, 0.7, 4.4, mats.plasterMat, g, 0, 0.95, 0, scene, csm);
    makeBox(`${name}_p2`, 3.4, 0.65, 3.4, mats.plasterMat, g, 0, 1.6, 0, scene, csm);
    const dm = BABYLON.MeshBuilder.CreateSphere(`${name}_dm`, { diameter: 2.9, segments: 18, slice: 0.56 }, scene);
    dm.material = mats.plasterMat;
    dm.parent = g;
    dm.position.y = 1.92;
    csm.addShadowCaster(dm, false);
    makeBox(`${name}_hm`, 0.85, 0.6, 0.85, mats.goldMat, g, 0, 3.5, 0, scene);
    makeCyl(`${name}_sp`, 0, 0.9, 1.75, 10, mats.goldMat, g, 0, 4.65, 0, scene, csm);
    g.scaling.setAll(s);
  };
  addHilltopStupa('ridgeStupa1', 44.5, -21.5, 1.15);
  addHilltopStupa('ridgeStupa2', 13.5, -43.0, 0.98);

  // 8. ORGANIC FLORA: BANYAN TREE, RHODODENDRONS, HIMALAYAN PINES, BROADLEAF & PALMS
  // Hero Banyan Tree with aerial roots
  {
    const bn = new BABYLON.TransformNode('HeroBanyan', scene);
    bn.position.set(-32.0, getTerrainHeight(-32.0, 22.0) - 0.1, -22.0);
    bn.scaling.setAll(1.28);
    makeCyl('bn_trunk', 1.3, 2.3, 3.8, 12, mats.barkMat, bn, 0, 1.85, 0, scene, csm);
    const limbs = [
      [-2.2, 4.1, -0.7, 3.6], [2.3, 4.3, 0.5, 3.8], [0.1, 5.2, -0.1, 4.2],
      [-0.6, 4.2, 2.0, 3.3], [1.0, 4.0, -2.1, 3.2], [-2.8, 3.6, 1.3, 2.8], [2.7, 3.7, -1.4, 2.9],
    ];
    limbs.forEach(([x, y, z, r], i) => {
      createFoliageCluster(`bn_cl_${i}`, scene, mats.leafMats[i % 2], r, bn, x, y + 0.7, z, csm);
      for (let v = 0; v < 4; v++) {
        const a = i * 1.6 + v * 1.55;
        makeCyl(`bn_rt_${i}_${v}`, 0.07, 0.11, 3.6, 5, mats.barkMat, bn, x + Math.cos(a) * r * 0.34, y - 1.5, z + Math.sin(a) * r * 0.34, scene);
      }
    });
  }

  // Blooming Crimson & Pink Rhododendrons
  const rhodos = [
    [38.5, 32.5, false, 1.35, true], [42.0, 30.2, false, 1.5, true], [35.0, 34.5, false, 1.2, true],
    [45.2, 33.8, true, 1.4, true], [31.5, 34.0, false, 1.1, true], [34.5, -6.5, false, 1.25, false],
    [48.0, -1.5, false, 1.35, false], [43.2, 2.5, true, 1.15, false], [-18.5, 22.5, true, 1.38, false],
    [-12.5, 27.5, false, 1.25, false], [-24.0, 18.0, true, 1.2, false], [-16.5, 29.5, true, 1.15, true],
    [-8.5, 28.5, false, 1.1, true], [-26.5, -12.5, true, 1.15, false],
  ];
  rhodos.forEach(([x, z, pink, s, isBush], idx) => {
    const g = new BABYLON.TransformNode(`rh_${idx}`, scene);
    g.position.set(x, getTerrainHeight(x, z) - 0.12, -z);
    g.rotation.y = rand() * Math.PI * 2;
    g.scaling.setAll(s);
    const by = isBush ? 0.75 : 2.1;
    if (!isBush) makeCyl(`rh_t_${idx}`, 0.28, 0.48, 2.1, 7, mats.barkMat, g, 0, 1.0, 0, scene, csm);
    const rMat = pink ? mats.rhodoPinkMat : mats.rhodoRedMat;
    createFoliageCluster(`rh_c0_${idx}`, scene, rMat, 2.45, g, 0, by + 0.55, 0, csm);
    createFoliageCluster(`rh_c1_${idx}`, scene, rMat, 1.85, g, -0.85, by + 0.25, 0.45, null);
    createFoliageCluster(`rh_c2_${idx}`, scene, rMat, 1.9, g, 0.85, by + 0.3, -0.35, null);
  });

  // Lush Himalayan Pine / Deodar Forests
  const buildPine = (name, x, zCan, s, mIdx) => {
    const g = new BABYLON.TransformNode(name, scene);
    g.position.set(x, getTerrainHeight(x, zCan) - 0.2, -zCan);
    g.rotation.y = rand() * Math.PI * 2;
    g.scaling.setAll(s);
    makeCyl(`${name}_tk`, 0.16, 0.48, 5.4, 7, mats.barkMat, g, 0, 2.7, 0, scene, csm);
    const pm = mats.pineMats[mIdx % mats.pineMats.length];
    const layers = [
      { y: 1.5, r: 2.6, count: 6, tilt: 0.96 },
      { y: 2.45, r: 2.2, count: 6, tilt: 0.9 },
      { y: 3.4, r: 1.75, count: 5, tilt: 0.82 },
      { y: 4.3, r: 1.25, count: 5, tilt: 0.7 },
    ];
    layers.forEach((L, li) => {
      for (let i = 0; i < L.count; i++) {
        const a = (i / L.count) * Math.PI * 2 + li * 0.55;
        const p = BABYLON.MeshBuilder.CreatePlane(`${name}_b_${li}_${i}`, { width: L.r * 0.95, height: L.r * 1.15 }, scene);
        p.material = pm;
        p.parent = g;
        p.position.set(Math.cos(a) * L.r * 0.34, L.y, Math.sin(a) * L.r * 0.34);
        p.rotation.y = -a + Math.PI / 2;
        p.rotation.x = L.tilt;
        if (li < 2 && i % 2 === 0) csm.addShadowCaster(p, false);
      }
    });
    for (let k = 0; k < 2; k++) {
      const tip = BABYLON.MeshBuilder.CreatePlane(`${name}_tip_${k}`, { width: 1.15, height: 1.55 }, scene);
      tip.material = pm;
      tip.parent = g;
      tip.position.y = 5.25;
      tip.rotation.y = (k * Math.PI) / 2;
    }
  };

  const pineZones = [
    { xMin: 30, xMax: 68, zMin: -46, zMax: -22, count: 40 },
    { xMin: 48, xMax: 74, zMin: -22, zMax: 8, count: 24 },
    { xMin: -2, xMax: 24, zMin: -54, zMax: -32, count: 20 },
    { xMin: -32, xMax: -10, zMin: -46, zMax: -24, count: 18 },
  ];
  let pCount = 0;
  for (const z of pineZones) {
    for (let i = 0; i < z.count; i++) {
      const x = z.xMin + rand() * (z.xMax - z.xMin);
      const zc = z.zMin + rand() * (z.zMax - z.zMin);
      if (Math.abs(x - gorgeX(zc)) < 7.5) continue;
      if (Math.hypot(x - 44.5, zc + 21.5) < 6.5) continue;
      if (Math.hypot(x - 13.5, zc + 43.0) < 6.5) continue;
      const y = getTerrainHeight(x, zc);
      if (y > 32 || y < 5) continue;
      buildPine(`pine_${pCount++}`, x, zc, 0.9 + rand() * 0.65, Math.floor(rand() * 2));
    }
  }

  // Broadleaf Valley & Terai Jungle Trees
  for (let i = 0; i < 66; i++) {
    let x, zc;
    if (i < 40) {
      x = -76 + rand() * 44;
      zc = -28 + rand() * 76;
      if (Math.abs(x - teraiRiverX(zc)) < 9.2) continue;
      if (zc > 4 && Math.abs(x - teraiStreamX(zc)) < 4.5) continue;
      if (Math.hypot(x + 32, zc - 22) < 7.0) continue;
    } else {
      x = -26 + rand() * 74;
      zc = -18 + rand() * 58;
      if (x > -22 && x < 12 && zc > -18 && zc < 23) continue;
      if (x > 21 && x < 44 && zc > 10 && zc < 30) continue;
      if (Math.abs(x - gorgeX(zc)) < 7.0) continue;
    }
    const y = getTerrainHeight(x, zc);
    if (y < 1.1 || y > 24) continue;
    const g = new BABYLON.TransformNode(`bl_${i}`, scene);
    g.position.set(x, y - 0.15, -zc);
    g.rotation.y = rand() * Math.PI * 2;
    g.scaling.setAll(0.85 + rand() * 0.65);
    makeCyl(`bl_t_${i}`, 0.32, 0.56, 2.4, 7, mats.barkMat, g, 0, 1.2, 0, scene, csm);
    const lm = mats.leafMats[Math.floor(rand() * mats.leafMats.length)];
    createFoliageCluster(`bl_c0_${i}`, scene, lm, 2.6, g, 0, 3.2, 0, csm);
    createFoliageCluster(`bl_c1_${i}`, scene, lm, 1.9, g, -0.95, 2.75, 0.45, null);
    createFoliageCluster(`bl_c2_${i}`, scene, lm, 1.95, g, 0.95, 2.8, -0.4, null);
  }

  // Tropical Palm Trees in Terai
  const palms = [
    [-55, 34], [-51, 38], [-44, 41], [-58, 22], [-62, 10],
    [-58, -8], [-64, -18], [-48, 28], [-35, 39], [-28, 41],
  ];
  palms.forEach(([px, pz], idx) => {
    const y = getTerrainHeight(px, pz);
    if (y < 0.9) return;
    const g = new BABYLON.TransformNode(`palm_${idx}`, scene);
    g.position.set(px, y - 0.1, -pz);
    g.rotation.y = rand() * Math.PI * 2;
    g.scaling.setAll(0.95 + rand() * 0.45);
    let cx = 0, cy = 0;
    for (let s = 0; s < 7; s++) {
      const seg = makeCyl(`pm_${idx}_${s}`, 0.36 - s * 0.03, 0.42 - s * 0.03, 0.88, 7, mats.barkMat, g, cx, cy + 0.44, 0, scene, csm);
      seg.rotation.z = -0.075 * (s + 1);
      cx += Math.sin(0.075 * (s + 1)) * 0.88;
      cy += Math.cos(0.075 * (s + 1)) * 0.88;
    }
    for (let f = 0; f < 8; f++) {
      const fg = new BABYLON.TransformNode(`pf_${idx}_${f}`, scene);
      fg.parent = g;
      fg.position.set(cx, cy, 0);
      fg.rotation.y = (f / 8) * Math.PI * 2;
      const frond = BABYLON.MeshBuilder.CreatePlane(`pfr_${idx}_${f}`, { width: 0.78, height: 3.1 }, scene);
      frond.material = mats.palmFrondMat;
      frond.parent = fg;
      frond.rotation.x = Math.PI * 0.62;
      frond.position.set(0, 0.05, 1.35);
    }
  });

  // 8b. REAL Photogrammetry-Scanned Poly Haven CC0 Shrubs (`shrub_01.gltf`) lining banks & trails!
  try {
    const shrubContainer = await BABYLON.SceneLoader.LoadAssetContainerAsync(
      '/assets/models/shrub/',
      'shrub_01.gltf',
      scene
    );
    const shrubSpots = [
      [-14, 24, 1.5], [-6, 26, 1.4], [3, 25, 1.6], [22, 29, 1.7], [34, 29, 1.6],
      [-28, 25, 1.8], [-36, 22, 1.6], [-48, 12, 1.9], [-54, 24, 1.7], [-50, 2, 1.8],
      [28, -4, 1.6], [36, -10, 1.7], [42, -16, 1.8], [-22, 6, 1.5], [10, 16, 1.4],
    ];
    shrubSpots.forEach(([sx, sz, sc], idx) => {
      const inst = shrubContainer.instantiateModelsToScene((n) => `phShrub_${idx}_${n}`);
      const r = inst.rootNodes[0];
      r.position.set(sx, getTerrainHeight(sx, sz) - 0.08, -sz);
      r.scaling.setAll(sc);
      r.rotation = new BABYLON.Vector3(0, idx * 1.4, 0);
      r.getChildMeshes().forEach((m) => {
        m.receiveShadows = true;
        csm.addShadowCaster(m, false);
      });
    });
  } catch (err) {
    console.warn('Shrub glTF load skipped:', err.message);
  }

  // 9. TWO ANATOMICALLY SCULPTED ONE-HORNED RHINOS WADING IN THE CRYSTAL-CLEAR TERAI RIVER!
  const r1 = buildRhino('rhino_1', scene, mats, csm, 1.3, reflectMeshes);
  r1.root.position.set(teraiRiverX(8) - 1.5, 0.46, -8.0);
  r1.root.rotation.y = -0.42;
  rhinos.push({ ...r1, phase: 0 });

  const r2 = buildRhino('rhino_2', scene, mats, csm, 1.12, reflectMeshes);
  r2.root.position.set(teraiRiverX(2) + 2.2, 0.46, -2.0);
  r2.root.rotation.y = 0.35;
  rhinos.push({ ...r2, phase: 2.3 });

  // 10. SOARING HIMALAYAN EAGLES
  const birdMat = new BABYLON.PBRMaterial('birdMat', scene);
  birdMat.albedoColor = BABYLON.Color3.FromHexString('#2e2722');
  birdMat.roughness = 0.85;
  birdMat.backFaceCulling = false;

  for (let i = 0; i < 9; i++) {
    const bg = new BABYLON.TransformNode(`bird_${i}`, scene);
    const body = makeCyl(`bd_${i}`, 0, 0.18, 0.62, 5, birdMat, bg, 0, 0, 0, scene);
    body.rotation.x = Math.PI / 2;
    const lw = BABYLON.MeshBuilder.CreatePlane(`lw_${i}`, { width: 0.95, height: 0.3 }, scene);
    lw.material = birdMat;
    lw.parent = bg;
    lw.position.x = 0.48;
    lw.rotation.x = Math.PI / 2;
    const rw = BABYLON.MeshBuilder.CreatePlane(`rw_${i}`, { width: 0.95, height: 0.3 }, scene);
    rw.material = birdMat;
    rw.parent = bg;
    rw.position.x = -0.48;
    rw.rotation.x = Math.PI / 2;
    birds.push({
      root: bg, leftWing: lw, rightWing: rw,
      centerX: i < 5 ? -4 : 24,
      centerZ: i < 5 ? 10 : 46,
      radius: 14 + rand() * 20,
      height: 28 + rand() * 20,
      speed: 0.16 + rand() * 0.12,
      phase: rand() * Math.PI * 2,
      flapSpeed: 5.0 + rand() * 3.0,
    });
  }

  // 11. DRIFTING WISPY CUMULUS CLOUD BANKS (Billboarded Soft Planes!)
  const cloudMat = new BABYLON.StandardMaterial('cloudSpriteMat', scene);
  cloudMat.diffuseTexture = tex.cloudSprite;
  cloudMat.diffuseTexture.hasAlpha = true;
  cloudMat.useAlphaFromDiffuseTexture = true;
  cloudMat.emissiveColor = new BABYLON.Color3(0.98, 0.95, 0.9);
  cloudMat.disableLighting = true;
  cloudMat.alpha = 0.72;
  cloudMat.backFaceCulling = false;

  const cloudSpots = [
    [-68, 52, 84, 1.3, 0.35], [-12, 58, 96, 1.5, 0.26], [64, 54, 86, 1.4, 0.3],
    [18, 68, 122, 1.7, 0.2], [-92, 42, 32, 1.1, 0.38], [96, 46, 42, 1.2, 0.28],
  ];
  cloudSpots.forEach(([x, y, bz, s, speed], idx) => {
    const cg = new BABYLON.TransformNode(`cloud_${idx}`, scene);
    cg.position.set(x, y, bz);
    const p = BABYLON.MeshBuilder.CreatePlane(`clp_${idx}`, { width: 32 * s, height: 15 * s }, scene);
    p.material = cloudMat;
    p.parent = cg;
    p.billboardMode = BABYLON.Mesh.BILLBOARDMODE_Y;
    if (glowLayer) glowLayer.addExcludedMesh(p);
    clouds.push({ root: cg, speed });
  });

  return {
    animatedPrayerFlags,
    emissiveWindowMats,
    emissiveLanternMats,
    reflectMeshes,
    rhinos,
    birds,
    clouds,
    cloudMat,
    slotNodes: {
      boudhanath_stupa: stupa,
      durbar_pagoda: mainPagoda,
      golden_temple: goldenTemple,
      rhino_1: r1.root,
      rhino_2: r2.root,
    },
  };
}
