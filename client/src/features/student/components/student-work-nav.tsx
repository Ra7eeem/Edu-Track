import { cn } from "@/shared/lib/tailwind-cn"
import { ApiGroup, resolveId } from "@/shared/types/api"
import Link from "next/link"

export function StudentWorkNav({
  groups,
  groupId,
}: {
  active?: "homework" | "exams"
  groups:  ApiGroup[]
  groupId: string
}) {
  if (groups.length <= 1) return null

  return (
    <div className="flex gap-1 overflow-x-auto rounded-2xl border border-border/60 bg-card p-1">
      {groups.map((group) => {
        const gid = resolveId(group)
        return (
          <Link
            key={gid}
            href={`/student/exams?group=${gid}`}
            className={cn(
              "shrink-0 rounded-xl px-3 py-2 text-xs font-medium transition-all",
              groupId === gid
                ? "bg-primary text-primary-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            {group.name}
          </Link>
        )
      })}
    </div>
  )
}
