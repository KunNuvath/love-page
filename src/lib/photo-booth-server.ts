import type { LovePage } from "@/src/lib/supabase";
import { getCachedLovePageBySlug } from "@/src/lib/page-cache";
import {
  getPhotoBoothTemplate,
  sanitizePhotoBoothPayload,
  type PhotoBoothTemplate,
  type StoredPhotoBooth,
} from "@/src/lib/photo-booth";

export interface LoadedPhotoBooth {
  page: LovePage;
  template: PhotoBoothTemplate;
  data: StoredPhotoBooth;
}

export async function loadPhotoBooth(slug: string): Promise<LoadedPhotoBooth | null> {
  if (!/^[a-z0-9]{4,16}$/.test(slug)) return null;
  const page = await getCachedLovePageBySlug(slug);
  if (!page) return null;

  let parsed: Record<string, unknown> | null = null;
  try {
    parsed = JSON.parse(page.message);
  } catch {
    return null;
  }
  if (!parsed || parsed.type !== "photo-booth") return null;

  const sanitized = sanitizePhotoBoothPayload(parsed);
  if (!sanitized) return null;

  const template = getPhotoBoothTemplate(sanitized.templateId);
  if (!template) return null;

  return { page, template, data: sanitized };
}
