import { getAdminClient } from "@/src/lib/supabase-admin";
import { recordUserUpload } from "@/src/lib/db-tracking";
import type { RequestOwner } from "@/src/lib/server-auth";

export const STORAGE_BUCKET = "love-page-images";

/**
 * Convert a user's display name / username into a clean, URL- and S3-safe folder slug.
 * Example: `Sokha Chan` -> `sokha-chan`, `Trupthi` -> `trupthi`
 */
export function sanitizeNameSlug(name: string | null | undefined): string {
  if (!name) return "";
  return name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
}

/**
 * Extract a clean slug from the local part of an email address (before `@`).
 * Used as fallback only when a user has not yet entered a username or used non-Latin characters.
 * Example: `trupthi7002@gmail.com` -> `trupthi7002`
 */
export function sanitizeEmailLocalSlug(email: string | null | undefined): string {
  if (!email) return "";
  const local = email.split("@")[0] || email;
  return local
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
}

/**
 * Legacy full-email slug helper (kept for migrating pre-username folders non-destructively).
 * Example: `alice.nguyen@gmail.com` -> `alice-nguyen-gmail-com`
 */
export function sanitizeEmailSlug(email: string | null | undefined): string {
  if (!email) return "user";
  const slug = email
    .toLowerCase()
    .replace(/@/g, "-")
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
  return slug || "user";
}

export function getShortUserKey(userId: string): string {
  return userId.replace(/[^a-z0-9]/gi, "").slice(0, 8).toLowerCase() || "user0000";
}

/**
 * Canonical, guaranteed-unique personal storage folder for a signed-in user,
 * named directly after the USERNAME they set (with an 8-char user ID suffix so
 * two different users who pick the same username never collide).
 *
 * Examples:
 * - Username `"Trupthi"` -> `users/trupthi__9e82b75a`
 * - Username `"Sokha Chan"` -> `users/sokha-chan__a8f31c2e`
 * - Before setting username (`trupthi7002@gmail.com`) -> `users/trupthi7002__9e82b75a`
 */
export function buildUserFolderKey(
  email: string | null | undefined,
  userId: string,
  username?: string | null
): string {
  const shortKey = getShortUserKey(userId);
  const baseSlug =
    sanitizeNameSlug(username) ||
    sanitizeEmailLocalSlug(email) ||
    sanitizeEmailSlug(email) ||
    "user";
  return `users/${baseSlug}__${shortKey}`;
}

/** Extract username/display name from a Supabase Auth user object and build their username folder. */
export function buildUserFolderFromUser(user: {
  id: string;
  email?: string | null;
  user_metadata?: Record<string, unknown> | null;
}): string {
  const meta = user.user_metadata || {};
  const candidates = [meta.username, meta.display_name, meta.full_name, meta.name];
  let username = "";
  for (const c of candidates) {
    if (typeof c === "string" && c.trim().length > 0) {
      username = c.trim();
      break;
    }
  }
  return buildUserFolderKey(user.email, user.id, username);
}

/**
 * Map every template identifier to its clean, human-readable folder name inside
 * the user's username folder (`users/<username>__<id>/<templateFolder>/`):
 *
 * - `polaroid-scrapbook` / `scrapbook`      -> `scrapbook`
 * - `little-book`                           -> `little-book`
 * - `adventure-scrapbook` / `adventure`     -> `adventure-scrapbook`
 * - `family-album` / `scrapbook-album`      -> `scrapbook-album`
 * - `love-flipbook` / `flipbook`            -> `love-flipbook`
 * - `love-story`                            -> `love-story`
 * - `anniversary-velvet` / `anniversary`    -> `anniversary-flipbook`
 * - `ten-things`                            -> `ten-things`
 * - `photo-booth-<strip>`                   -> `photo-booth/<strip>`
 * - `holiday-card-<card>`                   -> `holiday-cards/<card>`
 * - `custom-music`                          -> `custom-music`
 */
export function normalizeTemplateFolder(
  templateType: string | null | undefined,
  fallback = "general"
): string {
  const raw = (templateType || "").trim().toLowerCase();
  if (!raw) return fallback;

  switch (raw) {
    case "polaroid-scrapbook":
    case "scrapbook":
      return "scrapbook";
    case "little-book":
    case "book":
      return "little-book";
    case "adventure-scrapbook":
    case "adventure":
      return "adventure-scrapbook";
    case "family-album":
    case "scrapbook-album":
    case "album":
      return "scrapbook-album";
    case "love-flipbook":
    case "flipbook":
      return "love-flipbook";
    case "love-story":
      return "love-story";
    case "anniversary-velvet":
    case "anniversary-flipbook":
    case "anniversary":
      return "anniversary-flipbook";
    case "ten-things":
      return "ten-things";
    case "photo-booth":
      return "photo-booth";
    case "holiday-card":
    case "holiday-cards":
      return "holiday-cards";
    case "custom-music":
    case "music":
      return "custom-music";
  }

  // Nest individual photo booth strips neatly inside `photo-booth/<strip-id>`
  if (raw.startsWith("photo-booth-") && raw.length > "photo-booth-".length) {
    const strip = raw
      .slice("photo-booth-".length)
      .replace(/[^a-z0-9_-]/g, "");
    if (strip) return `photo-booth/${strip}`;
  }

  // Nest individual 3D holiday cards neatly inside `holiday-cards/<card-id>`
  if (raw.startsWith("holiday-card-") && raw.length > "holiday-card-".length) {
    const card = raw
      .slice("holiday-card-".length)
      .replace(/[^a-z0-9_-]/g, "");
    if (card) return `holiday-cards/${card}`;
  }

  // Allow safe nested paths like `photo-booth/denim-lace` while blocking traversal
  const segments = raw
    .split("/")
    .map((s) => s.replace(/[^a-z0-9_-]/g, ""))
    .filter((s) => s.length > 0 && s !== "." && s !== "..");

  return segments.length > 0 ? segments.join("/") : fallback;
}

/**
 * Extract the bucket-relative storage path from a Supabase public Storage URL.
 * Returns null if the URL does not belong to our `love-page-images` bucket.
 */
export function extractStoragePathFromUrl(url: string): string | null {
  const marker = `/storage/v1/object/public/${STORAGE_BUCKET}/`;
  const idx = url.indexOf(marker);
  if (idx === -1) return null;
  const rest = url.slice(idx + marker.length).split("?")[0];
  try {
    return decodeURIComponent(rest);
  } catch {
    return rest;
  }
}

export interface UserTemplateFolderSummary {
  templateFolder: string;
  fullStoragePath: string;
  templateTypes: string[];
  pagesCount: number;
  photosCount: number;
  pageSlugs: string[];
  firstUsedAt: string;
  lastUsedAt: string;
}

function isMissingRelationOrColumn(err: { message?: string; code?: string } | null): boolean {
  if (!err) return false;
  return (
    err.code === "42703" ||
    err.code === "42P01" ||
    err.code === "PGRST204" ||
    err.code === "PGRST205" ||
    Boolean(err.message?.includes("column")) ||
    Boolean(err.message?.includes("relation")) ||
    Boolean(err.message?.includes("schema cache"))
  );
}

/**
 * Aggregate all templates and uploads owned by a user, and persist a crystal-clear
 * breakdown into:
 * 1. `public.user_profiles` (`storage_folder`, `distinct_templates_count`, `templates_used`,
 *    `template_folders`, `total_pages_created`, `total_photos_uploaded`, `template_breakdown`)
 * 2. `public.user_template_folders` (1 row per `User × Template Folder` for instant filtering)
 * 3. Supabase Storage `users/<username>__<id>/_account.json` & `users/_by-name/<username>__<id>.json`
 */
export async function refreshUserTemplateTracking(params: {
  userId: string;
  email: string | null;
  username?: string | null;
}): Promise<{
  folder: string;
  distinctTemplatesCount: number;
  templatesUsed: string[];
  totalPagesCreated: number;
  totalPhotosUploaded: number;
}> {
  const admin = getAdminClient();
  const cleanName = (params.username || "").trim().replace(/\s+/g, " ").slice(0, 60);
  const folder = buildUserFolderKey(params.email, params.userId, cleanName);
  const now = new Date().toISOString();

  type BucketAgg = {
    templateTypes: Set<string>;
    pagesCount: number;
    photosCount: number;
    pageSlugs: string[];
    firstUsedAt: string;
    lastUsedAt: string;
  };
  const byFolder = new Map<string, BucketAgg>();

  const ensureBucket = (tplFolder: string, ts: string): BucketAgg => {
    let b = byFolder.get(tplFolder);
    if (!b) {
      b = {
        templateTypes: new Set<string>(),
        pagesCount: 0,
        photosCount: 0,
        pageSlugs: [],
        firstUsedAt: ts,
        lastUsedAt: ts,
      };
      byFolder.set(tplFolder, b);
    } else {
      if (ts < b.firstUsedAt) b.firstUsedAt = ts;
      if (ts > b.lastUsedAt) b.lastUsedAt = ts;
    }
    return b;
  };

  let totalPagesCreated = 0;
  let totalPhotosUploaded = 0;

  // 1. Gather saved pages from `love_pages`
  try {
    const { data: pages } = await admin
      .from("love_pages")
      .select("slug, template_type, photo_count, created_at, updated_at")
      .eq("user_id", params.userId)
      .order("created_at", { ascending: false });

    for (const p of pages || []) {
      totalPagesCreated += 1;
      const rawType =
        typeof p.template_type === "string" && p.template_type
          ? p.template_type
          : "polaroid-scrapbook";
      const tplFolder = normalizeTemplateFolder(rawType, "scrapbook");
      const ts = (p.updated_at || p.created_at || now) as string;
      const b = ensureBucket(tplFolder, ts);
      b.templateTypes.add(rawType);
      b.pagesCount += 1;
      if (typeof p.slug === "string" && p.slug && !b.pageSlugs.includes(p.slug)) {
        b.pageSlugs.push(p.slug);
      }
    }
  } catch (err) {
    console.warn("refreshUserTemplateTracking love_pages read skipped:", err);
  }

  // 2. Gather uploaded files from `user_uploads`
  try {
    const { data: uploads } = await admin
      .from("user_uploads")
      .select("template_type, created_at")
      .eq("user_id", params.userId);

    for (const u of uploads || []) {
      totalPhotosUploaded += 1;
      const rawType =
        typeof u.template_type === "string" && u.template_type
          ? u.template_type
          : "general";
      if (rawType === "unknown" || rawType === "general") continue;
      const tplFolder = normalizeTemplateFolder(rawType, "general");
      if (tplFolder === "general") continue;
      const ts = ((u as { created_at?: string }).created_at || now) as string;
      const b = ensureBucket(tplFolder, ts);
      b.templateTypes.add(rawType);
      b.photosCount += 1;
    }
  } catch (err) {
    console.warn("refreshUserTemplateTracking user_uploads read skipped:", err);
  }

  const summaries: UserTemplateFolderSummary[] = Array.from(byFolder.entries())
    .sort((a, b) => (a[1].lastUsedAt < b[1].lastUsedAt ? 1 : -1))
    .map(([templateFolder, agg]) => ({
      templateFolder,
      fullStoragePath: `${folder}/${templateFolder}`,
      templateTypes: Array.from(agg.templateTypes),
      pagesCount: agg.pagesCount,
      photosCount: agg.photosCount,
      pageSlugs: agg.pageSlugs,
      firstUsedAt: agg.firstUsedAt,
      lastUsedAt: agg.lastUsedAt,
    }));

  const templatesUsed = summaries.map((s) => s.templateFolder);
  const templateFolders = summaries.map((s) => s.fullStoragePath);
  const distinctTemplatesCount = summaries.length;
  const lastTemplateUsed = summaries[0]?.templateFolder || null;
  const lastActiveAt = summaries[0]?.lastUsedAt || now;

  const templateBreakdown: Record<
    string,
    {
      folder: string;
      pages: number;
      photos: number;
      slugs: string[];
      lastUsedAt: string;
    }
  > = {};
  for (const s of summaries) {
    templateBreakdown[s.templateFolder] = {
      folder: s.fullStoragePath,
      pages: s.pagesCount,
      photos: s.photosCount,
      slugs: s.pageSlugs,
      lastUsedAt: s.lastUsedAt,
    };
  }

  // 3. Upsert `public.user_profiles` (full summary columns -> fallback to base columns)
  try {
    const richProfile: Record<string, unknown> = {
      user_id: params.userId,
      email: params.email || null,
      storage_folder: folder,
      distinct_templates_count: distinctTemplatesCount,
      templates_used: templatesUsed,
      template_folders: templateFolders,
      total_pages_created: totalPagesCreated,
      total_photos_uploaded: totalPhotosUploaded,
      template_breakdown: templateBreakdown,
      last_template_used: lastTemplateUsed,
      last_active_at: lastActiveAt,
      updated_at: now,
    };
    if (cleanName) {
      richProfile.username = cleanName;
      richProfile.display_name = cleanName;
    }

    const first = await admin
      .from("user_profiles")
      .upsert(richProfile, { onConflict: "user_id" });

    if (first.error && isMissingRelationOrColumn(first.error)) {
      const midProfile: Record<string, unknown> = {
        user_id: params.userId,
        email: params.email || null,
        storage_folder: folder,
        updated_at: now,
      };
      if (cleanName) {
        midProfile.username = cleanName;
        midProfile.display_name = cleanName;
      }
      const second = await admin
        .from("user_profiles")
        .upsert(midProfile, { onConflict: "user_id" });

      if (second.error && isMissingRelationOrColumn(second.error)) {
        const legacyProfile: Record<string, unknown> = {
          user_id: params.userId,
          email: params.email || null,
          storage_folder: folder,
          updated_at: now,
        };
        if (cleanName) {
          legacyProfile.display_name = cleanName;
        }
        await admin
          .from("user_profiles")
          .upsert(legacyProfile, { onConflict: "user_id" });
      }
    }
  } catch (err) {
    console.warn("refreshUserTemplateTracking user_profiles upsert skipped:", err);
  }

  // 4. Upsert `public.user_template_folders` (1 row per User × Template Folder)
  if (summaries.length > 0) {
    try {
      const folderRows = summaries.map((s) => ({
        user_id: params.userId,
        username: cleanName || sanitizeEmailLocalSlug(params.email) || "member",
        user_email: params.email || null,
        user_folder: folder,
        template_folder: s.templateFolder,
        full_storage_path: s.fullStoragePath,
        template_types: s.templateTypes,
        pages_count: s.pagesCount,
        photos_count: s.photosCount,
        page_slugs: s.pageSlugs,
        first_used_at: s.firstUsedAt,
        last_used_at: s.lastUsedAt,
        updated_at: now,
      }));
      await admin
        .from("user_template_folders")
        .upsert(folderRows, { onConflict: "user_id,template_folder" });
    } catch {
      // Table may not exist yet before SQL migration is run
    }
  }

  // 5. Write Storage `_account.json` inside `users/<username>__<id>/_account.json`
  //    AND lookup pointer `users/_by-name/<username>__<id>.json`
  try {
    const manifest = JSON.stringify(
      {
        userId: params.userId,
        username: cleanName || null,
        displayName: cleanName || null,
        email: params.email || null,
        folder,
        distinctTemplatesCount,
        totalPagesCreated,
        totalPhotosUploaded,
        templatesUsed,
        templateFolders: summaries,
        updatedAt: now,
      },
      null,
      2
    );
    const buf = Buffer.from(manifest, "utf8");

    await admin.storage.from(STORAGE_BUCKET).upload(`${folder}/_account.json`, buf, {
      contentType: "application/json",
      cacheControl: "60",
      upsert: true,
    });

    if (cleanName) {
      const shortKey = getShortUserKey(params.userId);
      const nameSlug = sanitizeNameSlug(cleanName) || "member";
      await admin.storage
        .from(STORAGE_BUCKET)
        .upload(`users/_by-name/${nameSlug}__${shortKey}.json`, buf, {
          contentType: "application/json",
          cacheControl: "60",
          upsert: true,
        })
        .catch(() => {});
    }
  } catch (err) {
    console.warn("refreshUserTemplateTracking storage manifest skipped:", err);
  }

  return {
    folder,
    distinctTemplatesCount,
    templatesUsed,
    totalPagesCreated,
    totalPhotosUploaded,
  };
}

/**
 * Create (or refresh) the signed-in user's dedicated username folder in Supabase Storage.
 * Writes `users/<username>__<key>/_account.json` and syncs their template usage summary.
 */
export async function ensureUserStorageFolder(user: {
  id: string;
  email?: string | null;
  user_metadata?: Record<string, unknown> | null;
}): Promise<{ folder: string; created: boolean }> {
  const displayName =
    (typeof user.user_metadata?.username === "string" &&
      user.user_metadata.username.trim()) ||
    (typeof user.user_metadata?.display_name === "string" &&
      user.user_metadata.display_name.trim()) ||
    (typeof user.user_metadata?.full_name === "string" &&
      user.user_metadata.full_name.trim()) ||
    (typeof user.user_metadata?.name === "string" &&
      user.user_metadata.name.trim()) ||
    "";

  const folder = buildUserFolderKey(user.email, user.id, displayName);

  try {
    await refreshUserTemplateTracking({
      userId: user.id,
      email: user.email || null,
      username: displayName || null,
    });
    return { folder, created: true };
  } catch (err) {
    console.warn("ensureUserStorageFolder skipped:", err);
    return { folder, created: false };
  }
}

/**
 * Non-destructively copy a photo already in `love-page-images` (e.g. from `guests/...`
 * or from a pre-username `users/<old-email>__<key>/...` folder) into the user's current
 * username + template folder (`users/<username>__<key>/<templateFolder>/<file>`).
 * Never deletes the source object so existing shared URLs never break.
 */
async function copyBucketPhotoToUserTemplateFolder(params: {
  sourceStoragePath: string;
  userFolder: string;
  templateType: string;
  templateFolder: string;
  userId: string;
  userEmail: string;
  userName?: string | null;
  recordUpload?: boolean;
}): Promise<{ publicUrl: string; storagePath: string } | null> {
  const admin = getAdminClient();
  const baseName = params.sourceStoragePath.split("/").pop();
  if (!baseName) return null;

  const destPath = `${params.userFolder}/${params.templateFolder}/${baseName}`;
  if (params.sourceStoragePath === destPath) {
    const { data } = admin.storage.from(STORAGE_BUCKET).getPublicUrl(destPath);
    return data?.publicUrl ? { publicUrl: data.publicUrl, storagePath: destPath } : null;
  }

  try {
    const { error: copyErr } = await admin.storage
      .from(STORAGE_BUCKET)
      .copy(params.sourceStoragePath, destPath);

    // If copy failed for any reason other than already existing, fall back to download + upsert
    if (copyErr && !/already exists|duplicate/i.test(copyErr.message || "")) {
      const { data: blob, error: dlErr } = await admin.storage
        .from(STORAGE_BUCKET)
        .download(params.sourceStoragePath);
      if (dlErr || !blob) return null;
      const buf = Buffer.from(await blob.arrayBuffer());
      const { error: upErr } = await admin.storage
        .from(STORAGE_BUCKET)
        .upload(destPath, buf, {
          contentType: blob.type || "image/jpeg",
          cacheControl: "31536000",
          upsert: true,
        });
      if (upErr) return null;
    }

    const { data } = admin.storage.from(STORAGE_BUCKET).getPublicUrl(destPath);
    if (!data?.publicUrl) return null;

    if (params.recordUpload) {
      await recordUserUpload({
        user_id: params.userId,
        user_email: params.userEmail,
        user_name: params.userName || null,
        template_type: params.templateType,
        template_folder: params.templateFolder,
        storage_folder: `${params.userFolder}/${params.templateFolder}`,
        slot_name: "synced-to-username-folder",
        file_url: data.publicUrl,
        storage_path: destPath,
      });
    }

    return { publicUrl: data.publicUrl, storagePath: destPath };
  } catch (err) {
    console.warn("copyBucketPhotoToUserTemplateFolder skipped:", err);
    return null;
  }
}

/**
 * Sync a user's confirmed username across:
 * 1. `love_pages`, `user_uploads`, and `payments` (`user_name`, `template_folder`, `storage_folder`)
 * 2. Non-destructively mirrors any previously saved template folders & photos into
 *    `users/<username>__<key>/<templateFolder>/` so every template the user ever used
 *    appears directly inside their username folder in Supabase Storage
 * 3. `public.user_profiles`, `public.user_template_folders`, & `_account.json`
 */
export async function syncUserProfileToDatabase(params: {
  userId: string;
  email: string | null;
  displayName: string;
  previousDisplayName?: string | null;
}): Promise<{ folder: string }> {
  const admin = getAdminClient();
  const cleanName = params.displayName.trim().replace(/\s+/g, " ").slice(0, 60);
  const folder = buildUserFolderKey(params.email, params.userId, cleanName);

  // 1. Backfill `user_name` across `love_pages`, `user_uploads`, and `payments`
  try {
    await admin
      .from("love_pages")
      .update({ user_name: cleanName })
      .eq("user_id", params.userId);
  } catch {}

  try {
    await admin
      .from("user_uploads")
      .update({ user_name: cleanName })
      .eq("user_id", params.userId);
  } catch {}

  try {
    await admin
      .from("payments")
      .update({ user_name: cleanName })
      .eq("user_id", params.userId);
  } catch {}

  // 2. Mirror existing saved templates & bucket photos into `users/<username>__<key>/<templateFolder>/`
  //    so all historical templates used by this user appear cleanly inside their username folder!
  try {
    const { data: pages } = await admin
      .from("love_pages")
      .select("slug, title, template_type, photo_urls, created_at")
      .eq("user_id", params.userId)
      .order("created_at", { ascending: false })
      .limit(40);

    let copiedCount = 0;
    for (const page of pages || []) {
      const rawType =
        (typeof page.template_type === "string" && page.template_type) ||
        "polaroid-scrapbook";
      const templateFolder = normalizeTemplateFolder(rawType, "scrapbook");
      const fullTemplateDir = `${folder}/${templateFolder}`;
      const photoUrls = Array.isArray(page.photo_urls)
        ? (page.photo_urls as unknown[]).filter(
            (u): u is string => typeof u === "string" && u.length > 0
          )
        : [];

      // Copy up to 48 bucket photos per profile sync so serverless execution stays fast
      const migratedUrls: string[] = [];
      for (const url of photoUrls) {
        const srcPath = extractStoragePathFromUrl(url);
        if (
          srcPath &&
          !srcPath.startsWith(`${fullTemplateDir}/`) &&
          copiedCount < 48
        ) {
          copiedCount += 1;
          const copied = await copyBucketPhotoToUserTemplateFolder({
            sourceStoragePath: srcPath,
            userFolder: folder,
            templateType: rawType,
            templateFolder,
            userId: params.userId,
            userEmail: params.email || params.userId,
            userName: cleanName,
            recordUpload: false,
          });
          migratedUrls.push(copied?.publicUrl || url);
        } else {
          migratedUrls.push(url);
        }
      }

      // Ensure `<usernameFolder>/<templateFolder>/_pages/<slug>.json` exists for every template used
      const manifestPath = `${fullTemplateDir}/_pages/${page.slug}.json`;
      const manifest = JSON.stringify(
        {
          slug: page.slug,
          title: page.title || rawType,
          templateType: rawType,
          templateFolder,
          ownerFolder: folder,
          ownerName: cleanName,
          ownerEmail: params.email || params.userId,
          userId: params.userId,
          photoCount: migratedUrls.length,
          photoUrls: migratedUrls,
          syncedAt: new Date().toISOString(),
        },
        null,
        2
      );
      await admin.storage
        .from(STORAGE_BUCKET)
        .upload(manifestPath, Buffer.from(manifest, "utf8"), {
          contentType: "application/json",
          cacheControl: "60",
          upsert: true,
        })
        .catch(() => {});

      // Update `template_folder` & `storage_folder` on the `love_pages` row if columns exist
      try {
        await admin
          .from("love_pages")
          .update({
            user_name: cleanName,
            template_folder: templateFolder,
            storage_folder: fullTemplateDir,
          })
          .eq("slug", page.slug);
      } catch {}
    }

    // Also mirror any standalone uploaded photos (where user uploaded photos in an editor before saving)
    if (copiedCount < 48) {
      const { data: uploads } = await admin
        .from("user_uploads")
        .select("id, template_type, storage_path")
        .eq("user_id", params.userId)
        .order("created_at", { ascending: false })
        .limit(40);

      for (const up of uploads || []) {
        if (copiedCount >= 48) break;
        const rawType =
          typeof up.template_type === "string" && up.template_type
            ? up.template_type
            : "";
        if (!rawType || rawType === "unknown" || rawType === "general") continue;
        const templateFolder = normalizeTemplateFolder(rawType, "general");
        if (templateFolder === "general") continue;
        const srcPath =
          typeof up.storage_path === "string" ? up.storage_path : "";
        const targetPrefix = `${folder}/${templateFolder}/`;
        if (srcPath && !srcPath.startsWith(targetPrefix)) {
          copiedCount += 1;
          await copyBucketPhotoToUserTemplateFolder({
            sourceStoragePath: srcPath,
            userFolder: folder,
            templateType: rawType,
            templateFolder,
            userId: params.userId,
            userEmail: params.email || params.userId,
            userName: cleanName,
            recordUpload: false,
          });
        }
      }
    }
  } catch (err) {
    console.warn("syncUserProfileToDatabase storage mirror skipped:", err);
  }

  // 3. Remove stale `_by-name/` lookup pointer if the user renamed themselves
  const prevClean = (params.previousDisplayName || "").trim();
  if (prevClean && prevClean.toLowerCase() !== cleanName.toLowerCase()) {
    const shortKey = getShortUserKey(params.userId);
    const oldSlug = sanitizeNameSlug(prevClean);
    const newSlug = sanitizeNameSlug(cleanName);
    if (oldSlug && oldSlug !== newSlug) {
      try {
        await admin.storage
          .from(STORAGE_BUCKET)
          .remove([`users/_by-name/${oldSlug}__${shortKey}.json`]);
      } catch {}
    }
  }

  // 4. Refresh `user_profiles`, `user_template_folders`, `_account.json`, & `_by-name/`
  await refreshUserTemplateTracking({
    userId: params.userId,
    email: params.email,
    username: cleanName,
  });

  return { folder };
}

/** Deeply replace any URLs in a JSON-compatible object using a replacement map. */
function replaceUrlsDeep<T>(input: T, replacements: Map<string, string>): T {
  if (replacements.size === 0 || input === null || input === undefined) return input;
  if (typeof input === "string") {
    return (replacements.get(input) ?? input) as unknown as T;
  }
  if (Array.isArray(input)) {
    return input.map((item) => replaceUrlsDeep(item, replacements)) as unknown as T;
  }
  if (typeof input === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
      out[k] = replaceUrlsDeep(v, replacements);
    }
    return out as T;
  }
  return input;
}

/**
 * When a user signs up or logs in after previously uploading as a guest in the same browser,
 * attach those guest DB rows (`love_pages` + `user_uploads`) to their newly authenticated account.
 */
export async function claimGuestActivityForUser(params: {
  user: {
    id: string;
    email?: string | null;
    user_metadata?: Record<string, unknown> | null;
  };
  guestId: string | null | undefined;
}): Promise<{ claimedPages: number; claimedUploads: number }> {
  const guestId = (params.guestId || "").trim().toLowerCase();
  if (!guestId || !/^[a-z0-9_-]{6,36}$/i.test(guestId)) {
    return { claimedPages: 0, claimedUploads: 0 };
  }

  const guestLabel = `guest:${guestId}`;
  const ownerEmail = params.user.email || params.user.id;
  const admin = getAdminClient();
  let claimedPages = 0;
  let claimedUploads = 0;

  try {
    const { data: updatedPages } = await admin
      .from("love_pages")
      .update({
        user_id: params.user.id,
        user_email: ownerEmail,
      })
      .is("user_id", null)
      .eq("user_email", guestLabel)
      .select("id");
    claimedPages = updatedPages?.length || 0;
  } catch (err) {
    console.warn("claimGuestActivityForUser pages skipped:", err);
  }

  try {
    const { data: updatedUploads } = await admin
      .from("user_uploads")
      .update({
        user_id: params.user.id,
        user_email: ownerEmail,
      })
      .is("user_id", null)
      .eq("user_email", guestLabel)
      .select("id");
    claimedUploads = updatedUploads?.length || 0;
  } catch (err) {
    console.warn("claimGuestActivityForUser uploads skipped:", err);
  }

  return { claimedPages, claimedUploads };
}

/**
 * Run right before saving/updating ANY template in the database:
 * 1. Ensures every bucket photo referenced by this template lives inside the user's
 *    username + template folder (`users/<username>__<key>/<templateFolder>/`), copying
 *    any photo from `guests/...` or an older pre-username folder and rewriting the URLs.
 * 2. Writes `users/<username>__<key>/<templateFolder>/_pages/<slug>.json` so the template's
 *    folder ALWAYS exists inside the user's username folder (even when using sample photos).
 * 3. Returns `templateFolder` and `storageFolder` so `love_pages` records them directly.
 */
function withSoftTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  return Promise.race([
    promise.catch(() => fallback),
    new Promise<T>((resolve) => setTimeout(() => resolve(fallback), ms)),
  ]);
}

export async function finalizeTemplateInUserFolder<T>(params: {
  owner: RequestOwner;
  templateType: string;
  slug: string;
  title: string;
  payload: T;
  photoUrls: string[];
}): Promise<{
  payload: T;
  photoUrls: string[];
  templateFolder: string;
  storageFolder: string;
}> {
  const templateFolder = normalizeTemplateFolder(params.templateType, "scrapbook");
  const fullTemplateDir = `${params.owner.folder}/${templateFolder}`;
  const replacements = new Map<string, string>();

  // Step 1: If signed in, ensure bucket photos live inside `users/<username>__<key>/<templateFolder>/`
  //         Bounded with a fast 3.5s budget so saving a large book NEVER hits serverless timeout!
  if (params.owner.kind === "user" && params.owner.user && params.owner.userId) {
    const targetPrefix = `${fullTemplateDir}/`;
    const urlsToRelocate = params.photoUrls
      .filter((u) => {
        const storagePath = extractStoragePathFromUrl(u);
        return Boolean(storagePath && !storagePath.startsWith(targetPrefix));
      })
      .slice(0, 12);

    if (urlsToRelocate.length > 0) {
      await withSoftTimeout(
        Promise.all(
          urlsToRelocate.map(async (oldUrl) => {
            const srcPath = extractStoragePathFromUrl(oldUrl);
            if (!srcPath) return;
            const copied = await copyBucketPhotoToUserTemplateFolder({
              sourceStoragePath: srcPath,
              userFolder: params.owner.folder,
              templateType: params.templateType,
              templateFolder,
              userId: params.owner.userId!,
              userEmail: params.owner.dbOwnerLabel,
              userName: params.owner.displayName || null,
              recordUpload: srcPath.startsWith("guests/"),
            });
            if (copied?.publicUrl) {
              replacements.set(oldUrl, copied.publicUrl);
            }
          })
        ),
        3500,
        []
      );
    }
  }

  const nextPayload = replaceUrlsDeep(params.payload, replacements);
  const nextPhotoUrls = params.photoUrls.map((u) => replacements.get(u) ?? u);

  // Step 2: Write `<usernameFolder>/<templateFolder>/_pages/<slug>.json` (bounded 2s budget)
  try {
    const admin = getAdminClient();
    const manifestPath = `${fullTemplateDir}/_pages/${params.slug}.json`;
    const manifest = JSON.stringify(
      {
        slug: params.slug,
        title: params.title,
        templateType: params.templateType,
        templateFolder,
        ownerFolder: params.owner.folder,
        ownerName: params.owner.displayName || null,
        ownerEmail: params.owner.dbOwnerLabel,
        userId: params.owner.userId,
        photoCount: nextPhotoUrls.length,
        photoUrls: nextPhotoUrls,
        savedAt: new Date().toISOString(),
      },
      null,
      2
    );

    await withSoftTimeout(
      admin.storage
        .from(STORAGE_BUCKET)
        .upload(manifestPath, Buffer.from(manifest, "utf8"), {
          contentType: "application/json",
          cacheControl: "60",
          upsert: true,
        }),
      2000,
      null
    );
  } catch (err) {
    console.warn("finalizeTemplateInUserFolder manifest skipped:", err);
  }

  return {
    payload: nextPayload,
    photoUrls: nextPhotoUrls,
    templateFolder,
    storageFolder: fullTemplateDir,
  };
}
