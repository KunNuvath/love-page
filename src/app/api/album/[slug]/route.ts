import { NextResponse } from "next/server";
import { getAlbumCover, sanitizeAlbum, type StoredAlbum } from "@/src/lib/album";
import { loadAlbum, tokensMatch } from "@/src/lib/album-server";
import { resolveRequestOwner } from "@/src/lib/server-auth";
import { finalizeTemplateInUserFolder } from "@/src/lib/user-storage";
import { extractPhotoUrls, updateTrackedLovePage } from "@/src/lib/db-tracking";
import { invalidateLovePageCache } from "@/src/lib/page-cache";

export const dynamic = "force-dynamic";

export async function PUT(
  request: Request,
  { params }: { params: { slug: string } }
) {
  const owner = await resolveRequestOwner(request);
  const loaded = await loadAlbum(params.slug);
  if (!loaded) {
    return NextResponse.json({ error: "Album not found." }, { status: 404 });
  }

  let body: { editToken?: string; data?: unknown } = {};
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }

  const token = typeof body.editToken === "string" ? body.editToken : "";
  if (!tokensMatch(token, loaded.editTokenHash)) {
    return NextResponse.json(
      { error: "Invalid or missing owner edit token." },
      { status: 403 }
    );
  }

  const data = sanitizeAlbum(body.data ?? body);
  const stored: StoredAlbum = {
    ...data,
    editTokenHash: loaded.editTokenHash,
  };

  const title = data.texts["p1-title"] || "Our Family";

  const finalized = await finalizeTemplateInUserFolder({
    owner,
    templateType: "family-album",
    slug: loaded.page.slug,
    title,
    payload: stored,
    photoUrls: extractPhotoUrls(data.photos),
  });

  const coverUrl = getAlbumCover(finalized.payload);

  const { error } = await updateTrackedLovePage({
    slug: loaded.page.slug,
    title,
    message: JSON.stringify(finalized.payload),
    image_url: coverUrl,
    template_type: "family-album",
    template_folder: finalized.templateFolder,
    storage_folder: finalized.storageFolder,
    photo_urls: finalized.photoUrls,
    user_id: owner.userId || null,
    user_email: owner.kind === "user" ? owner.dbOwnerLabel : null,
    user_name: owner.kind === "user" ? owner.displayName || null : null,
  });

  if (error) {
    console.error("album update failed:", error);
    return NextResponse.json({ error: "Could not update album." }, { status: 500 });
  }

  invalidateLovePageCache(loaded.page.slug, [`/album/${loaded.page.slug}`]);

  return NextResponse.json({
    success: true,
    slug: loaded.page.slug,
    publicUrl: `/album/${loaded.page.slug}`,
  });
}
