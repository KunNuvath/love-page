import type { User } from "@supabase/supabase-js";

/**
 * Master switch for payments. Set to `false` while all templates are 100% free
 * (ABA PayWay backend files remain dormant so payments can be re-enabled later).
 */
export const PAYMENTS_ENABLED = false;

export interface PremiumTemplate {
  id: string;
  name: string;
  price: string;
  href: string;
}

export const PREMIUM_TEMPLATES: Record<string, PremiumTemplate> = {
  "adventure-scrapbook": {
    id: "adventure-scrapbook",
    name: "Our Little Adventure",
    price: process.env.NEXT_PUBLIC_PREMIUM_PRICE || "$4.99",
    href: "/adventure",
  },
  "family-album": {
    id: "family-album",
    name: "Scrapbook Album (9-Page Flip Album)",
    price: process.env.NEXT_PUBLIC_PREMIUM_PRICE || "$4.99",
    href: "/album",
  },
  "love-flipbook": {
    id: "love-flipbook",
    name: "Love Flipbook (16-Page Leather Scrapbook)",
    price: "$9.99",
    href: "/flipbook",
  },
  "love-story": {
    id: "love-story",
    name: "Love Story",
    price: "$5.99",
    href: "/love-story",
  },
  "anniversary-velvet": {
    id: "anniversary-velvet",
    name: "1 Year With You (Velvet Flipbook)",
    price: "$7.99",
    href: "/anniversary",
  },
  "ten-things": {
    id: "ten-things",
    name: "10 Things I Love About You (3D Flipbook)",
    price: "$6.00",
    href: "/ten-things",
  },
};

export function getUnlockedTemplates(
  user: Pick<User, "app_metadata" | "user_metadata"> | null | undefined
): string[] {
  // Prefer server-only `app_metadata.unlocked_templates` (cannot be tampered with by clients).
  const appList = Array.isArray(user?.app_metadata?.unlocked_templates)
    ? user.app_metadata.unlocked_templates
    : [];
  return Array.from(new Set(appList)).filter((x): x is string => typeof x === "string");
}

export function hasTemplateAccess(
  user: Pick<User, "app_metadata" | "user_metadata" | "id"> | null | undefined,
  templateId: string
): boolean {
  if (!PAYMENTS_ENABLED) return true;
  if (!user) return false;
  if (user.app_metadata?.premium_all === true) {
    return true;
  }
  if (getUnlockedTemplates(user).includes(templateId)) {
    return true;
  }
  // Short-lived per-user local cache right after checkout while JWT refreshes
  if (typeof window !== "undefined" && user.id) {
    try {
      if (localStorage.getItem(`lovepage_unlocked_${templateId}_${user.id}`) === "true") {
        return true;
      }
    } catch {}
  }
  return false;
}
