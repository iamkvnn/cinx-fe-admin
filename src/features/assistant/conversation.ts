import { useEffect, useRef, useState } from 'react'
import { AssistantApi, AssistantError, streamTurn, type AdminPlacement, type AssistantEvent, type ProposedAction, type Session } from './api'

export type Turn = {
  key: string
  message: string
  text: string
  steps: { callId: string; name: string; ok?: boolean }[]
  actions: ProposedAction[]
  state: 'streaming' | 'done' | 'failed' | 'stopped'
  error?: string
}

type StoredTurn = NonNullable<Awaited<ReturnType<typeof AssistantApi.latest>>>['turns'][number]

/** A turn of the history, as the drawer shows it. */
function restoredTurn(row: StoredTurn): Turn {
  const results = new Map(row.events.flatMap((e) => e.event === 'tool_result' ? [[e.data.callId, e.data.ok] as const] : []))
  return {
    key: row.id, message: row.message, text: row.answer ?? '', error: row.errorCode,
    steps: row.events.flatMap((event) => event.event === 'tool_start'
      ? [{ callId: event.data.callId, name: event.data.name, ok: results.get(event.data.callId) }] : []),
    actions: row.events.flatMap((event) => event.event === 'action_required' ? [event.data.pendingAction] : []),
    state: endState(row.status, row.errorCode),
  }
}

function endState(status: string, errorCode: string | undefined): Turn['state'] {
  if (status === 'COMPLETED') return 'done'
  return errorCode === 'CANCELLED' ? 'stopped' : 'failed'
}

/** The turn after one frame of its stream. */
function applyEvent(turn: Turn, e: AssistantEvent): Turn {
  switch (e.event) {
    case 'tool_start':
      return { ...turn, steps: [...turn.steps.filter((s) => s.callId !== e.data.callId), { callId: e.data.callId, name: e.data.name }] }
    case 'tool_result':
      return { ...turn, steps: turn.steps.map((s) => (s.callId === e.data.callId ? { ...s, ok: e.data.ok } : s)) }
    case 'text_delta':
      return { ...turn, text: turn.text + e.data.delta }
    case 'text_reset':
      return { ...turn, text: '' }
    case 'action_required':
      return { ...turn, actions: [...turn.actions.filter((a) => a.id !== e.data.pendingAction.id), e.data.pendingAction] }
    case 'done':
      return { ...turn, text: e.data.answer || turn.text, state: 'done' }
    case 'error':
      return { ...turn, state: e.data.code === 'CANCELLED' ? 'stopped' : 'failed', error: e.data.code }
    default:
      return turn
  }
}

/** One drawer's conversation: the restored thread, the running turn, sending and stopping. */
export function useConversation({ placement, courseId, initial, onSend }: {
  placement: AdminPlacement; courseId?: string; initial?: Session | null; onSend: () => void
}) {
  const [turns, setTurns] = useState<Turn[]>([])
  const [sessionId, setSessionId] = useState<string | null>(null)
  const [input, setInput] = useState('')
  const abort = useRef<AbortController | null>(null)
  const [turnId, setTurnId] = useState<string | null>(null)
  const [reconnecting, setReconnecting] = useState(false)
  const [stopping, setStopping] = useState(false)
  const running = turns.some((t) => t.state === 'streaming')
  const [restoring, setRestoring] = useState(true)
  const [restoreFailed, setRestoreFailed] = useState(false)

  async function stop() {
    if (!turnId || stopping) return
    setStopping(true)
    try {
      await AssistantApi.cancelTurn(turnId)
    } catch {
      setStopping(false)
    }
  }

  function restore(result: Awaited<ReturnType<typeof AssistantApi.latest>>) {
    if (!result) { if (initial) setRestoreFailed(true); return }
    setSessionId(result.session.id)
    setTurns(result.turns.filter((row) => row.status !== 'RUNNING').map(restoredTurn))
    const live = result.turns.find((row) => row.status === 'RUNNING')
    if (live) void send(live.message, live.id)
  }

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    if (initial === null) {
      setRestoring(false)
      return () => { abort.current?.abort() }
    }
    void AssistantApi.latest(placement, courseId, signal, initial?.id)
      .then((result) => { if (!signal.aborted) restore(result) })
      .catch(() => { if (!signal.aborted) setRestoreFailed(true) })
      .finally(() => { if (!signal.aborted) setRestoring(false) })
    return () => { controller.abort(); abort.current?.abort() }
  }, [placement, courseId, initial])

  function receive(key: string, e: AssistantEvent) {
    if (e.event === 'session') {
      setSessionId(e.data.sessionId)
      setTurnId(e.data.turnId)
      return
    }
    setTurns((all) => all.map((t) => (t.key === key ? applyEvent(t, e) : t)))
  }

  function settle(key: string, change: (t: Turn) => Turn) {
    setTurns((all) => all.map((t) => (t.key === key ? change(t) : t)))
  }

  function canSend(message: string, resumeId?: string) {
    return Boolean(message) && !running && !abort.current && (!restoring || Boolean(resumeId))
  }

  async function send(text: string, resumeId?: string) {
    const message = text.trim()
    if (!canSend(message, resumeId)) return
    onSend()
    if (resumeId) setTurnId(resumeId)
    const key = crypto.randomUUID()
    setTurns((all) => [...all, { key, message, text: '', steps: [], actions: [], state: 'streaming' }])
    setInput('')
    const controller = new AbortController()
    abort.current = controller
    try {
      await streamTurn({
        message, placement, sessionId, resumeId, context: courseId ? { courseId } : {}, signal: controller.signal,
        onConnection: setReconnecting,
        onEvent: (e) => { if (!controller.signal.aborted) receive(key, e) },
      })
    } catch (error) {
      if (!controller.signal.aborted) {
        settle(key, (t) => ({ ...t, state: 'failed', error: error instanceof AssistantError ? error.code : 'ERROR' }))
      }
    } finally {
      abort.current = null
      setTurnId(null)
      setReconnecting(false)
      setStopping(false)
      settle(key, (t) => (t.state === 'streaming' ? { ...t, state: controller.signal.aborted ? 'done' : 'failed' } : t))
    }
  }

  return { turns, sessionId, input, setInput, send, stop, running, turnId, stopping, reconnecting, restoring, restoreFailed }
}
