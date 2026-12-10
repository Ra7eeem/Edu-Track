"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Pencil, Check, X, Loader2, Quote } from "lucide-react"
import { clientFetch } from "@/shared/lib/api-client"
import { Button } from "@/shared/components/ui/button"

interface Props {
  initialBio?: string | null
}

export function StudentBioEditor({ initialBio }: Props) {
  const router = useRouter()
  const [editing, setEditing] = useState(false)
  const [bio, setBio] = useState(initialBio ?? "")
  const [saving, setSaving] = useState(false)
  const [err, setErr] = useState("")

  const save = async () => {
    setSaving(true)
    setErr("")
    try {
      await clientFetch("/api/students/me", {
        method: "PATCH",
        data: { bio: bio.trim() || null },
      })
      setEditing(false)
      router.refresh()
    } catch (e: unknown) {
      setErr((e as { message?: string })?.message ?? "تعذر حفظ الوصف")
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="rounded-2xl border border-border/60 bg-card p-4 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-xs font-bold text-foreground">
          <Quote className="size-3.5 text-primary" />
          جملة الوصف (Bio)
        </span>
        {!editing && (
          <button
            type="button"
            onClick={() => { setBio(initialBio ?? ""); setErr(""); setEditing(true) }}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-primary hover:bg-primary/10 transition-colors"
          >
            <Pencil className="size-3" />
            {initialBio ? "تعديل" : "إضافة وصف"}
          </button>
        )}
      </div>

      {editing ? (
        <div className="mt-2.5 space-y-2">
          <textarea
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            maxLength={160}
            rows={2}
            placeholder="اكتب جملة قصيرة تعبر عنك أو عن هدفك..."
            className="w-full resize-none rounded-xl border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
          />
          {err && <p className="text-xs text-destructive">{err}</p>}
          <div className="flex items-center justify-between">
            <span className="text-[11px] text-muted-foreground tabular-nums">
              {bio.length} / 160
            </span>
            <div className="flex items-center gap-1.5">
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
                حفظ
              </Button>
            </div>
          </div>
        </div>
      ) : (
        <p className="mt-1.5 text-xs text-muted-foreground leading-relaxed">
          {initialBio || "لم تضف جملة وصف بعد — أضف نبذة قصيرة تظهر للجميع في حسابك."}
        </p>
      )}
    </div>
  )
}
