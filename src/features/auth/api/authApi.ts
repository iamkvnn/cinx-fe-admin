import axios, { AxiosError } from 'axios'
import { env } from '@/config/env'

/**
 * Hand-written client for /api/v1/auth/** (cinx/contracts/openapi/cinx-auth.yaml). It uses its own axios
 * instance, without the app's interceptors: the app's 401 and step-up handling call back into this layer.
 */
const http = axios.create({ baseURL: env.API_URL, headers: { 'Content-Type': 'application/json' } })

export type AuthUser = { id: string; email: string; name: string; roles: string[] }

export type TokenResponse = {
  status: 'AUTHENTICATED'
  accessToken: string
  expiresIn: number
  refreshToken: string
  refreshExpiresIn: number
  tokenType: 'Bearer'
  sessionId: string
  user: AuthUser
}

export type MfaChallenge = {
  status: 'MFA_REQUIRED' | 'MFA_SETUP_REQUIRED'
  challengeToken: string
  expiresIn: number
}

export type LoginResponse = TokenResponse | MfaChallenge
export type TotpSetup = { secret: string; otpauthUri: string }
export type TotpConfirmed = { recoveryCodes: string[]; tokens?: TokenResponse }

/** A refused call, in the contract's problem-detail shape. */
export class AuthError extends Error {
  status: number
  code: string
  errors?: unknown
  retryAfterSeconds?: number
  attemptsLeft?: number
  banExpiresAt?: string | null

  constructor(status: number, code: string, detail: string, extra: Partial<AuthError> = {}) {
    super(detail || code)
    this.name = 'AuthError'
    this.status = status
    this.code = code
    Object.assign(this, extra)
  }
}

type Envelope<T> = { success?: boolean; message?: string; data?: T }

/** The gateway wraps bodies in ApiResponse; a bare body (as the contract shows) passes through unchanged. */
function unwrap<T>(body: unknown): T {
  if (body && typeof body === 'object' && 'success' in body && 'data' in body) return (body as Envelope<T>).data as T
  return body as T
}

function toAuthError(error: unknown): unknown {
  if (!(error instanceof AxiosError)) return error
  if (!error.response) return new AuthError(0, 'NETWORK', error.message)
  const raw = error.response.data as Record<string, unknown> | undefined
  // an error may arrive wrapped too: {success:false, data:{...problem}}
  const body = (raw && typeof raw.data === 'object' && raw.data && 'code' in raw.data ? raw.data : raw) as Record<string, unknown> | undefined
  return new AuthError(
    error.response.status,
    typeof body?.code === 'string' ? body.code : 'ERROR',
    typeof body?.detail === 'string' ? body.detail : typeof body?.message === 'string' ? body.message : '',
    {
      errors: body?.errors,
      retryAfterSeconds: typeof body?.retryAfterSeconds === 'number' ? body.retryAfterSeconds : undefined,
      attemptsLeft: typeof body?.attemptsLeft === 'number' ? body.attemptsLeft : undefined,
      banExpiresAt: typeof body?.banExpiresAt === 'string' ? body.banExpiresAt : undefined,
    },
  )
}

async function post<T>(path: string, body?: unknown, token?: string): Promise<T> {
  try {
    const res = await http.post(`/api/v1/auth${path}`, body, token ? { headers: { Authorization: `Bearer ${token}` } } : undefined)
    return unwrap<T>(res.data)
  } catch (e) {
    throw toAuthError(e)
  }
}

const CLIENT = 'admin' as const

/** "Chrome trên macOS", for the device list. */
export function deviceName(): string {
  const ua = navigator.userAgent
  const browser = /Edg\//.test(ua) ? 'Edge' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Trình duyệt'
  const os = /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iOS' : /Mac OS X/.test(ua) ? 'macOS' : /Windows/.test(ua) ? 'Windows' : /Linux/.test(ua) ? 'Linux' : ''
  return (os ? `${browser} trên ${os}` : browser).slice(0, 120)
}

export const AuthApi = {
  login: (email: string, password: string) =>
    post<LoginResponse>('/login', { client: CLIENT, deviceName: deviceName(), email, password }),

  loginMfa: (challengeToken: string, code: string) => post<TokenResponse>('/login/mfa', { challengeToken, code }),

  refresh: (refreshToken: string) => post<TokenResponse>('/refresh', { refreshToken }),

  logout: (refreshToken: string) => post<void>('/logout', { refreshToken }),

  setupTotp: (challengeToken?: string, token?: string) => post<TotpSetup>('/mfa/totp/setup', challengeToken ? { challengeToken } : {}, token),

  confirmTotp: (code: string, challengeToken?: string, token?: string) =>
    post<TotpConfirmed>('/mfa/totp/confirm', challengeToken ? { code, challengeToken } : { code }, token),

  stepUp: (code: string, token: string) => post<TokenResponse>('/step-up', { code }, token),

  changePassword: (currentPassword: string, newPassword: string, token: string) =>
    post<void>('/password/change', { currentPassword, newPassword }, token),
}
