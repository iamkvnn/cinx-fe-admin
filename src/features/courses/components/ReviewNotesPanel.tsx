import * as React from "react"
import { Flag, Pencil, Plus, Trash, XCircle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { formatSecond, type ReviewNote, type ReviewNoteInput, type ReviewNoteTarget } from "../api/reviewNotes"

interface ReviewNotesPanelProps {
  courseTitle: string
  notes: ReviewNote[]
  loading: boolean
  saving: boolean
  rejecting: boolean
  onCreate: (input: ReviewNoteInput) => Promise<void>
  onUpdate: (note: ReviewNote, content: string) => Promise<void>
  onDelete: (note: ReviewNote) => Promise<void>
  onReject: (reason: string | undefined, noteIds: string[]) => void
}

const TARGET_LABELS: Record<Exclude<ReviewNoteTarget, "LESSON">, string> = {
  DESCRIPTION: "Mô tả khoá",
  COVER: "Ảnh bìa",
  PRICING: "Giá",
  OTHER: "Khác",
}

export function noteWhere(note: ReviewNote): string {
  if (note.target === "LESSON") {
    const where = [note.sectionTitle, note.lessonTitle].filter(Boolean).join(" · ") || "Bài học"
    return note.videoSecond != null ? `${where} · ${formatSecond(note.videoSecond)}` : where
  }
  return TARGET_LABELS[note.target]
}

/** The reviewer's draft notes for the instructor, and the rejection that sends them. */
export function ReviewNotesPanel({
  courseTitle, notes, loading, saving, rejecting, onCreate, onUpdate, onDelete, onReject,
}: ReviewNotesPanelProps) {
  const [generalTarget, setGeneralTarget] = React.useState<Exclude<ReviewNoteTarget, "LESSON"> | null>(null)
  const [generalText, setGeneralText] = React.useState("")
  const [editing, setEditing] = React.useState<{ id: string; text: string } | null>(null)
  const [confirmOpen, setConfirmOpen] = React.useState(false)
  const [message, setMessage] = React.useState("")

  const addGeneral = async () => {
    if (!generalTarget || !generalText.trim()) return
    await onCreate({ target: generalTarget, content: generalText.trim() })
    setGeneralText("")
    setGeneralTarget(null)
  }

  const canReject = notes.length > 0 || message.trim().length > 0

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-base">
          Góp ý cho giảng viên <span className="text-sm font-normal text-muted-foreground">{notes.length}</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 p-0">
        {loading ? (
          <div className="space-y-2 px-6 pb-4">
            <div className="h-12 animate-pulse rounded-md bg-muted" />
            <div className="h-12 animate-pulse rounded-md bg-muted" />
          </div>
        ) : notes.length === 0 ? (
          <p className="px-6 text-sm text-muted-foreground">Chưa có góp ý · di chuột vào một bài để góp ý</p>
        ) : (
          <ul className="divide-y">
            {notes.map((note) => (
              <li key={note.id} className="space-y-1 px-6 py-3">
                <div className="flex items-center gap-2 text-xs font-semibold">
                  <Flag className="h-3.5 w-3.5 text-red-600" />
                  {noteWhere(note)}
                  <span className="flex-1" />
                  <button type="button" aria-label="Sửa góp ý" onClick={() => setEditing({ id: note.id, text: note.content })}>
                    <Pencil className="h-3.5 w-3.5 text-muted-foreground" />
                  </button>
                  <button type="button" aria-label="Xoá góp ý" onClick={() => onDelete(note)}>
                    <Trash className="h-3.5 w-3.5 text-muted-foreground" />
                  </button>
                </div>
                {editing?.id === note.id ? (
                  <div className="space-y-2">
                    <textarea
                      className="min-h-[56px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                      value={editing.text}
                      onChange={(e) => setEditing({ id: note.id, text: e.target.value })}
                      maxLength={2000}
                    />
                    <div className="flex justify-end gap-2">
                      <Button variant="ghost" size="sm" onClick={() => setEditing(null)}>Huỷ</Button>
                      <Button size="sm" disabled={saving || !editing.text.trim()}
                              onClick={async () => { await onUpdate(note, editing.text.trim()); setEditing(null) }}>
                        Lưu
                      </Button>
                    </div>
                  </div>
                ) : (
                  <p className="text-sm">{note.content}</p>
                )}
              </li>
            ))}
          </ul>
        )}

        <div className="space-y-2 border-t px-6 pb-4 pt-3">
          {generalTarget ? (
            <div className="space-y-2">
              <div className="flex flex-wrap gap-1">
                {(Object.keys(TARGET_LABELS) as Exclude<ReviewNoteTarget, "LESSON">[]).map((target) => (
                  <Button key={target} size="sm" variant={target === generalTarget ? "default" : "outline"} onClick={() => setGeneralTarget(target)}>
                    {TARGET_LABELS[target]}
                  </Button>
                ))}
              </div>
              <textarea
                className="min-h-[56px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                value={generalText}
                onChange={(e) => setGeneralText(e.target.value)}
                placeholder="Điều giảng viên cần sửa"
                maxLength={2000}
              />
              <div className="flex justify-end gap-2">
                <Button variant="ghost" size="sm" onClick={() => setGeneralTarget(null)}>Huỷ</Button>
                <Button size="sm" onClick={addGeneral} disabled={saving || !generalText.trim()}>Lưu góp ý</Button>
              </div>
            </div>
          ) : (
            <button type="button" className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary" onClick={() => setGeneralTarget("DESCRIPTION")}>
              <Plus className="h-4 w-4" /> Góp ý cho mô tả, ảnh bìa, giá
            </button>
          )}
          <Button variant="destructive" className="w-full" onClick={() => setConfirmOpen(true)}>
            <XCircle className="mr-2 h-4 w-4" /> {notes.length > 0 ? `Từ chối và gửi ${notes.length} góp ý` : "Từ chối"}
          </Button>
          <p className="text-xs text-muted-foreground">Góp ý được lưu nháp khi bạn rời trang · chỉ gửi khi từ chối</p>
        </div>
      </CardContent>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Từ chối khoá “{courseTitle}”</DialogTitle>
            <DialogDescription>
              {notes.length > 0
                ? `Giảng viên nhận ${notes.length} góp ý dưới đây, mỗi góp ý mở đúng chỗ cần sửa trong trình soạn.`
                : "Chưa có góp ý theo vị trí, hãy nhập lời nhắn cho giảng viên."}
            </DialogDescription>
          </DialogHeader>
          {notes.length > 0 && (
            <ul className="max-h-60 divide-y overflow-auto rounded-md border">
              {notes.map((note) => (
                <li key={note.id} className="px-3 py-2 text-sm">
                  <div className="text-xs font-semibold">{noteWhere(note)}</div>
                  {note.content}
                </li>
              ))}
            </ul>
          )}
          <label className="text-xs font-semibold text-muted-foreground" htmlFor="reject-message">
            Lời nhắn chung{notes.length > 0 ? " (tuỳ chọn)" : ""}
          </label>
          <textarea
            id="reject-message"
            className="min-h-[72px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Ví dụ: sửa xong các điểm trên là khoá đủ điều kiện mở bán."
            maxLength={2000}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmOpen(false)}>Quay lại</Button>
            <Button variant="destructive" disabled={rejecting || !canReject}
                    onClick={() => onReject(message.trim() || undefined, notes.map((n) => n.id))}>
              {rejecting ? "Đang xử lý..." : "Xác nhận từ chối"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  )
}
