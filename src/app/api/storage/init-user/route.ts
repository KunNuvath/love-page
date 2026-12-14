import { NextResponse } from "next/server";
import { getUserFromRequest } from "@/src/lib/server-auth";
import {
  claimGuestActivityForUser,
  ensureUserStorageFolder,
} from "@/src/lib/user-storage";

export const dynamic = "force-dynamic";

/**
 * Provision the signed-in user's dedicated personal Gmail folder in Supabase Storage
 * (`users/<gmail-slug>__<unique-key>/_account.json`) and claim any guest uploads/pages
 * created in this browser session right before logging in.
 */
export async function POST(request: Request) {
  try {
    const user = await getUserFromRequest(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const guestId = request.headers.get("x-lovepage-guest-id");

    const [folderResult, claimResult] = await Promise.all([
      ensureUserStorageFolder(user),
      claimGuestActivityForUser({ user, guestId }),
    ]);

    return NextResponse.json({
      success: true,
      userId: user.id,
      email: user.email || null,
      folder: folderResult.folder,
      folderReady: folderResult.created,
      claimedPages: claimResult.claimedPages,
      claimedUploads: claimResult.claimedUploads,
    });
  } catch (err) {
    console.error("API /api/storage/init-user error:", err);
    return NextResponse.json(
      { error: "Could not initialize user folder" },
      { status: 500 }
    );
  }
}
