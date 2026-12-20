import { BookOpen, Users, Star, DollarSign, TrendingUp } from "lucide-react"
import { formatCompactNumber } from "@/lib/format"
import { MetricCard } from "@/features/users/components/MetricCard"

interface Props {
  courseCount?: number
  publishedCourseCount?: number
  averageRating?: number
  totalStudents: number
  totalRevenue?: number
  revenueFailed?: boolean
  onRetryRevenue?: () => void
}

export function InstructorMetrics({ courseCount, publishedCourseCount, averageRating, totalStudents, totalRevenue, revenueFailed, onRetryRevenue }: Props) {
  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
      <MetricCard icon={BookOpen} tone="bg-blue-50 dark:bg-blue-900/20 text-blue-600" label="Tổng khóa học">
        {courseCount ?? 0}
      </MetricCard>
      <MetricCard icon={Users} tone="bg-purple-50 dark:bg-purple-900/20 text-purple-600" label="Học viên">
        {formatCompactNumber(totalStudents)}
      </MetricCard>
      <MetricCard icon={Star} tone="bg-amber-50 dark:bg-amber-900/20 text-amber-500" label="Đánh giá TB" valueClassName="flex items-center justify-center gap-1">
        {averageRating ? Math.round(averageRating * 10) / 10 : 0}
        <Star className="h-4 w-4 fill-amber-500 text-amber-500" />
      </MetricCard>
      <MetricCard icon={TrendingUp} tone="bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600" label="Khóa đã xuất bản">
        {publishedCourseCount ?? 0}
      </MetricCard>
      <MetricCard
        icon={DollarSign}
        tone="bg-green-50 dark:bg-green-900/20 text-green-600"
        label="Tổng doanh thu"
        className="col-span-2 md:col-span-1 lg:col-span-1"
        valueClassName="text-green-600 dark:text-green-500"
      >
        {revenueFailed ? (
          <button type="button" className="text-sm font-normal text-destructive underline" onClick={onRetryRevenue}>Không tải được · Thử lại</button>
        ) : formatCompactNumber(totalRevenue ?? 0)}
      </MetricCard>
    </div>
  )
}
