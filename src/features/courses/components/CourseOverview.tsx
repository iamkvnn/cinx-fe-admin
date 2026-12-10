/* eslint-disable @typescript-eslint/no-explicit-any */
import { Clock, Star, Users } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import type { ReviewNote, ReviewNoteInput } from "../api/reviewNotes"
import { formatDuration, formatPrice } from "../format"
import { AiCourseCheckCard } from "./AiCourseCheckCard"
import { LessonIcon } from "./LessonIcon"
import { LessonNoteEditor } from "./LessonNoteEditor"
import { ReviewNotesPanel } from "./ReviewNotesPanel"
import { StatusBadge, getCourseDisplayStatus } from "./StatusBadge"

/** What the overview needs to let the reviewer write located notes; absent when the course is not under review. */
export interface CourseReviewProps {
  courseId: string
  notes: ReviewNote[]
  notesLoading: boolean
  creating: boolean
  saving: boolean
  rejecting: boolean
  onCreate: (input: ReviewNoteInput) => Promise<void>
  onUpdate: (note: ReviewNote, content: string) => Promise<void>
  onDelete: (note: ReviewNote) => Promise<void>
  onReject: (reason: string | undefined, noteIds: string[]) => void
}

/** Course info, curriculum accordion, instructor and facts of one course version, with the review tools when `review` is set. */
export function CourseOverview({ data, sections, review }: { data: any; sections: any[]; review?: CourseReviewProps }) {
  return (
  <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
    <div className="lg:col-span-2 space-y-6">
      <Card>
        <CardHeader>
          <div className="flex justify-between items-start gap-4">
            <div>
              <div className="mb-2">
                <StatusBadge status={getCourseDisplayStatus(data)} />
              </div>
              <CardTitle className="text-2xl">{data.title}</CardTitle>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          {(data.images && data.images.length > 0) && (
            <div className="aspect-video w-full rounded-md overflow-hidden bg-muted border">
              <img
                src={data.images[0]?.imageUrl}
                alt={data.title}
                className="w-full h-full object-cover"
              />
            </div>
          )}
          <div>
            <h3 className="font-semibold text-lg mb-2">Mô tả khóa học</h3>
            <p className="text-muted-foreground leading-relaxed whitespace-pre-wrap">
              {data.description || "Chưa có mô tả"}
            </p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Chương trình giảng dạy</CardTitle>
          <CardDescription>
            Gồm {sections?.length || 0} phần • {sections?.reduce((acc: number, sec: any) => acc + (sec.lessons?.length || 0), 0) || 0} bài học • Tổng thời lượng {formatDuration(data.duration)}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Accordion multiple className="w-full space-y-4">
            {sections?.map((section: any) => (
              <AccordionItem key={section.id} value={section.id} className="border rounded-md px-4 bg-muted/30">
                <AccordionTrigger className="hover:no-underline">
                  <div className="flex flex-col items-start text-left w-full gap-1">
                    <span className="font-semibold">{section.title}</span>
                    <span className="text-xs text-muted-foreground flex items-center gap-2">
                      <Clock className="h-3 w-3" />
                      {section.lessons?.length || 0} bài giảng • {formatDuration(section.duration)}
                    </span>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="pt-2 pb-4">
                  <ul className="space-y-2 mt-2">
                    {section.lessons?.map((lesson: any) => (
                      <li key={lesson.id} className="group/lesson flex flex-wrap items-center justify-between gap-2 py-2 px-3 rounded-md hover:bg-muted/50 text-sm border bg-background">
                        <div className="flex items-center gap-3">
                          {<LessonIcon type={lesson.lessonType} />}
                          <span>{lesson.title}</span>
                          {lesson.isPreview && (
                            <Badge variant="secondary" className="text-[10px] h-5 px-1.5 ml-2">Preview</Badge>
                          )}
                        </div>
                        <span className="flex items-center gap-3">
                          <span className="text-muted-foreground text-xs">
                            {formatDuration(lesson.duration)}
                          </span>
                        </span>
                        {review && (
                          <LessonNoteEditor
                            lessonId={lesson.id}
                            lessonTitle={lesson.title}
                            isVideo={lesson.lessonType === 'VIDEO'}
                            noteCount={review.notes.filter((note) => note.lessonId === lesson.id).length}
                            saving={review.creating}
                            onSave={review.onCreate}
                          />
                        )}
                      </li>
                    ))}
                  </ul>
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </CardContent>
      </Card>
    </div>

    <div className="space-y-6">
      {review && <AiCourseCheckCard courseId={review.courseId} />}
      {review && (
        <ReviewNotesPanel
          courseTitle={data.title}
          notes={review.notes}
          loading={review.notesLoading}
          saving={review.saving}
          rejecting={review.rejecting}
          onCreate={review.onCreate}
          onUpdate={review.onUpdate}
          onDelete={review.onDelete}
          onReject={review.onReject}
        />
      )}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Thông tin Giảng viên</CardTitle>
        </CardHeader>
        <CardContent className="flex items-center gap-4">
          <div className="h-16 w-16 rounded-full overflow-hidden bg-muted shrink-0">
            {data.instructor?.avatarUrl ? (
              <img src={data.instructor.avatarUrl} alt={data.instructor.name} className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full flex items-center justify-center bg-gray-200 text-gray-500">
                {data.instructor?.name?.charAt(0) || "U"}
              </div>
            )}
          </div>
          <div>
            <h4 className="font-semibold">{data.instructor?.name}</h4>
            <p className="text-sm text-muted-foreground">{data.instructor?.email}</p>
            <div className="text-xs text-muted-foreground mt-1">Giới tính: {data.instructor?.gender === 'MALE' ? 'Nam' : 'Nữ'}</div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Chi tiết & Thông số</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
          <div className="flex justify-between items-center py-2 border-b">
            <span className="text-muted-foreground">Giá gốc:</span>
            <span className="font-semibold line-through text-muted-foreground">{formatPrice(data.price)}</span>
          </div>
          <div className="flex justify-between items-center py-2 border-b">
            <span className="text-muted-foreground">Giá bán:</span>
            <span className="font-bold text-primary text-lg">{formatPrice(data.discountedPrice !== undefined ? data.discountedPrice : data.price)}</span>
          </div>
          <div className="flex justify-between items-center py-2 border-b">
            <span className="text-muted-foreground">Giảm giá:</span>
            <Badge variant="destructive">{data.discountRate || 0}%</Badge>
          </div>
          <div className="flex justify-between items-center py-2 border-b">
            <span className="text-muted-foreground">Danh mục:</span>
            <Badge variant="outline">{data.category?.name}</Badge>
          </div>
          <div className="flex justify-between items-center py-2 border-b">
            <span className="text-muted-foreground flex items-center gap-2"><Star className="h-4 w-4" /> Đánh giá:</span>
            <span className="font-medium">{data.rating || 0}/5.0</span>
          </div>
          <div className="flex justify-between items-center py-2 border-b">
            <span className="text-muted-foreground flex items-center gap-2"><Users className="h-4 w-4" /> Học viên:</span>
            <span className="font-medium">{data.enrollmentCount || 0}</span>
          </div>
          <div className="flex justify-between items-center py-2 border-b">
            <span className="text-muted-foreground">Chứng chỉ:</span>
            <span className="font-medium">{data.hasCertificate ? 'Có cấp chứng chỉ' : 'Không có'}</span>
          </div>
          <div className="flex justify-between items-center py-2">
            <span className="text-muted-foreground">Gói Subscription:</span>
            <Badge variant={data.isInSubscription ? "default" : "secondary"} className={data.isInSubscription ? "bg-green-500 hover:bg-green-600" : ""}>
              {data.isInSubscription ? 'Có áp dụng' : 'Không áp dụng'}
            </Badge>
          </div>
        </CardContent>
      </Card>
    </div>
  </div>
  )
}
