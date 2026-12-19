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

/**
 * Optimize photos off the main thread via browser-image-compression:
 * 1. Strips private EXIF metadata (GPS location, camera serial, timestamps) so shared links never leak location data
 * 2. Fixes mobile EXIF orientation automatically
 * 3. Shrinks large phone photos to crisp WebP/JPEG (~250-450 KB) for smooth 60fps flipbook rendering
 */
async function compressImageFile(file: File, maxDim = 1600, quality = 0.82): Promise<File> {
  if (
    typeof window === "undefined" ||
    !file.type.startsWith("image/") ||
    file.type === "image/gif"
  ) {
    return file;
  }

  if (file.type === "image/svg+xml") {
    throw new Error("SVG files are not allowed for security reasons. Please upload a JPG, PNG, or WebP photo.");
  }

  try {
    const { default: imageCompression } = await import("browser-image-compression");
    // Guard against stalled WebWorkers on mobile Safari / in-app WebViews by falling back to fast canvas after 6s
    const compressed = await Promise.race<File | null>([
      imageCompression(file, {
        maxSizeMB: 0.45,
        maxWidthOrHeight: maxDim,
        useWebWorker: true,
        preserveExif: false, // Always strip GPS coordinates & private camera metadata
        initialQuality: quality,
        fileType: "image/webp",
      }),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 6000)),
    ]);

    if (compressed && compressed.size > 0) {
      const ext = compressed.type === "image/webp" ? "webp" : "jpg";
      return new File([compressed], file.name.replace(/\.[^/.]+$/, `.${ext}`), {
        type: compressed.type || "image/webp",
      });
    }
  } catch (err) {
    console.warn("browser-image-compression fallback to canvas:", err);
  }

  // Lightweight canvas fallback (also strips EXIF metadata)
  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      let { width, height } = img;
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
        resolve(file);
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);

      canvas.toBlob(
        (blob) => {
          if (blob && blob.size > 0) {
            resolve(
              new File([blob], file.name.replace(/\.[^/.]+$/, ".jpg"), {
                type: "image/jpeg",
              })
            );
          } else {
            resolve(file);
          }
        },
        "image/jpeg",
        quality
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(file);
    };
    img.src = url;
  });
}

/** Upload an image File and return its permanent public URL */
export async function uploadImage(
  file: File,
  meta?: { templateType?: string; slotName?: string }
): Promise<string> {
  const optimizedFile = await compressImageFile(file);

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
        if (data.url) return data.url;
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

  // Last-resort: compressed base64 data URL (much smaller than raw camera file so localStorage doesn't overflow)
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result as string);
    reader.readAsDataURL(optimizedFile);
  });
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
