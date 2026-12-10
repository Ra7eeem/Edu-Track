"use client"

import { useQuery } from "@tanstack/react-query"
import { useSession } from "next-auth/react"
import { Coins } from "lucide-react"
import Link from "next/link"
import { clientFetch } from "@/shared/lib/api-client"
import type { StoreOverview } from "@/features/store/store-styles"
import { Role } from "@/shared/types/api"

export function TopBarStudentBalance() {
  const { data: session } = useSession()
  const isStudent = (session?.user as { role?: Role } | undefined)?.role === Role.STUDENT

  const { data } = useQuery({
    queryKey: ["student", "store"],
    queryFn: () => clientFetch<StoreOverview>("/api/store"),
    enabled: isStudent,
    staleTime: 30 * 1000,
  })

  if (!isStudent || !data) return null

  return (
    <Link
      href="/student/store"
      title="رصيدك في المتجر — اضغط لفتح المتجر"
      className="inline-flex h-9 items-center gap-1.5 rounded border border-amber-400/50 bg-amber-500/10 px-2.5 text-xs font-bold text-amber-600 transition-colors hover:bg-amber-500/20 dark:text-amber-400"
    >
      <Coins className="size-3.5 shrink-0" />
      <span className="tabular-nums">{data.balance}</span>
    </Link>
  )
}
