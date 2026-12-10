import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { AlertTriangle, CheckCircle2, Sparkles, XCircle } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { AssistantApi, type CourseCheckReport, type SuggestionOutcome } from "@/features/assistant/api"

const SKIPPED: Record<string, string> = {
  QUOTA: "Giảng viên đã hết lượt kiểm khoá tự động tháng này.",
  NOT_IN_PLAN: "Gói của giảng viên không có kiểm khoá tự động.",
  DAILY_SHARE: "Giảng viên đã dùng hết lượt kiểm khoá của hôm nay.",
  DISABLED: "Kiểm khoá tự động đang tắt.",
  SPAM_COURSE: "Khoá này đã được kiểm 3 lần hôm nay.",
  BUDGET: "Đã chạm ngân sách AI của nền tảng hôm nay.",
}

const STATUS = {
  PASS: { label: "Đạt", icon: CheckCircle2, className: "text-emerald-600" },
  WARN: { label: "Cần xem", icon: AlertTriangle, className: "text-amber-600" },
  FAIL: { label: "Cần sửa", icon: XCircle, className: "text-destructive" },
} as const

const OUTCOME: Record<SuggestionOutcome, string> = {
  ACCEPTED: "Bạn đã đánh dấu hữu ích",
  EDITED: "Bạn đã dùng một phần",
  DISMISSED: "Bạn đã bỏ qua gợi ý này",
}

/** The background course check made when the instructor sent the course; the reviewer still decides. */
export function AiCourseCheckCard({ courseId }: { courseId: string }) {
  const queryClient = useQueryClient()
  const key = ["ai-suggestion", "COURSE_CHECK", courseId]
  const query = useQuery({
    queryKey: key,
    queryFn: () => AssistantApi.suggestion<CourseCheckReport>("COURSE_CHECK", courseId),
    // a check is made in the background; poll only while it is being made
    refetchInterval: (q) => (q.state.data?.status === "PENDING" ? 5000 : false),
  })
  const outcome = useMutation({
    mutationFn: ({ id, value }: { id: string; value: SuggestionOutcome }) => AssistantApi.suggestionOutcome(id, value),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: key }),
  })
  const suggestion = query.data

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Sparkles aria-hidden className="size-4 text-primary" />
          Kiểm khoá tự động
          <Badge variant="secondary">Gợi ý AI</Badge>
        </CardTitle>
        <CardDescription>AI có thể nhầm. Bạn vẫn là người duyệt.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        {query.isLoading ? (
          <div className="space-y-2">
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
          </div>
        ) : query.isError ? (
          <p className="text-muted-foreground">Không tải được gợi ý AI. Bạn vẫn duyệt như bình thường.</p>
        ) : !suggestion ? (
          <p className="text-muted-foreground">Chưa có gợi ý AI cho lần gửi duyệt này.</p>
        ) : suggestion.status === "PENDING" ? (
          <p className="text-muted-foreground">AI đang kiểm khoá, thường xong trong vài phút.</p>
        ) : suggestion.status === "FAILED" ? (
          <p className="text-muted-foreground">AI chưa kiểm được khoá này. Bạn vẫn duyệt như bình thường.</p>
        ) : suggestion.status === "SKIPPED" ? (
          <p className="text-muted-foreground">{SKIPPED[suggestion.skipReason ?? ""] ?? "Lần gửi duyệt này không được kiểm tự động."}</p>
        ) : suggestion.payload ? (
          <>
            <p>{suggestion.payload.summary}</p>
            <ul className="space-y-2">
              {suggestion.payload.items.map((item, index) => {
                const status = STATUS[item.status]
                return (
                  <li key={index} className="flex gap-2">
                    <status.icon aria-hidden className={`mt-0.5 size-4 shrink-0 ${status.className}`} />
                    <div>
                      <p className="font-medium">
                        {item.criterion} <span className={`text-xs ${status.className}`}>· {status.label}</span>
                      </p>
                      <p className="text-muted-foreground">{item.note}</p>
                    </div>
                  </li>
                )
              })}
            </ul>
            {suggestion.outcome ? (
              <p className="text-xs text-muted-foreground">{OUTCOME[suggestion.outcome]}</p>
            ) : (
              <div className="flex gap-2">
                <Button size="sm" variant="outline" disabled={outcome.isPending}
                        onClick={() => outcome.mutate({ id: suggestion.id, value: "ACCEPTED" })}>
                  Hữu ích
                </Button>
                <Button size="sm" variant="ghost" disabled={outcome.isPending}
                        onClick={() => outcome.mutate({ id: suggestion.id, value: "DISMISSED" })}>
                  Bỏ qua
                </Button>
              </div>
            )}
          </>
        ) : null}
      </CardContent>
    </Card>
  )
}
