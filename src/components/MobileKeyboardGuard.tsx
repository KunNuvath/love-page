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
 * Lightweight, glitch-free mobile keyboard state detector:
 * - Only tracks virtual keyboard open/close on touch devices (`pointer: coarse`).
 * - Sets `data-kb-open="true"` on <html> so 3D flipbooks freeze their scale while typing.
 * - NEVER mutates `body` padding, NEVER attaches `visualViewport.scroll`, and NEVER forces
 *   `scrollIntoView` inside modals (which previously caused margin jumping & OTP box jitter).
 */
export default function MobileKeyboardGuard() {
  useEffect(() => {
    if (typeof window === "undefined") return;
    const root = document.documentElement;
    root.style.setProperty("--kb-offset", "0px");
    root.style.setProperty("--vv-height", "100dvh");

    const isTouchDevice =
      window.matchMedia?.("(pointer: coarse)").matches ||
      navigator.maxTouchPoints > 0;
    if (!isTouchDevice) return;

    const vv = window.visualViewport;
    if (!vv) return;

    let baselineHeight = Math.max(window.innerHeight, vv.height);
    let lastWidth = Math.round(vv.width);

    const syncKeyboardState = () => {
      const currentWidth = Math.round(vv.width);
      // Reset baseline on orientation change
      if (Math.abs(currentWidth - lastWidth) > 40) {
        lastWidth = currentWidth;
        baselineHeight = Math.max(window.innerHeight, vv.height);
      }

      // Ignore pinch-zoom
      if (vv.scale > 1.02) {
        delete root.dataset.kbOpen;
        return;
      }

      const activeEditable = isEditableElement(document.activeElement);
      if (!activeEditable && window.innerHeight >= vv.height) {
        baselineHeight = Math.max(baselineHeight, window.innerHeight, vv.height);
      }

      const shrink = Math.max(0, Math.round(baselineHeight - vv.height));
      if (activeEditable && shrink > 140) {
        root.dataset.kbOpen = "true";
      } else {
        delete root.dataset.kbOpen;
      }
    };

    const onFocusOut = () => {
      setTimeout(() => {
        if (!isEditableElement(document.activeElement)) {
          delete root.dataset.kbOpen;
        }
      }, 150);
    };

    vv.addEventListener("resize", syncKeyboardState);
    window.addEventListener("orientationchange", syncKeyboardState);
    document.addEventListener("focusout", onFocusOut, true);

    return () => {
      vv.removeEventListener("resize", syncKeyboardState);
      window.removeEventListener("orientationchange", syncKeyboardState);
      document.removeEventListener("focusout", onFocusOut, true);
      delete root.dataset.kbOpen;
    };
  }, []);

  return null;
}
