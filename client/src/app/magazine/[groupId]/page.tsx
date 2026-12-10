import Link from "next/link"
import { redirect } from "next/navigation"
import { ArrowRight } from "lucide-react"
import { getSessionData } from "@/shared/lib/session"
import { getMagazineApi } from "@/features/teacher/apis/magazine.api"
import { MagazineFlipReader } from "@/features/teacher/components/magazine-flip-reader"
import { Role } from "@/shared/types/api"

export default async function StandaloneMagazinePage({
  params,
}: {
  params: Promise<{ groupId: string }>
}) {
  const { groupId } = await params
  const session = await getSessionData()

  if (!session) {
    redirect(`/login?from=/magazine/${groupId}`)
  }

  const magazineData = await getMagazineApi(groupId).catch(() => null)

  const isTeacher = session.role === Role.TEACHER || session.role === Role.ADMIN
  const isEditor = isTeacher || (magazineData?.isEditor ?? false)

  const backHref = isTeacher
    ? `/teacher/magazine?groupId=${groupId}`
    : isEditor
      ? `/student/magazine?groupId=${groupId}`
      : "/student/dashboard"

  return (
    <main className="flex h-dvh flex-col overflow-hidden bg-background px-2 py-2 sm:px-6 sm:py-3">
      <div className="mx-auto flex h-full w-full max-w-5xl flex-col justify-between gap-2">
        <div className="flex shrink-0 items-center justify-between">
          <Link
            href={backHref}
            className="inline-flex items-center gap-1.5 rounded-full border border-border/70 bg-card px-3 py-1 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <ArrowRight className="size-3.5" />
            {isEditor ? "رجوع للمحرر" : "رجوع"}
          </Link>
        </div>

        <div className="flex flex-1 min-h-0 w-full items-stretch justify-center overflow-hidden">
          {!magazineData ? (
            <div className="flex flex-col items-center justify-center gap-3 text-muted-foreground">
              <p className="text-sm">المجلة غير متاحة حالياً.</p>
            </div>
          ) : (
            <div className="w-full">
              <MagazineFlipReader
                pages={magazineData.pages}
                isPublished={magazineData.magazine.isPublished}
                groupId={groupId}
                currentUserId={session.userId ?? ""}
                canModerate={isEditor}
                appearance={{
                  backgroundColor: magazineData.magazine.backgroundColor ?? null,
                  textColor: magazineData.magazine.textColor ?? null,
                }}
              />
            </div>
          )}
        </div>
      </div>
    </main>
  )
}
