// Shared Pure-Math Himalayan Valley Geography, River Curves, Camera Views & Landmarks
// Engine-agnostic: consumed by both Babylon.js and Three.js renderers!

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2(ix, iz) {
  let n = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

export function noise2D(x, z) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3.0 - 2.0 * fx);
  const uz = fz * fz * (3.0 - 2.0 * fz);

  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);

  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

export function fbm(x, z, octaves = 4) {
  let value = 0;
  let amp = 0.5;
  let freq = 1.0;
  for (let i = 0; i < octaves; i++) {
    value += amp * (noise2D(x * freq, z * freq) * 2 - 1);
    freq *= 2.05;
    amp *= 0.48;
  }
  return value;
}

export function ridgedFbm(x, z, octaves = 5) {
  let value = 0;
  let amp = 0.52;
  let freq = 1.0;
  let weight = 1.0;
  for (let i = 0; i < octaves; i++) {
    let n = 1.0 - Math.abs(noise2D(x * freq, z * freq) * 2 - 1);
    n = n * n * weight;
    weight = Math.min(1.0, Math.max(0.0, n * 1.85));
    value += n * amp;
    freq *= 2.15;
    amp *= 0.48;
  }
  return value;
}

export function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

// Analytical centerlines (canonical coordinate space: -X West/Terai, +X East/Golden Temple, -Z North/Himalayas, +Z South)
export function teraiRiverX(z) {
  return -48 + Math.sin(z * 0.055 + 0.6) * 10.5 - z * 0.14;
}

export function teraiStreamX(z) {
  return -31 + Math.sin(z * 0.11 - 0.5) * 4.5 + (z - 22) * 0.12;
}

export function gorgeX(z) {
  return 18.5 + Math.sin(z * 0.045 - 0.4) * 4.5 - (z - 4) * 0.17;
}

export function getGorgeWaterHeight(z) {
  if (z < -30) return 15.2;
  if (z < -26) return lerp(15.2, 10.2, smoothstep(-30, -26, z));
  if (z < 9.5) return 10.2 - smoothstep(-26, 9.5, z) * 1.4;
  if (z < 13.5) return lerp(8.8, 3.4, smoothstep(9.5, 13.5, z));
  if (z < 30.5) return 3.4 - smoothstep(13.5, 30.5, z) * 0.35;
  if (z < 34.5) return lerp(3.05, 0.85, smoothstep(30.5, 34.5, z));
  return 0.85;
}

function blendPlateau(currentH, x, z, cx, cz, innerR, outerR, targetH) {
  const d = Math.hypot(x - cx, z - cz);
  if (d >= outerR) return currentH;
  const w = 1 - smoothstep(innerR, outerR, d);
  return lerp(currentH, targetH, w);
}

function mountainPeak(x, z, cx, cz, radiusX, radiusZ, height, sharpness = 1.4) {
  const dx = (x - cx) / radiusX;
  const dz = (z - cz) / radiusZ;
  const dist = Math.sqrt(dx * dx + dz * dz);
  if (dist >= 1.35) return 0;
  const falloff = Math.pow(Math.max(0, 1 - dist / 1.25), sharpness);
  const ridge = ridgedFbm(x * 0.042 + cx * 0.1, z * 0.042 + cz * 0.1, 5);
  const crags = ridgedFbm(x * 0.12, z * 0.12, 3) * 0.22;
  return height * falloff * (0.58 + 0.56 * ridge + crags);
}

export function getTerrainHeight(x, z) {
  const eastRise = smoothstep(-34, 34, x) * 10.5;
  const northRise = smoothstep(42, -55, z) * 12.0;
  let h = 1.6 + eastRise * 0.72 + northRise * 0.55;
  h += fbm(x * 0.025, z * 0.025, 4) * 3.2;

  // Terai lowland floodplain
  const teraiMask = 1 - smoothstep(-36, -18, x);
  const teraiBase = 1.7 + fbm(x * 0.04, z * 0.04, 3) * 0.65;
  h = lerp(h, teraiBase, teraiMask);

  // Boudhanath Stupa hill
  const stupaHillDist = Math.hypot((x + 15.5) * 0.9, (z + 10) * 0.85);
  h += (1 - smoothstep(7, 26, stupaHillDist)) * 9.5;

  // Northeast mountain hills
  const neHillMask = smoothstep(20, 46, x) * smoothstep(22, -16, z);
  h += neHillMask * (12.5 + fbm(x * 0.045, z * 0.045, 3) * 3.0);

  // Stepped agricultural terraces (West & Northeast)
  const westTerraceMask =
    smoothstep(-32, -25, x) *
    (1 - smoothstep(-17, -11, x)) *
    smoothstep(-26, -15, z) *
    (1 - smoothstep(10, 22, z));
  if (westTerraceMask > 0.01 && h > 2.4 && h < 14.2) {
    const stepSize = 1.65;
    const stepped = Math.floor(h / stepSize) * stepSize + smoothstep(0.15, 0.38, (h % stepSize) / stepSize) * stepSize;
    h = lerp(h, stepped, westTerraceMask * 0.82);
  }

  const eastTerraceMask =
    smoothstep(24, 32, x) *
    (1 - smoothstep(58, 70, x)) *
    smoothstep(-42, -32, z) *
    (1 - smoothstep(2, 12, z));
  if (eastTerraceMask > 0.01 && h > 9.0 && h < 27.0) {
    const stepSize = 1.8;
    const stepped = Math.floor(h / stepSize) * stepSize + smoothstep(0.12, 0.34, (h % stepSize) / stepSize) * stepSize;
    h = lerp(h, stepped, eastTerraceMask * 0.85);
  }

  // Flat architectural plateaus
  h = blendPlateau(h, x, z, -15.5, -10.5, 8.2, 14.5, 15.2);
  h = blendPlateau(h, x, z, -0.5, -4.5, 6.2, 11.5, 12.2);
  h = blendPlateau(h, x, z, -4.5, 9.0, 5.8, 11.5, 9.4);
  h = blendPlateau(h, x, z, 3.8, 11.5, 4.2, 8.5, 8.8);
  h = blendPlateau(h, x, z, -3.5, 22.0, 5.5, 10.5, 6.2);
  h = blendPlateau(h, x, z, 4.5, 21.0, 3.2, 7.0, 6.0);
  h = blendPlateau(h, x, z, 29.5, 21.0, 8.2, 14.2, 7.6);
  h = blendPlateau(h, x, z, 41.0, 12.0, 5.5, 11.0, 9.4);
  h = blendPlateau(h, x, z, 44.5, -21.5, 3.8, 8.0, 23.6);
  h = blendPlateau(h, x, z, 13.5, -43.0, 3.8, 8.5, 22.0);

  // Towering Himalayan Range & Machapuchare Peak
  h += mountainPeak(x, z, 30, -96, 48, 42, 82, 1.44);
  h += mountainPeak(x, z, 19, -89, 25, 24, 50, 1.5);
  h += mountainPeak(x, z, -12, -104, 42, 36, 54, 1.36);
  h += mountainPeak(x, z, -52, -108, 44, 38, 44, 1.3);
  h += mountainPeak(x, z, -92, -96, 40, 38, 35, 1.28);
  h += mountainPeak(x, z, 78, -94, 44, 38, 52, 1.34);
  h += mountainPeak(x, z, 108, -72, 36, 42, 35, 1.25);
  h += mountainPeak(x, z, -108, -32, 30, 44, 15, 1.4);

  // Carve cascading Himalayan River Gorge
  if (z > -46 && z < 66) {
    const gx = gorgeX(z);
    const dx = Math.abs(x - gx);
    const gorgeWidth = z < -15 ? 4.8 : z < 14 ? 5.6 : 6.4;
    if (dx < gorgeWidth + 5.5) {
      const canyonMask = 1 - smoothstep(gorgeWidth * 0.58, gorgeWidth + 4.8, dx);
      const bedY = getGorgeWaterHeight(z) - 1.65;
      if (h > bedY) h = lerp(h, bedY, canyonMask);
    }
  }

  // Carve Terai lowland river & village stream
  if (x < -18) {
    const rx = teraiRiverX(z);
    const rdx = Math.abs(x - rx);
    const riverW = 6.2 + Math.sin(z * 0.08) * 1.4;
    if (rdx < riverW + 5.0) {
      const riverMask = 1 - smoothstep(riverW * 0.55, riverW + 4.5, rdx);
      h = lerp(h, -0.55, riverMask);
    }
    if (z > 4 && z < 56) {
      const sx = teraiStreamX(z);
      const sdx = Math.abs(x - sx);
      if (sdx < 4.5) {
        const sMask = 1 - smoothstep(1.3, 4.2, sdx);
        h = lerp(h, -0.25, sMask);
      }
    }
  }

  return h;
}

export function getWalkElevation(x, z) {
  if (x >= 4.5 && x <= 21.0 && Math.abs(z - (21.2 + ((x - 5.6) / 14.6) * 1.8)) < 2.2) {
    const t = Math.max(0, Math.min(1, (x - 5.6) / 14.6));
    return 6.35 + t * 0.25 - Math.sin(t * Math.PI) * 1.1;
  }
  if (x >= 13.5 && x <= 26.0 && Math.abs(z + 6.2) < 2.4) {
    const t = Math.max(0, Math.min(1, (x - 14.1) / 11.4));
    return 10.2 + Math.sin(t * Math.PI) * 2.15;
  }
  return Math.max(1.0, getTerrainHeight(x, z));
}

export const CAMERA_VIEWS = {
  panorama: { pos: [-4, 41, 102], target: [2, 16, -12] },
  durbar: { pos: [16, 17, 35], target: [-6, 12, -5] },
  stupa: { pos: [-3, 25, 9], target: [-15.5, 22, -10.5] },
  waterfall: { pos: [8, 12, 36], target: [15.5, 6.5, 14] },
  golden: { pos: [17, 16, 40], target: [29.5, 11, 20] },
  terai: { pos: [-34, 14, 34], target: [-48, 2.2, 6] },
  summit: { pos: [-16, 44, 18], target: [26, 36, -86] },
};

export const LANDMARKS = [
  {
    id: 'stupa',
    name: 'Boudhanath Stupa',
    zone: 'Sacred Mandala Crown',
    pos: [-15.5, 29.8, -10.5],
    view: 'stupa',
    desc: 'Whitewashed hemispherical stupa adorned with saffron lotus garlands, all-seeing Buddha Wisdom Eyes on the gilded Harmika, a 13-tiered golden spire, and fluttering Tibetan prayer flags.',
  },
  {
    id: 'pagoda',
    name: 'Durbar 3-Tiered Pagoda',
    zone: 'Newari Heritage Citadel',
    pos: [-0.5, 25.4, -4.5],
    view: 'durbar',
    desc: 'Classic multi-tiered Newari pagoda temple resting on a stepped terracotta-brick plinth, supported by carved timber colonnades, angled tundal struts, and flared clay-tiled roofs.',
  },
  {
    id: 'golden',
    name: 'Golden Temple Courtyard',
    zone: 'Eastern Sacred Terrace',
    pos: [29.5, 18.8, 21.0],
    view: 'golden',
    desc: 'Gilded two-tiered sanctuary crowned with gleaming golden copper roofs and corner finials, framed by carved stone chaityas, brick townhouses, and blooming red rhododendrons.',
  },
  {
    id: 'waterfall',
    name: 'Gorge Waterfalls & Suspension Bridge',
    zone: 'Himalayan River Canyon',
    pos: [14.5, 11.2, 18.5],
    view: 'waterfall',
    desc: 'Glacial turquoise river plunging through rocky canyon cascades and a carved stone dhara water spout, spanned by a wooden-plank Himalayan cable suspension bridge and an upstream stone arch bridge.',
  },
  {
    id: 'terai',
    name: 'Terai Lowlands & Rhinos',
    zone: 'Western River Delta',
    pos: [-46.0, 8.2, 8.0],
    view: 'terai',
    desc: 'Lush subtropical riverbanks featuring stilted thatched Tharu huts, wooden wildlife watchtowers, a giant hanging-root banyan tree, palms, and one-horned rhinos wading in the shallows.',
  },
  {
    id: 'machapuchare',
    name: 'Machapuchare Peak',
    zone: 'High Himalayas',
    pos: [30.0, 76.0, -92.0],
    view: 'summit',
    desc: 'The iconic jagged "Fishtail" Himalayan peak soaring above terraced mountain villages, alpine pine forests, and hillside pilgrimage stupas.',
  },
];
