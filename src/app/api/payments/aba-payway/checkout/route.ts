import { NextResponse } from "next/server";
import { z } from "zod";
import { getUserFromRequest } from "@/src/lib/server-auth";
import { PREMIUM_TEMPLATES } from "@/src/lib/premium";
import { hasServerTemplateAccess } from "@/src/lib/premium-server";
import {
  buildAbaPurchaseForm,
  generateAbaTranId,
  getAbaPayWayConfig,
  parseTemplatePriceUsd,
  saveAbaOrder,
} from "@/src/lib/aba-payway";

export const dynamic = "force-dynamic";

const checkoutSchema = z.object({
  templateId: z.string().min(1).max(80).default("adventure-scrapbook"),
  paymentOption: z.enum(["", "abapay_khqr", "cards"]).optional().default(""),
});

export async function POST(request: Request) {
  const user = await getUserFromRequest(request);
  if (!user) {
    return NextResponse.json(
      { error: "Please sign in before checkout so we can unlock your account." },
      { status: 401 }
    );
  }

  let rawBody: unknown = {};
  try {
    rawBody = await request.json();
  } catch {}

  const parsed = checkoutSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid checkout request." }, { status: 400 });
  }

  const { templateId, paymentOption } = parsed.data;
  const template = PREMIUM_TEMPLATES[templateId];
  if (!template) {
    return NextResponse.json({ error: "Unknown template." }, { status: 400 });
  }

  // Prevent accidental double-charging if this account already owns the template
  // (checks both app_metadata and completed payment rows, auto-healing if metadata lagged)
  if (await hasServerTemplateAccess(user, templateId)) {
    return NextResponse.json({
      alreadyUnlocked: true,
      templateId,
    });
  }

  const config = getAbaPayWayConfig();
  if (!config) {
    return NextResponse.json(
      {
        error:
          "ABA PayWay is not configured yet. Add ABA_PAYWAY_MERCHANT_ID and ABA_PAYWAY_API_KEY to your environment variables.",
      },
      { status: 503 }
    );
  }

  const origin = (
    request.headers.get("origin") ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    "https://www.lovepage.site"
  ).replace(/\/$/, "");

  const tranId = generateAbaTranId();
  const amount = parseTemplatePriceUsd(templateId);

  // Persist authoritative pending order so verify & webhook never trust client-supplied user/template IDs
  await saveAbaOrder({
    tranId,
    userId: user.id,
    email: user.email || null,
    templateId,
    amount,
    currency: "USD",
    status: "pending",
    environment: config.environment,
    createdAt: new Date().toISOString(),
  });

  const rawDisplayName = String(
    user.user_metadata?.full_name ||
      user.user_metadata?.display_name ||
      user.user_metadata?.name ||
      ""
  ).trim();
  const emailPrefix = (user.email || "").split("@")[0]?.replace(/[._-]+/g, " ").trim() || "Customer";
  const effectiveName = rawDisplayName || emailPrefix;
  const [firstname = "", ...restName] = effectiveName.split(/\s+/);
  const lastname = restName.join(" ");

  const { actionUrl, fields } = buildAbaPurchaseForm({
    config,
    tranId,
    amount,
    itemName: `LovePage - ${template.name}`,
    email: user.email || undefined,
    firstname,
    lastname,
    paymentOption,
    webhookUrl: `${origin}/api/webhooks/aba-payway`,
    cancelUrl: `${origin}${template.href}`,
    continueSuccessUrl: `${origin}${template.href}?paid=1&tran_id=${encodeURIComponent(tranId)}`,
    returnParams: JSON.stringify({ user_id: user.id, template_id: templateId }),
  });

  return NextResponse.json({
    actionUrl,
    fields,
    tranId,
    amount,
    currency: "USD",
    environment: config.environment,
  });
}
