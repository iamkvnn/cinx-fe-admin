import * as React from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import type { PolicyForm } from "../hooks/usePolicyForm"
import { POLICY_TYPE_LABELS } from "../labels"
import { PolicySectionsEditor } from "./PolicySectionsEditor"

interface Props {
  mode: "create" | "edit"
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Edit only: the draft is still being fetched. */
  loading?: boolean
  form: PolicyForm
  pending: boolean
  onSubmit: (e: React.FormEvent) => void
}

/** The create and edit dialog of a policy draft; the slug can be set only on create. */
export function PolicyFormDialog({ mode, open, onOpenChange, loading, form, pending, onSubmit }: Props) {
  const { fields, setField } = form
  const create = mode === "create"
  const suffix = (code: string) => (create ? "" : ` (${code})`)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[85vh] overflow-y-auto rounded-2xl">
        {loading ? (
          <div className="p-8 text-center text-muted-foreground text-sm">Đang tải thông tin chỉnh sửa...</div>
        ) : (
          <form onSubmit={onSubmit} className="space-y-6">
            <DialogHeader>
              <DialogTitle>{create ? "Tạo chính sách mới (Bản nháp)" : "Chỉnh sửa chính sách (Bản nháp)"}</DialogTitle>
              <DialogDescription>
                {create
                  ? "Nhập thông tin cơ bản và tạo nội dung bản nháp chính sách pháp lý."
                  : "Chỉnh sửa các thuộc tính và mục nội dung cho bản nháp chính sách này."}
              </DialogDescription>
            </DialogHeader>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label htmlFor="policy-type" className="text-xs font-semibold">Loại chính sách</label>
                <Select items={POLICY_TYPE_LABELS} value={fields.policyType} onValueChange={(val) => setField("policyType", val as typeof fields.policyType)}>
                  <SelectTrigger id="policy-type" className="bg-card w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="PRIVACY">Quyền riêng tư{suffix("PRIVACY")}</SelectItem>
                    <SelectItem value="TERMS">Điều khoản dịch vụ{suffix("TERMS")}</SelectItem>
                    <SelectItem value="COOKIE">Chính sách Cookie{suffix("COOKIE")}</SelectItem>
                    <SelectItem value="GENERAL">Chính sách chung{suffix("GENERAL")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                {create ? (
                  <>
                    <label htmlFor="policy-slug" className="text-xs font-semibold">Đường dẫn tĩnh (Slug)</label>
                    <Input
                      id="policy-slug"
                      placeholder="vi-du: dieu-khoan-su-dung"
                      value={fields.slug}
                      onChange={(e) => setField("slug", e.target.value)}
                      required
                    />
                  </>
                ) : (
                  <>
                    <label htmlFor="policy-slug" className="text-xs font-semibold">Đường dẫn tĩnh (Slug) - Không thể đổi</label>
                    <Input id="policy-slug" value={fields.slug} disabled className="opacity-70 cursor-not-allowed bg-muted" />
                  </>
                )}
              </div>

              <div className="space-y-2 md:col-span-2">
                <label htmlFor="policy-title" className="text-xs font-semibold">Tiêu đề</label>
                <Input
                  id="policy-title"
                  placeholder="Tiêu đề chính sách..."
                  value={fields.title}
                  onChange={(e) => setField("title", e.target.value)}
                  required
                />
              </div>

              <div className="space-y-2 md:col-span-2">
                <label htmlFor="policy-summary" className="text-xs font-semibold">Tóm tắt nội dung</label>
                <textarea
                  id="policy-summary"
                  className="flex min-h-[60px] w-full rounded-md border border-input bg-card px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  placeholder="Mô tả tóm tắt ngắn gọn về chính sách này..."
                  value={fields.summary}
                  onChange={(e) => setField("summary", e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <label htmlFor="policy-effective" className="text-xs font-semibold">Hiệu lực từ</label>
                <input
                  id="policy-effective"
                  type="datetime-local"
                  className="flex h-9 w-full rounded-md border border-input bg-card px-3 py-1 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  value={fields.effectiveAt}
                  onChange={(e) => setField("effectiveAt", e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <label htmlFor="policy-order" className="text-xs font-semibold">Thứ tự hiển thị</label>
                <Input
                  id="policy-order"
                  type="number"
                  value={fields.displayOrder}
                  onChange={(e) => setField("displayOrder", Number.parseInt(e.target.value) || 0)}
                />
              </div>
            </div>

            <PolicySectionsEditor form={form} />

            <DialogFooter>
              <Button type="submit" disabled={pending}>
                {create ? (pending ? "Đang tạo nháp..." : "Tạo bản nháp") : (pending ? "Đang cập nhật..." : "Cập nhật bản nháp")}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}
