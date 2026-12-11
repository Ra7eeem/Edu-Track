export type ShopItemKind = "theme" | "animation" | "feature";

export interface ShopCatalogItem {
  id: string;
  kind: ShopItemKind;
  name: string;
  description: string;
  price: number;
  preview: string;
}

export const SHOP_CATALOG: ShopCatalogItem[] = [
  // ── Background Themes (8) ─────────────────────────────────
  {
    id: "theme-royal-emerald",
    kind: "theme",
    name: "الزمرد الملكي",
    description: "خلفية زمردية فاخرة بلمسات ذهبية متناغمة مع هوية معراج",
    price: 15,
    preview: "from-emerald-900 via-[#12503B] to-teal-950",
  },
  {
    id: "theme-obsidian-gold",
    kind: "theme",
    name: "الأوبسيديان الذهبي",
    description: "خلفية داكنة فخمة بإطارات ولمعان ذهبي ملكي",
    price: 30,
    preview: "from-zinc-950 via-neutral-900 to-amber-950",
  },
  {
    id: "theme-parchment-gold",
    kind: "theme",
    name: "المخطوطة الذهبية",
    description: "خلفية ورقية فاتحة دافئة مستوحاة من التراث العربي الأصيل",
    price: 20,
    preview: "from-[#FBF6E8] via-[#F4ECD8] to-[#EADBB5]",
  },
  {
    id: "theme-starry-night",
    kind: "theme",
    name: "ليل النجوم",
    description: "سماء ليلية عميقة باللون النيلي الهادئ",
    price: 25,
    preview: "from-slate-950 via-indigo-950 to-slate-900",
  },
  {
    id: "theme-ocean-sky",
    kind: "theme",
    name: "المحيط الهادئ",
    description: "تدرج فيروزي وأزرق عميق يمنح حسابك هدوءاً وفخامة",
    price: 25,
    preview: "from-cyan-900 via-teal-900 to-slate-950",
  },
  {
    id: "theme-golden-sunset",
    kind: "theme",
    name: "الغروب الذهبي",
    description: "خلفية عنبرية دافئة تعكس التميز والتفوق",
    price: 20,
    preview: "from-amber-800 via-orange-900 to-rose-950",
  },
  {
    id: "theme-aurora-purple",
    kind: "theme",
    name: "الشفق الملكي",
    description: "ألوان شفق أرجوانية وبنفسجية متدرجة",
    price: 30,
    preview: "from-purple-900 via-fuchsia-950 to-indigo-950",
  },
  {
    id: "theme-crimson-rose",
    kind: "theme",
    name: "الورد القرمزي",
    description: "مظهر ياقوتي أنيق وحيوي يبرز حضورك",
    price: 20,
    preview: "from-rose-900 via-pink-950 to-slate-950",
  },

  // ── Ramadan & Eid Seasonal Themes ─────────────────────────
  {
    id: "theme-ramadan-lanterns",
    kind: "theme",
    name: "ليالي رمضان الذهبية 🌙",
    description: "خلفية رمضانية فاخرة بالزمرد والذهب مع أجواء الفوانيس والهلال",
    price: 30,
    preview: "from-[#06241B] via-[#0E3F30] to-[#1A1405]",
  },
  {
    id: "theme-ramadan-royal",
    kind: "theme",
    name: "هلال رمضان الملكي ✨",
    description: "ليلة رمضانية عميقة باللون النيلي والذهبي اللامع",
    price: 35,
    preview: "from-[#070B1E] via-[#131C42] to-[#1D1508]",
  },
  {
    id: "theme-eid-joy",
    kind: "theme",
    name: "بهجة العيد المبارك 🎉",
    description: "ألوان احتفالية مشرقة بالفيروزي والذهبي لبهجة العيد",
    price: 30,
    preview: "from-emerald-700 via-teal-800 to-amber-900",
  },
  {
    id: "theme-eid-blossom",
    kind: "theme",
    name: "فجر العيد الذهبي 🌸",
    description: "تدرج دافئ مشرق بألوان الفجر والذهب للاحتفال بالعيد",
    price: 25,
    preview: "from-rose-800 via-amber-800 to-amber-950",
  },

  // ── Background & Profile Animations (11) ──────────────────
  {
    id: "anim-ramadan-lanterns",
    kind: "animation",
    name: "فوانيس رمضان المضيئة 🏮",
    description: "فوانيس رمضانية متوهجة وهلال ذهبي يتمايل بلطف في الخلفية",
    price: 30,
    preview: "ramadan-lanterns",
  },
  {
    id: "anim-eid-fireworks",
    kind: "animation",
    name: "ألعاب العيد الاحتفالية 🎆",
    description: "أضواء ونجوم احتفالية مشرقة تتلألأ احتفالاً بالعيد",
    price: 35,
    preview: "eid-fireworks",
  },
  {
    id: "anim-aurora-drift",
    kind: "animation",
    name: "الشفق المتحرك",
    description: "أضواء شفقية ناعمة تتحرك بانسيابية في خلفية الحساب بالكامل",
    price: 25,
    preview: "aurora-drift",
  },
  {
    id: "anim-floating-stars",
    kind: "animation",
    name: "نجوم متلألئة",
    description: "نجوم ذهبية متلألئة تتحرك بنعومة في خلفية حسابك",
    price: 20,
    preview: "floating-stars",
  },
  {
    id: "anim-geometric-spin",
    kind: "animation",
    name: "زخرفة هندسية دوّارة",
    description: "نجمة هندسية إسلامية تدور ببطء وأناقة في الخلفية",
    price: 30,
    preview: "geometric-spin",
  },
  {
    id: "anim-rising-sparks",
    kind: "animation",
    name: "شرارات النور الصاعدة",
    description: "نقاط ضوئية ذهبية تصعد برفق عبر خلفية الحساب",
    price: 25,
    preview: "rising-sparks",
  },
  {
    id: "anim-crescent-glow",
    kind: "animation",
    name: "وهج الهلال والسكينة",
    description: "هلال متوهج مع نجوم هادئة تزين الخلفية",
    price: 20,
    preview: "crescent-glow",
  },
  {
    id: "anim-shimmer-wave",
    kind: "animation",
    name: "موجة البريق",
    description: "وميض ضوئي انسيابي يمر عبر الخلفية وبطاقة حسابك",
    price: 25,
    preview: "shimmer-wave",
  },
  {
    id: "anim-golden-pulse",
    kind: "animation",
    name: "الهالة الذهبية النابضة",
    description: "توهج ذهبي نابض يحيط بصورتك وخلفية حسابك",
    price: 15,
    preview: "ring-golden-pulse",
  },
  {
    id: "anim-neon-orbit",
    kind: "animation",
    name: "مدار النور",
    description: "حلقة ضوئية دوّارة تحيط بصورتك بأسلوب احترافي",
    price: 30,
    preview: "neon-orbit",
  },
  {
    id: "anim-confetti-aura",
    kind: "animation",
    name: "هالة الاحتفال",
    description: "لمسات احتفالية متحركة تزين ملفك أمام الجميع",
    price: 35,
    preview: "confetti-aura",
  },

  // ── Profile Features ──────────────────────────────────────
  {
    id: "feat-social-links",
    kind: "feature",
    name: "روابط التواصل الاجتماعي 🔗",
    description: "أضف حساب فيسبوك أو قناة يوتيوب أو إنستجرام ليظهر في ملفك أمام الجميع",
    price: 25,
    preview: "social-links",
  },
];

export function findShopItem(itemId: string): ShopCatalogItem | undefined {
  return SHOP_CATALOG.find((item) => item.id === itemId);
}
