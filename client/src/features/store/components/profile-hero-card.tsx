"use client"

import { Sparkles } from "lucide-react"
import { cn } from "@/shared/lib/tailwind-cn"
import { THEME_STYLES, ANIMATION_NAMES } from "@/features/store/store-styles"

interface ProfileHeroCardProps {
  name:             string
  subtitle?:        string | null
  activeTheme?:     string | null
  activeAnimation?: string | null
  badgeText?:       string | null
  className?:       string
}

export function ProfileHeroCard({
  name,
  subtitle,
  activeTheme,
  activeAnimation,
  badgeText,
  className,
}: ProfileHeroCardProps) {
  const theme = activeTheme ? THEME_STYLES[activeTheme] : null
  const isPulse   = activeAnimation === "anim-golden-pulse"
  const isStars   = activeAnimation === "anim-floating-stars"
  const isShimmer = activeAnimation === "anim-shimmer-wave"
  const isConfetti = activeAnimation === "anim-confetti-aura"

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-3xl border p-6 text-center shadow-sm transition-all",
        theme ? theme.cardClass : "border-border/60 bg-card",
        isPulse && "ring-2 ring-amber-400/70 shadow-[0_0_28px_rgba(227,184,79,0.35)]",
        className
      )}
    >
      {/* Shimmer Wave Animation */}
      {isShimmer && (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 -translate-x-full animate-[profile-shimmer_3s_infinite] bg-gradient-to-r from-transparent via-white/20 to-transparent"
        />
      )}

      {/* Floating Stars Animation */}
      {isStars && (
        <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
          <Sparkles className="absolute start-5 top-4 size-5 text-amber-300/80 animate-pulse" />
          <Sparkles className="absolute end-6 top-6 size-4 text-amber-200/75 animate-bounce" />
          <Sparkles className="absolute start-10 bottom-5 size-4 text-amber-300/65 animate-ping" style={{ animationDuration: "2.8s" }} />
          <Sparkles className="absolute end-8 bottom-4 size-5 text-amber-200/75 animate-pulse" />
        </div>
      )}

      {/* Confetti Aura Animation */}
      {isConfetti && (
        <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
          <span className="absolute start-6 top-5 size-2.5 rounded-full bg-amber-400/80 animate-bounce" />
          <span className="absolute end-8 top-4 size-2 rounded-full bg-emerald-400/80 animate-ping" style={{ animationDuration: "2.2s" }} />
          <span className="absolute start-12 bottom-6 size-2 rounded-full bg-rose-400/80 animate-pulse" />
          <span className="absolute end-12 bottom-5 size-2.5 rounded-full bg-sky-400/80 animate-bounce" style={{ animationDelay: "0.4s" }} />
          <span className="absolute start-1/4 top-3 size-1.5 rounded-full bg-yellow-300/90 animate-ping" style={{ animationDuration: "3s" }} />
        </div>
      )}

      <div className="relative flex flex-col items-center">
        <span
          className={cn(
            "grid size-20 place-items-center rounded-3xl text-3xl font-extrabold text-white shadow-lg transition-all",
            theme
              ? "bg-white/20 backdrop-blur-xs ring-2 ring-white/40"
              : "bg-gradient-to-br from-cyan-500 to-cyan-600",
            isPulse && "animate-pulse ring-4 ring-amber-400/80 shadow-[0_0_24px_rgba(251,191,36,0.55)]"
          )}
        >
          {(name || "أ")[0]}
        </span>

        <p className="mt-3 text-lg font-bold">{name}</p>
        {subtitle && (
          <p className={cn("text-sm", theme ? "opacity-80" : "text-muted-foreground")}>
            {subtitle}
          </p>
        )}

        {(theme || activeAnimation || badgeText) && (
          <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5">
            {badgeText && (
              <span
                className={cn(
                  "rounded-full border px-2.5 py-0.5 text-[11px] font-semibold",
                  theme ? theme.badgeClass : "border-border bg-muted text-muted-foreground"
                )}
              >
                {badgeText}
              </span>
            )}
            {theme && (
              <span className={cn("rounded-full border px-2.5 py-0.5 text-[10px] font-semibold", theme.badgeClass)}>
                🎨 {theme.label}
              </span>
            )}
            {activeAnimation && ANIMATION_NAMES[activeAnimation] && (
              <span
                className={cn(
                  "rounded-full border px-2.5 py-0.5 text-[10px] font-semibold",
                  theme ? theme.badgeClass : "border-amber-300/60 bg-amber-500/15 text-amber-600 dark:text-amber-300"
                )}
              >
                ✨ {ANIMATION_NAMES[activeAnimation]}
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
