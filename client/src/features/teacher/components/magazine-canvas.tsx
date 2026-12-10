"use client"

import { useEffect, useRef, useState } from "react"
import { Rnd } from "react-rnd"
import { GripVertical, LayoutGrid, Loader2, RotateCcw, Save } from "lucide-react"
import { cn } from "@/shared/lib/tailwind-cn"
import { Button } from "@/shared/components/ui/button"
import {
  updateBlockPositionsAction,
  type BlockPositionUpdate,
} from "@/features/teacher/actions/magazine.action"
import type { ApiMagazineBlock } from "@/shared/types/api"

/**
 * Reference canvas used for persisted positions. Blocks store canvasX/Y as a
 * percentage of the canvas width/height, canvasW as a percentage of the width
 * and canvasH in pixels of this reference height. Everything scales down to the
 * real page size, so the editor preview and the reader always agree.
 */
export const CANVAS_REF_WIDTH = 794
export const CANVAS_REF_HEIGHT = 1123

export interface CanvasRect {
  x:        number
  y:        number
  w:        number
  h:        number
  z:        number
  rotation: number
}

const BLOCK_LABEL: Record<ApiMagazineBlock["kind"], string> = {
  text:  "نص",
  image: "صورة",
  video: "فيديو",
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function round(value: number, digits = 1): number {
  const factor = 10 ** digits
  return Math.round(value * factor) / factor
}

/** Resolve a block's rectangle, tolerating blocks created before canvas mode. */
export function resolveCanvasRect(block: ApiMagazineBlock, index: number): CanvasRect {
  const fallbackY = Math.min(82, 6 + (index % 8) * 10)
  return {
    x:        clamp(block.canvasX ?? 6, 0, 90),
    y:        clamp(block.canvasY ?? fallbackY, 0, 90),
    w:        clamp(block.canvasW ?? (block.kind === "text" ? 84 : 68), 5, 100),
    h:        clamp(block.canvasH ?? (block.kind === "text" ? 170 : 280), 20, CANVAS_REF_HEIGHT),
    z:        clamp(block.zIndex ?? index + 1, 1, 100),
    rotation: clamp(block.rotation ?? 0, -45, 45),
  }
}

function rotationStyle(rotation: number): React.CSSProperties | undefined {
  return rotation ? { transform: `rotate(${rotation}deg)` } : undefined
}

/** Font size relative to the reference canvas with a readable mobile floor. */
export function canvasFontSize(px: number): string {
  const minPx = Math.max(12, Math.round(px * 0.72))
  const maxPx = Math.round(px * 1.25)
  return `clamp(${minPx}px, ${(px / CANVAS_REF_WIDTH) * 100}cqw, ${maxPx}px)`
}

// ─────────────────────────────────────────────────────────────────────────────
// Read-only canvas (reader)
// ─────────────────────────────────────────────────────────────────────────────

export function MagazineCanvasView({
  blocks,
  renderBlock,
  className,
}: {
  blocks:      ApiMagazineBlock[]
  renderBlock: (block: ApiMagazineBlock) => React.ReactNode
  className?:  string
}) {
  return (
    <div
      className={cn("relative h-full w-full", className)}
      style={{
        containerType: "inline-size",
      }}
    >
      {blocks.map((block, index) => {
        const rect = resolveCanvasRect(block, index)
        return (
          <div
            key={block._id}
            className="absolute"
            style={{
              left:   `${rect.x}%`,
              top:    `${rect.y}%`,
              width:  `${rect.w}%`,
              height: `${(rect.h / CANVAS_REF_HEIGHT) * 100}%`,
              zIndex: rect.z,
            }}
          >
            <div className="h-full w-full" style={rotationStyle(rect.rotation)}>
              {renderBlock(block)}
            </div>
          </div>
        )
      })}
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Editable canvas (editor)
// ─────────────────────────────────────────────────────────────────────────────

const CORNER_HANDLE = {
  width:        14,
  height:       14,
  borderRadius: 4,
  border:       "2px solid var(--color-background, #fff)",
  background:   "var(--color-primary, #2563eb)",
  opacity:      0.85,
} as const

export function MagazineCanvasEditor({
  groupId,
  blocks,
  renderBlock,
  backgroundColor,
  textColor,
  className,
  onSaved,
}: {
  groupId:          string
  blocks:           ApiMagazineBlock[]
  renderBlock:      (block: ApiMagazineBlock) => React.ReactNode
  backgroundColor?: string | null
  textColor?:       string | null
  className?:       string
  onSaved?:         () => Promise<void> | void
}) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ width: 0, height: 0 })
  const [overrides, setOverrides] = useState<Record<string, CanvasRect>>({})
  const [err, setErr] = useState("")
  const [saving, setSaving] = useState(false)
  const [savedCount, setSavedCount] = useState(0)

  useEffect(() => {
    const element = containerRef.current
    if (!element) return

    const measure = () => {
      setSize({ width: element.clientWidth, height: element.clientHeight })
    }
    measure()

    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  /** Keep the move local until the editor presses "حفظ المواضع". */
  const stage = (block: ApiMagazineBlock, rect: CanvasRect) => {
    setOverrides(prev => ({ ...prev, [block._id]: rect }))
    setErr("")
    setSavedCount(0)
  }

  const dirtyCount = Object.keys(overrides).length

  const saveAll = async () => {
    if (dirtyCount === 0 || saving) return
    setSaving(true)
    setErr("")

    const positions: BlockPositionUpdate[] = Object.entries(overrides).map(([blockId, rect]) => ({
      blockId,
      canvasX:  round(rect.x),
      canvasY:  round(rect.y),
      canvasW:  round(rect.w),
      canvasH:  Math.round(rect.h),
      zIndex:   Math.round(rect.z),
      rotation: round(rect.rotation),
    }))

    const result = await updateBlockPositionsAction(groupId, positions)
    if (result.error) {
      setErr(result.error)
      setSaving(false)
      return
    }

    // Wait for the refreshed server data before dropping local overrides so
    // the blocks do not snap back to their old spots for a frame.
    await onSaved?.()
    setOverrides({})
    setSavedCount(positions.length)
    setSaving(false)
  }

  const discard = () => {
    setOverrides({})
    setErr("")
    setSavedCount(0)
  }

  /**
   * Stack every element in one neat column, keeping natural heights (measuring
   * text blocks from the DOM so they fit their content) and only scaling down
   * if the combined elements exceed the page height.
   */
  const autoArrange = () => {
    if (blocks.length === 0 || saving) return

    const topPct    = 5
    const bottomPct = 95
    const marginX   = 5
    const gapPx     = 14
    const topPx     = (topPct / 100) * CANVAS_REF_HEIGHT
    const bottomPx  = (bottomPct / 100) * CANVAS_REF_HEIGHT
    const available = bottomPx - topPx - gapPx * Math.max(0, blocks.length - 1)
    const currentScale = size.width > 0 ? size.width / CANVAS_REF_WIDTH : 1

    const naturalHeights = blocks.map((block, index) => {
      const rect = overrides[block._id] ?? resolveCanvasRect(block, index)
      if (block.kind === "text" && containerRef.current && currentScale > 0) {
        const el = containerRef.current.querySelector<HTMLElement>(
          `[data-canvas-text-id="${block._id}"]`
        )
        if (el) {
          const measuredRefPx = Math.ceil(el.scrollHeight / currentScale) + 34
          return clamp(measuredRefPx, 44, CANVAS_REF_HEIGHT * 0.85)
        }
      }
      return Math.max(44, rect.h)
    })

    const totalNatural = naturalHeights.reduce((sum, h) => sum + h, 0)
    const fitScale = totalNatural > available && totalNatural > 0 ? available / totalNatural : 1

    let cursor = topPx
    const arranged: Record<string, CanvasRect> = {}
    blocks.forEach((block, index) => {
      const rect = overrides[block._id] ?? resolveCanvasRect(block, index)
      const height = Math.max(40, Math.round(naturalHeights[index] * fitScale))
      const width = block.kind === "text" ? clamp(rect.w, 20, 90) : 90
      arranged[block._id] = {
        x:        marginX,
        y:        round((cursor / CANVAS_REF_HEIGHT) * 100),
        w:        width,
        h:        height,
        z:        index + 1,
        rotation: 0,
      }
      cursor += height + gapPx
    })

    setOverrides(arranged)
    setErr("")
    setSavedCount(0)
  }

  const ready = size.width > 0 && size.height > 0
  const scale = ready ? size.width / CANVAS_REF_WIDTH : 1

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/60 bg-card px-3 py-2">
        <div className="min-w-0">
          <p className="text-[11px] font-medium text-foreground">التحرير الحر — اسحب العناصر</p>
          <p className="text-[11px] text-muted-foreground">
            حرّك من الشريط العلوي وغيّر الحجم من الزوايا، ثم اضغط «حفظ المواضع».
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={autoArrange}
            disabled={blocks.length === 0 || saving}
            className="h-7 gap-1 px-2 text-[11px]"
            title="رتّب العناصر في عمود مرتب ثم احفظ المواضع"
          >
            <LayoutGrid className="size-3" />
            ترتيب تلقائي
          </Button>
          {savedCount > 0 && dirtyCount === 0 && (
            <span className="text-[11px] font-medium text-emerald-600">
              تم حفظ {savedCount} عنصر
            </span>
          )}
          {dirtyCount > 0 && (
            <>
              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:bg-amber-950/40 dark:text-amber-400">
                {dirtyCount} تغيير غير محفوظ
              </span>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={discard}
                disabled={saving}
                className="h-7 gap-1 px-2 text-[11px]"
              >
                <RotateCcw className="size-3" />
                تراجع
              </Button>
            </>
          )}
          <Button
            type="button"
            size="sm"
            onClick={saveAll}
            disabled={dirtyCount === 0 || saving}
            className="h-7 gap-1 px-2.5 text-[11px]"
          >
            {saving ? <Loader2 className="size-3 animate-spin" /> : <Save className="size-3" />}
            حفظ المواضع
          </Button>
        </div>
      </div>

      {err && <p role="alert" className="text-xs text-destructive">{err}</p>}

      <div
        ref={containerRef}
        className={cn(
          "relative w-full overflow-hidden rounded-xl border border-dashed border-primary/30 bg-muted/20",
          className
        )}
        style={{
          aspectRatio:   `${CANVAS_REF_WIDTH} / ${CANVAS_REF_HEIGHT}`,
          containerType: "inline-size",
          backgroundColor: backgroundColor || undefined,
          color:           textColor || undefined,
        }}
      >
        {/* Reference grid so alignment is easy to judge */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-40"
          style={{
            backgroundImage:
              "linear-gradient(to right, rgba(99,102,241,0.16) 1px, transparent 1px), linear-gradient(to bottom, rgba(99,102,241,0.16) 1px, transparent 1px)",
            backgroundSize: "10% 7.07%",
          }}
        />

        {blocks.length === 0 && (
          <div className="absolute inset-0 grid place-items-center p-6 text-center">
            <div className="rounded-xl border border-dashed border-border/70 bg-card/80 px-4 py-3">
              <p className="text-xs font-medium text-foreground">الصفحة فارغة</p>
              <p className="mt-1 text-[11px] text-muted-foreground">
                أضف نصاً أو صورة أو فيديو من الزر بالأسفل، ثم اسحبه هنا.
              </p>
            </div>
          </div>
        )}

        {ready && blocks.map((block, index) => {
          const rect = overrides[block._id] ?? resolveCanvasRect(block, index)
          const pxWidth  = Math.min(size.width,  Math.max(32, (rect.w / 100) * size.width))
          const pxHeight = Math.min(size.height, Math.max(24, rect.h * scale))
          const pxX      = Math.min((rect.x / 100) * size.width,  Math.max(0, size.width  - pxWidth))
          const pxY      = Math.min((rect.y / 100) * size.height, Math.max(0, size.height - pxHeight))

          return (
            <Rnd
              key={block._id}
              bounds="parent"
              dragHandleClassName="magazine-drag-handle"
              position={{ x: pxX, y: pxY }}
              size={{ width: pxWidth, height: pxHeight }}
              minWidth={Math.max(32, size.width * 0.05)}
              minHeight={Math.max(24, 20 * scale)}
              maxWidth={size.width}
              maxHeight={size.height}
              resizeHandleStyles={{
                bottomRight: CORNER_HANDLE,
                bottomLeft:  CORNER_HANDLE,
                topRight:    CORNER_HANDLE,
                topLeft:     CORNER_HANDLE,
              }}
              onDragStop={(_, data) => stage(block, {
                ...rect,
                x: clamp((data.x / size.width) * 100, 0, 90),
                y: clamp((data.y / size.height) * 100, 0, 90),
              })}
              onResizeStop={(_, __, element, ___, position) => stage(block, {
                ...rect,
                x: clamp((position.x / size.width) * 100, 0, 90),
                y: clamp((position.y / size.height) * 100, 0, 90),
                w: clamp((element.offsetWidth / size.width) * 100, 5, 100),
                h: clamp(element.offsetHeight / scale, 20, 1200),
              })}
              style={{ zIndex: rect.z }}
              className="group"
            >
              <div
                className={cn(
                  "relative h-full w-full overflow-hidden rounded-lg border shadow-sm transition-shadow",
                  backgroundColor ? "bg-transparent" : "bg-card/95",
                  overrides[block._id]
                    ? "border-amber-400 ring-2 ring-amber-200/60"
                    : "border-border/70 group-hover:border-primary/50"
                )}
                style={rotationStyle(rect.rotation)}
              >
                <div className="magazine-drag-handle flex h-6 cursor-move items-center gap-1 border-b border-border/50 bg-primary/10 px-2 text-[10px] font-semibold text-primary">
                  <GripVertical className="size-3 shrink-0" />
                  <span className="truncate">{BLOCK_LABEL[block.kind]}</span>
                  {overrides[block._id] && (
                    <span className="ms-auto size-1.5 shrink-0 rounded-full bg-amber-500" aria-label="تغيير غير محفوظ" />
                  )}
                </div>
                <div className="h-[calc(100%-1.5rem)] w-full overflow-hidden p-1.5">
                  <div data-canvas-text-id={block.kind === "text" ? block._id : undefined} className="w-full">
                    {renderBlock(block)}
                  </div>
                </div>
              </div>
            </Rnd>
          )
        })}
      </div>
    </div>
  )
}
