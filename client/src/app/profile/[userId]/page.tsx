import Link from "next/link"
import { redirect } from "next/navigation"
import { ArrowRight, Trophy, Coins, Users } from "lucide-react"
import { getSessionData } from "@/shared/lib/session"
import { BASE_API_URL, HEADERS } from "@/shared/constant/api.constant"
import { getNextAuthToken } from "@/shared/lib/utils/auth.utils"
import { ProfileHeroCard } from "@/features/store/components/profile-hero-card"
import { ProfileBackgroundShell } from "@/features/store/components/profile-background-shell"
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
  }
  totalScore:    number
  balance:       number
  rank:          number | null
  groupName:     string | null
  teamName:      string | null
  currentStreak: number
  longestStreak: number
  groupsCount:   number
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

  return (
    <ProfileBackgroundShell
      activeTheme={data?.student.activeTheme ?? null}
      activeAnimation={data?.student.activeAnimation ?? null}
      className="min-h-screen px-4 py-6 sm:px-6"
    >
      <main className="mx-auto max-w-lg space-y-5">
        <div className="flex items-center justify-between">
          <Link
            href={session.role === "TEACHER" ? "/teacher/dashboard" : "/student/ranking"}
            className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3.5 py-1.5 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <ArrowRight className="size-3.5" />
            رجوع
          </Link>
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
              activeTheme={data.student.activeTheme}
              activeAnimation={data.student.activeAnimation}
              socialLinks={data.student.socialLinks ?? null}
            />

            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-2xl border border-primary/30 bg-card p-4 text-center shadow-sm">
                <Trophy className="mx-auto size-5 text-primary" />
                <p className="mt-1 font-display text-xl font-bold text-primary">
                  {data.rank ? `#${data.rank}` : "—"}
                </p>
                <p className="text-[11px] text-muted-foreground">الترتيب</p>
              </div>
              <div className="rounded-2xl border border-amber-300/50 bg-card p-4 text-center shadow-sm">
                <Coins className="mx-auto size-5 text-amber-600 dark:text-amber-400" />
                <p className="mt-1 font-display text-xl font-bold text-amber-600 dark:text-amber-400">
                  {data.balance}
                </p>
                <p className="text-[11px] text-muted-foreground">الرصيد</p>
              </div>
              <div className="rounded-2xl border border-border/60 bg-card p-4 text-center shadow-sm">
                <Users className="mx-auto size-5 text-emerald-600 dark:text-emerald-400" />
                <p className="mt-1 truncate font-display text-sm font-bold text-foreground">
                  {data.teamName || "بدون فريق"}
                </p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">الفريق</p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-2xl border border-border/60 bg-card p-4 text-center shadow-sm">
                <Trophy className="mx-auto size-5 text-primary" />
                <p className="mt-1 font-display text-xl font-bold text-primary">{data.totalScore}</p>
                <p className="text-[11px] text-muted-foreground">إجمالي النقاط</p>
              </div>
              <div className="rounded-2xl border border-amber-300/50 bg-card p-4 text-center shadow-sm">
                <p className="text-lg">🔥</p>
                <p className="mt-0.5 font-display text-xl font-bold text-amber-600 dark:text-amber-400">
                  {data.currentStreak}
                </p>
                <p className="text-[11px] text-muted-foreground">السلسلة الحالية</p>
              </div>
              <div className="rounded-2xl border border-primary/30 bg-card p-4 text-center shadow-sm">
                <p className="text-lg">🏆</p>
                <p className="mt-0.5 font-display text-xl font-bold text-primary">
                  {data.longestStreak}
                </p>
                <p className="text-[11px] text-muted-foreground">أطول سلسلة</p>
              </div>
            </div>
          </>
        )}
      </main>
    </ProfileBackgroundShell>
  )
}
