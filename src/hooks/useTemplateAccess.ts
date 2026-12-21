"use client";

import { QueryClient, useQuery } from "@tanstack/react-query";
import { useAuth } from "@/src/context/AuthContext";
import { PAYMENTS_ENABLED, PREMIUM_TEMPLATES, hasTemplateAccess } from "@/src/lib/premium";
import { getAuthHeaders, supabase } from "@/src/lib/supabase";

export function computeUnlockedTemplatesMap(
  user: ReturnType<typeof useAuth>["user"]
): Record<string, boolean> {
  const map: Record<string, boolean> = {};
  for (const id of Object.keys(PREMIUM_TEMPLATES)) {
    map[id] = hasTemplateAccess(user, id);
  }
  return map;
}

/**
 * Reactive TanStack Query hook for checking unlocked status across all premium templates.
 * - Strictly per-template (owning one template never unlocks another).
 * - Syncs with GET /api/payments/history when signed in so completed payments auto-heal
 *   and immediately turn price tags into "Owned · Use Template" across every device.
 */
export function useUnlockedTemplatesMap(): Record<string, boolean> {
  const { user } = useAuth();
  const initialSnapshot = computeUnlockedTemplatesMap(user);

  const { data } = useQuery({
    queryKey: [
      "template-access",
      user?.id ?? "guest",
      user?.app_metadata?.unlocked_templates ?? null,
      user?.user_metadata?.unlocked_templates ?? null,
    ],
    queryFn: async () => {
      const map = computeUnlockedTemplatesMap(user);
      if (!PAYMENTS_ENABLED || !user?.id) return map;

      try {
        const authHeaders = await getAuthHeaders();
        if (!authHeaders.Authorization) return map;

        const res = await fetch("/api/payments/history", {
          headers: authHeaders,
          cache: "no-store",
        });
        if (!res.ok) return map;

        const json = (await res.json()) as {
          premiumAll?: boolean;
          healed?: boolean;
          unlockedTemplates?: Array<{ id?: string }>;
        };

        if (json.premiumAll) {
          for (const id of Object.keys(PREMIUM_TEMPLATES)) {
            map[id] = true;
          }
        } else if (Array.isArray(json.unlockedTemplates)) {
          for (const tpl of json.unlockedTemplates) {
            if (typeof tpl?.id === "string" && tpl.id in PREMIUM_TEMPLATES) {
              map[tpl.id] = true;
            }
          }
        }

        if (json.healed) {
          supabase.auth.refreshSession().catch(() => {});
        }
      } catch {
        // Keep fast local/JWT snapshot on transient network hiccups
      }

      return map;
    },
    initialData: initialSnapshot,
    staleTime: 60 * 1000,
    refetchOnWindowFocus: false,
  });

  return data ?? initialSnapshot;
}

export function markTemplateUnlockedCache(
  queryClient: QueryClient,
  templateId: string,
  userId?: string | null
) {
  if (typeof window !== "undefined" && userId) {
    try {
      localStorage.setItem(`lovepage_unlocked_${templateId}_${userId}`, "true");
    } catch {}
  }
  queryClient.invalidateQueries({ queryKey: ["template-access"] });
  queryClient.invalidateQueries({ queryKey: ["payment-history"] });
}
