import { TopBar } from "@/shared/components/layout/topbar"
import { getSessionData } from "@/shared/lib/session"
import { BASE_API_URL, HEADERS } from "@/shared/constant/api.constant"
import { getNextAuthToken } from "@/shared/lib/utils/auth.utils"
import { getNotificationsApi } from "@/features/student/apis/student.api"
import { toPaginatedArray } from "@/shared/lib/api-helpers"
import { StoreClient } from "./store-client"
import type { StoreOverview } from "@/features/store/store-styles"
import type { ApiResponse } from "@/shared/types/api"

async function getStoreOverviewApi(): Promise<StoreOverview | null> {
  try {
    const token = await getNextAuthToken()
    if (!token?.token) return null
    const res = await fetch(`${BASE_API_URL}/api/store`, {
      headers: { ...HEADERS.JsonBody, ...HEADERS.authorize(token.token) },
      cache: "no-store",
    })
    if (!res.ok) return null
    const json: ApiResponse<StoreOverview> = await res.json()
    if (!json.success) return null
    return json.data ?? null
  } catch {
    return null
  }
}

export default async function StudentStorePage() {
  const session = await getSessionData()
  const [storeData, notifsRes] = await Promise.all([
    getStoreOverviewApi(),
    getNotificationsApi(1).catch(() => null),
  ])

  const unread = toPaginatedArray(notifsRes).filter((n) => !n.isRead).length
  const name = session?.name ?? "طالب"

  return (
    <div className="flex flex-col">
      <TopBar
        title="المتجر"
        subtitle="اشترِ ثيمات وأنيميشن لملفك الشخصي"
        notifHref="/student/notifications"
        unreadCount={unread}
        userName={name}
        userAvatar={name[0] ?? "ط"}
        userAvatarColor="bg-primary text-primary-foreground"
        profileHref="/student/profile"
      />
      <StoreClient initialData={storeData} studentName={name} />
    </div>
  )
}
