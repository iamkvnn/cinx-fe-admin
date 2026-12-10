import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios'
import { useAuthStore } from '@/features/auth/store/useAuthStore'
import { login, refreshSession, requestStepUp } from '@/features/auth/session'
import { showErrorToast } from '@/utils/errorHandler'

declare module 'axios' {
  export interface AxiosRequestConfig {
    skipToast?: boolean
  }
}

const BASE_URL = import.meta.env.VITE_API_URL || 'https://api.shiny.id.vn'

export const api = axios.create({
  baseURL: BASE_URL,
  headers: { 'Content-Type': 'application/json' },
})

// ─── Request: the access token ──────────────────────────────────────────────
api.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const { accessToken } = useAuthStore.getState()
  if (accessToken && config.headers) config.headers['Authorization'] = `Bearer ${accessToken}`
  return config
})

type Retriable = InternalAxiosRequestConfig & { _retry?: boolean; _steppedUp?: boolean }

// ─── Response: 401 → renew once; MFA_STEP_UP_REQUIRED → ask for a TOTP, then retry once ──
api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const request = error.config as Retriable | undefined
    const code = (error.response?.data as { code?: string } | undefined)?.code

    if (code === 'MFA_STEP_UP_REQUIRED' && request && !request._steppedUp) {
      request._steppedUp = true
      if (await requestStepUp()) {
        request.headers['Authorization'] = `Bearer ${useAuthStore.getState().accessToken}`
        return api(request)
      }
      return Promise.reject(error)
    }

    if (error.response?.status === 401 && request && !request._retry) {
      request._retry = true
      const sent = request.headers['Authorization']?.toString().replace(/^Bearer /, '')
      const token = await refreshSession(sent)
      if (token) {
        request.headers['Authorization'] = `Bearer ${token}`
        return api(request)
      }
      // the session is gone (the renew cleared it) unless the network failed: then the guards or the next call decide
      if (!useAuthStore.getState().session) login()
      return Promise.reject(error)
    }

    if (!request?.skipToast) showErrorToast(error)
    return Promise.reject(error)
  }
)
