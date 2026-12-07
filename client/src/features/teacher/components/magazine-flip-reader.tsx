"use client"

import { useState, useEffect, useCallback } from "react"
import Image from "next/image"
import {
  ChevronRight, ChevronLeft, BookOpen, Eye, EyeOff,
} from "lucide-react"
import { cn } from "@/shared/lib/tailwind-cn"
import type { ApiMagazinePage, ApiMagazineBlock } from "@/shared/types/api"

// ─────────────────────────────────────────────────────────────────────────────
// YouTube embed
// ─────────────────────────────────────────────────────────────────────────────

function toYoutubeEmbed(url: string): string {
  try {
    const u = new URL(url)
    let id = u.searchParams.get("v")
    if (!id && u.hostname === "youtu.be") id = u.pathname.slice(1)
    if (!id && u.pathname.includes("/embed/")) id = u.pathname.split("/embed/")[1]
    return id ? `https://www.youtube.com/embed/${id}` : url
  } catch {
    return url
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Block renderer
// ─────────────────────────────────────────────────────────────────────────────

function BlockView({ block }: { block: ApiMagazineBlock }) {
  if (block.kind === "text") {
    return (
      <div className="space-y-1.5">
        {block.title && (
          <h3 className="font-bold text-base text-heading leading-snug">{block.title}</h3>
        )}
        <p className="text-sm text-foreground/80 leading-relaxed whitespace-pre-wrap">
          {block.content}
        </p>
      </div>
    )
  }

  if (block.kind === "image" && block.publicUrl) {
    return (
      <figure className="space-y-1">
        <div className="relative overflow-hidden rounded-xl">
          <Image
            src={block.publicUrl}
            alt={block.alt ?? "صورة"}
            width={600}
            height={400}
            className="w-full h-auto object-cover rounded-xl"
            priority={false}
          />
        </div>
        {block.alt && (
          <figcaption className="text-center text-xs text-muted-foreground">
            {block.alt}
          </figcaption>
        )}
      </figure>
    )
  }

  if (block.kind === "video") {
    if (block.youtubeUrl) {
      return (
        <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-black shadow">
          <iframe
            src={toYoutubeEmbed(block.youtubeUrl)}
            className="absolute inset-0 h-full w-full"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            title={block.alt ?? "فيديو"}
          />
        </div>
      )
    }
    if (block.publicUrl) {
      return (
        <video
          src={block.publicUrl}
          controls
          className="w-full rounded-xl bg-black shadow max-h-72"
          aria-label={block.alt ?? "فيديو"}
        />
      )
    }
  }

  return null
}

// ─────────────────────────────────────────────────────────────────────────────
// Page content
// ─────────────────────────────────────────────────────────────────────────────

function PageContent({ page }: { page: ApiMagazinePage }) {
  return (
    <div className="h-full overflow-y-auto px-5 py-6 space-y-5">
      <div className="mb-3 flex items-center gap-2 text-xs text-muted-foreground">
        <BookOpen className="size-3.5 text-primary" />
        <span>صفحة {page.order}</span>
      </div>
      {page.blocks.length === 0 ? (
        <div className="flex h-40 items-center justify-center text-sm text-muted-foreground">
          صفحة فارغة
        </div>
      ) : (
        page.blocks
          .slice()
          .sort((a, b) => a.order - b.order)
          .map(block => <BlockView key={block._id} block={block} />)
      )}
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Props
// ─────────────────────────────────────────────────────────────────────────────

interface Props {
  pages:       ApiMagazinePage[]
  isPublished: boolean
  groupId:     string
}

// ─────────────────────────────────────────────────────────────────────────────
// Flip Reader
// ─────────────────────────────────────────────────────────────────────────────

export function MagazineFlipReader({ pages, isPublished, groupId }: Props) {
  const [current, setCurrent]  = useState(0)
  const [flipping, setFlipping] = useState<"next" | "prev" | null>(null)
  const [prefersReduced, setPrefersReduced] = useState(false)

  // Detect prefers-reduced-motion on mount
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)")
    setPrefersReduced(mq.matches)
    const handler = (e: MediaQueryListEvent) => setPrefersReduced(e.matches)
    mq.addEventListener("change", handler)
    return () => mq.removeEventListener("change", handler)
  }, [])

  const goTo = useCallback((index: number) => {
    if (index < 0 || index >= pages.length || flipping) return
    const dir = index > current ? "next" : "prev"
    if (prefersReduced) {
      setCurrent(index)
      return
    }
    setFlipping(dir)
    setTimeout(() => {
      setCurrent(index)
      setFlipping(null)
    }, 350)
  }, [current, flipping, pages.length, prefersReduced])

  const goNext = () => goTo(current + 1)
  const goPrev = () => goTo(current - 1)

  // Keyboard navigation
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft")  goNext()
      if (e.key === "ArrowRight") goPrev()
    }
    window.addEventListener("keydown", handler)
    return () => window.removeEventListener("keydown", handler)
  }, [goNext, goPrev])

  if (pages.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 py-20 text-muted-foreground">
        <BookOpen className="size-10 opacity-30" />
        <p className="text-sm">لا توجد صفحات بعد</p>
      </div>
    )
  }

  const page = pages[current]

  return (
    <div className="select-none" role="region" aria-label="قارئ المجلة">

      {/* Draft badge */}
      {!isPublished && (
        <div className="mb-3 flex items-center gap-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 px-3 py-2 text-xs text-amber-700 dark:text-amber-400">
          <EyeOff className="size-3.5" />
          مسودة — غير منشورة للطلاب
        </div>
      )}

      {/* Book container */}
      <div
        className="relative mx-auto w-full max-w-lg"
        style={{ perspective: prefersReduced ? "none" : "1200px" }}
      >
        {/* Page shadow */}
        <div
          className={cn(
            "relative overflow-hidden rounded-2xl border border-border/60 bg-card shadow-lg",
            "min-h-[480px]",
            !prefersReduced && "transition-all duration-300",
            flipping === "next" && !prefersReduced &&
              "[transform:rotateY(8deg)] opacity-70 scale-[0.98]",
            flipping === "prev" && !prefersReduced &&
              "[transform:rotateY(-8deg)] opacity-70 scale-[0.98]"
          )}
          style={{
            transformOrigin: flipping === "next" ? "left center" : "right center",
          }}
        >
          {/* Decorative spine */}
          <div className="absolute start-0 top-0 bottom-0 w-1 bg-gradient-to-b from-primary/40 via-primary/20 to-primary/40 rounded-s-2xl" />

          <PageContent page={page} />
        </div>

        {/* Page curl shadow (cosmetic, hidden when reduced motion) */}
        {!prefersReduced && (
          <div className="pointer-events-none absolute -bottom-1 inset-x-2 h-3 rounded-b-2xl bg-black/5 blur-sm" />
        )}
      </div>

      {/* Controls */}
      <div className="mt-5 flex items-center justify-between gap-4">
        {/* Prev (RTL: right arrow = previous page number) */}
        <button
          type="button"
          onClick={goPrev}
          disabled={current === 0 || !!flipping}
          aria-label="الصفحة السابقة"
          className={cn(
            "flex items-center gap-1.5 rounded-xl border px-4 py-2.5 text-sm font-medium transition-all",
            current === 0
              ? "cursor-not-allowed border-border/30 text-muted-foreground/40"
              : "border-border/70 bg-card text-foreground shadow-sm hover:bg-muted active:scale-95"
          )}
        >
          <ChevronRight className="size-4" />
          السابق
        </button>

        {/* Page indicator + thumbnails */}
        <div className="flex flex-col items-center gap-2">
          <span className="text-sm font-bold tabular-nums text-muted-foreground">
            {current + 1} / {pages.length}
          </span>
          <div className="flex gap-1.5">
            {pages.map((_, i) => (
              <button
                key={i}
                type="button"
                onClick={() => goTo(i)}
                aria-label={`الانتقال إلى صفحة ${i + 1}`}
                aria-current={i === current ? "page" : undefined}
                className={cn(
                  "rounded-full transition-all",
                  i === current
                    ? "h-2 w-5 bg-primary"
                    : "size-2 bg-border hover:bg-primary/50"
                )}
              />
            ))}
          </div>
        </div>

        {/* Next */}
        <button
          type="button"
          onClick={goNext}
          disabled={current === pages.length - 1 || !!flipping}
          aria-label="الصفحة التالية"
          className={cn(
            "flex items-center gap-1.5 rounded-xl border px-4 py-2.5 text-sm font-medium transition-all",
            current === pages.length - 1
              ? "cursor-not-allowed border-border/30 text-muted-foreground/40"
              : "border-border/70 bg-card text-foreground shadow-sm hover:bg-muted active:scale-95"
          )}
        >
          التالي
          <ChevronLeft className="size-4" />
        </button>
      </div>

      {/* Mobile swipe hint */}
      <p className="mt-3 text-center text-xs text-muted-foreground/60 sm:hidden">
        استخدم الأزرار للتنقل بين الصفحات
      </p>
    </div>
  )
}
