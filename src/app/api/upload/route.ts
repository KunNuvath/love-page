import { NextResponse } from "next/server";
import { getAdminClient } from "@/src/lib/supabase-admin";
import { requireSignedInOwner } from "@/src/lib/server-auth";
import { recordUserUpload } from "@/src/lib/db-tracking";
import {
  normalizeTemplateFolder,
  refreshUserTemplateTracking,
  STORAGE_BUCKET,
} from "@/src/lib/user-storage";
import {
  checkRateLimit,
  detectAllowedMediaSignature,
  getClientIp,
} from "@/src/lib/security";
import { base64UploadSchema } from "@/src/lib/validation";

export const dynamic = "force-dynamic";

const BUCKET = STORAGE_BUCKET;
const MAX_UPLOAD_BYTES = 15 * 1024 * 1024; // 15 MB hard cap to protect serverless memory

function sanitizeTemplateTag(val: string | null | undefined, fallback: string): string {
  const clean = (val || "").toLowerCase().replace(/[^a-z0-9_-]/g, "");
  return clean || fallback;
}

export async function POST(request: Request) {
  // Rate limit uploads per IP (180 files/min supports creating 2–3 full photo books back-to-back smoothly)
  const ip = getClientIp(request);
  const rl = checkRateLimit(`upload:${ip}`, { limit: 180, windowMs: 60_000 });
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many uploads right now. Please wait a moment and try again." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  const auth = await requireSignedInOwner(
    request,
    "Please sign in to upload photos to your account."
  );
  if (!auth.ok) return auth.response;
  const adminClient = getAdminClient();
  const { owner } = auth;
  const responseHeaders: Record<string, string> = {};

  try {
    const reqContentType = request.headers.get("content-type") || "";

    if (reqContentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const file = formData.get("file") as File | null;
      const rawTemplate = (formData.get("templateType") as string | null) || null;
      const templateType = sanitizeTemplateTag(rawTemplate, "general");
      const templateFolder = normalizeTemplateFolder(rawTemplate, "general");
      const slotName = (formData.get("slotName") as string | null)?.slice(0, 80) || null;

      if (!file) {
        return NextResponse.json({ error: "No file provided" }, { status: 400 });
      }
      if (file.size > MAX_UPLOAD_BYTES) {
        return NextResponse.json(
          { error: "File is too large (max 15 MB)." },
          { status: 413 }
        );
      }

      const buffer = Buffer.from(await file.arrayBuffer());
      const verified = detectAllowedMediaSignature(buffer);
      if (!verified) {
        return NextResponse.json(
          {
            error:
              "Unsupported or unsafe file format. Only standard photos (JPG, PNG, WebP, GIF, AVIF, HEIC) and audio (MP3, M4A, WAV, OGG) are allowed.",
          },
          { status: 415 }
        );
      }

      const baseFilename = `${Date.now()}-${Math.random().toString(36).slice(2, 9)}.${verified.ext}`;
      const storagePath = `${owner.folder}/${templateFolder}/${baseFilename}`;

      try {
        const { error: uploadError } = await adminClient.storage
          .from(BUCKET)
          .upload(storagePath, buffer, {
            contentType: verified.mimeType,
            cacheControl: "31536000",
            upsert: true,
          });

        if (!uploadError) {
          const { data } = adminClient.storage.from(BUCKET).getPublicUrl(storagePath);
          if (data?.publicUrl) {
            await recordUserUpload({
              user_id: owner.userId,
              user_email: owner.dbOwnerLabel,
              user_name: owner.displayName || null,
              template_type: templateType,
              template_folder: templateFolder,
              storage_folder: `${owner.folder}/${templateFolder}`,
              slot_name: slotName,
              file_url: data.publicUrl,
              storage_path: storagePath,
              mime_type: verified.mimeType,
              file_size: buffer.length,
            });
            if (owner.userId) {
              await refreshUserTemplateTracking({
                userId: owner.userId,
                email: owner.dbOwnerLabel,
                username: owner.displayName || null,
              }).catch(() => {});
            }
            return NextResponse.json(
              {
                success: true,
                url: data.publicUrl,
                filename: storagePath,
              },
              { headers: responseHeaders }
            );
          }
        } else {
          console.warn("Supabase storage upload error:", uploadError);
        }
      } catch (err) {
        console.warn("Supabase storage upload failed, falling back to base64:", err);
      }

      const base64 = `data:${verified.mimeType};base64,${buffer.toString("base64")}`;
      return NextResponse.json(
        {
          success: true,
          url: base64,
          filename: baseFilename,
          fallback: true,
        },
        { headers: responseHeaders }
      );
    }

    // JSON body with base64 (validated by Zod + real binary magic bytes)
    const rawBody = await request.json().catch(() => null);
    const parsed = base64UploadSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid upload payload." },
        { status: 400 }
      );
    }

    const { base64, templateType: rawTemplateType, slotName } = parsed.data;
    const templateType = sanitizeTemplateTag(rawTemplateType, "general");
    const templateFolder = normalizeTemplateFolder(rawTemplateType, "general");

    const match = base64.match(/^data:image\/[a-zA-Z0-9-.+]+;base64,(.+)$/);
    if (!match) {
      return NextResponse.json(
        { error: "Only base64-encoded image uploads are accepted." },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(match[1], "base64");
    if (buffer.length > MAX_UPLOAD_BYTES) {
      return NextResponse.json(
        { error: "File is too large (max 15 MB)." },
        { status: 413 }
      );
    }

    const verified = detectAllowedMediaSignature(buffer);
    if (!verified || verified.kind !== "image") {
      return NextResponse.json(
        { error: "Unsupported or unsafe image format." },
        { status: 415 }
      );
    }

    const baseFilename = `${Date.now()}-${Math.random().toString(36).slice(2, 9)}.${verified.ext}`;
    const storagePath = `${owner.folder}/${templateFolder}/${baseFilename}`;

    try {
      const { error: uploadError } = await adminClient.storage
        .from(BUCKET)
        .upload(storagePath, buffer, {
          contentType: verified.mimeType,
          cacheControl: "31536000",
          upsert: true,
        });

      if (!uploadError) {
        const { data } = adminClient.storage.from(BUCKET).getPublicUrl(storagePath);
        if (data?.publicUrl) {
          await recordUserUpload({
            user_id: owner.userId,
            user_email: owner.dbOwnerLabel,
            user_name: owner.displayName || null,
            template_type: templateType,
            template_folder: templateFolder,
            storage_folder: `${owner.folder}/${templateFolder}`,
            slot_name: slotName,
            file_url: data.publicUrl,
            storage_path: storagePath,
            mime_type: verified.mimeType,
            file_size: buffer.length,
          });
          if (owner.userId) {
            await refreshUserTemplateTracking({
              userId: owner.userId,
              email: owner.dbOwnerLabel,
              username: owner.displayName || null,
            }).catch(() => {});
          }
          return NextResponse.json(
            {
              success: true,
              url: data.publicUrl,
              filename: storagePath,
            },
            { headers: responseHeaders }
          );
        }
      } else {
        console.warn("Storage upload error (base64 path):", uploadError);
      }
    } catch (err) {
      console.warn("Storage upload failed, keeping base64 payload:", err);
    }

    return NextResponse.json(
      {
        success: true,
        url: `data:${verified.mimeType};base64,${buffer.toString("base64")}`,
        filename: baseFilename,
      },
      { headers: responseHeaders }
    );
  } catch (error: unknown) {
    console.error("API /api/upload error:", error);
    return NextResponse.json(
      { error: "Upload processing failed" },
      { status: 500 }
    );
  }
}
