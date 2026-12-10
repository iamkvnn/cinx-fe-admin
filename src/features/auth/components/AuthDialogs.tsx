import * as React from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { FormError } from "@/features/auth/components/FormError"
import { authErrorMessage } from "@/features/auth/errors"
import { settleStepUp, submitPasswordChange, submitStepUp } from "@/features/auth/session"
import { useAuthDialogs } from "@/features/auth/store/useAuthDialogs"

/** The account dialogs, mounted once at the router root. */
export function AuthDialogs() {
  return (
    <>
      <StepUpDialog />
      <ChangePasswordDialog />
    </>
  )
}

/** A fresh TOTP for a write the API refused with MFA_STEP_UP_REQUIRED; the request is retried once it succeeds. */
function StepUpDialog() {
  const open = useAuthDialogs((s) => s.stepUpOpen)
  return (
    <Dialog open={open} onOpenChange={(next) => !next && settleStepUp(false)}>
      <DialogContent className="sm:max-w-sm">
        <StepUpForm />
      </DialogContent>
    </Dialog>
  )
}

// the form lives inside the popup, so its fields start empty each time the dialog opens
function StepUpForm() {
  const [code, setCode] = React.useState("")
  const [error, setError] = React.useState<string | null>(null)
  const [busy, setBusy] = React.useState(false)

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      await submitStepUp(code.trim())
    } catch (err) {
      setError(authErrorMessage(err, "step-up"))
      setCode("")
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <DialogHeader>
        <DialogTitle>Xác thực lại</DialogTitle>
        <DialogDescription>Thao tác này cần mã xác thực 2 lớp gần đây. Nhập mã 6 số từ ứng dụng xác thực.</DialogDescription>
      </DialogHeader>
      <FormError message={error} />
      <div className="space-y-2">
        <Label htmlFor="step-up-code">Mã xác thực</Label>
        <Input
          id="step-up-code"
          inputMode="numeric"
          autoComplete="one-time-code"
          autoFocus
          maxLength={6}
          className="text-center font-mono text-lg tracking-widest"
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
        />
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={() => settleStepUp(false)} disabled={busy}>
          Hủy
        </Button>
        <Button type="submit" disabled={busy || code.length !== 6}>
          {busy ? "Đang xác thực…" : "Xác nhận"}
        </Button>
      </DialogFooter>
    </form>
  )
}

function ChangePasswordDialog() {
  const open = useAuthDialogs((s) => s.passwordOpen)
  const setOpen = useAuthDialogs((s) => s.setPasswordOpen)
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="sm:max-w-sm">
        <ChangePasswordForm onClose={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  )
}

function ChangePasswordForm({ onClose }: { onClose: () => void }) {
  const [current, setCurrent] = React.useState("")
  const [next, setNext] = React.useState("")
  const [confirm, setConfirm] = React.useState("")
  const [error, setError] = React.useState<string | null>(null)
  const [busy, setBusy] = React.useState(false)

  const mismatch = confirm.length > 0 && next !== confirm
  const ready = current.length > 0 && next.length >= 8 && next === confirm

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (busy || !ready) return
    setBusy(true)
    setError(null)
    try {
      await submitPasswordChange(current, next)
      onClose()
      toast.success("Đã đổi mật khẩu. Các thiết bị khác đã bị đăng xuất.")
    } catch (err) {
      setError(authErrorMessage(err, "password"))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <DialogHeader>
        <DialogTitle>Đổi mật khẩu</DialogTitle>
        <DialogDescription>Các thiết bị khác sẽ bị đăng xuất sau khi đổi.</DialogDescription>
      </DialogHeader>
      <FormError message={error} />
      <div className="space-y-2">
        <Label htmlFor="current-password">Mật khẩu hiện tại</Label>
        <Input id="current-password" type="password" autoComplete="current-password" autoFocus maxLength={128} value={current} onChange={(e) => setCurrent(e.target.value)} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="new-password">Mật khẩu mới</Label>
        <Input id="new-password" type="password" autoComplete="new-password" minLength={8} maxLength={128} value={next} onChange={(e) => setNext(e.target.value)} />
        <p className="text-xs text-muted-foreground">8 đến 128 ký tự, không dùng mật khẩu phổ biến.</p>
      </div>
      <div className="space-y-2">
        <Label htmlFor="confirm-password">Nhập lại mật khẩu mới</Label>
        <Input id="confirm-password" type="password" autoComplete="new-password" maxLength={128} aria-invalid={mismatch} value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        {mismatch ? <p className="text-xs text-destructive">Hai mật khẩu chưa khớp.</p> : null}
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose} disabled={busy}>
          Hủy
        </Button>
        <Button type="submit" disabled={busy || !ready}>
          {busy ? "Đang lưu…" : "Đổi mật khẩu"}
        </Button>
      </DialogFooter>
    </form>
  )
}
