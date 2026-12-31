import { NextResponse } from "next/server";
import {
  getFlipbookCover,
  sanitizeFlipbook,
  type StoredFlipbook,
} from "@/src/lib/flipbook";
import {
  generateEditToken,
  generateShortSlug,
  hashToken,
} from "@/src/lib/album-server";
import { requirePremiumTemplateAccess } from "@/src/lib/premium-server";
import { finalizeTemplateInUserFolder } from "@/src/lib/user-storage";
import { extractPhotoUrls, insertTrackedLovePage } from "@/src/lib/db-tracking";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const access = await requirePremiumTemplateAccess(request, "love-flipbook");
  if (!access.ok) return access.response;
  const { owner } = access;

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const data = sanitizeFlipbook(raw);
  const editToken = generateEditToken();
  const stored: StoredFlipbook = {
    ...data,
    editTokenHash: hashToken(editToken),
  };

  const slug = generateShortSlug(8);
  const title = data.texts["p3-title"] || data.texts["p1-title"] || "Love Flipbook";

  const finalized = await finalizeTemplateInUserFolder({
    owner,
    templateType: "love-flipbook",
    slug,
    title,
    payload: stored,
    photoUrls: extractPhotoUrls(data.photos),
  });

  const coverUrl = getFlipbookCover(finalized.payload);

  const { data: page, error } = await insertTrackedLovePage({
    slug,
    title,
    message: JSON.stringify(finalized.payload),
    image_url: coverUrl,
    template_type: "love-flipbook",
    template_folder: finalized.templateFolder,
    storage_folder: finalized.storageFolder,
    user_id: owner.userId,
    user_email: owner.dbOwnerLabel,
    user_name: owner.displayName || null,
    photo_urls: finalized.photoUrls,
  });

  if (error || !page) {
    console.error("flipbook insert failed:", error);
    return NextResponse.json(
      { error: error?.message || "Could not save flipbook." },
      { status: 500 }
    );
  }

  return NextResponse.json(
    {
      success: true,
      slug: page.slug,
      editToken,
      publicUrl: `/flipbook/${page.slug}`,
      editUrl: `/flipbook/${page.slug}?edit=${editToken}`,
      storageFolder: finalized.storageFolder,
    },
    owner.setGuestCookie ? { headers: { "Set-Cookie": owner.setGuestCookie } } : undefined
  );
}
