// Hand-written client for the admin review of root-machine labs (learning service, d2-api.md § Admin review).
// Temporary: the endpoints are not in the generated client yet. After `pnpm swagger-generate` runs against
// the gateway, move the call sites to the generated admin lab-review methods and delete this file.
import { api } from "@/lib/axios"
import type { ApiResponse, PaginatedApiResponse } from "@/types"

export type LabReviewStatus = "PENDING_REVIEW" | "APPROVED" | "REJECTED"

export interface LabReview {
  releaseId: string
  version: number
  courseId: string
  courseTitle: string
  lessonId: string
  lessonTitle: string
  instructorId: string
  instructorName: string
  imageId: string
  submittedAt: string
  reviewStatus: LabReviewStatus
  reviewedAt: string | null
  reviewerId: string | null
  reviewReason: string | null
}

export interface LabReviewStep {
  id: string
  title: string
  body: string
  checkScript: string
  solveScript: string
}

export interface LabRecipe {
  packages: string[]
  services: { id: string; learnerEditable: boolean }[]
  files: { path: string; content: string; executable: boolean }[]
  learnerScript: string
}

export interface LabReviewDetail extends LabReview {
  statement: string
  setupScript: string
  recipe: LabRecipe
  steps: LabReviewStep[]
  previousReleaseId: string | null
}

export interface LabReviewPage {
  items: LabReview[]
  total: number
}

const base = "/api/v1/admin/lab-reviews"

export const REASON_MAX = 1000

export const LabReviewsApi = {
  async list(params: { status: LabReviewStatus; page: number; size: number }): Promise<LabReviewPage> {
    // The gateway pages the other admin lists as { data: [...], meta }; fall back to a bare array.
    const { data } = await api.get<PaginatedApiResponse<LabReview>>(base, {
      params: { status: params.status, page: params.page, size: params.size },
    })
    const items = data.data ?? []
    return { items, total: data.meta?.totalElements ?? items.length }
  },

  async get(releaseId: string): Promise<LabReviewDetail> {
    const { data } = await api.get<ApiResponse<LabReviewDetail>>(`${base}/${releaseId}`)
    return data.data as LabReviewDetail
  },

  async approve(releaseId: string): Promise<LabReview> {
    const { data } = await api.post<ApiResponse<LabReview>>(`${base}/${releaseId}/approve`)
    return data.data as LabReview
  },

  /** `reason` is 1 to 1000 characters; only a PENDING_REVIEW release can be decided (409 otherwise). */
  async reject(releaseId: string, reason: string): Promise<LabReview> {
    const { data } = await api.post<ApiResponse<LabReview>>(`${base}/${releaseId}/reject`, { reason })
    return data.data as LabReview
  },
}
