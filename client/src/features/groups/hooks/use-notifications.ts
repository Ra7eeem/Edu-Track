"use client"

import { clientFetch } from "@/shared/lib/api-client"
import { ApiNotification, PaginatedResponse } from "@/shared/types/api"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

export function useNotifications(opts?: { initialData?: PaginatedResponse<ApiNotification> }) {
  return useQuery({
    queryKey:        ["notifications"],
    queryFn:         () => clientFetch<PaginatedResponse<ApiNotification>>("/api/notifications?limit=50"),
    staleTime:       20 * 1000,
    refetchInterval: 30_000,
    initialData:     opts?.initialData,
  })
}

export function useMarkAllRead() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () => clientFetch<void>("/api/notifications/read-all", { method: "POST" } as never),
    onMutate: async () => {
      await qc.cancelQueries({ queryKey: ["notifications"] })
      qc.setQueryData(["notifications"], (old: unknown) => {
        if (!old) return old
        if (Array.isArray(old)) {
          return (old as ApiNotification[]).map((n) => ({ ...n, isRead: true }))
        }
        if (typeof old === "object" && old !== null && "data" in old) {
          const obj = old as PaginatedResponse<ApiNotification> & { unreadCount?: number }
          return {
            ...obj,
            unreadCount: 0,
            data: (obj.data ?? []).map((n) => ({ ...n, isRead: true })),
          }
        }
        return old
      })
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["notifications"] }),
  })
}
