import { NextResponse } from "next/server";
import { PREMIUM_TEMPLATES } from "@/src/lib/premium";
import {
  checkAbaTransaction,
  getAbaOrder,
  getAbaPayWayConfig,
  unlockAbaTemplateForUser,
} from "@/src/lib/aba-payway";

export const dynamic = "force-dynamic";

interface AbaCallbackPayload {
  tran_id?: string;
  tranId?: string;
  apv?: string;
  status?: string | number;
  return_params?: string;
  total_amount?: number | string;
  payment_amount?: number | string;
  payment_currency?: string;
  transaction_date?: string;
  email?: string;
  bank_ref?: string;
  payment_type?: string;
}

async function parseCallbackPayload(request: Request): Promise<AbaCallbackPayload> {
  const contentType = (request.headers.get("content-type") || "").toLowerCase();
  if (contentType.includes("application/json")) {
    return ((await request.json().catch(() => ({}))) || {}) as AbaCallbackPayload;
  }
  if (
    contentType.includes("multipart/form-data") ||
    contentType.includes("application/x-www-form-urlencoded")
  ) {
    const form = await request.formData().catch(() => null);
    if (form) {
      const obj: Record<string, string> = {};
      form.forEach((val, key) => {
        if (typeof val === "string") obj[key] = val;
      });
      return obj as AbaCallbackPayload;
    }
  }
  const text = await request.text().catch(() => "");
  if (text) {
    try {
      return (JSON.parse(text) || {}) as AbaCallbackPayload;
    } catch {
      const params = new URLSearchParams(text);
      const obj: Record<string, string> = {};
      params.forEach((val, key) => {
        obj[key] = val;
      });
      return obj as AbaCallbackPayload;
    }
  }
  return {};
}

function parseReturnParams(raw?: string): { userId?: string; templateId?: string } {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    return {
      userId: typeof parsed.user_id === "string" ? parsed.user_id : undefined,
      templateId: typeof parsed.template_id === "string" ? parsed.template_id : undefined,
    };
  } catch {
    if (raw.includes(":")) {
      const [userId, templateId] = raw.split(":");
      return { userId, templateId };
    }
    return {};
  }
}

/**
 * ABA PayWay Pushback Notification Handler.
 * Matches ABA PayWay's callback payload (tran_id, status="0", apv, return_params, bank_ref, payment_type)
 * and ALWAYS double-verifies via check-transaction-2 before unlocking any template.
 */
export async function POST(request: Request) {
  const config = getAbaPayWayConfig();
  if (!config) {
    return NextResponse.json({ error: "ABA PayWay not configured" }, { status: 503 });
  }

  const payload = await parseCallbackPayload(request);
  const tranId = String(payload.tran_id || payload.tranId || "").trim();
  if (!tranId || tranId.length > 32) {
    return NextResponse.json({ error: "Missing tran_id" }, { status: 400 });
  }

  // ABA sends status "0" (or 0) for approved transactions
  if (
    payload.status !== undefined &&
    String(payload.status).trim() !== "" &&
    String(payload.status).trim() !== "0"
  ) {
    return NextResponse.json({ received: true, approved: false, status: payload.status });
  }

  const order = await getAbaOrder(tranId);
  const fallback = parseReturnParams(payload.return_params);
  const userId = order?.userId || fallback.userId;
  const templateId = order?.templateId || fallback.templateId;

  if (!userId || !templateId || !PREMIUM_TEMPLATES[templateId]) {
    return NextResponse.json({ received: true, ignored: "unknown_order" });
  }

  try {
    // Server-to-server verification directly with ABA PayWay (prevents spoofed callbacks)
    const check = await checkAbaTransaction(config, tranId);
    if (!check.approved) {
      return NextResponse.json({
        received: true,
        approved: false,
        status: check.paymentStatus,
      });
    }

    if (order) {
      const expectedAmt = parseFloat(order.amount);
      if (
        check.amount !== null &&
        Number.isFinite(expectedAmt) &&
        check.amount + 0.01 < expectedAmt
      ) {
        return NextResponse.json(
          { received: true, approved: false, ignored: "amount_mismatch" },
          { status: 400 }
        );
      }
    }

    await unlockAbaTemplateForUser({
      userId,
      templateId,
      tranId,
      email: order?.email || payload.email || null,
      amount: check.amount ?? payload.total_amount ?? payload.payment_amount ?? order?.amount,
      currency: check.currency || payload.payment_currency || order?.currency || "USD",
      callbackMeta: {
        apv: check.apv || payload.apv,
        bankRef: payload.bank_ref,
        paymentType: payload.payment_type,
        transactionDate: check.transactionDate || payload.transaction_date,
        environment: config.environment,
      },
    });

    return NextResponse.json({ received: true, approved: true });
  } catch (err) {
    console.error("ABA PayWay webhook error:", err);
    return NextResponse.json({ error: "Webhook verification failed" }, { status: 500 });
  }
}
