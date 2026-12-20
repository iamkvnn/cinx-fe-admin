/* eslint-disable @typescript-eslint/no-explicit-any */
import { useNavigate } from "react-router-dom"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { formatCurrency } from "@/lib/format"
import { formatDate } from "../format"

/** The courses a user bought through paid orders. */
export function UserCoursesTab({ courses, failed, onRetry }: { courses: any[]; failed?: boolean; onRetry?: () => void }) {
  const navigate = useNavigate()
  return (
    <Card>
      <CardHeader>
        <CardTitle>Danh sách khóa học đã mua</CardTitle>
        <CardDescription>Các khóa học học viên đã mua thông qua hóa đơn thành công.</CardDescription>
      </CardHeader>
      <CardContent>
        {failed ? (
          <div className="text-center py-8 text-muted-foreground">
            Không tải được lịch sử đơn hàng.{" "}
            <button type="button" className="underline text-primary" onClick={onRetry}>Thử lại</button>
          </div>
        ) : courses.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">Học viên này chưa đăng ký khóa học nào.</div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Khóa học</TableHead>
                <TableHead className="text-right">Giá gốc</TableHead>
                <TableHead className="text-right">Giá đã mua</TableHead>
                <TableHead className="text-right">Ngày mua</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {courses.map((course) => (
                <TableRow key={course.id}>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <button type="button" className="text-left font-medium hover:underline text-primary cursor-pointer" onClick={() => navigate(`/courses/${course.id}`)}>
                        {course.title}
                      </button>
                    </div>
                  </TableCell>
                  <TableCell className="text-right text-muted-foreground">
                    {formatCurrency(course.price ?? 0)}
                  </TableCell>
                  <TableCell className="text-right font-medium">
                    {formatCurrency(course.paidAmount ?? course.price ?? 0)}
                  </TableCell>
                  <TableCell className="text-right text-muted-foreground text-sm">
                    {formatDate(course.orderDate)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  )
}
