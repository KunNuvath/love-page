"use client";

import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/src/lib/supabase";
import { hasTemplateAccess } from "@/src/lib/premium";
import { markTemplateUnlockedCache } from "@/src/hooks/useTemplateAccess";

const PENDING_ABA_TX_KEY = "lovepage_pending_aba_tx";
const PENDING_TTL_MS = 30 * 60 * 1000; // 30 minutes

function readPendingTranId(expectedTemplateId: string): string {
  try {
    const raw = localStorage.getItem(PENDING_ABA_TX_KEY);
    if (!raw) return "";
    const parsed = JSON.parse(raw) as { tranId?: string; templateId?: string; ts?: number };
    if (!parsed?.tranId || !parsed?.ts || Date.now() - parsed.ts > PENDING_TTL_MS) {
      localStorage.removeItem(PENDING_ABA_TX_KEY);
      return "";
    }
    if (parsed.templateId && parsed.templateId !== expectedTemplateId) {
      return "";
    }
    return parsed.tranId;
  } catch {
    return "";
  }
}

function clearPendingTranId() {
  try {
    localStorage.removeItem(PENDING_ABA_TX_KEY);
  } catch {}
}

/**
 * Automatically verifies an ABA PayWay payment when the user returns to a
 * template page with `?paid=1&tran_id=...` (or reloads/closes the ABA modal after
 * scanning KHQR), unlocks the template, cleans the URL, and invokes `onUnlocked`.
 */
export function useAbaPaymentReturn(options: {
  readOnly: boolean;
  templateId: string;
  cleanPath: string;
  user: User | null | undefined;
  successMessage: string;
  onUnlocked: () => void;
  showToast: (msg: string) => void;
}) {
  const { readOnly, templateId, cleanPath, user, successMessage, onUnlocked, showToast } = options;
  const queryClient = useQueryClient();

  useEffect(() => {
    if (readOnly || typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const isExplicitReturn = params.get("paid") === "1";
    const urlTranId = params.get("tran_id") || "";
    const pendingTranId = readPendingTranId(templateId);
    const tranId = urlTranId || pendingTranId;

    if (!isExplicitReturn && !pendingTranId) return;

    let cancelled = false;
    const verify = async () => {
      // Wait for Supabase session token before verifying so a slow page hydration never drops a real payment
      let token = "";
      for (let wait = 0; wait < 6; wait++) {
        if (cancelled) return;
        const { data: sessionData } = await supabase.auth.getSession().catch(() => ({
          data: { session: null },
        }));
        if (sessionData.session?.access_token) {
          token = sessionData.session.access_token;
          break;
        }
        await new Promise((r) => setTimeout(r, 350));
      }

      if (!token) {
        // User isn't signed in yet; keep pending tx intact so once AuthContext finishes restoring they can verify
        return;
      }

      if (isExplicitReturn) {
        showToast("Confirming your ABA PayWay payment...");
      }

      const maxAttempts = isExplicitReturn ? 6 : 2;
      for (let attempt = 0; attempt < maxAttempts; attempt++) {
        if (cancelled) return;

        // Ask our server to verify via ABA check-transaction-2
        if (tranId) {
          try {
            const res = await fetch("/api/payments/aba-payway/verify", {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`,
              },
              body: JSON.stringify({ tranId }),
            });
            const payload = await res.json().catch(() => ({}));
            if (res.ok && payload.approved) {
              clearPendingTranId();
              markTemplateUnlockedCache(queryClient, templateId, user?.id);
              await supabase.auth.refreshSession().catch(() => {});
              onUnlocked();
              showToast(successMessage);
              if (isExplicitReturn) {
                window.history.replaceState({}, "", cleanPath);
              }
              return;
            }
          } catch {}
        }

        // Also check if the pushback webhook already unlocked the account
        const { data: refreshed } = await supabase.auth.refreshSession().catch(() => ({
          data: { user: null },
        }));
        const latestUser = refreshed?.user || user;
        if (hasTemplateAccess(latestUser, templateId)) {
          clearPendingTranId();
          markTemplateUnlockedCache(queryClient, templateId, latestUser?.id);
          onUnlocked();
          showToast(successMessage);
          if (isExplicitReturn) {
            window.history.replaceState({}, "", cleanPath);
          }
          return;
        }

        if (attempt < maxAttempts - 1) {
          await new Promise((r) => setTimeout(r, 1500));
        }
      }

      clearPendingTranId();
      if (isExplicitReturn) {
        showToast("Payment received! Refresh in a moment if your unlock hasn't appeared yet.");
      }
    };

    verify();
    return () => {
      cancelled = true;
    };
  }, [readOnly, templateId, cleanPath, user, successMessage, onUnlocked, showToast, queryClient]);
}
