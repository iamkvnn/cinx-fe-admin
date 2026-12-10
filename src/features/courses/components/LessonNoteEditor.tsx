import * as React from "react"
import { Flag, Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { parseSecond, type ReviewNoteInput } from "../api/reviewNotes"

interface LessonNoteEditorProps {
  lessonId: string
  lessonTitle: string
  isVideo: boolean
  noteCount: number
  saving: boolean
  onSave: (input: ReviewNoteInput) => Promise<void>
}

/**
 * The "Góp ý" control on a lesson row while a course is reviewed: a trigger (visible on hover and on keyboard
 * focus), then an inline note under the row with an optional second for a video lesson.
 */
export function LessonNoteEditor({ lessonId, lessonTitle, isVideo, noteCount, saving, onSave }: LessonNoteEditorProps) {
  const [open, setOpen] = React.useState(false)
  const [content, setContent] = React.useState("")
  const [second, setSecond] = React.useState("")
  const [error, setError] = React.useState<string | null>(null)

  const save = async () => {
    const videoSecond = isVideo ? parseSecond(second) : undefined
    if (Number.isNaN(videoSecond)) {
      setError("Giây theo dạng mm:ss, ví dụ 03:10")
      return
    }
    if (!content.trim()) {
      setError("Nhập nội dung góp ý")
      return
    }
    try {
      await onSave({ target: "LESSON", lessonId, videoSecond, content: content.trim() })
      setContent("")
      setSecond("")
      setError(null)
      setOpen(false)
    } catch {
      setError("Chưa lưu được góp ý, thử lại")
    }
  }

  return (
    <>
      <span className="flex items-center gap-2">
        {noteCount > 0 && (
          <span className="inline-flex h-5 items-center gap-1 rounded-full bg-red-50 px-2 text-[11px] font-semibold text-red-600">
            <Flag className="h-3 w-3" /> {noteCount} góp ý
          </span>
        )}
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="inline-flex items-center gap-1 text-xs font-semibold text-primary opacity-0 focus-visible:opacity-100 group-hover/lesson:opacity-100"
          aria-expanded={open}
          aria-label={`Góp ý cho ${lessonTitle}`}
        >
          <Plus className="h-3.5 w-3.5" /> Góp ý
        </button>
      </span>
      {open && (
        <div className="basis-full rounded-md border border-primary p-3 ring-2 ring-primary/15" role="group" aria-label={`Góp ý cho ${lessonTitle}`}>
          <div className="mb-2 flex items-center gap-2 text-xs text-muted-foreground">
            <span className="font-semibold text-foreground">Góp ý cho {lessonTitle}</span>
            <span className="flex-1" />
            {isVideo && (
              <>
                Tại giây
                <Input value={second} onChange={(e) => setSecond(e.target.value)} placeholder="03:10" className="h-8 w-20" />
              </>
            )}
          </div>
          <textarea
            className="min-h-[64px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Điều giảng viên cần sửa ở bài này"
            maxLength={2000}
          />
          <div className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
            <span>{error ?? "Giảng viên thấy góp ý này ở đúng bài" + (isVideo ? ", mở thẳng tới giây đã ghi" : "")}</span>
            <span className="flex-1" />
            <Button variant="ghost" size="sm" onClick={() => setOpen(false)}>Huỷ</Button>
            <Button size="sm" onClick={save} disabled={saving}>Lưu góp ý</Button>
          </div>
        </div>
      )}
    </>
  )
}
