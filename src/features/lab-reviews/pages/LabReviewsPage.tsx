import * as React from "react"
import { useNavigate } from "react-router-dom"
import { Eye, RefreshCw } from "lucide-react"
import { useQuery } from "@tanstack/react-query"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { DataTableWrapper } from "@/components/shared/data-table"
import type { Column } from "@/components/shared/data-table"
import { useTableState } from "@/hooks/useTableState"
import type { PaginatedApiResponse } from "@/types"
import { LabReviewsApi, type LabReview, type LabReviewStatus } from "../api"
import { LAB_REVIEW_STATUSES } from "../statuses"

const EMPTY: Record<LabReviewStatus, string> = {
  PENDING_REVIEW: "Chưa có bài lab nào chờ duyệt.",
  APPROVED: "Chưa có bài lab nào được duyệt.",
  REJECTED: "Chưa có bài lab nào bị từ chối.",
}

const formatDate = (value: string) => new Date(value).toLocaleString("vi-VN")

/** Labs on a root machine wait here until an admin approves them; learners keep the previous version meanwhile. */
export function LabReviewsPage() {
  const navigate = useNavigate()
  const [status, setStatus] = React.useState<LabReviewStatus>("PENDING_REVIEW")

  const columns: Column<LabReview>[] = [
    { key: "courseTitle", title: "Khóa học", render: (r) => <span className="block max-w-[240px] truncate font-medium">{r.courseTitle}</span> },
    { key: "lessonTitle", title: "Bài học", render: (r) => <span className="block max-w-[240px] truncate">{r.lessonTitle}</span> },
    { key: "instructorName", title: "Giảng viên", render: (r) => r.instructorName },
    { key: "imageId", title: "Image", hideable: true, render: (r) => <code className="rounded bg-muted px-1.5 py-0.5 text-xs">{r.imageId}</code> },
    { key: "version", title: "Phiên bản", render: (r) => `v${r.version}` },
    { key: "submittedAt", title: "Ngày gửi", render: (r) => formatDate(r.submittedAt) },
    {
      key: "actions",
      title: "Hành động",
      className: "text-right",
      render: (r) => (
        <Button variant="ghost" size="icon" aria-label="Xem chi tiết" onClick={() => navigate(`/lab-reviews/${r.releaseId}`)}>
          <Eye className="h-4 w-4" />
        </Button>
      ),
    },
  ]

  const { page, pageSize, sortConfig, visibleColumns, handleSort, handleToggleColumn, handlePageChange, handlePageSizeChange } =
    useTableState(columns)

  const { data, isLoading, isError, refetch, isFetching } = useQuery({
    queryKey: ["lab-reviews", status, page, pageSize],
    queryFn: () => LabReviewsApi.list({ status, page, size: pageSize }),
  })

  const table: PaginatedApiResponse<LabReview> = {
    success: true,
    message: "",
    data: data?.items ?? [],
    meta: { page, limit: pageSize, totalElements: data?.total ?? 0, totalPages: Math.ceil((data?.total ?? 0) / pageSize) },
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Duyệt bài lab máy root</h2>
          <p className="text-sm text-muted-foreground">Bài lab chạy bằng quyền root cần được duyệt trước khi tới học viên.</p>
        </div>
        <Tabs value={status} onValueChange={(value) => { setStatus(value as LabReviewStatus); handlePageChange(1) }}>
          <TabsList>
            {LAB_REVIEW_STATUSES.map((s) => <TabsTrigger key={s.value} value={s.value}>{s.label}</TabsTrigger>)}
          </TabsList>
        </Tabs>
      </div>

      {isError ? (
        <Alert variant="destructive">
          <AlertTitle>Không tải được danh sách bài lab</AlertTitle>
          <AlertDescription>
            <p>Có lỗi xảy ra khi gọi máy chủ. Vui lòng thử lại.</p>
            <Button variant="outline" size="sm" className="mt-2" disabled={isFetching} onClick={() => void refetch()}>
              <RefreshCw className="mr-2 h-3.5 w-3.5" /> Thử lại
            </Button>
          </AlertDescription>
        </Alert>
      ) : (
        <DataTableWrapper
          columns={columns}
          data={table}
          isLoading={isLoading}
          currentPage={page}
          pageSize={pageSize}
          onPageChange={handlePageChange}
          onPageSizeChange={handlePageSizeChange}
          sortConfig={sortConfig}
          onSort={handleSort}
          visibleColumns={visibleColumns}
          onToggleColumn={handleToggleColumn}
          onRowClick={(r) => navigate(`/lab-reviews/${r.releaseId}`)}
          emptyMessage={EMPTY[status]}
          showToolbar={false}
        />
      )}
    </div>
  )
}
