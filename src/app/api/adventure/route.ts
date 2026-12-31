import { NextResponse } from "next/server";
import { SLOT_ORDER, sanitizeAdventure } from "@/src/lib/adventure";
import { requirePremiumTemplateAccess } from "@/src/lib/premium-server";
import { finalizeTemplateInUserFolder } from "@/src/lib/user-storage";
import { extractPhotoUrls, insertTrackedLovePage } from "@/src/lib/db-tracking";

export const dynamic = "force-dynamic";

function generateSlug(length = 8): string {
  const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
  return Array.from({ length }, () => chars[Math.floor(Math.random() * chars.length)]).join("");
}

/** Save an "Our Little Adventure" scrapbook to love_pages and return its public /adventure/[id] URL. */
export async function POST(request: Request) {
  const access = await requirePremiumTemplateAccess(request, "adventure-scrapbook");
  if (!access.ok) return access.response;
  const { owner } = access;

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid data." }, { status: 400 });
  }

  const data = sanitizeAdventure(raw);
  const slug = generateSlug();

  const finalized = await finalizeTemplateInUserFolder({
    owner,
    templateType: "adventure-scrapbook",
    slug,
    title: data.title,
    payload: data,
    photoUrls: extractPhotoUrls(data.photos),
  });

  const coverPhoto =
    SLOT_ORDER.map((s) => finalized.payload.photos[s]).find(Boolean) ||
    finalized.photoUrls[0] ||
    null;

  const { data: page, error } = await insertTrackedLovePage({
    slug,
    title: finalized.payload.title,
    message: JSON.stringify(finalized.payload),
    image_url: coverPhoto,
    template_type: "adventure-scrapbook",
    template_folder: finalized.templateFolder,
    storage_folder: finalized.storageFolder,
    user_id: owner.userId,
    user_email: owner.dbOwnerLabel,
    user_name: owner.displayName || null,
    photo_urls: finalized.photoUrls,
  });

  if (error || !page) {
    console.error("adventure save failed:", error);
    return NextResponse.json(
      { error: error?.message || "Could not save your scrapbook." },
      { status: 500 }
    );
  }

  return NextResponse.json(
    {
      success: true,
      page,
      id: page.slug,
      slug: page.slug,
      shareUrl: `/adventure/${page.slug}`,
      storageFolder: finalized.storageFolder,
    },
    owner.setGuestCookie ? { headers: { "Set-Cookie": owner.setGuestCookie } } : undefined
  );
}
