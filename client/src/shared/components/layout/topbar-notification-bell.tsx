"use client"

import { useEffect, useRef } from "react"
import { useNotifications } from "@/features/groups/hooks/use-notifications"
import { playWhatsAppSound } from "@/shared/lib/audio"
import { Bell } from "lucide-react"
import Link from "next/link"

interface Props {
  notifHref: string
  initialUnreadCount?: number
}

export function TopBarNotificationBell({ notifHref, initialUnreadCount = 0 }: Props) {
  const prevCountRef = useRef<number | null>(null)
  const { data } = useNotifications()

  const unreadCount = (() => {
    if (!data) return initialUnreadCount
    const list = Array.isArray(data) ? data : (data.data ?? [])
    return list.filter((n) => !n.isRead).length
  })()

  useEffect(() => {
    if (prevCountRef.current !== null && unreadCount > prevCountRef.current) {
      // New in-app notification arrived! Play WhatsApp tone
      playWhatsAppSound()
    }
    prevCountRef.current = unreadCount
  }, [unreadCount])

  return (
    <Link
      href={notifHref}
      className="relative grid size-9 place-items-center rounded border border-border text-muted-foreground hover:bg-muted hover:text-foreground transition-all"
      aria-label="الإشعارات"
    >
      <Bell className="size-4" />
      {unreadCount > 0 && (
        <span className="absolute -end-0.5 -top-0.5 grid size-4 place-items-center rounded-full bg-emerald-600 text-[10px] font-bold text-white shadow-sm ring-1 ring-white dark:ring-card animate-pulse">
          {unreadCount > 9 ? "٩+" : unreadCount}
        </span>
      )}
    </Link>
  )
}
