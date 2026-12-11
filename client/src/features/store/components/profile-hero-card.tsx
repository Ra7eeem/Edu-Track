"use client"

import { cn } from "@/shared/lib/tailwind-cn"
import { THEME_STYLES, ANIMATION_NAMES } from "@/features/store/store-styles"
import { ProfileBackgroundEffects } from "@/features/store/components/profile-background-shell"
import { FacebookIcon, YoutubeIcon, InstagramIcon } from "@/features/store/components/social-icons"

export interface ProfileSocialLinks {
  facebook?:  string | null
  youtube?:   string | null
  instagram?: string | null
}

interface ProfileHeroCardProps {
  name:             string
  subtitle?:        string | null
  bio?:             string | null
  activeTheme?:     string | null
  activeAnimation?: string | null
  socialLinks?:     ProfileSocialLinks | null
  badgeText?:       string | null
  compact?:         boolean
  className?:       string
}

export function ProfileHeroCard({
  name,
  subtitle,
  bio,
  activeTheme,
  activeAnimation,
  socialLinks,
  badgeText,
  compact = false,
  className,
}: ProfileHeroCardProps) {
  const theme = activeTheme ? THEME_STYLES[activeTheme] : null
  const isPulse = activeAnimation === "anim-golden-pulse"
  const isOrbit = activeAnimation === "anim-neon-orbit"

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-3xl border text-center shadow-md transition-all",
        compact ? "p-4" : "p-6 sm:p-7",
        theme
          ? theme.cardClass
          : "border-border/70 bg-gradient-to-br from-primary/10 via-card to-accent/10",
        isPulse && "ring-2 ring-amber-400/75 shadow-[0_0_30px_rgba(227,184,79,0.35)]",
        className
      )}
    >
      {/* Subtle decorative radial glow */}
      <div
        aria-hidden
        className="pointer-events-none absolute -end-12 -top-12 size-44 rounded-full bg-white/10 blur-2xl"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -bottom-12 -start-12 size-40 rounded-full bg-amber-400/10 blur-2xl"
      />

      <ProfileBackgroundEffects activeAnimation={activeAnimation} />

      <div className="relative flex flex-col items-center">
        {/* Avatar with optional Neon Orbit */}
        <div className="relative inline-grid place-items-center">
          {isOrbit && (
            <span
              aria-hidden
              className={cn(
                "absolute -inset-1.5 rounded-[28px] bg-gradient-to-tr from-amber-400 via-emerald-400 to-sky-400 opacity-90 blur-[1px] animate-spin",
                compact && "rounded-2xl"
              )}
              style={{ animationDuration: "4s" }}
            />
          )}
          <span
            className={cn(
              "relative grid place-items-center font-extrabold text-white shadow-lg transition-all",
              compact ? "size-14 rounded-2xl text-xl" : "size-20 rounded-3xl text-3xl",
              theme
                ? "bg-white/20 backdrop-blur-xs ring-2 ring-white/45"
                : "bg-gradient-to-br from-primary to-emerald-700 ring-2 ring-primary/30",
              isPulse && "animate-pulse ring-4 ring-amber-400/85 shadow-[0_0_24px_rgba(251,191,36,0.6)]"
            )}
          >
            {(name || "أ")[0]}
          </span>
        </div>

        <p className={cn("font-display font-bold", compact ? "mt-2 text-sm" : "mt-3.5 text-xl")}>
          {name}
        </p>

        {subtitle && (
          <p className={cn(compact ? "text-[11px]" : "text-xs mt-0.5", theme ? "opacity-80" : "text-muted-foreground")}>
            {subtitle}
          </p>
        )}

        {!compact && bio && (
          <p
            className={cn(
              "mt-3 max-w-md rounded-2xl border px-4 py-2 text-xs sm:text-sm leading-relaxed",
              theme
                ? "border-white/15 bg-black/20 text-white/95"
                : "border-border/60 bg-background/70 text-foreground/90"
            )}
          >
            “{bio}”
          </p>
        )}

        {!compact && (theme || activeAnimation || badgeText) && (
          <div className="mt-3.5 flex flex-wrap items-center justify-center gap-1.5">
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

        {!compact && (socialLinks?.facebook || socialLinks?.youtube || socialLinks?.instagram) && (
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            {socialLinks.facebook && (
              <a
                href={socialLinks.facebook}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full border border-blue-400/40 bg-blue-600/20 px-3 py-1.5 text-xs font-bold text-blue-200 transition-transform hover:scale-105"
              >
                <FacebookIcon className="size-3.5" />
                فيسبوك
              </a>
            )}
            {socialLinks.youtube && (
              <a
                href={socialLinks.youtube}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full border border-rose-400/40 bg-rose-600/20 px-3 py-1.5 text-xs font-bold text-rose-200 transition-transform hover:scale-105"
              >
                <YoutubeIcon className="size-3.5" />
                يوتيوب
              </a>
            )}
            {socialLinks.instagram && (
              <a
                href={socialLinks.instagram}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full border border-pink-400/40 bg-pink-600/20 px-3 py-1.5 text-xs font-bold text-pink-200 transition-transform hover:scale-105"
              >
                <InstagramIcon className="size-3.5" />
                إنستجرام
              </a>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
