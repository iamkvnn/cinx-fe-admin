import type { PaginatedApiResponse } from "@/types"
import type { ProviderKind } from "../api/ai-models"

export const KIND_LABELS: Record<ProviderKind, string> = {
  anthropic: "Anthropic",
  openai: "OpenAI",
  google: "Google",
  openai_compatible: "Máy chủ tương thích OpenAI",
}

/** The endpoints are not paged; a zero page count hides the table's pager. */
export function unpaged<T>(items: T[]): PaginatedApiResponse<T> {
  return { success: true, message: "", data: items, meta: { page: 1, limit: items.length, totalElements: items.length, totalPages: 0 } }
}
