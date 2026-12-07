import { TopBar }   from "@/shared/components/layout/topbar"
import { getSessionData } from "@/shared/lib/session"
import {
  getTeacherGroupByIdApi,
  getGroupStudentsApi,
  getTeacherNotificationsApi,
} from "@/features/teacher/apis/teacher.api"
import { getMagazineApi } from "@/features/teacher/apis/magazine.api"
import { toPaginatedArray } from "@/shared/lib/api-helpers"
import { MagazineEditorClient } from "@/features/teacher/components/magazine-editor-client"
import { MagazineFlipReader }   from "@/features/teacher/components/magazine-flip-reader"
import { MagazineChatClient }   from "@/features/teacher/components/magazine-chat-client"
import { getMagazineMessagesApi } from "@/features/teacher/apis/magazine.api"
import type { ApiGroup, ApiMagazineData, ApiUser } from "@/shared/types/api"

export default async function TeacherMagazinePage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id }  = await params
  const session = await getSessionData()

  const [groupRes, magazineRes, studentsRes, notifsRes, messagesRes] =
    await Promise.allSettled([
      getTeacherGroupByIdApi(id),
      getMagazineApi(id),
      getGroupStudentsApi(id, 100),
      getTeacherNotificationsApi(1),
      getMagazineMessagesApi(id, 50),
    ])

  const rawGroup = groupRes.status === "fulfilled" ? groupRes.value : null
  const group    = rawGroup
    ? ("group" in rawGroup ? rawGroup.group : rawGroup) as ApiGroup
    : null

  const magazineData: ApiMagazineData | null =
    magazineRes.status === "fulfilled" ? magazineRes.value : null

  const rawStudents = studentsRes.status === "fulfilled"
    ? toPaginatedArray(studentsRes.value)
    : []

  // Normalize students — API may return { student: {...} } or the user directly
  const groupStudents = rawStudents
    .map((s) => {
      const user =
        (s as unknown as { student?: ApiUser }).student ??
        (s as unknown as ApiUser)
      return { _id: user._id, id: user.id, name: user.name, avatarUrl: user.avatarUrl ?? null }
    })
    .filter((s): s is Pick<ApiUser, "_id" | "id" | "name" | "avatarUrl"> => !!(s._id ?? s.id))

  const unread = notifsRes.status === "fulfilled"
    ? toPaginatedArray(notifsRes.value).filter((n) => !n.isRead).length
    : 0

  const initialMessages =
    messagesRes.status === "fulfilled" ? messagesRes.value : []

  const isEditor = magazineData?.isEditor ?? false

  return (
    <div className="flex flex-col min-h-screen">
      <TopBar
        title="مجلة المجموعة"
        subtitle={group?.name}
        notifHref="/teacher/notifications"
        unreadCount={unread}
        userName={session?.name ?? ""}
        userAvatar={(session?.name ?? "م")[0]}
        userAvatarColor="bg-primary"
        profileHref="/teacher/profile"
      />

      <div className="flex-1 p-4 sm:p-6">
        {!magazineData ? (
          <div className="flex flex-col items-center justify-center gap-3 py-24 text-muted-foreground">
            <p className="text-sm">تعذّر تحميل المجلة، حاول مرة أخرى.</p>
          </div>
        ) : isEditor ? (
          /* ── Editor view: tabs (Editor | Reader | Chat) ── */
          <MagazineTabs
            groupId={id}
            magazineData={magazineData}
            groupStudents={groupStudents}
            initialMessages={initialMessages}
            currentUserId={session?.userId ?? ""}
            isTeacher={true}
          />
        ) : (
          /* ── Read-only view ── */
          <MagazineFlipReader
            pages={magazineData.pages}
            isPublished={magazineData.magazine.isPublished}
            groupId={id}
          />
        )}
      </div>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Tabs wrapper (server-rendered shell, tabs state is client-side)
// We keep this as a small server-compatible wrapper that passes all data down.
// The tab state itself must be client — extracted to its own component below.
// ─────────────────────────────────────────────────────────────────────────────

import { MagazineTabsClient } from "@/features/teacher/components/magazine-tabs-client"

function MagazineTabs(props: {
  groupId:        string
  magazineData:   ApiMagazineData
  groupStudents:  Pick<ApiUser, "_id" | "id" | "name" | "avatarUrl">[]
  initialMessages: import("@/shared/types/api").ApiMagazineMessage[]
  currentUserId:  string
  isTeacher:      boolean
}) {
  return <MagazineTabsClient {...props} />
}
