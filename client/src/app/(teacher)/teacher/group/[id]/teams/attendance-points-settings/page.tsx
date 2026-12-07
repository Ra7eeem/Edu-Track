import { TopBar }   from "@/shared/components/layout/topbar"
import { getSessionData } from "@/shared/lib/session"
import { getTeacherGroupByIdApi, getTeacherNotificationsApi } from "@/features/teacher/apis/teacher.api"
import { getAttendancePointSettingsApi } from "@/features/teacher/apis/teams.api"
import { toPaginatedArray } from "@/shared/lib/api-helpers"
import { DEFAULT_ATTENDANCE_POINT_SETTINGS } from "@/shared/types/api"
import type { ApiGroup } from "@/shared/types/api"
import { AttendancePointSettingsClient } from "../attendance-points-settings-client"

export default async function AttendancePointSettingsPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const session = await getSessionData()

  const [groupRes, settingsRes, notifsRes] = await Promise.allSettled([
    getTeacherGroupByIdApi(id),
    getAttendancePointSettingsApi(id),
    getTeacherNotificationsApi(1),
  ])

  const rawGroup  = groupRes.status    === "fulfilled" ? groupRes.value    : null
  const group     = rawGroup ? ("group" in rawGroup ? rawGroup.group : rawGroup) as ApiGroup : null
  const settings  = settingsRes.status === "fulfilled" ? settingsRes.value  : DEFAULT_ATTENDANCE_POINT_SETTINGS
  const unread    = notifsRes.status   === "fulfilled"
    ? toPaginatedArray(notifsRes.value).filter((n) => !n.isRead).length
    : 0

  return (
    <div className="flex flex-col">
      <TopBar
        title="إعداد نقاط الحضور"
        subtitle={group?.name}
        notifHref="/teacher/notifications"
        unreadCount={unread}
        userName={session?.name ?? ""}
        userAvatar={(session?.name ?? "م")[0]}
        userAvatarColor="bg-primary"
        profileHref="/teacher/profile"
      />

      <div className="mx-auto w-full max-w-xl p-4 sm:p-6">
        {/* Info card */}
        <div className="mb-4 rounded-xl border border-border/40 bg-muted/40 p-4 text-sm space-y-1">
          <p className="font-bold">كيف تعمل القواعد؟</p>
          <ul className="text-xs text-muted-foreground space-y-1 list-disc list-inside">
            <li>القواعد تُقيَّم من الأعلى للأسفل — أول قاعدة مطابقة تفوز</li>
            <li>«حضور كامل» تطابق لما يحضر كل أعضاء الفريق وعددهم ≥ minMembers</li>
            <li>«عدد محدد» تطابق لما يحضر عدد معين بالضبط</li>
            <li>النقاط تُضاف للطلاب الحاضرين فقط — الغائب لا يأخذ شيئاً</li>
            <li>إعادة حفظ نفس اليوم لا تضاعف النقاط</li>
          </ul>
        </div>

        <AttendancePointSettingsClient
          groupId={id}
          initialSettings={settings}
        />

        <p className="mt-3 text-center text-xs text-muted-foreground">
          يمكنك العودة للفرق من{" "}
          <a href={`/teacher/group/${id}/teams`} className="underline underline-offset-2">
            صفحة الفرق
          </a>
        </p>
      </div>
    </div>
  )
}
