"use client"

import { useState, useTransition, useRef } from "react"
import Image from "next/image"
import {
  Plus, Trash2, ChevronUp, ChevronDown, Eye, EyeOff,
  FileText, ImageIcon, Video, Users, CheckCircle2,
  BookOpen, X, GripVertical, Loader2,
} from "lucide-react"
import { Button }   from "@/shared/components/ui/button"
import { Input }    from "@/shared/components/ui/input"
import { Label }    from "@/shared/components/ui/label"
import { cn }       from "@/shared/lib/tailwind-cn"
import type {
  ApiMagazineData, ApiMagazinePage, ApiMagazineBlock, ApiUser,
} from "@/shared/types/api"
import {
  setMagazinePublishedAction,
  setMagazineEditorsAction,
  addMagazinePageAction,
  deleteMagazinePageAction,
  reorderMagazinePagesAction,
  addTextBlockAction,
  addImageBlockAction,
  addYoutubeVideoBlockAction,
  deleteBlockAction,
  reorderBlocksAction,
  updateTextBlockAction,
  addVideoFileBlockAction,
} from "@/features/teacher/actions/magazine.action"

// ─────────────────────────────────────────────────────────────────────────────
// Props
// ─────────────────────────────────────────────────────────────────────────────

interface Props {
  groupId:        string
  data:           ApiMagazineData
  groupStudents:  Pick<ApiUser, "_id" | "id" | "name" | "avatarUrl">[]
  isTeacher:      boolean
  onRefresh:      () => Promise<void>
}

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
// Block renderer (read mode inside editor)
// ─────────────────────────────────────────────────────────────────────────────

function BlockPreview({ block }: { block: ApiMagazineBlock }) {
  if (block.kind === "text") {
    return (
      <div className="space-y-1">
        {block.title && <p className="text-sm font-bold">{block.title}</p>}
        <p className="text-sm text-muted-foreground whitespace-pre-wrap leading-relaxed">
          {block.content}
        </p>
      </div>
    )
  }
  if (block.kind === "image" && block.publicUrl) {
    return (
      <div className="relative w-full overflow-hidden rounded-xl">
        <Image
          src={block.publicUrl}
          alt={block.alt ?? "صورة"}
          width={600}
          height={400}
          className="w-full h-auto object-cover rounded-xl max-h-64"
        />
        {block.alt && (
          <p className="mt-1 text-xs text-center text-muted-foreground">{block.alt}</p>
        )}
      </div>
    )
  }
  if (block.kind === "video") {
    if (block.youtubeUrl) {
      return (
        <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-black">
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
          className="w-full rounded-xl max-h-64 bg-black"
          aria-label={block.alt ?? "فيديو"}
        />
      )
    }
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
  const fileRef               = useRef<HTMLInputElement>(null)

  const reset = () => {
    setMode("pick"); setErr(""); setTitle(""); setContent(""); setAlt(""); setYtUrl("")
  }

  const submitText = () => {
    if (!content.trim()) return setErr("المحتوى مطلوب")
    start(async () => {
      const r = await addTextBlockAction(groupId, pageId, { title: title || undefined, content })
      if (r.error) setErr(r.error)
      else { reset(); await onDone() }
    })
  }

  const submitImage = () => {
    const file = fileRef.current?.files?.[0]
    if (!file) return setErr("اختر صورة")
    if (!alt.trim()) return setErr("النص البديل (alt) مطلوب")
    const fd = new FormData()
    fd.append("file", file)
    fd.append("alt", alt)
    start(async () => {
      const r = await addImageBlockAction(groupId, pageId, fd)
      if (r.error) setErr(r.error)
      else { reset(); await onDone() }
    })
  }

  const submitYoutube = () => {
    if (!ytUrl.trim()) return setErr("رابط YouTube مطلوب")
    start(async () => {
      const r = await addYoutubeVideoBlockAction(groupId, pageId, ytUrl, alt || undefined)
      if (r.error) setErr(r.error)
      else { reset(); await onDone() }
    })
  }

  const submitVideoFile = () => {
    const file = fileRef.current?.files?.[0]
    if (!file) return setErr("اختر ملف فيديو")
    const fd = new FormData()
    fd.append("file", file)
    if (alt) fd.append("alt", alt)
    start(async () => {
      const r = await addVideoFileBlockAction(groupId, pageId, fd)
      if (r.error) setErr(r.error)
      else { reset(); await onDone() }
    })
  }

  return (
    <div className="rounded-xl border border-dashed border-border/70 bg-muted/20 p-4 space-y-3">
      {mode === "pick" && (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setMode("text")}
            className="flex items-center gap-2 rounded-lg border border-border/60 bg-card px-3 py-2 text-xs font-medium hover:bg-muted transition-colors"
          >
            <FileText className="size-3.5 text-primary" /> نص
          </button>
          <button
            type="button"
            onClick={() => setMode("image")}
            className="flex items-center gap-2 rounded-lg border border-border/60 bg-card px-3 py-2 text-xs font-medium hover:bg-muted transition-colors"
          >
            <ImageIcon className="size-3.5 text-emerald-500" /> صورة
          </button>
          <button
            type="button"
            onClick={() => setMode("youtube")}
            className="flex items-center gap-2 rounded-lg border border-border/60 bg-card px-3 py-2 text-xs font-medium hover:bg-muted transition-colors"
          >
            <Video className="size-3.5 text-rose-500" /> يوتيوب
          </button>
          <button
            type="button"
            onClick={() => setMode("video")}
            className="flex items-center gap-2 rounded-lg border border-border/60 bg-card px-3 py-2 text-xs font-medium hover:bg-muted transition-colors"
          >
            <Video className="size-3.5 text-amber-500" /> فيديو ملف
          </button>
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
                className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring resize-none"
              />
            </>
          )}

          {mode === "image" && (
            <>
              <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="text-xs" />
              <Input
                placeholder="نص بديل (alt) *"
                value={alt}
                onChange={e => setAlt(e.target.value)}
                className="h-8 text-sm"
              />
            </>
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
            <>
              <input ref={fileRef} type="file" accept="video/mp4,video/webm" className="text-xs" />
              <Input
                placeholder="وصف (اختياري)"
                value={alt}
                onChange={e => setAlt(e.target.value)}
                className="h-8 text-sm"
              />
            </>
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
  const [editTitle, setEditTitle] = useState(block.title ?? "")
  const [editContent, setEditContent] = useState(block.content ?? "")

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
  const saveEdit = () => {
    start(async () => {
      await updateTextBlockAction(groupId, block._id, { title: editTitle || null, content: editContent })
      setEditing(false)
      await onRefresh()
    })
  }

  const kindIcon = block.kind === "text" ? <FileText className="size-3.5 text-primary" />
                 : block.kind === "image" ? <ImageIcon className="size-3.5 text-emerald-500" />
                 : <Video className="size-3.5 text-rose-500" />

  return (
    <div className="rounded-xl border border-border/50 bg-card shadow-sm overflow-hidden">
      {/* Header */}
      <div className="flex items-center gap-2 border-b border-border/40 bg-muted/30 px-3 py-1.5">
        <GripVertical className="size-3.5 text-muted-foreground/50 cursor-grab" />
        {kindIcon}
        <span className="text-xs text-muted-foreground capitalize">{block.kind}</span>
        <span className="ms-auto flex items-center gap-1">
          {block.kind === "text" && (
            <button
              type="button"
              onClick={() => setEditing(!editing)}
              className="rounded p-1 text-xs text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
            >
              {editing ? "إلغاء" : "تعديل"}
            </button>
          )}
          <button
            type="button"
            onClick={moveUp}
            disabled={pending || index === 0}
            className="rounded p-1 text-muted-foreground hover:text-foreground hover:bg-muted transition-colors disabled:opacity-30"
          >
            <ChevronUp className="size-3.5" />
          </button>
          <button
            type="button"
            onClick={moveDown}
            disabled={pending || index === blocks.length - 1}
            className="rounded p-1 text-muted-foreground hover:text-foreground hover:bg-muted transition-colors disabled:opacity-30"
          >
            <ChevronDown className="size-3.5" />
          </button>
          <button
            type="button"
            onClick={del}
            disabled={pending}
            className="rounded p-1 text-destructive hover:bg-destructive/10 transition-colors disabled:opacity-30"
          >
            <Trash2 className="size-3.5" />
          </button>
        </span>
      </div>

      {/* Content */}
      <div className="p-3">
        {editing && block.kind === "text" ? (
          <div className="space-y-2">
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
              className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring resize-none"
            />
            <Button
              type="button"
              size="sm"
              disabled={pending}
              onClick={saveEdit}
              className="text-xs"
            >
              {pending ? <Loader2 className="size-3.5 animate-spin" /> : "حفظ"}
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
// Page accordion section
// ─────────────────────────────────────────────────────────────────────────────

function PageSection({
  page, groupId, pages, onRefresh,
}: {
  page:      ApiMagazinePage
  groupId:   string
  pages:     ApiMagazinePage[]
  onRefresh: () => Promise<void>
}) {
  const [open, setOpen]       = useState(true)
  const [addOpen, setAddOpen] = useState(false)
  const [pending, start]      = useTransition()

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

  return (
    <div className="rounded-2xl border border-border/60 bg-card shadow-sm overflow-hidden">
      {/* Page header */}
      <div className="flex items-center gap-2 bg-muted/40 px-4 py-2.5 cursor-pointer select-none"
           onClick={() => setOpen(o => !o)}>
        <BookOpen className="size-4 text-primary shrink-0" />
        <span className="text-sm font-bold flex-1">صفحة {page.order}</span>
        <span className="text-xs text-muted-foreground">{page.blocks.length} بلوك</span>
        <div className="flex items-center gap-1" onClick={e => e.stopPropagation()}>
          <button
            type="button"
            onClick={moveUp}
            disabled={pending || index === 0}
            className="rounded p-1 text-muted-foreground hover:text-foreground hover:bg-muted disabled:opacity-30"
          >
            <ChevronUp className="size-3.5" />
          </button>
          <button
            type="button"
            onClick={moveDown}
            disabled={pending || index === pages.length - 1}
            className="rounded p-1 text-muted-foreground hover:text-foreground hover:bg-muted disabled:opacity-30"
          >
            <ChevronDown className="size-3.5" />
          </button>
          <button
            type="button"
            onClick={del}
            disabled={pending}
            className="rounded p-1 text-destructive hover:bg-destructive/10 disabled:opacity-30"
          >
            <Trash2 className="size-3.5" />
          </button>
        </div>
        <ChevronDown className={cn("size-4 text-muted-foreground transition-transform", open && "rotate-180")} />
      </div>

      {/* Blocks */}
      {open && (
        <div className="p-4 space-y-3">
          {page.blocks.length === 0 && (
            <p className="text-xs text-muted-foreground text-center py-4">
              هذه الصفحة فارغة — أضف بلوكاً أدناه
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
          {addOpen
            ? <AddBlockPanel groupId={groupId} pageId={page._id} onDone={async () => { setAddOpen(false); await onRefresh() }} />
            : (
              <button
                type="button"
                onClick={() => setAddOpen(true)}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-border/70 py-3 text-xs text-muted-foreground hover:bg-muted/30 transition-colors"
              >
                <Plus className="size-3.5" /> إضافة بلوك
              </button>
            )
          }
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
  currentEditorIds,
  students,
  onRefresh,
}: {
  groupId:          string
  currentEditorIds: string[]
  students:         Props["groupStudents"]
  onRefresh:        () => Promise<void>
}) {
  const [open, setOpen]       = useState(false)
  const [selected, setSelected] = useState<string[]>(currentEditorIds)
  const [pending, start]      = useTransition()
  const [err, setErr]         = useState("")

  const toggle = (id: string) => {
    setSelected(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id])
  }

  const save = () => {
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
        <span className="text-sm font-bold flex-1 text-start">مسؤولو المجلة ({currentEditorIds.length})</span>
        <ChevronDown className={cn("size-4 text-muted-foreground transition-transform", open && "rotate-180")} />
      </button>

      {open && (
        <div className="border-t border-border/40 p-4 space-y-3">
          {err && <p className="text-xs text-destructive">{err}</p>}
          <p className="text-xs text-muted-foreground">
            اختر الطلاب الذين يستطيعون تعديل المجلة والمشاركة في الشات
          </p>
          <div className="max-h-48 overflow-y-auto space-y-1">
            {students.map(s => {
              const id   = s._id ?? s.id ?? ""
              const checked = selected.includes(id)
              return (
                <label
                  key={id}
                  className={cn(
                    "flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 transition-colors",
                    checked ? "bg-primary/10 border border-primary/30" : "hover:bg-muted/50 border border-transparent"
                  )}
                >
                  <input
                    type="checkbox"
                    className="sr-only"
                    checked={checked}
                    onChange={() => toggle(id)}
                  />
                  <span className={cn(
                    "grid size-5 place-items-center rounded border-2 transition-colors shrink-0",
                    checked ? "bg-primary border-primary" : "border-border"
                  )}>
                    {checked && <CheckCircle2 className="size-3.5 text-primary-foreground" />}
                  </span>
                  <span className="text-sm">{s.name}</span>
                </label>
              )
            })}
          </div>
          <Button
            type="button"
            size="sm"
            disabled={pending}
            onClick={save}
            className="text-xs"
          >
            {pending ? <Loader2 className="size-3.5 animate-spin" /> : "حفظ المسؤولين"}
          </Button>
        </div>
      )}
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Main component
// ─────────────────────────────────────────────────────────────────────────────

export function MagazineEditorClient({ groupId, data, groupStudents, isTeacher, onRefresh }: Props) {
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

  const editorIds = data.editors.map(e => {
    const s = e.student
    return s._id ?? s.id ?? ""
  })

  return (
    <div className="p-4 sm:p-6 space-y-5 max-w-2xl mx-auto">

      {/* Status bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/60 bg-card p-4 shadow-sm">
        <div className="flex items-center gap-3">
          <span className={cn(
            "flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold",
            data.magazine.isPublished
              ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400"
              : "bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400"
          )}>
            {data.magazine.isPublished ? <Eye className="size-3.5" /> : <EyeOff className="size-3.5" />}
            {data.magazine.isPublished ? "منشورة" : "مسودة"}
          </span>
          <span className="text-sm text-muted-foreground">{data.pages.length} صفحة</span>
        </div>
        {isTeacher && (
          <div className="flex items-center gap-2">
            {pubErr && <span className="text-xs text-destructive">{pubErr}</span>}
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={pubPending}
              onClick={togglePublish}
              className={cn(
                "text-xs gap-1.5",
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
          </div>
        )}
      </div>

      {/* Editors panel (teacher only) */}
      {isTeacher && (
        <EditorsPanel
          groupId={groupId}
          currentEditorIds={editorIds}
          students={groupStudents}
          onRefresh={onRefresh}
        />
      )}

      {/* Pages */}
      {data.pages.length === 0 && (
        <div className="rounded-2xl border border-dashed border-border/60 bg-muted/20 p-10 text-center">
          <BookOpen className="mx-auto mb-3 size-8 text-muted-foreground/40" />
          <p className="text-sm text-muted-foreground">لا توجد صفحات بعد</p>
        </div>
      )}
      {data.pages.map(page => (
        <PageSection
          key={page._id}
          page={page}
          groupId={groupId}
          pages={data.pages}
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
