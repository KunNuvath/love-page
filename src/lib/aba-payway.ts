import crypto from "crypto";
import { getAdminClient } from "@/src/lib/supabase-admin";
import { getUnlockedTemplates, PREMIUM_TEMPLATES } from "@/src/lib/premium";
import { recordPayment } from "@/src/lib/db-tracking";
import { STORAGE_BUCKET } from "@/src/lib/user-storage";

export type AbaPaymentOption = "" | "abapay_khqr" | "cards";

export interface AbaPayWayConfig {
  merchantId: string;
  apiKey: string;
  environment: "sandbox" | "production";
  baseUrl: string;
}

export interface AbaPendingOrder {
  tranId: string;
  userId: string;
  email: string | null;
  templateId: string;
  amount: string;
  currency: "USD";
  status: "pending" | "completed";
  environment?: "sandbox" | "production";
  createdAt: string;
  paidAt?: string;
  apv?: string | null;
  bankRef?: string | null;
  paymentType?: string | null;
  transactionDate?: string | null;
}

function cleanEnvValue(raw: string | undefined): string {
  return (raw || "").trim().replace(/^['"]+|['"]+$/g, "").trim();
}

/** Strip emojis & non-ASCII symbols that ABA PayWay's live banking gateway rejects in buyer name fields. */
export function sanitizeAbaPersonName(raw: string | undefined, maxLen = 20): string {
  if (!raw) return "";
  return raw
    .normalize("NFKD")
    .replace(/[^a-zA-Z0-9\s.'-]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLen);
}

export function getAbaPayWayConfig(): AbaPayWayConfig | null {
  const merchantId = cleanEnvValue(process.env.ABA_PAYWAY_MERCHANT_ID);
  const apiKey = cleanEnvValue(process.env.ABA_PAYWAY_API_KEY);
  if (!merchantId || !apiKey) return null;

  const envRaw = cleanEnvValue(process.env.ABA_PAYWAY_ENV || "production").toLowerCase();
  const environment: "sandbox" | "production" =
    envRaw === "sandbox" || envRaw === "test" ? "sandbox" : "production";

  const baseUrl =
    environment === "production"
      ? "https://checkout.payway.com.kh"
      : "https://checkout-sandbox.payway.com.kh";

  return { merchantId, apiKey, environment, baseUrl };
}

/** Format date strictly in UTC as YYYYMMDDHHmmss per ABA PayWay spec. */
export function formatAbaReqTime(date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    date.getUTCFullYear().toString() +
    pad(date.getUTCMonth() + 1) +
    pad(date.getUTCDate()) +
    pad(date.getUTCHours()) +
    pad(date.getUTCMinutes()) +
    pad(date.getUTCSeconds())
  );
}

/** Generate a unique <=20-char alphanumeric transaction ID for ABA PayWay. */
export function generateAbaTranId(): string {
  const ts = Date.now().toString(36).toUpperCase(); // ~8 chars
  const rand = crypto.randomBytes(4).toString("hex").toUpperCase(); // 8 chars
  return `LP${ts}${rand}`.slice(0, 20);
}

/** Compute ABA PayWay Base64(HMAC-SHA512(b4hash, apiKey, rawBinary)). */
export function signAbaHash(b4hash: string, apiKey: string): string {
  return crypto.createHmac("sha512", apiKey).update(b4hash).digest("base64");
}

export function parseTemplatePriceUsd(templateId: string): string {
  const raw = PREMIUM_TEMPLATES[templateId]?.price || "$4.99";
  const num = parseFloat(raw.replace(/[^0-9.]/g, ""));
  const safe = Number.isFinite(num) && num > 0 ? num : 4.99;
  return safe.toFixed(2);
}

/**
 * Build the signed ABA PayWay Hosted Checkout Purchase POST payload.
 * Concatenation order follows official ABA PayWay Purchase API spec:
 * req_time + merchant_id + tran_id + amount + items + shipping + firstname + lastname
 * + email + phone + type + payment_option + return_url + cancel_url
 * + continue_success_url + return_deeplink + currency + custom_fields + return_params
 * + payout + lifetime + additional_params + google_pay_token + skip_success_page
 * + credit_narration + debit_narration
 */
export function buildAbaPurchaseForm(params: {
  config: AbaPayWayConfig;
  tranId: string;
  amount: string;
  itemName: string;
  email?: string;
  firstname?: string;
  lastname?: string;
  paymentOption?: AbaPaymentOption;
  webhookUrl: string;
  cancelUrl: string;
  continueSuccessUrl: string;
  returnParams?: string;
}) {
  const req_time = formatAbaReqTime();
  const merchant_id = params.config.merchantId;
  const tran_id = params.tranId;
  const amount = params.amount;
  const items = Buffer.from(
    JSON.stringify([{ name: params.itemName, quantity: 1, price: parseFloat(amount) }])
  ).toString("base64");
  const shipping = "";
  const firstname = sanitizeAbaPersonName(params.firstname, 20);
  const lastname = sanitizeAbaPersonName(params.lastname, 20);
  const email = (params.email || "").trim().slice(0, 50);
  const phone = "";
  const type = "purchase";
  const payment_option = params.paymentOption || "";
  // Per ABA PayWay spec, return_url (server pushback webhook) is Base64-encoded
  const return_url = Buffer.from(params.webhookUrl).toString("base64");
  const cancel_url = params.cancelUrl;
  const continue_success_url = params.continueSuccessUrl;
  const return_deeplink = "";
  const currency = "USD";
  const custom_fields = "";
  const return_params = params.returnParams || "";
  const payout = "";
  const lifetime = "";
  const additional_params = "";
  const google_pay_token = "";
  const skip_success_page = "";
  const credit_narration = "";
  const debit_narration = "";

  const b4hash =
    req_time +
    merchant_id +
    tran_id +
    amount +
    items +
    shipping +
    firstname +
    lastname +
    email +
    phone +
    type +
    payment_option +
    return_url +
    cancel_url +
    continue_success_url +
    return_deeplink +
    currency +
    custom_fields +
    return_params +
    payout +
    lifetime +
    additional_params +
    google_pay_token +
    skip_success_page +
    credit_narration +
    debit_narration;

  const hash = signAbaHash(b4hash, params.config.apiKey);

  const fields: Record<string, string> = {
    req_time,
    merchant_id,
    tran_id,
    amount,
    items,
    firstname,
    lastname,
    email,
    type,
    payment_option,
    return_url,
    cancel_url,
    continue_success_url,
    currency,
    payment_gate: "0",
    hash,
  };

  if (return_params) fields.return_params = return_params;

  return {
    actionUrl: `${params.config.baseUrl}/api/payment-gateway/v1/payments/purchase`,
    fields,
  };
}

/** Server-to-server verification against ABA PayWay check-transaction-2 API. */
export async function checkAbaTransaction(
  config: AbaPayWayConfig,
  tranId: string
): Promise<{
  approved: boolean;
  paymentStatus: string;
  paymentStatusCode: number | null;
  amount: number | null;
  currency: string;
  apv: string | null;
  transactionDate: string | null;
  raw: unknown;
}> {
  const req_time = formatAbaReqTime();
  const b4hash = req_time + config.merchantId + tranId;
  const hash = signAbaHash(b4hash, config.apiKey);

  const res = await fetch(`${config.baseUrl}/api/payment-gateway/v1/payments/check-transaction-2`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      req_time,
      merchant_id: config.merchantId,
      tran_id: tranId,
      hash,
    }),
    cache: "no-store",
  });

  const raw = await res.json().catch(() => ({}));
  const data = (raw as { data?: Record<string, unknown> })?.data ?? {};
  const paymentStatus = String(data.payment_status ?? "").toUpperCase();
  const codeRaw = data.payment_status_code;
  const paymentStatusCode =
    typeof codeRaw === "number"
      ? codeRaw
      : typeof codeRaw === "string" && codeRaw.trim() !== "" && !Number.isNaN(Number(codeRaw))
        ? Number(codeRaw)
        : null;

  const apiCode = String((raw as { status?: { code?: unknown } })?.status?.code ?? "");
  const apiOk = res.ok && (apiCode === "0" || apiCode === "00");
  const approved = apiOk && (paymentStatus === "APPROVED" || paymentStatusCode === 0);

  const amtRaw = data.total_amount ?? data.payment_amount ?? data.amount;
  const amount =
    typeof amtRaw === "number"
      ? amtRaw
      : typeof amtRaw === "string" && !Number.isNaN(parseFloat(amtRaw))
        ? parseFloat(amtRaw)
        : null;

  const apv = typeof data.apv === "string" && data.apv.trim() ? data.apv.trim() : null;
  const transactionDate =
    typeof data.transaction_date === "string" && data.transaction_date.trim()
      ? data.transaction_date.trim()
      : null;

  return {
    approved,
    paymentStatus: paymentStatus || "UNKNOWN",
    paymentStatusCode,
    amount,
    currency: String(data.payment_currency ?? data.currency ?? "USD"),
    apv,
    transactionDate,
    raw,
  };
}

const ORDER_PATH = (tranId: string) => `orders/aba_${tranId}.json`;

export async function saveAbaOrder(order: AbaPendingOrder): Promise<void> {
  const admin = getAdminClient();
  const payload = JSON.stringify(order, null, 2);
  const { error } = await admin.storage
    .from(STORAGE_BUCKET)
    .upload(ORDER_PATH(order.tranId), Buffer.from(payload, "utf8"), {
      contentType: "application/json",
      cacheControl: "60",
      upsert: true,
    });
  if (error) {
    console.warn("Could not save ABA order record:", error.message);
  }
}

export async function getAbaOrder(tranId: string): Promise<AbaPendingOrder | null> {
  const admin = getAdminClient();
  const { data, error } = await admin.storage.from(STORAGE_BUCKET).download(ORDER_PATH(tranId));
  if (error || !data) return null;
  try {
    const text = await data.text();
    const parsed = JSON.parse(text) as AbaPendingOrder;
    if (!parsed?.tranId || !parsed?.userId || !parsed?.templateId) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function unlockAbaTemplateForUser(params: {
  userId: string;
  templateId: string;
  tranId: string;
  email?: string | null;
  amount?: number | string | null;
  currency?: string | null;
  callbackMeta?: {
    apv?: string;
    bankRef?: string;
    paymentType?: string;
    transactionDate?: string;
    environment?: "sandbox" | "production";
  };
}): Promise<string[]> {
  const admin = getAdminClient();

  const { data: userRes, error: fetchErr } = await admin.auth.admin.getUserById(params.userId);
  if (fetchErr || !userRes?.user) {
    throw fetchErr || new Error("User not found");
  }

  const existingUnlocked = getUnlockedTemplates(userRes.user);
  const unlocked = Array.from(new Set([...existingUnlocked, params.templateId]));

  // Only write app_metadata when this template isn't already granted (idempotent)
  if (!existingUnlocked.includes(params.templateId)) {
    const { error: updateErr } = await admin.auth.admin.updateUserById(params.userId, {
      app_metadata: {
        ...userRes.user.app_metadata,
        unlocked_templates: unlocked,
      },
    });
    if (updateErr) throw updateErr;
  }

  // Read existing stored order & payment row so re-verification never wipes receipt metadata or timestamps
  const existingOrder = await getAbaOrder(params.tranId);
  const { data: existingPayment } = await admin
    .from("payments")
    .select("metadata, amount, currency")
    .eq("transaction_id", params.tranId)
    .maybeSingle();

  const prevMeta =
    existingPayment?.metadata && typeof existingPayment.metadata === "object"
      ? (existingPayment.metadata as Record<string, unknown>)
      : {};

  const fallbackPrice = parseFloat(parseTemplatePriceUsd(params.templateId));
  const numericAmount =
    typeof params.amount === "number" && Number.isFinite(params.amount)
      ? params.amount
      : typeof params.amount === "string" && !Number.isNaN(parseFloat(params.amount))
        ? parseFloat(params.amount)
        : typeof existingPayment?.amount === "number" && Number.isFinite(existingPayment.amount)
          ? existingPayment.amount
          : fallbackPrice;

  const resolvedEnv =
    params.callbackMeta?.environment ||
    existingOrder?.environment ||
    (prevMeta.environment === "sandbox" || prevMeta.environment === "production"
      ? prevMeta.environment
      : undefined);

  const mergedApv =
    params.callbackMeta?.apv ||
    (typeof prevMeta.apv === "string" && prevMeta.apv ? prevMeta.apv : null) ||
    existingOrder?.apv ||
    null;
  const mergedBankRef =
    params.callbackMeta?.bankRef ||
    (typeof prevMeta.bank_ref === "string" && prevMeta.bank_ref ? prevMeta.bank_ref : null) ||
    existingOrder?.bankRef ||
    null;
  const mergedPaymentType =
    params.callbackMeta?.paymentType ||
    (typeof prevMeta.payment_type === "string" && prevMeta.payment_type
      ? prevMeta.payment_type
      : null) ||
    existingOrder?.paymentType ||
    null;
  const mergedTransactionDate =
    params.callbackMeta?.transactionDate ||
    (typeof prevMeta.transaction_date === "string" && prevMeta.transaction_date
      ? prevMeta.transaction_date
      : null) ||
    existingOrder?.transactionDate ||
    null;

  const nowIso = new Date().toISOString();
  const createdAt = existingOrder?.createdAt || nowIso;
  const paidAt = existingOrder?.paidAt || nowIso;

  await recordPayment({
    user_id: params.userId,
    user_email: params.email || existingOrder?.email || userRes.user.email || null,
    template_id: params.templateId,
    provider: "aba_payway",
    transaction_id: params.tranId,
    amount: numericAmount,
    currency: params.currency || existingPayment?.currency || existingOrder?.currency || "USD",
    status: "completed",
    metadata: {
      ...prevMeta,
      gateway: "aba_payway",
      environment: resolvedEnv || null,
      apv: mergedApv,
      bank_ref: mergedBankRef,
      payment_type: mergedPaymentType,
      transaction_date: mergedTransactionDate,
      paid_at: paidAt,
    },
  });

  // Update stored order receipt to completed while preserving original createdAt, paidAt, and audit metadata
  await saveAbaOrder({
    tranId: params.tranId,
    userId: params.userId,
    email: params.email || existingOrder?.email || userRes.user.email || null,
    templateId: params.templateId,
    amount: numericAmount.toFixed(2),
    currency: "USD",
    status: "completed",
    environment: resolvedEnv,
    createdAt,
    paidAt,
    apv: mergedApv,
    bankRef: mergedBankRef,
    paymentType: mergedPaymentType,
    transactionDate: mergedTransactionDate,
  });

  return unlocked;
}
