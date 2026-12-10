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
  ApiMagazineComment,
  ApiBlockAlign,
  ApiBlockTextStyle,
  ApiMagazineTheme,
  ApiMagazinePageLayout,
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
  revalidatePath(`/student/group/magazine`)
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

const magazineAppearanceSchema = z
  .object({
    backgroundColor: z
      .string()
      .regex(/^#[0-9a-fA-F]{6}$/, "لون الخلفية غير صالح")
      .nullable()
      .optional(),
    textColor: z
      .string()
      .regex(/^#[0-9a-fA-F]{6}$/, "لون النص غير صالح")
      .nullable()
      .optional(),
  })
  .refine(
    (dto) => dto.backgroundColor !== undefined || dto.textColor !== undefined,
    "أرسل لون خلفية أو لون نص"
  )

/** Set the magazine-wide background/text colors (null clears the override). */
export async function updateMagazineAppearanceAction(
  groupId: string,
  dto: {
    backgroundColor?: string | null
    textColor?: string | null
  }
): Promise<MagazineActionState & { magazine?: ApiMagazine }> {
  const parsed = magazineAppearanceSchema.safeParse(dto)
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "بيانات غير صالحة" }
  }
  const auth = await getAuthHeader()
  if (!auth.Authorization) return { error: "غير مصرح" }
  try {
    const res = await fetch(`${BASE_API_URL}/api/groups/${groupId}/magazine/appearance`, {
      method:  "PATCH",
      headers: { ...HEADERS.JsonBody, ...auth },
      body:    JSON.stringify(parsed.data),
    })
    const json: ApiResponse<ApiMagazine> = await res.json()
    if (!res.ok || !json.success) return { error: json.message || "حدث خطأ" }
    revalidateMagazine(groupId)
    return { success: true, magazine: json.data }
  } catch (e: unknown) {
    return { error: (e as Error).message ?? "حدث خطأ غير متوقع" }
  }
}

// ─────────────────────────────────────────
// Set editors
// ─────────────────────────────────────────

const setEditorsSchema = z.object({
  teamIds: z.array(z.string()).max(20),
})

export async function setMagazineEditorsAction(
  groupId: string,
  teamIds: string[]
): Promise<MagazineActionState & { editors?: ApiMagazineEditor[] }> {
  const parsed = setEditorsSchema.safeParse({ teamIds })
  if (!parsed.success) return { error: "بيانات غير صالحة" }
  const auth = await getAuthHeader()
  if (!auth.Authorization) return { error: "غير مصرح" }
  try {
    const res = await fetch(`${BASE_API_URL}/api/groups/${groupId}/magazine/editors`, {
      method:  "PUT",
      headers: { ...HEADERS.JsonBody, ...auth },
      body:    JSON.stringify({ teamIds: parsed.data.teamIds }),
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
// Update page layout / theme
// ─────────────────────────────────────────

const pageSettingsSchema = z.object({
  title:    z.string().max(160).nullable().optional(),
  subtitle: z.string().max(240).nullable().optional(),
  theme:    z.enum(["paper", "emerald", "midnight", "gold"]).optional(),
  layout:   z.enum(["flow", "canvas"]).optional(),
  isCover:  z.boolean().optional(),
})

export async function updateMagazinePageAction(
  groupId: string,
  pageId:  string,
  dto:     {
    title?: string | null
    subtitle?: string | null
    theme?: ApiMagazineTheme
    layout?: ApiMagazinePageLayout
    isCover?: boolean
  }
): Promise<MagazineActionState & { page?: ApiMagazinePage }> {
  const parsed = pageSettingsSchema.safeParse(dto)
  if (!parsed.success) return { error: "بيانات غير صالحة" }
  const auth = await getAuthHeader()
  if (!auth.Authorization) return { error: "غير مصرح" }
  try {
    const res = await fetch(
      `${BASE_API_URL}/api/groups/${groupId}/magazine/pages/${pageId}`,
      {
        method:  "PATCH",
        headers: { ...HEADERS.JsonBody, ...auth },
        body:    JSON.stringify(parsed.data),
      }
    )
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

const blockStyleSchema = {
  align:     z.enum(["start", "center", "end"]).optional(),
  fontSize:  z.number().int().min(12).max(48).optional(),
  textStyle: z.enum(["body", "heading", "quote", "caption"]).optional(),
  width:     z.number().int().min(25).max(100).optional(),
}

const textBlockSchema = z.object({
  title:   z.string().max(200).optional(),
  content: z.string().min(1).max(5000),
  ...blockStyleSchema,
})

export async function addTextBlockAction(
  groupId: string,
  pageId:  string,
  dto:     {
    title?: string
    content: string
    align?: ApiBlockAlign
    fontSize?: number
    textStyle?: ApiBlockTextStyle
    width?: number
  }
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
  alt?:       string,
  align?:     ApiBlockAlign,
  width?:     number
): Promise<MagazineActionState & { block?: ApiMagazineBlock }> {
  const auth = await getAuthHeader()
  if (!auth.Authorization) return { error: "غير مصرح" }
  try {
    const res = await fetch(
      `${BASE_API_URL}/api/groups/${groupId}/magazine/pages/${pageId}/blocks/video`,
      {
        method:  "POST",
        headers: { ...HEADERS.JsonBody, ...auth },
        body:    JSON.stringify({ youtubeUrl, alt, align, width }),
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

const updateTextBlockSchema = z.object({
  title:   z.string().max(200).nullable().optional(),
  content: z.string().min(1).max(5000).optional(),
  ...blockStyleSchema,
})

export async function updateTextBlockAction(
  groupId: string,
  blockId: string,
  dto:     {
    title?: string | null
    content?: string
    align?: ApiBlockAlign
    fontSize?: number
    textStyle?: ApiBlockTextStyle
    width?: number
  }
): Promise<MagazineActionState & { block?: ApiMagazineBlock }> {
  const parsed = updateTextBlockSchema.safeParse(dto)
  if (!parsed.success) return { error: "بيانات غير صالحة" }
  const auth = await getAuthHeader()
  if (!auth.Authorization) return { error: "غير مصرح" }
  try {
    const res = await fetch(
      `${BASE_API_URL}/api/groups/${groupId}/magazine/blocks/${blockId}/text`,
      {
        method:  "PATCH",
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
// Update media block layout / metadata
// ─────────────────────────────────────────

const updateMediaBlockSchema = z.object({
  alt:        z.string().max(300).nullable().optional(),
  align:      z.enum(["start", "center", "end"]).optional(),
  width:      z.number().int().min(25).max(100).optional(),
  youtubeUrl: z.string().url().optional(),
})

export async function updateMediaBlockAction(
  groupId: string,
  blockId: string,
  dto:     {
    alt?: string | null
    align?: ApiBlockAlign
    width?: number
    youtubeUrl?: string
  }
): Promise<MagazineActionState & { block?: ApiMagazineBlock }> {
  const parsed = updateMediaBlockSchema.safeParse(dto)
  if (!parsed.success) return { error: "بيانات غير صالحة" }
  const auth = await getAuthHeader()
  if (!auth.Authorization) return { error: "غير مصرح" }
  try {
    const res = await fetch(
      `${BASE_API_URL}/api/groups/${groupId}/magazine/blocks/${blockId}/media`,
      {
        method:  "PATCH",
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
// Update block canvas position (free layout)
// ─────────────────────────────────────────

const blockPositionSchema = z.object({
  canvasX:  z.number().min(0).max(90).optional(),
  canvasY:  z.number().min(0).max(90).optional(),
  canvasW:  z.number().min(5).max(100).optional(),
  canvasH:  z.number().min(20).max(1200).optional(),
  zIndex:   z.number().int().min(1).max(100).optional(),
  rotation: z.number().min(-45).max(45).optional(),
})

export type BlockPosition = z.infer<typeof blockPositionSchema>
export type BlockPositionUpdate = BlockPosition & { blockId: string }

const blockPositionsSchema = z.object({
  positions: z
    .array(blockPositionSchema.extend({ blockId: z.string().min(1) }))
    .min(1)
    .max(200),
})

/** Persist every pending drag/resize from the free editor in one request. */
export async function updateBlockPositionsAction(
  groupId:   string,
  positions: BlockPositionUpdate[]
): Promise<MagazineActionState & { saved?: number }> {
  const parsed = blockPositionsSchema.safeParse({ positions })
  if (!parsed.success) return { error: "بيانات غير صالحة" }
  const auth = await getAuthHeader()
  if (!auth.Authorization) return { error: "غير مصرح" }
  try {
    const res = await fetch(`${BASE_API_URL}/api/groups/${groupId}/magazine/blocks/positions`, {
      method:  "PATCH",
      headers: { ...HEADERS.JsonBody, ...auth },
      body:    JSON.stringify(parsed.data),
    })
    const json: ApiResponse<{ success: boolean; saved: number }> = await res.json()
    if (!res.ok || !json.success) return { error: json.message || "حدث خطأ" }
    revalidateMagazine(groupId)
    return { success: true, saved: json.data.saved }
  } catch (e: unknown) {
    return { error: (e as Error).message ?? "حدث خطأ غير متوقع" }
  }
}

export async function updateBlockPositionAction(
  groupId: string,
  blockId: string,
  dto:     BlockPosition
): Promise<MagazineActionState & { block?: ApiMagazineBlock }> {
  const parsed = blockPositionSchema.safeParse(dto)
  if (!parsed.success) return { error: "بيانات غير صالحة" }
  const auth = await getAuthHeader()
  if (!auth.Authorization) return { error: "غير مصرح" }
  try {
    const res = await fetch(
      `${BASE_API_URL}/api/groups/${groupId}/magazine/blocks/${blockId}/position`,
      {
        method:  "PATCH",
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
// Likes + comments on a page
// ─────────────────────────────────────────

export async function toggleMagazineLikeAction(
  groupId: string,
  pageId:  string
): Promise<MagazineActionState & { liked?: boolean; likeCount?: number }> {
  const auth = await getAuthHeader()
  if (!auth.Authorization) return { error: "غير مصرح" }
  try {
    const res = await fetch(
      `${BASE_API_URL}/api/groups/${groupId}/magazine/pages/${pageId}/like`,
      {
        method:  "POST",
        headers: { ...HEADERS.JsonBody, ...auth },
      }
    )
    const json: ApiResponse<{ liked: boolean; likeCount: number }> = await res.json()
    if (!res.ok || !json.success) return { error: json.message || "حدث خطأ" }
    revalidateMagazine(groupId)
    return { success: true, liked: json.data.liked, likeCount: json.data.likeCount }
  } catch (e: unknown) {
    return { error: (e as Error).message ?? "حدث خطأ غير متوقع" }
  }
}

const pageCommentSchema = z.object({
  content: z.string().trim().min(1).max(1000),
})

export async function addMagazineCommentAction(
  groupId: string,
  pageId:  string,
  content: string
): Promise<MagazineActionState & { comment?: ApiMagazineComment }> {
  const parsed = pageCommentSchema.safeParse({ content })
  if (!parsed.success) return { error: "التعليق لا يكون فارغاً" }
  const auth = await getAuthHeader()
  if (!auth.Authorization) return { error: "غير مصرح" }
  try {
    const res = await fetch(
      `${BASE_API_URL}/api/groups/${groupId}/magazine/pages/${pageId}/comments`,
      {
        method:  "POST",
        headers: { ...HEADERS.JsonBody, ...auth },
        body:    JSON.stringify(parsed.data),
      }
    )
    const json: ApiResponse<ApiMagazineComment> = await res.json()
    if (!res.ok || !json.success) return { error: json.message || "حدث خطأ" }
    revalidateMagazine(groupId)
    return { success: true, comment: json.data }
  } catch (e: unknown) {
    return { error: (e as Error).message ?? "حدث خطأ غير متوقع" }
  }
}

export async function deleteMagazineCommentAction(
  groupId:   string,
  pageId:    string,
  commentId: string
): Promise<MagazineActionState> {
  const auth = await getAuthHeader()
  if (!auth.Authorization) return { error: "غير مصرح" }
  try {
    const res = await fetch(
      `${BASE_API_URL}/api/groups/${groupId}/magazine/pages/${pageId}/comments/${commentId}`,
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
