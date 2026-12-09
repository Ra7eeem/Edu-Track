import Link from "next/link"
import { cn } from "@/shared/lib/tailwind-cn"
import { resolveId } from "@/shared/types/api"
import type { ApiGroup } from "@/shared/types/api"

interface Props {
  groups:        ApiGroup[]
  activeGroupId: string
  basePath:      string
}

/**
 * Compact group picker for the standalone magazine page. Hidden when the user
 * belongs to a single group so the magazine stays the focus.
 */
export function MagazineGroupSwitcher({ groups, activeGroupId, basePath }: Props) {
  if (groups.length < 2) return null

  return (
    <nav aria-label="اختيار مجموعة المجلة" className="mb-4 flex items-center gap-2 overflow-x-auto pb-1">
      <span className="shrink-0 text-xs font-medium text-muted-foreground">المجموعة</span>
      <div className="flex gap-1.5">
        {groups.map((group) => {
          const id = resolveId(group)
          const active = id === activeGroupId
          return (
            <Link
              key={id}
              href={`${basePath}?groupId=${encodeURIComponent(id)}`}
              aria-current={active ? "page" : undefined}
              className={cn(
                "shrink-0 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-colors",
                active
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground"
              )}
            >
              {group.name}
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
