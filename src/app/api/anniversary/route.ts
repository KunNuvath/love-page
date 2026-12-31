import { NextResponse } from "next/server";
import {
  getAnniversaryCover,
  sanitizeAnniversary,
  type StoredAnniversary,
} from "@/src/lib/anniversary";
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
  const access = await requirePremiumTemplateAccess(request, "anniversary-velvet");
  if (!access.ok) return access.response;
  const { owner } = access;

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const data = sanitizeAnniversary(raw);
  const editToken = generateEditToken();
  const stored: StoredAnniversary = {
    ...data,
    editTokenHash: hashToken(editToken),
  };

  const slug = generateShortSlug(8);
  const title = (data.texts["c-title"] || "1 Year With You").replace(/\s+/g, " ").trim();

  const finalized = await finalizeTemplateInUserFolder({
    owner,
    templateType: "anniversary-velvet",
    slug,
    title,
    payload: stored,
    photoUrls: extractPhotoUrls(data.photos),
  });

  const coverUrl = getAnniversaryCover(finalized.payload);

  const { data: page, error } = await insertTrackedLovePage({
    slug,
    title,
    message: JSON.stringify(finalized.payload),
    image_url: coverUrl,
    template_type: "anniversary-velvet",
    template_folder: finalized.templateFolder,
    storage_folder: finalized.storageFolder,
    user_id: owner.userId,
    user_email: owner.dbOwnerLabel,
    user_name: owner.displayName || null,
    photo_urls: finalized.photoUrls,
  });

  if (error || !page) {
    console.error("anniversary insert failed:", error);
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
      publicUrl: `/anniversary/${page.slug}`,
      editUrl: `/anniversary/${page.slug}?edit=${editToken}`,
      storageFolder: finalized.storageFolder,
    },
    owner.setGuestCookie ? { headers: { "Set-Cookie": owner.setGuestCookie } } : undefined
  );
}
