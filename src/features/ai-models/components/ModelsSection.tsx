import * as React from "react"
import { Edit2, Plus, Trash2, Zap } from "lucide-react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { DataTableWrapper } from "@/components/shared/data-table"
import type { Column } from "@/components/shared/data-table"
import { useConfirm } from "@/hooks/useConfirm"
import { useTableState } from "@/hooks/useTableState"
import { AiModelsApi, aiModelsError, type ModelEntry, type ModelUpdate, type Provider, type ProbeResult, type Thinking, type Tier } from "../api/ai-models"
import { ErrorLine, LoadError } from "./shared"
import { KIND_LABELS, unpaged } from "./labels"

const DEFAULT_THINKING = "default"
const THINKING: Record<string, string> = {
  [DEFAULT_THINKING]: "Mặc định của nhà cung cấp",
  off: "Tắt", on: "Bật", low: "Thấp", medium: "Vừa", high: "Cao",
}

const NO_TIER = "none"
const TIERS: Record<string, string> = { [NO_TIER]: "Không", default: "Tầng chính", fast: "Tầng nhanh" }

interface FormState {
  providerId: string
  modelName: string
  label: string
  thinking: string
  inputWeight: string
  outputWeight: string
  contextWindow: string
  maxOutputTokens: string
}

const EMPTY_FORM: FormState = {
  providerId: "", modelName: "", label: "", thinking: DEFAULT_THINKING,
  inputWeight: "1", outputWeight: "1", contextWindow: "", maxOutputTokens: "",
}

const toNumberOrNull = (v: string) => (v.trim() === "" ? null : Number(v))

const BASE_COLUMNS: Column<ModelEntry>[] = [
  { key: "label", title: "Tên", render: (m) => <span className="font-medium">{m.label}</span> },
  { key: "modelName", title: "Tên model", render: (m) => <span className="font-mono text-xs">{m.modelName}</span> },
  { key: "provider", title: "Nhà cung cấp", render: () => null },
  { key: "thinking", title: "Suy nghĩ", hideable: true, render: (m) => THINKING[m.thinking ?? DEFAULT_THINKING] },
  {
    key: "weights", title: "Hệ số credit",
    render: (m) => <span className="whitespace-nowrap tabular-nums">vào ×{m.inputWeight} · ra ×{m.outputWeight}</span>,
  },
  {
    key: "contextWindow", title: "Cửa sổ ngữ cảnh", hideable: true,
    render: (m) => <span className="tabular-nums">{m.contextWindow === null ? "—" : m.contextWindow.toLocaleString("vi-VN")}</span>,
  },
  { key: "platformEnabled", title: "Cho người dùng chọn", render: () => null },
  { key: "ownKeyEnabled", title: "Dùng với key riêng", render: () => null },
  { key: "servesTier", title: "Tự động", render: () => null },
  { key: "probe", title: "Thử kết nối", render: () => null },
  { key: "actions", title: "Hành động", className: "text-right", render: () => null },
]

interface Props {
  models: ModelEntry[]
  providers: Provider[]
  isLoading: boolean
  loadError: string | null
  onRetry: () => void
}

/** Models of the assistant: weights, who may pick them, the auto tier each serves, and a connection test per row. */
export function ModelsSection({ models, providers, isLoading, loadError, onRetry }: Props) {
  const queryClient = useQueryClient()
  const [dialog, setDialog] = React.useState<{ mode: "add" } | { mode: "edit"; model: ModelEntry } | null>(null)
  const [form, setForm] = React.useState<FormState>(EMPTY_FORM)
  const [formError, setFormError] = React.useState<string | null>(null)
  const del = useConfirm<ModelEntry>()
  const [deleteError, setDeleteError] = React.useState<string | null>(null)
  const [rowError, setRowError] = React.useState<string | null>(null)
  const [probes, setProbes] = React.useState<Record<string, { pending: boolean; text?: string; ok?: boolean }>>({})
  const { page, pageSize, sortConfig, visibleColumns, handleSort, handleToggleColumn, handlePageChange, handlePageSizeChange } =
    useTableState(BASE_COLUMNS)

  const providerById = React.useMemo(() => new Map(providers.map((p) => [p.id, p])), [providers])
  const providerItems = React.useMemo(
    () => Object.fromEntries(providers.map((p) => [p.id, `${p.label} (${KIND_LABELS[p.kind]})`])),
    [providers],
  )

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["ai-models"] })
  const close = () => { setDialog(null); setFormError(null) }

  const saveMutation = useMutation({
    mutationFn: async (f: FormState) => {
      const thinking = f.thinking === DEFAULT_THINKING ? null : (f.thinking as Thinking)
      const common = {
        label: f.label.trim(),
        thinking,
        inputWeight: Number(f.inputWeight),
        outputWeight: Number(f.outputWeight),
        contextWindow: toNumberOrNull(f.contextWindow),
        maxOutputTokens: toNumberOrNull(f.maxOutputTokens),
      }
      if (dialog?.mode === "edit") return AiModelsApi.updateModel(dialog.model.id, common)
      return AiModelsApi.createModel({ providerId: f.providerId, modelName: f.modelName.trim(), ...common })
    },
    onSuccess: () => { void invalidate(); close() },
    onError: (e) => setFormError(aiModelsError(e)),
  })

  const patchMutation = useMutation({
    mutationFn: ({ id, body }: { id: string; body: ModelUpdate }) => AiModelsApi.updateModel(id, body),
    onMutate: () => setRowError(null),
    onSuccess: () => void invalidate(),
    onError: (e) => setRowError(aiModelsError(e)),
  })
  const patching = (id: string) => patchMutation.isPending && patchMutation.variables?.id === id

  const deleteMutation = useMutation({
    mutationFn: (id: string) => AiModelsApi.deleteModel(id),
    onSuccess: () => { void invalidate(); del.close() },
    onError: (e) => setDeleteError(aiModelsError(e)),
  })

  const probe = async (id: string) => {
    setProbes((prev) => ({ ...prev, [id]: { pending: true } }))
    try {
      const r: ProbeResult = await AiModelsApi.probe(id)
      setProbes((prev) => ({
        ...prev,
        [id]: { pending: false, ok: r.ok, text: r.ok ? `Đạt (${r.seconds.toLocaleString("vi-VN", { maximumFractionDigits: 1 })} giây)` : r.reason },
      }))
    } catch (e) {
      setProbes((prev) => ({ ...prev, [id]: { pending: false, ok: false, text: aiModelsError(e) } }))
    }
  }

  const columns: Column<ModelEntry>[] = BASE_COLUMNS.map((col): Column<ModelEntry> => {
    switch (col.key) {
      case "provider":
        return { ...col, render: (m) => providerById.get(m.providerId)?.label ?? <span className="text-muted-foreground">Không rõ</span> }
      case "platformEnabled":
        return {
          ...col,
          render: (m) => (
            <Switch checked={m.platformEnabled} aria-label={`Cho người dùng chọn ${m.label}`} disabled={patching(m.id)}
              onCheckedChange={(v: boolean) => patchMutation.mutate({ id: m.id, body: { platformEnabled: v } })} />
          ),
        }
      case "ownKeyEnabled":
        return {
          ...col,
          render: (m) => {
            const compatible = providerById.get(m.providerId)?.kind === "openai_compatible"
            return (
              <Switch checked={m.ownKeyEnabled} aria-label={`Dùng ${m.label} với key riêng`}
                title={compatible ? "Máy chủ tương thích OpenAI chỉ do admin cấu hình, không dùng với key riêng" : undefined}
                disabled={compatible || patching(m.id)}
                onCheckedChange={(v: boolean) => patchMutation.mutate({ id: m.id, body: { ownKeyEnabled: v } })} />
            )
          },
        }
      case "servesTier":
        return {
          ...col,
          render: (m) => (
            <Select items={TIERS} value={m.servesTier ?? NO_TIER} disabled={patching(m.id)}
              onValueChange={(v) => patchMutation.mutate({ id: m.id, body: { servesTier: !v || v === NO_TIER ? null : (v as Tier) } })}>
              <SelectTrigger size="sm" className="w-32" aria-label={`Tầng Tự động của ${m.label}`}><SelectValue /></SelectTrigger>
              <SelectContent>
                {Object.entries(TIERS).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
              </SelectContent>
            </Select>
          ),
        }
      case "probe":
        return {
          ...col,
          render: (m) => {
            const state = probes[m.id]
            return (
              <div className="flex min-w-36 max-w-64 flex-col items-start gap-1">
                <Button variant="outline" size="sm" disabled={state?.pending} onClick={() => void probe(m.id)}>
                  <Zap className="mr-1.5 h-3.5 w-3.5" /> {state?.pending ? "Đang thử..." : "Thử kết nối"}
                </Button>
                {state?.text && (
                  <span className={`whitespace-normal text-xs ${state.ok ? "text-emerald-600" : "text-destructive"}`} role="status">{state.text}</span>
                )}
              </div>
            )
          },
        }
      case "actions":
        return {
          ...col,
          render: (m) => (
            <div className="flex justify-end gap-1">
              <Button variant="ghost" size="icon" aria-label={`Sửa ${m.label}`}
                onClick={() => {
                  setForm({
                    providerId: m.providerId, modelName: m.modelName, label: m.label, thinking: m.thinking ?? DEFAULT_THINKING,
                    inputWeight: String(m.inputWeight), outputWeight: String(m.outputWeight),
                    contextWindow: m.contextWindow === null ? "" : String(m.contextWindow),
                    maxOutputTokens: m.maxOutputTokens === null ? "" : String(m.maxOutputTokens),
                  })
                  setFormError(null)
                  setDialog({ mode: "edit", model: m })
                }}>
                <Edit2 className="h-4 w-4" />
              </Button>
              <Button variant="ghost" size="icon" aria-label={`Xoá ${m.label}`} onClick={() => { setDeleteError(null); del.ask(m) }}>
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          ),
        }
      default:
        return col
    }
  })

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (dialog?.mode === "add" && !form.providerId) return setFormError("Chọn nhà cung cấp.")
    if (!form.label.trim()) return setFormError("Nhập tên hiển thị.")
    if (dialog?.mode === "add" && !form.modelName.trim()) return setFormError("Nhập tên model của nhà cung cấp.")
    if (!(Number(form.inputWeight) >= 0) || !(Number(form.outputWeight) >= 0)) return setFormError("Hệ số credit không được âm.")
    setFormError(null)
    saveMutation.mutate(form)
  }

  const editing = dialog?.mode === "edit"
  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm((prev) => ({ ...prev, [key]: value }))

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button disabled={providers.length === 0}
          title={providers.length === 0 ? "Thêm nhà cung cấp trước" : undefined}
          onClick={() => { setForm({ ...EMPTY_FORM, providerId: providers[0]?.id ?? "" }); setFormError(null); setDialog({ mode: "add" }) }}>
          <Plus className="mr-2 h-4 w-4" /> Thêm model
        </Button>
      </div>
      <ErrorLine message={rowError} />

      {loadError ? (
        <LoadError message={loadError} onRetry={onRetry} />
      ) : (
        <DataTableWrapper
          columns={columns}
          data={unpaged(models)}
          isLoading={isLoading}
          currentPage={page}
          pageSize={pageSize}
          onPageChange={handlePageChange}
          onPageSizeChange={handlePageSizeChange}
          sortConfig={sortConfig}
          onSort={handleSort}
          visibleColumns={visibleColumns}
          onToggleColumn={handleToggleColumn}
          emptyMessage="Chưa có model nào. Danh mục trống thì CozX chạy trên model trong cấu hình máy chủ."
          showToolbar={false}
        />
      )}

      <Dialog open={dialog !== null} onOpenChange={(open) => { if (!open) close() }}>
        <DialogContent className="sm:max-w-[560px]">
          <form onSubmit={submit}>
            <DialogHeader>
              <DialogTitle>{editing ? "Sửa model" : "Thêm model"}</DialogTitle>
              <DialogDescription>
                {editing ? "Nhà cung cấp và tên model không đổi được." : "Model mới chưa bật cho người dùng; bật sau khi thử kết nối."}
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="model-provider">Nhà cung cấp</Label>
                {editing ? (
                  <Input id="model-provider" value={providerById.get(form.providerId)?.label ?? ""} disabled readOnly />
                ) : (
                  <Select items={providerItems} value={form.providerId} onValueChange={(v) => set("providerId", v ?? "")}>
                    <SelectTrigger id="model-provider" className="w-full"><SelectValue placeholder="Chọn nhà cung cấp" /></SelectTrigger>
                    <SelectContent>
                      {providers.map((p) => <SelectItem key={p.id} value={p.id}>{providerItems[p.id]}</SelectItem>)}
                    </SelectContent>
                  </Select>
                )}
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="model-name">Tên model</Label>
                  <Input id="model-name" className="font-mono" value={form.modelName} disabled={editing} readOnly={editing}
                    onChange={(e) => set("modelName", e.target.value)} required />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="model-label">Tên hiển thị</Label>
                  <Input id="model-label" value={form.label} onChange={(e) => set("label", e.target.value)} required />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="model-thinking">Chế độ suy nghĩ</Label>
                <Select items={THINKING} value={form.thinking} onValueChange={(v) => set("thinking", v ?? DEFAULT_THINKING)}>
                  <SelectTrigger id="model-thinking" className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {Object.entries(THINKING).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="model-in">Hệ số credit vào (×)</Label>
                  <Input id="model-in" type="number" min={0} step="any" value={form.inputWeight} onChange={(e) => set("inputWeight", e.target.value)} required />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="model-out">Hệ số credit ra (×)</Label>
                  <Input id="model-out" type="number" min={0} step="any" value={form.outputWeight} onChange={(e) => set("outputWeight", e.target.value)} required />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="model-window">Cửa sổ ngữ cảnh (token)</Label>
                  <Input id="model-window" type="number" min={1} step={1} value={form.contextWindow} onChange={(e) => set("contextWindow", e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="model-max">Token trả lời tối đa</Label>
                  <Input id="model-max" type="number" min={1} step={1} value={form.maxOutputTokens} onChange={(e) => set("maxOutputTokens", e.target.value)} />
                </div>
              </div>
            </div>
            <ErrorLine message={formError} />
            <DialogFooter className="pt-3">
              <Button type="submit" disabled={saveMutation.isPending}>
                {saveMutation.isPending ? "Đang lưu..." : editing ? "Cập nhật" : "Lưu lại"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {del.dialog({
        title: "Xoá model?",
        description: (m) => `"${m.label}" sẽ bị xoá. Cuộc trò chuyện đang dùng nó chuyển về "Tự động" ở lượt kế tiếp.`,
        confirmLabel: "Xoá",
        pending: deleteMutation.isPending,
        stayOpen: true,
        error: <ErrorLine message={deleteError} />,
        onConfirm: (m) => deleteMutation.mutate(m.id),
      })}
    </div>
  )
}
