"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { Lock, Link2, Check, Loader2, Pencil, X } from "lucide-react"
import { FacebookIcon, YoutubeIcon, InstagramIcon } from "@/features/store/components/social-icons"
import { clientFetch } from "@/shared/lib/api-client"
import { Button } from "@/shared/components/ui/button"
import type { ProfileSocialLinks } from "@/features/store/components/profile-hero-card"

interface Props {
  unlocked:     boolean
  initialLinks?: ProfileSocialLinks | null
}

export function StudentSocialLinksEditor({ unlocked, initialLinks }: Props) {
  const router = useRouter()
  const [editing, setEditing] = useState(false)
  const [facebook,  setFacebook]  = useState(initialLinks?.facebook ?? "")
  const [youtube,   setYoutube]   = useState(initialLinks?.youtube ?? "")
  const [instagram, setInstagram] = useState(initialLinks?.instagram ?? "")
  const [saving, setSaving] = useState(false)
  const [err, setErr] = useState("")

  const save = async () => {
    setSaving(true)
    setErr("")
    try {
      await clientFetch("/api/students/me", {
        method: "PATCH",
        data: {
          socialLinks: {
            facebook:  facebook.trim() || null,
            youtube:   youtube.trim() || null,
            instagram: instagram.trim() || null,
          },
        },
      })
      setEditing(false)
      router.refresh()
    } catch (e: unknown) {
      setErr((e as { message?: string })?.message ?? "تعذر حفظ الروابط")
    } finally {
      setSaving(false)
    }
  }

  if (!unlocked) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-dashed border-amber-400/50 bg-card/80 p-4 shadow-sm">
        <div className="flex items-center gap-3 min-w-0">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
            <Lock className="size-4" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-bold text-foreground">روابط التواصل الاجتماعي</p>
            <p className="text-[11px] text-muted-foreground">
              اشترِ الميزة من المتجر لإضافة فيسبوك ويوتيوب وإنستجرام في حسابك
            </p>
          </div>
        </div>
        <Link
          href="/student/store"
          className="shrink-0 rounded-xl bg-amber-500/15 px-3 py-1.5 text-xs font-bold text-amber-600 hover:bg-amber-500/25 dark:text-amber-300"
        >
          المتجر ←
        </Link>
      </div>
    )
  }

  return (
    <div className="rounded-2xl border border-border/60 bg-card p-4 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-xs font-bold text-foreground">
          <Link2 className="size-3.5 text-primary" />
          روابط التواصل الاجتماعي
        </span>
        {!editing && (
          <button
            type="button"
            onClick={() => { setErr(""); setEditing(true) }}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-primary hover:bg-primary/10 transition-colors"
          >
            <Pencil className="size-3" />
            تعديل الروابط
          </button>
        )}
      </div>

      {editing ? (
        <div className="mt-3 space-y-2.5">
          <label className="flex items-center gap-2 rounded-xl border border-input bg-background px-3 py-2">
            <FacebookIcon className="size-4 shrink-0 text-blue-500" />
            <input
              type="url"
              dir="ltr"
              value={facebook}
              onChange={(e) => setFacebook(e.target.value)}
              placeholder="https://facebook.com/username"
              className="w-full bg-transparent text-xs outline-none"
            />
          </label>
          <label className="flex items-center gap-2 rounded-xl border border-input bg-background px-3 py-2">
            <YoutubeIcon className="size-4 shrink-0 text-rose-500" />
            <input
              type="url"
              dir="ltr"
              value={youtube}
              onChange={(e) => setYoutube(e.target.value)}
              placeholder="https://youtube.com/@channel"
              className="w-full bg-transparent text-xs outline-none"
            />
          </label>
          <label className="flex items-center gap-2 rounded-xl border border-input bg-background px-3 py-2">
            <InstagramIcon className="size-4 shrink-0 text-pink-500" />
            <input
              type="url"
              dir="ltr"
              value={instagram}
              onChange={(e) => setInstagram(e.target.value)}
              placeholder="https://instagram.com/username"
              className="w-full bg-transparent text-xs outline-none"
            />
          </label>
          {err && <p className="text-xs text-destructive">{err}</p>}
          <div className="flex justify-end gap-1.5 pt-1">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={saving}
              onClick={() => setEditing(false)}
              className="h-8 gap-1 text-xs"
            >
              <X className="size-3.5" />
              إلغاء
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={saving}
              onClick={save}
              className="h-8 gap-1 text-xs"
            >
              {saving ? <Loader2 className="size-3.5 animate-spin" /> : <Check className="size-3.5" />}
              حفظ الروابط
            </Button>
          </div>
        </div>
      ) : (
        <p className="mt-1.5 text-xs text-muted-foreground">
          {initialLinks?.facebook || initialLinks?.youtube || initialLinks?.instagram
            ? "روابطك ظاهرة الآن في بطاقة حسابك أمام جميع أصدقائك."
            : "اضغط «تعديل الروابط» لإضافة حساب فيسبوك أو قناة يوتيوب أو إنستجرام."}
        </p>
      )}
    </div>
  )
}
