import { NextResponse } from "next/server";
import {
  getHolidayCardTemplate,
  sanitizeHolidayCardPayload,
} from "@/src/lib/holiday-card";
import { generateShortSlug } from "@/src/lib/album-server";
import { requireSignedInOwner } from "@/src/lib/server-auth";
import { finalizeTemplateInUserFolder } from "@/src/lib/user-storage";
import { extractPhotoUrls, insertTrackedLovePage } from "@/src/lib/db-tracking";
import { checkRateLimit, getClientIp } from "@/src/lib/security";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`holiday-card:${ip}`, {
    limit: 20,
    windowMs: 10 * 60_000,
  });
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many holiday cards created recently. Please wait a moment." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  const auth = await requireSignedInOwner(
    request,
    "Please sign in to save and share your 3D Holiday Card."
  );
  if (!auth.ok) return auth.response;
  const { owner } = auth;

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const sanitized = sanitizeHolidayCardPayload(raw);
  if (!sanitized) {
    return NextResponse.json(
      { error: "Please write a message before saving your 3D Holiday Card." },
      { status: 400 }
    );
  }

  const template = getHolidayCardTemplate(sanitized.templateId)!;
  const slug = generateShortSlug(8);
  const title = sanitized.to
    ? `${template.name} for ${sanitized.to}`
    : `${template.name} 3D Card`;
  const templateType = `holiday-card-${template.id}` as const;

  const photoCandidates =
    sanitized.photo && sanitized.photo !== "sample" ? [sanitized.photo] : [];

  const finalized = await finalizeTemplateInUserFolder({
    owner,
    templateType,
    slug,
    title,
    payload: sanitized,
    photoUrls: extractPhotoUrls(photoCandidates),
  });

  const coverUrl =
    finalized.photoUrls[0] || template.previewImage || null;

  const { data: page, error } = await insertTrackedLovePage({
    slug,
    title,
    message: JSON.stringify(finalized.payload),
    image_url: coverUrl,
    template_type: templateType,
    template_folder: finalized.templateFolder,
    storage_folder: finalized.storageFolder,
    user_id: owner.userId,
    user_email: owner.dbOwnerLabel,
    user_name: owner.displayName || null,
    photo_urls: finalized.photoUrls,
  });

  if (error || !page) {
    console.error("holiday-card insert failed:", error);
    return NextResponse.json(
      { error: "Could not save your 3D Holiday Card right now." },
      { status: 500 }
    );
  }

  return NextResponse.json(
    {
      success: true,
      slug: page.slug,
      publicUrl: `/holiday-cards/s/${page.slug}`,
      storageFolder: finalized.storageFolder,
    },
    owner.setGuestCookie
      ? { headers: { "Set-Cookie": owner.setGuestCookie } }
      : undefined
  );
}
