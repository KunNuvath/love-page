"use client";

import type React from "react";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

const ORIGIN_KEY = "lovepage_nav_origin_v1";
const LAST_TEMPLATE_KEY = "lovepage_last_template_v1";
const RETURNING_FLAG_KEY = "lovepage_returning_from_tpl_v1";
const HOME_STATE_KEY = "lovepage_home_state_v1";
const SCROLL_PREFIX = "lovepage_flow_scroll_v1:";

export interface NavOrigin {
  href: string;
  pathname: string;
  label: string;
  updatedAt: number;
  /** True when the user arrived in-app via push navigation from this exact origin */
  fromInAppNav?: boolean;
}

export interface LastVisitedTemplate {
  /** Normalized route key matching card hrefs, e.g. "/photo-booth/holiday-memories", "/flipbook" */
  key: string;
  visitedAt: number;
}

export interface SavedHomeState {
  templateFilter: "all" | "free" | "premium";
  heroSlide: number;
}

/** Human-friendly short label for any browse / gallery route. */
export function getBrowseRouteLabel(pathname: string, search = ""): string {
  if (pathname === "/") return "Home";
  if (pathname === "/photo-booth") return "Photo Booth";
  if (pathname === "/holiday-cards") return "3D Holiday Cards";
  if (pathname === "/drafts") return "My Drafts";
  if (pathname === "/templates") {
    const tier = new URLSearchParams(search).get("tier");
    if (tier === "free") return "Free Templates";
    if (tier === "premium") return "3D Flipbooks";
    if (tier === "photo-booth") return "Photo Booth";
    if (tier === "holiday-cards") return "3D Holiday Cards";
    return "Templates";
  }
  return "Home";
}

export function isBrowseRoute(pathname: string): boolean {
  return (
    pathname === "/" ||
    pathname === "/templates" ||
    pathname === "/photo-booth" ||
    pathname === "/holiday-cards" ||
    pathname === "/drafts"
  );
}

/**
 * Validate a `returnTo` / `from` path strictly so open-redirects or editor loops are impossible.
 * Only permits safe relative paths on known browse routes (falling back to null).
 */
export function sanitizeReturnTo(raw: string | null | undefined): string | null {
  if (!raw || typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.includes("\\")) {
    return null;
  }
  try {
    const parsed = new URL(trimmed, "https://lovepage.local");
    if (parsed.origin !== "https://lovepage.local") return null;
    if (!isBrowseRoute(parsed.pathname)) return null;
    return `${parsed.pathname}${parsed.search}`;
  } catch {
    return null;
  }
}

/**
 * Validate `document.referrer` as a same-origin browse route so even direct link jumps
 * or hard navigations recover the user's true entry page safely.
 */
export function readSameOriginReferrer(): string | null {
  if (typeof window === "undefined" || typeof document === "undefined") return null;
  const ref = document.referrer;
  if (!ref) return null;
  try {
    const url = new URL(ref);
    if (url.origin !== window.location.origin) return null;
    return sanitizeReturnTo(`${url.pathname}${url.search}`);
  } catch {
    return null;
  }
}

/**
 * Build a template entry link that preserves the exact originating page in `?returnTo=...`
 * (e.g. `/flipbook?returnTo=%2F` or `/flipbook?returnTo=%2Ftemplates%3Ftier%3Dpremium`).
 */
export function buildTemplateHref(
  templatePath: string,
  returnTo?: string | null,
  extraParams?: Record<string, string>
): string {
  const [basePath, existingQuery = ""] = templatePath.split("?");
  const params = new URLSearchParams(existingQuery);
  if (extraParams) {
    for (const [k, v] of Object.entries(extraParams)) {
      params.set(k, v);
    }
  }
  const safeReturn = sanitizeReturnTo(returnTo);
  if (safeReturn) {
    params.set("returnTo", safeReturn);
  }
  const qs = params.toString();
  return qs ? `${basePath}?${qs}` : basePath;
}

/**
 * Returns a canonical template key for any editor route (excluding public read-only share links),
 * or null if the pathname is not a template editor.
 */
export function getTemplateEditorKey(pathname: string): string | null {
  if (!pathname) return null;

  if (pathname === "/scrapbook") return "/scrapbook";
  if (pathname === "/book" || pathname === "/little-book") return "/book";
  if (pathname === "/adventure") return "/adventure";
  if (pathname === "/album") return "/album";
  if (pathname === "/flipbook") return "/flipbook";
  if (pathname === "/love-story") return "/love-story";
  if (pathname === "/anniversary") return "/anniversary";
  if (pathname === "/ten-things") return "/ten-things";

  if (
    pathname.startsWith("/photo-booth/") &&
    !pathname.startsWith("/photo-booth/s/")
  ) {
    return pathname.replace(/\/+$/, "");
  }

  if (
    pathname.startsWith("/holiday-cards/") &&
    !pathname.startsWith("/holiday-cards/s/")
  ) {
    return pathname.replace(/\/+$/, "");
  }

  return null;
}

export function recordBrowseOrigin(
  pathname: string,
  search = "",
  fromInAppNav = true
): void {
  if (typeof window === "undefined" || !isBrowseRoute(pathname)) return;
  const href = `${pathname}${search}`;
  const origin: NavOrigin = {
    href,
    pathname,
    label: getBrowseRouteLabel(pathname, search),
    updatedAt: Date.now(),
    fromInAppNav,
  };
  try {
    sessionStorage.setItem(ORIGIN_KEY, JSON.stringify(origin));
  } catch {}
}

export function saveBrowseScroll(pathname: string, search = "", y?: number): void {
  if (typeof window === "undefined" || !isBrowseRoute(pathname)) return;
  const key = `${SCROLL_PREFIX}${pathname}${search}`;
  const scrollY = Math.max(0, Math.round(typeof y === "number" ? y : window.scrollY));
  try {
    sessionStorage.setItem(key, String(scrollY));
  } catch {}
}

export function readBrowseScroll(pathname: string, search = ""): number {
  if (typeof window === "undefined") return 0;
  const key = `${SCROLL_PREFIX}${pathname}${search}`;
  try {
    const raw = sessionStorage.getItem(key);
    const parsed = raw ? parseInt(raw, 10) : 0;
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
    // Fallback to base pathname scroll if query params changed slightly
    if (search) {
      const baseRaw = sessionStorage.getItem(`${SCROLL_PREFIX}${pathname}`);
      const baseParsed = baseRaw ? parseInt(baseRaw, 10) : 0;
      return Number.isFinite(baseParsed) && baseParsed > 0 ? baseParsed : 0;
    }
    return 0;
  } catch {
    return 0;
  }
}

export function saveHomeState(patch: Partial<SavedHomeState>): void {
  if (typeof window === "undefined") return;
  try {
    const prev = readHomeState() ?? { templateFilter: "all", heroSlide: 0 };
    const next: SavedHomeState = {
      templateFilter: patch.templateFilter ?? prev.templateFilter,
      heroSlide: typeof patch.heroSlide === "number" ? patch.heroSlide : prev.heroSlide,
    };
    sessionStorage.setItem(HOME_STATE_KEY, JSON.stringify(next));
  } catch {}
}

export function readHomeState(): SavedHomeState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(HOME_STATE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedHomeState>;
    const filter =
      parsed.templateFilter === "free" ||
      parsed.templateFilter === "premium" ||
      parsed.templateFilter === "all"
        ? parsed.templateFilter
        : "all";
    const slide =
      typeof parsed.heroSlide === "number" &&
      parsed.heroSlide >= 0 &&
      parsed.heroSlide <= 3
        ? parsed.heroSlide
        : 0;
    return { templateFilter: filter, heroSlide: slide };
  } catch {
    return null;
  }
}

export function recordLastVisitedTemplate(templateKey: string): void {
  if (typeof window === "undefined" || !templateKey) return;
  const payload: LastVisitedTemplate = {
    key: templateKey,
    visitedAt: Date.now(),
  };
  try {
    sessionStorage.setItem(LAST_TEMPLATE_KEY, JSON.stringify(payload));
  } catch {}
}

export function readLastVisitedTemplate(): LastVisitedTemplate | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(LAST_TEMPLATE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<LastVisitedTemplate>;
    if (typeof parsed.key === "string" && parsed.key.length > 0) {
      return {
        key: parsed.key,
        visitedAt: typeof parsed.visitedAt === "number" ? parsed.visitedAt : 0,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function readNavOrigin(): NavOrigin | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(ORIGIN_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<NavOrigin>;
    const safeHref = sanitizeReturnTo(parsed.href);
    if (safeHref && typeof parsed.label === "string" && parsed.label.length > 0) {
      return {
        href: safeHref,
        pathname:
          typeof parsed.pathname === "string" ? parsed.pathname : safeHref.split("?")[0],
        label: parsed.label,
        updatedAt: typeof parsed.updatedAt === "number" ? parsed.updatedAt : 0,
        fromInAppNav: Boolean(parsed.fromInAppNav),
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function markReturningFromTemplate(): void {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem(RETURNING_FLAG_KEY, "1");
  } catch {}
}

export function consumeReturningFromTemplate(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const hit = sessionStorage.getItem(RETURNING_FLAG_KEY) === "1";
    if (hit) sessionStorage.removeItem(RETURNING_FLAG_KEY);
    return hit;
  } catch {
    return false;
  }
}

/**
 * Context-aware Back navigation hook for every template editor.
 *
 * Resolution order:
 *   1. Safe `?returnTo=` / `?from=` query parameter
 *   2. Recorded same-tab `sessionStorage` origin (`NavOrigin`)
 *   3. Validated same-origin `document.referrer`
 *   4. Fallback (`/` Home by default when opened directly in a new tab)
 *
 * History cleanliness:
 *   - If the user arrived via in-app navigation from that exact origin, `onReturnClick`
 *     calls `router.back()` so the browser stack pops cleanly (no duplicate `/` entry).
 *   - Otherwise (opened directly in a new tab or after OAuth redirect), it calls
 *     `router.replace(href)` so Back never creates a loop.
 */
export function useSmartBack(fallbackHref = "/", fallbackLabel = "Home") {
  const router = useRouter();
  const [target, setTarget] = useState<{
    href: string;
    label: string;
    canPopHistory: boolean;
  }>({
    href: fallbackHref,
    label: fallbackLabel,
    canPopHistory: false,
  });

  useEffect(() => {
    if (typeof window === "undefined") return;

    const params = new URLSearchParams(window.location.search);
    const paramReturn = sanitizeReturnTo(
      params.get("returnTo") || params.get("from")
    );
    const storedOrigin = readNavOrigin();
    const referrerReturn = readSameOriginReferrer();

    let resolvedHref = sanitizeReturnTo(fallbackHref) || "/";
    let canPopHistory = false;

    if (paramReturn) {
      resolvedHref = paramReturn;
      // Only pop history if the browser actually navigated in-app from that exact page
      canPopHistory =
        Boolean(storedOrigin?.fromInAppNav && storedOrigin.href === paramReturn) &&
        window.history.length > 1;

      // Persist resolved origin in sessionStorage (survives OAuth redirects / reloads)
      const [pPath, pQuery = ""] = paramReturn.split("?");
      recordBrowseOrigin(pPath, pQuery ? `?${pQuery}` : "", canPopHistory);
    } else if (storedOrigin?.href) {
      resolvedHref = storedOrigin.href;
      canPopHistory = Boolean(storedOrigin.fromInAppNav) && window.history.length > 1;
    } else if (referrerReturn) {
      resolvedHref = referrerReturn;
      canPopHistory = window.history.length > 1;
    }

    const [pathOnly, queryOnly = ""] = resolvedHref.split("?");
    const label = getBrowseRouteLabel(pathOnly, queryOnly ? `?${queryOnly}` : "");

    setTarget({
      href: resolvedHref,
      label,
      canPopHistory,
    });
  }, [fallbackHref, fallbackLabel]);

  const onReturnClick = useCallback(
    (e?: React.MouseEvent) => {
      markReturningFromTemplate();
      if (!e) return;
      // Let Cmd/Ctrl/Shift/middle-click open in a new tab naturally
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
        return;
      }
      e.preventDefault();
      if (target.canPopHistory && typeof window !== "undefined" && window.history.length > 1) {
        router.back();
      } else {
        router.replace(target.href);
      }
    },
    [router, target.canPopHistory, target.href]
  );

  return {
    href: target.href,
    label: target.label,
    onReturnClick,
  };
}

/**
 * Returns the canonical template route key the user most recently opened
 * (e.g., "/photo-booth/holiday-memories" or "/flipbook") so gallery pages can subtly
 * highlight it with a "Last viewed" badge.
 */
export function useLastVisitedTemplate(): string | null {
  const [lastKey, setLastKey] = useState<string | null>(null);

  useEffect(() => {
    const last = readLastVisitedTemplate();
    if (last?.key) {
      setLastKey(last.key);
    }
  }, []);

  return lastKey;
}
