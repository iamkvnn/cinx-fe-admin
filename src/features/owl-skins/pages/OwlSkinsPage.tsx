import * as React from "react"
import { CalendarDays, CircleX, Flame, Gift, Info, Pencil, RefreshCw } from "lucide-react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { Switch } from "@/components/ui/switch"
import { OwlSkinsApi, type OwlSkin } from "../api"
import { SeasonDatesDialog, viDate } from "../components/SeasonDatesDialog"

const KEY = ["owl-skins"] as const
const SLOT: Record<OwlSkin["slot"], string> = { PALETTE: "Màu lông", HEAD: "Đầu", FACE: "Mặt", EFFECT: "Hiệu ứng", HOLD: "Cầm tay" }

function RuleBadge({ skin }: { skin: OwlSkin }) {
  if (skin.unlockRule === "FREE") return <Badge variant="secondary">Miễn phí</Badge>
  if (skin.unlockRule === "STREAK") return <Badge variant="outline" className="gap-1 text-primary"><Flame className="h-3 w-3" />Chuỗi {skin.streakDays} ngày</Badge>
  return <Badge variant="outline" className="gap-1 text-primary"><Gift className="h-3 w-3" />Theo mùa</Badge>
}

/**
 * The tutor owl's skin catalog (ui-spec "Skin cú", the Daily quiz pattern): switch items on or off at once, date the
 * season items in a dialog. The art ships in the web app's Rive file, so items are added with a release, not here.
 */
export function OwlSkinsPage() {
  const queryClient = useQueryClient()
  const [editing, setEditing] = React.useState<OwlSkin | null>(null)
  const { data, isLoading, isError, refetch } = useQuery({ queryKey: KEY, queryFn: OwlSkinsApi.list })
  const skins = data ?? []
  const refresh = () => queryClient.invalidateQueries({ queryKey: KEY })
  const toggle = useMutation({ mutationFn: (v: { code: string; active: boolean }) => OwlSkinsApi.update(v.code, { active: v.active }), onSettled: refresh })

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Skin cú</h2>
        <p className="text-sm text-muted-foreground">Món đồ cho cú gia sư: bật hoặc tắt từng món, đặt ngày cho món theo mùa (giờ Việt Nam).</p>
      </div>

      {isError ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-2 py-8 text-center" role="alert">
            <CircleX className="h-7 w-7 text-destructive" />
            <p className="font-semibold">Không tải được danh mục skin</p>
            <p className="text-sm text-muted-foreground">Có thể mạng hoặc dịch vụ learning đang gián đoạn.</p>
            <Button variant="outline" onClick={() => void refetch()}><RefreshCw className="mr-2 h-4 w-4" />Thử lại</Button>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Danh mục ({skins.length})</CardTitle>
            <CardDescription>Hình của từng món nằm trong file Rive của web; thêm món mới cần một bản phát hành.</CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="space-y-2">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-16 w-full" />)}</div>
            ) : skins.length === 0 ? (
              <p className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">Chưa có món nào. Danh mục được thêm cùng bản phát hành web.</p>
            ) : (
              <ul className="divide-y rounded-md border">
                {skins.map((skin) => (
                  <li key={skin.code} className="flex items-center gap-3 p-3">
                    <img src={`/owl-skins/owl-${skin.code}.png`} alt="" className="h-12 w-12 shrink-0 rounded-[10px] bg-[linear-gradient(180deg,#f3f2fc,#eceaf8)] object-contain" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{skin.name}</p>
                      <p className="font-mono text-xs text-muted-foreground">{skin.code}</p>
                    </div>
                    <div className="flex w-56 flex-wrap gap-1.5"><Badge variant="outline">{SLOT[skin.slot]}</Badge><RuleBadge skin={skin} /></div>
                    <div className="flex w-72 items-center gap-1.5 text-sm text-muted-foreground">
                      {skin.unlockRule === "SEASON" ? (
                        <>
                          <CalendarDays className="h-4 w-4" />{viDate(skin.seasonStartsOn)} – {viDate(skin.seasonEndsOn)}
                          <Button size="icon" variant="ghost" aria-label="Sửa ngày mùa" title="Sửa ngày mùa" onClick={() => setEditing(skin)}><Pencil className="h-4 w-4" /></Button>
                        </>
                      ) : null}
                    </div>
                    {!skin.active && <Badge variant="secondary">Đang tắt</Badge>}
                    <Switch checked={skin.active} aria-label={`Hiển thị ${skin.name}`} disabled={toggle.isPending && toggle.variables?.code === skin.code}
                      onCheckedChange={(active: boolean) => toggle.mutate({ code: skin.code, active })} />
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      )}

      <p className="flex items-start gap-2 text-sm text-muted-foreground">
        <Info className="mt-0.5 h-4 w-4 shrink-0" />
        Món theo chuỗi mở theo kỷ lục chuỗi ngày học của học viên. Món theo mùa được tặng khi học viên học xong một bài trong khoảng ngày này, và giữ mãi. Tắt một món: học viên đang mặc sẽ về mặc định.
      </p>

      <SeasonDatesDialog skin={editing} onOpenChange={(open) => { if (!open) setEditing(null) }} onSaved={refresh} />
    </div>
  )
}
