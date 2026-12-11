"use client"

import { Moon, Sparkles } from "lucide-react"
import { cn } from "@/shared/lib/tailwind-cn"
import { THEME_STYLES } from "@/features/store/store-styles"

export function ProfileBackgroundEffects({
  activeAnimation,
}: {
  activeAnimation?: string | null
}) {
  if (!activeAnimation) return null

  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {activeAnimation === "anim-aurora-drift" && (
        <>
          <div className="absolute -top-20 -start-16 size-80 rounded-full bg-emerald-400/20 blur-3xl animate-[aurora-drift_9s_ease-in-out_infinite]" />
          <div className="absolute top-1/3 -end-20 size-96 rounded-full bg-amber-400/15 blur-3xl animate-[aurora-drift_11s_ease-in-out_infinite_reverse]" />
          <div className="absolute -bottom-24 start-1/3 size-80 rounded-full bg-cyan-400/15 blur-3xl animate-[aurora-drift_13s_ease-in-out_infinite]" />
        </>
      )}

      {activeAnimation === "anim-floating-stars" && (
        <>
          <Sparkles className="absolute start-[8%] top-[12%] size-6 text-amber-300/60 animate-pulse" />
          <Sparkles className="absolute end-[10%] top-[18%] size-5 text-amber-200/55 animate-bounce" />
          <Sparkles className="absolute start-[18%] top-[48%] size-4 text-amber-300/50 animate-ping" style={{ animationDuration: "3s" }} />
          <Sparkles className="absolute end-[16%] top-[62%] size-6 text-amber-200/55 animate-pulse" />
          <Sparkles className="absolute start-[12%] bottom-[14%] size-5 text-amber-300/55 animate-bounce" style={{ animationDelay: "0.6s" }} />
          <Sparkles className="absolute end-[22%] bottom-[10%] size-4 text-amber-200/60 animate-pulse" />
        </>
      )}

      {activeAnimation === "anim-geometric-spin" && (
        <>
          <svg
            viewBox="0 0 100 100"
            className="absolute -top-16 -end-16 size-72 text-amber-400/12 animate-spin"
            style={{ animationDuration: "32s" }}
            fill="currentColor"
          >
            <polygon points="50,2 63,37 98,50 63,63 50,98 37,63 2,50 37,37" />
            <polygon points="50,2 63,37 98,50 63,63 50,98 37,63 2,50 37,37" transform="rotate(45 50 50)" />
          </svg>
          <svg
            viewBox="0 0 100 100"
            className="absolute -bottom-20 -start-16 size-64 text-emerald-400/12 animate-spin"
            style={{ animationDuration: "40s", animationDirection: "reverse" }}
            fill="currentColor"
          >
            <polygon points="50,2 63,37 98,50 63,63 50,98 37,63 2,50 37,37" />
            <polygon points="50,2 63,37 98,50 63,63 50,98 37,63 2,50 37,37" transform="rotate(45 50 50)" />
          </svg>
        </>
      )}

      {activeAnimation === "anim-rising-sparks" && (
        <>
          {[
            { left: "10%", top: "75%", delay: "0s", dur: "4.2s" },
            { left: "24%", top: "82%", delay: "0.8s", dur: "3.8s" },
            { left: "42%", top: "70%", delay: "1.4s", dur: "4.6s" },
            { left: "65%", top: "80%", delay: "0.4s", dur: "4.0s" },
            { left: "82%", top: "74%", delay: "1.9s", dur: "3.6s" },
            { left: "90%", top: "86%", delay: "1.1s", dur: "4.4s" },
          ].map((s, idx) => (
            <span
              key={idx}
              className="absolute size-2.5 rounded-full bg-amber-300/70 shadow-[0_0_10px_rgba(251,191,36,0.8)] animate-[rising-spark_4s_ease-in_infinite]"
              style={{ left: s.left, top: s.top, animationDelay: s.delay, animationDuration: s.dur }}
            />
          ))}
        </>
      )}

      {activeAnimation === "anim-crescent-glow" && (
        <>
          <Moon className="absolute end-[8%] top-[10%] size-20 text-amber-300/20 fill-amber-300/10 animate-pulse" />
          <div className="absolute end-[6%] top-[8%] size-32 rounded-full bg-amber-300/15 blur-2xl animate-pulse" />
          <Sparkles className="absolute start-[10%] top-[24%] size-5 text-amber-200/45 animate-pulse" />
        </>
      )}

      {activeAnimation === "anim-ramadan-lanterns" && (
        <>
          <Moon className="absolute end-[10%] top-[8%] size-14 text-[#E3B84F]/35 fill-[#E3B84F]/20 animate-pulse" />
          <svg
            viewBox="0 0 64 120"
            className="absolute start-[8%] top-0 h-28 w-14 text-[#E3B84F]/65 drop-shadow-[0_0_12px_rgba(227,184,79,0.5)] animate-pulse"
            fill="currentColor"
          >
            <rect x="31" y="0" width="2" height="24" />
            <polygon points="22,24 42,24 48,40 16,40" opacity="0.85" />
            <rect x="18" y="40" width="28" height="42" rx="6" opacity="0.35" stroke="currentColor" strokeWidth="2.5" />
            <circle cx="32" cy="61" r="7" opacity="0.95" />
            <polygon points="20,82 44,82 36,96 28,96" opacity="0.85" />
          </svg>
          <svg
            viewBox="0 0 64 120"
            className="absolute end-[22%] top-0 h-24 w-12 text-[#E3B84F]/55 drop-shadow-[0_0_10px_rgba(227,184,79,0.45)] animate-pulse"
            style={{ animationDelay: "0.8s" }}
            fill="currentColor"
          >
            <rect x="31" y="0" width="2" height="18" />
            <polygon points="22,18 42,18 48,34 16,34" opacity="0.85" />
            <rect x="18" y="34" width="28" height="38" rx="6" opacity="0.35" stroke="currentColor" strokeWidth="2.5" />
            <circle cx="32" cy="53" r="6" opacity="0.95" />
            <polygon points="20,72 44,72 36,84 28,84" opacity="0.85" />
          </svg>
          <Sparkles className="absolute start-[24%] bottom-[16%] size-5 text-[#E3B84F]/50 animate-bounce" />
        </>
      )}

      {activeAnimation === "anim-eid-fireworks" && (
        <>
          <span className="absolute start-[12%] top-[14%] size-4 rounded-full bg-amber-400/75 blur-[1px] animate-ping" style={{ animationDuration: "2.2s" }} />
          <span className="absolute end-[14%] top-[18%] size-3.5 rounded-full bg-emerald-400/75 blur-[1px] animate-ping" style={{ animationDuration: "2.7s", animationDelay: "0.4s" }} />
          <span className="absolute start-[24%] bottom-[20%] size-3.5 rounded-full bg-rose-400/75 blur-[1px] animate-ping" style={{ animationDuration: "2.4s", animationDelay: "0.8s" }} />
          <span className="absolute end-[20%] bottom-[14%] size-4 rounded-full bg-sky-400/75 blur-[1px] animate-ping" style={{ animationDuration: "2.9s", animationDelay: "0.2s" }} />
          <Sparkles className="absolute start-[18%] top-[28%] size-5 text-amber-300/70 animate-pulse" />
          <Sparkles className="absolute end-[24%] top-[32%] size-5 text-emerald-300/70 animate-bounce" />
        </>
      )}

      {activeAnimation === "anim-shimmer-wave" && (
        <div className="absolute inset-0 -translate-x-full animate-[profile-shimmer_3.8s_infinite] bg-gradient-to-r from-transparent via-white/10 to-transparent" />
      )}

      {activeAnimation === "anim-golden-pulse" && (
        <div className="absolute inset-x-0 top-0 h-80 bg-gradient-to-b from-amber-400/15 to-transparent animate-pulse" />
      )}

      {activeAnimation === "anim-confetti-aura" && (
        <>
          <span className="absolute start-[10%] top-[16%] size-3 rounded-full bg-amber-400/60 animate-bounce" />
          <span className="absolute end-[14%] top-[22%] size-2.5 rounded-full bg-emerald-400/60 animate-ping" style={{ animationDuration: "2.4s" }} />
          <span className="absolute start-[22%] bottom-[22%] size-2.5 rounded-full bg-rose-400/60 animate-pulse" />
          <span className="absolute end-[18%] bottom-[16%] size-3 rounded-full bg-sky-400/60 animate-bounce" style={{ animationDelay: "0.4s" }} />
        </>
      )}
    </div>
  )
}

export function ProfileBackgroundShell({
  activeTheme,
  activeAnimation,
  className,
  children,
}: {
  activeTheme?:     string | null
  activeAnimation?: string | null
  className?:       string
  children:         React.ReactNode
}) {
  const theme = activeTheme ? THEME_STYLES[activeTheme] : null

  return (
    <div
      className={cn(
        "relative min-h-full w-full overflow-hidden transition-colors",
        theme ? theme.pageClass : "bg-background",
        className
      )}
    >
      <ProfileBackgroundEffects activeAnimation={activeAnimation} />
      <div className="relative z-10">{children}</div>
    </div>
  )
}
