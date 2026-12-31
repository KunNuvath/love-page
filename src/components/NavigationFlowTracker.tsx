"use client";

import { useEffect } from "react";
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
 * Global invisible navigation flow tracker mounted once in RootLayout.
 * - Remembers which browse page + filter tab + scroll position the user came from before opening any template.
 * - Records which template the user opened so returning to any gallery highlights their last-viewed card.
 * - Restores exact scroll position smoothly when returning from a template (works on Home, /templates, /photo-booth, /holiday-cards, and /drafts).
 */
export default function NavigationFlowTracker() {
  const pathname = usePathname() || "/";

  useEffect(() => {
    if (typeof window === "undefined") return;

    const templateKey = getTemplateEditorKey(pathname);
    if (templateKey) {
      recordLastVisitedTemplate(templateKey);
      return;
    }

    if (!isBrowseRoute(pathname)) return;

    const getSearch = () => window.location.search || "";
    const initialSearch = getSearch();

    // Restore scroll position cleanly if returning from a template or revisiting this browse view
    const wasReturning = consumeReturningFromTemplate();
    const savedY = readBrowseScroll(pathname, initialSearch);
    const lastTpl = readLastVisitedTemplate();

    if (!window.location.hash && savedY > 0) {
      const restore = () => {
        window.scrollTo({ top: savedY, behavior: "instant" as ScrollBehavior });
      };
      // Restore after initial paint, then re-verify once async category hydration settles (e.g. /templates?tier=...)
      requestAnimationFrame(restore);
      const t1 = window.setTimeout(restore, 90);
      const t2 = wasReturning
        ? window.setTimeout(() => {
            if (Math.abs(window.scrollY - savedY) > 120 && lastTpl?.key) {
              const card = document.querySelector<HTMLElement>(
                `[data-template-key="${CSS.escape(lastTpl.key)}"]`
              );
              card?.scrollIntoView({ behavior: "instant" as ScrollBehavior, block: "center" });
            }
          }, 220)
        : 0;

      // Record this browse view as the active origin for the next template click
      recordBrowseOrigin(pathname, initialSearch);

      let rafId = 0;
      const onScroll = () => {
        if (rafId) return;
        rafId = requestAnimationFrame(() => {
          rafId = 0;
          const s = getSearch();
          saveBrowseScroll(pathname, s);
          recordBrowseOrigin(pathname, s);
        });
      };

      const onLinkClick = (e: MouseEvent) => {
        const target = e.target as HTMLElement | null;
        if (!target?.closest("a[href]")) return;
        const s = getSearch();
        saveBrowseScroll(pathname, s);
        recordBrowseOrigin(pathname, s);
      };

      window.addEventListener("scroll", onScroll, { passive: true });
      document.addEventListener("click", onLinkClick, true);

      return () => {
        window.clearTimeout(t1);
        if (t2) window.clearTimeout(t2);
        if (rafId) cancelAnimationFrame(rafId);
        window.removeEventListener("scroll", onScroll);
        document.removeEventListener("click", onLinkClick, true);
      };
    }

    // Fresh visit (scrollY = 0)
    recordBrowseOrigin(pathname, initialSearch);

    let rafId = 0;
    const onScroll = () => {
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        const s = getSearch();
        saveBrowseScroll(pathname, s);
        recordBrowseOrigin(pathname, s);
      });
    };

    const onLinkClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target?.closest("a[href]")) return;
      const s = getSearch();
      saveBrowseScroll(pathname, s);
      recordBrowseOrigin(pathname, s);
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("click", onLinkClick, true);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("click", onLinkClick, true);
    };
  }, [pathname]);

  return null;
}
