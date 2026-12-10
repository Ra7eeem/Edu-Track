"use client"

import { useCallback, useState } from "react"
import Link from "next/link"
import { BookOpen, ExternalLink, PenLine, MessageCircle, TriangleAlert, Users } from "lucide-react"
import { cn } from "@/shared/lib/tailwind-cn"
import { clientFetch, type ClientApiError } from "@/shared/lib/api-client"
import { useMagazinePresence } from "@/features/teacher/hooks/use-magazine-presence"
import { MagazineEditorClient } from "./magazine-editor-client"
import { MagazineFlipReader }   from "./magazine-flip-reader"
import { MagazineChatClient }   from "./magazine-chat-client"
import type {
  ApiMagazineData, ApiMagazineMessage, ApiTeam,
} from "@/shared/types/api"

type Tab = "editor" | "reader" | "chat"

interface Props {
  groupId:         string
  magazineData:    ApiMagazineData
  groupTeams:      Pick<ApiTeam, "_id" | "id" | "name" | "membersCount">[]
  initialMessages: ApiMagazineMessage[]
  currentUserId:   string
  isTeacher:       boolean
  isMagazineEditor?: boolean
}

export function MagazineTabsClient({
  groupId,
  magazineData,
  groupTeams,
  initialMessages,
  currentUserId,
  isTeacher,
  isMagazineEditor,
}: Props) {
  const [tab, setTab] = useState<Tab>("editor")
  const [data, setData] = useState<ApiMagazineData>(magazineData)
  const [refreshErr, setRefreshErr] = useState("")
  const isEditor = isMagazineEditor ?? data.isEditor
  const { others } = useMagazinePresence(groupId, isEditor && tab === "editor")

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
      {/* Tab bar + standalone preview button */}
      <div className="flex flex-wrap items-center justify-between gap-2">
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

        <Link
          href={`/magazine/${groupId}`}
          className="inline-flex items-center gap-1.5 rounded-xl border border-primary/30 bg-primary/10 px-3.5 py-2 text-xs font-semibold text-primary transition-colors hover:bg-primary/15"
        >
          <ExternalLink className="size-3.5" />
          فتح صفحة المجلة فقط
        </Link>
      </div>

      {/* Refresh error */}
      {refreshErr && (
        <p role="alert" className="rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
          {refreshErr}
        </p>
      )}

      {/* Someone else is editing the same magazine right now */}
      {tab === "editor" && isEditor && others.length > 0 && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-3 text-amber-900 dark:border-amber-700/60 dark:bg-amber-950/30 dark:text-amber-200"
        >
          <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg bg-amber-200/70 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300">
            <TriangleAlert className="size-4" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-1.5 text-sm font-bold">
              <Users className="size-3.5" />
              يوجد محرر آخر يعمل على المجلة الآن
            </p>
            <p className="mt-1 text-xs leading-relaxed">
              {others.map((editor) => editor.name).join("، ")}
              {others.length === 1 ? " يعدّل" : " يعدّلون"} المجلة في نفس الوقت.
              احفظ مواضعك قبل أن يغيّرها غيرك، وتجنّب تعديل نفس العنصر في وقت واحد.
            </p>
          </div>
        </div>
      )}

      {/* Panel */}
      {tab === "editor" && (
        <MagazineEditorClient
          groupId={groupId}
          data={data}
          groupTeams={groupTeams}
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
          canModerate={isTeacher || isEditor}
          appearance={{
            backgroundColor: data.magazine.backgroundColor ?? null,
            textColor: data.magazine.textColor ?? null,
          }}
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
