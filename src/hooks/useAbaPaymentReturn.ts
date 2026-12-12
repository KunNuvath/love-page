"use client";

import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/src/lib/supabase";
import { hasTemplateAccess } from "@/src/lib/premium";
import { markTemplateUnlockedCache } from "@/src/hooks/useTemplateAccess";

/**
 * Automatically verifies an ABA PayWay payment when the user returns to a
 * template page with `?paid=1&tran_id=...`, unlocks the template, cleans the URL,
 * and invokes `onUnlocked`.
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
    if (params.get("paid") !== "1") return;
    const tranId = params.get("tran_id") || "";

    let cancelled = false;
    const verify = async () => {
      showToast("Confirming your ABA PayWay payment...");

      for (let attempt = 0; attempt < 5; attempt++) {
        if (cancelled) return;

        // If we have a tran_id from ABA PayWay, ask our server to verify via check-transaction-2
        if (tranId) {
          try {
            const { data: sessionData } = await supabase.auth.getSession();
            const token = sessionData.session?.access_token;
            if (token) {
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
                markTemplateUnlockedCache(queryClient, templateId, user?.id);
                await supabase.auth.refreshSession().catch(() => {});
                onUnlocked();
                showToast(successMessage);
                window.history.replaceState({}, "", cleanPath);
                return;
              }
            }
          } catch {}
        }

        // Also check if the pushback webhook already unlocked the account
        const { data: refreshed } = await supabase.auth.refreshSession().catch(() => ({
          data: { user: null },
        }));
        const latestUser = refreshed?.user || user;
        if (hasTemplateAccess(latestUser, templateId)) {
          markTemplateUnlockedCache(queryClient, templateId, latestUser?.id);
          onUnlocked();
          showToast(successMessage);
          window.history.replaceState({}, "", cleanPath);
          return;
        }

        await new Promise((r) => setTimeout(r, 1500));
      }

      showToast("Payment received! Refresh in a moment if your unlock hasn't appeared yet.");
    };

    verify();
    return () => {
      cancelled = true;
    };
  }, [readOnly, templateId, cleanPath, user, successMessage, onUnlocked, showToast, queryClient]);
}
