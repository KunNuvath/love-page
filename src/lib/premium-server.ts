import { NextResponse } from "next/server";
import type { User } from "@supabase/supabase-js";
import { getAdminClient } from "@/src/lib/supabase-admin";
import { PAYMENTS_ENABLED, PREMIUM_TEMPLATES, getUnlockedTemplates } from "@/src/lib/premium";
import {
  extractUserDisplayName,
  getUserFromRequest,
  type RequestOwner,
} from "@/src/lib/server-auth";
import { buildUserFolderKey } from "@/src/lib/user-storage";

const VALID_PREMIUM_IDS = new Set(Object.keys(PREMIUM_TEMPLATES));

/**
 * Add a single templateId to a user's server-only `app_metadata.unlocked_templates`.
 * Strictly per-template: unlocking one template never unlocks any other template.
 * Idempotent: skips the Supabase Admin update if already present.
 */
export async function ensureTemplateUnlockedInMetadata(
  user: User,
  templateId: string
): Promise<string[]> {
  const existing = getUnlockedTemplates(user);
  if (existing.includes(templateId) || !VALID_PREMIUM_IDS.has(templateId)) {
    return existing;
  }

  const next = Array.from(new Set([...existing, templateId]));
  try {
    const admin = getAdminClient();
    const { error } = await admin.auth.admin.updateUserById(user.id, {
      app_metadata: {
        ...user.app_metadata,
        unlocked_templates: next,
      },
    });
    if (error) {
      console.warn("ensureTemplateUnlockedInMetadata warning:", error.message);
      return existing;
    }
    return next;
  } catch (err) {
    console.warn("ensureTemplateUnlockedInMetadata failed:", err);
    return existing;
  }
}

/**
 * Check the `payments` ledger table for a completed payment owned by `userId`
 * for the exact `templateId`.
 */
export async function hasPaidRecordForTemplate(
  userId: string,
  templateId: string
): Promise<boolean> {
  if (!userId || !templateId) return false;
  try {
    const admin = getAdminClient();
    const { data, error } = await admin
      .from("payments")
      .select("transaction_id")
      .eq("user_id", userId)
      .eq("template_id", templateId)
      .eq("status", "completed")
      .limit(1);

    if (error) {
      console.warn("hasPaidRecordForTemplate warning:", error.message);
      return false;
    }
    return Array.isArray(data) && data.length > 0;
  } catch (err) {
    console.warn("hasPaidRecordForTemplate failed:", err);
    return false;
  }
}

/**
 * Reconcile a user's `payments` ledger rows into `app_metadata.unlocked_templates`.
 * Acts as a self-healing guarantee: if a customer ever paid for a template and their
 * auth metadata missed the update, their lifetime access is restored automatically.
 */
export async function syncUnlockedTemplatesFromPayments(user: User): Promise<{
  unlocked: string[];
  healed: boolean;
}> {
  const existing = getUnlockedTemplates(user);
  try {
    const admin = getAdminClient();
    const { data, error } = await admin
      .from("payments")
      .select("template_id")
      .eq("user_id", user.id)
      .eq("status", "completed");

    if (error || !Array.isArray(data)) {
      return { unlocked: existing, healed: false };
    }

    const paidIds = data
      .map((row) => (typeof row?.template_id === "string" ? row.template_id : ""))
      .filter((id) => VALID_PREMIUM_IDS.has(id));

    const merged = Array.from(new Set([...existing, ...paidIds]));
    if (merged.length === existing.length) {
      return { unlocked: existing, healed: false };
    }

    const { error: updateErr } = await admin.auth.admin.updateUserById(user.id, {
      app_metadata: {
        ...user.app_metadata,
        unlocked_templates: merged,
      },
    });
    if (updateErr) {
      console.warn("syncUnlockedTemplatesFromPayments update warning:", updateErr.message);
      return { unlocked: existing, healed: false };
    }

    return { unlocked: merged, healed: true };
  } catch (err) {
    console.warn("syncUnlockedTemplatesFromPayments failed:", err);
    return { unlocked: existing, healed: false };
  }
}

/**
 * Authoritative server-side entitlement check for a single template.
 * - Strictly per-template (owning one template never unlocks another).
 * - Grants permanent, unlimited access if the user has paid or holds `premium_all === true`.
 * - Self-heals `app_metadata.unlocked_templates` from the `payments` table when needed.
 */
export async function hasServerTemplateAccess(
  user: User,
  templateId: string
): Promise<boolean> {
  if (!PAYMENTS_ENABLED) return Boolean(user);
  if (!user || !templateId) return false;
  if (user.app_metadata?.premium_all === true) return true;
  if (getUnlockedTemplates(user).includes(templateId)) return true;

  const hasPaid = await hasPaidRecordForTemplate(user.id, templateId);
  if (hasPaid) {
    await ensureTemplateUnlockedInMetadata(user, templateId);
    return true;
  }
  return false;
}

/**
 * Gate for paid template creation API routes.
 * Returns `{ ok: true, user, owner }` for signed-in paying owners (unlimited saves forever),
 * or `{ ok: false, response }` with HTTP 401/403 otherwise.
 */
export async function requirePremiumTemplateAccess(
  request: Request,
  templateId: string
): Promise<
  | { ok: true; user: User; owner: RequestOwner }
  | { ok: false; response: NextResponse }
> {
  const templateName = PREMIUM_TEMPLATES[templateId]?.name || "this template";
  const user = await getUserFromRequest(request).catch(() => null);

  if (!user) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error: `Please sign in to save and share ${templateName}.`,
          code: "AUTH_REQUIRED",
          templateId,
        },
        { status: 401 }
      ),
    };
  }

  const allowed = await hasServerTemplateAccess(user, templateId);
  if (!allowed) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error: `Please unlock ${templateName} before creating a share link.`,
          code: "TEMPLATE_LOCKED",
          templateId,
        },
        { status: 403 }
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
