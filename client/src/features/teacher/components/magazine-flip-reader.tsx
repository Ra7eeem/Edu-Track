"use client"

import {
  useCallback, useEffect, useMemo, useState, useTransition,
} from "react"
import Image from "next/image"
import {
  BookOpen, ChevronLeft, ChevronRight, EyeOff, Heart, Loader2,
  MessageCircle, Quote, Send, Sparkles, Trash2,
} from "lucide-react"
import { cn } from "@/shared/lib/tailwind-cn"
import { clientFetch } from "@/shared/lib/api-client"
import {
  addMagazineCommentAction,
  deleteMagazineCommentAction,
  toggleMagazineLikeAction,
} from "@/features/teacher/actions/magazine.action"
import type {
  ApiBlockAlign, ApiMagazineBlock, ApiMagazineComment,
  ApiMagazinePage, ApiMagazineTheme,
} from "@/shared/types/api"

// ─────────────────────────────────────────────────────────────────────────────
// Theme + layout tokens
// ─────────────────────────────────────────────────────────────────────────────

interface PageTheme {
  shell:   string
  rule:    string
  muted:   string
  ornament: string
  lines:   string | null
}

const PAGE_THEMES: Record<ApiMagazineTheme, PageTheme> = {
  paper: {
    shell:    "border-[#D6C698] bg-[#FBF6E8] text-[#1B221E]",
    rule:     "border-[#D6C698]",
    muted:    "text-[#6B6450]",
    ornament: "text-[#8A6414]",
    lines:    "rgba(27,34,30,0.05)",
  },
  emerald: {
    shell:    "border-emerald-900 bg-[#0E3A2B] text-[#F4ECD8]",
    rule:     "border-emerald-800/60",
    muted:    "text-emerald-200/70",
    ornament: "text-[#E3B84F]",
    lines:    null,
  },
  midnight: {
    shell:    "border-slate-700 bg-[#0F172A] text-[#E8EDF7]",
    rule:     "border-slate-600/60",
    muted:    "text-slate-300/70",
    ornament: "text-[#93C5FD]",
    lines:    null,
  },
  gold: {
    shell:    "border-[#C9A24B] bg-[#F3E3B5] text-[#3A2A0A]",
    rule:     "border-[#C9A24B]/60",
    muted:    "text-[#7A5A16]",
    ornament: "text-[#8A6414]",
    lines:    "rgba(58,42,10,0.06)",
  },
}

const ALIGN_TEXT: Record<ApiBlockAlign, string> = {
  start:  "text-start",
  center: "text-center",
  end:    "text-end",
}

const ALIGN_FLEX: Record<ApiBlockAlign, string> = {
  start:  "items-start",
  center: "items-center",
  end:    "items-end",
}

const ALIGN_JUSTIFY: Record<ApiBlockAlign, string> = {
  start:  "justify-start",
  center: "justify-center",
  end:    "justify-end",
}

function themeOf(page: ApiMagazinePage): PageTheme {
  return PAGE_THEMES[page.theme ?? "paper"] ?? PAGE_THEMES.paper
}

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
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

function clampWidth(value: number | undefined): number {
  if (!value || Number.isNaN(value)) return 100
  return Math.min(100, Math.max(25, value))
}

function formatDate(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ""
  return date.toLocaleDateString("ar-EG", { day: "numeric", month: "short" })
}

// ─────────────────────────────────────────────────────────────────────────────
// Decorative paper rules
// ─────────────────────────────────────────────────────────────────────────────

function RuledLines({ color }: { color: string }) {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 opacity-80"
      style={{
        backgroundImage: `repeating-linear-gradient(to bottom, transparent 0, transparent 27px, ${color} 27px, ${color} 28px)`,
        backgroundPositionY: "48px",
      }}
    />
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Block renderer — honours per-block layout controls
// ─────────────────────────────────────────────────────────────────────────────

function BlockView({ block, muted }: { block: ApiMagazineBlock; muted: string }) {
  const align      = block.align ?? "start"
  const textAlign  = ALIGN_TEXT[align]
  const alignItems = ALIGN_FLEX[align]
  const justify    = ALIGN_JUSTIFY[align]
  const width      = clampWidth(block.width)
  const fontSize   = Math.min(48, Math.max(12, block.fontSize ?? 16))
  const style      = { fontSize: `${fontSize}px` }
  const textStyle  = block.textStyle ?? "body"

  if (block.kind === "text") {
    return (
      <div className={cn("space-y-2", textAlign)}>
        {block.title && (
          <h4 className="font-display text-xl font-bold leading-snug">
            {block.title}
          </h4>
        )}

        {textStyle === "heading" ? (
          <p className="font-display font-bold leading-snug" style={style}>
            {block.content}
          </p>
        ) : textStyle === "quote" ? (
          <blockquote className="relative border-s-4 border-current/25 ps-5">
            <Quote
              aria-hidden
              className="absolute -top-1 start-1 size-4 opacity-30"
            />
            <p className="italic leading-relaxed" style={style}>
              {block.content}
            </p>
          </blockquote>
        ) : textStyle === "caption" ? (
          <p className={cn("leading-relaxed", muted)} style={style}>
            {block.content}
          </p>
        ) : (
          <p className="whitespace-pre-wrap leading-relaxed" style={style}>
            {block.content}
          </p>
        )}
      </div>
    )
  }

  if (block.kind === "image" && block.publicUrl) {
    return (
      <figure className={cn("flex w-full flex-col gap-2", alignItems)}>
        <div
          className="relative w-full overflow-hidden rounded-xl border border-current/10 shadow-sm"
          style={{ maxWidth: `${width}%` }}
        >
          <Image
            src={block.publicUrl}
            alt={block.alt ?? "صورة من المجلة"}
            width={960}
            height={640}
            sizes="(max-width: 768px) 100vw, 50vw"
            className="h-auto w-full object-cover"
          />
        </div>
        {block.alt && (
          <figcaption className={cn("max-w-prose text-center text-xs", muted)}>
            {block.alt}
          </figcaption>
        )}
      </figure>
    )
  }

  if (block.kind === "video") {
    return (
      <div className={cn("flex w-full", justify)}>
        <div
          className="w-full overflow-hidden rounded-xl bg-black shadow-sm"
          style={{ maxWidth: `${width}%` }}
        >
          {block.youtubeUrl ? (
            <div className="relative aspect-video w-full">
              <iframe
                src={toYoutubeEmbed(block.youtubeUrl)}
                className="absolute inset-0 h-full w-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                title={block.alt ?? "فيديو من المجلة"}
              />
            </div>
          ) : block.publicUrl ? (
            <video
              src={block.publicUrl}
              controls
              className="w-full bg-black"
              aria-label={block.alt ?? "فيديو من المجلة"}
            />
          ) : null}
        </div>
      </div>
    )
  }

  return null
}

// ─────────────────────────────────────────────────────────────────────────────
// Page surface
// ─────────────────────────────────────────────────────────────────────────────

function PageSurface({
  page, cover = false,
}: {
  page:  ApiMagazinePage
  cover?: boolean
}) {
  const theme = themeOf(page)
  const blocks = useMemo(
    () => page.blocks.slice().sort((a, b) => a.order - b.order),
    [page.blocks]
  )

  return (
    <article
      className={cn(
        "relative flex h-full min-h-[520px] flex-col overflow-hidden",
        theme.shell
      )}
      aria-label={page.title ?? `صفحة ${page.order}`}
    >
      {theme.lines && <RuledLines color={theme.lines} />}

      {/* Inner margin line, like a notebook */}
      <div
        aria-hidden
        className={cn("pointer-events-none absolute inset-y-0 start-8 w-px", theme.rule)}
      />

      <header
        className={cn(
          "relative px-6 pb-4 pt-6 sm:px-9",
          cover ? "pt-10 sm:pt-14" : "",
          "border-b",
          theme.rule
        )}
      >
        <div className="flex items-center justify-between gap-3">
          <span className={cn("text-[10px] font-semibold uppercase tracking-[0.32em]", theme.muted)}>
            {cover ? "الغلاف" : `صفحة ${page.order}`}
          </span>
          {cover && (
            <span className={cn("flex items-center gap-1 text-[10px] font-semibold", theme.ornament)}>
              <Sparkles className="size-3.5" />
              مجلة المجموعة
            </span>
          )}
        </div>

        {page.title && (
          <h3
            className={cn(
              "mt-2 font-display font-bold leading-tight",
              cover ? "text-3xl sm:text-5xl" : "text-2xl sm:text-3xl"
            )}
          >
            {page.title}
          </h3>
        )}
        {page.subtitle && (
          <p className={cn("mt-2 max-w-prose text-sm leading-relaxed sm:text-base", theme.muted)}>
            {page.subtitle}
          </p>
        )}
        {cover && (
          <div className={cn("mt-5 h-1 w-16 rounded-full", "bg-current opacity-20")} />
        )}
      </header>

      <div className="relative flex-1 overflow-y-auto px-6 py-5 sm:px-9 sm:py-6">
        {blocks.length === 0 ? (
          <div className={cn("flex h-48 flex-col items-center justify-center gap-2 text-center", theme.muted)}>
            <BookOpen className="size-7 opacity-40" />
            <p className="text-sm">هذه الصفحة فارغة</p>
          </div>
        ) : (
          <div className="space-y-6">
            {blocks.map((block) => (
              <BlockView key={block._id} block={block} muted={theme.muted} />
            ))}
          </div>
        )}
      </div>

      <footer
        className={cn(
          "relative flex items-center justify-between border-t px-6 py-3 text-[11px] sm:px-9",
          theme.rule,
          theme.muted
        )}
      >
        <span>مجلة المجموعة</span>
        <span className="tabular-nums">{page.order}</span>
      </footer>
    </article>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Likes + comments for the active page
// ─────────────────────────────────────────────────────────────────────────────

function SocialBar({
  groupId,
  page,
  currentUserId,
  canModerate,
}: {
  groupId:       string
  page:          ApiMagazinePage
  currentUserId: string
  canModerate:   boolean
}) {
  const [liked, setLiked]           = useState(page.isLiked ?? false)
  const [likeCount, setLikeCount]   = useState(page.likeCount ?? 0)
  const [open, setOpen]             = useState(false)
  const [comments, setComments]     = useState<ApiMagazineComment[] | null>(null)
  const [loading, setLoading]       = useState(false)
  const [loadErr, setLoadErr]       = useState("")
  const [actionErr, setActionErr]   = useState("")
  const [text, setText]             = useState("")
  const [likePending, startLike]    = useTransition()
  const [commentPending, startAdd]  = useTransition()

  // Keep local social state in sync when the server sends fresh counters.
  useEffect(() => {
    setLiked(page.isLiked ?? false)
    setLikeCount(page.likeCount ?? 0)
  }, [page._id, page.isLiked, page.likeCount])

  const loadComments = useCallback(async () => {
    setLoading(true)
    setLoadErr("")
    try {
      const list = await clientFetch<ApiMagazineComment[]>(
        `/api/groups/${groupId}/magazine/pages/${page._id}/comments`
      )
      setComments(Array.isArray(list) ? list : [])
    } catch (e: unknown) {
      setLoadErr(e instanceof Error ? e.message : "تعذّر تحميل التعليقات")
    } finally {
      setLoading(false)
    }
  }, [groupId, page._id])

  const togglePanel = () => {
    const next = !open
    setOpen(next)
    if (next && comments === null && !loading) void loadComments()
  }

  const toggleLike = () => {
    setActionErr("")
    startLike(async () => {
      const result = await toggleMagazineLikeAction(groupId, page._id)
      if (result.error) {
        setActionErr(result.error)
        return
      }
      setLiked(result.liked ?? false)
      setLikeCount(result.likeCount ?? 0)
    })
  }

  const submitComment = () => {
    const value = text.trim()
    if (!value) return
    setActionErr("")
    startAdd(async () => {
      const result = await addMagazineCommentAction(groupId, page._id, value)
      if (result.error) {
        setActionErr(result.error)
        return
      }
      const created = result.comment
      if (created) setComments((prev) => [...(prev ?? []), created])
      setText("")
    })
  }

  const removeComment = (commentId: string) => {
    setActionErr("")
    startAdd(async () => {
      const result = await deleteMagazineCommentAction(groupId, page._id, commentId)
      if (result.error) {
        setActionErr(result.error)
        return
      }
      setComments((prev) => (prev ?? []).filter((c) => c._id !== commentId))
    })
  }

  const count = comments?.length ?? page.commentCount ?? 0

  return (
    <div className="mx-auto mt-4 w-full max-w-4xl overflow-hidden rounded-2xl border border-border/60 bg-card shadow-sm">
      <div className="flex flex-wrap items-center gap-2 px-3 py-2.5 sm:px-4">
        <button
          type="button"
          onClick={toggleLike}
          disabled={likePending}
          aria-pressed={liked}
          className={cn(
            "flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors",
            liked
              ? "border-rose-300 bg-rose-50 text-rose-600 dark:border-rose-800 dark:bg-rose-950/30 dark:text-rose-400"
              : "border-border/60 bg-background text-muted-foreground hover:border-rose-300 hover:text-rose-600",
            likePending && "opacity-60"
          )}
        >
          {likePending
            ? <Loader2 className="size-3.5 animate-spin" />
            : <Heart className={cn("size-3.5", liked && "fill-current")} />
          }
          {likeCount} إعجاب
        </button>

        <button
          type="button"
          onClick={togglePanel}
          aria-expanded={open}
          className={cn(
            "flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors",
            open
              ? "border-primary/40 bg-primary/10 text-primary"
              : "border-border/60 bg-background text-muted-foreground hover:border-primary/40 hover:text-primary"
          )}
        >
          <MessageCircle className="size-3.5" />
          {count} تعليق
        </button>

        <span className="ms-auto hidden text-[11px] text-muted-foreground sm:block">
          صفحة {page.order}
        </span>
      </div>

      {actionErr && (
        <p role="alert" className="px-4 pb-2 text-xs text-destructive">
          {actionErr}
        </p>
      )}

      {open && (
        <div className="border-t border-border/50 px-3 py-3 sm:px-4">
          {/* Composer */}
          <div className="flex items-end gap-2">
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="اكتب تعليقاً على هذه الصفحة..."
              rows={2}
              maxLength={1000}
              className="min-h-[44px] flex-1 resize-none rounded-xl border border-input bg-background px-3 py-2 text-sm outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20"
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault()
                  submitComment()
                }
              }}
            />
            <button
              type="button"
              onClick={submitComment}
              disabled={commentPending || !text.trim()}
              aria-label="إرسال التعليق"
              className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-40"
            >
              {commentPending
                ? <Loader2 className="size-4 animate-spin" />
                : <Send className="size-4" />
              }
            </button>
          </div>

          {/* List */}
          <div className="mt-3">
            {loading && (
              <div className="space-y-2">
                {[0, 1].map((i) => (
                  <div key={i} className="h-11 animate-pulse rounded-xl bg-muted" />
                ))}
              </div>
            )}

            {!loading && loadErr && (
              <div className="flex items-center justify-between gap-2 rounded-xl bg-destructive/10 px-3 py-2 text-xs text-destructive">
                <span>{loadErr}</span>
                <button
                  type="button"
                  onClick={() => void loadComments()}
                  className="rounded-lg border border-destructive/40 px-2 py-1 font-medium"
                >
                  إعادة المحاولة
                </button>
              </div>
            )}

            {!loading && !loadErr && comments && comments.length === 0 && (
              <p className="py-3 text-center text-xs text-muted-foreground">
                لا توجد تعليقات بعد — كن أول من يعلق على هذه الصفحة.
              </p>
            )}

            {!loading && !loadErr && comments && comments.length > 0 && (
              <ul className="max-h-72 space-y-3 overflow-y-auto pe-1">
                {comments.map((comment) => {
                  const authorId = comment.author?._id ?? comment.author?.id ?? ""
                  const isOwn = !!currentUserId && authorId === currentUserId
                  const canDelete = isOwn || canModerate
                  return (
                    <li key={comment._id} className="flex gap-2.5">
                      <span className="grid size-7 shrink-0 place-items-center rounded-xl bg-primary/10 text-xs font-bold text-primary">
                        {(comment.author?.name ?? "م")[0]}
                      </span>
                      <div className="min-w-0 flex-1 rounded-xl bg-muted/50 px-3 py-2">
                        <div className="flex items-baseline justify-between gap-2">
                          <p className="truncate text-xs font-semibold">
                            {comment.author?.name ?? "مستخدم"}
                          </p>
                          <span className="shrink-0 text-[10px] text-muted-foreground">
                            {formatDate(comment.createdAt)}
                          </span>
                        </div>
                        <p className="mt-0.5 whitespace-pre-wrap text-sm leading-relaxed">
                          {comment.content}
                        </p>
                      </div>
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => removeComment(comment._id)}
                          disabled={commentPending}
                          aria-label="حذف التعليق"
                          className="mt-1 grid size-7 shrink-0 place-items-center self-start rounded-lg text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive disabled:opacity-40"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      )}
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Props + main reader
// ─────────────────────────────────────────────────────────────────────────────

interface Props {
  pages:          ApiMagazinePage[]
  isPublished:    boolean
  groupId:        string
  currentUserId?: string
  canModerate?:   boolean
}

export function MagazineFlipReader({
  pages,
  isPublished,
  groupId,
  currentUserId = "",
  canModerate = false,
}: Props) {
  const [isWide, setIsWide]         = useState(false)
  const [start, setStart]           = useState(0)
  const [direction, setDirection]   = useState<"next" | "prev" | null>(null)

  // Two-page spread on tablet/desktop, single page on phones.
  useEffect(() => {
    const media = window.matchMedia("(min-width: 768px)")
    setIsWide(media.matches)
    const handler = (event: MediaQueryListEvent) => setIsWide(event.matches)
    media.addEventListener("change", handler)
    return () => media.removeEventListener("change", handler)
  }, [])

  const step     = isWide ? 2 : 1
  const maxStart = Math.max(0, pages.length - step)
  const safeStart = Math.min(start, maxStart)

  const coverOnly = isWide && safeStart === 0 && pages[0]?.isCover === true
  const visiblePages = coverOnly
    ? pages.slice(0, 1)
    : pages.slice(safeStart, safeStart + step)

  // Clamp when pages are added/removed.
  useEffect(() => {
    if (start > maxStart) setStart(maxStart)
  }, [start, maxStart])

  const goTo = useCallback(
    (target: number) => {
      const next = Math.max(0, Math.min(target, maxStart))
      setDirection(next > start ? "next" : "prev")
      setStart(next)
    },
    [maxStart, start]
  )

  const goNext = useCallback(() => {
    const increment = coverOnly ? 1 : step
    goTo(Math.min(safeStart + increment, maxStart))
  }, [coverOnly, goTo, maxStart, safeStart, step])

  const goPrev = useCallback(() => {
    goTo(Math.max(0, safeStart - step))
  }, [goTo, safeStart, step])

  // Keyboard navigation. In RTL, ArrowLeft advances.
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return
      if (event.key === "ArrowLeft")  goNext()
      if (event.key === "ArrowRight") goPrev()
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

  const activePage = visiblePages[0]
  const turnClass = direction === "next"
    ? "magazine-turn-next"
    : direction === "prev"
      ? "magazine-turn-prev"
      : ""

  return (
    <div className="select-none" role="region" aria-label="قارئ المجلة">

      {/* Draft notice */}
      {!isPublished && (
        <div className="mx-auto mb-4 flex w-full max-w-4xl items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-700 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-400">
          <EyeOff className="size-3.5" />
          مسودة — غير منشورة للطلاب
        </div>
      )}

      {/* Book frame */}
      <div className="relative mx-auto w-full max-w-4xl">
        <div className="relative rounded-[26px] border border-border/70 bg-gradient-to-b from-[#E9DCC0] to-[#D8C6A2] p-2 shadow-[0_30px_70px_-28px_rgba(20,40,30,0.55)] dark:from-[#1C2C29] dark:to-[#0F1F1C] sm:p-3">
          <div
            key={`${safeStart}-${isWide}-${coverOnly}`}
            className={cn(
              "relative grid overflow-hidden rounded-[20px] bg-card",
              "min-h-[520px]",
              isWide && !coverOnly ? "grid-cols-2" : "grid-cols-1",
              turnClass
            )}
          >
            {visiblePages.map((page, index) => (
              <div
                key={page._id}
                className={cn(
                  "relative min-h-[520px]",
                  index === 0 ? "" : "hidden md:block",
                  coverOnly && "mx-auto w-full max-w-2xl"
                )}
              >
                <PageSurface page={page} cover={coverOnly} />
              </div>
            ))}

            {/* Spine */}
            {isWide && !coverOnly && (
              <>
                <div
                  aria-hidden
                  className="pointer-events-none absolute inset-y-0 left-1/2 w-10 -translate-x-1/2 bg-gradient-to-r from-transparent via-black/10 to-transparent"
                />
                <div
                  aria-hidden
                  className="pointer-events-none absolute inset-y-3 left-1/2 w-px -translate-x-1/2 bg-black/20"
                />
              </>
            )}
            {!isWide && (
              <div
                aria-hidden
                className="pointer-events-none absolute inset-y-0 start-0 w-5 bg-gradient-to-r from-black/10 to-transparent"
              />
            )}
          </div>
        </div>
      </div>

      {/* Navigation */}
      <div className="mx-auto mt-5 flex w-full max-w-4xl items-center justify-between gap-3">
        <button
          type="button"
          onClick={goPrev}
          disabled={safeStart === 0}
          aria-label="الصفحة السابقة"
          className={cn(
            "flex items-center gap-1.5 rounded-xl border px-3 py-2 text-sm font-medium transition-all sm:px-4",
            safeStart === 0
              ? "cursor-not-allowed border-border/30 text-muted-foreground/40"
              : "border-border/70 bg-card text-foreground shadow-sm hover:bg-muted active:scale-95"
          )}
        >
          <ChevronRight className="size-4" />
          <span className="hidden sm:inline">السابق</span>
        </button>

        <div className="flex min-w-0 flex-col items-center gap-2">
          <span
            className="text-sm font-bold tabular-nums text-muted-foreground"
            aria-live="polite"
          >
            {safeStart + 1}
            {visiblePages.length > 1 ? `–${safeStart + visiblePages.length}` : ""}
            {" "}من {pages.length}
          </span>
          <div className="flex max-w-[60vw] flex-wrap justify-center gap-1.5 sm:max-w-none">
            {pages.map((page, index) => {
              const active =
                index >= safeStart && index < safeStart + visiblePages.length
              return (
                <button
                  key={page._id}
                  type="button"
                  onClick={() => goTo(index)}
                  aria-label={`الانتقال إلى صفحة ${page.order}`}
                  aria-current={active ? "page" : undefined}
                  title={page.title ?? `صفحة ${page.order}`}
                  className={cn(
                    "rounded-full transition-all",
                    active
                      ? "h-2 w-5 bg-primary"
                      : "size-2 bg-border hover:bg-primary/50"
                  )}
                />
              )
            })}
          </div>
        </div>

        <button
          type="button"
          onClick={goNext}
          disabled={safeStart + visiblePages.length >= pages.length}
          aria-label="الصفحة التالية"
          className={cn(
            "flex items-center gap-1.5 rounded-xl border px-3 py-2 text-sm font-medium transition-all sm:px-4",
            safeStart + visiblePages.length >= pages.length
              ? "cursor-not-allowed border-border/30 text-muted-foreground/40"
              : "border-border/70 bg-card text-foreground shadow-sm hover:bg-muted active:scale-95"
          )}
        >
          <span className="hidden sm:inline">التالي</span>
          <ChevronLeft className="size-4" />
        </button>
      </div>

      {/* Likes + comments for the active page */}
      {activePage && (
        <SocialBar
          key={activePage._id}
          groupId={groupId}
          page={activePage}
          currentUserId={currentUserId}
          canModerate={canModerate}
        />
      )}

      <p className="mt-3 text-center text-xs text-muted-foreground/60">
        استخدم الأسهم للتنقل بين صفحات المجلة
      </p>
    </div>
  )
}
