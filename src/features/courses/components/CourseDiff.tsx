/* eslint-disable @typescript-eslint/no-explicit-any */
import { PlayCircle, GitCompare, PlusCircle, MinusCircle, Edit, ArrowRight } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { formatDuration, formatPrice, getUniqueIds } from "../format"
import { LessonIcon } from "./LessonIcon"

/** One lesson of a course update, marked added, removed, changed or unchanged against the published one. */
function LessonDiff({ oldL, newL }: { oldL: any; newL: any }) {
  if (!oldL && newL) {
    return (
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-md bg-green-50/50 dark:bg-green-900/10 border border-green-200 dark:border-green-900/50 mt-2">
        <div className="flex items-center gap-2">
          <PlusCircle className="w-4 h-4 text-green-600 shrink-0" />
          <span className="text-green-700 dark:text-green-400 text-sm font-medium">Thêm bài mới: {newL.title}</span>
        </div>
        <span className="text-green-600 text-xs">{formatDuration(newL.duration)}</span>
      </div>
    )
  }
  if (oldL && !newL) {
    return (
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-md bg-red-50/50 dark:bg-red-900/10 border border-red-200 dark:border-red-900/50 mt-2">
        <div className="flex items-center gap-2">
          <MinusCircle className="w-4 h-4 text-red-600 shrink-0" />
          <span className="text-red-700 dark:text-red-400 text-sm font-medium line-through">Xóa bài: {oldL.title}</span>
        </div>
      </div>
    )
  }

  const titleChanged = (oldL.title || '').trim() !== (newL.title || '').trim();
  const durationChanged = Number(oldL.duration ?? 0) !== Number(newL.duration ?? 0);
  const orderChanged = oldL.orderIndex !== undefined && newL.orderIndex !== undefined && Number(oldL.orderIndex) !== Number(newL.orderIndex);

  if (!titleChanged && !durationChanged && !orderChanged) {
    return (
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-md bg-muted/20 border border-transparent mt-2">
        <span className="text-muted-foreground text-sm flex items-center gap-2">
          <LessonIcon type={newL.lessonType} /> {newL.title}
        </span>
        <span className="text-muted-foreground text-xs">{formatDuration(newL.duration)}</span>
      </div>
    )
  }

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-md bg-blue-50/30 dark:bg-blue-900/10 border border-blue-200 dark:border-blue-900/50 mt-2">
      <div className="flex items-start sm:items-center gap-2">
        <Edit className="w-4 h-4 text-blue-500 shrink-0 mt-0.5 sm:mt-0" />
        <div className="text-sm">
          {titleChanged ? (
            <div className="flex items-center gap-2 flex-wrap">
              <span className="line-through text-muted-foreground">{oldL.title}</span>
              <ArrowRight className="w-3 h-3 text-blue-500" />
              <span className="text-blue-700 dark:text-blue-400 font-medium">{newL.title}</span>
            </div>
          ) : (
            <span className="text-blue-700 dark:text-blue-400 font-medium">{newL.title}</span>
          )}
        </div>
      </div>
      <div className="flex items-center gap-4 text-xs ml-6 sm:ml-0">
        {orderChanged && (
          <span className="bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 px-2 py-0.5 rounded font-medium">
            Thứ tự: #{oldL.orderIndex ?? 0} → #{newL.orderIndex ?? 0}
          </span>
        )}
        {durationChanged && (
          <div className="text-xs flex items-center gap-1">
            <span className="line-through text-muted-foreground">{formatDuration(oldL.duration)}</span>
            <ArrowRight className="w-3 h-3 text-blue-500" />
            <span className="text-blue-600 font-medium">{formatDuration(newL.duration)}</span>
          </div>
        )}
        {!durationChanged && (
          <span className="text-muted-foreground">{formatDuration(newL.duration)}</span>
        )}
      </div>
    </div>
  )
}

/** One section of a course update, with its lessons, against the published one. */
function SectionDiff({ oldSec, newSec }: { oldSec: any; newSec: any }) {
  if (!oldSec && newSec) {
    return (
      <div className="p-4 bg-green-50/30 dark:bg-green-900/10 border-l-4 border-l-green-500 rounded-r-md">
        <div className="flex items-start gap-3">
          <PlusCircle className="w-5 h-5 text-green-600 mt-0.5 shrink-0" />
          <div className="w-full space-y-3">
            <div>
              <h4 className="font-semibold text-green-700 dark:text-green-400">Thêm phần mới: {newSec.title}</h4>
              {newSec.description && <p className="text-sm text-green-600/80 mt-1">{newSec.description}</p>}
            </div>
            <div className="space-y-2 border-l-2 border-green-200 dark:border-green-800 pl-4 ml-1 mt-2">
              {newSec.lessons?.map((l: any) => <LessonDiff key={l.id || 'new'} oldL={null} newL={l} />)}
            </div>
          </div>
        </div>
      </div>
    )
  }

  if (oldSec && !newSec) {
    return (
      <div className="p-4 bg-red-50/30 dark:bg-red-900/10 border-l-4 border-l-red-500 rounded-r-md">
        <div className="flex items-start gap-3">
          <MinusCircle className="w-5 h-5 text-red-600 mt-0.5 shrink-0" />
          <div>
            <h4 className="font-semibold text-red-700 dark:text-red-400 line-through">Đã xóa: {oldSec.title}</h4>
          </div>
        </div>
      </div>
    )
  }

  const titleChanged = (oldSec.title || '').trim() !== (newSec.title || '').trim();
  const descChanged = (oldSec.description || '').trim() !== (newSec.description || '').trim();
  const orderChanged = oldSec.orderIndex !== undefined && newSec.orderIndex !== undefined && Number(oldSec.orderIndex) !== Number(newSec.orderIndex);
  const lessonIds = getUniqueIds(oldSec.lessons, newSec.lessons);

  // Sort lessonIds by new sequence
  const sortedLessonIds = [...lessonIds].sort((a, b) => {
    const idxA = newSec.lessons?.findIndex((l: any) => l.id === a) ?? -1;
    const idxB = newSec.lessons?.findIndex((l: any) => l.id === b) ?? -1;
    if (idxA !== -1 && idxB !== -1) return idxA - idxB;
    if (idxA !== -1) return -1;
    if (idxB !== -1) return 1;
    const oldIdxA = oldSec.lessons?.findIndex((l: any) => l.id === a) ?? -1;
    const oldIdxB = oldSec.lessons?.findIndex((l: any) => l.id === b) ?? -1;
    return oldIdxA - oldIdxB;
  });

  const hasLessonChanges = lessonIds.some(lId => {
    const oL = oldSec.lessons?.find((l: any) => l.id === lId);
    const nL = newSec.lessons?.find((l: any) => l.id === lId);
    return !oL || !nL ||
      (oL.title || '').trim() !== (nL.title || '').trim() ||
      Number(oL.duration ?? 0) !== Number(nL.duration ?? 0) ||
      (oL.orderIndex !== undefined && nL.orderIndex !== undefined && Number(oL.orderIndex) !== Number(nL.orderIndex));
  });

  const isModified = titleChanged || descChanged || orderChanged || hasLessonChanges;

  return (
    <div className={`p-4 bg-card rounded-r-md border-y border-r ${isModified ? 'border-l-4 border-l-blue-500' : 'border-l-4 border-l-transparent'}`}>
      <div className="flex items-start gap-3">
        {isModified ? (
          <Edit className="w-5 h-5 text-blue-600 mt-0.5 shrink-0" />
        ) : (
          <div className="w-5 h-5 mt-0.5 shrink-0" />
        )}
        <div className="w-full space-y-4">
          <div>
            {titleChanged ? (
              <h4 className="font-semibold flex items-center gap-2 flex-wrap">
                <span className="line-through text-muted-foreground">{oldSec.title}</span>
                <ArrowRight className="w-4 h-4 text-blue-500" />
                <span className="text-blue-700 dark:text-blue-400">{newSec.title}</span>
                {orderChanged && (
                  <span className="text-xs bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 px-2 py-0.5 rounded font-normal">
                    Thứ tự phần: #{oldSec.orderIndex ?? 0} → #{newSec.orderIndex ?? 0}
                  </span>
                )}
              </h4>
            ) : (
              <h4 className="font-semibold flex items-center gap-2 flex-wrap">
                <span>{newSec.title}</span>
                {orderChanged && (
                  <span className="text-xs bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 px-2 py-0.5 rounded font-normal">
                    Thứ tự phần: #{oldSec.orderIndex ?? 0} → #{newSec.orderIndex ?? 0}
                  </span>
                )}
              </h4>
            )}
            {descChanged && (
              <div className="text-sm mt-2 p-2 bg-blue-50/50 dark:bg-blue-900/10 rounded border border-blue-100 dark:border-blue-900/50">
                <span className="line-through text-muted-foreground block mb-1">{oldSec.description}</span>
                <span className="text-blue-700 dark:text-blue-400 block">{newSec.description}</span>
              </div>
            )}
          </div>

          <div className="space-y-0 border-l-2 border-muted pl-4 ml-1">
            {sortedLessonIds.map(lId => {
              const oL = oldSec.lessons?.find((l: any) => l.id === lId)
              const nL = newSec.lessons?.find((l: any) => l.id === lId)
              return <LessonDiff key={(nL || oL)?.id || (nL ? 'new' : 'old')} oldL={oL} newL={nL} />
            })}
          </div>
        </div>
      </div>
    </div>
  )
}

interface CourseDiffProps {
  published: any
  course: any
  publishedCurriculum: any[]
  draftCurriculum: any[]
}

/** Field table and curriculum diff between the published course and the update under review. */
export function CourseDiff({ published, course, publishedCurriculum, draftCurriculum }: CourseDiffProps) {
  const rawSectionIds = getUniqueIds(publishedCurriculum, draftCurriculum)
  const sectionIds = [...rawSectionIds].sort((a, b) => {
    const idxA = draftCurriculum?.findIndex((s: any) => s.id === a) ?? -1
    const idxB = draftCurriculum?.findIndex((s: any) => s.id === b) ?? -1
    if (idxA !== -1 && idxB !== -1) return idxA - idxB
    if (idxA !== -1) return -1
    if (idxB !== -1) return 1
    const oldIdxA = publishedCurriculum?.findIndex((s: any) => s.id === a) ?? -1
    const oldIdxB = publishedCurriculum?.findIndex((s: any) => s.id === b) ?? -1
    return oldIdxA - oldIdxB
  })

  const isTitleChanged = published?.title !== course.title
  const isPriceChanged = Number(published?.price ?? 0) !== Number(course.price ?? 0)

  const oldDiscountedPrice = published?.discountedPrice !== undefined ? published.discountedPrice : (published?.price || 0)
  const newDiscountedPrice = course.discountedPrice !== undefined ? course.discountedPrice : (course.price || 0)
  const isDiscountedPriceChanged = Number(oldDiscountedPrice) !== Number(newDiscountedPrice)

  const isDurationChanged = Number(published?.duration ?? 0) !== Number(course.duration ?? 0)
  const isDescriptionChanged = (published?.description || '') !== (course.description || '')

  const isCategoryChanged = published?.category?.id !== course.category?.id
  const isCertificateChanged = published?.hasCertificate !== course.hasCertificate || published?.certificateTitle !== course.certificateTitle
  const isSubscriptionChanged = published?.isInSubscription !== course.isInSubscription

  return (
    <div className="space-y-6">
      <Card className="border-blue-100 dark:border-blue-900/50 shadow-sm">
        <CardHeader className="bg-blue-50/50 dark:bg-blue-900/10 border-b border-blue-100 dark:border-blue-900/50 pb-4">
          <CardTitle className="flex items-center gap-2 text-blue-700 dark:text-blue-400 text-lg">
            <GitCompare className="h-5 w-5" />
            Thông tin chung
          </CardTitle>
          <CardDescription>
            Các thay đổi về tên khóa học, giá bán, thời lượng và mô tả.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="w-50 font-semibold py-4">Trường thông tin</TableHead>
                <TableHead className="w-[40%] font-semibold py-4">Bản hiện tại (Đã xuất bản)</TableHead>
                <TableHead className="w-[40%] font-semibold py-4">Bản cập nhật (Đang xét duyệt)</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow>
                <TableCell className="font-medium align-top py-4">Tên khóa học</TableCell>
                <TableCell className={`align-top py-4 ${isTitleChanged ? 'text-muted-foreground line-through' : 'text-muted-foreground'}`}>{published?.title}</TableCell>
                <TableCell className={`align-top py-4 ${isTitleChanged ? 'text-green-600 font-medium bg-green-50/30 dark:bg-green-900/10' : 'text-muted-foreground'}`}>{course.title}</TableCell>
              </TableRow>
              <TableRow>
                <TableCell className="font-medium align-top py-4">Giá gốc</TableCell>
                <TableCell className={`align-top py-4 ${isPriceChanged ? 'text-muted-foreground line-through' : 'text-muted-foreground'}`}>{formatPrice(published?.price || 0)}</TableCell>
                <TableCell className={`align-top py-4 ${isPriceChanged ? 'text-green-600 font-medium bg-green-50/30 dark:bg-green-900/10' : 'text-muted-foreground'}`}>{formatPrice(course.price)}</TableCell>
              </TableRow>
              <TableRow>
                <TableCell className="font-medium align-top py-4">Giá bán</TableCell>
                <TableCell className={`align-top py-4 ${isDiscountedPriceChanged ? 'text-muted-foreground line-through' : 'text-muted-foreground'}`}>{formatPrice(published?.discountedPrice !== undefined ? published?.discountedPrice : published?.price || 0)}</TableCell>
                <TableCell className={`align-top py-4 ${isDiscountedPriceChanged ? 'text-green-600 font-medium bg-green-50/30 dark:bg-green-900/10' : 'text-muted-foreground'}`}>{formatPrice(course.discountedPrice !== undefined ? course.discountedPrice : course.price)}</TableCell>
              </TableRow>
              <TableRow>
                <TableCell className="font-medium align-top py-4">Danh mục</TableCell>
                <TableCell className={`align-top py-4 ${isCategoryChanged ? 'text-muted-foreground line-through' : 'text-muted-foreground'}`}>{published?.category?.name || "N/A"}</TableCell>
                <TableCell className={`align-top py-4 ${isCategoryChanged ? 'text-green-600 font-medium bg-green-50/30 dark:bg-green-900/10' : 'text-muted-foreground'}`}>{course.category?.name || "N/A"}</TableCell>
              </TableRow>
              <TableRow>
                <TableCell className="font-medium align-top py-4">Tổng thời lượng</TableCell>
                <TableCell className={`align-top py-4 ${isDurationChanged ? 'text-muted-foreground line-through' : 'text-muted-foreground'}`}>{formatDuration(published?.duration || 0)}</TableCell>
                <TableCell className={`align-top py-4 ${isDurationChanged ? 'text-green-600 font-medium bg-green-50/30 dark:bg-green-900/10' : 'text-muted-foreground'}`}>{formatDuration(course.duration)}</TableCell>
              </TableRow>
              <TableRow>
                <TableCell className="font-medium align-top py-4">Chứng chỉ</TableCell>
                <TableCell className={`align-top py-4 ${isCertificateChanged ? 'text-muted-foreground line-through' : 'text-muted-foreground'}`}>
                  {published?.hasCertificate ? `Có (${published.certificateTitle || "Chưa đặt tên"})` : "Không"}
                </TableCell>
                <TableCell className={`align-top py-4 ${isCertificateChanged ? 'text-green-600 font-medium bg-green-50/30 dark:bg-green-900/10' : 'text-muted-foreground'}`}>
                  {course.hasCertificate ? `Có (${course.certificateTitle || "Chưa đặt tên"})` : "Không"}
                </TableCell>
              </TableRow>
              <TableRow>
                <TableCell className="font-medium align-top py-4">Gói Subscription</TableCell>
                <TableCell className={`align-top py-4 ${isSubscriptionChanged ? 'text-muted-foreground line-through' : 'text-muted-foreground'}`}>
                  {published?.isInSubscription ? "Có áp dụng" : "Không áp dụng"}
                </TableCell>
                <TableCell className={`align-top py-4 ${isSubscriptionChanged ? 'text-green-600 font-medium bg-green-50/30 dark:bg-green-900/10' : 'text-muted-foreground'}`}>
                  {course.isInSubscription ? "Có áp dụng" : "Không áp dụng"}
                </TableCell>
              </TableRow>
              <TableRow>
                <TableCell className="font-medium align-top py-4">Mô tả</TableCell>
                <TableCell className={`text-sm whitespace-pre-wrap align-top py-4 ${isDescriptionChanged ? 'text-muted-foreground line-through' : 'text-muted-foreground'}`}>{published?.description}</TableCell>
                <TableCell className={`text-sm whitespace-pre-wrap align-top py-4 ${isDescriptionChanged ? 'text-green-600 font-medium bg-green-50/30 dark:bg-green-900/10' : 'text-muted-foreground'}`}>{course.description}</TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card className="border-blue-100 dark:border-blue-900/50 shadow-sm">
        <CardHeader className="bg-blue-50/50 dark:bg-blue-900/10 border-b border-blue-100 dark:border-blue-900/50 pb-4">
          <CardTitle className="flex items-center gap-2 text-blue-700 dark:text-blue-400 text-lg">
            <PlayCircle className="h-5 w-5" />
            Chương trình giảng dạy
          </CardTitle>
          <CardDescription>
            Chi tiết thêm, xóa, sửa các phần học (Sections) và bài giảng (Lessons) bên trong.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-4 space-y-4">
          {sectionIds.map(secId => (
            <SectionDiff
              key={secId}
              oldSec={publishedCurriculum?.find((s: any) => s.id === secId)}
              newSec={draftCurriculum?.find((s: any) => s.id === secId)}
            />
          ))}
        </CardContent>
      </Card>
    </div>
  )
}
