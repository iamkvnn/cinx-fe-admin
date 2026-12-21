import * as React from "react"
import { ArrowDown, ArrowUp, Edit2, Plus, Star, Trash2 } from "lucide-react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useConfirm } from "@/hooks/useConfirm"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { Switch } from "@/components/ui/switch"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { CoursePicker } from "@/features/featured/components/CoursePicker"
import { PathDialog } from "@/features/featured/components/PathDialog"
import { FeaturedApi, moved, type FeaturedKind, type FeaturedPath, type UpsertFeaturedPath } from "@/features/featured/api"

const KEYS = {
  paths: ["featured", "paths"],
  courses: ["featured", "courses"],
  reviews: ["featured", "reviews"],
} as const

/** Up/down controls shared by the three lists; the backend always receives the full order. */
function OrderButtons({ ids, index, kind, disabled }: { ids: string[]; index: number; kind: FeaturedKind; disabled?: boolean }) {
  const queryClient = useQueryClient()
  const reorder = useMutation({
    mutationFn: (order: string[]) => FeaturedApi.reorder(kind, order),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: KEYS[kind] }),
  })
  const go = (delta: -1 | 1) => {
    const order = moved(ids, index, delta)
    if (order) reorder.mutate(order)
  }
  return (
    <div className="flex flex-col">
      <Button size="icon" variant="ghost" className="h-6 w-6" aria-label="Lên" disabled={disabled || index === 0 || reorder.isPending} onClick={() => go(-1)}>
        <ArrowUp className="h-3.5 w-3.5" />
      </Button>
      <Button size="icon" variant="ghost" className="h-6 w-6" aria-label="Xuống" disabled={disabled || index === ids.length - 1 || reorder.isPending} onClick={() => go(1)}>
        <ArrowDown className="h-3.5 w-3.5" />
      </Button>
    </div>
  )
}

function ListSkeleton() {
  return (
    <div className="space-y-2">
      {[0, 1, 2].map((i) => <Skeleton key={i} className="h-16 w-full" />)}
    </div>
  )
}

// ─── Paths ──────────────────────────────────────────────────────────────────

function PathsTab() {
  const queryClient = useQueryClient()
  const [editing, setEditing] = React.useState<FeaturedPath | null>(null)
  const [dialogOpen, setDialogOpen] = React.useState(false)
  const del = useConfirm<FeaturedPath>()
  const { data, isLoading } = useQuery({ queryKey: KEYS.paths, queryFn: FeaturedApi.listPaths })
  const paths = data ?? []
  const ids = paths.map((p) => p.id)

  const save = useMutation({
    mutationFn: (body: UpsertFeaturedPath) => (editing ? FeaturedApi.updatePath(editing.id, body) : FeaturedApi.createPath(body)),
    onSuccess: () => {
      toast.success(editing ? "Đã cập nhật lộ trình" : "Đã thêm lộ trình nổi bật")
      void queryClient.invalidateQueries({ queryKey: KEYS.paths })
      setDialogOpen(false)
    },
  })
  const toggle = useMutation({
    mutationFn: (path: FeaturedPath) => FeaturedApi.updatePath(path.id, {
      name: path.name, roleTitle: path.roleTitle, estimatedMonths: path.estimatedMonths,
      hoursPerWeek: path.hoursPerWeek, active: !path.active, courseIds: path.courses.map((c) => c.id),
      ...(path.items ? { items: path.items } : {}),
    }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: KEYS.paths }),
  })
  const remove = useMutation({
    mutationFn: (id: string) => FeaturedApi.deletePath(id),
    onSuccess: () => {
      toast.success("Đã xoá lộ trình")
      void queryClient.invalidateQueries({ queryKey: KEYS.paths })
    },
  })

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-4">
        <div>
          <CardTitle>Lộ trình nổi bật</CardTitle>
          <CardDescription>Hiện ở header trang Khám phá, theo thứ tự bên dưới. Lộ trình nhiều hơn 5 khoá sẽ được thu gọn “+N khoá”.</CardDescription>
        </div>
        <Button onClick={() => { setEditing(null); setDialogOpen(true) }}><Plus className="mr-2 h-4 w-4" />Thêm lộ trình</Button>
      </CardHeader>
      <CardContent>
        {isLoading ? <ListSkeleton /> : paths.length === 0 ? (
          <p className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">
            Chưa có lộ trình nổi bật. Trang Khám phá sẽ chỉ hiện tiêu đề “Khám phá khoá học”.
          </p>
        ) : (
          <ul className="divide-y rounded-md border">
            {paths.map((path, index) => (
              <li key={path.id} className="flex items-center gap-3 p-3">
                <OrderButtons ids={ids} index={index} kind="paths" />
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{path.name} <span className="text-muted-foreground">· {path.roleTitle}</span></p>
                  <p className="truncate text-xs text-muted-foreground">
                    {path.courses.length} khoá · ~{path.estimatedMonths} tháng · {path.hoursPerWeek} giờ/tuần — {path.courses.map((c) => c.title).join(" → ") || "không còn khoá nào xuất bản"}
                  </p>
                </div>
                <Switch checked={path.active} aria-label="Hiển thị" disabled={toggle.isPending} onCheckedChange={() => toggle.mutate(path)} />
                <Button size="icon" variant="ghost" aria-label="Sửa" onClick={() => { setEditing(path); setDialogOpen(true) }}><Edit2 className="h-4 w-4" /></Button>
                <Button size="icon" variant="ghost" className="text-destructive" aria-label="Xoá"
                  onClick={() => del.ask(path)}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
      {del.dialog({
        title: (p) => `Xoá lộ trình “${p.name}”?`,
        confirmLabel: "Xoá",
        onConfirm: (p) => remove.mutate(p.id),
      })}
      <PathDialog open={dialogOpen} onOpenChange={setDialogOpen} path={editing} saving={save.isPending} onSave={(body) => save.mutate(body)} />
    </Card>
  )
}

// ─── Courses ────────────────────────────────────────────────────────────────

function CoursesTab() {
  const queryClient = useQueryClient()
  const { data, isLoading } = useQuery({ queryKey: KEYS.courses, queryFn: FeaturedApi.listCourses })
  const items = data ?? []
  const ids = items.map((i) => i.id)
  const refresh = () => queryClient.invalidateQueries({ queryKey: KEYS.courses })

  const add = useMutation({
    mutationFn: (courseId: string) => FeaturedApi.addCourse(courseId),
    onSuccess: () => { toast.success("Đã thêm vào khoá nổi bật"); void refresh() },
  })
  const toggle = useMutation({ mutationFn: ({ id, active }: { id: string; active: boolean }) => FeaturedApi.setCourseActive(id, active), onSuccess: refresh })
  const remove = useMutation({ mutationFn: (id: string) => FeaturedApi.removeCourse(id), onSuccess: () => { toast.success("Đã bỏ khỏi khoá nổi bật"); void refresh() } })

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
      <Card>
        <CardHeader>
          <CardTitle>Khoá nổi bật tháng này</CardTitle>
          <CardDescription>Carousel ở trang chủ khách. Ba dòng “học xong làm được gì” lấy từ trường outcomes của khoá.</CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? <ListSkeleton /> : items.length === 0 ? (
            <p className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">Chưa có khoá nổi bật — mục này sẽ ẩn trên trang chủ.</p>
          ) : (
            <ul className="divide-y rounded-md border">
              {items.map((item, index) => (
                <li key={item.id} className="flex items-center gap-3 p-3">
                  <OrderButtons ids={ids} index={index} kind="courses" />
                  {item.course?.images?.[0]?.imageUrl
                    ? <img src={item.course.images[0].imageUrl} alt="" className="h-10 w-16 rounded object-cover" />
                    : <div className="h-10 w-16 rounded bg-muted" />}
                  <div className="min-w-0 flex-1">
                    {item.course
                      ? <p className="truncate font-medium">{item.course.title}</p>
                      : <p className="font-medium text-destructive">Khoá không còn xuất bản — nên bỏ khỏi danh sách</p>}
                    <p className="truncate text-xs text-muted-foreground">{item.course?.instructor?.name ?? "—"}</p>
                  </div>
                  <Switch checked={item.active} aria-label="Hiển thị" disabled={toggle.isPending} onCheckedChange={(v) => toggle.mutate({ id: item.id, active: v })} />
                  <Button size="icon" variant="ghost" className="text-destructive" aria-label="Bỏ" onClick={() => remove.mutate(item.id)}><Trash2 className="h-4 w-4" /></Button>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle className="text-base">Thêm khoá</CardTitle></CardHeader>
        <CardContent>
          <CoursePicker
            excludeIds={items.map((i) => i.course?.id).filter((id): id is string => Boolean(id))}
            disabled={add.isPending}
            onPick={(course) => add.mutate(course.id)}
          />
        </CardContent>
      </Card>
    </div>
  )
}

// ─── Reviews ────────────────────────────────────────────────────────────────

function ReviewsTab() {
  const queryClient = useQueryClient()
  const [courseId, setCourseId] = React.useState<string | null>(null)
  const [courseTitle, setCourseTitle] = React.useState("")
  const { data, isLoading } = useQuery({ queryKey: KEYS.reviews, queryFn: FeaturedApi.listReviews })
  const items = data ?? []
  const ids = items.map((i) => i.id)
  const featuredReviewIds = items.map((i) => i.reviewId)
  const refresh = () => queryClient.invalidateQueries({ queryKey: KEYS.reviews })

  const { data: courseReviews, isFetching: loadingReviews } = useQuery({
    queryKey: ["featured-course-reviews", courseId],
    queryFn: () => FeaturedApi.reviewsOfCourse(courseId as string),
    enabled: Boolean(courseId),
  })

  const add = useMutation({ mutationFn: (reviewId: string) => FeaturedApi.addReview(reviewId), onSuccess: () => { toast.success("Đã thêm đánh giá nổi bật"); void refresh() } })
  const toggle = useMutation({ mutationFn: ({ id, active }: { id: string; active: boolean }) => FeaturedApi.setReviewActive(id, active), onSuccess: refresh })
  const remove = useMutation({ mutationFn: (id: string) => FeaturedApi.removeReview(id), onSuccess: () => { toast.success("Đã bỏ đánh giá"); void refresh() } })

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_420px]">
      <Card>
        <CardHeader>
          <CardTitle>Đánh giá nổi bật</CardTitle>
          <CardDescription>Mục “Học viên nói gì” ở trang chủ. Chỉ hiện đánh giá của khoá đang xuất bản.</CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? <ListSkeleton /> : items.length === 0 ? (
            <p className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">Chưa có đánh giá nổi bật — mục này sẽ ẩn trên trang chủ.</p>
          ) : (
            <ul className="divide-y rounded-md border">
              {items.map((item, index) => (
                <li key={item.id} className="flex items-start gap-3 p-3">
                  <OrderButtons ids={ids} index={index} kind="reviews" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm">
                      <Star className="mr-1 inline h-3.5 w-3.5 fill-amber-400 text-amber-400" />{item.rating ?? "—"} · {item.user?.name ?? "Học viên"} · <span className="text-muted-foreground">{item.course?.title ?? "khoá không còn"}</span>
                    </p>
                    <p className="line-clamp-2 text-sm text-muted-foreground">“{item.content ?? "đánh giá đã bị xoá"}”</p>
                  </div>
                  <Switch checked={item.active} aria-label="Hiển thị" disabled={toggle.isPending} onCheckedChange={(v) => toggle.mutate({ id: item.id, active: v })} />
                  <Button size="icon" variant="ghost" className="text-destructive" aria-label="Bỏ" onClick={() => remove.mutate(item.id)}><Trash2 className="h-4 w-4" /></Button>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Chọn đánh giá</CardTitle>
          <CardDescription>Chọn khoá, rồi chọn đánh giá muốn đưa lên trang chủ.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {courseId ? (
            <div className="flex items-center justify-between rounded-md border p-2 text-sm">
              <span className="truncate font-medium">{courseTitle}</span>
              <Button size="sm" variant="ghost" onClick={() => setCourseId(null)}>Đổi khoá</Button>
            </div>
          ) : (
            <CoursePicker excludeIds={[]} onPick={(course) => { setCourseId(course.id); setCourseTitle(course.title) }} />
          )}
          {courseId && (
            <div className="max-h-96 space-y-2 overflow-y-auto">
              {loadingReviews && <p className="text-sm text-muted-foreground">Đang tải đánh giá...</p>}
              {!loadingReviews && (courseReviews ?? []).length === 0 && <p className="text-sm text-muted-foreground">Khoá này chưa có đánh giá.</p>}
              {(courseReviews ?? []).map((review) => {
                const featured = featuredReviewIds.includes(review.id)
                return (
                  <div key={review.id} className="rounded-md border p-2">
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <span><Star className="mr-1 inline h-3.5 w-3.5 fill-amber-400 text-amber-400" />{review.rating} · {review.user?.name ?? "Học viên"}</span>
                      {featured
                        ? <Badge variant="secondary">Đã nổi bật</Badge>
                        : <Button size="sm" variant="outline" disabled={add.isPending} onClick={() => add.mutate(review.id)}>Nổi bật</Button>}
                    </div>
                    <p className="mt-1 line-clamp-3 text-sm text-muted-foreground">{review.content}</p>
                  </div>
                )
              })}
            </div>
          )}
          <details className="text-xs text-muted-foreground">
            <summary className="cursor-pointer">Thêm bằng mã đánh giá</summary>
            <form className="mt-2 flex gap-2" onSubmit={(e) => {
              e.preventDefault()
              const input = (e.currentTarget.elements.namedItem("reviewId") as HTMLInputElement)
              if (input.value.trim()) add.mutate(input.value.trim())
              input.value = ""
            }}>
              <Input name="reviewId" placeholder="review id" />
              <Button type="submit" size="sm" disabled={add.isPending}>Thêm</Button>
            </form>
          </details>
        </CardContent>
      </Card>
    </div>
  )
}

export function FeaturedContentPage() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Nội dung nổi bật</h2>
        <p className="text-sm text-muted-foreground">Chọn những gì hiện ở trang chủ khách và trang Khám phá của cinx-web.</p>
      </div>
      <Tabs defaultValue="paths" className="w-full">
        <TabsList className="mb-4">
          <TabsTrigger value="paths">Lộ trình nổi bật</TabsTrigger>
          <TabsTrigger value="courses">Khoá nổi bật</TabsTrigger>
          <TabsTrigger value="reviews">Đánh giá nổi bật</TabsTrigger>
        </TabsList>
        <TabsContent value="paths" className="outline-none"><PathsTab /></TabsContent>
        <TabsContent value="courses" className="outline-none"><CoursesTab /></TabsContent>
        <TabsContent value="reviews" className="outline-none"><ReviewsTab /></TabsContent>
      </Tabs>
    </div>
  )
}
