import * as React from "react"
import { Edit2, Plus, Trash2 } from "lucide-react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { Badge } from "@/components/ui/badge"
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
import { AiModelsApi, aiModelsError, type Provider, type ProviderKind } from "../api/ai-models"
import { ErrorLine, LoadError } from "./shared"
import { KIND_LABELS, unpaged } from "./labels"

interface FormState {
  kind: ProviderKind
  label: string
  baseUrl: string
  apiKey: string
}

const EMPTY_FORM: FormState = { kind: "anthropic", label: "", baseUrl: "", apiKey: "" }

const BASE_COLUMNS: Column<Provider>[] = [
  { key: "label", title: "Tên", render: (p) => <span className="font-medium">{p.label}</span> },
  { key: "kind", title: "Loại", render: (p) => <Badge variant="outline">{KIND_LABELS[p.kind]}</Badge> },
  { key: "baseUrl", title: "Địa chỉ", hideable: true, render: (p) => <span className="font-mono text-xs">{p.baseUrl ?? ""}</span> },
  {
    key: "key", title: "API key",
    render: (p) => p.hasKey
      ? <span className="font-mono text-xs">····{p.keyLast4}</span>
      : <span className="text-muted-foreground">Chưa có key</span>,
  },
  { key: "enabled", title: "Đang bật", render: () => null },
  { key: "actions", title: "Hành động", className: "text-right", render: () => null },
]

interface Props {
  providers: Provider[]
  isLoading: boolean
  loadError: string | null
  onRetry: () => void
}

/** Providers of the assistant's models: label, kind, address, stored key (last four only) and the enable switch. */
export function ProvidersSection({ providers, isLoading, loadError, onRetry }: Props) {
  const queryClient = useQueryClient()
  const [dialog, setDialog] = React.useState<{ mode: "add" } | { mode: "edit"; provider: Provider } | null>(null)
  const [form, setForm] = React.useState<FormState>(EMPTY_FORM)
  const [formError, setFormError] = React.useState<string | null>(null)
  const del = useConfirm<Provider>()
  const [deleteError, setDeleteError] = React.useState<string | null>(null)
  const [rowError, setRowError] = React.useState<string | null>(null)
  const { page, pageSize, sortConfig, visibleColumns, handleSort, handleToggleColumn, handlePageChange, handlePageSizeChange } =
    useTableState(BASE_COLUMNS)

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["ai-models"] })
  const close = () => { setDialog(null); setFormError(null) }
  const compatible = form.kind === "openai_compatible"

  const saveMutation = useMutation({
    mutationFn: async (f: FormState) => {
      const apiKey = f.apiKey.trim()
      if (dialog?.mode === "edit") {
        return AiModelsApi.updateProvider(dialog.provider.id, {
          label: f.label.trim(),
          ...(dialog.provider.kind === "openai_compatible" ? { baseUrl: f.baseUrl.trim() } : {}),
          ...(apiKey ? { apiKey } : {}),
        })
      }
      return AiModelsApi.createProvider({
        kind: f.kind,
        label: f.label.trim(),
        ...(f.kind === "openai_compatible" ? { baseUrl: f.baseUrl.trim() } : {}),
        ...(apiKey ? { apiKey } : {}),
      })
    },
    onSuccess: () => { void invalidate(); close() },
    onError: (e) => setFormError(aiModelsError(e)),
  })

  const toggleMutation = useMutation({
    mutationFn: ({ id, enabled }: { id: string; enabled: boolean }) => AiModelsApi.updateProvider(id, { enabled }),
    onMutate: () => setRowError(null),
    onSuccess: () => void invalidate(),
    onError: (e) => setRowError(aiModelsError(e)),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => AiModelsApi.deleteProvider(id),
    onSuccess: () => { void invalidate(); del.close() },
    onError: (e) => setDeleteError(aiModelsError(e)),
  })

  const columns: Column<Provider>[] = [
    ...BASE_COLUMNS.slice(0, -2),
    {
      key: "enabled", title: "Đang bật",
      render: (p) => (
        <Switch checked={p.enabled} aria-label={`Bật nhà cung cấp ${p.label}`}
          disabled={toggleMutation.isPending && toggleMutation.variables?.id === p.id}
          onCheckedChange={(enabled: boolean) => toggleMutation.mutate({ id: p.id, enabled })} />
      ),
    },
    {
      key: "actions", title: "Hành động", className: "text-right",
      render: (p) => (
        <div className="flex justify-end gap-1">
          <Button variant="ghost" size="icon" aria-label={`Sửa ${p.label}`}
            onClick={() => { setForm({ kind: p.kind, label: p.label, baseUrl: p.baseUrl ?? "", apiKey: "" }); setFormError(null); setDialog({ mode: "edit", provider: p }) }}>
            <Edit2 className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="icon" aria-label={`Xoá ${p.label}`}
            onClick={() => { setDeleteError(null); del.ask(p) }}>
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      ),
    },
  ]

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.label.trim()) return setFormError("Nhập tên hiển thị.")
    if (dialog?.mode === "add" && compatible && !form.baseUrl.trim()) return setFormError("Máy chủ tương thích OpenAI cần địa chỉ.")
    if (dialog?.mode === "edit" && dialog.provider.kind === "openai_compatible" && !form.baseUrl.trim()) return setFormError("Máy chủ tương thích OpenAI cần địa chỉ.")
    setFormError(null)
    saveMutation.mutate(form)
  }

  const editing = dialog?.mode === "edit"
  const showAddress = compatible

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button onClick={() => { setForm(EMPTY_FORM); setFormError(null); setDialog({ mode: "add" }) }}>
          <Plus className="mr-2 h-4 w-4" /> Thêm nhà cung cấp
        </Button>
      </div>
      <ErrorLine message={rowError} />

      {loadError ? (
        <LoadError message={loadError} onRetry={onRetry} />
      ) : (
        <DataTableWrapper
          columns={columns}
          data={unpaged(providers)}
          isLoading={isLoading}
          currentPage={page}
          pageSize={pageSize}
          onPageChange={handlePageChange}
          onPageSizeChange={handlePageSizeChange}
          sortConfig={sortConfig}
          onSort={handleSort}
          visibleColumns={visibleColumns}
          onToggleColumn={handleToggleColumn}
          emptyMessage="Chưa có nhà cung cấp nào."
          showToolbar={false}
        />
      )}

      <Dialog open={dialog !== null} onOpenChange={(open) => { if (!open) close() }}>
        <DialogContent className="sm:max-w-[520px]">
          <form onSubmit={submit}>
            <DialogHeader>
              <DialogTitle>{editing ? "Sửa nhà cung cấp" : "Thêm nhà cung cấp"}</DialogTitle>
              <DialogDescription>
                {editing ? "Loại nhà cung cấp không đổi được." : "Key được lưu mã hoá và chỉ hiện 4 ký tự cuối."}
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="provider-kind">Loại</Label>
                {editing ? (
                  <Input id="provider-kind" value={KIND_LABELS[form.kind]} disabled readOnly />
                ) : (
                  <Select items={KIND_LABELS} value={form.kind} onValueChange={(v) => setForm((f) => ({ ...f, kind: (v as ProviderKind) || "anthropic" }))}>
                    <SelectTrigger id="provider-kind" className="w-full"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {Object.entries(KIND_LABELS).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
                    </SelectContent>
                  </Select>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="provider-label">Tên hiển thị</Label>
                <Input id="provider-label" value={form.label} onChange={(e) => setForm((f) => ({ ...f, label: e.target.value }))} required />
              </div>
              {showAddress && (
                <div className="space-y-2">
                  <Label htmlFor="provider-url">Địa chỉ máy chủ</Label>
                  <Input id="provider-url" type="url" placeholder="https://host/v1" value={form.baseUrl}
                    onChange={(e) => setForm((f) => ({ ...f, baseUrl: e.target.value }))} required />
                </div>
              )}
              <div className="space-y-2">
                <Label htmlFor="provider-key">API key</Label>
                <Input id="provider-key" type="password" autoComplete="new-password" value={form.apiKey}
                  placeholder={editing ? "Để trống để giữ key đang lưu" : undefined}
                  onChange={(e) => setForm((f) => ({ ...f, apiKey: e.target.value }))} />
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
        title: "Xoá nhà cung cấp?",
        description: (p) => `"${p.label}" và key đã lưu sẽ bị xoá hẳn.`,
        confirmLabel: "Xoá",
        pending: deleteMutation.isPending,
        stayOpen: true,
        error: <ErrorLine message={deleteError} />,
        onConfirm: (p) => deleteMutation.mutate(p.id),
      })}
    </div>
  )
}
