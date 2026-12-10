import * as React from "react"
import { ArrowDown, ArrowUp, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { CoursePicker } from "@/features/featured/components/CoursePicker"
import { moved, type FeaturedPath, type UpsertFeaturedPath } from "@/features/featured/api"

const MAX_COURSES = 12
const MAX_OUTCOMES = 5

interface PathDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** null → create */
  path: FeaturedPath | null
  saving: boolean
  onSave: (body: UpsertFeaturedPath) => void
}

type PickedCourse = { id: string; title: string }

export function PathDialog({ open, onOpenChange, path, saving, onSave }: PathDialogProps) {
  const [name, setName] = React.useState("")
  const [roleTitle, setRoleTitle] = React.useState("")
  const [months, setMonths] = React.useState("3")
  const [hours, setHours] = React.useState("5")
  const [active, setActive] = React.useState(true)
  const [courses, setCourses] = React.useState<PickedCourse[]>([])
  const [description, setDescription] = React.useState("")
  const [outcomes, setOutcomes] = React.useState<string[]>([])

  React.useEffect(() => {
    if (!open) return
    setName(path?.name ?? "")
    setRoleTitle(path?.roleTitle ?? "")
    setMonths(String(path?.estimatedMonths ?? 3))
    setHours(String(path?.hoursPerWeek ?? 5))
    setActive(path?.active ?? true)
    setCourses(path?.courses.map((c) => ({ id: c.id, title: c.title })) ?? [])
    setDescription(path?.description ?? "")
    setOutcomes(path?.outcomes?.length ? path.outcomes : [""])
  }, [open, path])

  const canSave = name.trim() && roleTitle.trim() && Number(months) > 0 && Number(hours) > 0 && courses.length > 0

  const move = (index: number, delta: -1 | 1) => {
    const order = moved(courses.map((c) => c.id), index, delta)
    if (order) setCourses(order.map((id) => courses.find((c) => c.id === id)!))
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (!canSave) return
            onSave({
              name: name.trim(),
              roleTitle: roleTitle.trim(),
              estimatedMonths: Number(months),
              hoursPerWeek: Number(hours),
              active,
              courseIds: courses.map((c) => c.id),
              description: description.trim(),
              outcomes: outcomes.map((o) => o.trim()).filter(Boolean),
            })
          }}
        >
          <DialogHeader>
            <DialogTitle>{path ? "Sửa lộ trình nổi bật" : "Thêm lộ trình nổi bật"}</DialogTitle>
            <DialogDescription>
              Hiện ở đầu trang Khám phá. Chỉ khoá đã xuất bản; thứ tự khoá là thứ tự học.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 py-4 sm:grid-cols-2">
            <label className="space-y-2">
              <span className="text-sm font-medium">Tên lộ trình</span>
              <Input value={name} maxLength={120} onChange={(e) => setName(e.target.value)} placeholder="Backend Java" required />
            </label>
            <label className="space-y-2">
              <span className="text-sm font-medium">Tên nghề hiển thị</span>
              <Input value={roleTitle} maxLength={120} onChange={(e) => setRoleTitle(e.target.value)} placeholder="Backend Developer" required />
            </label>
            <label className="space-y-2">
              <span className="text-sm font-medium">Thời gian ước tính (tháng)</span>
              <Input type="number" min={1} max={36} value={months} onChange={(e) => setMonths(e.target.value)} required />
            </label>
            <label className="space-y-2">
              <span className="text-sm font-medium">Giờ học mỗi tuần</span>
              <Input type="number" min={1} max={40} value={hours} onChange={(e) => setHours(e.target.value)} required />
            </label>
            <label className="space-y-2 sm:col-span-2">
              <span className="text-sm font-medium">Mô tả (tối đa 500 ký tự)</span>
              <textarea
                className="flex min-h-[72px] w-full rounded-md border border-input bg-card px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                maxLength={500}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Đi từ nền tảng lập trình tới một hệ thống đặt hàng chạy thật…"
              />
            </label>
            <div className="space-y-2 sm:col-span-2">
              <p className="text-sm font-medium">Học xong làm được gì (tối đa {MAX_OUTCOMES} dòng)</p>
              {outcomes.map((outcome, index) => (
                <div key={index} className="flex items-center gap-2">
                  <Input
                    value={outcome}
                    maxLength={120}
                    onChange={(e) => setOutcomes(outcomes.map((o, i) => (i === index ? e.target.value : o)))}
                    placeholder="Viết REST API với Spring Boot, xử lý lỗi chuẩn"
                  />
                  <Button type="button" size="icon" variant="ghost" aria-label="Bỏ dòng" onClick={() => setOutcomes(outcomes.filter((_, i) => i !== index))}>
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              ))}
              <Button type="button" variant="outline" size="sm" disabled={outcomes.length >= MAX_OUTCOMES} onClick={() => setOutcomes([...outcomes, ""])}>
                Thêm dòng
              </Button>
            </div>
            <label className="flex items-center gap-3 sm:col-span-2">
              <Switch checked={active} onCheckedChange={setActive} />
              <span className="text-sm">Đang hiển thị</span>
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <p className="text-sm font-medium">Khoá trong lộ trình ({courses.length}/{MAX_COURSES})</p>
              {courses.length === 0 && (
                <p className="rounded-md border border-dashed p-3 text-sm text-muted-foreground">Chưa có khoá nào. Thêm từ danh sách bên phải.</p>
              )}
              <ol className="space-y-1">
                {courses.map((course, index) => (
                  <li key={course.id} className="flex items-center gap-2 rounded-md border p-2 text-sm">
                    <span className="w-5 text-center font-mono text-xs text-muted-foreground">{index + 1}</span>
                    <span className="min-w-0 flex-1 truncate">{course.title}</span>
                    <Button type="button" size="icon" variant="ghost" aria-label="Lên" disabled={index === 0} onClick={() => move(index, -1)}>
                      <ArrowUp className="h-4 w-4" />
                    </Button>
                    <Button type="button" size="icon" variant="ghost" aria-label="Xuống" disabled={index === courses.length - 1} onClick={() => move(index, 1)}>
                      <ArrowDown className="h-4 w-4" />
                    </Button>
                    <Button type="button" size="icon" variant="ghost" aria-label="Bỏ khoá" onClick={() => setCourses(courses.filter((c) => c.id !== course.id))}>
                      <X className="h-4 w-4" />
                    </Button>
                  </li>
                ))}
              </ol>
            </div>
            <CoursePicker
              excludeIds={courses.map((c) => c.id)}
              disabled={courses.length >= MAX_COURSES}
              onPick={(course) => setCourses([...courses, { id: course.id, title: course.title }])}
            />
          </div>

          <DialogFooter className="mt-4">
            <Button type="submit" disabled={!canSave || saving}>
              {saving ? "Đang lưu..." : "Lưu lộ trình"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
