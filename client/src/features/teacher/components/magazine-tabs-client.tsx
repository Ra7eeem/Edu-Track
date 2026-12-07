"use client"

import { useCallback, useState } from "react"
import { BookOpen, PenLine, MessageCircle } from "lucide-react"
import { cn } from "@/shared/lib/tailwind-cn"
import { clientFetch, type ClientApiError } from "@/shared/lib/api-client"
import { MagazineEditorClient } from "./magazine-editor-client"
import { MagazineFlipReader }   from "./magazine-flip-reader"
import { MagazineChatClient }   from "./magazine-chat-client"
import type {
  ApiMagazineData, ApiMagazineMessage, ApiUser,
} from "@/shared/types/api"

type Tab = "editor" | "reader" | "chat"

interface Props {
  groupId:         string
  magazineData:    ApiMagazineData
  groupStudents:   Pick<ApiUser, "_id" | "id" | "name" | "avatarUrl">[]
  initialMessages: ApiMagazineMessage[]
  currentUserId:   string
  isTeacher:       boolean
  isMagazineEditor?: boolean
}

export function MagazineTabsClient({
  groupId,
  magazineData,
  groupStudents,
  initialMessages,
  currentUserId,
  isTeacher,
  isMagazineEditor,
}: Props) {
  const [tab, setTab] = useState<Tab>("editor")
  const [data, setData] = useState<ApiMagazineData>(magazineData)
  const [refreshErr, setRefreshErr] = useState("")

  // Re-read the magazine after a mutation so the editor and reader always show
  // the server's latest pages/blocks. `router.refresh()` alone cannot update the
  // local state seeded from the initial server data.
  const refresh = useCallback(async () => {
    try {
      const next = await clientFetch<ApiMagazineData>(`/api/groups/${groupId}/magazine`)
      setData(next)
      setRefreshErr("")
    } catch (e: unknown) {
      const message = e instanceof Error
        ? e.message
        : (e as ClientApiError).message
      setRefreshErr(message || "تعذّر تحديث المجلة")
    }
  }, [groupId])

  const tabs: { id: Tab; label: string; icon: React.ElementType }[] = [
    { id: "editor", label: "المحرر",  icon: PenLine       },
    { id: "reader", label: "القارئ",  icon: BookOpen      },
    { id: "chat",   label: "الشات",   icon: MessageCircle },
  ]

  return (
    <div className="space-y-4">
      {/* Tab bar */}
      <div className="flex gap-1 rounded-xl bg-muted/50 p-1 w-fit">
        {tabs.map(t => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={cn(
              "flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-medium transition-all",
              tab === t.id
                ? "bg-card shadow-sm text-foreground"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <t.icon className="size-4" />
            {t.label}
          </button>
        ))}
      </div>

      {/* Refresh error */}
      {refreshErr && (
        <p role="alert" className="rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
          {refreshErr}
        </p>
      )}

      {/* Panel */}
      {tab === "editor" && (
        <MagazineEditorClient
          groupId={groupId}
          data={data}
          groupStudents={groupStudents}
          isTeacher={isTeacher}
          onRefresh={refresh}
        />
      )}
      {tab === "reader" && (
        <MagazineFlipReader
          pages={data.pages}
          isPublished={data.magazine.isPublished}
          groupId={groupId}
          currentUserId={currentUserId}
          canModerate={isTeacher || (isMagazineEditor ?? data.isEditor)}
        />
      )}
      {tab === "chat" && (
        <MagazineChatClient
          groupId={groupId}
          initialMessages={initialMessages}
          currentUserId={currentUserId}
        />
      )}
    </div>
  )
}
