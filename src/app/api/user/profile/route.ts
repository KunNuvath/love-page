import { NextResponse } from "next/server";
import { getAdminClient } from "@/src/lib/supabase-admin";
import {
  extractUserDisplayName,
  requireSignedInOwner,
} from "@/src/lib/server-auth";
import { syncUserProfileToDatabase } from "@/src/lib/user-storage";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = await requireSignedInOwner(
    request,
    "Please sign in to view your profile."
  );
  if (!auth.ok) return auth.response;

  const { user, owner } = auth;
  const displayName = extractUserDisplayName(user);
  const nameConfirmed =
    user.user_metadata?.name_confirmed === true && displayName.length >= 2;

  return NextResponse.json({
    userId: user.id,
    email: user.email || null,
    displayName,
    nameConfirmed,
    storageFolder: owner.folder,
  });
}

export async function POST(request: Request) {
  const auth = await requireSignedInOwner(
    request,
    "Please sign in to save your display name."
  );
  if (!auth.ok) return auth.response;

  const { user } = auth;

  try {
    const body = await request.json().catch(() => null);
    const rawName =
      typeof body?.username === "string"
        ? body.username
        : typeof body?.displayName === "string"
          ? body.displayName
          : typeof body?.name === "string"
            ? body.name
            : "";

    const cleanName = rawName.trim().replace(/\s+/g, " ");
    if (cleanName.length < 2) {
      return NextResponse.json(
        { error: "Please enter a username (at least 2 characters)." },
        { status: 400 }
      );
    }
    if (cleanName.length > 60) {
      return NextResponse.json(
        { error: "Username must be 60 characters or fewer." },
        { status: 400 }
      );
    }

    const previousDisplayName = extractUserDisplayName(user);
    const admin = getAdminClient();

    // 1. Persist onto Supabase Auth user_metadata (visible in Auth → Users & JWT)
    const { error: updateErr } = await admin.auth.admin.updateUserById(user.id, {
      user_metadata: {
        ...user.user_metadata,
        username: cleanName,
        name: cleanName,
        full_name: cleanName,
        display_name: cleanName,
        name_confirmed: true,
        name_confirmed_at: new Date().toISOString(),
      },
    });

    if (updateErr) {
      console.error("API /api/user/profile updateUserById error:", updateErr);
      return NextResponse.json(
        { error: "Could not save your name right now. Please try again." },
        { status: 500 }
      );
    }

    // 2. Sync to `public.user_profiles`, backfill `love_pages`/`user_uploads`, & Storage `_by-name/`
    const { folder } = await syncUserProfileToDatabase({
      userId: user.id,
      email: user.email || null,
      displayName: cleanName,
      previousDisplayName,
    });

    return NextResponse.json({
      success: true,
      userId: user.id,
      email: user.email || null,
      username: cleanName,
      displayName: cleanName,
      nameConfirmed: true,
      storageFolder: folder,
    });
  } catch (err) {
    console.error("API /api/user/profile error:", err);
    return NextResponse.json(
      { error: "Could not save your name right now." },
      { status: 500 }
    );
  }
}
