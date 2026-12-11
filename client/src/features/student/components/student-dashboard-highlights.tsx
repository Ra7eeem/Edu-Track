"use client"

import { useState, useEffect } from "react"
import { HelpCircle, CheckCircle2, ArrowUpRight } from "lucide-react"
import { cn } from "@/shared/lib/tailwind-cn"
import {
  StudentHighlightsScroll,
  Top3Student,
  HighlightsProps,
} from "./student-highlights-scroll"
import { DailyQuestionModal } from "./daily-question-modal"

interface Props {
  currentStudentId: string
  classroomId: string | null
  top3?: Top3Student[]
  rankData?: HighlightsProps["rankData"]
  myTeam?: HighlightsProps["myTeam"]
  todayQuestion?: HighlightsProps["todayQuestion"]
}

export function StudentDashboardHighlights({
  currentStudentId,
  classroomId,
  top3,
  rankData,
  myTeam,
  todayQuestion,
}: Props) {
  const [isModalOpen, setIsModalOpen] = useState(false)

  // Auto-popup modal on first dashboard visit of the day if student hasn't answered yet
  useEffect(() => {
    if (todayQuestion && !todayQuestion.alreadyAnswered && classroomId) {
      const storageKey = `daily_q_popup_seen_${todayQuestion.questionId}`
      const hasSeen = sessionStorage.getItem(storageKey)
      if (!hasSeen) {
        setIsModalOpen(true)
        sessionStorage.setItem(storageKey, "1")
      }
    }
  }, [todayQuestion, classroomId])

  return (
    <div className="space-y-6">
      {/* Standalone Daily Question Card (outside horizontal slider) */}
      {classroomId && (
        <button
          type="button"
          onClick={() => setIsModalOpen(true)}
          className={cn(
            "group flex w-full flex-col sm:flex-row sm:items-center sm:justify-between gap-3.5 rounded-3xl border p-4 sm:p-5 text-start shadow-sm transition-all cursor-pointer",
            todayQuestion?.alreadyAnswered
              ? "border-emerald-300/60 bg-gradient-to-br from-emerald-500/10 via-card to-background hover:border-emerald-400"
              : "border-accent/50 bg-gradient-to-br from-accent/15 via-card to-background hover:border-accent hover:shadow-md"
          )}
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <span
              className={cn(
                "grid size-12 shrink-0 place-items-center rounded-2xl",
                todayQuestion?.alreadyAnswered
                  ? "bg-emerald-500/15 text-emerald-600"
                  : "bg-accent/20 text-accent"
              )}
            >
              {todayQuestion?.alreadyAnswered ? (
                <CheckCircle2 className="size-6" />
              ) : (
                <HelpCircle className="size-6" />
              )}
            </span>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-accent/20 px-2.5 py-0.5 text-[10px] font-bold text-heading">
                  سؤال اليوم
                </span>
                {todayQuestion?.alreadyAnswered ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-600">
                    تم الحل ✓
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-600 dark:text-amber-400">
                    <span className="size-1.5 rounded-full bg-amber-500 animate-pulse" />
                    متاح الآن
                  </span>
                )}
              </div>
              <p className="mt-1 font-display text-sm sm:text-base font-bold text-foreground truncate">
                {todayQuestion?.alreadyAnswered
                  ? "أحسنت! أتممت سؤال اليوم"
                  : "أجب عن سؤال اليوم المعرفي"}
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">
                سؤال يومي لتثبيت معلوماتك ومراجعة الدروس
              </p>
            </div>
          </div>

          <span className="inline-flex w-full sm:w-auto justify-center shrink-0 items-center gap-1 rounded-2xl bg-accent px-3.5 py-2 text-xs font-bold text-accent-foreground shadow-xs group-hover:brightness-110 transition-all">
            {todayQuestion?.alreadyAnswered ? "مراجعة" : "أجب الآن"}
            <ArrowUpRight className="size-3.5" />
          </span>
        </button>
      )}

      <StudentHighlightsScroll
        currentStudentId={currentStudentId}
        top3={top3}
        rankData={rankData}
        myTeam={myTeam}
        todayQuestion={todayQuestion}
        onOpenDailyQuestion={() => setIsModalOpen(true)}
      />

      {/* Floating Action Button for Daily Challenge */}
      {todayQuestion && !todayQuestion.alreadyAnswered && classroomId && (
        <button
          onClick={() => setIsModalOpen(true)}
          className="fixed bottom-20 md:bottom-6 start-4 sm:start-6 z-40 flex items-center gap-2 rounded-full bg-accent px-3.5 py-2 sm:px-4 sm:py-2.5 font-bold text-accent-foreground shadow-xl ring-2 ring-accent/30 hover:brightness-110 active:scale-95 transition-all animate-bounce"
          style={{ animationDuration: "2.5s" }}
          aria-label="سؤال اليوم التنافسي"
        >
          <span className="relative flex size-2.5">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-heading opacity-75" />
            <span className="relative inline-flex rounded-full size-2.5 bg-heading" />
          </span>
          <span className="text-sm">💡 سؤال اليوم التنافسي</span>
        </button>
      )}

      {/* Daily Question Modal */}
      {classroomId && (
        <DailyQuestionModal
          classroomId={classroomId}
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
        />
      )}
    </div>
  )
}
