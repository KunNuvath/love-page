import { getAdminClient } from "@/src/lib/supabase-admin";

export type TemplateType =
  | "polaroid-scrapbook"
  | "little-book"
  | "adventure-scrapbook"
  | "family-album"
  | "love-flipbook"
  | "love-story"
  | "anniversary-velvet"
  | "ten-things"
  | "photo-booth"
  | `photo-booth-${string}`
  | "holiday-card"
  | `holiday-card-${string}`;

/** Extract all non-empty HTTP/data photo URLs from any of the 5 template configs. */
export function extractPhotoUrls(input: unknown): string[] {
  const urls = new Set<string>();
  const visit = (val: unknown) => {
    if (!val) return;
    if (typeof val === "string") {
      if (
        val.startsWith("http://") ||
        val.startsWith("https://") ||
        val.startsWith("/photos/") ||
        val.startsWith("/photo-booth/") ||
        val.startsWith("/holiday-cards/")
      ) {
        // Ignore audio/music URLs
        if (!/\.(mp3|wav|m4a|ogg|aac)(\?|$)/i.test(val)) {
          urls.add(val);
        }
      }
      return;
    }
    if (Array.isArray(val)) {
      for (const item of val) visit(item);
      return;
    }
    if (typeof val === "object") {
      for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
        if (k === "song" || k === "src" && typeof v === "string" && /\.(mp3|wav|m4a|ogg|aac)/i.test(v)) {
          continue;
        }
        visit(v);
      }
    }
  };
  visit(input);
  return Array.from(urls);
}

/**
 * Insert a row into `love_pages` with owner, display name, template_type, and photo_urls tracking.
 * Gracefully falls back if optional tracking columns (`user_name`, etc.) haven't been migrated yet.
 */
export async function insertTrackedLovePage(params: {
  slug: string;
  title: string;
  message: string;
  image_url: string | null;
  template_type: TemplateType;
  user_id?: string | null;
  user_email?: string | null;
  user_name?: string | null;
  photo_urls?: string[];
}) {
  const admin = getAdminClient();
  const photos = Array.isArray(params.photo_urls) ? params.photo_urls : [];
  const cleanName = params.user_name?.trim() || null;

  const baseTrackedRow = {
    slug: params.slug,
    title: params.title,
    message: params.message,
    image_url: params.image_url,
    template_type: params.template_type,
    user_id: params.user_id || null,
    user_email: params.user_email || null,
    photo_urls: photos,
    photo_count: photos.length,
  };

  // Attempt 1: include `user_name`
  const withName = await admin
    .from("love_pages")
    .insert({ ...baseTrackedRow, user_name: cleanName })
    .select("*")
    .single();

  if (!withName.error) {
    return withName;
  }

  const isMissingCol = (err: { message?: string; code?: string } | null) =>
    Boolean(
      err &&
        (err.message?.includes("column") ||
          err.code === "42703" ||
          err.code === "PGRST204")
    );

  // Attempt 2: fallback without `user_name` if supabase_user_profiles_schema.sql hasn't been run yet
  if (isMissingCol(withName.error)) {
    const second = await admin
      .from("love_pages")
      .insert(baseTrackedRow)
      .select("*")
      .single();

    if (!second.error) {
      return second;
    }

    // Attempt 3: legacy schema fallback
    if (isMissingCol(second.error)) {
      return admin
        .from("love_pages")
        .insert({
          slug: params.slug,
          title: params.title,
          message: params.message,
          image_url: params.image_url,
        })
        .select("*")
        .single();
    }

    return second;
  }

  return withName;
}

/**
 * Update a row in `love_pages` along with updated photo_urls/photo_count and user_name.
 * Gracefully falls back if new columns aren't created yet.
 */
export async function updateTrackedLovePage(params: {
  slug: string;
  title: string;
  message: string;
  image_url: string | null;
  photo_urls?: string[];
  user_id?: string | null;
  user_email?: string | null;
  user_name?: string | null;
}) {
  const admin = getAdminClient();
  const photos = Array.isArray(params.photo_urls) ? params.photo_urls : [];
  const cleanName = params.user_name?.trim() || null;

  const basePatch: Record<string, unknown> = {
    title: params.title,
    message: params.message,
    image_url: params.image_url,
    photo_urls: photos,
    photo_count: photos.length,
    updated_at: new Date().toISOString(),
  };
  if (params.user_id) basePatch.user_id = params.user_id;
  if (params.user_email) basePatch.user_email = params.user_email;

  const withNamePatch = cleanName
    ? { ...basePatch, user_name: cleanName }
    : basePatch;

  const first = await admin
    .from("love_pages")
    .update(withNamePatch)
    .eq("slug", params.slug);

  if (!first.error) return first;

  const isMissingCol = (err: { message?: string; code?: string } | null) =>
    Boolean(
      err &&
        (err.message?.includes("column") ||
          err.code === "42703" ||
          err.code === "PGRST204")
    );

  if (isMissingCol(first.error)) {
    const second = await admin
      .from("love_pages")
      .update(basePatch)
      .eq("slug", params.slug);

    if (!second.error) return second;

    if (isMissingCol(second.error)) {
      return admin
        .from("love_pages")
        .update({
          title: params.title,
          message: params.message,
          image_url: params.image_url,
          updated_at: new Date().toISOString(),
        })
        .eq("slug", params.slug);
    }

    return second;
  }

  return first;
}

/** Record an uploaded photo/media file in `user_uploads` (non-blocking, best-effort). */
export async function recordUserUpload(params: {
  user_id?: string | null;
  user_email?: string | null;
  user_name?: string | null;
  template_type?: string | null;
  slot_name?: string | null;
  file_url: string;
  storage_path?: string | null;
  mime_type?: string | null;
  file_size?: number | null;
}) {
  try {
    const admin = getAdminClient();
    const baseRow = {
      user_id: params.user_id || null,
      user_email: params.user_email || null,
      template_type: params.template_type || "unknown",
      slot_name: params.slot_name || null,
      file_url: params.file_url,
      storage_path: params.storage_path || null,
      mime_type: params.mime_type || null,
      file_size: params.file_size ?? null,
    };
    const cleanName = params.user_name?.trim() || null;
    const insertRow: Record<string, unknown> = cleanName
      ? { ...baseRow, user_name: cleanName }
      : baseRow;

    const res = await admin.from("user_uploads").insert(insertRow);

    if (
      res.error &&
      cleanName &&
      (res.error.message?.includes("column") ||
        res.error.code === "42703" ||
        res.error.code === "PGRST204")
    ) {
      await admin.from("user_uploads").insert(baseRow);
    }
  } catch (err) {
    console.warn("recordUserUpload skipped:", err);
  }
}

/** Record a Paddle/ABA payment or VIP unlock in `payments` (non-blocking, best-effort). */
export async function recordPayment(params: {
  user_id?: string | null;
  user_email?: string | null;
  user_name?: string | null;
  template_id: string;
  provider: "aba_payway" | "paddle" | "vip_code";
  transaction_id?: string | null;
  amount: number;
  currency?: string;
  status?: string;
  metadata?: Record<string, unknown>;
}) {
  try {
    const admin = getAdminClient();
    const baseRow = {
      user_id: params.user_id || null,
      user_email: params.user_email || null,
      template_id: params.template_id,
      provider: params.provider,
      transaction_id:
        params.transaction_id ||
        `${params.provider}_${params.user_id || "anon"}_${Date.now()}`,
      amount: params.amount,
      currency: (params.currency || "USD").toUpperCase(),
      status: params.status || "completed",
      metadata: params.metadata || {},
    };
    const cleanName = params.user_name?.trim() || null;
    const upsertRow: Record<string, unknown> = cleanName
      ? { ...baseRow, user_name: cleanName }
      : baseRow;

    const res = await admin
      .from("payments")
      .upsert(upsertRow, { onConflict: "transaction_id" });

    if (
      res.error &&
      cleanName &&
      (res.error.message?.includes("column") ||
        res.error.code === "42703" ||
        res.error.code === "PGRST204")
    ) {
      await admin
        .from("payments")
        .upsert(baseRow, { onConflict: "transaction_id" });
    }
  } catch (err) {
    console.warn("recordPayment skipped:", err);
  }
}
