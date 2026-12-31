"use client";

import React, { createContext, useContext, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import type { PhotoBoothState, PhotoBoothTemplate } from "@/src/lib/photo-booth";
import { getTravelNotebookCanvases } from "@/src/lib/travel-notebook-assets";
import { getHolidayMemoriesCanvases } from "@/src/lib/holiday-memories-assets";
import { getChristmasGinghamCanvases } from "@/src/lib/christmas-gingham-assets";
import {
  getSantasListMerryCanvas,
  getSantasListStaticCanvases,
} from "@/src/lib/santas-list-assets";
import s from "./photobooth.module.css";

const useIsoLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

/* ── Responsive scaler: fits a fixed-size template into any screen without scrolling ── */
export function ScaledFrame({
  width,
  height,
  maxScale = 1,
  maxHeight,
  fitHeight = false,
  lazyMount = false,
  children,
}: {
  width: number;
  height: number;
  maxScale?: number;
  maxHeight?: number;
  fitHeight?: boolean;
  /** When true (gallery cards), defers mounting heavy procedural canvases until near the viewport and shows a proportional loading shimmer */
  lazyMount?: boolean;
  children: React.ReactNode;
}) {
  const initialScale = maxHeight
    ? Math.max(0.16, Math.min(maxScale, maxHeight / height))
    : maxScale;
  const outerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(initialScale);
  const [ready, setReady] = useState(false);
  const [mounted, setMounted] = useState(!lazyMount);

  useEffect(() => {
    if (!lazyMount || mounted) return;
    const el = outerRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setMounted(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setMounted(true);
            observer.disconnect();
            break;
          }
        }
      },
      { rootMargin: "280px 120px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [lazyMount, mounted]);

  useIsoLayoutEffect(() => {
    const el = outerRef.current;
    if (!el) return;
    const measure = () => {
      // Do not shrink/jump the photo strip while a mobile virtual keyboard is open for typing
      if (typeof document !== "undefined") {
        const active = document.activeElement;
        if (
          document.documentElement.dataset.kbOpen === "true" ||
          (active instanceof HTMLElement && active.isContentEditable)
        ) {
          return;
        }
      }
      const w = el.clientWidth;
      if (!w) return;
      let next = Math.min(maxScale, w / width);
      if (maxHeight) next = Math.min(next, maxHeight / height);
      if (fitHeight && el.clientHeight > 0) {
        next = Math.min(next, el.clientHeight / height);
      }
      next = Math.max(0.16, next);
      setScale((prev) => (Math.abs(prev - next) > 0.002 ? next : prev));
      setReady(true);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [width, height, maxScale, maxHeight, fitHeight]);

  const showContent = ready && mounted;

  return (
    <div
      ref={outerRef}
      style={{
        width: "100%",
        height: fitHeight ? "100%" : undefined,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
      }}
    >
      <div
        style={{
          width: width * scale,
          height: height * scale,
          position: "relative",
          flexShrink: 0,
        }}
      >
        {!showContent && <div className={s.scaledSkeleton} aria-hidden="true" />}
        {mounted && (
          <div
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              width,
              height,
              transform: `scale(${scale})`,
              transformOrigin: "top left",
              opacity: showContent ? 1 : 0,
              transition: "opacity 240ms ease-out",
            }}
          >
            {children}
          </div>
        )}
      </div>
    </div>
  );
}

/* ── Inline-editable text that never fights the caret or triggers React removeChild errors ── */
function EditableText({
  value,
  editable,
  className,
  label,
  onChange,
}: {
  value: string;
  editable: boolean;
  className: string;
  label: string;
  onChange?: (v: string) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useIsoLayoutEffect(() => {
    if (!editable) return;
    const el = ref.current;
    if (el && document.activeElement !== el && el.innerText !== value) {
      el.innerText = value;
    }
  }, [value, editable]);

  if (!editable) {
    return <div className={`${s.text} ${className}`}>{value}</div>;
  }

  return (
    <div
      ref={ref}
      className={`${s.text} ${s.textEditable} ${className}`}
      contentEditable
      suppressContentEditableWarning
      spellCheck={false}
      role="textbox"
      aria-label={label}
      aria-multiline
      onInput={(e) => onChange?.(e.currentTarget.innerText.replace(/\r\n/g, "\n").slice(0, 220))}
      onBlur={(e) => onChange?.(e.currentTarget.innerText.replace(/\r\n/g, "\n").slice(0, 220))}
    />
  );
}

interface TemplateProps {
  template: PhotoBoothTemplate;
  state: PhotoBoothState;
  editable?: boolean;
  uploadingSlots?: Record<number, boolean>;
  onPhotoClick?: (index: number) => void;
  onTextChange?: (key: string, value: string) => void;
}

const UploadingSlotsContext = createContext<Record<number, boolean> | undefined>(undefined);

function PhotoSlot({
  src,
  index,
  editable,
  onPhotoClick,
}: {
  src: string;
  index: number;
  editable: boolean;
  onPhotoClick?: (index: number) => void;
}) {
  const uploadingSlots = useContext(UploadingSlotsContext);
  const isUploading = Boolean(uploadingSlots?.[index]);
  const [loaded, setLoaded] = useState(
    () => !src || src.startsWith("data:") || src.startsWith("blob:")
  );
  const [failed, setFailed] = useState(false);

  const imgRef = useRef<HTMLImageElement>(null);

  // Sync loaded state whenever the slot receives a new photo URL
  useEffect(() => {
    const el = imgRef.current;
    if (!el) return;
    delete el.dataset.retried;
    setFailed(false);
    if (!src || src.startsWith("data:") || src.startsWith("blob:")) {
      setLoaded(true);
      return;
    }
    if (el.complete && el.naturalWidth > 0) {
      setLoaded(true);
    } else {
      setLoaded(false);
    }
  }, [src]);

  const showShimmer = Boolean(src && !loaded && !failed && !isUploading);

  const img = src ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={imgRef}
      src={src}
      alt={`Photo ${index + 1}`}
      loading={editable ? "eager" : "lazy"}
      decoding={editable ? "sync" : "async"}
      draggable={false}
      style={{ opacity: loaded && !failed ? 1 : 0 }}
      onError={(e) => {
        const el = e.currentTarget;
        if (!el.dataset.retried && src.startsWith("http")) {
          el.dataset.retried = "1";
          const sep = src.includes("?") ? "&" : "?";
          el.src = `${src}${sep}r=${Date.now()}`;
          return;
        }
        setFailed(true);
        setLoaded(true);
      }}
      onLoad={(e) => {
        const el = e.currentTarget;
        delete el.dataset.retried;
        setFailed(false);
        setLoaded(true);
      }}
    />
  ) : null;

  const loadingOverlay = isUploading ? (
    <span className={s.slotLoading} aria-label="Uploading photo">
      <span className={s.slotSpinner} aria-hidden="true" />
      <span className={s.slotLoadingText}>Uploading…</span>
    </span>
  ) : null;

  if (!editable && !onPhotoClick) {
    return (
      <div className={s.slot}>
        {showShimmer && <span className={s.slotShimmer} aria-hidden="true" />}
        {img}
        {loadingOverlay}
      </div>
    );
  }
  return (
    <button
      type="button"
      className={`${s.slot} ${editable ? s.slotEditable : s.slotZoomable} ${
        isUploading ? s.slotUploading : ""
      }`}
      aria-label={
        isUploading
          ? `Uploading photo ${index + 1}`
          : editable
            ? `Replace photo ${index + 1}`
            : `View full photo ${index + 1}`
      }
      onClick={() => onPhotoClick?.(index)}
    >
      {showShimmer && <span className={s.slotShimmer} aria-hidden="true" />}
      {img}
      {loadingOverlay}
    </button>
  );
}

function CrochetStar({ className }: { className: string }) {
  return (
    <svg className={`${s.star} ${className}`} viewBox="0 0 100 100" aria-hidden="true">
      <g fill="none" stroke="#fff" strokeLinejoin="round">
        <path d="M50 5 L58 29 L84 29 L63 45 L71 70 L50 54 L29 70 L37 45 L16 29 L42 29 Z" strokeWidth="1.35" opacity="0.92" />
        <path
          d="M50 2 C53 10,56 18,60 26 C69 26,78 26,87 28 C80 34,72 40,66 46 C69 55,72 64,74 73 C65 67,58 61,50 57 C42 61,35 67,26 73 C28 64,31 55,34 46 C28 40,20 34,13 28 C22 26,31 26,40 26 C44 18,47 10,50 2 Z"
          strokeWidth="1"
          strokeDasharray="2.5 2"
          opacity="0.85"
        />
        <path d="M50 18 L55 34 L72 34 L58 44 L64 60 L50 50 L36 60 L42 44 L28 34 L45 34 Z" strokeWidth="1.2" opacity="0.9" />
        <path d="M50 30 L53 40 L63 40 L55 46 L58 55 L50 49 L42 55 L45 46 L37 40 L47 40 Z" strokeWidth="1.15" />
        <g strokeWidth="0.85" opacity="0.75">
          <line x1="50" y1="5" x2="50" y2="30" />
          <line x1="84" y1="29" x2="63" y2="40" />
          <line x1="71" y1="70" x2="58" y2="55" />
          <line x1="29" y1="70" x2="42" y2="55" />
          <line x1="16" y1="29" x2="37" y2="40" />
        </g>
        <g strokeWidth="1">
          <circle cx="50" cy="4" r="1.6" />
          <circle cx="85" cy="29" r="1.6" />
          <circle cx="72" cy="71" r="1.6" />
          <circle cx="28" cy="71" r="1.6" />
          <circle cx="15" cy="29" r="1.6" />
        </g>
      </g>
    </svg>
  );
}

const DENIM_DOTS: [number, number, number][] = [
  [16, 126, 14], [56, 262, 15], [88, 52, 14], [186, 4, 14], [172, 250, 14], [276, 260, 14],
  [318, 78, 14], [434, 94, 14], [512, 278, 15], [594, 22, 14], [604, 228, 14],
];

const ESPRESSO_DOTS =
  "38,14 92,22 158,18 222,12 288,28 334,16 18,58 64,68 112,54 252,64 308,74 352,56 42,112 88,104 268,116 326,124 16,152 72,164 118,148 244,168 298,158 346,176 48,204 96,216 262,212 318,226 14,248 68,264 114,252 242,268 294,276 348,262 36,306 86,318 266,314 322,328 22,356 74,368 118,352 248,364 302,378 346,358 46,408 98,418 262,416 318,426 18,456 68,468 114,454 244,466 296,478 344,462 38,508 88,522 146,518 196,526 258,514 316,524"
    .split(" ")
    .map((p) => p.split(",").map(Number) as [number, number]);

/* ═══ 01 · Denim Lace ═══ */
function DenimTemplate({ template, state, editable = false, onPhotoClick, onTextChange }: TemplateProps) {
  const pid = useId().replace(/:/g, "");
  return (
    <div className={`${s.tpl} ${s.denim}`}>
      {DENIM_DOTS.map(([top, left, size], i) => (
        <span key={i} className={s.denimDot} style={{ top, left, width: size, height: size }} />
      ))}

      <svg className={s.denimLace} viewBox="0 0 38 640" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <pattern id={`lace-${pid}`} width="38" height="32" patternUnits="userSpaceOnUse">
            <path d="M9 0 C4 4,4 12,9 16 C4 20,4 28,9 32 L38 32 L38 0 Z" fill="#fff" />
            <g fill="#214275">
              <circle cx="14" cy="8" r="2.2" />
              <circle cx="14" cy="24" r="2.2" />
              <rect x="20" y="5" width="4" height="5" rx="1.5" />
              <rect x="20" y="21" width="4" height="5" rx="1.5" />
              <circle cx="29" cy="16" r="2.5" />
              <circle cx="29" cy="4" r="1.4" />
              <circle cx="29" cy="28" r="1.4" />
              <circle cx="10" cy="16" r="1.2" />
              <circle cx="22" cy="14" r="1.2" />
            </g>
          </pattern>
        </defs>
        <rect width="38" height="640" fill={`url(#lace-${pid})`} />
      </svg>

      <CrochetStar className={s.starUpperLeft} />
      <CrochetStar className={s.starMidRight} />
      <CrochetStar className={s.starLowerLeft} />

      <div className={s.denimStrip}>
        {state.photos.slice(0, template.photoCount).map((src, i) => (
          <PhotoSlot key={i} src={src} index={i} editable={editable} onPhotoClick={onPhotoClick} />
        ))}
      </div>

      <EditableText
        className={s.denimCaption}
        label="Caption"
        value={state.texts.caption ?? ""}
        editable={editable}
        onChange={(v) => onTextChange?.("caption", v)}
      />
    </div>
  );
}

/* ═══ 02 · Burgundy Leather ═══ */
function BurgundyTemplate({ template, state, editable = false, onPhotoClick, onTextChange }: TemplateProps) {
  const pid = useId().replace(/:/g, "");
  return (
    <div className={`${s.tpl} ${s.burgundy}`}>
      <div className={`${s.layer} ${s.leatherGrain}`} />
      <div className={`${s.layer} ${s.leatherSheen}`} />

      <svg className={s.burgundyLace} viewBox="0 0 46 500" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <pattern id={`floral-${pid}`} width="46" height="84" patternUnits="userSpaceOnUse">
            <path
              d="M14 0 L46 32 M14 28 L46 60 M14 56 L46 88 M46 0 L14 32 M46 28 L14 60 M46 56 L14 88"
              stroke="#fff"
              strokeWidth="0.45"
              opacity="0.42"
            />
            <path
              d="M12 0 C4 6,4 15,12 21 C4 27,4 36,12 42 C4 48,4 57,12 63 C4 69,4 78,12 84"
              fill="none"
              stroke="#fff"
              strokeWidth="1.35"
              opacity="0.92"
            />
            <g fill="none" stroke="#fff" strokeWidth="1">
              <circle cx="11" cy="10.5" r="3" />
              <circle cx="11" cy="31.5" r="3" />
              <circle cx="11" cy="52.5" r="3" />
              <circle cx="11" cy="73.5" r="3" />
            </g>
            <g transform="translate(30, 22)" fill="none" stroke="#fff" strokeWidth="1.15">
              <circle cx="0" cy="0" r="3.2" fill="#fff" fillOpacity="0.25" />
              <ellipse cx="0" cy="-9" rx="3.8" ry="6.5" />
              <ellipse cx="0" cy="9" rx="3.8" ry="6.5" />
              <ellipse cx="-9" cy="0" rx="6.5" ry="3.8" />
              <ellipse cx="9" cy="0" rx="6.5" ry="3.8" />
              <ellipse cx="-6.5" cy="-6.5" rx="3.5" ry="5.5" transform="rotate(-45 -6.5 -6.5)" />
              <ellipse cx="6.5" cy="6.5" rx="3.5" ry="5.5" transform="rotate(-45 6.5 6.5)" />
              <ellipse cx="6.5" cy="-6.5" rx="3.5" ry="5.5" transform="rotate(45 6.5 -6.5)" />
              <ellipse cx="-6.5" cy="6.5" rx="3.5" ry="5.5" transform="rotate(45 -6.5 6.5)" />
            </g>
            <g transform="translate(28, 64)" fill="none" stroke="#fff" strokeWidth="1.1">
              <circle cx="0" cy="0" r="2.8" fill="#fff" fillOpacity="0.25" />
              <path d="M0 -3 C-5 -12,5 -12,0 -3 Z" />
              <path d="M0 3 C-5 12,5 12,0 3 Z" />
              <path d="M-3 0 C-12 -5,-12 5,-3 0 Z" />
              <path d="M3 0 C12 -5,12 5,3 0 Z" />
              <circle cx="-8" cy="-8" r="2" />
              <circle cx="8" cy="-8" r="2" />
              <circle cx="-8" cy="8" r="2" />
              <circle cx="8" cy="8" r="2" />
            </g>
          </pattern>
        </defs>
        <rect width="46" height="500" fill={`url(#floral-${pid})`} />
      </svg>

      <div className={s.burgundyStrip}>
        {state.photos.slice(0, template.photoCount).map((src, i) => (
          <PhotoSlot key={i} src={src} index={i} editable={editable} onPhotoClick={onPhotoClick} />
        ))}
      </div>

      <EditableText
        className={s.burgundyCaption}
        label="Caption"
        value={state.texts.caption ?? ""}
        editable={editable}
        onChange={(v) => onTextChange?.("caption", v)}
      />
    </div>
  );
}

/* ═══ 03 · Espresso Dots ═══ */
function EspressoTemplate({ template, state, editable = false, onPhotoClick }: TemplateProps) {
  return (
    <div className={`${s.tpl} ${s.espresso}`}>
      <svg className={`${s.layer} ${s.espressoDots}`} viewBox="0 0 360 540" aria-hidden="true">
        <g fill="#fff">
          {ESPRESSO_DOTS.map(([cx, cy], i) => (
            <circle key={i} cx={cx} cy={cy} r={i % 3 === 0 ? 3.8 : i % 3 === 1 ? 3.6 : 3.5} />
          ))}
        </g>
      </svg>

      <div className={s.espressoStrip}>
        {state.photos.slice(0, template.photoCount).map((src, i) => (
          <PhotoSlot key={i} src={src} index={i} editable={editable} onPhotoClick={onPhotoClick} />
        ))}
      </div>
    </div>
  );
}

/* ═══ 04 · Maroon 2×4 Birthday ═══ */
function MaroonTemplate({ template, state, editable = false, onPhotoClick, onTextChange }: TemplateProps) {
  return (
    <div className={`${s.tpl} ${s.maroon}`}>
      <EditableText
        className={s.maroonDate}
        label="Date"
        value={state.texts.date ?? ""}
        editable={editable}
        onChange={(v) => onTextChange?.("date", v)}
      />

      <div className={s.maroonStrip}>
        <div className={s.maroonGrid}>
          {state.photos.slice(0, template.photoCount).map((src, i) => (
            <PhotoSlot key={i} src={src} index={i} editable={editable} onPhotoClick={onPhotoClick} />
          ))}
        </div>
        <EditableText
          className={s.maroonCaption}
          label="Caption"
          value={state.texts.caption ?? ""}
          editable={editable}
          onChange={(v) => onTextChange?.("caption", v)}
        />
      </div>

      <svg
        className={s.maroonCake}
        viewBox="0 0 64 70"
        fill="none"
        stroke="#f4ecec"
        strokeWidth="1.35"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <line x1="25" y1="15" x2="25" y2="23" />
        <line x1="32" y1="13" x2="32" y2="23" />
        <line x1="39" y1="15" x2="39" y2="23" />
        <path d="M25 10 L25 14 M22 12 L28 12 M23 10.5 L27 13.5 M27 10.5 L23 13.5" strokeWidth="1" />
        <path d="M32 7 L32 12 M29 9.5 L35 9.5 M30 7.8 L34 11.2 M34 7.8 L30 11.2" strokeWidth="1" />
        <path d="M39 10 L39 14 M36 12 L42 12 M37 10.5 L41 13.5 M41 10.5 L37 13.5" strokeWidth="1" />
        <rect x="21" y="23" width="22" height="9" rx="1.5" />
        <path d="M21 27 Q24.5 30 28 27 Q32 30 36 27 Q39.5 30 43 27" />
        <rect x="16" y="32" width="32" height="10" rx="1.5" />
        <path d="M16 36 Q20 39.5 24 36 Q28 39.5 32 36 Q36 39.5 40 36 Q44 39.5 48 36" />
        <rect x="12" y="42" width="40" height="11" rx="1.5" />
        <path d="M12 46.5 Q17 50 22 46.5 Q27 50 32 46.5 Q37 50 42 46.5 Q47 50 52 46.5" />
        <ellipse cx="32" cy="54.5" rx="25" ry="3.5" />
        <path d="M29 58 L29 63 M35 58 L35 63" />
        <ellipse cx="32" cy="64.5" rx="10" ry="2.2" />
      </svg>
    </div>
  );
}

/* ═══ 05 · Christmas 6-Cut Selfie Booth ═══ */
const CB_HEARTS: [number, number, number][] = [
  [131, 21, 0.9], [342, 21, 0.9],
  [7, 59, 0.88], [7, 191, 0.88], [7, 376, 0.88], [7, 508, 0.88],
  [432, 59, 0.88], [425, 158, 0.85], [428, 287, 0.88], [432, 376, 0.88], [424, 541, 0.85],
  [321, 440, 0.8], [247, 648, 0.85],
];

function ChristmasBoothTemplate({
  template,
  state,
  editable = false,
  onPhotoClick,
  onTextChange,
}: TemplateProps) {
  const pid = useId().replace(/:/g, "");
  return (
    <div className={`${s.tpl} ${s.christmas}`}>
      {/* Scattered Tiny Knitted White Hearts */}
      <svg className={s.cbHearts} viewBox="0 0 440 660" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <path
            id={`cbh-${pid}`}
            d="M0 4.2 C-1.8 2.2 -3.6 0.2 -3.6 -1.5 C-3.6 -2.9 -2.5 -3.7 -1.4 -3.7 C-0.5 -3.7 0 -3.0 0 -2.2 C0 -3.0 0.5 -3.7 1.4 -3.7 C2.5 -3.7 3.6 -2.9 3.6 -1.5 C3.6 0.2 1.8 2.2 0 4.2 Z"
            fill="#f4f6f0"
          />
        </defs>
        {CB_HEARTS.map(([x, y, sc], i) => (
          <use key={i} href={`#cbh-${pid}`} transform={`translate(${x}, ${y}) scale(${sc})`} />
        ))}
      </svg>

      {/* Top Header Bar */}
      <header className={s.cbHeader}>
        <EditableText
          className={s.cbBrand}
          label="Title"
          value={state.texts.brand ?? "Merry Christmas"}
          editable={editable}
          onChange={(v) => onTextChange?.("brand", v)}
        />
        <EditableText
          className={s.cbDate}
          label="Date"
          value={state.texts.date ?? "2025.12.23"}
          editable={editable}
          onChange={(v) => onTextChange?.("date", v)}
        />
      </header>

      {/* Center Christmas Bells Ornament */}
      <svg className={s.cbBells} viewBox="0 0 110 92" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id={`cbBack-${pid}`} x1="15%" y1="10%" x2="85%" y2="90%">
            <stop offset="0%" stopColor="#f5c946" />
            <stop offset="55%" stopColor="#e3a724" />
            <stop offset="100%" stopColor="#c47f14" />
          </linearGradient>
          <linearGradient id={`cbFront-${pid}`} x1="10%" y1="5%" x2="90%" y2="95%">
            <stop offset="0%" stopColor="#fce172" />
            <stop offset="45%" stopColor="#f2be35" />
            <stop offset="100%" stopColor="#cf8716" />
          </linearGradient>
          <linearGradient id={`cbRib-${pid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#e34046" />
            <stop offset="65%" stopColor="#c4252b" />
            <stop offset="100%" stopColor="#96181e" />
          </linearGradient>
        </defs>
        <path d="M55 24 C45 14, 38 7, 46 3 C51 7, 55 15, 55 24 Z" fill="#2e6e35" stroke="#1b3f20" strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M55 24 C65 14, 72 7, 64 3 C59 7, 55 15, 55 24 Z" fill="#37803f" stroke="#1b3f20" strokeWidth="1.8" strokeLinejoin="round" />
        <g transform="translate(36, 52) rotate(24)">
          <ellipse cx="0" cy="20" rx="19" ry="6.2" fill="#633c14" stroke="#4a2d12" strokeWidth="2" />
          <circle cx="0" cy="22" r="5.2" fill="#e8ae28" stroke="#4a2d12" strokeWidth="2" />
          <path d="M-19 18 C-14 8, -14 -12, 0 -17 C14 -12, 14 8, 19 18 C11 23, -11 23, -19 18 Z" fill={`url(#cbBack-${pid})`} stroke="#4a2d12" strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M-9 -4 C-9 3, -10 10, -13 15" stroke="#fff4bd" strokeWidth="2.4" strokeLinecap="round" opacity="0.7" />
        </g>
        <g transform="translate(68, 56) rotate(-18)">
          <ellipse cx="0" cy="22" rx="22" ry="7" fill="#633c14" stroke="#4a2d12" strokeWidth="2.2" />
          <circle cx="0" cy="24.5" r="5.8" fill="#f5c542" stroke="#4a2d12" strokeWidth="2.1" />
          <path d="M-22 20 C-16 8, -16 -14, 0 -20 C16 -14, 16 8, 22 20 C13 26, -13 26, -22 20 Z" fill={`url(#cbFront-${pid})`} stroke="#4a2d12" strokeWidth="2.3" strokeLinejoin="round" />
          <path d="M-10 -6 C-10 2, -11 10, -15 16" stroke="#fff8d6" strokeWidth="3" strokeLinecap="round" opacity="0.85" />
          <path d="M9 -4 C11 2, 13 9, 15 14" stroke="#b57110" strokeWidth="1.6" strokeLinecap="round" opacity="0.45" />
        </g>
        <g stroke="#5c1317" strokeWidth="2" strokeLinejoin="round">
          <path d="M48 31 L36 45 L44 46 L52 33 Z" fill="#a81e24" />
          <path d="M62 31 L74 45 L66 46 L58 33 Z" fill="#a81e24" />
          <path d="M54 27 C42 18, 25 18, 26 29 C27 38, 42 36, 54 30 Z" fill={`url(#cbRib-${pid})`} />
          <path d="M56 27 C68 18, 85 18, 84 29 C83 38, 68 36, 56 30 Z" fill={`url(#cbRib-${pid})`} />
          <rect x="49.5" y="23.5" width="11" height="10" rx="4" fill="#d9343a" />
        </g>
      </svg>

      {/* 2x3 Photo Grid (6 Interactive Slots) */}
      <div className={s.cbGrid}>
        {state.photos.slice(0, template.photoCount).map((src, i) => (
          <div key={i} className={s.cbSlotWrap}>
            <PhotoSlot src={src} index={i} editable={editable} onPhotoClick={onPhotoClick} />
            {i === 4 && (
              <svg className={s.cbTeddy} viewBox="0 0 80 76" fill="none" aria-hidden="true">
                <g transform="translate(10, 48) rotate(-18)">
                  <path d="M0 8 C0 4, 2 2, 4 0" stroke="#3c8a47" strokeWidth="1.6" strokeLinecap="round" />
                  <ellipse cx="1" cy="2" rx="3" ry="1.8" transform="rotate(-35 1 2)" fill="#4ca157" />
                  <ellipse cx="6" cy="4" rx="3" ry="1.8" transform="rotate(25 6 4)" fill="#4ca157" />
                </g>
                <circle cx="11" cy="28" r="2.2" fill="#f29b9b" />
                <circle cx="11" cy="28" r="0.8" fill="#ffe17d" />
                <g transform="translate(65, 22) rotate(14)">
                  <path d="M2 14 L2 6" stroke="#3c8a47" strokeWidth="1.6" strokeLinecap="round" />
                  <ellipse cx="-1" cy="11" rx="3" ry="1.4" transform="rotate(-30 -1 11)" fill="#4ca157" />
                  <ellipse cx="5" cy="11" rx="3" ry="1.4" transform="rotate(30 5 11)" fill="#4ca157" />
                  <path d="M-2 5 C-2 0, 6 0, 6 5 C6 8, -2 8, -2 5 Z" fill="#d93b3b" />
                  <path d="M-1 2 L2 4 L5 2" stroke="#b52626" strokeWidth="1" fill="none" />
                </g>
                <g transform="translate(40, 41) rotate(-5)">
                  <circle cx="-13" cy="-21" r="6.5" fill="#a65a44" />
                  <circle cx="13" cy="-21" r="6.5" fill="#a65a44" />
                  <ellipse cx="0" cy="-12" rx="15" ry="12.5" fill="#a65a44" />
                  <ellipse cx="0" cy="7" rx="13.5" ry="15" fill="#a65a44" />
                  <ellipse cx="-14" cy="2" rx="6.5" ry="4.5" transform="rotate(-24 -14 2)" fill="#a65a44" />
                  <ellipse cx="14" cy="3" rx="6.5" ry="4.5" transform="rotate(22 14 3)" fill="#a65a44" />
                  <ellipse cx="-8" cy="22" rx="6" ry="7.5" fill="#a65a44" />
                  <ellipse cx="8" cy="22" rx="6" ry="7.5" fill="#a65a44" />
                  <ellipse cx="0" cy="-9" rx="5.2" ry="4" fill="#bd735c" opacity="0.65" />
                  <circle cx="-5.5" cy="-13.5" r="1.4" fill="#2c1914" />
                  <circle cx="5.5" cy="-13.5" r="1.4" fill="#2c1914" />
                  <ellipse cx="0" cy="-10.5" rx="2" ry="1.4" fill="#2c1914" />
                  <path d="M-2 -7.5 Q0 -6 2 -7.5" stroke="#2c1914" strokeWidth="1.1" strokeLinecap="round" fill="none" />
                </g>
              </svg>
            )}
          </div>
        ))}
      </div>

      {/* Chunky Hand-Drawn "MERRY CHRISTMAS" Sticker */}
      <svg className={s.cbMerry} viewBox="0 0 280 128" fill="none" aria-hidden="true">
        <g fill="#ffd94a" stroke="#2a1f1a" strokeWidth="1.2" strokeLinejoin="round">
          <polygon points="188,16 190,21 195,21 191,24 192.5,29 188,26 183.5,29 185,24 181,21 186,21" />
          <polygon points="212,26 213.5,30 217.5,30 214.2,32.5 215.5,36.5 212,34 208.5,36.5 209.8,32.5 206.5,30 210.5,30" />
          <polygon points="44,72 45.5,75.5 49,75.5 46,77.8 47,81.5 44,79.2 41,81.5 42,77.8 39,75.5 42.5,75.5" />
          <polygon points="104,64 105.5,67 109,67 106.2,69 107.2,72.5 104,70.5 100.8,72.5 101.8,69 99,67 102.5,67" />
        </g>
        <g stroke="#2a1f1a" strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round">
          <g transform="translate(48, 22) rotate(-3)">
            <path d="M2 38 L2 6 C2 2, 10 2, 13 6 L20 20 L27 6 C30 2, 38 2, 38 6 L38 38 C38 41, 30 41, 30 38 L30 20 L23 32 C21 35, 19 35, 17 32 L10 20 L10 38 C10 41, 2 41, 2 38 Z" fill="#3a8540" />
            <path d="M-2 7 C0 -6, 16 -10, 22 0 L15 5 Z" fill="#d93232" />
            <rect x="-4" y="3" width="22" height="6" rx="3" fill="#faf7f0" />
            <circle cx="22" cy="-2" r="3.8" fill="#faf7f0" />
          </g>
          <g transform="translate(92, 17) rotate(2)">
            <path d="M4 4 L29 4 C33 4, 33 12, 29 12 L13 12 L13 18 L26 18 C30 18, 30 25, 26 25 L13 25 L13 32 L29 32 C33 32, 33 40, 29 40 L4 40 C1 40, 1 4, 4 4 Z" fill="#f7f2e6" />
            <ellipse cx="12" cy="2" rx="5" ry="2.5" transform="rotate(-25 12 2)" fill="#3b8742" strokeWidth="1.6" />
            <ellipse cx="22" cy="2" rx="5" ry="2.5" transform="rotate(25 22 2)" fill="#3b8742" strokeWidth="1.6" />
            <circle cx="17" cy="3" r="2.6" fill="#d93232" strokeWidth="1.5" />
          </g>
          <g transform="translate(130, 20) rotate(-2)">
            <path d="M3 4 L21 4 C31 4, 33 19, 23 23 L31 38 C32 41, 24 42, 22 39 L15 25 L12 25 L12 38 C12 41, 3 41, 3 38 Z M12 11 L12 18 L19 18 C23 18, 23 11, 19 11 Z" fill="#f5c63b" fillRule="evenodd" />
            <path d="M2 22 L24 22 L24 28 L2 28 Z" fill="#d93232" strokeWidth="1.8" />
            <path d="M7 22 L7 28 M14 22 L14 28 M20 22 L20 28" stroke="#faf7f0" strokeWidth="2" />
            <path d="M18 27 L25 36 L19 38 L14 28 Z" fill="#d93232" strokeWidth="1.8" />
          </g>
          <g transform="translate(166, 21) rotate(3)">
            <path d="M3 4 L21 4 C31 4, 33 19, 23 23 L31 38 C32 41, 24 42, 22 39 L15 25 L12 25 L12 38 C12 41, 3 41, 3 38 Z M12 11 L12 18 L19 18 C23 18, 23 11, 19 11 Z" fill="#3a8540" fillRule="evenodd" />
            <circle cx="8" cy="10" r="2" fill="#faf7f0" stroke="none" />
            <circle cx="24" cy="15" r="2" fill="#e63e3e" stroke="none" />
            <circle cx="8" cy="32" r="2" fill="#ffd94a" stroke="none" />
            <circle cx="24" cy="34" r="2" fill="#faf7f0" stroke="none" />
          </g>
          <g transform="translate(202, 24) rotate(-4)">
            <path d="M2 4 C5 1, 11 2, 13 6 L19 17 L25 6 C27 2, 33 1, 36 4 L24 25 L24 38 C24 41, 14 41, 14 38 L14 25 Z" fill="#d93232" />
            <path d="M19 29 L11 25 L11 33 Z M19 29 L27 25 L27 33 Z" fill="#ffd94a" strokeWidth="1.6" />
            <circle cx="19" cy="29" r="2.4" fill="#f5b82e" strokeWidth="1.6" />
          </g>
        </g>
        <g stroke="#2a1f1a" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round">
          <g transform="translate(8, 76) rotate(-4)">
            <path d="M26 9 C21 2, 6 4, 4 20 C2 36, 17 42, 27 35 C30 33, 27 26, 23 28 C17 31, 12 28, 12 20 C12 12, 18 10, 23 14 C26 16, 29 12, 26 9 Z" fill="#2d6e34" />
            <circle cx="10" cy="12" r="2.2" fill="#ffd94a" stroke="none" />
            <circle cx="8" cy="24" r="2.2" fill="#eb4040" stroke="none" />
            <circle cx="18" cy="34" r="2.1" fill="#faf7f0" stroke="none" />
          </g>
          <g transform="translate(39, 75) rotate(2)">
            <path d="M3 4 L12 4 L12 17 L22 17 L22 4 L31 4 L31 39 L22 39 L22 25 L12 25 L12 39 L3 39 Z" fill="#d93232" />
            <circle cx="7.5" cy="12" r="1.8" fill="#faf7f0" stroke="none" />
            <circle cx="26.5" cy="12" r="1.8" fill="#faf7f0" stroke="none" />
            <circle cx="17" cy="21" r="1.8" fill="#faf7f0" stroke="none" />
            <circle cx="7.5" cy="31" r="1.8" fill="#faf7f0" stroke="none" />
            <circle cx="26.5" cy="31" r="1.8" fill="#faf7f0" stroke="none" />
          </g>
          <g transform="translate(74, 78) rotate(-2)">
            <path d="M3 4 L20 4 C29 4, 30 18, 21 22 L28 38 L19 39 L13 24 L11 24 L11 38 L3 38 Z M11 11 L11 17 L17 17 C21 17, 21 11, 17 11 Z" fill="#f7c83b" fillRule="evenodd" />
          </g>
          <g transform="translate(106, 74) rotate(1)">
            <path d="M12 11 L22 39 L2 39 Z" fill="#3a8540" />
            <polygon points="12,1 14,7 20,7 15,10.5 17,16 12,12.5 7,16 9,10.5 4,7 10,7" fill="#ffd94a" strokeWidth="1.6" />
            <circle cx="12" cy="24" r="2" fill="#eb4040" stroke="none" />
            <circle cx="9" cy="33" r="1.8" fill="#ffd94a" stroke="none" />
            <circle cx="16" cy="33" r="1.8" fill="#faf7f0" stroke="none" />
          </g>
          <g transform="translate(131, 75) rotate(-3)">
            <path d="M24 10 C22 4, 8 3, 6 12 C4 21, 21 20, 21 28 C21 34, 11 35, 8 30 L3 35 C8 42, 26 42, 29 30 C31 19, 13 19, 13 12 C13 9, 19 9, 21 13 Z" fill="#d93232" />
            <circle cx="11" cy="11" r="1.8" fill="#faf7f0" stroke="none" />
            <circle cx="24" cy="28" r="1.8" fill="#faf7f0" stroke="none" />
          </g>
          <g transform="translate(161, 76) rotate(2)">
            <path d="M2 4 L29 4 L29 12 L20 12 L20 39 L11 39 L11 12 L2 12 Z" fill="#8f5334" />
            <path d="M5 8 L26 8" stroke="#f7f2e6" strokeWidth="1.8" strokeDasharray="3 3" />
          </g>
          <g transform="translate(192, 78) rotate(-2)">
            <path d="M2 37 L2 6 L11 6 L18 20 L25 6 L34 6 L34 37 L26 37 L26 19 L18 32 L10 19 L10 37 Z" fill="#3a8540" />
            <circle cx="6" cy="18" r="1.8" fill="#ffd94a" stroke="none" />
            <circle cx="30" cy="18" r="1.8" fill="#eb4040" stroke="none" />
            <circle cx="18" cy="27" r="1.8" fill="#faf7f0" stroke="none" />
          </g>
          <g transform="translate(228, 76) rotate(3)">
            <path d="M14 4 L22 4 L31 38 L22 38 L20 30 L13 30 L11 38 L2 38 Z M14.5 23 L18.5 23 L16.5 13 Z" fill="#c9282d" fillRule="evenodd" />
          </g>
          <g transform="translate(254, 79) rotate(-2)">
            <path d="M20 9 C18 4, 6 3, 4 11 C2 19, 17 19, 17 26 C17 31, 9 32, 6 28 L2 32 C6 39, 22 38, 24 27 C26 17, 10 17, 10 11 C10 8, 15 8, 17 11 Z" fill="#233026" />
            <circle cx="9" cy="10" r="2.2" fill="#ffd94a" stroke="none" />
            <circle cx="17" cy="20" r="2.2" fill="#ffd94a" stroke="none" />
            <circle cx="12" cy="32" r="2.2" fill="#ffd94a" stroke="none" />
          </g>
        </g>
      </svg>
    </div>
  );
}

/* ═══ 06 · Vintage Kraft Stamp Birthday ═══ */
const STAMP_PERFS_X = [17, 38.2, 59.4, 80.6, 101.8, 123];
const STAMP_PERFS_Y = [14.5, 35.5, 56.5, 77.5, 98.5, 119.5, 140.5, 161.5];

function VintageStampTemplate({
  template,
  state,
  editable = false,
  onPhotoClick,
  onTextChange,
}: TemplateProps) {
  const pid = useId().replace(/:/g, "");
  return (
    <div className={`${s.tpl} ${s.vintageStamp}`}>
      {/* Top-Left Sketchy Burgundy Starburst */}
      <svg className={`${s.vsStarburst} ${s.vsStarburstTl}`} viewBox="0 0 150 155" fill="none" aria-hidden="true">
        <path
          d="M12 -10 L36 32 L68 -8 L56 42 L106 18 L64 58 L142 92 L58 78 L72 138 L36 86 L4 144 L16 74 L-15 62 L20 46 Z"
          fill="#6a181e"
        />
        <g stroke="#927a5a" strokeWidth="1.05" strokeLinecap="round" opacity="0.65">
          <path d="M16 4 L29 28 M21 2 L32 23" />
          <path d="M58 6 L49 36 M63 10 L54 34" />
          <path d="M94 25 L62 49 M86 33 L64 52" />
          <path d="M124 84 L62 67 M108 79 L68 71 M92 78 L58 72" />
          <path d="M62 118 L43 82 M56 106 L48 86" />
          <path d="M12 122 L25 80 M18 112 L28 84" />
        </g>
      </svg>

      {/* Bottom-Right Sketchy Burgundy Starburst */}
      <svg className={`${s.vsStarburst} ${s.vsStarburstBr}`} viewBox="0 0 140 150" fill="none" aria-hidden="true">
        <path
          d="M108 4 L96 66 L54 44 L86 84 L8 134 L94 110 L76 156 L112 118 L148 152 L126 102 L152 72 L118 76 Z"
          fill="#6a181e"
        />
        <g stroke="#927a5a" strokeWidth="1.05" strokeLinecap="round" opacity="0.62">
          <path d="M106 24 L100 62 M111 36 L104 66" />
          <path d="M68 54 L89 78 M74 62 L87 80" />
          <path d="M32 122 L90 98 M46 116 L92 104" />
          <path d="M88 140 L108 112 M96 136 L112 116" />
        </g>
      </svg>

      {/* 3 Stacked Burgundy Postage Stamps */}
      <div className={s.vsStampsCol}>
        {state.photos.slice(0, template.photoCount).map((src, i) => (
          <div key={i} className={s.vsStampFrame}>
            <svg className={s.vsStampSvg} viewBox="0 0 140 176" preserveAspectRatio="none" aria-hidden="true">
              <defs>
                <mask id={`vsm-${pid}-${i}`}>
                  <rect x="0" y="0" width="140" height="176" rx="2" fill="#fff" />
                  <g fill="#000">
                    {STAMP_PERFS_X.map((cx) => (
                      <React.Fragment key={`x-${cx}`}>
                        <circle cx={cx} cy="0" r="5.2" />
                        <circle cx={cx} cy="176" r="5.2" />
                      </React.Fragment>
                    ))}
                    {STAMP_PERFS_Y.map((cy) => (
                      <React.Fragment key={`y-${cy}`}>
                        <circle cx="0" cy={cy} r="5.2" />
                        <circle cx="140" cy={cy} r="5.2" />
                      </React.Fragment>
                    ))}
                  </g>
                </mask>
              </defs>
              <rect width="140" height="176" fill="#6d1920" mask={`url(#vsm-${pid}-${i})`} />
            </svg>
            <div className={s.vsPhotoWrap}>
              <PhotoSlot src={src} index={i} editable={editable} onPhotoClick={onPhotoClick} />
            </div>
          </div>
        ))}
      </div>

      {/* Pink Satin Ribbon Bow (Top-Left of Stamp #1) */}
      <svg className={s.vsSatinBow} viewBox="0 0 120 105" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id={`vsL-${pid}`} x1="10%" y1="15%" x2="90%" y2="85%">
            <stop offset="0%" stopColor="#f47c9c" />
            <stop offset="45%" stopColor="#d83e66" />
            <stop offset="85%" stopColor="#b32047" />
            <stop offset="100%" stopColor="#871432" />
          </linearGradient>
          <linearGradient id={`vsR-${pid}`} x1="90%" y1="15%" x2="10%" y2="85%">
            <stop offset="0%" stopColor="#f688a6" />
            <stop offset="42%" stopColor="#d83e66" />
            <stop offset="85%" stopColor="#ae1e44" />
            <stop offset="100%" stopColor="#82122f" />
          </linearGradient>
          <linearGradient id={`vsT-${pid}`} x1="20%" y1="0%" x2="80%" y2="100%">
            <stop offset="0%" stopColor="#9e193c" />
            <stop offset="35%" stopColor="#d83e66" />
            <stop offset="72%" stopColor="#ef6c8f" />
            <stop offset="100%" stopColor="#c22952" />
          </linearGradient>
          <linearGradient id={`vsK-${pid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#f47c9c" />
            <stop offset="50%" stopColor="#d2345e" />
            <stop offset="100%" stopColor="#961738" />
          </linearGradient>
        </defs>
        <path d="M56 44 C46 58, 34 74, 24 94 L45 99 C50 82, 56 64, 60 48 Z" fill={`url(#vsT-${pid})`} />
        <path d="M52 50 C44 65, 38 78, 32 95" stroke="#f79bb4" strokeWidth="1.6" opacity="0.45" />
        <path d="M64 44 C75 58, 86 73, 96 92 L76 98 C70 81, 64 64, 60 48 Z" fill={`url(#vsT-${pid})`} />
        <path d="M68 51 C76 66, 82 79, 87 93" stroke="#f79bb4" strokeWidth="1.6" opacity="0.4" />
        <path d="M58 40 C42 18, 12 16, 10 36 C8 54, 34 58, 56 45 Z" fill={`url(#vsL-${pid})`} />
        <path d="M55 42 C38 30, 18 32, 16 40 C15 47, 36 49, 54 44 Z" fill="#8f1535" opacity="0.58" />
        <path d="M46 28 C34 23, 21 24, 17 31" stroke="#ffd1df" strokeWidth="2.5" strokeLinecap="round" opacity="0.52" />
        <path d="M62 40 C78 18, 108 16, 110 36 C112 54, 86 58, 64 45 Z" fill={`url(#vsR-${pid})`} />
        <path d="M65 42 C82 30, 102 32, 104 40 C105 47, 84 49, 66 44 Z" fill="#8f1535" opacity="0.58" />
        <path d="M74 28 C86 23, 99 24, 103 31" stroke="#ffd1df" strokeWidth="2.5" strokeLinecap="round" opacity="0.52" />
        <rect x="52" y="33" width="16" height="17" rx="5.5" fill={`url(#vsK-${pid})`} />
        <path d="M55 37 C58 39, 62 39, 65 37" stroke="#ffd1df" strokeWidth="1.4" strokeLinecap="round" opacity="0.55" />
        <path d="M54 46 C58 48, 62 48, 66 46" stroke="#75102a" strokeWidth="1.4" strokeLinecap="round" opacity="0.65" />
      </svg>

      {/* Vertical Editable "Happy birthday" Typography */}
      <div className={s.vsVerticalText}>
        <EditableText
          className={s.vsTextHappy}
          label="Top word"
          value={state.texts.happy ?? "Happy"}
          editable={editable}
          onChange={(v) => onTextChange?.("happy", v)}
        />
        <EditableText
          className={s.vsTextBirthday}
          label="Script word"
          value={state.texts.birthday ?? "birthday"}
          editable={editable}
          onChange={(v) => onTextChange?.("birthday", v)}
        />
      </div>

      {/* Vintage Ditsy-Floral 4-Hole Button */}
      <svg className={s.vsFloralButton} viewBox="0 0 84 84" fill="none" aria-hidden="true">
        <defs>
          <pattern id={`vsFl-${pid}`} width="22" height="22" patternUnits="userSpaceOnUse">
            <rect width="22" height="22" fill="#f3e7d9" />
            <g fill="#d96b7c" opacity="0.88">
              <circle cx="5" cy="6" r="2.2" />
              <circle cx="7.4" cy="5.4" r="1.6" />
              <circle cx="5.8" cy="8.2" r="1.5" />
              <circle cx="16" cy="15" r="2.3" />
              <circle cx="18.3" cy="14.2" r="1.5" />
              <circle cx="15.2" cy="17.2" r="1.5" />
            </g>
            <g fill="#ec9cab" opacity="0.85">
              <circle cx="16" cy="5" r="1.6" />
              <circle cx="5" cy="17" r="1.7" />
              <circle cx="11" cy="11" r="1.3" />
            </g>
            <g fill="#8ea17c" opacity="0.72">
              <ellipse cx="8.8" cy="8.2" rx="1.8" ry="0.8" transform="rotate(35 8.8 8.2)" />
              <ellipse cx="13" cy="14.5" rx="1.8" ry="0.8" transform="rotate(-25 13 14.5)" />
              <ellipse cx="18.5" cy="6.2" rx="1.5" ry="0.7" transform="rotate(20 18.5 6.2)" />
            </g>
          </pattern>
          <radialGradient id={`vsRim-${pid}`} cx="32%" cy="28%" r="72%">
            <stop offset="0%" stopColor="#fff" stopOpacity="0.5" />
            <stop offset="55%" stopColor="#f3e7d9" stopOpacity="0" />
            <stop offset="100%" stopColor="#5e4635" stopOpacity="0.48" />
          </radialGradient>
          <radialGradient id={`vsDish-${pid}`} cx="62%" cy="62%" r="65%">
            <stop offset="0%" stopColor="#fff" stopOpacity="0.25" />
            <stop offset="75%" stopColor="#7a5b45" stopOpacity="0.12" />
            <stop offset="100%" stopColor="#4e3727" stopOpacity="0.45" />
          </radialGradient>
        </defs>
        <circle cx="42" cy="42" r="39" fill={`url(#vsFl-${pid})`} />
        <circle cx="42" cy="42" r="39" fill={`url(#vsRim-${pid})`} />
        <circle cx="42" cy="42" r="28" fill={`url(#vsFl-${pid})`} stroke="#c7b29c" strokeWidth="1.6" />
        <circle cx="42" cy="42" r="28" fill={`url(#vsDish-${pid})`} />
        <path d="M18 28 A28 28 0 0 1 48 14" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" opacity="0.55" />
        <g fill="#5b4331" stroke="#d8c5b2" strokeWidth="0.9">
          <circle cx="34.5" cy="34.5" r="3.6" />
          <circle cx="49.5" cy="34.5" r="3.6" />
          <circle cx="34.5" cy="49.5" r="3.6" />
          <circle cx="49.5" cy="49.5" r="3.6" />
        </g>
      </svg>

      {/* Torn Cream Masking Tape (Bottom-Right Corner of Stamp #3) */}
      <svg className={s.vsMaskingTape} viewBox="0 0 130 42" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id={`vsTape-${pid}`} x1="0%" y1="0%" x2="100%" y2="12%">
            <stop offset="0%" stopColor="#e5d9bc" stopOpacity="0.91" />
            <stop offset="52%" stopColor="#dfd1b1" stopOpacity="0.88" />
            <stop offset="100%" stopColor="#d4c49f" stopOpacity="0.92" />
          </linearGradient>
        </defs>
        <path
          d="M5 4 L123 3 L126 9 L124 14 L128 20 L125 27 L127 33 L123 39 L4 40 L7 34 L3 28 L6 21 L2 14 L6 9 Z"
          fill={`url(#vsTape-${pid})`}
        />
        <g stroke="#b8a57e" strokeWidth="0.7" opacity="0.32">
          <line x1="16" y1="5" x2="15" y2="39" />
          <line x1="34" y1="4" x2="33" y2="39" />
          <line x1="94" y1="4" x2="93" y2="39" />
          <line x1="112" y1="4" x2="111" y2="38" />
        </g>
        <path d="M62 3.5 L60.5 39.5" stroke="#a6936c" strokeWidth="1.3" opacity="0.52" />
        <path d="M63.5 3.5 L62 39.5" stroke="#f7f0de" strokeWidth="1.1" opacity="0.55" />
      </svg>

      {/* Hand-Drawn Crimson Looped Bow Garland */}
      <svg className={s.vsBowGarland} viewBox="0 0 280 56" fill="none" aria-hidden="true">
        <path
          d="M 4 46 C 16 48, 28 38, 36 22 C 42 10, 50 10, 48 17 C 46 23, 36 25, 29 18 C 22 11, 28 8, 36 18 C 44 28, 52 44, 68 44 C 80 44, 88 34, 94 21 C 99 10, 106 10, 104 17 C 102 23, 92 24, 86 17 C 80 11, 86 8, 93 18 C 100 28, 108 43, 124 43 C 136 43, 144 33, 150 20 C 155 10, 162 10, 160 17 C 158 23, 148 24, 142 17 C 136 11, 142 8, 149 18 C 156 28, 164 43, 180 43 C 192 43, 200 33, 206 20 C 211 10, 218 10, 216 17 C 214 23, 204 24, 198 17 C 192 11, 198 8, 205 18 C 212 28, 220 44, 236 44 C 248 44, 256 34, 261 22 C 265 12, 272 13, 270 19 C 268 25, 259 25, 253 18 C 248 12, 253 9, 260 19 C 266 28, 270 40, 277 41"
          stroke="#8f1b1e"
          strokeWidth="2.7"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}

/* ═══ 07 · Memories Film Photobooth Strip ═══ */
const MS_EDGE_PAIRS: [string, string][] = [
  ["→ 13", "→ 13 A"],
  ["→ 14", "→ 14 A"],
  ["→ 15", "→ 15 A"],
  ["→ 16", "→ 16 A"],
];

function CloverIcon({ className }: { className: string }) {
  return (
    <svg className={`${s.msClover} ${className}`} viewBox="0 0 36 36" aria-hidden="true">
      <path
        d="M18 4 C22 1, 29 3, 29 9 C34 11, 35 18, 31 22 C33 28, 27 33, 22 30 C18 35, 11 34, 9 29 C3 28, 1 21, 5 17 C2 11, 7 5, 13 7 C14 4, 16 4, 18 4 Z"
        fill="#281f20"
        stroke="#f3eee0"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function MemoriesStripTemplate({
  template,
  state,
  editable = false,
  onPhotoClick,
  onTextChange,
}: TemplateProps) {
  return (
    <div className={`${s.tpl} ${s.memoriesStrip}`}>
      <div className={s.msVignette} aria-hidden="true" />

      <EditableText
        className={s.msHeadline}
        label="Headline"
        value={state.texts.headline ?? "You look\nlike the\nrest of\nmy life"}
        editable={editable}
        onChange={(v) => onTextChange?.("headline", v)}
      />

      <div className={s.msFilmStrip}>
        <CloverIcon className={s.msCloverTl} />
        <CloverIcon className={s.msCloverBr} />

        <div className={s.msEdgeLeft} aria-hidden="true">
          {MS_EDGE_PAIRS.map(([a, b], i) => (
            <div key={i} className={s.msEdgePair}>
              <span className={s.msEdgeCode}>{a}</span>
              <span className={s.msEdgeCode}>{b}</span>
            </div>
          ))}
        </div>

        <div className={s.msPhotosCol}>
          {state.photos.slice(0, template.photoCount).map((src, i) => (
            <div key={i} className={s.msSlotWrap}>
              <PhotoSlot src={src} index={i} editable={editable} onPhotoClick={onPhotoClick} />
            </div>
          ))}
        </div>

        <div className={s.msEdgeRight} aria-hidden="true">
          {Array.from({ length: 6 }).map((_, i) => (
            <span key={i} className={s.msEdgeNeg}>
              FILM NEGATIVE
            </span>
          ))}
        </div>
      </div>

      <EditableText
        className={`${s.msFrameNum} ${s.msNum01}`}
        label="Number 01"
        value={state.texts.num1 ?? "01"}
        editable={editable}
        onChange={(v) => onTextChange?.("num1", v)}
      />
      <EditableText
        className={`${s.msFrameNum} ${s.msNum02}`}
        label="Number 02"
        value={state.texts.num2 ?? "02"}
        editable={editable}
        onChange={(v) => onTextChange?.("num2", v)}
      />
      <EditableText
        className={`${s.msFrameNum} ${s.msNum03}`}
        label="Number 03"
        value={state.texts.num3 ?? "03"}
        editable={editable}
        onChange={(v) => onTextChange?.("num3", v)}
      />
      <EditableText
        className={`${s.msFrameNum} ${s.msNum04}`}
        label="Number 04"
        value={state.texts.num4 ?? "04"}
        editable={editable}
        onChange={(v) => onTextChange?.("num4", v)}
      />

      <EditableText
        className={s.msFooterTitle}
        label="Footer"
        value={state.texts.footer ?? "Memories Photobooth Strips"}
        editable={editable}
        onChange={(v) => onTextChange?.("footer", v)}
      />
    </div>
  );
}

/* ═══ 08 · Woven Polka-Dot Polaroids ═══ */
function WovenPolaroidsTemplate({
  template,
  state,
  editable = false,
  onPhotoClick,
}: TemplateProps) {
  const pid = useId().replace(/:/g, "");
  return (
    <div className={`${s.tpl} ${s.wovenPolaroids}`}>
      {/* Layer 1: Coarse Dark-Chocolate Woven Burlap + Kraft Corner Symbol */}
      <svg className={s.wpBgBurlap} xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" aria-hidden="true">
        <defs>
          <pattern id={`wpBurlap-${pid}`} width="14" height="14" patternUnits="userSpaceOnUse">
            <rect width="14" height="14" fill="#3c2012" />
            <rect x="0" y="1" width="14" height="5" rx="1.2" fill="#4f2d1b" />
            <rect x="0" y="1.4" width="14" height="1.4" fill="#5d3621" opacity="0.65" />
            <rect x="0" y="5" width="14" height="1.1" fill="#2c150a" opacity="0.85" />
            <rect x="0" y="8" width="14" height="4.8" rx="1.2" fill="#472716" />
            <rect x="0" y="8.5" width="14" height="1.3" fill="#56321e" opacity="0.58" />
            <rect x="0" y="12" width="14" height="1.1" fill="#2c150a" opacity="0.82" />
            <rect x="1" y="0" width="5" height="7.2" rx="1.2" fill="#58331f" />
            <rect x="1.5" y="0.4" width="1.4" height="6.2" fill="#683d26" opacity="0.6" />
            <rect x="5" y="0" width="1.1" height="7" fill="#251108" opacity="0.85" />
            <rect x="8" y="6.8" width="4.8" height="7.2" rx="1.2" fill="#522f1c" />
            <rect x="8.5" y="7.2" width="1.3" height="6.2" fill="#633a24" opacity="0.58" />
            <rect x="12" y="7" width="1.1" height="7" fill="#251108" opacity="0.82" />
            <rect x="6" y="6" width="1.8" height="1.8" fill="#180a04" opacity="0.9" />
            <rect x="12.6" y="12.6" width="1.4" height="1.4" fill="#180a04" opacity="0.85" />
            <rect x="6" y="12.8" width="1.4" height="1.2" fill="#180a04" opacity="0.7" />
            <rect x="12.8" y="6" width="1.2" height="1.4" fill="#180a04" opacity="0.7" />
          </pattern>
          <linearGradient id={`wpKraft-${pid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#d4bd9f" />
            <stop offset="55%" stopColor="#ceb596" />
            <stop offset="100%" stopColor="#bfa280" />
          </linearGradient>
          <symbol id={`wpCorner-${pid}`} viewBox="0 0 28 28">
            <polygon points="0,0 28,0 0,28" fill={`url(#wpKraft-${pid})`} />
            <line x1="27.2" y1="0.8" x2="0.8" y2="27.2" stroke="#8f7250" strokeWidth="1.1" opacity="0.72" />
            <line x1="25.2" y1="0.6" x2="0.6" y2="25.2" stroke="#efe2cd" strokeWidth="0.85" opacity="0.65" />
          </symbol>
        </defs>
        <rect width="100%" height="100%" fill={`url(#wpBurlap-${pid})`} />
      </svg>

      {/* Layer 2: Staggered Hand-Printed Cream Polka Dots */}
      <svg
        className={s.wpBgDots}
        viewBox="0 0 420 746.67"
        preserveAspectRatio="xMidYMid slice"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <defs>
          <path
            id={`wpDot-${pid}`}
            d="M 0,-12.2 C 3.4,-12.4 6.2,-10.9 8.8,-8.7 C 11.1,-6.3 12.4,-3.2 12.1,0.3 C 12.3,3.7 10.7,6.7 8.4,9.0 C 6.1,11.2 3.1,12.4 -0.4,12.1 C -3.8,12.3 -6.8,10.8 -9.1,8.5 C -11.3,6.1 -12.4,3.0 -12.1,-0.4 C -12.3,-3.8 -10.8,-6.8 -8.5,-9.1 C -6.1,-11.3 -3.2,-12.1 0,-12.2 Z"
            fill="#ece4d6"
          />
          <pattern id={`wpPolka-${pid}`} width="105" height="124" patternUnits="userSpaceOnUse">
            <use href={`#wpDot-${pid}`} x="26.25" y="31" />
            <use href={`#wpDot-${pid}`} x="78.75" y="93" />
          </pattern>
        </defs>
        <rect width="420" height="746.67" fill={`url(#wpPolka-${pid})`} />
      </svg>

      {/* Layer 3: Multiply Over-Weave Grid So Burlap Threads Run Through Every Dot */}
      <svg className={s.wpBgOverweave} xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" aria-hidden="true">
        <defs>
          <pattern id={`wpOver-${pid}`} width="14" height="14" patternUnits="userSpaceOnUse">
            <rect width="14" height="14" fill="#ffffff" />
            <line x1="0" y1="6.5" x2="14" y2="6.5" stroke="#5b3d2e" strokeWidth="1.4" opacity="0.72" />
            <line x1="6.5" y1="0" x2="6.5" y2="14" stroke="#5b3d2e" strokeWidth="1.35" opacity="0.68" />
            <line x1="0" y1="13.4" x2="14" y2="13.4" stroke="#6c4b3a" strokeWidth="1.15" opacity="0.6" />
            <line x1="13.4" y1="0" x2="13.4" y2="14" stroke="#6c4b3a" strokeWidth="1.15" opacity="0.6" />
            <rect x="5.7" y="5.7" width="1.8" height="1.8" fill="#3a2013" opacity="0.62" />
            <rect x="12.5" y="12.5" width="1.5" height="1.5" fill="#3a2013" opacity="0.55" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#wpOver-${pid})`} />
      </svg>

      {/* Centered 3-Polaroid Vertical Stack */}
      <div className={s.wpStack}>
        {state.photos.slice(0, template.photoCount).map((src, i) => (
          <div key={i} className={s.wpPolaroid}>
            <svg className={`${s.wpCorner} ${s.wpCornerTl}`} aria-hidden="true">
              <use href={`#wpCorner-${pid}`} />
            </svg>
            <svg className={`${s.wpCorner} ${s.wpCornerTr}`} aria-hidden="true">
              <use href={`#wpCorner-${pid}`} />
            </svg>
            <svg className={`${s.wpCorner} ${s.wpCornerBl}`} aria-hidden="true">
              <use href={`#wpCorner-${pid}`} />
            </svg>
            <svg className={`${s.wpCorner} ${s.wpCornerBr}`} aria-hidden="true">
              <use href={`#wpCorner-${pid}`} />
            </svg>
            <div className={s.wpPhotoWrap}>
              <PhotoSlot src={src} index={i} editable={editable} onPhotoClick={onPhotoClick} />
              <div className={s.wpScratches} aria-hidden="true" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ═══ 09 · Turkish Travel Notebook Collage ═══ */
function TravelNotebookTemplate({
  state,
  editable = false,
  onPhotoClick,
  onTextChange,
}: TemplateProps) {
  const pid = useId().replace(/:/g, "");
  const bgRef = useRef<HTMLCanvasElement>(null);
  const scrapRef = useRef<HTMLCanvasElement>(null);
  const tapeRef = useRef<HTMLCanvasElement>(null);
  const coffeeRef = useRef<HTMLCanvasElement>(null);
  const simitRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let cancelled = false;
    const paint = () => {
      if (cancelled) return;
      const assets = getTravelNotebookCanvases();
      const pairs: [HTMLCanvasElement | null, HTMLCanvasElement][] = [
        [bgRef.current, assets.bg],
        [scrapRef.current, assets.scrap],
        [tapeRef.current, assets.tape],
        [coffeeRef.current, assets.coffee],
        [simitRef.current, assets.simit],
      ];
      for (const [target, source] of pairs) {
        if (!target) continue;
        target.width = source.width;
        target.height = source.height;
        const ctx = target.getContext("2d");
        if (ctx) {
          ctx.clearRect(0, 0, target.width, target.height);
          ctx.drawImage(source, 0, 0);
        }
      }
    };
    const raf = requestAnimationFrame(paint);
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <div className={`${s.tpl} ${s.travelNotebook}`}>
      {/* Layer 1: Cold-Press Cotton Paper & Dappled Sunlight */}
      <canvas ref={bgRef} className={s.tnBgCanvas} width={540} height={960} aria-hidden="true" />

      {/* Layer 2: Torn Lined Notebook Scrap + Ink Doodles */}
      <div className={s.tnScrap} aria-hidden="true">
        <canvas ref={scrapRef} className={s.tnScrapCanvas} width={280} height={380} />
        <svg className={s.tnDoodleScribble} viewBox="0 0 96 80" fill="none">
          <path
            d="M16 14 L56 6 L14 28 L68 17 L18 43 L76 31 L24 57 L72 47 L36 66"
            stroke="#141412"
            strokeWidth="4.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <svg className={s.tnDoodleHearts} viewBox="0 0 112 88" fill="none">
          <path
            d="M35 74 C24 58, 11 45, 11 33 C11 23, 20 19, 27 25 C31 28, 34 32, 36 36 C38 30, 43 22, 50 22 C58 22, 62 30, 58 41 C53 53, 42 63, 35 74 Z"
            stroke="#141412"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M77 38 C71 30, 66 24, 67 17 C68 11, 75 10, 79 15 C82 12, 89 12, 93 17 C97 22, 92 30, 77 38 Z"
            stroke="#141412"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M78 73 C72 64, 66 57, 67 51 C68 45, 74 45, 78 50 C81 46, 88 46, 91 51 C94 56, 87 64, 78 73 Z"
            stroke="#141412"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>

      {/* Layer 3: Polaroid #1 (Top-Left) */}
      <div className={s.tnPolaroid1}>
        <div className={s.tnPhoto1Wrap}>
          <PhotoSlot
            src={state.photos[0] || ""}
            index={0}
            editable={editable}
            onPhotoClick={onPhotoClick}
          />
        </div>
      </div>

      {/* Layer 4: Semi-Translucent Masking Tape */}
      <canvas ref={tapeRef} className={s.tnTape} width={180} height={48} aria-hidden="true" />

      {/* Layer 5: Curved Dashed Flight Path & Airplane */}
      <svg className={s.tnPlaneWrap} viewBox="0 0 180 140" fill="none" aria-hidden="true">
        <path
          d="M0 124 C54 124, 102 98, 134 48"
          stroke="#141412"
          strokeWidth="2.6"
          strokeDasharray="9 8"
          strokeLinecap="round"
        />
        <g transform="translate(146, 28) rotate(22)">
          <path
            d="M0 -19 C2 -19, 3.5 -14, 3.5 -6 L19 3 L19 7 L3.5 2 L3.5 11 L9 15 L9 18 L0 15.5 L-9 18 L-9 15 L-3.5 11 L-3.5 2 L-19 7 L-19 3 L-3.5 -6 C-3.5 -14, -2 -19, 0 -19 Z"
            fill="#141412"
          />
        </g>
      </svg>

      {/* Layer 6: Hanging Nazar (Turkish Evil Eye) Charm */}
      <svg className={s.tnNazar} viewBox="0 0 80 196" fill="none" aria-hidden="true">
        <defs>
          <radialGradient id={`tnNazarGlass-${pid}`} cx="38%" cy="34%" r="62%">
            <stop offset="0%" stopColor="#3782d9" />
            <stop offset="55%" stopColor="#1f66b8" />
            <stop offset="100%" stopColor="#134585" />
          </radialGradient>
        </defs>
        <path d="M36 0 L39 38 M44 0 L41 38" stroke="#141412" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M39 38 L40 50" stroke="#141412" strokeWidth="2.6" />
        <circle cx="40" cy="38" r="4.6" fill="#1f66b8" stroke="#141412" strokeWidth="1.5" />
        <circle cx="40" cy="78" r="29" fill={`url(#tnNazarGlass-${pid})`} />
        <path d="M21 65 A23 23 0 0 1 42 54" stroke="rgba(255,255,255,0.38)" strokeWidth="3" strokeLinecap="round" />
        <path
          d="M40 60 C51 66, 57 76, 55 85 C53 93, 46 97, 40 97 C34 97, 27 93, 25 85 C23 76, 29 66, 40 60 Z"
          fill="#f5f4ef"
        />
        <circle cx="40" cy="81" r="9.5" fill="#9bc9ea" />
        <circle cx="40" cy="81" r="5.6" fill="#10151c" />
        <circle cx="38" cy="79" r="1.5" fill="#ffffff" opacity="0.9" />
        <path d="M40 107 L40 132" stroke="#141412" strokeWidth="2.4" />
        <path
          d="M40 114 C31 108, 27 118, 35 121 C40 123, 40 126, 34 129"
          stroke="#141412"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <path
          d="M40 114 C49 108, 53 118, 45 121 C40 123, 40 126, 46 129"
          stroke="#141412"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <circle cx="40" cy="132" r="3.4" fill="#141412" />
        <g stroke="#141412" strokeWidth="1.9" strokeLinecap="round">
          <line x1="38" y1="134" x2="20" y2="184" />
          <line x1="39" y1="134" x2="27" y2="189" />
          <line x1="40" y1="134" x2="34" y2="192" />
          <line x1="40" y1="134" x2="41" y2="193" />
          <line x1="41" y1="134" x2="48" y2="191" />
          <line x1="42" y1="134" x2="55" y2="186" />
          <line x1="43" y1="134" x2="62" y2="178" />
        </g>
      </svg>

      {/* Layer 7: Hand-Drawn Vintage Camera Doodle */}
      <svg className={s.tnCamera} viewBox="0 0 120 135" fill="none" aria-hidden="true">
        <g stroke="#141412" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M16 40 C36 22, 74 8, 86 16 C96 22, 82 44, 66 54" />
          <path d="M22 45 C42 28, 72 17, 81 22 C88 26, 76 42, 64 51" />
          <g transform="translate(52, 86) rotate(-8)">
            <rect x="-42" y="-26" width="84" height="52" rx="8" />
            <path d="M-24 -26 L-18 -34 L4 -34 L10 -26" />
            <rect x="18" y="-31" width="12" height="5" rx="1.5" />
            <rect x="18" y="-18" width="14" height="9" rx="2" />
            <circle cx="-4" cy="2" r="18" />
            <circle cx="-4" cy="2" r="12.5" />
            <circle cx="-4" cy="2" r="6" fill="#141412" />
            <path d="M-9 -2 A6 6 0 0 1 -1 -4" stroke="#ffffff" strokeWidth="2" />
          </g>
        </g>
      </svg>

      {/* Layer 8: Polaroid #2 (Bottom-Right) */}
      <div className={s.tnPolaroid2}>
        <div className={s.tnPhoto2Wrap}>
          <PhotoSlot
            src={state.photos[1] || ""}
            index={1}
            editable={editable}
            onPhotoClick={onPhotoClick}
          />
        </div>
      </div>

      {/* Layer 9: 3D Turkish Coffee Cup, Ornate Saucer & Powdered Lokum */}
      <canvas ref={coffeeRef} className={s.tnCoffeeCanvas} width={480} height={480} aria-hidden="true" />

      {/* Layer 10: 3D Braided Sesame Simit */}
      <canvas ref={simitRef} className={s.tnSimitCanvas} width={480} height={480} aria-hidden="true" />

      {/* Layer 11: Editable Handwritten Caption */}
      <EditableText
        className={s.tnCaption}
        label="Caption"
        value={state.texts.caption ?? "my travel\nnotebook"}
        editable={editable}
        onChange={(v) => onTextChange?.("caption", v)}
      />

      {/* Layer 12: Hand-Drawn Rolling Suitcase Doodle */}
      <svg className={s.tnSuitcase} viewBox="0 0 112 200" fill="none" aria-hidden="true">
        <g stroke="#141412" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M36 52 L36 14 C36 10, 40 8, 44 8 L76 8 C80 8, 84 10, 84 14 L84 52" />
          <path d="M44 52 L44 16 L76 16 L76 52" />
          <rect x="40" y="6" width="40" height="8" rx="3" fill="#e6e6dd" />
          <path d="M22 54 L96 54 C102 54, 106 58, 106 64 L106 168 C106 174, 102 178, 96 178 L22 178 C16 178, 12 174, 12 168 L12 64 C12 58, 16 54, 22 54 Z" />
          <path d="M28 54 L28 178" />
          <path d="M46 66 C44 100, 44 134, 46 166" strokeWidth="1.9" />
          <path d="M64 66 C62 100, 62 134, 64 166" strokeWidth="1.9" />
          <path d="M82 66 C80 100, 80 134, 82 166" strokeWidth="1.9" />
          <circle cx="24" cy="186" r="6.8" fill="#141412" />
          <circle cx="24" cy="186" r="2.2" fill="#e6e6dd" stroke="none" />
          <circle cx="72" cy="188" r="6.8" fill="#141412" />
          <circle cx="72" cy="188" r="2.2" fill="#e6e6dd" stroke="none" />
        </g>
      </svg>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   VOL. 10 — BURGUNDY SCRAPBOOK PHOTO STRIP (360 × 640, 9:16)
   ═══════════════════════════════════════════════════════════ */
function BurgundyScrapbookTemplate({ state, editable = false, onPhotoClick }: TemplateProps) {
  return (
    <div className={`${s.tpl} ${s.bsStage}`} aria-label="Burgundy Scrapbook Photo Strip">
      {/* Dashed Stitched Border */}
      <div className={s.bsStitch} aria-hidden="true" />

      {/* Top-Left Torn Handwritten Letter Paper */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/photo-booth/vol10/paper-top.webp"
        alt=""
        draggable={false}
        className={`${s.bsCutout} ${s.bsPaperTop}`}
        aria-hidden="true"
      />

      {/* Bottom-Right Torn Handwritten Letter Paper */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/photo-booth/vol10/paper-bottom.webp"
        alt=""
        draggable={false}
        className={`${s.bsCutout} ${s.bsPaperBottom}`}
        aria-hidden="true"
      />

      {/* Tilted 3-Photo Cream Strip */}
      <div className={s.bsStripWrap}>
        <div className={s.bsStripCard}>
          {[0, 1, 2].map((i) => (
            <div key={i} className={s.bsPhotoFrame}>
              <PhotoSlot
                src={state.photos[i] || ""}
                index={i}
                editable={editable}
                onPhotoClick={onPhotoClick}
              />
            </div>
          ))}
        </div>
      </div>

      {/* Bottom-Left Pressed Flower & Orange Washi Tape */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/photo-booth/vol10/flower-tape.webp"
        alt=""
        draggable={false}
        className={`${s.bsCutout} ${s.bsFlowerTape}`}
        aria-hidden="true"
      />

      {/* Top-Right Paper Daisy */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/photo-booth/vol10/daisy.webp"
        alt=""
        draggable={false}
        className={`${s.bsCutout} ${s.bsDaisy}`}
        aria-hidden="true"
      />
    </div>
  );
}

/* ═══ 11 · Holiday Memories Vintage Photostrip ═══ */
function HolidayMemoriesTemplate({
  state,
  editable = false,
  onPhotoClick,
  onTextChange,
}: TemplateProps) {
  const pid = useId().replace(/:/g, "");
  const bgRef = useRef<HTMLCanvasElement>(null);
  const stampRef = useRef<HTMLCanvasElement>(null);
  const envelopeRef = useRef<HTMLCanvasElement>(null);
  const sealRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let cancelled = false;
    const paint = () => {
      if (cancelled) return;
      const assets = getHolidayMemoriesCanvases();
      const pairs: [HTMLCanvasElement | null, HTMLCanvasElement][] = [
        [bgRef.current, assets.bg],
        [stampRef.current, assets.stamp],
        [envelopeRef.current, assets.envelope],
        [sealRef.current, assets.seal],
      ];
      for (const [target, source] of pairs) {
        if (!target) continue;
        target.width = source.width;
        target.height = source.height;
        const ctx = target.getContext("2d");
        if (ctx) {
          ctx.clearRect(0, 0, target.width, target.height);
          ctx.drawImage(source, 0, 0);
        }
      }
    };
    const raf = requestAnimationFrame(paint);
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
    };
  }, []);

  const line1 = state.texts.line1 ?? "Holiday";
  const line2 = state.texts.line2 ?? "Memories";

  return (
    <div className={`${s.tpl} ${s.holidayMemories}`}>
      {/* Shared SVG Symbol for Translucent Engraved Vintage Moth */}
      <svg width={0} height={0} style={{ position: "absolute", visibility: "hidden" }} aria-hidden="true">
        <defs>
          <symbol id={`hmMothSym-${pid}`} viewBox="0 0 160 118">
            <g fill="rgba(252, 248, 240, 0.84)" stroke="rgba(162, 152, 134, 0.65)" strokeWidth={1.05} strokeLinejoin="round">
              <path d="M77 48 C58 22, 24 12, 10 24 C4 32, 12 52, 26 62 C40 70, 62 66, 77 56 Z" />
              <path d="M83 48 C102 22, 136 12, 150 24 C156 32, 148 52, 134 62 C120 70, 98 66, 83 56 Z" />
              <path d="M77 58 C56 64, 34 74, 34 90 C34 102, 48 106, 60 98 C70 90, 75 76, 78 64 Z" />
              <path d="M83 58 C104 64, 126 74, 126 90 C126 102, 112 106, 100 98 C90 90, 85 76, 82 64 Z" />
            </g>
            <g fill="none" stroke="rgba(148, 138, 120, 0.52)" strokeWidth={0.85} strokeLinecap="round">
              <path d="M74 50 C56 36, 36 28, 14 27" />
              <path d="M74 52 C54 44, 34 42, 15 41" />
              <path d="M74 54 C56 54, 38 56, 23 55" />
              <path d="M50 38 C46 46, 44 54, 48 61" />
              <path d="M32 30 C28 38, 28 48, 32 58" strokeDasharray="2 2.5" />
              <path d="M86 50 C104 36, 124 28, 146 27" />
              <path d="M86 52 C106 44, 126 42, 145 41" />
              <path d="M86 54 C104 54, 122 56, 137 55" />
              <path d="M110 38 C114 46, 116 54, 112 61" />
              <path d="M128 30 C132 38, 132 48, 128 58" strokeDasharray="2 2.5" />
              <path d="M74 62 C58 72, 46 82, 42 94" />
              <path d="M75 64 C64 78, 56 88, 55 98" />
              <path d="M86 62 C102 72, 114 82, 118 94" />
              <path d="M85 64 C96 78, 104 88, 105 98" />
            </g>
            <g fill="rgba(255, 253, 248, 0.72)" stroke="rgba(148, 138, 120, 0.48)" strokeWidth={0.8}>
              <circle cx={42} cy={44} r={5.5} />
              <circle cx={42} cy={44} r={2.2} fill="rgba(168, 158, 140, 0.45)" />
              <circle cx={118} cy={44} r={5.5} />
              <circle cx={118} cy={44} r={2.2} fill="rgba(168, 158, 140, 0.45)" />
              <circle cx={52} cy={84} r={3.6} />
              <circle cx={108} cy={84} r={3.6} />
            </g>
            <g fill="rgba(236, 229, 214, 0.92)" stroke="rgba(130, 120, 104, 0.72)" strokeWidth={0.95}>
              <ellipse cx={80} cy={45} rx={3.4} ry={5.5} />
              <ellipse cx={80} cy={60} rx={3.0} ry={11.5} />
              <line x1={77.5} y1={56} x2={82.5} y2={56} />
              <line x1={77.5} y1={61} x2={82.5} y2={61} />
              <line x1={78} y1={66} x2={82} y2={66} />
              <path d="M78.5 39 C75 28, 70 20, 62 15" fill="none" strokeLinecap="round" />
              <path d="M81.5 39 C85 28, 90 20, 98 15" fill="none" strokeLinecap="round" />
            </g>
          </symbol>
        </defs>
      </svg>

      {/* 1. Olive-Sage Striped Cotton Paper Background */}
      <canvas ref={bgRef} className={s.hmBgCanvas} width={390} height={1150} aria-hidden="true" />

      {/* 2. Tall Perforated Postage-Stamp Photostrip */}
      <div className={s.hmStampWrap}>
        <canvas ref={stampRef} className={s.hmStampCanvas} width={460} height={1540} aria-hidden="true" />

        {/* 3. 4 Stacked Interactive Photo Frames */}
        <div className={s.hmSlots}>
          {[0, 1, 2, 3].map((idx) => (
            <div key={idx} className={s.hmSlot}>
              <PhotoSlot
                src={state.photos[idx] || ""}
                index={idx}
                editable={editable}
                onPhotoClick={onPhotoClick}
              />
            </div>
          ))}
        </div>
      </div>

      {/* 4. 4 Translucent Vintage Moth Stickers */}
      <svg className={`${s.hmMoth} ${s.hmMothL1}`} viewBox="0 0 160 118" aria-hidden="true">
        <use href={`#hmMothSym-${pid}`} />
      </svg>
      <svg className={`${s.hmMoth} ${s.hmMothL2}`} viewBox="0 0 160 118" aria-hidden="true">
        <use href={`#hmMothSym-${pid}`} />
      </svg>
      <svg className={`${s.hmMoth} ${s.hmMothR1}`} viewBox="0 0 160 118" aria-hidden="true">
        <use href={`#hmMothSym-${pid}`} />
      </svg>
      <svg className={`${s.hmMoth} ${s.hmMothR2}`} viewBox="0 0 160 118" aria-hidden="true">
        <use href={`#hmMothSym-${pid}`} />
      </svg>

      {/* 5. Bottom Vintage Embossed Envelope Flap */}
      <canvas ref={envelopeRef} className={s.hmEnvelopeCanvas} width={540} height={374} aria-hidden="true" />

      {/* 6. 3D Deep-Crimson Wax Seal */}
      <canvas ref={sealRef} className={s.hmSealCanvas} width={240} height={292} aria-hidden="true" />

      {/* 7. Editable "Holiday Memories" Lettering */}
      <div className={s.hmCaption}>
        <div
          className={`${s.hmCaptionLine1} ${editable ? s.hmEditable : ""}`}
          contentEditable={editable}
          suppressContentEditableWarning
          spellCheck={false}
          onBlur={(e) => onTextChange?.("line1", e.currentTarget.textContent || "")}
        >
          {line1}
        </div>
        <div
          className={`${s.hmCaptionLine2} ${editable ? s.hmEditable : ""}`}
          contentEditable={editable}
          suppressContentEditableWarning
          spellCheck={false}
          onBlur={(e) => onTextChange?.("line2", e.currentTarget.textContent || "")}
        >
          {line2}
        </div>
      </div>
    </div>
  );
}

/* ═══ 12 · Christmas Gingham Polaroid Collage ═══ */
function ChristmasGinghamTemplate({
  state,
  editable = false,
  onPhotoClick,
  onTextChange,
}: TemplateProps) {
  const bgRef = useRef<HTMLCanvasElement>(null);
  const f1Ref = useRef<HTMLCanvasElement>(null);
  const f2Ref = useRef<HTMLCanvasElement>(null);
  const f3Ref = useRef<HTMLCanvasElement>(null);
  const heart1Ref = useRef<HTMLCanvasElement>(null);
  const hollyTopRef = useRef<HTMLCanvasElement>(null);
  const stockingsRef = useRef<HTMLCanvasElement>(null);
  const tagRef = useRef<HTMLCanvasElement>(null);
  const carouselRef = useRef<HTMLCanvasElement>(null);
  const heart2Ref = useRef<HTMLCanvasElement>(null);
  const miniCaneRef = useRef<HTMLCanvasElement>(null);
  const treeRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let cancelled = false;
    const paint = () => {
      if (cancelled) return;
      const assets = getChristmasGinghamCanvases();
      const pairs: [HTMLCanvasElement | null, HTMLCanvasElement][] = [
        [bgRef.current, assets.bg],
        [f1Ref.current, assets.frame1],
        [f2Ref.current, assets.frame2],
        [f3Ref.current, assets.frame3],
        [heart1Ref.current, assets.heart1],
        [hollyTopRef.current, assets.hollyTop],
        [stockingsRef.current, assets.stockings],
        [tagRef.current, assets.tag],
        [carouselRef.current, assets.carousel],
        [heart2Ref.current, assets.heart2],
        [miniCaneRef.current, assets.miniCane],
        [treeRef.current, assets.tree],
      ];
      for (const [target, source] of pairs) {
        if (!target) continue;
        target.width = source.width;
        target.height = source.height;
        const ctx = target.getContext("2d");
        if (ctx) {
          ctx.clearRect(0, 0, target.width, target.height);
          ctx.drawImage(source, 0, 0);
        }
      }
    };
    const raf = requestAnimationFrame(paint);
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
    };
  }, []);

  const tagText = state.texts.tag ?? "'tis\nthe\ndamn\nseason";

  return (
    <div className={`${s.tpl} ${s.christmasGingham}`}>
      {/* 1. Woven Gingham & Hand-Cut Cream Parchment Mat */}
      <canvas ref={bgRef} className={s.cgpBgCanvas} width={1080} height={1920} aria-hidden="true" />

      {/* 2. Three Slim Hand-Cut Burgundy Polaroid Frames */}
      <div className={`${s.cgpPolaroid} ${s.cgpPolaroid1}`}>
        <canvas ref={f1Ref} className={s.cgpPolaroidBg} width={520} height={590} aria-hidden="true" />
        <div className={s.cgpPhotoSlot}>
          <PhotoSlot src={state.photos[0] || ""} index={0} editable={editable} onPhotoClick={onPhotoClick} />
        </div>
      </div>

      <div className={`${s.cgpPolaroid} ${s.cgpPolaroid2}`}>
        <canvas ref={f2Ref} className={s.cgpPolaroidBg} width={520} height={590} aria-hidden="true" />
        <div className={s.cgpPhotoSlot}>
          <PhotoSlot src={state.photos[1] || ""} index={1} editable={editable} onPhotoClick={onPhotoClick} />
        </div>
      </div>

      <div className={`${s.cgpPolaroid} ${s.cgpPolaroid3}`}>
        <canvas ref={f3Ref} className={s.cgpPolaroidBg} width={520} height={590} aria-hidden="true" />
        <div className={s.cgpPhotoSlot}>
          <PhotoSlot src={state.photos[2] || ""} index={2} editable={editable} onPhotoClick={onPhotoClick} />
        </div>
      </div>

      {/* 3. Eight Hand-Cut Watercolor Stickers & Editable Kraft Gift Tag */}
      <canvas ref={heart1Ref} className={`${s.cgpSticker} ${s.cgpHeart1}`} width={280} height={280} aria-hidden="true" />
      <canvas ref={hollyTopRef} className={`${s.cgpSticker} ${s.cgpHollyTop}`} width={320} height={320} aria-hidden="true" />
      <canvas ref={stockingsRef} className={`${s.cgpSticker} ${s.cgpStockings}`} width={560} height={390} aria-hidden="true" />

      <div className={s.cgpTagWrap}>
        <canvas ref={tagRef} className={s.cgpTagCanvas} width={250} height={446} aria-hidden="true" />
        <EditableText
          value={tagText}
          editable={editable}
          className={s.cgpTagText}
          label="Gift tag text"
          onChange={(v) => onTextChange?.("tag", v)}
        />
      </div>

      <canvas ref={carouselRef} className={`${s.cgpSticker} ${s.cgpCarousel}`} width={440} height={500} aria-hidden="true" />
      <canvas ref={heart2Ref} className={`${s.cgpSticker} ${s.cgpHeart2}`} width={340} height={340} aria-hidden="true" />
      <canvas ref={miniCaneRef} className={`${s.cgpSticker} ${s.cgpMiniCane}`} width={220} height={305} aria-hidden="true" />
      <canvas ref={treeRef} className={`${s.cgpSticker} ${s.cgpTree}`} width={560} height={736} aria-hidden="true" />
    </div>
  );
}

/* ═══ 13 · Santa's List Vintage 4-Photo Postcard ═══ */
function SantasListTemplate({
  state,
  editable = false,
  onPhotoClick,
  onTextChange,
}: TemplateProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const bgRef = useRef<HTMLCanvasElement>(null);
  const paperRef = useRef<HTMLCanvasElement>(null);
  const stampRef = useRef<HTMLCanvasElement>(null);
  const santaRef = useRef<HTMLCanvasElement>(null);
  const merryRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let cancelled = false;
    const drawTo = (target: HTMLCanvasElement | null, source: HTMLCanvasElement) => {
      if (!target) return;
      target.width = source.width;
      target.height = source.height;
      const ctx = target.getContext("2d");
      if (ctx) {
        ctx.clearRect(0, 0, target.width, target.height);
        ctx.drawImage(source, 0, 0);
      }
    };

    const paint = async () => {
      if (cancelled) return;
      const statics = getSantasListStaticCanvases();
      drawTo(bgRef.current, statics.bg);
      drawTo(paperRef.current, statics.paper);
      drawTo(stampRef.current, statics.stamp);
      drawTo(santaRef.current, statics.santa);

      // Resolve the Next.js loaded Lobster font family before painting 3D script
      let lobsterFamily = '"Lobster", cursive';
      if (typeof window !== "undefined") {
        const el = rootRef.current || document.documentElement;
        const val = getComputedStyle(el).getPropertyValue("--font-pb-lobster").trim();
        if (val) lobsterFamily = `${val}, "Lobster", cursive`;
      }
      if (typeof document !== "undefined" && "fonts" in document) {
        await document.fonts.load(`400 132px ${lobsterFamily}`).catch(() => {});
        await document.fonts.ready.catch(() => {});
      }
      if (cancelled) return;
      drawTo(merryRef.current, getSantasListMerryCanvas(lobsterFamily));
    };

    const raf = requestAnimationFrame(() => {
      void paint();
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <div ref={rootRef} className={`${s.tpl} ${s.santasList}`}>
      {/* Layer 1: Fair Isle Knitted Wool Sweater */}
      <canvas ref={bgRef} className={s.slpBgCanvas} width={720} height={1280} aria-hidden="true" />

      {/* Layer 2: Tilted Vintage "SANTA'S LIST" Postcard */}
      <div className={s.slpPostcard}>
        <canvas ref={paperRef} className={s.slpPaperGrain} width={540} height={810} aria-hidden="true" />

        <div className={s.slpHeaderBanner}>
          <div className={s.slpHeaderTitle}>SANTA&apos;S LIST</div>
          <EditableText
            value={state.texts.script ?? "Flicker"}
            editable={editable}
            className={s.slpHeaderScript}
            label="Banner script"
            onChange={(v) => onTextChange?.("script", v)}
          />
        </div>

        <div className={s.slpDivider} aria-hidden="true" />

        {/* Ruled Kraft-Tan 2×2 Photo Mat */}
        <div className={s.slpPhotoMat}>
          {[0, 1, 2, 3].map((idx) => (
            <div key={idx} className={s.slpSlotWrap}>
              <PhotoSlot
                src={state.photos[idx] || ""}
                index={idx}
                editable={editable}
                onPhotoClick={onPhotoClick}
              />
            </div>
          ))}
        </div>

        {/* Bottom Postcard Form Section */}
        <div className={s.slpFormSection}>
          <EditableText
            value={state.texts.naughty ?? "Naughty or\n?"}
            editable={editable}
            className={s.slpNaughty}
            label="Postcard note"
            onChange={(v) => onTextChange?.("naughty", v)}
          />
          <div className={s.slpDashLine} aria-hidden="true" />
          <div className={s.slpFormTable}>
            <div className={s.slpFormCell}>
              <EditableText
                value={state.texts.col1 ?? "NAME"}
                editable={editable}
                className={s.slpCellLabel}
                label="Column 1 label"
                onChange={(v) => onTextChange?.("col1", v)}
              />
            </div>
            <div className={s.slpFormCell}>
              <EditableText
                value={state.texts.col2 ?? "D.O.B"}
                editable={editable}
                className={s.slpCellLabel}
                label="Column 2 label"
                onChange={(v) => onTextChange?.("col2", v)}
              />
            </div>
            <div className={s.slpFormCell}>
              <EditableText
                value={state.texts.col3 ?? "ADDRESS"}
                editable={editable}
                className={s.slpCellLabel}
                label="Column 3 label"
                onChange={(v) => onTextChange?.("col3", v)}
              />
              <EditableText
                value={state.texts.brand ?? "Foto.Flicker"}
                editable={editable}
                className={s.slpCellBrand}
                label="Postcard brand"
                onChange={(v) => onTextChange?.("brand", v)}
              />
            </div>
            <div className={s.slpFormCell} />
          </div>
        </div>
      </div>

      {/* Layer 3: Distressed Brown Postal Cancellation Stamp */}
      <canvas ref={stampRef} className={s.slpStampCanvas} width={260} height={170} aria-hidden="true" />

      {/* Layer 4: Vintage 1950s Ink & Watercolor Santa Claus */}
      <canvas ref={santaRef} className={s.slpSantaCanvas} width={680} height={680} aria-hidden="true" />

      {/* Layer 5: Retro 3D Extruded "Merry Christmas" Script */}
      <canvas ref={merryRef} className={s.slpMerryCanvas} width={700} height={440} aria-hidden="true" />
    </div>
  );
}

export default function PhotoStripTemplate(props: TemplateProps) {
  let content: React.ReactNode = null;
  switch (props.template.id) {
    case "denim-lace":
      content = <DenimTemplate {...props} />;
      break;
    case "burgundy-leather":
      content = <BurgundyTemplate {...props} />;
      break;
    case "espresso-dots":
      content = <EspressoTemplate {...props} />;
      break;
    case "maroon-birthday":
      content = <MaroonTemplate {...props} />;
      break;
    case "christmas-booth":
      content = <ChristmasBoothTemplate {...props} />;
      break;
    case "vintage-stamp":
      content = <VintageStampTemplate {...props} />;
      break;
    case "memories-strip":
      content = <MemoriesStripTemplate {...props} />;
      break;
    case "woven-polaroids":
      content = <WovenPolaroidsTemplate {...props} />;
      break;
    case "travel-notebook":
      content = <TravelNotebookTemplate {...props} />;
      break;
    case "burgundy-scrapbook":
      content = <BurgundyScrapbookTemplate {...props} />;
      break;
    case "holiday-memories":
      content = <HolidayMemoriesTemplate {...props} />;
      break;
    case "christmas-gingham":
      content = <ChristmasGinghamTemplate {...props} />;
      break;
    case "santas-list":
      content = <SantasListTemplate {...props} />;
      break;
    default:
      content = null;
  }
  return (
    <UploadingSlotsContext.Provider value={props.uploadingSlots}>
      {content}
    </UploadingSlotsContext.Provider>
  );
}
