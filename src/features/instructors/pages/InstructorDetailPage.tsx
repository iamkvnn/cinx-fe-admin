import * as React from "react"
import { useParams, useNavigate } from "react-router-dom"
import { Card, CardContent } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { BanUserDialog } from "@/features/users/components/BanUserDialog"
import { DetailSkeleton } from "@/features/users/components/DetailSkeleton"
import { UnbanAccountDialog } from "@/features/users/components/UnbanAccountDialog"
import { InstructorCoursesTab } from "../components/InstructorCoursesTab"
import { InstructorHeader } from "../components/InstructorHeader"
import { InstructorMetrics } from "../components/InstructorMetrics"
import { InstructorRevenueTab } from "../components/InstructorRevenueTab"
import { TerminatePartnershipDialog } from "../components/TerminatePartnershipDialog"
import { useInstructorDetail } from "../hooks/useInstructorDetail"

export function InstructorDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [isTerminateDialogOpen, setIsTerminateDialogOpen] = React.useState(false)
  const [isBanDialogOpen, setIsBanDialogOpen] = React.useState(false)
  const [isUnbanConfirmOpen, setIsUnbanConfirmOpen] = React.useState(false)

  const { instructor, accountStatus, courseSummary, revenueAnalytics, revenueFailed, refetchRevenue, coursesList, formattedRevenueData, isLoading } = useInstructorDetail(id)

  if (isLoading) return <DetailSkeleton variant="instructor" />

  if (!instructor) return <div className="p-8 text-center text-muted-foreground">Không tìm thấy thông tin giảng viên</div>

  return (
    <div className="space-y-6 pb-12">
      <InstructorHeader
        instructor={instructor}
        accountStatus={accountStatus}
        onBack={() => navigate('/instructors')}
        onBan={() => setIsBanDialogOpen(true)}
        onUnban={() => setIsUnbanConfirmOpen(true)}
        onTerminate={() => setIsTerminateDialogOpen(true)}
      />

      {/* Bio Card */}
      {instructor.bio && (
        <Card>
          <CardContent className="p-4">
            <h3 className="font-medium mb-1 text-sm text-muted-foreground">Giới thiệu:</h3>
            <p className="text-sm leading-relaxed">{instructor.bio}</p>
          </CardContent>
        </Card>
      )}

      <InstructorMetrics
        courseCount={courseSummary?.courseCount}
        publishedCourseCount={courseSummary?.publishedCourseCount}
        averageRating={courseSummary?.averageRating}
        totalStudents={coursesList.reduce((acc: number, c) => acc + (c.enrollmentCount || 0), 0)}
        totalRevenue={revenueAnalytics?.totalRevenue}
        revenueFailed={revenueFailed}
        onRetryRevenue={() => void refetchRevenue()}
      />

      <Tabs defaultValue="overview" className="w-full">
        <TabsList className="mb-4">
          <TabsTrigger value="overview">Khóa học của Giảng viên</TabsTrigger>
          <TabsTrigger value="revenue">Phân tích Doanh thu</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="outline-none">
          <InstructorCoursesTab courses={coursesList} revenueAnalytics={revenueAnalytics} revenueFailed={revenueFailed} />
        </TabsContent>

        <TabsContent value="revenue" className="outline-none">
          <InstructorRevenueTab
            data={formattedRevenueData}
            hasRevenue={!!revenueAnalytics?.revenueByMonth && revenueAnalytics.revenueByMonth.length > 0}
          />
        </TabsContent>
      </Tabs>

      <TerminatePartnershipDialog
        isOpen={isTerminateDialogOpen}
        onOpenChange={setIsTerminateDialogOpen}
        instructorId={id as string}
        instructorName={instructor.name || ""}
      />

      <BanUserDialog
        isOpen={isBanDialogOpen}
        onOpenChange={setIsBanDialogOpen}
        userId={id as string}
        userName={instructor.name || ""}
        userRole="INSTRUCTOR"
      />

      <UnbanAccountDialog
        isOpen={isUnbanConfirmOpen}
        onOpenChange={setIsUnbanConfirmOpen}
        userId={id as string}
        userName={instructor.name || ""}
        userRole="INSTRUCTOR"
      />
    </div>
  )
}
