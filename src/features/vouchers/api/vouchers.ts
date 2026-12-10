import { api } from '@/lib/axios'
import type { ApiResponse, PaginatedApiResponse } from '@/types'

export type DiscountType = 'PERCENT' | 'FIXED'

export interface VoucherTargetRule {
  targetType: 'COURSE' | 'CATEGORY' | 'INSTRUCTOR'
  matchType: 'ALLOW' | 'DENY'
  targetId: string
}

export interface Voucher {
  id: string
  code: string
  discountType: DiscountType
  discountValue: number
  maxDiscountAmount: number | null
  minimumEligibleAmount: number
  minimumEligibleItems: number
  totalUsageLimit: number
  usedCount: number
  perUserLimit: number
  firstPurchaseOnly: boolean
  /** LocalDateTime in commerce's zone, no offset */
  validFrom: string
  validTo: string
  active: boolean
  targetRules: VoucherTargetRule[]
}

export interface VoucherInput {
  discountType: DiscountType
  discountValue: number
  /** required for PERCENT, must be empty for FIXED */
  maxDiscountAmount: number | null
  minimumEligibleAmount: number
  minimumEligibleItems: number
  totalUsageLimit: number
  perUserLimit: number
  firstPurchaseOnly: boolean
  validFrom: string
  validTo: string
  targetRules: VoucherTargetRule[]
}

/**
 * Commerce's voucher API, written by hand: commerce's OpenAPI spec is not reachable for codegen. Vouchers are keyed by
 * code, the list counts pages from zero and takes `limit`, and a voucher is switched off instead of deleted.
 */
export const VoucherApi = {
  async list({ page, limit }: { page: number; limit: number }): Promise<PaginatedApiResponse<Voucher>> {
    const { data } = await api.get('/api/v1/vouchers', { params: { page: page - 1, limit } })
    return { ...data, meta: { ...data.meta, page } }
  },
  async create(body: VoucherInput & { code: string }): Promise<ApiResponse<Voucher>> {
    const { data } = await api.post('/api/v1/vouchers', body)
    return data
  },
  async update(code: string, body: VoucherInput): Promise<ApiResponse<Voucher>> {
    const { data } = await api.put(`/api/v1/vouchers/${encodeURIComponent(code)}`, body)
    return data
  },
  async setActive(code: string, active: boolean): Promise<ApiResponse<Voucher>> {
    const { data } = await api.patch(`/api/v1/vouchers/${encodeURIComponent(code)}/active`, undefined, { params: { active } })
    return data
  },
}
