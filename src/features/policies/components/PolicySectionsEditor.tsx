import { ArrowDown, ArrowUp, PlusCircle, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import type { PolicyForm } from "../hooks/usePolicyForm"

/** The list of editable content sections of a policy draft. */
export function PolicySectionsEditor({ form }: { form: PolicyForm }) {
  const { sections, addSection, removeSection, updateSectionField, moveSection } = form
  return (
    <div className="space-y-4 border-t pt-4">
      <div className="flex justify-between items-center">
        <h3 className="font-bold text-sm text-foreground">Các mục nội dung ({sections.length})</h3>
        <Button type="button" variant="outline" size="sm" onClick={addSection}>
          <PlusCircle className="mr-1.5 h-4 w-4" /> Thêm mục
        </Button>
      </div>

      {sections.length === 0 ? (
        <div className="text-center py-6 border border-dashed rounded-xl text-xs text-muted-foreground">
          Chưa có mục nội dung nào. Bấm nút "Thêm mục" để bắt đầu soạn thảo.
        </div>
      ) : (
        <div className="space-y-4">
          {sections.map((sec, idx) => (
            <div key={idx} className="p-4 bg-muted/30 rounded-xl border border-border/80 space-y-3 relative group">
              <div className="flex justify-between items-center gap-2">
                <span className="text-xs font-bold text-primary flex items-center gap-1.5">
                  Mục {idx + 1} (Thứ tự: {sec.orderIndex})
                </span>
                <div className="flex items-center gap-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    onClick={() => moveSection(idx, "up")}
                    disabled={idx === 0}
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    onClick={() => moveSection(idx, "down")}
                    disabled={idx === sections.length - 1}
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 text-destructive hover:bg-destructive/10"
                    onClick={() => removeSection(idx)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label htmlFor={`section-${idx}-heading`} className="text-[10px] font-bold">Tiêu đề mục</label>
                  <Input
                    id={`section-${idx}-heading`}
                    placeholder="Nhập tiêu đề mục (ví dụ: 1. Quyền lợi)"
                    value={sec.heading}
                    onChange={(e) => updateSectionField(idx, "heading", e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor={`section-${idx}-anchor`} className="text-[10px] font-bold">Anchor liên kết (Tự sinh nếu trống)</label>
                  <Input
                    id={`section-${idx}-anchor`}
                    placeholder="vi-du: quyen-loi"
                    value={sec.anchor}
                    onChange={(e) => updateSectionField(idx, "anchor", e.target.value)}
                  />
                </div>
                <div className="space-y-1 md:col-span-2">
                  <label htmlFor={`section-${idx}-body`} className="text-[10px] font-bold">Nội dung (Markdown)</label>
                  <textarea
                    id={`section-${idx}-body`}
                    rows={4}
                    className="flex min-h-[80px] w-full rounded-md border border-input bg-card px-3 py-2 text-xs font-mono focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    placeholder="Nhập nội dung dưới dạng markdown..."
                    value={sec.bodyMarkdown}
                    onChange={(e) => updateSectionField(idx, "bodyMarkdown", e.target.value)}
                    required
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
