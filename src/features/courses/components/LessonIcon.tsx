import { PlayCircle, FileText, HelpCircle, ClipboardList, SquareCode } from "lucide-react"

export function LessonIcon({ type }: { type?: string }) {
  switch (type) {
    case "VIDEO": return <PlayCircle className="h-4 w-4 shrink-0 text-primary" />
    case "ARTICLE": return <FileText className="h-4 w-4 shrink-0 text-primary" />
    case "QUIZ": return <HelpCircle className="h-4 w-4 shrink-0 text-primary" />
    case "ASSIGNMENT": return <ClipboardList className="h-4 w-4 shrink-0 text-primary" />
    case "LAB": return <SquareCode className="h-4 w-4 shrink-0 text-primary" />
    default: return <PlayCircle className="h-4 w-4 shrink-0 text-primary" />
  }
}
