"use client";

import React, { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Crown,
  Check,
  CheckCircle2,
  KeyRound,
  X,
  ShieldCheck,
  Loader2,
  QrCode,
  CreditCard,
  Lock,
  ArrowRight,
  ChevronDown,
} from "lucide-react";
import { useAuth } from "@/src/context/AuthContext";
import { supabase } from "@/src/lib/supabase";
import { ADVENTURE_TEMPLATE_ID } from "@/src/lib/adventure";
import { PREMIUM_TEMPLATES } from "@/src/lib/premium";
import { markTemplateUnlockedCache } from "@/src/hooks/useTemplateAccess";
import PaymentAcceptanceBadges from "@/src/components/PaymentAcceptanceBadges";

type PaymentOption = "" | "abapay_khqr" | "cards";

interface AbaCheckoutResponse {
  alreadyUnlocked?: boolean;
  actionUrl?: string;
  fields?: Record<string, string>;
  tranId?: string;
  amount?: string;
  currency?: string;
  environment?: "sandbox" | "production";
}

interface PremiumUnlockModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUnlocked: () => void;
  price?: string;
  templateId?: string;
  templateTitle?: string;
  bullets?: string[];
}

declare global {
  interface Window {
    AbaPayway?: {
      checkout: () => void;
    };
  }
}

const ABA_PLUGIN_SRC = "https://checkout.payway.com.kh/plugins/checkout2-0.js";
export const PENDING_ABA_TX_KEY = "lovepage_pending_aba_tx";

function getAbaPaywayInstance(): { checkout: () => void } | null {
  if (typeof window === "undefined") return null;
  if (window.AbaPayway?.checkout) return window.AbaPayway;
  try {
    // ABA's checkout.prod.js declares top-level `const AbaPayway = new AbaPay()`,
    // which lives in the global lexical scope rather than on `window.AbaPayway`.
    const lexical = (0, eval)("typeof AbaPayway !== 'undefined' ? AbaPayway : null");
    if (lexical && typeof lexical.checkout === "function") {
      return lexical as { checkout: () => void };
    }
  } catch {}
  return null;
}

function waitForAbaPaywayInstance(timeoutMs = 3800): Promise<boolean> {
  if (getAbaPaywayInstance()) return Promise.resolve(true);
  return new Promise((resolve) => {
    const start = Date.now();
    const timer = setInterval(() => {
      if (getAbaPaywayInstance()) {
        clearInterval(timer);
        resolve(true);
        return;
      }
      if (Date.now() - start >= timeoutMs) {
        clearInterval(timer);
        resolve(false);
      }
    }, 100);
  });
}

function ensureAbaPaywayJs(): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(false);
  if (getAbaPaywayInstance()) return Promise.resolve(true);

  const existing = document.querySelector<HTMLScriptElement>(
    `script[src="${ABA_PLUGIN_SRC}"]`
  );
  if (!existing) {
    const script = document.createElement("script");
    script.src = ABA_PLUGIN_SRC;
    script.async = true;
    document.head.appendChild(script);
  }

  // checkout2-0.js injects checkout.prod.js inside a 1000ms setTimeout, so wait for AbaPayway
  return waitForAbaPaywayInstance(3800);
}

async function openAbaPaywayCheckout(actionUrl: string, fields: Record<string, string>) {
  // Remove any previous ABA PayWay form so #aba_merchant_request is always unique
  const prev = document.getElementById("aba_merchant_request");
  if (prev) prev.remove();

  const form = document.createElement("form");
  form.id = "aba_merchant_request";
  form.method = "POST";
  form.target = "aba_webservice";
  form.action = actionUrl;
  form.style.display = "none";

  for (const [key, value] of Object.entries(fields)) {
    const input = document.createElement("input");
    input.type = "hidden";
    input.name = key;
    input.value = value;
    if (key === "tran_id" || key === "payment_option") {
      input.id = key;
    }
    form.appendChild(input);
  }

  document.body.appendChild(form);

  const pluginReady = await ensureAbaPaywayJs();
  const instance = getAbaPaywayInstance();
  if (pluginReady && instance) {
    // Official PayWay Plugin JS: opens as a bottom sheet on mobile or modal popup on desktop
    instance.checkout();
  } else {
    // Graceful fallback to Hosted View Mode (with payment_gate=0 redirects cleanly to PayWay Checkout HTML)
    form.removeAttribute("target");
    form.submit();
  }
}

export default function PremiumUnlockModal({
  isOpen,
  onClose,
  onUnlocked,
  price = "$4.99",
  templateId = ADVENTURE_TEMPLATE_ID,
  templateTitle = "Our Little Adventure",
  bullets = [
    "6 shaped cutouts (Torn, Circle, Ticket, Film, Arch, Heart)",
    'Editable ransom-note title & "THE DAILY US" story',
    "Unlimited photo uploads & permanent share links",
  ],
}: PremiumUnlockModalProps) {
  const queryClient = useQueryClient();
  const { user, session, openAuthModal } = useAuth();
  const [paymentOption, setPaymentOption] = useState<PaymentOption>("abapay_khqr");
  const [showCodeBox, setShowCodeBox] = useState(false);
  const [passCode, setPassCode] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const canonicalPrice = PREMIUM_TEMPLATES[templateId]?.price || price;

  // Preload ABA PayWay Checkout 2.0 plugin as soon as the modal opens
  useEffect(() => {
    if (!isOpen) return;
    ensureAbaPaywayJs().catch(() => {});
  }, [isOpen]);

  // Start ABA PayWay Hosted Checkout via TanStack useMutation
  const checkoutMutation = useMutation({
    mutationFn: async (selectedOption: PaymentOption): Promise<AbaCheckoutResponse> => {
      let token = session?.access_token;
      if (!token) {
        const { data } = await supabase.auth.getSession();
        token = data.session?.access_token;
      }
      if (!token) {
        throw new Error("Please sign in first so we know which account to unlock.");
      }

      const res = await fetch("/api/payments/aba-payway/checkout", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          templateId,
          paymentOption: selectedOption,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          data.error || "Could not connect to ABA PayWay right now. Please try again."
        );
      }
      if (data.alreadyUnlocked) {
        return { alreadyUnlocked: true } as AbaCheckoutResponse;
      }
      if (!data.actionUrl || !data.fields || !data.tranId) {
        throw new Error(
          data.error || "Could not connect to ABA PayWay right now. Please try again."
        );
      }
      return data as AbaCheckoutResponse;
    },
    onSuccess: async (data) => {
      if (data.alreadyUnlocked) {
        markTemplateUnlockedCache(queryClient, templateId, user?.id);
        await supabase.auth.refreshSession().catch(() => {});
        toast.success(`You already own "${templateTitle}" — unlocked!`);
        onClose();
        onUnlocked();
        return;
      }
      try {
        localStorage.setItem(
          PENDING_ABA_TX_KEY,
          JSON.stringify({
            tranId: data.tranId,
            templateId,
            ts: Date.now(),
          })
        );
      } catch {}
      // Open ABA PayWay Checkout 2.0 (bottom sheet on mobile / modal popup on desktop)
      onClose();
      await openAbaPaywayCheckout(data.actionUrl!, data.fields!);
    },
    onError: (err) => {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Could not start ABA PayWay checkout right now."
      );
    },
  });

  // Redeem VIP / Gift code via TanStack useMutation
  const redeemCodeMutation = useMutation({
    mutationFn: async (code: string) => {
      let token = session?.access_token;
      if (!token) {
        const { data } = await supabase.auth.getSession();
        token = data.session?.access_token;
      }
      if (!token) {
        throw new Error("Please sign in first so your unlocked template is saved to your account.");
      }
      const res = await fetch("/api/premium/unlock", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          templateId,
          method: "code",
          code,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "That unlock code isn't valid.");
      }
      return data;
    },
    onSuccess: async () => {
      markTemplateUnlockedCache(queryClient, templateId, user?.id);
      await supabase.auth.refreshSession().catch(() => {});
      toast.success(`"${templateTitle}" unlocked with your VIP code!`);
      onUnlocked();
    },
    onError: (err) => {
      setErrorMsg(err instanceof Error ? err.message : "Could not verify code.");
    },
  });

  if (!isOpen) return null;

  const handlePayClick = () => {
    setErrorMsg(null);
    if (!user) {
      openAuthModal({
        title: "Sign In Before Checkout",
        subtitle:
          "Sign in so your unlocked template is permanently linked to your account.",
        onSuccess: () => checkoutMutation.mutate(paymentOption),
      });
      return;
    }
    checkoutMutation.mutate(paymentOption);
  };

  const handleRedeemCode = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const trimmed = passCode.trim();
    if (!trimmed) {
      setErrorMsg("Please enter your gift or VIP code.");
      return;
    }
    if (!user) {
      openAuthModal({
        title: "Sign In to Redeem VIP Code",
        subtitle: "Sign in so your unlocked template stays linked to your account.",
        onSuccess: () => redeemCodeMutation.mutate(trimmed),
      });
      return;
    }
    redeemCodeMutation.mutate(trimmed);
  };

  const isProcessing = checkoutMutation.isPending || redeemCodeMutation.isPending;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Unlock ${templateTitle}`}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-[#140e0c]/65 backdrop-blur-sm"
      style={{ paddingBottom: "var(--kb-offset, 0px)" }}
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-[460px] rounded-t-3xl sm:rounded-3xl bg-[#fffdf9] text-[#221712] border border-[#e8ddd0] shadow-[0_32px_80px_-20px_rgba(18,12,10,0.5)] overflow-y-auto overscroll-contain"
        style={{
          maxHeight: "min(92dvh, calc(var(--vv-height, 100dvh) - 16px))",
          paddingBottom: "max(1.25rem, env(safe-area-inset-bottom, 0px))",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Accent Strip */}
        <div className="h-1.5 w-full bg-gradient-to-r from-[#4a0f17] via-[#b84639] to-[#c9a24a]" />

        <div className="p-5 sm:p-6">
          {/* Close Button */}
          <button
            type="button"
            onClick={onClose}
            className="absolute top-4 right-4 h-8 w-8 rounded-full bg-[#f5eee4] hover:bg-[#ebe0d1] text-[#5e4c41] inline-flex items-center justify-center transition-colors cursor-pointer"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>

          {/* Header */}
          <div className="pr-8 mb-4">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#f7ecd2] text-[#7a5410] text-[10.5px] font-bold uppercase tracking-[0.08em] mb-2">
              <Crown className="h-3 w-3 text-[#c98b1b] fill-[#c98b1b]" />
              <span>One-Time Unlock • Lifetime Access</span>
            </div>
            <h3 className="text-xl sm:text-2xl font-extrabold tracking-[-0.02em] text-[#221712] leading-tight">
              Unlock &ldquo;{templateTitle}&rdquo;
            </h3>
            <p className="text-xs text-[#6f5d51] mt-1">
              {user?.email
                ? `Saved permanently to ${user.email}`
                : "Sign in on the next step to link this template to your account."}
            </p>
          </div>

          {/* Order Summary Card */}
          <div className="rounded-2xl bg-[#f8f2ea] border border-[#e7dac9] p-4 mb-5">
            <div className="flex items-start justify-between gap-3 pb-3 mb-3 border-b border-[#e5d6c3]">
              <div className="min-w-0">
                <p className="text-[10.5px] font-bold uppercase tracking-wider text-[#8a7364]">
                  Total Due Today
                </p>
                <p className="text-sm font-bold text-[#221712] truncate mt-0.5">
                  {templateTitle}
                </p>
              </div>
              <div className="text-right shrink-0">
                <div className="flex items-baseline justify-end gap-1">
                  <span className="text-2xl sm:text-3xl font-black tracking-tight text-[#4a0f17] leading-none">
                    {canonicalPrice}
                  </span>
                  <span className="text-[10.5px] font-bold text-[#8a7364]">USD</span>
                </div>
                <span className="text-[10px] font-semibold text-[#0b744d]">
                  No subscription
                </span>
              </div>
            </div>

            <ul className="space-y-1.5">
              {bullets.map((b, i) => (
                <li key={i} className="flex items-start gap-2 text-xs text-[#43342c] leading-snug">
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#0f7a53] shrink-0 mt-0.5" />
                  <span>{b}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Step 1: Clearly Distinct White Selectable Payment Cards */}
          <div className="mb-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#6d5b4f]">
                1. Choose payment method
              </span>
              <span className="text-[10.5px] font-medium text-[#8a7364]">
                Tap to select
              </span>
            </div>

            <div className="space-y-2.5" role="radiogroup" aria-label="Payment method">
              {/* Option A: ABA KHQR / Mobile App */}
              <button
                type="button"
                role="radio"
                aria-checked={paymentOption === "abapay_khqr"}
                onClick={() => {
                  setPaymentOption("abapay_khqr");
                  setErrorMsg(null);
                }}
                className={`w-full flex items-center gap-3 p-3.5 rounded-2xl border-2 text-left transition-all cursor-pointer ${
                  paymentOption === "abapay_khqr"
                    ? "bg-[#f4fbf8] border-[#0f7a53] shadow-[0_0_0_3px_rgba(15,122,83,0.12)]"
                    : "bg-white border-[#e4d7c7] hover:border-[#cbb8a1]"
                }`}
              >
                {/* Distinct Red KHQR Brand Badge */}
                <span className="h-11 w-11 rounded-xl bg-[#e1232e] text-white inline-flex items-center justify-center shrink-0 shadow-xs">
                  <QrCode className="h-5 w-5" />
                </span>

                <span className="flex-1 min-w-0">
                  <span className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-sm font-extrabold text-[#221712] leading-tight">
                      ABA KHQR / ABA App
                    </span>
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-[#e6f5ef] text-[#0f7a53]">
                      Fastest
                    </span>
                  </span>
                  <span className="block text-[11.5px] text-[#6e5c50] mt-0.5 leading-snug">
                    Scan QR with ABA Mobile or any banking app
                  </span>
                </span>

                {/* Unmistakable Radio Indicator */}
                <span
                  aria-hidden="true"
                  className={`h-5 w-5 rounded-full border-2 inline-flex items-center justify-center shrink-0 transition-colors ${
                    paymentOption === "abapay_khqr"
                      ? "bg-[#0f7a53] border-[#0f7a53] text-white"
                      : "bg-white border-[#c8b9a6]"
                  }`}
                >
                  {paymentOption === "abapay_khqr" && <Check className="h-3 w-3 stroke-[3]" />}
                </span>
              </button>

              {/* Option B: Credit / Debit Card */}
              <button
                type="button"
                role="radio"
                aria-checked={paymentOption === "cards"}
                onClick={() => {
                  setPaymentOption("cards");
                  setErrorMsg(null);
                }}
                className={`w-full flex items-center gap-3 p-3.5 rounded-2xl border-2 text-left transition-all cursor-pointer ${
                  paymentOption === "cards"
                    ? "bg-[#f4fbf8] border-[#0f7a53] shadow-[0_0_0_3px_rgba(15,122,83,0.12)]"
                    : "bg-white border-[#e4d7c7] hover:border-[#cbb8a1]"
                }`}
              >
                {/* Distinct Navy Card Brand Badge */}
                <span className="h-11 w-11 rounded-xl bg-[#1d2742] text-white inline-flex items-center justify-center shrink-0 shadow-xs">
                  <CreditCard className="h-5 w-5" />
                </span>

                <span className="flex-1 min-w-0">
                  <span className="block text-sm font-extrabold text-[#221712] leading-tight">
                    Credit or Debit Card
                  </span>
                  <span className="block text-[11.5px] text-[#6e5c50] mt-0.5 leading-snug">
                    Visa, Mastercard, JCB, or UnionPay
                  </span>
                </span>

                {/* Unmistakable Radio Indicator */}
                <span
                  aria-hidden="true"
                  className={`h-5 w-5 rounded-full border-2 inline-flex items-center justify-center shrink-0 transition-colors ${
                    paymentOption === "cards"
                      ? "bg-[#0f7a53] border-[#0f7a53] text-white"
                      : "bg-white border-[#c8b9a6]"
                  }`}
                >
                  {paymentOption === "cards" && <Check className="h-3 w-3 stroke-[3]" />}
                </span>
              </button>
            </div>
          </div>

          {errorMsg && (
            <div className="mb-4 p-3 rounded-xl bg-[#fef2f2] border border-[#f5c2c0] text-[#9b1c1c] text-xs font-semibold text-center">
              {errorMsg}
            </div>
          )}

          {/* Step 2: ONE Unmistakable Primary Checkout Action Button */}
          <div className="pt-1">
            <span className="block text-[11px] font-bold uppercase tracking-[0.08em] text-[#6d5b4f] mb-2">
              2. Complete payment
            </span>
            <button
              type="button"
              disabled={isProcessing}
              onClick={handlePayClick}
              className="w-full h-12 sm:h-[52px] px-5 rounded-2xl bg-[#0f7a53] hover:bg-[#0b6343] text-white font-bold text-sm sm:text-base shadow-[0_10px_24px_-8px_rgba(15,122,83,0.6)] flex items-center justify-center gap-2 transition-all active:scale-[0.985] cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {checkoutMutation.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin shrink-0" />
                  <span>Opening ABA PayWay…</span>
                </>
              ) : (
                <>
                  <Lock className="h-4 w-4 shrink-0" />
                  <span>
                    Pay {canonicalPrice} with{" "}
                    {paymentOption === "abapay_khqr" ? "ABA KHQR" : "Card"}
                  </span>
                  <ArrowRight className="h-4 w-4 shrink-0" />
                </>
              )}
            </button>
          </div>

          {/* Trust & Acceptance Strip */}
          <div className="mt-4 flex flex-col items-center gap-2">
            <div className="flex items-center justify-center gap-1.5 text-[11px] text-[#6e5c50]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#0f7a53] shrink-0" />
              <span>Encrypted checkout secured by ABA PayWay</span>
            </div>
            <PaymentAcceptanceBadges compact />
          </div>

          {/* Subtle Optional VIP / Gift Code Drawer */}
          <div className="mt-4 pt-3.5 border-t border-[#ece1d3]">
            <button
              type="button"
              onClick={() => {
                setShowCodeBox((v) => !v);
                setErrorMsg(null);
              }}
              aria-expanded={showCodeBox}
              className="w-full flex items-center justify-center gap-1.5 text-xs font-semibold text-[#7d6a5c] hover:text-[#4a0f17] transition-colors cursor-pointer py-1"
            >
              <KeyRound className="h-3.5 w-3.5 shrink-0" />
              <span>Have a VIP or Gift Code?</span>
              <ChevronDown
                className={`h-3.5 w-3.5 shrink-0 transition-transform ${
                  showCodeBox ? "rotate-180" : ""
                }`}
              />
            </button>

            {showCodeBox && (
              <form onSubmit={handleRedeemCode} className="mt-2.5 flex gap-2">
                <input
                  type="text"
                  placeholder="Enter VIP / gift code"
                  value={passCode}
                  onChange={(e) => setPassCode(e.target.value)}
                  className="flex-1 min-w-0 h-10 px-3.5 rounded-xl bg-white border border-[#d8c8b4] text-sm font-mono uppercase tracking-wider text-[#221712] placeholder:font-sans placeholder:normal-case placeholder:tracking-normal placeholder:text-[#9c8a7c] focus:outline-none focus:border-[#4a0f17] focus:ring-2 focus:ring-[#4a0f17]/15"
                />
                <button
                  type="submit"
                  disabled={isProcessing}
                  className="h-10 px-4 rounded-xl bg-[#221712] hover:bg-[#3a281f] text-white font-bold text-xs whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:opacity-60"
                >
                  {redeemCodeMutation.isPending ? "Checking…" : "Apply"}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
