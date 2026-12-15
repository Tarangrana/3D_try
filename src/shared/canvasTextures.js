import { mulberry32, noise2D } from './geography.js';

function makeCanvas(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return canvas;
}

/**
 * Computes a tangent-space normal map WITH height packed into the Alpha channel (RGBA = [Nx, Ny, Nz, Height])
 * so Babylon.js PBRMaterial can run real 3D Parallax Occlusion Mapping (POM) on bricks, stone & roof tiles!
 */
function heightToNormalCanvas(heightCanvas, strength = 2.4) {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const src = heightCanvas.getContext('2d').getImageData(0, 0, w, h).data;

  const out = makeCanvas(w, h);
  const outCtx = out.getContext('2d');
  const outImg = outCtx.createImageData(w, h);
  const dst = outImg.data;

  const sample = (x, y) => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return src[(wy * w + wx) * 4] / 255.0;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const c = sample(x, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dz = 1.0;
      const len = Math.sqrt(dx * dx + dy * dy + dz * dz);

      const idx = (y * w + x) * 4;
      dst[idx] = Math.round(((-dx / len) * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round(((-dy / len) * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round(((dz / len) * 0.5 + 0.5) * 255);
      // Pack crisp height into Alpha for Babylon Parallax Occlusion Mapping!
      dst[idx + 3] = Math.max(1, Math.min(255, Math.round(c * 255)));
    }
  }
  outCtx.putImageData(outImg, 0, 0);
  return out;
}

let cachedCanvases = null;

/**
 * Generates (and caches across engine switches) all 1024px procedural PBR canvases:
 * Albedo, Sobel Normals, Alpha-Cutout Foliage Cards, Water Wave Normals, Clouds & Mist.
 */
export function getProceduralCanvases() {
  if (cachedCanvases) return cachedCanvases;
  const out = {};

  // 1. Weathered Newari Red Brick (1024px)
  {
    const w = 1024, h = 1024;
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');
    const hc = makeCanvas(w, h);
    const hctx = hc.getContext('2d');
    const rand = mulberry32(101);

    ctx.fillStyle = '#6c5c4e';
    ctx.fillRect(0, 0, w, h);
    hctx.fillStyle = '#282828';
    hctx.fillRect(0, 0, w, h);

    const rows = 20, cols = 9;
    const rh = h / rows, cw = w / cols;
    // Warm cozy Townscaper/Newari sunbaked terracotta brick palette!
    const bricks = ['#c45f3e', '#b55233', '#cf6e4a', '#a7482d', '#c86542', '#d77a54', '#b04e31'];

    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * (cw * 0.5);
      for (let col = -1; col <= cols; col++) {
        const x = col * cw + off;
        const y = r * rh;
        const pad = 4.2; // deeper recessed mortar lines for dramatic POM wall depth!

        // Recessed dark mortar shadow rim
        ctx.fillStyle = '#4e3c31';
        ctx.fillRect(x + 1, y + 1, cw - 2, rh - 2);

        ctx.fillStyle = bricks[Math.floor(rand() * bricks.length)];
        ctx.fillRect(x + pad, y + pad, cw - pad * 2, rh - pad * 2);

        // Tactile bevel highlight on top edge & deep shadow on underside of every brick
        const grad = ctx.createLinearGradient(x, y + pad, x, y + rh - pad);
        grad.addColorStop(0, 'rgba(255,232,202,0.26)');
        grad.addColorStop(0.25, 'rgba(255,232,202,0.03)');
        grad.addColorStop(0.8, 'rgba(34,14,8,0.12)');
        grad.addColorStop(1, 'rgba(26,10,5,0.42)');
        ctx.fillStyle = grad;
        ctx.fillRect(x + pad, y + pad, cw - pad * 2, rh - pad * 2);

        for (let k = 0; k < 20; k++) {
          ctx.fillStyle = rand() > 0.5 ? 'rgba(42,18,10,0.13)' : 'rgba(245,210,175,0.12)';
          ctx.fillRect(x + pad + rand() * (cw - 10), y + pad + rand() * (rh - 10), 2 + rand() * 5, 1.5 + rand() * 3);
        }

        // Deep bevel height ramp for Parallax Occlusion Mapping
        hctx.fillStyle = '#787878';
        hctx.fillRect(x + pad - 1.5, y + pad - 1.5, cw - pad * 2 + 3, rh - pad * 2 + 3);
        const hv = 195 + Math.floor(rand() * 55);
        hctx.fillStyle = `rgb(${hv},${hv},${hv})`;
        hctx.fillRect(x + pad + 1.5, y + pad + 1.5, cw - pad * 2 - 3, rh - pad * 2 - 3);
      }
    }
    // Baked Townscaper-style subtle top-eave & bottom-ground contact AO!
    const topAo = ctx.createLinearGradient(0, 0, 0, h * 0.16);
    topAo.addColorStop(0, 'rgba(36, 22, 18, 0.34)');
    topAo.addColorStop(1, 'rgba(36, 22, 18, 0)');
    ctx.fillStyle = topAo;
    ctx.fillRect(0, 0, w, h * 0.16);

    const botAo = ctx.createLinearGradient(0, h * 0.86, 0, h);
    botAo.addColorStop(0, 'rgba(42, 34, 24, 0)');
    botAo.addColorStop(1, 'rgba(42, 34, 24, 0.28)');
    ctx.fillStyle = botAo;
    ctx.fillRect(0, h * 0.86, w, h * 0.14);

    out.brickMap = { canvas: c, rx: 2, ry: 2, isColor: true };
    out.brickNormal = { canvas: heightToNormalCanvas(hc, 3.6), rx: 2, ry: 2, isColor: false, hasHeightAlpha: true };
  }

  // 2. Terracotta Jhingati Roof Tiles (1024px)
  {
    const w = 1024, h = 1024;
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');
    const hc = makeCanvas(w, h);
    const hctx = hc.getContext('2d');
    const rand = mulberry32(202);

    ctx.fillStyle = '#5a2617';
    ctx.fillRect(0, 0, w, h);
    hctx.fillStyle = '#202020';
    hctx.fillRect(0, 0, w, h);

    const cols = 22, rows = 16;
    const cw = w / cols, rh = h / rows;

    for (let r = 0; r < rows; r++) {
      for (let col = 0; col < cols; col++) {
        const x = col * cw, y = r * rh;
        const v = (rand() - 0.5) * 28;
        const cr = Math.min(220, Math.max(115, Math.round(176 + v)));
        const cg = Math.min(135, Math.max(55, Math.round(84 + v * 0.55)));
        const cb = Math.min(95, Math.max(36, Math.round(52 + v * 0.4)));

        const grad = ctx.createLinearGradient(x, y, x + cw, y);
        grad.addColorStop(0, `rgb(${cr - 40},${cg - 24},${cb - 16})`);
        grad.addColorStop(0.45, `rgb(${cr + 20},${cg + 14},${cb + 10})`);
        grad.addColorStop(1, `rgb(${cr - 48},${cg - 28},${cb - 18})`);
        ctx.fillStyle = grad;
        ctx.fillRect(x + 1, y + 1, cw - 2, rh - 2);

        if (rand() < 0.14) {
          ctx.fillStyle = 'rgba(84,98,52,0.28)';
          ctx.fillRect(x + 2, y + rh * 0.55, cw - 4, rh * 0.4);
        }
        ctx.fillStyle = 'rgba(26,10,5,0.42)';
        ctx.fillRect(x, y + rh - 6, cw, 6);

        const hg = hctx.createLinearGradient(x, y, x + cw, y);
        hg.addColorStop(0, '#383838');
        hg.addColorStop(0.5, '#f2f2f2');
        hg.addColorStop(1, '#303030');
        hctx.fillStyle = hg;
        hctx.fillRect(x + 1, y + 2, cw - 2, rh - 6);
      }
    }

    out.roofMap = { canvas: c, rx: 3, ry: 2, isColor: true };
    out.roofNormal = { canvas: heightToNormalCanvas(hc, 3.8), rx: 3, ry: 2, isColor: false, hasHeightAlpha: true };
  }

  // 3. Gilded Copper / Gold Roof
  {
    const w = 512, h = 512;
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');
    const rand = mulberry32(303);
    ctx.fillStyle = '#8b621c';
    ctx.fillRect(0, 0, w, h);
    const cols = 18, rows = 12, cw = w / cols, rh = h / rows;
    for (let r = 0; r < rows; r++) {
      for (let col = 0; col < cols; col++) {
        const x = col * cw, y = r * rh, v = (rand() - 0.5) * 20;
        const g = ctx.createLinearGradient(x, y, x + cw, y);
        g.addColorStop(0, `rgb(${168 + v},${120 + v * 0.7},${34})`);
        g.addColorStop(0.45, `rgb(${242 + v * 0.4},${200 + v * 0.5},${88})`);
        g.addColorStop(1, `rgb(${140 + v * 0.5},${94 + v * 0.5},${26})`);
        ctx.fillStyle = g;
        ctx.fillRect(x + 1, y + 1, cw - 2, rh - 2);
        ctx.fillStyle = 'rgba(72,44,10,0.35)';
        ctx.fillRect(x, y + rh - 4, cw, 4);
      }
    }
    out.goldRoofMap = { canvas: c, rx: 3, ry: 2, isColor: true };
  }

  // 4. Weathered Sandstone Plaza & Walls (1024px)
  {
    const w = 1024, h = 1024;
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');
    const hc = makeCanvas(w, h);
    const hctx = hc.getContext('2d');
    const rand = mulberry32(404);

    ctx.fillStyle = '#6c6355';
    ctx.fillRect(0, 0, w, h);
    hctx.fillStyle = '#252525';
    hctx.fillRect(0, 0, w, h);

    const rows = 10, cols = 7, rh = h / rows, cw = w / cols;
    const tones = ['#dad0be', '#cfc3ad', '#e3d9c7', '#c4b7a0', '#d5cab6', '#bcb09a'];
    for (let r = 0; r < rows; r++) {
      const shift = (r % 2) * (cw * 0.48);
      for (let col = -1; col <= cols; col++) {
        const x = col * cw + shift, y = r * rh;
        ctx.fillStyle = tones[Math.floor(rand() * tones.length)];
        ctx.fillRect(x + 5, y + 5, cw - 10, rh - 10);

        // Crisp Townscaper bevel highlight & recessed seam shadow on every stone block
        ctx.fillStyle = 'rgba(255,250,240,0.28)';
        ctx.fillRect(x + 5, y + 5, cw - 10, 4);
        ctx.fillStyle = 'rgba(42,36,30,0.34)';
        ctx.fillRect(x + 5, y + rh - 9, cw - 10, 4);

        for (let k = 0; k < 32; k++) {
          ctx.fillStyle = rand() > 0.5 ? 'rgba(65,58,48,0.11)' : 'rgba(255,248,236,0.13)';
          ctx.fillRect(x + 7 + rand() * (cw - 16), y + 7 + rand() * (rh - 16), 3 + rand() * 9, 2 + rand() * 5);
        }
        if (rand() < 0.35) {
          ctx.fillStyle = 'rgba(84,110,56,0.24)';
          ctx.fillRect(x + 5, y + rh - 11, cw - 10, 6);
        }
        hctx.fillStyle = '#7c7c7c';
        hctx.fillRect(x + 3, y + 3, cw - 6, rh - 6);
        const hv = 190 + Math.floor(rand() * 58);
        hctx.fillStyle = `rgb(${hv},${hv},${hv})`;
        hctx.fillRect(x + 6, y + 6, cw - 12, rh - 12);
      }
    }
    out.stoneMap = { canvas: c, rx: 2, ry: 2, isColor: true };
    out.stoneNormal = { canvas: heightToNormalCanvas(hc, 3.8), rx: 2, ry: 2, isColor: false, hasHeightAlpha: true };
  }

  // 5. Terrain Micro-Detail + Normal
  {
    const w = 512, h = 512;
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');
    const hc = makeCanvas(w, h);
    const hctx = hc.getContext('2d');
    const rand = mulberry32(555);
    ctx.fillStyle = '#ecece8';
    ctx.fillRect(0, 0, w, h);
    hctx.fillStyle = '#808080';
    hctx.fillRect(0, 0, w, h);

    for (let i = 0; i < 6500; i++) {
      const x = rand() * w, y = rand() * h, r = 1 + rand() * 4.5, bright = rand() > 0.5;
      ctx.fillStyle = bright ? 'rgba(255,255,250,0.09)' : 'rgba(60,55,48,0.1)';
      ctx.fillRect(x, y, r, r);
      const hv = bright ? 165 + Math.floor(rand() * 65) : 55 + Math.floor(rand() * 65);
      hctx.fillStyle = `rgba(${hv},${hv},${hv},0.35)`;
      hctx.fillRect(x, y, r * 1.2, r * 1.2);
    }
    out.terrainDetailMap = { canvas: c, rx: 34, ry: 34, isColor: true };
    out.terrainNormalMap = { canvas: heightToNormalCanvas(hc, 2.2), rx: 34, ry: 34, isColor: false };
  }

  // 6. Seamless Water Wave Normal Map (specifically for Babylon's physical reflective WaterMaterial!)
  {
    const w = 512, h = 512;
    const hc = makeCanvas(w, h);
    const hctx = hc.getContext('2d');
    const img = hctx.createImageData(w, h);
    const d = img.data;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        // Periodic tiling trig + noise ripple field
        const u = (x / w) * Math.PI * 2;
        const v = (y / h) * Math.PI * 2;
        const w1 = Math.sin(u * 4 + Math.cos(v * 3)) * 0.35;
        const w2 = Math.cos(v * 6 - Math.sin(u * 5)) * 0.25;
        const w3 = Math.sin(u * 11 + v * 9) * 0.16;
        const w4 = (noise2D((x / w) * 16, (y / h) * 16) - 0.5) * 0.24;
        const val = Math.max(0, Math.min(255, Math.round((0.5 + (w1 + w2 + w3 + w4) * 0.5) * 255)));
        const idx = (y * w + x) * 4;
        d[idx] = d[idx + 1] = d[idx + 2] = val;
        d[idx + 3] = 255;
      }
    }
    hctx.putImageData(img, 0, 0);
    out.waterNormal = { canvas: heightToNormalCanvas(hc, 3.2), rx: 4, ry: 4, isColor: false };
  }

  // 7. Granite Rock (Albedo + Normal)
  {
    const w = 512, h = 512;
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');
    const hc = makeCanvas(w, h);
    const hctx = hc.getContext('2d');
    const rand = mulberry32(666);

    ctx.fillStyle = '#7e766b';
    ctx.fillRect(0, 0, w, h);
    hctx.fillStyle = '#808080';
    hctx.fillRect(0, 0, w, h);

    for (let i = 0; i < 2400; i++) {
      const x = rand() * w, y = rand() * h, rw = 4 + rand() * 18, rh = 3 + rand() * 12;
      const v = Math.floor(85 + rand() * 75);
      ctx.fillStyle = `rgba(${v + 8},${v + 2},${v - 6},0.28)`;
      ctx.fillRect(x, y, rw, rh);
      const hv = Math.floor(40 + rand() * 180);
      hctx.fillStyle = `rgba(${hv},${hv},${hv},0.3)`;
      hctx.fillRect(x, y, rw, rh);
    }
    for (let i = 0; i < 28; i++) {
      const mx = rand() * w, my = rand() * h;
      const g = ctx.createRadialGradient(mx, my, 3, mx, my, 18 + rand() * 34);
      g.addColorStop(0, 'rgba(72,94,48,0.38)');
      g.addColorStop(1, 'rgba(72,94,48,0)');
      ctx.fillStyle = g;
      ctx.fillRect(mx - 60, my - 60, 120, 120);
    }
    out.rockMap = { canvas: c, rx: 2, ry: 2, isColor: true };
    out.rockNormal = { canvas: heightToNormalCanvas(hc, 3.2), rx: 2, ry: 2, isColor: false };
  }

  // 8. Tree Bark
  {
    const w = 256, h = 512;
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');
    const hc = makeCanvas(w, h);
    const hctx = hc.getContext('2d');
    const rand = mulberry32(777);
    ctx.fillStyle = '#4e3b2c';
    ctx.fillRect(0, 0, w, h);
    hctx.fillStyle = '#606060';
    hctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 420; i++) {
      const x = rand() * w, y = rand() * h, bw = 3 + rand() * 8, bh = 30 + rand() * 90;
      const tone = Math.floor(55 + rand() * 48);
      ctx.fillStyle = `rgba(${tone + 18},${tone + 2},${tone - 12},0.55)`;
      ctx.fillRect(x, y, bw, bh);
      const hv = Math.floor(70 + rand() * 145);
      hctx.fillStyle = `rgba(${hv},${hv},${hv},0.55)`;
      hctx.fillRect(x, y, bw, bh);
    }
    out.barkMap = { canvas: c, rx: 1, ry: 2, isColor: true };
    out.barkNormal = { canvas: heightToNormalCanvas(hc, 3.0), rx: 1, ry: 2, isColor: false };
  }

  // 9. Alpha-Cutout Foliage Cards (Broadleaf, Pine Bough, Crimson & Pink Rhododendrons)
  {
    const s = 512;
    const c = makeCanvas(s, s);
    const ctx = c.getContext('2d');
    const rand = mulberry32(801);
    ctx.clearRect(0, 0, s, s);
    ctx.strokeStyle = '#4a3827';
    ctx.lineWidth = 4;
    for (let t = 0; t < 6; t++) {
      const a = (t / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(s / 2, s / 2);
      ctx.lineTo(s / 2 + Math.cos(a) * 160, s / 2 + Math.sin(a) * 160);
      ctx.stroke();
    }
    const leaves = ['#385e2c', '#457034', '#55823d', '#689344', '#2d4e23', '#759e4c'];
    for (let i = 0; i < 200; i++) {
      const ang = rand() * Math.PI * 2, dist = Math.sqrt(rand()) * 195;
      ctx.save();
      ctx.translate(s / 2 + Math.cos(ang) * dist, s / 2 + Math.sin(ang) * dist);
      ctx.rotate(rand() * Math.PI * 2);
      ctx.fillStyle = leaves[Math.floor(rand() * leaves.length)];
      ctx.beginPath();
      ctx.ellipse(0, 0, 14 + rand() * 18, 24 + rand() * 26, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    out.broadleafCard = { canvas: c, rx: 1, ry: 1, isColor: true, hasAlpha: true };
  }

  {
    const s = 512;
    const c = makeCanvas(s, s);
    const ctx = c.getContext('2d');
    const rand = mulberry32(802);
    ctx.clearRect(0, 0, s, s);
    ctx.strokeStyle = '#4c3828';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(s * 0.5, s * 0.94);
    ctx.lineTo(s * 0.5, s * 0.08);
    ctx.stroke();
    const needles = ['#213f27', '#2c5231', '#38633b', '#1b3520', '#447244'];
    for (let i = 0; i < 520; i++) {
      const t = rand(), cy = s * (0.9 - t * 0.82), spread = (1 - t * 0.72) * 200;
      const side = rand() > 0.5 ? 1 : -1;
      const bx = s * 0.5 + side * rand() * spread * 0.52;
      const len = 38 + rand() * 64 * (1 - t * 0.4);
      const angle = side * (0.35 + rand() * 0.85) - Math.PI * 0.5;
      ctx.strokeStyle = needles[Math.floor(rand() * needles.length)];
      ctx.lineWidth = 3.2 + rand() * 2.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(bx, cy);
      ctx.lineTo(bx + Math.cos(angle) * len, cy + Math.sin(angle) * len);
      ctx.stroke();
    }
    out.pineBoughCard = { canvas: c, rx: 1, ry: 1, isColor: true, hasAlpha: true };
  }

  const makeRhodo = (isPink, seed) => {
    const s = 512;
    const c = makeCanvas(s, s);
    const ctx = c.getContext('2d');
    const rand = mulberry32(seed);
    ctx.clearRect(0, 0, s, s);
    const leaves = ['#2a4d2a', '#355e32', '#234224'];
    for (let i = 0; i < 115; i++) {
      const ang = rand() * Math.PI * 2, dist = Math.sqrt(rand()) * 195;
      ctx.save();
      ctx.translate(s / 2 + Math.cos(ang) * dist, s / 2 + Math.sin(ang) * dist);
      ctx.rotate(rand() * Math.PI * 2);
      ctx.fillStyle = leaves[Math.floor(rand() * leaves.length)];
      ctx.beginPath();
      ctx.ellipse(0, 0, 14, 34, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    const petals = isPink
      ? ['#e67e9d', '#f3a4bd', '#d46385', '#fbd0de']
      : ['#c92d39', '#e24a53', '#a61f2b', '#f2787d'];
    for (let tr = 0; tr < 18; tr++) {
      const ang = rand() * Math.PI * 2, dist = Math.sqrt(rand()) * 165;
      const tx = s / 2 + Math.cos(ang) * dist, ty = s / 2 + Math.sin(ang) * dist;
      for (let f = 0; f < 9; f++) {
        const fx = tx + (rand() - 0.5) * 44, fy = ty + (rand() - 0.5) * 44;
        ctx.fillStyle = petals[Math.floor(rand() * petals.length)];
        for (let p = 0; p < 5; p++) {
          const pa = (p / 5) * Math.PI * 2 + rand() * 0.4;
          ctx.beginPath();
          ctx.arc(fx + Math.cos(pa) * 9, fy + Math.sin(pa) * 9, 8 + rand() * 4, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#fff0c4';
        ctx.beginPath();
        ctx.arc(fx, fy, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    return { canvas: c, rx: 1, ry: 1, isColor: true, hasAlpha: true };
  };
  out.rhodoRedCard = makeRhodo(false, 803);
  out.rhodoPinkCard = makeRhodo(true, 804);

  // 10. Plaster, Stupa Dome, Buddha Eyes, Windows, Thatch, Wood, Cloud & Mist
  {
    const w = 512, h = 512, c = makeCanvas(w, h), ctx = c.getContext('2d'), rand = mulberry32(505);
    ctx.fillStyle = '#ece5d6';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 1600; i++) {
      const a = 0.03 + rand() * 0.06;
      ctx.fillStyle = rand() > 0.5 ? `rgba(165,152,130,${a})` : `rgba(255,253,246,${a})`;
      ctx.beginPath();
      ctx.arc(rand() * w, rand() * h, 4 + rand() * 18, 0, Math.PI * 2);
      ctx.fill();
    }
    out.plasterMap = { canvas: c, rx: 1, ry: 1, isColor: true };
  }

  {
    const w = 1024, h = 512, c = makeCanvas(w, h), ctx = c.getContext('2d'), rand = mulberry32(606);
    ctx.fillStyle = '#f2ede1';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 1200; i++) {
      ctx.fillStyle = rand() > 0.5 ? 'rgba(175,165,145,0.08)' : 'rgba(255,255,250,0.08)';
      ctx.fillRect(rand() * w, rand() * h, 6 + rand() * 20, 4 + rand() * 12);
    }
    const arches = 12, archW = w / arches;
    ctx.fillStyle = '#dfa935';
    ctx.fillRect(0, 0, w, 126);
    for (let i = 0; i < arches; i++) {
      const cx = (i + 0.5) * archW;
      ctx.beginPath();
      ctx.moveTo(i * archW, 118);
      ctx.quadraticCurveTo(cx, 252, (i + 1) * archW, 118);
      ctx.closePath();
      const g = ctx.createLinearGradient(cx, 108, cx, 248);
      g.addColorStop(0, '#d89f2c');
      g.addColorStop(0.65, '#ecc24d');
      g.addColorStop(1, 'rgba(232,190,72,0.22)');
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = 'rgba(154,102,22,0.52)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(i * archW + 4, 122);
      ctx.quadraticCurveTo(cx, 238, (i + 1) * archW - 4, 122);
      ctx.stroke();
      for (let d = 0; d < 6; d++) {
        const dx = i * archW + 10 + rand() * (archW - 20);
        const dg = ctx.createLinearGradient(dx, 180, dx, 360 + rand() * 100);
        dg.addColorStop(0, 'rgba(222,174,58,0.22)');
        dg.addColorStop(1, 'rgba(222,174,58,0)');
        ctx.fillStyle = dg;
        ctx.fillRect(dx, 175, 4 + rand() * 8, 220);
      }
    }
    ctx.fillStyle = '#d1c5ae';
    ctx.fillRect(0, h - 42, w, 42);
    ctx.fillStyle = '#ba8524';
    ctx.fillRect(0, h - 46, w, 6);
    out.stupaDomeMap = { canvas: c, rx: 1, ry: 1, isColor: true };
  }

  {
    const w = 512, h = 512, c = makeCanvas(w, h), ctx = c.getContext('2d');
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#efc961');
    bg.addColorStop(0.2, '#f7eed8');
    bg.addColorStop(0.85, '#f0e3c2');
    bg.addColorStop(1, '#ddb042');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#bf801c';
    ctx.lineWidth = 28;
    ctx.strokeRect(14, 14, w - 28, h - 28);
    ctx.strokeStyle = '#922c1d';
    ctx.lineWidth = 6;
    ctx.strokeRect(32, 32, w - 64, h - 64);

    function drawEye(cx, cy, flip = 1) {
      ctx.strokeStyle = '#1b2030';
      ctx.lineWidth = 14;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - 82 * flip, cy - 28);
      ctx.quadraticCurveTo(cx - 10 * flip, cy - 72, cx + 72 * flip, cy - 20);
      ctx.stroke();

      ctx.fillStyle = '#fffdf8';
      ctx.strokeStyle = '#1b2030';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(cx - 72 * flip, cy + 6);
      ctx.quadraticCurveTo(cx, cy - 38, cx + 68 * flip, cy + 8);
      ctx.quadraticCurveTo(cx, cy + 44, cx - 72 * flip, cy + 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#1b3d78';
      ctx.beginPath();
      ctx.arc(cx - 2 * flip, cy + 4, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0e1320';
      ctx.beginPath();
      ctx.arc(cx - 2 * flip, cy + 4, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(cx - 9 * flip, cy - 4, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
    drawEye(148, 225, 1);
    drawEye(364, 225, -1);

    ctx.fillStyle = '#c83b20';
    ctx.strokeStyle = '#1b2030';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(256, 152, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f2c34c';
    ctx.beginPath();
    ctx.arc(256, 152, 9, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#1b2030';
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(256, 286, 20, Math.PI * 0.2, Math.PI * 1.85);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(274, 290);
    ctx.bezierCurveTo(286, 336, 232, 354, 256, 408);
    ctx.stroke();
    out.buddhaEyesMap = { canvas: c, rx: 1, ry: 1, isColor: true };
  }

  {
    const w = 512, h = 512, c = makeCanvas(w, h), ctx = c.getContext('2d');
    ctx.fillStyle = '#382114';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#5c3823';
    ctx.lineWidth = 24;
    ctx.strokeRect(14, 14, w - 28, h - 28);
    const bayW = (w - 84) / 3;
    for (let i = 0; i < 3; i++) {
      const bx = 42 + i * bayW;
      const gg = ctx.createLinearGradient(bx, 50, bx + bayW, h - 50);
      gg.addColorStop(0, '#2a333e');
      gg.addColorStop(0.5, '#191412');
      gg.addColorStop(1, '#261b14');
      ctx.fillStyle = gg;
      ctx.fillRect(bx + 10, 62, bayW - 20, h - 124);
      ctx.strokeStyle = '#6b432b';
      ctx.lineWidth = 5;
      for (let y = 66; y < h - 66; y += 28) {
        ctx.beginPath();
        ctx.moveTo(bx + 10, y);
        ctx.lineTo(bx + bayW - 10, y + 28);
        ctx.moveTo(bx + bayW - 10, y);
        ctx.lineTo(bx + 10, y + 28);
        ctx.stroke();
      }
      ctx.strokeStyle = '#7b4f35';
      ctx.lineWidth = 8;
      ctx.strokeRect(bx + 8, 58, bayW - 16, h - 116);
    }
    out.windowMap = { canvas: c, rx: 1, ry: 1, isColor: true };
  }

  {
    const w = 512, h = 512, c = makeCanvas(w, h), ctx = c.getContext('2d');
    const hc = makeCanvas(w, h), hctx = hc.getContext('2d'), rand = mulberry32(909);
    ctx.fillStyle = '#9c7e47';
    ctx.fillRect(0, 0, w, h);
    hctx.fillStyle = '#707070';
    hctx.fillRect(0, 0, w, h);
    const cols = ['#bfa063', '#96763f', '#cfb378', '#806433', '#b08e52'];
    for (let i = 0; i < 2400; i++) {
      const x = rand() * w, y = rand() * h, len = 24 + rand() * 34, dx = (rand() - 0.5) * 8;
      ctx.strokeStyle = cols[Math.floor(rand() * cols.length)];
      ctx.lineWidth = 1.6 + rand() * 2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + dx, y + len);
      ctx.stroke();
      const hv = Math.floor(80 + rand() * 140);
      hctx.strokeStyle = `rgb(${hv},${hv},${hv})`;
      hctx.lineWidth = 2;
      hctx.beginPath();
      hctx.moveTo(x, y);
      hctx.lineTo(x + dx, y + len);
      hctx.stroke();
    }
    out.thatchMap = { canvas: c, rx: 2, ry: 2, isColor: true };
    out.thatchNormal = { canvas: heightToNormalCanvas(hc, 2.4), rx: 2, ry: 2, isColor: false };
  }

  {
    const w = 512, h = 512, c = makeCanvas(w, h), ctx = c.getContext('2d');
    const hc = makeCanvas(w, h), hctx = hc.getContext('2d'), rand = mulberry32(1010);
    ctx.fillStyle = '#5e432e';
    ctx.fillRect(0, 0, w, h);
    hctx.fillStyle = '#303030';
    hctx.fillRect(0, 0, w, h);
    const ph = h / 8;
    for (let i = 0; i < 8; i++) {
      const y = i * ph, tone = 112 + Math.floor(rand() * 36);
      ctx.fillStyle = `rgb(${tone + 30},${tone + 4},${tone - 22})`;
      ctx.fillRect(0, y + 2, w, ph - 4);
      hctx.fillStyle = '#c8c8c8';
      hctx.fillRect(0, y + 3, w, ph - 6);
      for (let g = 0; g < 36; g++) {
        ctx.fillStyle = 'rgba(38,22,12,0.16)';
        ctx.fillRect(0, y + 4 + rand() * (ph - 8), w, 1.8);
      }
    }
    out.woodMap = { canvas: c, rx: 1, ry: 1, isColor: true };
    out.woodNormal = { canvas: heightToNormalCanvas(hc, 2.2), rx: 1, ry: 1, isColor: false };
  }

  {
    const w = 512, h = 256, c = makeCanvas(w, h), ctx = c.getContext('2d'), rand = mulberry32(805);
    ctx.clearRect(0, 0, w, h);
    for (let i = 0; i < 42; i++) {
      const t = rand(), px = w * (0.18 + t * 0.64), arch = Math.sin(t * Math.PI);
      const py = h * (0.62 - arch * 0.28 + (rand() - 0.5) * 0.14);
      const r = 32 + arch * 54 + rand() * 28;
      const grad = ctx.createRadialGradient(px, py - r * 0.18, r * 0.08, px, py, r);
      grad.addColorStop(0, 'rgba(255,253,248,0.44)');
      grad.addColorStop(0.55, 'rgba(244,242,238,0.18)');
      grad.addColorStop(1, 'rgba(240,242,246,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    }
    out.cloudSprite = { canvas: c, rx: 1, ry: 1, isColor: true, hasAlpha: true };
  }

  {
    const s = 128, c = makeCanvas(s, s), ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(s / 2, s / 2, 4, s / 2, s / 2, s / 2);
    g.addColorStop(0, 'rgba(255,253,248,0.82)');
    g.addColorStop(0.45, 'rgba(240,248,252,0.3)');
    g.addColorStop(1, 'rgba(240,248,252,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
    out.mistSprite = { canvas: c, rx: 1, ry: 1, isColor: true, hasAlpha: true };
  }

  cachedCanvases = out;
  return out;
}
