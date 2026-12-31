import { NextResponse } from "next/server";
import {
  getAnniversaryCover,
  sanitizeAnniversary,
  type StoredAnniversary,
} from "@/src/lib/anniversary";
import { loadAnniversary } from "@/src/lib/anniversary-server";
import { tokensMatch } from "@/src/lib/album-server";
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
  const loaded = await loadAnniversary(params.slug);
  if (!loaded) {
    return NextResponse.json({ error: "Flipbook not found." }, { status: 404 });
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

  const data = sanitizeAnniversary(body.data ?? body);
  const stored: StoredAnniversary = {
    ...data,
    editTokenHash: loaded.editTokenHash,
  };

  const title = (data.texts["c-title"] || "1 Year With You").replace(/\s+/g, " ").trim();

  const finalized = await finalizeTemplateInUserFolder({
    owner,
    templateType: "anniversary-velvet",
    slug: loaded.page.slug,
    title,
    payload: stored,
    photoUrls: extractPhotoUrls(data.photos),
  });

  const coverUrl = getAnniversaryCover(finalized.payload);

  const { error } = await updateTrackedLovePage({
    slug: loaded.page.slug,
    title,
    message: JSON.stringify(finalized.payload),
    image_url: coverUrl,
    template_type: "anniversary-velvet",
    template_folder: finalized.templateFolder,
    storage_folder: finalized.storageFolder,
    photo_urls: finalized.photoUrls,
    user_id: owner.userId || null,
    user_email: owner.kind === "user" ? owner.dbOwnerLabel : null,
    user_name: owner.kind === "user" ? owner.displayName || null : null,
  });

  if (error) {
    console.error("anniversary update failed:", error);
    return NextResponse.json(
      { error: "Could not update flipbook." },
      { status: 500 }
    );
  }

  invalidateLovePageCache(loaded.page.slug, [`/anniversary/${loaded.page.slug}`]);

  return NextResponse.json({
    success: true,
    slug: loaded.page.slug,
    publicUrl: `/anniversary/${loaded.page.slug}`,
  });
}
