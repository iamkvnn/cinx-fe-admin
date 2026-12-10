import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import type { PolicyDetailResponse } from "@/types"
import { PolicyStatusBadge, PolicyTypeBadge } from "./PolicyBadges"

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  loading: boolean
  policy?: PolicyDetailResponse
}

/** Read-only view of one policy version with its sections. */
export function PolicyViewDialog({ open, onOpenChange, loading, policy }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[85vh] overflow-y-auto rounded-2xl">
        {loading ? (
          <div className="p-8 text-center text-muted-foreground text-sm">Đang tải chi tiết chính sách...</div>
        ) : (
          <div className="space-y-6">
            <DialogHeader>
              <div className="flex items-center gap-2 mb-2 flex-wrap">
                <PolicyTypeBadge type={policy?.policyType} />
                <PolicyStatusBadge status={policy?.status} />
                <span className="text-xs text-muted-foreground">Phiên bản v{policy?.versionNumber}</span>
              </div>
              <DialogTitle className="text-xl font-bold">{policy?.title}</DialogTitle>
              <DialogDescription>
                Slug: <code className="text-xs bg-muted px-1 rounded">{policy?.slug}</code>
                {policy?.effectiveAt && ` | Hiệu lực từ: ${new Date(policy.effectiveAt).toLocaleString("vi-VN")}`}
              </DialogDescription>
            </DialogHeader>

            {policy?.summary && (
              <div className="p-4 bg-muted/40 rounded-xl border">
                <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-1">Tóm tắt chính sách</h4>
                <p className="text-sm text-foreground leading-relaxed">{policy.summary}</p>
              </div>
            )}

            <div className="space-y-4">
              <h3 className="font-bold text-base border-b pb-2">Các phần nội dung ({policy?.sections?.length || 0})</h3>
              {policy?.sections && policy.sections.length > 0 ? (
                <div className="space-y-4">
                  {policy.sections
                    .slice()
                    .sort((a, b) => (a.orderIndex ?? 0) - (b.orderIndex ?? 0))
                    .map((sec, i) => (
                      <div key={sec.id || i} className="p-4 bg-card rounded-xl border border-border/80 shadow-sm space-y-2">
                        <h4 className="font-semibold text-sm text-foreground flex items-center gap-2">
                          <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-primary/10 text-primary text-[10px] font-bold">
                            {sec.orderIndex}
                          </span>
                          {sec.heading}
                        </h4>
                        {sec.anchor && (
                          <div className="text-[10px] text-muted-foreground font-mono">
                            Anchor: #{sec.anchor}
                          </div>
                        )}
                        <p className="text-xs text-muted-foreground whitespace-pre-wrap font-mono bg-muted/20 p-3 rounded-lg border max-h-48 overflow-y-auto">
                          {sec.bodyMarkdown}
                        </p>
                      </div>
                    ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground text-center py-4">Chính sách này không chứa phần nội dung nào.</p>
              )}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
