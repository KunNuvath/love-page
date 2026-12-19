/**
 * Shared server-side security utilities:
 * 1. HTML entity escaping for transactional emails (prevents HTML/XSS injection)
 * 2. Sliding-window IP rate limiter (protects Resend OTP, AI, uploads & guestbook from spam)
 * 3. Binary magic-byte inspection for image & audio uploads (blocks disguised HTML/SVG/EXE payloads)
 */

const HTML_ESCAPE_MAP: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

export function escapeHtml(input: string): string {
  return String(input || "").replace(/[&<>"']/g, (ch) => HTML_ESCAPE_MAP[ch] || ch);
}

/** Extract best-effort client IP from standard proxy headers (Vercel / Cloudflare / Node) */
export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "unknown";
}

interface RateLimitBucket {
  timestamps: number[];
}

const rateLimitStore = new Map<string, RateLimitBucket>();

// Periodically prune stale buckets to keep serverless memory bounded
let lastPruneAt = Date.now();

export function checkRateLimit(
  key: string,
  options: { limit: number; windowMs: number }
): { allowed: boolean; remaining: number; retryAfterSeconds: number } {
  const now = Date.now();

  if (now - lastPruneAt > 60_000 && rateLimitStore.size > 500) {
    lastPruneAt = now;
    rateLimitStore.forEach((bucket, k) => {
      if (bucket.timestamps.length === 0 || now - bucket.timestamps[bucket.timestamps.length - 1] > 300_000) {
        rateLimitStore.delete(k);
      }
    });
  }

  const windowStart = now - options.windowMs;
  const bucket = rateLimitStore.get(key) ?? { timestamps: [] };
  bucket.timestamps = bucket.timestamps.filter((t) => t > windowStart);

  if (bucket.timestamps.length >= options.limit) {
    const oldest = bucket.timestamps[0] ?? now;
    const retryAfterSeconds = Math.max(1, Math.ceil((oldest + options.windowMs - now) / 1000));
    rateLimitStore.set(key, bucket);
    return { allowed: false, remaining: 0, retryAfterSeconds };
  }

  bucket.timestamps.push(now);
  rateLimitStore.set(key, bucket);
  return {
    allowed: true,
    remaining: Math.max(0, options.limit - bucket.timestamps.length),
    retryAfterSeconds: 0,
  };
}

export interface VerifiedFileType {
  mimeType: string;
  ext: string;
  kind: "image" | "audio";
}

/**
 * Inspect real binary magic bytes (file header signature) instead of trusting client filenames or MIME types.
 * Explicitly blocks SVG, HTML, JS, PDF, and executable files from being uploaded to public storage.
 */
export function detectAllowedMediaSignature(buffer: Buffer): VerifiedFileType | null {
  if (!buffer || buffer.length < 4) return null;

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mimeType: "image/jpeg", ext: "jpg", kind: "image" };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { mimeType: "image/png", ext: "png", kind: "image" };
  }

  // GIF: "GIF87a" or "GIF89a"
  if (
    buffer.length >= 6 &&
    buffer[0] === 0x47 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x38 &&
    (buffer[4] === 0x37 || buffer[4] === 0x39) &&
    buffer[5] === 0x61
  ) {
    return { mimeType: "image/gif", ext: "gif", kind: "image" };
  }

  // WebP: "RIFF" .... "WEBP"
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return { mimeType: "image/webp", ext: "webp", kind: "image" };
  }

  // WAV: "RIFF" .... "WAVE"
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WAVE"
  ) {
    return { mimeType: "audio/wav", ext: "wav", kind: "audio" };
  }

  // OGG: "OggS"
  if (buffer.subarray(0, 4).toString("ascii") === "OggS") {
    return { mimeType: "audio/ogg", ext: "ogg", kind: "audio" };
  }

  // FLAC: "fLaC"
  if (buffer.subarray(0, 4).toString("ascii") === "fLaC") {
    return { mimeType: "audio/flac", ext: "flac", kind: "audio" };
  }

  // MP3: "ID3" tag OR MPEG frame sync (FF FB / FF F3 / FF F2 / FF E3)
  if (
    buffer.subarray(0, 3).toString("ascii") === "ID3" ||
    (buffer[0] === 0xff && (buffer[1] & 0xe0) === 0xe0)
  ) {
    return { mimeType: "audio/mpeg", ext: "mp3", kind: "audio" };
  }

  // ISO BMFF (M4A / MP4 audio / HEIC / AVIF): bytes 4..8 == "ftyp"
  if (buffer.length >= 12 && buffer.subarray(4, 8).toString("ascii") === "ftyp") {
    const brand = buffer.subarray(8, 12).toString("ascii").toLowerCase();
    if (brand === "avif" || brand === "avis") {
      return { mimeType: "image/avif", ext: "avif", kind: "image" };
    }
    if (
      brand === "heic" ||
      brand === "heix" ||
      brand === "hevc" ||
      brand === "hevx" ||
      brand === "heim" ||
      brand === "heis" ||
      brand === "hevm" ||
      brand === "hevs" ||
      brand === "mif1" ||
      brand === "msf1"
    ) {
      return { mimeType: "image/heic", ext: "heic", kind: "image" };
    }
    if (brand.startsWith("m4a") || brand === "mp42" || brand === "isom" || brand === "qt  ") {
      return { mimeType: "audio/mp4", ext: "m4a", kind: "audio" };
    }
  }

  return null;
}
