// Hand-written client for the featured-content and daily-quiz admin endpoints (learning service).
// Temporary: the generated clients could not be refreshed while the gateway was not running.
// Once `pnpm swagger-generate` runs against http://localhost:9090, switch these pages to the
// generated learning service and delete this file.
import { api } from "@/lib/axios"
import { data } from "@/lib/unwrap"

const ADMIN = "/api/v1/learning/admin"

// ─── Types (mirror learning's featured/*, dailyquiz/* DTOs) ─────────────────

export interface CourseSummary {
  id: string
  title: string
  images?: { id?: string; imageUrl?: string }[]
  category?: { id: string; name: string }
  instructor?: { id?: string; name?: string }
  rating?: number | null
  enrollmentCount?: number | null
  status?: string
}

export interface FeaturedPath {
  id: string
  name: string
  roleTitle: string
  estimatedMonths: number
  hoursPerWeek: number
  sortOrder: number
  active: boolean
  courses: { id: string; title: string; thumbnailUrl?: string | null }[]
  description?: string | null
  outcomes?: string[]
  items?: { courseId: string; lessonId: string; orderIndex: number; phase?: string | null }[]
}

export interface UpsertFeaturedPath {
  name: string
  roleTitle: string
  estimatedMonths: number
  hoursPerWeek: number
  active: boolean
  courseIds: string[]
  /** ≤ 500 chars; shown under the title on the public path page */
  description?: string
  /** ≤ 5 lines × 120 chars: "Học xong lộ trình, bạn làm được" */
  outcomes?: string[]
  items?: { courseId: string; lessonId: string; orderIndex: number; phase?: string | null }[]
}

export interface FeaturedCourse {
  id: string
  sortOrder: number
  active: boolean
  /** null when the course is no longer published — the entry should be removed */
  course: CourseSummary | null
}

export interface FeaturedReview {
  id: string
  sortOrder: number
  active: boolean
  reviewId: string
  rating: number | null
  content: string | null
  user: { name?: string; avatarUrl?: string } | null
  course: { id: string; title: string } | null
}

export interface CourseReview {
  id: string
  rating?: number
  content?: string
  user?: { name?: string; avatarUrl?: string }
}

export interface DailyQuiz {
  id: string
  topic: string
  prompt: string
  codeSnippet?: string | null
  options: { key: string; text: string }[]
  answerKey: string
  explanation: string
  active?: boolean | null
  sortOrder?: number | null
  day?: string | null
}

export interface UpsertDailyQuiz {
  topic: string
  prompt: string
  codeSnippet?: string | null
  options: { key: string; text: string }[]
  answerKey: string
  explanation: string
  active: boolean
}

export type FeaturedKind = "paths" | "courses" | "reviews"

// ─── Calls ──────────────────────────────────────────────────────────────────

export const FeaturedApi = {
  // paths
  listPaths: () => data<FeaturedPath[]>(api.get(`${ADMIN}/featured/paths`)),
  createPath: (body: UpsertFeaturedPath) => data<FeaturedPath>(api.post(`${ADMIN}/featured/paths`, body)),
  updatePath: (id: string, body: UpsertFeaturedPath) => data<FeaturedPath>(api.put(`${ADMIN}/featured/paths/${id}`, body)),
  deletePath: (id: string) => data<void>(api.delete(`${ADMIN}/featured/paths/${id}`)),

  // courses
  listCourses: () => data<FeaturedCourse[]>(api.get(`${ADMIN}/featured/courses`)),
  addCourse: (courseId: string) => data<FeaturedCourse>(api.post(`${ADMIN}/featured/courses`, { targetId: courseId })),
  setCourseActive: (id: string, active: boolean) => data<FeaturedCourse>(api.patch(`${ADMIN}/featured/courses/${id}`, { active })),
  removeCourse: (id: string) => data<void>(api.delete(`${ADMIN}/featured/courses/${id}`)),

  // reviews
  listReviews: () => data<FeaturedReview[]>(api.get(`${ADMIN}/featured/reviews`)),
  addReview: (reviewId: string) => data<FeaturedReview>(api.post(`${ADMIN}/featured/reviews`, { targetId: reviewId })),
  setReviewActive: (id: string, active: boolean) => data<FeaturedReview>(api.patch(`${ADMIN}/featured/reviews/${id}`, { active })),
  removeReview: (id: string) => data<void>(api.delete(`${ADMIN}/featured/reviews/${id}`)),

  /** The full id list in the new order (the backend rejects partial lists). */
  reorder: (kind: FeaturedKind, ids: string[]) => data<unknown>(api.put(`${ADMIN}/featured/${kind}/order`, { ids })),

  // pickers (public endpoints)
  searchPublishedCourses: (query: string) =>
    data<CourseSummary[]>(api.get("/api/v1/courses", { params: { page: 1, size: 10, query: query || undefined } })),
  reviewsOfCourse: (courseId: string) =>
    data<CourseReview[]>(api.get("/api/v1/community/reviews", { params: { courseId, page: 1, size: 20 } })),
}

export const DailyQuizApi = {
  list: () => data<DailyQuiz[]>(api.get(`${ADMIN}/daily-quiz`)),
  today: () => data<DailyQuiz>(api.get(`${ADMIN}/daily-quiz/today`, { skipToast: true })),
  create: (body: UpsertDailyQuiz) => data<DailyQuiz>(api.post(`${ADMIN}/daily-quiz`, body)),
  update: (id: string, body: UpsertDailyQuiz) => data<DailyQuiz>(api.put(`${ADMIN}/daily-quiz/${id}`, body)),
  remove: (id: string) => data<void>(api.delete(`${ADMIN}/daily-quiz/${id}`)),
  reorder: (ids: string[]) => data<DailyQuiz[]>(api.put(`${ADMIN}/daily-quiz/order`, { ids })),
}

/** Move one id up or down in a list; returns the new order, or null at the edges. */
export function moved(ids: string[], index: number, delta: -1 | 1): string[] | null {
  const target = index + delta
  if (target < 0 || target >= ids.length) return null
  const next = [...ids]
  ;[next[index], next[target]] = [next[target], next[index]]
  return next
}
