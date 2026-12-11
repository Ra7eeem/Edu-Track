import { TopBar } from "@/shared/components/layout/topbar"
import { Button } from "@/shared/components/ui/button"
import { LandingStarPattern } from "@/shared/components/star-pattern"
import { getStudentDashboardApi } from "@/features/student/apis/student.api"
import type { StudentDashboardData } from "@/features/student/types/student"
import { getSessionData } from "@/shared/lib/session"
import { resolveId } from "@/shared/types/api"
import { DashboardPostsFeed } from "./posts-feed"
import { StudentTeamCard } from "@/features/student/components/student-team-card"
import { StudentTaskBar } from "@/features/student/components/student-task-bar"
import { StudentDashboardHighlights } from "@/features/student/components/student-dashboard-highlights"
import { RamadanCountdownCard } from "@/shared/components/ramadan-countdown-card"
import { ArrowLeft, BookOpen, CalendarCheck, ClipboardCheck, Coins, PlayCircle, ShoppingBag, Trophy, XCircle } from "lucide-react"
import Link from "next/link"

export default async function StudentDashboard() {
  const session = await getSessionData()

  let data: StudentDashboardData | null = null
  try {
    data = await getStudentDashboardApi()
  } catch {
    // graceful fallback
  }

  const name       = data?.student?.name ?? session?.name ?? ""
  const avatar     = name[0] ?? "؟"
  const unread     = data?.unreadCount ?? 0
  const firstGroup = data?.firstGroup ?? null
  const posts      = data?.posts      ?? []
  const rankData   = data?.rank       ?? null
  const currentStudentId = data?.student ? resolveId(data.student) : (session?.userId ?? "")
  const classroomId = firstGroup ? resolveId(firstGroup) : null
  const balance = data?.balance ?? 0
  const unwatchedLessons = data?.unwatchedLessons ?? []
  const pendingExams = data?.pendingExams ?? []

  return (
    <div className="flex flex-col font-sans">
      <TopBar
        title="الرئيسية"
        subtitle={`مرحباً، ${name.split(" ")[0]}`}
        notifHref="/student/notifications"
        unreadCount={unread}
        userName={name}
        userAvatar={avatar}
        userAvatarColor="bg-primary text-primary-foreground"
        profileHref="/student/profile"
      />

      <div className="mx-auto w-full max-w-2xl space-y-7 p-4 sm:p-6">
        {/* Ramadan Event Countdown */}
        <RamadanCountdownCard />

        {/* Store Balance & Quick Magazine Shortcuts */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Link
            href="/student/store"
            className="flex items-center justify-between gap-3 rounded-3xl border border-amber-300/50 bg-gradient-to-br from-amber-500/15 via-card to-background p-4 shadow-sm transition-all hover:border-amber-400 hover:shadow-md"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-amber-500/20 text-amber-600 dark:text-amber-400">
                <Coins className="size-5" />
              </span>
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-muted-foreground">رصيدك في المتجر</p>
                <p className="font-display text-lg font-extrabold text-amber-600 dark:text-amber-400">
                  {balance} نقطة
                </p>
              </div>
            </div>
            <span className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-amber-500/15 px-3 py-1.5 text-xs font-bold text-amber-700 dark:text-amber-300">
              <ShoppingBag className="size-3.5" />
              المتجر
            </span>
          </Link>

          {classroomId && (
            <Link
              href={`/student/magazine?groupId=${classroomId}`}
              className="flex items-center justify-between gap-3 rounded-3xl border border-primary/35 bg-gradient-to-br from-primary/15 via-card to-background p-4 shadow-sm transition-all hover:border-primary hover:shadow-md"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-primary/15 text-primary">
                  <BookOpen className="size-5" />
                </span>
                <div className="min-w-0">
                  <p className="text-[11px] font-medium text-muted-foreground">مجلة المجموعة</p>
                  <p className="font-display text-base font-bold text-foreground truncate">
                    تصفح المجلة الآن 📖
                  </p>
                </div>
              </div>
              <ArrowLeft className="size-4 shrink-0 text-primary" />
            </Link>
          )}
        </div>

        {/* Pending Exams Alert */}
        {pendingExams.length > 0 && (
          <section className="space-y-3">
            <div className="flex items-center justify-between px-1">
              <h2 className="flex items-center gap-1.5 font-display text-sm font-bold text-rose-600 dark:text-rose-400">
                <ClipboardCheck className="size-4" />
                امتحانات متاحة الآن ({pendingExams.length})
              </h2>
              <Link href="/student/exams" className="text-xs text-primary hover:underline">
                كل الامتحانات
              </Link>
            </div>
            <div className="space-y-3">
              {pendingExams.map((exam) => (
                <Link
                  key={exam._id}
                  href={`/student/exams/${exam._id}`}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-rose-300/60 bg-gradient-to-r from-rose-500/10 via-card to-background p-4 shadow-sm transition-all hover:border-rose-400 hover:shadow-md"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="rounded-full bg-rose-500/15 px-2 py-0.5 text-[10px] font-bold text-rose-600 dark:text-rose-400">
                        📝 امتحان جديد
                      </span>
                      {exam.durationMinutes && (
                        <span className="text-[11px] text-muted-foreground">
                          {exam.durationMinutes} دقيقة
                        </span>
                      )}
                    </div>
                    <p className="mt-1 font-display text-sm font-bold text-foreground truncate">
                      {exam.title}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {exam.questionCount} سؤال
                      {exam.dueDate &&
                        ` • ينتهي ${new Date(exam.dueDate).toLocaleDateString("ar-EG", { month: "short", day: "numeric" })}`}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-bold text-white">
                    ابدأ الآن
                  </span>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* New Unwatched Lessons (automatically disappears once watched) */}
        {unwatchedLessons.length > 0 && (
          <section className="space-y-3">
            <div className="flex items-center justify-between px-1">
              <h2 className="flex items-center gap-1.5 font-display text-sm font-bold text-primary">
                <PlayCircle className="size-4" />
                دروس جديدة بانتظار المشاهدة ({unwatchedLessons.length})
              </h2>
              <Link href="/student/courses" className="text-xs text-primary hover:underline">
                سلاسل الدروس
              </Link>
            </div>
            <div className="space-y-3">
              {unwatchedLessons.map((lesson) => (
                <Link
                  key={lesson._id}
                  href={`/student/lessons/${lesson._id}`}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-primary/35 bg-gradient-to-r from-primary/10 via-card to-background p-4 shadow-sm transition-all hover:border-primary hover:shadow-md"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/15 text-primary">
                      <PlayCircle className="size-5" />
                    </span>
                    <div className="min-w-0">
                      <p className="font-display text-sm font-bold text-foreground truncate">
                        {lesson.title}
                      </p>
                      {lesson.courseTitle && (
                        <p className="text-[11px] text-muted-foreground truncate">
                          ضمن سلسلة: {lesson.courseTitle}
                        </p>
                      )}
                    </div>
                  </div>
                  <span className="shrink-0 rounded-xl bg-primary px-3 py-1.5 text-xs font-bold text-primary-foreground">
                    شاهد الآن
                  </span>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* Module 1 & 3: Interactive Highlights Scroll & Daily Challenge */}
        <StudentDashboardHighlights
          currentStudentId={currentStudentId}
          classroomId={classroomId}
          top3={data?.top3}
          rankData={rankData}
          myTeam={data?.myTeam}
          todayQuestion={data?.todayQuestion}
        />

        {/* Group banner — emerald & gold brand */}
        {firstGroup && (
          <div className="relative overflow-hidden rounded-3xl border border-border bg-primary text-primary-foreground p-5 sm:p-6 shadow-sm">
            <div className="absolute top-0 end-0 size-36 opacity-25 pointer-events-none">
              <LandingStarPattern />
            </div>
            <p className="relative text-xs font-semibold text-[var(--goldOnG,#E3B84F)]">مجموعتي</p>
            <h2 className="relative mt-1 font-display text-xl font-bold">{(firstGroup as { name?: string }).name ?? ""}</h2>
            <Button
              size="sm"
              className="relative mt-4 bg-[var(--goldOnG,#E3B84F)] text-[var(--onG,#0E1B19)] border-0 font-bold hover:brightness-110"
              asChild
            >
              <Link href="/student/group">أصدقاؤك في المجموعة</Link>
            </Button>
          </div>
        )}

        {/* Stats */}
        <div className="grid grid-cols-2 gap-4">
          {[
            { label: "حضور هذا الشهر", value: rankData?.presentCount ?? "—", icon: CalendarCheck, color: "text-primary", bg: "bg-primary/10", href: "/student/profile" },
            { label: "أيام الغياب",    value: rankData?.absentCount  ?? "—", icon: XCircle,       color: "text-destructive", bg: "bg-destructive/10", href: "/student/profile" },
            { label: "نقاطي",          value: rankData?.score        ?? "—", icon: Trophy,        color: "text-accent",   bg: "bg-accent/10", href: "/student/ranking" },
            { label: "ترتيبي",         value: rankData ? `#${rankData.rank}` : "—", icon: Trophy, color: "text-primary",   bg: "bg-primary/10", href: "/student/ranking" },
          ].map((s) => {
            const CardContent = (
              <div className="rounded-2xl border border-border bg-card p-4 sm:p-5 shadow-sm transition-all hover:-translate-y-0.5 hover:border-accent hover:shadow-md h-full">
                <div className={`mb-2.5 inline-grid size-9 place-items-center rounded-xl ${s.bg} ${s.color}`}>
                  <s.icon className="size-4" />
                </div>
                <p className={`font-display text-2xl font-bold ${s.color}`}>{s.value}</p>
                <p className="mt-1 text-xs text-muted-foreground">{s.label}</p>
              </div>
            );
            return s.href ? (
              <Link key={s.label} href={s.href} className="block">
                {CardContent}
              </Link>
            ) : (
              <div key={s.label}>
                {CardContent}
              </div>
            );
          })}
        </div>

        {/* Gamified Team & Rank Card */}
        <StudentTeamCard classroomId={firstGroup ? resolveId(firstGroup) : null} />

        {/* Private Student Task & Assigned Class Tasks Bar */}
        <StudentTaskBar classroomId={classroomId} />

        {/* Recent posts */}
        {posts.length > 0 && firstGroup && (
          <section>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-heading">آخر منشورات المجموعة</h2>
              <Link href="/student/group" className="flex items-center gap-1 text-xs text-accent hover:underline">
                عرض الكل <ArrowLeft className="size-3" />
              </Link>
            </div>
            <DashboardPostsFeed
              posts={posts}
              groupId={resolveId(firstGroup as { _id?: string; id?: string })}
            />
          </section>
        )}
      </div>
    </div>
  )
}
