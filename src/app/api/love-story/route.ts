import { NextResponse } from "next/server";
import {
  getLoveStoryCover,
  sanitizeLoveStory,
  type StoredLoveStory,
} from "@/src/lib/love-story";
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
  const access = await requirePremiumTemplateAccess(request, "love-story");
  if (!access.ok) return access.response;
  const { owner } = access;

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const data = sanitizeLoveStory(raw);
  const editToken = generateEditToken();
  const stored: StoredLoveStory = {
    ...data,
    editTokenHash: hashToken(editToken),
  };

  const slug = generateShortSlug(8);
  const title = (data.texts["p1-ttl"] || "Our Love Story").replace(/\s+/g, " ").trim();

  const finalized = await finalizeTemplateInUserFolder({
    owner,
    templateType: "love-story",
    slug,
    title,
    payload: stored,
    photoUrls: extractPhotoUrls(data.photos),
  });

  const coverUrl = getLoveStoryCover(finalized.payload);

  const { data: page, error } = await insertTrackedLovePage({
    slug,
    title,
    message: JSON.stringify(finalized.payload),
    image_url: coverUrl,
    template_type: "love-story",
    template_folder: finalized.templateFolder,
    storage_folder: finalized.storageFolder,
    user_id: owner.userId,
    user_email: owner.dbOwnerLabel,
    user_name: owner.displayName || null,
    photo_urls: finalized.photoUrls,
  });

  if (error || !page) {
    console.error("love-story insert failed:", error);
    return NextResponse.json(
      { error: error?.message || "Could not save Love Story." },
      { status: 500 }
    );
  }

  return NextResponse.json(
    {
      success: true,
      slug: page.slug,
      editToken,
      publicUrl: `/love-story/${page.slug}`,
      editUrl: `/love-story/${page.slug}?edit=${editToken}`,
      storageFolder: finalized.storageFolder,
    },
    owner.setGuestCookie ? { headers: { "Set-Cookie": owner.setGuestCookie } } : undefined
  );
}
