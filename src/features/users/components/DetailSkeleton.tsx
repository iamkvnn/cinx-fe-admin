import { ArrowLeft } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"

const SHAPE = {
  user: { avatar: "h-12 w-12", twoLines: true, bio: false, metrics: 6, grid: "grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4" },
  instructor: { avatar: "h-14 w-14", twoLines: false, bio: true, metrics: 5, grid: "grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4" },
} as const

/** Loading state of the user and instructor detail pages: header, metrics row and a tab card. */
export function DetailSkeleton({ variant }: { variant: keyof typeof SHAPE }) {
  const shape = SHAPE[variant]
  return (
    <div className="space-y-6 pb-12">
      {/* Header Skeleton */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-card p-4 rounded-md border">
        <div className="flex items-center gap-4 w-full sm:w-auto">
          <Button variant="ghost" size="icon" disabled>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div className="flex items-center gap-4 w-full">
            <Skeleton className={`${shape.avatar} rounded-full shrink-0`} />
            <div className="space-y-2 w-48">
              <Skeleton className="h-5 w-full" />
              <Skeleton className="h-4 w-2/3" />
            </div>
          </div>
        </div>
        <div className="space-y-2 w-36 self-end sm:self-auto">
          <Skeleton className="h-4 w-full" />
          {shape.twoLines && <Skeleton className="h-4 w-5/6" />}
        </div>
      </div>

      {shape.bio && (
        <Card>
          <CardContent className="p-4 space-y-2">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-5/6" />
          </CardContent>
        </Card>
      )}

      {/* Metrics Overview Skeleton */}
      <div className={shape.grid}>
        {Array.from({ length: shape.metrics }).map((_, idx) => (
          <Card key={idx}>
            <CardContent className="p-4 flex flex-col items-center justify-center text-center space-y-2">
              <Skeleton className="h-9 w-9 rounded-full" />
              <div className="space-y-1 w-full flex flex-col items-center">
                <Skeleton className="h-3 w-16" />
                <Skeleton className="h-5 w-8" />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Tabs Skeleton */}
      <div className="w-full space-y-4">
        <div className="flex gap-2">
          <Skeleton className="h-9 w-32" />
          <Skeleton className="h-9 w-32" />
        </div>
        <Card>
          <CardHeader className="space-y-2">
            <Skeleton className="h-5 w-48" />
            <Skeleton className="h-4 w-72" />
          </CardHeader>
          <CardContent className="space-y-4">
            {Array.from({ length: 3 }).map((_, idx) => (
              <div key={idx} className="flex justify-between items-center py-2 border-b">
                <div className="flex items-center gap-3 w-1/2">
                  <Skeleton className="h-10 w-16" />
                  <Skeleton className="h-4 w-32" />
                </div>
                <Skeleton className="h-5 w-16" />
                <Skeleton className="h-4 w-24" />
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
