/**
 * Self-contained procedural canvas asset generator for Photo Booth Vol. 12
 * ("Christmas Gingham Polaroid Collage"). Lazily generated once and cached in
 * memory so the live preview and 1080×1920 PNG export share identical pixels.
 */

export interface ChristmasGinghamCanvases {
  bg: HTMLCanvasElement;
  frame1: HTMLCanvasElement;
  frame2: HTMLCanvasElement;
  frame3: HTMLCanvasElement;
  heart1: HTMLCanvasElement;
  hollyTop: HTMLCanvasElement;
  stockings: HTMLCanvasElement;
  tag: HTMLCanvasElement;
  carousel: HTMLCanvasElement;
  heart2: HTMLCanvasElement;
  miniCane: HTMLCanvasElement;
  tree: HTMLCanvasElement;
}

let cachedAssets: ChristmasGinghamCanvases | null = null;
let cachedPaperPattern: CanvasPattern | null = null;

function createRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s += 0x6d2b79f5;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function getColdPressTooth(ctx: CanvasRenderingContext2D): CanvasPattern | null {
  if (cachedPaperPattern) return cachedPaperPattern;
  const t = document.createElement("canvas");
  t.width = 128;
  t.height = 128;
  const tc = t.getContext("2d");
  if (!tc) return null;
  const img = tc.createImageData(128, 128);
  const rand = createRng(99123);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 236 + (rand() - 0.5) * 34;
    img.data[i] = v;
    img.data[i + 1] = v - 2;
    img.data[i + 2] = v - 6;
    img.data[i + 3] = 255;
  }
  tc.putImageData(img, 0, 0);
  cachedPaperPattern = ctx.createPattern(t, "repeat");
  return cachedPaperPattern;
}

function finishHandCutSticker(canvas: HTMLCanvasElement, borderPx: number, seed: number) {
  const w = canvas.width;
  const h = canvas.height;
  const art = document.createElement("canvas");
  art.width = w;
  art.height = h;
  const actx = art.getContext("2d");
  if (!actx) return;
  actx.drawImage(canvas, 0, 0);

  const tooth = getColdPressTooth(actx);
  if (tooth) {
    actx.save();
    actx.globalCompositeOperation = "source-atop";
    actx.globalAlpha = 0.24;
    actx.fillStyle = tooth;
    actx.fillRect(0, 0, w, h);
    actx.restore();
  }

  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.clearRect(0, 0, w, h);

  const mask = document.createElement("canvas");
  mask.width = w;
  mask.height = h;
  const mctx = mask.getContext("2d");
  if (!mctx) {
    ctx.drawImage(art, 0, 0);
    return;
  }

  const rand = createRng(seed);
  const steps = 18;
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const r = borderPx + (rand() - 0.5) * 1.4;
    mctx.drawImage(art, Math.cos(a) * r, Math.sin(a) * r);
  }
  mctx.globalCompositeOperation = "source-in";
  mctx.fillStyle = "#f4eee2";
  mctx.fillRect(0, 0, w, h);

  const maskTooth = getColdPressTooth(mctx);
  if (maskTooth) {
    mctx.globalCompositeOperation = "source-atop";
    mctx.globalAlpha = 0.16;
    mctx.fillStyle = maskTooth;
    mctx.fillRect(0, 0, w, h);
  }

  ctx.drawImage(mask, 0, 0);
  ctx.drawImage(art, 0, 0);
}

function drawGoldStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rOuter: number,
  rInner: number
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? rOuter : rInner;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  const g = ctx.createRadialGradient(-rOuter * 0.2, -rOuter * 0.2, 1, 0, 0, rOuter);
  g.addColorStop(0, "#d2ad6c");
  g.addColorStop(0.65, "#a8854d");
  g.addColorStop(1, "#7f5f2f");
  ctx.fillStyle = g;
  ctx.fill();
  ctx.restore();
}

function drawHollyLeaf(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  len: number,
  wid: number,
  angle: number,
  tone: [string, string, string]
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(len * 0.16, -wid * 0.55, len * 0.24, -wid * 0.84);
  ctx.quadraticCurveTo(len * 0.36, -wid * 0.44, len * 0.52, -wid * 0.94);
  ctx.quadraticCurveTo(len * 0.66, -wid * 0.46, len * 0.78, -wid * 0.72);
  ctx.quadraticCurveTo(len * 0.88, -wid * 0.25, len, 0);
  ctx.quadraticCurveTo(len * 0.88, wid * 0.25, len * 0.78, wid * 0.72);
  ctx.quadraticCurveTo(len * 0.66, wid * 0.46, len * 0.52, wid * 0.94);
  ctx.quadraticCurveTo(len * 0.36, wid * 0.44, len * 0.24, wid * 0.84);
  ctx.quadraticCurveTo(len * 0.16, wid * 0.55, 0, 0);
  ctx.closePath();

  const g = ctx.createLinearGradient(0, -wid, len, wid);
  g.addColorStop(0, tone[0]);
  g.addColorStop(0.52, tone[1]);
  g.addColorStop(1, tone[2]);
  ctx.fillStyle = g;
  ctx.fill();

  ctx.strokeStyle = "rgba(20, 38, 22, 0.58)";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.strokeStyle = "rgba(220, 230, 194, 0.65)";
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(4, 0);
  ctx.lineTo(len * 0.92, 0);
  ctx.stroke();

  ctx.strokeStyle = "rgba(24, 44, 24, 0.36)";
  ctx.lineWidth = 1.0;
  [0.24, 0.52, 0.76].forEach((t) => {
    ctx.beginPath();
    ctx.moveTo(len * t, 0);
    ctx.lineTo(len * (t + 0.09), -wid * 0.54);
    ctx.moveTo(len * t, 0);
    ctx.lineTo(len * (t + 0.09), wid * 0.54);
    ctx.stroke();
  });
  ctx.restore();
}

function drawBerry(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  const g = ctx.createRadialGradient(x - r * 0.32, y - r * 0.32, r * 0.1, x, y, r);
  g.addColorStop(0, "#e64c42");
  g.addColorStop(0.45, "#b2201b");
  g.addColorStop(1, "#580b09");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(64, 10, 8, 0.45)";
  ctx.lineWidth = 1.0;
  ctx.stroke();
  ctx.fillStyle = "rgba(255, 246, 240, 0.88)";
  ctx.beginPath();
  ctx.arc(x - r * 0.32, y - r * 0.32, r * 0.25, 0, Math.PI * 2);
  ctx.fill();
}

function renderBurgundyPolaroid(seed: number): HTMLCanvasElement {
  const w = 520;
  const h = 590;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  const rand = createRng(seed);

  const p = new Path2D();
  p.moveTo(2 + rand() * 1.5, 2 + rand() * 1.5);
  for (let x = 26; x < w - 20; x += 28) p.lineTo(x, 1.5 + (rand() - 0.5) * 1.8);
  p.lineTo(w - 2, 2 + rand() * 1.5);
  for (let y = 26; y < h - 20; y += 28) p.lineTo(w - 1.5 + (rand() - 0.5) * 1.8, y);
  p.lineTo(w - 2, h - 2);
  for (let x = w - 26; x > 20; x -= 28) p.lineTo(x, h - 1.5 + (rand() - 0.5) * 1.8);
  p.lineTo(2, h - 2);
  for (let y = h - 26; y > 20; y -= 28) p.lineTo(1.5 + (rand() - 0.5) * 1.8, y);
  p.closePath();

  ctx.save();
  ctx.clip(p);

  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, "#5a1219");
  bg.addColorStop(0.55, "#500e15");
  bg.addColorStop(1, "#430a10");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  for (let i = 0; i < 16; i++) {
    const mx = rand() * w;
    const my = rand() * h;
    const mr = 60 + rand() * 140;
    const mg = ctx.createRadialGradient(mx, my, 4, mx, my, mr);
    mg.addColorStop(0, rand() > 0.5 ? "rgba(116, 32, 40, 0.16)" : "rgba(32, 4, 8, 0.18)");
    mg.addColorStop(1, "rgba(80, 14, 21, 0)");
    ctx.fillStyle = mg;
    ctx.fillRect(0, 0, w, h);
  }

  for (let i = 0; i < 3200; i++) {
    ctx.fillStyle = rand() > 0.5 ? "rgba(255, 224, 220, 0.045)" : "rgba(18, 2, 4, 0.08)";
    ctx.fillRect(rand() * w, rand() * h, 1.8, 1.8);
  }

  ctx.strokeStyle = "rgba(240, 198, 192, 0.16)";
  ctx.lineWidth = 2.4;
  ctx.stroke(p);
  ctx.restore();
  return canvas;
}

function renderBackground(): HTMLCanvasElement {
  const W = 1080;
  const H = 1920;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  const rand = createRng(122526);

  // Layer A: Woven Cotton Gingham
  const sq = 80;
  ctx.fillStyle = "#eee4d4";
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = "rgba(206, 98, 90, 0.52)";
  for (let y = 0; y < H; y += sq * 2) ctx.fillRect(0, y, W, sq);
  for (let x = 0; x < W; x += sq * 2) ctx.fillRect(x, 0, sq, H);

  ctx.fillStyle = "rgba(164, 34, 30, 0.42)";
  for (let y = 0; y < H; y += sq * 2) {
    for (let x = 0; x < W; x += sq * 2) {
      ctx.fillRect(x, y, sq, sq);
    }
  }

  const weave = document.createElement("canvas");
  weave.width = 8;
  weave.height = 8;
  const wt = weave.getContext("2d");
  if (wt) {
    wt.fillStyle = "rgba(255, 250, 240, 0.18)";
    wt.fillRect(0, 0, 4, 2);
    wt.fillRect(4, 4, 4, 2);
    wt.fillStyle = "rgba(90, 24, 20, 0.12)";
    wt.fillRect(0, 2, 2, 4);
    wt.fillRect(4, 6, 2, 2);
    wt.fillRect(4, 0, 2, 2);
    const pat = ctx.createPattern(weave, "repeat");
    if (pat) {
      ctx.fillStyle = pat;
      ctx.fillRect(0, 0, W, H);
    }
  }

  // Layer B: Hand-Cut Undulating Cream Parchment Mat
  const matPath = new Path2D();
  matPath.moveTo(-10, H * 0.05);
  matPath.bezierCurveTo(W * 0.12, H * 0.036, W * 0.22, H * 0.002, W * 0.3, H * 0.004);
  matPath.bezierCurveTo(W * 0.38, H * 0.006, W * 0.44, H * 0.035, W * 0.44, H * 0.068);
  matPath.bezierCurveTo(W * 0.46, H * 0.115, W * 0.56, H * 0.13, W * 0.65, H * 0.13);
  matPath.bezierCurveTo(W * 0.84, H * 0.128, W * 0.945, H * 0.165, W * 0.94, H * 0.225);
  matPath.bezierCurveTo(W * 0.935, H * 0.31, W * 0.905, H * 0.4, W * 0.89, H * 0.46);
  matPath.bezierCurveTo(W * 0.88, H * 0.495, W * 0.93, H * 0.515, W * 1.01, H * 0.52);
  matPath.lineTo(W * 1.01, H * 0.965);
  matPath.bezierCurveTo(W * 0.86, H * 0.985, W * 0.7, H * 0.995, W * 0.6, H * 0.99);
  matPath.bezierCurveTo(W * 0.545, H * 0.985, W * 0.535, H * 0.945, W * 0.54, H * 0.92);
  matPath.bezierCurveTo(W * 0.4, H * 0.89, W * 0.26, H * 0.89, W * 0.2, H * 0.88);
  matPath.bezierCurveTo(W * 0.09, H * 0.86, W * 0.065, H * 0.81, W * 0.078, H * 0.73);
  matPath.bezierCurveTo(W * 0.088, H * 0.64, W * 0.105, H * 0.56, W * 0.098, H * 0.528);
  matPath.bezierCurveTo(W * 0.082, H * 0.485, W * 0.02, H * 0.472, -10, H * 0.47);
  matPath.closePath();

  ctx.save();
  ctx.shadowColor = "rgba(42, 10, 8, 0.28)";
  ctx.shadowBlur = 18;
  ctx.shadowOffsetX = 3;
  ctx.shadowOffsetY = 6;
  ctx.strokeStyle = "#efe5d4";
  ctx.lineWidth = 15;
  ctx.lineJoin = "round";
  ctx.stroke(matPath);
  ctx.restore();

  ctx.save();
  ctx.fillStyle = "#e8ddcc";
  ctx.fill(matPath);
  ctx.clip(matPath);

  const stains: [number, number, number, string][] = [
    [0.18, 0.18, 0.36, "rgba(255, 249, 238, 0.38)"],
    [0.82, 0.28, 0.4, "rgba(198, 174, 140, 0.26)"],
    [0.26, 0.7, 0.42, "rgba(192, 168, 134, 0.22)"],
    [0.76, 0.82, 0.38, "rgba(255, 249, 238, 0.30)"],
  ];
  stains.forEach(([mx, my, mr, col]) => {
    const mg = ctx.createRadialGradient(W * mx, H * my, 10, W * mx, H * my, W * mr);
    mg.addColorStop(0, col);
    mg.addColorStop(1, "rgba(232, 221, 204, 0)");
    ctx.fillStyle = mg;
    ctx.fillRect(0, 0, W, H);
  });

  const tooth = getColdPressTooth(ctx);
  if (tooth) {
    ctx.save();
    ctx.globalCompositeOperation = "multiply";
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = tooth;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }

  ctx.strokeStyle = "#a4211b";
  ctx.lineWidth = 10.5;
  ctx.lineJoin = "round";
  ctx.stroke(matPath);
  ctx.restore();

  // Peeking pine sprig at top-left
  ctx.save();
  ctx.translate(W * 0.18, H * 0.025);
  ctx.rotate(-0.16);
  ctx.strokeStyle = "#254a2d";
  ctx.lineWidth = 4.2;
  ctx.beginPath();
  ctx.moveTo(-48, 8);
  ctx.quadraticCurveTo(0, -4, 52, 6);
  ctx.stroke();
  for (let i = -42; i <= 44; i += 5.5) {
    ctx.strokeStyle = i % 11 === 0 ? "#3a6843" : "#1d3c24";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(i, 2);
    ctx.lineTo(i - 6, -15 - rand() * 8);
    ctx.moveTo(i, 2);
    ctx.lineTo(i + 5, 14 + rand() * 8);
    ctx.stroke();
  }
  ctx.restore();

  // Peeking crimson satin ribbon bow
  ctx.save();
  ctx.translate(W * 0.815, H * 0.495);
  ctx.rotate(0.1);
  const bowG = ctx.createLinearGradient(-15, -30, 50, 75);
  bowG.addColorStop(0, "#b2221e");
  bowG.addColorStop(0.5, "#8c1714");
  bowG.addColorStop(1, "#5c0c0a");
  ctx.fillStyle = bowG;
  ctx.beginPath();
  ctx.moveTo(-10, -4);
  ctx.bezierCurveTo(36, -38, 66, -24, 50, 4);
  ctx.bezierCurveTo(36, 18, 4, 8, -10, 2);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-2, 4);
  ctx.lineTo(38, 76);
  ctx.lineTo(14, 62);
  ctx.lineTo(4, 86);
  ctx.lineTo(-14, 10);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Small watercolor holly sprig on upper-left
  ctx.save();
  ctx.translate(W * 0.06, H * 0.21);
  drawHollyLeaf(ctx, -6, -6, 62, 23, -1.72, ["#264c2d", "#407044", "#1d3c23"]);
  drawHollyLeaf(ctx, 4, 8, 60, 22, 0.28, ["#2d5633", "#497a4b", "#224427"]);
  drawBerry(ctx, -14, 14, 8.2);
  drawBerry(ctx, -2, 24, 8.2);
  drawBerry(ctx, -22, 27, 7.8);
  ctx.restore();

  // 4 antique-gold stars
  [
    [0.165, 0.165, 16.5],
    [0.07, 0.32, 15.5],
    [0.155, 0.465, 15.0],
    [0.83, 0.615, 14.0],
  ].forEach(([sx, sy, sr]) => drawGoldStar(ctx, W * sx, H * sy, sr, sr * 0.42));

  // 6 tiny crimson dots
  ctx.fillStyle = "#981d1a";
  [
    [0.035, 0.065, 6.8],
    [0.35, 0.035, 6.4],
    [0.735, 0.185, 7.2],
    [0.055, 0.42, 7.2],
    [0.945, 0.565, 7.2],
    [0.66, 0.765, 7.2],
  ].forEach(([bx, by, br]) => {
    ctx.beginPath();
    ctx.arc(W * bx, H * by, br, 0, Math.PI * 2);
    ctx.fill();
  });

  if (tooth) {
    ctx.save();
    ctx.globalCompositeOperation = "overlay";
    ctx.globalAlpha = 0.14;
    ctx.fillStyle = tooth;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }

  return canvas;
}

function renderCandyCaneHeart(size: number, seed: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  const drawSide = (dir: number) => {
    ctx.save();
    ctx.translate(size * 0.5, size * 0.5);
    ctx.scale(dir, 1);

    const p = new Path2D();
    p.moveTo(0, size * 0.33);
    p.bezierCurveTo(-size * 0.22, size * 0.16, -size * 0.37, -size * 0.04, -size * 0.31, -size * 0.2);
    p.bezierCurveTo(-size * 0.25, -size * 0.34, -size * 0.05, -size * 0.3, -size * 0.02, -size * 0.12);

    ctx.lineCap = "round";
    ctx.strokeStyle = "#f6f1e8";
    ctx.lineWidth = size * 0.088;
    ctx.stroke(p);

    ctx.save();
    ctx.strokeStyle = "#b4201c";
    ctx.lineWidth = size * 0.085;
    ctx.setLineDash([size * 0.052, size * 0.062]);
    ctx.lineDashOffset = seed % 11;
    ctx.stroke(p);
    ctx.restore();

    ctx.strokeStyle = "rgba(72, 12, 12, 0.22)";
    ctx.lineWidth = size * 0.088;
    ctx.stroke(p);

    ctx.strokeStyle = "rgba(255, 255, 255, 0.66)";
    ctx.lineWidth = size * 0.02;
    ctx.stroke(p);
    ctx.restore();
  };

  drawSide(-1);
  drawSide(1);
  finishHandCutSticker(canvas, Math.round(size * 0.024), seed + 50);
  return canvas;
}

function renderTopHolly(): HTMLCanvasElement {
  const s = 320;
  const canvas = document.createElement("canvas");
  canvas.width = s;
  canvas.height = s;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  const cx = s * 0.35;
  const cy = s * 0.46;
  drawHollyLeaf(ctx, cx, cy, 144, 50, -1.24, ["#3a6139", "#57824e", "#284a2a"]);
  drawHollyLeaf(ctx, cx + 6, cy + 4, 152, 52, -0.18, ["#284b2c", "#457143", "#1e3a21"]);
  drawHollyLeaf(ctx, cx - 2, cy + 12, 140, 48, 0.88, ["#2e5332", "#4f7a49", "#203d24"]);

  drawBerry(ctx, cx - 10, cy - 6, 17);
  drawBerry(ctx, cx + 14, cy + 6, 18);
  drawBerry(ctx, cx - 8, cy + 20, 16);

  finishHandCutSticker(canvas, 7, 202);
  return canvas;
}

function renderStockings(): HTMLCanvasElement {
  const w = 560;
  const h = 390;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  const rand = createRng(4410);

  ctx.save();
  ctx.lineCap = "round";
  ctx.strokeStyle = "#6b513e";
  ctx.lineWidth = 18;
  ctx.beginPath();
  ctx.moveTo(24, 42);
  ctx.bezierCurveTo(175, 64, 360, 82, 542, 102);
  ctx.stroke();

  ctx.strokeStyle = "#9a7e67";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(28, 37);
  ctx.bezierCurveTo(175, 59, 360, 77, 538, 97);
  ctx.stroke();

  ctx.strokeStyle = "#3d2c20";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(28, 49);
  ctx.bezierCurveTo(175, 71, 360, 89, 538, 108);
  ctx.stroke();
  ctx.restore();

  const drawStocking = (x: number, y: number, scale: number, tilt: number) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);
    ctx.scale(scale, scale);

    ctx.strokeStyle = "#6f5542";
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(16, -68);
    ctx.lineTo(14, 4);
    ctx.moveTo(26, -66);
    ctx.lineTo(24, 4);
    ctx.stroke();

    for (let i = -30; i <= 34; i += 6.5) {
      ctx.strokeStyle = i % 13 === 0 ? "#3b6640" : "#25482b";
      ctx.lineWidth = 3.0;
      ctx.beginPath();
      ctx.moveTo(i * 0.5, 4);
      ctx.lineTo(i * 1.4, -34 - rand() * 20);
      ctx.stroke();
    }
    drawBerry(ctx, 18, -16, 7);
    drawBerry(ctx, 30, -8, 6.5);
    drawBerry(ctx, 6, -24, 6);

    const boot = new Path2D();
    boot.moveTo(-36, 18);
    boot.lineTo(42, 18);
    boot.bezierCurveTo(46, 72, 48, 126, 40, 152);
    boot.bezierCurveTo(30, 182, -26, 198, -58, 188);
    boot.bezierCurveTo(-82, 180, -82, 146, -56, 134);
    boot.bezierCurveTo(-38, 126, -34, 96, -36, 18);
    boot.closePath();

    const bg = ctx.createLinearGradient(-72, 20, 50, 185);
    bg.addColorStop(0, "#c63632");
    bg.addColorStop(0.45, "#a2211e");
    bg.addColorStop(0.85, "#721311");
    bg.addColorStop(1, "#540c0a");
    ctx.fillStyle = bg;
    ctx.fill(boot);

    ctx.save();
    ctx.clip(boot);
    ctx.strokeStyle = "rgba(54, 8, 8, 0.22)";
    ctx.lineWidth = 1.4;
    for (let ky = 28; ky < 190; ky += 12) {
      ctx.beginPath();
      ctx.moveTo(-80, ky);
      ctx.lineTo(54, ky + 6);
      ctx.stroke();
    }
    ctx.fillStyle = "rgba(255, 224, 215, 0.16)";
    ctx.beginPath();
    ctx.ellipse(-44, 158, 22, 14, -0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const cuff = new Path2D();
    cuff.roundRect(-48, -6, 102, 46, 18);
    const cg = ctx.createLinearGradient(0, -6, 0, 42);
    cg.addColorStop(0, "#ffffff");
    cg.addColorStop(0.65, "#ece9e2");
    cg.addColorStop(1, "#c8c5bc");
    ctx.fillStyle = cg;
    ctx.fill(cuff);
    ctx.strokeStyle = "rgba(130, 132, 138, 0.45)";
    ctx.lineWidth = 1.6;
    ctx.stroke(cuff);

    ctx.restore();
  };

  drawStocking(126, 118, 0.9, -0.04);
  drawStocking(276, 142, 0.9, 0.03);
  drawStocking(426, 158, 0.88, 0.05);

  finishHandCutSticker(canvas, 7, 303);
  return canvas;
}

function renderKraftTag(): HTMLCanvasElement {
  const w = 250;
  const h = 446;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  const rand = createRng(8088);

  ctx.strokeStyle = "#efe7d8";
  ctx.lineWidth = 5.5;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(w * 0.5, 50);
  ctx.bezierCurveTo(w * 0.56, 16, w * 0.8, 14, w * 0.94, 6);
  ctx.stroke();

  const tag = new Path2D();
  tag.moveTo(60, 24);
  tag.lineTo(w - 60, 24);
  tag.lineTo(w - 12, 92);
  tag.lineTo(w - 12, h - 18);
  tag.quadraticCurveTo(w - 12, h - 8, w - 22, h - 8);
  tag.lineTo(22, h - 8);
  tag.quadraticCurveTo(12, h - 8, 12, h - 18);
  tag.lineTo(12, 92);
  tag.closePath();

  ctx.save();
  ctx.clip(tag);
  const tg = ctx.createLinearGradient(0, 22, w, h);
  tg.addColorStop(0, "#dfd2b8");
  tg.addColorStop(0.55, "#d6c7ab");
  tg.addColorStop(1, "#c6b596");
  ctx.fillStyle = tg;
  ctx.fillRect(0, 0, w, h);

  for (let i = 0; i < 2400; i++) {
    ctx.fillStyle = rand() > 0.5 ? "rgba(255,250,240,0.22)" : "rgba(108,88,62,0.13)";
    ctx.fillRect(rand() * w, rand() * h, 1.8, 1.8);
  }
  ctx.restore();

  ctx.strokeStyle = "rgba(126, 106, 78, 0.38)";
  ctx.lineWidth = 1.6;
  ctx.stroke(tag);

  ctx.fillStyle = "#efe7d6";
  ctx.strokeStyle = "rgba(126, 106, 78, 0.44)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(w * 0.5, 64, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.save();
  ctx.globalCompositeOperation = "destination-out";
  ctx.beginPath();
  ctx.arc(w * 0.5, 64, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  return canvas;
}

function renderCarousel(): HTMLCanvasElement {
  const w = 440;
  const h = 500;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  const cx = w * 0.5;

  const platGrad = ctx.createLinearGradient(54, 390, 386, 456);
  platGrad.addColorStop(0, "#a3322a");
  platGrad.addColorStop(0.5, "#7e1f1c");
  platGrad.addColorStop(1, "#4c0f0d");
  ctx.fillStyle = platGrad;
  ctx.beginPath();
  ctx.ellipse(cx, 422, 160, 42, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#e6dac3";
  ctx.beginPath();
  ctx.ellipse(cx, 406, 150, 34, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#c49b4e";
  ctx.lineWidth = 3.5;
  ctx.stroke();

  ctx.fillStyle = "#2d5537";
  for (let t = 0; t < 4; t++) {
    ctx.beginPath();
    ctx.moveTo(cx, 214 + t * 34);
    ctx.lineTo(cx + 34 + t * 14, 270 + t * 34);
    ctx.lineTo(cx - 34 - t * 14, 270 + t * 34);
    ctx.closePath();
    ctx.fill();
  }

  [106, 172, 268, 334].forEach((px) => {
    ctx.strokeStyle = "#c29c52";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(px, 184);
    ctx.lineTo(px, 404);
    ctx.stroke();
  });

  const drawHorse = (hx: number, hy: number, sc: number, dir: number) => {
    ctx.save();
    ctx.translate(hx, hy);
    ctx.scale(dir * sc, sc);
    ctx.fillStyle = "#f3ebdd";
    ctx.strokeStyle = "#6c5a46";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(0, 0, 34, 16, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(22, -6);
    ctx.quadraticCurveTo(36, -34, 46, -24);
    ctx.lineTo(42, -14);
    ctx.lineTo(28, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = "#d8ccb8";
    ctx.lineWidth = 6;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-24, 10);
    ctx.lineTo(-34, 40);
    ctx.moveTo(-14, 12);
    ctx.lineTo(-18, 42);
    ctx.moveTo(18, 8);
    ctx.lineTo(36, 28);
    ctx.moveTo(26, 4);
    ctx.lineTo(42, 18);
    ctx.stroke();
    ctx.fillStyle = "#a4221e";
    ctx.beginPath();
    ctx.ellipse(-2, -4, 14, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };
  drawHorse(128, 346, 0.92, 1);
  drawHorse(224, 356, 0.96, 1);
  drawHorse(314, 342, 0.9, -1);

  const canopyTopY = 68;
  const canopyBaseY = 176;
  const stripes = 9;
  for (let i = 0; i < stripes; i++) {
    const x0 = 56 + (i / stripes) * 328;
    const x1 = 56 + ((i + 1) / stripes) * 328;
    ctx.fillStyle = i % 2 === 0 ? "#8d221f" : "#efe6d5";
    ctx.beginPath();
    ctx.moveTo(cx, canopyTopY);
    ctx.lineTo(x1, canopyBaseY);
    ctx.lineTo(x0, canopyBaseY);
    ctx.closePath();
    ctx.fill();
  }

  ctx.strokeStyle = "#c49b4e";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(cx, 28);
  ctx.lineTo(cx, canopyTopY + 4);
  ctx.stroke();
  ctx.fillStyle = "#d9b262";
  ctx.beginPath();
  ctx.arc(cx, 34, 8, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#4c6642";
  ctx.fillRect(52, canopyBaseY - 4, 336, 24);
  for (let sx = 64; sx <= 376; sx += 28) {
    ctx.beginPath();
    ctx.arc(sx, canopyBaseY + 20, 14, 0, Math.PI);
    ctx.fill();
    ctx.strokeStyle = "#cfa962";
    ctx.lineWidth = 2.2;
    ctx.stroke();
  }

  finishHandCutSticker(canvas, 8, 505);
  return canvas;
}

function renderMiniCane(): HTMLCanvasElement {
  const w = 220;
  const h = 305;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  const cane = new Path2D();
  cane.moveTo(w * 0.25, h * 0.34);
  cane.bezierCurveTo(w * 0.21, h * 0.12, w * 0.65, h * 0.1, w * 0.67, h * 0.34);
  cane.lineTo(w * 0.71, h * 0.88);

  ctx.lineCap = "round";
  ctx.strokeStyle = "#f8f4ee";
  ctx.lineWidth = 26;
  ctx.stroke(cane);

  ctx.save();
  ctx.strokeStyle = "#b4201c";
  ctx.lineWidth = 25;
  ctx.setLineDash([16, 18]);
  ctx.stroke(cane);
  ctx.restore();

  ctx.strokeStyle = "rgba(255,255,255,0.58)";
  ctx.lineWidth = 6;
  ctx.stroke(cane);

  ctx.save();
  ctx.translate(w * 0.67, h * 0.44);
  ctx.fillStyle = "#2c4f2d";
  ctx.beginPath();
  ctx.ellipse(-28, -4, 28, 14, -0.3, 0, Math.PI * 2);
  ctx.ellipse(28, -4, 28, 14, 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-6, 4);
  ctx.lineTo(-26, 48);
  ctx.lineTo(-10, 44);
  ctx.lineTo(0, 8);
  ctx.moveTo(6, 4);
  ctx.lineTo(28, 48);
  ctx.lineTo(12, 44);
  ctx.lineTo(0, 8);
  ctx.fill();
  ctx.fillStyle = "#1e3a20";
  ctx.beginPath();
  ctx.arc(0, 0, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  finishHandCutSticker(canvas, 6, 707);
  return canvas;
}

function renderChristmasTree(): HTMLCanvasElement {
  const w = 560;
  const h = 736;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  const rand = createRng(251226);

  const cx = w * 0.5;

  const trunkG = ctx.createLinearGradient(cx - 26, 595, cx + 26, 715);
  trunkG.addColorStop(0, "#4e3729");
  trunkG.addColorStop(0.5, "#332219");
  trunkG.addColorStop(1, "#1e130d");
  ctx.fillStyle = trunkG;
  ctx.beginPath();
  ctx.moveTo(cx - 18, 608);
  ctx.lineTo(cx + 18, 608);
  ctx.lineTo(cx + 26, 694);
  ctx.quadraticCurveTo(cx + 58, 712, cx + 76, 716);
  ctx.lineTo(cx - 76, 716);
  ctx.quadraticCurveTo(cx - 56, 712, cx - 26, 694);
  ctx.closePath();
  ctx.fill();

  const pinePalette = ["#183424", "#214231", "#2c503c", "#3b624d", "#738d7f", "#a6b8ad"];
  const tiers = 23;
  for (let t = 0; t < tiers; t++) {
    const frac = t / (tiers - 1);
    const yBase = 56 + frac * 580;
    const halfSpread = 12 + Math.pow(frac, 0.92) * 238;
    const branches = Math.max(5, Math.round(8 + frac * 23));

    for (let b = 0; b < branches; b++) {
      const u = (b / (branches - 1)) * 2 - 1;
      const bx = cx + u * halfSpread * (0.82 + rand() * 0.22);
      const by = yBase + Math.abs(u) * 22 + (rand() - 0.5) * 24;
      const len = 26 + frac * 28 + rand() * 14;
      const ang = u * 0.85 + Math.PI * 0.5 + (rand() - 0.5) * 0.5;

      const isTip = Math.abs(u) > 0.64 || rand() > 0.78;
      ctx.strokeStyle = isTip
        ? pinePalette[3 + Math.floor(rand() * 3)]
        : pinePalette[Math.floor(rand() * 3)];
      ctx.lineWidth = 2.6 + rand() * 2.4;
      ctx.lineCap = "round";

      for (let n = -2; n <= 2; n++) {
        const na = ang + n * 0.24;
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(bx + Math.cos(na) * len, by + Math.sin(na) * len);
        ctx.stroke();
      }
    }
  }

  for (let i = 0; i < 95; i++) {
    const frac = 0.08 + rand() * 0.86;
    const y = 64 + frac * 575;
    const halfW = (10 + Math.pow(frac, 0.92) * 215) * 0.88;
    const x = cx + (rand() * 2 - 1) * halfW;
    const r = 1.6 + rand() * 2.4;

    const glow = ctx.createRadialGradient(x, y, 0.5, x, y, r * 3.4);
    glow.addColorStop(0, "rgba(255, 245, 200, 0.92)");
    glow.addColorStop(0.5, "rgba(245, 206, 118, 0.36)");
    glow.addColorStop(1, "rgba(245, 206, 118, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, r * 3.4, 0, Math.PI * 2);
    ctx.fill();
  }

  const orbColors: [string, string, string][] = [
    ["#e0554c", "#b22c28", "#5e110f"],
    ["#66b5b7", "#2e7b7d", "#144142"],
    ["#f0cf82", "#cfa04b", "#75531a"],
  ];
  for (let i = 0; i < 42; i++) {
    const frac = 0.12 + (i / 42) * 0.82;
    const y = 70 + frac * 568 + (rand() - 0.5) * 16;
    const halfW = (14 + Math.pow(frac, 0.92) * 208) * 0.86;
    const x = cx + (rand() * 2 - 1) * halfW;
    const r = 7.5 + rand() * 5.0;
    const pal = orbColors[i % 3];

    const og = ctx.createRadialGradient(x - r * 0.34, y - r * 0.34, r * 0.1, x, y, r);
    og.addColorStop(0, pal[0]);
    og.addColorStop(0.55, pal[1]);
    og.addColorStop(1, pal[2]);
    ctx.fillStyle = og;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "rgba(255, 252, 245, 0.78)";
    ctx.beginPath();
    ctx.arc(x - r * 0.32, y - r * 0.32, r * 0.24, 0, Math.PI * 2);
    ctx.fill();
  }

  finishHandCutSticker(canvas, 8, 808);
  return canvas;
}

/** Lazily generate and cache all 12 Christmas Gingham Polaroid canvases once. */
export function getChristmasGinghamCanvases(): ChristmasGinghamCanvases {
  if (!cachedAssets) {
    cachedAssets = {
      bg: renderBackground(),
      frame1: renderBurgundyPolaroid(1101),
      frame2: renderBurgundyPolaroid(2202),
      frame3: renderBurgundyPolaroid(3303),
      heart1: renderCandyCaneHeart(280, 1),
      hollyTop: renderTopHolly(),
      stockings: renderStockings(),
      tag: renderKraftTag(),
      carousel: renderCarousel(),
      heart2: renderCandyCaneHeart(340, 7),
      miniCane: renderMiniCane(),
      tree: renderChristmasTree(),
    };
  }
  return cachedAssets;
}
