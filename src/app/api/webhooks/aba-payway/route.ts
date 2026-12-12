import { NextResponse } from "next/server";
import {
  checkAbaTransaction,
  getAbaOrder,
  getAbaPayWayConfig,
  unlockAbaTemplateForUser,
} from "@/src/lib/aba-payway";

export const dynamic = "force-dynamic";

async function extractTranId(request: Request): Promise<string> {
  const contentType = (request.headers.get("content-type") || "").toLowerCase();
  if (contentType.includes("application/json")) {
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    return String(body.tran_id || body.tranId || "").trim();
  }
  if (contentType.includes("multipart/form-data") || contentType.includes("application/x-www-form-urlencoded")) {
    const form = await request.formData().catch(() => null);
    if (form) {
      return String(form.get("tran_id") || form.get("tranId") || "").trim();
    }
  }
  const text = await request.text().catch(() => "");
  if (text) {
    try {
      const parsed = JSON.parse(text) as Record<string, unknown>;
      return String(parsed.tran_id || parsed.tranId || "").trim();
    } catch {
      const params = new URLSearchParams(text);
      return String(params.get("tran_id") || params.get("tranId") || "").trim();
    }
  }
  return "";
}

/**
 * ABA PayWay Pushback Notification Handler.
 * Never trusts the incoming pushback payload alone: always verifies the transaction
 * directly against ABA PayWay's check-transaction-2 API before unlocking.
 */
export async function POST(request: Request) {
  const config = getAbaPayWayConfig();
  if (!config) {
    return NextResponse.json({ error: "ABA PayWay not configured" }, { status: 503 });
  }

  const tranId = await extractTranId(request);
  if (!tranId || tranId.length > 32) {
    return NextResponse.json({ error: "Missing tran_id" }, { status: 400 });
  }

  const order = await getAbaOrder(tranId);
  if (!order) {
    return NextResponse.json({ received: true, ignored: "unknown_order" });
  }

  try {
    const check = await checkAbaTransaction(config, tranId);
    if (!check.approved) {
      return NextResponse.json({
        received: true,
        approved: false,
        status: check.paymentStatus,
      });
    }

    await unlockAbaTemplateForUser({
      userId: order.userId,
      templateId: order.templateId,
      tranId: order.tranId,
      email: order.email,
      amount: check.amount ?? order.amount,
      currency: check.currency || order.currency,
    });

    return NextResponse.json({ received: true, approved: true });
  } catch (err) {
    console.error("ABA PayWay webhook error:", err);
    return NextResponse.json({ error: "Webhook verification failed" }, { status: 500 });
  }
}
