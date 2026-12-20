import * as React from "react"
import { ArrowDown, ArrowUp, Edit2, Plus, Trash2 } from "lucide-react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useConfirm } from "@/hooks/useConfirm"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { Switch } from "@/components/ui/switch"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { DailyQuizApi, moved, type DailyQuiz, type UpsertDailyQuiz } from "@/features/featured/api"

const KEYS = { list: ["daily-quiz"], today: ["daily-quiz", "today"] } as const
const OPTION_KEYS = ["A", "B", "C", "D"] as const

const textareaClass =
  "w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30"

function emptyForm(): UpsertDailyQuiz {
  return { topic: "", prompt: "", codeSnippet: "", options: OPTION_KEYS.map((key) => ({ key, text: "" })), answerKey: "A", explanation: "", active: true }
}

function QuizDialog({ open, onOpenChange, quiz, saving, onSave }: {
  open: boolean
  onOpenChange: (open: boolean) => void
  quiz: DailyQuiz | null
  saving: boolean
  onSave: (body: UpsertDailyQuiz) => void
}) {
  const [form, setForm] = React.useState<UpsertDailyQuiz>(emptyForm)

  React.useEffect(() => {
    if (!open) return
    setForm(quiz ? {
      topic: quiz.topic,
      prompt: quiz.prompt,
      codeSnippet: quiz.codeSnippet ?? "",
      options: OPTION_KEYS.map((key) => ({ key, text: quiz.options.find((o) => o.key === key)?.text ?? "" })),
      answerKey: quiz.answerKey,
      explanation: quiz.explanation,
      active: quiz.active ?? true,
    } : emptyForm())
  }, [open, quiz])

  const set = <K extends keyof UpsertDailyQuiz>(key: K, value: UpsertDailyQuiz[K]) => setForm((f) => ({ ...f, [key]: value }))
  const valid = form.topic.trim() && form.prompt.trim() && form.explanation.trim() && form.options.every((o) => o.text.trim())

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <form onSubmit={(e) => {
          e.preventDefault()
          if (valid) onSave({ ...form, codeSnippet: form.codeSnippet?.trim() ? form.codeSnippet : null })
        }}>
          <DialogHeader>
            <DialogTitle>{quiz ? "Sửa câu đố" : "Thêm câu đố"}</DialogTitle>
            <DialogDescription>Câu đố “Thử ngay” ở trang chủ khách. Đáp án công khai — không dùng cho bài chấm điểm.</DialogDescription>
          </DialogHeader>

          <fieldset className="grid gap-4 py-4 sm:grid-cols-[160px_1fr]">
            <label className="space-y-2">
              <span className="text-sm font-medium">Chủ đề</span>
              <Input value={form.topic} maxLength={60} onChange={(e) => set("topic", e.target.value)} placeholder="BACKEND" required />
            </label>
            <label className="space-y-2">
              <span className="text-sm font-medium">Câu hỏi</span>
              <Input value={form.prompt} maxLength={500} onChange={(e) => set("prompt", e.target.value)} placeholder="Không tìm thấy đơn hàng, API nên trả về mã nào?" required />
            </label>
            <label className="space-y-2 sm:col-span-2">
              <span className="text-sm font-medium">Đoạn code (tuỳ chọn)</span>
              <textarea className={`${textareaClass} font-mono`} rows={5} value={form.codeSnippet ?? ""} maxLength={4000} onChange={(e) => set("codeSnippet", e.target.value)} />
            </label>
          </fieldset>

          <fieldset className="grid gap-3 sm:grid-cols-2">
            <legend className="mb-2 text-sm font-medium">4 lựa chọn</legend>
            {form.options.map((option, index) => (
              <label key={option.key} className="flex items-center gap-2">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-md bg-muted font-mono text-sm">{option.key}</span>
                <Input value={option.text} maxLength={200} required onChange={(e) => {
                  const options = [...form.options]
                  options[index] = { ...option, text: e.target.value }
                  set("options", options)
                }} />
              </label>
            ))}
          </fieldset>

          <fieldset className="mt-4 grid gap-4 sm:grid-cols-[160px_1fr]">
            <label className="space-y-2">
              <span className="text-sm font-medium">Đáp án đúng</span>
              <Select value={form.answerKey} onValueChange={(v) => set("answerKey", v || "A")}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>{OPTION_KEYS.map((k) => <SelectItem key={k} value={k}>{k}</SelectItem>)}</SelectContent>
              </Select>
            </label>
            <label className="space-y-2">
              <span className="text-sm font-medium">Giải thích (hiện sau khi trả lời)</span>
              <textarea className={textareaClass} rows={3} value={form.explanation} maxLength={1000} required onChange={(e) => set("explanation", e.target.value)} />
            </label>
            <label className="flex items-center gap-3 sm:col-span-2">
              <Switch checked={form.active} onCheckedChange={(v) => set("active", v)} />
              <span className="text-sm">Có trong vòng xoay</span>
            </label>
          </fieldset>

          <DialogFooter className="mt-4">
            <Button type="submit" disabled={!valid || saving}>{saving ? "Đang lưu..." : "Lưu câu đố"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export function DailyQuizPage() {
  const queryClient = useQueryClient()
  const [editing, setEditing] = React.useState<DailyQuiz | null>(null)
  const [open, setOpen] = React.useState(false)
  const del = useConfirm<DailyQuiz>()
  const { data, isLoading } = useQuery({ queryKey: KEYS.list, queryFn: DailyQuizApi.list })
  const { data: today, isError: noToday } = useQuery({ queryKey: KEYS.today, queryFn: DailyQuizApi.today, retry: false })
  const questions = data ?? []
  const ids = questions.map((q) => q.id)
  const refresh = () => Promise.all([
    queryClient.invalidateQueries({ queryKey: KEYS.list }),
    queryClient.invalidateQueries({ queryKey: KEYS.today }),
  ])

  const save = useMutation({
    mutationFn: (body: UpsertDailyQuiz) => (editing ? DailyQuizApi.update(editing.id, body) : DailyQuizApi.create(body)),
    onSuccess: () => { toast.success(editing ? "Đã cập nhật câu đố" : "Đã thêm câu đố"); void refresh(); setOpen(false) },
  })
  const remove = useMutation({ mutationFn: (id: string) => DailyQuizApi.remove(id), onSuccess: () => { toast.success("Đã xoá câu đố"); void refresh() } })
  const reorder = useMutation({ mutationFn: (order: string[]) => DailyQuizApi.reorder(order), onSuccess: refresh })

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Câu đố mỗi ngày</h2>
          <p className="text-sm text-muted-foreground">Mỗi ngày trang chủ lấy câu kế tiếp trong các câu đang bật, theo thứ tự bên dưới (giờ Việt Nam).</p>
        </div>
        <Button onClick={() => { setEditing(null); setOpen(true) }}><Plus className="mr-2 h-4 w-4" />Thêm câu đố</Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Câu hôm nay</CardTitle>
          <CardDescription>{today?.day ?? ""}</CardDescription>
        </CardHeader>
        <CardContent>
          {noToday || !today ? (
            <p className="text-sm text-muted-foreground">Chưa có câu nào đang bật — trang chủ sẽ dùng câu dự phòng có sẵn.</p>
          ) : (
            <div className="space-y-2 text-sm">
              <p><Badge variant="secondary" className="mr-2">{today.topic}</Badge>{today.prompt}</p>
              <p className="text-muted-foreground">Đáp án: {today.answerKey} — {today.options.find((o) => o.key === today.answerKey)?.text}</p>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Kho câu ({questions.length})</CardTitle></CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-2">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-14 w-full" />)}</div>
          ) : questions.length === 0 ? (
            <p className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">Chưa có câu đố nào. Thêm câu đầu tiên để trang chủ có câu “Thử ngay”.</p>
          ) : (
            <ul className="divide-y rounded-md border">
              {questions.map((q, index) => (
                <li key={q.id} className="flex items-center gap-3 p-3">
                  <div className="flex flex-col">
                    <Button size="icon" variant="ghost" className="h-6 w-6" aria-label="Lên" disabled={index === 0 || reorder.isPending}
                      onClick={() => { const o = moved(ids, index, -1); if (o) reorder.mutate(o) }}><ArrowUp className="h-3.5 w-3.5" /></Button>
                    <Button size="icon" variant="ghost" className="h-6 w-6" aria-label="Xuống" disabled={index === ids.length - 1 || reorder.isPending}
                      onClick={() => { const o = moved(ids, index, 1); if (o) reorder.mutate(o) }}><ArrowDown className="h-3.5 w-3.5" /></Button>
                  </div>
                  <Badge variant="outline">{q.topic}</Badge>
                  <p className="min-w-0 flex-1 truncate text-sm">{q.prompt}</p>
                  <span className="font-mono text-xs text-muted-foreground">Đáp án {q.answerKey}</span>
                  {!q.active && <Badge variant="secondary">Đang tắt</Badge>}
                  <Button size="icon" variant="ghost" aria-label="Sửa" onClick={() => { setEditing(q); setOpen(true) }}><Edit2 className="h-4 w-4" /></Button>
                  <Button size="icon" variant="ghost" className="text-destructive" aria-label="Xoá"
                    onClick={() => del.ask(q)}><Trash2 className="h-4 w-4" /></Button>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      {del.dialog({
        title: "Xoá câu đố này?",
        confirmLabel: "Xoá",
        onConfirm: (q) => remove.mutate(q.id),
      })}

      <QuizDialog open={open} onOpenChange={setOpen} quiz={editing} saving={save.isPending} onSave={(body) => save.mutate(body)} />
    </div>
  )
}
