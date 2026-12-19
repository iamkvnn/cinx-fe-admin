import { api } from '@/lib/axios'
import type { AdminOverviewResponse, ApiResponse } from '@/types'

export interface ReportingOverview {
  activeAccounts?: number
  paidOrders?: number
  enrollments?: number
}

export interface DashboardRange {
  startDate: string
  endDate: string
  groupBy: 'DAY' | 'MONTH'
}

export const ReportingApi = {
  /** Revenue, platform fee, orders, buyers, enrollments, their series and rankings for a range of business days. */
  async getAdminOverview(range: DashboardRange): Promise<ApiResponse<AdminOverviewResponse>> {
    const { data } = await api.get('/api/v1/reporting/admin/overview', { params: range })
    return data
  },
  async getOverview(): Promise<ApiResponse<ReportingOverview>> {
    const { data } = await api.get('/api/v1/reporting/overview')
    return data
  },
}
