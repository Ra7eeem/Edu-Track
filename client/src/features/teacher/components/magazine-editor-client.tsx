"use client"

import { useEffect, useRef, useState, useTransition } from "react"
import Image from "next/image"
import {
  Plus, Trash2, ChevronUp, ChevronDown, Eye, EyeOff,
  FileText, ImageIcon, Video, Users, CheckCircle2,
  BookOpen, GripVertical, Loader2, Settings2, Palette,
  AlignStartVertical, AlignCenterVertical, AlignEndVertical,
  Type, Sparkles, UploadCloud, MoveHorizontal, LayoutGrid, X, MousePointer2,
} from "lucide-react"
import { Button }   from "@/shared/components/ui/button"
import { Input }    from "@/shared/components/ui/input"
import { cn }       from "@/shared/lib/tailwind-cn"
import type {
  ApiMagazineData, ApiMagazinePage, ApiMagazineBlock, ApiTeam,
  ApiBlockAlign, ApiBlockTextStyle, ApiMagazineTheme, ApiMagazinePageLayout,
} from "@/shared/types/api"
import { MagazineCanvasEditor, canvasFontSize } from "@/features/teacher/components/magazine-canvas"
import {
  setMagazinePublishedAction,
  setMagazineEditorsAction,
  updateMagazineAppearanceAction,
  addMagazinePageAction,
  updateMagazinePageAction,
  deleteMagazinePageAction,
  reorderMagazinePagesAction,
  addTextBlockAction,
  addImageBlockAction,
  addYoutubeVideoBlockAction,
  deleteBlockAction,
  reorderBlocksAction,
  updateTextBlockAction,
  updateMediaBlockAction,
  addVideoFileBlockAction,
} from "@/features/teacher/actions/magazine.action"

// ─────────────────────────────────────────────────────────────────────────────
// Props
// ─────────────────────────────────────────────────────────────────────────────

interface Props {
  groupId:        string
  data:           ApiMagazineData
  groupTeams:     Pick<ApiTeam, "_id" | "id" | "name" | "membersCount">[]
  isTeacher:      boolean
  onRefresh:      () => Promise<void>
}

// ─────────────────────────────────────────────────────────────────────────────
// Layout option metadata
// ─────────────────────────────────────────────────────────────────────────────

const THEME_OPTIONS: { value: ApiMagazineTheme; label: string; dot: string }[] = [
  { value: "paper",    label: "ورق",      dot: "bg-[#F4ECD8] border-[#C9B583]" },
  { value: "emerald",  label: "زمردي",    dot: "bg-[#0E3A2B] border-emerald-900" },
  { value: "midnight", label: "ليلي",     dot: "bg-[#0F172A] border-slate-700" },
  { value: "gold",     label: "ذهبي",     dot: "bg-[#F3E3B5] border-[#C9A24B]" },
]

const TEXT_STYLE_OPTIONS: { value: ApiBlockTextStyle; label: string }[] = [
  { value: "body",    label: "نص عادي" },
  { value: "heading", label: "عنوان" },
  { value: "quote",   label: "اقتباس" },
  { value: "caption", label: "تعليق صغير" },
]

const ALIGN_OPTIONS: { value: ApiBlockAlign; label: string; icon: React.ElementType }[] = [
  { value: "start",  label: "بداية", icon: AlignStartVertical },
  { value: "center", label: "وسط",   icon: AlignCenterVertical },
  { value: "end",    label: "نهاية", icon: AlignEndVertical },
]

const FONT_SIZES = [14, 16, 18, 20, 24, 28, 32, 40, 48]
const WIDTHS = [25, 33, 50, 66, 75, 100]

const PAGE_THEME_CLASS: Record<ApiMagazineTheme, string> = {
  paper:    "border-[#D6C698] bg-[#FBF6E8] text-[#1B221E]",
  emerald:  "border-emerald-900 bg-[#0E3A2B] text-[#F4ECD8]",
  midnight: "border-slate-700 bg-[#0F172A] text-[#E2E8F0]",
  gold:     "border-[#C9A24B] bg-[#F3E3B5] text-[#3A2A0A]",
}

/** Ready-made magazine color pairs. The first is the default notebook look. */
const APPEARANCE_PRESETS: {
  label: string
  backgroundColor: string
  textColor: string
}[] = [
  { label: "الأساسي (ورق)", backgroundColor: "#FBF6E8", textColor: "#1B221E" },
  { label: "أبيض ناصع",       backgroundColor: "#FFFFFF", textColor: "#111827" },
  { label: "كريمي دافئ",      backgroundColor: "#F6EDD8", textColor: "#3F3520" },
  { label: "رمادي هادئ",      backgroundColor: "#F1F5F9", textColor: "#1E293B" },
  { label: "زمردي",           backgroundColor: "#0E3A2B", textColor: "#F4ECD8" },
  { label: "ليلي",            backgroundColor: "#0F172A", textColor: "#E8EDF7" },
  { label: "ذهبي",            backgroundColor: "#F3E3B5", textColor: "#3A2A0A" },
  { label: "وردي فاتح",       backgroundColor: "#FBEAEF", textColor: "#4A1D2B" },
]

const HEX_COLOR = /^#[0-9a-fA-F]{6}$/
const DEFAULT_BACKGROUND = APPEARANCE_PRESETS[0].backgroundColor
const DEFAULT_TEXT = APPEARANCE_PRESETS[0].textColor

// ─────────────────────────────────────────────────────────────────────────────
// YouTube embed URL helper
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
// Small shared controls
// ─────────────────────────────────────────────────────────────────────────────

function AlignPicker({
  value,
  onChange,
}: {
  value: ApiBlockAlign
  onChange: (value: ApiBlockAlign) => void
}) {
  return (
    <div className="flex gap-1" role="group" aria-label="محاذاة المحتوى">
      {ALIGN_OPTIONS.map(option => (
        <button
          key={option.value}
          type="button"
          onClick={() => onChange(option.value)}
          aria-pressed={value === option.value}
          title={option.label}
          className={cn(
            "grid size-7 place-items-center rounded-md border transition-colors",
            value === option.value
              ? "border-primary/50 bg-primary/10 text-primary"
              : "border-border/60 bg-card text-muted-foreground hover:bg-muted"
          )}
        >
          <option.icon className="size-3.5" />
        </button>
      ))}
    </div>
  )
}

function StyleChip({
  active,
  onClick,
  children,
}: {
  active: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors",
        active
          ? "border-primary/50 bg-primary/10 text-primary"
          : "border-border/60 bg-card text-muted-foreground hover:bg-muted"
      )}
    >
      {children}
    </button>
  )
}

/** Preset widths plus a free slider so media can be resized comfortably. */
function WidthControl({
  value,
  onChange,
}: {
  value: number
  onChange: (value: number) => void
}) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
        <MoveHorizontal className="size-3.5" /> الحجم
      </span>
      {WIDTHS.map(width => (
        <StyleChip key={width} active={value === width} onClick={() => onChange(width)}>
          {width}%
        </StyleChip>
      ))}
      <label className="ms-1 flex items-center gap-1.5 text-[11px] text-muted-foreground">
        <span className="sr-only">عرض العنصر</span>
        <input
          type="range"
          min={25}
          max={100}
          step={5}
          value={value}
          onChange={event => onChange(Number(event.target.value))}
          aria-label="عرض العنصر"
          className="h-1 w-24 accent-primary"
        />
        <span className="w-8 text-end tabular-nums">{value}%</span>
      </label>
    </div>
  )
}

const QUICK_FONT_SIZES = [14, 18, 22, 28, 36, 48]

function FontControls({
  textStyle,
  onTextStyleChange,
  fontSize,
  onFontSizeChange,
  align,
  onAlignChange,
  previewText,
}: {
  textStyle:         ApiBlockTextStyle
  onTextStyleChange: (value: ApiBlockTextStyle) => void
  fontSize:          number
  onFontSizeChange:  (value: number) => void
  align:             ApiBlockAlign
  onAlignChange:     (value: ApiBlockAlign) => void
  previewText?:      string
}) {
  const stepSize = (delta: number) => {
    onFontSizeChange(Math.min(48, Math.max(12, fontSize + delta)))
  }

  const sample = (previewText ?? "").trim().split("\n")[0]?.slice(0, 60) || "معاينة شكل وحجم الخط في المجلة"

  return (
    <div className="space-y-2.5 rounded-xl border border-border/60 bg-muted/25 p-3">
      {/* Text style chips + alignment */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="flex items-center gap-1 text-[11px] font-medium text-muted-foreground">
            <Type className="size-3.5" /> النمط:
          </span>
          {TEXT_STYLE_OPTIONS.map(option => (
            <StyleChip
              key={option.value}
              active={textStyle === option.value}
              onClick={() => onTextStyleChange(option.value)}
            >
              {option.label}
            </StyleChip>
          ))}
        </div>
        <AlignPicker value={align} onChange={onAlignChange} />
      </div>

      {/* Font size stepper + presets + slider */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[11px] font-medium text-muted-foreground">حجم الخط:</span>
        <div className="flex items-center gap-1 rounded-lg border border-border/60 bg-card px-1 py-0.5">
          <button
            type="button"
            onClick={() => stepSize(-2)}
            disabled={fontSize <= 12}
            aria-label="تصغير الخط"
            className="grid size-6 place-items-center rounded text-xs font-bold text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-40"
          >
            -
          </button>
          <span className="min-w-10 text-center text-xs font-bold tabular-nums text-primary">
            {fontSize}px
          </span>
          <button
            type="button"
            onClick={() => stepSize(2)}
            disabled={fontSize >= 48}
            aria-label="تكبير الخط"
            className="grid size-6 place-items-center rounded text-xs font-bold text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-40"
          >
            +
          </button>
        </div>

        <input
          type="range"
          min={12}
          max={48}
          step={1}
          value={fontSize}
          onChange={e => onFontSizeChange(Number(e.target.value))}
          aria-label="شريط حجم الخط"
          className="h-1.5 min-w-24 flex-1 accent-primary"
        />

        <div className="flex flex-wrap items-center gap-1">
          {QUICK_FONT_SIZES.map(size => (
            <StyleChip
              key={size}
              active={fontSize === size}
              onClick={() => onFontSizeChange(size)}
            >
              {size}
            </StyleChip>
          ))}
        </div>
      </div>

      {/* Live preview */}
      <div
        className={cn(
          "rounded-lg border border-border/50 bg-card/80 px-3 py-2 overflow-hidden",
          align === "center" ? "text-center" : align === "end" ? "text-end" : "text-start"
        )}
      >
        <p
          className={cn(
            "truncate leading-snug",
            textStyle === "heading" && "font-display font-bold",
            textStyle === "quote"   && "border-s-4 border-primary/40 ps-3 italic",
            textStyle === "caption" && "opacity-70"
          )}
          style={{ fontSize: `${fontSize}px` }}
        >
          {sample}
        </p>
      </div>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Block renderer (read mode inside editor)
// ─────────────────────────────────────────────────────────────────────────────

function BlockPreview({ block, canvas = false }: { block: ApiMagazineBlock; canvas?: boolean }) {
  const alignClass =
    block.align === "center" ? "text-center"
    : block.align === "end"  ? "text-end"
    : "text-start"

  const justifyClass =
    block.align === "center" ? "justify-center"
    : block.align === "end"  ? "justify-end"
    : "justify-start"

  if (block.kind === "text") {
    const fontSize = block.fontSize ?? 16
    const style = { fontSize: canvas ? canvasFontSize(fontSize) : `${fontSize}px` }
    const width = canvas ? 100 : (block.width ?? 100)
    const textContent = block.content?.endsWith("\n") ? `${block.content}\u200B` : block.content

    return (
      <div className={cn("flex w-full", justifyClass, canvas && "h-full overflow-hidden")}>
        <div className={cn("space-y-2", alignClass)} style={{ width: `${width}%` }}>
          {block.title && (
            <p
              className="font-display text-lg font-bold leading-snug"
              style={canvas ? { fontSize: canvasFontSize(20) } : undefined}
            >
              {block.title}
            </p>
          )}
          {block.textStyle === "heading" ? (
            <p className="whitespace-pre-wrap font-display font-bold leading-snug" style={style}>
              {textContent}
            </p>
          ) : block.textStyle === "quote" ? (
            <blockquote
              className="whitespace-pre-wrap border-s-4 border-current/30 ps-4 italic leading-relaxed"
              style={style}
            >
              {textContent}
            </blockquote>
          ) : block.textStyle === "caption" ? (
            <p className="whitespace-pre-wrap opacity-70 leading-relaxed" style={style}>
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
        <figure className="relative h-full w-full overflow-hidden rounded-lg">
          <Image
            src={block.publicUrl}
            alt={block.alt ?? "صورة"}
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
      <figure className={cn("flex flex-col gap-1.5", block.align === "center" ? "items-center" : block.align === "end" ? "items-end" : "items-start")}>
        <div
          className="relative w-full overflow-hidden rounded-xl shadow-sm"
          style={{ maxWidth: `${block.width ?? 100}%` }}
        >
          <Image
            src={block.publicUrl}
            alt={block.alt ?? "صورة"}
            width={900}
            height={600}
            className="h-auto w-full object-cover"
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
    if (canvas) {
      return (
        <div className="h-full w-full overflow-hidden rounded-lg bg-black">
          {block.youtubeUrl ? (
            <div className="relative h-full w-full">
              <iframe
                src={toYoutubeEmbed(block.youtubeUrl)}
                className="absolute inset-0 h-full w-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                title={block.alt ?? "فيديو"}
              />
            </div>
          ) : block.publicUrl ? (
            <video
              src={block.publicUrl}
              controls
              className="h-full w-full bg-black object-contain"
              aria-label={block.alt ?? "فيديو"}
            />
          ) : null}
        </div>
      )
    }

    return (
      <div className={cn("flex", justifyClass)}>
        <div
          className="w-full overflow-hidden rounded-xl bg-black shadow-sm"
          style={{ maxWidth: `${block.width ?? 100}%` }}
        >
          {block.youtubeUrl ? (
            <div className="relative aspect-video w-full">
              <iframe
                src={toYoutubeEmbed(block.youtubeUrl)}
                className="absolute inset-0 h-full w-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                title={block.alt ?? "فيديو"}
              />
            </div>
          ) : block.publicUrl ? (
            <video
              src={block.publicUrl}
              controls
              className="w-full bg-black"
              aria-label={block.alt ?? "فيديو"}
            />
          ) : null}
        </div>
      </div>
    )
  }

  return null
}

// ─────────────────────────────────────────────────────────────────────────────
// Add block panel
// ─────────────────────────────────────────────────────────────────────────────

function AddBlockPanel({
  groupId,
  pageId,
  onDone,
}: {
  groupId: string
  pageId:  string
  onDone:  () => Promise<void>
}) {
  const [mode, setMode]       = useState<"pick" | "text" | "image" | "youtube" | "video">("pick")
  const [pending, start]      = useTransition()
  const [err, setErr]         = useState("")
  const [title, setTitle]     = useState("")
  const [content, setContent] = useState("")
  const [alt, setAlt]         = useState("")
  const [ytUrl, setYtUrl]     = useState("")
  const [fontSize, setFontSize] = useState(16)
  const [align, setAlign]       = useState<ApiBlockAlign>("start")
  const [textStyle, setTextStyle] = useState<ApiBlockTextStyle>("body")
  const [width, setWidth]       = useState(100)
  const [preview, setPreview]   = useState("")
  const fileRef               = useRef<HTMLInputElement>(null)

  useEffect(() => () => {
    if (preview.startsWith("blob:")) URL.revokeObjectURL(preview)
  }, [preview])

  const clearFile = () => {
    if (fileRef.current) fileRef.current.value = ""
    setPreview("")
  }

  const reset = () => {
    setMode("pick"); setErr(""); setTitle(""); setContent(""); setAlt(""); setYtUrl("")
    setFontSize(16); setAlign("start"); setTextStyle("body"); setWidth(100)
    clearFile()
  }

  const chooseMode = (next: typeof mode) => {
    setMode(next)
    setErr("")
    clearFile()
  }

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file || mode !== "image") {
      setPreview("")
      return
    }
    setPreview(URL.createObjectURL(file))
  }

  const submitText = () => {
    if (!content.trim()) return setErr("المحتوى مطلوب")
    start(async () => {
      const r = await addTextBlockAction(groupId, pageId, {
        title: title || undefined,
        content,
        align,
        fontSize,
        textStyle,
        width,
      })
      if (r.error) setErr(r.error)
      else { reset(); await onDone() }
    })
  }

  const submitImage = () => {
    const file = fileRef.current?.files?.[0]
    if (!file) return setErr("اختر صورة")
    const fd = new FormData()
    fd.append("file", file)
    fd.append("alt", alt.trim() || "صورة من المجلة")
    fd.append("align", align)
    fd.append("width", String(width))
    start(async () => {
      const r = await addImageBlockAction(groupId, pageId, fd)
      if (r.error) { setErr(r.error); return }
      reset(); await onDone()
    })
  }

  const submitYoutube = () => {
    if (!ytUrl.trim()) return setErr("رابط YouTube مطلوب")
    start(async () => {
      const r = await addYoutubeVideoBlockAction(groupId, pageId, ytUrl, alt || undefined, align, width)
      if (r.error) { setErr(r.error); return }
      reset(); await onDone()
    })
  }

  const submitVideoFile = () => {
    const file = fileRef.current?.files?.[0]
    if (!file) return setErr("اختر ملف فيديو")
    const fd = new FormData()
    fd.append("file", file)
    if (alt) fd.append("alt", alt)
    fd.append("align", align)
    fd.append("width", String(width))
    start(async () => {
      const r = await addVideoFileBlockAction(groupId, pageId, fd)
      if (r.error) { setErr(r.error); return }
      reset(); await onDone()
    })
  }

  return (
    <div className="rounded-xl border border-dashed border-border/70 bg-muted/20 p-4 space-y-3">
      {mode === "pick" && (
        <div className="flex flex-wrap gap-2">
          {[
            { id: "text" as const,    label: "نص",        icon: FileText,  color: "text-primary" },
            { id: "image" as const,   label: "صورة",      icon: ImageIcon, color: "text-emerald-600" },
            { id: "youtube" as const, label: "يوتيوب",    icon: Video,     color: "text-rose-600" },
            { id: "video" as const,   label: "فيديو ملف", icon: Video,     color: "text-amber-600" },
          ].map(option => (
            <button
              key={option.id}
              type="button"
              onClick={() => chooseMode(option.id)}
              className="flex items-center gap-2 rounded-lg border border-border/60 bg-card px-3 py-2 text-xs font-medium transition-colors hover:bg-muted"
            >
              <option.icon className={cn("size-3.5", option.color)} />
              {option.label}
            </button>
          ))}
        </div>
      )}

      {mode !== "pick" && (
        <div className="space-y-2">
          {err && <p className="text-xs text-destructive">{err}</p>}

          {mode === "text" && (
            <>
              <Input
                placeholder="عنوان (اختياري)"
                value={title}
                onChange={e => setTitle(e.target.value)}
                className="h-8 text-sm"
              />
              <textarea
                placeholder="المحتوى *"
                value={content}
                onChange={e => setContent(e.target.value)}
                rows={4}
                className="w-full resize-none rounded-lg border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              />
              <FontControls
                textStyle={textStyle}
                onTextStyleChange={setTextStyle}
                fontSize={fontSize}
                onFontSizeChange={setFontSize}
                align={align}
                onAlignChange={setAlign}
                previewText={content}
              />
              <WidthControl value={width} onChange={setWidth} />
            </>
          )}

          {mode === "image" && (
            <div className="space-y-2">
              <label className="flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-border/70 bg-card px-4 py-5 text-center transition-colors hover:border-primary/50 hover:bg-muted/40">
                <UploadCloud className="size-6 text-muted-foreground" />
                <span className="text-xs font-medium">
                  {preview ? "تغيير الصورة" : "اختر صورة من جهازك"}
                </span>
                <span className="text-[10px] text-muted-foreground">
                  JPG / PNG / WebP — حتى 5 ميجابايت
                </span>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="sr-only"
                  onChange={handleFileChange}
                />
              </label>

              {preview && (
                <div className="relative overflow-hidden rounded-xl border border-border/60 bg-muted/30">
                  <Image
                    src={preview}
                    alt="معاينة الصورة المختارة"
                    width={640}
                    height={360}
                    unoptimized
                    className="h-40 w-full object-contain"
                  />
                  <button
                    type="button"
                    onClick={clearFile}
                    aria-label="إزالة الصورة المختارة"
                    className="absolute end-2 top-2 grid size-7 place-items-center rounded-full bg-background/90 text-muted-foreground shadow-sm transition-colors hover:text-destructive"
                  >
                    <X className="size-3.5" />
                  </button>
                </div>
              )}

              <Input
                placeholder="وصف الصورة (اختياري)"
                value={alt}
                onChange={e => setAlt(e.target.value)}
                className="h-8 text-sm"
              />
            </div>
          )}

          {mode === "youtube" && (
            <>
              <Input
                placeholder="رابط YouTube *"
                value={ytUrl}
                onChange={e => setYtUrl(e.target.value)}
                className="h-8 text-sm"
                dir="ltr"
              />
              <Input
                placeholder="وصف (اختياري)"
                value={alt}
                onChange={e => setAlt(e.target.value)}
                className="h-8 text-sm"
              />
            </>
          )}

          {mode === "video" && (
            <div className="space-y-2">
              <label className="flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-border/70 bg-card px-4 py-5 text-center transition-colors hover:border-primary/50 hover:bg-muted/40">
                <UploadCloud className="size-6 text-muted-foreground" />
                <span className="text-xs font-medium">اختر ملف فيديو من جهازك</span>
                <span className="text-[10px] text-muted-foreground">
                  MP4 / WebM — حتى 50 ميجابايت
                </span>
                <input
                  ref={fileRef}
                  type="file"
                  accept="video/mp4,video/webm"
                  className="sr-only"
                  onChange={handleFileChange}
                />
              </label>
              <Input
                placeholder="وصف الفيديو (اختياري)"
                value={alt}
                onChange={e => setAlt(e.target.value)}
                className="h-8 text-sm"
              />
            </div>
          )}

          {mode !== "text" && (
            <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border/50 bg-muted/20 p-2">
              <WidthControl value={width} onChange={setWidth} />
              <span className="mx-1 h-4 w-px bg-border" />
              <AlignPicker value={align} onChange={setAlign} />
            </div>
          )}

          <div className="flex gap-2">
            <Button
              type="button"
              size="sm"
              disabled={pending}
              onClick={
                mode === "text"    ? submitText    :
                mode === "image"   ? submitImage   :
                mode === "youtube" ? submitYoutube :
                submitVideoFile
              }
              className="text-xs"
            >
              {pending ? <Loader2 className="size-3.5 animate-spin" /> : "إضافة"}
            </Button>
            <Button type="button" variant="ghost" size="sm" onClick={reset} className="text-xs">
              إلغاء
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Block row
// ─────────────────────────────────────────────────────────────────────────────

function BlockRow({
  block, groupId, pageId, blocks, onRefresh,
}: {
  block:     ApiMagazineBlock
  groupId:   string
  pageId:    string
  blocks:    ApiMagazineBlock[]
  onRefresh: () => Promise<void>
}) {
  const [pending, start] = useTransition()
  const [editing, setEditing] = useState(false)
  const [err, setErr] = useState("")
  const [editTitle, setEditTitle] = useState(block.title ?? "")
  const [editContent, setEditContent] = useState(block.content ?? "")
  const [editAlign, setEditAlign] = useState<ApiBlockAlign>(block.align ?? "start")
  const [editFontSize, setEditFontSize] = useState(block.fontSize ?? 16)
  const [editTextStyle, setEditTextStyle] = useState<ApiBlockTextStyle>(block.textStyle ?? "body")
  const [editAlt, setEditAlt] = useState(block.alt ?? "")
  const [editWidth, setEditWidth] = useState(block.width ?? 100)

  const index = blocks.findIndex(b => b._id === block._id)

  const moveUp = () => {
    if (index === 0) return
    const ids = blocks.map(b => b._id)
    const copy = [...ids]
    ;[copy[index - 1], copy[index]] = [copy[index], copy[index - 1]]
    start(async () => { await reorderBlocksAction(groupId, pageId, copy); await onRefresh() })
  }
  const moveDown = () => {
    if (index === blocks.length - 1) return
    const ids = blocks.map(b => b._id)
    const copy = [...ids]
    ;[copy[index], copy[index + 1]] = [copy[index + 1], copy[index]]
    start(async () => { await reorderBlocksAction(groupId, pageId, copy); await onRefresh() })
  }
  const del = () => {
    if (!confirm("حذف هذا البلوك؟")) return
    start(async () => { await deleteBlockAction(groupId, block._id); await onRefresh() })
  }

  const startEditing = () => {
    setErr("")
    setEditTitle(block.title ?? "")
    setEditContent(block.content ?? "")
    setEditAlign(block.align ?? "start")
    setEditFontSize(block.fontSize ?? 16)
    setEditTextStyle(block.textStyle ?? "body")
    setEditAlt(block.alt ?? "")
    setEditWidth(block.width ?? 100)
    setEditing(true)
  }

  const saveEdit = () => {
    setErr("")
    start(async () => {
      const result = block.kind === "text"
        ? await updateTextBlockAction(groupId, block._id, {
            title: editTitle || null,
            content: editContent,
            align: editAlign,
            fontSize: editFontSize,
            textStyle: editTextStyle,
            width: editWidth,
          })
        : await updateMediaBlockAction(groupId, block._id, {
            alt: editAlt || null,
            align: editAlign,
            width: editWidth,
          })

      if (result.error) {
        setErr(result.error)
        return
      }
      setEditing(false)
      await onRefresh()
    })
  }

  const kindIcon = block.kind === "text" ? <FileText className="size-3.5 text-primary" />
                 : block.kind === "image" ? <ImageIcon className="size-3.5 text-emerald-600" />
                 : <Video className="size-3.5 text-rose-600" />

  const kindLabel = block.kind === "text" ? "نص" : block.kind === "image" ? "صورة" : "فيديو"

  return (
    <div className="overflow-hidden rounded-xl border border-border/50 bg-card shadow-sm">
      {/* Header */}
      <div className="flex items-center gap-2 border-b border-border/40 bg-muted/30 px-3 py-1.5">
        <GripVertical className="size-3.5 text-muted-foreground/50" />
        {kindIcon}
        <span className="text-xs text-muted-foreground">{kindLabel}</span>
        <span className="ms-auto flex items-center gap-1">
          <button
            type="button"
            onClick={editing ? () => setEditing(false) : startEditing}
            className="rounded px-1.5 py-1 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            {editing ? "إلغاء" : "تنسيق"}
          </button>
          <button
            type="button"
            onClick={moveUp}
            disabled={pending || index === 0}
            aria-label="تحريك لأعلى"
            className="rounded p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-30"
          >
            <ChevronUp className="size-3.5" />
          </button>
          <button
            type="button"
            onClick={moveDown}
            disabled={pending || index === blocks.length - 1}
            aria-label="تحريك لأسفل"
            className="rounded p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-30"
          >
            <ChevronDown className="size-3.5" />
          </button>
          <button
            type="button"
            onClick={del}
            disabled={pending}
            aria-label="حذف البلوك"
            className="rounded p-1 text-destructive transition-colors hover:bg-destructive/10 disabled:opacity-30"
          >
            <Trash2 className="size-3.5" />
          </button>
        </span>
      </div>

      {/* Content */}
      <div className="p-3">
        {editing ? (
          <div className="space-y-3">
            {err && <p className="text-xs text-destructive">{err}</p>}

            {block.kind === "text" ? (
              <>
                <Input
                  value={editTitle}
                  onChange={e => setEditTitle(e.target.value)}
                  placeholder="عنوان (اختياري)"
                  className="h-8 text-sm"
                />
                <textarea
                  value={editContent}
                  onChange={e => setEditContent(e.target.value)}
                  rows={4}
                  className="w-full resize-none rounded-lg border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                />
                <FontControls
                  textStyle={editTextStyle}
                  onTextStyleChange={setEditTextStyle}
                  fontSize={editFontSize}
                  onFontSizeChange={setEditFontSize}
                  align={editAlign}
                  onAlignChange={setEditAlign}
                  previewText={editContent}
                />
                <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-border/50 bg-muted/20 p-2">
                  <WidthControl value={editWidth} onChange={setEditWidth} />
                </div>
              </>
            ) : (
              <>
                <Input
                  value={editAlt}
                  onChange={e => setEditAlt(e.target.value)}
                  placeholder={block.kind === "image" ? "وصف الصورة (اختياري)" : "وصف الفيديو (اختياري)"}
                  className="h-8 text-sm"
                />
                <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border/50 bg-muted/20 p-2">
                  <WidthControl value={editWidth} onChange={setEditWidth} />
                  <span className="mx-1 h-4 w-px bg-border" />
                  <AlignPicker value={editAlign} onChange={setEditAlign} />
                </div>
              </>
            )}

            <Button
              type="button"
              size="sm"
              disabled={pending}
              onClick={saveEdit}
              className="text-xs"
            >
              {pending ? <Loader2 className="size-3.5 animate-spin" /> : "حفظ التنسيق"}
            </Button>
          </div>
        ) : (
          <BlockPreview block={block} />
        )}
      </div>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Page settings panel
// ─────────────────────────────────────────────────────────────────────────────

function PageSettingsPanel({
  groupId,
  page,
  onDone,
}: {
  groupId: string
  page:    ApiMagazinePage
  onDone:  () => Promise<void>
}) {
  const [title, setTitle]       = useState(page.title ?? "")
  const [subtitle, setSubtitle] = useState(page.subtitle ?? "")
  const [theme, setTheme]       = useState<ApiMagazineTheme>(page.theme ?? "paper")
  const [layout, setLayout]     = useState<ApiMagazinePageLayout>(page.layout ?? "flow")
  const [isCover, setIsCover]   = useState(page.isCover ?? false)
  const [pending, start]        = useTransition()
  const [err, setErr]           = useState("")

  const save = () => {
    setErr("")
    start(async () => {
      const result = await updateMagazinePageAction(groupId, page._id, {
        title: title.trim() || null,
        subtitle: subtitle.trim() || null,
        theme,
        layout,
        isCover,
      })
      if (result.error) {
        setErr(result.error)
        return
      }
      await onDone()
    })
  }

  return (
    <div className="space-y-3 rounded-xl border border-border/60 bg-muted/20 p-3">
      {err && <p className="text-xs text-destructive">{err}</p>}

      <div className="grid gap-2 sm:grid-cols-2">
        <Input
          value={title}
          onChange={e => setTitle(e.target.value)}
          placeholder="عنوان الصفحة / الغلاف"
          className="h-8 text-sm"
        />
        <Input
          value={subtitle}
          onChange={e => setSubtitle(e.target.value)}
          placeholder="عنوان فرعي (اختياري)"
          className="h-8 text-sm"
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
          <Palette className="size-3.5" /> الثيم
        </span>
        {THEME_OPTIONS.map(option => (
          <button
            key={option.value}
            type="button"
            onClick={() => setTheme(option.value)}
            aria-pressed={theme === option.value}
            className={cn(
              "flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors",
              theme === option.value
                ? "border-primary/50 bg-primary/10 text-primary"
                : "border-border/60 bg-card text-muted-foreground hover:bg-muted"
            )}
          >
            <span className={cn("size-3 rounded-full border", option.dot)} />
            {option.label}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
          <LayoutGrid className="size-3.5" /> الترتيب
        </span>
        {([
          { value: "flow",   label: "تلقائي (فوق بعض)" },
          { value: "canvas", label: "حر (سحب وإفلات)" },
        ] as const).map(option => (
          <button
            key={option.value}
            type="button"
            onClick={() => setLayout(option.value)}
            aria-pressed={layout === option.value}
            className={cn(
              "rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors",
              layout === option.value
                ? "border-primary/50 bg-primary/10 text-primary"
                : "border-border/60 bg-card text-muted-foreground hover:bg-muted"
            )}
          >
            {option.label}
          </button>
        ))}
      </div>

      <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-border/60 bg-card px-3 py-2 text-xs">
        <input
          type="checkbox"
          checked={isCover}
          onChange={e => setIsCover(e.target.checked)}
          className="size-4 accent-primary"
        />
        <Sparkles className="size-3.5 text-accent" />
        اجعل هذه الصفحة غلاف المجلة
      </label>

      <Button
        type="button"
        size="sm"
        disabled={pending}
        onClick={save}
        className="text-xs"
      >
        {pending ? <Loader2 className="size-3.5 animate-spin" /> : "حفظ إعدادات الصفحة"}
      </Button>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Page accordion section
// ─────────────────────────────────────────────────────────────────────────────

function PageSection({
  page, groupId, pages, magazine, onRefresh,
}: {
  page:      ApiMagazinePage
  groupId:   string
  pages:     ApiMagazinePage[]
  magazine:  ApiMagazineData["magazine"]
  onRefresh: () => Promise<void>
}) {
  const [open, setOpen]       = useState(true)
  const [addOpen, setAddOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [layoutErr, setLayoutErr] = useState("")
  const [pending, start]      = useTransition()
  const theme = page.theme ?? "paper"
  const isCanvas = (page.layout ?? "flow") === "canvas"
  const sortedBlocks = [...page.blocks].sort((a, b) => a.order - b.order)

  const index = pages.findIndex(p => p._id === page._id)

  const moveUp = () => {
    if (index === 0) return
    const ids = pages.map(p => p._id)
    const copy = [...ids]
    ;[copy[index - 1], copy[index]] = [copy[index], copy[index - 1]]
    start(async () => { await reorderMagazinePagesAction(groupId, copy); await onRefresh() })
  }
  const moveDown = () => {
    if (index === pages.length - 1) return
    const ids = pages.map(p => p._id)
    const copy = [...ids]
    ;[copy[index], copy[index + 1]] = [copy[index + 1], copy[index]]
    start(async () => { await reorderMagazinePagesAction(groupId, copy); await onRefresh() })
  }
  const del = () => {
    if (!confirm("حذف هذه الصفحة وكل محتوياتها؟")) return
    start(async () => { await deleteMagazinePageAction(groupId, page._id); await onRefresh() })
  }

  /** One click from the page body into the drag-and-drop editor. */
  const enableCanvas = () => {
    setLayoutErr("")
    start(async () => {
      const result = await updateMagazinePageAction(groupId, page._id, { layout: "canvas" })
      if (result.error) setLayoutErr(result.error)
      else await onRefresh()
    })
  }

  const enableFlow = () => {
    setLayoutErr("")
    start(async () => {
      const result = await updateMagazinePageAction(groupId, page._id, { layout: "flow" })
      if (result.error) setLayoutErr(result.error)
      else await onRefresh()
    })
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-border/60 bg-card shadow-sm">
      {/* Page header */}
      <div
        className="flex cursor-pointer select-none items-center gap-2 border-b border-border/30 bg-muted/40 px-4 py-2.5"
        onClick={() => setOpen(o => !o)}
      >
        <span className={cn(
          "grid size-7 shrink-0 place-items-center rounded-lg border text-[11px] font-bold",
          PAGE_THEME_CLASS[theme]
        )}>
          {page.order}
        </span>
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 text-sm font-bold">
            <span className="truncate">{page.title || `صفحة ${page.order}`}</span>
            {page.isCover && (
              <span className="rounded-full bg-accent/15 px-1.5 py-0.5 text-[10px] font-medium text-accent">
                غلاف
              </span>
            )}
          </p>
          <p className="text-[11px] text-muted-foreground">{page.blocks.length} عنصر</p>
        </div>
        <div className="flex items-center gap-1" onClick={e => e.stopPropagation()}>
          <button
            type="button"
            onClick={() => setSettingsOpen(o => !o)}
            aria-label="إعدادات الصفحة"
            aria-expanded={settingsOpen}
            className={cn(
              "rounded p-1 transition-colors hover:bg-muted",
              settingsOpen ? "text-primary" : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Settings2 className="size-3.5" />
          </button>
          <button
            type="button"
            onClick={moveUp}
            disabled={pending || index === 0}
            aria-label="تحريك الصفحة لأعلى"
            className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-30"
          >
            <ChevronUp className="size-3.5" />
          </button>
          <button
            type="button"
            onClick={moveDown}
            disabled={pending || index === pages.length - 1}
            aria-label="تحريك الصفحة لأسفل"
            className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-30"
          >
            <ChevronDown className="size-3.5" />
          </button>
          <button
            type="button"
            onClick={del}
            disabled={pending}
            aria-label="حذف الصفحة"
            className="rounded p-1 text-destructive hover:bg-destructive/10 disabled:opacity-30"
          >
            <Trash2 className="size-3.5" />
          </button>
        </div>
        <ChevronDown className={cn("size-4 text-muted-foreground transition-transform", open && "rotate-180")} />
      </div>

      {settingsOpen && (
        <div className="border-b border-border/30 p-3">
          <PageSettingsPanel
            groupId={groupId}
            page={page}
            onDone={async () => { setSettingsOpen(false); await onRefresh() }}
          />
        </div>
      )}

      {/* Blocks */}
      {open && (
        <div className="space-y-3 p-4">
          {layoutErr && <p role="alert" className="text-xs text-destructive">{layoutErr}</p>}

          {/* Always make the free placement editor discoverable. */}
          {!isCanvas && (
            <div className="flex flex-col gap-3 rounded-xl border border-primary/30 bg-gradient-to-r from-primary/5 via-card to-accent/10 p-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-2.5">
                <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                  <MousePointer2 className="size-4" />
                </span>
                <div>
                  <p className="text-sm font-bold text-foreground">
                    تحرير حر — تحكم في مكان وحجم كل عنصر
                  </p>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground">
                    اسحب النصوص والصور والفيديو إلى أي مكان وغيّر أحجامها، ثم اضغط «حفظ المواضع».
                  </p>
                </div>
              </div>
              <Button
                type="button"
                size="sm"
                onClick={enableCanvas}
                disabled={pending}
                className="shrink-0 gap-1.5 text-xs"
              >
                {pending ? <Loader2 className="size-3.5 animate-spin" /> : <MousePointer2 className="size-3.5" />}
                تشغيل التحرير الحر
              </Button>
            </div>
          )}

          {page.blocks.length === 0 && (
            <p className="py-4 text-center text-xs text-muted-foreground">
              هذه الصفحة فارغة — أضف نصاً أو صورة أو فيديو
            </p>
          )}

          {isCanvas && (
            <div className="space-y-2">
              <MagazineCanvasEditor
                key={page._id}
                groupId={groupId}
                blocks={sortedBlocks}
                backgroundColor={magazine.backgroundColor ?? DEFAULT_BACKGROUND}
                textColor={magazine.textColor ?? DEFAULT_TEXT}
                renderBlock={block => <BlockPreview block={block} canvas />}
                onSaved={onRefresh}
              />
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={enableFlow}
                  disabled={pending}
                  className="rounded px-1.5 py-1 text-[11px] text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-40"
                >
                  العودة للترتيب التلقائي
                </button>
              </div>
            </div>
          )}

          {isCanvas && sortedBlocks.length > 0 && (
            <p className="pt-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              تنسيق ومحتوى العناصر
            </p>
          )}

          {page.blocks.map(block => (
            <BlockRow
              key={block._id}
              block={block}
              groupId={groupId}
              pageId={page._id}
              blocks={page.blocks}
              onRefresh={onRefresh}
            />
          ))}
          {addOpen ? (
            <AddBlockPanel
              groupId={groupId}
              pageId={page._id}
              onDone={async () => { setAddOpen(false); await onRefresh() }}
            />
          ) : (
            <button
              type="button"
              onClick={() => setAddOpen(true)}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-border/70 py-3 text-xs text-muted-foreground transition-colors hover:bg-muted/30 hover:text-foreground"
            >
              <Plus className="size-3.5" /> إضافة عنصر
            </button>
          )}
        </div>
      )}
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Editors panel
// ─────────────────────────────────────────────────────────────────────────────

function EditorsPanel({
  groupId,
  currentTeamIds,
  teams,
  onRefresh,
}: {
  groupId:          string
  currentTeamIds:   string[]
  teams:            Props["groupTeams"]
  onRefresh:        () => Promise<void>
}) {
  const [open, setOpen]       = useState(false)
  const [selected, setSelected] = useState<string[]>(currentTeamIds)
  const [pending, start]      = useTransition()
  const [err, setErr]         = useState("")

  const toggle = (id: string) => {
    setSelected(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id])
  }

  const save = () => {
    setErr("")
    start(async () => {
      const r = await setMagazineEditorsAction(groupId, selected)
      if (r.error) setErr(r.error)
      else { setOpen(false); await onRefresh() }
    })
  }

  return (
    <div className="rounded-2xl border border-border/60 bg-card shadow-sm">
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        className="flex w-full items-center gap-3 p-4"
      >
        <Users className="size-4 text-primary" />
        <span className="flex-1 text-start text-sm font-bold">
          الفرق المسؤولة عن المجلة ({currentTeamIds.length})
        </span>
        <ChevronDown className={cn("size-4 text-muted-foreground transition-transform", open && "rotate-180")} />
      </button>

      {open && (
        <div className="space-y-3 border-t border-border/40 p-4">
          {err && <p className="text-xs text-destructive">{err}</p>}
          <p className="text-xs text-muted-foreground">
            اختر فريقاً أو أكثر. كل طالب داخل الفريق المسؤول يستطيع تحرير المجلة والمشاركة في الشات.
          </p>

          {teams.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border/70 bg-muted/20 px-3 py-4 text-center text-xs text-muted-foreground">
              لا توجد فرق في هذه المجموعة بعد. أنشئ فرقاً من صفحة الفرق ثم عُد لاختيار المسؤولين.
            </p>
          ) : (
            <div className="max-h-56 space-y-1 overflow-y-auto">
              {teams.map(team => {
                const id       = team._id ?? team.id ?? ""
                const checked  = selected.includes(id)
                const members  = team.membersCount ?? 0
                return (
                  <label
                    key={id}
                    className={cn(
                      "flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 transition-colors",
                      checked ? "border border-primary/30 bg-primary/10" : "border border-transparent hover:bg-muted/50"
                    )}
                  >
                    <input
                      type="checkbox"
                      className="sr-only"
                      checked={checked}
                      onChange={() => toggle(id)}
                    />
                    <span className={cn(
                      "grid size-5 shrink-0 place-items-center rounded border-2 transition-colors",
                      checked ? "border-primary bg-primary" : "border-border"
                    )}>
                      {checked && <CheckCircle2 className="size-3.5 text-primary-foreground" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{team.name}</span>
                      <span className="block text-[11px] text-muted-foreground">
                        {members} {members === 1 ? "طالب" : "طلاب"}
                      </span>
                    </span>
                  </label>
                )
              })}
            </div>
          )}

          <Button
            type="button"
            size="sm"
            disabled={pending || teams.length === 0}
            onClick={save}
            className="text-xs"
          >
            {pending ? <Loader2 className="size-3.5 animate-spin" /> : "حفظ الفرق المسؤولة"}
          </Button>
        </div>
      )}
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Main component
// ─────────────────────────────────────────────────────────────────────────────

// ─────────────────────────────────────────────────────────────────────────────
// Magazine-wide colors
// ─────────────────────────────────────────────────────────────────────────────

function MagazineColorsPanel({
  groupId,
  magazine,
  onDone,
}: {
  groupId:  string
  magazine: ApiMagazineData["magazine"]
  onDone:   () => Promise<void>
}) {
  const savedBackground = magazine.backgroundColor ?? null
  const savedText       = magazine.textColor ?? null
  const [background, setBackground] = useState(savedBackground ?? DEFAULT_BACKGROUND)
  const [text, setText]             = useState(savedText ?? DEFAULT_TEXT)
  const [pending, start]            = useTransition()
  const [err, setErr]               = useState("")
  const [saved, setSaved]           = useState("")

  const valid = HEX_COLOR.test(background) && HEX_COLOR.test(text)

  const applyPreset = (preset: (typeof APPEARANCE_PRESETS)[number]) => {
    setBackground(preset.backgroundColor)
    setText(preset.textColor)
    setErr("")
    setSaved("")
  }

  const persist = (
    backgroundColor: string | null,
    textColor: string | null,
    successMessage: string
  ) => {
    setErr("")
    setSaved("")
    start(async () => {
      const result = await updateMagazineAppearanceAction(groupId, {
        backgroundColor,
        textColor,
      })
      if (result.error) {
        setErr(result.error)
        return
      }
      setSaved(successMessage)
      await onDone()
    })
  }

  const save = () => {
    if (!valid) {
      setErr("استخدم لوناً بصيغة #RRGGBB")
      setSaved("")
      return
    }
    persist(background.toLowerCase(), text.toLowerCase(), "تم حفظ ألوان المجلة")
  }

  /** The notebook palette is the product default; persist it in one action. */
  const useDefaultPreset = () => {
    applyPreset(APPEARANCE_PRESETS[0])
    persist(
      DEFAULT_BACKGROUND.toLowerCase(),
      DEFAULT_TEXT.toLowerCase(),
      "تم اعتماد اللون الأساسي للمجلة"
    )
  }

  const clear = () => {
    persist(null, null, "عادت المجلة لألوان ثيمات الصفحات")
    setBackground(DEFAULT_BACKGROUND)
    setText(DEFAULT_TEXT)
  }

  return (
    <section
      aria-labelledby="magazine-colors-title"
      className="rounded-2xl border border-border/60 bg-card p-4 shadow-sm sm:p-5"
    >
      <div>
        <h3 id="magazine-colors-title" className="flex items-center gap-1.5 text-sm font-bold">
          <Palette className="size-4 text-primary" />
          ألوان المجلة
        </h3>
        <p className="mt-1 text-[11px] text-muted-foreground">
          لون الخلفية ولون الخط يطبقان على كل صفحات المجلة، ويغلبان على ثيم الصفحة.
        </p>
      </div>

      {err && <p role="alert" className="mt-2 text-xs text-destructive">{err}</p>}
      {saved && <p role="status" className="mt-2 text-xs font-medium text-emerald-600">{saved}</p>}

      <div className="mt-3 flex flex-wrap gap-2">
        {APPEARANCE_PRESETS.map(preset => {
          const isActive =
            preset.backgroundColor.toLowerCase() === background.toLowerCase() &&
            preset.textColor.toLowerCase() === text.toLowerCase()
          return (
            <button
              key={preset.label}
              type="button"
              onClick={() => applyPreset(preset)}
              aria-pressed={isActive}
              className={cn(
                "flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors",
                isActive
                  ? "border-primary/50 bg-primary/10 text-primary"
                  : "border-border/60 bg-card text-muted-foreground hover:bg-muted"
              )}
            >
              <span
                className="size-4 rounded-full border border-black/10 shadow-inner"
                style={{
                  background: `linear-gradient(135deg, ${preset.backgroundColor} 50%, ${preset.textColor} 50%)`,
                }}
              />
              {preset.label}
            </button>
          )
        })}
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <label className="space-y-1 text-[11px] font-medium text-muted-foreground">
          لون الخلفية
          <span className="flex items-center gap-2">
            <input
              type="color"
              value={valid ? background : DEFAULT_BACKGROUND}
              onChange={e => { setBackground(e.target.value); setErr(""); setSaved("") }}
              aria-label="لون خلفية المجلة"
              className="size-8 shrink-0 cursor-pointer rounded-lg border border-border/60 bg-transparent p-0.5"
            />
            <Input
              value={background}
              onChange={e => { setBackground(e.target.value); setErr(""); setSaved("") }}
              dir="ltr"
              maxLength={7}
              aria-label="كود لون الخلفية"
              className="h-8 font-mono text-xs"
            />
          </span>
        </label>

        <label className="space-y-1 text-[11px] font-medium text-muted-foreground">
          لون الخط
          <span className="flex items-center gap-2">
            <input
              type="color"
              value={valid ? text : DEFAULT_TEXT}
              onChange={e => { setText(e.target.value); setErr(""); setSaved("") }}
              aria-label="لون خط المجلة"
              className="size-8 shrink-0 cursor-pointer rounded-lg border border-border/60 bg-transparent p-0.5"
            />
            <Input
              value={text}
              onChange={e => { setText(e.target.value); setErr(""); setSaved("") }}
              dir="ltr"
              maxLength={7}
              aria-label="كود لون الخط"
              className="h-8 font-mono text-xs"
            />
          </span>
        </label>

        <div
          className="flex h-[58px] min-w-32 flex-col justify-center rounded-xl border px-3 text-center"
          style={{
            backgroundColor: valid ? background : DEFAULT_BACKGROUND,
            color: valid ? text : DEFAULT_TEXT,
            borderColor: valid ? text : DEFAULT_TEXT,
          }}
          aria-hidden
        >
          <p className="font-display text-sm font-bold leading-tight">معاينة الألوان</p>
          <p className="mt-0.5 text-[10px] opacity-70">نص تجريبي للمجلة</p>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Button
          type="button"
          size="sm"
          onClick={save}
          disabled={pending}
          className="gap-1.5 text-xs"
        >
          {pending ? <Loader2 className="size-3.5 animate-spin" /> : <Palette className="size-3.5" />}
          حفظ ألوان المجلة
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={useDefaultPreset}
          disabled={pending}
          className="gap-1.5 text-xs"
        >
          <Sparkles className="size-3.5" />
          اجعل «الأساسي» هو اللون المعتمد
        </Button>
        {(savedBackground || savedText) && (
          <button
            type="button"
            onClick={clear}
            disabled={pending}
            className="ms-auto rounded-lg px-2 py-1 text-[11px] text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-40"
          >
            استخدام ثيمات الصفحات
          </button>
        )}
      </div>
    </section>
  )
}

export function MagazineEditorClient({ groupId, data, groupTeams, isTeacher, onRefresh }: Props) {
  const [pubPending, startPub]    = useTransition()
  const [addPending, startAdd]    = useTransition()
  const [pubErr, setPubErr]       = useState("")
  const [addErr, setAddErr]       = useState("")

  const togglePublish = () => {
    setPubErr("")
    startPub(async () => {
      const r = await setMagazinePublishedAction(groupId, !data.magazine.isPublished)
      if (r.error) setPubErr(r.error)
      else await onRefresh()
    })
  }

  const addPage = () => {
    setAddErr("")
    startAdd(async () => {
      const r = await addMagazinePageAction(groupId)
      if (r.error) setAddErr(r.error)
      else await onRefresh()
    })
  }

  const editorTeamIds = data.editors.map(e => e._id)

  return (
    <div className="mx-auto max-w-3xl space-y-5 p-4 sm:p-6">

      {/* Studio header */}
      <div className="rounded-2xl border border-border/60 bg-gradient-to-br from-primary/5 via-card to-accent/5 p-4 shadow-sm sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-accent">استوديو المجلة</p>
            <h2 className="mt-0.5 font-display text-xl font-bold text-heading">اصنع مجلتك</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              {data.pages.length} صفحة — تحكم في الثيم، حجم الصور، وحجم الخط
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className={cn(
              "flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold",
              data.magazine.isPublished
                ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400"
                : "bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400"
            )}>
              {data.magazine.isPublished ? <Eye className="size-3.5" /> : <EyeOff className="size-3.5" />}
              {data.magazine.isPublished ? "منشورة" : "مسودة"}
            </span>
            {isTeacher && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={pubPending}
                onClick={togglePublish}
                className={cn(
                  "gap-1.5 text-xs",
                  data.magazine.isPublished
                    ? "border-amber-300 text-amber-700 hover:bg-amber-50 dark:border-amber-700 dark:text-amber-400"
                    : "border-emerald-300 text-emerald-700 hover:bg-emerald-50 dark:border-emerald-700 dark:text-emerald-400"
                )}
              >
                {pubPending
                  ? <Loader2 className="size-3.5 animate-spin" />
                  : data.magazine.isPublished ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />
                }
                {data.magazine.isPublished ? "إخفاء" : "نشر"}
              </Button>
            )}
          </div>
        </div>
        {pubErr && <p role="alert" className="mt-2 text-xs text-destructive">{pubErr}</p>}
      </div>

      <MagazineColorsPanel groupId={groupId} magazine={data.magazine} onDone={onRefresh} />

      {/* Editors panel (teacher only) */}
      {isTeacher && (
        <EditorsPanel
          groupId={groupId}
          currentTeamIds={editorTeamIds}
          teams={groupTeams}
          onRefresh={onRefresh}
        />
      )}

      {/* Pages */}
      {data.pages.length === 0 && (
        <div className="rounded-2xl border border-dashed border-border/60 bg-muted/20 p-10 text-center">
          <BookOpen className="mx-auto mb-3 size-8 text-muted-foreground/40" />
          <p className="text-sm font-medium">لا توجد صفحات بعد</p>
          <p className="mt-1 text-xs text-muted-foreground">أضف صفحة ثم ابدأ بإضافة النصوص والصور</p>
        </div>
      )}
      {data.pages.map(page => (
        <PageSection
          key={page._id}
          page={page}
          groupId={groupId}
          pages={data.pages}
          magazine={data.magazine}
          onRefresh={onRefresh}
        />
      ))}

      {/* Add page */}
      {addErr && (
        <p role="alert" className="text-center text-xs text-destructive">{addErr}</p>
      )}
      <Button
        type="button"
        variant="outline"
        className="w-full gap-2 border-dashed"
        disabled={addPending}
        onClick={addPage}
      >
        {addPending ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}
        إضافة صفحة جديدة
      </Button>
    </div>
  )
}
