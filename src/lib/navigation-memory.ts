"use client";

import { useEffect, useState } from "react";

const ORIGIN_KEY = "lovepage_nav_origin_v1";
const LAST_TEMPLATE_KEY = "lovepage_last_template_v1";
const RETURNING_FLAG_KEY = "lovepage_returning_from_tpl_v1";
const SCROLL_PREFIX = "lovepage_flow_scroll_v1:";

export interface NavOrigin {
  href: string;
  pathname: string;
  label: string;
  updatedAt: number;
}

export interface LastVisitedTemplate {
  /** Normalized route key matching card hrefs, e.g. "/photo-booth/holiday-memories", "/flipbook", "/holiday-cards/happy-holidays" */
  key: string;
  visitedAt: number;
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
  return "Templates";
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
 * Returns a canonical template key for any editor route (excluding public read-only share links),
 * or null if the pathname is not a template editor.
 */
export function getTemplateEditorKey(pathname: string): string | null {
  if (!pathname) return null;

  // Classic & 3D Book editors
  if (pathname === "/scrapbook") return "/scrapbook";
  if (pathname === "/book" || pathname === "/little-book") return "/book";
  if (pathname === "/adventure") return "/adventure";
  if (pathname === "/album") return "/album";
  if (pathname === "/flipbook") return "/flipbook";
  if (pathname === "/love-story") return "/love-story";
  if (pathname === "/anniversary") return "/anniversary";
  if (pathname === "/ten-things") return "/ten-things";

  // Photo Booth editor: /photo-booth/<template> (exclude /photo-booth/s/<slug>)
  if (
    pathname.startsWith("/photo-booth/") &&
    !pathname.startsWith("/photo-booth/s/")
  ) {
    return pathname.replace(/\/+$/, "");
  }

  // 3D Holiday Card editor: /holiday-cards/<template> (exclude /holiday-cards/s/<slug>)
  if (
    pathname.startsWith("/holiday-cards/") &&
    !pathname.startsWith("/holiday-cards/s/")
  ) {
    return pathname.replace(/\/+$/, "");
  }

  return null;
}

export function recordBrowseOrigin(pathname: string, search = ""): void {
  if (typeof window === "undefined" || !isBrowseRoute(pathname)) return;
  const href = `${pathname}${search}`;
  const origin: NavOrigin = {
    href,
    pathname,
    label: getBrowseRouteLabel(pathname, search),
    updatedAt: Date.now(),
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
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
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
    if (
      typeof parsed.href === "string" &&
      parsed.href.startsWith("/") &&
      typeof parsed.label === "string" &&
      parsed.label.length > 0
    ) {
      return {
        href: parsed.href,
        pathname: typeof parsed.pathname === "string" ? parsed.pathname : parsed.href.split("?")[0],
        label: parsed.label,
        updatedAt: typeof parsed.updatedAt === "number" ? parsed.updatedAt : 0,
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
 * Connected Back destination hook for every template editor.
 * Returns the exact gallery page + filter tab the user navigated from (so clicking Back
 * returns them right where they left off), falling back cleanly to the template's home gallery
 * if they opened the URL directly.
 */
export function useSmartBack(fallbackHref: string, fallbackLabel: string) {
  const [target, setTarget] = useState<{ href: string; label: string }>({
    href: fallbackHref,
    label: fallbackLabel,
  });

  useEffect(() => {
    const origin = readNavOrigin();
    if (origin && origin.href) {
      setTarget({ href: origin.href, label: origin.label });
    }
  }, [fallbackHref, fallbackLabel]);

  return {
    href: target.href,
    label: target.label,
    onReturnClick: markReturningFromTemplate,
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
