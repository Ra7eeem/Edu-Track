import { TopBar }   from "@/shared/components/layout/topbar"
import { getSessionData } from "@/shared/lib/session"
import {
  getTeacherGroupByIdApi,
  getTeacherNotificationsApi,
} from "@/features/teacher/apis/teacher.api"
import { getClassroomTeamsApi } from "@/features/teacher/apis/teams.api"
import { getMagazineApi, getMagazineMessagesApi } from "@/features/teacher/apis/magazine.api"
import { toPaginatedArray } from "@/shared/lib/api-helpers"
import { MagazineFlipReader }   from "@/features/teacher/components/magazine-flip-reader"
import { MagazineTabsClient }   from "@/features/teacher/components/magazine-tabs-client"
import type {
  ApiGroup, ApiMagazineData, ApiMagazineMessage, ApiTeam,
} from "@/shared/types/api"

export default async function TeacherMagazinePage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id }  = await params
  const session = await getSessionData()

  const [groupRes, magazineRes, teamsRes, notifsRes] =
    await Promise.allSettled([
      getTeacherGroupByIdApi(id),
      getMagazineApi(id),
      getClassroomTeamsApi(id),
      getTeacherNotificationsApi(1),
    ])

  const rawGroup = groupRes.status === "fulfilled" ? groupRes.value : null
  const group    = rawGroup
    ? ("group" in rawGroup ? rawGroup.group : rawGroup) as ApiGroup
    : null

  const magazineData: ApiMagazineData | null =
    magazineRes.status === "fulfilled" ? magazineRes.value : null

  const teams: ApiTeam[] =
    teamsRes.status === "fulfilled" ? teamsRes.value.teams : []

  // Only the fields the editor needs — keeps the client payload small.
  const groupTeams = teams.map((team) => ({
    _id:          team._id,
    id:           team.id,
    name:         team.name,
    membersCount: team.membersCount,
  }))

  const unread = notifsRes.status === "fulfilled"
    ? toPaginatedArray(notifsRes.value).filter((n) => !n.isRead).length
    : 0

  let initialMessages: ApiMagazineMessage[] = []
  if (magazineData?.isEditor) {
    try {
      initialMessages = await getMagazineMessagesApi(id, 50)
    } catch {
      initialMessages = []
    }
  }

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
          <MagazineTabsClient
            groupId={id}
            magazineData={magazineData}
            groupTeams={groupTeams}
            initialMessages={initialMessages}
            currentUserId={session?.userId ?? ""}
            isTeacher
          />
        ) : (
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
