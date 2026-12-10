import * as React from "react"
import { CheckCircle, XCircle } from "lucide-react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { useConfirm } from "@/hooks/useConfirm"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { LabReviewsApi, REASON_MAX, type LabReview } from "../api"

interface Props {
  review: LabReview
  /** Called after a decision went through, with the row the server returned. */
  onDecided?: (row: LabReview) => void
}

/** Approve and reject for one pending release, each behind a confirm dialog; errors are toasted by the axios interceptor. */
export function LabReviewDecision({ review, onDecided }: Props) {
  const queryClient = useQueryClient()
  const approveConfirm = useConfirm()
  const [rejectOpen, setRejectOpen] = React.useState(false)
  const [reason, setReason] = React.useState("")
  const trimmed = reason.trim()
  const reasonValid = trimmed.length >= 1 && trimmed.length <= REASON_MAX

  // A 409 means someone decided first; refetch either way so the screen shows the real status.
  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ["lab-reviews"] })
    void queryClient.invalidateQueries({ queryKey: ["lab-review", review.releaseId] })
  }

  const approve = useMutation({
    mutationFn: () => LabReviewsApi.approve(review.releaseId),
    onSuccess: (row) => {
      toast.success("Đã duyệt bài lab. Học viên sẽ thấy phiên bản mới.")
      approveConfirm.close()
      onDecided?.(row)
    },
    onSettled: refresh,
  })

  const reject = useMutation({
    mutationFn: () => LabReviewsApi.reject(review.releaseId, trimmed),
    onSuccess: (row) => {
      toast.success("Đã từ chối bài lab. Giảng viên sẽ thấy lý do.")
      setRejectOpen(false)
      setReason("")
      onDecided?.(row)
    },
    onSettled: refresh,
  })

  const busy = approve.isPending || reject.isPending

  return (
    <div className="flex gap-2">
      <Button variant="destructive" disabled={busy} onClick={() => setRejectOpen(true)}>
        <XCircle className="mr-2 h-4 w-4" /> Từ chối
      </Button>
      <Button className="bg-green-600 text-white hover:bg-green-700" disabled={busy} onClick={() => approveConfirm.ask()}>
        <CheckCircle className="mr-2 h-4 w-4" /> Phê duyệt
      </Button>

      {approveConfirm.dialog({
        title: "Duyệt bài lab này?",
        description: `Đã xem kỹ script cài đặt, công thức và script chấm bài? Phiên bản ${review.version} của "${review.lessonTitle}" sẽ thay bản đang xuất bản, và học viên chạy nó với quyền root.`,
        confirmLabel: "Duyệt",
        pendingLabel: "Đang duyệt...",
        pending: approve.isPending,
        stayOpen: true,
        onConfirm: () => approve.mutate(),
      })}

      <Dialog open={rejectOpen} onOpenChange={setRejectOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Từ chối bài lab</DialogTitle>
            <DialogDescription>
              Nhập lý do để giảng viên {review.instructorName} sửa lại. Học viên vẫn dùng phiên bản đang xuất bản.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <textarea
              className="min-h-[120px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              placeholder="Nhập lý do từ chối chi tiết..."
              maxLength={REASON_MAX}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              aria-label="Lý do từ chối"
            />
            <p className="text-right text-xs text-muted-foreground">{reason.length}/{REASON_MAX}</p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejectOpen(false)}>Huỷ</Button>
            <Button variant="destructive" disabled={!reasonValid || reject.isPending} onClick={() => reject.mutate()}>
              {reject.isPending ? "Đang xử lý..." : "Xác nhận từ chối"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
