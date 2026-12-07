import { BASE_API_URL, HEADERS } from "@/shared/constant/api.constant"
import { getNextAuthToken } from "@/shared/lib/utils/auth.utils"
import type { ApiMagazineData, ApiMagazineMessage, ApiResponse } from "@/shared/types/api"

async function getAuthHeader() {
  const token = await getNextAuthToken()
  return token?.token ? HEADERS.authorize(token.token) : {}
}

export async function getMagazineApi(groupId: string): Promise<ApiMagazineData> {
  const auth = await getAuthHeader()
  const res = await fetch(`${BASE_API_URL}/api/groups/${groupId}/magazine`, {
    method:  "GET",
    headers: { ...HEADERS.JsonBody, ...auth },
    cache:   "no-store",
  })
  const json: ApiResponse<ApiMagazineData> = await res.json()
  if (!res.ok || !json.success) throw new Error(json.message || "فشل تحميل المجلة")
  return json.data
}

export async function getMagazineMessagesApi(
  groupId: string,
  limit    = 50,
  before?: string
): Promise<ApiMagazineMessage[]> {
  const auth = await getAuthHeader()
  const params = new URLSearchParams({ limit: String(limit) })
  if (before) params.set("before", before)
  const res = await fetch(
    `${BASE_API_URL}/api/groups/${groupId}/magazine/chat?${params}`,
    {
      method:  "GET",
      headers: { ...HEADERS.JsonBody, ...auth },
      cache:   "no-store",
    }
  )
  const json: ApiResponse<ApiMagazineMessage[]> = await res.json()
  if (!res.ok || !json.success) throw new Error(json.message || "فشل تحميل الرسائل")
  return json.data
}
