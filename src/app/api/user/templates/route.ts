import { NextResponse } from "next/server";
import { getAdminClient } from "@/src/lib/supabase-admin";
import { getUserFromRequest } from "@/src/lib/server-auth";
import { buildUserFolderKey, normalizeTemplateFolder } from "@/src/lib/user-storage";
import { getPhotoBoothTemplate } from "@/src/lib/photo-booth";
import { getHolidayCardTemplate } from "@/src/lib/holiday-card";

export const dynamic = "force-dynamic";

function resolveTemplateMeta(templateType: string | null | undefined, slug: string): {
  templateName: string;
  category: "Scrapbook" | "3D Flipbook" | "Photo Booth" | "3D Holiday Card";
  publicUrl: string;
  editorHref: string;
  accentBg: string;
} {
  const t = (templateType || "polaroid-scrapbook").toLowerCase();

  if (t.startsWith("holiday-card")) {
    const cardId = t.startsWith("holiday-card-") ? t.slice("holiday-card-".length) : "";
    const tpl = cardId ? getHolidayCardTemplate(cardId) : null;
    return {
      templateName: tpl ? `3D Holiday Card · ${tpl.name}` : "3D Holiday Card",
      category: "3D Holiday Card",
      publicUrl: `/holiday-cards/s/${slug}`,
      editorHref: tpl && tpl.ready ? `/holiday-cards/${tpl.id}` : "/holiday-cards",
      accentBg: tpl?.accentBg || "#12291f",
    };
  }

  if (t.startsWith("photo-booth")) {
    const stripId = t.startsWith("photo-booth-") ? t.slice("photo-booth-".length) : "";
    const tpl = stripId ? getPhotoBoothTemplate(stripId) : null;
    return {
      templateName: tpl ? `Photo Booth · ${tpl.name}` : "Photo Booth Strip",
      category: "Photo Booth",
      publicUrl: `/photo-booth/s/${slug}`,
      editorHref: tpl ? `/photo-booth/${tpl.id}` : "/photo-booth",
      accentBg: tpl?.cardBg || "#2c2220",
    };
  }

  switch (t) {
    case "little-book":
      return {
        templateName: "Our Little Book",
        category: "3D Flipbook",
        publicUrl: `/p/${slug}`,
        editorHref: "/book",
        accentBg: "#efe1d0",
      };
    case "adventure-scrapbook":
      return {
        templateName: "Our Little Adventure",
        category: "Scrapbook",
        publicUrl: `/adventure/${slug}`,
        editorHref: "/adventure",
        accentBg: "#e8dcc8",
      };
    case "family-album":
      return {
        templateName: "Scrapbook Album (9p)",
        category: "3D Flipbook",
        publicUrl: `/album/${slug}`,
        editorHref: "/album",
        accentBg: "#e9d8cc",
      };
    case "love-flipbook":
      return {
        templateName: "Love Flipbook (16p)",
        category: "3D Flipbook",
        publicUrl: `/flipbook/${slug}`,
        editorHref: "/flipbook",
        accentBg: "#4a1b1f",
      };
    case "love-story":
      return {
        templateName: "Love Story (12p)",
        category: "3D Flipbook",
        publicUrl: `/love-story/${slug}`,
        editorHref: "/love-story",
        accentBg: "#eadfd2",
      };
    case "anniversary-velvet":
      return {
        templateName: "1 Year With You (Velvet)",
        category: "3D Flipbook",
        publicUrl: `/anniversary/${slug}`,
        editorHref: "/anniversary",
        accentBg: "#521420",
      };
    case "ten-things":
      return {
        templateName: "10 Things I Love About You",
        category: "3D Flipbook",
        publicUrl: `/ten-things/${slug}`,
        editorHref: "/ten-things",
        accentBg: "#f2e1d5",
      };
    default:
      return {
        templateName: "Retro Polaroid Scrapbook",
        category: "Scrapbook",
        publicUrl: `/p/${slug}`,
        editorHref: "/scrapbook",
        accentBg: "#f5e6d8",
      };
  }
}

/**
 * Return ONLY the authenticated user's own saved templates & personal storage folder info.
 * Strictly filtered by `user_id = user.id` so two different users never see each other's templates.
 */
export async function GET(request: Request) {
  try {
    const user = await getUserFromRequest(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const admin = getAdminClient();
    const userFolder = buildUserFolderKey(user.email, user.id);

    const { data: pages, error } = await admin
      .from("love_pages")
      .select("id, slug, title, image_url, template_type, photo_count, created_at, updated_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(60);

    if (error) {
      console.error("GET /api/user/templates error:", error);
      return NextResponse.json({ error: "Could not load your saved templates." }, { status: 500 });
    }

    const items = (pages || []).map((p) => {
      const meta = resolveTemplateMeta(p.template_type, p.slug);
      return {
        id: p.id,
        slug: p.slug,
        title: p.title || meta.templateName,
        templateType: p.template_type || "polaroid-scrapbook",
        templateFolder: normalizeTemplateFolder(p.template_type, "polaroid-scrapbook"),
        templateName: meta.templateName,
        category: meta.category,
        publicUrl: meta.publicUrl,
        editorHref: meta.editorHref,
        previewImage: p.image_url || null,
        photoCount: typeof p.photo_count === "number" ? p.photo_count : 0,
        accentBg: meta.accentBg,
        createdAt: p.created_at,
        updatedAt: p.updated_at,
      };
    });

    return NextResponse.json({
      success: true,
      userId: user.id,
      email: user.email || null,
      folder: userFolder,
      templates: items,
    });
  } catch (err) {
    console.error("API /api/user/templates error:", err);
    return NextResponse.json({ error: "Could not load saved templates." }, { status: 500 });
  }
}
