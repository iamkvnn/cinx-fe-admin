import { api } from '@/lib/axios'
import type { ApiResponse } from '@/types'

export type ExperimentStatus = 'DRAFT' | 'RUNNING' | 'STOPPED'

export interface VariantWeight {
  key: string
  weight: number
}

export interface Experiment {
  key: string
  description: string
  status: ExperimentStatus
  variants: VariantWeight[]
  goalEvent: string
  goalFilter: Record<string, string>
  goalWindowDays: number
  startedAt: string | null
  stoppedAt: string | null
  updatedBy: string
  createdAt: string
  updatedAt: string
}

export interface CreateExperiment {
  key: string
  description: string
  variants: VariantWeight[]
  goalEvent: string
  goalFilter: Record<string, string>
  goalWindowDays: number
}

export interface ExperimentResults {
  experiment: Experiment
  variants: { variant: string; exposed: number; converted: number }[]
}

export interface EventDefinition {
  name: string
  props: { name: string; type: string; required: boolean; values: string[] }[]
}

export interface Funnel {
  from: string
  to: string
  steps: { name: string; users: number }[]
}

/**
 * Product events and experiments in the reporting service (P0-07). Written by hand, like the dashboard's
 * ReportingApi: reporting is not in the generated clients yet.
 */
export const AnalyticsApi = {
  async catalog(): Promise<EventDefinition[]> {
    const { data } = await api.get<ApiResponse<EventDefinition[]>>('/api/v1/reporting/events/catalog')
    return data.data ?? []
  },

  async experiments(): Promise<Experiment[]> {
    const { data } = await api.get<ApiResponse<Experiment[]>>('/api/v1/reporting/experiments')
    return data.data ?? []
  },

  async create(body: CreateExperiment): Promise<Experiment | undefined> {
    const { data } = await api.post<ApiResponse<Experiment>>('/api/v1/reporting/experiments', body)
    return data.data
  },

  async start(key: string): Promise<Experiment | undefined> {
    const { data } = await api.post<ApiResponse<Experiment>>(`/api/v1/reporting/experiments/${encodeURIComponent(key)}/start`)
    return data.data
  },

  async stop(key: string): Promise<Experiment | undefined> {
    const { data } = await api.post<ApiResponse<Experiment>>(`/api/v1/reporting/experiments/${encodeURIComponent(key)}/stop`)
    return data.data
  },

  async results(key: string): Promise<ExperimentResults | undefined> {
    const { data } = await api.get<ApiResponse<ExperimentResults>>(`/api/v1/reporting/experiments/${encodeURIComponent(key)}/results`)
    return data.data
  },

  /** Steps repeat the key (steps=a&steps=b), which Spring reads as a list. */
  async funnel(steps: string[], from: string, to: string): Promise<Funnel | undefined> {
    const params = new URLSearchParams({ from, to })
    steps.forEach((step) => params.append('steps', step))
    const { data } = await api.get<ApiResponse<Funnel>>('/api/v1/reporting/funnels', { params })
    return data.data
  },
}

/** Vietnamese names for the dictionary's events, for the pickers and charts. */
export const EVENT_LABELS: Record<string, string> = {
  recommendation_shown: 'Thấy gợi ý khoá',
  recommendation_clicked: 'Bấm gợi ý khoá',
  ai_feature_exposed: 'Thấy trợ lý AI',
  ai_request_started: 'Hỏi trợ lý AI',
  ai_request_completed: 'Trợ lý trả lời xong',
  ai_request_failed: 'Trợ lý lỗi',
  ai_feedback_submitted: 'Báo sai câu trả lời AI',
  learning_action_completed: 'Hoàn thành bước học',
  experiment_exposed: 'Vào thí nghiệm',
}

export const eventLabel = (name: string) => EVENT_LABELS[name] ?? name
