export interface ShopItem {
  id:          string
  kind:        "theme" | "animation"
  name:        string
  description: string
  price:       number
  preview:     string
}

export interface StoreOverview {
  balance:         number
  totalEarned:     number
  spentCoins:      number
  ownedItems:      string[]
  activeTheme:     string | null
  activeAnimation: string | null
  catalog:         ShopItem[]
}

export const THEME_STYLES: Record<string, { cardClass: string; badgeClass: string; label: string }> = {
  "theme-royal-emerald": {
    cardClass:  "bg-gradient-to-br from-emerald-800 via-emerald-900 to-teal-950 text-amber-50 border-amber-400/50",
    badgeClass: "bg-amber-400/20 text-amber-200 border-amber-400/40",
    label:      "الزمرد الملكي",
  },
  "theme-golden-sunset": {
    cardClass:  "bg-gradient-to-br from-amber-600 via-orange-700 to-rose-900 text-amber-50 border-amber-300/60",
    badgeClass: "bg-white/15 text-amber-100 border-white/25",
    label:      "الغروب الذهبي",
  },
  "theme-starry-night": {
    cardClass:  "bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-950 text-sky-50 border-indigo-400/40",
    badgeClass: "bg-indigo-400/20 text-indigo-200 border-indigo-400/40",
    label:      "ليل النجوم",
  },
  "theme-aurora-purple": {
    cardClass:  "bg-gradient-to-br from-purple-800 via-fuchsia-900 to-indigo-950 text-purple-50 border-fuchsia-400/45",
    badgeClass: "bg-fuchsia-400/20 text-fuchsia-200 border-fuchsia-400/40",
    label:      "الشفق الملكي",
  },
  "theme-crimson-rose": {
    cardClass:  "bg-gradient-to-br from-rose-700 via-pink-800 to-rose-950 text-rose-50 border-rose-300/45",
    badgeClass: "bg-rose-300/20 text-rose-100 border-rose-300/40",
    label:      "الورد القرمزي",
  },
  "theme-ocean-sky": {
    cardClass:  "bg-gradient-to-br from-cyan-700 via-teal-800 to-slate-950 text-cyan-50 border-cyan-300/45",
    badgeClass: "bg-cyan-300/20 text-cyan-100 border-cyan-300/40",
    label:      "المحيط الهادئ",
  },
}

export const ANIMATION_NAMES: Record<string, string> = {
  "anim-golden-pulse":   "الهالة الذهبية النابضة",
  "anim-floating-stars": "نجوم متلألئة",
  "anim-shimmer-wave":   "موجة البريق",
  "anim-confetti-aura":  "هالة الاحتفال",
  "anim-neon-orbit":     "مدار النور",
}
