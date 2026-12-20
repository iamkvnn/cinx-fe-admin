import * as React from "react"
import { useParams, useNavigate } from "react-router-dom"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { BanUserDialog } from "../components/BanUserDialog"
import { DetailSkeleton } from "../components/DetailSkeleton"
import { UnbanAccountDialog } from "../components/UnbanAccountDialog"
import { UserActivityTab } from "../components/UserActivityTab"
import { UserCoursesTab } from "../components/UserCoursesTab"
import { UserHeader } from "../components/UserHeader"
import { UserMetrics } from "../components/UserMetrics"
import { useUserDetail } from "../hooks/useUserDetail"

export function UserDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [isBanDialogOpen, setIsBanDialogOpen] = React.useState(false)
  const [isUnbanConfirmOpen, setIsUnbanConfirmOpen] = React.useState(false)

  const { user, accountStatus, enrollmentSummary, learningSummary, hasActivity, userCourses, totalSpent, ordersFailed, refetchOrders, formattedActivity, isLoading } = useUserDetail(id)

  if (isLoading) return <DetailSkeleton variant="user" />

  if (!user) return <div className="p-8 text-center text-muted-foreground">Không tìm thấy thông tin học viên</div>

  return (
    <div className="space-y-6 pb-12">
      <UserHeader
        user={user}
        accountStatus={accountStatus}
        onBack={() => navigate('/users')}
        onBan={() => setIsBanDialogOpen(true)}
        onUnban={() => setIsUnbanConfirmOpen(true)}
      />

      <UserMetrics
        enrolledCourseCount={enrollmentSummary?.enrolledCourseCount}
        completedCourseCount={learningSummary?.completedCourseCount}
        totalLearningSeconds={learningSummary?.totalLearningSeconds}
        averageProgressPercent={learningSummary?.averageProgressPercent}
        totalSpent={totalSpent}
        onRetrySpent={() => void refetchOrders()}
      />

      <Tabs defaultValue="courses" className="w-full">
        <TabsList className="mb-4">
          <TabsTrigger value="courses">Khóa học đã mua</TabsTrigger>
          <TabsTrigger value="activity">Hoạt động học tập</TabsTrigger>
        </TabsList>

        <TabsContent value="courses" className="outline-none">
          <UserCoursesTab courses={userCourses} failed={ordersFailed} onRetry={() => void refetchOrders()} />
        </TabsContent>

        <TabsContent value="activity" className="outline-none">
          <UserActivityTab data={formattedActivity} hasActivity={hasActivity} />
        </TabsContent>
      </Tabs>

      <BanUserDialog
        isOpen={isBanDialogOpen}
        onOpenChange={setIsBanDialogOpen}
        userId={id as string}
        userName={user.name || ""}
        userRole="USER"
      />

      <UnbanAccountDialog
        isOpen={isUnbanConfirmOpen}
        onOpenChange={setIsUnbanConfirmOpen}
        userId={id as string}
        userName={user.name || ""}
        userRole="USER"
      />
    </div>
  )
}
