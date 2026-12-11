import { redirect } from "next/navigation"

export default async function StudentAssignmentsPage({
  searchParams,
}: {
  searchParams: Promise<{ group?: string }>
}) {
  const { group } = await searchParams
  redirect(group ? `/student/exams?group=${encodeURIComponent(group)}` : "/student/exams")
}
