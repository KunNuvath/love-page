"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import {
  consumeReturningFromTemplate,
  getTemplateEditorKey,
  isBrowseRoute,
  readBrowseScroll,
  readLastVisitedTemplate,
  recordBrowseOrigin,
  recordLastVisitedTemplate,
  saveBrowseScroll,
} from "@/src/lib/navigation-memory";

/**
 * Single source of truth for navigation flow & scroll restoration:
 * - Tracks the user's true originating browse page + active filters + scroll position.
 * - Restores exact scroll position when returning via EITHER:
 *     (a) the in-app Back button (`RETURNING_FLAG_KEY`), OR
 *     (b) the browser's native Back/Forward button (`popstate`).
 * - Never hijacks scroll on fresh forward navigation (like clicking the Home logo).
 */
export default function NavigationFlowTracker() {
  const pathname = usePathname() || "/";
  const prevPathRef = useRef<string | null>(null);
  const poppedViaBrowserRef = useRef(false);

  // Detect browser native Back / Forward button presses & iOS/Android bfcache restores
  useEffect(() => {
    if (typeof window === "undefined") return;
    const onPopState = () => {
      poppedViaBrowserRef.current = true;
    };
    const onPageShow = (e: PageTransitionEvent) => {
      if (e.persisted && isBrowseRoute(window.location.pathname)) {
        const s = window.location.search || "";
        recordBrowseOrigin(window.location.pathname, s, true);
      }
    };
    window.addEventListener("popstate", onPopState);
    window.addEventListener("pageshow", onPageShow);
    return () => {
      window.removeEventListener("popstate", onPopState);
      window.removeEventListener("pageshow", onPageShow);
    };
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const prevPath = prevPathRef.current;
    prevPathRef.current = pathname;

    const templateKey = getTemplateEditorKey(pathname);
    if (templateKey) {
      recordLastVisitedTemplate(templateKey);
      poppedViaBrowserRef.current = false;
      return;
    }

    if (!isBrowseRoute(pathname)) {
      poppedViaBrowserRef.current = false;
      return;
    }

    const getSearch = () => window.location.search || "";
    const initialSearch = getSearch();

    // True when returning from a template via in-app Back button OR browser/gesture Back
    const cameFromTemplate = Boolean(prevPath && getTemplateEditorKey(prevPath));
    const wasReturningFlag = consumeReturningFromTemplate();
    const wasBrowserBack = poppedViaBrowserRef.current;
    poppedViaBrowserRef.current = false;

    const shouldRestoreScroll = wasReturningFlag || wasBrowserBack || cameFromTemplate;
    const savedY = shouldRestoreScroll ? readBrowseScroll(pathname, initialSearch) : 0;
    const lastTpl = shouldRestoreScroll ? readLastVisitedTemplate() : null;

    let restoreTimer = 0;

    if (shouldRestoreScroll && !window.location.hash && savedY > 0) {
      // Two-arg window.scrollTo(0, y) works across ALL iOS Safari (14–18+) & Android browsers
      const restore = () => {
        window.scrollTo(0, savedY);
      };
      requestAnimationFrame(restore);
      restoreTimer = window.setTimeout(() => {
        if (Math.abs(window.scrollY - savedY) > 120) {
          restore();
        }
        // Also center the last-viewed card inside mobile horizontal carousels if off-screen
        if (lastTpl?.key) {
          const card = document.querySelector<HTMLElement>(
            `[data-template-key="${CSS.escape(lastTpl.key)}"]`
          );
          if (card) {
            if (Math.abs(window.scrollY - savedY) > 140) {
              card.scrollIntoView({ behavior: "auto", block: "center", inline: "center" });
            } else {
              const parent = card.parentElement;
              if (parent && parent.scrollWidth > parent.clientWidth + 16) {
                const targetLeft =
                  card.offsetLeft - (parent.clientWidth - card.clientWidth) / 2;
                parent.scrollLeft = Math.max(0, targetLeft);
              }
            }
          }
        }
      }, 150);
    }

    // Record this browse view as the active origin for the next template click
    recordBrowseOrigin(pathname, initialSearch, true);

    let rafId = 0;
    const persistPosition = () => {
      const s = getSearch();
      saveBrowseScroll(pathname, s);
      recordBrowseOrigin(pathname, s, true);
    };

    const onScroll = () => {
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        persistPosition();
      });
    };

    const onLinkClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target?.closest("a[href]")) return;
      persistPosition();
    };

    // Persist reliably before iOS Safari / Android Chrome pagehide or app switch
    const onPageHide = () => persistPosition();

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("pagehide", onPageHide);
    document.addEventListener("click", onLinkClick, true);

    return () => {
      if (restoreTimer) window.clearTimeout(restoreTimer);
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pagehide", onPageHide);
      document.removeEventListener("click", onLinkClick, true);
    };
  }, [pathname]);

  return null;
}
