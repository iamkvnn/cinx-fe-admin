// Hand-written client for located course review notes (learning service).
// Temporary: the generated clients could not be refreshed while the gateway was not running.
// Once `pnpm swagger-generate` runs against http://localhost:9090, switch to the generated
// AdminCourseService methods and delete this file.
import { api } from "@/lib/axios"
import type { ApiResponse } from "@/types"

export type ReviewNoteTarget = "LESSON" | "DESCRIPTION" | "COVER" | "PRICING" | "OTHER"

export interface ReviewNote {
  id: string
  courseId: string
  target: ReviewNoteTarget
  lessonId: string | null
  lessonTitle: string | null
  sectionTitle: string | null
  videoSecond: number | null
  content: string
  status: "DRAFT" | "SENT" | "RESOLVED"
  createdAt: string | null
  sentAt: string | null
}

export interface ReviewNoteInput {
  target: ReviewNoteTarget
  lessonId?: string
  videoSecond?: number
  content: string
}

const base = (courseId: string) => `/api/v1/admin/courses/${courseId}/review-notes`

export const ReviewNotesApi = {
  async drafts(courseId: string): Promise<ReviewNote[]> {
    const { data } = await api.get<ApiResponse<ReviewNote[]>>(base(courseId))
    return data.data ?? []
  },

  async create(courseId: string, body: ReviewNoteInput): Promise<ReviewNote> {
    const { data } = await api.post<ApiResponse<ReviewNote>>(base(courseId), body)
    return data.data
  },

  async update(courseId: string, noteId: string, body: ReviewNoteInput): Promise<ReviewNote> {
    const { data } = await api.put<ApiResponse<ReviewNote>>(`${base(courseId)}/${noteId}`, body)
    return data.data
  },

  async remove(courseId: string, noteId: string): Promise<void> {
    await api.delete(`${base(courseId)}/${noteId}`)
  },

  /** Rejects the course with an optional overall message and the listed draft notes (at least one of the two). */
  async reject(courseId: string, body: { reason?: string; noteIds: string[] }): Promise<void> {
    await api.post(`/api/v1/admin/courses/${courseId}/reject`, body)
  },
}

/** "03:10" → 190; blank → undefined; anything else → NaN (the caller refuses it). */
export function parseSecond(value: string): number | undefined {
  const text = value.trim()
  if (!text) return undefined
  const match = /^(\d{1,3}):([0-5]\d)$/.exec(text)
  if (!match) return Number.NaN
  return Number(match[1]) * 60 + Number(match[2])
}

export function formatSecond(value: number | null | undefined): string {
  if (value == null) return ""
  const minutes = Math.floor(value / 60)
  const seconds = value % 60
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`
}
