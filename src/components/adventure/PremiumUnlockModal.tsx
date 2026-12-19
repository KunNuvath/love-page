"use client";

import React, { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Crown,
  CheckCircle2,
  KeyRound,
  X,
  ShieldCheck,
  Loader2,
  QrCode,
  CreditCard,
} from "lucide-react";
import { useAuth } from "@/src/context/AuthContext";
import { supabase } from "@/src/lib/supabase";
import { ADVENTURE_TEMPLATE_ID } from "@/src/lib/adventure";
import { PREMIUM_TEMPLATES } from "@/src/lib/premium";
import { markTemplateUnlockedCache } from "@/src/hooks/useTemplateAccess";
import PaymentAcceptanceBadges from "@/src/components/PaymentAcceptanceBadges";
import styles from "./adventure.module.css";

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
      aria-label="Unlock Premium Scrapbook"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 xs:p-4 bg-[#141d33]/80 backdrop-blur-sm"
      style={{ paddingBottom: "max(0.75rem, var(--kb-offset, 0px))" }}
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-md rounded-2xl bg-[#fbf6ea] text-[#1d2742] border-2 border-[#1d2742] shadow-[8px_8px_0_#1d2742] p-5 sm:p-7 overflow-y-auto overscroll-contain"
        style={{ maxHeight: "min(92dvh, calc(var(--vv-height, 100dvh) - 24px))" }}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 p-2 rounded-full hover:bg-[#1d2742]/10 text-[#1d2742] transition-colors cursor-pointer"
          aria-label="Close modal"
        >
          <X className="h-5 w-5" />
        </button>

        {/* Header */}
        <div className="text-center mb-4">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#f7d56a] border-2 border-[#1d2742] text-[#1d2742] text-[11px] font-bold uppercase tracking-wider mb-2.5 shadow-[2px_2px_0_#1d2742]">
            <Crown className="h-3.5 w-3.5 text-[#e5533d] fill-[#e5533d]" />
            <span>Premium Template</span>
          </div>
          <h3 className={`${styles.hand} text-3xl sm:text-4xl font-bold text-[#1d2742]`}>
            Unlock &ldquo;{templateTitle}&rdquo;
          </h3>
          <p className={`${styles.type} text-xs text-[#1d2742]/75 mt-1`}>
            One-time payment • Lifetime access • Instant unlock
          </p>
        </div>

        {/* Summary Card */}
        <div className="p-4 rounded-xl bg-[#d3b088]/35 border-2 border-[#1d2742] mb-4 flex items-center justify-between gap-3">
          <ul className="text-xs text-[#1d2742] space-y-1.5">
            {bullets.map((b, i) => (
              <li key={i} className="flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#e5533d] shrink-0" />
                <span>{b}</span>
              </li>
            ))}
          </ul>
          <div className="text-right shrink-0 pl-3 border-l-2 border-dashed border-[#1d2742]/30">
            <span className="block text-[10px] uppercase font-bold text-[#1d2742]/70">One-Time</span>
            <span className={`${styles.hand} text-3xl font-bold text-[#e5533d]`}>{canonicalPrice}</span>
          </div>
        </div>

        {/* ABA PayWay Method Selector */}
        <div className="grid grid-cols-2 gap-2 mb-4" role="radiogroup" aria-label="Payment method">
          <button
            type="button"
            role="radio"
            aria-checked={paymentOption === "abapay_khqr"}
            onClick={() => {
              setPaymentOption("abapay_khqr");
              setErrorMsg(null);
            }}
            className={`flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl border-2 text-xs font-bold transition-all cursor-pointer ${
              paymentOption === "abapay_khqr"
                ? "bg-[#005f87] text-white border-[#1d2742] shadow-[3px_3px_0_#1d2742]"
                : "bg-white/80 text-[#1d2742] border-[#1d2742]/30 hover:border-[#1d2742]"
            }`}
          >
            <QrCode className="h-4 w-4 shrink-0" />
            <span>ABA KHQR / App</span>
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={paymentOption === "cards"}
            onClick={() => {
              setPaymentOption("cards");
              setErrorMsg(null);
            }}
            className={`flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl border-2 text-xs font-bold transition-all cursor-pointer ${
              paymentOption === "cards"
                ? "bg-[#005f87] text-white border-[#1d2742] shadow-[3px_3px_0_#1d2742]"
                : "bg-white/80 text-[#1d2742] border-[#1d2742]/30 hover:border-[#1d2742]"
            }`}
          >
            <CreditCard className="h-4 w-4 shrink-0" />
            <span>Visa / Mastercard</span>
          </button>
        </div>

        {errorMsg && (
          <div className="mb-4 p-3 rounded-xl bg-[#e5533d]/15 border-2 border-[#e5533d] text-[#1d2742] text-xs font-bold text-center">
            {errorMsg}
          </div>
        )}

        {/* Primary ABA PayWay Checkout CTA */}
        <button
          type="button"
          disabled={isProcessing}
          onClick={handlePayClick}
          className="w-full py-3.5 px-4 rounded-xl bg-[#005f87] hover:bg-[#004c6d] text-white font-bold text-sm sm:text-base border-2 border-[#1d2742] shadow-[4px_4px_0_#1d2742] flex items-center justify-center gap-2 transition-all active:translate-y-0.5 cursor-pointer disabled:opacity-60"
        >
          {checkoutMutation.isPending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Redirecting to ABA PayWay...</span>
            </>
          ) : (
            <>
              {paymentOption === "abapay_khqr" ? (
                <QrCode className="h-4 w-4" />
              ) : (
                <CreditCard className="h-4 w-4" />
              )}
              <span>
                Pay {canonicalPrice} with{" "}
                {paymentOption === "abapay_khqr" ? "ABA KHQR" : "Card via ABA PayWay"}
              </span>
            </>
          )}
        </button>

        <div className="mt-3 flex flex-col items-center gap-2">
          <div className="flex items-center justify-center gap-1.5 text-[11px] text-[#1d2742]/75">
            <ShieldCheck className="h-3.5 w-3.5 text-[#005f87]" />
            <span>Secured by ABA PayWay</span>
          </div>
          <PaymentAcceptanceBadges compact />
        </div>

        {/* Optional VIP / Gift Code Drawer */}
        <div className="mt-5 pt-4 border-t-2 border-dashed border-[#1d2742]/20 text-center">
          {!showCodeBox ? (
            <button
              type="button"
              onClick={() => {
                setShowCodeBox(true);
                setErrorMsg(null);
              }}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1d2742]/75 hover:text-[#e5533d] transition-colors cursor-pointer"
            >
              <KeyRound className="h-3.5 w-3.5" />
              <span>Have a VIP or Gift Code?</span>
            </button>
          ) : (
            <form onSubmit={handleRedeemCode} className="space-y-2.5 text-left">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#1d2742]">
                Redeem VIP / Gift Code
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Enter code..."
                  value={passCode}
                  onChange={(e) => setPassCode(e.target.value)}
                  className="flex-1 px-3 py-2 rounded-lg bg-white border-2 border-[#1d2742] text-sm font-mono uppercase tracking-wider focus:outline-none focus:ring-2 focus:ring-[#f7d56a]"
                />
                <button
                  type="submit"
                  disabled={isProcessing}
                  className="px-4 py-2 rounded-lg bg-[#f7d56a] hover:bg-[#efc74c] text-[#1d2742] font-bold text-xs border-2 border-[#1d2742] shadow-[2px_2px_0_#1d2742] cursor-pointer disabled:opacity-60"
                >
                  {redeemCodeMutation.isPending ? "..." : "Apply"}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
