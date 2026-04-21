/**
 * useOptimistic — reusable optimistic update helpers for tRPC mutations
 *
 * Provides factory functions that return mutation options with
 * onMutate / onError / onSettled for instant UI feedback.
 */
import { trpc } from "@/lib/trpc";

type QueryUtils = ReturnType<typeof trpc.useUtils>;

/**
 * Optimistic toggle for a boolean field in a list query.
 * Usage:
 *   const opts = useOptimisticToggle(utils, "cybersecSkills", "list", "bookmarked");
 *   const mut = trpc.cybersecSkills.bookmark.useMutation(opts);
 */
export function makeOptimisticToggle<T extends Record<string, any>>(
  utils: QueryUtils,
  routerKey: string,
  queryKey: string,
  field: keyof T,
  idField: keyof T = "id" as keyof T,
) {
  return {
    onMutate: async (variables: any) => {
      const id = variables?.id ?? variables?.toolId ?? variables?.skillId;
      // Cancel outgoing refetches
      const router = (utils as any)[routerKey];
      if (!router?.[queryKey]?.cancel) return {};
      await router[queryKey].cancel();
      const previousData = router[queryKey].getData();
      // Optimistically update the cache
      router[queryKey].setData(undefined, (old: T[] | undefined) => {
        if (!Array.isArray(old)) return old;
        return old.map((item: T) =>
          item[idField] === id ? { ...item, [field]: !item[field] } : item
        );
      });
      return { previousData };
    },
    onError: (_err: any, _vars: any, context: any) => {
      const router = (utils as any)[routerKey];
      if (context?.previousData && router?.[queryKey]?.setData) {
        router[queryKey].setData(undefined, context.previousData);
      }
    },
    onSettled: () => {
      const router = (utils as any)[routerKey];
      router?.[queryKey]?.invalidate?.();
    },
  };
}

/**
 * Optimistic delete — removes an item from a list query cache immediately.
 */
export function makeOptimisticDelete<T extends Record<string, any>>(
  utils: QueryUtils,
  routerKey: string,
  queryKey: string,
  idField: keyof T = "id" as keyof T,
) {
  return {
    onMutate: async (variables: any) => {
      const id = variables?.id ?? variables;
      const router = (utils as any)[routerKey];
      if (!router?.[queryKey]?.cancel) return {};
      await router[queryKey].cancel();
      const previousData = router[queryKey].getData();
      router[queryKey].setData(undefined, (old: T[] | undefined) => {
        if (!Array.isArray(old)) return old;
        return old.filter((item: T) => item[idField] !== id);
      });
      return { previousData };
    },
    onError: (_err: any, _vars: any, context: any) => {
      const router = (utils as any)[routerKey];
      if (context?.previousData && router?.[queryKey]?.setData) {
        router[queryKey].setData(undefined, context.previousData);
      }
    },
    onSettled: () => {
      const router = (utils as any)[routerKey];
      router?.[queryKey]?.invalidate?.();
    },
  };
}

/**
 * Optimistic status update — changes a status field in a list query cache.
 */
export function makeOptimisticStatusUpdate<T extends Record<string, any>>(
  utils: QueryUtils,
  routerKey: string,
  queryKey: string,
  statusField: keyof T = "status" as keyof T,
  idField: keyof T = "id" as keyof T,
) {
  return {
    onMutate: async (variables: any) => {
      const id = variables?.id ?? variables?.caseId;
      const newStatus = variables?.status ?? variables?.newStatus;
      const router = (utils as any)[routerKey];
      if (!router?.[queryKey]?.cancel) return {};
      await router[queryKey].cancel();
      const previousData = router[queryKey].getData();
      router[queryKey].setData(undefined, (old: T[] | undefined) => {
        if (!Array.isArray(old)) return old;
        return old.map((item: T) =>
          item[idField] === id ? { ...item, [statusField]: newStatus } : item
        );
      });
      return { previousData };
    },
    onError: (_err: any, _vars: any, context: any) => {
      const router = (utils as any)[routerKey];
      if (context?.previousData && router?.[queryKey]?.setData) {
        router[queryKey].setData(undefined, context.previousData);
      }
    },
    onSettled: () => {
      const router = (utils as any)[routerKey];
      router?.[queryKey]?.invalidate?.();
    },
  };
}

/**
 * Optimistic add — prepends a new item to a list query cache.
 */
export function makeOptimisticAdd<T extends Record<string, any>>(
  utils: QueryUtils,
  routerKey: string,
  queryKey: string,
) {
  return {
    onMutate: async (variables: any) => {
      const router = (utils as any)[routerKey];
      if (!router?.[queryKey]?.cancel) return {};
      await router[queryKey].cancel();
      const previousData = router[queryKey].getData();
      const tempItem = {
        id: -Date.now(), // temporary negative ID
        ...variables,
        createdAt: new Date(),
        updatedAt: new Date(),
        _optimistic: true,
      };
      router[queryKey].setData(undefined, (old: T[] | undefined) => {
        if (!Array.isArray(old)) return [tempItem];
        return [tempItem, ...old];
      });
      return { previousData };
    },
    onError: (_err: any, _vars: any, context: any) => {
      const router = (utils as any)[routerKey];
      if (context?.previousData && router?.[queryKey]?.setData) {
        router[queryKey].setData(undefined, context.previousData);
      }
    },
    onSettled: () => {
      const router = (utils as any)[routerKey];
      router?.[queryKey]?.invalidate?.();
    },
  };
}
