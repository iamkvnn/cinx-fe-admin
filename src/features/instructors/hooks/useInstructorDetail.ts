import * as React from "react"
import { useQuery } from "@tanstack/react-query"
import { UserService, AdminInstructorService, StatisticsService, AdminCourseService, IdentityService } from "@/services"
import { last12Months } from "@/lib/monthSeries"

/** Everything the instructor detail page shows: profile, account status, course summary, revenue series and course list. */
export function useInstructorDetail(id: string | undefined) {
  // 1. Fetch Instructor Profile Info
  const { data: instructorData, isLoading: isLoadingInstructor } = useQuery({
    queryKey: ['instructor-detail', id],
    queryFn: () => UserService.getUserById({ userId: id as string }),
    enabled: !!id
  })

  // the account's status (active or banned) lives on the auth service, not on the profile
  const { data: accountData } = useQuery({
    queryKey: ['identity-account', id],
    queryFn: () => IdentityService.findAccount({ userId: id as string }),
    enabled: !!id
  })

  // 2. Fetch Instructor Course Summary
  const { data: summaryData, isLoading: isLoadingSummary } = useQuery({
    queryKey: ['instructor-summary', id],
    queryFn: () => AdminInstructorService.getCourseSummary({ instructorId: id as string }),
    enabled: !!id
  })

  // 3. Fetch Instructor Revenue Analytics
  const { data: revenueAnalyticsData, isLoading: isLoadingRevenue, isError: revenueFailed, refetch: refetchRevenue } = useQuery({
    queryKey: ['instructor-revenue', id],
    queryFn: () => StatisticsService.getInstructorRevenueSeries({ instructorId: id as string }),
    enabled: !!id
  })

  // 4. Fetch Instructor's Course List
  const { data: courseListData, isLoading: isLoadingCourses } = useQuery({
    queryKey: ['instructor-courses', id],
    queryFn: () => AdminCourseService.getAllCourses_1({ instructorId: id as string }),
    enabled: !!id
  })

  const revenueAnalytics = revenueAnalyticsData?.data

  const formattedRevenueData = React.useMemo(
    () => last12Months("revenue", Array.isArray(revenueAnalytics?.revenueByMonth) ? revenueAnalytics.revenueByMonth : undefined,
      (item) => item.grossRevenue || 0),
    [revenueAnalytics],
  )

  return {
    instructor: instructorData?.data,
    accountStatus: accountData?.data?.status,
    courseSummary: summaryData?.data,
    revenueAnalytics,
    revenueFailed,
    refetchRevenue,
    coursesList: courseListData?.data ?? [],
    formattedRevenueData,
    isLoading: isLoadingInstructor || isLoadingSummary || isLoadingRevenue || isLoadingCourses,
  }
}
