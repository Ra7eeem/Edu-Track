import Link from "next/link"
import { redirect } from "next/navigation"
import { ArrowRight, Award, CalendarCheck, Coins, Crown, Flame, Shield, Sparkles, Trophy, Users } from "lucide-react"
import { getSessionData } from "@/shared/lib/session"
import { BASE_API_URL, HEADERS } from "@/shared/constant/api.constant"
import { getNextAuthToken } from "@/shared/lib/utils/auth.utils"
import { ProfileHeroCard } from "@/features/store/components/profile-hero-card"
import { ProfileBackgroundShell } from "@/features/store/components/profile-background-shell"
import { CopyProfileLinkButton } from "@/features/store/components/copy-profile-link-button"
import { Grade, GRADE_LABELS, type ApiResponse } from "@/shared/types/api"

interface PublicProfileResponse {
  student: {
    _id:              string
    name:             string
    grade?:           string
    bio?:             string | null
    activeTheme?:     string | null
    activeAnimation?: string | null
    socialLinks?: {
      facebook?:  string | null
      youtube?:   string | null
      instagram?: string | null
    } | null
    createdAt?:       string | null
  }
  totalScore:    number
  presentCount:  number
  absentCount:   number
  balance:       number
  rank:          number | null
  groupName:     string | null
  teamName:      string | null
  currentStreak: number
  longestStreak: number
  groupsCount:   number
  ownedCount:    number
}

function resolveLevel(score: number) {
  if (score >= 200) return { level: 5, title: "أسطورة معراج 👑", nextAt: null, min: 200 }
  if (score >= 100) return { level: 4, title: "بطل المجموعة 🏆", nextAt: 200, min: 100 }
  if (score >= 50)  return { level: 3, title: "منافس متألق 🔥", nextAt: 100, min: 50 }
  if (score >= 20)  return { level: 2, title: "طالب نشيط ✨",   nextAt: 50,  min: 20 }
  return { level: 1, title: "مبتدئ واعد 🌱", nextAt: 20, min: 0 }
}

async function fetchPublicProfile(userId: string): Promise<PublicProfileResponse | null> {
  try {
    const token = await getNextAuthToken()
    if (!token?.token) return null
    const res = await fetch(`${BASE_API_URL}/api/store/profile/${userId}`, {
      headers: { ...HEADERS.JsonBody, ...HEADERS.authorize(token.token) },
      cache: "no-store",
    })
    if (!res.ok) return null
    const json: ApiResponse<PublicProfileResponse> = await res.json()
    if (!json.success) return null
    return json.data ?? null
  } catch {
    return null
  }
}

export default async function PublicStudentProfilePage({
  params,
}: {
  params: Promise<{ userId: string }>
}) {
  const { userId } = await params
  const session = await getSessionData()
  if (!session) redirect(`/login?from=/profile/${userId}`)

  const data = await fetchPublicProfile(userId)

  const levelInfo = data ? resolveLevel(data.totalScore) : null
  const levelProgress = levelInfo?.nextAt
    ? Math.min(100, Math.round(((data!.totalScore - levelInfo.min) / (levelInfo.nextAt - levelInfo.min)) * 100))
    : 100

  const totalSessions = data ? data.presentCount + data.absentCount : 0
  const attendancePct = totalSessions > 0 && data ? Math.round((data.presentCount / totalSessions) * 100) : 0

  const badges = data
    ? [
        data.rank && data.rank <= 3
          ? { icon: "🥇", label: "من الثلاثة الأوائل", tone: "border-amber-400/50 bg-amber-500/15 text-amber-300" }
          : null,
        data.longestStreak >= 7
          ? { icon: "🔥", label: "أسطورة المواظبة (+7)", tone: "border-orange-400/50 bg-orange-500/15 text-orange-300" }
          : data.longestStreak >= 3
            ? { icon: "🔥", label: "سلسلة حضور متصلة", tone: "border-amber-400/40 bg-amber-500/10 text-amber-300" }
            : null,
        data.teamName
          ? { icon: "🛡️", label: `عضو فريق ${data.teamName}`, tone: "border-emerald-400/45 bg-emerald-500/15 text-emerald-300" }
          : null,
        data.presentCount >= 5
          ? { icon: "📚", label: "مثابر في الحضور", tone: "border-sky-400/45 bg-sky-500/15 text-sky-300" }
          : null,
        data.student.activeTheme || data.student.activeAnimation
          ? { icon: "✨", label: "مظهر خاص من المتجر", tone: "border-purple-400/45 bg-purple-500/15 text-purple-300" }
          : null,
      ].filter((b): b is { icon: string; label: string; tone: string } => Boolean(b))
    : []

  return (
    <ProfileBackgroundShell
      activeTheme={data?.student.activeTheme ?? null}
      activeAnimation={data?.student.activeAnimation ?? null}
      className="min-h-screen px-4 py-6 sm:px-6"
    >
      <main className="mx-auto max-w-2xl space-y-5">
        <div className="flex items-center justify-between gap-2">
          <Link
            href={session.role === "TEACHER" ? "/teacher/dashboard" : "/student/group"}
            className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card/90 px-3.5 py-1.5 text-xs font-medium text-muted-foreground backdrop-blur-xs hover:bg-muted hover:text-foreground"
          >
            <ArrowRight className="size-3.5" />
            رجوع
          </Link>

          <CopyProfileLinkButton />
        </div>

        {!data ? (
          <div className="rounded-3xl border border-border bg-card p-10 text-center text-sm text-muted-foreground">
            تعذر العثور على ملف الطالب.
          </div>
        ) : (
          <>
            <ProfileHeroCard
              name={data.student.name}
              subtitle={
                [
                  data.groupName,
                  data.student.grade ? (GRADE_LABELS[data.student.grade as Grade] ?? data.student.grade) : null,
                ]
                  .filter(Boolean)
                  .join(" • ") || "طالب في المنصة"
              }
              bio={data.student.bio ?? null}
              badgeText={levelInfo?.title ?? null}
              activeTheme={data.student.activeTheme}
              activeAnimation={data.student.activeAnimation}
              socialLinks={data.student.socialLinks ?? null}
            />

            {/* Asymmetric Bento Showcase (Rank & Level + Streak Progress) */}
            <div className="grid gap-4 sm:grid-cols-[1.25fr_1fr]">
              {/* Level & Rank Panel */}
              <div className="flex flex-col justify-between rounded-3xl border border-border/60 bg-card/90 p-5 shadow-sm backdrop-blur-xs">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-primary/15 px-2.5 py-0.5 text-[11px] font-bold text-primary">
                      <Crown className="size-3" />
                      المستوى {levelInfo?.level}
                    </span>
                    <h2 className="mt-1.5 font-display text-lg font-bold text-foreground">
                      {levelInfo?.title}
                    </h2>
                    {data.groupName && (
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {data.groupName}
                        {data.teamName ? ` • فريق ${data.teamName}` : ""}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-col items-center rounded-2xl border border-amber-400/40 bg-amber-500/10 px-3.5 py-2">
                    <span className="text-[10px] font-semibold text-muted-foreground">الترتيب</span>
                    <span className="font-display text-2xl font-extrabold text-amber-500">
                      {data.rank ? `#${data.rank}` : "—"}
                    </span>
                  </div>
                </div>

                {/* Progress bar to next level */}
                <div className="mt-4 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-muted-foreground">
                      {levelInfo?.nextAt
                        ? `التقدم للمستوى ${levelInfo.level + 1}`
                        : "وصلت لأعلى مستوى!"}
                    </span>
                    <span className="font-bold text-primary tabular-nums">
                      {data.totalScore}
                      {levelInfo?.nextAt ? ` / ${levelInfo.nextAt} نقطة` : " نقطة"}
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-primary to-amber-400 transition-all duration-500"
                      style={{ width: `${levelProgress}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Streak & Attendance Meter */}
              <div className="flex flex-col justify-between rounded-3xl border border-border/60 bg-card/90 p-5 shadow-sm backdrop-blur-xs">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-xs font-bold text-foreground">
                    <Flame className="size-4 text-amber-500" />
                    الالتزام والحضور
                  </span>
                  <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-bold text-emerald-500">
                    {attendancePct}% التزام
                  </span>
                </div>

                <div className="my-3 space-y-2.5">
                  <div className="flex items-center justify-between rounded-2xl bg-muted/50 px-3 py-2">
                    <span className="text-xs text-muted-foreground">السلسلة الحالية</span>
                    <span className="font-display text-base font-extrabold text-amber-500">
                      🔥 {data.currentStreak}
                    </span>
                  </div>
                  <div className="flex items-center justify-between rounded-2xl bg-muted/50 px-3 py-2">
                    <span className="text-xs text-muted-foreground">أطول سلسلة تاريخية</span>
                    <span className="font-display text-base font-extrabold text-primary">
                      🏆 {data.longestStreak}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Single Horizontal Summary Strip (Replaces repetitive square boxes) */}
            <div className="flex flex-wrap items-center justify-around gap-4 rounded-3xl border border-border/60 bg-card/90 px-4 py-3.5 shadow-sm backdrop-blur-xs">
              <div className="flex items-center gap-2">
                <Trophy className="size-4 text-primary" />
                <div>
                  <p className="text-[10px] text-muted-foreground">إجمالي النقاط</p>
                  <p className="font-display text-sm font-bold text-foreground">{data.totalScore} نقطة</p>
                </div>
              </div>

              <div className="h-7 w-px bg-border/60 hidden sm:block" />

              <div className="flex items-center gap-2">
                <Coins className="size-4 text-amber-500" />
                <div>
                  <p className="text-[10px] text-muted-foreground">رصيد المتجر</p>
                  <p className="font-display text-sm font-bold text-amber-500">{data.balance} نقطة</p>
                </div>
              </div>

              <div className="h-7 w-px bg-border/60 hidden sm:block" />

              <div className="flex items-center gap-2">
                <CalendarCheck className="size-4 text-emerald-500" />
                <div>
                  <p className="text-[10px] text-muted-foreground">أيام الحضور</p>
                  <p className="font-display text-sm font-bold text-foreground">{data.presentCount} حصة</p>
                </div>
              </div>

              <div className="h-7 w-px bg-border/60 hidden sm:block" />

              <div className="flex items-center gap-2">
                <Users className="size-4 text-sky-500" />
                <div>
                  <p className="text-[10px] text-muted-foreground">الفريق</p>
                  <p className="font-display text-sm font-bold text-foreground">{data.teamName || "بدون فريق"}</p>
                </div>
              </div>
            </div>

            {/* Achievements / Badges Ribbon */}
            {badges.length > 0 && (
              <div className="rounded-3xl border border-border/60 bg-card/90 p-5 shadow-sm backdrop-blur-xs">
                <h3 className="mb-3 flex items-center gap-1.5 text-xs font-bold text-foreground">
                  <Award className="size-4 text-amber-500" />
                  الأوسمة والإنجازات ({badges.length})
                </h3>
                <div className="flex flex-wrap gap-2">
                  {badges.map((b) => (
                    <span
                      key={b.label}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold ${b.tone}`}
                    >
                      <span>{b.icon}</span>
                      {b.label}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </main>
    </ProfileBackgroundShell>
  )
}
