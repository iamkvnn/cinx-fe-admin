import type { ReactNode } from "react"
import type { LucideIcon } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { cn } from "@/lib/utils"

interface Props {
  icon: LucideIcon
  /** Background and text colour classes of the icon bubble. */
  tone: string
  label: string
  children: ReactNode
  className?: string
  valueClassName?: string
}

/** One figure of a detail page's metrics row: icon bubble, label and value. */
export function MetricCard({ icon: Icon, tone, label, children, className, valueClassName }: Props) {
  return (
    <Card className={className}>
      <CardContent className="p-4 flex flex-col items-center justify-center text-center space-y-2">
        <div className={cn("p-2 rounded-full", tone)}>
          <Icon className="h-5 w-5" />
        </div>
        <div>
          <p className="text-xs text-muted-foreground">{label}</p>
          <h3 className={cn("text-xl font-bold", valueClassName)}>{children}</h3>
        </div>
      </CardContent>
    </Card>
  )
}
