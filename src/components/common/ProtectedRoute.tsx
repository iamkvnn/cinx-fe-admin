import * as React from "react"
import { Outlet, useLocation } from "react-router-dom"
import { ShieldX } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useAuthStore } from "@/features/auth/store/useAuthStore"
import { isOperator } from "@/features/auth/claims"
import { login, logout } from "@/features/auth/session"
import { AuthWait } from "@/features/auth/pages/LoginPage"

/**
 * The admin is for operators: signed out → the admin sign-in page; signed in without an operator role → a refusal.
 * Each API still checks its own permission (and fresh MFA) on the server.
 */
export function ProtectedRoute() {
  const status = useAuthStore((s) => s.status)
  const claims = useAuthStore((s) => s.claims)
  const location = useLocation()

  React.useEffect(() => {
    if (status === "anonymous") void login(`${location.pathname}${location.search}`)
  }, [status, location.pathname, location.search])

  if (status !== "authenticated") return <AuthWait label="Đang chuyển tới trang đăng nhập…" />
  if (!isOperator(claims)) return <Forbidden email={claims?.email} />
  return <Outlet />
}

function Forbidden({ email }: { email?: string }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-muted/30 px-4 text-center">
      <ShieldX className="h-10 w-10 text-destructive" />
      <h1 className="text-xl font-bold text-foreground">Tài khoản không có quyền quản trị</h1>
      <p className="max-w-md text-sm text-muted-foreground">
        {email ? <><b className="text-foreground">{email}</b> chưa có vai trò vận hành nào. </> : null}
        Hãy nhờ quản trị viên cấp quyền, hoặc đăng nhập bằng tài khoản khác.
      </p>
      <Button onClick={() => void logout()}>Đăng xuất</Button>
    </div>
  )
}
