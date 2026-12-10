import { serverMessage } from "@/utils/errorHandler"
import * as React from "react"
import { Plus, Edit2, Archive, Check, Eye } from "lucide-react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { DataTableWrapper } from "@/components/shared/data-table"
import type { Column } from "@/components/shared/data-table"
import { useTableState } from "@/hooks/useTableState"
import { PolicyService } from "@/services"
import type { PolicySummaryResponse, CreatePolicyRequest, UpdatePolicyRequest } from "@/types"
import { toast } from "sonner"
import { useDebouncedValue } from "@/hooks/useDebouncedValue"
import { sortParam } from "@/lib/sort"
import { PolicyStatusBadge, PolicyTypeBadge } from "../components/PolicyBadges"
import { PolicyFormDialog } from "../components/PolicyFormDialog"
import { PolicyViewDialog } from "../components/PolicyViewDialog"
import { usePolicyForm } from "../hooks/usePolicyForm"
import { STATUS_FILTER_LABELS, TYPE_FILTER_LABELS } from "../labels"

const COLUMNS: Column<PolicySummaryResponse>[] = [
  { key: "policyType", title: "Loại chính sách", sortable: true },
  { key: "title", title: "Tiêu đề", sortable: true },
  { key: "slug", title: "Slug / Đường dẫn" },
  { key: "status", title: "Trạng thái", sortable: true },
  { key: "versionNumber", title: "Phiên bản", sortable: true },
  { key: "effectiveAt", title: "Hiệu lực từ", sortable: true },
  { key: "displayOrder", title: "Thứ tự hiển thị", sortable: true },
  { key: "actions", title: "Hành động", className: "text-right" },
]

export function PoliciesPage() {
  const queryClient = useQueryClient()
  const [searchTerm, setSearchTerm] = React.useState("")
  const debouncedSearch = useDebouncedValue(searchTerm)
  const [filterType, setFilterType] = React.useState<string>("ALL")
  const [filterStatus, setFilterStatus] = React.useState<string>("ALL")

  // Modal control states
  const [isAddOpen, setIsAddOpen] = React.useState(false)
  const [isEditOpen, setIsEditOpen] = React.useState(false)
  const [isViewOpen, setIsViewOpen] = React.useState(false)

  const [editingPolicyId, setEditingPolicyId] = React.useState<string | null>(null)
  const [viewingPolicyId, setViewingPolicyId] = React.useState<string | null>(null)

  const form = usePolicyForm()
  const { sections, load, reset } = form
  const { title, slug, policyType, summary, effectiveAt, displayOrder } = form.fields

  const {
    page, pageSize, sortConfig, visibleColumns,
    handleSort, handleToggleColumn, handlePageChange, handlePageSizeChange
  } = useTableState(COLUMNS)

  // Query: Get policy versions
  const { data, isLoading } = useQuery({
    queryKey: ["policy-versions", page, pageSize, filterType, filterStatus, debouncedSearch, sortConfig],
    queryFn: () => PolicyService.getPolicyVersions({
      page,
      size: pageSize,
      policyType: filterType === "ALL" ? undefined : filterType,
      status: filterStatus === "ALL" ? undefined : filterStatus,
      query: debouncedSearch.trim() || undefined,
      sort: sortParam(sortConfig),
    }),
  })

  // Query: Get single policy detail (for edit or view)
  const { data: policyDetail, isLoading: isLoadingDetail } = useQuery({
    queryKey: ["policy-detail", editingPolicyId || viewingPolicyId],
    queryFn: () => PolicyService.getPolicyDetail({ id: (editingPolicyId || viewingPolicyId)! }),
    enabled: !!(editingPolicyId || viewingPolicyId),
  })

  // Initialize form when detail changes
  React.useEffect(() => {
    if (editingPolicyId && policyDetail?.data) load(policyDetail.data)
  }, [policyDetail, editingPolicyId, load])

  // Reset form states
  const resetForm = () => {
    reset()
    setEditingPolicyId(null)
    setViewingPolicyId(null)
  }

  // Mutation: Create
  const createMutation = useMutation({
    mutationFn: (body: CreatePolicyRequest) => PolicyService.createPolicyDraft({ body }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["policy-versions"] })
      toast.success("Tạo bản nháp chính sách thành công")
      setIsAddOpen(false)
      resetForm()
    },
    onError: (err: unknown) => {
      toast.error(serverMessage(err) || "Lỗi tạo chính sách nháp")
    }
  })

  // Mutation: Update
  const updateMutation = useMutation({
    mutationFn: ({ id, body }: { id: string; body: UpdatePolicyRequest }) => PolicyService.updatePolicyDraft({ id, body }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["policy-versions"] })
      toast.success("Cập nhật bản nháp thành công")
      setIsEditOpen(false)
      resetForm()
    },
    onError: (err: unknown) => {
      toast.error(serverMessage(err) || "Lỗi cập nhật bản nháp")
    }
  })

  // Mutation: Publish
  const publishMutation = useMutation({
    mutationFn: (id: string) => PolicyService.publishPolicy({ id }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["policy-versions"] })
      toast.success("Đăng tải chính sách thành công")
    },
    onError: (err: unknown) => {
      toast.error(serverMessage(err) || "Lỗi đăng tải chính sách")
    }
  })

  // Mutation: Archive
  const archiveMutation = useMutation({
    mutationFn: (id: string) => PolicyService.archivePolicy({ id }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["policy-versions"] })
      toast.success("Lưu trữ chính sách thành công")
    },
    onError: (err: unknown) => {
      toast.error(serverMessage(err) || "Lỗi lưu trữ chính sách")
    }
  })

  // Submit create form
  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!title || !slug) return
    const body: CreatePolicyRequest = {
      policyType,
      slug,
      title,
      summary: summary || undefined,
      effectiveAt: effectiveAt ? new Date(effectiveAt).toISOString() : undefined,
      displayOrder,
      sections
    }
    createMutation.mutate(body)
  }

  // Submit edit form
  const handleEditSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingPolicyId || !title) return
    const body: UpdatePolicyRequest = {
      policyType,
      title,
      summary: summary || undefined,
      effectiveAt: effectiveAt ? new Date(effectiveAt).toISOString() : undefined,
      displayOrder,
      sections
    }
    updateMutation.mutate({ id: editingPolicyId, body })
  }

  // Table Columns config
  const columns: Column<PolicySummaryResponse>[] = [
    {
      key: "policyType",
      title: "Loại chính sách",
      render: (p) => <PolicyTypeBadge type={p.policyType} />,
    },
    {
      key: "title",
      title: "Tiêu đề",
      render: (p) => <span className="font-semibold text-foreground">{p.title}</span>,
    },
    {
      key: "slug",
      title: "Slug / Đường dẫn",
      render: (p) => <code className="text-xs bg-muted px-1.5 py-0.5 rounded">{p.slug}</code>,
    },
    {
      key: "status",
      title: "Trạng thái",
      render: (p) => <PolicyStatusBadge status={p.status} />,
    },
    {
      key: "versionNumber",
      title: "Phiên bản",
      render: (p) => <span className="font-medium font-mono text-xs">v{p.versionNumber}</span>,
    },
    {
      key: "effectiveAt",
      title: "Hiệu lực từ",
      render: (p) => p.effectiveAt ? new Date(p.effectiveAt).toLocaleDateString("vi-VN", { hour: "2-digit", minute: "2-digit" }) : "N/A",
    },
    {
      key: "displayOrder",
      title: "Thứ tự",
      render: (p) => <span className="font-mono text-xs">{p.displayOrder ?? 0}</span>,
    },
    {
      key: "actions",
      title: "Hành động",
      className: "text-right",
      render: (p) => (
        <div className="flex justify-end gap-1.5">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => { setViewingPolicyId(p.id || null); setIsViewOpen(true) }}
            title="Xem chi tiết"
          >
            <Eye className="h-4 w-4" />
          </Button>

          {p.status === "DRAFT" && (
            <>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => { setEditingPolicyId(p.id || null); setIsEditOpen(true) }}
                title="Sửa bản nháp"
              >
                <Edit2 className="h-4 w-4 text-primary" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => p.id && publishMutation.mutate(p.id)}
                title="Đăng tải"
                className="text-emerald-600 hover:text-emerald-700"
              >
                <Check className="h-4 w-4" />
              </Button>
            </>
          )}

          {p.status === "PUBLISHED" && (
            <Button
              variant="ghost"
              size="icon"
              onClick={() => p.id && archiveMutation.mutate(p.id)}
              title="Lưu trữ"
              className="text-destructive hover:text-destructive/80"
            >
              <Archive className="h-4 w-4" />
            </Button>
          )}
        </div>
      ),
    },
  ]

  const emptyWrapper = {
    message: "",
    success: true,
    data: [],
    meta: { page: 1, limit: 10, totalElements: 0, totalPages: 0 }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Quản lý Chính sách</h2>
          <p className="text-sm text-muted-foreground">Xem, quản lý và đăng tải các điều khoản, chính sách pháp lý của hệ thống.</p>
        </div>
        <div>
          <Button onClick={() => { resetForm(); setIsAddOpen(true) }}>
            <Plus className="mr-2 h-4 w-4" /> Thêm chính sách
          </Button>
        </div>
      </div>

      {/* Toolbar filters */}
      <div className="flex flex-wrap gap-3">
        <Input
          type="search"
          placeholder="Tìm kiếm chính sách..."
          className="max-w-xs bg-card"
          value={searchTerm}
          onChange={(e) => { setSearchTerm(e.target.value); handlePageChange(1) }}
        />

        <div className="w-56">
          {/* items lets each trigger show a label, not the raw code */}
          <Select items={TYPE_FILTER_LABELS} value={filterType} onValueChange={(val) => { setFilterType(val || "ALL"); handlePageChange(1) }}>
            <SelectTrigger className="bg-card w-full">
              <SelectValue placeholder="Loại chính sách" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Tất cả loại chính sách</SelectItem>
              <SelectItem value="PRIVACY">Quyền riêng tư</SelectItem>
              <SelectItem value="TERMS">Điều khoản sử dụng</SelectItem>
              <SelectItem value="COOKIE">Chính sách Cookie</SelectItem>
              <SelectItem value="GENERAL">Chính sách chung</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="w-56">
          <Select items={STATUS_FILTER_LABELS} value={filterStatus} onValueChange={(val) => { setFilterStatus(val || "ALL"); handlePageChange(1) }}>
            <SelectTrigger className="bg-card w-full">
              <SelectValue placeholder="Trạng thái" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Tất cả trạng thái</SelectItem>
              <SelectItem value="DRAFT">Bản nháp</SelectItem>
              <SelectItem value="PUBLISHED">Công khai</SelectItem>
              <SelectItem value="ARCHIVED">Lưu trữ</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <DataTableWrapper
        columns={columns}
        data={data ?? emptyWrapper}
        isLoading={isLoading}
        currentPage={page}
        pageSize={pageSize}
        onPageChange={handlePageChange}
        onPageSizeChange={handlePageSizeChange}
        sortConfig={sortConfig}
        onSort={handleSort}
        visibleColumns={visibleColumns}
        onToggleColumn={handleToggleColumn}
        emptyMessage="Không tìm thấy chính sách nào tương ứng."
      />

      <PolicyViewDialog
        open={isViewOpen}
        onOpenChange={(open) => { if (!open) resetForm(); setIsViewOpen(open) }}
        loading={isLoadingDetail}
        policy={policyDetail?.data}
      />

      <PolicyFormDialog
        mode="create"
        open={isAddOpen}
        onOpenChange={(open) => { if (!open) resetForm(); setIsAddOpen(open) }}
        form={form}
        pending={createMutation.isPending}
        onSubmit={handleCreateSubmit}
      />

      <PolicyFormDialog
        mode="edit"
        open={isEditOpen}
        onOpenChange={(open) => { if (!open) resetForm(); setIsEditOpen(open) }}
        loading={isLoadingDetail}
        form={form}
        pending={updateMutation.isPending}
        onSubmit={handleEditSubmit}
      />
    </div>
  )
}
