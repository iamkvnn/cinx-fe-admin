import { AuthApi, AuthError, type TokenResponse } from './api/authApi'
import { decodeAccessToken, hasOperatorRole } from './claims'
import { useAuthDialogs } from './store/useAuthDialogs'
import { useAuthStore, type StoredSession } from './store/useAuthStore'

const STORAGE_KEY = 'cinx-admin.auth'
const LOCK_NAME = 'cinx-admin.auth.refresh'
/** Renew this long before the access token expires. */
const SKEW_MS = 60_000
const RETRY_MS = 30_000

let timer: number | undefined

function read(): StoredSession | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    const value = raw ? (JSON.parse(raw) as Partial<StoredSession>) : null
    if (value?.accessToken && value.refreshToken && typeof value.expiresAt === 'number' && value.sessionId) return value as StoredSession
  } catch {
    // unreadable storage counts as signed out
  }
  return null
}

function write(session: StoredSession | null) {
  try {
    if (session) window.localStorage.setItem(STORAGE_KEY, JSON.stringify(session))
    else window.localStorage.removeItem(STORAGE_KEY)
  } catch {
    // storage blocked: the session lives in memory for this tab only
  }
}

/** Put a session in the store and arm the renew timer. */
function apply(session: StoredSession | null) {
  window.clearTimeout(timer)
  useAuthStore.getState().setSession(session)
  if (!session) return
  const delay = Math.min(Math.max(session.expiresAt - SKEW_MS - Date.now(), 1_000), 2 ** 31 - 1)
  timer = window.setTimeout(() => void refreshSession(), delay)
}

function persist(tokens: TokenResponse): string {
  const session: StoredSession = {
    accessToken: tokens.accessToken,
    refreshToken: tokens.refreshToken,
    expiresAt: Date.now() + tokens.expiresIn * 1000,
    sessionId: tokens.sessionId,
  }
  write(session)
  apply(session)
  return session.accessToken
}

function clear() {
  write(null)
  apply(null)
}

async function doRefresh(staleToken?: string): Promise<string | undefined> {
  const stored = read() ?? useAuthStore.getState().session
  if (!stored) {
    apply(null)
    return undefined
  }
  // another tab may have renewed while this one waited for the lock
  if (stored.expiresAt - Date.now() > SKEW_MS && stored.accessToken !== staleToken) {
    apply(stored)
    return stored.accessToken
  }
  try {
    return persist(await AuthApi.refresh(stored.refreshToken))
  } catch (e) {
    if (e instanceof AuthError && e.status === 401) {
      clear()
    } else {
      // a network blip or a limit: keep the session and try again soon
      window.clearTimeout(timer)
      timer = window.setTimeout(() => void refreshSession(), RETRY_MS)
    }
    return undefined
  }
}

let inflight: Promise<string | undefined> | null = null

/**
 * Renew the tokens. Refresh tokens are single use and a reused one revokes the session, so one renew runs at a time
 * in this tab (`inflight`) and across tabs (Web Locks). `staleToken` is the access token the caller just had refused.
 */
export function refreshSession(staleToken?: string): Promise<string | undefined> {
  inflight ??= (navigator.locks ? navigator.locks.request(LOCK_NAME, () => doRefresh(staleToken)) : doRefresh(staleToken)).finally(() => {
    inflight = null
  })
  return inflight
}

/** After /login or a challenge: keep the tokens if the account is an operator, otherwise end that session and refuse. */
export async function completeSignIn(tokens: TokenResponse) {
  const roles = tokens.user?.roles ?? decodeAccessToken(tokens.accessToken)?.roles ?? []
  if (!hasOperatorRole(roles)) {
    await AuthApi.logout(tokens.refreshToken).catch(() => undefined)
    throw new AuthError(403, 'NOT_OPERATOR', '')
  }
  persist(tokens)
}

function currentPath() {
  return `${window.location.pathname}${window.location.search}${window.location.hash}`
}

/** Only same-site paths may be a return target. */
export function safeReturnUrl(value: string | null | undefined) {
  return value && value.startsWith('/') && !value.startsWith('//') && !value.startsWith('/login') ? value : '/'
}

/** Sends the browser to the sign-in screen; the guards call this when the session is gone. */
export function login(returnUrl: string = currentPath()) {
  window.location.assign(`/login?returnUrl=${encodeURIComponent(returnUrl)}`)
}

/** Revokes the session on the server, then forgets it here; the guards send the browser to /login. */
export async function logout() {
  const session = read() ?? useAuthStore.getState().session
  if (session) await AuthApi.logout(session.refreshToken).catch(() => undefined)
  clear()
}

/** Runs an authorised call with a live access token, renewing once when the server refuses it. */
async function authed<T>(call: (token: string) => Promise<T>): Promise<T> {
  const { session } = useAuthStore.getState()
  let token = session && session.expiresAt - Date.now() > 5_000 ? session.accessToken : await refreshSession(session?.accessToken)
  if (!token) throw new AuthError(401, 'UNAUTHORIZED', '')
  try {
    return await call(token)
  } catch (e) {
    if (!(e instanceof AuthError) || e.status !== 401 || e.code === 'INVALID_CREDENTIALS') throw e
    token = await refreshSession(token)
    if (!token) throw e
    return call(token)
  }
}

// ─── Step-up: a fresh TOTP for writes the API refused with MFA_STEP_UP_REQUIRED ───
let stepUpWaiters: Array<(done: boolean) => void> = []

/** Opens the code dialog; resolves true once the new tokens are stored, false if the operator cancels. */
export function requestStepUp(): Promise<boolean> {
  return new Promise((resolve) => {
    stepUpWaiters.push(resolve)
    useAuthDialogs.getState().setStepUpOpen(true)
  })
}

export function settleStepUp(done: boolean) {
  const waiters = stepUpWaiters
  stepUpWaiters = []
  useAuthDialogs.getState().setStepUpOpen(false)
  waiters.forEach((resolve) => resolve(done))
}

export async function submitStepUp(code: string) {
  persist(await authed((token) => AuthApi.stepUp(code, token)))
  settleStepUp(true)
}

// ─── Change password ───
/** Opens the change-password dialog (the argument is kept for existing callers and ignored). */
export function changePassword(returnUrl?: string) {
  void returnUrl
  useAuthDialogs.getState().setPasswordOpen(true)
}

export function submitPasswordChange(currentPassword: string, newPassword: string) {
  return authed((token) => AuthApi.changePassword(currentPassword, newPassword, token))
}

/** Load the stored session and keep tabs in sync. Call once, before the first render. */
export async function initSession() {
  window.addEventListener('storage', (e) => {
    if (e.key === STORAGE_KEY) apply(read())
  })
  document.addEventListener('visibilitychange', () => {
    const session = useAuthStore.getState().session
    if (document.visibilityState === 'visible' && session && session.expiresAt - Date.now() <= SKEW_MS) void refreshSession()
  })

  const stored = read()
  if (!stored) return apply(null)
  if (stored.expiresAt - Date.now() > SKEW_MS) return apply(stored)
  await refreshSession()
  // a transient failure keeps the stored session; the first API call renews it
  if (!useAuthStore.getState().session && read()) apply(read())
}
