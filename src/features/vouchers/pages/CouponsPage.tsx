import * as React from "react"
import { Plus, Edit2 } from "lucide-react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { DataTableWrapper } from "@/components/shared/data-table"
import type { Column } from "@/components/shared/data-table"
import { useTableState } from "@/hooks/useTableState"
import type { PaginatedApiResponse } from "@/types"
import { DateTimePicker } from "@/components/ui/date-time-picker"
import { VoucherApi, type DiscountType, type Voucher, type VoucherInput } from "../api/vouchers"

const formatPrice = (price: number | null | undefined) =>
  price === null || price === undefined ? "—" : new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(price)

/** Commerce keeps voucher times as UTC wall times without an offset. */
const fromUtc = (d: string) => new Date(/(Z|[+-]\d\d:\d\d)$/.test(d) ? d : `${d}Z`)

const formatDate = (d: string | undefined) =>
  d ? fromUtc(d).toLocaleDateString("vi-VN") : ""

/** The picker's local "YYYY-MM-DDTHH:mm" for a stored UTC time. */
function toPickerValue(d: string) {
  const t = fromUtc(d)
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())}T${pad(t.getHours())}:${pad(t.getMinutes())}`
}

const DISCOUNT_TYPES: Record<DiscountType, string> = { PERCENT: "Theo phần trăm", FIXED: "Số tiền cố định" }

const formatDiscount = (v: Voucher) => v.discountType === "PERCENT" ? `${v.discountValue}%` : formatPrice(v.discountValue)

interface FormState {
  code: string
  discountType: DiscountType
  discountValue: string
  maxDiscountAmount: string
  minimumEligibleAmount: string
  minimumEligibleItems: string
  totalUsageLimit: string
  perUserLimit: string
  firstPurchaseOnly: boolean
  validFrom: string
  validTo: string
}

const EMPTY_FORM: FormState = {
  code: "", discountType: "PERCENT", discountValue: "", maxDiscountAmount: "", minimumEligibleAmount: "0",
  minimumEligibleItems: "0", totalUsageLimit: "100", perUserLimit: "1", firstPurchaseOnly: false, validFrom: "", validTo: "",
}

function toForm(v: Voucher): FormState {
  return {
    code: v.code, discountType: v.discountType, discountValue: String(v.discountValue),
    maxDiscountAmount: v.maxDiscountAmount === null ? "" : String(v.maxDiscountAmount),
    minimumEligibleAmount: String(v.minimumEligibleAmount), minimumEligibleItems: String(v.minimumEligibleItems),
    totalUsageLimit: String(v.totalUsageLimit), perUserLimit: String(v.perUserLimit), firstPurchaseOnly: v.firstPurchaseOnly,
    validFrom: toPickerValue(v.validFrom), validTo: toPickerValue(v.validTo),
  }
}

/** The picker gives a local "YYYY-MM-DDTHH:mm"; commerce compares voucher times in UTC, so send the UTC wall time. */
const toUtcDateTime = (value: string) => new Date(value).toISOString().slice(0, 19)

function toInput(f: FormState, targetRules: Voucher["targetRules"]): VoucherInput {
  return {
    discountType: f.discountType,
    discountValue: Number(f.discountValue),
    maxDiscountAmount: f.discountType === "PERCENT" ? Number(f.maxDiscountAmount) : null,
    minimumEligibleAmount: Number(f.minimumEligibleAmount) || 0,
    minimumEligibleItems: Number(f.minimumEligibleItems) || 0,
    totalUsageLimit: Number(f.totalUsageLimit),
    perUserLimit: Number(f.perUserLimit),
    firstPurchaseOnly: f.firstPurchaseOnly,
    validFrom: toUtcDateTime(f.validFrom),
    validTo: toUtcDateTime(f.validTo),
    targetRules,
  }
}

const BASE_COLUMNS: Column<Voucher>[] = [
  { key: "code", title: "Mã Code", render: (v) => <span className="font-mono font-medium">{v.code}</span> },
  {
    key: "discountValue", title: "Mức giảm",
    render: (v) => <span className="flex items-center gap-1.5">{formatDiscount(v)}{v.firstPurchaseOnly && <Badge variant="secondary">Lần mua đầu</Badge>}</span>,
  },
  { key: "minimumEligibleAmount", title: "Đơn tối thiểu", render: (v) => formatPrice(v.minimumEligibleAmount) },
  { key: "maxDiscountAmount", title: "Giảm tối đa", hideable: true, render: (v) => formatPrice(v.maxDiscountAmount) },
  { key: "usedCount", title: "Đã dùng", render: (v) => <span className="tabular-nums">{v.usedCount}/{v.totalUsageLimit}</span> },
  { key: "perUserLimit", title: "Mỗi người", hideable: true, render: (v) => <span className="tabular-nums">{v.perUserLimit}</span> },
  { key: "validFrom", title: "Hiệu lực", render: (v) => <span className="whitespace-nowrap">{formatDate(v.validFrom)} – {formatDate(v.validTo)}</span> },
  { key: "active", title: "Đang bật", render: () => null },
  { key: "actions", title: "Hành động", className: "text-right", render: () => null },
]

function VoucherForm({ form, setForm, isEdit }: { form: FormState; setForm: React.Dispatch<React.SetStateAction<FormState>>; isEdit: boolean }) {
  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm((prev) => ({ ...prev, [key]: value }))
  const percent = form.discountType === "PERCENT"
  return (
    <div className="grid gap-4 py-4">
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <label htmlFor="voucher-code" className="text-sm font-medium">Mã code</label>
          <Input id="voucher-code" placeholder="VD: SUMMER20" value={form.code} onChange={(e) => set("code", e.target.value.toUpperCase())} disabled={isEdit} required />
        </div>
        <div className="space-y-2">
          <label htmlFor="voucher-discount-type" className="text-sm font-medium">Loại giảm</label>
          {/* items lets the trigger show the label instead of the raw value */}
          <Select items={DISCOUNT_TYPES} value={form.discountType} onValueChange={(val) => set("discountType", (val as DiscountType) || "PERCENT")}>
            <SelectTrigger id="voucher-discount-type" className="w-full"><SelectValue /></SelectTrigger>
            <SelectContent>
              {Object.entries(DISCOUNT_TYPES).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-4">
        <div className="space-y-2">
          <label htmlFor="voucher-discount-value" className="text-sm font-medium">{percent ? "Mức giảm (%)" : "Số tiền giảm (VND)"}</label>
          <Input id="voucher-discount-value" type="number" min={1} max={percent ? 100 : undefined} value={form.discountValue} onChange={(e) => set("discountValue", e.target.value)} required />
        </div>
        <div className="space-y-2">
          <label htmlFor="voucher-max-discount" className="text-sm font-medium">Giảm tối đa (VND)</label>
          <Input id="voucher-max-discount" type="number" min={1} value={percent ? form.maxDiscountAmount : ""} disabled={!percent} placeholder={percent ? "VD: 200000" : "Không áp dụng"}
            onChange={(e) => set("maxDiscountAmount", e.target.value)} required={percent} />
        </div>
        <div className="space-y-2">
          <label htmlFor="voucher-min-amount" className="text-sm font-medium">Đơn tối thiểu (VND)</label>
          <Input id="voucher-min-amount" type="number" min={0} value={form.minimumEligibleAmount} onChange={(e) => set("minimumEligibleAmount", e.target.value)} required />
        </div>
      </div>

      <div className="grid grid-cols-3 gap-4">
        <div className="space-y-2">
          <label htmlFor="voucher-total-limit" className="text-sm font-medium">Tổng lượt dùng</label>
          <Input id="voucher-total-limit" type="number" min={1} value={form.totalUsageLimit} onChange={(e) => set("totalUsageLimit", e.target.value)} required />
        </div>
        <div className="space-y-2">
          <label htmlFor="voucher-per-user" className="text-sm font-medium">Lượt mỗi người</label>
          <Input id="voucher-per-user" type="number" min={1} value={form.perUserLimit} onChange={(e) => set("perUserLimit", e.target.value)} required />
        </div>
        <div className="space-y-2">
          <label htmlFor="voucher-min-items" className="text-sm font-medium">Số khoá tối thiểu</label>
          <Input id="voucher-min-items" type="number" min={0} value={form.minimumEligibleItems} onChange={(e) => set("minimumEligibleItems", e.target.value)} />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <span className="text-sm font-medium">Hiệu lực từ</span>
          <DateTimePicker value={form.validFrom} onChange={(val) => set("validFrom", val)} />
        </div>
        <div className="space-y-2">
          <span className="text-sm font-medium">Hết hạn</span>
          <DateTimePicker value={form.validTo} onChange={(val) => set("validTo", val)} />
        </div>
      </div>

      <label className="flex items-center gap-2 text-sm font-medium">
        <input type="checkbox" className="size-4 accent-primary" checked={form.firstPurchaseOnly} onChange={(e) => set("firstPurchaseOnly", e.target.checked)} />
        <span>Chỉ áp dụng cho lần mua đầu tiên</span>
      </label>
    </div>
  )
}

export function CouponsPage() {
  const queryClient = useQueryClient()
  const [searchTerm, setSearchTerm] = React.useState("")
  const [dialog, setDialog] = React.useState<{ mode: "add" } | { mode: "edit"; voucher: Voucher } | null>(null)
  const [form, setForm] = React.useState<FormState>(EMPTY_FORM)
  const [formError, setFormError] = React.useState<string | null>(null)

  const {
    page, pageSize, sortConfig, visibleColumns,
    handleSort, handleToggleColumn, handlePageChange, handlePageSizeChange
  } = useTableState(BASE_COLUMNS)

  const { data, isLoading } = useQuery({
    queryKey: ["vouchers", page, pageSize],
    queryFn: () => VoucherApi.list({ page, limit: pageSize }),
  })

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["vouchers"] })
  const close = () => { setDialog(null); setFormError(null) }

  const saveMutation = useMutation({
    mutationFn: async (f: FormState) => {
      if (dialog?.mode === "edit") return VoucherApi.update(dialog.voucher.code, toInput(f, dialog.voucher.targetRules ?? []))
      return VoucherApi.create({ code: f.code.trim(), ...toInput(f, []) })
    },
    onSuccess: () => { void invalidate(); close() },
  })

  const toggleMutation = useMutation({
    mutationFn: ({ code, active }: { code: string; active: boolean }) => VoucherApi.setActive(code, active),
    onSuccess: invalidate,
  })

  // the backend has no search, so the box filters the page on screen
  const query = searchTerm.trim().toUpperCase()
  const rows = (data?.data ?? []).filter((v) => !query || v.code.includes(query))
  const paginatedData: PaginatedApiResponse<Voucher> = {
    success: true,
    message: "",
    data: rows,
    meta: data?.meta ?? { page: 1, limit: pageSize, totalElements: 0, totalPages: 0 },
  }

  const columns: Column<Voucher>[] = [
    ...BASE_COLUMNS.slice(0, -2),
    {
      key: "active", title: "Đang bật",
      render: (v) => (
        <Switch checked={v.active} aria-label={`Bật mã ${v.code}`}
          disabled={toggleMutation.isPending && toggleMutation.variables?.code === v.code}
          onCheckedChange={(active: boolean) => toggleMutation.mutate({ code: v.code, active })} />
      ),
    },
    {
      key: "actions", title: "Hành động", className: "text-right",
      render: (v) => (
        <div className="flex justify-end gap-1">
          {/* commerce refuses to edit a voucher once it has been redeemed; it can only be switched off */}
          <Button variant="ghost" size="icon" aria-label={`Sửa ${v.code}`} disabled={v.usedCount > 0}
            title={v.usedCount > 0 ? "Mã đã được dùng nên chỉ có thể tắt, không sửa được" : undefined}
            onClick={() => { setForm(toForm(v)); setDialog({ mode: "edit", voucher: v }) }}>
            <Edit2 className="h-4 w-4" />
          </Button>
        </div>
      ),
    },
  ]

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.validFrom || !form.validTo) return setFormError("Chọn thời gian hiệu lực và hết hạn.")
    if (form.validTo <= form.validFrom) return setFormError("Ngày hết hạn phải sau ngày bắt đầu.")
    if (Number(form.perUserLimit) > Number(form.totalUsageLimit)) return setFormError("Lượt mỗi người không được vượt tổng lượt dùng.")
    setFormError(null)
    saveMutation.mutate(form)
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold tracking-tight">Quản lý Mã giảm giá</h2>
        <Button onClick={() => { setForm(EMPTY_FORM); setDialog({ mode: "add" }) }}><Plus className="mr-2 h-4 w-4" /> Thêm mã mới</Button>
      </div>

      <DataTableWrapper
        columns={columns}
        data={paginatedData}
        isLoading={isLoading}
        currentPage={page}
        pageSize={pageSize}
        onPageChange={handlePageChange}
        onPageSizeChange={handlePageSizeChange}
        sortConfig={sortConfig}
        onSort={handleSort}
        visibleColumns={visibleColumns}
        onToggleColumn={handleToggleColumn}
        emptyMessage="Không có mã giảm giá nào."
        toolbarContent={
          <Input type="search" placeholder="Lọc theo mã trên trang này..." className="max-w-sm" value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)} />
        }
      />

      <Dialog open={dialog !== null} onOpenChange={(open) => { if (!open) close() }}>
        <DialogContent className="sm:max-w-[640px]">
          <form onSubmit={submit}>
            <DialogHeader>
              <DialogTitle>{dialog?.mode === "edit" ? "Sửa mã giảm giá" : "Thêm mã giảm giá"}</DialogTitle>
              <DialogDescription>
                {dialog?.mode === "edit" ? "Mã code không đổi được. Tắt mã để ngừng áp dụng thay vì xoá." : "Tạo mã giảm giá mới cho hệ thống."}
              </DialogDescription>
            </DialogHeader>
            <VoucherForm form={form} setForm={setForm} isEdit={dialog?.mode === "edit"} />
            {formError && <p className="pb-3 text-sm text-destructive">{formError}</p>}
            <DialogFooter>
              <Button type="submit" disabled={saveMutation.isPending}>
                {saveMutation.isPending ? "Đang lưu..." : dialog?.mode === "edit" ? "Cập nhật" : "Lưu lại"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
