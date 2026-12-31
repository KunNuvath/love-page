import { NextResponse } from "next/server";
import { getAdminClient } from "@/src/lib/supabase-admin";
import { resolveRequestOwner } from "@/src/lib/server-auth";
import { extractPhotoUrls, updateTrackedLovePage } from "@/src/lib/db-tracking";
import { finalizeTemplateInUserFolder } from "@/src/lib/user-storage";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  { params }: { params: { slug: string } }
) {
  const adminClient = getAdminClient();
  try {
    const { slug } = params;
    if (!slug) {
      return NextResponse.json({ error: "Slug is required" }, { status: 400 });
    }

    const { data: page, error } = await adminClient
      .from("love_pages")
      .select("*")
      .eq("slug", slug)
      .single();

    if (error || !page) {
      return NextResponse.json({ error: "Love page not found" }, { status: 404 });
    }

    let parsedConfig: Record<string, any> | null = null;
    try {
      parsedConfig = JSON.parse(page.message);
    } catch {
      parsedConfig = null;
    }

    return NextResponse.json({
      success: true,
      page,
      config: parsedConfig,
    });
  } catch (error: any) {
    console.error("API GET /api/love-page/[slug] error:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to fetch love page" },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: { slug: string } }
) {
  const adminClient = getAdminClient();
  const owner = await resolveRequestOwner(request);
  try {
    const { slug } = params;
    const body = await request.json();

    // Fetch existing page
    const { data: existingPage, error: fetchError } = await adminClient
      .from("love_pages")
      .select("*")
      .eq("slug", slug)
      .single();

    if (fetchError || !existingPage) {
      return NextResponse.json({ error: "Love page not found" }, { status: 404 });
    }

    let parsedExisting: Record<string, unknown> = {};
    try {
      parsedExisting = JSON.parse(existingPage.message || "{}");
    } catch {}

    let nextPayloadObj: Record<string, unknown> = parsedExisting;
    let updatedMessage = body.message;
    if (body.config && typeof body.config === "object") {
      nextPayloadObj = { ...parsedExisting, ...body.config };
      updatedMessage = JSON.stringify(nextPayloadObj);
    } else if (typeof body.message === "string" && body.message.trim().startsWith("{")) {
      try {
        nextPayloadObj = JSON.parse(body.message);
      } catch {}
    }

    const templateType =
      (typeof existingPage.template_type === "string" && existingPage.template_type) ||
      (typeof nextPayloadObj.type === "string" && nextPayloadObj.type) ||
      "polaroid-scrapbook";
    const nextTitle = body.title ?? existingPage.title;
    const rawPhotoUrls = extractPhotoUrls(nextPayloadObj);

    const finalized = await finalizeTemplateInUserFolder({
      owner,
      templateType,
      slug,
      title: nextTitle,
      payload: nextPayloadObj,
      photoUrls: rawPhotoUrls,
    });

    const finalMessage =
      body.config || (typeof updatedMessage === "string" && updatedMessage.trim().startsWith("{"))
        ? JSON.stringify(finalized.payload)
        : (updatedMessage ?? existingPage.message);

    const nextImageUrl =
      body.image_url !== undefined
        ? body.image_url
        : finalized.photoUrls[0] || existingPage.image_url;

    const { error: updateError } = await updateTrackedLovePage({
      slug: existingPage.slug,
      title: nextTitle,
      message: finalMessage,
      image_url: nextImageUrl,
      template_type: templateType,
      template_folder: finalized.templateFolder,
      storage_folder: finalized.storageFolder,
      photo_urls: finalized.photoUrls,
      user_id: owner.userId || null,
      user_email: owner.kind === "user" ? owner.dbOwnerLabel : null,
      user_name: owner.kind === "user" ? owner.displayName || null : null,
    });

    if (updateError) {
      console.error("PATCH update error:", updateError);
      return NextResponse.json(
        { error: updateError.message || "Failed to update love page" },
        { status: 500 }
      );
    }

    const { data: updated } = await adminClient
      .from("love_pages")
      .select("*")
      .eq("slug", existingPage.slug)
      .single();

    return NextResponse.json({
      success: true,
      page: updated,
    });
  } catch (error: any) {
    console.error("API PATCH /api/love-page/[slug] error:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to update love page" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: { slug: string } }
) {
  const adminClient = getAdminClient();
  try {
    const { slug } = params;
    const { error } = await adminClient.from("love_pages").delete().eq("slug", slug);
    if (error) throw error;
    return NextResponse.json({ success: true, message: "Deleted successfully" });
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || "Failed to delete" }, { status: 500 });
  }
}
