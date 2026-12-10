/* eslint-disable @typescript-eslint/no-explicit-any */
import * as React from "react"
import { useParams, useNavigate } from "react-router-dom"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { ArrowLeft, GitCompare } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Switch } from "@/components/ui/switch"
import { Label } from "@/components/ui/label"
import { AdminCourseService } from "@/services"
import { CourseApprovalActions } from "../components/CourseApprovalActions"
import { CourseDiff } from "../components/CourseDiff"
import { CourseOverview, type CourseReviewProps } from "../components/CourseOverview"
import { ReviewNotesApi } from "../api/reviewNotes"
import { useCourseDetailData } from "../hooks/useCourseDetailData"
import { useCourseReviewNotes } from "../hooks/useCourseReviewNotes"

export function CourseDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [showDiff, setShowDiff] = React.useState(false)

  const { draftCourse, publishedCourse, draftCurriculum, publishedCurriculum, isLoading } = useCourseDetailData(id)

  // Located review notes: drafted while reviewing, sent with the rejection ("Góp ý theo vị trí").
  const isReviewing = !!draftCourse && draftCourse.publishStatus === 'WAITING_APPROVAL'
  const { notesKey, notes, notesLoading, createNote, updateNote, deleteNote } = useCourseReviewNotes(id, isReviewing)

  // a decision changes the course list and this course's own queries, nothing else on screen
  const refreshCourse = () => {
    for (const queryKey of [['courses'], ['course-admin', id], ['course-published', id], ['course-curriculum-draft', id], ['course-curriculum-published', id], notesKey]) {
      void queryClient.invalidateQueries({ queryKey })
    }
  }

  const approveMutation = useMutation({
    mutationFn: (courseId: string) => AdminCourseService.approveCourse({ id: courseId }),
    onSuccess: () => {
      refreshCourse()
      void navigate('/courses')
    }
  })

  const rejectMutation = useMutation({
    mutationFn: ({ courseId, reason, noteIds }: { courseId: string, reason?: string, noteIds: string[] }) =>
      ReviewNotesApi.reject(courseId, { reason, noteIds }),
    onSuccess: () => {
      refreshCourse()
      void navigate('/courses')
    }
  })

  if (isLoading) return <div className="p-8 text-center">Đang tải...</div>

  // Base course to display: use draft if waiting approval, otherwise published, otherwise draft as last resort
  const course = (draftCourse && draftCourse.publishStatus === 'WAITING_APPROVAL')
    ? draftCourse
    : (publishedCourse || draftCourse)

  if (!course) return <div className="p-8 text-center">Không tìm thấy khóa học</div>

  const currentCurriculum = course === draftCourse ? draftCurriculum : publishedCurriculum

  // Derived state to know if this is an update vs new
  // If the status is WAITING_APPROVAL and we DO have a published version -> it's an Update!
  const isUpdate = course.publishStatus === 'WAITING_APPROVAL' && publishedCourse !== null

  // The review tools belong to the version under review only.
  const reviewProps: CourseReviewProps = {
    courseId: id as string,
    notes,
    notesLoading,
    creating: createNote.isPending,
    saving: createNote.isPending || updateNote.isPending,
    rejecting: rejectMutation.isPending,
    onCreate: async (input) => { await createNote.mutateAsync(input) },
    onUpdate: async (note, content) => { await updateNote.mutateAsync({ note, content }) },
    onDelete: async (note) => { await deleteNote.mutateAsync(note) },
    onReject: (reason, noteIds) => rejectMutation.mutate({ courseId: id as string, reason, noteIds }),
  }
  const reviewFor = (data: any) => (isReviewing && data === course ? reviewProps : undefined)

  return (
    <div className="space-y-6 pb-12">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-card p-4 rounded-md border">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate('/courses')}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h2 className="text-xl font-bold tracking-tight">Chi tiết Khóa học</h2>
            <div className="text-sm text-muted-foreground flex items-center gap-2 mt-1">
              Mã KH: <span className="font-mono text-foreground">{id?.substring(0, 8)}...</span>
              <span>•</span>
              Ngày cập nhật: {new Date(course.updatedAt || course.createdAt || "").toLocaleDateString('vi-VN')}
            </div>
          </div>
        </div>

        {course.publishStatus === 'WAITING_APPROVAL' && (
          <div className="flex gap-2">
            <CourseApprovalActions
              courseId={id as string}
              instructorName={course.instructor?.name}
              approvePending={approveMutation.isPending}
              rejectPending={rejectMutation.isPending}
              onApprove={() => approveMutation.mutate(id as string)}
              onReject={(reason) => rejectMutation.mutate({ courseId: id as string, reason, noteIds: notes.map((note) => note.id) })}
              hideReject
            />
          </div>
        )}
      </div>

      {isUpdate ? (
        <Tabs defaultValue="update" className="w-full">
          <TabsList className="mb-6 w-full sm:w-auto grid grid-cols-2 group-data-horizontal/tabs:h-12">
            <TabsTrigger value="current" className="py-2">Thông tin</TabsTrigger>
            <TabsTrigger value="update" className="py-2 relative">
              Bản cập nhật
              <span className="absolute top-1 right-1 flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-blue-500"></span>
              </span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="current" className="mt-0 outline-none">
            {<CourseOverview data={publishedCourse} sections={publishedCurriculum} review={reviewFor(publishedCourse)} />}
          </TabsContent>

          <TabsContent value="update" className="mt-0 outline-none">
            <div className="flex justify-end mb-4">
              <div className="flex items-center space-x-3 bg-card px-4 py-2 rounded-md border shadow-sm">
                <Label htmlFor="compare-mode" className="text-sm font-medium cursor-pointer flex items-center text-muted-foreground">
                  <GitCompare className="w-4 h-4 inline-block mr-2" />
                  So sánh thay đổi
                </Label>
                <Switch
                  id="compare-mode"
                  checked={showDiff}
                  onCheckedChange={setShowDiff}
                />
              </div>
            </div>

            {showDiff ? (
              <CourseDiff published={publishedCourse} course={course} publishedCurriculum={publishedCurriculum} draftCurriculum={draftCurriculum} />
            ) : (
              // When diff is toggled OFF, show the NEW info normally
              <CourseOverview data={course} sections={currentCurriculum} review={reviewFor(course)} />
            )}
          </TabsContent>
        </Tabs>
      ) : (
        <CourseOverview data={course} sections={currentCurriculum} review={reviewFor(course)} />
      )}
    </div>
  )
}
