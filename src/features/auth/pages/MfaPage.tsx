import * as React from "react"
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { AuthApi, AuthError } from "@/features/auth/api/authApi"
import { AuthShell } from "@/features/auth/components/AuthShell"
import { FormError } from "@/features/auth/components/FormError"
import { authErrorMessage } from "@/features/auth/errors"
import { completeSignIn, safeReturnUrl } from "@/features/auth/session"
import { useAuthStore } from "@/features/auth/store/useAuthStore"

type ChallengeState = { challengeToken?: string; returnUrl?: string } | null

/** /login/mfa: the 6-digit code from the authenticator app, or a recovery code. */
export function MfaPage() {
  const navigate = useNavigate()
  const state = useLocation().state as ChallengeState
  const status = useAuthStore((s) => s.status)
  const returnUrl = safeReturnUrl(state?.returnUrl)
  const [code, setCode] = React.useState("")
  const [error, setError] = React.useState<string | null>(null)
  const [busy, setBusy] = React.useState(false)

  if (status === "authenticated") return <Navigate to={returnUrl} replace />
  // a reload drops the challenge; the password has to be entered again
  if (!state?.challengeToken) return <Navigate to="/login" replace />
  const challengeToken = state.challengeToken

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      await completeSignIn(await AuthApi.loginMfa(challengeToken, code.trim()))
    } catch (err) {
      if (err instanceof AuthError && err.code === "CHALLENGE_INVALID") {
        void navigate("/login", { replace: true, state: { notice: authErrorMessage(err, "mfa") } })
        return
      }
      setError(authErrorMessage(err, "mfa"))
      setCode("")
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthShell title="Xác thực 2 lớp" description="Nhập mã 6 số từ ứng dụng xác thực, hoặc một mã khôi phục.">
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <FormError message={error} />
        <div className="space-y-2">
          <Label htmlFor="code">Mã xác thực</Label>
          <Input
            id="code"
            inputMode="text"
            autoComplete="one-time-code"
            autoFocus
            maxLength={9}
            className="text-center font-mono text-lg tracking-widest"
            value={code}
            onChange={(e) => setCode(e.target.value)}
          />
        </div>
        <Button type="submit" className="w-full" disabled={busy || code.trim().length < 6}>
          {busy ? "Đang xác thực…" : "Xác nhận"}
        </Button>
        <Link to="/login" replace className="block text-center text-sm text-muted-foreground hover:text-foreground">
          Quay lại đăng nhập
        </Link>
      </form>
    </AuthShell>
  )
}
