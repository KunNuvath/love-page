import { NextResponse } from "next/server";
import {
  extractUserDisplayName,
  getUserFromRequest,
} from "@/src/lib/server-auth";
import {
  claimGuestActivityForUser,
  ensureUserStorageFolder,
  syncUserProfileToDatabase,
} from "@/src/lib/user-storage";

export const dynamic = "force-dynamic";

/**
 * Provision the signed-in user's dedicated personal username folder in Supabase Storage
 * (`users/<username>__<unique-key>/_account.json`), mirror any pre-username templates into
 * their username folder, and claim any guest uploads/pages from before logging in.
 */
export async function POST(request: Request) {
  try {
    const user = await getUserFromRequest(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const guestId = request.headers.get("x-lovepage-guest-id");
    const displayName = extractUserDisplayName(user);

    const claimResult = await claimGuestActivityForUser({ user, guestId });

    let activeFolder = "";
    let folderReady = true;
    if (displayName.length >= 2) {
      const synced = await syncUserProfileToDatabase({
        userId: user.id,
        email: user.email || null,
        displayName,
      });
      activeFolder = synced.folder;
    } else {
      const folderResult = await ensureUserStorageFolder(user);
      activeFolder = folderResult.folder;
      folderReady = folderResult.created;
    }

    return NextResponse.json({
      success: true,
      userId: user.id,
      email: user.email || null,
      username: displayName || null,
      folder: activeFolder,
      folderReady,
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
