"use client";

import React from "react";

/**
 * Lightweight route-entry fade transition across Next.js App Router navigations.
 * Opacity-only (zero layout shift, never breaks `position: sticky` or `fixed` modals)
 * and automatically disabled when `prefers-reduced-motion: reduce` or `data-reduce-motion="true"`.
 */
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="lp-page-enter">{children}</div>;
}
