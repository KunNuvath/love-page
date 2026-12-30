import { getAdminClient } from "@/src/lib/supabase-admin";
import { recordUserUpload } from "@/src/lib/db-tracking";
import type { RequestOwner } from "@/src/lib/server-auth";

export const STORAGE_BUCKET = "love-page-images";

/**
 * Convert an email address into a clean, readable folder slug.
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

/**
 * Canonical, guaranteed-unique personal storage folder for a signed-in user.
 * Combines their readable Gmail/email slug with their unique 8-char user key
 * so two different users NEVER share a folder.
 *
 * Example: `users/alice-gmail-com__9e82b75a`
 */
export function buildUserFolderKey(
  email: string | null | undefined,
  userId: string
): string {
  const emailSlug = sanitizeEmailSlug(email);
  const shortKey = userId.replace(/[^a-z0-9]/gi, "").slice(0, 8).toLowerCase();
  return `users/${emailSlug}__${shortKey}`;
}

/**
 * Normalize a template identifier into a clean, readable folder path inside the user's folder.
 * - Photo Booth templates nest neatly under `photo-booth/<strip-name>`
 *   (e.g. `photo-booth-denim-lace` -> `photo-booth/denim-lace`)
 * - Book & Scrapbook templates map directly to their template name
 *   (e.g. `polaroid-scrapbook`, `little-book`, `love-story`, `love-flipbook`, etc.)
 */
export function normalizeTemplateFolder(
  templateType: string | null | undefined,
  fallback = "general"
): string {
  const raw = (templateType || "").trim().toLowerCase();
  if (!raw) return fallback;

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

/**
 * Convert a user's display name into a clean, readable filename slug for Storage lookup.
 * Example: `Sokha Chan` -> `sokha-chan`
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
 * Create (or refresh) the signed-in user's dedicated personal Gmail folder in Supabase Storage.
 * Writes `users/<gmail-slug>__<key>/_account.json` AND `users/_by-name/<name-slug>__<key>.json`
 * so support can instantly locate a user's storage folder, email, and uploads by their Name.
 */
export async function ensureUserStorageFolder(user: {
  id: string;
  email?: string | null;
  user_metadata?: Record<string, unknown> | null;
}): Promise<{ folder: string; created: boolean }> {
  const folder = buildUserFolderKey(user.email, user.id);
  const manifestPath = `${folder}/_account.json`;

  try {
    const admin = getAdminClient();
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

    const manifestObj = {
      userId: user.id,
      email: user.email || null,
      username: displayName,
      displayName,
      folder,
      updatedAt: new Date().toISOString(),
    };
    const manifest = JSON.stringify(manifestObj, null, 2);

    const { error } = await admin.storage
      .from(STORAGE_BUCKET)
      .upload(manifestPath, Buffer.from(manifest, "utf8"), {
        contentType: "application/json",
        cacheControl: "60",
        upsert: true,
      });

    // Also maintain a name-indexed lookup file at `users/_by-name/<name-slug>__<shortKey>.json`
    // once the user has confirmed their username in the post-verification dashboard.
    if (displayName && user.user_metadata?.name_confirmed === true) {
      const shortKey = user.id.replace(/[^a-z0-9]/gi, "").slice(0, 8).toLowerCase();
      const nameSlug = sanitizeNameSlug(displayName) || "member";
      const byNamePath = `users/_by-name/${nameSlug}__${shortKey}.json`;
      try {
        await admin.storage
          .from(STORAGE_BUCKET)
          .upload(byNamePath, Buffer.from(manifest, "utf8"), {
            contentType: "application/json",
            cacheControl: "60",
            upsert: true,
          });
      } catch {}
    }

    if (error) {
      console.warn("ensureUserStorageFolder upload warning:", error.message);
      return { folder, created: false };
    }
    return { folder, created: true };
  } catch (err) {
    console.warn("ensureUserStorageFolder skipped:", err);
    return { folder, created: false };
  }
}

/**
 * Sync a user's confirmed display name into:
 * 1. `public.user_profiles` (if table exists)
 * 2. Backfill `user_name` on all their existing `love_pages` and `user_uploads` rows (if column exists)
 * 3. Supabase Storage `_account.json` + `users/_by-name/<name-slug>__<key>.json`
 */
export async function syncUserProfileToDatabase(params: {
  userId: string;
  email: string | null;
  displayName: string;
  previousDisplayName?: string | null;
}): Promise<{ folder: string }> {
  const admin = getAdminClient();
  const cleanName = params.displayName.trim().replace(/\s+/g, " ").slice(0, 60);
  const folder = buildUserFolderKey(params.email, params.userId);
  const now = new Date().toISOString();

  // 1. Upsert `public.user_profiles` (best-effort if table hasn't been created yet)
  try {
    const withUsername = await admin.from("user_profiles").upsert(
      {
        user_id: params.userId,
        username: cleanName,
        display_name: cleanName,
        email: params.email || null,
        storage_folder: folder,
        updated_at: now,
      },
      { onConflict: "user_id" }
    );
    if (
      withUsername.error &&
      (withUsername.error.message?.includes("column") ||
        withUsername.error.code === "42703" ||
        withUsername.error.code === "PGRST204")
    ) {
      await admin.from("user_profiles").upsert(
        {
          user_id: params.userId,
          display_name: cleanName,
          email: params.email || null,
          storage_folder: folder,
          updated_at: now,
        },
        { onConflict: "user_id" }
      );
    }
  } catch (err) {
    console.warn("syncUserProfileToDatabase user_profiles skipped:", err);
  }

  // 2. Backfill `user_name` across their pages & uploads so older records show their name too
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

  // 3. Remove stale `_by-name/` lookup file if the user renamed themselves
  const prevClean = (params.previousDisplayName || "").trim();
  if (prevClean && prevClean.toLowerCase() !== cleanName.toLowerCase()) {
    const shortKey = params.userId.replace(/[^a-z0-9]/gi, "").slice(0, 8).toLowerCase();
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

  // 4. Refresh `_account.json` and `users/_by-name/<name-slug>__<key>.json`
  await ensureUserStorageFolder({
    id: params.userId,
    email: params.email,
    user_metadata: {
      username: cleanName,
      display_name: cleanName,
      full_name: cleanName,
      name: cleanName,
      name_confirmed: true,
    },
  });

  return { folder };
}

/**
 * Copy a single guest-uploaded photo into the signed-in user's personal Gmail + template folder.
 * Returns the new permanent public URL inside `users/<gmail>__<key>/<templateFolder>/`, or null on failure.
 */
async function copyGuestPhotoToUserFolder(params: {
  guestStoragePath: string;
  userFolder: string;
  templateType: string;
  templateFolder: string;
  userId: string;
  userEmail: string;
  userName?: string | null;
}): Promise<{ publicUrl: string; storagePath: string } | null> {
  const admin = getAdminClient();
  const baseName = params.guestStoragePath.split("/").pop();
  if (!baseName) return null;

  const destPath = `${params.userFolder}/${params.templateFolder}/${baseName}`;

  try {
    const { error: copyErr } = await admin.storage
      .from(STORAGE_BUCKET)
      .copy(params.guestStoragePath, destPath);

    // If copy failed for any reason other than already existing, fall back to download + upsert
    if (copyErr && !/already exists|duplicate/i.test(copyErr.message || "")) {
      const { data: blob, error: dlErr } = await admin.storage
        .from(STORAGE_BUCKET)
        .download(params.guestStoragePath);
      if (dlErr || !blob) return null;
      const buf = Buffer.from(await blob.arrayBuffer());
      const { error: upErr } = await admin.storage
        .from(STORAGE_BUCKET)
        .upload(destPath, buf, {
          contentType: blob.type || "image/webp",
          cacheControl: "31536000",
          upsert: true,
        });
      if (upErr) return null;
    }

    const { data } = admin.storage.from(STORAGE_BUCKET).getPublicUrl(destPath);
    if (!data?.publicUrl) return null;

    await recordUserUpload({
      user_id: params.userId,
      user_email: params.userEmail,
      user_name: params.userName || null,
      template_type: params.templateType,
      slot_name: "adopted-from-guest",
      file_url: data.publicUrl,
      storage_path: destPath,
    });

    return { publicUrl: data.publicUrl, storagePath: destPath };
  } catch (err) {
    console.warn("copyGuestPhotoToUserFolder skipped:", err);
    return null;
  }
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
  user: { id: string; email?: string | null };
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
 * 1. If the user is signed in and the template references any photos uploaded earlier while
 *    they were a guest (`guests/...`), copy those photos into their personal Gmail + template folder
 *    (`users/<gmail>__<key>/<templateFolder>/`) and rewrite the URLs so the saved template strictly
 *    owns its photos inside the user's folder.
 * 2. Create/update `<owner.folder>/<templateFolder>/_pages/<slug>.json` so the template folder
 *    always exists inside the user's Gmail folder even if the user kept default sample photos.
 */
export async function finalizeTemplateInUserFolder<T>(params: {
  owner: RequestOwner;
  templateType: string;
  slug: string;
  title: string;
  payload: T;
  photoUrls: string[];
}): Promise<{ payload: T; photoUrls: string[]; storageFolder: string }> {
  const templateFolder = normalizeTemplateFolder(params.templateType);
  const fullTemplateDir = `${params.owner.folder}/${templateFolder}`;
  const replacements = new Map<string, string>();

  // Step 1: If signed in, adopt any guest-folder photos into this user's own Gmail + template folder
  if (params.owner.kind === "user" && params.owner.user && params.owner.userId) {
    // Make sure user root folder exists too (non-blocking if it already does)
    void ensureUserStorageFolder(params.owner.user);

    const guestUrls = params.photoUrls.filter((u) => {
      const storagePath = extractStoragePathFromUrl(u);
      return Boolean(storagePath && storagePath.startsWith("guests/"));
    });

    if (guestUrls.length > 0) {
      await Promise.all(
        guestUrls.map(async (oldUrl) => {
          const guestPath = extractStoragePathFromUrl(oldUrl);
          if (!guestPath) return;
          const copied = await copyGuestPhotoToUserFolder({
            guestStoragePath: guestPath,
            userFolder: params.owner.folder,
            templateType: params.templateType,
            templateFolder,
            userId: params.owner.userId!,
            userEmail: params.owner.dbOwnerLabel,
            userName: params.owner.displayName || null,
          });
          if (copied?.publicUrl) {
            replacements.set(oldUrl, copied.publicUrl);
          }
        })
      );
    }
  }

  const nextPayload = replaceUrlsDeep(params.payload, replacements);
  const nextPhotoUrls = params.photoUrls.map((u) => replacements.get(u) ?? u);

  // Step 2: Create/update the template folder manifest inside `<owner.folder>/<templateFolder>/_pages/<slug>.json`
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

    await admin.storage
      .from(STORAGE_BUCKET)
      .upload(manifestPath, Buffer.from(manifest, "utf8"), {
        contentType: "application/json",
        cacheControl: "60",
        upsert: true,
      });
  } catch (err) {
    console.warn("finalizeTemplateInUserFolder manifest skipped:", err);
  }

  return {
    payload: nextPayload,
    photoUrls: nextPhotoUrls,
    storageFolder: fullTemplateDir,
  };
}
