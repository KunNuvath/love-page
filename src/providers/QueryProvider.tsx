"use client";

import React, { useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

export default function QueryProvider({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            // Keep fetched data fresh for 2 minutes to make re-opening modals & switching pages 0ms instant
            staleTime: 2 * 60 * 1000,
            // Retain unused cache in memory for 15 minutes
            gcTime: 15 * 60 * 1000,
            // Never interrupt 60fps flipbook/scrapbook editing when switching tabs
            refetchOnWindowFocus: false,
            refetchOnReconnect: true,
            retry: 1,
          },
          mutations: {
            retry: 1,
          },
        },
      })
  );

  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}
