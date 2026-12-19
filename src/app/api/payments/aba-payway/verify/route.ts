import { NextResponse } from "next/server";
import { z } from "zod";
import { getUserFromRequest } from "@/src/lib/server-auth";
import {
  checkAbaTransaction,
  getAbaOrder,
  getAbaPayWayConfig,
  unlockAbaTemplateForUser,
} from "@/src/lib/aba-payway";

export const dynamic = "force-dynamic";

const verifySchema = z.object({
  tranId: z.string().min(4).max(32),
});

export async function POST(request: Request) {
  const user = await getUserFromRequest(request);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let rawBody: unknown = {};
  try {
    rawBody = await request.json();
  } catch {}

  const parsed = verifySchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json({ error: "Missing or invalid transaction ID." }, { status: 400 });
  }

  const { tranId } = parsed.data;
  const config = getAbaPayWayConfig();
  if (!config) {
    return NextResponse.json({ error: "ABA PayWay is not configured." }, { status: 503 });
  }

  // Look up the server-stored order and ensure it belongs to the signed-in user
  const order = await getAbaOrder(tranId);
  if (!order) {
    return NextResponse.json({ error: "Order not found." }, { status: 404 });
  }
  if (order.userId !== user.id) {
    return NextResponse.json({ error: "Order does not belong to this account." }, { status: 403 });
  }

  // If webhook already completed it, ensure unlocked and return success immediately
  if (order.status === "completed") {
    const unlocked = await unlockAbaTemplateForUser({
      userId: order.userId,
      templateId: order.templateId,
      tranId: order.tranId,
      email: order.email || user.email,
      amount: order.amount,
      currency: order.currency,
    });
    return NextResponse.json({
      success: true,
      approved: true,
      unlocked,
      templateId: order.templateId,
    });
  }

  try {
    const check = await checkAbaTransaction(config, tranId);
    if (!check.approved) {
      return NextResponse.json(
        {
          success: false,
          approved: false,
          paymentStatus: check.paymentStatus,
        },
        { status: 202 }
      );
    }

    // Verify paid amount matches expected order amount (prevents underpayment tampering)
    const expectedAmt = parseFloat(order.amount);
    if (
      check.amount !== null &&
      Number.isFinite(expectedAmt) &&
      check.amount + 0.01 < expectedAmt
    ) {
      return NextResponse.json(
        { error: "Paid amount did not match template price." },
        { status: 400 }
      );
    }

    const unlocked = await unlockAbaTemplateForUser({
      userId: order.userId,
      templateId: order.templateId,
      tranId: order.tranId,
      email: order.email || user.email,
      amount: check.amount ?? order.amount,
      currency: check.currency || order.currency,
      callbackMeta: {
        apv: check.apv || undefined,
        transactionDate: check.transactionDate || undefined,
      },
    });

    return NextResponse.json({
      success: true,
      approved: true,
      unlocked,
      templateId: order.templateId,
    });
  } catch (err) {
    console.error("ABA PayWay verify error:", err);
    return NextResponse.json({ error: "Could not verify payment." }, { status: 500 });
  }
}
