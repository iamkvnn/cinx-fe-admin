/* eslint-disable @typescript-eslint/no-explicit-any */
import { useQuery } from "@tanstack/react-query"
import { AdminCourseService, CourseService } from "@/services"

/** The draft and published versions of a course and their curricula, fetched as the review screen needs them. */
export function useCourseDetailData(id: string | undefined) {
  // 1. DRAFT COURSE INFO (Current/Latest)
  const draftCourseQuery = useQuery({
    queryKey: ['course-admin', id],
    queryFn: async () => {
      try {
        return await AdminCourseService.getDraftForReview({ id: id as string }, { skipToast: true })
      } catch (e: any) {
        if (e?.response?.status === 404) return null
        throw e
      }
    },
    enabled: !!id,
    retry: false
  })

  const draftCourse = draftCourseQuery.data?.data

  // Determine if draft fetching is completed and if we need to fetch the published course
  const isDraftLoaded = !draftCourseQuery.isLoading
  const isDraftError = draftCourseQuery.isError
  const hasNoDraft = isDraftLoaded && (isDraftError || !draftCourse)
  const isDraftNotDraftStatus = !!draftCourse && draftCourse.status !== 'DRAFT'
  const shouldFetchPublished = !!id && isDraftLoaded && (hasNoDraft || isDraftNotDraftStatus)

  // 2. PUBLISHED COURSE INFO (Old)
  const publishedCourseQuery = useQuery({
    queryKey: ['course-published', id],
    queryFn: async () => {
      try {
        return await CourseService.getReadableCourseById({ id: id as string }, { skipToast: true })
      } catch (e: any) {
        if (e?.response?.status === 404) return null
        throw e
      }
    },
    enabled: shouldFetchPublished,
    retry: false
  })

  const publishedCourse = publishedCourseQuery.data?.data || null

  const isDraftCurriculumEnabled = !!id && !!draftCourse && (draftCourse.status === 'DRAFT' || draftCourse.publishStatus === 'WAITING_APPROVAL')
  const isPublishedCurriculumEnabled = !!id && !!publishedCourse

  // 3. DRAFT CURRICULUM
  const draftCurriculumQuery = useQuery({
    queryKey: ['course-curriculum-draft', id],
    queryFn: async () => {
      try {
        return await AdminCourseService.getDraftCurriculumForReview({ id: id as string }, { skipToast: true })
      } catch (e: any) {
        if (e?.response?.status === 404) return { data: { sections: [] } }
        throw e
      }
    },
    enabled: isDraftCurriculumEnabled
  })

  // 4. PUBLISHED CURRICULUM
  const publishedCurriculumQuery = useQuery({
    queryKey: ['course-curriculum-published', id],
    queryFn: async () => {
      try {
        return await CourseService.getReadableCurriculum({ id: id as string }, { skipToast: true })
      } catch (e: any) {
        if (e?.response?.status === 404) return null
        throw e
      }
    },
    enabled: isPublishedCurriculumEnabled,
    retry: false
  })

  const isLoading =
    draftCourseQuery.isLoading ||
    publishedCourseQuery.isLoading ||
    (isDraftCurriculumEnabled && draftCurriculumQuery.isLoading) ||
    (isPublishedCurriculumEnabled && publishedCurriculumQuery.isLoading)

  const draftCurriculum = draftCurriculumQuery.data?.data?.sections || []
  const publishedCurriculum = (publishedCurriculumQuery.data as any)?.data?.sections || []

  return { draftCourse, publishedCourse, draftCurriculum, publishedCurriculum, isLoading }
}
