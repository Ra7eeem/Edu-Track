"use client"

import { useState } from "react"
import { Check, Share2 } from "lucide-react"

export function CopyProfileLinkButton() {
  const [copied, setCopied] = useState(false)

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // ignore clipboard errors
    }
  }

  return (
    <button
      type="button"
      onClick={copy}
      className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card/90 px-3.5 py-1.5 text-xs font-medium text-muted-foreground backdrop-blur-xs transition-colors hover:bg-muted hover:text-foreground"
    >
      {copied ? (
        <>
          <Check className="size-3.5 text-emerald-500" />
          تم نسخ الرابط
        </>
      ) : (
        <>
          <Share2 className="size-3.5" />
          مشاركة الحساب
        </>
      )}
    </button>
  )
}
