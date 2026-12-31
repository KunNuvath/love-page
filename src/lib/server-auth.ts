import crypto from "crypto";
import { NextResponse } from "next/server";
import type { User } from "@supabase/supabase-js";
import { getAdminClient } from "@/src/lib/supabase-admin";
import { buildUserFolderKey } from "@/src/lib/user-storage";

export interface RequestOwner {
  kind: "user" | "guest";
  user: User | null;
  userId: string | null;
  guestId: string | null;
  /** Top-level per-user storage folder based on username, e.g. `users/trupthi__9e82b75a` */
  folder: string;
  /** Human-readable owner label saved in `user_email` column so every DB row clearly identifies its owner */
  dbOwnerLabel: string;
  /** Confirmed user display name saved in `user_name` & Storage manifests so support can look up any user by name */
  displayName: string;
  /** Set-Cookie header value when a new guest ID is minted server-side */
  setGuestCookie: string | null;
}

/** Extract the best available display name from a Supabase Auth user's metadata. */
export function extractUserDisplayName(user: {
  email?: string | null;
  user_metadata?: Record<string, unknown> | null;
} | null | undefined): string {
  if (!user) return "";
  const meta = user.user_metadata || {};
  const candidates = [meta.username, meta.display_name, meta.full_name, meta.name];
  for (const c of candidates) {
    if (typeof c === "string" && c.trim().length > 0) {
      return c.trim().replace(/\s+/g, " ").slice(0, 60);
    }
  }
  return "";
}

const GUEST_ID_RE = /^[a-z0-9_-]{6,36}$/i;

function readCookie(request: Request, name: string): string | null {
  const raw = request.headers.get("cookie") || "";
  if (!raw) return null;
  for (const part of raw.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    if (k === name) {
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return null;
}

/** Resolve the signed-in user from an `Authorization: Bearer <access_token>` header. */
export async function getUserFromRequest(request: Request): Promise<User | null> {
  const header = request.headers.get("authorization") || "";
  const token = header.toLowerCase().startsWith("bearer ") ? header.slice(7).trim() : "";
  if (!token) return null;

  const admin = getAdminClient();
  const { data, error } = await admin.auth.getUser(token);
  if (error || !data?.user) return null;
  return data.user;
}

/**
 * Resolve a guaranteed-isolated owner identity for EVERY request (signed-in user OR guest).
 * Storage structure is always `<owner.folder>/<template-name>/<file>` so:
 * - 1 user using multiple templates has all their template folders neatly grouped under their own user folder
 * - 2 different users (or 2 different guests) using the SAME template are ALWAYS in separate folders.
 */
export async function resolveRequestOwner(request: Request): Promise<RequestOwner> {
  const user = await getUserFromRequest(request).catch(() => null);
  if (user) {
    const displayName = extractUserDisplayName(user);
    return {
      kind: "user",
      user,
      userId: user.id,
      guestId: null,
      folder: buildUserFolderKey(user.email, user.id, displayName),
      dbOwnerLabel: user.email || user.id,
      displayName,
      setGuestCookie: null,
    };
  }

  const headerGuest = (request.headers.get("x-lovepage-guest-id") || "").trim().toLowerCase();
  const cookieGuest = (readCookie(request, "lp_guest_id") || "").trim().toLowerCase();

  let guestId = "";
  let minted = false;

  if (GUEST_ID_RE.test(headerGuest)) {
    guestId = headerGuest;
  } else if (GUEST_ID_RE.test(cookieGuest)) {
    guestId = cookieGuest;
  } else {
    guestId = `g_${crypto.randomBytes(6).toString("hex")}`;
    minted = true;
  }

  return {
    kind: "guest",
    user: null,
    userId: null,
    guestId,
    folder: `guests/${guestId}`,
    dbOwnerLabel: `guest:${guestId}`,
    displayName: "",
    setGuestCookie: minted
      ? `lp_guest_id=${guestId}; Path=/; Max-Age=31536000; SameSite=Lax; HttpOnly`
      : null,
  };
}

/**
 * Require a real signed-in Supabase user (Gmail / email account) for saving
 * pages or uploading files so every database row and storage folder is owned
 * by a verified account — never an anonymous guest folder.
 */
export async function requireSignedInOwner(
  request: Request,
  message = "Please sign in with your account to save and share."
): Promise<
  | { ok: true; user: User; owner: RequestOwner }
  | { ok: false; response: NextResponse }
> {
  const user = await getUserFromRequest(request).catch(() => null);
  if (!user) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: message, code: "AUTH_REQUIRED" },
        { status: 401 }
      ),
    };
  }

  const displayName = extractUserDisplayName(user);
  return {
    ok: true,
    user,
    owner: {
      kind: "user",
      user,
      userId: user.id,
      guestId: null,
      folder: buildUserFolderKey(user.email, user.id, displayName),
      dbOwnerLabel: user.email || user.id,
      displayName,
      setGuestCookie: null,
    },
  };
}
