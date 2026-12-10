import { BarChart, Bar, CartesianGrid, XAxis, YAxis, Tooltip as RechartsTooltip, ResponsiveContainer } from 'recharts'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"

/** Learning hours per month over the last 12 months. */
export function UserActivityTab({ data, hasActivity }: { data: { month: string; hours: number }[]; hasActivity: boolean }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Biểu đồ thời gian học tập</CardTitle>
        <CardDescription>Tổng số giờ học viên đã dành ra để học trong 12 tháng qua.</CardDescription>
      </CardHeader>
      <CardContent>
        {!hasActivity ? (
          <div className="text-center py-3 bg-muted/40 rounded-md border border-dashed text-sm text-muted-foreground mb-4">
            Học viên chưa có hoạt động học tập thực tế. Dưới đây là biểu đồ thời gian học mặc định (0 giờ).
          </div>
        ) : null}
        <div className="h-[350px] w-full mt-4">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 20, right: 10, left: 0, bottom: 20 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--muted-foreground)/0.2)" />
              <XAxis
                dataKey="month"
                axisLine={false}
                tickLine={false}
                tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12 }}
                dy={10}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12 }}
              />
              <RechartsTooltip
                cursor={{ fill: 'rgba(0, 0, 0, 0.05)' }}
                contentStyle={{
                  backgroundColor: 'hsl(var(--popover))',
                  borderColor: 'hsl(var(--border))',
                  borderRadius: '8px',
                  boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)'
                }}
                labelStyle={{ color: 'hsl(var(--muted-foreground))', fontWeight: 'bold' }}
                itemStyle={{ color: 'hsl(var(--popover-foreground))' }}
              />
              <Bar
                dataKey="hours"
                fill="hsl(var(--primary))"
                radius={[4, 4, 0, 0]}
                barSize={40}
                name="Giờ học"
                minPointSize={4}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  )
}
