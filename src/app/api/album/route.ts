import { NextResponse } from "next/server";
import { getAlbumCover, sanitizeAlbum, type StoredAlbum } from "@/src/lib/album";
import { generateEditToken, generateShortSlug, hashToken } from "@/src/lib/album-server";
import { requirePremiumTemplateAccess } from "@/src/lib/premium-server";
import { finalizeTemplateInUserFolder } from "@/src/lib/user-storage";
import { extractPhotoUrls, insertTrackedLovePage } from "@/src/lib/db-tracking";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const access = await requirePremiumTemplateAccess(request, "family-album");
  if (!access.ok) return access.response;
  const { owner } = access;

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const data = sanitizeAlbum(raw);
  const editToken = generateEditToken();
  const stored: StoredAlbum = {
    ...data,
    editTokenHash: hashToken(editToken),
  };

  const slug = generateShortSlug(8);
  const title = data.texts["p1-title"] || "Our Family";

  const finalized = await finalizeTemplateInUserFolder({
    owner,
    templateType: "family-album",
    slug,
    title,
    payload: stored,
    photoUrls: extractPhotoUrls(data.photos),
  });

  const coverUrl = getAlbumCover(finalized.payload);

  const { data: page, error } = await insertTrackedLovePage({
    slug,
    title,
    message: JSON.stringify(finalized.payload),
    image_url: coverUrl,
    template_type: "family-album",
    template_folder: finalized.templateFolder,
    storage_folder: finalized.storageFolder,
    user_id: owner.userId,
    user_email: owner.dbOwnerLabel,
    user_name: owner.displayName || null,
    photo_urls: finalized.photoUrls,
  });

  if (error || !page) {
    console.error("album insert failed:", error);
    return NextResponse.json(
      { error: error?.message || "Could not save album." },
      { status: 500 }
    );
  }

  return NextResponse.json(
    {
      success: true,
      slug: page.slug,
      editToken,
      publicUrl: `/album/${page.slug}`,
      editUrl: `/album/${page.slug}?edit=${editToken}`,
      storageFolder: finalized.storageFolder,
    },
    owner.setGuestCookie ? { headers: { "Set-Cookie": owner.setGuestCookie } } : undefined
  );
}
