/**
 * Self-contained procedural canvas asset generator for Photo Booth Vol. 11
 * ("Holiday Memories"). All heavy canvases are generated lazily once and cached
 * in memory so live preview and high-res PNG export share exact pixel output.
 */

export interface HolidayMemoriesCanvases {
  bg: HTMLCanvasElement;
  stamp: HTMLCanvasElement;
  envelope: HTMLCanvasElement;
  seal: HTMLCanvasElement;
}

let cachedAssets: HolidayMemoriesCanvases | null = null;

function createRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s += 0x6d2b79f5;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function smoothstep(e0: number, e1: number, x: number): number {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}

function hash2(ix: number, iy: number): number {
  let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function noise2D(x: number, y: number): number {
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

function fbm(x: number, y: number, octaves: number): number {
  let val = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    val += amp * noise2D(x * freq, y * freq);
    freq *= 2.03;
    amp *= 0.5;
  }
  return val;
}

// Unified upper-left studio light vector: L = normalize(-0.55, -0.68, 0.48)
const lLen = Math.hypot(-0.55, -0.68, 0.48);
const LX = -0.55 / lLen;
const LY = -0.68 / lLen;
const LZ = 0.48 / lLen;
const hLen = Math.hypot(LX, LY, LZ + 1);
const HX = LX / hLen;
const HY = LY / hLen;
const HZ = (LZ + 1) / hLen;

/** 1. Painterly olive-sage striped cotton paper background (390×1150). */
function renderStripedBackground(): HTMLCanvasElement {
  const w = 390;
  const h = 1150;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  const img = ctx.createImageData(w, h);
  const d = img.data;
  const rand = createRng(122526);
  const stripeW = w / 9;

  for (let y = 0; y < h; y++) {
    const ny = y / h;
    for (let x = 0; x < w; x++) {
      const nx = x / w;
      const idx = (y * w + x) * 4;

      const paperTooth = (noise2D(x * 0.28, y * 0.28) - 0.5) * 9 + (rand() - 0.5) * 4.5;
      const diagLight = (1 - (nx * 0.45 + ny * 0.55)) * 12 - 5;

      const wobble =
        (fbm(x * 0.04, y * 0.06, 3) - 0.5) * 5.2 +
        (noise2D(x * 0.15, y * 0.45) - 0.5) * 2.4;
      const pos = (x + wobble) / stripeW;
      const bandIdx = Math.floor(pos);
      const frac = pos - bandIdx;
      const isGreen = bandIdx % 2 === 0;

      let greenAmt = isGreen ? 1 : 0;
      const edgeDist = Math.min(frac, 1 - frac) * stripeW;
      if (edgeDist < 3.2) {
        const dryMask = smoothstep(
          0,
          3.2,
          edgeDist + (noise2D(x * 0.6, y * 0.25) - 0.5) * 2.6
        );
        greenAmt = isGreen ? dryMask : 1 - dryMask;
      }

      const bristle =
        (noise2D(x * 0.95, y * 0.025) - 0.5) * 14 +
        (fbm(x * 0.08, y * 0.015, 2) - 0.5) * 10;

      const cr = 245 + paperTooth + diagLight;
      const cg = 240 + paperTooth + diagLight;
      const cb = 226 + paperTooth * 0.9 + diagLight * 0.9;

      const gr = 90 + bristle * 0.72 + paperTooth * 0.55 + diagLight * 0.65;
      const gg = 106 + bristle * 0.82 + paperTooth * 0.55 + diagLight * 0.65;
      const gb = 72 + bristle * 0.65 + paperTooth * 0.5 + diagLight * 0.55;

      d[idx] = clamp(cr * (1 - greenAmt) + gr * greenAmt, 0, 255);
      d[idx + 1] = clamp(cg * (1 - greenAmt) + gg * greenAmt, 0, 255);
      d[idx + 2] = clamp(cb * (1 - greenAmt) + gb * greenAmt, 0, 255);
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  // Fine white gouache splatters along left & right olive margins
  ctx.save();
  for (let i = 0; i < 240; i++) {
    const onLeft = rand() < 0.5;
    const sx = onLeft ? rand() * (w * 0.14) : w - rand() * (w * 0.14);
    const sy = rand() * (h * 0.84);
    const sr = rand() < 0.16 ? 1.8 + rand() * 2.1 : 0.6 + rand() * 1.1;
    ctx.fillStyle = `rgba(250, 247, 238, ${0.42 + rand() * 0.48})`;
    ctx.beginPath();
    ctx.ellipse(sx, sy, sr, sr * (0.75 + rand() * 0.5), rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  return canvas;
}

/** 2. Crinkled perforated postage-stamp paper strip (460×1540). */
function renderCrinkledStampPaper(): HTMLCanvasElement {
  const w = 460;
  const h = 1540;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  const img = ctx.createImageData(w, h);
  const d = img.data;
  const rand = createRng(91823);

  for (let y = 0; y < h; y++) {
    const ny = y / h;
    for (let x = 0; x < w; x++) {
      const nx = x / w;
      const idx = (y * w + x) * 4;

      const foldA = Math.sin(nx * 5.2 + ny * 9.8 + fbm(nx * 3.2, ny * 5.5, 3) * 3.8);
      const foldB = fbm(nx * 6.5, ny * 14.0, 3) - 0.5;
      const crinkle = foldA * 4.5 + foldB * 14;
      const fiber = (noise2D(x * 0.34, y * 0.34) - 0.5) * 6.5 + (rand() - 0.5) * 3.8;

      const r = 242 + crinkle * 0.72 + fiber;
      const g = 236 + crinkle * 0.7 + fiber * 0.96;
      const b = 223 + crinkle * 0.65 + fiber * 0.9;

      d[idx] = clamp(r, 0, 255);
      d[idx + 1] = clamp(g, 0, 255);
      d[idx + 2] = clamp(b, 0, 255);
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  // Semicircular postage-stamp perforations along all 4 edges
  ctx.save();
  ctx.globalCompositeOperation = "destination-out";
  ctx.fillStyle = "#000000";

  const rPerf = 9.2;
  const stepX = 32;
  const stepY = 32;

  for (let x = 22; x <= w - 22; x += stepX) {
    ctx.beginPath();
    ctx.arc(x, 0, rPerf, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x, h, rPerf, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let y = 22; y <= h - 22; y += stepY) {
    ctx.beginPath();
    ctx.arc(0, y, rPerf, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(w, y, rPerf, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  return canvas;
}

/** 3. Bottom embossed envelope / baroque filigree flap (540×374). */
function renderEmbossedEnvelope(): HTMLCanvasElement {
  const w = 540;
  const h = 374;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  const envPath = new Path2D();
  envPath.moveTo(0, 12);
  envPath.lineTo(w * 0.24, h * 0.38);
  envPath.quadraticCurveTo(w * 0.36, h * 0.22, w * 0.5, h * 0.14);
  envPath.quadraticCurveTo(w * 0.64, h * 0.22, w * 0.76, h * 0.38);
  envPath.lineTo(w, 12);
  envPath.lineTo(w, h);
  envPath.lineTo(0, h);
  envPath.closePath();

  ctx.save();
  ctx.fillStyle = "rgba(241, 235, 221, 0.88)";
  ctx.fill(envPath);
  ctx.clip(envPath);

  const drawEmbossedStroke = (
    drawFn: (c: CanvasRenderingContext2D) => void,
    lineWidth: number
  ) => {
    ctx.save();
    ctx.translate(2.0, 2.4);
    ctx.strokeStyle = "rgba(168, 156, 136, 0.48)";
    ctx.lineWidth = lineWidth;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    drawFn(ctx);
    ctx.restore();

    ctx.save();
    ctx.translate(-1.4, -1.6);
    ctx.strokeStyle = "rgba(255, 253, 248, 0.88)";
    ctx.lineWidth = lineWidth;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    drawFn(ctx);
    ctx.restore();

    ctx.save();
    ctx.strokeStyle = "rgba(232, 224, 206, 0.72)";
    ctx.lineWidth = lineWidth * 0.7;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    drawFn(ctx);
    ctx.restore();
  };

  drawEmbossedStroke((c) => {
    c.beginPath();
    c.moveTo(w * 0.16, h * 0.52);
    c.bezierCurveTo(w * 0.22, h * 0.22, w * 0.38, h * 0.16, w * 0.5, h * 0.16);
    c.bezierCurveTo(w * 0.62, h * 0.16, w * 0.78, h * 0.22, w * 0.84, h * 0.52);
    c.stroke();

    c.beginPath();
    c.moveTo(w * 0.21, h * 0.58);
    c.bezierCurveTo(w * 0.27, h * 0.3, w * 0.4, h * 0.23, w * 0.5, h * 0.23);
    c.bezierCurveTo(w * 0.6, h * 0.23, w * 0.73, h * 0.3, w * 0.79, h * 0.58);
    c.stroke();

    [-1, 1].forEach((dir) => {
      const cx = w * 0.5;
      c.beginPath();
      c.moveTo(cx + dir * 74, h * 0.28);
      c.bezierCurveTo(cx + dir * 130, h * 0.25, cx + dir * 168, h * 0.38, cx + dir * 150, h * 0.52);
      c.bezierCurveTo(cx + dir * 138, h * 0.6, cx + dir * 114, h * 0.55, cx + dir * 122, h * 0.44);
      c.stroke();

      c.beginPath();
      c.moveTo(cx + dir * 164, h * 0.54);
      c.bezierCurveTo(cx + dir * 212, h * 0.44, cx + dir * 256, h * 0.52, cx + dir * 246, h * 0.74);
      c.bezierCurveTo(cx + dir * 240, h * 0.86, cx + dir * 212, h * 0.86, cx + dir * 214, h * 0.72);
      c.stroke();

      c.beginPath();
      c.moveTo(cx + dir * 176, h * 0.66);
      c.quadraticCurveTo(cx + dir * 218, h * 0.64, cx + dir * 234, h * 0.88);
      c.moveTo(cx + dir * 142, h * 0.4);
      c.quadraticCurveTo(cx + dir * 178, h * 0.34, cx + dir * 198, h * 0.44);
      c.stroke();
    });
  }, 4.8);

  drawEmbossedStroke((c) => {
    c.beginPath();
    c.moveTo(0, 12);
    c.lineTo(w * 0.24, h * 0.38);
    c.moveTo(w, 12);
    c.lineTo(w * 0.76, h * 0.38);
    c.stroke();
  }, 2.4);

  ctx.restore();
  return canvas;
}

/** 4. Photorealistic 3D deep-crimson wax seal with raised pine tree relief (240×292). */
function render3DWaxSeal(): HTMLCanvasElement {
  const w = 240;
  const h = 292;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  const img = ctx.createImageData(w, h);
  const d = img.data;
  const cx = w * 0.5;
  const cy = h * 0.5;
  const rx = w * 0.42;
  const ry = h * 0.43;

  const motifCanvas = document.createElement("canvas");
  motifCanvas.width = w;
  motifCanvas.height = h;
  const mctx = motifCanvas.getContext("2d");
  if (!mctx) return canvas;

  mctx.fillStyle = "#000000";
  mctx.fillRect(0, 0, w, h);
  mctx.strokeStyle = "#ffffff";
  mctx.fillStyle = "#ffffff";
  mctx.lineCap = "round";
  mctx.lineJoin = "round";

  mctx.lineWidth = 7.5;
  mctx.beginPath();
  mctx.moveTo(cx, cy - 68);
  mctx.lineTo(cx, cy + 72);
  mctx.stroke();

  const tiers = [
    { y: -56, spread: 16, droop: 10, lw: 4.5 },
    { y: -38, spread: 26, droop: 14, lw: 5.0 },
    { y: -18, spread: 36, droop: 18, lw: 5.2 },
    { y: 2, spread: 44, droop: 20, lw: 5.4 },
    { y: 22, spread: 50, droop: 22, lw: 5.5 },
    { y: 42, spread: 46, droop: 20, lw: 5.2 },
    { y: 58, spread: 32, droop: 14, lw: 4.6 },
  ];

  tiers.forEach((t) => {
    mctx.lineWidth = t.lw;
    [-1, 1].forEach((dir) => {
      mctx.beginPath();
      mctx.moveTo(cx, cy + t.y);
      mctx.quadraticCurveTo(
        cx + dir * t.spread * 0.55,
        cy + t.y + t.droop * 0.4,
        cx + dir * t.spread,
        cy + t.y + t.droop
      );
      mctx.stroke();
      mctx.lineWidth = t.lw * 0.58;
      mctx.beginPath();
      mctx.moveTo(cx + dir * t.spread * 0.45, cy + t.y + t.droop * 0.45);
      mctx.lineTo(cx + dir * t.spread * 0.72, cy + t.y - 2);
      mctx.stroke();
      mctx.lineWidth = t.lw;
    });
  });

  mctx.lineWidth = 3.2;
  mctx.beginPath();
  mctx.ellipse(cx, cy, rx * 0.72, ry * 0.73, 0, 0, Math.PI * 2);
  mctx.stroke();

  const motifData = mctx.getImageData(0, 0, w, h).data;
  const H = new Float32Array(w * h);
  const Mask = new Float32Array(w * h);

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (x - cx) / rx;
      const dy = (y - cy) / ry;
      const ang = Math.atan2(dy, dx);
      const r = Math.hypot(dx, dy);

      const wobble =
        Math.sin(ang * 2 + 0.6) * 0.045 +
        Math.cos(ang * 3 - 0.9) * 0.032 +
        Math.sin(ang * 5 + 1.4) * 0.018 +
        (fbm(x * 0.035, y * 0.035, 2) - 0.5) * 0.04;
      const nr = r / (1 + wobble);
      if (nr > 1.02) continue;

      const idx = y * w + x;
      Mask[idx] = 1 - smoothstep(0.95, 1.01, nr);

      const rimBell = Math.exp(-Math.pow((nr - 0.84) / 0.13, 2)) * 22;
      const outerRoll = Math.sqrt(Math.max(0.01, 1 - clamp(nr * nr, 0, 0.99))) * 14;
      const basinDepth = (1 - smoothstep(0.64, 0.8, nr)) * 9;

      const mVal = motifData[idx * 4] / 255;
      const motifH = mVal * 6.5 * (1 - smoothstep(0.72, 0.82, nr));
      const waxMicro = (fbm(x * 0.08, y * 0.08, 3) - 0.5) * 1.1;

      H[idx] = outerRoll + rimBell - basinDepth + motifH + waxMicro;
    }
  }

  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const pIdx = y * w + x;
      const m = Mask[pIdx];
      if (m <= 0.01) continue;

      const idx = pIdx * 4;
      const dhdx = (H[y * w + (x + 1)] - H[y * w + (x - 1)]) * 0.52;
      const dhdy = (H[(y + 1) * w + x] - H[(y - 1) * w + x]) * 0.52;
      const nl = Math.hypot(-dhdx, -dhdy, 1) || 1;
      const nx = -dhdx / nl;
      const ny = -dhdy / nl;
      const nz = 1 / nl;

      const ndotl = Math.max(0.08, nx * LX + ny * LY + nz * LZ);
      const ndoth = Math.max(0, nx * HX + ny * HY + nz * HZ);
      const waxSpec = Math.pow(ndoth, 34) * 0.44 + Math.pow(ndoth, 8) * 0.12;

      const ao = clamp(0.54 + (H[pIdx] / 32) * 0.46, 0.44, 1.05);
      const lit = clamp((ndotl * 0.86 + 0.24) * ao, 0.25, 1.12);

      d[idx] = clamp(128 * lit + waxSpec * 195, 0, 255);
      d[idx + 1] = clamp(25 * lit + waxSpec * 78, 0, 255);
      d[idx + 2] = clamp(28 * lit + waxSpec * 74, 0, 255);
      d[idx + 3] = Math.round(clamp(m, 0, 1) * 255);
    }
  }
  ctx.putImageData(img, 0, 0);

  return canvas;
}

/** Shared translucent vintage botanical moth SVG markup (used in React & PNG export). */
export const HOLIDAY_MOTH_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 118"><g fill="rgba(252,248,240,0.84)" stroke="rgba(162,152,134,0.65)" stroke-width="1.05" stroke-linejoin="round"><path d="M77 48 C58 22, 24 12, 10 24 C4 32, 12 52, 26 62 C40 70, 62 66, 77 56 Z"/><path d="M83 48 C102 22, 136 12, 150 24 C156 32, 148 52, 134 62 C120 70, 98 66, 83 56 Z"/><path d="M77 58 C56 64, 34 74, 34 90 C34 102, 48 106, 60 98 C70 90, 75 76, 78 64 Z"/><path d="M83 58 C104 64, 126 74, 126 90 C126 102, 112 106, 100 98 C90 90, 85 76, 82 64 Z"/></g><g fill="none" stroke="rgba(148,138,120,0.52)" stroke-width="0.85" stroke-linecap="round"><path d="M74 50 C56 36, 36 28, 14 27"/><path d="M74 52 C54 44, 34 42, 15 41"/><path d="M74 54 C56 54, 38 56, 23 55"/><path d="M50 38 C46 46, 44 54, 48 61"/><path d="M32 30 C28 38, 28 48, 32 58" stroke-dasharray="2 2.5"/><path d="M86 50 C104 36, 124 28, 146 27"/><path d="M86 52 C106 44, 126 42, 145 41"/><path d="M86 54 C104 54, 122 56, 137 55"/><path d="M110 38 C114 46, 116 54, 112 61"/><path d="M128 30 C132 38, 132 48, 128 58" stroke-dasharray="2 2.5"/><path d="M74 62 C58 72, 46 82, 42 94"/><path d="M75 64 C64 78, 56 88, 55 98"/><path d="M86 62 C102 72, 114 82, 118 94"/><path d="M85 64 C96 78, 104 88, 105 98"/></g><g fill="rgba(255,253,248,0.72)" stroke="rgba(148,138,120,0.48)" stroke-width="0.8"><circle cx="42" cy="44" r="5.5"/><circle cx="42" cy="44" r="2.2" fill="rgba(168,158,140,0.45)"/><circle cx="118" cy="44" r="5.5"/><circle cx="118" cy="44" r="2.2" fill="rgba(168,158,140,0.45)"/><circle cx="52" cy="84" r="3.6"/><circle cx="108" cy="84" r="3.6"/></g><g fill="rgba(236,229,214,0.92)" stroke="rgba(130,120,104,0.72)" stroke-width="0.95"><ellipse cx="80" cy="45" rx="3.4" ry="5.5"/><ellipse cx="80" cy="60" rx="3.0" ry="11.5"/><line x1="77.5" y1="56" x2="82.5" y2="56"/><line x1="77.5" y1="61" x2="82.5" y2="61"/><line x1="78" y1="66" x2="82" y2="66"/><path d="M78.5 39 C75 28, 70 20, 62 15" fill="none" stroke-linecap="round"/><path d="M81.5 39 C85 28, 90 20, 98 15" fill="none" stroke-linecap="round"/></g></svg>`;

/** Return (and lazily generate once) all 4 photorealistic Holiday Memories canvases. */
export function getHolidayMemoriesCanvases(): HolidayMemoriesCanvases {
  if (!cachedAssets) {
    cachedAssets = {
      bg: renderStripedBackground(),
      stamp: renderCrinkledStampPaper(),
      envelope: renderEmbossedEnvelope(),
      seal: render3DWaxSeal(),
    };
  }
  return cachedAssets;
}
