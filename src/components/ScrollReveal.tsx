"use client";

import React, { useEffect, useRef, useState } from "react";

interface ScrollRevealProps {
  children: React.ReactNode;
  className?: string;
  /** Optional subtle stagger delay in ms (kept small, e.g. 0–140ms) for fallback browsers */
  delayMs?: number;
}

/**
 * Subtle, compositor-only scroll reveal:
 * - Uses native CSS View Timeline (`animation-timeline: view(block)`) where supported.
 * - Falls back cleanly to a one-shot `IntersectionObserver` on browsers without CSS view timelines.
 * - Respects `prefers-reduced-motion` and LovePage's `data-reduce-motion` setting, never leaving content hidden.
 */
export default function ScrollReveal({
  children,
  className = "",
  delayMs = 0,
}: ScrollRevealProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<"idle" | "native" | "fallback">("idle");
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof window === "undefined") return;

    const reduced =
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      document.documentElement.getAttribute("data-reduce-motion") === "true";

    if (reduced) {
      setMode("idle");
      setRevealed(true);
      return;
    }

    const supportsNativeViewTimeline =
      typeof CSS !== "undefined" &&
      typeof CSS.supports === "function" &&
      CSS.supports("(animation-timeline: view()) and (animation-range: entry)");

    if (supportsNativeViewTimeline) {
      setMode("native");
      return;
    }

    // Fallback for browsers without native CSS scroll-driven view timelines
    const rect = el.getBoundingClientRect();
    if (rect.top < window.innerHeight * 0.92) {
      setMode("idle");
      setRevealed(true);
      return;
    }

    setMode("fallback");

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setRevealed(true);
            observer.disconnect();
            break;
          }
        }
      },
      { threshold: 0.08, rootMargin: "0px 0px -32px 0px" }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const revealClass =
    mode === "native"
      ? "lp-scroll-reveal"
      : mode === "fallback"
        ? "lp-reveal-fallback"
        : "";

  return (
    <div
      ref={ref}
      data-revealed={revealed ? "true" : undefined}
      style={
        mode === "fallback" && delayMs > 0
          ? { transitionDelay: `${Math.min(delayMs, 180)}ms` }
          : undefined
      }
      className={`${revealClass} ${className}`.trim()}
    >
      {children}
    </div>
  );
}
