import * as React from "react"
import { Plus, Trash2 } from "lucide-react"
import { useQuery } from "@tanstack/react-query"
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { AnalyticsApi, eventLabel } from "../api"
import { EventSelect } from "../components/EventSelect"

// days are Vietnam days, as the reporting service counts them
const vietnamDay = (offsetDays = 0) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date(Date.now() + offsetDays * 86_400_000))

/** How many learners go through 2-5 product events in order, between two days (raw events cover the last 180). */
export function FunnelPage() {
  const catalog = useQuery({ queryKey: ["event-catalog"], queryFn: AnalyticsApi.catalog, staleTime: Infinity })
  const [steps, setSteps] = React.useState<string[]>(["recommendation_shown", "recommendation_clicked"])
  const [from, setFrom] = React.useState(() => vietnamDay(-29))
  const [to, setTo] = React.useState(() => vietnamDay())
  const [asked, setAsked] = React.useState<{ steps: string[]; from: string; to: string } | null>(null)
  const funnel = useQuery({
    queryKey: ["funnel", asked],
    queryFn: () => AnalyticsApi.funnel(asked!.steps, asked!.from, asked!.to),
    enabled: asked !== null,
  })

  const ready = steps.length >= 2 && steps.every(Boolean) && steps.every((s, i) => i === 0 || s !== steps[i - 1]) && from <= to
  const rows = (funnel.data?.steps ?? []).map((step, i, all) => ({
    name: eventLabel(step.name),
    users: step.users,
    fromPrevious: i === 0 ? null : all[i - 1].users ? step.users / all[i - 1].users : null,
    fromFirst: all[0].users ? step.users / all[0].users : null,
  }))
  const percent = (value: number | null) => (value === null ? "N/A" : `${(value * 100).toFixed(1)}%`)

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Phễu</h2>
        <p className="text-sm text-muted-foreground">
          Một bước chỉ được tính khi học viên đã làm bước trước đó. Chỉ có học viên bật "Thống kê sử dụng"; sự kiện có thể thiếu vài lượt.
        </p>
      </div>

      <Card>
        <CardContent className="grid gap-4 pt-6">
          <div className="grid gap-2">
            <Label>Các bước, theo thứ tự</Label>
            {steps.map((step, i) => (
              <div key={i} className="flex items-center gap-2">
                <span className="w-6 text-sm font-semibold text-muted-foreground">{i + 1}.</span>
                <div className="flex-1">
                  <EventSelect catalog={catalog.data} value={step}
                    onChange={(name) => setSteps((all) => all.map((s, k) => (k === i ? name : s)))} />
                </div>
                <Button variant="ghost" size="icon" aria-label="Bỏ bước" disabled={steps.length <= 2}
                  onClick={() => setSteps((all) => all.filter((_, k) => k !== i))}><Trash2 className="h-4 w-4" /></Button>
              </div>
            ))}
            {steps.length < 5 && (
              <Button variant="outline" size="sm" className="justify-self-start" onClick={() => setSteps((all) => [...all, ""])}>
                <Plus className="mr-1 h-3.5 w-3.5" />Thêm bước
              </Button>
            )}
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <div className="grid gap-1.5"><Label htmlFor="funnel-from">Từ ngày</Label><Input id="funnel-from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></div>
            <div className="grid gap-1.5"><Label htmlFor="funnel-to">Đến ngày</Label><Input id="funnel-to" type="date" value={to} max={vietnamDay()} onChange={(e) => setTo(e.target.value)} /></div>
            <Button disabled={!ready || funnel.isFetching} onClick={() => setAsked({ steps, from, to })}>Xem phễu</Button>
          </div>
        </CardContent>
      </Card>

      {asked && (
        <Card>
          <CardHeader>
            <CardTitle>Học viên qua từng bước</CardTitle>
            <CardDescription>{asked.from} đến {asked.to} (giờ Việt Nam)</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-6">
            <div className="h-[280px]">
              {rows.length === 0 ? (
                <div className="flex h-full items-center justify-center text-sm text-muted-foreground">{funnel.isFetching ? "Đang tính…" : "Không có dữ liệu."}</div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={rows} margin={{ top: 20, right: 20, left: 10, bottom: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--muted-foreground)/0.2)" />
                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} dy={10} />
                    <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} />
                    <Tooltip formatter={(value) => [Number(value).toLocaleString("vi-VN"), "Học viên"]}
                      contentStyle={{ backgroundColor: "hsl(var(--popover))", borderColor: "hsl(var(--border))", borderRadius: "8px" }} />
                    <Bar dataKey="users" fill="oklch(0.685 0.169 237.323)" radius={[4, 4, 0, 0]} barSize={48} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
            {rows.length > 0 && (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Bước</TableHead>
                    <TableHead className="text-right">Học viên</TableHead>
                    <TableHead className="text-right">So với bước trước</TableHead>
                    <TableHead className="text-right">So với bước đầu</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((row, i) => (
                    <TableRow key={i}>
                      <TableCell>{i + 1}. {row.name}</TableCell>
                      <TableCell className="text-right">{row.users.toLocaleString("vi-VN")}</TableCell>
                      <TableCell className="text-right">{i === 0 ? "" : percent(row.fromPrevious)}</TableCell>
                      <TableCell className="text-right">{percent(row.fromFirst)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  )
}
