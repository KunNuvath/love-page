import { getAdminClient } from "@/src/lib/supabase-admin";
import {
  buildUserFolderKey,
  normalizeTemplateFolder,
  refreshUserTemplateTracking,
} from "@/src/lib/user-storage";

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

/** Extract all non-empty HTTP/data photo URLs from any template config. */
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
        if (
          k === "song" ||
          (k === "src" && typeof v === "string" && /\.(mp3|wav|m4a|ogg|aac)/i.test(v))
        ) {
          continue;
        }
        visit(v);
      }
    }
  };
  visit(input);
  return Array.from(urls);
}

function isMissingCol(err: { message?: string; code?: string } | null): boolean {
  return Boolean(
    err &&
      (err.message?.includes("column") ||
        err.code === "42703" ||
        err.code === "PGRST204")
  );
}

/**
 * Insert a row into `love_pages` with owner, username (`user_name`), `template_type`,
 * `template_folder` (e.g. `scrapbook`, `love-flipbook`), `storage_folder`
 * (`users/<username>__<id>/<template_folder>`), and `photo_urls` tracking.
 * Also refreshes `user_profiles` & `user_template_folders` for instant admin visibility.
 */
export async function insertTrackedLovePage(params: {
  slug: string;
  title: string;
  message: string;
  image_url: string | null;
  template_type: TemplateType;
  template_folder?: string | null;
  storage_folder?: string | null;
  user_id?: string | null;
  user_email?: string | null;
  user_name?: string | null;
  photo_urls?: string[];
}) {
  const admin = getAdminClient();
  const photos = Array.isArray(params.photo_urls) ? params.photo_urls : [];
  const cleanName = params.user_name?.trim() || null;
  const resolvedTemplateFolder =
    params.template_folder || normalizeTemplateFolder(params.template_type, "scrapbook");
  const resolvedStorageFolder =
    params.storage_folder ||
    (params.user_id
      ? `${buildUserFolderKey(params.user_email || null, params.user_id, cleanName)}/${resolvedTemplateFolder}`
      : null);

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

  // Attempt 1: Full schema (`user_name`, `template_folder`, `storage_folder`)
  let result = await admin
    .from("love_pages")
    .insert({
      ...baseTrackedRow,
      user_name: cleanName,
      template_folder: resolvedTemplateFolder,
      storage_folder: resolvedStorageFolder,
    })
    .select("*")
    .single();

  // Attempt 2: With `user_name` only (if `template_folder`/`storage_folder` not migrated yet)
  if (result.error && isMissingCol(result.error)) {
    result = await admin
      .from("love_pages")
      .insert({ ...baseTrackedRow, user_name: cleanName })
      .select("*")
      .single();
  }

  // Attempt 3: Base tracked row without `user_name`
  if (result.error && isMissingCol(result.error)) {
    result = await admin
      .from("love_pages")
      .insert(baseTrackedRow)
      .select("*")
      .single();
  }

  // Attempt 4: Minimal legacy row
  if (result.error && isMissingCol(result.error)) {
    result = await admin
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

  // Refresh user's template folder summary (bounded to 1.8s so save never times out)
  if (!result.error && params.user_id) {
    await Promise.race([
      refreshUserTemplateTracking({
        userId: params.user_id,
        email: params.user_email || null,
        username: cleanName,
      }).catch(() => {}),
      new Promise((resolve) => setTimeout(resolve, 1800)),
    ]);
  }

  return result;
}

/**
 * Update a row in `love_pages` along with updated `photo_urls`, `photo_count`,
 * `user_name`, `template_folder`, and `storage_folder`, then refresh user template summary.
 */
export async function updateTrackedLovePage(params: {
  slug: string;
  title: string;
  message: string;
  image_url: string | null;
  template_type?: string | null;
  template_folder?: string | null;
  storage_folder?: string | null;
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

  const withNamePatch: Record<string, unknown> = cleanName
    ? { ...basePatch, user_name: cleanName }
    : { ...basePatch };

  const richPatch: Record<string, unknown> = { ...withNamePatch };
  const tplFolder =
    params.template_folder ||
    (params.template_type ? normalizeTemplateFolder(params.template_type, "scrapbook") : null);
  if (tplFolder) richPatch.template_folder = tplFolder;
  if (params.storage_folder) {
    richPatch.storage_folder = params.storage_folder;
  } else if (params.user_id && tplFolder) {
    richPatch.storage_folder = `${buildUserFolderKey(
      params.user_email || null,
      params.user_id,
      cleanName
    )}/${tplFolder}`;
  }

  let res = await admin.from("love_pages").update(richPatch).eq("slug", params.slug);

  if (res.error && isMissingCol(res.error)) {
    res = await admin.from("love_pages").update(withNamePatch).eq("slug", params.slug);
  }
  if (res.error && isMissingCol(res.error)) {
    res = await admin.from("love_pages").update(basePatch).eq("slug", params.slug);
  }
  if (res.error && isMissingCol(res.error)) {
    res = await admin
      .from("love_pages")
      .update({
        title: params.title,
        message: params.message,
        image_url: params.image_url,
        updated_at: new Date().toISOString(),
      })
      .eq("slug", params.slug);
  }

  if (!res.error && params.user_id) {
    await Promise.race([
      refreshUserTemplateTracking({
        userId: params.user_id,
        email: params.user_email || null,
        username: cleanName,
      }).catch(() => {}),
      new Promise((resolve) => setTimeout(resolve, 1800)),
    ]);
  }

  return res;
}

/** Record an uploaded photo/media file in `user_uploads` (non-blocking, best-effort). */
export async function recordUserUpload(params: {
  user_id?: string | null;
  user_email?: string | null;
  user_name?: string | null;
  template_type?: string | null;
  template_folder?: string | null;
  storage_folder?: string | null;
  slot_name?: string | null;
  file_url: string;
  storage_path?: string | null;
  mime_type?: string | null;
  file_size?: number | null;
}) {
  try {
    const admin = getAdminClient();
    const rawType = params.template_type || "unknown";
    const resolvedTemplateFolder =
      params.template_folder ||
      (rawType !== "unknown" ? normalizeTemplateFolder(rawType, "general") : "general");
    const cleanName = params.user_name?.trim() || null;
    const resolvedStorageFolder =
      params.storage_folder ||
      (params.user_id
        ? `${buildUserFolderKey(params.user_email || null, params.user_id, cleanName)}/${resolvedTemplateFolder}`
        : null);

    const baseRow = {
      user_id: params.user_id || null,
      user_email: params.user_email || null,
      template_type: rawType,
      slot_name: params.slot_name || null,
      file_url: params.file_url,
      storage_path: params.storage_path || null,
      mime_type: params.mime_type || null,
      file_size: params.file_size ?? null,
    };

    const withNameRow: Record<string, unknown> = cleanName
      ? { ...baseRow, user_name: cleanName }
      : { ...baseRow };

    const richRow: Record<string, unknown> = {
      ...withNameRow,
      template_folder: resolvedTemplateFolder,
      storage_folder: resolvedStorageFolder,
    };

    let res = await admin.from("user_uploads").insert(richRow);
    if (res.error && isMissingCol(res.error)) {
      res = await admin.from("user_uploads").insert(withNameRow);
    }
    if (res.error && isMissingCol(res.error)) {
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

    if (res.error && cleanName && isMissingCol(res.error)) {
      await admin
        .from("payments")
        .upsert(baseRow, { onConflict: "transaction_id" });
    }
  } catch (err) {
    console.warn("recordPayment skipped:", err);
  }
}
