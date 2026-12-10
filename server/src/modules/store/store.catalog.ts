export type ShopItemKind = "theme" | "animation";

export interface ShopCatalogItem {
  id: string;
  kind: ShopItemKind;
  name: string;
  description: string;
  price: number;
  preview: string;
}

export const SHOP_CATALOG: ShopCatalogItem[] = [
  // ── Themes ────────────────────────────────────────────────
  {
    id: "theme-royal-emerald",
    kind: "theme",
    name: "الزمرد الملكي",
    description: "تدرج زمردي فاخر مع لمسات ذهبية راقية لملفك الشخصي",
    price: 15,
    preview: "from-emerald-800 via-emerald-900 to-teal-950",
  },
  {
    id: "theme-golden-sunset",
    kind: "theme",
    name: "الغروب الذهبي",
    description: "خلفية عنبرية دافئة تعكس التميز والتفوق",
    price: 20,
    preview: "from-amber-600 via-orange-700 to-rose-900",
  },
  {
    id: "theme-starry-night",
    kind: "theme",
    name: "ليل النجوم",
    description: "سماء ليلية عميقة باللون النيلي والذهبي",
    price: 25,
    preview: "from-slate-900 via-indigo-950 to-slate-950",
  },
  {
    id: "theme-aurora-purple",
    kind: "theme",
    name: "الشفق الملكي",
    description: "ألوان شفق أرجوانية وبنفسجية متدرجة",
    price: 30,
    preview: "from-purple-800 via-fuchsia-900 to-indigo-950",
  },
  {
    id: "theme-crimson-rose",
    kind: "theme",
    name: "الورد القرمزي",
    description: "مظهر ياقوتي أنيق وحيوي يبرز حضورك",
    price: 20,
    preview: "from-rose-700 via-pink-800 to-rose-950",
  },
  {
    id: "theme-ocean-sky",
    kind: "theme",
    name: "المحيط الهادئ",
    description: "تدرج فيروزي وأزرق عميق يمنح ملفك هدوءاً وفخامة",
    price: 25,
    preview: "from-cyan-700 via-teal-800 to-slate-950",
  },

  // ── Animations ────────────────────────────────────────────
  {
    id: "anim-golden-pulse",
    kind: "animation",
    name: "الهالة الذهبية النابضة",
    description: "توهج ذهبي نابض يحيط بصورتك الشخصية",
    price: 15,
    preview: "ring-golden-pulse",
  },
  {
    id: "anim-floating-stars",
    kind: "animation",
    name: "نجوم متلألئة",
    description: "نجوم ذهبية متلألئة تتحرك بنعومة في خلفية ملفك",
    price: 20,
    preview: "floating-stars",
  },
  {
    id: "anim-shimmer-wave",
    kind: "animation",
    name: "موجة البريق",
    description: "وميض ضوئي انسيابي يمر عبر بطاقة حسابك",
    price: 25,
    preview: "shimmer-wave",
  },
  {
    id: "anim-confetti-aura",
    kind: "animation",
    name: "هالة الاحتفال",
    description: "لمسات احتفالية متحركة تزين ملفك أمام الجميع",
    price: 35,
    preview: "confetti-aura",
  },
  {
    id: "anim-neon-orbit",
    kind: "animation",
    name: "مدار النور",
    description: "حلقة ضوئية دوّارة تحيط بصورتك بأسلوب احترافي",
    price: 30,
    preview: "neon-orbit",
  },
];

export function findShopItem(itemId: string): ShopCatalogItem | undefined {
  return SHOP_CATALOG.find((item) => item.id === itemId);
}
