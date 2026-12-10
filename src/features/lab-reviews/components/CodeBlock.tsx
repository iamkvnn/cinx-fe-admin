import { cn } from "@/lib/utils"

/** Read-only monospace block for scripts and files an admin reviews; an empty text shows a muted placeholder. */
export function CodeBlock({ text, className }: { text: string; className?: string }) {
  if (!text.trim()) {
    return <p className="rounded-lg border border-dashed px-3 py-2 text-xs text-muted-foreground">Trống</p>
  }
  return (
    <pre
      role="textbox"
      aria-readonly="true"
      aria-multiline="true"
      tabIndex={0}
      className={cn(
        "max-h-80 overflow-auto rounded-lg border bg-slate-950 p-3 font-mono text-xs leading-relaxed whitespace-pre text-slate-100",
        className,
      )}
    >
      <code>{text}</code>
    </pre>
  )
}
