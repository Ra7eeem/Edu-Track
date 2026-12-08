"use client"

import { useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { Copy, X, CheckCircle2, AlertCircle, Calendar, School, BookOpen } from "lucide-react"
import { Button } from "@/shared/components/ui/button"
import { ApiAssignment, ApiGroup, resolveId } from "@/shared/types/api"
import { useTeacherGroups } from "@/features/teacher/hooks/use-teacher-groups"
import { duplicateAssignmentAction } from "@/features/teacher/actions/assignment.action"
import { cn } from "@/shared/lib/tailwind-cn"
import { useRouter } from "next/navigation"

interface DuplicateAssignmentModalProps {
  assignment: ApiAssignment | null
  currentGroupId: string
  onClose: () => void
}

export function DuplicateAssignmentModal({
  assignment,
  currentGroupId,
  onClose,
}: DuplicateAssignmentModalProps) {
  const router = useRouter()
  const qc = useQueryClient()
  const { data: allGroups = [], isLoading: isLoadingGroups } = useTeacherGroups()

  // Filter out the group the assignment currently belongs to
  const availableGroups = allGroups.filter((g) => {
    const gid = resolveId(g as { _id?: string; id?: string })
    return gid && gid !== currentGroupId
  })

  const [targetGroupId, setTargetGroupId] = useState<string>(() => {
    return availableGroups[0] ? resolveId(availableGroups[0] as { _id?: string; id?: string }) ?? "" : ""
  })
  const [title, setTitle] = useState<string>(() => {
    return assignment ? `${assignment.title} (نسخة)` : ""
  })
  const [dueDate, setDueDate] = useState<string>("")
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<boolean>(false)

  const isExam = assignment?.type === "EXAM"

  const duplicateMut = useMutation({
    mutationFn: async () => {
      if (!assignment) throw new Error("لا يوجد امتحان محدد للنسخ")
      const aid = resolveId(assignment as { _id?: string; id?: string })
      if (!aid) throw new Error("معرّف الامتحان غير صالح")
      if (!targetGroupId) throw new Error("يرجى اختيار المجموعة المستهدفة أولاً")

      const res = await duplicateAssignmentAction({
        assignmentId: aid,
        targetGroupId,
        title: title.trim() || undefined,
        dueDate: dueDate || undefined,
      })

      if ("error" in res && res.error) {
        throw new Error(res.error)
      }
      return "data" in res ? res.data : undefined
    },
    onSuccess: (data) => {
      setSuccess(true)
      setError(null)
      if (targetGroupId) {
        qc.invalidateQueries({ queryKey: ["teacher", "assignments", targetGroupId] })
      }
    },
    onError: (err: Error) => {
      setError(err.message || "حدث خطأ أثناء نسخ الامتحان")
    },
  })

  if (!assignment) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-150">
      <div className="relative w-full max-w-lg rounded-3xl bg-card border border-border shadow-2xl p-6 space-y-5 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-border/60">
          <div className="flex items-center gap-2.5">
            <span className="grid size-10 place-items-center rounded-2xl bg-primary/10 text-primary">
              <Copy className="size-5" />
            </span>
            <div>
              <h3 className="font-bold text-base text-foreground">
                نسخ {isExam ? "الامتحان" : "الواجب"} إلى مجموعة أخرى
              </h3>
              <p className="text-xs text-muted-foreground">
                سيتم نسخ جميع الأسئلة والخيارات والإعدادات إلى المجموعة الجديدة
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="grid size-8 place-items-center rounded-xl border border-border text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
          >
            <X className="size-4" />
          </button>
        </div>

        {/* Source info */}
        <div className="rounded-2xl border border-border/80 bg-muted/30 p-3.5 space-y-1">
          <p className="text-[11px] font-semibold text-muted-foreground">العنصر الأصلي:</p>
          <div className="flex items-center gap-2">
            <span className="text-sm">{isExam ? "📝" : "📚"}</span>
            <span className="font-bold text-sm text-foreground truncate">{assignment.title}</span>
            <span className="ms-auto text-[11px] rounded-full px-2 py-0.5 bg-primary/10 text-primary font-bold">
              {(assignment.questions ?? []).length} سؤال
            </span>
          </div>
        </div>

        {/* Success Banner */}
        {success ? (
          <div className="rounded-2xl border border-emerald-300/60 bg-emerald-50 p-4 space-y-3 dark:border-emerald-800/40 dark:bg-emerald-950/20 text-center">
            <CheckCircle2 className="size-10 text-emerald-600 mx-auto" />
            <h4 className="font-bold text-emerald-800 dark:text-emerald-300 text-sm">
              تم نسخ {isExam ? "الامتحان" : "الواجب"} بنجاح!
            </h4>
            <p className="text-xs text-muted-foreground">
              أصبح متاحاً الآن في المجموعة المختارة ويمكن للطلاب الاطلاع عليه وحله.
            </p>
            <div className="flex gap-2 pt-2">
              <Button
                variant="outline"
                className="flex-1 text-xs"
                onClick={onClose}
              >
                إغلاق والعودة
              </Button>
              <Button
                className="flex-1 text-xs bg-primary text-primary-foreground hover:bg-primary-hover"
                onClick={() => {
                  onClose()
                  router.push(`/teacher/group/${targetGroupId}/assignments`)
                }}
              >
                الذهاب للمجموعة الجديدة ↗
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {error && (
              <div className="flex items-center gap-2 rounded-2xl border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive">
                <AlertCircle className="size-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* Target Group Selector */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                <School className="size-3.5 text-primary" />
                المجموعة المستهدفة *
              </label>

              {isLoadingGroups ? (
                <div className="h-10 rounded-2xl border border-border bg-muted animate-pulse" />
              ) : availableGroups.length === 0 ? (
                <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-3 text-xs text-amber-800 dark:border-amber-900/40 dark:bg-amber-950/20 dark:text-amber-300">
                  لا توجد مجموعات أخرى لديك حالياً. يمكنك إنشاء مجموعة جديدة أولاً لتتمكن من نسخ الامتحان إليها.
                </div>
              ) : (
                <select
                  value={targetGroupId}
                  onChange={(e) => setTargetGroupId(e.target.value)}
                  className="flex h-11 w-full rounded-2xl border border-input bg-background px-3.5 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all cursor-pointer"
                >
                  <option value="" disabled>
                    -- اختر المجموعة التي تريد نسخ الامتحان إليها --
                  </option>
                  {availableGroups.map((g) => {
                    const gid = resolveId(g as { _id?: string; id?: string })
                    const extra = g as unknown as {
                      academicStage?: { name?: string } | string
                      grade?:         string
                      subject?:       string
                    }
                    const stageName =
                      typeof extra.academicStage === "object" && extra.academicStage
                        ? extra.academicStage.name
                        : extra.grade || ""
                    const subject = extra.subject
                    return (
                      <option key={gid} value={gid}>
                        {g.name} {stageName ? `(${stageName})` : ""} {subject ? `- ${subject}` : ""}
                      </option>
                    )
                  })}
                </select>
              )}
            </div>

            {/* New Title */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                <BookOpen className="size-3.5 text-primary" />
                عنوان النسخة الجديدة
              </label>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="عنوان النسخة في المجموعة الجديدة..."
                className="flex h-10 w-full rounded-2xl border border-input bg-background px-3.5 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all"
              />
            </div>

            {/* Optional Due Date */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                <Calendar className="size-3.5 text-amber-600" />
                موعد التسليم للمجموعة الجديدة (اختياري)
              </label>
              <input
                type="datetime-local"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="flex h-10 w-full rounded-2xl border border-input bg-background px-3.5 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all"
              />
            </div>

            {/* Actions */}
            <div className="flex gap-2 pt-2 border-t border-border/60">
              <Button
                variant="outline"
                className="flex-1"
                onClick={onClose}
                disabled={duplicateMut.isPending}
              >
                إلغاء
              </Button>
              <Button
                className="flex-1 bg-primary text-primary-foreground hover:bg-primary-hover"
                onClick={() => duplicateMut.mutate()}
                disabled={duplicateMut.isPending || availableGroups.length === 0 || !targetGroupId}
              >
                <Copy className="size-4" />
                {duplicateMut.isPending ? "جارٍ النسخ..." : "نسخ الآن 📋"}
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
