"use client";

import {
  MutationCache,
  QueryCache,
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query";
import { ReactNode, useState } from "react";
import { ApiError } from "@/generated/core/ApiError";

function handleAuthError(error: unknown) {
  if (error instanceof ApiError && error.status === 403 && error.body?.code === "subscription_required") {
    window.dispatchEvent(new Event("auth:clinic-access"));
  }
  if (error instanceof ApiError && error.status === 401) {
    window.dispatchEvent(new Event("auth:unauthorized"));
  }
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        queryCache: new QueryCache({ onError: handleAuthError }),
        mutationCache: new MutationCache({ onError: handleAuthError }),
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            retry: (failureCount, error) =>
              !(error instanceof ApiError && [401, 403].includes(error.status)) && failureCount < 1,
            refetchOnWindowFocus: false,
          },
        },
      }),
  );

  return (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}

