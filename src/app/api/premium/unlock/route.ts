import { NextResponse } from "next/server";
import { getAdminClient } from "@/src/lib/supabase-admin";
import { getUserFromRequest } from "@/src/lib/server-auth";
import { PREMIUM_TEMPLATES, getUnlockedTemplates } from "@/src/lib/premium";
import { recordPayment } from "@/src/lib/db-tracking";

export const dynamic = "force-dynamic";

// Fallback codes are strictly disabled in production so only env-configured PREMIUM_UNLOCK_CODES work live.
const DEV_ONLY_VIP_CODES = ["LOVEPAGEVIP", "VATH2026"];

function isValidCode(code: string): boolean {
  const normalized = code.trim().toUpperCase();
  if (!normalized) return false;

  const configured = (process.env.PREMIUM_UNLOCK_CODES || "")
    .split(",")
    .map((c) => c.trim().toUpperCase())
    .filter(Boolean);

  if (configured.includes(normalized)) return true;
  if (process.env.NODE_ENV !== "production" && DEV_ONLY_VIP_CODES.includes(normalized)) {
    return true;
  }
  return false;
}

export async function POST(request: Request) {
  const user = await getUserFromRequest(request);
  if (!user) {
    return NextResponse.json(
      { error: "Please sign in first to redeem your VIP code." },
      { status: 401 }
    );
  }

  let body: { templateId?: string; code?: string; method?: string } = {};
  try {
    body = await request.json();
  } catch {}

  const templateId = body.templateId || "adventure-scrapbook";
  if (!PREMIUM_TEMPLATES[templateId]) {
    return NextResponse.json({ error: "Unknown template." }, { status: 400 });
  }

  // Only valid VIP/gift codes are accepted on this endpoint; paid unlocks go through ABA PayWay verify/webhook
  if (body.method !== "code" || !isValidCode(body.code || "")) {
    return NextResponse.json({ error: "That unlock code isn't valid." }, { status: 403 });
  }

  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return NextResponse.json(
      { error: "Server unlock service is not configured." },
      { status: 503 }
    );
  }

  try {
    const unlocked = Array.from(new Set([...getUnlockedTemplates(user), templateId]));
    const admin = getAdminClient();
    const { error: updateErr } = await admin.auth.admin.updateUserById(user.id, {
      app_metadata: { ...user.app_metadata, unlocked_templates: unlocked },
    });
    if (updateErr) {
      throw updateErr;
    }

    await recordPayment({
      user_id: user.id,
      user_email: user.email || null,
      template_id: templateId,
      provider: "vip_code",
      transaction_id: `vip_${user.id}_${templateId}_${Date.now()}`,
      amount: 0,
      currency: "USD",
      status: "completed",
      metadata: { code: (body.code || "").trim().toUpperCase() },
    });

    return NextResponse.json({ success: true, unlocked });
  } catch (err) {
    console.error("Could not persist VIP unlock to Supabase admin metadata:", err);
    return NextResponse.json(
      { error: "Could not apply your VIP code right now. Please try again." },
      { status: 500 }
    );
  }
}
