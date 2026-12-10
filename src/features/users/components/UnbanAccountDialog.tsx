import { useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { IdentityService } from "@/services"

interface Props {
  isOpen: boolean
  onOpenChange: (open: boolean) => void
  userId: string
  userName: string
  userRole: "USER" | "INSTRUCTOR"
}

/** Confirms lifting a ban, then refreshes the account status the detail pages read. */
export function UnbanAccountDialog({ isOpen, onOpenChange, userId, userName, userRole }: Props) {
  const queryClient = useQueryClient()
  const unbanMutation = useMutation({
    mutationFn: () => IdentityService.reactivate({ userId }),
    onSuccess: () => {
      toast.success("Mở khóa tài khoản thành công")
      void queryClient.invalidateQueries({ queryKey: ["identity-account", userId] })
      onOpenChange(false)
    },
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    onError: (error: any) => {
      toast.error(error.response?.data?.message || "Đã xảy ra lỗi khi mở khóa tài khoản")
    },
  })

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[400px]">
        <DialogHeader>
          <DialogTitle>Mở khóa tài khoản</DialogTitle>
          <DialogDescription>
            {userRole === "INSTRUCTOR" ? (
              <>Bạn có chắc chắn muốn mở khóa cho tài khoản giảng viên <span className="font-semibold text-foreground">{userName}</span>? Giảng viên này sẽ khôi phục quyền truy cập vào hệ thống.</>
            ) : (
              <>Bạn có chắc chắn muốn mở khóa cho tài khoản của <span className="font-semibold text-foreground">{userName}</span>? Người dùng này sẽ khôi phục quyền truy cập vào hệ thống.</>
            )}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="flex justify-end gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={unbanMutation.isPending}>
            Hủy
          </Button>
          <Button
            className="bg-green-600 hover:bg-green-700 text-white"
            onClick={() => unbanMutation.mutate()}
            disabled={unbanMutation.isPending}
          >
            {unbanMutation.isPending ? "Đang xử lý..." : "Mở khóa"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
