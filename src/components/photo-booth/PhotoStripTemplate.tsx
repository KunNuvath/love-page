"use client";

import React, { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import type { PhotoBoothState, PhotoBoothTemplate } from "@/src/lib/photo-booth";
import s from "./photobooth.module.css";

const useIsoLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

/* ── Responsive scaler: fits a fixed-size template into any screen without scrolling ── */
export function ScaledFrame({
  width,
  height,
  maxScale = 1,
  maxHeight,
  fitHeight = false,
  children,
}: {
  width: number;
  height: number;
  maxScale?: number;
  maxHeight?: number;
  fitHeight?: boolean;
  children: React.ReactNode;
}) {
  const outerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(maxScale);
  const [ready, setReady] = useState(false);

  useIsoLayoutEffect(() => {
    const el = outerRef.current;
    if (!el) return;
    const measure = () => {
      const w = el.clientWidth;
      if (!w) return;
      let next = Math.min(maxScale, w / width);
      if (maxHeight) next = Math.min(next, maxHeight / height);
      if (fitHeight && el.clientHeight > 0) {
        next = Math.min(next, el.clientHeight / height);
      }
      next = Math.max(0.25, next);
      setScale((prev) => (Math.abs(prev - next) > 0.002 ? next : prev));
      setReady(true);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [width, height, maxScale, maxHeight, fitHeight]);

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
          opacity: ready ? 1 : 0,
          transition: "opacity 120ms ease-out",
        }}
      >
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            width,
            height,
            transform: `scale(${scale})`,
            transformOrigin: "top left",
          }}
        >
          {children}
        </div>
      </div>
    </div>
  );
}

/* ── Inline-editable text that never fights the caret ── */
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
  const [initial] = useState(value);

  useEffect(() => {
    const el = ref.current;
    if (el && document.activeElement !== el && el.innerText !== value) {
      el.innerText = value;
    }
  }, [value]);

  return (
    <div
      ref={ref}
      className={`${s.text} ${editable ? s.textEditable : ""} ${className}`}
      contentEditable={editable}
      suppressContentEditableWarning
      spellCheck={false}
      role={editable ? "textbox" : undefined}
      aria-label={editable ? label : undefined}
      aria-multiline={editable ? true : undefined}
      onBlur={(e) => onChange?.(e.currentTarget.innerText.slice(0, 220))}
    >
      {initial}
    </div>
  );
}

interface TemplateProps {
  template: PhotoBoothTemplate;
  state: PhotoBoothState;
  editable?: boolean;
  onPhotoClick?: (index: number) => void;
  onTextChange?: (key: string, value: string) => void;
}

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
  const img = (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={`Photo ${index + 1}`}
      loading="lazy"
      decoding="async"
      draggable={false}
      onError={(e) => {
        e.currentTarget.style.opacity = "0";
      }}
      onLoad={(e) => {
        e.currentTarget.style.opacity = "1";
      }}
    />
  );
  if (!editable && !onPhotoClick) return <div className={s.slot}>{img}</div>;
  return (
    <button
      type="button"
      className={`${s.slot} ${editable ? s.slotEditable : s.slotZoomable}`}
      aria-label={editable ? `Replace photo ${index + 1}` : `View full photo ${index + 1}`}
      onClick={() => onPhotoClick?.(index)}
    >
      {img}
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

export default function PhotoStripTemplate(props: TemplateProps) {
  switch (props.template.id) {
    case "denim-lace":
      return <DenimTemplate {...props} />;
    case "burgundy-leather":
      return <BurgundyTemplate {...props} />;
    case "espresso-dots":
      return <EspressoTemplate {...props} />;
    case "maroon-birthday":
      return <MaroonTemplate {...props} />;
    default:
      return null;
  }
}
