import { redirect } from "next/navigation"
import { TopBar }      from "@/shared/components/layout/topbar"
import { getSessionData } from "@/shared/lib/session"
import { getMagazineApi } from "@/features/teacher/apis/magazine.api"
import { getMagazineMessagesApi } from "@/features/teacher/apis/magazine.api"
import { getStudentGroupsApi, getNotificationsApi } from "@/features/student/apis/student.api"
import { toPaginatedArray } from "@/shared/lib/api-helpers"
import { MagazineGroupView } from "@/features/teacher/components/magazine-group-view"
import { resolveId }          from "@/shared/types/api"
import type { ApiMagazineData, ApiGroup } from "@/shared/types/api"

export default async function StudentMagazinePage({
  searchParams,
}: {
  searchParams: Promise<{ groupId?: string }>
}) {
  const { groupId: qGroupId } = await searchParams
  const session = await getSessionData()

  // Determine which group to show
  let groupId = qGroupId ?? ""
  let group: ApiGroup | null = null

  const [groupsRes, notifsRes] = await Promise.allSettled([
    getStudentGroupsApi(),
    getNotificationsApi(1),
  ])

  const groups = groupsRes.status === "fulfilled" ? toPaginatedArray<ApiGroup>(groupsRes.value) : []
  if (!groupId && groups.length > 0) groupId = resolveId(groups[0])
  if (groups.length > 0) group = groups.find(g => resolveId(g) === groupId) ?? groups[0]

  const unread = notifsRes.status === "fulfilled"
    ? toPaginatedArray(notifsRes.value).filter((n) => !n.isRead).length
    : 0

  let magazineData: ApiMagazineData | null = null
  let initialMessages: Awaited<ReturnType<typeof getMagazineMessagesApi>> = []

  if (groupId) {
    try {
      magazineData = await getMagazineApi(groupId)
    } catch {
      magazineData = null
    }
    // Only editors can access the chat. Keep that failure isolated from the
    // magazine itself so readers still get the published pages.
    if (magazineData?.isEditor) {
      try {
        initialMessages = await getMagazineMessagesApi(groupId, 50)
      } catch {
        initialMessages = []
      }
    }
  }

  const isEditor = magazineData?.isEditor ?? false

  // Regular students go straight to the standalone magazine-only reader
  if (groupId && magazineData && !isEditor) {
    redirect(`/magazine/${groupId}`)
  }

  return (
    <div className="flex flex-col min-h-screen">
      <TopBar
        title="المجلة"
        subtitle={group?.name}
        notifHref="/student/notifications"
        unreadCount={unread}
        userName={session?.name ?? ""}
        userAvatar={(session?.name ?? "ط")[0]}
        userAvatarColor="bg-primary"
        profileHref="/student/profile"
      />

      <div className="flex-1 p-4 sm:p-6">
        {!groupId ? (
          <p className="text-center text-muted-foreground py-20 text-sm">
            لم تنضم بعد لأي مجموعة.
          </p>
        ) : (
          <MagazineGroupView
            key={groupId}
            groupId={groupId}
            magazineData={magazineData}
            initialMessages={initialMessages}
            currentUserId={session?.userId ?? ""}
            isTeacher={false}
            isMagazineEditor={isEditor}
          />
        )}
      </div>
    </div>
  )
}
