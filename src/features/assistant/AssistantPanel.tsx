import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react'
import { useLocation, useMatch } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowUp, Check, ChevronsRight, Copy, History, Loader2, Sparkles, Square, SquarePen } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useAuthStore } from '@/features/auth/store/useAuthStore'
import { Markdown } from './Markdown'
import type { Session } from './api'
import { AssistantApi, AssistantError, streamTurn, type AdminPlacement, type ProposedAction } from './api'

type Turn = {
  key: string
  message: string
  text: string
  steps: { callId: string; name: string; ok?: boolean }[]
  actions: ProposedAction[]
  state: 'streaming' | 'done' | 'failed' | 'stopped'
  error?: string
}

const MFA = 'MFA_STEP_UP_REQUIRED'
const PAGE_LABEL: Record<AdminPlacement, string> = {
  admin_course_review: 'Duyệt khoá học',
  admin_moderation: 'Báo cáo vi phạm',
  admin_reports: 'Quản trị',
  admin_operations: 'Vận hành',
}
const QUICK: Record<AdminPlacement, string[]> = {
  admin_course_review: ['Kiểm khoá này theo chính sách', 'Khoá này còn thiếu gì?'],
  admin_moderation: ['Báo cáo nào cần xử lý trước?', 'Có đợt spam nào không?'],
  admin_reports: ['Tổng quan nền tảng tháng này', 'Số khoá mới theo tháng'],
  admin_operations: ['Hệ thống có lỗi gì trong 1 giờ qua?', 'Service nào chậm nhất?'],
}

/** The admin copilot: a floating button and a right drawer whose capabilities follow the page (plan GĐ3-a, 3.6). */
export function AssistantPanel() {
  const authId = useAuthStore((s) => s.session?.sessionId)
  const location = useLocation()
  const course = useMatch('/courses/:id')
  const placement: AdminPlacement = course ? 'admin_course_review'
    : location.pathname.startsWith('/reports') ? 'admin_moderation'
    : 'admin_reports'
  const courseId = course?.params.id
  const [open, setOpen] = useState(false)

  return (
    <>
      {!open && <button type="button" onClick={() => setOpen(true)} aria-haspopup="dialog"
        className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-1 rounded-full border border-indigo-100 bg-white py-1 pl-1 pr-4 text-sm font-bold text-indigo-800 shadow-lg hover:bg-indigo-50">
        <img src="/cozx.svg" alt="" className="size-10" />CozX
      </button>}
      {open && <Conversation key={[authId, placement, courseId].join(':')} placement={placement} courseId={courseId} onClose={() => setOpen(false)} />}
    </>
  )
}

type PanelProps = { placement: AdminPlacement; courseId?: string; onClose: () => void }

function Conversation(props: PanelProps) {
  // undefined restores the latest thread, null explicitly starts a fresh one.
  const [selection, select] = useState<{ session?: Session | null; revision: number }>({ revision: 0 })
  return <Drawer {...props} key={selection.revision} placement={selection.session?.placement ?? props.placement}
    initial={selection.session} onSelect={(session) => select({ session, revision: selection.revision + 1 })} />
}

const TOOLS: Record<string, string> = {
  metrics_platform_overview: 'Tổng quan nền tảng', metrics_finance_overview: 'Tổng quan tài chính', metrics_period_overview: 'Số liệu theo thời gian',
  metrics_course_statistics: 'Thống kê khoá học', metrics_course_engagement: 'Hoạt động học tập',
  ops_service_health: 'Sức khoẻ dịch vụ', ops_recent_errors: 'Nhật ký lỗi', ops_propose_query: 'Đề xuất truy vấn',
  review_get_submission: 'Hồ sơ khoá học', review_get_curriculum: 'Chương trình học',
  review_policy_search: 'Tra cứu chính sách', moderation_policy_search: 'Tra cứu chính sách', moderation_list_reports: 'Báo cáo vi phạm',
}

function Answer({ turn, onAsk }: { turn: Turn; onAsk: (text: string) => void }) {
  const [copy, setCopy] = useState('')
  const active = turn.state === 'streaming'
  const failed = turn.steps.some((s) => s.ok === false)
  return (
    <article className="flex min-w-0 flex-col gap-3 [overflow-wrap:anywhere]">
      <div className="max-w-[90%] self-end rounded-2xl rounded-br-sm bg-[#eeeef7] px-3 py-2 whitespace-pre-wrap">{turn.message}</div>
      {turn.steps.length > 0 && <details className="text-xs text-slate-500">
        <summary className="cursor-pointer font-medium">{failed ? 'Có bước chưa thành công' : active ? 'Đang xử lý' : 'Các bước xử lý'} · {turn.steps.length}</summary>
        {turn.steps.map((step) => <div key={step.callId} className="mt-1 pl-3">
          {step.ok === undefined ? '…' : step.ok ? '✓' : '×'} {TOOLS[step.name] ?? 'Tra cứu dữ liệu'}
        </div>)}
      </details>}
      {turn.text ? <Markdown text={turn.text} /> : active && <Loader2 className="size-4 animate-spin text-indigo-600" />}
      {turn.state === 'stopped' && <small>Đã dừng.</small>}
      {turn.state === 'failed' && <p role="alert" className="text-xs text-amber-800">
        {turn.error === MFA ? 'Thao tác này yêu cầu xác thực hai bước trong 15 phút gần đây. Hãy đăng nhập lại với 2FA.' : 'CozX chưa hoàn tất câu trả lời. Vui lòng thử lại sau.'}
      </p>}
      {turn.actions.map((action) => action.type === 'ops.run_query' && <OpsQueryCard key={action.id} action={action} onAsk={onAsk} />)}
      {turn.text && !active && <button type="button" aria-label="Sao chép câu trả lời" className="flex items-center gap-1 self-start text-xs text-slate-500 hover:text-indigo-700"
        onClick={async () => {
          try { await navigator.clipboard.writeText(turn.text); setCopy('Đã sao chép') }
          catch { setCopy('Không sao chép được') }
        }}><Copy className="size-4" /><span role="status">{copy}</span></button>}
    </article>
  )
}

const MIN_W = 360
const MAX_W = 720
const WIDTH_KEY = 'cinx.admin.assistant.width'

/** The drawer's width, dragged by its left edge or set with the arrow keys, and kept for the next visit. */
function useDrawerWidth() {
  const clamp = (value: number) => Math.min(MAX_W, Math.max(MIN_W, value))
  const [width, setWidth] = useState(() => clamp(Number(localStorage.getItem(WIDTH_KEY)) || 480))
  const start = useRef<{ x: number; w: number } | null>(null)
  const resize = (value: number) => {
    setWidth(clamp(value))
    localStorage.setItem(WIDTH_KEY, String(clamp(value)))
  }
  const handle = {
    role: 'separator',
    'aria-orientation': 'vertical' as const,
    'aria-label': 'Đổi độ rộng khung chat',
    'aria-valuenow': width,
    'aria-valuemin': MIN_W,
    'aria-valuemax': MAX_W,
    tabIndex: 0,
    onPointerDown: (event: ReactPointerEvent<HTMLDivElement>) => {
      event.currentTarget.setPointerCapture(event.pointerId)
      start.current = { x: event.clientX, w: width }
    },
    onPointerMove: (event: ReactPointerEvent<HTMLDivElement>) => {
      if (start.current) resize(start.current.w + start.current.x - event.clientX)
    },
    onPointerUp: () => { start.current = null },
    onPointerCancel: () => { start.current = null },
    onKeyDown: (event: ReactKeyboardEvent<HTMLDivElement>) => {
      if (event.key === 'ArrowLeft') resize(width + 24)
      if (event.key === 'ArrowRight') resize(width - 24)
    },
  }
  return { width, handle }
}

function Drawer({ placement, courseId, onClose, initial, onSelect }: PanelProps & {
  initial?: Session | null; onSelect: (session: Session | null) => void
}) {
  const [history, setHistory] = useState(false)
  const [consentError, setConsentError] = useState(false)
  const dashboard = placement === 'admin_reports' || placement === 'admin_operations'
  const user = useAuthStore((s) => s.session?.sessionId)
  const sessions = useQuery({
    queryKey: ['assistant', 'history', user, placement, courseId],
    enabled: history,
    staleTime: 0,
    gcTime: 0,
    queryFn: async ({ signal }) => {
      const scopes: AdminPlacement[] = dashboard ? ['admin_reports', 'admin_operations'] : [placement]
      const groups = await Promise.all(scopes.map((scope) => AssistantApi.sessions(scope, courseId, signal)))
      return groups.flat().sort((x, y) => Date.parse(y.updatedAt) - Date.parse(x.updatedAt))
    },
  })
  const queryClient = useQueryClient()
  const [turns, setTurns] = useState<Turn[]>([])
  const [sessionId, setSessionId] = useState<string | null>(null)
  const [input, setInput] = useState('')
  const abort = useRef<AbortController | null>(null)
  const [turnId, setTurnId] = useState<string | null>(null)
  const [reconnecting, setReconnecting] = useState(false)
  const [stopping, setStopping] = useState(false)
  async function stop() {
    if (!turnId || stopping) return
    setStopping(true)
    try {
      await AssistantApi.cancelTurn(turnId)
    } catch {
      setStopping(false)
    }
  }
  const list = useRef<HTMLDivElement>(null)
  const policy = useQuery({ queryKey: ['assistant', 'policy', user], queryFn: AssistantApi.policy })
  const caps = useQuery({ queryKey: ['assistant', 'caps', user, placement], queryFn: () => AssistantApi.capabilities(placement), retry: false })
  const running = turns.some((t) => t.state === 'streaming')

  const follow = useRef(true)
  useEffect(() => { if (follow.current) list.current?.scrollTo({ top: list.current.scrollHeight }) }, [turns])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const [restoring, setRestoring] = useState(true)
  const [restoreFailed, setRestoreFailed] = useState(false)
  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    if (initial === null) {
      setRestoring(false)
      return () => { abort.current?.abort() }
    }
    void AssistantApi.latest(placement, courseId, signal, initial?.id).then((result) => {
      if (signal.aborted) return
      if (!result) { if (initial) setRestoreFailed(true); return }
      setSessionId(result.session.id)
      setTurns(result.turns.filter((row) => row.status !== 'RUNNING').map((row): Turn => ({
        key: row.id, message: row.message, text: row.answer ?? '', error: row.errorCode,
        steps: row.events.flatMap((event) => {
          if (event.event !== 'tool_start') return []
          const result = row.events.find((e) => e.event === 'tool_result' && e.data.callId === event.data.callId)
          return [{ callId: event.data.callId, name: event.data.name, ok: result?.event === 'tool_result' ? result.data.ok : undefined }]
        }),
        actions: row.events.flatMap((event) => event.event === 'action_required' ? [event.data.pendingAction] : []),
        state: row.status === 'COMPLETED' ? 'done' : row.errorCode === 'CANCELLED' ? 'stopped' : 'failed',
      })))
      const live = result.turns.find((row) => row.status === 'RUNNING')
      if (live) void send(live.message, live.id)
    }).catch(() => { if (!signal.aborted) setRestoreFailed(true) })
      .finally(() => { if (!signal.aborted) setRestoring(false) })
    return () => { controller.abort(); abort.current?.abort() }
  }, [placement, courseId, initial])

  async function send(text: string, resumeId?: string) {
    const message = text.trim()
    if (!message || running || abort.current || (restoring && !resumeId)) return
    setHistory(false)
    follow.current = true
    if (resumeId) setTurnId(resumeId)
    const key = crypto.randomUUID()
    const patch = (fn: (t: Turn) => Turn) => setTurns((all) => all.map((t) => (t.key === key ? fn(t) : t)))
    setTurns((all) => [...all, { key, message, text: '', steps: [], actions: [], state: 'streaming' }])
    setInput('')
    const controller = new AbortController()
    abort.current = controller
    try {
      await streamTurn({
        message, placement, sessionId, resumeId, context: courseId ? { courseId } : {}, signal: controller.signal,
        onConnection: setReconnecting,
        onEvent: (e) => {
          if (controller.signal.aborted) return
          if (e.event === 'session') {
            setSessionId(e.data.sessionId)
            setTurnId(e.data.turnId)
          }
          else if (e.event === 'tool_start') patch((t) => ({ ...t, steps: [...t.steps.filter((s) => s.callId !== e.data.callId), { callId: e.data.callId, name: e.data.name }] }))
          else if (e.event === 'tool_result') patch((t) => ({ ...t, steps: t.steps.map((s) => (s.callId === e.data.callId ? { ...s, ok: e.data.ok } : s)) }))
          else if (e.event === 'text_delta') patch((t) => ({ ...t, text: t.text + e.data.delta }))
          else if (e.event === 'text_reset') patch((t) => ({ ...t, text: '' }))
          else if (e.event === 'action_required') patch((t) => ({ ...t, actions: [...t.actions.filter((a) => a.id !== e.data.pendingAction.id), e.data.pendingAction] }))
          else if (e.event === 'done') patch((t) => ({ ...t, text: e.data.answer || t.text, state: 'done' }))
          else if (e.event === 'error') patch((t) => ({ ...t, state: e.data.code === 'CANCELLED' ? 'stopped' : 'failed', error: e.data.code }))
        },
      })
    } catch (error) {
      if (!controller.signal.aborted) patch((t) => ({ ...t, state: 'failed', error: error instanceof AssistantError ? error.code : 'ERROR' }))
    } finally {
      abort.current = null
      setTurnId(null)
      setReconnecting(false)
      setStopping(false)
      patch((t) => (t.state === 'streaming' ? { ...t, state: controller.signal.aborted ? 'done' : 'failed' } : t))
    }
  }

  const allowed = (id: string) => caps.data?.capabilities.some((cap) => cap.id === id)
  const quick = dashboard ? [
    ...(allowed('admin.metrics') ? QUICK.admin_reports : []),
    ...(allowed('admin.operations') ? QUICK.admin_operations : []),
  ] : QUICK[placement]
  const status = restoring ? 'Đang mở cuộc trò chuyện…' : stopping ? 'Đang dừng…' : reconnecting ? 'Đang kết nối lại…'
    : running ? 'Đang trả lời…' : 'Sẵn sàng giúp bạn'
  const busy = running || restoring
  const { width, handle } = useDrawerWidth()

  return (
    <aside role="dialog" aria-label="CozX quản trị" style={{ maxWidth: width }}
      className="fixed inset-y-0 right-0 z-50 flex w-full flex-col gap-3 overflow-hidden rounded-l-2xl border border-indigo-100 bg-white p-3 text-sm text-slate-900 shadow-2xl">
      <div {...handle} className="group absolute inset-y-0 left-0 hidden w-3 cursor-col-resize touch-none items-center justify-center outline-none sm:flex">
        <span aria-hidden className="h-12 w-1 rounded-full bg-slate-300 opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 group-active:opacity-100" />
      </div>
      <header className="flex items-center gap-2">
        <img src="/cozx.svg" alt="" className="size-9" />
        <div className="min-w-0 flex-1">
          <strong className="block">CozX</strong>
          <div role="status" className="truncate text-xs text-slate-500">{status}</div>
        </div>
        <Button variant="ghost" size="icon-sm" disabled={busy} onClick={() => onSelect(null)} aria-label="Trò chuyện mới"><SquarePen /></Button>
        <Button variant="ghost" size="icon-sm" disabled={busy} onClick={() => setHistory(!history)} aria-expanded={history} aria-label="Lịch sử"><History /></Button>
        <Button variant="ghost" size="icon-sm" onClick={onClose} aria-label="Đóng trợ lý"><ChevronsRight /></Button>
      </header>
      {history && <section className="max-h-[40%] shrink-0 space-y-1 overflow-y-auto rounded-xl bg-slate-50 p-2">
        <b className="text-xs text-slate-600">Lịch sử trò chuyện</b>
        {sessions.isPending ? <Loader2 className="size-4 animate-spin" /> : sessions.isError ? <p>Không tải được lịch sử.</p> :
          !sessions.data.length ? <p>Chưa có cuộc trò chuyện.</p> : sessions.data.map((item) => (
            <button key={item.id} type="button" disabled={busy} aria-current={item.id === sessionId}
              className="flex w-full items-center gap-2 rounded-lg p-2 text-left hover:bg-white aria-[current=true]:bg-indigo-100" onClick={() => onSelect(item)}>
              <span className="flex-1 truncate">{item.title || 'Cuộc trò chuyện'}</span>
              <small>{new Date(item.updatedAt).toLocaleDateString('vi-VN')}</small>
            </button>
          ))}
      </section>}
      {restoreFailed && <small role="alert">Không tải được lịch sử. Tin nhắn mới sẽ mở phiên khác.</small>}
      {policy.isError || caps.isError ? <p role="alert">Không tải được quyền sử dụng trợ lý. Hãy mở lại sau.</p>
        : !policy.data || !caps.data ? <Loader2 className="size-4 animate-spin" />
        : !policy.data.accepted ? (
          <div className="space-y-3 rounded-xl bg-indigo-50 p-4">
            <b>Trước khi dùng CozX</b>
            <p>Trợ lý đọc dữ liệu bạn có quyền xem và có thể sai. Mỗi lần đọc đều được ghi vào nhật ký kiểm toán.</p>
            <Button size="sm" onClick={async () => {
              try {
                await AssistantApi.acceptPolicy(policy.data.currentVersion)
                await queryClient.invalidateQueries({ queryKey: ['assistant'] })
              } catch { setConsentError(true) }
            }}>Đồng ý và bắt đầu</Button>
            {consentError && <p role="alert">Không lưu được xác nhận. Vui lòng thử lại.</p>}
          </div>
        ) : !caps.data.capabilities.length ? <p>Tài khoản chưa có quyền dùng trợ lý ở trang này.</p> : (
          <>
            <div ref={list} aria-live="polite" onScroll={(e) => {
              const el = e.currentTarget
              follow.current = el.scrollHeight - el.scrollTop - el.clientHeight < 64
            }} className="min-h-0 flex-1 space-y-6 overflow-y-auto overscroll-contain px-1 py-2">
              {!turns.length && !restoring && <div className="flex h-full flex-col items-center justify-center gap-2 text-center">
                <img src="/cozx.svg" alt="" className="size-16" />
                <strong className="text-lg">Mình có thể giúp gì cho bạn?</strong>
                <p className="max-w-xs text-xs leading-5 text-slate-500">CozX chỉ đọc dữ liệu bạn có quyền xem. Bạn quyết định mọi thao tác quản trị.</p>
              </div>}
              {turns.map((turn) => <Answer key={turn.key} turn={turn} onAsk={send} />)}
            </div>
            {!busy && <div className="flex flex-wrap gap-1.5">
              {quick.map((q) => <button key={q} type="button" onClick={() => void send(q)}
                className="inline-flex items-center gap-1 rounded-full border border-indigo-100 px-2.5 py-1.5 text-xs font-medium hover:bg-indigo-50">
                <Sparkles className="size-3.5 text-violet-600" />{q}
              </button>)}
            </div>}
            <form onSubmit={(e) => { e.preventDefault(); void send(input) }}
              className="rounded-2xl border border-indigo-100 bg-[#f6f6fc] p-2.5 focus-within:border-indigo-400">
              <textarea value={input} rows={2} onChange={(e) => setInput(e.target.value)} placeholder="Hỏi hoặc nhờ CozX làm giúp…" aria-label="Hỏi CozX"
                onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void send(input) } }}
                className="block w-full resize-none bg-transparent px-1 text-sm outline-none" />
              <div className="flex items-center justify-between">
                <span className="rounded-full bg-indigo-100/70 px-3 py-1 text-xs text-indigo-900">{PAGE_LABEL[placement]}</span>
                {running ? (
                  <Button type="button" size="icon-sm" className="rounded-full bg-indigo-700" onClick={() => void stop()} disabled={!turnId || stopping} aria-label="Dừng"><Square /></Button>
                ) : (
                  <Button type="submit" size="icon-sm" className="rounded-full bg-indigo-700 hover:bg-indigo-800" disabled={!input.trim() || restoring} aria-label="Gửi"><ArrowUp /></Button>
                )}
              </div>
            </form>
            <small className="text-center text-xs text-slate-500">CozX có thể nhầm. Hãy kiểm tra dữ liệu quan trọng.</small>
          </>
        )}
    </aside>
  )
}

/** A query the model wrote: it runs on Prometheus or Loki only once an admin with MFA approves it. */
function OpsQueryCard({ action, onAsk }: { action: ProposedAction; onAsk: (text: string) => void }) {
  const [version, setVersion] = useState(action.version)
  const [state, setState] = useState<'open' | 'busy' | 'done' | 'dismissed' | 'failed'>(
    action.status === 'EXECUTED' ? 'done' : action.status === 'FAILED' ? 'failed'
      : action.status && action.status !== 'PENDING' ? 'dismissed' : 'open')
  const [note, setNote] = useState<string | null>(null)
  const preview = action.preview as { language?: string; query?: string; rangeMinutes?: number; purpose?: string }

  async function decide(approve: boolean) {
    setState('busy')
    try {
      const done = await AssistantApi.decide(action.id, version, approve)
      if (done.status === 'PENDING') {
        setVersion(done.version)
        setState('open')
        setNote('Chưa chạy truy vấn. Vui lòng xác nhận lại.')
        return
      }
      setNote(null)
      if (!approve) setState('dismissed')
      else if (done.status === 'EXECUTED') setState('done')
      else { setState('failed'); setNote(done.errorDetail) }
    } catch (error) {
      setState('open')
      setNote(error instanceof AssistantError && error.code === MFA ? 'Cần đăng nhập lại với 2FA để chạy truy vấn.' : 'Chưa chạy được, thử lại.')
    }
  }

  return (
    <div className="mt-2 flex flex-col gap-1.5 rounded-lg border bg-white p-2.5 text-xs">
      <b className="text-slate-700">Truy vấn {preview.language} · {preview.rangeMinutes} phút gần nhất{state === 'open' ? ' · chờ duyệt' : ''}</b>
      <span className="text-slate-600">{preview.purpose}</span>
      <code className="block whitespace-pre-wrap break-all rounded bg-slate-50 p-2 font-mono text-[11px]">{preview.query}</code>
      {state === 'done' ? (
        <span className="flex items-center gap-2 text-emerald-700"><Check className="size-3.5" />Đã chạy.
          <button type="button" className="font-semibold underline" onClick={() => onAsk('Đọc kết quả truy vấn vừa chạy và tóm tắt cho tôi')}>Nhờ trợ lý đọc kết quả</button>
        </span>
      ) : state === 'failed' ? (
        <span role="alert">Chưa xác nhận được kết quả. Kiểm tra trước khi chạy lại.</span>
      ) : state === 'dismissed' ? (
        <span className="text-slate-500">Đã bỏ</span>
      ) : (
        <span className="flex gap-2">
          <Button size="xs" disabled={state === 'busy'} onClick={() => void decide(true)}>Chạy truy vấn</Button>
          <Button size="xs" variant="ghost" disabled={state === 'busy'} onClick={() => void decide(false)}>Bỏ</Button>
        </span>
      )}
      {note ? <span role="alert" className="text-red-600">{note}</span> : null}
    </div>
  )
}
