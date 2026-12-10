import { MagazineFlipReader } from "./magazine-flip-reader"
import { MagazineTabsClient } from "./magazine-tabs-client"
import type {
  ApiMagazineData, ApiMagazineMessage, ApiTeam,
} from "@/shared/types/api"

interface Props {
  groupId:            string
  magazineData:       ApiMagazineData | null
  initialMessages?:   ApiMagazineMessage[]
  groupTeams?:        Pick<ApiTeam, "_id" | "id" | "name" | "membersCount">[]
  currentUserId:      string
  isTeacher:          boolean
  isMagazineEditor?:  boolean
  unavailableMessage?: string
}

/**
 * Renders the magazine for one group with the same editor/reader experience on
 * every surface (group tab and the standalone magazine pages).
 */
export function MagazineGroupView({
  groupId,
  magazineData,
  initialMessages = [],
  groupTeams = [],
  currentUserId,
  isTeacher,
  isMagazineEditor,
  unavailableMessage = "المجلة غير متاحة حالياً.",
}: Props) {
  if (!magazineData) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 py-24 text-muted-foreground">
        <p className="text-sm">{unavailableMessage}</p>
      </div>
    )
  }

  const isEditor = isTeacher || (isMagazineEditor ?? magazineData.isEditor)

  if (isEditor) {
    return (
      <MagazineTabsClient
        groupId={groupId}
        magazineData={magazineData}
        groupTeams={groupTeams}
        initialMessages={initialMessages}
        currentUserId={currentUserId}
        isTeacher={isTeacher}
        isMagazineEditor={isMagazineEditor}
      />
    )
  }

  return (
    <MagazineFlipReader
      pages={magazineData.pages}
      isPublished={magazineData.magazine.isPublished}
      groupId={groupId}
      currentUserId={currentUserId}
      appearance={{
        backgroundColor: magazineData.magazine.backgroundColor ?? null,
        textColor: magazineData.magazine.textColor ?? null,
      }}
    />
  )
}
