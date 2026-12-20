/* eslint-disable @typescript-eslint/no-explicit-any */
import { useNavigate } from "react-router-dom"
import { Star } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { StatusBadge, getCourseDisplayStatus } from "@/features/courses/components/StatusBadge"
import { formatCurrency } from "@/lib/format"

/** The instructor's courses with enrollments, rating and estimated revenue per course. */
export function InstructorCoursesTab({ courses, revenueAnalytics, revenueFailed }: { courses: any[]; revenueAnalytics: any; revenueFailed?: boolean }) {
  const navigate = useNavigate()
  return (
    <Card>
      <CardHeader>
        <CardTitle>Danh sách khóa học</CardTitle>
        <CardDescription>Tất cả khóa học do giảng viên này phụ trách.</CardDescription>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Khóa học</TableHead>
              <TableHead>Trạng thái</TableHead>
              <TableHead className="text-right">Học viên</TableHead>
              <TableHead className="text-right">Đánh giá</TableHead>
              <TableHead className="text-right">Doanh thu ước tính</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {courses.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="text-center py-4 text-muted-foreground">Giảng viên này chưa tạo khóa học nào.</TableCell>
              </TableRow>
            ) : (
              courses.map((course: any) => {
                // Lookup revenue details for this course if available
                const courseRevenue = revenueAnalytics?.courseRevenues?.find((cr: any) => cr.courseId === course.id);
                return (
                  <TableRow key={course.id}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-16 rounded overflow-hidden flex-shrink-0 bg-muted">
                          {course.images && course.images.length > 0 && (
                            <img src={course.images[0].imageUrl} alt={course.title} className="w-full h-full object-cover" />
                          )}
                        </div>
                        <button type="button" className="text-left font-medium cursor-pointer hover:underline text-primary" onClick={() => navigate(`/courses/${course.id}`)}>
                          {course.title}
                        </button>
                      </div>
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={getCourseDisplayStatus(course)} />
                    </TableCell>
                    <TableCell className="text-right">{(course.enrollmentCount ?? 0).toLocaleString('vi-VN')}</TableCell>
                    <TableCell className="text-right">
                      {course.rating > 0 ? (
                        <div className="flex items-center justify-end gap-1">
                          {Math.round(course.rating * 10) / 10} <Star className="h-3 w-3 fill-amber-500 text-amber-500" />
                        </div>
                      ) : (
                        <span className="text-muted-foreground">-</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right font-medium">
                      {revenueFailed ? <span className="text-muted-foreground">-</span> : formatCurrency(courseRevenue?.revenue ?? 0)}
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  )
}
