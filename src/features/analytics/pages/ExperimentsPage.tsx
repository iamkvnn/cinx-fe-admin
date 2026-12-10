import * as React from "react"
import { BarChart3, Play, Plus, Square, Trash2 } from "lucide-react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { useConfirm } from "@/hooks/useConfirm"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { AnalyticsApi, eventLabel, type CreateExperiment, type Experiment, type ExperimentStatus } from "../api"
import { EventSelect } from "../components/EventSelect"

const STATUS: Record<ExperimentStatus, { label: string; variant: "secondary" | "default" | "outline" }> = {
  DRAFT: { label: "Nháp", variant: "outline" },
  RUNNING: { label: "Đang chạy", variant: "default" },
  STOPPED: { label: "Đã dừng", variant: "secondary" },
}

const when = (value: string | null) => (value ? new Date(value).toLocaleString("vi-VN") : "")

/** Experiments of the reporting service (P0-07): drafts, start, stop (the kill switch) and results per variant. */
export function ExperimentsPage() {
  const queryClient = useQueryClient()
  const [creating, setCreating] = React.useState(false)
  const confirm = useConfirm<{ experiment: Experiment; action: "start" | "stop" }>()
  const [results, setResults] = React.useState<Experiment | null>(null)
  const experiments = useQuery({ queryKey: ["experiments"], queryFn: AnalyticsApi.experiments })

  const change = useMutation({
    mutationFn: ({ experiment, action }: { experiment: Experiment; action: "start" | "stop" }) =>
      action === "start" ? AnalyticsApi.start(experiment.key) : AnalyticsApi.stop(experiment.key),
    onSuccess: (_, { action }) => {
      toast.success(action === "start" ? "Đã chạy thí nghiệm." : "Đã dừng thí nghiệm. Mọi người về nhóm control.")
      void queryClient.invalidateQueries({ queryKey: ["experiments"] })
      confirm.close()
    },
  })

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Thí nghiệm</h2>
          <p className="text-sm text-muted-foreground">
            Mỗi học viên vào một nhóm cố định. Chỉ người đã thực sự thấy tính năng mới được tính. Dừng thí nghiệm thì mọi người về nhóm control ngay.
          </p>
        </div>
        <Button onClick={() => setCreating(true)}><Plus className="mr-1.5 h-4 w-4" />Tạo thí nghiệm</Button>
      </div>

      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Khoá</TableHead>
              <TableHead>Trạng thái</TableHead>
              <TableHead>Nhóm</TableHead>
              <TableHead>Mục tiêu</TableHead>
              <TableHead>Bắt đầu</TableHead>
              <TableHead className="text-right">Hành động</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {experiments.isLoading ? (
              <TableRow><TableCell colSpan={6}><Skeleton className="h-8 w-full" /></TableCell></TableRow>
            ) : (experiments.data ?? []).length === 0 ? (
              <TableRow><TableCell colSpan={6} className="py-8 text-center text-muted-foreground">Chưa có thí nghiệm nào.</TableCell></TableRow>
            ) : (experiments.data ?? []).map((experiment) => (
              <TableRow key={experiment.key}>
                <TableCell>
                  <span className="block font-mono text-xs">{experiment.key}</span>
                  <span className="block max-w-[280px] truncate text-xs text-muted-foreground">{experiment.description}</span>
                </TableCell>
                <TableCell><Badge variant={STATUS[experiment.status].variant}>{STATUS[experiment.status].label}</Badge></TableCell>
                <TableCell className="text-xs">{experiment.variants.map((v) => `${v.key} ${v.weight}%`).join(" · ")}</TableCell>
                <TableCell className="text-xs">
                  {eventLabel(experiment.goalEvent)}
                  {Object.entries(experiment.goalFilter).map(([prop, value]) => <span key={prop} className="block font-mono text-muted-foreground">{prop} = {value}</span>)}
                  <span className="block text-muted-foreground">trong {experiment.goalWindowDays} ngày</span>
                </TableCell>
                <TableCell className="text-xs">{when(experiment.startedAt)}</TableCell>
                <TableCell className="space-x-1 text-right">
                  {experiment.status === "DRAFT" && (
                    <Button size="sm" variant="outline" onClick={() => confirm.ask({ experiment, action: "start" })}><Play className="mr-1 h-3.5 w-3.5" />Chạy</Button>
                  )}
                  {experiment.status === "RUNNING" && (
                    <Button size="sm" variant="outline" onClick={() => confirm.ask({ experiment, action: "stop" })}><Square className="mr-1 h-3.5 w-3.5" />Dừng</Button>
                  )}
                  {experiment.status !== "DRAFT" && (
                    <Button size="sm" variant="ghost" onClick={() => setResults(experiment)}><BarChart3 className="mr-1 h-3.5 w-3.5" />Kết quả</Button>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {creating && <CreateDialog onClose={() => setCreating(false)} />}
      {results && <ResultsDialog experiment={results} onClose={() => setResults(null)} />}

      {confirm.dialog({
        title: ({ action }) => (action === "start" ? "Chạy thí nghiệm?" : "Dừng thí nghiệm?"),
        description: ({ action }) => action === "start"
          ? "Học viên bắt đầu được chia nhóm. Từ lúc này không đổi được các nhóm và tỉ lệ nữa."
          : "Mọi học viên về nhóm control ngay. Thí nghiệm đã dừng không chạy lại được; kết quả vẫn giữ.",
        confirmLabel: ({ action }) => (action === "start" ? "Chạy" : "Dừng"),
        pending: change.isPending,
        stayOpen: true,
        onConfirm: (c) => change.mutate(c),
      })}
    </div>
  )
}

const EMPTY: CreateExperiment = {
  key: "",
  description: "",
  variants: [{ key: "control", weight: 50 }, { key: "", weight: 50 }],
  goalEvent: "",
  goalFilter: {},
  goalWindowDays: 7,
}

function CreateDialog({ onClose }: { onClose: () => void }) {
  const queryClient = useQueryClient()
  const catalog = useQuery({ queryKey: ["event-catalog"], queryFn: AnalyticsApi.catalog, staleTime: Infinity })
  const [form, setForm] = React.useState<CreateExperiment>(EMPTY)
  const [filterProp, setFilterProp] = React.useState("")
  const create = useMutation({
    mutationFn: AnalyticsApi.create,
    onSuccess: () => {
      toast.success("Đã tạo bản nháp. Bấm Chạy khi sẵn sàng.")
      void queryClient.invalidateQueries({ queryKey: ["experiments"] })
      onClose()
    },
  })

  const goal = catalog.data?.find((e) => e.name === form.goalEvent)
  const filterable = (goal?.props ?? []).filter((p) => p.type === "ENUM" || p.type === "ID" || p.type === "STRING" || p.type === "KEY")
  const total = form.variants.reduce((sum, v) => sum + (Number.isFinite(v.weight) ? v.weight : 0), 0)
  const ready = /^[a-z0-9_]{3,64}$/.test(form.key) && form.description.trim() !== "" && form.goalEvent !== ""
    && total === 100 && form.variants.some((v) => v.key === "control") && form.variants.every((v) => /^[a-z0-9_]{1,64}$/.test(v.key))

  const setVariant = (i: number, next: Partial<CreateExperiment["variants"][number]>) =>
    setForm((f) => ({ ...f, variants: f.variants.map((v, k) => (k === i ? { ...v, ...next } : v)) }))

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose() }}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Tạo thí nghiệm</DialogTitle>
          <DialogDescription>Tạo xong là bản nháp: chưa ai bị chia nhóm cho tới khi bấm Chạy.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-2">
          <Field label="Khoá" hint="a-z, 0-9 và _; web hỏi nhóm bằng khoá này (ví dụ week_review_card)">
            <Input value={form.key} onChange={(e) => setForm({ ...form, key: e.target.value.trim() })} className="font-mono" />
          </Field>
          <Field label="Mô tả">
            <Input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} maxLength={500} />
          </Field>
          <Field label="Nhóm và tỉ lệ (%)" hint={`Một nhóm tên control; tổng phải là 100 (hiện ${total}).`}>
            <div className="grid gap-2">
              {form.variants.map((variant, i) => (
                <div key={i} className="flex gap-2">
                  <Input value={variant.key} onChange={(e) => setVariant(i, { key: e.target.value.trim() })} placeholder="tên nhóm" className="font-mono" />
                  <Input type="number" min={1} max={99} value={variant.weight} onChange={(e) => setVariant(i, { weight: Number(e.target.value) })} className="w-24" />
                  <Button variant="ghost" size="icon" aria-label="Bỏ nhóm" disabled={form.variants.length <= 2}
                    onClick={() => setForm((f) => ({ ...f, variants: f.variants.filter((_, k) => k !== i) }))}><Trash2 className="h-4 w-4" /></Button>
                </div>
              ))}
              {form.variants.length < 5 && (
                <Button variant="outline" size="sm" className="justify-self-start"
                  onClick={() => setForm((f) => ({ ...f, variants: [...f.variants, { key: "", weight: 0 }] }))}><Plus className="mr-1 h-3.5 w-3.5" />Thêm nhóm</Button>
              )}
            </div>
          </Field>
          <Field label="Mục tiêu" hint="Học viên làm sự kiện này sau khi vào thí nghiệm thì được tính là đạt.">
            <EventSelect catalog={catalog.data} value={form.goalEvent}
              onChange={(goalEvent) => { setForm({ ...form, goalEvent, goalFilter: {} }); setFilterProp("") }} exclude="experiment_exposed" />
          </Field>
          {filterable.length > 0 && (
            <Field label="Điều kiện của mục tiêu (tuỳ chọn)">
              <div className="flex gap-2">
                <Select value={filterProp} onValueChange={(prop) => { setFilterProp(prop ?? ""); setForm((f) => ({ ...f, goalFilter: {} })) }}>
                  <SelectTrigger className="w-40"><SelectValue placeholder="thuộc tính" /></SelectTrigger>
                  <SelectContent>{filterable.map((p) => <SelectItem key={p.name} value={p.name}>{p.name}</SelectItem>)}</SelectContent>
                </Select>
                {filterProp && (() => {
                  const prop = filterable.find((p) => p.name === filterProp)
                  const set = (value: string) => setForm((f) => ({ ...f, goalFilter: value ? { [filterProp]: value } : {} }))
                  return prop?.values.length ? (
                    <Select value={form.goalFilter[filterProp] ?? ""} onValueChange={(value) => set(value ?? "")}>
                      <SelectTrigger className="flex-1"><SelectValue placeholder="giá trị" /></SelectTrigger>
                      <SelectContent>{prop.values.map((v) => <SelectItem key={v} value={v}>{v}</SelectItem>)}</SelectContent>
                    </Select>
                  ) : <Input value={form.goalFilter[filterProp] ?? ""} onChange={(e) => set(e.target.value.trim())} placeholder="giá trị" className="flex-1 font-mono" />
                })()}
              </div>
            </Field>
          )}
          <Field label="Trong bao nhiêu ngày sau khi vào thí nghiệm">
            <Input type="number" min={1} max={90} value={form.goalWindowDays} onChange={(e) => setForm({ ...form, goalWindowDays: Number(e.target.value) })} className="w-24" />
          </Field>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Huỷ</Button>
          <Button disabled={!ready || create.isPending} onClick={() => create.mutate(form)}>Tạo bản nháp</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function ResultsDialog({ experiment, onClose }: { experiment: Experiment; onClose: () => void }) {
  const results = useQuery({ queryKey: ["experiments", experiment.key, "results"], queryFn: () => AnalyticsApi.results(experiment.key) })
  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose() }}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Kết quả · <span className="font-mono">{experiment.key}</span></DialogTitle>
          <DialogDescription>
            Đạt = làm "{eventLabel(experiment.goalEvent)}" trong {experiment.goalWindowDays} ngày sau lần đầu thấy thí nghiệm.
            Chỉ là số đếm, chưa có kiểm định thống kê; sự kiện được ghi theo kiểu cố gắng hết sức nên có thể thiếu vài lượt.
          </DialogDescription>
        </DialogHeader>
        {results.isLoading ? <Skeleton className="h-24 w-full" /> : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nhóm</TableHead>
                <TableHead className="text-right">Đã thấy</TableHead>
                <TableHead className="text-right">Đạt mục tiêu</TableHead>
                <TableHead className="text-right">Tỉ lệ</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(results.data?.variants ?? []).map((v) => (
                <TableRow key={v.variant}>
                  <TableCell className="font-mono">{v.variant}</TableCell>
                  <TableCell className="text-right">{v.exposed.toLocaleString("vi-VN")}</TableCell>
                  <TableCell className="text-right">{v.converted.toLocaleString("vi-VN")}</TableCell>
                  <TableCell className="text-right">{v.exposed ? `${((v.converted / v.exposed) * 100).toFixed(1)}%` : "N/A"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </DialogContent>
    </Dialog>
  )
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1.5">
      <Label>{label}</Label>
      {children}
      {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
    </div>
  )
}
