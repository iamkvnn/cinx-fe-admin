import * as React from "react"
import { useNavigate } from "react-router-dom"
import { Eye, UserX } from "lucide-react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { DataTableWrapper } from "@/components/shared/data-table"
import type { Column } from "@/components/shared/data-table"
import { useTableState } from "@/hooks/useTableState"
import { UserService } from "@/services"
import type { UserDto, PaginatedApiResponse } from "@/types"
import { InstructorDetailDialog } from "../components/InstructorDetailDialog"
import { TerminatePartnershipDialog } from "../components/TerminatePartnershipDialog"
import { useDebouncedValue } from "@/hooks/useDebouncedValue"
import { sortParam } from "@/lib/sort"

// a terminated partnership keeps APPROVED, so it lists there with its own badge
type ApplicationStatus = "APPROVED" | "PENDING" | "REJECTED"

const STATUS_LABELS: Record<ApplicationStatus, string> = { APPROVED: "Đã duyệt", PENDING: "Chờ duyệt", REJECTED: "Bị từ chối" }

const BASE_COLUMNS: Column<UserDto>[] = [
  { key: "userId", title: "Mã GV", hideable: true, render: (u) => <span className="font-mono text-xs text-muted-foreground">{u.userId?.substring(0, 8)}...</span> },
  { key: "name", title: "Họ Tên", sortable: true },
  { key: "email", title: "Email", hideable: true },
  {
    key: "isInstructorVerified",
    title: "Trạng thái hồ sơ",
    render: (u) => {
      if (u.isPartnershipTerminated) {
        return <Badge variant="destructive" className="bg-red-500 hover:bg-red-600">Chấm dứt hợp tác</Badge>
      }
      if (u.instructorApplicationStatus === "REJECTED") {
        return <Badge variant="outline">Bị từ chối</Badge>
      }
      return u.isInstructorVerified ? (
        <Badge className="bg-green-500 hover:bg-green-600">Đã duyệt</Badge>
      ) : (
        <Badge className="bg-yellow-500 hover:bg-yellow-600">Chờ duyệt</Badge>
      )
    }
  },
  { key: "actions", title: "Hành động", className: "text-right", render: () => null },
]

export function InstructorsPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [searchTerm, setSearchTerm] = React.useState("")
  const debouncedSearch = useDebouncedValue(searchTerm)
  // null until someone picks: the page opens on the applications waiting for a decision, else on the approved list
  const [chosenStatus, setChosenStatus] = React.useState<ApplicationStatus | null>(null)
  const pendingCount = useQuery({
    queryKey: ["instructors", "pending-count"],
    queryFn: () => UserService.getAllUsers({ page: 1, size: 1, instructorApplicationStatus: "PENDING" }),
    select: (res) => res.meta?.totalElements ?? 0,
  })
  const statusFilter: ApplicationStatus = chosenStatus ?? (pendingCount.data ? "PENDING" : "APPROVED")
  const [selectedInstructor, setSelectedInstructor] = React.useState<UserDto | null>(null)
  const [isDetailOpen, setIsDetailOpen] = React.useState(false)
  const [isTerminateDialogOpen, setIsTerminateDialogOpen] = React.useState(false)

  const {
    page, pageSize, sortConfig, visibleColumns,
    handleSort, handleToggleColumn, handlePageChange, handlePageSizeChange
  } = useTableState(BASE_COLUMNS)

  const { data, isLoading } = useQuery({
    queryKey: ["instructors", page, pageSize, debouncedSearch, statusFilter, sortConfig],
    queryFn: () => UserService.getAllUsers({
      page, size: pageSize,
      query: debouncedSearch || undefined,
      instructorApplicationStatus: statusFilter,
      sort: sortParam(sortConfig),
    }),
    enabled: chosenStatus !== null || !pendingCount.isPending,
  })

  const verifyMutation = useMutation({
    // the application id is the applicant's user id on the backend
    mutationFn: (id: string) => UserService.verifyInstructor({ applicationId: id }),
    onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ["instructors"] }); setIsDetailOpen(false) },
  })

  const rejectMutation = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      UserService.rejectInstructor({ applicationId: id, reason }),
    onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ["instructors"] }); setIsDetailOpen(false) },
  })

  const paginatedData: PaginatedApiResponse<UserDto> = data || {
    success: true,
    message: "",
    data: [],
    meta: { page: 1, limit: 10, totalElements: 0, totalPages: 0 }
  }

  const columns: Column<UserDto>[] = [
    ...BASE_COLUMNS.slice(0, 4),
    {
      key: "actions",
      title: "Hành động",
      className: "text-right",
      render: (instructor) => (
        <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => {
              setSelectedInstructor(instructor)
              setIsDetailOpen(true)
            }}
            title="Xem hồ sơ / Phê duyệt"
          >
            <Eye className="h-4 w-4 text-primary" />
          </Button>

          {instructor.isInstructorVerified && !instructor.isPartnershipTerminated && (
            <Button
              variant="ghost"
              size="icon"
              className="text-destructive hover:text-destructive hover:bg-destructive/10"
              onClick={() => {
                setSelectedInstructor(instructor)
                setIsTerminateDialogOpen(true)
              }}
              title="Chấm dứt hợp tác"
            >
              <UserX className="h-4 w-4" />
            </Button>
          )}
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold tracking-tight">Quản lý Giảng viên</h2>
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
        emptyMessage="Không tìm thấy giảng viên nào."
        onRowClick={(instructor) => navigate(`/instructors/${instructor.userId}`)}
        toolbarContent={
          <div className="flex items-center gap-2 w-full">
            <Input
              type="search"
              placeholder="Tìm kiếm giảng viên..."
              className="max-w-sm"
              value={searchTerm}
              onChange={e => { setSearchTerm(e.target.value); handlePageChange(1) }}
            />
            {/* items lets the trigger show the label instead of the raw status code */}
            <Select items={STATUS_LABELS} value={statusFilter} onValueChange={(val) => { setChosenStatus((val as ApplicationStatus) || "PENDING"); handlePageChange(1) }}>
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="Trạng thái" />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value="APPROVED">Đã duyệt</SelectItem>
                  <SelectItem value="PENDING">{pendingCount.data ? `Chờ duyệt (${pendingCount.data})` : "Chờ duyệt"}</SelectItem>
                  <SelectItem value="REJECTED">Bị từ chối</SelectItem>
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>
        }
      />

      <InstructorDetailDialog
        isOpen={isDetailOpen}
        onOpenChange={setIsDetailOpen}
        instructor={selectedInstructor}
        verifyPending={verifyMutation.isPending}
        rejectPending={rejectMutation.isPending}
        onVerify={(id) => verifyMutation.mutate(id)}
        onReject={(id, reason) => rejectMutation.mutate({ id, reason })}
      />

      {selectedInstructor && (
        <TerminatePartnershipDialog
          isOpen={isTerminateDialogOpen}
          onOpenChange={setIsTerminateDialogOpen}
          instructorId={selectedInstructor.userId || ""}
          instructorName={selectedInstructor.name || ""}
        />
      )}
    </div>
  )
}
