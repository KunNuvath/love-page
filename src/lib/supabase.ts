import { createClient } from "@supabase/supabase-js";

const supabaseUrl =
  process.env.NEXT_PUBLIC_SUPABASE_URL ||
  "https://aspdaochkhzwciguyayg.supabase.co";
const supabaseAnonKey =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  "sb_publishable_jZdiPOyBH_9dJ6fkgOD8Zw_83NnzlkN";

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

const GUEST_ID_STORAGE_KEY = "lovepage_guest_id";

/** Persistent per-browser guest ID so anonymous users each get their own isolated folder. */
export function getOrCreateGuestId(): string {
  if (typeof window === "undefined") return "";
  try {
    const existing = localStorage.getItem(GUEST_ID_STORAGE_KEY);
    if (existing && /^[a-z0-9_-]{6,36}$/i.test(existing)) {
      return existing;
    }
    const rand =
      typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function"
        ? Array.from(crypto.getRandomValues(new Uint8Array(6)))
            .map((b) => b.toString(16).padStart(2, "0"))
            .join("")
        : Math.random().toString(36).slice(2, 14);
    const created = `g_${rand}`;
    localStorage.setItem(GUEST_ID_STORAGE_KEY, created);
    return created;
  } catch {
    return "";
  }
}

/** Clear the browser guest ID (called on sign-out so a different user never shares a guest folder). */
export function resetGuestId(): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(GUEST_ID_STORAGE_KEY);
  } catch {}
}

/** Return Authorization + Guest ID headers so every upload and save is cleanly isolated per user. */
export async function getAuthHeaders(): Promise<Record<string, string>> {
  if (typeof window === "undefined") return {};
  const headers: Record<string, string> = {};
  const guestId = getOrCreateGuestId();
  if (guestId) {
    headers["x-lovepage-guest-id"] = guestId;
  }
  try {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  } catch {}
  return headers;
}

// ──────────────────────────────────────────────────────────────────────────────
// Types
// ──────────────────────────────────────────────────────────────────────────────

export interface LovePage {
  id: string;
  slug: string;          // unique shareable ID, e.g. /share/abc123
  title: string;
  message: string;       // JSON-stringified config blob
  image_url: string | null;
  created_at: string;
  updated_at: string;
}

// ──────────────────────────────────────────────────────────────────────────────
// Database helpers (Client-safe: routes through API endpoints using Admin Client)
// ──────────────────────────────────────────────────────────────────────────────

/** Create a new love page and persist it to Supabase via server API */
export async function createLovePage(data: {
  title: string;
  message: string;
  image_url?: string | null;
}): Promise<LovePage> {
  try {
    const authHeaders = await getAuthHeaders();
    const res = await fetch("/api/love-page", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...authHeaders },
      body: JSON.stringify({
        title: data.title,
        message: data.message,
        image_url: data.image_url ?? null,
      }),
    });

    if (res.ok) {
      const json = await res.json();
      if (json.page) {
        // Also persist to localStorage so the creator can still view it offline
        try {
          localStorage.setItem(`love_page_${json.page.slug}`, JSON.stringify(json.page));
        } catch {}
        return json.page as LovePage;
      }
    }

    const errJson = await res.json().catch(() => ({}));
    throw new Error(errJson.error || `HTTP ${res.status}`);
  } catch (err) {
    console.error("createLovePage via API failed:", err);
    throw err;
  }
}

/** Fetch a single love page by its shareable slug via server API */
export async function getLovePageBySlug(slug: string): Promise<LovePage | null> {
  try {
    const res = await fetch(`/api/love-page/${slug}`);
    if (res.ok) {
      const json = await res.json();
      if (json.page) {
        try {
          localStorage.setItem(`love_page_${slug}`, JSON.stringify(json.page));
        } catch {}
        return json.page as LovePage;
      }
    }
  } catch (err) {
    console.warn("getLovePageBySlug via API failed, checking localStorage:", err);
  }

  // Creator's localStorage fallback (only works in browser on creator's device)
  if (typeof window !== "undefined") {
    try {
      const stored = localStorage.getItem(`love_page_${slug}`);
      if (stored) {
        return JSON.parse(stored) as LovePage;
      }
    } catch {}
  }

  return null;
}

/** Update an existing love page via server API */
export async function updateLovePage(
  slugOrId: string,
  data: Partial<Pick<LovePage, "title" | "message" | "image_url">>
): Promise<LovePage> {
  const authHeaders = await getAuthHeaders();
  const res = await fetch(`/api/love-page/${slugOrId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...authHeaders },
    body: JSON.stringify(data),
  });

  if (res.ok) {
    const json = await res.json();
    if (json.page) {
      return json.page as LovePage;
    }
  }

  const errJson = await res.json().catch(() => ({}));
  throw new Error(errJson.error || `HTTP ${res.status}`);
}

// ──────────────────────────────────────────────────────────────────────────────
// Storage helpers — routed via /api/upload using Admin Client to bypass RLS
// ──────────────────────────────────────────────────────────────────────────────

const ALLOWED_IMAGE_EXT_RE = /\.(jpe?g|png|webp|gif|heic|heif|avif|bmp|jfif)$/i;

/**
 * Reliable image file check across desktop, iOS Safari, Android Chrome, and in-app browsers.
 * Many mobile pickers leave `file.type` empty ("") for valid camera photos (.heic, .jpg, .jfif).
 * Explicitly blocks SVG files for security.
 */
export function isImageFile(file: File | null | undefined): file is File {
  if (!file) return false;
  if (file.type === "image/svg+xml" || /\.svgz?$/i.test(file.name || "")) {
    return false;
  }
  if (file.type && file.type.startsWith("image/")) {
    return true;
  }
  return ALLOWED_IMAGE_EXT_RE.test(file.name || "");
}

/** True for HEIC/HEIF photos that non-Safari browsers cannot natively preview via blob: URLs. */
export function isHeicFile(file: File): boolean {
  return (
    file.type === "image/heic" ||
    file.type === "image/heif" ||
    /\.(heic|heif)$/i.test(file.name || "")
  );
}

const HEIC_BRANDS = new Set([
  "heic",
  "heix",
  "hevc",
  "hevx",
  "heim",
  "heis",
  "hevm",
  "hevs",
  "mif1",
  "msf1",
]);

/** Fast 16-byte header check so even renamed .jpg / empty-MIME HEIC photos are detected. */
async function hasHeicMagicBytes(file: File): Promise<boolean> {
  try {
    if (file.size < 12) return false;
    const header = new Uint8Array(await file.slice(0, 16).arrayBuffer());
    const ftyp = String.fromCharCode(header[4], header[5], header[6], header[7]);
    if (ftyp !== "ftyp") return false;
    const brand = String.fromCharCode(header[8], header[9], header[10], header[11]).toLowerCase();
    return HEIC_BRANDS.has(brand);
  } catch {
    return false;
  }
}

/** Quick check for whether the current browser natively decodes this image file (e.g. Safari + HEIC). */
function canBrowserDecodeImage(file: Blob, timeoutMs = 2500): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(false);
  return new Promise((resolve) => {
    let settled = false;
    const objectUrl = URL.createObjectURL(file);
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      URL.revokeObjectURL(objectUrl);
      resolve(ok);
    };
    const img = new Image();
    const timer = setTimeout(() => finish(false), timeoutMs);
    img.onload = () => finish(img.naturalWidth > 0);
    img.onerror = () => finish(false);
    img.src = objectUrl;
  });
}

/**
 * Automatically convert HEIC/HEIF photos to universal JPEG on every browser:
 * - Safari (iPhone/Mac): decodes natively in ~20ms (zero extra JS downloaded)
 * - Chrome / Android / Firefox / Windows: lazy-loads `heic2any` only when needed
 * - Guarantees every uploaded & shared photo displays cleanly on 100% of devices
 */
async function ensureBrowserDecodableImage(file: File): Promise<File> {
  if (typeof window === "undefined") return file;
  const looksHeic = isHeicFile(file) || (await hasHeicMagicBytes(file));
  if (!looksHeic) return file;

  // Fast path: Safari / devices that natively decode HEIC
  const nativeOk = await canBrowserDecodeImage(file);
  if (nativeOk) return file;

  // Cross-browser path: lazy-load heic2any only for non-Safari HEIC uploads
  try {
    const { default: heic2any } = await import("heic2any");
    const converted = await Promise.race<Blob | Blob[]>([
      heic2any({
        blob: file,
        toType: "image/jpeg",
        quality: 0.88,
      }),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error("HEIC conversion timed out.")), 25000)
      ),
    ]);

    const jpgBlob = Array.isArray(converted) ? converted[0] : converted;
    if (!jpgBlob || jpgBlob.size === 0) {
      throw new Error("Could not convert HEIC photo.");
    }

    const safeBase = (file.name || "photo").replace(/\.[^/.]+$/, "") || "photo";
    return new File([jpgBlob], `${safeBase}.jpg`, { type: "image/jpeg" });
  } catch (err) {
    const msg =
      err && typeof err === "object" && "message" in err
        ? String((err as { message?: unknown }).message || "")
        : "";
    // If browser already understands it (e.g. Live Photo container edge case), let compression handle it
    if (/already browser readable/i.test(msg)) {
      return file;
    }
    throw new Error(
      "Could not convert this HEIC photo. Please try a JPG or PNG image, or set iPhone Camera → Formats → Most Compatible."
    );
  }
}

/**
 * Preload an image URL in the browser so we only swap out the user's instant preview
 * once the permanent URL is confirmed ready to paint (zero blank flash, zero broken icon).
 */
export function preloadImageUrl(url: string, timeoutMs = 8000): Promise<boolean> {
  if (typeof window === "undefined" || !url) return Promise.resolve(false);
  if (url.startsWith("data:image/")) return Promise.resolve(true);

  return new Promise((resolve) => {
    let settled = false;
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(ok);
    };
    const img = new Image();
    const timer = setTimeout(() => finish(false), timeoutMs);
    img.onload = () => finish(img.naturalWidth > 0);
    img.onerror = () => finish(false);
    img.src = url;
  });
}

/** Read a File or Blob as a base64 data URL. */
function fileToDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === "string" && reader.result.startsWith("data:")) {
        resolve(reader.result);
      } else {
        reject(new Error("Could not read image data."));
      }
    };
    reader.onerror = () => reject(reader.error || new Error("Could not read image file."));
    reader.readAsDataURL(file);
  });
}

/** Filter out transient `blob:` URLs before persisting drafts to localStorage. */
export function isPersistablePhotoUrl(url: string | null | undefined): boolean {
  if (!url || typeof url !== "string") return false;
  return !url.startsWith("blob:");
}

/**
 * Optimize photos off the main thread via browser-image-compression:
 * 1. Strips private EXIF metadata (GPS location, camera serial, timestamps) so shared links never leak location data
 * 2. Fixes mobile EXIF orientation automatically
 * 3. Shrinks large phone photos to crisp JPEG/WebP (~250-450 KB) for smooth 60fps rendering on EVERY browser
 */
async function compressImageFile(file: File, maxDim = 1600, quality = 0.84): Promise<File> {
  if (typeof window === "undefined" || file.type === "image/gif") {
    return file;
  }

  if (file.type === "image/svg+xml" || /\.svgz?$/i.test(file.name || "")) {
    throw new Error("SVG files are not allowed for security reasons. Please upload a JPG, PNG, or WebP photo.");
  }

  if (!isImageFile(file)) {
    return file;
  }

  // Ensure file has a proper MIME type if mobile picker sent ""
  const normalizedFile =
    file.type && file.type.startsWith("image/")
      ? file
      : new File([file], file.name || "photo.jpg", {
          type: isHeicFile(file)
            ? "image/heic"
            : /\.png$/i.test(file.name)
              ? "image/png"
              : /\.webp$/i.test(file.name)
                ? "image/webp"
                : "image/jpeg",
        });

  try {
    const { default: imageCompression } = await import("browser-image-compression");
    // Use JPEG output for universal Safari/Chrome/Android/iOS/canvas compatibility (no WebP encoding glitches)
    const compressed = await Promise.race<File | null>([
      imageCompression(normalizedFile, {
        maxSizeMB: 0.45,
        maxWidthOrHeight: maxDim,
        useWebWorker: true,
        preserveExif: false, // Always strip GPS coordinates & private camera metadata
        initialQuality: quality,
        fileType: "image/jpeg",
      }),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 6000)),
    ]);

    if (compressed && compressed.size > 0) {
      const outType = compressed.type && compressed.type.startsWith("image/")
        ? compressed.type
        : "image/jpeg";
      const ext = outType === "image/webp" ? "webp" : outType === "image/png" ? "png" : "jpg";
      const safeBase = (normalizedFile.name || "photo").replace(/\.[^/.]+$/, "") || "photo";
      return new File([compressed], `${safeBase}.${ext}`, { type: outType });
    }
  } catch (err) {
    console.warn("browser-image-compression fallback to canvas:", err);
  }

  // Lightweight canvas fallback (also strips EXIF metadata)
  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(normalizedFile);
    const timeout = setTimeout(() => {
      URL.revokeObjectURL(url);
      resolve(normalizedFile);
    }, 6000);
    img.onload = () => {
      clearTimeout(timeout);
      URL.revokeObjectURL(url);
      let { width, height } = img;
      if (!width || !height) {
        resolve(normalizedFile);
        return;
      }
      if (width > maxDim || height > maxDim) {
        if (width > height) {
          height = Math.round((height * maxDim) / width);
          width = maxDim;
        } else {
          width = Math.round((width * maxDim) / height);
          height = maxDim;
        }
      }

      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve(normalizedFile);
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);

      canvas.toBlob(
        (blob) => {
          if (blob && blob.size > 0) {
            const safeBase = (normalizedFile.name || "photo").replace(/\.[^/.]+$/, "") || "photo";
            resolve(
              new File([blob], `${safeBase}.jpg`, {
                type: "image/jpeg",
              })
            );
          } else {
            resolve(normalizedFile);
          }
        },
        "image/jpeg",
        quality
      );
    };
    img.onerror = () => {
      clearTimeout(timeout);
      URL.revokeObjectURL(url);
      resolve(normalizedFile);
    };
    img.src = url;
  });
}

/** Upload an image File and return its permanent public URL (guaranteed renderable in the browser). */
export async function uploadImage(
  file: File,
  meta?: { templateType?: string; slotName?: string }
): Promise<string> {
  // Convert HEIC/HEIF to universal JPEG on non-Safari browsers before compressing & uploading
  const decodableFile = await ensureBrowserDecodableImage(file);
  const optimizedFile = await compressImageFile(decodableFile);

  // Try uploading up to 2 times so a brief mobile network hiccup never drops a photo
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const formData = new FormData();
      formData.append("file", optimizedFile);
      if (meta?.templateType) formData.append("templateType", meta.templateType);
      if (meta?.slotName) formData.append("slotName", meta.slotName);

      const authHeaders = await getAuthHeaders();
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 20000);
      let res: Response;
      try {
        res = await fetch("/api/upload", {
          method: "POST",
          headers: authHeaders,
          body: formData,
          signal: controller.signal,
        });
      } finally {
        clearTimeout(timeoutId);
      }

      if (res.ok) {
        const data = await res.json();
        if (typeof data.url === "string" && data.url) {
          // Data URL fallback returned by server is immediately renderable
          if (data.url.startsWith("data:image/")) {
            return data.url;
          }
          // Verify the permanent public URL actually loads in the user's browser before swapping!
          const loaded = await preloadImageUrl(data.url, 8000);
          if (loaded) {
            return data.url;
          }
          // If the public URL couldn't load (e.g. corporate firewall / transient DNS), keep compressed data URL so the user ALWAYS sees their photo
          console.warn("Uploaded URL failed browser preload, falling back to compressed data URL");
          break;
        }
      }

      if (attempt === 0 && (res.status >= 500 || res.status === 429)) {
        await new Promise((r) => setTimeout(r, 650));
        continue;
      }
      break;
    } catch (err) {
      if (attempt === 0) {
        await new Promise((r) => setTimeout(r, 650));
        continue;
      }
      console.warn("uploadImage via API failed, falling back to compressed base64:", err);
    }
  }

  // Last-resort: compressed base64 data URL (smaller than raw camera file so localStorage doesn't overflow)
  return fileToDataUrl(optimizedFile);
}

/** Upload an audio File (MP3, M4A, WAV) and return its public URL */
export async function uploadAudio(
  file: File,
  meta?: { templateType?: string }
): Promise<string> {
  try {
    const formData = new FormData();
    formData.append("file", file);
    if (meta?.templateType) formData.append("templateType", meta.templateType);

    const authHeaders = await getAuthHeaders();
    const res = await fetch("/api/upload", {
      method: "POST",
      headers: authHeaders,
      body: formData,
    });

    if (res.ok) {
      const data = await res.json();
      if (data.url) return data.url;
    }
  } catch (err) {
    console.warn("uploadAudio via API failed, falling back to base64:", err);
  }

  // Last-resort: base64 data URL
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result as string);
    reader.readAsDataURL(file);
  });
}

/**
 * Reliable clipboard copy across iOS Safari, Android Chrome, in-app WebViews
 * (Instagram/TikTok/Messenger), and Desktop browsers.
 */
export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (!text || typeof window === "undefined") return false;
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to legacy execCommand fallback
  }

  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.top = "-9999px";
    ta.style.left = "-9999px";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    ta.setSelectionRange(0, text.length);
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

/** Convert a `data:image/...;base64,...` URL into a File without using fetch() (CSP-safe). */
export function dataUrlToFile(dataUrl: string, filename = "photo.jpg"): File | null {
  try {
    const parts = dataUrl.split(",");
    if (parts.length < 2) return null;
    const mimeMatch = parts[0].match(/:(.*?);/);
    const mime = mimeMatch ? mimeMatch[1] : "image/jpeg";
    const binary = atob(parts[1]);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new File([bytes], filename, { type: mime });
  } catch {
    return null;
  }
}

/**
 * If a photo slot still holds a local `data:image/` base64 URL (e.g. uploaded before signing in),
 * upload it to Supabase Storage before saving so POST JSON payloads stay tiny and never hit 413.
 */
export async function ensurePhotoUrlUploaded(
  url: string | null | undefined,
  meta: { templateType: string; slotName?: string }
): Promise<string | null> {
  if (!url) return null;
  if (url.startsWith("blob:")) return null;
  if (!url.startsWith("data:image/")) return url;
  const file = dataUrlToFile(url, `${meta.slotName || "photo"}.jpg`);
  if (!file) return url;
  try {
    const uploaded = await uploadImage(file, meta);
    return uploaded || url;
  } catch {
    return url;
  }
}
