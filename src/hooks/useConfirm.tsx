import * as React from "react"
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog"

type Text<T> = string | ((target: T) => string)

export interface ConfirmOptions<T> {
  title: Text<T>
  description?: Text<T>
  confirmLabel: Text<T>
  /** Replaces the confirm label while `pending`. */
  pendingLabel?: string
  /** Disables the confirm button, for a mutation that is still running. */
  pending?: boolean
  /** Keeps the dialog open after the click until the caller runs `close()`, e.g. in the mutation's `onSuccess`. */
  stayOpen?: boolean
  /** Rendered between the text and the buttons, e.g. an inline error. */
  error?: React.ReactNode
  onConfirm: (target: T) => void
}

const resolve = <T,>(text: Text<T> | undefined, target: T | null) =>
  typeof text === "function" ? (target === null ? "" : text(target)) : (text ?? "")

/**
 * State and markup of one confirm dialog over `AlertDialog`. `ask(target)` opens it, `close()` shuts it, and
 * `dialog(options)` renders it (put it once in the page's JSX). Without a target, `T` is `true`.
 */
export function useConfirm<T = true>() {
  const [target, setTarget] = React.useState<T | null>(null)
  const close = React.useCallback(() => setTarget(null), [])
  const ask = React.useCallback((next?: T) => setTarget(next === undefined ? (true as T) : next), [])

  const dialog = (o: ConfirmOptions<T>) => (
    <AlertDialog open={target !== null} onOpenChange={(open) => { if (!open) close() }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{resolve(o.title, target)}</AlertDialogTitle>
          {o.description !== undefined && <AlertDialogDescription>{resolve(o.description, target)}</AlertDialogDescription>}
        </AlertDialogHeader>
        {o.error}
        <AlertDialogFooter>
          <AlertDialogCancel>Huỷ</AlertDialogCancel>
          <AlertDialogAction
            disabled={o.pending}
            onClick={(e) => {
              e.preventDefault()
              if (target === null) return
              if (!o.stayOpen) close()
              o.onConfirm(target)
            }}
          >
            {o.pending && o.pendingLabel ? o.pendingLabel : resolve(o.confirmLabel, target)}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )

  return { target, ask, close, dialog }
}
