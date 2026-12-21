/**
 * Self-contained procedural canvas asset generator for Photo Booth Vol. 13
 * ("Santa's List — Vintage Christmas 4-Photo Postcard").
 * Lazily generated and cached so the live preview and 1080×1920 PNG export
 * share identical pixels.
 */

export interface SantasListStaticCanvases {
  bg: HTMLCanvasElement;
  paper: HTMLCanvasElement;
  stamp: HTMLCanvasElement;
  santa: HTMLCanvasElement;
}

let cachedStatic: SantasListStaticCanvases | null = null;
const cachedMerryByFont = new Map<string, HTMLCanvasElement>();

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

/** Layer 1: Fair Isle knitted wool sweater background (720×1280). */
function renderFairIsleSweater(): HTMLCanvasElement {
  const W = 720;
  const H = 1280;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  const rand = createRng(12252026);

  const COLS = 56;
  const ROWS = 116;
  const cw = W / COLS;
  const ch = H / ROWS;

  ctx.fillStyle = "#08221c";
  ctx.fillRect(0, 0, W, H);

  const PAL: Record<"G" | "R" | "W", { base: [number, number, number]; hi: [number, number, number]; sh: [number, number, number] }> = {
    G: { base: [17, 66, 56], hi: [29, 89, 77], sh: [10, 42, 35] },
    R: { base: [166, 34, 31], hi: [199, 58, 53], sh: [110, 18, 16] },
    W: { base: [240, 233, 220], hi: [250, 246, 238], sh: [200, 190, 172] },
  };

  const getStitchColor = (c: number, r: number): "G" | "R" | "W" => {
    if (r <= 2) {
      const off = r % 2 === 0 ? 1 : 4;
      return (c + off) % 6 === 0 ? "R" : "G";
    }
    if (r === 3) {
      const lc = c % 6;
      return lc >= 1 && lc <= 3 ? "W" : "G";
    }
    if (r === 4) {
      const lc = c % 6;
      return lc === 2 ? "W" : lc === 0 || lc === 4 ? "R" : "G";
    }
    if (r === 5 || r === 6) return "R";

    if (r >= 10 && r <= 26) {
      const lr = r - 10;
      const lc = c % 12;
      const cy = 8;
      const dxR = Math.abs(lc - 9);
      const dyR = Math.abs(lr - cy);
      if (dxR + dyR <= 4 && (dxR + dyR === 4 || dxR === 0 || dyR === 0 || dxR + dyR <= 1)) {
        return "R";
      }
      const dxW = Math.abs(lc - 3);
      const dyW = Math.abs(lr - cy);
      if (dyW <= 3 && (dxW === 0 || dyW === 0 || dxW === dyW)) return "W";
      return "G";
    }
    if (r === 27 || r === 28) {
      return (c + r) % 4 === 0 || (c - r + 40) % 4 === 0 ? "R" : "G";
    }

    if ((r >= 46 && r <= 62) || (r >= 72 && r <= 88)) {
      const lr = r <= 62 ? r - 46 : r - 72;
      if (lr === 0 || lr === 16) return "R";
      if (lr === 1 || lr === 15) return c % 2 === 0 ? "W" : "G";
      if (lr === 2 || lr === 14) return c % 4 === 1 || c % 4 === 2 ? "W" : "R";
      const my = Math.abs(lr - 8);
      const mc = c % 10;
      const mx = Math.abs(mc - 5);
      if (mx + my === 4) return "W";
      if (mx + my <= 2) return "R";
      if (mc === 0 && my <= 2) return "W";
      return "G";
    }

    if (r === 96 || r === 97) return "R";
    if (r >= 98 && r <= 102) {
      const lr = r - 98;
      const lc = c % 6;
      const dM = Math.abs(lc - 3) + Math.abs(lr - 2);
      if (dM === 2) return "W";
      if (dM === 0) return "R";
      return "G";
    }
    if (r === 103) return "R";

    const off = r % 2 === 0 ? 0 : 3;
    return (c + off) % 6 === 1 ? "R" : "G";
  };

  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const pal = PAL[getStitchColor(c, r)];
      const heather = (rand() - 0.5) * 14;
      const cx = c * cw + cw * 0.5 + (rand() - 0.5) * 0.9;
      const cy = r * ch + ch * 0.52 + (rand() - 0.5) * 0.8;

      const br = clamp(Math.round(pal.base[0] + heather), 0, 255);
      const bg = clamp(Math.round(pal.base[1] + heather), 0, 255);
      const bb = clamp(Math.round(pal.base[2] + heather), 0, 255);
      const hr = clamp(Math.round(pal.hi[0] + heather * 0.6), 0, 255);
      const hg = clamp(Math.round(pal.hi[1] + heather * 0.6), 0, 255);
      const hb = clamp(Math.round(pal.hi[2] + heather * 0.6), 0, 255);
      const [sr, sg, sb] = pal.sh;

      // Left yarn leg
      ctx.save();
      ctx.translate(cx - cw * 0.21, cy);
      ctx.rotate(-0.33);
      const lgL = ctx.createLinearGradient(-cw * 0.24, -ch * 0.22, cw * 0.24, ch * 0.34);
      lgL.addColorStop(0, `rgb(${hr},${hg},${hb})`);
      lgL.addColorStop(0.55, `rgb(${br},${bg},${bb})`);
      lgL.addColorStop(1, `rgb(${sr},${sg},${sb})`);
      ctx.fillStyle = lgL;
      ctx.beginPath();
      ctx.ellipse(0, 0, cw * 0.25, ch * 0.56, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(${sr},${sg},${sb},0.46)`;
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(-cw * 0.15, -ch * 0.18);
      ctx.lineTo(cw * 0.15, ch * 0.14);
      ctx.stroke();
      ctx.restore();

      // Right yarn leg
      ctx.save();
      ctx.translate(cx + cw * 0.21, cy);
      ctx.rotate(0.33);
      const lgR = ctx.createLinearGradient(-cw * 0.24, -ch * 0.22, cw * 0.24, ch * 0.34);
      lgR.addColorStop(0, `rgb(${hr},${hg},${hb})`);
      lgR.addColorStop(0.55, `rgb(${br},${bg},${bb})`);
      lgR.addColorStop(1, `rgb(${sr},${sg},${sb})`);
      ctx.fillStyle = lgR;
      ctx.beginPath();
      ctx.ellipse(0, 0, cw * 0.25, ch * 0.56, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(${sr},${sg},${sb},0.46)`;
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(-cw * 0.15, ch * 0.14);
      ctx.lineTo(cw * 0.15, -ch * 0.18);
      ctx.stroke();
      ctx.restore();
    }
  }

  const img = ctx.getImageData(0, 0, W, H);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (rand() - 0.5) * 14;
    d[i] = clamp(d[i] + n, 0, 255);
    d[i + 1] = clamp(d[i + 1] + n, 0, 255);
    d[i + 2] = clamp(d[i + 2] + n, 0, 255);
  }
  ctx.putImageData(img, 0, 0);

  ctx.save();
  ctx.lineCap = "round";
  for (let i = 0; i < 2800; i++) {
    const fx = rand() * W;
    const fy = rand() * H;
    const ang = rand() * Math.PI * 2;
    const len = 1.8 + rand() * 4.2;
    ctx.strokeStyle = i % 3 === 0 ? "rgba(244, 238, 224, 0.13)" : "rgba(54, 118, 96, 0.14)";
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.moveTo(fx, fy);
    ctx.quadraticCurveTo(
      fx + Math.cos(ang) * len * 0.5 - Math.sin(ang) * 1.2,
      fy + Math.sin(ang) * len * 0.5 + Math.cos(ang) * 1.2,
      fx + Math.cos(ang) * len,
      fy + Math.sin(ang) * len
    );
    ctx.stroke();
  }
  ctx.restore();

  return canvas;
}

/** Layer 2 support: Fine antique paper grain overlay (540×810). */
function renderPaperGrain(): HTMLCanvasElement {
  const w = 540;
  const h = 810;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  const rand = createRng(77123);

  ctx.fillStyle = "#f6f2ea";
  ctx.fillRect(0, 0, w, h);

  for (let i = 0; i < 12; i++) {
    const mx = rand() * w;
    const my = rand() * h;
    const mr = 80 + rand() * 160;
    const mg = ctx.createRadialGradient(mx, my, 10, mx, my, mr);
    mg.addColorStop(0, rand() > 0.5 ? "rgba(196, 174, 142, 0.24)" : "rgba(255, 252, 244, 0.25)");
    mg.addColorStop(1, "rgba(246, 242, 234, 0)");
    ctx.fillStyle = mg;
    ctx.fillRect(0, 0, w, h);
  }

  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const v = (rand() - 0.5) * 26;
    d[i] = clamp(d[i] + v, 0, 255);
    d[i + 1] = clamp(d[i + 1] + v, 0, 255);
    d[i + 2] = clamp(d[i + 2] + v * 0.9, 0, 255);
  }
  ctx.putImageData(img, 0, 0);

  ctx.save();
  ctx.strokeStyle = "rgba(128, 104, 78, 0.16)";
  ctx.lineWidth = 0.7;
  for (let i = 0; i < 180; i++) {
    const fx = rand() * w;
    const fy = rand() * h;
    const a = rand() * Math.PI * 2;
    const len = 3 + rand() * 7;
    ctx.beginPath();
    ctx.moveTo(fx, fy);
    ctx.lineTo(fx + Math.cos(a) * len, fy + Math.sin(a) * len);
    ctx.stroke();
  }
  ctx.restore();

  return canvas;
}

/** Layer 3: Distressed brown postal cancellation stamp (260×170). */
function renderPostalStamp(): HTMLCanvasElement {
  const w = 260;
  const h = 170;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  const rand = createRng(33026);

  const cx = 86;
  const cy = 85;
  const ink = "#6b482e";

  ctx.save();
  ctx.strokeStyle = ink;
  ctx.fillStyle = ink;

  ctx.lineWidth = 2.2;
  for (let i = 0; i < 4; i++) {
    const ly = cy - 22 + i * 15;
    ctx.beginPath();
    for (let x = cx + 44; x <= w; x += 5) {
      const wy = ly + Math.sin((x - cx) * 0.1) * 4.2;
      if (x === cx + 44) ctx.moveTo(x, wy);
      else ctx.lineTo(x, wy);
    }
    ctx.stroke();
  }

  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(cx, cy, 65, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(cx, cy, 59, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(cx, cy, 40, 0, Math.PI * 2);
  ctx.stroke();

  const drawArcText = (
    text: string,
    radius: number,
    startA: number,
    stepA: number,
    flipBottom: boolean
  ) => {
    ctx.save();
    ctx.font = '700 10.5px "Inter", system-ui, sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (let i = 0; i < text.length; i++) {
      const a = startA + i * stepA;
      ctx.save();
      ctx.translate(cx + Math.cos(a) * radius, cy + Math.sin(a) * radius);
      ctx.rotate(a + (flipBottom ? -Math.PI / 2 : Math.PI / 2));
      ctx.fillText(text[i], 0, 0);
      ctx.restore();
    }
    ctx.restore();
  };

  drawArcText("FROM SANTA", 49.5, -Math.PI * 0.77, 0.172, false);
  drawArcText("MERRY CHRISTMAS", 49.5, Math.PI * 0.85, -0.144, true);

  [-1, 1].forEach((dir) => {
    ctx.save();
    ctx.translate(cx + dir * 49.5, cy);
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 4.2 : 1.8;
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  });

  ctx.save();
  ctx.translate(cx, cy);
  ctx.lineCap = "round";
  for (let i = 0; i < 8; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 4);
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -31);
    ctx.stroke();

    ctx.lineWidth = 1.5;
    [12, 21, 27].forEach((dist, idx) => {
      const arm = 7.5 - idx * 1.6;
      ctx.beginPath();
      ctx.moveTo(0, -dist);
      ctx.lineTo(-arm, -dist - arm * 0.72);
      ctx.moveTo(0, -dist);
      ctx.lineTo(arm, -dist - arm * 0.72);
      ctx.stroke();
    });
    ctx.restore();
  }
  ctx.beginPath();
  ctx.arc(0, 0, 4.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.globalCompositeOperation = "destination-out";
  for (let i = 0; i < 360; i++) {
    ctx.fillStyle = `rgba(0,0,0,${0.25 + rand() * 0.55})`;
    ctx.beginPath();
    ctx.arc(rand() * w, rand() * h, 0.6 + rand() * 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  return canvas;
}

/** Layer 4: Vintage 1950s ink & watercolor Santa Claus (680×680). */
function renderVintageSanta(): HTMLCanvasElement {
  const w = 680;
  const h = 680;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  const rand = createRng(195612);

  const ink = "#1b1512";

  // 1. Crimson Santa hat
  const hat = new Path2D();
  hat.moveTo(128, 178);
  hat.bezierCurveTo(156, 56, 294, 18, 392, 68);
  hat.bezierCurveTo(476, 112, 494, 246, 548, 304);
  hat.bezierCurveTo(510, 370, 434, 396, 384, 368);
  hat.bezierCurveTo(394, 286, 386, 212, 344, 174);
  hat.closePath();

  const hatGrad = ctx.createLinearGradient(140, 44, 500, 360);
  hatGrad.addColorStop(0, "#c63d32");
  hatGrad.addColorStop(0.45, "#b53228");
  hatGrad.addColorStop(0.84, "#6e1612");
  hatGrad.addColorStop(1, "#4a0b09");
  ctx.fillStyle = hatGrad;
  ctx.fill(hat);

  ctx.save();
  ctx.clip(hat);
  ctx.fillStyle = "rgba(255, 224, 210, 0.24)";
  ctx.beginPath();
  ctx.ellipse(276, 98, 72, 26, -0.26, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "rgba(34, 14, 10, 0.55)";
  ctx.lineWidth = 2.2;
  for (let i = 0; i < 8; i++) {
    ctx.beginPath();
    ctx.moveTo(320 + i * 18, 66 + i * 24);
    ctx.quadraticCurveTo(404 + i * 10, 168 + i * 18, 418 + i * 12, 302 + i * 10);
    ctx.stroke();
  }
  ctx.strokeStyle = "rgba(27, 21, 18, 0.36)";
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 16; i++) {
    ctx.beginPath();
    ctx.moveTo(372 + i * 8, 170 + i * 11);
    ctx.lineTo(412 + i * 8, 152 + i * 11);
    ctx.stroke();
  }
  ctx.restore();

  ctx.strokeStyle = ink;
  ctx.lineWidth = 4.6;
  ctx.lineJoin = "round";
  ctx.stroke(hat);

  // 2. Fluffy right pom-pom
  const pomX = 556;
  const pomY = 318;
  const pom = new Path2D();
  pom.moveTo(pomX - 60, pomY - 14);
  pom.bezierCurveTo(pomX - 72, pomY - 70, pomX + 10, pomY - 86, pomX + 48, pomY - 46);
  pom.bezierCurveTo(pomX + 86, pomY - 8, pomX + 72, pomY + 66, pomX + 16, pomY + 70);
  pom.bezierCurveTo(pomX - 40, pomY + 74, pomX - 76, pomY + 30, pomX - 60, pomY - 14);
  pom.closePath();

  const pomG = ctx.createRadialGradient(pomX - 16, pomY - 18, 10, pomX, pomY, 72);
  pomG.addColorStop(0, "#fcf8f0");
  pomG.addColorStop(0.66, "#ebe0ce");
  pomG.addColorStop(1, "#c4b49e");
  ctx.fillStyle = pomG;
  ctx.fill(pom);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 4.0;
  ctx.stroke(pom);

  // 3. Billowing cloud-like beard
  const beard = new Path2D();
  beard.moveTo(106, 294);
  beard.bezierCurveTo(38, 344, 18, 452, 62, 530);
  beard.bezierCurveTo(108, 616, 236, 646, 344, 608);
  beard.bezierCurveTo(436, 574, 480, 482, 468, 388);
  beard.bezierCurveTo(458, 326, 426, 282, 390, 264);
  beard.closePath();

  const beardG = ctx.createRadialGradient(232, 418, 34, 254, 460, 240);
  beardG.addColorStop(0, "#faf5eb");
  beardG.addColorStop(0.55, "#f4ede0");
  beardG.addColorStop(0.84, "#dfd4c2");
  beardG.addColorStop(1, "#cfc3af");
  ctx.fillStyle = beardG;
  ctx.fill(beard);

  ctx.save();
  ctx.clip(beard);
  const locks = [
    [94, 346, 58, 462, 146, 562],
    [166, 372, 130, 494, 224, 602],
    [252, 384, 234, 508, 314, 598],
    [346, 358, 372, 474, 392, 560],
    [408, 322, 442, 414, 426, 508],
  ];
  locks.forEach(([x0, y0, cx1, cy1, x1, y1]) => {
    ctx.strokeStyle = "rgba(182, 166, 144, 0.44)";
    ctx.lineWidth = 18;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(cx1, cy1, x1, y1);
    ctx.stroke();

    ctx.strokeStyle = "rgba(27, 21, 18, 0.78)";
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(x0 + 5, y0);
    ctx.quadraticCurveTo(cx1 + 5, cy1, x1 + 5, y1);
    ctx.stroke();
  });

  ctx.strokeStyle = "rgba(27, 21, 18, 0.34)";
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 18; i++) {
    const hx = 148 + i * 13;
    ctx.beginPath();
    ctx.moveTo(hx, 336);
    ctx.lineTo(hx - 6, 366 + (i % 3) * 8);
    ctx.stroke();
  }
  ctx.restore();

  ctx.strokeStyle = ink;
  ctx.lineWidth = 4.8;
  ctx.lineJoin = "round";
  ctx.stroke(beard);

  // 4. Warm peach-tan face
  const face = new Path2D();
  face.ellipse(266, 240, 122, 106, -0.06, 0, Math.PI * 2);
  const faceG = ctx.createRadialGradient(242, 218, 18, 266, 240, 124);
  faceG.addColorStop(0, "#f4d6c0");
  faceG.addColorStop(0.62, "#ecc7ae");
  faceG.addColorStop(1, "#c8967c");
  ctx.fillStyle = faceG;
  ctx.fill(face);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 3.8;
  ctx.stroke(face);

  [[192, 254], [336, 244]].forEach(([rx, ry]) => {
    const cg = ctx.createRadialGradient(rx, ry, 4, rx, ry, 38);
    cg.addColorStop(0, "rgba(217, 132, 112, 0.76)");
    cg.addColorStop(1, "rgba(217, 132, 112, 0)");
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(rx, ry, 38, 0, Math.PI * 2);
    ctx.fill();
  });

  // Closed smiling eyes
  ctx.strokeStyle = ink;
  ctx.lineWidth = 5.2;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(218, 224, 24, Math.PI * 1.12, Math.PI * 1.88);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(312, 216, 24, Math.PI * 1.12, Math.PI * 1.88);
  ctx.stroke();

  // Arched white eyebrows
  [
    [182, 190, 220, 172, 252, 188],
    [280, 184, 316, 166, 352, 184],
  ].forEach(([x0, y0, cx1, cy1, x1, y1]) => {
    ctx.strokeStyle = "#f6efe2";
    ctx.lineWidth = 20;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(cx1, cy1, x1, y1);
    ctx.stroke();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 3.0;
    ctx.beginPath();
    ctx.moveTo(x0 - 4, y0 + 2);
    ctx.quadraticCurveTo(cx1, cy1 - 9, x1 + 4, y1 + 2);
    ctx.stroke();
  });

  // Rosy round nose
  const noseG = ctx.createRadialGradient(254, 246, 4, 262, 256, 28);
  noseG.addColorStop(0, "#f5c4b4");
  noseG.addColorStop(0.55, "#d98470");
  noseG.addColorStop(1, "#a45444");
  ctx.fillStyle = noseG;
  ctx.beginPath();
  ctx.ellipse(262, 256, 27, 22, -0.05, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 3.6;
  ctx.stroke();

  // 5. Curled handlebar mustache
  const drawMustacheHalf = (dir: number) => {
    ctx.save();
    ctx.translate(262, 276);
    ctx.scale(dir, 1);
    const m = new Path2D();
    m.moveTo(0, 0);
    m.bezierCurveTo(36, -22, 108, -20, 146, 18);
    m.bezierCurveTo(174, 48, 166, 94, 130, 88);
    m.bezierCurveTo(110, 84, 110, 60, 126, 54);
    m.bezierCurveTo(98, 64, 50, 70, 0, 42);
    m.closePath();

    const mg = ctx.createLinearGradient(0, -16, 144, 78);
    mg.addColorStop(0, "#fcf8f0");
    mg.addColorStop(0.62, "#f4ede0");
    mg.addColorStop(1, "#cfc3af");
    ctx.fillStyle = mg;
    ctx.fill(m);

    ctx.strokeStyle = ink;
    ctx.lineWidth = 4.2;
    ctx.lineJoin = "round";
    ctx.stroke(m);

    ctx.strokeStyle = "rgba(27, 21, 18, 0.58)";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(18, 12);
    ctx.quadraticCurveTo(82, 2, 132, 40);
    ctx.moveTo(14, 28);
    ctx.quadraticCurveTo(72, 38, 112, 60);
    ctx.stroke();
    ctx.restore();
  };
  drawMustacheHalf(-1);
  drawMustacheHalf(1);

  // 6. Fluffy off-white hat fur trim band
  const trim = new Path2D();
  trim.moveTo(106, 202);
  trim.bezierCurveTo(106, 142, 174, 110, 256, 108);
  trim.bezierCurveTo(346, 106, 418, 140, 420, 198);
  trim.bezierCurveTo(420, 228, 394, 234, 366, 218);
  trim.bezierCurveTo(326, 182, 198, 180, 152, 224);
  trim.bezierCurveTo(126, 236, 106, 226, 106, 202);
  trim.closePath();

  const trimG = ctx.createLinearGradient(112, 108, 412, 224);
  trimG.addColorStop(0, "#faf5eb");
  trimG.addColorStop(0.55, "#f2eadc");
  trimG.addColorStop(1, "#cfc3af");
  ctx.fillStyle = trimG;
  ctx.fill(trim);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 4.4;
  ctx.stroke(trim);

  ctx.strokeStyle = "rgba(27, 21, 18, 0.58)";
  ctx.lineWidth = 2.0;
  for (let i = 0; i < 26; i++) {
    const fx = 132 + i * 10.6;
    const fy = 144 + Math.sin(i * 0.45) * 16;
    ctx.beginPath();
    ctx.moveTo(fx, fy);
    ctx.lineTo(fx + (rand() - 0.5) * 8, fy + 18 + rand() * 10);
    ctx.stroke();
  }

  ctx.save();
  ctx.globalCompositeOperation = "source-atop";
  for (let i = 0; i < 2000; i++) {
    ctx.fillStyle = rand() > 0.5 ? "rgba(255,250,242,0.08)" : "rgba(27,21,18,0.06)";
    ctx.fillRect(rand() * w, rand() * h, 1.8, 1.8);
  }
  ctx.restore();

  return canvas;
}

/** Layer 5: Retro 3D extruded "Merry Christmas" script graphic (700×440). */
export function getSantasListMerryCanvas(fontFamily = '"Lobster", cursive'): HTMLCanvasElement {
  const cached = cachedMerryByFont.get(fontFamily);
  if (cached) return cached;

  const w = 700;
  const h = 440;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  const rand = createRng(19582026);

  const drawLetters = (
    ox: number,
    oy: number,
    fill: string | CanvasGradient | null,
    stroke: string | null,
    lw: number
  ) => {
    ctx.save();
    ctx.translate(ox, oy);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    ctx.lineCap = "round";

    ctx.font = `400 132px ${fontFamily}`;
    if (stroke && lw) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lw;
      ctx.strokeText("Merry", w * 0.55, h * 0.3);
    }
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fillText("Merry", w * 0.55, h * 0.3);
    }

    ctx.font = `400 122px ${fontFamily}`;
    if (stroke && lw) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lw;
      ctx.strokeText("Christmas", w * 0.49, h * 0.62);
    }
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fillText("Christmas", w * 0.49, h * 0.62);
    }

    ctx.beginPath();
    ctx.moveTo(w * 0.13, h * 0.78);
    ctx.bezierCurveTo(w * 0.3, h * 0.89, w * 0.64, h * 0.85, w * 0.86, h * 0.74);
    if (stroke && lw) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = Math.max(8, lw * 0.58);
      ctx.stroke();
    }
    if (fill) {
      ctx.strokeStyle = fill;
      ctx.lineWidth = 10;
      ctx.stroke();
    }
    ctx.restore();
  };

  drawLetters(14, 18, "#3b462c", "#3b462c", 30);

  for (let i = 15; i >= 2; i--) {
    const col = i > 9 ? "#5b6c45" : "#9c884a";
    drawLetters(i * 0.82, i * 1.04, col, col, 24);
  }

  drawLetters(0, 0, "#ebe1c9", "#ebe1c9", 15);

  const redG = ctx.createLinearGradient(0, h * 0.1, 0, h * 0.82);
  redG.addColorStop(0, "#9c2420");
  redG.addColorStop(0.42, "#8e1f1c");
  redG.addColorStop(1, "#69110f");
  drawLetters(0, 0, redG, null, 0);

  ctx.save();
  ctx.globalCompositeOperation = "source-atop";
  const sheen = ctx.createLinearGradient(0, 0, w * 0.55, h * 0.55);
  sheen.addColorStop(0, "rgba(255, 232, 224, 0.28)");
  sheen.addColorStop(0.45, "rgba(255, 232, 224, 0)");
  sheen.addColorStop(1, "rgba(24, 6, 6, 0.12)");
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, w, h);

  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = rand() > 0.5 ? "rgba(255,244,234,0.12)" : "rgba(24,8,8,0.10)";
    ctx.fillRect(rand() * w, rand() * h, 1.8, 1.8);
  }
  ctx.restore();

  cachedMerryByFont.set(fontFamily, canvas);
  return canvas;
}

/** Return (and lazily generate once) the 4 static Santa's List canvases. */
export function getSantasListStaticCanvases(): SantasListStaticCanvases {
  if (!cachedStatic) {
    cachedStatic = {
      bg: renderFairIsleSweater(),
      paper: renderPaperGrain(),
      stamp: renderPostalStamp(),
      santa: renderVintageSanta(),
    };
  }
  return cachedStatic;
}
