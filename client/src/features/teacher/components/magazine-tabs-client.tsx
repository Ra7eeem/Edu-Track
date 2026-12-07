"use client"

import { useState } from "react"
import { BookOpen, PenLine, MessageCircle } from "lucide-react"
import { cn } from "@/shared/lib/tailwind-cn"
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
}

export function MagazineTabsClient({
  groupId,
  magazineData,
  groupStudents,
  initialMessages,
  currentUserId,
  isTeacher,
}: Props) {
  const [tab, setTab] = useState<Tab>("editor")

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

      {/* Panel */}
      {tab === "editor" && (
        <MagazineEditorClient
          groupId={groupId}
          initialData={magazineData}
          groupStudents={groupStudents}
          isTeacher={isTeacher}
        />
      )}
      {tab === "reader" && (
        <MagazineFlipReader
          pages={magazineData.pages}
          isPublished={magazineData.magazine.isPublished}
          groupId={groupId}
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
