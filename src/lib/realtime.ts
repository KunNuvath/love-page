"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "./supabase";
import {
  apiGetReactions,
  apiSendReaction,
  apiGetGuestbookEntries,
  apiAddGuestbookEntry,
  GuestbookEntry,
  ReactionCounts,
} from "./api";

export interface FloatingParticle {
  id: string;
  emoji: string;
  x: number; // percentage 10-90%
  size: number;
  rotation: number;
  senderName?: string;
}

const DEFAULT_REACTION_COUNTS: ReactionCounts = {
  heart: 0,
  sparkle: 0,
  kiss: 0,
  fire: 0,
  cupcake: 0,
  star: 0,
};

export function useRealtimeLovePage(slug: string) {
  const queryClient = useQueryClient();
  const [viewerCount, setViewerCount] = useState<number>(1);
  const [particles, setParticles] = useState<FloatingParticle[]>([]);
  const [isConnected, setIsConnected] = useState<boolean>(false);
  const broadcastChannelRef = useRef<BroadcastChannel | null>(null);

  const reactionsKey = ["reactions", slug] as const;
  const guestbookKey = ["guestbook", slug] as const;

  // 1. Cached Reactions Query
  const { data: reactions = DEFAULT_REACTION_COUNTS } = useQuery({
    queryKey: reactionsKey,
    queryFn: ({ signal }) =>
      apiGetReactions(slug, signal).catch(() => ({
        heart: 12,
        sparkle: 8,
        kiss: 5,
        fire: 4,
        cupcake: 3,
        star: 7,
      })),
    enabled: Boolean(slug),
    staleTime: 60 * 1000,
  });

  // 2. Cached Guestbook Query
  const { data: guestbook = [] } = useQuery({
    queryKey: guestbookKey,
    queryFn: ({ signal }) => apiGetGuestbookEntries(slug, signal).catch(() => []),
    enabled: Boolean(slug),
    staleTime: 60 * 1000,
  });

  // Helper to spawn a floating particle
  const spawnParticle = useCallback((emoji: string, senderName?: string) => {
    const id = `particle_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const newParticle: FloatingParticle = {
      id,
      emoji,
      x: 15 + Math.random() * 70, // 15% to 85% width
      size: 24 + Math.random() * 18,
      rotation: -25 + Math.random() * 50,
      senderName,
    };

    setParticles((prev) => [...prev.slice(-25), newParticle]);

    setTimeout(() => {
      setParticles((prev) => prev.filter((p) => p.id !== id));
    }, 3200);
  }, []);

  // Set up Supabase Realtime Channel & BroadcastChannel synced directly into TanStack Query cache
  useEffect(() => {
    if (!slug) return;

    const rKey = ["reactions", slug] as const;
    const gKey = ["guestbook", slug] as const;

    if (typeof window !== "undefined" && "BroadcastChannel" in window) {
      try {
        const bc = new BroadcastChannel(`love_page_channel_${slug}`);
        broadcastChannelRef.current = bc;
        bc.onmessage = (event) => {
          const { type, payload } = event.data || {};
          if (type === "reaction" && payload?.emoji) {
            queryClient.setQueryData<ReactionCounts>(rKey, (prev) => {
              const base = prev ?? DEFAULT_REACTION_COUNTS;
              return {
                ...base,
                [payload.emoji]: (base[payload.emoji] || 0) + 1,
              };
            });
            spawnParticle(payload.emojiSymbol || "💖", payload.senderName);
          } else if (type === "guestbook" && payload?.id) {
            queryClient.setQueryData<GuestbookEntry[]>(gKey, (prev = []) => [
              payload,
              ...prev.filter((e) => e.id !== payload.id),
            ]);
          }
        };
      } catch (err) {
        console.warn("BroadcastChannel error:", err);
      }
    }

    const channelName = `love-page:${slug}`;
    const channel = supabase.channel(channelName, {
      config: {
        presence: { key: `viewer_${Math.random().toString(36).slice(2, 8)}` },
      },
    });

    channel
      .on("broadcast", { event: "reaction" }, ({ payload }) => {
        const emoji = payload?.emoji || "heart";
        const emojiMap: Record<string, string> = {
          heart: "💖",
          sparkle: "✨",
          kiss: "💋",
          fire: "🔥",
          cupcake: "🧁",
          star: "⭐",
        };
        queryClient.setQueryData<ReactionCounts>(rKey, (prev) => {
          const base = prev ?? DEFAULT_REACTION_COUNTS;
          return {
            ...base,
            [emoji]: (base[emoji] || 0) + 1,
          };
        });
        spawnParticle(emojiMap[emoji] || payload?.emojiSymbol || "💖", payload?.senderName);
      })
      .on("broadcast", { event: "new_guestbook_entry" }, ({ payload }) => {
        if (payload) {
          queryClient.setQueryData<GuestbookEntry[]>(gKey, (prev = []) => [
            payload,
            ...prev.filter((e) => e.id !== payload.id),
          ]);
        }
      })
      .on("presence", { event: "sync" }, () => {
        const state = channel.presenceState();
        const count = Object.keys(state).length;
        setViewerCount(Math.max(1, count));
      })
      .on("presence", { event: "join" }, () => {
        setViewerCount((prev) => prev + 1);
      })
      .on("presence", { event: "leave" }, () => {
        setViewerCount((prev) => Math.max(1, prev - 1));
      })
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          setIsConnected(true);
          channel.track({ online_at: new Date().toISOString() });
        }
      });

    return () => {
      channel.unsubscribe();
      if (broadcastChannelRef.current) {
        broadcastChannelRef.current.close();
      }
    };
  }, [slug, spawnParticle, queryClient]);

  // 3. Optimistic Reaction Mutation
  const reactionMutation = useMutation({
    mutationFn: ({ emojiKey, senderName }: { emojiKey: string; senderName: string }) =>
      apiSendReaction(slug, emojiKey, senderName),
    onMutate: async ({ emojiKey }) => {
      await queryClient.cancelQueries({ queryKey: reactionsKey });
      const previous = queryClient.getQueryData<ReactionCounts>(reactionsKey);
      queryClient.setQueryData<ReactionCounts>(reactionsKey, (prev) => {
        const base = prev ?? DEFAULT_REACTION_COUNTS;
        return {
          ...base,
          [emojiKey]: (base[emojiKey] || 0) + 1,
        };
      });
      return { previous };
    },
    onError: (_err, _vars, context) => {
      if (context?.previous) {
        queryClient.setQueryData(reactionsKey, context.previous);
      }
    },
  });

  const triggerReaction = useCallback(
    async (emojiKey: string, emojiSymbol: string, senderName = "You") => {
      spawnParticle(emojiSymbol, senderName);

      if (broadcastChannelRef.current) {
        broadcastChannelRef.current.postMessage({
          type: "reaction",
          payload: { emoji: emojiKey, emojiSymbol, senderName },
        });
      }

      reactionMutation.mutate({ emojiKey, senderName });
    },
    [spawnParticle, reactionMutation]
  );

  // 4. Optimistic Guestbook Mutation
  const guestbookMutation = useMutation({
    mutationFn: ({
      author,
      message,
      emoji,
    }: {
      author: string;
      message: string;
      emoji: string;
      optimisticId: string;
    }) => apiAddGuestbookEntry(slug, author, message, emoji),
    onMutate: async ({ author, message, emoji, optimisticId }) => {
      await queryClient.cancelQueries({ queryKey: guestbookKey });
      const previous = queryClient.getQueryData<GuestbookEntry[]>(guestbookKey);

      const optimisticEntry: GuestbookEntry = {
        id: optimisticId,
        page_slug: slug,
        author_name: author || "Someone Sweet",
        message,
        emoji,
        created_at: new Date().toISOString(),
      };

      queryClient.setQueryData<GuestbookEntry[]>(guestbookKey, (prev = []) => [
        optimisticEntry,
        ...prev,
      ]);

      if (broadcastChannelRef.current) {
        broadcastChannelRef.current.postMessage({
          type: "guestbook",
          payload: optimisticEntry,
        });
      }

      return { previous, optimisticId };
    },
    onSuccess: (saved, _vars, context) => {
      if (saved?.id) {
        queryClient.setQueryData<GuestbookEntry[]>(guestbookKey, (prev = []) => [
          saved,
          ...prev.filter((e) => e.id !== context?.optimisticId && e.id !== saved.id),
        ]);
      }
      toast.success("Love note posted!");
    },
    onError: (_err, _vars, context) => {
      if (context?.previous) {
        queryClient.setQueryData(guestbookKey, context.previous);
      }
      toast.error("Could not post note right now. Please try again.");
    },
  });

  const postGuestbookNote = useCallback(
    async (author: string, message: string, emoji = "💌") => {
      const optimisticId = `local_${Date.now()}`;
      spawnParticle(emoji, author);
      await guestbookMutation
        .mutateAsync({ author, message, emoji, optimisticId })
        .catch((err) => {
          console.warn("Failed to save guestbook note to API:", err);
        });
    },
    [spawnParticle, guestbookMutation]
  );

  return {
    viewerCount,
    reactions,
    particles,
    guestbook,
    isConnected,
    triggerReaction,
    postGuestbookNote,
  };
}
