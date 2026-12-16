"use client";

/**
 * Photorealistic procedural canvas renderer for Photo Booth Vol. 09 (Travel Notebook).
 * Renders each 3D/tactile layer ONCE per browser session and caches the offscreen
 * HTMLCanvasElement so gallery previews, live editor renders, and 3x PNG exports
 * blit instantaneously with zero mobile lag.
 */

export interface TravelNotebookCanvases {
  bg: HTMLCanvasElement;
  scrap: HTMLCanvasElement;
  tape: HTMLCanvasElement;
  coffee: HTMLCanvasElement;
  simit: HTMLCanvasElement;
}

let cachedAssets: TravelNotebookCanvases | null = null;

function createRng(seed: number) {
  let s = seed >>> 0;
  return function () {
    s += 0x6d2b79f5;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(v: number, min: number, max: number) {
  return v < min ? min : v > max ? max : v;
}

function smoothstep(edge0: number, edge1: number, x: number) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function hash2(ix: number, iy: number) {
  let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function noise2D(x: number, y: number) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm(x: number, y: number, octaves: number) {
  let val = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    val += amp * noise2D(x * freq, y * freq);
    freq *= 2.04;
    amp *= 0.5;
  }
  return val;
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function renderColdPressPaper(): HTMLCanvasElement {
  const w = 540;
  const h = 960;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  const img = ctx.createImageData(w, h);
  const d = img.data;
  const rand = createRng(202616);

  const heightField = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const coarse = fbm(x * 0.048, y * 0.048, 3);
      const tooth = noise2D(x * 0.24, y * 0.24) * 0.55 + noise2D(x * 0.52, y * 0.52) * 0.25;
      heightField[y * w + x] = coarse * 0.65 + tooth * 0.35;
    }
  }

  const plLen = Math.hypot(-0.6, -0.7, 0.4);
  const PLX = -0.6 / plLen;
  const PLY = -0.7 / plLen;
  const PLZ = 0.4 / plLen;

  for (let y = 0; y < h; y++) {
    const ny = y / h;
    const yPrev = y > 0 ? y - 1 : 0;
    const yNext = y < h - 1 ? y + 1 : h - 1;

    for (let x = 0; x < w; x++) {
      const nx = x / w;
      const xPrev = x > 0 ? x - 1 : 0;
      const xNext = x < w - 1 ? x + 1 : w - 1;
      const pIdx = y * w + x;
      const idx = pIdx * 4;

      const dx = (heightField[y * w + xNext] - heightField[y * w + xPrev]) * 2.8;
      const dy = (heightField[yNext * w + x] - heightField[yPrev * w + x]) * 2.8;
      const nLen = Math.hypot(-dx, -dy, 1) || 1;
      const ndotl = (-dx * PLX + -dy * PLY + PLZ) / nLen;
      const bumpDelta = (ndotl - 0.38) * 34 + (heightField[pIdx] - 0.5) * 14;

      const sunTopLeft = Math.exp(-(((nx - 0.22) * (nx - 0.22)) / 0.14 + ((ny - 0.08) * (ny - 0.08)) / 0.025));
      const sunMidRight = Math.exp(-(((nx - 0.78) * (nx - 0.78)) / 0.16 + ((ny - 0.4) * (ny - 0.4)) / 0.06));
      const sunBottom = Math.exp(-(((nx - 0.5) * (nx - 0.5)) / 0.22 + ((ny - 0.92) * (ny - 0.92)) / 0.025));
      const sunBoost = (sunTopLeft + sunMidRight * 0.85 + sunBottom * 0.9) * 8.5;

      const yBand1 = ny - (0.195 + (nx - 0.5) * 0.028);
      const shadowBand1 = Math.exp(-(yBand1 * yBand1) / 0.0022) * 20;

      const yBand2 = ny - (0.74 + (nx - 0.5) * 0.035);
      const sideWeight = 0.55 + 0.45 * Math.abs(nx - 0.5) * 2;
      const shadowBand2 = Math.exp(-(yBand2 * yBand2) / 0.0048) * 16.5 * sideWeight;

      const cornerDist = Math.hypot((nx - 0.5) * 1.15, (ny - 0.5) * 1.05);
      const vignette = smoothstep(0.45, 0.85, cornerDist) * 11;

      const grain = (rand() - 0.5) * 7;
      const fleck = rand() < 0.009 ? -(rand() * 18 + 6) : 0;

      const r = 230 + sunBoost - shadowBand1 - shadowBand2 - vignette + bumpDelta + grain + fleck;
      const g =
        230 +
        sunBoost -
        shadowBand1 * 0.96 -
        shadowBand2 * 0.97 -
        vignette +
        bumpDelta +
        grain +
        fleck * 0.95;
      const b =
        221 +
        sunBoost * 0.95 -
        shadowBand1 * 0.98 -
        shadowBand2 * 0.96 -
        vignette * 1.05 +
        bumpDelta * 0.92 +
        grain +
        fleck * 0.85;

      d[idx] = clamp(r, 0, 255);
      d[idx + 1] = clamp(g, 0, 255);
      d[idx + 2] = clamp(b, 0, 255);
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  ctx.save();
  ctx.strokeStyle = "rgba(110, 102, 88, 0.08)";
  ctx.lineWidth = 0.85;
  for (let i = 0; i < 240; i++) {
    const fx = rand() * w;
    const fy = rand() * h;
    const ang = rand() * Math.PI * 2;
    const len = 3.5 + rand() * 9;
    ctx.beginPath();
    ctx.moveTo(fx, fy);
    ctx.quadraticCurveTo(
      fx + Math.cos(ang + 0.35) * len * 0.5,
      fy + Math.sin(ang + 0.35) * len * 0.5,
      fx + Math.cos(ang) * len,
      fy + Math.sin(ang) * len
    );
    ctx.stroke();
  }
  ctx.restore();

  return canvas;
}

function renderTornScrap(): HTMLCanvasElement {
  const w = 280;
  const h = 380;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  const rand = createRng(8842);
  ctx.clearRect(0, 0, w, h);
  ctx.beginPath();
  ctx.moveTo(0, 6);
  ctx.lineTo(w - 18, 4);
  for (let y = 14; y < h - 16; y += 7) {
    ctx.lineTo(w - 12 - rand() * 14 + Math.sin(y * 0.055) * 4, y);
  }
  ctx.lineTo(w - 22, h - 10);
  for (let x = w - 34; x > 10; x -= 9) {
    ctx.lineTo(x, h - 18 - (w - x) * 0.14 + (rand() - 0.5) * 10);
  }
  ctx.lineTo(0, h - 48);
  ctx.closePath();

  ctx.save();
  ctx.clip();
  ctx.fillStyle = "#e7e7e2";
  ctx.fillRect(0, 0, w, h);

  for (let i = 0; i < 2800; i++) {
    ctx.fillStyle = rand() > 0.5 ? "rgba(255,255,255,0.24)" : "rgba(92,98,104,0.065)";
    ctx.fillRect(rand() * w, rand() * h, 1.5, 1.5);
  }

  ctx.strokeStyle = "rgba(120, 128, 134, 0.35)";
  ctx.lineWidth = 1.15;
  const lineSpacing = (h - 46) / 13;
  for (let i = 1; i <= 13; i++) {
    const ly = 16 + i * lineSpacing;
    ctx.beginPath();
    ctx.moveTo(0, ly);
    ctx.lineTo(w, ly);
    ctx.stroke();
  }
  ctx.restore();

  ctx.strokeStyle = "rgba(255, 255, 255, 0.6)";
  ctx.lineWidth = 1.4;
  ctx.stroke();

  return canvas;
}

function renderMaskingTape(): HTMLCanvasElement {
  const w = 180;
  const h = 48;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  const rand = createRng(5192);
  ctx.clearRect(0, 0, w, h);
  ctx.beginPath();
  ctx.moveTo(8, 5);
  ctx.lineTo(w - 8, 4);
  for (let y = 10; y <= h - 6; y += 5) ctx.lineTo(w - 5 - rand() * 7, y);
  ctx.lineTo(8, h - 5);
  for (let y = h - 10; y >= 8; y -= 5) ctx.lineTo(5 + rand() * 7, y);
  ctx.closePath();

  ctx.save();
  ctx.clip();
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, "rgba(222, 213, 190, 0.86)");
  g.addColorStop(0.5, "rgba(222, 213, 190, 0.80)");
  g.addColorStop(1, "rgba(216, 206, 182, 0.86)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = "rgba(165, 152, 124, 0.22)";
  ctx.lineWidth = 0.8;
  for (let x = 10; x < w - 10; x += 3.5) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + (rand() - 0.5) * 2.5, h);
    ctx.stroke();
  }
  ctx.restore();

  return canvas;
}

function render3DTurkishCoffee(): HTMLCanvasElement {
  const size = 480;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  const img = ctx.createImageData(size, size);
  const d = img.data;

  const lLen = Math.hypot(-0.48, -0.52, 0.7);
  const LX = -0.48 / lLen;
  const LY = -0.52 / lLen;
  const LZ = 0.7 / lLen;
  const hLen = Math.hypot(LX, LY, LZ + 1);
  const HX = LX / hLen;
  const HY = LY / hLen;
  const HZ = (LZ + 1) / hLen;

  const cx = 248;
  const cy = 236;
  const saucerR = 204;
  const cupOuterR = 128;
  const cupInnerR = 113;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const dx = x - cx;
      const dy = y - cy;
      const r = Math.hypot(dx, dy);
      const ang = Math.atan2(dy, dx);

      const sDist = Math.hypot(x - (cx + 12), y - (cy + 16));
      let bgShadowA = 0;
      if (sDist < saucerR + 24) {
        bgShadowA = (1 - smoothstep(saucerR - 10, saucerR + 24, sDist)) * 0.34;
      }

      if (r <= saucerR) {
        const nr = r / saucerR;
        const cosA = dx / (r || 1);
        const sinA = dy / (r || 1);

        let slope = 0;
        if (nr > 0.62 && nr < 0.94) slope = -0.32 * Math.sin(((nr - 0.62) / 0.32) * Math.PI);
        else if (nr >= 0.94) slope = 0.55 * ((nr - 0.94) / 0.06);

        const nx = cosA * slope;
        const ny = sinA * slope;
        const nz = Math.sqrt(Math.max(0.05, 1 - slope * slope));
        const ndotl = Math.max(0.18, nx * LX + ny * LY + nz * LZ);
        const ndoth = Math.max(0, nx * HX + ny * HY + nz * HZ);
        const glazeSpec = Math.pow(ndoth, 46) * 0.42;

        const petal12 = Math.cos(ang * 12);
        const petal24 = Math.cos(ang * 24);
        let pr = 236;
        let pg = 228;
        let pb = 214;

        if (nr > 0.955) {
          pr = 96;
          pg = 54;
          pb = 38;
        } else if (nr > 0.87) {
          const wave = nr + petal12 * 0.018;
          if (wave > 0.9) {
            pr = 172;
            pg = 80;
            pb = 48;
          } else {
            pr = 234;
            pg = 224;
            pb = 208;
          }
          if (Math.abs(petal24) > 0.86 && nr > 0.91 && nr < 0.94) {
            pr = 242;
            pg = 232;
            pb = 212;
          }
        } else if (nr > 0.72) {
          const medDist = Math.hypot((nr - 0.795) * 14, Math.sin(ang * 6) * 2.1);
          if (medDist < 0.72) {
            pr = 74;
            pg = 132;
            pb = 124;
            if (medDist < 0.32) {
              pr = 186;
              pg = 92;
              pb = 62;
            }
          } else if (Math.abs(nr - 0.795) < 0.012 || Math.abs(nr - 0.865) < 0.008) {
            pr = 32;
            pg = 48;
            pb = 72;
          } else if (petal12 > 0.45 && nr < 0.84) {
            pr = 168;
            pg = 79;
            pb = 50;
          }
        } else if (nr > 0.68) {
          pr = 98;
          pg = 62;
          pb = 46;
        }

        const cupShadowDist = Math.hypot(x - (cx + 12), y - (cy + 14));
        const cupShadow = 1 - (1 - smoothstep(cupOuterR - 4, cupOuterR + 26, cupShadowDist)) * 0.48;

        const lit = (ndotl * 0.76 + 0.34) * cupShadow;
        const fr = pr * lit + glazeSpec * 255;
        const fg = pg * lit + glazeSpec * 250;
        const fb = pb * lit + glazeSpec * 242;

        const edgeA = 1 - smoothstep(saucerR - 1.5, saucerR, r);
        const outA = edgeA + bgShadowA * (1 - edgeA);
        d[idx] = clamp((fr * edgeA + 28 * bgShadowA * (1 - edgeA)) / (outA || 1), 0, 255);
        d[idx + 1] = clamp((fg * edgeA + 20 * bgShadowA * (1 - edgeA)) / (outA || 1), 0, 255);
        d[idx + 2] = clamp((fb * edgeA + 14 * bgShadowA * (1 - edgeA)) / (outA || 1), 0, 255);
        d[idx + 3] = Math.round(clamp(outA, 0, 1) * 255);
      } else if (bgShadowA > 0.004) {
        d[idx] = 28;
        d[idx + 1] = 20;
        d[idx + 2] = 14;
        d[idx + 3] = Math.round(bgShadowA * 255);
      }

      if (r <= cupOuterR) {
        if (r >= cupInnerR) {
          const tLip = (r - cupInnerR) / (cupOuterR - cupInnerR);
          const lipU = (tLip - 0.5) * 2;
          const cosA = dx / (r || 1);
          const sinA = dy / (r || 1);
          const nx = cosA * lipU * 0.85;
          const ny = sinA * lipU * 0.85;
          const nz = Math.sqrt(Math.max(0.05, 1 - nx * nx - ny * ny));
          const ndotl = Math.max(0.25, nx * LX + ny * LY + nz * LZ);
          const ndoth = Math.max(0, nx * HX + ny * HY + nz * HZ);
          const spec = Math.pow(ndoth, 56) * 0.56;

          const innerShade = tLip < 0.25 ? 0.84 + tLip * 0.64 : 1.0;
          const base = 232 * (ndotl * 0.62 + 0.44) * innerShade;
          d[idx] = clamp(base + spec * 255, 0, 255);
          d[idx + 1] = clamp(base - 3 + spec * 252, 0, 255);
          d[idx + 2] = clamp(base - 8 + spec * 246, 0, 255);
          d[idx + 3] = 255;
        } else {
          const nr = r / cupInnerR;
          const qx = fbm(x * 0.022 + 1.4, y * 0.022 + 2.1, 3);
          const qy = fbm(x * 0.022 + 5.2, y * 0.022 + 1.3, 3);
          const swirl = fbm(x * 0.028 + qx * 2.2, y * 0.028 + qy * 2.2, 4);

          const dirBias = smoothstep(-0.35, 0.75, (dx / cupInnerR) * 0.65 + (dy / cupInnerR) * 0.45);
          const rimRing = smoothstep(0.62, 0.98, nr) * 0.55;
          const cremaAmt = clamp(swirl * 0.95 + dirBias * 0.42 + rimRing - 0.36, 0, 1);

          let cr: number;
          let cg: number;
          let cb: number;
          if (cremaAmt < 0.35) {
            const k = cremaAmt / 0.35;
            cr = 31 + (99 - 31) * k;
            cg = 12 + (53 - 12) * k;
            cb = 5 + (25 - 5) * k;
          } else if (cremaAmt < 0.72) {
            const k = (cremaAmt - 0.35) / 0.37;
            cr = 99 + (168 - 99) * k;
            cg = 53 + (108 - 53) * k;
            cb = 25 + (61 - 25) * k;
          } else {
            const k = (cremaAmt - 0.72) / 0.28;
            cr = 168 + (232 - 168) * k;
            cg = 108 + (195 - 108) * k;
            cb = 61 + (148 - 61) * k;
          }

          const rimAO =
            1 - smoothstep(0.76, 1.0, nr) * (0.42 - (dx / cupInnerR) * 0.22 - (dy / cupInnerR) * 0.22);
          const aoClamped = clamp(rimAO, 0.42, 1.05);
          d[idx] = clamp(cr * aoClamped, 0, 255);
          d[idx + 1] = clamp(cg * aoClamped, 0, 255);
          d[idx + 2] = clamp(cb * aoClamped, 0, 255);
          d[idx + 3] = 255;
        }
      }
    }
  }
  ctx.putImageData(img, 0, 0);

  // 3D white glazed ceramic handle pointing left (9 o'clock)
  ctx.save();
  ctx.fillStyle = "rgba(28, 16, 10, 0.34)";
  drawRoundedRectPath(ctx, cx - cupOuterR - 64, cy - 6, 72, 30, 14);
  ctx.fill();

  const hGrad = ctx.createLinearGradient(0, cy - 16, 0, cy + 16);
  hGrad.addColorStop(0, "#ffffff");
  hGrad.addColorStop(0.28, "#f5f2eb");
  hGrad.addColorStop(0.72, "#cfc6ba");
  hGrad.addColorStop(1, "#8c8175");
  ctx.fillStyle = hGrad;
  drawRoundedRectPath(ctx, cx - cupOuterR - 68, cy - 14, 72, 28, 13);
  ctx.fill();

  ctx.strokeStyle = "rgba(255, 255, 255, 0.82)";
  ctx.lineWidth = 2.5;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(cx - cupOuterR - 58, cy - 7);
  ctx.lineTo(cx - cupOuterR - 4, cy - 7);
  ctx.stroke();
  ctx.restore();

  // Glistening coffee crema micro-bubbles
  const rand = createRng(90321);
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, cupInnerR - 2, 0, Math.PI * 2);
  ctx.clip();

  for (let i = 0; i < 360; i++) {
    const ang = rand() * Math.PI * 2;
    const rad = Math.sqrt(rand()) * (cupInnerR - 6);
    const bx = cx + Math.cos(ang) * rad;
    const by = cy + Math.sin(ang) * rad;
    const br = 0.8 + rand() * 2.5;
    ctx.strokeStyle = "rgba(28, 11, 4, 0.45)";
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.stroke();
    if (rand() > 0.35) {
      ctx.fillStyle = "rgba(255, 245, 228, 0.72)";
      ctx.beginPath();
      ctx.arc(bx - br * 0.32, by - br * 0.32, Math.max(0.5, br * 0.36), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.strokeStyle = "rgba(255, 248, 238, 0.32)";
  ctx.lineWidth = 4.5;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(cx, cy, cupInnerR - 14, -2.55, -1.75);
  ctx.stroke();
  ctx.restore();

  // Tilted 3D powdered Turkish delight (lokum) cube at ~7 o'clock
  ctx.save();
  ctx.translate(cx - 72, cy + 126);
  ctx.rotate(0.46);

  ctx.fillStyle = "rgba(26, 14, 8, 0.42)";
  drawRoundedRectPath(ctx, -24, -18, 60, 50, 10);
  ctx.fill();

  const sideGrad = ctx.createLinearGradient(-28, -24, 28, 24);
  sideGrad.addColorStop(0, "#dfd3cb");
  sideGrad.addColorStop(0.55, "#bf8c7c");
  sideGrad.addColorStop(1, "#875447");
  ctx.fillStyle = sideGrad;
  drawRoundedRectPath(ctx, -28, -24, 56, 46, 9);
  ctx.fill();

  const topGrad = ctx.createLinearGradient(-24, -20, 22, 18);
  topGrad.addColorStop(0, "#f4efe9");
  topGrad.addColorStop(0.65, "#dfd3cb");
  topGrad.addColorStop(1, "#bfa194");
  ctx.fillStyle = topGrad;
  drawRoundedRectPath(ctx, -24, -21, 48, 38, 7);
  ctx.fill();

  for (let i = 0; i < 650; i++) {
    const px = -26 + rand() * 52;
    const py = -22 + rand() * 42;
    const pr = 0.7 + rand() * 1.9;
    ctx.fillStyle =
      rand() > 0.25
        ? `rgba(255, 253, 249, ${0.42 + rand() * 0.48})`
        : "rgba(176, 145, 134, 0.35)";
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  return canvas;
}

function render3DSimit(): HTMLCanvasElement {
  const size = 480;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  const img = ctx.createImageData(size, size);
  const d = img.data;

  const slLen = Math.hypot(-0.55, -0.65, 0.52);
  const LX = -0.55 / slLen;
  const LY = -0.65 / slLen;
  const LZ = 0.52 / slLen;
  const hLen = Math.hypot(LX, LY, LZ + 1);
  const HX = LX / hLen;
  const HY = LY / hLen;
  const HZ = (LZ + 1) / hLen;

  const cx = size * 0.49;
  const cy = size * 0.49;
  const baseR = 154;
  const baseTube = 56;

  function getRingGeom(theta: number) {
    const R = baseR + Math.sin(theta * 2 + 0.5) * 4.6 + Math.cos(theta * 3 - 0.8) * 3.3;
    const tube = baseTube + Math.sin(theta * 3 + 1.1) * 3.2 + Math.cos(theta * 5) * 1.8;
    return { R, tube };
  }

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const dx = x - cx;
      const dy = y - cy;
      const dist = Math.hypot(dx, dy);
      const theta = Math.atan2(dy, dx);
      const { R, tube } = getRingGeom(theta);
      const radialOffset = dist - R;
      const absOff = Math.abs(radialOffset);

      const sdx = x - (cx + 12);
      const sdy = y - (cy + 15);
      const sDist = Math.hypot(sdx, sdy);
      const sTheta = Math.atan2(sdy, sdx);
      const sGeom = getRingGeom(sTheta);
      const sOff = Math.abs(sDist - sGeom.R);
      let shadowAlpha = 0;
      if (sOff < sGeom.tube + 24) {
        shadowAlpha = (1 - smoothstep(sGeom.tube * 0.52, sGeom.tube + 24, sOff)) * 0.42;
      }

      if (absOff <= tube) {
        const u = radialOffset / tube;
        const nzBase = Math.sqrt(Math.max(0.001, 1 - u * u));
        const radialPhase = Math.asin(clamp(u, -0.999, 0.999));

        const twistArg = theta * 14 + radialPhase * 2.5;
        const twistWave = Math.sin(twistArg);
        const twistDeriv = Math.cos(twistArg);

        const fbmVal = fbm(x * 0.055, y * 0.055, 4);
        const fbmDx = fbm((x + 1.5) * 0.055, y * 0.055, 3) - fbmVal;
        const fbmDy = fbm(x * 0.055, (y + 1.5) * 0.055, 3) - fbmVal;

        const cosT = Math.cos(theta);
        const sinT = Math.sin(theta);
        let nx = u * cosT + (-sinT * twistDeriv * 0.36 + cosT * twistDeriv * 0.16) + fbmDx * 1.45;
        let ny = u * sinT + (cosT * twistDeriv * 0.36 + sinT * twistDeriv * 0.16) + fbmDy * 1.45;
        let nz = nzBase + twistWave * 0.14;

        const nLen = Math.hypot(nx, ny, nz) || 1;
        nx /= nLen;
        ny /= nLen;
        nz /= nLen;

        const ndotl = Math.max(0, nx * LX + ny * LY + nz * LZ);
        const ndoth = Math.max(0, nx * HX + ny * HY + nz * HZ);
        const spec = Math.pow(ndoth, 28) * 0.25;

        const valleyAO = 0.58 + 0.42 * (twistWave * 0.5 + 0.5);
        const holeAO = u < -0.25 ? 0.68 + 0.32 * (1 + u) : 1.0;
        const ao = valleyAO * holeAO * (0.44 + 0.56 * nzBase);

        const light = clamp(ndotl * 0.88 + 0.22, 0, 1.15) * ao;
        const t = clamp(light + (fbmVal - 0.5) * 0.24, 0, 1);

        let r: number;
        let g: number;
        let b: number;
        if (t < 0.5) {
          const k = t * 2;
          r = 61 + (148 - 61) * k;
          g = 23 + (68 - 23) * k;
          b = 5 + (16 - 5) * k;
        } else {
          const k = (t - 0.5) * 2;
          r = 148 + (207 - 148) * k;
          g = 68 + (116 - 68) * k;
          b = 16 + (38 - 16) * k;
        }

        r += spec * 255;
        g += spec * 215;
        b += spec * 155;

        const edgeAlpha = 1 - smoothstep(tube - 1.6, tube, absOff);
        const outA = edgeAlpha + shadowAlpha * (1 - edgeAlpha);
        d[idx] = clamp((r * edgeAlpha + 32 * shadowAlpha * (1 - edgeAlpha)) / (outA || 1), 0, 255);
        d[idx + 1] = clamp((g * edgeAlpha + 22 * shadowAlpha * (1 - edgeAlpha)) / (outA || 1), 0, 255);
        d[idx + 2] = clamp((b * edgeAlpha + 12 * shadowAlpha * (1 - edgeAlpha)) / (outA || 1), 0, 255);
        d[idx + 3] = Math.round(clamp(outA, 0, 1) * 255);
      } else if (shadowAlpha > 0.004) {
        d[idx] = 32;
        d[idx + 1] = 22;
        d[idx + 2] = 12;
        d[idx + 3] = Math.round(shadowAlpha * 255);
      }
    }
  }
  ctx.putImageData(img, 0, 0);

  const rand = createRng(77419);
  for (let i = 0; i < 3500; i++) {
    const theta = rand() * Math.PI * 2;
    const { R, tube } = getRingGeom(theta);
    const phi = (rand() - 0.5) * Math.PI * 0.94;
    const u = Math.sin(phi);
    const nz = Math.cos(phi);
    const rad = R + u * (tube - 2.2);
    const sx = cx + Math.cos(theta) * rad;
    const sy = cy + Math.sin(theta) * rad;

    const cosT = Math.cos(theta);
    const sinT = Math.sin(theta);
    const twistArg = theta * 14 + phi * 2.5;
    const twistAO = 0.62 + 0.38 * (Math.sin(twistArg) * 0.5 + 0.5);
    const ndotl = Math.max(0.08, u * cosT * LX + u * sinT * LY + nz * LZ);
    const shade = clamp((ndotl * 0.88 + 0.24) * twistAO, 0.24, 1.08);

    const sr = clamp(Math.round((180 + rand() * 34) * shade + 34 * shade), 0, 255);
    const sg = clamp(Math.round((130 + rand() * 36) * shade + 26 * shade), 0, 255);
    const sb = clamp(Math.round((70 + rand() * 32) * shade + 18 * shade), 0, 255);

    const rot = theta + Math.PI * 0.5 + (rand() - 0.5) * 1.1;
    const rx = (2.8 + rand() * 1.1) * (0.45 + 0.55 * nz);
    const ry = (1.3 + rand() * 0.45) * (0.55 + 0.45 * nz);

    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(rot);
    ctx.fillStyle = "rgba(34, 12, 3, 0.55)";
    ctx.beginPath();
    ctx.ellipse(0.7, 0.8, rx * 1.05, ry * 1.05, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = `rgb(${sr},${sg},${sb})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  return canvas;
}

/** Return (and lazily generate once) all 5 photorealistic Travel Notebook canvases. */
export function getTravelNotebookCanvases(): TravelNotebookCanvases {
  if (!cachedAssets) {
    cachedAssets = {
      bg: renderColdPressPaper(),
      scrap: renderTornScrap(),
      tape: renderMaskingTape(),
      coffee: render3DTurkishCoffee(),
      simit: render3DSimit(),
    };
  }
  return cachedAssets;
}
