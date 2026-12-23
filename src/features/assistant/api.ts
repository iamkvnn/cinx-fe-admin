import { api } from '@/lib/axios'
import { env } from '@/config/env'
import { useAuthStore } from '@/features/auth/store/useAuthStore'

/** The admin copilot on cinx/assistant; written by hand like cinx-web's client (the chat is a stream). */
const BASE = '/api/v1/assistant'

export type AdminPlacement = 'admin_course_review' | 'admin_moderation' | 'admin_reports' | 'admin_operations'

export interface AssistantContext {
  courseId?: string
}

export interface ProposedAction {
  status?: string
  id: string
  type: string
  version: number
  preview: Record<string, unknown>
  expiresAt: string
}

export type AssistantEvent =
  | { event: 'session'; data: { sessionId: string; turnId: string } }
  | { event: 'plan'; data: { steps: string[] } }
  | { event: 'tool_start'; data: { callId: string; name: string } }
  | { event: 'tool_result'; data: { callId: string; name: string; ok: boolean } }
  | { event: 'text_delta'; data: { delta: string } }
  | { event: 'text_reset'; data: Record<string, never> }
  | { event: 'action_required'; data: { pendingAction: ProposedAction } }
  | { event: 'done'; data: { answer: string } }
  | { event: 'error'; data: { code: string; detail: string } }

export class AssistantError extends Error {
  status: number
  code: string

  constructor(status: number, code: string, message: string) {
    super(message)
    this.status = status
    this.code = code
  }
}

/** POST /chat as server-sent events; a refusal before the stream opens throws AssistantError. */
export async function streamTurn(params: {
  message: string
  placement: AdminPlacement
  sessionId: string | null
  context: AssistantContext
  signal: AbortSignal
  resumeId?: string
  onEvent: (event: AssistantEvent) => void
  onConnection: (reconnecting: boolean) => void
}) {
  const key = crypto.randomUUID()
  const body = JSON.stringify({
    message: params.message, placement: params.placement, sessionId: params.sessionId,
    context: { ...params.context, platform: 'admin', uiLanguage: 'vi' }, clientRequestId: key,
  })
  const stream = turnReader(params)
  for (let attempt = 0; attempt <= 3; attempt++) {
    if (attempt) {
      params.onConnection(true)
      await new Promise((resolve) => setTimeout(resolve, 1000 * 2 ** (attempt - 1)))
    }
    if (params.signal.aborted) return
    try {
      await readStream(await openStream(stream, key, body, params.signal), stream.consume)
      if (stream.ended) return
    } catch (error) {
      if (params.signal.aborted || isRefusal(error)) throw error
    }
  }
  if (await followSnapshot(stream, params.signal, params.onConnection)) return
  if (params.signal.aborted) return
  throw new AssistantError(503, 'STREAM_INTERRUPTED', 'Stream interrupted')
}

type TurnReader = ReturnType<typeof turnReader>

/** Passes each frame on once and in order, and remembers which turn is running and whether it ended. */
function turnReader(params: {
  resumeId?: string
  signal: AbortSignal
  onEvent: (event: AssistantEvent) => void
  onConnection: (reconnecting: boolean) => void
}) {
  const stream = {
    turnId: params.resumeId,
    seq: -1,
    ended: false,
    consume(event: AssistantEvent, id?: number) {
      if (params.signal.aborted || stream.ended) return
      if (id !== undefined) {
        if (id <= stream.seq) return
        if (id !== stream.seq + 1) throw new Error('Missing event')
        stream.seq = id
      }
      params.onConnection(false)
      if (event.event === 'session') stream.turnId = event.data.turnId
      if (event.event === 'done' || event.event === 'error') stream.ended = true
      params.onEvent(event)
    },
  }
  return stream
}

/** Starts the turn, or rejoins it after the last frame seen. */
function openStream(stream: TurnReader, key: string, body: string, signal: AbortSignal) {
  const token = useAuthStore.getState().accessToken
  const running = stream.turnId
  const path = running ? '/turns/' + encodeURIComponent(running) + '/events?after=' + stream.seq : '/chat'
  return fetch(env.API_URL + BASE + path, {
    method: running ? 'GET' : 'POST', signal,
    headers: {
      Accept: 'text/event-stream',
      ...(running ? {} : { 'Content-Type': 'application/json', 'Idempotency-Key': key }),
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
    },
    body: running ? undefined : body,
  })
}

/** An answer the server will give again: retrying cannot help. */
function isRefusal(error: unknown) {
  return error instanceof AssistantError && error.status < 500 && error.status !== 408
}

/** Polls the turn's snapshot once the stream is gone; true when the turn finished or the caller left. */
async function followSnapshot(stream: TurnReader, signal: AbortSignal, onConnection: (reconnecting: boolean) => void) {
  let delay = 1000
  let failures = 0
  while (stream.turnId && !signal.aborted) {
    onConnection(true)
    try {
      const snapshot = (await api.get(BASE + '/turns/' + encodeURIComponent(stream.turnId) + '/snapshot', {
        signal, skipToast: true,
      })).data
      if (signal.aborted) return true
      if (snapshot.turnId !== stream.turnId || snapshot.lastSeq < stream.seq) throw new Error('Stale snapshot')
      if (snapshot.status !== 'RUNNING') {
        replay(stream, snapshot)
        return stream.ended
      }
      failures = 0
    } catch (error) {
      const status = (error as { response?: { status?: number } })?.response?.status
      if (signal.aborted || (status && status < 500 && status !== 408) || ++failures >= 4) throw error
    }
    await new Promise((resolve) => setTimeout(resolve, delay))
    delay = Math.min(delay * 2, 8000)
  }
  return false
}

function replay(stream: TurnReader, snapshot: { answer: string; events: AssistantEvent[] }) {
  stream.consume({ event: 'text_reset', data: {} })
  stream.consume({ event: 'text_delta', data: { delta: snapshot.answer } })
  for (const event of snapshot.events) stream.consume(event)
}

async function readStream(res: Response, consume: (event: AssistantEvent, id?: number) => void) {
  if (!res.ok || !res.body) {
    const body = await res.json().catch(() => ({}))
    throw new AssistantError(res.status, body.code ?? 'ERROR', body.detail ?? '')
  }
  const reader = res.body.getReader()
  const decoder = new TextDecoder('utf-8')
  const readLine = frameReader(consume)
  let buffer = ''
  while (true) {
    const { value, done } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    const lines = buffer.split('\n')
    buffer = lines.pop() ?? ''
    for (const raw of lines) readLine(raw.replace(/\r$/, ''))
  }
}

/** Gathers the lines of one server-sent event and passes it on at the blank line that ends it. */
function frameReader(consume: (event: AssistantEvent, id?: number) => void) {
  let name = ''
  let id: number | undefined
  let data = ''
  return (line: string) => {
    if (line === '') {
      if (name && data) deliver(consume, name, data, id)
      id = undefined
      name = ''
      data = ''
    } else if (line.startsWith('id:')) id = Number(line.slice(3).trim())
    else if (line.startsWith('event:')) name = line.slice(6).trim()
    else if (line.startsWith('data:')) data += line.slice(5).trim()
  }
}

function deliver(consume: (event: AssistantEvent, id?: number) => void, name: string, data: string, id: number | undefined) {
  const frame = JSON.parse(data)
  if (frame?.v !== 2 || typeof frame.turnId !== 'string' || !Number.isSafeInteger(id) ||
      frame.seq !== id || !('data' in frame)) throw new Error('Invalid assistant event')
  consume({ event: name, data: frame.data } as AssistantEvent, id)
}

function code(error: unknown): string {
  const body = (error as { response?: { data?: { code?: string } } })?.response?.data
  return body?.code ?? 'ERROR'
}

export type SuggestionStatus = 'PENDING' | 'READY' | 'FAILED' | 'SKIPPED'
export type SuggestionOutcome = 'ACCEPTED' | 'EDITED' | 'DISMISSED'

/** A background suggestion; payload holds the kind's result once READY. */
export interface Suggestion<P = unknown> {
  id: string
  kind: string
  subjectType: string
  subjectId: string
  status: SuggestionStatus
  skipReason: string | null
  payload: P | null
  outcome: SuggestionOutcome | null
  createdAt: string
  updatedAt: string
}

export interface CourseCheckReport {
  items: { criterion: string; status: 'PASS' | 'WARN' | 'FAIL'; note: string }[]
  summary: string
}

export type Session = { id: string; placement: AdminPlacement; title: string | null; updatedAt: string }

export const AssistantApi = {
  async sessions(placement: AdminPlacement, scopeId: string | undefined, signal: AbortSignal, limit = 30): Promise<Session[]> {
    const list = await api.get(BASE + '/sessions', { params: { placement, scopeId, limit }, signal, skipToast: true })
    return list.data.items
  },
  async latest(placement: AdminPlacement, scopeId: string | undefined, signal: AbortSignal, selected?: string) {
    const id = selected ?? (await AssistantApi.sessions(placement, scopeId, signal, 1))[0]?.id
    if (!id) return null
    const result = (await api.get(BASE + '/sessions/' + encodeURIComponent(id) + '/messages', { signal, skipToast: true })).data
    if (result.session.persona !== 'admin' || result.session.placement !== placement ||
        (result.session.scopeId ?? undefined) !== scopeId) return null
    return result as { session: { id: string }; turns: {
      id: string; message: string; answer: string | null; status: string; errorCode?: string; events: AssistantEvent[]
    }[] }
  },
  async cancelTurn(turnId: string) {
    await api.post(`${BASE}/turns/${encodeURIComponent(turnId)}/cancel`, {}, { skipToast: true })
  },
  async suggestion<P>(kind: string, subjectId: string): Promise<Suggestion<P> | null> {
    return (await api.get(`${BASE}/suggestions`, { params: { kind, subjectId }, skipToast: true })).data.suggestion
  },
  async suggestionOutcome(id: string, outcome: SuggestionOutcome): Promise<void> {
    await api.post(`${BASE}/suggestions/${id}/outcome`, { outcome })
  },
  async policy(): Promise<{ currentVersion: number; accepted: boolean }> {
    return (await api.get(`${BASE}/ai-policy`, { skipToast: true })).data
  },
  async acceptPolicy(version: number): Promise<void> {
    await api.post(`${BASE}/ai-policy/acceptance`, { version })
  },
  async capabilities(placement: AdminPlacement): Promise<{ capabilities: { id: string; title: string }[] }> {
    return (await api.get(`${BASE}/capabilities`, { params: { placement }, skipToast: true })).data
  },
  /** Approving an ops query needs the approver's own fresh MFA; the error code says so. */
  async decide(actionId: string, version: number, approve: boolean): Promise<{ status: string; version: number; result: Record<string, unknown> | null; errorDetail: string | null }> {
    try {
      return (await api.post(`${BASE}/pending-actions/${actionId}/${approve ? 'approve' : 'reject'}`, { version }, { skipToast: true })).data
    } catch (error) {
      throw new AssistantError(0, code(error), '')
    }
  },
  /** Answers learners reported as wrong, newest first; needs assistant.capability.manage.any. */
  async answerReports(params: { status?: AnswerReportStatus; page: number; size: number }): Promise<AnswerReportPage> {
    return (await api.get(`${BASE}/admin/answer-reports`, { params })).data
  },
  async reviewAnswerReport(reportId: string, status: Exclude<AnswerReportStatus, 'OPEN'>): Promise<AnswerReport> {
    return (await api.patch(`${BASE}/admin/answer-reports/${reportId}`, { status })).data
  },
}

export type AnswerReportStatus = 'OPEN' | 'REVIEWED' | 'DISMISSED'

/** A learner's report of a wrong assistant answer, with the copy of the conversation turn it was made on. */
export interface AnswerReport {
  id: string
  turnId: string
  userId: string
  capabilityId: string | null
  mode: 'EXPLAIN' | 'GIVE_HINT' | 'CHECK_UNDERSTANDING' | null
  courseId: string | null
  lessonId: string | null
  reason: 'WRONG_CONTENT' | 'WRONG_CITATION' | 'NOT_WHAT_I_ASKED' | 'OTHER'
  note: string | null
  userMessage: string
  answer: string
  model: string | null
  status: AnswerReportStatus
  createdAt: string
  updatedAt: string
  reviewedBy: string | null
  reviewedAt: string | null
}

export interface AnswerReportPage {
  items: AnswerReport[]
  page: number
  size: number
  total: number
}
