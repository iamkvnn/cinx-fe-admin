/* eslint-disable @typescript-eslint/no-explicit-any */
import * as React from "react"
import { useQuery } from "@tanstack/react-query"
import { UserService, AdminEnrollmentService, AdminLearningService, OrderService, IdentityService } from "@/services"
import { last12Months } from "@/lib/monthSeries"

/** Everything the user detail page shows: profile, account status, summaries, paid courses, spend and the activity series. */
export function useUserDetail(id: string | undefined) {
  // 1. Fetch User Profile
  const { data: userData, isLoading: isLoadingUser } = useQuery({
    queryKey: ['user-detail', id],
    queryFn: () => UserService.getUserById({ userId: id as string }),
    enabled: !!id
  })

  // the account's status (active or banned) lives on the auth service, not on the profile
  const { data: accountData } = useQuery({
    queryKey: ['identity-account', id],
    queryFn: () => IdentityService.findAccount({ userId: id as string }),
    enabled: !!id
  })
  const accountStatus = accountData?.data?.status

  // 2. Fetch User Enrollment Summary
  const { data: enrollmentSummaryData, isLoading: isLoadingEnrollment } = useQuery({
    queryKey: ['user-enrollment-summary', id],
    queryFn: () => AdminEnrollmentService.getUserSummary({ userId: id as string }),
    enabled: !!id
  })

  // 3. Fetch User Learning Summary
  const { data: learningSummaryData, isLoading: isLoadingLearning } = useQuery({
    queryKey: ['user-learning-summary', id],
    queryFn: () => AdminLearningService.getUserSummary({ userId: id as string }),
    enabled: !!id
  })

  // 4. Fetch User Activity (for chart)
  const { data: activityData, isLoading: isLoadingActivity } = useQuery({
    queryKey: ['user-activity', id],
    queryFn: () => AdminLearningService.getUserActivitySeries({ userId: id as string, groupBy: 'MONTH' }),
    enabled: !!id
  })

  // 5. Fetch User Orders (to extract real courses)
  const { data: ordersData, isLoading: isLoadingOrders, isError: ordersFailed, refetch: refetchOrders } = useQuery({
    queryKey: ['user-orders', id],
    // the totals below need every order; the endpoint hands out at most 100 a page
    queryFn: async () => {
      const first = await OrderService.getOrdersByUserIdForAdmin({ userId: id as string, page: 0, size: 100 })
      const all = [...(first.data ?? [])]
      for (let page = 1; page < (first.meta?.totalPages ?? 1); page++) {
        all.push(...((await OrderService.getOrdersByUserIdForAdmin({ userId: id as string, page, size: 100 })).data ?? []))
      }
      return { ...first, data: all }
    },
    enabled: !!id
  })

  // Extract real courses from user's orders
  const userCourses = React.useMemo(() => {
    if (!ordersData?.data || !Array.isArray(ordersData.data)) return []

    const coursesMap = new Map<string, any>()
    ordersData.data.forEach((order: any) => {
      // the endpoint already returns only this user's orders
      if (order.status === "PAID") {
        order.items?.forEach((item: any) => {
          if (item.courseId && !coursesMap.has(item.courseId)) {
            coursesMap.set(item.courseId, {
              id: item.courseId,
              title: item.title || "Khóa học không rõ tên",
              price: item.price,
              paidAmount: item.paidAmount,
              orderDate: order.paidAt ?? order.createdAt
            })
          }
        })
      }
    })
    return Array.from(coursesMap.values())
  }, [ordersData])

  // learning cannot know what a user paid; commerce's paid orders do
  const totalSpent = React.useMemo(() => {
    if (ordersFailed) return undefined
    if (!ordersData?.data || !Array.isArray(ordersData.data)) return 0
    const orders = ordersData.data as { status?: string; totalAmount?: number }[]
    return orders.filter((order) => order.status === "PAID").reduce((sum, order) => sum + (order.totalAmount ?? 0), 0)
  }, [ordersData, ordersFailed])

  const formattedActivity = React.useMemo(
    () => last12Months("hours", Array.isArray(activityData?.data) ? activityData.data : undefined,
      (item) => Math.round((item.activeSeconds || 0) / 3600 * 10) / 10),
    [activityData],
  )

  return {
    user: userData?.data,
    accountStatus,
    enrollmentSummary: enrollmentSummaryData?.data,
    learningSummary: learningSummaryData?.data,
    hasActivity: !!activityData?.data && activityData.data.length > 0,
    userCourses,
    totalSpent,
    ordersFailed,
    refetchOrders,
    formattedActivity,
    isLoading: isLoadingUser || isLoadingEnrollment || isLoadingLearning || isLoadingActivity || isLoadingOrders,
  }
}
