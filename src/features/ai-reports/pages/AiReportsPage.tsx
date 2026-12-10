import * as React from "react"
import { Eye } from "lucide-react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { DataTableWrapper } from "@/components/shared/data-table"
import type { Column } from "@/components/shared/data-table"
import { useTableState } from "@/hooks/useTableState"
import { AssistantApi, type AnswerReport, type AnswerReportStatus } from "@/features/assistant/api"
import type { PaginatedApiResponse } from "@/types"

const REASONS: Record<AnswerReport["reason"], string> = {
  WRONG_CONTENT: "Sai kiến thức",
  WRONG_CITATION: "Trích sai mốc thời gian",
  NOT_WHAT_I_ASKED: "Không đúng điều hỏi",
  OTHER: "Lý do khác",
}

const MODES: Record<NonNullable<AnswerReport["mode"]>, string> = {
  EXPLAIN: "Giải thích",
  GIVE_HINT: "Gợi ý",
  CHECK_UNDERSTANDING: "Kiểm tra hiểu bài",
}

const STATUSES: { value: AnswerReportStatus; label: string }[] = [
  { value: "OPEN", label: "Mở" },
  { value: "REVIEWED", label: "Đã xử lý" },
  { value: "DISMISSED", label: "Bỏ qua" },
]

const COLUMNS: Column<AnswerReport>[] = [
  { key: "createdAt", title: "Ngày gửi", render: (r) => new Date(r.createdAt).toLocaleString("vi-VN") },
  {
    key: "where",
    title: "Khoá / bài",
    render: (r) => (
      <div className="flex flex-col font-mono text-xs text-muted-foreground">
        <span>{r.courseId ?? "N/A"}</span>
        <span>{r.lessonId ?? ""}</span>
      </div>
    ),
  },
  { key: "capabilityId", title: "Tính năng", hideable: true, render: (r) => <span className="text-xs">{r.capabilityId ?? "N/A"}</span> },
  { key: "mode", title: "Chế độ", hideable: true, render: (r) => (r.mode ? <Badge variant="outline">{MODES[r.mode]}</Badge> : "") },
  { key: "reason", title: "Lý do", render: (r) => <Badge variant="outline">{REASONS[r.reason]}</Badge> },
  { key: "note", title: "Ghi chú", hideable: true, render: (r) => <span className="block max-w-[220px] truncate">{r.note ?? ""}</span> },
  { key: "actions", title: "Hành động", className: "text-right", render: () => null },
]

/** Answers of the AI assistant that learners reported as wrong (cinx/assistant), with the turn they were made on. */
export function AiReportsPage() {
  const queryClient = useQueryClient()
  const [status, setStatus] = React.useState<AnswerReportStatus>("OPEN")
  const [selected, setSelected] = React.useState<AnswerReport | null>(null)
  const { page, pageSize, sortConfig, visibleColumns, handleSort, handleToggleColumn, handlePageChange, handlePageSizeChange } =
    useTableState(COLUMNS)

  const { data, isLoading } = useQuery({
    queryKey: ["ai-reports", status, page, pageSize],
    queryFn: () => AssistantApi.answerReports({ status, page, size: pageSize }),
  })

  const review = useMutation({
    mutationFn: ({ id, next }: { id: string; next: Exclude<AnswerReportStatus, "OPEN"> }) => AssistantApi.reviewAnswerReport(id, next),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["ai-reports"] })
      setSelected(null)
    },
  })

  const table: PaginatedApiResponse<AnswerReport> = {
    success: true,
    message: "",
    data: data?.items ?? [],
    meta: { page, limit: pageSize, totalElements: data?.total ?? 0, totalPages: Math.ceil((data?.total ?? 0) / pageSize) },
  }

  const columns: Column<AnswerReport>[] = [
    ...COLUMNS.slice(0, COLUMNS.length - 1),
    {
      key: "actions",
      title: "Hành động",
      className: "text-right",
      render: (report) => (
        <Button variant="ghost" size="icon" aria-label="Xem chi tiết" onClick={() => setSelected(report)}>
          <Eye className="h-4 w-4" />
        </Button>
      ),
    },
  ]

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl font-bold tracking-tight">Báo sai từ AI</h2>
        <Tabs value={status} onValueChange={(value) => { setStatus(value as AnswerReportStatus); handlePageChange(1) }}>
          <TabsList>
            {STATUSES.map((s) => <TabsTrigger key={s.value} value={s.value}>{s.label}</TabsTrigger>)}
          </TabsList>
        </Tabs>
      </div>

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
        emptyMessage="Không có báo cáo nào."
        showToolbar={false}
      />

      <Dialog open={selected !== null} onOpenChange={(open) => { if (!open) setSelected(null) }}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="text-xl font-semibold">Câu trả lời bị báo sai</DialogTitle>
            <DialogDescription>Bản chụp lượt chat lúc học viên báo; vẫn còn dù học viên đã xoá cuộc trò chuyện.</DialogDescription>
          </DialogHeader>
          {selected && (
            <div className="my-2 max-h-[65vh] space-y-4 overflow-y-auto pr-2">
              <div className="grid grid-cols-2 gap-3 border-b pb-3 text-sm">
                <Meta label="Lý do" value={REASONS[selected.reason]} />
                <Meta label="Chế độ" value={selected.mode ? MODES[selected.mode] : "Không"} />
                <Meta label="Tính năng" value={selected.capabilityId ?? "N/A"} mono />
                <Meta label="Model" value={selected.model ?? "N/A"} mono />
                <Meta label="Khoá" value={selected.courseId ?? "N/A"} mono />
                <Meta label="Bài" value={selected.lessonId ?? "N/A"} mono />
              </div>
              {selected.note && <Block title="Ghi chú của học viên" text={selected.note} />}
              <Block title="Học viên hỏi" text={selected.userMessage} />
              <Block title="Trợ lý trả lời" text={selected.answer} />
            </div>
          )}
          <DialogFooter>
            {selected?.status === "OPEN" ? (
              <>
                <Button variant="outline" disabled={review.isPending} onClick={() => selected && review.mutate({ id: selected.id, next: "DISMISSED" })}>Bỏ qua</Button>
                <Button disabled={review.isPending} onClick={() => selected && review.mutate({ id: selected.id, next: "REVIEWED" })}>Đã xử lý</Button>
              </>
            ) : (
              <span className="text-sm text-muted-foreground">
                {STATUSES.find((s) => s.value === selected?.status)?.label}
                {selected?.reviewedAt ? ` · ${new Date(selected.reviewedAt).toLocaleString("vi-VN")}` : ""}
              </span>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function Meta({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div>
      <span className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">{label}</span>
      <span className={mono ? "font-mono text-xs" : ""}>{value}</span>
    </div>
  )
}

function Block({ title, text }: { title: string; text: string }) {
  return (
    <div className="space-y-1.5">
      <h4 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">{title}</h4>
      <p className="whitespace-pre-wrap rounded-lg bg-muted/50 p-3 text-sm">{text}</p>
    </div>
  )
}
