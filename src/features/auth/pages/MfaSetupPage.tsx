import * as React from "react"
import QRCode from "qrcode"
import { Copy } from "lucide-react"
import { toast } from "sonner"
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { AuthApi, AuthError, type TokenResponse, type TotpSetup } from "@/features/auth/api/authApi"
import { AuthShell } from "@/features/auth/components/AuthShell"
import { FormError } from "@/features/auth/components/FormError"
import { authErrorMessage } from "@/features/auth/errors"
import { completeSignIn, safeReturnUrl } from "@/features/auth/session"
import { useAuthStore } from "@/features/auth/store/useAuthStore"
import { AuthWait } from "@/features/auth/pages/LoginPage"

type ChallengeState = { challengeToken?: string; returnUrl?: string } | null

/** /login/mfa/setup: forced enrolment for an operator without a second factor: scan, confirm, keep the recovery codes. */
export function MfaSetupPage() {
  const navigate = useNavigate()
  const state = useLocation().state as ChallengeState
  const status = useAuthStore((s) => s.status)
  const returnUrl = safeReturnUrl(state?.returnUrl)
  const challengeToken = state?.challengeToken

  const [setup, setSetup] = React.useState<TotpSetup | null>(null)
  const [qr, setQr] = React.useState<string | null>(null)
  const [code, setCode] = React.useState("")
  const [recovery, setRecovery] = React.useState<{ codes: string[]; tokens?: TokenResponse } | null>(null)
  const [saved, setSaved] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [busy, setBusy] = React.useState(false)
  const started = React.useRef(false)

  const expired = React.useCallback(
    (err: unknown) => {
      if (err instanceof AuthError && err.code === "CHALLENGE_INVALID") {
        void navigate("/login", { replace: true, state: { notice: authErrorMessage(err, "setup") } })
        return true
      }
      return false
    },
    [navigate],
  )

  React.useEffect(() => {
    // StrictMode runs effects twice in development; one enrolment start is enough
    if (!challengeToken || started.current) return
    started.current = true
    AuthApi.setupTotp(challengeToken)
      .then((res) => {
        setSetup(res)
        return QRCode.toDataURL(res.otpauthUri, { width: 192, margin: 1 })
      })
      .then(setQr)
      .catch((err: unknown) => {
        if (!expired(err)) setError(authErrorMessage(err, "setup"))
      })
  }, [challengeToken, expired])

  if (status === "authenticated") return <Navigate to={returnUrl} replace />
  if (!challengeToken) return <Navigate to="/login" replace />

  async function onConfirm(e: React.FormEvent) {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      const res = await AuthApi.confirmTotp(code.trim(), challengeToken)
      setRecovery({ codes: res.recoveryCodes, tokens: res.tokens })
    } catch (err) {
      if (!expired(err)) {
        setError(authErrorMessage(err, "setup"))
        setCode("")
      }
    } finally {
      setBusy(false)
    }
  }

  async function onEnter() {
    if (!recovery?.tokens) return navigate("/login", { replace: true })
    setBusy(true)
    setError(null)
    try {
      await completeSignIn(recovery.tokens)
    } catch (err) {
      setError(authErrorMessage(err, "login"))
    } finally {
      setBusy(false)
    }
  }

  async function copyCodes() {
    try {
      await navigator.clipboard.writeText(recovery?.codes.join("\n") ?? "")
      toast.success("Đã sao chép mã khôi phục")
    } catch {
      toast.error("Không sao chép được. Hãy chép tay các mã.")
    }
  }

  if (recovery) {
    return (
      <AuthShell title="Lưu mã khôi phục" description="Mỗi mã dùng được một lần khi bạn mất ứng dụng xác thực. Các mã này chỉ hiện lúc này.">
        <FormError message={error} />
        <ul className="grid grid-cols-2 gap-2 rounded-2xl bg-muted/60 p-4 font-mono text-sm">
          {recovery.codes.map((c) => (
            <li key={c} className="text-center">{c}</li>
          ))}
        </ul>
        <Button type="button" variant="outline" className="w-full gap-2" onClick={() => void copyCodes()}>
          <Copy className="h-4 w-4" />
          Sao chép
        </Button>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" className="h-4 w-4 accent-primary" checked={saved} onChange={(e) => setSaved(e.target.checked)} />
          <span>Tôi đã lưu</span>
        </label>
        <Button type="button" className="w-full" disabled={!saved || busy} onClick={() => void onEnter()}>
          {busy ? "Đang vào…" : "Vào trang quản trị"}
        </Button>
      </AuthShell>
    )
  }

  if (!setup && !error) return <AuthWait label="Đang tạo mã xác thực…" />

  return (
    <AuthShell title="Bật xác thực 2 lớp" description="Tài khoản quản trị bắt buộc có mã xác thực. Quét mã QR bằng ứng dụng xác thực (Google Authenticator, 1Password, Authy).">
      <form onSubmit={onConfirm} className="space-y-4" noValidate>
        <FormError message={error} />
        {setup ? (
          <>
            <div className="flex flex-col items-center gap-3">
              {qr ? <img src={qr} alt="Mã QR để thêm tài khoản vào ứng dụng xác thực" width={192} height={192} className="rounded-xl bg-white p-1" /> : null}
              <div className="w-full space-y-1 text-center">
                <p className="text-xs text-muted-foreground">Không quét được? Nhập khóa này vào ứng dụng:</p>
                <code className="block break-all rounded-xl bg-muted/60 px-3 py-2 font-mono text-sm select-all">{setup.secret}</code>
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="code">Mã 6 số từ ứng dụng</Label>
              <Input
                id="code"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                className="text-center font-mono text-lg tracking-widest"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
              />
            </div>
            <Button type="submit" className="w-full" disabled={busy || code.length !== 6}>
              {busy ? "Đang xác nhận…" : "Xác nhận"}
            </Button>
          </>
        ) : null}
        <Link to="/login" replace className="block text-center text-sm text-muted-foreground hover:text-foreground">
          Quay lại đăng nhập
        </Link>
      </form>
    </AuthShell>
  )
}
