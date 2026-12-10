import { Badge } from "@/components/ui/badge"
import type { LabReviewStatus } from "../api"

export function LabReviewStatusBadge({ status }: { status: LabReviewStatus }) {
  switch (status) {
    case "PENDING_REVIEW":
      return <Badge className="border-transparent bg-yellow-500 text-white hover:bg-yellow-600">Chờ duyệt</Badge>
    case "APPROVED":
      return <Badge className="border-transparent bg-green-500 text-white hover:bg-green-600">Đã duyệt</Badge>
    case "REJECTED":
      return <Badge variant="destructive">Từ chối</Badge>
    default:
      return <Badge variant="outline">{status}</Badge>
  }
}
