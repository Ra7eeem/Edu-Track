"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"
import { BASE_API_URL, HEADERS } from "@/shared/constant/api.constant"
import { getNextAuthToken } from "@/shared/lib/utils/auth.utils"
import type { ApiResponse, ApiAttendancePointSettings } from "@/shared/types/api"

// ─────────────────────────────────────────
// Zod schema (mirrors server updateAttendancePointSettingsSchema)
// ─────────────────────────────────────────

const ruleSchema = z.discriminatedUnion("kind", [
  z.object({
    kind:       z.literal("all"),
    minMembers: z.number().int().min(2),
    points:     z.number().int().min(0).max(20),
  }),
  z.object({
    kind:              z.literal("count"),
    presentCount:      z.number().int().min(0),
    points:            z.number().int().min(0).max(20),
    whenTeamLargerThan: z.number().int().min(1).optional(),
  }),
])

const schema = z.object({
  enabled: z.boolean(),
  rules:   z.array(ruleSchema).min(1).max(20),
})

// ─────────────────────────────────────────
// Action state
// ─────────────────────────────────────────

export interface AttendancePointSettingsActionState {
  success?: boolean
  error?:   string
}

// ─────────────────────────────────────────
// Server Action
// ─────────────────────────────────────────

export async function saveAttendancePointSettingsAction(
  groupId:  string,
  settings: ApiAttendancePointSettings
): Promise<AttendancePointSettingsActionState> {
  // Validate on the server side even though the client also validates
  const parsed = schema.safeParse(settings)
  if (!parsed.success) {
    return { error: "بيانات الإعداد غير صالحة" }
  }

  const token = await getNextAuthToken()
  if (!token?.token) return { error: "غير مصرح" }

  try {
    const res = await fetch(
      `${BASE_API_URL}/api/teams/classroom/${groupId}/attendance-points-settings`,
      {
        method: "PUT",
        headers: {
          ...HEADERS.JsonBody,
          ...HEADERS.authorize(token.token),
        },
        body: JSON.stringify(parsed.data),
      }
    )

    const json: ApiResponse<ApiAttendancePointSettings> = await res.json()
    if (!res.ok || !json.success) {
      return { error: json.message || "حدث خطأ أثناء حفظ الإعداد" }
    }

    // Revalidate all pages that use attendance points (ranking reflects scoring)
    revalidatePath(`/teacher/group/${groupId}/teams`)
    revalidatePath(`/teacher/group/${groupId}/ranking`)
    revalidatePath(`/teacher/group/${groupId}`)

    return { success: true }
  } catch (e: unknown) {
    const err = e as { message?: string }
    return { error: err?.message ?? "حدث خطأ غير متوقع" }
  }
}
