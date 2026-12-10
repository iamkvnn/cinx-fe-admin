import { api } from '@/lib/axios'
import type { ApiResponse } from '@/types'

export interface ReportingOverview {
  activeAccounts?: number
  paidOrders?: number
  enrollments?: number
}

/**
 * Platform counters from the reporting service. Written by hand: reporting is not in the generated clients yet
 * (add it to codegen.config.json to retire this).
 */
export interface FinanceOverview {
  paidOrders?: number
  paidRevenue?: number
}

export const ReportingApi = {
  async getOverview(): Promise<ApiResponse<ReportingOverview>> {
    const { data } = await api.get('/api/v1/reporting/overview')
    return data
  },
  /** All-time paid orders and revenue (list price minus discounts); the retired statistics module had no successor with ranges. */
  async getFinanceOverview(): Promise<ApiResponse<FinanceOverview>> {
    const { data } = await api.get('/api/v1/reporting/finance/overview')
    return data
  },
}
