import { BookOpen, Clock, CreditCard, TrendingUp, CheckCircle } from "lucide-react"
import { formatCurrency } from "@/lib/format"
import { MetricCard } from "./MetricCard"

interface Props {
  enrolledCourseCount?: number
  completedCourseCount?: number
  totalLearningSeconds?: number
  averageProgressPercent?: number
  /** Undefined when the orders could not be loaded: shown as a failure, never as 0. */
  totalSpent?: number
  onRetrySpent?: () => void
}

export function UserMetrics({ enrolledCourseCount, completedCourseCount, totalLearningSeconds, averageProgressPercent, totalSpent, onRetrySpent }: Props) {
  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
      <MetricCard icon={BookOpen} tone="bg-blue-50 dark:bg-blue-900/20 text-blue-600" label="Khóa đã tham gia">
        {enrolledCourseCount ?? 0}
      </MetricCard>
      <MetricCard icon={CheckCircle} tone="bg-green-50 dark:bg-green-900/20 text-green-600" label="Khóa hoàn thành">
        {completedCourseCount ?? 0}
      </MetricCard>
      <MetricCard icon={Clock} tone="bg-purple-50 dark:bg-purple-900/20 text-purple-600" label="Tổng giờ học">
        {Math.round((totalLearningSeconds ?? 0) / 3600)}h
      </MetricCard>
      <MetricCard icon={TrendingUp} tone="bg-amber-50 dark:bg-amber-900/20 text-amber-600" label="Tiến độ TB">
        {Math.round(averageProgressPercent ?? 0)}%
      </MetricCard>
      <MetricCard icon={CreditCard} tone="bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600" label="Tổng chi tiêu" className="col-span-2 md:col-span-1 lg:col-span-1">
        {totalSpent === undefined ? (
          <button type="button" className="text-sm font-normal text-destructive underline" onClick={onRetrySpent}>Không tải được · Thử lại</button>
        ) : formatCurrency(totalSpent)}
      </MetricCard>
    </div>
  )
}
