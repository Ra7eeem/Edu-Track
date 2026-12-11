export interface ShopItem {
  id:          string
  kind:        "theme" | "animation" | "feature"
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

export interface ThemeStyleConfig {
  pageClass:  string
  cardClass:  string
  badgeClass: string
  label:      string
  isLight?:   boolean
}

export const THEME_STYLES: Record<string, ThemeStyleConfig> = {
  "theme-royal-emerald": {
    pageClass:  "bg-gradient-to-b from-[#0A291E] via-[#0F3C2C] to-[#081F17]",
    cardClass:  "bg-gradient-to-br from-emerald-800/95 via-[#12503B] to-teal-950 text-amber-50 border-amber-400/50",
    badgeClass: "bg-amber-400/20 text-amber-200 border-amber-400/40",
    label:      "الزمرد الملكي",
  },
  "theme-obsidian-gold": {
    pageClass:  "bg-gradient-to-b from-[#09090B] via-[#17130C] to-[#09090B]",
    cardClass:  "bg-gradient-to-br from-zinc-900 via-neutral-900 to-amber-950 text-amber-50 border-amber-400/60",
    badgeClass: "bg-amber-400/20 text-amber-200 border-amber-400/45",
    label:      "الأوبسيديان الذهبي",
  },
  "theme-parchment-gold": {
    pageClass:  "bg-gradient-to-b from-[#FBF6E8] via-[#F5EBD3] to-[#EFE2C1]",
    cardClass:  "bg-gradient-to-br from-[#FFFDF7] via-[#F7EDD4] to-[#EBD8AC] text-[#1B221E] border-[#C9A24B]/60",
    badgeClass: "bg-[#12503B]/10 text-[#12503B] border-[#12503B]/25",
    label:      "المخطوطة الذهبية",
    isLight:    true,
  },
  "theme-starry-night": {
    pageClass:  "bg-gradient-to-b from-[#060B19] via-[#0F172A] to-[#080D1E]",
    cardClass:  "bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-950 text-sky-50 border-indigo-400/45",
    badgeClass: "bg-indigo-400/20 text-indigo-200 border-indigo-400/40",
    label:      "ليل النجوم",
  },
  "theme-ocean-sky": {
    pageClass:  "bg-gradient-to-b from-[#06242C] via-[#0B3540] to-[#071D24]",
    cardClass:  "bg-gradient-to-br from-cyan-800 via-teal-900 to-slate-950 text-cyan-50 border-cyan-300/45",
    badgeClass: "bg-cyan-300/20 text-cyan-100 border-cyan-300/40",
    label:      "المحيط الهادئ",
  },
  "theme-golden-sunset": {
    pageClass:  "bg-gradient-to-b from-[#2A1308] via-[#3D1C0B] to-[#1E0C06]",
    cardClass:  "bg-gradient-to-br from-amber-700 via-orange-800 to-rose-950 text-amber-50 border-amber-300/60",
    badgeClass: "bg-white/15 text-amber-100 border-white/25",
    label:      "الغروب الذهبي",
  },
  "theme-aurora-purple": {
    pageClass:  "bg-gradient-to-b from-[#17092B] via-[#240F42] to-[#110722]",
    cardClass:  "bg-gradient-to-br from-purple-800 via-fuchsia-950 to-indigo-950 text-purple-50 border-fuchsia-400/45",
    badgeClass: "bg-fuchsia-400/20 text-fuchsia-200 border-fuchsia-400/40",
    label:      "الشفق الملكي",
  },
  "theme-crimson-rose": {
    pageClass:  "bg-gradient-to-b from-[#2B0A16] via-[#3D0F20] to-[#1E0710]",
    cardClass:  "bg-gradient-to-br from-rose-800 via-pink-900 to-rose-950 text-rose-50 border-rose-300/45",
    badgeClass: "bg-rose-300/20 text-rose-100 border-rose-300/40",
    label:      "الورد القرمزي",
  },
  "theme-ramadan-lanterns": {
    pageClass:  "bg-gradient-to-b from-[#06241B] via-[#0E3F30] to-[#141004]",
    cardClass:  "bg-gradient-to-br from-[#0A3528] via-[#12503B] to-[#2B2007] text-[#FBF6E8] border-[#E3B84F]/65",
    badgeClass: "bg-[#E3B84F]/20 text-[#F8DF8C] border-[#E3B84F]/45",
    label:      "ليالي رمضان الذهبية 🌙",
  },
  "theme-ramadan-royal": {
    pageClass:  "bg-gradient-to-b from-[#070B1E] via-[#111A3D] to-[#1A1306]",
    cardClass:  "bg-gradient-to-br from-[#0B1230] via-[#172352] to-[#2B1F09] text-amber-50 border-amber-400/60",
    badgeClass: "bg-amber-400/20 text-amber-200 border-amber-400/45",
    label:      "هلال رمضان الملكي ✨",
  },
  "theme-eid-joy": {
    pageClass:  "bg-gradient-to-b from-[#062C29] via-[#0B3E39] to-[#241B06]",
    cardClass:  "bg-gradient-to-br from-emerald-700 via-teal-800 to-amber-900 text-amber-50 border-amber-300/65",
    badgeClass: "bg-amber-300/20 text-amber-100 border-amber-300/45",
    label:      "بهجة العيد المبارك 🎉",
  },
  "theme-eid-blossom": {
    pageClass:  "bg-gradient-to-b from-[#2A0D1D] via-[#3D1428] to-[#261606]",
    cardClass:  "bg-gradient-to-br from-rose-700 via-amber-800 to-amber-950 text-amber-50 border-amber-300/60",
    badgeClass: "bg-amber-300/20 text-amber-100 border-amber-300/40",
    label:      "فجر العيد الذهبي 🌸",
  },
}

export const ANIMATION_NAMES: Record<string, string> = {
  "anim-ramadan-lanterns": "فوانيس رمضان المضيئة 🏮",
  "anim-eid-fireworks":    "ألعاب العيد الاحتفالية 🎆",
  "anim-aurora-drift":     "الشفق المتحرك",
  "anim-floating-stars":   "نجوم متلألئة",
  "anim-geometric-spin":   "زخرفة هندسية دوّارة",
  "anim-rising-sparks":    "شرارات النور الصاعدة",
  "anim-crescent-glow":    "وهج الهلال والسكينة",
  "anim-shimmer-wave":     "موجة البريق",
  "anim-golden-pulse":     "الهالة الذهبية النابضة",
  "anim-neon-orbit":       "مدار النور",
  "anim-confetti-aura":    "هالة الاحتفال",
}
