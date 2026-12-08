import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";

function RoutePendingFallback() {
  return (
    <div className="page-container space-y-4 animate-pulse" aria-busy="true">
      <div className="h-8 w-48 rounded-lg bg-surface-subtle" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="h-24 rounded-2xl bg-surface-subtle" />
        <div className="h-24 rounded-2xl bg-surface-subtle" />
        <div className="h-24 rounded-2xl bg-surface-subtle" />
        <div className="h-24 rounded-2xl bg-surface-subtle" />
      </div>
      <div className="h-64 rounded-2xl bg-surface-subtle" />
    </div>
  );
}

export const getRouter = () => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 5 * 60 * 1000, // 5 minutes freshness: instant sub-second navigation between sections!
        gcTime: 30 * 60 * 1000,
        refetchOnWindowFocus: false, // Don't freeze and refetch on window focus
        refetchOnMount: false, // Use cache immediately on route transition
        refetchOnReconnect: false,
        retry: 0,
      },
    },
  });

  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    defaultPreload: "intent",
    defaultPreloadDelay: 150,
    defaultPreloadStaleTime: 5 * 60 * 1000,
    defaultPendingMs: 120,
    defaultPendingMinMs: 150,
    defaultPendingComponent: RoutePendingFallback,
  });

  return router;
};
