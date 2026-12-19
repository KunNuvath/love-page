import { NextResponse } from "next/server";
import { getAdminClient } from "@/src/lib/supabase-admin";
import { getUserFromRequest } from "@/src/lib/server-auth";
import { PREMIUM_TEMPLATES } from "@/src/lib/premium";
import { syncUnlockedTemplatesFromPayments } from "@/src/lib/premium-server";

export const dynamic = "force-dynamic";

interface PaymentRow {
  transaction_id: string | null;
  template_id: string | null;
  amount: number | string | null;
  currency: string | null;
  provider: string | null;
  status: string | null;
  metadata: Record<string, unknown> | null;
  created_at: string | null;
}

/**
 * Authenticated receipts & ownership endpoint.
 * - Returns ONLY the signed-in user's owned templates (unlimited lifetime access)
 *   and their own payment receipts with copyable transaction IDs for support.
 * - Automatically heals `app_metadata.unlocked_templates` from any completed payment row.
 */
export async function GET(request: Request) {
  const user = await getUserFromRequest(request).catch(() => null);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { unlocked, healed } = await syncUnlockedTemplatesFromPayments(user);
  const premiumAll = user.app_metadata?.premium_all === true;

  const unlockedIds = premiumAll ? Object.keys(PREMIUM_TEMPLATES) : unlocked;
  const unlockedTemplates = unlockedIds
    .map((id) => PREMIUM_TEMPLATES[id])
    .filter((tpl): tpl is NonNullable<typeof tpl> => Boolean(tpl))
    .map((tpl) => ({
      id: tpl.id,
      name: tpl.name,
      href: tpl.href,
      price: tpl.price,
    }));

  const admin = getAdminClient();
  const { data: rows, error } = await admin
    .from("payments")
    .select("transaction_id, template_id, amount, currency, provider, status, metadata, created_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) {
    console.warn("payments history query warning:", error.message);
  }

  const payments = ((rows || []) as PaymentRow[]).map((row) => {
    const meta = row.metadata && typeof row.metadata === "object" ? row.metadata : {};
    const templateId = row.template_id || "";
    const tpl = PREMIUM_TEMPLATES[templateId];
    const amtNum =
      typeof row.amount === "number"
        ? row.amount
        : typeof row.amount === "string" && !Number.isNaN(parseFloat(row.amount))
          ? parseFloat(row.amount)
          : 0;

    return {
      transactionId: row.transaction_id || "",
      templateId,
      templateName: tpl?.name || templateId || "Premium Template",
      amount: amtNum,
      currency: (row.currency || "USD").toUpperCase(),
      provider: row.provider || "aba_payway",
      status: row.status || "completed",
      apv: typeof meta.apv === "string" && meta.apv ? meta.apv : null,
      bankRef: typeof meta.bank_ref === "string" && meta.bank_ref ? meta.bank_ref : null,
      paymentType:
        typeof meta.payment_type === "string" && meta.payment_type ? meta.payment_type : null,
      environment:
        meta.environment === "sandbox" || meta.environment === "production"
          ? meta.environment
          : null,
      createdAt:
        row.created_at ||
        (typeof meta.paid_at === "string" ? meta.paid_at : null) ||
        null,
    };
  });

  return NextResponse.json({
    premiumAll,
    healed,
    unlockedTemplates,
    payments,
  });
}
