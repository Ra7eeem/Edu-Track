"use client"

import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Coins, Palette, Sparkles, Check, ShoppingBag, Loader2 } from "lucide-react"
import { clientFetch } from "@/shared/lib/api-client"
import { Button } from "@/shared/components/ui/button"
import { cn } from "@/shared/lib/tailwind-cn"
import { ProfileHeroCard } from "@/features/store/components/profile-hero-card"
import type { ShopItem, StoreOverview } from "@/features/store/store-styles"

interface Props {
  initialData: StoreOverview | null
  studentName: string
}

export function StoreClient({ initialData, studentName }: Props) {
  const qc = useQueryClient()
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null)
  const [tab, setTab] = useState<"all" | "theme" | "animation">("all")

  const { data = initialData } = useQuery({
    queryKey: ["student", "store"],
    queryFn: () => clientFetch<StoreOverview>("/api/store"),
    initialData: initialData ?? undefined,
  })

  const purchaseMut = useMutation({
    mutationFn: (itemId: string) =>
      clientFetch<StoreOverview>("/api/store/purchase", {
        method: "POST",
        data: { itemId },
      }),
    onSuccess: (_res, itemId) => {
      const item = data?.catalog.find((c) => c.id === itemId)
      setFeedback({ type: "ok", text: `تم شراء وتفعيل "${item?.name ?? "العنصر"}" بنجاح!` })
      qc.invalidateQueries({ queryKey: ["student", "store"] })
    },
    onError: (err: { message?: string }) => {
      setFeedback({ type: "err", text: err?.message ?? "تعذر إتمام الشراء" })
    },
  })

  const equipMut = useMutation({
    mutationFn: (payload: { itemId: string | null; kind: "theme" | "animation" }) =>
      clientFetch("/api/store/equip", {
        method: "PATCH",
        data: payload,
      }),
    onSuccess: (_res, vars) => {
      setFeedback({
        type: "ok",
        text: vars.itemId ? "تم تفعيل المظهر على حسابك بنجاح!" : "تم إلغاء التفعيل",
      })
      qc.invalidateQueries({ queryKey: ["student", "store"] })
    },
    onError: (err: { message?: string }) => {
      setFeedback({ type: "err", text: err?.message ?? "حدث خطأ أثناء التفعيل" })
    },
  })

  if (!data) {
    return (
      <div className="mx-auto max-w-3xl p-6 text-center text-sm text-muted-foreground">
        تعذر تحميل المتجر حالياً.
      </div>
    )
  }

  const ownedSet = new Set(data.ownedItems)
  const items = data.catalog.filter((item) => tab === "all" || item.kind === tab)

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6 p-4 sm:p-6">
      {/* Balance + Live Profile Preview */}
      <div className="grid gap-4 md:grid-cols-[1fr_1.3fr] items-stretch">
        <div className="flex flex-col justify-between rounded-3xl border border-amber-300/50 bg-gradient-to-br from-amber-500/15 via-card to-background p-5 shadow-sm">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/20 px-3 py-1 text-xs font-bold text-amber-700 dark:text-amber-300">
              <Coins className="size-3.5" />
              رصيدك المتاح للشراء
            </span>
            <p className="mt-3 font-display text-4xl font-extrabold text-amber-600 dark:text-amber-400">
              {data.balance} <span className="text-base font-semibold">نقطة</span>
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              إجمالي النقاط المكتسبة: {data.totalEarned} • المصروف: {data.spentCoins}
            </p>
          </div>
          <p className="mt-4 rounded-2xl bg-muted/60 px-3 py-2 text-[11px] text-muted-foreground">
            💡 الشراء من المتجر يستخدم رصيدك دون أن ينقص نقاط ترتيبك في المجموعة!
          </p>
        </div>

        <ProfileHeroCard
          name={studentName}
          subtitle="معاينة مظهر حسابك أمام الجميع"
          activeTheme={data.activeTheme}
          activeAnimation={data.activeAnimation}
        />
      </div>

      {feedback && (
        <div
          role="status"
          className={cn(
            "rounded-2xl border px-4 py-3 text-xs font-semibold",
            feedback.type === "ok"
              ? "border-emerald-300/60 bg-emerald-50 text-emerald-700 dark:border-emerald-800/40 dark:bg-emerald-950/30 dark:text-emerald-300"
              : "border-destructive/40 bg-destructive/10 text-destructive"
          )}
        >
          {feedback.text}
        </div>
      )}

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {[
          { id: "all" as const,       label: "الكل",         icon: ShoppingBag },
          { id: "theme" as const,     label: "الثيمات",      icon: Palette     },
          { id: "animation" as const, label: "الأنيميشن",    icon: Sparkles    },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-semibold transition-colors",
              tab === t.id
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-card text-muted-foreground hover:bg-muted"
            )}
          >
            <t.icon className="size-3.5" />
            {t.label}
          </button>
        ))}
      </div>

      {/* Catalog Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((item: ShopItem) => {
          const isOwned = ownedSet.has(item.id)
          const isEquipped =
            (item.kind === "theme" && data.activeTheme === item.id) ||
            (item.kind === "animation" && data.activeAnimation === item.id)
          const canAfford = data.balance >= item.price
          const busy = purchaseMut.isPending || equipMut.isPending

          return (
            <div
              key={item.id}
              className={cn(
                "flex flex-col justify-between rounded-3xl border bg-card p-4 shadow-sm transition-all",
                isEquipped ? "border-primary ring-2 ring-primary/20" : "border-border/60"
              )}
            >
              <div>
                {/* Preview banner */}
                <div
                  className={cn(
                    "mb-3 flex h-20 items-center justify-center rounded-2xl border border-black/10 text-white shadow-inner",
                    item.kind === "theme"
                      ? `bg-gradient-to-br ${item.preview}`
                      : "bg-gradient-to-br from-slate-800 to-slate-900"
                  )}
                >
                  {item.kind === "theme" ? (
                    <Palette className="size-7 opacity-85" />
                  ) : (
                    <Sparkles className="size-7 text-amber-300 animate-pulse" />
                  )}
                </div>

                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[10px] font-bold text-primary">
                      {item.kind === "theme" ? "🎨 ثيم للملف" : "✨ أنيميشن"}
                    </span>
                    <h3 className="text-sm font-bold text-foreground">{item.name}</h3>
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs font-bold text-amber-600 dark:text-amber-400">
                    <Coins className="size-3" />
                    {item.price}
                  </span>
                </div>

                <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                  {item.description}
                </p>
              </div>

              <div className="mt-4 pt-3 border-t border-border/40">
                {isEquipped ? (
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full gap-1.5 text-xs"
                    disabled={busy}
                    onClick={() => equipMut.mutate({ itemId: null, kind: item.kind })}
                  >
                    <Check className="size-3.5 text-emerald-600" />
                    مفعّل حالياً (اضغط للإلغاء)
                  </Button>
                ) : isOwned ? (
                  <Button
                    size="sm"
                    className="w-full gap-1.5 text-xs"
                    disabled={busy}
                    onClick={() => equipMut.mutate({ itemId: item.id, kind: item.kind })}
                  >
                    تفعيل المظهر ✨
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    className="w-full gap-1.5 text-xs"
                    disabled={busy || !canAfford}
                    onClick={() => purchaseMut.mutate(item.id)}
                  >
                    {busy ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <ShoppingBag className="size-3.5" />
                    )}
                    {canAfford ? `شراء (${item.price} نقطة)` : `تحتاج ${item.price - data.balance} نقطة إضافية`}
                  </Button>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
