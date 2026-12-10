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
  id: string
  type: string
  version: number
  preview: Record<string, unknown>
  expiresAt: string
}

export type AssistantEvent =
  | { event: 'session'; data: { sessionId: string } }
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
  onEvent: (event: AssistantEvent) => void
}) {
  const token = useAuthStore.getState().accessToken
  const res = await fetch(`${env.API_URL}${BASE}/chat`, {
    method: 'POST',
    signal: params.signal,
    headers: {
      'Content-Type': 'application/json',
      Accept: 'text/event-stream',
      'Idempotency-Key': crypto.randomUUID(),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ message: params.message, placement: params.placement, sessionId: params.sessionId, context: params.context }),
  })
  if (!res.ok || !res.body) {
    const body = await res.json().catch(() => ({}))
    throw new AssistantError(res.status, body.code ?? 'ERROR', body.detail ?? '')
  }
  const reader = res.body.getReader()
  const decoder = new TextDecoder('utf-8')
  let buffer = ''
  let name = ''
  let data = ''
  while (true) {
    const { value, done } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    const lines = buffer.split('\n')
    buffer = lines.pop() ?? ''
    for (const raw of lines) {
      const line = raw.replace(/\r$/, '')
      if (line === '') {
        if (name && data) {
          try {
            params.onEvent({ event: name, data: JSON.parse(data) } as AssistantEvent)
          } catch {
            // a malformed event is dropped; done or error still arrives
          }
        }
        name = ''
        data = ''
      } else if (line.startsWith('event:')) name = line.slice(6).trim()
      else if (line.startsWith('data:')) data += line.slice(5).trim()
    }
  }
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

export const AssistantApi = {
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
  async decide(actionId: string, version: number, approve: boolean): Promise<{ status: string; result: Record<string, unknown> | null; errorDetail: string | null }> {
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
