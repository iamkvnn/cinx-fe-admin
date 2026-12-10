import { create } from 'zustand'
import { decodeAccessToken, type AccessClaims } from '../claims'

type Status = 'loading' | 'authenticated' | 'anonymous'

/** What is kept in localStorage for a signed-in operator. */
export type StoredSession = {
  accessToken: string
  refreshToken: string
  /** Epoch milliseconds when the access token expires. */
  expiresAt: number
  sessionId: string
}

interface AuthState {
  status: Status
  session: StoredSession | null
  claims: AccessClaims | undefined
  /** The current access token, for the http client, the WebSocket and the assistant stream. */
  accessToken: string | null
  setSession: (session: StoredSession | null) => void
}

/** The session, fed by session.ts; the tokens themselves persist in localStorage. */
export const useAuthStore = create<AuthState>()((set) => ({
  status: 'loading',
  session: null,
  claims: undefined,
  accessToken: null,
  setSession: (session) =>
    set({
      session,
      claims: session ? decodeAccessToken(session.accessToken) : undefined,
      accessToken: session?.accessToken ?? null,
      status: session ? 'authenticated' : 'anonymous',
    }),
}))
