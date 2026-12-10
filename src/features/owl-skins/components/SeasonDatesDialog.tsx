import * as React from "react"
import { toast } from "sonner"
import { useMutation } from "@tanstack/react-query"
import { Button } from "@/components/ui/button"
import { DatePicker } from "@/components/ui/date-picker"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { OwlSkinsApi, type OwlSkin } from "../api"

/** "2027-01-30" → "30/01/2027" */
export const viDate = (iso?: string | null) => (iso ? iso.split("-").reverse().join("/") : "")

interface SeasonDatesDialogProps {
  skin: OwlSkin | null
  onOpenChange: (open: boolean) => void
  onSaved: () => void
}

/** The window in which finishing a lesson grants a season skin (inclusive, Vietnam time). */
export function SeasonDatesDialog({ skin, onOpenChange, onSaved }: SeasonDatesDialogProps) {
  const [from, setFrom] = React.useState("")
  const [to, setTo] = React.useState("")
  React.useEffect(() => {
    setFrom(skin?.seasonStartsOn ?? "")
    setTo(skin?.seasonEndsOn ?? "")
  }, [skin])

  const save = useMutation({
    mutationFn: () => OwlSkinsApi.update(skin!.code, { seasonStartsOn: from, seasonEndsOn: to }),
    onSuccess: () => {
      toast.success("Đã lưu ngày mùa", { description: `${skin!.name} · ${viDate(from)} – ${viDate(to)}` })
      onSaved()
      onOpenChange(false)
    },
  })
  const invalid = !!from && !!to && to < from

  return (
    <Dialog open={!!skin} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Ngày mùa · {skin?.name}</DialogTitle>
          <DialogDescription>Trong khoảng này, học viên học xong một bài sẽ nhận món. Tính cả ngày đầu và ngày cuối.</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label>Từ ngày</Label>
            <DatePicker value={from} onChange={setFrom} max={to || undefined} className="w-full" />
          </div>
          <div className="space-y-1.5">
            <Label>Đến hết ngày</Label>
            <DatePicker value={to} onChange={setTo} min={from || undefined} className="w-full" align="right" />
            {invalid ? <p className="text-xs text-destructive">Ngày kết thúc phải từ ngày bắt đầu trở đi.</p> : null}
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Huỷ</Button>
          <Button onClick={() => save.mutate()} disabled={!from || !to || invalid || save.isPending}>{save.isPending ? "Đang lưu…" : "Lưu ngày"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
