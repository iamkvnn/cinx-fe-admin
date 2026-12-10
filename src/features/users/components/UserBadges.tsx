import { Badge } from "@/components/ui/badge"
import type { UserDto } from "@/types"

/** The profile carries no role any more; a verified instructor is the one distinction it still knows. */
export function RoleBadge({ user }: { user: UserDto }) {
  if (user.isInstructorVerified) return <Badge variant="secondary">Giảng viên</Badge>
  return <Badge variant="outline">Học viên</Badge>
}
