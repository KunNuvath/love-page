"use client";

import { useEffect } from "react";

function isEditableElement(el: Element | null): el is HTMLElement {
  if (!(el instanceof HTMLElement)) return false;
  const tag = el.tagName;
  if (tag === "TEXTAREA" || tag === "SELECT") return true;
  if (tag === "INPUT") {
    const type = (el as HTMLInputElement).type;
    return !["checkbox", "radio", "file", "button", "submit", "reset", "range", "color"].includes(
      type
    );
  }
  return el.isContentEditable;
}

/**
 * Global mobile virtual-keyboard helper for iOS Safari & Android Chrome:
 * - Tracks `window.visualViewport` and exposes `--kb-offset` & `--vv-height` on <html>
 * - Smoothly scrolls any focused <input>, <textarea>, or contentEditable above the keyboard
 *   so the keyboard NEVER covers what the user is typing.
 */
export default function MobileKeyboardGuard() {
  useEffect(() => {
    if (typeof window === "undefined") return;
    const root = document.documentElement;
    const vv = window.visualViewport;
    let rafId = 0;
    let focusTimer: ReturnType<typeof setTimeout> | null = null;
    let baselineHeight = window.innerHeight;

    const ensureFocusedVisible = () => {
      const active = document.activeElement;
      if (!isEditableElement(active)) return;
      const visibleH = vv ? vv.height : window.innerHeight;
      const vvTop = vv ? vv.offsetTop : 0;
      const rect = active.getBoundingClientRect();
      const visualTop = rect.top - vvTop;
      const visualBottom = rect.bottom - vvTop;
      // If focused field is covered by the keyboard or tucked under the top navbar, center it cleanly
      if (visualBottom > visibleH - 20 || visualTop < 64) {
        try {
          active.scrollIntoView({ behavior: "smooth", block: "center", inline: "nearest" });
        } catch {
          active.scrollIntoView(false);
        }
      }
    };

    const syncViewport = () => {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        if (!vv) {
          root.style.setProperty("--kb-offset", "0px");
          root.style.setProperty("--vv-height", `${window.innerHeight}px`);
          delete root.dataset.kbOpen;
          return;
        }

        const activeEditable = isEditableElement(document.activeElement);

        // Update baseline when no keyboard is open (handles orientation / browser chrome changes)
        if (!activeEditable && window.innerHeight >= vv.height) {
          baselineHeight = Math.max(window.innerHeight, vv.height);
        }

        const shrinkFromBaseline = Math.max(0, Math.round(baselineHeight - vv.height));
        const kbIsOpen = activeEditable && shrinkFromBaseline > 100;

        // Only add fixed-overlay bottom offset when the layout viewport did NOT already shrink
        // (iOS Safari / visual-viewport resize mode), avoiding double-padding on Android Chrome.
        const layoutVsVisual = Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop));
        const overlayOffset = kbIsOpen && layoutVsVisual > 60 ? layoutVsVisual : 0;

        root.style.setProperty("--kb-offset", `${overlayOffset}px`);
        root.style.setProperty("--vv-height", `${Math.round(vv.height)}px`);

        if (kbIsOpen) {
          root.dataset.kbOpen = "true";
          ensureFocusedVisible();
        } else {
          delete root.dataset.kbOpen;
        }
      });
    };

    const onFocusIn = (e: FocusEvent) => {
      if (!isEditableElement(e.target as Element | null)) return;
      if (focusTimer) clearTimeout(focusTimer);
      // Wait briefly for the mobile keyboard animation to settle, then ensure visibility
      focusTimer = setTimeout(() => {
        syncViewport();
        ensureFocusedVisible();
      }, 280);
    };

    const onFocusOut = () => {
      if (focusTimer) clearTimeout(focusTimer);
      focusTimer = setTimeout(() => {
        if (!isEditableElement(document.activeElement)) {
          root.style.setProperty("--kb-offset", "0px");
          delete root.dataset.kbOpen;
          syncViewport();
        }
      }, 140);
    };

    syncViewport();
    vv?.addEventListener("resize", syncViewport);
    vv?.addEventListener("scroll", syncViewport);
    window.addEventListener("orientationchange", syncViewport);
    document.addEventListener("focusin", onFocusIn, true);
    document.addEventListener("focusout", onFocusOut, true);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      if (focusTimer) clearTimeout(focusTimer);
      vv?.removeEventListener("resize", syncViewport);
      vv?.removeEventListener("scroll", syncViewport);
      window.removeEventListener("orientationchange", syncViewport);
      document.removeEventListener("focusin", onFocusIn, true);
      document.removeEventListener("focusout", onFocusOut, true);
      root.style.removeProperty("--kb-offset");
      root.style.removeProperty("--vv-height");
      delete root.dataset.kbOpen;
    };
  }, []);

  return null;
}
