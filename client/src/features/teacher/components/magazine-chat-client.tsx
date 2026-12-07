"use client"

import { useState, useTransition, useRef, useEffect, useCallback } from "react"
import { Send, Loader2, MessageCircle } from "lucide-react"
import { cn } from "@/shared/lib/tailwind-cn"
import { clientFetch } from "@/shared/lib/api-client"
import { sendMagazineMessageAction } from "@/features/teacher/actions/magazine.action"
import type { ApiMagazineMessage } from "@/shared/types/api"

// ─────────────────────────────────────────────────────────────────────────────
// Props
// ─────────────────────────────────────────────────────────────────────────────

interface Props {
  groupId:        string
  initialMessages: ApiMagazineMessage[]
  currentUserId:  string
}

// ─────────────────────────────────────────────────────────────────────────────
// Message bubble
// ─────────────────────────────────────────────────────────────────────────────

function MessageBubble({
  msg,
  isOwn,
}: {
  msg:   ApiMagazineMessage
  isOwn: boolean
}) {
  const name   = msg.author.name ?? ""
  const avatar = name[0] ?? "؟"
  const time   = new Date(msg.createdAt).toLocaleTimeString("ar-EG", {
    hour:   "2-digit",
    minute: "2-digit",
  })

  return (
    <div className={cn("flex items-end gap-2 max-w-[85%]", isOwn ? "ms-auto flex-row-reverse" : "")}>
      {/* Avatar */}
      <span className="grid size-7 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground text-xs font-bold">
        {avatar}
      </span>

      <div className={cn("flex flex-col gap-0.5", isOwn ? "items-end" : "")}>
        {/* Name */}
        <span className="text-[10px] text-muted-foreground px-1">{name}</span>

        {/* Bubble */}
        <div
          className={cn(
            "rounded-2xl px-3.5 py-2 text-sm leading-relaxed shadow-sm",
            isOwn
              ? "rounded-se-sm bg-primary text-primary-foreground"
              : "rounded-ss-sm bg-muted text-foreground"
          )}
        >
          {msg.content}
        </div>

        {/* Time */}
        <span className="text-[10px] text-muted-foreground px-1">{time}</span>
      </div>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Main chat component
// ─────────────────────────────────────────────────────────────────────────────

export function MagazineChatClient({ groupId, initialMessages, currentUserId }: Props) {
  const [messages, setMessages]  = useState<ApiMagazineMessage[]>(initialMessages)
  const [input, setInput]        = useState("")
  const [pending, start]         = useTransition()
  const [err, setErr]            = useState("")
  const bottomRef                = useRef<HTMLDivElement>(null)
  const inputRef                 = useRef<HTMLTextAreaElement>(null)

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [messages.length])

  // Poll every 15 s for new messages
  const fetchMessages = useCallback(async () => {
    try {
      const data = await clientFetch<ApiMagazineMessage[]>(
        `/api/groups/${groupId}/magazine/chat?limit=50`
      )
      if (Array.isArray(data)) setMessages(data)
    } catch {
      // silent — will retry on next interval
    }
  }, [groupId])

  useEffect(() => {
    const id = setInterval(fetchMessages, 15_000)
    return () => clearInterval(id)
  }, [fetchMessages])

  const send = () => {
    const content = input.trim()
    if (!content) return
    setErr("")
    start(async () => {
      const r = await sendMagazineMessageAction(groupId, content)
      if (r.error) {
        setErr(r.error)
      } else {
        setInput("")
        // Optimistic: append and then refresh from server
        if (r.message) setMessages(prev => [...prev, r.message!])
        await fetchMessages()
      }
    })
  }

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault()
      send()
    }
  }

  return (
    <div className="flex flex-col h-[calc(100vh-10rem)] max-h-[640px] rounded-2xl border border-border/60 bg-card shadow-sm overflow-hidden">

      {/* Header */}
      <div className="flex items-center gap-2 border-b border-border/40 bg-muted/30 px-4 py-3">
        <MessageCircle className="size-4 text-primary" />
        <span className="text-sm font-bold">شات هيئة المجلة</span>
        <span className="ms-auto text-xs text-muted-foreground">{messages.length} رسالة</span>
      </div>

      {/* Messages area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.length === 0 && (
          <div className="flex h-full items-center justify-center">
            <p className="text-sm text-muted-foreground">لا توجد رسائل بعد — ابدأ المحادثة!</p>
          </div>
        )}
        {messages.map(msg => (
          <MessageBubble
            key={msg._id}
            msg={msg}
            isOwn={(msg.author._id ?? msg.author.id) === currentUserId}
          />
        ))}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className="border-t border-border/40 bg-card p-3">
        {err && <p className="mb-2 text-xs text-destructive">{err}</p>}
        <div className="flex items-end gap-2">
          <textarea
            ref={inputRef}
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder="اكتب رسالة... (Enter للإرسال)"
            rows={1}
            className="flex-1 resize-none rounded-xl border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring min-h-[38px] max-h-[120px]"
            style={{ fieldSizing: "content" } as React.CSSProperties}
            disabled={pending}
          />
          <button
            type="button"
            onClick={send}
            disabled={pending || !input.trim()}
            aria-label="إرسال"
            className={cn(
              "grid size-9 shrink-0 place-items-center rounded-xl transition-all",
              input.trim() && !pending
                ? "bg-primary text-primary-foreground hover:bg-primary/90 active:scale-95 shadow-sm"
                : "bg-muted text-muted-foreground cursor-not-allowed"
            )}
          >
            {pending
              ? <Loader2 className="size-4 animate-spin" />
              : <Send className="size-4" />
            }
          </button>
        </div>
        <p className="mt-1.5 text-[10px] text-muted-foreground/60">
          Shift+Enter للسطر الجديد
        </p>
      </div>
    </div>
  )
}
