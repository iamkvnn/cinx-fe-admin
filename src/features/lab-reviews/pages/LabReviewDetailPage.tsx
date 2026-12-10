import * as React from "react"
import { Link, useNavigate, useParams } from "react-router-dom"
import { ArrowLeft, RefreshCw } from "lucide-react"
import { useQuery } from "@tanstack/react-query"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { LabReviewsApi, type LabReviewDetail } from "../api"
import { CodeBlock } from "../components/CodeBlock"
import { LabReviewDecision } from "../components/LabReviewDecision"
import { LabReviewStatusBadge } from "../components/LabReviewStatusBadge"

const formatDate = (value: string | null) => (value ? new Date(value).toLocaleString("vi-VN") : "")

/** One release awaiting (or past) review: the statement and every script the learner's machine will run, read-only. */
export function LabReviewDetailPage() {
  const { releaseId = "" } = useParams()
  const navigate = useNavigate()

  const { data, isLoading, isError, refetch, isFetching } = useQuery({
    queryKey: ["lab-review", releaseId],
    queryFn: () => LabReviewsApi.get(releaseId),
    enabled: releaseId !== "",
  })

  const back = (
    <Button variant="ghost" size="sm" className="-ml-2" onClick={() => navigate("/lab-reviews")}>
      <ArrowLeft className="mr-2 h-4 w-4" /> Danh sách bài lab
    </Button>
  )

  if (isLoading) {
    return (
      <div className="space-y-4" aria-busy="true">
        {back}
        <Skeleton className="h-8 w-80" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    )
  }

  if (isError || !data) {
    return (
      <div className="space-y-4">
        {back}
        <Alert variant="destructive">
          <AlertTitle>Không tải được bài lab</AlertTitle>
          <AlertDescription>
            <p>Bài lab không tồn tại hoặc có lỗi từ máy chủ. Vui lòng thử lại.</p>
            <Button variant="outline" size="sm" className="mt-2" disabled={isFetching} onClick={() => void refetch()}>
              <RefreshCw className="mr-2 h-3.5 w-3.5" /> Thử lại
            </Button>
          </AlertDescription>
        </Alert>
      </div>
    )
  }

  return <Detail review={data} back={back} />
}

function Detail({ review, back }: { review: LabReviewDetail; back: React.ReactNode }) {
  const { recipe } = review
  const hasRecipe = recipe.packages.length + recipe.services.length + recipe.files.length > 0 || recipe.learnerScript.trim() !== ""

  return (
    <div className="space-y-6">
      {back}

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-2xl font-bold tracking-tight">{review.lessonTitle}</h2>
            <LabReviewStatusBadge status={review.reviewStatus} />
          </div>
          <p className="text-sm text-muted-foreground">
            <Link to={`/courses/${review.courseId}`} className="hover:underline">{review.courseTitle}</Link>
            {" · "}
            <Link to={`/instructors/${review.instructorId}`} className="hover:underline">{review.instructorName}</Link>
          </p>
        </div>
        {review.reviewStatus === "PENDING_REVIEW" && <LabReviewDecision review={review} />}
      </div>

      <Card>
        <CardContent className="grid grid-cols-2 gap-4 pt-6 text-sm md:grid-cols-4">
          <Meta label="Phiên bản" value={`v${review.version}`} />
          <Meta label="Image" value={review.imageId} mono />
          <Meta label="Ngày gửi" value={formatDate(review.submittedAt)} />
          <Meta
            label="Bản trước"
            value={
              review.previousReleaseId
                ? <Link to={`/lab-reviews/${review.previousReleaseId}`} className="text-primary hover:underline">Xem bản trước</Link>
                : "Chưa có"
            }
          />
        </CardContent>
      </Card>

      {review.reviewStatus !== "PENDING_REVIEW" && (
        <Alert variant={review.reviewStatus === "REJECTED" ? "destructive" : "default"}>
          <AlertTitle>{review.reviewStatus === "APPROVED" ? "Đã duyệt" : "Đã từ chối"}</AlertTitle>
          <AlertDescription>
            <p>
              {formatDate(review.reviewedAt)}
              {review.reviewerId ? ` · người duyệt ${review.reviewerId}` : ""}
            </p>
            {review.reviewReason && <p className="whitespace-pre-wrap">Lý do: {review.reviewReason}</p>}
          </AlertDescription>
        </Alert>
      )}

      <Section title="Đề bài" description="Nội dung học viên đọc trước khi vào máy.">
        {review.statement.trim()
          ? <p className="whitespace-pre-wrap rounded-lg bg-muted/50 p-3 text-sm">{review.statement}</p>
          : <CodeBlock text="" />}
      </Section>

      <Section title="Script cài đặt" description="Chạy bằng quyền root khi máy khởi động. Đọc kỹ trước khi duyệt.">
        <CodeBlock text={review.setupScript} />
      </Section>

      <Section title="Công thức" description="Gói cài thêm, dịch vụ, tệp và script của học viên.">
        {!hasRecipe ? <CodeBlock text="" /> : (
          <div className="space-y-4">
            <Labeled label="Gói">
              {recipe.packages.length
                ? <div className="flex flex-wrap gap-1.5">{recipe.packages.map((p) => <Badge key={p} variant="outline" className="font-mono">{p}</Badge>)}</div>
                : <Muted />}
            </Labeled>
            <Labeled label="Dịch vụ">
              {recipe.services.length
                ? <div className="flex flex-wrap gap-1.5">
                    {recipe.services.map((s) => (
                      <Badge key={s.id} variant="outline" className="font-mono">
                        {s.id}{s.learnerEditable ? " · học viên sửa được" : ""}
                      </Badge>
                    ))}
                  </div>
                : <Muted />}
            </Labeled>
            <Labeled label="Tệp">
              {recipe.files.length
                ? <div className="space-y-3">
                    {recipe.files.map((f) => (
                      <div key={f.path} className="space-y-1.5">
                        <div className="flex items-center gap-2 font-mono text-xs">
                          <span>{f.path}</span>
                          {f.executable && <Badge variant="secondary">chạy được</Badge>}
                        </div>
                        <CodeBlock text={f.content} />
                      </div>
                    ))}
                  </div>
                : <Muted />}
            </Labeled>
            <Labeled label="Script của học viên">
              <CodeBlock text={recipe.learnerScript} />
            </Labeled>
          </div>
        )}
      </Section>

      <Section title={`Các bước (${review.steps.length})`} description="Script chấm và script giải của từng bước.">
        {review.steps.length === 0 ? <Muted text="Bài lab chưa có bước nào." /> : (
          <div className="space-y-4">
            {review.steps.map((step, index) => (
              <Card key={step.id} size="sm">
                <CardHeader>
                  <CardTitle>Bước {index + 1}: {step.title}</CardTitle>
                  {step.body.trim() && <CardDescription className="whitespace-pre-wrap">{step.body}</CardDescription>}
                </CardHeader>
                <CardContent className="space-y-3">
                  <Labeled label="Script chấm"><CodeBlock text={step.checkScript} /></Labeled>
                  <Labeled label="Script giải"><CodeBlock text={step.solveScript} /></Labeled>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </Section>
    </div>
  )
}

function Section({ title, description, children }: { title: string; description: string; children: React.ReactNode }) {
  return (
    <section className="space-y-2">
      <div>
        <h3 className="text-lg font-semibold">{title}</h3>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
      {children}
    </section>
  )
}

function Labeled({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{label}</h4>
      {children}
    </div>
  )
}

function Meta({ label, value, mono }: { label: string; value: React.ReactNode; mono?: boolean }) {
  return (
    <div>
      <span className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">{label}</span>
      <span className={mono ? "font-mono text-xs" : ""}>{value}</span>
    </div>
  )
}

function Muted({ text = "Không có" }: { text?: string }) {
  return <p className="text-sm text-muted-foreground">{text}</p>
}
