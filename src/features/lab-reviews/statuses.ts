import type { LabReviewStatus } from "./api"

export const LAB_REVIEW_STATUSES: { value: LabReviewStatus; label: string }[] = [
  { value: "PENDING_REVIEW", label: "Chờ duyệt" },
  { value: "APPROVED", label: "Đã duyệt" },
  { value: "REJECTED", label: "Từ chối" },
]
