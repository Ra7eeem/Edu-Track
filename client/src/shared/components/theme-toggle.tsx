"use client"

import { Moon, Sun } from "lucide-react"
import { useTheme } from "next-themes"
import { useSyncExternalStore } from "react"
import { cn } from "@/shared/lib/tailwind-cn"

const emptySubscribe = () => () => {}

interface ThemeToggleProps {
  className?: string
  showLabel?: boolean
}

export function ThemeToggle({ className, showLabel = false }: ThemeToggleProps) {
  const { resolvedTheme, setTheme } = useTheme()

  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  )

  if (!mounted) {
    return (
      <div
        className={cn(
          "border border-border rounded flex items-center justify-center text-sm text-muted-foreground",
          showLabel ? "h-10 px-3.5 gap-2" : "size-9",
          className
        )}
      >
        <span className="size-4" />
        {showLabel && <span>الوضع</span>}
      </div>
    )
  }

  const isDark = resolvedTheme === "dark"
  const themeName = isDark ? "داكن" : "فاتح"

  return (
    <button
      onClick={() => setTheme(isDark ? "light" : "dark")}
      aria-label={isDark ? "التبديل إلى الوضع الفاتح" : "التبديل إلى الوضع الداكن"}
      title={themeName}
      className={cn(
        "inline-flex items-center justify-center border border-border rounded bg-transparent",
        "text-foreground text-sm font-medium hover:bg-muted transition-colors cursor-pointer",
        showLabel ? "h-10 px-3.5 gap-2" : "size-9",
        className
      )}
    >
      {isDark ? (
        <Moon className="size-4 text-accent" />
      ) : (
        <Sun className="size-4 text-accent" />
      )}
      {showLabel && (
        <span>
          الوضع: <span className="font-semibold text-accent">{themeName}</span>
        </span>
      )}
    </button>
  )
}
