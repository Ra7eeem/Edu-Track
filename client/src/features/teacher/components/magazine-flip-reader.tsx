"use client"

import {
  useCallback, useEffect, useMemo, useRef, useState, useTransition,
  type CSSProperties,
} from "react"
import Image from "next/image"
import {
  BookOpen, ChevronLeft, ChevronRight, EyeOff, Heart, Loader2,
  MessageCircle, Quote, Send, Trash2, X,
} from "lucide-react"
import { cn } from "@/shared/lib/tailwind-cn"
import { clientFetch } from "@/shared/lib/api-client"
import { MagazineCanvasView, canvasFontSize } from "@/features/teacher/components/magazine-canvas"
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

interface PagePalette {
  background: string
  text:       string
  muted:      string
  rule:       string
  ornament:   string
  lines:      string | null
}

export interface MagazineAppearance {
  backgroundColor?: string | null
  textColor?:       string | null
}

const PAGE_THEMES: Record<ApiMagazineTheme, PagePalette> = {
  paper: {
    background: "#FBF6E8",
    text:       "#1B221E",
    muted:      "#6B6450",
    rule:       "#D6C698",
    ornament:   "#8A6414",
    lines:      "rgba(27,34,30,0.05)",
  },
  emerald: {
    background: "#0E3A2B",
    text:       "#F4ECD8",
    muted:      "rgba(167,243,208,0.7)",
    rule:       "rgba(6,78,59,0.6)",
    ornament:   "#E3B84F",
    lines:      null,
  },
  midnight: {
    background: "#0F172A",
    text:       "#E8EDF7",
    muted:      "rgba(203,213,225,0.7)",
    rule:       "rgba(71,85,105,0.6)",
    ornament:   "#93C5FD",
    lines:      null,
  },
  gold: {
    background: "#F3E3B5",
    text:       "#3A2A0A",
    muted:      "#7A5A16",
    rule:       "#C9A24B",
    ornament:   "#8A6414",
    lines:      "rgba(58,42,10,0.06)",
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

function themeOf(page: ApiMagazinePage, appearance?: MagazineAppearance | null): PagePalette {
  const base = PAGE_THEMES[page.theme ?? "paper"] ?? PAGE_THEMES.paper
  const background = appearance?.backgroundColor
  const text       = appearance?.textColor
  if (!background && !text) return base

  const effectiveText = text ?? base.text
  return {
    background: background ?? base.background,
    text:       effectiveText,
    muted:      withAlpha(effectiveText, 60),
    rule:       withAlpha(effectiveText, 20),
    ornament:   base.ornament,
    lines:      withAlpha(effectiveText, 5),
  }
}

function withAlpha(hex: string, percent: number): string {
  return `color-mix(in srgb, ${hex} ${percent}%, transparent)`
}

function paletteStyle(palette: PagePalette): CSSProperties {
  return {
    "--mag-bg":       palette.background,
    "--mag-fg":       palette.text,
    "--mag-muted":    palette.muted,
    "--mag-rule":     palette.rule,
    "--mag-ornament": palette.ornament,
  } as CSSProperties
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
// Block renderer — layout-aware
// ─────────────────────────────────────────────────────────────────────────────

function BlockView({
  block,
  mutedColor,
  canvas = false,
}: {
  block:      ApiMagazineBlock
  mutedColor: string
  canvas?:    boolean
}) {
  const align      = block.align ?? "start"
  const textAlign  = ALIGN_TEXT[align]
  const alignItems = ALIGN_FLEX[align]
  const justify    = ALIGN_JUSTIFY[align]
  const width      = canvas ? 100 : clampWidth(block.width)
  const fontSize   = Math.min(48, Math.max(12, block.fontSize ?? 16))
  const style      = { fontSize: canvas ? canvasFontSize(fontSize) : `${fontSize}px` }
  const textStyle  = block.textStyle ?? "body"

  if (block.kind === "text") {
    const textContent = block.content?.endsWith("\n") ? `${block.content}\u200B` : block.content
    return (
      <div className={cn("flex w-full", justify, canvas && "h-full overflow-hidden")}>
        <div className={cn("space-y-2", textAlign)} style={{ width: `${width}%` }}>
          {block.title && (
            <h4
              className="font-display text-xl font-bold leading-snug sm:text-2xl"
              style={canvas ? { fontSize: canvasFontSize(22) } : undefined}
            >
              {block.title}
            </h4>
          )}
          {textStyle === "heading" ? (
            <p className="whitespace-pre-wrap font-display font-bold leading-snug" style={style}>
              {textContent}
            </p>
          ) : textStyle === "quote" ? (
            <blockquote className="relative border-s-4 border-current/25 ps-5">
              <Quote aria-hidden className="absolute -top-1 start-1 size-4 opacity-30" />
              <p className="whitespace-pre-wrap italic leading-relaxed" style={style}>
                {textContent}
              </p>
            </blockquote>
          ) : textStyle === "caption" ? (
            <p className="whitespace-pre-wrap leading-relaxed" style={{ ...style, color: mutedColor }}>
              {textContent}
            </p>
          ) : (
            <p className="whitespace-pre-wrap leading-relaxed" style={style}>
              {textContent}
            </p>
          )}
        </div>
      </div>
    )
  }

  if (block.kind === "image" && block.publicUrl) {
    if (canvas) {
      return (
        <figure className="relative h-full w-full overflow-hidden rounded-xl border border-current/10 bg-black/5 shadow-sm">
          <Image
            src={block.publicUrl}
            alt={block.alt ?? "صورة من المجلة"}
            fill
            sizes="(max-width: 768px) 60vw, 420px"
            className="object-cover"
          />
          {block.alt && (
            <figcaption className="absolute inset-x-0 bottom-0 truncate bg-black/55 px-2 py-1 text-center text-[10px] text-white">
              {block.alt}
            </figcaption>
          )}
        </figure>
      )
    }

    return (
      <figure className={cn("flex w-full flex-col gap-2", alignItems)}>
        <div
          className="relative w-full overflow-hidden rounded-xl border border-current/10 bg-black/5 shadow-sm"
          style={{ maxWidth: `${width}%` }}
        >
          <Image
            src={block.publicUrl}
            alt={block.alt ?? "صورة من المجلة"}
            width={1200}
            height={900}
            sizes="(max-width: 640px) 92vw, 720px"
            className="h-auto w-full object-cover"
          />
        </div>
        {block.alt && (
          <figcaption className="max-w-prose text-center text-xs sm:text-start" style={{ color: mutedColor }}>
            {block.alt}
          </figcaption>
        )}
      </figure>
    )
  }

  if (block.kind === "video") {
    if (canvas) {
      return (
        <div className="h-full w-full overflow-hidden rounded-xl bg-black shadow-sm ring-1 ring-black/10">
          {block.youtubeUrl ? (
            <div className="relative h-full w-full">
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
              playsInline
              className="h-full w-full bg-black object-contain"
              aria-label={block.alt ?? "فيديو من المجلة"}
            />
          ) : null}
        </div>
      )
    }

    return (
      <div className={cn("flex w-full", justify)}>
        <div
          className="w-full overflow-hidden rounded-xl bg-black shadow-sm ring-1 ring-black/10"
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
              playsInline
              className="aspect-video w-full bg-black object-contain"
              aria-label={block.alt ?? "فيديو من المجلة"}
            />
          ) : null}
        </div>
        {block.alt && block.kind === "video" && (
          <p className={cn("mt-1.5 w-full text-center text-xs", justify)} style={{ color: mutedColor }}>
            {block.alt}
          </p>
        )}
      </div>
    )
  }

  return null
}

// ─────────────────────────────────────────────────────────────────────────────
// Page surface (real magazine page)
// ─────────────────────────────────────────────────────────────────────────────

function PageSurface({
  page,
  appearance,
  cover = false,
}: {
  page:        ApiMagazinePage
  appearance?: MagazineAppearance | null
  cover?:      boolean
}) {
  const palette = themeOf(page, appearance)
  const isCanvas = (page.layout ?? "flow") === "canvas"
  const blocks = useMemo(
    () => page.blocks.slice().sort((a, b) => a.order - b.order),
    [page.blocks]
  )

  return (
    <article
      className={cn(
        "relative flex h-full w-full flex-col overflow-hidden rounded-[6px] bg-clip-padding",
        "border magazine-page",
        "magazine-page-shadow"
      )}
      style={paletteStyle(palette)}
      aria-label={page.title ?? `صفحة ${page.order}`}
    >
      {/* Paper texture overlay */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-[0.04] mix-blend-multiply dark:opacity-[0.06]"
        style={{
          backgroundImage:
            "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='1'/%3E%3C/svg%3E\")",
        }}
      />
      {/* Subtle book spine crease shadow */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-y-0 start-0 w-5 bg-gradient-to-e from-black/[0.06] to-transparent"
      />

      {(page.title || page.subtitle) && (
        <header
          className={cn(
            "magazine-rule relative border-b px-6 pb-4 pt-6 sm:px-11 sm:pt-8",
            cover ? "sm:pt-12" : ""
          )}
        >
          {page.title && (
            <h3
              className={cn(
                "font-display font-bold leading-[1.15] tracking-tight",
                cover ? "text-3xl sm:text-5xl md:text-6xl" : "text-2xl sm:text-4xl"
              )}
            >
              {page.title}
            </h3>
          )}
          {page.subtitle && (
            <p className="magazine-muted mt-3 max-w-prose text-sm leading-relaxed sm:text-base">
              {page.subtitle}
            </p>
          )}
          {cover && <div className="mt-6 h-1 w-20 rounded-full bg-current opacity-25" />}
        </header>
      )}

      <div className={cn(
        "relative flex-1 overflow-hidden",
        isCanvas ? "p-2 sm:p-3" : "overflow-y-auto px-5 py-5 sm:px-9 sm:py-6"
      )}>
        {blocks.length === 0 ? (
          <div className="magazine-muted flex h-56 flex-col items-center justify-center gap-2 text-center">
            <BookOpen className="size-9 opacity-35" />
            <p className="text-sm">هذه الصفحة فارغة</p>
          </div>
        ) : isCanvas ? (
          <MagazineCanvasView
            blocks={blocks}
            renderBlock={block => <BlockView block={block} mutedColor={palette.muted} canvas />}
          />
        ) : (
          <div className="space-y-8 sm:space-y-10">
            {blocks.map((block) => (
              <BlockView key={block._id} block={block} mutedColor={palette.muted} />
            ))}
          </div>
        )}
      </div>

      <footer
        className="magazine-rule magazine-muted relative flex items-center justify-end border-t px-6 py-3 text-[10px] tracking-wider sm:px-11"
      >
        <span className="tabular-nums">{page.order}</span>
      </footer>
    </article>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Likes + comments (per page)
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
    <>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={toggleLike}
          disabled={likePending}
          aria-pressed={liked}
          title={liked ? "إلغاء الإعجاب" : "إعجاب"}
          className={cn(
            "flex h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-colors",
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
          <span className="tabular-nums">{likeCount}</span>
        </button>

        <button
          type="button"
          onClick={togglePanel}
          aria-expanded={open}
          title="التعليقات"
          className={cn(
            "flex h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-colors",
            open
              ? "border-primary/40 bg-primary/10 text-primary"
              : "border-border/60 bg-background text-muted-foreground hover:border-primary/40 hover:text-primary"
          )}
        >
          <MessageCircle className="size-3.5" />
          <span className="tabular-nums">{count}</span>
        </button>
      </div>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-xs sm:items-center sm:p-4"
          onClick={() => setOpen(false)}
        >
          <div
            className="flex max-h-[82dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-border bg-card shadow-2xl sm:rounded-3xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border/60 px-4 py-3">
              <div className="flex items-center gap-2">
                <MessageCircle className="size-4 text-primary" />
                <h3 className="text-sm font-bold">التعليقات ({count})</h3>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="إغلاق التعليقات"
                className="grid size-8 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <X className="size-4" />
              </button>
            </div>

            {actionErr && (
              <p role="alert" className="px-4 pt-2 text-xs text-destructive">
                {actionErr}
              </p>
            )}

            <div className="flex-1 overflow-y-auto px-4 py-3">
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
                <p className="py-8 text-center text-xs text-muted-foreground">
                  لا توجد تعليقات بعد — كن أول من يعلق على هذه الصفحة.
                </p>
              )}
              {!loading && !loadErr && comments && comments.length > 0 && (
                <ul className="space-y-3">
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

            <div className="border-t border-border/60 bg-background/60 px-4 py-3">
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
            </div>
          </div>
        </div>
      )}
    </>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Reader
// ─────────────────────────────────────────────────────────────────────────────

interface Props {
  pages:          ApiMagazinePage[]
  isPublished:    boolean
  groupId:        string
  currentUserId?: string
  canModerate?:   boolean
  appearance?:    MagazineAppearance | null
}

export function MagazineFlipReader({
  pages,
  isPublished,
  groupId,
  currentUserId = "",
  canModerate = false,
  appearance = null,
}: Props) {
  const [index, setIndex] = useState(0)
  const [animating, setAnimating] = useState<"next" | "prev" | null>(null)
  const [displayIndex, setDisplayIndex] = useState(0)
  const flipTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const dragStartRef = useRef<{ x: number; y: number } | null>(null)

  const maxIndex = Math.max(0, pages.length - 1)
  const safeIndex = Math.min(index, maxIndex)
  const safeDisplayIndex = Math.min(displayIndex, maxIndex)

  // Adjust state when pages are removed during render (React-recommended
  // alternative to a clamping effect).
  const [prevMaxIndex, setPrevMaxIndex] = useState(maxIndex)
  if (maxIndex !== prevMaxIndex) {
    setPrevMaxIndex(maxIndex)
    if (index > maxIndex) setIndex(maxIndex)
    if (displayIndex > maxIndex) setDisplayIndex(maxIndex)
  }

  useEffect(() => () => {
    if (flipTimer.current) clearTimeout(flipTimer.current)
  }, [])

  const goTo = useCallback(
    (target: number) => {
      const next = Math.max(0, Math.min(target, maxIndex))
      if (next === safeIndex || animating) return
      const dir = next > safeIndex ? "next" : "prev"

      if (typeof window !== "undefined" &&
          window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        setIndex(next)
        setDisplayIndex(next)
        return
      }

      setAnimating(dir)
      if (flipTimer.current) clearTimeout(flipTimer.current)
      flipTimer.current = setTimeout(() => {
        setIndex(next)
        setDisplayIndex(next)
        setAnimating(null)
        flipTimer.current = null
      }, 470)
    },
    [safeIndex, maxIndex, animating]
  )

  const goNext = useCallback(() => {
    if (safeIndex >= maxIndex || animating) return
    goTo(safeIndex + 1)
  }, [goTo, safeIndex, maxIndex, animating])

  const goPrev = useCallback(() => {
    if (safeIndex <= 0 || animating) return
    goTo(safeIndex - 1)
  }, [goTo, safeIndex, animating])

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return
      if (event.key === "ArrowLeft") goNext()
      if (event.key === "ArrowRight") goPrev()
    }
    window.addEventListener("keydown", handler)
    return () => window.removeEventListener("keydown", handler)
  }, [goNext, goPrev])

  if (pages.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 py-24 text-muted-foreground">
        <BookOpen className="size-12 opacity-30" />
        <p className="text-sm font-medium">لا توجد صفحات بعد</p>
        <p className="text-xs text-muted-foreground/80">أضف صفحات من وضع المحرر</p>
      </div>
    )
  }

  const page = pages[safeDisplayIndex] ?? pages[0]
  const isFlipping = animating !== null

  const targetIndex =
    animating === "next"
      ? Math.min(safeIndex + 1, maxIndex)
      : animating === "prev"
        ? Math.max(safeIndex - 1, 0)
        : safeIndex
  const basePage = isFlipping
    ? pages[targetIndex] ?? page
    : page

  const outClass =
    animating === "next"
      ? "magazine-flip-out-next"
      : animating === "prev"
        ? "magazine-flip-out-prev"
        : ""

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null
    if (target?.closest("button, a, input, textarea, select, iframe, video")) {
      dragStartRef.current = null
      return
    }
    dragStartRef.current = { x: e.clientX, y: e.clientY }
  }

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = dragStartRef.current
    dragStartRef.current = null
    if (!start || animating) return
    const dx = e.clientX - start.x
    const dy = e.clientY - start.y
    if (Math.abs(dx) < 45 || Math.abs(dx) < Math.abs(dy)) return
    if (dx < 0) goNext()
    else goPrev()
  }

  return (
    <div className="flex flex-col items-center justify-between select-none" role="region" aria-label="قارئ المجلة">
      {!isPublished && (
        <div className="mx-auto mb-2 flex w-full max-w-2xl items-center gap-2 rounded-xl border border-amber-300/90 bg-amber-50 px-3 py-1.5 text-xs text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
          <EyeOff className="size-3.5 shrink-0" />
          مسودة — تظهر للطلاب فقط بعد النشر من لوحة المحرر
        </div>
      )}

      {/* Magazine stage — fitted to viewport height so the whole page shows without scrolling */}
      <div
        className="magazine-stage relative mx-auto flex w-full max-w-5xl items-center justify-center touch-pan-y px-2 sm:px-14 cursor-grab active:cursor-grabbing"
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onPointerCancel={() => { dragStartRef.current = null }}
      >
        {/* Floating Previous arrow (desktop) */}
        <button
          type="button"
          onClick={goPrev}
          disabled={safeIndex <= 0 || isFlipping}
          aria-label="الصفحة السابقة"
          className={cn(
            "hidden sm:grid size-11 shrink-0 place-items-center rounded-full border transition-all absolute start-1 z-20",
            safeIndex <= 0 || isFlipping
              ? "cursor-not-allowed border-border/20 bg-card/30 text-muted-foreground/30"
              : "border-border/80 bg-card/90 text-foreground shadow-md backdrop-blur-sm hover:scale-105 hover:border-primary/40 hover:bg-card"
          )}
        >
          <ChevronRight className="size-5" />
        </button>

        <div
          className="magazine-book relative mx-auto h-[calc(100dvh-116px)] w-full sm:w-auto sm:aspect-[794/1123] sm:max-w-full"
        >
          {/* Stack layers behind the page (like real book pages) */}
          <div
            aria-hidden
            className="pointer-events-none absolute -inset-x-3 -bottom-4 top-4 -z-20 rounded-lg bg-[#b8a882]/30 blur-sm dark:bg-black/40"
          />
          <div
            aria-hidden
            className="pointer-events-none absolute -inset-x-2 -bottom-3 top-3 -z-10 rounded-lg bg-[#d4c4a0]/50 dark:bg-[#1a2a27]/70"
          />
          <div
            aria-hidden
            className="pointer-events-none absolute -inset-x-1 -bottom-1.5 top-1.5 -z-10 rounded-lg bg-[#e8dcc0]/70 dark:bg-[#0f1f1c]/80"
          />

          <div className="relative h-full w-full overflow-visible rounded-lg bg-transparent">
            <div className="relative h-full w-full">
              <PageSurface page={basePage} appearance={appearance} cover={basePage.isCover ?? false} />

              {/* The current page lifts and turns away to reveal the next page. */}
              {isFlipping && (
                <div
                  className={cn(
                    "absolute inset-0 z-10 overflow-hidden rounded-lg",
                    outClass
                  )}
                >
                  <PageSurface page={page} appearance={appearance} cover={page.isCover ?? false} />
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Floating Next arrow (desktop) */}
        <button
          type="button"
          onClick={goNext}
          disabled={safeIndex >= maxIndex || isFlipping}
          aria-label="الصفحة التالية"
          className={cn(
            "hidden sm:grid size-11 shrink-0 place-items-center rounded-full border transition-all absolute end-1 z-20",
            safeIndex >= maxIndex || isFlipping
              ? "cursor-not-allowed border-border/20 bg-card/30 text-muted-foreground/30"
              : "border-border/80 bg-card/90 text-foreground shadow-md backdrop-blur-sm hover:scale-105 hover:border-primary/40 hover:bg-card"
          )}
        >
          <ChevronLeft className="size-5" />
        </button>
      </div>

      {/* Slim bottom dock: navigation + dots + like & comments */}
      <div className="mx-auto mt-3 flex w-full max-w-2xl flex-wrap items-center justify-between gap-2 rounded-2xl border border-border/60 bg-card/90 px-3 py-1.5 shadow-sm backdrop-blur-md">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={goPrev}
            disabled={safeIndex <= 0 || isFlipping}
            aria-label="الصفحة السابقة"
            className={cn(
              "inline-flex h-9 items-center gap-1 rounded-full border px-3 text-xs font-semibold transition-all sm:hidden",
              safeIndex <= 0 || isFlipping
                ? "cursor-not-allowed border-border/30 text-muted-foreground/40"
                : "border-border/80 bg-background text-foreground hover:border-primary/40"
            )}
          >
            <ChevronRight className="size-4" />
            السابق
          </button>

          <button
            type="button"
            onClick={goNext}
            disabled={safeIndex >= maxIndex || isFlipping}
            aria-label="الصفحة التالية"
            className={cn(
              "inline-flex h-9 items-center gap-1 rounded-full border px-3 text-xs font-semibold transition-all sm:hidden",
              safeIndex >= maxIndex || isFlipping
                ? "cursor-not-allowed border-border/30 text-muted-foreground/40"
                : "border-border/80 bg-background text-foreground hover:border-primary/40"
            )}
          >
            التالي
            <ChevronLeft className="size-4" />
          </button>
        </div>

        <div className="flex items-center gap-2.5">
          <span className="text-xs font-medium tabular-nums text-muted-foreground">
            {safeIndex + 1} / {pages.length}
          </span>
          <div className="hidden xs:flex sm:flex max-w-44 flex-wrap justify-center gap-1.5">
            {pages.map((p, i) => (
              <button
                key={p._id}
                type="button"
                onClick={() => goTo(i)}
                disabled={isFlipping}
                aria-label={`الانتقال إلى صفحة ${p.order}`}
                aria-current={i === safeIndex ? "page" : undefined}
                title={p.title ?? `صفحة ${p.order}`}
                className={cn(
                  "h-2 rounded-full transition-all duration-300",
                  i === safeIndex
                    ? "w-6 bg-primary"
                    : "w-2 bg-border hover:bg-primary/40",
                  isFlipping && "pointer-events-none opacity-60"
                )}
              />
            ))}
          </div>
        </div>

        {page && (
          <SocialBar
            key={page._id}
            groupId={groupId}
            page={page}
            currentUserId={currentUserId}
            canModerate={canModerate}
          />
        )}
      </div>
    </div>
  )
}
