"use client"

import { TopBar } from "@/shared/components/layout/topbar"
import { useGroupRanking } from "@/features/teacher/hooks/use-group-ranking"
import { useStudentGroups, useStudentMe } from "@/features/student/hooks/use-student"
import { Button } from "@/shared/components/ui/button"
import { cn } from "@/shared/lib/tailwind-cn"
import { THEME_STYLES } from "@/features/store/store-styles"
import { ProfileBackgroundEffects } from "@/features/store/components/profile-background-shell"
import {
  resolveId,
  type ApiPost,
  type ApiRankingEntry,
  type ApiUser,
  type ApiGroup,
  type PaginatedResponse,
} from "@/shared/types/api"
import { Users, Search, ArrowLeft, Trophy, Flame } from "lucide-react"
import { useState } from "react"
import Link from "next/link"

interface StudentGroupClientProps {
  initialUser?: ApiUser | null
  initialGroups?: PaginatedResponse<ApiGroup> | ApiGroup[] | null
  initialPosts?: PaginatedResponse<ApiPost> | ApiPost[] | null
  unreadCount?: number
}

const MEDALS = ["🥇", "🥈", "🥉"]

export function StudentGroupClient({
  initialUser,
  initialGroups,
  unreadCount = 0,
}: StudentGroupClientProps) {
  const [friendSearch, setFriendSearch] = useState("")

  const { data: me } = useStudentMe({ initialData: initialUser ?? undefined })
  const { data: groupsRaw, isLoading: gLoading } = useStudentGroups({
    initialData: initialGroups ?? undefined,
  })

  const groups = (() => {
    if (!groupsRaw) return []
    if (Array.isArray(groupsRaw)) return groupsRaw
    if (typeof groupsRaw === "object" && "data" in groupsRaw)
      return (groupsRaw as { data: ApiGroup[] }).data
    return []
  })()

  const firstGroup = groups[0] ?? null
  const groupId = firstGroup ? resolveId(firstGroup as { _id?: string; id?: string }) || "" : ""

  const now = new Date()
  const { data: rankingData, isLoading: rLoading } = useGroupRanking(
    groupId,
    now.getMonth() + 1,
    now.getFullYear()
  )

  const ranking: ApiRankingEntry[] = (() => {
    const raw = rankingData as unknown
    if (!raw) return []
    if (typeof raw === "object" && raw !== null && "ranking" in raw)
      return (raw as { ranking: ApiRankingEntry[] }).ranking ?? []
    if (Array.isArray(raw)) return raw as ApiRankingEntry[]
    return []
  })()

  const userName = me?.name ?? ""
  const userAvatar = userName[0] ?? "أ"
  const myId = me ? resolveId(me) : ""

  if (!gLoading && !firstGroup) {
    return (
      <div className="flex flex-col">
        <TopBar
          title="أصدقاؤك في المجموعة"
          notifHref="/student/notifications"
          unreadCount={unreadCount}
          userName={userName}
          userAvatar={userAvatar}
          userAvatarColor="bg-cyan-500"
          profileHref="/student/profile"
        />
        <div className="flex flex-col items-center justify-center py-24 text-center px-4">
          <p className="text-4xl mb-3">👥</p>
          <p className="font-medium">لم تنضم إلى مجموعة بعد</p>
          <p className="mt-1 text-sm text-muted-foreground">
            سجّل في مجموعة وانتظر موافقة المدرس
          </p>
          <Button
            className="mt-4 bg-gradient-to-r from-cyan-600 to-cyan-500 text-white"
            asChild
          >
            <Link href="/register">الانضمام لمجموعة</Link>
          </Button>
        </div>
      </div>
    )
  }

  const groupName = (firstGroup as { name?: string } | null)?.name
  const filteredFriends = ranking.filter(
    (entry) =>
      !friendSearch.trim() ||
      entry.student.name.toLowerCase().includes(friendSearch.trim().toLowerCase())
  )

  return (
    <div className="flex flex-col">
      <TopBar
        title="أصدقاؤك في المجموعة"
        subtitle={groupName}
        notifHref="/student/notifications"
        unreadCount={unreadCount}
        userName={userName}
        userAvatar={userAvatar}
        userAvatarColor="bg-cyan-500"
        profileHref="/student/profile"
      />

      <div className="mx-auto w-full max-w-4xl p-4 sm:p-6 space-y-5">
        {/* Header banner */}
        <div className="relative overflow-hidden rounded-3xl border border-primary/30 bg-gradient-to-br from-primary/15 via-card to-accent/10 p-5 shadow-sm">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-primary/15 text-primary">
                <Users className="size-6" />
              </span>
              <div>
                <h2 className="font-display text-base sm:text-lg font-bold text-foreground">
                  أصدقاؤك في {groupName || "المجموعة"}
                </h2>
                <p className="text-xs text-muted-foreground">
                  {filteredFriends.length} صديق • اضغط على أي بطاقة لفتح الحساب ومشاهدة المظهر
                </p>
              </div>
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
              <input
                type="search"
                value={friendSearch}
                onChange={(e) => setFriendSearch(e.target.value)}
                placeholder="ابحث عن صديق..."
                className="flex h-10 w-full rounded-2xl border border-input bg-background/80 ps-10 pe-4 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
              />
            </div>
          </div>
        </div>

        {/* Friends Grid */}
        {rLoading ? (
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="h-36 animate-pulse rounded-3xl border border-border/60 bg-muted"
              />
            ))}
          </div>
        ) : filteredFriends.length === 0 ? (
          <div className="flex flex-col items-center py-16 text-center">
            <p className="text-4xl mb-2">👥</p>
            <p className="text-sm font-medium text-muted-foreground">
              لا يوجد أصدقاء مطابقون للبحث
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            {filteredFriends.map((entry: ApiRankingEntry, idx: number) => {
              const sid = resolveId(entry.student)
              const isMe = !!myId && sid === myId
              const theme = entry.student.activeTheme
                ? THEME_STYLES[entry.student.activeTheme]
                : null
              const anim = entry.student.activeAnimation ?? null
              const isOrbit = anim === "anim-neon-orbit"
              const isPulse = anim === "anim-golden-pulse"

              return (
                <Link
                  key={sid}
                  href={`/profile/${sid}`}
                  style={{ animationDelay: `${Math.min(idx * 45, 360)}ms` }}
                  className={cn(
                    "group relative flex flex-col justify-between overflow-hidden rounded-3xl border p-4 shadow-sm",
                    "animate-in fade-in slide-in-from-bottom-2 duration-300 fill-mode-both",
                    "transition-all hover:-translate-y-1 hover:shadow-lg",
                    theme
                      ? theme.cardClass
                      : "border-border/60 bg-card hover:border-primary/40",
                    isPulse && "ring-2 ring-amber-400/60"
                  )}
                >
                  <ProfileBackgroundEffects activeAnimation={anim} />

                  <div className="relative flex items-start gap-3.5">
                    {/* Avatar */}
                    <div className="relative inline-grid shrink-0 place-items-center">
                      {isOrbit && (
                        <span
                          aria-hidden
                          className="absolute -inset-1 rounded-2xl bg-gradient-to-tr from-amber-400 via-emerald-400 to-sky-400 opacity-90 blur-[1px] animate-spin"
                          style={{ animationDuration: "4s" }}
                        />
                      )}
                      <span
                        className={cn(
                          "relative grid size-12 place-items-center rounded-2xl text-base font-extrabold shadow-sm",
                          theme
                            ? "bg-white/20 text-white ring-1 ring-white/40 backdrop-blur-xs"
                            : "bg-primary/15 text-primary",
                          isPulse && "animate-pulse ring-2 ring-amber-400"
                        )}
                      >
                        {entry.student.name[0]}
                      </span>
                    </div>

                    {/* Name + Bio + Badges */}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate font-display text-sm sm:text-base font-bold">
                          {entry.student.name}
                          {isMe && (
                            <span
                              className={cn(
                                "ms-1.5 text-[10px] font-semibold",
                                theme ? "opacity-80" : "text-primary"
                              )}
                            >
                              (أنت)
                            </span>
                          )}
                        </p>
                        <span
                          className={cn(
                            "shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold",
                            theme
                              ? theme.badgeClass
                              : entry.rank <= 3
                                ? "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                                : "bg-muted text-muted-foreground"
                          )}
                        >
                          {entry.rank <= 3 ? MEDALS[entry.rank - 1] : `#${entry.rank}`}
                        </span>
                      </div>

                      {entry.student.bio ? (
                        <p
                          className={cn(
                            "mt-1 line-clamp-1 text-xs",
                            theme ? "opacity-85" : "text-muted-foreground"
                          )}
                        >
                          “{entry.student.bio}”
                        </p>
                      ) : (
                        <p
                          className={cn(
                            "mt-1 text-[11px]",
                            theme ? "opacity-70" : "text-muted-foreground"
                          )}
                        >
                          {entry.student.grade || "عضو في المجموعة"}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Footer stats + View Profile */}
                  <div
                    className={cn(
                      "relative mt-4 flex items-center justify-between border-t pt-2.5 text-xs",
                      theme ? "border-white/15" : "border-border/50"
                    )}
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="inline-flex items-center gap-1 font-bold">
                        <Trophy className="size-3.5 text-amber-400" />
                        {entry.score} نقطة
                      </span>
                      {(entry.currentStreak ?? 0) >= 2 && (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                          <Flame className="size-3 text-amber-400" />
                          {entry.currentStreak}
                        </span>
                      )}
                    </div>

                    <span
                      className={cn(
                        "inline-flex items-center gap-1 text-[11px] font-bold transition-transform group-hover:-translate-x-1",
                        theme ? "text-amber-200" : "text-primary"
                      )}
                    >
                      عرض الحساب
                      <ArrowLeft className="size-3.5" />
                    </span>
                  </div>
                </Link>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
