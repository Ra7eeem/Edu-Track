"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"
import { BASE_API_URL, HEADERS } from "@/shared/constant/api.constant"
import { getNextAuthToken } from "@/shared/lib/utils/auth.utils"
import type {
  ApiResponse,
  ApiMagazine,
  ApiMagazinePage,
  ApiMagazineEditor,
  ApiMagazineMessage,
  ApiMagazineBlock,
} from "@/shared/types/api"

// ─────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────

async function getAuthHeader(): Promise<{ Authorization?: string }> {
  const token = await getNextAuthToken()
  return token?.token ? HEADERS.authorize(token.token) : {}
}

function revalidateMagazine(groupId: string) {
  revalidatePath(`/teacher/group/${groupId}/magazine`)
  revalidatePath(`/student/group`)
}

export type MagazineActionState = { success?: boolean; error?: string }

// ─────────────────────────────────────────
// Publish / unpublish
// ─────────────────────────────────────────

export async function setMagazinePublishedAction(
  groupId:     string,
  isPublished: boolean
): Promise<MagazineActionState> {
  const auth = await getAuthHeader()
  if (!auth.Authorization) return { error: "غير مصرح" }
  try {
    const res = await fetch(`${BASE_API_URL}/api/groups/${groupId}/magazine/publish`, {
      method:  "PUT",
      headers: { ...HEADERS.JsonBody, ...auth },
      body:    JSON.stringify({ isPublished }),
    })
    const json: ApiResponse<ApiMagazine> = await res.json()
    if (!res.ok || !json.success) return { error: json.message || "حدث خطأ" }
    revalidateMagazine(groupId)
    return { success: true }
  } catch (e: unknown) {
    return { error: (e as Error).message ?? "حدث خطأ غير متوقع" }
  }
}

// ─────────────────────────────────────────
// Set editors
// ─────────────────────────────────────────

const setEditorsSchema = z.object({
  studentIds: z.array(z.string()).max(20),
})

export async function setMagazineEditorsAction(
  groupId:    string,
  studentIds: string[]
): Promise<MagazineActionState & { editors?: ApiMagazineEditor[] }> {
  const parsed = setEditorsSchema.safeParse({ studentIds })
  if (!parsed.success) return { error: "بيانات غير صالحة" }
  const auth = await getAuthHeader()
  if (!auth.Authorization) return { error: "غير مصرح" }
  try {
    const res = await fetch(`${BASE_API_URL}/api/groups/${groupId}/magazine/editors`, {
      method:  "PUT",
      headers: { ...HEADERS.JsonBody, ...auth },
      body:    JSON.stringify({ studentIds: parsed.data.studentIds }),
    })
    const json: ApiResponse<ApiMagazineEditor[]> = await res.json()
    if (!res.ok || !json.success) return { error: json.message || "حدث خطأ" }
    revalidateMagazine(groupId)
    return { success: true, editors: json.data }
  } catch (e: unknown) {
    return { error: (e as Error).message ?? "حدث خطأ غير متوقع" }
  }
}

// ─────────────────────────────────────────
// Add page
// ─────────────────────────────────────────

export async function addMagazinePageAction(
  groupId: string
): Promise<MagazineActionState & { page?: ApiMagazinePage }> {
  const auth = await getAuthHeader()
  if (!auth.Authorization) return { error: "غير مصرح" }
  try {
    const res = await fetch(`${BASE_API_URL}/api/groups/${groupId}/magazine/pages`, {
      method:  "POST",
      headers: { ...HEADERS.JsonBody, ...auth },
    })
    const json: ApiResponse<ApiMagazinePage> = await res.json()
    if (!res.ok || !json.success) return { error: json.message || "حدث خطأ" }
    revalidateMagazine(groupId)
    return { success: true, page: json.data }
  } catch (e: unknown) {
    return { error: (e as Error).message ?? "حدث خطأ غير متوقع" }
  }
}

// ─────────────────────────────────────────
// Delete page
// ─────────────────────────────────────────

export async function deleteMagazinePageAction(
  groupId: string,
  pageId:  string
): Promise<MagazineActionState> {
  const auth = await getAuthHeader()
  if (!auth.Authorization) return { error: "غير مصرح" }
  try {
    const res = await fetch(`${BASE_API_URL}/api/groups/${groupId}/magazine/pages/${pageId}`, {
      method:  "DELETE",
      headers: { ...HEADERS.JsonBody, ...auth },
    })
    const json: ApiResponse<{ success: boolean }> = await res.json()
    if (!res.ok || !json.success) return { error: json.message || "حدث خطأ" }
    revalidateMagazine(groupId)
    return { success: true }
  } catch (e: unknown) {
    return { error: (e as Error).message ?? "حدث خطأ غير متوقع" }
  }
}

// ─────────────────────────────────────────
// Reorder pages
// ─────────────────────────────────────────

export async function reorderMagazinePagesAction(
  groupId: string,
  pageIds: string[]
): Promise<MagazineActionState> {
  const auth = await getAuthHeader()
  if (!auth.Authorization) return { error: "غير مصرح" }
  try {
    const res = await fetch(`${BASE_API_URL}/api/groups/${groupId}/magazine/pages/reorder`, {
      method:  "PUT",
      headers: { ...HEADERS.JsonBody, ...auth },
      body:    JSON.stringify({ pageIds }),
    })
    const json: ApiResponse<ApiMagazinePage[]> = await res.json()
    if (!res.ok || !json.success) return { error: json.message || "حدث خطأ" }
    revalidateMagazine(groupId)
    return { success: true }
  } catch (e: unknown) {
    return { error: (e as Error).message ?? "حدث خطأ غير متوقع" }
  }
}

// ─────────────────────────────────────────
// Add text block
// ─────────────────────────────────────────

const textBlockSchema = z.object({
  title:   z.string().max(200).optional(),
  content: z.string().min(1).max(5000),
})

export async function addTextBlockAction(
  groupId: string,
  pageId:  string,
  dto:     { title?: string; content: string }
): Promise<MagazineActionState & { block?: ApiMagazineBlock }> {
  const parsed = textBlockSchema.safeParse(dto)
  if (!parsed.success) return { error: "بيانات غير صالحة" }
  const auth = await getAuthHeader()
  if (!auth.Authorization) return { error: "غير مصرح" }
  try {
    const res = await fetch(
      `${BASE_API_URL}/api/groups/${groupId}/magazine/pages/${pageId}/blocks/text`,
      {
        method:  "POST",
        headers: { ...HEADERS.JsonBody, ...auth },
        body:    JSON.stringify(parsed.data),
      }
    )
    const json: ApiResponse<ApiMagazineBlock> = await res.json()
    if (!res.ok || !json.success) return { error: json.message || "حدث خطأ" }
    revalidateMagazine(groupId)
    return { success: true, block: json.data }
  } catch (e: unknown) {
    return { error: (e as Error).message ?? "حدث خطأ غير متوقع" }
  }
}

// ─────────────────────────────────────────
// Add image block (FormData)
// ─────────────────────────────────────────

export async function addImageBlockAction(
  groupId:  string,
  pageId:   string,
  formData: FormData
): Promise<MagazineActionState & { block?: ApiMagazineBlock }> {
  const auth = await getAuthHeader()
  if (!auth.Authorization) return { error: "غير مصرح" }
  try {
    // Send multipart — do NOT set Content-Type, let the browser set it with boundary
    const res = await fetch(
      `${BASE_API_URL}/api/groups/${groupId}/magazine/pages/${pageId}/blocks/image`,
      {
        method:  "POST",
        headers: { ...auth },
        body:    formData,
      }
    )
    const json: ApiResponse<ApiMagazineBlock> = await res.json()
    if (!res.ok || !json.success) return { error: json.message || "حدث خطأ في رفع الصورة" }
    revalidateMagazine(groupId)
    return { success: true, block: json.data }
  } catch (e: unknown) {
    return { error: (e as Error).message ?? "حدث خطأ غير متوقع" }
  }
}

// ─────────────────────────────────────────
// Add video block (YouTube URL)
// ─────────────────────────────────────────

export async function addYoutubeVideoBlockAction(
  groupId:    string,
  pageId:     string,
  youtubeUrl: string,
  alt?:       string
): Promise<MagazineActionState & { block?: ApiMagazineBlock }> {
  const auth = await getAuthHeader()
  if (!auth.Authorization) return { error: "غير مصرح" }
  try {
    const res = await fetch(
      `${BASE_API_URL}/api/groups/${groupId}/magazine/pages/${pageId}/blocks/video`,
      {
        method:  "POST",
        headers: { ...HEADERS.JsonBody, ...auth },
        body:    JSON.stringify({ youtubeUrl, alt }),
      }
    )
    const json: ApiResponse<ApiMagazineBlock> = await res.json()
    if (!res.ok || !json.success) return { error: json.message || "حدث خطأ" }
    revalidateMagazine(groupId)
    return { success: true, block: json.data }
  } catch (e: unknown) {
    return { error: (e as Error).message ?? "حدث خطأ غير متوقع" }
  }
}

// ─────────────────────────────────────────
// Add video block (file upload)
// ─────────────────────────────────────────

export async function addVideoFileBlockAction(
  groupId:  string,
  pageId:   string,
  formData: FormData
): Promise<MagazineActionState & { block?: ApiMagazineBlock }> {
  const auth = await getAuthHeader()
  if (!auth.Authorization) return { error: "غير مصرح" }
  try {
    const res = await fetch(
      `${BASE_API_URL}/api/groups/${groupId}/magazine/pages/${pageId}/blocks/video`,
      {
        method:  "POST",
        headers: { ...auth },
        body:    formData,
      }
    )
    const json: ApiResponse<ApiMagazineBlock> = await res.json()
    if (!res.ok || !json.success) return { error: json.message || "حدث خطأ في رفع الفيديو" }
    revalidateMagazine(groupId)
    return { success: true, block: json.data }
  } catch (e: unknown) {
    return { error: (e as Error).message ?? "حدث خطأ غير متوقع" }
  }
}

// ─────────────────────────────────────────
// Update text block
// ─────────────────────────────────────────

export async function updateTextBlockAction(
  groupId: string,
  blockId: string,
  dto:     { title?: string | null; content?: string }
): Promise<MagazineActionState & { block?: ApiMagazineBlock }> {
  const auth = await getAuthHeader()
  if (!auth.Authorization) return { error: "غير مصرح" }
  try {
    const res = await fetch(
      `${BASE_API_URL}/api/groups/${groupId}/magazine/blocks/${blockId}/text`,
      {
        method:  "PATCH",
        headers: { ...HEADERS.JsonBody, ...auth },
        body:    JSON.stringify(dto),
      }
    )
    const json: ApiResponse<ApiMagazineBlock> = await res.json()
    if (!res.ok || !json.success) return { error: json.message || "حدث خطأ" }
    revalidateMagazine(groupId)
    return { success: true, block: json.data }
  } catch (e: unknown) {
    return { error: (e as Error).message ?? "حدث خطأ غير متوقع" }
  }
}

// ─────────────────────────────────────────
// Delete block
// ─────────────────────────────────────────

export async function deleteBlockAction(
  groupId: string,
  blockId: string
): Promise<MagazineActionState> {
  const auth = await getAuthHeader()
  if (!auth.Authorization) return { error: "غير مصرح" }
  try {
    const res = await fetch(
      `${BASE_API_URL}/api/groups/${groupId}/magazine/blocks/${blockId}`,
      {
        method:  "DELETE",
        headers: { ...HEADERS.JsonBody, ...auth },
      }
    )
    const json: ApiResponse<{ success: boolean }> = await res.json()
    if (!res.ok || !json.success) return { error: json.message || "حدث خطأ" }
    revalidateMagazine(groupId)
    return { success: true }
  } catch (e: unknown) {
    return { error: (e as Error).message ?? "حدث خطأ غير متوقع" }
  }
}

// ─────────────────────────────────────────
// Reorder blocks
// ─────────────────────────────────────────

export async function reorderBlocksAction(
  groupId:  string,
  pageId:   string,
  blockIds: string[]
): Promise<MagazineActionState> {
  const auth = await getAuthHeader()
  if (!auth.Authorization) return { error: "غير مصرح" }
  try {
    const res = await fetch(
      `${BASE_API_URL}/api/groups/${groupId}/magazine/pages/${pageId}/blocks/reorder`,
      {
        method:  "PUT",
        headers: { ...HEADERS.JsonBody, ...auth },
        body:    JSON.stringify({ blockIds }),
      }
    )
    const json: ApiResponse<ApiMagazineBlock[]> = await res.json()
    if (!res.ok || !json.success) return { error: json.message || "حدث خطأ" }
    revalidateMagazine(groupId)
    return { success: true }
  } catch (e: unknown) {
    return { error: (e as Error).message ?? "حدث خطأ غير متوقع" }
  }
}

// ─────────────────────────────────────────
// Send chat message
// ─────────────────────────────────────────

const chatSchema = z.object({ content: z.string().min(1).max(1000) })

export async function sendMagazineMessageAction(
  groupId: string,
  content: string
): Promise<MagazineActionState & { message?: ApiMagazineMessage }> {
  const parsed = chatSchema.safeParse({ content })
  if (!parsed.success) return { error: "الرسالة لا تكون فارغة" }
  const auth = await getAuthHeader()
  if (!auth.Authorization) return { error: "غير مصرح" }
  try {
    const res = await fetch(`${BASE_API_URL}/api/groups/${groupId}/magazine/chat`, {
      method:  "POST",
      headers: { ...HEADERS.JsonBody, ...auth },
      body:    JSON.stringify({ content: parsed.data.content }),
    })
    const json: ApiResponse<ApiMagazineMessage> = await res.json()
    if (!res.ok || !json.success) return { error: json.message || "حدث خطأ" }
    return { success: true, message: json.data }
  } catch (e: unknown) {
    return { error: (e as Error).message ?? "حدث خطأ غير متوقع" }
  }
}
