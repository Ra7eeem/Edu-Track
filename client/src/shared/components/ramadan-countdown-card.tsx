"use client"

import { useEffect, useState } from "react"
import { Moon, Sparkles } from "lucide-react"

/** Approximate upcoming Ramadan 1st dates (start of local day). */
const RAMADAN_START_DATES = [
  "2027-02-18T00:00:00",
  "2028-02-07T00:00:00",
  "2029-01-26T00:00:00",
  "2030-01-16T00:00:00",
]

interface TimeLeft {
  isDuringRamadan: boolean
  days:            number
  hours:           number
  minutes:         number
  seconds:         number
}

function computeTimeLeft(nowMs: number): TimeLeft {
  const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000

  for (const iso of RAMADAN_START_DATES) {
    const startMs = new Date(iso).getTime()
    if (nowMs >= startMs && nowMs < startMs + thirtyDaysMs) {
      return { isDuringRamadan: true, days: 0, hours: 0, minutes: 0, seconds: 0 }
    }
    if (startMs > nowMs) {
      const diff = startMs - nowMs
      const days    = Math.floor(diff / (1000 * 60 * 60 * 24))
      const hours   = Math.floor((diff / (1000 * 60 * 60)) % 24)
      const minutes = Math.floor((diff / (1000 * 60)) % 60)
      const seconds = Math.floor((diff / 1000) % 60)
      return { isDuringRamadan: false, days, hours, minutes, seconds }
    }
  }

  return { isDuringRamadan: false, days: 0, hours: 0, minutes: 0, seconds: 0 }
}

const PAD = (n: number) => String(n).padStart(2, "0")

export function RamadanCountdownCard() {
  const [timeLeft, setTimeLeft] = useState<TimeLeft | null>(null)

  useEffect(() => {
    setTimeLeft(computeTimeLeft(Date.now()))
    const id = setInterval(() => setTimeLeft(computeTimeLeft(Date.now())), 1000)
    return () => clearInterval(id)
  }, [])

  const units = timeLeft
    ? [
        { label: "يوم",   value: String(timeLeft.days) },
        { label: "ساعة",  value: PAD(timeLeft.hours) },
        { label: "دقيقة", value: PAD(timeLeft.minutes) },
        { label: "ثانية", value: PAD(timeLeft.seconds) },
      ]
    : [
        { label: "يوم",   value: "--" },
        { label: "ساعة",  value: "--" },
        { label: "دقيقة", value: "--" },
        { label: "ثانية", value: "--" },
      ]

  return (
    <div
      className="relative overflow-hidden rounded-3xl border border-[#E3B84F]/45 bg-gradient-to-br from-[#0B2E23] via-[#103D2F] to-[#081F18] p-4 sm:p-5 text-[#FBF6E8] shadow-md"
      role="region"
      aria-label="العد التنازلي لشهر رمضان المبارك"
    >
      {/* Decorative stars & crescent glow */}
      <div
        aria-hidden
        className="pointer-events-none absolute -end-8 -top-8 size-36 rounded-full bg-[#E3B84F]/15 blur-2xl"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute start-6 top-3 text-[#E3B84F]/30"
      >
        <Sparkles className="size-5" />
      </div>
      <div
        aria-hidden
        className="pointer-events-none absolute bottom-2 end-6 text-[#E3B84F]/20"
      >
        <Sparkles className="size-7" />
      </div>

      <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <span className="grid size-12 shrink-0 place-items-center rounded-2xl border border-[#E3B84F]/40 bg-[#E3B84F]/15 text-[#E3B84F] shadow-inner">
            <Moon className="size-6 fill-[#E3B84F]/30" />
          </span>
          <div>
            <span className="inline-flex items-center gap-1 rounded-full border border-[#E3B84F]/35 bg-[#E3B84F]/10 px-2.5 py-0.5 text-[10px] font-bold text-[#E3B84F]">
              🌙 مناسبة قادمة
            </span>
            <h3 className="mt-1 font-display text-base sm:text-lg font-bold text-[#FBF6E8]">
              {timeLeft?.isDuringRamadan
                ? "رمضان كريم! مبارك عليكم الشهر الفضيل"
                : "المتبقي على شهر رمضان المبارك"}
            </h3>
            <p className="text-[11px] text-[#FBF6E8]/70">
              اللهم بلغنا رمضان وبارك لنا في أيامنا وطاعاتنا
            </p>
          </div>
        </div>

        {!timeLeft?.isDuringRamadan && (
          <div className="grid grid-cols-4 gap-1.5 sm:gap-2.5 shrink-0" dir="ltr">
            {units.map((u) => (
              <div
                key={u.label}
                className="flex min-w-0 sm:min-w-[54px] flex-col items-center justify-center rounded-2xl border border-[#E3B84F]/30 bg-black/25 px-2 py-2 sm:px-2.5 backdrop-blur-xs"
              >
                <span className="font-display text-lg sm:text-xl font-extrabold tabular-nums text-[#E3B84F]">
                  {u.value}
                </span>
                <span className="text-[10px] font-medium text-[#FBF6E8]/75">
                  {u.label}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
