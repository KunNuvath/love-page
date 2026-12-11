"use client";

import type { PhotoBoothState, PhotoBoothTemplate } from "./photo-booth";

const DENIM_DOTS: [number, number, number][] = [
  [16, 126, 14], [56, 262, 15], [88, 52, 14], [186, 4, 14], [172, 250, 14], [276, 260, 14],
  [318, 78, 14], [434, 94, 14], [512, 278, 15], [594, 22, 14], [604, 228, 14],
];

const ESPRESSO_DOTS =
  "38,14 92,22 158,18 222,12 288,28 334,16 18,58 64,68 112,54 252,64 308,74 352,56 42,112 88,104 268,116 326,124 16,152 72,164 118,148 244,168 298,158 346,176 48,204 96,216 262,212 318,226 14,248 68,264 114,252 242,268 294,276 348,262 36,306 86,318 266,314 322,328 22,356 74,368 118,352 248,364 302,378 346,358 46,408 98,418 262,416 318,426 18,456 68,468 114,454 244,466 296,478 344,462 38,508 88,522 146,518 196,526 258,514 316,524"
    .split(" ")
    .map((p) => p.split(",").map(Number) as [number, number]);

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    if (!src.startsWith("data:")) {
      img.crossOrigin = "anonymous";
    }
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | null,
  x: number,
  y: number,
  w: number,
  h: number,
  options?: { filter?: string; fallbackBg?: string }
) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  ctx.fillStyle = options?.fallbackBg || "#2a2a2e";
  ctx.fillRect(x, y, w, h);

  if (img && img.naturalWidth > 0 && img.naturalHeight > 0) {
    if (options?.filter && "filter" in ctx) {
      ctx.filter = options.filter;
    }
    const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight);
    const dw = img.naturalWidth * scale;
    const dh = img.naturalHeight * scale;
    const dx = x + (w - dw) / 2;
    const dy = y + (h - dh) / 2;
    ctx.drawImage(img, dx, dy, dw, dh);
  }
  ctx.restore();
}

function getCssFont(varName: string, fallback: string): string {
  if (typeof window === "undefined") return fallback;
  const el = document.querySelector(`[class*="${varName.replace("--font-", "")}"]`) || document.body;
  const val = getComputedStyle(el).getPropertyValue(varName).trim();
  if (val) return `${val}, ${fallback}`;
  // Also inspect any wrapper carrying the next/font variable class
  const styled = document.querySelector<HTMLElement>("[style], div");
  const rootVal = getComputedStyle(document.documentElement).getPropertyValue(varName).trim();
  return rootVal || (styled ? getComputedStyle(styled).getPropertyValue(varName).trim() : "") || fallback;
}

function resolveLoadedFontFamily(cssVar: string, fallback: string, scopeEl?: HTMLElement | null): string {
  if (typeof window === "undefined") return fallback;
  const target = scopeEl || document.body;
  const direct = getComputedStyle(target).getPropertyValue(cssVar).trim();
  if (direct) return `${direct}, ${fallback}`;
  return getCssFont(cssVar, fallback);
}

function drawMultilineText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  lineHeight: number,
  align: CanvasTextAlign = "left",
  maxWidth?: number
) {
  ctx.textAlign = align;
  ctx.textBaseline = "top";
  const paragraphs = text.split(/\r?\n/);
  const lines: string[] = [];

  for (const para of paragraphs) {
    if (!maxWidth) {
      lines.push(para);
      continue;
    }
    const words = para.split(" ");
    let current = "";
    for (const word of words) {
      const test = current ? `${current} ${word}` : word;
      if (ctx.measureText(test).width > maxWidth && current) {
        lines.push(current);
        current = word;
      } else {
        current = test;
      }
    }
    lines.push(current);
  }

  lines.forEach((line, i) => {
    ctx.fillText(line, x, y + i * lineHeight);
  });
}

function drawCrochetStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  deg: number
) {
  ctx.save();
  ctx.translate(x + size / 2, y + size / 2);
  ctx.rotate((deg * Math.PI) / 180);
  ctx.scale(size / 100, size / 100);
  ctx.translate(-50, -50);

  ctx.strokeStyle = "rgba(255,255,255,0.92)";
  ctx.lineJoin = "round";

  const drawStarPath = (pts: [number, number][], width: number, alpha = 0.92) => {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.lineWidth = width;
    ctx.beginPath();
    pts.forEach(([px, py], idx) => (idx === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  };

  drawStarPath(
    [[50, 5], [58, 29], [84, 29], [63, 45], [71, 70], [50, 54], [29, 70], [37, 45], [16, 29], [42, 29]],
    1.5,
    0.92
  );
  drawStarPath(
    [[50, 18], [55, 34], [72, 34], [58, 44], [64, 60], [50, 50], [36, 60], [42, 44], [28, 34], [45, 34]],
    1.3,
    0.9
  );
  drawStarPath(
    [[50, 30], [53, 40], [63, 40], [55, 46], [58, 55], [50, 49], [42, 55], [45, 46], [37, 40], [47, 40]],
    1.2,
    0.95
  );

  // Spokes
  ctx.strokeStyle = "rgba(255,255,255,0.75)";
  ctx.lineWidth = 0.9;
  const spokes: [number, number, number, number][] = [
    [50, 5, 50, 30],
    [84, 29, 63, 40],
    [71, 70, 58, 55],
    [29, 70, 42, 55],
    [16, 29, 37, 40],
  ];
  for (const [x1, y1, x2, y2] of spokes) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  // Tip eyelets
  const tips: [number, number][] = [[50, 4], [85, 29], [72, 71], [28, 71], [15, 29]];
  ctx.lineWidth = 1.1;
  for (const [tx, ty] of tips) {
    ctx.beginPath();
    ctx.arc(tx, ty, 1.8, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.restore();
}

function drawSvgMarkup(
  ctx: CanvasRenderingContext2D,
  svgMarkup: string,
  x: number,
  y: number,
  w: number,
  h: number
): Promise<void> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      ctx.drawImage(img, x, y, w, h);
      resolve();
    };
    img.onerror = () => resolve();
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgMarkup)}`;
  });
}

export async function renderPhotoStripToBlob(
  template: PhotoBoothTemplate,
  state: PhotoBoothState,
  scopeEl?: HTMLElement | null
): Promise<Blob> {
  if (typeof document !== "undefined" && "fonts" in document) {
    await document.fonts.ready.catch(() => {});
  }

  const SCALE = 3;
  const W = template.width;
  const H = template.height;
  const canvas = document.createElement("canvas");
  canvas.width = W * SCALE;
  canvas.height = H * SCALE;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas context unavailable");

  ctx.scale(SCALE, SCALE);

  const images = await Promise.all(
    state.photos.slice(0, template.photoCount).map((src) => loadImage(src))
  );

  const serifFont = resolveLoadedFontFamily("--font-pb-serif", "Georgia, serif", scopeEl);
  const brushFont = resolveLoadedFontFamily("--font-pb-brush", "cursive", scopeEl);
  const sansFont = resolveLoadedFontFamily("--font-pb-sans", "system-ui, sans-serif", scopeEl);

  if (template.id === "denim-lace") {
    // Denim radial background
    const bg = ctx.createRadialGradient(W * 0.35, H * 0.4, 20, W * 0.45, H * 0.45, H * 0.8);
    bg.addColorStop(0, "#2b5491");
    bg.addColorStop(0.55, "#1f3f70");
    bg.addColorStop(1, "#163059");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Subtle diagonal twill weave
    ctx.save();
    ctx.strokeStyle = "rgba(255,255,255,0.045)";
    ctx.lineWidth = 1;
    for (let i = -H; i < W + H; i += 4) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + H, H);
      ctx.stroke();
    }
    ctx.restore();

    // Scattered white polka dots
    ctx.fillStyle = "#ffffff";
    for (const [top, left, size] of DENIM_DOTS) {
      ctx.beginPath();
      ctx.arc(left + size / 2, top + size / 2, size / 2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Right-edge eyelet lace trim via SVG
    const denimLaceSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="38" height="640" viewBox="0 0 38 640">
      <defs>
        <pattern id="p" width="38" height="32" patternUnits="userSpaceOnUse">
          <path d="M9 0 C4 4,4 12,9 16 C4 20,4 28,9 32 L38 32 L38 0 Z" fill="#ffffff"/>
          <g fill="#214275">
            <circle cx="14" cy="8" r="2.2"/><circle cx="14" cy="24" r="2.2"/>
            <rect x="20" y="5" width="4" height="5" rx="1.5"/><rect x="20" y="21" width="4" height="5" rx="1.5"/>
            <circle cx="29" cy="16" r="2.5"/><circle cx="29" cy="4" r="1.4"/><circle cx="29" cy="28" r="1.4"/>
            <circle cx="10" cy="16" r="1.2"/><circle cx="22" cy="14" r="1.2"/>
          </g>
        </pattern>
      </defs>
      <rect width="38" height="640" fill="url(#p)"/>
    </svg>`;
    await drawSvgMarkup(ctx, denimLaceSvg, W - 38, 0, 38, H);

    // Tilted mustard-gold 4-photo strip
    const stripW = 112;
    const pad = 10;
    const gap = 9;
    const slotW = stripW - pad * 2;
    const slotH = (slotW * 5.1) / 4;
    const stripH = pad * 2 + slotH * 4 + gap * 3;
    ctx.save();
    ctx.translate(108 + stripW / 2, 48 + stripH / 2);
    ctx.rotate((3 * Math.PI) / 180);
    ctx.translate(-stripW / 2, -stripH / 2);

    ctx.shadowColor = "rgba(8, 18, 40, 0.42)";
    ctx.shadowBlur = 22;
    ctx.shadowOffsetY = 8;
    const stripGrad = ctx.createLinearGradient(0, 0, stripW, stripH);
    stripGrad.addColorStop(0, "#c6951e");
    stripGrad.addColorStop(0.6, "#b38214");
    stripGrad.addColorStop(1, "#a47610");
    ctx.fillStyle = stripGrad;
    ctx.fillRect(0, 0, stripW, stripH);
    ctx.shadowColor = "transparent";

    for (let i = 0; i < 4; i++) {
      drawCover(ctx, images[i], pad, pad + i * (slotH + gap), slotW, slotH, {
        fallbackBg: "#d8c7b0",
      });
    }
    ctx.restore();

    // Crochet stars
    drawCrochetStar(ctx, 52, 108, 68, -14);
    drawCrochetStar(ctx, 214, 308, 88, 12);
    drawCrochetStar(ctx, 58, 438, 52, -22);

    // Caption
    ctx.save();
    ctx.fillStyle = "#f7f9fc";
    ctx.font = `400 11.5px ${serifFont}`;
    ctx.shadowColor = "rgba(10, 22, 48, 0.35)";
    ctx.shadowBlur = 3;
    ctx.shadowOffsetY = 1;
    drawMultilineText(ctx, state.texts.caption || "", W - 46 - 116, H - 108, 16.5, "left", 116);
    ctx.restore();
  } else if (template.id === "burgundy-leather") {
    const bg = ctx.createRadialGradient(W * 0.48, H * 0.45, 20, W * 0.48, H * 0.45, H * 0.72);
    bg.addColorStop(0, "#69161d");
    bg.addColorStop(0.58, "#520f15");
    bg.addColorStop(1, "#36070b");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Subtle leather sheen
    const sheen1 = ctx.createRadialGradient(W * 0.25, H * 0.2, 5, W * 0.25, H * 0.2, W * 0.5);
    sheen1.addColorStop(0, "rgba(255,190,190,0.08)");
    sheen1.addColorStop(1, "rgba(255,190,190,0)");
    ctx.fillStyle = sheen1;
    ctx.fillRect(0, 0, W, H);

    // Floral lace ribbon
    const floralSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="46" height="500" viewBox="0 0 46 500">
      <defs>
        <pattern id="f" width="46" height="84" patternUnits="userSpaceOnUse">
          <path d="M14 0 L46 32 M14 28 L46 60 M14 56 L46 88 M46 0 L14 32 M46 28 L14 60 M46 56 L14 88" stroke="#ffffff" stroke-width="0.45" opacity="0.42"/>
          <path d="M12 0 C4 6,4 15,12 21 C4 27,4 36,12 42 C4 48,4 57,12 63 C4 69,4 78,12 84" fill="none" stroke="#ffffff" stroke-width="1.35" opacity="0.92"/>
          <g fill="none" stroke="#ffffff" stroke-width="1">
            <circle cx="11" cy="10.5" r="3"/><circle cx="11" cy="31.5" r="3"/><circle cx="11" cy="52.5" r="3"/><circle cx="11" cy="73.5" r="3"/>
          </g>
          <g transform="translate(30,22)" fill="none" stroke="#ffffff" stroke-width="1.15">
            <circle cx="0" cy="0" r="3.2" fill="#ffffff" fill-opacity="0.25"/>
            <ellipse cx="0" cy="-9" rx="3.8" ry="6.5"/><ellipse cx="0" cy="9" rx="3.8" ry="6.5"/>
            <ellipse cx="-9" cy="0" rx="6.5" ry="3.8"/><ellipse cx="9" cy="0" rx="6.5" ry="3.8"/>
          </g>
          <g transform="translate(28,64)" fill="none" stroke="#ffffff" stroke-width="1.1">
            <circle cx="0" cy="0" r="2.8" fill="#ffffff" fill-opacity="0.25"/>
            <path d="M0 -3 C-5 -12,5 -12,0 -3 Z"/><path d="M0 3 C-5 12,5 12,0 3 Z"/>
            <path d="M-3 0 C-12 -5,-12 5,-3 0 Z"/><path d="M3 0 C12 -5,12 5,3 0 Z"/>
          </g>
        </pattern>
      </defs>
      <rect width="46" height="500" fill="url(#f)"/>
    </svg>`;
    await drawSvgMarkup(ctx, floralSvg, W - 46, 0, 46, H);

    // Centered white 4-photo B&W strip
    const stripW = 96;
    const pad = 8;
    const gap = 7;
    const slotW = stripW - pad * 2;
    const slotH = (slotW * 4.85) / 4;
    const stripH = pad * 2 + slotH * 4 + gap * 3;
    const sx = (W - stripW) / 2;
    const sy = (H - stripH) / 2;

    ctx.save();
    ctx.shadowColor = "rgba(20, 2, 4, 0.52)";
    ctx.shadowBlur = 26;
    ctx.shadowOffsetY = 10;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(sx, sy, stripW, stripH);
    ctx.restore();

    for (let i = 0; i < 4; i++) {
      drawCover(ctx, images[i], sx + pad, sy + pad + i * (slotH + gap), slotW, slotH, {
        filter: "grayscale(100%) contrast(1.14) brightness(0.98)",
        fallbackBg: "#222222",
      });
    }

    // Calligraphy caption
    ctx.save();
    const linesCount = (state.texts.caption || "").split(/\r?\n/).length;
    ctx.translate(38, H - 40 - linesCount * 24);
    ctx.rotate((-6 * Math.PI) / 180);
    ctx.fillStyle = "#f6eff0";
    ctx.font = `400 27px ${brushFont}`;
    ctx.shadowColor = "rgba(24, 3, 5, 0.4)";
    ctx.shadowBlur = 6;
    ctx.shadowOffsetY = 2;
    drawMultilineText(ctx, state.texts.caption || "", 0, 0, 25, "left");
    ctx.restore();
  } else if (template.id === "espresso-dots") {
    const bg = ctx.createRadialGradient(W * 0.5, H * 0.45, 20, W * 0.5, H * 0.45, H * 0.72);
    bg.addColorStop(0, "#514740");
    bg.addColorStop(0.75, "#483e38");
    bg.addColorStop(1, "#413832");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = "#ffffff";
    ESPRESSO_DOTS.forEach(([cx, cy], i) => {
      const r = i % 3 === 0 ? 3.8 : i % 3 === 1 ? 3.6 : 3.5;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
    });

    const stripW = 104;
    const pad = 9;
    const gap = 8;
    const slotW = stripW - pad * 2;
    const slotH = (slotW * 5.05) / 4;
    const stripH = pad * 2 + slotH * 4 + gap * 3;
    const sx = (W - stripW) / 2;
    const sy = (H - stripH) / 2;

    ctx.save();
    ctx.shadowColor = "rgba(18, 14, 11, 0.38)";
    ctx.shadowBlur = 24;
    ctx.shadowOffsetY = 10;
    ctx.fillStyle = "#fbe2b3";
    ctx.fillRect(sx, sy, stripW, stripH);
    ctx.restore();

    for (let i = 0; i < 4; i++) {
      drawCover(ctx, images[i], sx + pad, sy + pad + i * (slotH + gap), slotW, slotH, {
        fallbackBg: "#d8cfc4",
      });
    }
  } else if (template.id === "maroon-birthday") {
    const bg = ctx.createRadialGradient(W * 0.5, H * 0.42, 20, W * 0.5, H * 0.42, H * 0.72);
    bg.addColorStop(0, "#61171b");
    bg.addColorStop(0.7, "#561216");
    bg.addColorStop(1, "#490e12");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Top-left stacked date
    ctx.save();
    ctx.fillStyle = "#f4ecec";
    ctx.font = `400 12px ${sansFont}`;
    drawMultilineText(ctx, state.texts.date || "", 38, 38, 16, "left");
    ctx.restore();

    // Centered 2x4 off-white strip
    const stripW = 158;
    const pad = 9;
    const footerH = 58;
    const gap = 6;
    const slotW = (stripW - pad * 2 - gap) / 2;
    const slotH = (slotW * 4.05) / 3;
    const stripH = pad + slotH * 4 + gap * 3 + footerH;
    const sx = (W - stripW) / 2;
    const sy = (H - stripH) / 2;

    ctx.save();
    ctx.shadowColor = "rgba(18, 2, 4, 0.45)";
    ctx.shadowBlur = 28;
    ctx.shadowOffsetY = 12;
    ctx.fillStyle = "#f2f1ef";
    ctx.fillRect(sx, sy, stripW, stripH);
    ctx.restore();

    for (let i = 0; i < 8; i++) {
      const col = i % 2;
      const row = Math.floor(i / 2);
      drawCover(
        ctx,
        images[i],
        sx + pad + col * (slotW + gap),
        sy + pad + row * (slotH + gap),
        slotW,
        slotH,
        {
          filter: "contrast(1.08) saturate(1.04) brightness(0.98)",
          fallbackBg: "#2b1d20",
        }
      );
    }

    // Script footer caption
    ctx.save();
    ctx.fillStyle = "#1f1f1f";
    ctx.font = `400 21px ${brushFont}`;
    drawMultilineText(ctx, state.texts.caption || "", W / 2, sy + stripH - footerH + 10, 19, "center");
    ctx.restore();

    // Birthday cake illustration
    const cakeSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="48" height="52" viewBox="0 0 64 70" fill="none" stroke="#f4ecec" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round">
      <line x1="25" y1="15" x2="25" y2="23"/><line x1="32" y1="13" x2="32" y2="23"/><line x1="39" y1="15" x2="39" y2="23"/>
      <path d="M25 10 L25 14 M22 12 L28 12 M23 10.5 L27 13.5 M27 10.5 L23 13.5" stroke-width="1"/>
      <path d="M32 7 L32 12 M29 9.5 L35 9.5 M30 7.8 L34 11.2 M34 7.8 L30 11.2" stroke-width="1"/>
      <path d="M39 10 L39 14 M36 12 L42 12 M37 10.5 L41 13.5 M41 10.5 L37 13.5" stroke-width="1"/>
      <rect x="21" y="23" width="22" height="9" rx="1.5"/>
      <path d="M21 27 Q24.5 30 28 27 Q32 30 36 27 Q39.5 30 43 27"/>
      <rect x="16" y="32" width="32" height="10" rx="1.5"/>
      <path d="M16 36 Q20 39.5 24 36 Q28 39.5 32 36 Q36 39.5 40 36 Q44 39.5 48 36"/>
      <rect x="12" y="42" width="40" height="11" rx="1.5"/>
      <path d="M12 46.5 Q17 50 22 46.5 Q27 50 32 46.5 Q37 50 42 46.5 Q47 50 52 46.5"/>
      <ellipse cx="32" cy="54.5" rx="25" ry="3.5"/>
      <path d="M29 58 L29 63 M35 58 L35 63"/>
      <ellipse cx="32" cy="64.5" rx="10" ry="2.2"/>
    </svg>`;
    await drawSvgMarkup(ctx, cakeSvg, W - 36 - 48, H - 36 - 52, 48, 52);
  }

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error("Could not generate PNG image."));
      },
      "image/png",
      1
    );
  });
}

export async function downloadPhotoStripPng(
  template: PhotoBoothTemplate,
  state: PhotoBoothState,
  scopeEl?: HTMLElement | null
) {
  const blob = await renderPhotoStripToBlob(template, state, scopeEl);
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `lovepage-${template.id}.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
