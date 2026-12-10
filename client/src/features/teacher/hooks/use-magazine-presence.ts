"use client"

import { useEffect, useState } from "react"
import { clientFetch } from "@/shared/lib/api-client"
import type { ApiMagazineActiveEditor, ApiMagazinePresence } from "@/shared/types/api"

/** Refresh often enough that a closed tab disappears within a few seconds. */
const HEARTBEAT_INTERVAL_MS = 10_000

interface PresenceSnapshot {
  groupId: string
  others:  ApiMagazineActiveEditor[]
}

/**
 * "Who is editing now" for the magazine editor. The server refreshes the
 * caller's presence on every beat and returns the *other* active editors.
 *
 * Presence is best-effort: a failed beat never blocks editing, and stale rows
 * expire server-side, so leaving the page needs no explicit cleanup.
 */
export function useMagazinePresence(groupId: string, enabled: boolean) {
  const [snapshot, setSnapshot] = useState<PresenceSnapshot>({ groupId, others: [] })

  useEffect(() => {
    if (!enabled) return

    let cancelled = false

    const beat = async () => {
      try {
        const result = await clientFetch<ApiMagazinePresence>(
          `/api/groups/${groupId}/magazine/presence`,
          { method: "POST", cache: "no-store" }
        )
        if (!cancelled) {
          setSnapshot({ groupId, others: result.others ?? [] })
        }
      } catch {
        // Keep the last known list; the next beat will retry.
      }
    }

    void beat()
    const timer = window.setInterval(() => { void beat() }, HEARTBEAT_INTERVAL_MS)

    // Catch up immediately when the tab becomes active again.
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") void beat()
    }
    document.addEventListener("visibilitychange", onVisibilityChange)

    return () => {
      cancelled = true
      window.clearInterval(timer)
      document.removeEventListener("visibilitychange", onVisibilityChange)
    }
  }, [groupId, enabled])

  // Never show names from a previous group or from a disabled heartbeat.
  const others = enabled && snapshot.groupId === groupId ? snapshot.others : []

  return { others }
}
