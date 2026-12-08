"use client"

import { useEffect, useRef, useState, useTransition } from "react"
import { Rnd } from "react-rnd"
import { GripVertical, Loader2 } from "lucide-react"
import { cn } from "@/shared/lib/tailwind-cn"
import {
  updateBlockPositionAction,
  type BlockPosition,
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

/** Font size relative to the reference canvas so text scales with the page. */
export function canvasFontSize(px: number): string {
  return `${(px / CANVAS_REF_WIDTH) * 100}cqw`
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
      className={cn("relative w-full", className)}
      style={{
        aspectRatio:   `${CANVAS_REF_WIDTH} / ${CANVAS_REF_HEIGHT}`,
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
  className,
  onSaved,
}: {
  groupId:     string
  blocks:      ApiMagazineBlock[]
  renderBlock: (block: ApiMagazineBlock) => React.ReactNode
  className?:  string
  onSaved?:    () => void
}) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ width: 0, height: 0 })
  const [overrides, setOverrides] = useState<Record<string, CanvasRect>>({})
  const [err, setErr] = useState("")
  const [savingId, setSavingId] = useState<string | null>(null)
  const [, startSave] = useTransition()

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

  const persist = (block: ApiMagazineBlock, rect: CanvasRect) => {
    setOverrides(prev => ({ ...prev, [block._id]: rect }))
    setErr("")
    setSavingId(block._id)

    const dto: BlockPosition = {
      canvasX:  round(rect.x),
      canvasY:  round(rect.y),
      canvasW:  round(rect.w),
      canvasH:  Math.round(rect.h),
      zIndex:   Math.round(rect.z),
      rotation: round(rect.rotation),
    }

    startSave(async () => {
      const result = await updateBlockPositionAction(groupId, block._id, dto)
      if (result.error) {
        setErr(result.error)
      } else {
        onSaved?.()
      }
      setSavingId(current => current === block._id ? null : current)
    })
  }

  const ready = size.width > 0 && size.height > 0
  const scale = ready ? size.width / CANVAS_REF_WIDTH : 1

  return (
    <div className="space-y-1.5">
      <p className="text-[11px] text-muted-foreground">
        اسحب العنصر من الشريط العلوي لتحريكه، ومن الزوايا لتغيير حجمه.
      </p>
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
              onDragStop={(_, data) => persist(block, {
                ...rect,
                x: clamp((data.x / size.width) * 100, 0, 90),
                y: clamp((data.y / size.height) * 100, 0, 90),
              })}
              onResizeStop={(_, __, element, ___, position) => persist(block, {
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
                  "relative h-full w-full overflow-hidden rounded-lg border bg-card/95 shadow-sm transition-shadow",
                  savingId === block._id
                    ? "border-primary/60 ring-2 ring-primary/20"
                    : "border-border/70 group-hover:border-primary/50"
                )}
                style={rotationStyle(rect.rotation)}
              >
                <div className="magazine-drag-handle flex h-6 cursor-move items-center gap-1 border-b border-border/50 bg-primary/10 px-2 text-[10px] font-semibold text-primary">
                  <GripVertical className="size-3 shrink-0" />
                  <span className="truncate">{BLOCK_LABEL[block.kind]}</span>
                  {savingId === block._id && (
                    <Loader2 className="ms-auto size-3 shrink-0 animate-spin" />
                  )}
                </div>
                <div className="h-[calc(100%-1.5rem)] w-full overflow-hidden p-1.5">
                  {renderBlock(block)}
                </div>
              </div>
            </Rnd>
          )
        })}
      </div>
    </div>
  )
}
