import type { LovePage } from "@/src/lib/supabase";
import { getCachedLovePageBySlug } from "@/src/lib/page-cache";
import {
  getHolidayCardTemplate,
  sanitizeHolidayCardPayload,
  type HolidayCardTemplate,
  type StoredHolidayCard,
} from "@/src/lib/holiday-card";

export interface LoadedHolidayCard {
  page: LovePage;
  template: HolidayCardTemplate;
  data: StoredHolidayCard;
}

export async function loadHolidayCard(
  slug: string
): Promise<LoadedHolidayCard | null> {
  if (!/^[a-z0-9]{4,16}$/.test(slug)) return null;
  const page = await getCachedLovePageBySlug(slug);
  if (!page) return null;

  let parsed: Record<string, unknown> | null = null;
  try {
    parsed = JSON.parse(page.message);
  } catch {
    return null;
  }
  if (!parsed || parsed.type !== "holiday-card") return null;

  const sanitized = sanitizeHolidayCardPayload(parsed);
  if (!sanitized) return null;

  const template = getHolidayCardTemplate(sanitized.templateId);
  if (!template) return null;

  return { page, template, data: sanitized };
}
