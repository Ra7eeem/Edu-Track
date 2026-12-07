"use client"

/**
 * Simplified attendance-points settings UI.
 *
 * Instead of exposing the low-level rules system, the teacher sees a table:
 *
 *  حالة الحضور                   │  النقاط
 * ──────────────────────────────────────────
 *  الكل حاضر (حضور كامل)         │  [3] ▲▼
 *  3 حاضرين (من فريق > 3)         │  [2] ▲▼
 *  2 حاضرين                       │  [1] ▲▼
 *  1 حاضر                         │  [0] ▲▼  — ثابت 0 (غير قابل للتعديل)
 *  0 حاضرين                       │   0  — ثابت
 *
 * The teacher can:
 *   - Toggle the whole system on/off
 *   - Adjust the points for each condition (0–20)
 *   - See a live preview: "لو الفريق 5 وحضر 3 → كل حاضر يأخذ 2 نقطة"
 *
 * Under the hood this maps directly to the existing AttendancePointSettings rule schema.
 */

import { useState, useTransition } from "react"
import { CheckCircle2, Loader2, Info } from "lucide-react"
import { Button } from "@/shared/components/ui/button"
import { cn }     from "@/shared/lib/tailwind-cn"
import { saveAttendancePointSettingsAction } from "@/features/teacher/actions/attendance-points-settings.action"
import type { ApiAttendancePointSettings } from "@/shared/types/api"

// ─────────────────────────────────────────────────────────────────────────────
// Row definition — maps a human label to the underlying rule
// ─────────────────────────────────────────────────────────────────────────────

interface RowDef {
  label:        string
  sublabel?:    string
  ruleIndex:    number   // index in settings.rules
  editable:     boolean
}

const ROWS: RowDef[] = [
  { label: "الكل حاضر",          sublabel: "حضور كامل (عدد ≥ 2)",    ruleIndex: 2, editable: true  },
  { label: "3 حاضرين بالضبط",    sublabel: "من فريق أكبر من 3",       ruleIndex: 3, editable: true  },
  { label: "2 حاضرين بالضبط",    sublabel: undefined,                  ruleIndex: 4, editable: true  },
  { label: "1 حاضر فقط",         sublabel: "لا يُمنح نقاط",           ruleIndex: 1, editable: false },
  { label: "لا أحد حضر",         sublabel: undefined,                  ruleIndex: 0, editable: false },
]

// ─────────────────────────────────────────────────────────────────────────────
// Live preview helper — mirrors calculatePointsFormula logic
// ─────────────────────────────────────────────────────────────────────────────

function previewPoints(
  settings: ApiAttendancePointSettings,
  teamSize:    number,
  presentCount: number
): number {
  if (!settings.enabled) return 0
  for (const rule of settings.rules) {
    if (rule.kind === "all") {
      if (teamSize >= rule.minMembers && presentCount === teamSize && presentCount > 0)
        return rule.points
    } else {
      if (presentCount !== rule.presentCount) continue
      if (rule.whenTeamLargerThan != null && teamSize <= rule.whenTeamLargerThan) continue
      return rule.points
    }
  }
  return 0
}

// ─────────────────────────────────────────────────────────────────────────────
// Props
// ─────────────────────────────────────────────────────────────────────────────

interface Props {
  groupId:         string
  initialSettings: ApiAttendancePointSettings
}

// ─────────────────────────────────────────────────────────────────────────────
// Component
// ─────────────────────────────────────────────────────────────────────────────

export function AttendancePointSettingsClient({ groupId, initialSettings }: Props) {
  const [settings, setSettings] = useState<ApiAttendancePointSettings>(() => ({
    ...initialSettings,
    rules: initialSettings.rules.map(r => ({ ...r })),
  }))
  const [saved,   setSaved]   = useState(false)
  const [error,   setError]   = useState<string | undefined>()
  const [pending, start]      = useTransition()

  // Preview inputs
  const [previewSize,    setPreviewSize]    = useState(5)
  const [previewPresent, setPreviewPresent] = useState(3)

  const setPoints = (ruleIndex: number, value: number) => {
    setSettings(prev => {
      const rules = prev.rules.map((r, i) =>
        i === ruleIndex ? { ...r, points: Math.max(0, Math.min(20, value)) } : r
      )
      return { ...prev, rules }
    })
    setSaved(false)
  }

  const toggleEnabled = () => {
    setSettings(prev => ({ ...prev, enabled: !prev.enabled }))
    setSaved(false)
  }

  const save = () => {
    setSaved(false)
    setError(undefined)
    start(async () => {
      const r = await saveAttendancePointSettingsAction(groupId, settings)
      if (r.success) setSaved(true)
      else setError(r.error)
    })
  }

  const previewPts = previewPoints(settings, previewSize, previewPresent)

  return (
    <div className="space-y-5 max-w-lg mx-auto">

      {/* Feedback */}
      {saved && (
        <div className="flex items-center gap-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 p-3 text-sm text-emerald-700 dark:text-emerald-400">
          <CheckCircle2 className="size-4 shrink-0" />
          تم حفظ إعداد نقاط الحضور
        </div>
      )}
      {error && (
        <p className="rounded-xl bg-destructive/10 p-3 text-xs text-destructive">{error}</p>
      )}

      {/* Enable toggle */}
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-border/60 bg-card p-4 shadow-sm">
        <div>
          <p className="text-sm font-bold">نظام نقاط الحضور</p>
          <p className="text-xs text-muted-foreground mt-0.5">
            {settings.enabled ? "مفعّل — الحضور يُعطي نقاطاً" : "معطّل — لا تُمنح نقاط"}
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={settings.enabled}
          onClick={toggleEnabled}
          className={cn(
            "relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200",
            settings.enabled ? "bg-primary" : "bg-muted-foreground/30"
          )}
        >
          <span
            className={cn(
              "pointer-events-none inline-block size-5 rounded-full bg-white shadow-sm transition-transform duration-200",
              settings.enabled ? "-translate-x-5" : "translate-x-0"
            )}
          />
        </button>
      </div>

      {/* Points table */}
      {settings.enabled && (
        <div className="rounded-2xl border border-border/60 bg-card shadow-sm overflow-hidden">
          <div className="border-b border-border/40 bg-muted/30 px-4 py-2.5 flex items-center gap-2">
            <Info className="size-3.5 text-muted-foreground" />
            <span className="text-xs text-muted-foreground">النقاط تُمنح لكل حاضر في الفريق</span>
          </div>

          <div className="divide-y divide-border/40">
            {ROWS.map((row) => {
              const rule = settings.rules[row.ruleIndex]
              const pts  = rule?.points ?? 0

              return (
                <div
                  key={row.ruleIndex}
                  className={cn(
                    "flex items-center gap-4 px-4 py-3",
                    !row.editable && "opacity-60"
                  )}
                >
                  {/* Label */}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium">{row.label}</p>
                    {row.sublabel && (
                      <p className="text-xs text-muted-foreground">{row.sublabel}</p>
                    )}
                  </div>

                  {/* Points control */}
                  {row.editable ? (
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setPoints(row.ruleIndex, pts - 1)}
                        disabled={pts <= 0}
                        className="grid size-7 place-items-center rounded-lg border border-border/60 bg-muted text-sm font-bold disabled:opacity-30 hover:bg-muted/80 transition-colors"
                        aria-label="تقليل النقاط"
                      >
                        −
                      </button>
                      <span className="w-8 text-center text-sm font-bold tabular-nums">
                        {pts}
                      </span>
                      <button
                        type="button"
                        onClick={() => setPoints(row.ruleIndex, pts + 1)}
                        disabled={pts >= 20}
                        className="grid size-7 place-items-center rounded-lg border border-border/60 bg-muted text-sm font-bold disabled:opacity-30 hover:bg-muted/80 transition-colors"
                        aria-label="زيادة النقاط"
                      >
                        +
                      </button>
                      <span className="text-xs text-muted-foreground w-14">نقطة/طالب</span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="w-8 text-center text-sm font-bold tabular-nums text-muted-foreground">
                        {pts}
                      </span>
                      <span className="text-xs text-muted-foreground w-14">نقطة/طالب</span>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Live preview */}
      {settings.enabled && (
        <div className="rounded-2xl border border-primary/20 bg-primary/5 p-4 space-y-3">
          <p className="text-xs font-bold text-primary">معاينة حية</p>

          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-sm">
              <span className="text-muted-foreground">حجم الفريق:</span>
              <input
                type="number"
                min={1}
                max={20}
                value={previewSize}
                onChange={e => setPreviewSize(Math.max(1, Math.min(20, Number(e.target.value))))}
                className="w-14 rounded-lg border border-input bg-background px-2 py-1 text-sm text-center focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </label>
            <label className="flex items-center gap-2 text-sm">
              <span className="text-muted-foreground">عدد الحاضرين:</span>
              <input
                type="number"
                min={0}
                max={previewSize}
                value={previewPresent}
                onChange={e => setPreviewPresent(Math.max(0, Math.min(previewSize, Number(e.target.value))))}
                className="w-14 rounded-lg border border-input bg-background px-2 py-1 text-sm text-center focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </label>
          </div>

          <div className={cn(
            "rounded-xl px-4 py-3 text-sm font-bold text-center",
            previewPts > 0
              ? "bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400"
              : "bg-muted text-muted-foreground"
          )}>
            {previewPts > 0
              ? `كل حاضر يأخذ ${previewPts} ${previewPts === 1 ? "نقطة" : "نقاط"}`
              : "لا تُمنح نقاط في هذه الحالة"}
          </div>

          <p className="text-xs text-muted-foreground">
            فريق {previewSize} أعضاء • حضر {previewPresent} •
            {" "}إجمالي النقاط الممنوحة: <strong>{previewPts * previewPresent}</strong>
          </p>
        </div>
      )}

      <Button
        type="button"
        onClick={save}
        disabled={pending}
        className="w-full bg-primary text-primary-foreground border-2 border-primary hover:bg-primary/90"
      >
        {pending ? <><Loader2 className="size-4 animate-spin me-2" />جارٍ الحفظ...</> : "حفظ الإعداد"}
      </Button>
    </div>
  )
}
