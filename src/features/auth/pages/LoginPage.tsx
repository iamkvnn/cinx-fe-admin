import * as React from "react"
import { Loader2 } from "lucide-react"
import { Navigate, useLocation, useNavigate, useSearchParams } from "react-router-dom"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { AuthApi, AuthError } from "@/features/auth/api/authApi"
import { AuthShell } from "@/features/auth/components/AuthShell"
import { FormError } from "@/features/auth/components/FormError"
import { authErrorMessage } from "@/features/auth/errors"
import { completeSignIn, safeReturnUrl } from "@/features/auth/session"
import { useAuthStore } from "@/features/auth/store/useAuthStore"

/** /login: email and password; a second factor (code, or forced enrolment) follows when the account needs it. */
export function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const [params] = useSearchParams()
  const status = useAuthStore((s) => s.status)
  const returnUrl = safeReturnUrl(params.get("returnUrl"))

  const [email, setEmail] = React.useState("")
  const [password, setPassword] = React.useState("")
  const [error, setError] = React.useState<string | null>((location.state as { notice?: string } | null)?.notice ?? null)
  const [busy, setBusy] = React.useState(false)

  if (status === "loading") return <AuthWait label="Đang tải…" />
  if (status === "authenticated") return <Navigate to={returnUrl} replace />

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      const res = await AuthApi.login(email.trim(), password)
      if (res.status === "AUTHENTICATED") {
        await completeSignIn(res)
      } else {
        const to = res.status === "MFA_REQUIRED" ? "/login/mfa" : "/login/mfa/setup"
        void navigate(to, { state: { challengeToken: res.challengeToken, returnUrl } })
      }
    } catch (err) {
      setError(authErrorMessage(err, "login"))
      if (err instanceof AuthError) setPassword("")
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthShell title="Đăng nhập quản trị" description="Dùng tài khoản vận hành của bạn. Mọi tài khoản quản trị đều có xác thực 2 lớp.">
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <FormError message={error} />
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input id="email" type="email" autoComplete="username" autoFocus required value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="password">Mật khẩu</Label>
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            required
            maxLength={128}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        <Button type="submit" className="w-full" disabled={busy || !email.trim() || !password}>
          {busy ? "Đang đăng nhập…" : "Đăng nhập"}
        </Button>
      </form>
    </AuthShell>
  )
}

export function AuthWait({ label }: { label: string }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-muted/30 text-muted-foreground">
      <Loader2 className="h-6 w-6 animate-spin text-primary" />
      <p className="text-sm font-medium">{label}</p>
    </div>
  )
}
