import { ArrowLeft } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import type { UserDto } from "@/types"
import { formatDate } from "../format"

interface Props {
  user: UserDto
  accountStatus?: string
  onBack: () => void
  onBan: () => void
  onUnban: () => void
}

/** Avatar, name, account status, dates and the ban or unban button of the user detail page. */
export function UserHeader({ user, accountStatus, onBack, onBan, onUnban }: Props) {
  return (
    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-card p-4 rounded-md border">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={onBack}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div className="flex items-center gap-4">
          <div className="h-12 w-12 rounded-full overflow-hidden border-2 border-primary/20 bg-muted flex items-center justify-center text-foreground font-semibold">
            {user.avatarUrl ? (
              <img src={user.avatarUrl} alt={user.name} className="h-full w-full object-cover" />
            ) : (
              user.name?.charAt(0) || "U"
            )}
          </div>
          <div>
            <h2 className="text-xl font-bold tracking-tight flex items-center gap-2">
              {user.name}
              {accountStatus ? (
                <Badge variant={accountStatus === 'ACTIVE' ? 'default' : 'secondary'}
                  className={accountStatus === 'ACTIVE' ? 'bg-green-500 hover:bg-green-600 text-[10px] h-5' : 'bg-red-500 hover:bg-red-600 text-[10px] h-5'}>
                  {accountStatus === 'ACTIVE' ? 'Hoạt động' : 'Đã khóa'}
                </Badge>
              ) : null}
            </h2>
            <div className="text-sm text-muted-foreground mt-0.5">
              {user.email} {user.phoneNumber ? `• ${user.phoneNumber}` : ""}
            </div>
          </div>
        </div>
      </div>
      <div className="flex flex-col sm:items-end gap-2 text-right text-sm text-muted-foreground">
        <p>Tham gia: <span className="font-medium text-foreground">{user.createdAt ? new Date(user.createdAt).toLocaleDateString('vi-VN') : "N/A"}</span></p>
        <p>Lần cuối truy cập: <span className="font-medium text-foreground">{formatDate(user.lastAccessAt)}</span></p>
        <div className="mt-1 flex gap-2">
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
        </div>
      </div>
    </div>
  )
}
