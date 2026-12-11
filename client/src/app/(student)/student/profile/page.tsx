import { TopBar } from "@/shared/components/layout/topbar"
import { LogoutButton } from "@/features/auth/components/logout-button"
import {
  getNotificationsApi,
  getStudentAttendanceApi,
  getStudentDashboardApi,
  getStudentGroupsApi,
  getStudentProfileApi,
  getStudentScoresApi,
} from "@/features/student/apis/student.api"
import { toPaginatedArray } from "@/shared/lib/api-helpers"
import { cn } from "@/shared/lib/tailwind-cn"
import {
  ApiGroup,
  ApiNotification,
  ApiUser,
  Grade,
  GRADE_LABELS,
  resolveId,
} from "@/shared/types/api"
import { LogOut, ShoppingBag, Mail, Phone, GraduationCap, User as UserIcon, Eye, Trophy, Coins, Users } from "lucide-react"
import Link from "next/link"
import { ProfileHeroCard } from "@/features/store/components/profile-hero-card"
import { ProfileBackgroundShell } from "@/features/store/components/profile-background-shell"
import { StudentBioEditor } from "@/features/student/components/student-bio-editor"
import { StudentSocialLinksEditor } from "@/features/student/components/student-social-links-editor"

export default async function StudentProfilePage() {
  const [profile, groupsResponse, notificationsResponse, scoresResponse, dashboardData] = await Promise.all([
    getStudentProfileApi().catch(() => null),
    getStudentGroupsApi().catch(() => null),
    getNotificationsApi(50).catch(() => null),
    getStudentScoresApi().catch(() => null),
    getStudentDashboardApi().catch(() => null),
  ])

  const studentId = profile ? resolveId(profile) : (dashboardData?.student ? resolveId(dashboardData.student) : "")
  const balance = dashboardData?.balance ?? 0
  const rank = dashboardData?.rank?.rank ?? null
  const teamName = dashboardData?.myTeam?.name ?? null

  const groups = toPaginatedArray<ApiGroup>(groupsResponse)
  const firstGroup = groups[0]
  const attendance = firstGroup
    ? await getStudentAttendanceApi(resolveId(firstGroup)).catch(() => [])
    : []
  const notifications = toPaginatedArray<ApiNotification>(notificationsResponse)
  const unread = notifications.filter((notification) => !notification.isRead).length
  const records = attendance

  const scoresList: Array<{ group?: { _id?: string } | string; currentStreak?: number; longestStreak?: number }> =
    Array.isArray(scoresResponse)
      ? (scoresResponse as any)
      : ((scoresResponse as { scores?: unknown[] } | null)?.scores as any) ?? []
  const firstGroupId = firstGroup ? resolveId(firstGroup) : ""
  const activeScore =
    scoresList.find((s) => String((s.group as any)?._id ?? s.group) === firstGroupId) ?? scoresList[0]
  const currentStreak = activeScore?.currentStreak ?? 0
  const longestStreak = scoresList.reduce((max, s) => Math.max(max, s.longestStreak ?? 0), 0)

  return (
    <ProfileBackgroundShell
      activeTheme={(profile as any)?.activeTheme ?? null}
      activeAnimation={(profile as any)?.activeAnimation ?? null}
      className="flex flex-col min-h-full"
    >
      <TopBar
        title="حسابي"
        notifHref="/student/notifications"
        unreadCount={unread}
        userName={profile?.name ?? ""}
        userAvatar={(profile?.name ?? "أ")[0]}
        userAvatarColor="bg-cyan-500"
        profileHref="/student/profile"
      />

      <div className="mx-auto w-full max-w-lg space-y-5 p-4 sm:p-6">
        <ProfileHeroCard
          name={profile?.name ?? ""}
          subtitle={firstGroup?.name}
          bio={(profile as any)?.bio ?? null}
          activeTheme={(profile as any)?.activeTheme ?? null}
          activeAnimation={(profile as any)?.activeAnimation ?? null}
          socialLinks={(profile as any)?.socialLinks ?? null}
        />

        <StudentBioEditor initialBio={(profile as any)?.bio ?? null} />

        <StudentSocialLinksEditor
          unlocked={Boolean(((profile as any)?.ownedShopItems ?? []).includes("feat-social-links"))}
          initialLinks={(profile as any)?.socialLinks ?? null}
        />

        {/* Preview as stranger + Store button */}
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {studentId && (
            <Link
              href={`/profile/${studentId}`}
              className="flex items-center justify-center gap-2 rounded-2xl border border-primary/35 bg-primary/10 px-4 py-3 text-xs font-bold text-primary transition-colors hover:bg-primary/15"
            >
              <Eye className="size-4" />
              معاينة حسابي كزائر
            </Link>
          )}
          <Link
            href="/student/store"
            className="flex items-center justify-center gap-2 rounded-2xl border border-amber-300/50 bg-gradient-to-r from-amber-500/15 to-primary/10 px-4 py-3 text-xs font-bold text-foreground shadow-xs transition-all hover:border-amber-400"
          >
            <ShoppingBag className="size-4 text-amber-600 dark:text-amber-400" />
            متجر الثيمات والأنيميشن
          </Link>
        </div>

        {/* Rank, Balance & Team */}
        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-2xl border border-primary/30 bg-card p-3.5 text-center shadow-sm">
            <Trophy className="mx-auto size-4 text-primary" />
            <p className="mt-1 font-display text-lg font-bold text-primary">
              {rank ? `#${rank}` : "—"}
            </p>
            <p className="text-[11px] text-muted-foreground">الترتيب</p>
          </div>
          <div className="rounded-2xl border border-amber-300/50 bg-card p-3.5 text-center shadow-sm">
            <Coins className="mx-auto size-4 text-amber-600 dark:text-amber-400" />
            <p className="mt-1 font-display text-lg font-bold text-amber-600 dark:text-amber-400">
              {balance}
            </p>
            <p className="text-[11px] text-muted-foreground">الرصيد</p>
          </div>
          <div className="rounded-2xl border border-border/60 bg-card p-3.5 text-center shadow-sm">
            <Users className="mx-auto size-4 text-emerald-600 dark:text-emerald-400" />
            <p className="mt-1 truncate font-display text-sm font-bold text-foreground">
              {teamName || "بدون فريق"}
            </p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">الفريق</p>
          </div>
        </div>

        {/* Attendance Streak Stats */}
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-2xl border border-amber-300/50 bg-gradient-to-br from-amber-500/10 via-card to-background p-4 text-center shadow-sm">
            <p className="text-2xl">🔥</p>
            <p className="mt-1 font-display text-2xl font-bold text-amber-600 dark:text-amber-400">
              {currentStreak}
            </p>
            <p className="mt-0.5 text-xs font-medium text-muted-foreground">
              سلسلة الحضور الحالية
            </p>
          </div>
          <div className="rounded-2xl border border-primary/30 bg-gradient-to-br from-primary/10 via-card to-background p-4 text-center shadow-sm">
            <p className="text-2xl">🏆</p>
            <p className="mt-1 font-display text-2xl font-bold text-primary">
              {longestStreak}
            </p>
            <p className="mt-0.5 text-xs font-medium text-muted-foreground">
              أطول سلسلة حضور مستمر
            </p>
          </div>
        </div>

        {records.length > 0 && (
          <div className="rounded-2xl border border-border/60 bg-card p-4 shadow-sm">
            <h3 className="mb-3 text-sm font-bold">
              سجل الحضور —{" "}
              {new Date().toLocaleDateString("ar-EG", { month: "long", year: "numeric" })}
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {records.map((record, index) => (
                <div
                  key={`${record.date}-${index}`}
                  className={cn(
                    "flex size-8 items-center justify-center rounded-lg text-xs font-medium",
                    record.status === "PRESENT"
                      ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400"
                      : "bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-400"
                  )}
                >
                  {record.status === "PRESENT" ? "✓" : "✗"}
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="rounded-2xl border border-border/60 bg-card p-5 shadow-sm">
          <h3 className="mb-4 text-sm font-bold">بيانات الحساب</h3>

          <div className="space-y-2 text-sm">
            <div className="flex items-center justify-between border-b border-border/40 py-2.5">
              <span className="flex items-center gap-2 text-muted-foreground">
                <UserIcon className="size-3.5 text-primary" />
                الاسم
              </span>
              <span className="font-medium">{profile?.name}</span>
            </div>
            <div className="flex items-center justify-between border-b border-border/40 py-2.5">
              <span className="flex items-center gap-2 text-muted-foreground">
                <Mail className="size-3.5 text-primary" />
                البريد الإلكتروني
              </span>
              <span className="text-xs font-medium">{profile?.email}</span>
            </div>
            {profile?.phone && (
              <div className="flex items-center justify-between border-b border-border/40 py-2.5">
                <span className="flex items-center gap-2 text-muted-foreground">
                  <Phone className="size-3.5 text-primary" />
                  الهاتف
                </span>
                <span className="font-medium">{profile.phone}</span>
              </div>
            )}
            {firstGroup?.name && (
              <div className="flex items-center justify-between border-b border-border/40 py-2.5">
                <span className="flex items-center gap-2 text-muted-foreground">
                  <Users className="size-3.5 text-primary" />
                  المجموعة
                </span>
                <span className="font-medium">{firstGroup.name}</span>
              </div>
            )}
            {profile?.grade && (
              <div className="flex items-center justify-between py-2.5">
                <span className="flex items-center gap-2 text-muted-foreground">
                  <GraduationCap className="size-3.5 text-primary" />
                  الصف الدراسي
                </span>
                <span className="font-medium">
                  {GRADE_LABELS[profile.grade as Grade] ?? profile.grade}
                </span>
              </div>
            )}
          </div>

          <p className="mt-4 rounded-xl bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
            لا يمكن تعديل الاسم أو رقم الهاتف — تواصل مع المدرسة لإجراء أي تغيير.
          </p>
        </div>

        <LogoutButton className="w-full border-rose-200 text-rose-600 hover:bg-rose-50 dark:border-rose-800 dark:hover:bg-rose-950/20" />
      </div>
    </ProfileBackgroundShell>
  )
}
