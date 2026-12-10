import { useEffect, useRef, useState } from 'react'
import { useLocation, useMatch } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Check, Loader2, ShieldAlert, Sparkles, Square, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { AssistantApi, AssistantError, streamTurn, type AdminPlacement, type ProposedAction } from './api'

type Turn = {
  key: string
  message: string
  text: string
  steps: { callId: string; name: string; ok?: boolean }[]
  actions: ProposedAction[]
  state: 'streaming' | 'done' | 'failed'
  error?: string
}

const MFA = 'MFA_STEP_UP_REQUIRED'
const PAGE_LABEL: Record<AdminPlacement, string> = {
  admin_course_review: 'Duyệt khoá học',
  admin_moderation: 'Báo cáo vi phạm',
  admin_reports: 'Số liệu',
  admin_operations: 'Vận hành',
}
const QUICK: Record<AdminPlacement, string[]> = {
  admin_course_review: ['Kiểm khoá này theo chính sách', 'Khoá này còn thiếu gì?', 'Phụ đề các bài có ổn không?'],
  admin_moderation: ['Báo cáo nào cần xử lý trước?', 'Có đợt spam nào không?'],
  admin_reports: ['Tổng quan nền tảng tháng này', 'Số khoá mới theo tháng'],
  admin_operations: ['Hệ thống có lỗi gì trong 1 giờ qua?', 'Service nào chậm nhất?'],
}

/** The admin copilot: a floating button and a right drawer whose capabilities follow the page (plan GĐ3-a, 3.6). */
export function AssistantPanel() {
  const location = useLocation()
  const course = useMatch('/courses/:id')
  const [opsOnDashboard, setOpsOnDashboard] = useState(false)
  const placement: AdminPlacement = course ? 'admin_course_review'
    : location.pathname.startsWith('/reports') ? 'admin_moderation'
    : opsOnDashboard ? 'admin_operations' : 'admin_reports'
  const courseId = course?.params.id
  const [open, setOpen] = useState(false)

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-haspopup="dialog" aria-expanded={open}
        className="fixed bottom-5 right-5 z-40 inline-flex h-11 items-center gap-2 rounded-full bg-slate-900 px-4 text-sm font-semibold text-white shadow-lg hover:bg-slate-800">
        <Sparkles className="size-4 text-amber-300" />Trợ lý
      </button>
      {open ? (
        // a new page or course starts a new conversation
        <Drawer key={`${placement}:${courseId ?? ''}`} placement={placement} courseId={courseId} onClose={() => setOpen(false)}
          switchable={!course && !location.pathname.startsWith('/reports')} onSwitch={setOpsOnDashboard} />
      ) : null}
    </>
  )
}

function Drawer({ placement, courseId, onClose, switchable, onSwitch }: {
  placement: AdminPlacement; courseId?: string; onClose: () => void; switchable: boolean; onSwitch: (ops: boolean) => void
}) {
  const queryClient = useQueryClient()
  const [turns, setTurns] = useState<Turn[]>([])
  const [sessionId, setSessionId] = useState<string | null>(null)
  const [input, setInput] = useState('')
  const abort = useRef<AbortController | null>(null)
  const list = useRef<HTMLDivElement>(null)
  const policy = useQuery({ queryKey: ['assistant', 'policy'], queryFn: AssistantApi.policy })
  const caps = useQuery({ queryKey: ['assistant', 'caps', placement], queryFn: () => AssistantApi.capabilities(placement), retry: false })
  const running = turns.some((t) => t.state === 'streaming')

  useEffect(() => { list.current?.scrollTo({ top: list.current.scrollHeight }) }, [turns])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => { window.removeEventListener('keydown', onKey); abort.current?.abort() }
  }, [onClose])

  async function send(text: string) {
    const message = text.trim()
    if (!message || running) return
    const key = crypto.randomUUID()
    const patch = (fn: (t: Turn) => Turn) => setTurns((all) => all.map((t) => (t.key === key ? fn(t) : t)))
    setTurns((all) => [...all, { key, message, text: '', steps: [], actions: [], state: 'streaming' }])
    setInput('')
    const controller = new AbortController()
    abort.current = controller
    try {
      await streamTurn({
        message, placement, sessionId, context: courseId ? { courseId } : {}, signal: controller.signal,
        onEvent: (e) => {
          if (e.event === 'session') setSessionId(e.data.sessionId)
          else if (e.event === 'tool_start') patch((t) => ({ ...t, steps: [...t.steps, { callId: e.data.callId, name: e.data.name }] }))
          else if (e.event === 'tool_result') patch((t) => ({ ...t, steps: t.steps.map((s) => (s.callId === e.data.callId ? { ...s, ok: e.data.ok } : s)) }))
          else if (e.event === 'text_delta') patch((t) => ({ ...t, text: t.text + e.data.delta }))
          else if (e.event === 'text_reset') patch((t) => ({ ...t, text: '' }))
          else if (e.event === 'action_required') patch((t) => ({ ...t, actions: [...t.actions, e.data.pendingAction] }))
          else if (e.event === 'done') patch((t) => ({ ...t, text: e.data.answer || t.text, state: 'done' }))
          else if (e.event === 'error') patch((t) => ({ ...t, state: 'failed', error: e.data.code }))
        },
      })
    } catch (error) {
      if (!controller.signal.aborted) patch((t) => ({ ...t, state: 'failed', error: error instanceof AssistantError ? error.code : 'ERROR' }))
    } finally {
      abort.current = null
      patch((t) => (t.state === 'streaming' ? { ...t, state: controller.signal.aborted ? 'done' : 'failed' } : t))
    }
  }

  const blocked = turns.some((t) => t.error === MFA)
  const noCapability = caps.isSuccess && caps.data.capabilities.length === 0

  return (
    <div className="fixed inset-0 z-50">
      <button type="button" tabIndex={-1} aria-label="Đóng trợ lý" className="absolute inset-0 cursor-default bg-black/20" onClick={onClose} />
      <aside role="dialog" aria-modal="true" aria-label="Trợ lý quản trị"
        className="absolute inset-y-0 right-0 flex w-[440px] max-w-full flex-col gap-3 bg-white p-4 shadow-2xl">
        <div className="flex items-center gap-2">
          <span className="grid size-9 place-items-center rounded-xl bg-slate-900 text-amber-300"><Sparkles className="size-4" /></span>
          <div className="min-w-0 flex-1">
            <b className="block text-sm font-semibold">Trợ lý quản trị</b>
            <small className="text-xs text-slate-500">{PAGE_LABEL[placement]} · chỉ đọc, mọi quyết định do bạn</small>
          </div>
          <Button variant="ghost" size="icon-sm" onClick={onClose} aria-label="Đóng trợ lý"><X /></Button>
        </div>

        {switchable ? (
          <div role="tablist" className="flex gap-1 rounded-lg bg-slate-100 p-1 text-xs font-medium">
            {(['admin_reports', 'admin_operations'] as const).map((p) => (
              <button key={p} type="button" role="tab" aria-selected={placement === p} onClick={() => onSwitch(p === 'admin_operations')}
                className={cn('h-7 flex-1 rounded-md', placement === p ? 'bg-white shadow-sm' : 'text-slate-500')}>{PAGE_LABEL[p]}</button>
            ))}
          </div>
        ) : null}

        <p className="m-0 text-xs text-slate-500">Bạn đang làm việc với AI, có thể nhầm. Trợ lý không duyệt, ẩn hay xoá gì; dữ liệu cá nhân trong log đã được che.</p>

        {policy.data && !policy.data.accepted ? (
          <div className="flex flex-col gap-2 rounded-xl bg-slate-900 p-3 text-sm text-white">
            <b>Trước khi dùng trợ lý quản trị</b>
            <span className="text-white/70">Trợ lý đọc dữ liệu bạn có quyền xem và có thể sai. Mọi lần trợ lý đọc dữ liệu được ghi audit.</span>
            <Button size="sm" className="self-start" onClick={() => void AssistantApi.acceptPolicy(policy.data.currentVersion).then(() => queryClient.invalidateQueries({ queryKey: ['assistant'] }))}>Đồng ý và bắt đầu</Button>
          </div>
        ) : noCapability ? (
          <p className="text-sm text-slate-600">Tài khoản của bạn chưa có quyền dùng trợ lý ở trang này.</p>
        ) : (
          <>
            {blocked ? (
              <div role="alert" className="flex gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
                <ShieldAlert className="size-4 shrink-0" />Phần này cần đăng nhập 2 bước trong 15 phút gần đây. Đăng xuất rồi đăng nhập lại với 2FA, sau đó hỏi lại.
              </div>
            ) : null}
            <div ref={list} aria-live="polite" className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto">
              {turns.length === 0 ? <p className="text-sm text-slate-500">Hỏi về trang này, hoặc chọn một gợi ý bên dưới.</p> : null}
              {turns.map((t) => (
                <div key={t.key} className="flex flex-col gap-2">
                  <div className="self-end rounded-2xl rounded-br-sm bg-slate-900 px-3 py-2 text-sm text-white">{t.message}</div>
                  <div className="self-start max-w-[95%] rounded-2xl rounded-bl-sm bg-slate-100 px-3 py-2 text-sm">
                    {t.steps.length ? (
                      <ul className="mb-1 list-none p-0 text-xs text-slate-500">
                        {t.steps.map((s) => <li key={s.callId}>{s.ok === undefined ? '…' : s.ok ? '✓' : '✗'} {s.name}</li>)}
                      </ul>
                    ) : null}
                    {t.text ? <p className="m-0 whitespace-pre-wrap">{t.text}</p> : t.state === 'streaming' ? <Loader2 className="size-4 animate-spin" /> : null}
                    {t.state === 'failed' && t.error !== MFA ? <p role="alert" className="m-0 mt-1 text-xs text-red-600">Trợ lý chưa làm xong ({t.error}). Thử lại sau.</p> : null}
                    {t.actions.map((a) => (a.type === 'ops.run_query' ? <OpsQueryCard key={a.id} action={a} onAsk={send} /> : null))}
                  </div>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {!running ? QUICK[placement].map((q) => (
                <button key={q} type="button" onClick={() => void send(q)} className="h-7 rounded-full bg-amber-50 px-3 text-xs font-medium text-amber-900 hover:bg-amber-100">{q}</button>
              )) : null}
            </div>
            <form onSubmit={(e) => { e.preventDefault(); void send(input) }} className="flex items-end gap-2 rounded-xl border p-2">
              <textarea value={input} rows={2} onChange={(e) => setInput(e.target.value)} placeholder="Hỏi trợ lý…" aria-label="Hỏi trợ lý"
                onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void send(input) } }}
                className="min-h-9 flex-1 resize-none border-0 text-sm outline-none" />
              {running ? (
                <Button type="button" size="icon-sm" variant="secondary" onClick={() => abort.current?.abort()} aria-label="Dừng"><Square /></Button>
              ) : (
                <Button type="submit" size="sm" disabled={!input.trim()}>Gửi</Button>
              )}
            </form>
          </>
        )}
      </aside>
    </div>
  )
}

/** A query the model wrote: it runs on Prometheus or Loki only once an admin with MFA approves it. */
function OpsQueryCard({ action, onAsk }: { action: ProposedAction; onAsk: (text: string) => void }) {
  const [state, setState] = useState<'open' | 'busy' | 'done' | 'dismissed' | 'failed'>('open')
  const [note, setNote] = useState<string | null>(null)
  const preview = action.preview as { language?: string; query?: string; rangeMinutes?: number; purpose?: string }

  async function decide(approve: boolean) {
    setState('busy')
    try {
      const done = await AssistantApi.decide(action.id, action.version, approve)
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
      <b className="text-slate-700">Truy vấn {preview.language} · {preview.rangeMinutes} phút gần nhất · chờ duyệt</b>
      <span className="text-slate-600">{preview.purpose}</span>
      <code className="block whitespace-pre-wrap break-all rounded bg-slate-50 p-2 font-mono text-[11px]">{preview.query}</code>
      {state === 'done' ? (
        <span className="flex items-center gap-2 text-emerald-700"><Check className="size-3.5" />Đã chạy.
          <button type="button" className="font-semibold underline" onClick={() => onAsk('Đọc kết quả truy vấn vừa chạy và tóm tắt cho tôi')}>Nhờ trợ lý đọc kết quả</button>
        </span>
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
