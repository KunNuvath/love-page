"use client";

import React, { useEffect, useRef, useState } from "react";

interface ScrollRevealProps {
  children: React.ReactNode;
  className?: string;
  /** Optional subtle stagger delay in ms (kept small, e.g. 0–140ms) */
  delayMs?: number;
}

/**
 * Glitch-free one-shot scroll reveal:
 * - Never hides content that is already visible or above the fold on mount (zero initial flash).
 * - Uses opacity-only transition (never leaves a transform on large containers that could break
 *   sticky headers, fixed modals, or margin alignment).
 */
export default function ScrollReveal({
  children,
  className = "",
  delayMs = 0,
}: ScrollRevealProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [pending, setPending] = useState(false);
  const [revealed, setRevealed] = useState(true);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof window === "undefined") return;

    const reduced =
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      document.documentElement.getAttribute("data-reduce-motion") === "true";
    if (reduced) return;

    const rect = el.getBoundingClientRect();
    // Only gently fade elements that start genuinely below the current viewport
    if (rect.top <= window.innerHeight * 1.05) {
      return;
    }

    setPending(true);
    setRevealed(false);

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
      { threshold: 0.04, rootMargin: "0px 0px 40px 0px" }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      data-revealed={revealed ? "true" : undefined}
      style={
        pending && delayMs > 0
          ? { transitionDelay: `${Math.min(delayMs, 140)}ms` }
          : undefined
      }
      className={`${pending ? "lp-reveal-pending" : ""} ${className}`.trim()}
    >
      {children}
    </div>
  );
}
