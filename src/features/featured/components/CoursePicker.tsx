import * as React from "react"
import { Plus, Search } from "lucide-react"
import { useQuery } from "@tanstack/react-query"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { FeaturedApi, type CourseSummary } from "@/features/featured/api"

interface CoursePickerProps {
  /** Course ids already chosen; they are shown as added and cannot be picked again. */
  excludeIds: string[]
  onPick: (course: CourseSummary) => void
  disabled?: boolean
}

/** Searches published courses (public list) and lets the admin pick one. */
export function CoursePicker({ excludeIds, onPick, disabled }: CoursePickerProps) {
  const [term, setTerm] = React.useState("")
  const [query, setQuery] = React.useState("")

  React.useEffect(() => {
    const t = setTimeout(() => setQuery(term.trim()), 300)
    return () => clearTimeout(t)
  }, [term])

  const { data, isFetching } = useQuery({
    queryKey: ["featured-course-search", query],
    queryFn: () => FeaturedApi.searchPublishedCourses(query),
  })
  const results = data ?? []

  return (
    <div className="space-y-2">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          className="pl-9"
          placeholder="Tìm khoá học đã xuất bản..."
          value={term}
          onChange={(e) => setTerm(e.target.value)}
        />
      </div>
      <div className="max-h-60 overflow-y-auto rounded-md border divide-y">
        {isFetching && results.length === 0 && <p className="p-3 text-sm text-muted-foreground">Đang tìm...</p>}
        {!isFetching && results.length === 0 && <p className="p-3 text-sm text-muted-foreground">Không có khoá học nào khớp.</p>}
        {results.map((course) => {
          const added = excludeIds.includes(course.id)
          return (
            <div key={course.id} className="flex items-center gap-3 p-2">
              {course.images?.[0]?.imageUrl ? (
                <img src={course.images[0].imageUrl} alt="" className="h-9 w-14 rounded object-cover" />
              ) : (
                <div className="h-9 w-14 rounded bg-muted" />
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{course.title}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {course.category?.name ?? "—"} · {course.instructor?.name ?? "—"}
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                variant={added ? "ghost" : "outline"}
                disabled={added || disabled}
                onClick={() => onPick(course)}
              >
                {added ? "Đã thêm" : <><Plus className="mr-1 h-3.5 w-3.5" />Thêm</>}
              </Button>
            </div>
          )
        })}
      </div>
    </div>
  )
}
