import * as React from "react"
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, GripVertical, Plus, Trash2, X } from "lucide-react"
import { useQueries } from "@tanstack/react-query"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { CoursePicker } from "@/features/featured/components/CoursePicker"
import { moved, type FeaturedPath, type UpsertFeaturedPath } from "@/features/featured/api"
import { CourseService } from "@/services/learningService"

const MAX_COURSES = 12
const MAX_OUTCOMES = 5
const STEPS = ["Thông tin", "Khóa học", "Bài học & phase"] as const

interface PathDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  path: FeaturedPath | null
  saving: boolean
  onSave: (body: UpsertFeaturedPath) => void
}

type Step = 0 | 1 | 2
type PickedCourse = { id: string; title: string }
type PickedLesson = { id: string; title: string; sectionTitle: string }
type OrderedLesson = PickedLesson & { courseId: string; key: string }
type PathPhase = { id: string; name: string }

const lessonKey = (courseId: string, lessonId: string) => JSON.stringify([courseId, lessonId])
const newPhaseId = () => `phase-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`

export function PathDialog({ open, onOpenChange, path, saving, onSave }: PathDialogProps) {
  const [step, setStep] = React.useState<Step>(0)
  const [draggedLessonKey, setDraggedLessonKey] = React.useState<string | null>(null)
  const [name, setName] = React.useState("")
  const [roleTitle, setRoleTitle] = React.useState("")
  const [months, setMonths] = React.useState("3")
  const [hours, setHours] = React.useState("5")
  const [active, setActive] = React.useState(true)
  const [courses, setCourses] = React.useState<PickedCourse[]>([])
  const [activeCourseId, setActiveCourseId] = React.useState<string | null>(null)
  const [selectedLessonIdsByCourse, setSelectedLessonIdsByCourse] = React.useState<Record<string, string[]>>({})
  const [orderedLessonKeys, setOrderedLessonKeys] = React.useState<string[]>([])
  const [phases, setPhases] = React.useState<PathPhase[]>([])
  const [phaseIdByLesson, setPhaseIdByLesson] = React.useState<Record<string, string>>({})
  const [phaseIdByCourse, setPhaseIdByCourse] = React.useState<Record<string, string>>({})
  const [description, setDescription] = React.useState("")
  const [outcomes, setOutcomes] = React.useState<string[]>([""])

  React.useEffect(() => {
    if (!open) return
    setStep(0)
    setDraggedLessonKey(null)
    setName(path?.name ?? "")
    setRoleTitle(path?.roleTitle ?? "")
    setMonths(String(path?.estimatedMonths ?? 3))
    setHours(String(path?.hoursPerWeek ?? 5))
    setActive(path?.active ?? true)
    const selectedCourses = path?.courses.map((course) => ({ id: course.id, title: course.title })) ?? []
    setCourses(selectedCourses)
    setActiveCourseId(selectedCourses[0]?.id ?? null)
    const items = [...(path?.items ?? [])].sort((a, b) => a.orderIndex - b.orderIndex)
    setSelectedLessonIdsByCourse(items.length ? Object.fromEntries(selectedCourses.map((course) => [
      course.id, items.filter((item) => item.courseId === course.id).map((item) => item.lessonId),
    ])) : {})
    setOrderedLessonKeys(items.map((item) => lessonKey(item.courseId, item.lessonId)))
    const defaultPhaseByCourse = new Map(selectedCourses.map((course) => [
      course.id,
      items.find((item) => item.courseId === course.id)?.phase?.trim() || course.title,
    ]))
    const phaseNames = [...new Set([
      ...items.map((item) => item.phase?.trim() || defaultPhaseByCourse.get(item.courseId) || "Nội dung học"),
      ...defaultPhaseByCourse.values(),
    ])]
    const initialPhases = phaseNames.map((phaseName, index) => ({ id: `initial-phase-${index}`, name: phaseName }))
    const phaseIdByName = new Map(initialPhases.map((phase) => [phase.name, phase.id]))
    setPhases(initialPhases)
    setPhaseIdByLesson(Object.fromEntries(items.map((item) => {
      const phaseName = item.phase?.trim() || defaultPhaseByCourse.get(item.courseId) || "Nội dung học"
      return [lessonKey(item.courseId, item.lessonId), phaseIdByName.get(phaseName)!]
    })))
    setPhaseIdByCourse(Object.fromEntries(selectedCourses.map((course) => [
      course.id, phaseIdByName.get(defaultPhaseByCourse.get(course.id)!)!,
    ])))
    setDescription(path?.description ?? "")
    setOutcomes(path?.outcomes?.length ? path.outcomes : [""])
  }, [open, path])

  React.useEffect(() => {
    if (!courses.some((course) => course.id === activeCourseId)) setActiveCourseId(courses[0]?.id ?? null)
  }, [activeCourseId, courses])

  const curriculumQueries = useQueries({
    queries: courses.map((course) => ({
      queryKey: ["featured-path-curriculum", course.id],
      queryFn: async () => (await CourseService.getReadableCurriculum({ id: course.id }, { skipToast: true })).data?.sections ?? [],
      enabled: open,
    })),
  })
  const lessonsByCourse = new Map<string, PickedLesson[]>(courses.map((course, index) => [
    course.id,
    (curriculumQueries[index]?.data ?? []).flatMap((section) => (section.lessons ?? []).flatMap((lesson) =>
      lesson.id ? [{ id: lesson.id, title: lesson.title ?? "Bài học", sectionTitle: section.title ?? "" }] : [])),
  ]))
  const effectiveSelection = (courseId: string) => {
    const available = lessonsByCourse.get(courseId) ?? []
    const selected = selectedLessonIdsByCourse[courseId]
    return selected ? available.filter((lesson) => selected.includes(lesson.id)).map((lesson) => lesson.id) : available.map((lesson) => lesson.id)
  }
  const curriculumsLoaded = curriculumQueries.every((query) => !query.isLoading && !query.isError)
  const curriculumError = curriculumQueries.some((query) => query.isError)
  const hasAvailableLessonPerCourse = courses.every((course) => (lessonsByCourse.get(course.id)?.length ?? 0) > 0)
  const hasLessonPerCourse = courses.every((course) => effectiveSelection(course.id).length > 0)
  const availableSelectedItems: OrderedLesson[] = courses.flatMap((course) => {
    const selected = new Set(effectiveSelection(course.id))
    return (lessonsByCourse.get(course.id) ?? []).filter((lesson) => selected.has(lesson.id)).map((lesson) => ({
      ...lesson,
      courseId: course.id,
      key: lessonKey(course.id, lesson.id),
    }))
  })
  const availableByKey = new Map(availableSelectedItems.map((item) => [item.key, item]))
  const orderedItems = [
    ...orderedLessonKeys.flatMap((key) => availableByKey.has(key) ? [availableByKey.get(key)!] : []),
    ...availableSelectedItems.filter((item) => !orderedLessonKeys.includes(item.key)),
  ]
  const phaseIdFor = (item: OrderedLesson) =>
    phaseIdByLesson[item.key] || phaseIdByCourse[item.courseId] || phases[0]?.id || ""
  const phaseFor = (item: OrderedLesson) =>
    phases.find((phase) => phase.id === phaseIdFor(item))?.name || courses.find((course) => course.id === item.courseId)?.title || "Nội dung học"
  const phaseGroups = phases.map((phase) => ({
    ...phase,
    items: orderedItems.filter((item) => phaseIdFor(item) === phase.id),
  }))
  const orderedPhaseItems = phaseGroups.flatMap((group) => group.items)
  const normalizedPhaseNames = phases.map((phase) => phase.name.trim().toLocaleLowerCase())
  const phaseNamesValid = normalizedPhaseNames.every(Boolean) && new Set(normalizedPhaseNames).size === normalizedPhaseNames.length
  const phaseGroupsReady = phases.length > 0 && phaseNamesValid && phaseGroups.every((group) => group.items.length > 0)
  const phaseProblem = !phaseNamesValid
    ? "Mỗi phase cần có tên riêng, không để trống hoặc trùng tên."
    : phaseGroups.some((group) => group.items.length === 0)
      ? "Gán ít nhất một bài vào mỗi phase hoặc xóa phase đang trống."
      : null

  const basicsReady = Boolean(name.trim() && roleTitle.trim() && Number(months) > 0 && Number(hours) > 0)
  const coursesReady = courses.length > 0 && curriculumsLoaded && hasAvailableLessonPerCourse
  const canSave = basicsReady && coursesReady && hasLessonPerCourse && phaseGroupsReady
  const stepReady = step === 0 ? basicsReady : step === 1 ? coursesReady : canSave

  const moveCourse = (index: number, delta: -1 | 1) => {
    const order = moved(courses.map((course) => course.id), index, delta)
    if (!order) return
    const nextCourses = order.map((id) => courses.find((course) => course.id === id)!)
    setCourses(nextCourses)
    setOrderedLessonKeys(nextCourses.flatMap((course) => orderedPhaseItems.filter((item) => item.courseId === course.id).map((item) => item.key)))
  }

  const moveLesson = (index: number, delta: -1 | 1) => {
    const order = moved(orderedPhaseItems.map((item) => item.key), index, delta)
    const item = orderedPhaseItems[index]
    const target = orderedPhaseItems[index + delta]
    if (order) setOrderedLessonKeys(order)
    if (item && target && phaseIdFor(item) !== phaseIdFor(target)) {
      setPhaseIdByLesson((value) => ({ ...value, [item.key]: phaseIdFor(target) }))
    }
  }

  const moveLessonTo = (fromKey: string, toKey: string, insertAfter: boolean) => {
    const order = orderedPhaseItems.map((item) => item.key)
    const fromIndex = order.indexOf(fromKey)
    const toIndex = order.indexOf(toKey)
    if (fromIndex < 0 || toIndex < 0 || fromIndex === toIndex) return
    const [movingKey] = order.splice(fromIndex, 1)
    const targetIndex = order.indexOf(toKey)
    order.splice(targetIndex + (insertAfter ? 1 : 0), 0, movingKey)
    setOrderedLessonKeys(order)
    const targetItem = orderedPhaseItems.find((item) => item.key === toKey)
    if (targetItem) setPhaseIdByLesson((value) => ({ ...value, [fromKey]: phaseIdFor(targetItem) }))
  }

  const addPhase = () => {
    let suffix = phases.length + 1
    let phaseName = `Phase ${suffix}`
    while (phases.some((phase) => phase.name.trim().toLocaleLowerCase() === phaseName.toLocaleLowerCase())) {
      suffix += 1
      phaseName = `Phase ${suffix}`
    }
    setPhases((value) => [...value, { id: newPhaseId(), name: phaseName }])
  }

  const movePhase = (index: number, delta: -1 | 1) => {
    const order = moved(phases.map((phase) => phase.id), index, delta)
    if (order) setPhases(order.map((id) => phases.find((phase) => phase.id === id)!))
  }

  const deletePhase = (phaseId: string) => {
    if (phases.length <= 1) return
    const index = phases.findIndex((phase) => phase.id === phaseId)
    if (index < 0) return
    const targetId = phases[index > 0 ? index - 1 : index + 1].id
    setPhaseIdByLesson((value) => Object.fromEntries(Object.entries(value).map(([key, id]) => [key, id === phaseId ? targetId : id])))
    setPhaseIdByCourse((value) => Object.fromEntries(Object.entries(value).map(([key, id]) => [key, id === phaseId ? targetId : id])))
    setPhases((value) => value.filter((phase) => phase.id !== phaseId))
  }

  const deleteLesson = (item: OrderedLesson) => {
    const selectedIds = effectiveSelection(item.courseId).filter((lessonId) => lessonId !== item.id)
    setSelectedLessonIdsByCourse((value) => ({ ...value, [item.courseId]: selectedIds }))
    setOrderedLessonKeys((value) => value.filter((key) => key !== item.key))
    setPhaseIdByLesson((value) => { const next = { ...value }; delete next[item.key]; return next })
  }

  const removeCourse = (courseId: string) => {
    setCourses((value) => value.filter((course) => course.id !== courseId))
    setSelectedLessonIdsByCourse((value) => { const next = { ...value }; delete next[courseId]; return next })
    setPhaseIdByCourse((value) => { const next = { ...value }; delete next[courseId]; return next })
    setPhaseIdByLesson((value) => Object.fromEntries(Object.entries(value).filter(([key]) => JSON.parse(key)[0] !== courseId)))
    setOrderedLessonKeys((value) => value.filter((key) => JSON.parse(key)[0] !== courseId))
  }

  const save = () => {
    if (!canSave || saving) return
    onSave({
      name: name.trim(),
      roleTitle: roleTitle.trim(),
      estimatedMonths: Number(months),
      hoursPerWeek: Number(hours),
      active,
      courseIds: courses.map((course) => course.id),
      items: orderedPhaseItems.map((item, orderIndex) => ({
        courseId: item.courseId,
        lessonId: item.id,
        orderIndex,
        phase: phaseFor(item),
      })),
      description: description.trim(),
      outcomes: outcomes.map((outcome) => outcome.trim()).filter(Boolean),
    })
  }

  const activeCourse = courses.find((course) => course.id === activeCourseId) ?? null
  const activeCourseIndex = activeCourse ? courses.findIndex((course) => course.id === activeCourse.id) : -1
  const activeLessons = activeCourse ? lessonsByCourse.get(activeCourse.id) ?? [] : []
  const activeSelected = new Set(activeCourse ? effectiveSelection(activeCourse.id) : [])
  const activeQuery = activeCourseIndex >= 0 ? curriculumQueries[activeCourseIndex] : undefined
  const lessonGroups = activeLessons.reduce<Map<string, PickedLesson[]>>((groups, lesson) => {
    const section = lesson.sectionTitle || "Nội dung khác"
    groups.set(section, [...(groups.get(section) ?? []), lesson])
    return groups
  }, new Map())

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex h-[min(92vh,900px)] max-h-[92vh] flex-col gap-4 overflow-hidden sm:max-w-6xl">
        <DialogHeader className="shrink-0 pr-10">
          <DialogTitle>{path ? "Sửa lộ trình nổi bật" : "Thêm lộ trình nổi bật"}</DialogTitle>
          <DialogDescription>Thiết lập thông tin, chọn khóa học, rồi xếp các bài vào lộ trình dành cho học viên.</DialogDescription>
        </DialogHeader>

        <nav aria-label="Các bước tạo lộ trình" className="grid shrink-0 grid-cols-3 gap-2">
          {STEPS.map((label, index) => {
            const stepIndex = index as Step
            const isCurrent = step === stepIndex
            const canOpen = stepIndex <= step || (stepIndex === step + 1 && stepReady)
            return (
              <button
                key={label}
                type="button"
                disabled={!canOpen}
                aria-current={isCurrent ? "step" : undefined}
                onClick={() => setStep(stepIndex)}
                className={`flex min-w-0 items-center gap-2 rounded-xl border px-3 py-2 text-left text-sm transition ${
                  isCurrent ? "border-primary bg-primary/5 text-foreground" : canOpen ? "hover:bg-muted" : "opacity-50"
                }`}
              >
                <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                  isCurrent ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
                }`}>{index + 1}</span>
                <span className="truncate font-medium">{label}</span>
              </button>
            )
          })}
        </nav>

        <div className="min-h-0 flex-1 overflow-y-auto pr-1">
          {step === 0 && (
            <div className="space-y-5 pb-2">
              <section className="rounded-2xl border bg-card p-4 sm:p-5">
                <div className="mb-4">
                  <h3 className="font-semibold">Thông tin lộ trình</h3>
                  <p className="mt-1 text-sm text-muted-foreground">Thông tin này giúp học viên hiểu mục tiêu và nhịp học.</p>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="space-y-1.5">
                    <span className="text-sm font-medium">Tên lộ trình</span>
                    <Input value={name} maxLength={120} onChange={(event) => setName(event.target.value)} placeholder="Fullstack React + Spring Boot" />
                  </label>
                  <label className="space-y-1.5">
                    <span className="text-sm font-medium">Nghề nghiệp hướng tới</span>
                    <Input value={roleTitle} maxLength={120} onChange={(event) => setRoleTitle(event.target.value)} placeholder="Fullstack Developer" />
                  </label>
                  <label className="space-y-1.5">
                    <span className="text-sm font-medium">Thời lượng dự kiến (tháng)</span>
                    <Input type="number" min={1} max={36} value={months} onChange={(event) => setMonths(event.target.value)} />
                  </label>
                  <label className="space-y-1.5">
                    <span className="text-sm font-medium">Giờ học mỗi tuần</span>
                    <Input type="number" min={1} max={40} value={hours} onChange={(event) => setHours(event.target.value)} />
                  </label>
                  <label className="space-y-1.5 sm:col-span-2">
                    <span className="text-sm font-medium">Mô tả <span className="font-normal text-muted-foreground">· tối đa 500 ký tự</span></span>
                    <textarea
                      className="flex min-h-24 w-full rounded-xl border border-input bg-background px-3 py-2.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      maxLength={500}
                      value={description}
                      onChange={(event) => setDescription(event.target.value)}
                      placeholder="Nêu ngắn gọn học viên sẽ đi từ đâu đến đâu trong lộ trình."
                    />
                  </label>
                </div>
              </section>

              <section className="rounded-2xl border bg-card p-4 sm:p-5">
                <div className="mb-3">
                  <h3 className="font-semibold">Sau lộ trình, học viên có thể</h3>
                  <p className="mt-1 text-sm text-muted-foreground">Viết tối đa {MAX_OUTCOMES} kết quả cụ thể.</p>
                </div>
                <div className="space-y-2">
                  {outcomes.map((outcome, index) => (
                    <div key={index} className="flex items-center gap-2">
                      <span className="w-6 shrink-0 text-center text-xs text-muted-foreground">{index + 1}</span>
                      <Input
                        value={outcome}
                        maxLength={120}
                        onChange={(event) => setOutcomes(outcomes.map((item, i) => i === index ? event.target.value : item))}
                        placeholder="Ví dụ: xây API và giao diện có thể đưa vào vận hành"
                      />
                      <Button type="button" size="icon" variant="ghost" aria-label="Xóa kết quả" disabled={outcomes.length === 1} onClick={() => setOutcomes(outcomes.filter((_, i) => i !== index))}>
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
                  <Button type="button" size="sm" variant="outline" disabled={outcomes.length >= MAX_OUTCOMES} onClick={() => setOutcomes([...outcomes, ""])}>
                    <Plus className="mr-1 h-4 w-4" /> Thêm kết quả
                  </Button>
                </div>
              </section>

              <div className="flex items-center justify-between rounded-xl border px-4 py-3">
                <div>
                  <p className="text-sm font-medium">Hiển thị với học viên</p>
                  <p className="text-xs text-muted-foreground">Có thể lưu bản nháp bằng cách tắt tùy chọn này.</p>
                </div>
                <Switch checked={active} onCheckedChange={setActive} />
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="grid gap-4 pb-2 lg:grid-cols-[minmax(0,1.05fr)_minmax(320px,0.95fr)]">
              <section className="min-w-0 rounded-2xl border bg-card p-4 sm:p-5">
                <div className="mb-4 flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-semibold">Khóa trong lộ trình</h3>
                    <p className="mt-1 text-sm text-muted-foreground">Xếp khóa theo thứ tự học viên nên học.</p>
                  </div>
                  <span className="shrink-0 rounded-full bg-muted px-2.5 py-1 text-xs font-medium">{courses.length}/{MAX_COURSES}</span>
                </div>
                {courses.length === 0 ? (
                  <div className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
                    Chưa chọn khóa học. Tìm khóa đã xuất bản ở bên phải.
                  </div>
                ) : (
                  <ol className="space-y-2">
                    {courses.map((course, index) => {
                      const query = curriculumQueries[index]
                      const lessonCount = lessonsByCourse.get(course.id)?.length ?? 0
                      return (
                        <li key={course.id} className="flex items-center gap-3 rounded-xl border p-3">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-muted text-xs font-semibold">{index + 1}</span>
                          <div className="min-w-0 flex-1">
                            <p className="line-clamp-2 text-sm font-medium">{course.title}</p>
                            <p className="mt-1 text-xs text-muted-foreground">
                              {query?.isLoading ? "Đang tải chương trình…" : query?.isError ? "Không tải được chương trình" : `${lessonCount} bài học xuất bản`}
                            </p>
                          </div>
                          <div className="flex shrink-0 items-center">
                            <Button type="button" size="icon" variant="ghost" aria-label="Đưa khóa lên" disabled={index === 0} onClick={() => moveCourse(index, -1)}>
                              <ArrowUp className="h-4 w-4" />
                            </Button>
                            <Button type="button" size="icon" variant="ghost" aria-label="Đưa khóa xuống" disabled={index === courses.length - 1} onClick={() => moveCourse(index, 1)}>
                              <ArrowDown className="h-4 w-4" />
                            </Button>
                            <Button type="button" size="icon" variant="ghost" aria-label="Bỏ khóa khỏi lộ trình" onClick={() => removeCourse(course.id)}>
                              <X className="h-4 w-4" />
                            </Button>
                          </div>
                        </li>
                      )
                    })}
                  </ol>
                )}
                {courses.length > 0 && courses.length < MAX_COURSES && (
                  <p className="mt-3 text-xs text-muted-foreground">Dùng mũi tên để đổi thứ tự; các bài sẽ theo nhóm khóa khi sang bước tiếp theo.</p>
                )}
                {curriculumError && (
                  <div role="alert" className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-destructive/30 bg-destructive/5 px-3 py-2.5 text-sm">
                    <span>Không tải được chương trình của một hoặc nhiều khóa. Tải lại trước khi tiếp tục.</span>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={curriculumQueries.some((query) => query.isFetching)}
                      onClick={() => void Promise.all(curriculumQueries.filter((query) => query.isError).map((query) => query.refetch()))}
                    >
                      Tải lại
                    </Button>
                  </div>
                )}
                {curriculumsLoaded && courses.some((course) => (lessonsByCourse.get(course.id)?.length ?? 0) === 0) && (
                  <p role="alert" className="mt-3 rounded-xl border border-amber-500/30 bg-amber-500/5 px-3 py-2.5 text-sm text-amber-900 dark:text-amber-200">
                    Một số khóa chưa có bài học đã xuất bản. Hãy bỏ khóa đó hoặc xuất bản bài học rồi thử lại.
                  </p>
                )}
              </section>

              <section className="min-w-0 rounded-2xl border bg-card p-4 sm:p-5">
                <div className="mb-4">
                  <h3 className="font-semibold">Thêm khóa học</h3>
                  <p className="mt-1 text-sm text-muted-foreground">Chỉ chọn được khóa đã xuất bản.</p>
                </div>
                <CoursePicker
                  excludeIds={courses.map((course) => course.id)}
                  disabled={courses.length >= MAX_COURSES}
                  onPick={(course) => {
                    setCourses((value) => [...value, { id: course.id, title: course.title }])
                    const existingPhase = phases.find((phase) => phase.name.trim().toLocaleLowerCase() === course.title.trim().toLocaleLowerCase())
                    const coursePhase = existingPhase ?? { id: newPhaseId(), name: course.title }
                    if (!existingPhase) setPhases((value) => [...value, coursePhase])
                    setPhaseIdByCourse((value) => ({ ...value, [course.id]: coursePhase.id }))
                    setActiveCourseId(course.id)
                  }}
                />
              </section>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4 pb-2">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-muted/50 px-4 py-3">
                <div>
                  <p className="text-sm font-semibold">Chọn bài và xếp thành phase</p>
                  <p className="mt-1 text-xs text-muted-foreground">Mỗi khóa cần ít nhất một bài; thứ tự bên phải là thứ tự học viên nhìn thấy.</p>
                </div>
                <span className="rounded-full border bg-background px-3 py-1.5 text-xs font-medium">{orderedItems.length} bài · {phases.length} phase · {courses.length} khóa</span>
              </div>

              {courses.length > 0 && curriculumsLoaded ? (
                <div className="grid min-h-0 gap-4 lg:grid-cols-2">
                  <section className="min-w-0 rounded-2xl border bg-card p-4 sm:p-5">
                    <div className="mb-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="font-semibold">Bài học theo khóa</h3>
                        <p className="mt-1 text-xs text-muted-foreground">Bỏ chọn bài không cần đưa vào lộ trình.</p>
                      </div>
                    </div>
                    <div className="mb-3 flex gap-2 overflow-x-auto pb-1">
                      {courses.map((course, index) => {
                        const selectedCount = effectiveSelection(course.id).length
                        const count = lessonsByCourse.get(course.id)?.length ?? 0
                        const selected = course.id === activeCourse?.id
                        return (
                          <button
                            key={course.id}
                            type="button"
                            onClick={() => setActiveCourseId(course.id)}
                            className={`min-w-36 max-w-52 rounded-xl border px-3 py-2 text-left transition ${selected ? "border-primary bg-primary/5" : "hover:bg-muted"}`}
                          >
                            <span className="block truncate text-xs font-medium">{index + 1}. {course.title}</span>
                            <span className="mt-1 block text-[11px] text-muted-foreground">{selectedCount}/{count} bài được chọn</span>
                          </button>
                        )
                      })}
                    </div>

                    {activeCourse && (
                      <>
                        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b pb-3">
                          <div className="min-w-0 flex-1">
                            <label className="mb-1 block text-xs font-medium text-muted-foreground">Phase mặc định cho khóa này</label>
                            <select
                              aria-label={`Phase mặc định cho ${activeCourse.title}`}
                              className="h-9 w-full rounded-lg border border-input bg-background px-3 text-sm"
                              value={phaseIdByCourse[activeCourse.id] ?? ""}
                              onChange={(event) => setPhaseIdByCourse((value) => ({ ...value, [activeCourse.id]: event.target.value }))}
                            >
                              {phases.map((phase) => <option key={phase.id} value={phase.id}>{phase.name || "Phase chưa đặt tên"}</option>)}
                            </select>
                          </div>
                          <div className="flex gap-2 self-end">
                            <Button type="button" size="sm" variant="outline" onClick={() => setSelectedLessonIdsByCourse((value) => ({ ...value, [activeCourse.id]: activeLessons.map((lesson) => lesson.id) }))}>
                              Chọn tất cả
                            </Button>
                            <Button type="button" size="sm" variant="outline" onClick={() => setSelectedLessonIdsByCourse((value) => ({ ...value, [activeCourse.id]: [] }))}>
                              Bỏ chọn
                            </Button>
                          </div>
                        </div>

                        <div className="max-h-[min(48vh,460px)] space-y-4 overflow-y-auto pr-1">
                          {[...lessonGroups.entries()].map(([sectionTitle, lessons]) => (
                            <fieldset key={sectionTitle} className="space-y-1.5">
                              <legend className="sticky top-0 z-10 w-full rounded-md bg-muted px-2 py-1.5 text-xs font-semibold">{sectionTitle}</legend>
                              {lessons.map((lesson) => {
                                const selected = activeSelected.has(lesson.id)
                                return (
                                  <label key={lesson.id} className="flex cursor-pointer items-start gap-3 rounded-xl border border-transparent px-3 py-2.5 hover:border-border hover:bg-muted/50">
                                    <input
                                      type="checkbox"
                                      checked={selected}
                                      className="mt-1 h-4 w-4 accent-primary"
                                      onChange={() => {
                                        const next = new Set(activeSelected)
                                        if (selected) next.delete(lesson.id)
                                        else next.add(lesson.id)
                                        const key = lessonKey(activeCourse.id, lesson.id)
                                        if (selected) setOrderedLessonKeys((value) => value.filter((item) => item !== key))
                                        else setOrderedLessonKeys((value) => value.includes(key) ? value : [...value, key])
                                        setSelectedLessonIdsByCourse((value) => ({
                                          ...value,
                                          [activeCourse.id]: activeLessons.filter((item) => next.has(item.id)).map((item) => item.id),
                                        }))
                                      }}
                                    />
                                    <span className="min-w-0 flex-1">
                                      <span className="block text-sm font-medium">{lesson.title}</span>
                                      <span className="mt-0.5 block text-xs text-muted-foreground">{activeCourse.title}</span>
                                    </span>
                                  </label>
                                )
                              })}
                            </fieldset>
                          ))}
                        </div>
                        {effectiveSelection(activeCourse.id).length > 0 && (
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            className="mt-2"
                            onClick={() => {
                              const phaseId = phaseIdByCourse[activeCourse.id]
                              if (phaseId) setPhaseIdByLesson((value) => ({
                                ...value,
                                ...Object.fromEntries(effectiveSelection(activeCourse.id).map((lessonId) => [
                                  lessonKey(activeCourse.id, lessonId), phaseId,
                                ])),
                              }))
                            }}
                          >
                            Áp dụng phase này cho {effectiveSelection(activeCourse.id).length} bài
                          </Button>
                        )}
                      </>
                    )}
                    {activeQuery?.isError && <p className="mt-3 text-sm text-destructive">Không tải được chương trình khóa học.</p>}
                  </section>

                  <section className="min-w-0 rounded-2xl border bg-card p-4 sm:p-5">
                    <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h3 className="font-semibold">Thứ tự bài và phase</h3>
                        <p className="mt-1 text-xs text-muted-foreground">Đổi tên phase ở tiêu đề, kéo bài giữa các nhóm hoặc dùng mũi tên để sắp xếp.</p>
                      </div>
                      <Button type="button" size="sm" variant="outline" onClick={addPhase}>
                        <Plus className="mr-1 h-4 w-4" /> Thêm phase
                      </Button>
                    </div>
                    {phaseProblem && <p role="alert" className="mb-3 rounded-lg border border-amber-500/30 bg-amber-500/5 px-3 py-2 text-xs text-amber-900 dark:text-amber-200">{phaseProblem}</p>}
                    <div className="max-h-[min(58vh,560px)] space-y-2 overflow-y-auto pr-1">
                      {phaseGroups.map((group, groupIndex) => (
                        <section key={group.id} className="overflow-hidden rounded-xl border bg-card">
                          <div className="flex flex-wrap items-center gap-2 border-b bg-muted/40 px-3 py-2">
                            <span className="shrink-0 rounded-md bg-background px-2 py-1 text-[11px] font-semibold text-muted-foreground">Phase {groupIndex + 1}</span>
                            <Input
                              className="h-8 min-w-32 flex-1 border-transparent bg-transparent px-2 font-semibold shadow-none focus-visible:border-input focus-visible:bg-background"
                              value={group.name}
                              maxLength={120}
                              aria-label={`Tên phase ${groupIndex + 1}`}
                              onChange={(event) => setPhases((value) => value.map((phase) => phase.id === group.id ? { ...phase, name: event.target.value } : phase))}
                            />
                            <span className="shrink-0 text-xs text-muted-foreground">{group.items.length} bài</span>
                            <div className="flex shrink-0 items-center">
                              <Button type="button" size="icon" variant="ghost" className="h-8 w-8" aria-label={`Đưa phase ${groupIndex + 1} lên`} disabled={groupIndex === 0} onClick={() => movePhase(groupIndex, -1)}>
                                <ArrowUp className="h-4 w-4" />
                              </Button>
                              <Button type="button" size="icon" variant="ghost" className="h-8 w-8" aria-label={`Đưa phase ${groupIndex + 1} xuống`} disabled={groupIndex === phaseGroups.length - 1} onClick={() => movePhase(groupIndex, 1)}>
                                <ArrowDown className="h-4 w-4" />
                              </Button>
                              <Button type="button" size="icon" variant="ghost" className="h-8 w-8 text-destructive hover:text-destructive" aria-label={`Xóa phase ${groupIndex + 1}`} title={groupIndex > 0 ? "Xóa phase và chuyển bài sang phase liền trước" : "Xóa phase và chuyển bài sang phase tiếp theo"} disabled={phaseGroups.length <= 1} onClick={() => deletePhase(group.id)}>
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </div>
                          <div className="space-y-2 p-2">
                            {group.items.length === 0 ? (
                              <p className="rounded-lg border border-dashed px-3 py-4 text-center text-xs text-muted-foreground">Phase này đang trống. Chọn phase ở menu của một bài để chuyển bài vào đây.</p>
                            ) : group.items.map((item) => {
                              const index = orderedPhaseItems.findIndex((ordered) => ordered.key === item.key)
                              return (
                                <div
                                  key={item.key}
                                  onDragOver={(event) => {
                                    event.preventDefault()
                                    event.dataTransfer.dropEffect = "move"
                                  }}
                                  onDrop={(event) => {
                                    event.preventDefault()
                                    const fromKey = event.dataTransfer.getData("text/plain") || draggedLessonKey
                                    const rect = event.currentTarget.getBoundingClientRect()
                                    const insertAfter = event.clientY > rect.top + rect.height / 2
                                    if (fromKey) moveLessonTo(fromKey, item.key, insertAfter)
                                    setDraggedLessonKey(null)
                                  }}
                                  className={`grid grid-cols-[2.25rem_minmax(0,1fr)] gap-2 rounded-lg border p-2.5 transition-colors ${draggedLessonKey === item.key ? "border-primary/50 bg-primary/5 opacity-60" : "bg-background"}`}
                                >
                                  <div className="flex flex-col items-center">
                                    <span className="mb-1 flex h-6 w-6 items-center justify-center rounded-full bg-muted text-[11px] font-semibold">{index + 1}</span>
                                    <button
                                      type="button"
                                      draggable
                                      aria-label={`Kéo để sắp xếp: ${item.title}`}
                                      title="Kéo để sắp xếp"
                                      onDragStart={(event) => {
                                        event.dataTransfer.effectAllowed = "move"
                                        event.dataTransfer.setData("text/plain", item.key)
                                        setDraggedLessonKey(item.key)
                                      }}
                                      onDragEnd={() => setDraggedLessonKey(null)}
                                      className="flex h-7 w-7 cursor-grab items-center justify-center rounded-md text-muted-foreground hover:bg-muted active:cursor-grabbing"
                                    >
                                      <GripVertical className="h-4 w-4" />
                                    </button>
                                    <Button type="button" size="icon" variant="ghost" className="h-7 w-7" aria-label="Đưa bài lên" disabled={index === 0} onClick={() => moveLesson(index, -1)}>
                                      <ArrowUp className="h-3.5 w-3.5" />
                                    </Button>
                                    <Button type="button" size="icon" variant="ghost" className="h-7 w-7" aria-label="Đưa bài xuống" disabled={index === orderedPhaseItems.length - 1} onClick={() => moveLesson(index, 1)}>
                                      <ArrowDown className="h-3.5 w-3.5" />
                                    </Button>
                                  </div>
                                  <div className="min-w-0 space-y-1.5">
                                    <p className="line-clamp-2 text-sm font-medium">{item.title}</p>
                                    <p className="truncate text-xs text-muted-foreground">{courses.find((course) => course.id === item.courseId)?.title}</p>
                                    <div className="flex items-center gap-2">
                                      <select
                                        className="h-8 min-w-0 flex-1 rounded-full border-0 bg-muted px-3 text-xs"
                                        value={phaseIdFor(item)}
                                        aria-label={`Phase của ${item.title}`}
                                        onChange={(event) => setPhaseIdByLesson((value) => ({ ...value, [item.key]: event.target.value }))}
                                      >
                                        {phases.map((phase) => <option key={phase.id} value={phase.id}>{phase.name || "Phase chưa đặt tên"}</option>)}
                                      </select>
                                      <Button type="button" size="icon" variant="ghost" className="h-8 w-8 shrink-0 text-destructive hover:text-destructive" aria-label={`Xóa bài ${item.title} khỏi lộ trình`} title="Xóa bài khỏi lộ trình" onClick={() => deleteLesson(item)}>
                                        <Trash2 className="h-4 w-4" />
                                      </Button>
                                    </div>
                                  </div>
                                </div>
                              )
                            })}
                          </div>
                        </section>
                      ))}
                      {orderedItems.length === 0 && <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">Chọn bài ở khung bên trái để xếp vào lộ trình.</p>}
                    </div>
                  </section>
                </div>
              ) : (
                <div className="rounded-2xl border border-dashed p-8 text-center text-sm text-muted-foreground">
                  {curriculumError ? "Không tải được chương trình của một khóa. Hãy quay lại bước Khóa học để kiểm tra." : "Đang tải chương trình khóa học…"}
                </div>
              )}
              {!hasLessonPerCourse && courses.length > 0 && curriculumsLoaded && (
                <p className="text-sm text-destructive">Mỗi khóa cần có ít nhất một bài được chọn trước khi lưu.</p>
              )}
            </div>
          )}
        </div>

        <DialogFooter className="mt-0 shrink-0 items-center justify-between border-t bg-popover pt-4 sm:flex-row">
          <div className="text-xs text-muted-foreground">
            {step === 0 ? "Bước 1/3 · Thông tin lộ trình" : step === 1 ? `Bước 2/3 · ${courses.length} khóa học` : `Bước 3/3 · ${orderedItems.length} bài học`}
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => step === 0 ? onOpenChange(false) : setStep((step - 1) as Step)}>
              {step === 0 ? "Hủy" : <><ArrowLeft className="mr-1 h-4 w-4" /> Quay lại</>}
            </Button>
            {step < 2 ? (
              <Button type="button" disabled={!stepReady} onClick={() => setStep((step + 1) as Step)}>
                Tiếp tục <ArrowRight className="ml-1 h-4 w-4" />
              </Button>
            ) : (
              <Button type="button" disabled={!canSave || saving} onClick={save}>
                {saving ? "Đang lưu…" : "Lưu lộ trình"}
              </Button>
            )}
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
