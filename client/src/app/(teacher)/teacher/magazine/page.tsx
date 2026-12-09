import { TopBar } from "@/shared/components/layout/topbar"
import { getSessionData } from "@/shared/lib/session"
import {
  getTeacherGroupsApi,
  getTeacherNotificationsApi,
} from "@/features/teacher/apis/teacher.api"
import { getClassroomTeamsApi } from "@/features/teacher/apis/teams.api"
import {
  getMagazineApi,
  getMagazineMessagesApi,
} from "@/features/teacher/apis/magazine.api"
import { toPaginatedArray } from "@/shared/lib/api-helpers"
import { MagazineGroupSwitcher } from "@/features/teacher/components/magazine-group-switcher"
import { MagazineGroupView } from "@/features/teacher/components/magazine-group-view"
import { resolveId } from "@/shared/types/api"
import type {
  ApiGroup, ApiMagazineData, ApiMagazineMessage, ApiTeam,
} from "@/shared/types/api"

export default async function TeacherMagazinePage({
  searchParams,
}: {
  searchParams: Promise<{ groupId?: string }>
}) {
  const { groupId: qGroupId } = await searchParams
  const session = await getSessionData()

  const [groupsRes, notifsRes] = await Promise.allSettled([
    getTeacherGroupsApi(50),
    getTeacherNotificationsApi(1),
  ])

  const groups = groupsRes.status === "fulfilled"
    ? toPaginatedArray<ApiGroup>(groupsRes.value)
    : []

  const activeGroup =
    groups.find((g) => resolveId(g) === qGroupId) ?? groups[0] ?? null
  const groupId = activeGroup ? resolveId(activeGroup) : ""

  const unread = notifsRes.status === "fulfilled"
    ? toPaginatedArray(notifsRes.value).filter((n) => !n.isRead).length
    : 0

  let magazineData: ApiMagazineData | null = null
  let initialMessages: ApiMagazineMessage[] = []
  let groupTeams: Pick<ApiTeam, "_id" | "id" | "name" | "membersCount">[] = []

  if (groupId) {
    const [magazineRes, teamsRes] = await Promise.allSettled([
      getMagazineApi(groupId),
      getClassroomTeamsApi(groupId),
    ])

    magazineData = magazineRes.status === "fulfilled" ? magazineRes.value : null

    const teams: ApiTeam[] =
      teamsRes.status === "fulfilled" ? teamsRes.value.teams : []

    // Only the fields the editor needs — keeps the client payload small.
    groupTeams = teams.map((team) => ({
      _id:          team._id,
      id:           team.id,
      name:         team.name,
      membersCount: team.membersCount,
    }))

    if (magazineData?.isEditor) {
      try {
        initialMessages = await getMagazineMessagesApi(groupId, 50)
      } catch {
        initialMessages = []
      }
    }
  }

  return (
    <div className="flex flex-col min-h-screen">
      <TopBar
        title="المجلة"
        subtitle={activeGroup?.name ?? "مجلات مجموعاتك"}
        notifHref="/teacher/notifications"
        unreadCount={unread}
        userName={session?.name ?? ""}
        userAvatar={(session?.name ?? "م")[0]}
        userAvatarColor="bg-primary"
        profileHref="/teacher/profile"
      />

      <div className="flex-1 p-4 sm:p-6">
        {groups.length > 0 && (
          <MagazineGroupSwitcher
            groups={groups}
            activeGroupId={groupId}
            basePath="/teacher/magazine"
          />
        )}

        {!groupId ? (
          <div className="flex flex-col items-center justify-center gap-3 py-24 text-muted-foreground">
            <p className="text-sm">لا توجد مجموعات مسندة إليك بعد.</p>
          </div>
        ) : (
          <MagazineGroupView
            key={groupId}
            groupId={groupId}
            magazineData={magazineData}
            initialMessages={initialMessages}
            groupTeams={groupTeams}
            currentUserId={session?.userId ?? ""}
            isTeacher
            unavailableMessage="تعذّر تحميل المجلة، حاول مرة أخرى."
          />
        )}
      </div>
    </div>
  )
}
