import { redirect } from "next/navigation"
import { TopBar } from "@/shared/components/layout/topbar"
import { getSessionData } from "@/shared/lib/session"
import {
  getMagazineApi,
  getMagazineMessagesApi,
} from "@/features/teacher/apis/magazine.api"
import {
  getStudentGroupsApi,
  getNotificationsApi,
} from "@/features/student/apis/student.api"
import { toPaginatedArray } from "@/shared/lib/api-helpers"
import { MagazineGroupSwitcher } from "@/features/teacher/components/magazine-group-switcher"
import { MagazineGroupView } from "@/features/teacher/components/magazine-group-view"
import { resolveId } from "@/shared/types/api"
import type {
  ApiGroup, ApiMagazineData, ApiMagazineMessage,
} from "@/shared/types/api"

export default async function StudentMagazinePage({
  searchParams,
}: {
  searchParams: Promise<{ groupId?: string }>
}) {
  const { groupId: qGroupId } = await searchParams
  const session = await getSessionData()

  const [groupsRes, notifsRes] = await Promise.allSettled([
    getStudentGroupsApi(),
    getNotificationsApi(1),
  ])

  const groups = groupsRes.status === "fulfilled"
    ? toPaginatedArray<ApiGroup>(groupsRes.value)
    : []

  const unread = notifsRes.status === "fulfilled"
    ? toPaginatedArray(notifsRes.value).filter((n) => !n.isRead).length
    : 0

  const requestedGroup =
    groups.find((g) => resolveId(g) === qGroupId) ?? groups[0] ?? null

  let activeGroup = requestedGroup
  let magazineData: ApiMagazineData | null = null

  if (requestedGroup) {
    magazineData = await getMagazineApi(resolveId(requestedGroup)).catch(() => null)

    // Without an explicit choice, open the first group that actually has a
    // visible magazine instead of landing on an empty/unpublished one.
    if (!qGroupId && !magazineData) {
      for (const group of groups) {
        if (group === requestedGroup) continue
        const data = await getMagazineApi(resolveId(group)).catch(() => null)
        if (data) {
          activeGroup = group
          magazineData = data
          break
        }
      }
    }
  }

  const groupId = activeGroup ? resolveId(activeGroup) : ""

  // Regular students go straight to the standalone magazine-only reader
  if (groupId && magazineData && !magazineData.isEditor) {
    redirect(`/magazine/${groupId}`)
  }

  let initialMessages: ApiMagazineMessage[] = []

  // Only editors can access the chat. Keep that failure isolated so readers
  // still get the published pages.
  if (groupId && magazineData?.isEditor) {
    try {
      initialMessages = await getMagazineMessagesApi(groupId, 50)
    } catch {
      initialMessages = []
    }
  }

  return (
    <div className="flex flex-col min-h-screen">
      <TopBar
        title="المجلة"
        subtitle={activeGroup?.name ?? "مجلة مجموعتك"}
        notifHref="/student/notifications"
        unreadCount={unread}
        userName={session?.name ?? ""}
        userAvatar={(session?.name ?? "ط")[0]}
        userAvatarColor="bg-primary"
        profileHref="/student/profile"
      />

      <div className="flex-1 p-4 sm:p-6">
        {groups.length > 0 && (
          <MagazineGroupSwitcher
            groups={groups}
            activeGroupId={groupId}
            basePath="/student/magazine"
          />
        )}

        {!groupId ? (
          <div className="flex flex-col items-center justify-center gap-3 py-24 text-muted-foreground">
            <p className="text-sm">لم تنضم بعد لأي مجموعة.</p>
          </div>
        ) : (
          <MagazineGroupView
            key={groupId}
            groupId={groupId}
            magazineData={magazineData}
            initialMessages={initialMessages}
            currentUserId={session?.userId ?? ""}
            isTeacher={false}
            isMagazineEditor={magazineData?.isEditor}
          />
        )}
      </div>
    </div>
  )
}
