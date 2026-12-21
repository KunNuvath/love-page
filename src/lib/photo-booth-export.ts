"use client";

import type { PhotoBoothState, PhotoBoothTemplate } from "./photo-booth";
import { getTravelNotebookCanvases } from "./travel-notebook-assets";
import { getHolidayMemoriesCanvases, HOLIDAY_MOTH_SVG } from "./holiday-memories-assets";
import { getChristmasGinghamCanvases } from "./christmas-gingham-assets";
import {
  getSantasListMerryCanvas,
  getSantasListStaticCanvases,
} from "./santas-list-assets";

const DENIM_DOTS: [number, number, number][] = [
  [16, 126, 14], [56, 262, 15], [88, 52, 14], [186, 4, 14], [172, 250, 14], [276, 260, 14],
  [318, 78, 14], [434, 94, 14], [512, 278, 15], [594, 22, 14], [604, 228, 14],
];

const ESPRESSO_DOTS =
  "38,14 92,22 158,18 222,12 288,28 334,16 18,58 64,68 112,54 252,64 308,74 352,56 42,112 88,104 268,116 326,124 16,152 72,164 118,148 244,168 298,158 346,176 48,204 96,216 262,212 318,226 14,248 68,264 114,252 242,268 294,276 348,262 36,306 86,318 266,314 322,328 22,356 74,368 118,352 248,364 302,378 346,358 46,408 98,418 262,416 318,426 18,456 68,468 114,454 244,466 296,478 344,462 38,508 88,522 146,518 196,526 258,514 316,524"
    .split(" ")
    .map((p) => p.split(",").map(Number) as [number, number]);

function loadImageElement(src: string, useCrossOrigin: boolean): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    if (useCrossOrigin) {
      img.crossOrigin = "anonymous";
    }
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

async function loadImage(src: string): Promise<HTMLImageElement | null> {
  if (!src) return null;
  if (src.startsWith("data:") || src.startsWith("blob:")) {
    return loadImageElement(src, false);
  }

  // Prefer fetch -> object URL for remote/same-origin images so Chrome/Safari never
  // fail due to a cached non-CORS <img> response from the live preview.
  try {
    const res = await fetch(src, { mode: "cors", cache: "no-store" });
    if (res.ok) {
      const blob = await res.blob();
      const objUrl = URL.createObjectURL(blob);
      const img = await loadImageElement(objUrl, false);
      URL.revokeObjectURL(objUrl);
      if (img && img.naturalWidth > 0) return img;
    }
  } catch {
    // Fall through to direct crossOrigin Image load
  }

  // Fallback: direct Image load with cache-buster to bypass poisoned non-CORS cache
  const sep = src.includes("?") ? "&" : "?";
  const busted = src.startsWith("http") ? `${src}${sep}cb=${Date.now()}` : src;
  const direct = await loadImageElement(busted, true);
  if (direct && direct.naturalWidth > 0) return direct;
  return loadImageElement(src, true);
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

function resolveLoadedFontFamily(cssVar: string, fallback: string, scopeEl?: HTMLElement | null): string {
  if (typeof window === "undefined") return fallback;
  const candidates: (Element | null)[] = [
    scopeEl ?? null,
    document.documentElement,
    document.body,
  ];
  for (const el of candidates) {
    if (!el) continue;
    const val = getComputedStyle(el).getPropertyValue(cssVar).trim();
    if (val) return `${val}, ${fallback}`;
  }
  return fallback;
}

async function ensureFontsLoaded(specs: string[]) {
  if (typeof document === "undefined" || !("fonts" in document)) return;
  await Promise.allSettled(specs.map((spec) => document.fonts.load(spec)));
  await document.fonts.ready.catch(() => {});
}

function setCanvasLetterSpacing(ctx: CanvasRenderingContext2D, spacingPx: number) {
  const c = ctx as CanvasRenderingContext2D & { letterSpacing?: string };
  if ("letterSpacing" in c) {
    c.letterSpacing = `${spacingPx}px`;
  }
}

function wrapTextLines(ctx: CanvasRenderingContext2D, text: string, maxWidth?: number): string[] {
  const normalized = text.replace(/\r\n/g, "\n").replace(/\n+$/, "");
  if (!normalized) return [];
  const paragraphs = normalized.split("\n");
  const lines: string[] = [];

  for (const para of paragraphs) {
    if (!maxWidth || !para) {
      lines.push(para);
      continue;
    }
    const words = para.split(" ");
    let current = "";
    for (const word of words) {
      const test = current ? `${current} ${word}` : word;
      if (ctx.measureText(test).width <= maxWidth) {
        current = test;
      } else if (current) {
        lines.push(current);
        current = word;
      } else {
        // Single word wider than maxWidth: break cleanly by character
        let slice = "";
        for (const ch of word) {
          if (ctx.measureText(slice + ch).width > maxWidth && slice) {
            lines.push(slice);
            slice = ch;
          } else {
            slice += ch;
          }
        }
        current = slice;
      }
    }
    lines.push(current);
  }
  return lines;
}

function drawMultilineText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  lineHeight: number,
  align: CanvasTextAlign = "left",
  maxWidth?: number,
  anchor: "top" | "bottom" | "middle" = "top"
) {
  const lines = wrapTextLines(ctx, text, maxWidth);
  if (lines.length === 0) return;

  const totalH = lines.length * lineHeight;
  let startY = y;
  if (anchor === "bottom") startY = y - totalH;
  else if (anchor === "middle") startY = y - totalH / 2;

  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  lines.forEach((line, i) => {
    ctx.fillText(line, x, startY + (i + 0.5) * lineHeight);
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
  h: number,
  fit: "fill" | "meet" = "fill"
): Promise<void> {
  return new Promise((resolve) => {
    // Ensure explicit high-res width/height attributes for crisp Safari SVG rasterization
    let markup = svgMarkup;
    let vbW = w;
    let vbH = h;
    const vbMatch = markup.match(/viewBox\s*=\s*["']\s*[-\d.]+\s+[-\d.]+\s+([\d.]+)\s+([\d.]+)\s*["']/i);
    if (vbMatch) {
      const parsedW = parseFloat(vbMatch[1]);
      const parsedH = parseFloat(vbMatch[2]);
      if (Number.isFinite(parsedW) && parsedW > 0 && Number.isFinite(parsedH) && parsedH > 0) {
        vbW = parsedW;
        vbH = parsedH;
      }
    }

    let drawX = x;
    let drawY = y;
    let drawW = w;
    let drawH = h;
    if (fit === "meet" && vbW > 0 && vbH > 0) {
      const scale = Math.min(w / vbW, h / vbH);
      drawW = vbW * scale;
      drawH = vbH * scale;
      drawX = x + (w - drawW) / 2;
      drawY = y + (h - drawH) / 2;
    }

    if (!/\bwidth\s*=/i.test(markup.slice(0, 160))) {
      const targetPxW = Math.max(1, Math.round(drawW * 3));
      const targetPxH = Math.max(1, Math.round(drawH * 3));
      markup = markup.replace(
        /<svg\b/i,
        `<svg width="${targetPxW}" height="${targetPxH}"`
      );
    }

    const img = new Image();
    img.onload = () => {
      ctx.drawImage(img, drawX, drawY, drawW, drawH);
      resolve();
    };
    img.onerror = () => resolve();
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`;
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
  const jakartaFont = resolveLoadedFontFamily("--font-sans", sansFont, scopeEl);
  const scriptFont = resolveLoadedFontFamily("--font-pb-script", "cursive", scopeEl);
  const frauncesFont = resolveLoadedFontFamily("--font-pb-fraunces", "Georgia, serif", scopeEl);
  const monoFont = resolveLoadedFontFamily("--font-pb-mono", "monospace", scopeEl);
  const maliFont = resolveLoadedFontFamily("--font-pb-mali", '"Mali", cursive', scopeEl);
  const oswaldFont = resolveLoadedFontFamily("--font-pb-oswald", '"Oswald", sans-serif', scopeEl);
  const cormorantFont = resolveLoadedFontFamily("--font-pb-cormorant", '"Cormorant Garamond", Georgia, serif', scopeEl);
  const vibesFont = resolveLoadedFontFamily("--font-pb-vibes", '"Great Vibes", cursive', scopeEl);
  const lobsterFont = resolveLoadedFontFamily("--font-pb-lobster", '"Lobster", cursive', scopeEl);

  // Explicitly ensure the exact font weights for this template are loaded before Canvas draw
  const fontSpecsByTemplate: Record<string, string[]> = {
    "denim-lace": [`400 11.5px ${serifFont}`],
    "burgundy-leather": [`400 27px ${brushFont}`],
    "espresso-dots": [],
    "maroon-birthday": [`400 12px ${sansFont}`, `400 21px ${brushFont}`],
    "christmas-booth": [`400 15px ${jakartaFont}`, `400 11.5px ${jakartaFont}`],
    "vintage-stamp": [`600 20px ${jakartaFont}`, `400 68px ${scriptFont}`],
    "memories-strip": [
      `900 18px ${frauncesFont}`,
      `500 12px ${jakartaFont}`,
      `700 14px ${jakartaFont}`,
      `500 6px ${monoFont}`,
    ],
    "holiday-memories": [`700 27px ${maliFont}`, `600 23px ${maliFont}`],
    "christmas-gingham": [`500 12.24px ${oswaldFont}`],
    "santas-list": [
      `900 35.28px ${serifFont}`,
      `400 39.6px ${vibesFont}`,
      `400 19.8px ${vibesFont}`,
      `700 8.64px ${cormorantFont}`,
      `700 12.96px ${cormorantFont}`,
      `400 132px ${lobsterFont}`,
    ],
  };
  await ensureFontsLoaded(fontSpecsByTemplate[template.id] ?? []);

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

    // Caption (matches CSS: bottom: 44px; right: 46px; width: 116px; line-height: 1.45)
    ctx.save();
    ctx.fillStyle = "#f7f9fc";
    ctx.font = `400 11.5px ${serifFont}`;
    setCanvasLetterSpacing(ctx, 0.12);
    ctx.shadowColor = "rgba(10, 22, 48, 0.35)";
    ctx.shadowBlur = 3;
    ctx.shadowOffsetY = 1;
    drawMultilineText(ctx, state.texts.caption ?? "", W - 46 - 116, H - 44, 16.675, "left", 116, "bottom");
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
        fallbackBg: "#222222",
      });
    }

    // Calligraphy caption (matches CSS: bottom: 40px; left: 38px; transform-origin: bottom left; rotate(-6deg))
    ctx.save();
    ctx.translate(38, H - 40);
    ctx.rotate((-6 * Math.PI) / 180);
    ctx.fillStyle = "#f6eff0";
    ctx.font = `400 27px ${brushFont}`;
    ctx.shadowColor = "rgba(24, 3, 5, 0.4)";
    ctx.shadowBlur = 6;
    ctx.shadowOffsetY = 2;
    drawMultilineText(ctx, state.texts.caption ?? "", 0, 0, 24.84, "left", undefined, "bottom");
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

    // Top-left stacked date (matches CSS: top: 38px; left: 38px; line-height: 1.35; letter-spacing: 0.05em)
    ctx.save();
    ctx.fillStyle = "#f4ecec";
    ctx.font = `400 12px ${sansFont}`;
    setCanvasLetterSpacing(ctx, 0.6);
    drawMultilineText(ctx, state.texts.date ?? "", 38, 38, 16.2, "left", undefined, "top");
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

    // Script footer caption (matches CSS: bottom: 10px; left: 6px; right: 6px; text-align: center; line-height: 0.88)
    ctx.save();
    ctx.fillStyle = "#1f1f1f";
    ctx.font = `400 21px ${brushFont}`;
    drawMultilineText(
      ctx,
      state.texts.caption ?? "",
      W / 2,
      sy + stripH - 10,
      18.48,
      "center",
      stripW - 12,
      "bottom"
    );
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
  } else if (template.id === "christmas-booth") {
    // 1. Forest-green chunky knit sweater background
    const knitSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="440" height="660" viewBox="0 0 440 660">
      <defs>
        <pattern id="k" width="14" height="10" patternUnits="userSpaceOnUse">
          <rect width="14" height="10" fill="#122918"/>
          <g transform="scale(0.7,0.714)" stroke-linecap="round">
            <path d="M1.5 1.5 L5.2 7.2 L1.5 12.5" fill="none" stroke="#1c3f26" stroke-width="3.6"/>
            <path d="M9.5 1.5 L5.8 7.2 L9.5 12.5" fill="none" stroke="#244f30" stroke-width="3.6"/>
            <path d="M11.5 1.5 L15.2 7.2 L11.5 12.5" fill="none" stroke="#1c3f26" stroke-width="3.6"/>
            <path d="M19.5 1.5 L15.8 7.2 L19.5 12.5" fill="none" stroke="#244f30" stroke-width="3.6"/>
            <path d="M2.2 2.4 L4.8 6.8" fill="none" stroke="#2f623c" stroke-width="1.1" opacity="0.85"/>
            <path d="M8.8 2.4 L6.2 6.8" fill="none" stroke="#336b41" stroke-width="1.1" opacity="0.85"/>
            <path d="M12.2 2.4 L14.8 6.8" fill="none" stroke="#2f623c" stroke-width="1.1" opacity="0.85"/>
            <path d="M18.8 2.4 L16.2 6.8" fill="none" stroke="#336b41" stroke-width="1.1" opacity="0.85"/>
            <path d="M5.5 0 L5.5 14 M15.5 0 L15.5 14" stroke="#0c1c10" stroke-width="0.9" opacity="0.72"/>
          </g>
        </pattern>
      </defs>
      <rect width="440" height="660" fill="url(#k)"/>
    </svg>`;
    ctx.fillStyle = "#1b3d24";
    ctx.fillRect(0, 0, W, H);
    await drawSvgMarkup(ctx, knitSvg, 0, 0, W, H);

    // Subtle vignette
    const vig = ctx.createRadialGradient(W * 0.5, H * 0.42, 40, W * 0.5, H * 0.42, H * 0.65);
    vig.addColorStop(0, "rgba(72, 130, 84, 0.14)");
    vig.addColorStop(1, "rgba(12, 28, 17, 0.34)");
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, H);

    // Knitted white hearts
    const heartsSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="440" height="660" viewBox="0 0 440 660">
      <defs><path id="h" d="M0 4.2 C-1.8 2.2 -3.6 0.2 -3.6 -1.5 C-3.6 -2.9 -2.5 -3.7 -1.4 -3.7 C-0.5 -3.7 0 -3.0 0 -2.2 C0 -3.0 0.5 -3.7 1.4 -3.7 C2.5 -3.7 3.6 -2.9 3.6 -1.5 C3.6 0.2 1.8 2.2 0 4.2 Z" fill="#f4f6f0"/></defs>
      <use href="#h" transform="translate(131,21) scale(0.9)"/><use href="#h" transform="translate(342,21) scale(0.9)"/>
      <use href="#h" transform="translate(7,59) scale(0.88)"/><use href="#h" transform="translate(7,191) scale(0.88)"/>
      <use href="#h" transform="translate(7,376) scale(0.88)"/><use href="#h" transform="translate(7,508) scale(0.88)"/>
      <use href="#h" transform="translate(432,59) scale(0.88)"/><use href="#h" transform="translate(425,158) scale(0.85)"/>
      <use href="#h" transform="translate(428,287) scale(0.88)"/><use href="#h" transform="translate(432,376) scale(0.88)"/>
      <use href="#h" transform="translate(424,541) scale(0.85)"/><use href="#h" transform="translate(321,440) scale(0.8)"/>
      <use href="#h" transform="translate(247,648) scale(0.85)"/>
    </svg>`;
    await drawSvgMarkup(ctx, heartsSvg, 0, 0, W, H);

    // Header brand & date (matches CSS: height 49px, align-items: flex-end, padding-bottom: 10px => bottom y = 39)
    ctx.save();
    ctx.fillStyle = "#e7ede4";
    ctx.shadowColor = "rgba(8, 20, 11, 0.55)";
    ctx.shadowBlur = 2;
    ctx.shadowOffsetY = 1;
    ctx.font = `400 15px ${jakartaFont}`;
    setCanvasLetterSpacing(ctx, 0.22);
    drawMultilineText(ctx, state.texts.brand ?? "Merry Christmas", 21, 39, 15, "left", undefined, "bottom");
    ctx.font = `400 11.5px ${jakartaFont}`;
    setCanvasLetterSpacing(ctx, 0.46);
    drawMultilineText(ctx, state.texts.date ?? "2025.12.23", W - 21, 39, 11.5, "right", undefined, "bottom");
    ctx.restore();

    // 2x3 Photo Grid
    const gx = 21;
    const gy = 49;
    const gw = W - 42;
    const gh = H - 49 - 20;
    const gap = 9;
    const cellW = (gw - gap) / 2;
    const cellH = (gh - gap * 2) / 3;

    for (let i = 0; i < 6; i++) {
      const col = i % 2;
      const row = Math.floor(i / 2);
      drawCover(ctx, images[i], gx + col * (cellW + gap), gy + row * (cellH + gap), cellW, cellH, {
        fallbackBg: "#9be2bc",
      });
    }

    // Teddy bear sticker on Slot 5 (row 2, col 0)
    const teddySvg = `<svg xmlns="http://www.w3.org/2000/svg" width="80" height="76" viewBox="0 0 80 76" fill="none">
      <g transform="translate(10,48) rotate(-18)"><path d="M0 8 C0 4,2 2,4 0" stroke="#3c8a47" stroke-width="1.6" stroke-linecap="round"/><ellipse cx="1" cy="2" rx="3" ry="1.8" transform="rotate(-35 1 2)" fill="#4ca157"/><ellipse cx="6" cy="4" rx="3" ry="1.8" transform="rotate(25 6 4)" fill="#4ca157"/></g>
      <circle cx="11" cy="28" r="2.2" fill="#f29b9b"/><circle cx="11" cy="28" r="0.8" fill="#ffe17d"/>
      <g transform="translate(65,22) rotate(14)"><path d="M2 14 L2 6" stroke="#3c8a47" stroke-width="1.6" stroke-linecap="round"/><ellipse cx="-1" cy="11" rx="3" ry="1.4" transform="rotate(-30 -1 11)" fill="#4ca157"/><ellipse cx="5" cy="11" rx="3" ry="1.4" transform="rotate(30 5 11)" fill="#4ca157"/><path d="M-2 5 C-2 0,6 0,6 5 C6 8,-2 8,-2 5 Z" fill="#d93b3b"/></g>
      <g transform="translate(40,41) rotate(-5)"><circle cx="-13" cy="-21" r="6.5" fill="#a65a44"/><circle cx="13" cy="-21" r="6.5" fill="#a65a44"/><ellipse cx="0" cy="-12" rx="15" ry="12.5" fill="#a65a44"/><ellipse cx="0" cy="7" rx="13.5" ry="15" fill="#a65a44"/><ellipse cx="-14" cy="2" rx="6.5" ry="4.5" transform="rotate(-24 -14 2)" fill="#a65a44"/><ellipse cx="14" cy="3" rx="6.5" ry="4.5" transform="rotate(22 14 3)" fill="#a65a44"/><ellipse cx="-8" cy="22" rx="6" ry="7.5" fill="#a65a44"/><ellipse cx="8" cy="22" rx="6" ry="7.5" fill="#a65a44"/><ellipse cx="0" cy="-9" rx="5.2" ry="4" fill="#bd735c" opacity="0.65"/><circle cx="-5.5" cy="-13.5" r="1.4" fill="#2c1914"/><circle cx="5.5" cy="-13.5" r="1.4" fill="#2c1914"/><ellipse cx="0" cy="-10.5" rx="2" ry="1.4" fill="#2c1914"/><path d="M-2 -7.5 Q0 -6 2 -7.5" stroke="#2c1914" stroke-width="1.1" stroke-linecap="round" fill="none"/></g>
    </svg>`;
    const teddyW = cellW * 0.22;
    const teddyH = (teddyW * 76) / 80;
    const slot5X = gx;
    const slot5Y = gy + 2 * (cellH + gap);
    await drawSvgMarkup(ctx, teddySvg, slot5X + cellW * 0.83 - teddyW, slot5Y + cellH * 0.045, teddyW, teddyH);

    // Center Christmas bells ornament
    const bellsSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="110" height="92" viewBox="0 0 110 92" fill="none">
      <defs>
        <linearGradient id="b1" x1="15%" y1="10%" x2="85%" y2="90%"><stop offset="0%" stop-color="#f5c946"/><stop offset="55%" stop-color="#e3a724"/><stop offset="100%" stop-color="#c47f14"/></linearGradient>
        <linearGradient id="b2" x1="10%" y1="5%" x2="90%" y2="95%"><stop offset="0%" stop-color="#fce172"/><stop offset="45%" stop-color="#f2be35"/><stop offset="100%" stop-color="#cf8716"/></linearGradient>
        <linearGradient id="r1" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#e34046"/><stop offset="65%" stop-color="#c4252b"/><stop offset="100%" stop-color="#96181e"/></linearGradient>
      </defs>
      <path d="M55 24 C45 14,38 7,46 3 C51 7,55 15,55 24 Z" fill="#2e6e35" stroke="#1b3f20" stroke-width="1.8" stroke-linejoin="round"/>
      <path d="M55 24 C65 14,72 7,64 3 C59 7,55 15,55 24 Z" fill="#37803f" stroke="#1b3f20" stroke-width="1.8" stroke-linejoin="round"/>
      <g transform="translate(36,52) rotate(24)"><ellipse cx="0" cy="20" rx="19" ry="6.2" fill="#633c14" stroke="#4a2d12" stroke-width="2"/><circle cx="0" cy="22" r="5.2" fill="#e8ae28" stroke="#4a2d12" stroke-width="2"/><path d="M-19 18 C-14 8,-14 -12,0 -17 C14 -12,14 8,19 18 C11 23,-11 23,-19 18 Z" fill="url(#b1)" stroke="#4a2d12" stroke-width="2.2" stroke-linejoin="round"/><path d="M-9 -4 C-9 3,-10 10,-13 15" stroke="#fff4bd" stroke-width="2.4" stroke-linecap="round" opacity="0.7"/></g>
      <g transform="translate(68,56) rotate(-18)"><ellipse cx="0" cy="22" rx="22" ry="7" fill="#633c14" stroke="#4a2d12" stroke-width="2.2"/><circle cx="0" cy="24.5" r="5.8" fill="#f5c542" stroke="#4a2d12" stroke-width="2.1"/><path d="M-22 20 C-16 8,-16 -14,0 -20 C16 -14,16 8,22 20 C13 26,-13 26,-22 20 Z" fill="url(#b2)" stroke="#4a2d12" stroke-width="2.3" stroke-linejoin="round"/><path d="M-10 -6 C-10 2,-11 10,-15 16" stroke="#fff8d6" stroke-width="3" stroke-linecap="round" opacity="0.85"/></g>
      <g stroke="#5c1317" stroke-width="2" stroke-linejoin="round"><path d="M48 31 L36 45 L44 46 L52 33 Z" fill="#a81e24"/><path d="M62 31 L74 45 L66 46 L58 33 Z" fill="#a81e24"/><path d="M54 27 C42 18,25 18,26 29 C27 38,42 36,54 30 Z" fill="url(#r1)"/><path d="M56 27 C68 18,85 18,84 29 C83 38,68 36,56 30 Z" fill="url(#r1)"/><rect x="49.5" y="23.5" width="11" height="10" rx="4" fill="#d9343a"/></g>
    </svg>`;
    await drawSvgMarkup(ctx, bellsSvg, (W - 72) / 2, 8, 72, (72 * 92) / 110);

    // Bottom "MERRY CHRISTMAS" sticker
    const merrySvg = `<svg xmlns="http://www.w3.org/2000/svg" width="280" height="128" viewBox="0 0 280 128" fill="none">
      <g fill="#ffd94a" stroke="#2a1f1a" stroke-width="1.2" stroke-linejoin="round">
        <polygon points="188,16 190,21 195,21 191,24 192.5,29 188,26 183.5,29 185,24 181,21 186,21"/>
        <polygon points="212,26 213.5,30 217.5,30 214.2,32.5 215.5,36.5 212,34 208.5,36.5 209.8,32.5 206.5,30 210.5,30"/>
        <polygon points="44,72 45.5,75.5 49,75.5 46,77.8 47,81.5 44,79.2 41,81.5 42,77.8 39,75.5 42.5,75.5"/>
        <polygon points="104,64 105.5,67 109,67 106.2,69 107.2,72.5 104,70.5 100.8,72.5 101.8,69 99,67 102.5,67"/>
      </g>
      <g stroke="#2a1f1a" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round">
        <g transform="translate(48,22) rotate(-3)"><path d="M2 38 L2 6 C2 2,10 2,13 6 L20 20 L27 6 C30 2,38 2,38 6 L38 38 C38 41,30 41,30 38 L30 20 L23 32 C21 35,19 35,17 32 L10 20 L10 38 C10 41,2 41,2 38 Z" fill="#3a8540"/><path d="M-2 7 C0 -6,16 -10,22 0 L15 5 Z" fill="#d93232"/><rect x="-4" y="3" width="22" height="6" rx="3" fill="#faf7f0"/><circle cx="22" cy="-2" r="3.8" fill="#faf7f0"/></g>
        <g transform="translate(92,17) rotate(2)"><path d="M4 4 L29 4 C33 4,33 12,29 12 L13 12 L13 18 L26 18 C30 18,30 25,26 25 L13 25 L13 32 L29 32 C33 32,33 40,29 40 L4 40 C1 40,1 4,4 4 Z" fill="#f7f2e6"/><ellipse cx="12" cy="2" rx="5" ry="2.5" transform="rotate(-25 12 2)" fill="#3b8742" stroke-width="1.6"/><ellipse cx="22" cy="2" rx="5" ry="2.5" transform="rotate(25 22 2)" fill="#3b8742" stroke-width="1.6"/><circle cx="17" cy="3" r="2.6" fill="#d93232" stroke-width="1.5"/></g>
        <g transform="translate(130,20) rotate(-2)"><path d="M3 4 L21 4 C31 4,33 19,23 23 L31 38 C32 41,24 42,22 39 L15 25 L12 25 L12 38 C12 41,3 41,3 38 Z M12 11 L12 18 L19 18 C23 18,23 11,19 11 Z" fill="#f5c63b" fill-rule="evenodd"/><path d="M2 22 L24 22 L24 28 L2 28 Z" fill="#d93232" stroke-width="1.8"/><path d="M7 22 L7 28 M14 22 L14 28 M20 22 L20 28" stroke="#faf7f0" stroke-width="2"/><path d="M18 27 L25 36 L19 38 L14 28 Z" fill="#d93232" stroke-width="1.8"/></g>
        <g transform="translate(166,21) rotate(3)"><path d="M3 4 L21 4 C31 4,33 19,23 23 L31 38 C32 41,24 42,22 39 L15 25 L12 25 L12 38 C12 41,3 41,3 38 Z M12 11 L12 18 L19 18 C23 18,23 11,19 11 Z" fill="#3a8540" fill-rule="evenodd"/><circle cx="8" cy="10" r="2" fill="#faf7f0" stroke="none"/><circle cx="24" cy="15" r="2" fill="#e63e3e" stroke="none"/><circle cx="8" cy="32" r="2" fill="#ffd94a" stroke="none"/><circle cx="24" cy="34" r="2" fill="#faf7f0" stroke="none"/></g>
        <g transform="translate(202,24) rotate(-4)"><path d="M2 4 C5 1,11 2,13 6 L19 17 L25 6 C27 2,33 1,36 4 L24 25 L24 38 C24 41,14 41,14 38 L14 25 Z" fill="#d93232"/><path d="M19 29 L11 25 L11 33 Z M19 29 L27 25 L27 33 Z" fill="#ffd94a" stroke-width="1.6"/><circle cx="19" cy="29" r="2.4" fill="#f5b82e" stroke-width="1.6"/></g>
      </g>
      <g stroke="#2a1f1a" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round">
        <g transform="translate(8,76) rotate(-4)"><path d="M26 9 C21 2,6 4,4 20 C2 36,17 42,27 35 C30 33,27 26,23 28 C17 31,12 28,12 20 C12 12,18 10,23 14 C26 16,29 12,26 9 Z" fill="#2d6e34"/><circle cx="10" cy="12" r="2.2" fill="#ffd94a" stroke="none"/><circle cx="8" cy="24" r="2.2" fill="#eb4040" stroke="none"/><circle cx="18" cy="34" r="2.1" fill="#faf7f0" stroke="none"/></g>
        <g transform="translate(39,75) rotate(2)"><path d="M3 4 L12 4 L12 17 L22 17 L22 4 L31 4 L31 39 L22 39 L22 25 L12 25 L12 39 L3 39 Z" fill="#d93232"/><circle cx="7.5" cy="12" r="1.8" fill="#faf7f0" stroke="none"/><circle cx="26.5" cy="12" r="1.8" fill="#faf7f0" stroke="none"/><circle cx="17" cy="21" r="1.8" fill="#faf7f0" stroke="none"/><circle cx="7.5" cy="31" r="1.8" fill="#faf7f0" stroke="none"/><circle cx="26.5" cy="31" r="1.8" fill="#faf7f0" stroke="none"/></g>
        <g transform="translate(74,78) rotate(-2)"><path d="M3 4 L20 4 C29 4,30 18,21 22 L28 38 L19 39 L13 24 L11 24 L11 38 L3 38 Z M11 11 L11 17 L17 17 C21 17,21 11,17 11 Z" fill="#f7c83b" fill-rule="evenodd"/></g>
        <g transform="translate(106,74) rotate(1)"><path d="M12 11 L22 39 L2 39 Z" fill="#3a8540"/><polygon points="12,1 14,7 20,7 15,10.5 17,16 12,12.5 7,16 9,10.5 4,7 10,7" fill="#ffd94a" stroke-width="1.6"/><circle cx="12" cy="24" r="2" fill="#eb4040" stroke="none"/><circle cx="9" cy="33" r="1.8" fill="#ffd94a" stroke="none"/><circle cx="16" cy="33" r="1.8" fill="#faf7f0" stroke="none"/></g>
        <g transform="translate(131,75) rotate(-3)"><path d="M24 10 C22 4,8 3,6 12 C4 21,21 20,21 28 C21 34,11 35,8 30 L3 35 C8 42,26 42,29 30 C31 19,13 19,13 12 C13 9,19 9,21 13 Z" fill="#d93232"/><circle cx="11" cy="11" r="1.8" fill="#faf7f0" stroke="none"/><circle cx="24" cy="28" r="1.8" fill="#faf7f0" stroke="none"/></g>
        <g transform="translate(161,76) rotate(2)"><path d="M2 4 L29 4 L29 12 L20 12 L20 39 L11 39 L11 12 L2 12 Z" fill="#8f5334"/><path d="M5 8 L26 8" stroke="#f7f2e6" stroke-width="1.8" stroke-dasharray="3 3"/></g>
        <g transform="translate(192,78) rotate(-2)"><path d="M2 37 L2 6 L11 6 L18 20 L25 6 L34 6 L34 37 L26 37 L26 19 L18 32 L10 19 L10 37 Z" fill="#3a8540"/><circle cx="6" cy="18" r="1.8" fill="#ffd94a" stroke="none"/><circle cx="30" cy="18" r="1.8" fill="#eb4040" stroke="none"/><circle cx="18" cy="27" r="1.8" fill="#faf7f0" stroke="none"/></g>
        <g transform="translate(228,76) rotate(3)"><path d="M14 4 L22 4 L31 38 L22 38 L20 30 L13 30 L11 38 L2 38 Z M14.5 23 L18.5 23 L16.5 13 Z" fill="#c9282d" fill-rule="evenodd"/></g>
        <g transform="translate(254,79) rotate(-2)"><path d="M20 9 C18 4,6 3,4 11 C2 19,17 19,17 26 C17 31,9 32,6 28 L2 32 C6 39,22 38,24 27 C26 17,10 17,10 11 C10 8,15 8,17 11 Z" fill="#233026"/><circle cx="9" cy="10" r="2.2" fill="#ffd94a" stroke="none"/><circle cx="17" cy="20" r="2.2" fill="#ffd94a" stroke="none"/><circle cx="12" cy="32" r="2.2" fill="#ffd94a" stroke="none"/></g>
      </g>
    </svg>`;
    const merryW = 202;
    const merryH = (merryW * 128) / 280;
    await drawSvgMarkup(ctx, merrySvg, (W - merryW) / 2, H - 14 - merryH, merryW, merryH);
  } else if (template.id === "vintage-stamp") {
    // 1. Aged kraft cardboard base
    const baseGrad = ctx.createLinearGradient(0, 0, W * 0.25, H);
    baseGrad.addColorStop(0, "#977f5f");
    baseGrad.addColorStop(0.48, "#8e7656");
    baseGrad.addColorStop(1, "#866e4e");
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, W, H);

    const mottles: [number, number, number, string][] = [
      [W * 0.18, H * 0.22, W * 0.65, "rgba(168,145,112,0.44)"],
      [W * 0.84, H * 0.34, W * 0.6, "rgba(114,92,64,0.36)"],
      [W * 0.3, H * 0.76, W * 0.68, "rgba(105,84,57,0.4)"],
      [W * 0.78, H * 0.82, W * 0.58, "rgba(160,136,102,0.34)"],
    ];
    for (const [mx, my, mr, col] of mottles) {
      const g = ctx.createRadialGradient(mx, my, 10, mx, my, mr);
      g.addColorStop(0, col);
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    }

    // 2. Top-left & bottom-right burgundy starbursts
    const tlStarSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="150" height="155" viewBox="0 0 150 155" fill="none">
      <path d="M12 -10 L36 32 L68 -8 L56 42 L106 18 L64 58 L142 92 L58 78 L72 138 L36 86 L4 144 L16 74 L-15 62 L20 46 Z" fill="#6a181e"/>
      <g stroke="#927a5a" stroke-width="1.05" stroke-linecap="round" opacity="0.65">
        <path d="M16 4 L29 28 M21 2 L32 23"/><path d="M58 6 L49 36 M63 10 L54 34"/>
        <path d="M94 25 L62 49 M86 33 L64 52"/><path d="M124 84 L62 67 M108 79 L68 71 M92 78 L58 72"/>
        <path d="M62 118 L43 82 M56 106 L48 86"/><path d="M12 122 L25 80 M18 112 L28 84"/>
      </g>
    </svg>`;
    await drawSvgMarkup(ctx, tlStarSvg, -12, -14, 122, (122 * 155) / 150);

    const brStarSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="140" height="150" viewBox="0 0 140 150" fill="none">
      <path d="M108 4 L96 66 L54 44 L86 84 L8 134 L94 110 L76 156 L112 118 L148 152 L126 102 L152 72 L118 76 Z" fill="#6a181e"/>
      <g stroke="#927a5a" stroke-width="1.05" stroke-linecap="round" opacity="0.62">
        <path d="M106 24 L100 62 M111 36 L104 66"/><path d="M68 54 L89 78 M74 62 L87 80"/>
        <path d="M32 122 L90 98 M46 116 L92 104"/><path d="M88 140 L108 112 M96 136 L112 116"/>
      </g>
    </svg>`;
    const brH = (112 * 150) / 140;
    await drawSvgMarkup(ctx, brStarSvg, W - 112 + 13, H - brH + 16, 112, brH);

    // 3. 3 Stacked Perforated Burgundy Postage Stamps
    const stampSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="140" height="176" viewBox="0 0 140 176">
      <defs>
        <mask id="m">
          <rect x="0" y="0" width="140" height="176" rx="2" fill="#fff"/>
          <g fill="#000">
            <circle cx="17" cy="0" r="5.2"/><circle cx="38.2" cy="0" r="5.2"/><circle cx="59.4" cy="0" r="5.2"/><circle cx="80.6" cy="0" r="5.2"/><circle cx="101.8" cy="0" r="5.2"/><circle cx="123" cy="0" r="5.2"/>
            <circle cx="17" cy="176" r="5.2"/><circle cx="38.2" cy="176" r="5.2"/><circle cx="59.4" cy="176" r="5.2"/><circle cx="80.6" cy="176" r="5.2"/><circle cx="101.8" cy="176" r="5.2"/><circle cx="123" cy="176" r="5.2"/>
            <circle cx="0" cy="14.5" r="5.2"/><circle cx="0" cy="35.5" r="5.2"/><circle cx="0" cy="56.5" r="5.2"/><circle cx="0" cy="77.5" r="5.2"/><circle cx="0" cy="98.5" r="5.2"/><circle cx="0" cy="119.5" r="5.2"/><circle cx="0" cy="140.5" r="5.2"/><circle cx="0" cy="161.5" r="5.2"/>
            <circle cx="140" cy="14.5" r="5.2"/><circle cx="140" cy="35.5" r="5.2"/><circle cx="140" cy="56.5" r="5.2"/><circle cx="140" cy="77.5" r="5.2"/><circle cx="140" cy="98.5" r="5.2"/><circle cx="140" cy="119.5" r="5.2"/><circle cx="140" cy="140.5" r="5.2"/><circle cx="140" cy="161.5" r="5.2"/>
          </g>
        </mask>
      </defs>
      <rect width="140" height="176" fill="#6d1920" mask="url(#m)"/>
    </svg>`;

    const colW = 129;
    const stampH = 161;
    const colX = (W - colW) / 2;
    const stampYs = [68, 239, 410];

    for (let i = 0; i < 3; i++) {
      const sy = stampYs[i];
      await drawSvgMarkup(ctx, stampSvg, colX, sy, colW, stampH);
      // Rounded photo inset
      const px = colX + 15;
      const py = sy + 14;
      const pw = colW - 30;
      const ph = stampH - 28;
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(px, py, pw, ph, 6);
      ctx.clip();
      drawCover(ctx, images[i], px, py, pw, ph, { fallbackBg: "#ffffff" });
      ctx.restore();
    }

    // 4. Pink Satin Ribbon Bow
    const bowSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="105" viewBox="0 0 120 105" fill="none">
      <defs>
        <linearGradient id="l" x1="10%" y1="15%" x2="90%" y2="85%"><stop offset="0%" stop-color="#f47c9c"/><stop offset="45%" stop-color="#d83e66"/><stop offset="85%" stop-color="#b32047"/><stop offset="100%" stop-color="#871432"/></linearGradient>
        <linearGradient id="r" x1="90%" y1="15%" x2="10%" y2="85%"><stop offset="0%" stop-color="#f688a6"/><stop offset="42%" stop-color="#d83e66"/><stop offset="85%" stop-color="#ae1e44"/><stop offset="100%" stop-color="#82122f"/></linearGradient>
        <linearGradient id="t" x1="20%" y1="0%" x2="80%" y2="100%"><stop offset="0%" stop-color="#9e193c"/><stop offset="35%" stop-color="#d83e66"/><stop offset="72%" stop-color="#ef6c8f"/><stop offset="100%" stop-color="#c22952"/></linearGradient>
        <linearGradient id="k" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#f47c9c"/><stop offset="50%" stop-color="#d2345e"/><stop offset="100%" stop-color="#961738"/></linearGradient>
      </defs>
      <path d="M56 44 C46 58,34 74,24 94 L45 99 C50 82,56 64,60 48 Z" fill="url(#t)"/>
      <path d="M64 44 C75 58,86 73,96 92 L76 98 C70 81,64 64,60 48 Z" fill="url(#t)"/>
      <path d="M58 40 C42 18,12 16,10 36 C8 54,34 58,56 45 Z" fill="url(#l)"/>
      <path d="M55 42 C38 30,18 32,16 40 C15 47,36 49,54 44 Z" fill="#8f1535" opacity="0.58"/>
      <path d="M62 40 C78 18,108 16,110 36 C112 54,86 58,64 45 Z" fill="url(#r)"/>
      <path d="M65 42 C82 30,102 32,104 40 C105 47,84 49,66 44 Z" fill="#8f1535" opacity="0.58"/>
      <rect x="52" y="33" width="16" height="17" rx="5.5" fill="url(#k)"/>
    </svg>`;
    const bowW = 60;
    const bowH = (bowW * 105) / 120;
    ctx.save();
    ctx.translate(91 + bowW / 2, 47 + bowH / 2);
    ctx.rotate((-26 * Math.PI) / 180);
    await drawSvgMarkup(ctx, bowSvg, -bowW / 2, -bowH / 2, bowW, bowH);
    ctx.restore();

    // 5. Vertical "Happy birthday" typography (matches CSS flex column centered at 52, 321, rotated -90deg)
    ctx.save();
    ctx.translate(52, 321);
    ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = "#f8f4ee";
    ctx.shadowColor = "rgba(58, 42, 24, 0.28)";
    ctx.shadowBlur = 3;
    ctx.shadowOffsetY = 1;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `600 20px ${jakartaFont}`;
    setCanvasLetterSpacing(ctx, 0.4);
    ctx.fillText(state.texts.happy ?? "Happy", 0, -27);
    ctx.font = `400 68px ${scriptFont}`;
    setCanvasLetterSpacing(ctx, 0.68);
    ctx.fillText(state.texts.birthday ?? "birthday", 0, 8);
    ctx.restore();

    // 6. Vintage floral 4-hole button
    const btnSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="84" height="84" viewBox="0 0 84 84" fill="none">
      <defs>
        <pattern id="fl" width="22" height="22" patternUnits="userSpaceOnUse">
          <rect width="22" height="22" fill="#f3e7d9"/>
          <g fill="#d96b7c" opacity="0.88"><circle cx="5" cy="6" r="2.2"/><circle cx="16" cy="15" r="2.3"/></g>
          <g fill="#ec9cab" opacity="0.85"><circle cx="16" cy="5" r="1.6"/><circle cx="5" cy="17" r="1.7"/></g>
          <g fill="#8ea17c" opacity="0.72"><ellipse cx="8.8" cy="8.2" rx="1.8" ry="0.8" transform="rotate(35 8.8 8.2)"/><ellipse cx="13" cy="14.5" rx="1.8" ry="0.8" transform="rotate(-25 13 14.5)"/></g>
        </pattern>
      </defs>
      <circle cx="42" cy="42" r="39" fill="url(#fl)" stroke="#b89f87" stroke-width="1.5"/>
      <circle cx="42" cy="42" r="28" fill="url(#fl)" stroke="#c7b29c" stroke-width="1.6"/>
      <g fill="#5b4331" stroke="#d8c5b2" stroke-width="0.9">
        <circle cx="34.5" cy="34.5" r="3.6"/><circle cx="49.5" cy="34.5" r="3.6"/>
        <circle cx="34.5" cy="49.5" r="3.6"/><circle cx="49.5" cy="49.5" r="3.6"/>
      </g>
    </svg>`;
    await drawSvgMarkup(ctx, btnSvg, 3, H - 162 - 45, 45, 45);

    // 7. Torn cream masking tape
    const tapeSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="130" height="42" viewBox="0 0 130 42" fill="none">
      <path d="M5 4 L123 3 L126 9 L124 14 L128 20 L125 27 L127 33 L123 39 L4 40 L7 34 L3 28 L6 21 L2 14 L6 9 Z" fill="#dfd1b1" fill-opacity="0.9"/>
      <path d="M62 3.5 L60.5 39.5" stroke="#a6936c" stroke-width="1.3" opacity="0.52"/>
    </svg>`;
    const tapeW = 69;
    const tapeH = (tapeW * 42) / 130;
    ctx.save();
    ctx.translate(W - 91 - tapeW / 2, H - 63 - tapeH / 2);
    ctx.rotate((-26 * Math.PI) / 180);
    await drawSvgMarkup(ctx, tapeSvg, -tapeW / 2, -tapeH / 2, tapeW, tapeH);
    ctx.restore();

    // 8. Crimson looped bow garland
    const garlandSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="280" height="56" viewBox="0 0 280 56" fill="none">
      <path d="M 4 46 C 16 48,28 38,36 22 C 42 10,50 10,48 17 C 46 23,36 25,29 18 C 22 11,28 8,36 18 C 44 28,52 44,68 44 C 80 44,88 34,94 21 C 99 10,106 10,104 17 C 102 23,92 24,86 17 C 80 11,86 8,93 18 C 100 28,108 43,124 43 C 136 43,144 33,150 20 C 155 10,162 10,160 17 C 158 23,148 24,142 17 C 136 11,142 8,149 18 C 156 28,164 43,180 43 C 192 43,200 33,206 20 C 211 10,218 10,216 17 C 214 23,204 24,198 17 C 192 11,198 8,205 18 C 212 28,220 44,236 44 C 248 44,256 34,261 22 C 265 12,272 13,270 19 C 268 25,259 25,253 18 C 248 12,253 9,260 19 C 266 28,270 40,277 41" stroke="#8f1b1e" stroke-width="2.7" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>`;
    const gW = 223;
    const gH = (gW * 56) / 280;
    await drawSvgMarkup(ctx, garlandSvg, (W - gW) / 2, H - 20 - gH, gW, gH);
  } else if (template.id === "memories-strip") {
    // 1. Background07.jpg cover + subtle darkroom vignette
    const bgImg = await loadImage("/Background07.jpg");
    if (bgImg) {
      drawCover(ctx, bgImg, 0, 0, W, H, { fallbackBg: "#281f20" });
    } else {
      ctx.fillStyle = "#281f20";
      ctx.fillRect(0, 0, W, H);
    }
    const vig = ctx.createRadialGradient(W * 0.5, H * 0.48, 80, W * 0.5, H * 0.48, H * 0.6);
    vig.addColorStop(0, "rgba(14,10,11,0)");
    vig.addColorStop(1, "rgba(14,10,11,0.48)");
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, H);

    // 2. Central Cream Film Photobooth Strip
    const stripW = 124;
    const stripX = (W - stripW) / 2;
    const stripY = 91;
    const stripH = H - 182;

    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.45)";
    ctx.shadowBlur = 28;
    ctx.shadowOffsetY = 10;
    const stripGrad = ctx.createLinearGradient(0, stripY, 0, stripY + stripH);
    stripGrad.addColorStop(0, "#f5f0e3");
    stripGrad.addColorStop(0.5, "#f1ecdd");
    stripGrad.addColorStop(1, "#ede7d7");
    ctx.fillStyle = stripGrad;
    ctx.fillRect(stripX, stripY, stripW, stripH);
    ctx.restore();

    // 3. 4 Stacked B&W Photo Frames
    const innerX = stripX + 14;
    const innerW = stripW - 28;
    const innerY = stripY + 6;
    const innerH = stripH - 12;
    const gap = 5;
    const slotH = (innerH - gap * 3) / 4;

    for (let i = 0; i < 4; i++) {
      drawCover(ctx, images[i], innerX, innerY + i * (slotH + gap), innerW, slotH, {
        fallbackBg: "#1f1d1d",
      });
    }

    // 4. Left & Right Vertical Film Edge Codes
    const leftPairs: [string, string][] = [
      ["→ 13", "→ 13 A"],
      ["→ 14", "→ 14 A"],
      ["→ 15", "→ 15 A"],
      ["→ 16", "→ 16 A"],
    ];
    ctx.save();
    ctx.fillStyle = "rgba(58, 52, 48, 0.88)";
    ctx.font = `500 5.5px ${monoFont}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    leftPairs.forEach(([a, b], i) => {
      const topY = innerY + i * (slotH + gap);
      ctx.save();
      ctx.translate(stripX + 7, topY + 22);
      ctx.rotate(Math.PI / 2);
      ctx.fillText(a, 0, 0);
      ctx.restore();

      ctx.save();
      ctx.translate(stripX + 7, topY + slotH - 22);
      ctx.rotate(Math.PI / 2);
      ctx.fillText(b, 0, 0);
      ctx.restore();
    });

    ctx.font = `500 5px ${monoFont}`;
    for (let i = 0; i < 6; i++) {
      const cy = innerY + ((i + 0.5) / 6) * innerH;
      ctx.save();
      ctx.translate(stripX + stripW - 7, cy);
      ctx.rotate(-Math.PI / 2);
      ctx.fillText("FILM NEGATIVE", 0, 0);
      ctx.restore();
    }
    ctx.restore();

    // 5. Opposite-Corner Clover Cutouts
    const cloverSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 36 36">
      <path d="M18 4 C22 1,29 3,29 9 C34 11,35 18,31 22 C33 28,27 33,22 30 C18 35,11 34,9 29 C3 28,1 21,5 17 C2 11,7 5,13 7 C14 4,16 4,18 4 Z" fill="#281f20" stroke="#f3eee0" stroke-width="1.5" stroke-linejoin="round"/>
    </svg>`;
    ctx.save();
    ctx.translate(stripX + 1, stripY + 1);
    ctx.rotate((-12 * Math.PI) / 180);
    await drawSvgMarkup(ctx, cloverSvg, -12, -12, 24, 24);
    ctx.restore();

    ctx.save();
    ctx.translate(stripX + stripW - 1, stripY + stripH - 1);
    ctx.rotate((-12 * Math.PI) / 180);
    await drawSvgMarkup(ctx, cloverSvg, -12, -12, 24, 24);
    ctx.restore();

    // 6. Top-Left Retro Pink Stacked Headline (matches CSS: top: 35px; left: 22px; width: 92px; line-height: 0.96)
    ctx.save();
    ctx.fillStyle = "#f3d6ea";
    ctx.font = `900 18px ${frauncesFont}`;
    setCanvasLetterSpacing(ctx, -0.36);
    ctx.shadowColor = "rgba(22, 13, 16, 0.9)";
    ctx.shadowOffsetX = 2;
    ctx.shadowOffsetY = 3;
    drawMultilineText(
      ctx,
      state.texts.headline ?? "You look\nlike the\nrest of\nmy life",
      68,
      35,
      17.28,
      "center",
      92,
      "top"
    );
    ctx.restore();

    // 7. Alternating Frame Numbers (01..04) (matches CSS: Plus Jakarta Sans 12px 500)
    ctx.save();
    ctx.fillStyle = "#f3eee0";
    ctx.font = `500 12px ${jakartaFont}`;
    setCanvasLetterSpacing(ctx, 0.48);
    drawMultilineText(ctx, state.texts.num1 ?? "01", 250, 193, 12, "left", undefined, "top");
    drawMultilineText(ctx, state.texts.num2 ?? "02", W - 250, 306, 12, "right", undefined, "top");
    drawMultilineText(ctx, state.texts.num3 ?? "03", 250, 420, 12, "left", undefined, "top");
    drawMultilineText(ctx, state.texts.num4 ?? "04", W - 250, 532, 12, "right", undefined, "top");
    ctx.restore();

    // 8. Bottom Footer Title (matches CSS: bottom: 33px; Plus Jakarta Sans 14px 700)
    ctx.save();
    ctx.fillStyle = "#dec4dc";
    ctx.font = `700 14px ${jakartaFont}`;
    setCanvasLetterSpacing(ctx, 0.14);
    ctx.shadowColor = "rgba(10, 6, 7, 0.45)";
    ctx.shadowBlur = 8;
    ctx.shadowOffsetY = 2;
    drawMultilineText(
      ctx,
      state.texts.footer ?? "Memories Photobooth Strips",
      W / 2,
      H - 33,
      18,
      "center",
      undefined,
      "bottom"
    );
    ctx.restore();
  } else if (template.id === "woven-polaroids") {
    // 1. Coarse Dark-Chocolate Woven Burlap
    ctx.fillStyle = "#3c2012";
    ctx.fillRect(0, 0, W, H);
    const burlapSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
      <defs>
        <pattern id="b" width="14" height="14" patternUnits="userSpaceOnUse">
          <rect width="14" height="14" fill="#3c2012"/>
          <rect x="0" y="1" width="14" height="5" rx="1.2" fill="#4f2d1b"/>
          <rect x="0" y="1.4" width="14" height="1.4" fill="#5d3621" opacity="0.65"/>
          <rect x="0" y="5" width="14" height="1.1" fill="#2c150a" opacity="0.85"/>
          <rect x="0" y="8" width="14" height="4.8" rx="1.2" fill="#472716"/>
          <rect x="0" y="8.5" width="14" height="1.3" fill="#56321e" opacity="0.58"/>
          <rect x="0" y="12" width="14" height="1.1" fill="#2c150a" opacity="0.82"/>
          <rect x="1" y="0" width="5" height="7.2" rx="1.2" fill="#58331f"/>
          <rect x="1.5" y="0.4" width="1.4" height="6.2" fill="#683d26" opacity="0.6"/>
          <rect x="5" y="0" width="1.1" height="7" fill="#251108" opacity="0.85"/>
          <rect x="8" y="6.8" width="4.8" height="7.2" rx="1.2" fill="#522f1c"/>
          <rect x="8.5" y="7.2" width="1.3" height="6.2" fill="#633a24" opacity="0.58"/>
          <rect x="12" y="7" width="1.1" height="7" fill="#251108" opacity="0.82"/>
          <rect x="6" y="6" width="1.8" height="1.8" fill="#180a04" opacity="0.9"/>
          <rect x="12.6" y="12.6" width="1.4" height="1.4" fill="#180a04" opacity="0.85"/>
          <rect x="6" y="12.8" width="1.4" height="1.2" fill="#180a04" opacity="0.7"/>
          <rect x="12.8" y="6" width="1.2" height="1.4" fill="#180a04" opacity="0.7"/>
        </pattern>
      </defs>
      <rect width="${W}" height="${H}" fill="url(#b)"/>
    </svg>`;
    await drawSvgMarkup(ctx, burlapSvg, 0, 0, W, H);

    // 2. Staggered Organic Cream Polka Dots
    const dotsSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 420 746.67" preserveAspectRatio="xMidYMid slice">
      <defs>
        <path id="d" d="M 0,-12.2 C 3.4,-12.4 6.2,-10.9 8.8,-8.7 C 11.1,-6.3 12.4,-3.2 12.1,0.3 C 12.3,3.7 10.7,6.7 8.4,9.0 C 6.1,11.2 3.1,12.4 -0.4,12.1 C -3.8,12.3 -6.8,10.8 -9.1,8.5 C -11.3,6.1 -12.4,3.0 -12.1,-0.4 C -12.3,-3.8 -10.8,-6.8 -8.5,-9.1 C -6.1,-11.3 -3.2,-12.1 0,-12.2 Z" fill="#ece4d6"/>
        <pattern id="p" width="105" height="124" patternUnits="userSpaceOnUse">
          <use href="#d" x="26.25" y="31"/>
          <use href="#d" x="78.75" y="93"/>
        </pattern>
      </defs>
      <rect width="420" height="746.67" fill="url(#p)"/>
    </svg>`;
    await drawSvgMarkup(ctx, dotsSvg, 0, 0, W, H);

    // 3. Multiply Over-Weave Grid So Burlap Threads Run Through Every Dot
    const overweaveSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
      <defs>
        <pattern id="o" width="14" height="14" patternUnits="userSpaceOnUse">
          <rect width="14" height="14" fill="#ffffff"/>
          <line x1="0" y1="6.5" x2="14" y2="6.5" stroke="#5b3d2e" stroke-width="1.4" opacity="0.72"/>
          <line x1="6.5" y1="0" x2="6.5" y2="14" stroke="#5b3d2e" stroke-width="1.35" opacity="0.68"/>
          <line x1="0" y1="13.4" x2="14" y2="13.4" stroke="#6c4b3a" stroke-width="1.15" opacity="0.6"/>
          <line x1="13.4" y1="0" x2="13.4" y2="14" stroke="#6c4b3a" stroke-width="1.15" opacity="0.6"/>
          <rect x="5.7" y="5.7" width="1.8" height="1.8" fill="#3a2013" opacity="0.62"/>
          <rect x="12.5" y="12.5" width="1.5" height="1.5" fill="#3a2013" opacity="0.55"/>
        </pattern>
      </defs>
      <rect width="${W}" height="${H}" fill="url(#o)"/>
    </svg>`;
    ctx.save();
    ctx.globalCompositeOperation = "multiply";
    ctx.globalAlpha = 0.72;
    await drawSvgMarkup(ctx, overweaveSvg, 0, 0, W, H);
    ctx.restore();

    // 4. Centered 3-Polaroid Stack with Kraft Mounting Corners & Film Scratches
    const cardW = 160;
    const padSide = 7;
    const padTop = 7;
    const padBottom = 38;
    const gap = 6;
    const photoW = cardW - padSide * 2;
    const photoH = photoW / 1.44;
    const cardH = padTop + photoH + padBottom;
    const totalH = cardH * 3 + gap * 2;
    const startX = (W - cardW) / 2;
    const startY = (H - totalH) / 2;

    const scratchesSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="140" viewBox="0 0 200 140">
      <g stroke="#ffffff" stroke-linecap="round" fill="none">
        <line x1="-8" y1="16" x2="58" y2="122" stroke-width="0.7" opacity="0.7"/>
        <line x1="22" y1="-10" x2="106" y2="124" stroke-width="0.5" opacity="0.55"/>
        <line x1="62" y1="8" x2="148" y2="146" stroke-width="0.8" opacity="0.75"/>
        <line x1="104" y1="-14" x2="190" y2="124" stroke-width="0.55" opacity="0.6"/>
        <line x1="144" y1="4" x2="208" y2="106" stroke-width="0.65" opacity="0.65"/>
        <line x1="4" y1="76" x2="48" y2="146" stroke-width="0.55" opacity="0.5"/>
        <line x1="124" y1="72" x2="170" y2="146" stroke-width="0.6" opacity="0.55"/>
      </g>
      <g fill="#ffffff" opacity="0.65">
        <circle cx="34" cy="38" r="0.7"/><circle cx="88" cy="24" r="0.6"/>
        <circle cx="152" cy="58" r="0.75"/><circle cx="66" cy="104" r="0.65"/>
        <circle cx="126" cy="116" r="0.7"/><circle cx="20" cy="92" r="0.55"/>
      </g>
    </svg>`;

    const cornerSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 28 28">
      <defs>
        <linearGradient id="k" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#d4bd9f"/>
          <stop offset="55%" stop-color="#ceb596"/>
          <stop offset="100%" stop-color="#bfa280"/>
        </linearGradient>
      </defs>
      <polygon points="0,0 28,0 0,28" fill="url(#k)"/>
      <line x1="27.2" y1="0.8" x2="0.8" y2="27.2" stroke="#8f7250" stroke-width="1.1" opacity="0.72"/>
      <line x1="25.2" y1="0.6" x2="0.6" y2="25.2" stroke="#efe2cd" stroke-width="0.85" opacity="0.65"/>
    </svg>`;
    const cornerSize = 22;

    for (let i = 0; i < 3; i++) {
      const cy = startY + i * (cardH + gap);

      // Polaroid matte paper card
      ctx.save();
      ctx.shadowColor = "rgba(18, 8, 4, 0.38)";
      ctx.shadowBlur = 6;
      ctx.shadowOffsetY = 2;
      const cardGrad = ctx.createLinearGradient(startX, cy, startX + 12, cy + cardH);
      cardGrad.addColorStop(0, "#f8f7f2");
      cardGrad.addColorStop(0.6, "#f6f5f0");
      cardGrad.addColorStop(1, "#f1efe8");
      ctx.fillStyle = cardGrad;
      ctx.fillRect(startX, cy, cardW, cardH);
      ctx.restore();

      // Photo slot
      const px = startX + padSide;
      const py = cy + padTop;
      drawCover(ctx, images[i], px, py, photoW, photoH, { fallbackBg: "#d8d2c8" });

      // Subtle diagonal film scratches over photo window only
      ctx.save();
      ctx.globalAlpha = 0.24;
      await drawSvgMarkup(ctx, scratchesSvg, px, py, photoW, photoH);
      ctx.restore();

      // 4 Flush Kraft Photo-Mounting Corners
      const drawCorner = async (ox: number, oy: number, sx: number, sy: number) => {
        ctx.save();
        ctx.translate(ox, oy);
        ctx.scale(sx, sy);
        ctx.shadowColor = "rgba(35, 18, 8, 0.28)";
        ctx.shadowBlur = 2;
        ctx.shadowOffsetY = 1;
        await drawSvgMarkup(ctx, cornerSvg, 0, 0, cornerSize, cornerSize);
        ctx.restore();
      };
      await drawCorner(startX - 1, cy - 1, 1, 1);
      await drawCorner(startX + cardW + 1, cy - 1, -1, 1);
      await drawCorner(startX - 1, cy + cardH + 1, 1, -1);
      await drawCorner(startX + cardW + 1, cy + cardH + 1, -1, -1);
    }
  } else if (template.id === "travel-notebook") {
    const assets = getTravelNotebookCanvases();
    const auroreFamily = resolveLoadedFontFamily("--font-pb-aurore", '"La Belle Aurore", cursive', scopeEl);
    await ensureFontsLoaded([`400 20px ${auroreFamily}`]);

    // Layer 1: Cold-Press Cotton Paper & Dappled Sunlight
    ctx.fillStyle = "#e6e6dd";
    ctx.fillRect(0, 0, W, H);
    ctx.drawImage(assets.bg, 0, 0, W, H);

    // Layer 2: Torn Lined Notebook Scrap + Ink Doodles (left 55%, top 22.5%, w 41%, h 32.5%, rot 7.2deg)
    const scrapX = W * 0.55;
    const scrapY = H * 0.225;
    const scrapW = W * 0.41;
    const scrapH = H * 0.325;
    const scribbleSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 80" fill="none"><path d="M16 14 L56 6 L14 28 L68 17 L18 43 L76 31 L24 57 L72 47 L36 66" stroke="#141412" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    const heartsSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 112 88" fill="none"><path d="M35 74 C24 58, 11 45, 11 33 C11 23, 20 19, 27 25 C31 28, 34 32, 36 36 C38 30, 43 22, 50 22 C58 22, 62 30, 58 41 C53 53, 42 63, 35 74 Z" stroke="#141412" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M77 38 C71 30, 66 24, 67 17 C68 11, 75 10, 79 15 C82 12, 89 12, 93 17 C97 22, 92 30, 77 38 Z" stroke="#141412" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/><path d="M78 73 C72 64, 66 57, 67 51 C68 45, 74 45, 78 50 C81 46, 88 46, 91 51 C94 56, 87 64, 78 73 Z" stroke="#141412" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

    ctx.save();
    ctx.translate(scrapX + scrapW / 2, scrapY + scrapH / 2);
    ctx.rotate((7.2 * Math.PI) / 180);
    ctx.save();
    ctx.shadowColor = "rgba(30, 28, 22, 0.16)";
    ctx.shadowBlur = 9;
    ctx.shadowOffsetX = 2;
    ctx.shadowOffsetY = 6;
    ctx.drawImage(assets.scrap, -scrapW / 2, -scrapH / 2, scrapW, scrapH);
    ctx.restore();
    const scribW = scrapW * 0.39;
    await drawSvgMarkup(ctx, scribbleSvg, -scrapW / 2 + scrapW * 0.24, -scrapH / 2 + scrapH * 0.1, scribW, scribW * (80 / 96));
    const hrtW = scrapW * 0.44;
    await drawSvgMarkup(ctx, heartsSvg, -scrapW / 2 + scrapW * 0.26, -scrapH / 2 + scrapH * 0.56, hrtW, hrtW * (88 / 112));
    ctx.restore();

    // Layer 3: Polaroid #1 (left 8.5%, top 16.5%, w 53.5%, padding 2.2% 2.2% 16.5% 2.2%, rot -4.1deg)
    const p1W = W * 0.535;
    const p1PadSide = W * 0.022;
    const p1PadTop = W * 0.022;
    const p1PadBot = W * 0.165;
    const p1PhotoW = p1W - p1PadSide * 2;
    const p1PhotoH = p1PhotoW * 1.07;
    const p1H = p1PadTop + p1PhotoH + p1PadBot;
    const p1X = W * 0.085;
    const p1Y = H * 0.165;

    ctx.save();
    ctx.translate(p1X + p1W / 2, p1Y + p1H / 2);
    ctx.rotate((-4.1 * Math.PI) / 180);
    ctx.save();
    ctx.shadowColor = "rgba(30, 28, 22, 0.16)";
    ctx.shadowBlur = 24;
    ctx.shadowOffsetY = 10;
    const g1 = ctx.createLinearGradient(-p1W / 2, -p1H / 2, p1W / 2, p1H / 2);
    g1.addColorStop(0, "#faf9f5");
    g1.addColorStop(0.62, "#f7f6f2");
    g1.addColorStop(1, "#eeede7");
    ctx.fillStyle = g1;
    ctx.fillRect(-p1W / 2, -p1H / 2, p1W, p1H);
    ctx.restore();
    drawCover(ctx, images[0], -p1W / 2 + p1PadSide, -p1H / 2 + p1PadTop, p1PhotoW, p1PhotoH, { fallbackBg: "#cfd2d4" });
    ctx.restore();

    // Layer 4: Semi-Translucent Masking Tape (left 27%, top 14.8%, w 17.5%, h 3.3%, rot -0.8deg)
    const tapeX = W * 0.27;
    const tapeY = H * 0.148;
    const tapeW = W * 0.175;
    const tapeH = H * 0.033;
    ctx.save();
    ctx.translate(tapeX + tapeW / 2, tapeY + tapeH / 2);
    ctx.rotate((-0.8 * Math.PI) / 180);
    ctx.shadowColor = "rgba(42, 36, 26, 0.16)";
    ctx.shadowBlur = 2;
    ctx.shadowOffsetY = 1;
    ctx.drawImage(assets.tape, -tapeW / 2, -tapeH / 2, tapeW, tapeH);
    ctx.restore();

    // Layer 5: Curved Dashed Flight Path & Airplane
    const planeSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 140" fill="none"><path d="M0 124 C54 124, 102 98, 134 48" stroke="#141412" stroke-width="2.6" stroke-dasharray="9 8" stroke-linecap="round"/><g transform="translate(146, 28) rotate(22)"><path d="M0 -19 C2 -19, 3.5 -14, 3.5 -6 L19 3 L19 7 L3.5 2 L3.5 11 L9 15 L9 18 L0 15.5 L-9 18 L-9 15 L-3.5 11 L-3.5 2 L-19 7 L-19 3 L-3.5 -6 C-3.5 -14, -2 -19, 0 -19 Z" fill="#141412"/></g></svg>`;
    await drawSvgMarkup(ctx, planeSvg, 0, H * 0.09, W * 0.32, H * 0.16, "meet");

    // Layer 6: Hanging Nazar Charm
    const nazarSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 196" fill="none"><defs><radialGradient id="ng" cx="38%" cy="34%" r="62%"><stop offset="0%" stop-color="#3782d9"/><stop offset="55%" stop-color="#1f66b8"/><stop offset="100%" stop-color="#134585"/></radialGradient></defs><path d="M36 0 L39 38 M44 0 L41 38" stroke="#141412" stroke-width="2.4" stroke-linecap="round"/><path d="M39 38 L40 50" stroke="#141412" stroke-width="2.6"/><circle cx="40" cy="38" r="4.6" fill="#1f66b8" stroke="#141412" stroke-width="1.5"/><circle cx="40" cy="78" r="29" fill="url(#ng)"/><path d="M21 65 A23 23 0 0 1 42 54" stroke="rgba(255,255,255,0.38)" stroke-width="3" stroke-linecap="round"/><path d="M40 60 C51 66, 57 76, 55 85 C53 93, 46 97, 40 97 C34 97, 27 93, 25 85 C23 76, 29 66, 40 60 Z" fill="#f5f4ef"/><circle cx="40" cy="81" r="9.5" fill="#9bc9ea"/><circle cx="40" cy="81" r="5.6" fill="#10151c"/><circle cx="38" cy="79" r="1.5" fill="#ffffff" opacity="0.9"/><path d="M40 107 L40 132" stroke="#141412" stroke-width="2.4"/><path d="M40 114 C31 108, 27 118, 35 121 C40 123, 40 126, 34 129" stroke="#141412" stroke-width="2.2" stroke-linecap="round"/><path d="M40 114 C49 108, 53 118, 45 121 C40 123, 40 126, 46 129" stroke="#141412" stroke-width="2.2" stroke-linecap="round"/><circle cx="40" cy="132" r="3.4" fill="#141412"/><g stroke="#141412" stroke-width="1.9" stroke-linecap="round"><line x1="38" y1="134" x2="20" y2="184"/><line x1="39" y1="134" x2="27" y2="189"/><line x1="40" y1="134" x2="34" y2="192"/><line x1="40" y1="134" x2="41" y2="193"/><line x1="41" y1="134" x2="48" y2="191"/><line x1="42" y1="134" x2="55" y2="186"/><line x1="43" y1="134" x2="62" y2="178"/></g></svg>`;
    ctx.save();
    ctx.shadowColor = "rgba(20, 24, 30, 0.22)";
    ctx.shadowBlur = 4;
    ctx.shadowOffsetX = 1;
    ctx.shadowOffsetY = 3;
    await drawSvgMarkup(ctx, nazarSvg, W * 0.405, 0, W * 0.125, H * 0.21, "meet");
    ctx.restore();

    // Layer 7: Hand-Drawn Vintage Camera Doodle
    const camSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 135" fill="none"><g stroke="#141412" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M16 40 C36 22, 74 8, 86 16 C96 22, 82 44, 66 54"/><path d="M22 45 C42 28, 72 17, 81 22 C88 26, 76 42, 64 51"/><g transform="translate(52, 86) rotate(-8)"><rect x="-42" y="-26" width="84" height="52" rx="8"/><path d="M-24 -26 L-18 -34 L4 -34 L10 -26"/><rect x="18" y="-31" width="12" height="5" rx="1.5"/><rect x="18" y="-18" width="14" height="9" rx="2"/><circle cx="-4" cy="2" r="18"/><circle cx="-4" cy="2" r="12.5"/><circle cx="-4" cy="2" r="6" fill="#141412"/><path d="M-9 -2 A6 6 0 0 1 -1 -4" stroke="#ffffff" stroke-width="2"/></g></g></svg>`;
    const camW = W * 0.205;
    const camH = camW * (135 / 120);
    const camX = -W * 0.035;
    const camY = H * 0.385;
    ctx.save();
    ctx.translate(camX + camW / 2, camY + camH / 2);
    ctx.rotate((-27 * Math.PI) / 180);
    await drawSvgMarkup(ctx, camSvg, -camW / 2, -camH / 2, camW, camH);
    ctx.restore();

    // Layer 8: Polaroid #2 (left 27%, top 51.2%, w 69%, padding 3.4% 3.4% 9.5% 3.4%, rot 6.1deg)
    const p2W = W * 0.69;
    const p2PadSide = W * 0.034;
    const p2PadTop = W * 0.034;
    const p2PadBot = W * 0.095;
    const p2PhotoW = p2W - p2PadSide * 2;
    const p2PhotoH = p2PhotoW / 1.04;
    const p2H = p2PadTop + p2PhotoH + p2PadBot;
    const p2X = W * 0.27;
    const p2Y = H * 0.512;

    ctx.save();
    ctx.translate(p2X + p2W / 2, p2Y + p2H / 2);
    ctx.rotate((6.1 * Math.PI) / 180);
    ctx.save();
    ctx.shadowColor = "rgba(28, 26, 20, 0.20)";
    ctx.shadowBlur = 30;
    ctx.shadowOffsetY = 14;
    const g2 = ctx.createLinearGradient(-p2W / 2, -p2H / 2, p2W / 2, p2H / 2);
    g2.addColorStop(0, "#faf9f5");
    g2.addColorStop(0.62, "#f7f6f2");
    g2.addColorStop(1, "#eeede7");
    ctx.fillStyle = g2;
    ctx.fillRect(-p2W / 2, -p2H / 2, p2W, p2H);
    ctx.restore();
    drawCover(ctx, images[1], -p2W / 2 + p2PadSide, -p2H / 2 + p2PadTop, p2PhotoW, p2PhotoH, { fallbackBg: "#cfd2d4" });
    ctx.restore();

    // Layer 9: 3D Turkish Coffee Cup, Ornate Saucer & Powdered Lokum (right -6%, top 4.5%, w 35%)
    const coffeeSize = W * 0.35;
    ctx.drawImage(assets.coffee, W - coffeeSize + W * 0.06, H * 0.045, coffeeSize, coffeeSize);

    // Layer 10: 3D Braided Sesame Simit (left -14.5%, top 61.5%, w 37%)
    const simitSize = W * 0.37;
    ctx.drawImage(assets.simit, -W * 0.145, H * 0.615, simitSize, simitSize);

    // Layer 11: Handwritten Caption (left 8.5%, top 86.2%, rot -1.5deg, max-width 172px)
    const captionText = state.texts.caption ?? "my travel\nnotebook";
    ctx.save();
    ctx.font = `400 20px ${auroreFamily}`;
    setCanvasLetterSpacing(ctx, 0.2);
    ctx.fillStyle = "#181816";
    const capX = W * 0.085;
    const capY = H * 0.862;
    ctx.translate(capX, capY);
    ctx.rotate((-1.5 * Math.PI) / 180);
    drawMultilineText(ctx, captionText, 0, 0, 20.8, "left", 162, "top");
    ctx.restore();

    // Layer 12: Hand-Drawn Rolling Suitcase Doodle (right -2.5%, bottom -0.5%, w 22.5%, h 28.5%)
    const suitcaseSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 112 200" fill="none"><g stroke="#141412" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M36 52 L36 14 C36 10, 40 8, 44 8 L76 8 C80 8, 84 10, 84 14 L84 52"/><path d="M44 52 L44 16 L76 16 L76 52"/><rect x="40" y="6" width="40" height="8" rx="3" fill="#e6e6dd"/><path d="M22 54 L96 54 C102 54, 106 58, 106 64 L106 168 C106 174, 102 178, 96 178 L22 178 C16 178, 12 174, 12 168 L12 64 C12 58, 16 54, 22 54 Z"/><path d="M28 54 L28 178"/><path d="M46 66 C44 100, 44 134, 46 166" stroke-width="1.9"/><path d="M64 66 C62 100, 62 134, 64 166" stroke-width="1.9"/><path d="M82 66 C80 100, 80 134, 82 166" stroke-width="1.9"/><circle cx="24" cy="186" r="6.8" fill="#141412"/><circle cx="24" cy="186" r="2.2" fill="#e6e6dd" stroke="none"/><circle cx="72" cy="188" r="6.8" fill="#141412"/><circle cx="72" cy="188" r="2.2" fill="#e6e6dd" stroke="none"/></g></svg>`;
    const suitW = W * 0.225;
    const suitH = H * 0.285;
    await drawSvgMarkup(ctx, suitcaseSvg, W - suitW + W * 0.025, H - suitH + H * 0.005, suitW, suitH, "meet");
  } else if (template.id === "burgundy-scrapbook") {
    // 1. Burgundy woven cardstock base
    ctx.fillStyle = "#6e1f2d";
    ctx.fillRect(0, 0, W, H);

    // Fine woven grid lines
    ctx.save();
    ctx.fillStyle = "rgba(0, 0, 0, 0.13)";
    for (let y = 0; y < H; y += 1.22) {
      ctx.fillRect(0, y, W, 0.5);
    }
    for (let x = 0; x < W; x += 1.22) {
      ctx.fillRect(x, 0, 0.5, H);
    }
    ctx.restore();

    // Warm spotlight & edge vignette
    const spot = ctx.createRadialGradient(W * 0.5, H * 0.42, 0, W * 0.5, H * 0.42, W * 0.85);
    spot.addColorStop(0, "rgba(160, 55, 70, 0.32)");
    spot.addColorStop(1, "rgba(160, 55, 70, 0)");
    ctx.fillStyle = spot;
    ctx.fillRect(0, 0, W, H);

    const vig = ctx.createRadialGradient(W * 0.5, H * 0.5, W * 0.45, W * 0.5, H * 0.5, H * 0.72);
    vig.addColorStop(0, "rgba(30, 0, 6, 0)");
    vig.addColorStop(1, "rgba(30, 0, 6, 0.4)");
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, H);

    // Subtle paper grain overlay (pure procedural tile for 100% Safari/Chrome reliability)
    const grainTile = document.createElement("canvas");
    grainTile.width = 128;
    grainTile.height = 128;
    const gCtx = grainTile.getContext("2d");
    if (gCtx) {
      const imgData = gCtx.createImageData(128, 128);
      let seed = 0x5f3759df;
      for (let i = 0; i < imgData.data.length; i += 4) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        const v = (seed >>> 24) & 0xff;
        imgData.data[i] = 0;
        imgData.data[i + 1] = 0;
        imgData.data[i + 2] = 0;
        imgData.data[i + 3] = Math.round((v / 255) * 64);
      }
      gCtx.putImageData(imgData, 0, 0);
      const pattern = ctx.createPattern(grainTile, "repeat");
      if (pattern) {
        ctx.save();
        ctx.globalCompositeOperation = "multiply";
        ctx.globalAlpha = 0.55;
        ctx.fillStyle = pattern;
        ctx.fillRect(0, 0, W, H);
        ctx.restore();
      }
    }

    // 2. Dashed stitched border
    const stX = 61.02;
    const stY = 62.1;
    const stW = 218.52;
    const stH = 516.6;
    const stR = 16.2;
    ctx.save();
    ctx.translate(stX + stW / 2, stY + stH / 2);
    ctx.rotate((-3.8 * Math.PI) / 180);
    ctx.shadowColor = "rgba(0, 0, 0, 0.45)";
    ctx.shadowBlur = 0.7;
    ctx.shadowOffsetY = 0.45;
    ctx.strokeStyle = "#a8405a";
    ctx.lineWidth = 1.8;
    ctx.setLineDash([5.4, 3.6]);
    ctx.beginPath();
    ctx.roundRect(-stW / 2, -stH / 2, stW, stH, stR);
    ctx.stroke();
    ctx.restore();

    // Load 4 decorative cutout assets in parallel
    const [paperTop, paperBottom, flowerTape, daisy] = await Promise.all([
      loadImage("/photo-booth/vol10/paper-top.webp"),
      loadImage("/photo-booth/vol10/paper-bottom.webp"),
      loadImage("/photo-booth/vol10/flower-tape.webp"),
      loadImage("/photo-booth/vol10/daisy.webp"),
    ]);

    const drawCutout = (
      img: HTMLImageElement | null,
      x: number,
      y: number,
      w: number,
      shadow: { color: string; blur: number; ox: number; oy: number }
    ) => {
      if (!img || !img.naturalWidth) return;
      const h = (w * img.naturalHeight) / img.naturalWidth;
      ctx.save();
      ctx.shadowColor = shadow.color;
      ctx.shadowBlur = shadow.blur;
      ctx.shadowOffsetX = shadow.ox;
      ctx.shadowOffsetY = shadow.oy;
      ctx.drawImage(img, x, y, w, h);
      ctx.restore();
    };

    // 3. Torn handwritten letter papers
    drawCutout(paperTop, 0, 0, 178.88, { color: "rgba(0,0,0,0.35)", blur: 2.88, ox: 0, oy: 1.44 });
    drawCutout(paperBottom, 188.82, 367.7, 171.18, { color: "rgba(0,0,0,0.35)", blur: 2.88, ox: 0, oy: 1.44 });

    // 4. Tilted 3-photo cream strip
    const sX = 91.62;
    const sY = 81.9;
    const sW = 176.76;
    const sH = 476.28;
    const padTop = 10.08;
    const padSide = 9.58;
    const photoW = sW - padSide * 2;
    const photoH = 127.8;
    const photoGap = 10.69;

    ctx.save();
    ctx.translate(sX + sW / 2, sY + sH / 2);
    ctx.rotate((-3.8 * Math.PI) / 180);

    // Cardstock strip with shadow
    ctx.save();
    ctx.shadowColor = "rgba(0, 0, 0, 0.4)";
    ctx.shadowBlur = 4;
    ctx.shadowOffsetX = 1.44;
    ctx.shadowOffsetY = 2.88;
    const cardGrad = ctx.createLinearGradient(-sW / 2, -sH / 2, sW / 2, -sH / 2 + 30);
    cardGrad.addColorStop(0, "#faf9f5");
    cardGrad.addColorStop(0.6, "#f3f1ea");
    cardGrad.addColorStop(1, "#f8f6f1");
    ctx.fillStyle = cardGrad;
    ctx.beginPath();
    ctx.roundRect(-sW / 2, -sH / 2, sW, sH, 0.72);
    ctx.fill();
    ctx.restore();

    // 3 stacked photos
    for (let i = 0; i < 3; i++) {
      const px = -sW / 2 + padSide;
      const py = -sH / 2 + padTop + i * (photoH + photoGap);
      ctx.save();
      ctx.shadowColor = "rgba(0, 0, 0, 0.55)";
      ctx.shadowBlur = 0.72;
      ctx.fillStyle = "#2b1d1f";
      ctx.fillRect(px, py, photoW, photoH);
      ctx.restore();
      drawCover(ctx, images[i], px, py, photoW, photoH, { fallbackBg: "#2b1d1f" });
    }
    ctx.restore();

    // 5. Pressed flower + orange washi tape & Paper daisy
    drawCutout(flowerTape, 13.68, 431.06, 144.11, { color: "rgba(0,0,0,0.45)", blur: 2.16, ox: 1.08, oy: 1.8 });
    drawCutout(daisy, 233.53, 90.68, 103.36, { color: "rgba(0,0,0,0.5)", blur: 3.24, ox: 1.44, oy: 2.52 });
  } else if (template.id === "holiday-memories") {
    const assets = getHolidayMemoriesCanvases();

    // 1. Painterly olive-sage striped cotton paper background
    ctx.drawImage(assets.bg, 0, 0, W, H);

    // 2. Perforated postage-stamp paper with contact shadow
    const stX = W * 0.1075;
    const stY = H * 0.034;
    const stW = W * 0.785;
    const stH = H * 0.895;
    ctx.save();
    ctx.shadowColor = "rgba(24, 28, 18, 0.30)";
    ctx.shadowBlur = 12;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 5;
    ctx.drawImage(assets.stamp, stX, stY, stW, stH);
    ctx.restore();

    // 3. 4 stacked photo frames (exact 1:1 match with CSS .hmSlots grid: padding 16px 22px 54px 22px, gap 20px)
    const padX = 22;
    const padTop = 16;
    const padBottom = 54;
    const gap = 20;
    const fw = stW - padX * 2;
    const fh = (stH - padTop - padBottom - gap * 3) / 4;
    for (let i = 0; i < 4; i++) {
      const fx = stX + padX;
      const fy = stY + padTop + i * (fh + gap);
      drawCover(ctx, images[i], fx, fy, fw, fh, { fallbackBg: "#d8d3c8" });
      ctx.save();
      ctx.strokeStyle = "rgba(40, 36, 28, 0.08)";
      ctx.lineWidth = 1;
      ctx.strokeRect(fx + 0.5, fy + 0.5, fw - 1, fh - 1);
      ctx.restore();
    }

    // 4. 4 translucent vintage botanical moths
    const moths = [
      { x: W * 0.105, y: H * 0.295, w: W * 0.195, deg: -14 },
      { x: W * 0.07, y: H * 0.345, w: W * 0.18, deg: 10 },
      { x: W * (1 - 0.085 - 0.19), y: H * 0.615, w: W * 0.19, deg: 16 },
      { x: W * (1 - 0.062 - 0.175), y: H * 0.668, w: W * 0.175, deg: -12 },
    ];
    for (const m of moths) {
      const mh = m.w * (118 / 160);
      ctx.save();
      ctx.translate(m.x + m.w / 2, m.y + mh / 2);
      ctx.rotate((m.deg * Math.PI) / 180);
      ctx.shadowColor = "rgba(24, 28, 18, 0.24)";
      ctx.shadowBlur = 4;
      ctx.shadowOffsetX = 1;
      ctx.shadowOffsetY = 3;
      await drawSvgMarkup(ctx, HOLIDAY_MOTH_SVG, -m.w / 2, -mh / 2, m.w, mh);
      ctx.restore();
    }

    // 5. Bottom embossed envelope flap
    const envH = H * 0.235;
    ctx.save();
    ctx.shadowColor = "rgba(28, 24, 18, 0.16)";
    ctx.shadowBlur = 6;
    ctx.shadowOffsetY = -2;
    ctx.drawImage(assets.envelope, 0, H - envH, W, envH);
    ctx.restore();

    // 6. 3D deep-crimson wax seal
    const sealW = W * 0.165;
    const sealH = sealW / 0.82;
    ctx.save();
    ctx.shadowColor = "rgba(38, 10, 10, 0.42)";
    ctx.shadowBlur = 8;
    ctx.shadowOffsetX = 3;
    ctx.shadowOffsetY = 6;
    ctx.drawImage(assets.seal, W * 0.5 - sealW / 2, H * 0.825 - sealH / 2, sealW, sealH);
    ctx.restore();

    // 7. Editable "Holiday Memories" lettering (exact 1:1 match with CSS bottom: 2.6%, line-height: 1.12)
    const line1 = (state.texts.line1 ?? "Holiday").trim() || "Holiday";
    const line2 = (state.texts.line2 ?? "Memories").trim() || "Memories";
    const capBottom = H * (1 - 0.026);
    const l2Height = 23 * 1.12;
    const l1Height = 27 * 1.12;
    ctx.save();
    ctx.fillStyle = "#5c1216";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.shadowColor = "rgba(255, 252, 244, 0.65)";
    ctx.shadowOffsetY = 1;
    ctx.font = `700 27px ${maliFont}`;
    ctx.fillText(line1, W / 2, capBottom - l2Height - l1Height / 2);
    ctx.font = `600 23px ${maliFont}`;
    ctx.fillText(line2, W / 2, capBottom - l2Height / 2);
    ctx.restore();
  } else if (template.id === "christmas-gingham") {
    const assets = getChristmasGinghamCanvases();

    // 1. Woven gingham & hand-cut parchment mat background
    ctx.drawImage(assets.bg, 0, 0, W, H);

    // 2. Three slim hand-cut burgundy Polaroid frames (exact S-curve matching CSS 1:1)
    const polaroids: Array<{
      frame: HTMLCanvasElement;
      left: number;
      top: number;
      width: number;
      rot: number;
    }> = [
      { frame: assets.frame1, left: 0.205, top: 0.052, width: 0.475, rot: -9.6 },
      { frame: assets.frame2, left: 0.308, top: 0.328, width: 0.475, rot: 4.4 },
      { frame: assets.frame3, left: 0.165, top: 0.604, width: 0.475, rot: -7.5 },
    ];

    polaroids.forEach((p, i) => {
      const pw = W * p.width;
      const ph = pw * 1.135;
      const px = W * p.left;
      const py = H * p.top;

      ctx.save();
      ctx.translate(px + pw / 2, py + ph / 2);
      ctx.rotate((p.rot * Math.PI) / 180);

      ctx.save();
      ctx.shadowColor = "rgba(24, 4, 6, 0.36)";
      ctx.shadowBlur = 12;
      ctx.shadowOffsetY = 6;
      ctx.drawImage(p.frame, -pw / 2, -ph / 2, pw, ph);
      ctx.restore();

      // Inner photo window (4.8% sides, 4.2% top, 11.8% bottom chin)
      const ix = -pw / 2 + pw * 0.048;
      const iy = -ph / 2 + ph * 0.042;
      const iw = pw * (1 - 0.096);
      const ih = ph * (1 - 0.042 - 0.118);

      drawCover(ctx, images[i], ix, iy, iw, ih, { fallbackBg: "#070506" });
      ctx.restore();
    });

    const drawSticker = (
      source: HTMLCanvasElement,
      left: number,
      top: number,
      width: number,
      aspect: number,
      rot: number
    ) => {
      const sw = W * width;
      const sh = sw / aspect;
      const sx = W * left;
      const sy = H * top;
      ctx.save();
      ctx.translate(sx + sw / 2, sy + sh / 2);
      if (rot) ctx.rotate((rot * Math.PI) / 180);
      ctx.shadowColor = "rgba(26, 8, 8, 0.30)";
      ctx.shadowBlur = 6;
      ctx.shadowOffsetX = 1.5;
      ctx.shadowOffsetY = 3.5;
      ctx.drawImage(source, -sw / 2, -sh / 2, sw, sh);
      ctx.restore();
    };

    // Exact CSS z-index order (16 -> 17 -> 18 -> 19 -> 20)
    drawSticker(assets.heart1, 0.09, 0.064, 0.125, 1.0, -12);
    drawSticker(assets.hollyTop, 0.59, 0.004, 0.155, 1.0, 0);
    drawSticker(assets.miniCane, 0.87, 0.67, 0.105, 0.72, -8);

    // Editable Kraft Gift Tag (z: 17)
    const tagW = W * 0.17;
    const tagH = tagW / 0.56;
    const tagX = W * 0.155;
    const tagY = H * 0.322;
    ctx.save();
    ctx.translate(tagX + tagW / 2, tagY + tagH / 2);
    ctx.rotate((23 * Math.PI) / 180);
    ctx.save();
    ctx.shadowColor = "rgba(30, 12, 8, 0.30)";
    ctx.shadowBlur = 6;
    ctx.shadowOffsetX = 1.5;
    ctx.shadowOffsetY = 3.5;
    ctx.drawImage(assets.tag, -tagW / 2, -tagH / 2, tagW, tagH);
    ctx.restore();

    const tagText = state.texts.tag ?? "'tis\nthe\ndamn\nseason";
    const fontSize = W * 0.034; // 12.24px on 360px canvas
    const lineH = fontSize * 1.16;
    ctx.fillStyle = "#2b2621";
    ctx.font = `500 ${fontSize}px ${oswaldFont}`;
    setCanvasLetterSpacing(ctx, fontSize * 0.02);
    // Vertical midpoint of inset 27%..92% = 59.5% of tagH
    drawMultilineText(ctx, tagText, 0, -tagH * 0.5 + tagH * 0.595, lineH, "center", tagW * 0.8, "middle");
    ctx.restore();

    drawSticker(assets.stockings, 0.655, 0.205, 0.345, 1.44, 0);
    drawSticker(assets.heart2, 0.582, 0.595, 0.165, 1.0, 14);
    drawSticker(assets.carousel, 0.098, 0.462, 0.26, 0.88, -7);
    drawSticker(assets.tree, 0.58, 0.652, 0.415, 0.76, 0);
  } else if (template.id === "santas-list") {
    const statics = getSantasListStaticCanvases();
    const merryCanvas = getSantasListMerryCanvas(lobsterFont);

    // 1. Fair Isle Knitted Wool Sweater Background
    ctx.drawImage(statics.bg, 0, 0, W, H);

    // 2. Tilted Vintage "SANTA'S LIST" Postcard (+3.3deg)
    const pcW = W * 0.89;
    const pcH = H * 0.756;
    const pcX = W * 0.055;
    const pcY = H * 0.122;

    ctx.save();
    ctx.translate(pcX + pcW / 2, pcY + pcH / 2);
    ctx.rotate((3.3 * Math.PI) / 180);

    // Cast shadow + antique ivory cardstock
    ctx.save();
    ctx.shadowColor = "rgba(0, 0, 0, 0.48)";
    ctx.shadowBlur = 16;
    ctx.shadowOffsetY = 6;
    ctx.fillStyle = "#efe6d4";
    ctx.fillRect(-pcW / 2, -pcH / 2, pcW, pcH);
    ctx.restore();

    const innerLeft = -pcW / 2 + pcW * 0.032;
    const innerW = pcW * (1 - 0.064);

    // Header Banner
    const headTop = -pcH / 2 + pcH * 0.026;
    const headH = pcH * 0.115;
    const headGrad = ctx.createLinearGradient(innerLeft, headTop, innerLeft, headTop + headH);
    headGrad.addColorStop(0, "#baa288");
    headGrad.addColorStop(0.56, "#b39a7f");
    headGrad.addColorStop(1, "#a88f74");
    ctx.fillStyle = headGrad;
    ctx.fillRect(innerLeft, headTop, innerW, headH);

    // SANTA'S LIST
    ctx.save();
    ctx.translate(0, headTop + headH * 0.5);
    ctx.scale(1, 1.22);
    ctx.fillStyle = "#f5efe2";
    ctx.font = `900 ${W * 0.098}px ${serifFont}`;
    setCanvasLetterSpacing(ctx, -W * 0.002);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("SANTA'S LIST", 0, 0);
    ctx.restore();

    // Overlaid brick-red cursive
    const scriptText = (state.texts.script ?? "Flicker").trim() || "Flicker";
    ctx.save();
    ctx.translate(innerLeft + innerW * 0.55, headTop + headH * 0.56);
    ctx.rotate((-6 * Math.PI) / 180);
    ctx.fillStyle = "#8f2d23";
    ctx.font = `400 ${W * 0.11}px ${vibesFont}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(scriptText, 0, 0);
    ctx.restore();

    // Thin sepia divider line
    const divY = -pcH / 2 + pcH * 0.152;
    ctx.strokeStyle = "#6e533c";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(innerLeft, divY);
    ctx.lineTo(innerLeft + innerW, divY);
    ctx.stroke();

    // Ruled Kraft-Tan 2×2 Photo Mat (exact 1:1 match with CSS padding 7px 12px, gap 7px)
    const matTop = -pcH / 2 + pcH * 0.164;
    const matH = pcH * 0.675;
    ctx.fillStyle = "#bda68c";
    ctx.fillRect(innerLeft, matTop, innerW, matH);

    ctx.strokeStyle = "rgba(92, 70, 48, 0.36)";
    ctx.lineWidth = 1;
    for (let ly = matTop + 12; ly < matTop + matH - 2; ly += 12) {
      ctx.beginPath();
      ctx.moveTo(innerLeft, ly);
      ctx.lineTo(innerLeft + innerW, ly);
      ctx.stroke();
    }

    const padX = 12;
    const padY = 7;
    const gap = 7;
    const cellW = (innerW - padX * 2 - gap) / 2;
    const cellH = (matH - padY * 2 - gap) / 2;

    for (let i = 0; i < 4; i++) {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const fx = innerLeft + padX + col * (cellW + gap);
      const fy = matTop + padY + row * (cellH + gap);
      drawCover(ctx, images[i], fx, fy, cellW, cellH, { fallbackBg: "#4c573c" });
    }

    // Bottom Postcard Form Section
    const formBot = pcH / 2 - pcH * 0.024;
    const formTop = formBot - pcH * 0.136;

    // "Naughty or ?" cursive
    const naughtyText = state.texts.naughty ?? "Naughty or\n?";
    ctx.save();
    ctx.translate(innerLeft + innerW * 0.84, formTop - pcH * 0.014);
    ctx.rotate((-4 * Math.PI) / 180);
    ctx.fillStyle = "#9b3227";
    ctx.font = `400 ${W * 0.055}px ${vibesFont}`;
    drawMultilineText(ctx, naughtyText, 0, 0, W * 0.055 * 0.86, "center", undefined, "middle");
    ctx.restore();

    // Dashed sepia line
    ctx.save();
    ctx.strokeStyle = "#5d4531";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 3.5]);
    ctx.beginPath();
    ctx.moveTo(innerLeft, formTop);
    ctx.lineTo(innerLeft + innerW, formTop);
    ctx.stroke();
    ctx.restore();

    // 4-Column Form Table
    const tblTop = formTop + 6;
    const tblH = formBot - tblTop;
    ctx.strokeStyle = "#5d4531";
    ctx.lineWidth = 1.2;
    ctx.strokeRect(innerLeft, tblTop, innerW, tblH);

    const colFracs = [0.28, 0.13, 0.29, 0.3];
    let cxAcc = innerLeft;
    const colCenters: number[] = [];
    colFracs.forEach((f, idx) => {
      colCenters.push(cxAcc + (innerW * f) / 2);
      cxAcc += innerW * f;
      if (idx < 3) {
        ctx.beginPath();
        ctx.moveTo(cxAcc, tblTop);
        ctx.lineTo(cxAcc, tblTop + tblH);
        ctx.stroke();
      }
    });

    ctx.fillStyle = "#3d2a1c";
    ctx.font = `700 ${W * 0.024}px ${cormorantFont}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillText((state.texts.col1 ?? "NAME").trim() || "NAME", colCenters[0], tblTop + 4);
    ctx.fillText((state.texts.col2 ?? "D.O.B").trim() || "D.O.B", colCenters[1], tblTop + 4);
    ctx.fillText((state.texts.col3 ?? "ADDRESS").trim() || "ADDRESS", colCenters[2], tblTop + 4);

    ctx.fillStyle = "#a0392a";
    ctx.font = `700 ${W * 0.036}px ${cormorantFont}`;
    ctx.fillText((state.texts.brand ?? "Foto.Flicker").trim() || "Foto.Flicker", colCenters[2], tblTop + 17);

    // Multiply antique paper grain over entire postcard
    ctx.save();
    ctx.globalCompositeOperation = "multiply";
    ctx.globalAlpha = 0.42;
    ctx.drawImage(statics.paper, -pcW / 2, -pcH / 2, pcW, pcH);
    ctx.restore();

    ctx.restore(); // End postcard transform

    // 3. Distressed Brown Postal Cancellation Stamp (+3.3deg, multiply)
    const stW = W * 0.245;
    const stH = stW * (170 / 260);
    const stX = W - stW - W * 0.015;
    const stY = H * 0.192;
    ctx.save();
    ctx.translate(stX + stW / 2, stY + stH / 2);
    ctx.rotate((3.3 * Math.PI) / 180);
    ctx.globalCompositeOperation = "multiply";
    ctx.drawImage(statics.stamp, -stW / 2, -stH / 2, stW, stH);
    ctx.restore();

    // 4. Vintage 1950s Ink & Watercolor Santa Claus
    const santaW = W * 0.535;
    ctx.save();
    ctx.shadowColor = "rgba(8, 16, 12, 0.42)";
    ctx.shadowBlur = 10;
    ctx.shadowOffsetX = 3;
    ctx.shadowOffsetY = 6;
    ctx.drawImage(statics.santa, -W * 0.035, H * 0.002, santaW, santaW);
    ctx.restore();

    // 5. Retro 3D Extruded "Merry Christmas" Script Graphic (-2deg)
    const merryW = W * 0.545;
    const merryH = merryW * (440 / 700);
    const merryX = W - merryW + W * 0.025;
    const merryY = H - merryH - H * 0.052;
    ctx.save();
    ctx.translate(merryX + merryW / 2, merryY + merryH / 2);
    ctx.rotate((-2 * Math.PI) / 180);
    ctx.shadowColor = "rgba(8, 16, 12, 0.46)";
    ctx.shadowBlur = 11;
    ctx.shadowOffsetX = 3;
    ctx.shadowOffsetY = 7;
    ctx.drawImage(merryCanvas, -merryW / 2, -merryH / 2, merryW, merryH);
    ctx.restore();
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
