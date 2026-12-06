"use client";

import { QueryClient, useQuery } from "@tanstack/react-query";
import { useAuth } from "@/src/context/AuthContext";
import { PREMIUM_TEMPLATES, hasTemplateAccess } from "@/src/lib/premium";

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
 * Updates instantaneously across all mounted views whenever markTemplateUnlockedCache() runs.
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
    queryFn: () => computeUnlockedTemplatesMap(user),
    initialData: initialSnapshot,
    staleTime: 60 * 1000,
  });

  return data ?? initialSnapshot;
}

export function markTemplateUnlockedCache(
  queryClient: QueryClient,
  templateId: string,
  userId?: string | null
) {
  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(`lovepage_unlocked_${templateId}`, "true");
      if (userId) {
        localStorage.setItem(`lovepage_unlocked_${templateId}_${userId}`, "true");
      }
    } catch {}
  }
  queryClient.invalidateQueries({ queryKey: ["template-access"] });
}
