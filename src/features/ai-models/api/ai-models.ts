import { api } from '@/lib/axios'
import { parseApiError, type ProblemDetail } from '@/utils/errorHandler'
import { AxiosError } from 'axios'

/** Model catalog of the CozX assistant (cinx/assistant); hand-written like `features/assistant/api.ts`. */
const BASE = '/api/v1/assistant/admin'

export type ProviderKind = 'anthropic' | 'openai' | 'google' | 'openai_compatible'
export type Thinking = 'off' | 'on' | 'low' | 'medium' | 'high'
export type Tier = 'default' | 'fast'

export interface Provider {
  id: string
  kind: ProviderKind
  label: string
  baseUrl: string | null
  hasKey: boolean
  keyLast4: string | null
  enabled: boolean
  updatedAt: string
}

export interface ProviderCreate {
  kind: ProviderKind
  label: string
  baseUrl?: string
  apiKey?: string
}

export interface ProviderUpdate {
  label?: string
  baseUrl?: string
  /** omitted keeps the stored key */
  apiKey?: string
  enabled?: boolean
}

export interface ModelEntry {
  id: string
  providerId: string
  modelName: string
  label: string
  thinking: Thinking | null
  inputWeight: number
  outputWeight: number
  contextWindow: number | null
  maxOutputTokens: number | null
  platformEnabled: boolean
  ownKeyEnabled: boolean
  servesTier: Tier | null
  updatedAt: string
}

export interface ModelCreate {
  providerId: string
  modelName: string
  label?: string
  thinking?: Thinking | null
  inputWeight?: number
  outputWeight?: number
  contextWindow?: number | null
  maxOutputTokens?: number | null
}

/** Any entry field but `providerId` and `modelName`; null clears thinking, the window, the cap or the tier. */
export type ModelUpdate = Partial<Pick<ModelEntry, 'label' | 'thinking' | 'inputWeight' | 'outputWeight' | 'contextWindow' | 'maxOutputTokens' | 'platformEnabled' | 'ownKeyEnabled' | 'servesTier'>>

export type ProbeResult = { ok: true; seconds: number } | { ok: false; reason: string }

/** Writes need MFA: the axios layer asks for a TOTP and retries once, so a call here only sees the final outcome. */
export const AiModelsApi = {
  async providers(): Promise<Provider[]> {
    return (await api.get<{ items: Provider[] }>(`${BASE}/model-providers`, { skipToast: true })).data.items
  },
  async createProvider(body: ProviderCreate): Promise<Provider> {
    return (await api.post(`${BASE}/model-providers`, body, { skipToast: true })).data
  },
  async updateProvider(id: string, body: ProviderUpdate): Promise<Provider> {
    return (await api.put(`${BASE}/model-providers/${id}`, body, { skipToast: true })).data
  },
  async deleteProvider(id: string): Promise<void> {
    await api.delete(`${BASE}/model-providers/${id}`, { skipToast: true })
  },
  async models(): Promise<ModelEntry[]> {
    return (await api.get<{ items: ModelEntry[] }>(`${BASE}/models`, { skipToast: true })).data.items
  },
  async createModel(body: ModelCreate): Promise<ModelEntry> {
    return (await api.post(`${BASE}/models`, body, { skipToast: true })).data
  },
  async updateModel(id: string, body: ModelUpdate): Promise<ModelEntry> {
    return (await api.put(`${BASE}/models/${id}`, body, { skipToast: true })).data
  },
  async deleteModel(id: string): Promise<void> {
    await api.delete(`${BASE}/models/${id}`, { skipToast: true })
  },
  async probe(id: string): Promise<ProbeResult> {
    return (await api.post(`${BASE}/models/${id}/probe`, null, { skipToast: true })).data
  },
}

const CODE_MESSAGES: Record<string, string> = {
  MODEL_SERVES_TIER: 'Model này (hoặc một model của nhà cung cấp này) đang là model "Tự động" của một tầng. Chọn model khác cho tầng đó hoặc bỏ gán rồi thử lại.',
  MODEL_PROVIDER_KEY_MISSING: 'Nhà cung cấp chưa có API key. Thêm key cho nhà cung cấp trước.',
  CONFLICT: 'Nhà cung cấp loại này đã có. Sửa nhà cung cấp hiện có thay vì thêm mới.',
  MODEL_ENDPOINT_REFUSED: 'Địa chỉ máy chủ bị từ chối vì trỏ tới mạng nội bộ.',
}

/** The text to show where the action was taken: the contract's codes in Vietnamese, else the backend detail. */
export function aiModelsError(error: unknown): string {
  const data = error instanceof AxiosError ? (error.response?.data as ProblemDetail | undefined) : undefined
  const code = data?.code
  if (code && CODE_MESSAGES[code]) return CODE_MESSAGES[code]
  if (code === 'VALIDATION_FAILED') {
    const fields = (data?.errors ?? []).map((e) => `${e.field}: ${e.message}`).join('; ')
    return fields ? `Dữ liệu không hợp lệ (${fields}).` : data?.detail || 'Dữ liệu không hợp lệ.'
  }
  return parseApiError(error).message
}
