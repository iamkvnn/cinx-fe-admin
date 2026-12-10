import { ArrowLeft, ShieldAlert } from "lucide-react"
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import type { UserDto } from "@/types"

const translateReasonType = (type?: string) => {
  switch (type) {
    case "POLICY_VIOLATION":
      return "Vi phạm điều khoản chính sách"
    case "FRAUD_OR_MISCONDUCT":
      return "Gian lận hoặc hành vi sai trái"
    case "COPYRIGHT_VIOLATION":
      return "Vi phạm bản quyền"
    case "INACTIVE_INSTRUCTOR":
      return "Giảng viên ngừng hoạt động"
    case "OTHER":
      return "Lý do khác"
    default:
      return type || "Không xác định"
  }
}

interface Props {
  instructor: UserDto
  accountStatus?: string
  onBack: () => void
  onBan: () => void
  onUnban: () => void
  onTerminate: () => void
}

/** Header card with the account actions, plus the banner shown once the partnership is terminated. */
export function InstructorHeader({ instructor, accountStatus, onBack, onBan, onUnban, onTerminate }: Props) {
  return (
    <>
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-card p-4 rounded-md border">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={onBack}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div className="flex items-center gap-4">
            <div className="h-14 w-14 rounded-full overflow-hidden border-2 border-primary/20 bg-muted flex items-center justify-center font-semibold text-lg">
              {instructor.avatarUrl ? (
                <img src={instructor.avatarUrl} alt={instructor.name} className="h-full w-full object-cover" />
              ) : (
                instructor.name?.charAt(0) || "I"
              )}
            </div>
            <div>
              <h2 className="text-xl font-bold tracking-tight flex items-center gap-2">
                {instructor.name}
                {instructor.isPartnershipTerminated ? (
                  <Badge variant="destructive" className="bg-red-500 hover:bg-red-600 text-[10px] h-5">
                    Đã chấm dứt hợp tác
                  </Badge>
                ) : accountStatus === 'BANNED' ? (
                  <Badge variant="destructive" className="bg-red-500 hover:bg-red-600 text-[10px] h-5">
                    Đã khóa
                  </Badge>
                ) : accountStatus === 'ACTIVE' ? (
                  <Badge variant="default" className="bg-green-500 hover:bg-green-600 text-[10px] h-5">
                    Hoạt động
                  </Badge>
                ) : null}
              </h2>
              <div className="text-sm text-muted-foreground mt-0.5">
                {instructor.email} {instructor.phoneNumber ? `• ${instructor.phoneNumber}` : ""}
              </div>
            </div>
          </div>
        </div>
        <div className="flex flex-col sm:items-end gap-2">
          <div className="text-right text-sm text-muted-foreground hidden sm:block">
            <p>Hợp tác từ: <span className="font-medium text-foreground">{instructor.createdAt ? new Date(instructor.createdAt).toLocaleDateString('vi-VN') : "N/A"}</span></p>
          </div>
          <div className="flex gap-2 flex-wrap justify-end">
            {accountStatus === 'BANNED' ? (
              <Button
                variant="outline"
                size="sm"
                className="border-green-600 text-green-600 hover:bg-green-50 dark:hover:bg-green-950/20"
                onClick={onUnban}
              >
                Mở khóa tài khoản
              </Button>
            ) : (
              <Button variant="destructive" size="sm" onClick={onBan}>
                Khóa tài khoản
              </Button>
            )}
            {instructor.isInstructorVerified && !instructor.isPartnershipTerminated && (
              <Button variant="destructive" size="sm" onClick={onTerminate}>
                Chấm dứt hợp tác
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Alert Banner for Terminated Partnership */}
      {instructor.isPartnershipTerminated && (
        <Alert variant="destructive" className="bg-red-50/10 border-red-500/30 text-red-600 dark:text-red-400">
          <ShieldAlert className="h-5 w-5" />
          <AlertTitle className="font-semibold">Hợp tác đã bị chấm dứt</AlertTitle>
          <AlertDescription className="mt-1 space-y-1">
            <p>
              Hợp tác với giảng viên này đã bị chấm dứt vào lúc{" "}
              <span className="font-medium text-foreground">
                {instructor.partnershipTerminatedAt
                  ? new Date(instructor.partnershipTerminatedAt).toLocaleString("vi-VN")
                  : "N/A"}
              </span>
              .
            </p>
            <p>
              <span className="font-semibold text-foreground">Lý do chính:</span>{" "}
              {translateReasonType(instructor.partnershipTerminationReasonType)}
            </p>
            {instructor.partnershipTerminationReasonDetail && (
              <p>
                <span className="font-semibold text-foreground">Chi tiết lý do:</span>{" "}
                {instructor.partnershipTerminationReasonDetail}
              </p>
            )}
          </AlertDescription>
        </Alert>
      )}
    </>
  )
}
