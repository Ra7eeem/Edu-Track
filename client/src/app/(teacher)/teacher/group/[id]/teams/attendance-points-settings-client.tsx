"use client"

import { useState, useTransition } from "react"
import { useForm, useFieldArray, Controller } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { CheckCircle2, Plus, Trash2, Info } from "lucide-react"
import { Button } from "@/shared/components/ui/button"
import { Label }  from "@/shared/components/ui/label"
import { Input }  from "@/shared/components/ui/input"
import { cn }     from "@/shared/lib/tailwind-cn"
import { saveAttendancePointSettingsAction } from "@/features/teacher/actions/attendance-points-settings.action"
import type { ApiAttendancePointSettings } from "@/shared/types/api"

// ─────────────────────────────────────────
// Form schema
// ─────────────────────────────────────────
// whenTeamLargerThan is stored as string in the input, converted to number|undefined on submit.

const ruleSchema = z.discriminatedUnion("kind", [
  z.object({
    kind:       z.literal("all"),
    minMembers: z.coerce.number().int().min(2, "minMembers ≥ 2"),
    points:     z.coerce.number().int().min(0, "النقاط لا تكون سالبة").max(20, "الحد الأقصى 20"),
  }),
  z.object({
    kind:               z.literal("count"),
    presentCount:       z.coerce.number().int().min(0, "عدد الحاضرين ≥ 0"),
    points:             z.coerce.number().int().min(0, "النقاط لا تكون سالبة").max(20, "الحد الأقصى 20"),
    // Keep as string inside the form; transform on submit
    whenTeamLargerThan: z.string().optional(),
  }),
])

const formSchema = z.object({
  enabled: z.boolean(),
  rules:   z.array(ruleSchema).min(1, "يجب إضافة قاعدة واحدة على الأقل").max(20),
})

type FormValues = z.infer<typeof formSchema>

// ─────────────────────────────────────────
// Convert FormValues → ApiAttendancePointSettings
// ─────────────────────────────────────────

function toApiSettings(values: FormValues): ApiAttendancePointSettings {
  return {
    enabled: values.enabled,
    rules: values.rules.map((rule) => {
      if (rule.kind === "all") {
        return { kind: "all", minMembers: rule.minMembers, points: rule.points }
      }
      const whenTeamLargerThan =
        rule.whenTeamLargerThan && rule.whenTeamLargerThan.trim() !== ""
          ? parseInt(rule.whenTeamLargerThan, 10)
          : undefined
      return {
        kind:         "count" as const,
        presentCount: rule.presentCount,
        points:       rule.points,
        ...(whenTeamLargerThan !== undefined ? { whenTeamLargerThan } : {}),
      }
    }),
  }
}

// ─────────────────────────────────────────
// Convert ApiAttendancePointSettings → FormValues
// ─────────────────────────────────────────

function toFormValues(settings: ApiAttendancePointSettings): FormValues {
  return {
    enabled: settings.enabled,
    rules: settings.rules.map((rule) => {
      if (rule.kind === "all") {
        return { kind: "all", minMembers: rule.minMembers, points: rule.points }
      }
      return {
        kind:               "count" as const,
        presentCount:       rule.presentCount,
        points:             rule.points,
        whenTeamLargerThan: rule.whenTeamLargerThan !== undefined
          ? String(rule.whenTeamLargerThan)
          : "",
      }
    }),
  }
}

// ─────────────────────────────────────────
// Props
// ─────────────────────────────────────────

interface Props {
  groupId:         string
  initialSettings: ApiAttendancePointSettings
}

// ─────────────────────────────────────────
// Main component
// ─────────────────────────────────────────

export function AttendancePointSettingsClient({ groupId, initialSettings }: Props) {
  const [pending, startTransition] = useTransition()
  const [saved,   setSaved]        = useState(false)
  const [error,   setError]        = useState<string | undefined>()

  const form = useForm<FormValues>({
    resolver:      zodResolver(formSchema),
    defaultValues: toFormValues(initialSettings),
  })

  const { control, handleSubmit, watch, formState: { errors } } = form

  const { fields, append, remove } = useFieldArray({ control, name: "rules" })
  const enabled = watch("enabled")

  const onSubmit = (values: FormValues) => {
    setSaved(false)
    setError(undefined)
    startTransition(async () => {
      const result = await saveAttendancePointSettingsAction(groupId, toApiSettings(values))
      if (result.success) setSaved(true)
      else setError(result.error)
    })
  }

  return (
    <div className="rounded-2xl border border-border/60 bg-card p-5 shadow-sm">
      <div className="mb-4 flex items-start gap-2">
        <Info className="mt-0.5 size-4 text-muted-foreground shrink-0" />
        <p className="text-xs text-muted-foreground leading-relaxed">
          القواعد تُقيَّم من الأعلى للأسفل — أول قاعدة مطابقة تفوز.
          النقاط تُمنح للحاضرين فقط.
        </p>
      </div>

      {saved && (
        <div className="mb-4 flex items-center gap-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 p-3 text-sm text-emerald-700 dark:text-emerald-400">
          <CheckCircle2 className="size-4 shrink-0" />
          تم حفظ إعداد نقاط الحضور بنجاح
        </div>
      )}

      {error && (
        <p className="mb-4 rounded-xl bg-destructive/10 p-3 text-xs text-destructive">{error}</p>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>

        {/* Enable / disable toggle */}
        <Controller
          name="enabled"
          control={control}
          render={({ field }) => (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-border/50 p-3">
              <div>
                <p className="text-sm font-medium">تفعيل نظام نقاط الحضور</p>
                <p className="text-xs text-muted-foreground">عند التعطيل، لا تُمنح نقاط لأي فريق</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={field.value}
                onClick={() => field.onChange(!field.value)}
                className={cn(
                  "relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors",
                  field.value ? "bg-primary" : "bg-muted-foreground/30"
                )}
              >
                <span
                  className={cn(
                    "pointer-events-none inline-block size-5 rounded-full bg-white shadow-sm transition-transform",
                    field.value ? "-translate-x-5 rtl:translate-x-0" : "translate-x-0 rtl:-translate-x-0"
                  )}
                />
              </button>
            </div>
          )}
        />

        {/* Rules list */}
        {enabled && (
          <div className="space-y-3">
            <Label className="text-sm font-bold">القواعد (أول تطابق يفوز)</Label>

            {fields.length === 0 && (
              <p className="text-xs text-muted-foreground py-2">
                لا توجد قواعد — أضف قاعدة أدناه
              </p>
            )}

            {fields.map((field, index) => (
              <RuleRow
                key={field.id}
                index={index}
                control={control}
                errors={errors}
                onRemove={() => remove(index)}
              />
            ))}

            {errors.rules?.root && (
              <p className="text-xs text-destructive">{errors.rules.root.message}</p>
            )}

            <div className="flex gap-2 flex-wrap pt-1">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => append({ kind: "all", minMembers: 2, points: 3 })}
                className="gap-1 text-xs"
              >
                <Plus className="size-3" />
                قاعدة حضور كامل
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => append({ kind: "count", presentCount: 2, points: 1, whenTeamLargerThan: "" })}
                className="gap-1 text-xs"
              >
                <Plus className="size-3" />
                قاعدة عدد محدد
              </Button>
            </div>
          </div>
        )}

        <Button
          type="submit"
          disabled={pending}
          className="w-full bg-primary text-primary-foreground border-2 border-primary hover:bg-primary/90"
        >
          {pending ? "جارٍ الحفظ..." : "حفظ الإعداد"}
        </Button>
      </form>
    </div>
  )
}

// ─────────────────────────────────────────
// Rule row
// ─────────────────────────────────────────

type RuleErrors = ReturnType<typeof useForm<FormValues>>["formState"]["errors"]

interface RuleRowProps {
  index:    number
  control:  ReturnType<typeof useForm<FormValues>>["control"]
  errors:   RuleErrors
  onRemove: () => void
}

function RuleRow({ index, control, errors, onRemove }: RuleRowProps) {
  const ruleErr = errors.rules?.[index] as Record<string, { message?: string }> | undefined

  return (
    <div className="rounded-xl border border-border/50 bg-muted/30 p-3 space-y-2.5">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-muted-foreground">قاعدة {index + 1}</span>
        <button
          type="button"
          onClick={onRemove}
          aria-label="حذف القاعدة"
          className="rounded-md p-1 text-destructive hover:bg-destructive/10 transition-colors"
        >
          <Trash2 className="size-3.5" />
        </button>
      </div>

      {/* Kind */}
      <Controller
        name={`rules.${index}.kind`}
        control={control}
        render={({ field }) => (
          <div className="space-y-1">
            <Label htmlFor={`rule-kind-${index}`} className="text-xs">نوع القاعدة</Label>
            <select
              id={`rule-kind-${index}`}
              value={field.value}
              onChange={field.onChange}
              className="w-full rounded-lg border border-input bg-background px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
            >
              <option value="all">حضور كامل (all)</option>
              <option value="count">عدد محدد (count)</option>
            </select>
          </div>
        )}
      />

      {/* Points */}
      <Controller
        name={`rules.${index}.points`}
        control={control}
        render={({ field }) => (
          <div className="space-y-1">
            <Label htmlFor={`rule-points-${index}`} className="text-xs">النقاط (0–20)</Label>
            <Input id={`rule-points-${index}`} type="number" min={0} max={20} className="h-8 text-sm" {...field} />
            {ruleErr?.points && (
              <p className="text-xs text-destructive">{ruleErr.points.message}</p>
            )}
          </div>
        )}
      />

      {/* kind=all — minMembers */}
      <Controller
        name={`rules.${index}.kind`}
        control={control}
        render={({ field: kindField }) => (
          kindField.value === "all" ? (
            <Controller
              name={`rules.${index}.minMembers` as `rules.${number}.minMembers`}
              control={control}
              render={({ field }) => (
                <div className="space-y-1">
                  <Label htmlFor={`rule-minMembers-${index}`} className="text-xs">
                    حد أدنى لعدد الأعضاء (≥ 2)
                  </Label>
                  <Input id={`rule-minMembers-${index}`} type="number" min={2} className="h-8 text-sm" {...field} />
                </div>
              )}
            />
          ) : <></>
        )}
      />

      {/* kind=count — presentCount + whenTeamLargerThan */}
      <Controller
        name={`rules.${index}.kind`}
        control={control}
        render={({ field: kindField }) => (
          kindField.value === "count" ? (
            <div className="space-y-2">
              <Controller
                name={`rules.${index}.presentCount` as `rules.${number}.presentCount`}
                control={control}
                render={({ field }) => (
                  <div className="space-y-1">
                    <Label htmlFor={`rule-presentCount-${index}`} className="text-xs">عدد الحاضرين بالضبط</Label>
                    <Input id={`rule-presentCount-${index}`} type="number" min={0} className="h-8 text-sm" {...field} />
                  </div>
                )}
              />
              <Controller
                name={`rules.${index}.whenTeamLargerThan` as `rules.${number}.whenTeamLargerThan`}
                control={control}
                render={({ field }) => (
                  <div className="space-y-1">
                    <Label htmlFor={`rule-whenLarger-${index}`} className="text-xs">
                      فقط إذا حجم الفريق أكبر من (اختياري)
                    </Label>
                    <Input
                      id={`rule-whenLarger-${index}`}
                      type="number"
                      min={1}
                      placeholder="اتركه فارغاً لتطبيق على أي حجم"
                      className="h-8 text-sm"
                      {...field}
                      value={field.value ?? ""}
                    />
                  </div>
                )}
              />
            </div>
          ) : <></>
        )}
      />
    </div>
  )
}
