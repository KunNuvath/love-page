import { NextResponse } from "next/server";
import {
  getPhotoBoothTemplate,
  sanitizePhotoBoothPayload,
} from "@/src/lib/photo-booth";
import { generateShortSlug } from "@/src/lib/album-server";
import { getUserFromRequest } from "@/src/lib/server-auth";
import { extractPhotoUrls, insertTrackedLovePage } from "@/src/lib/db-tracking";
import { checkRateLimit, getClientIp } from "@/src/lib/security";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`photo-booth:${ip}`, {
    limit: 20,
    windowMs: 10 * 60_000,
  });
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many share links created recently. Please wait a moment." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  const user = await getUserFromRequest(request).catch(() => null);

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const sanitized = sanitizePhotoBoothPayload(raw);
  if (!sanitized) {
    return NextResponse.json({ error: "Unknown Photo Booth template." }, { status: 400 });
  }

  const template = getPhotoBoothTemplate(sanitized.templateId)!;
  const slug = generateShortSlug(8);
  const stored = {
    type: "photo-booth" as const,
    ...sanitized,
  };

  const photoUrls = extractPhotoUrls(sanitized.photos);
  const coverUrl = photoUrls[0] || null;

  const { data: page, error } = await insertTrackedLovePage({
    slug,
    title: `${template.name} Photo Strip`,
    message: JSON.stringify(stored),
    image_url: coverUrl,
    template_type: "photo-booth",
    user_id: user?.id || null,
    user_email: user?.email || null,
    photo_urls: photoUrls,
  });

  if (error || !page) {
    console.error("photo-booth insert failed:", error);
    return NextResponse.json(
      { error: "Could not save photo strip right now." },
      { status: 500 }
    );
  }

  return NextResponse.json({
    success: true,
    slug: page.slug,
    publicUrl: `/photo-booth/s/${page.slug}`,
  });
}
