/* eslint-disable @typescript-eslint/no-explicit-any */
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer } from 'recharts'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { formatCurrency } from "@/lib/format"

/** Revenue per month over the last 12 months. */
export function InstructorRevenueTab({ data, hasRevenue }: { data: { month: string; revenue: number }[]; hasRevenue: boolean }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Biểu đồ Doanh thu (12 tháng gần nhất)</CardTitle>
        <CardDescription>Biến động doanh thu đem lại từ các khóa học của giảng viên.</CardDescription>
      </CardHeader>
      <CardContent>
        {!hasRevenue ? (
          <div className="text-center py-3 bg-muted/40 rounded-md border border-dashed text-sm text-muted-foreground mb-4">
            Giảng viên chưa phát sinh doanh thu. Dưới đây là biểu đồ doanh thu mặc định (0 ₫).
          </div>
        ) : null}
        <div className="h-[350px] w-full mt-4">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ top: 20, right: 20, left: 10, bottom: 20 }}>
              <defs>
                <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                </linearGradient>
              </defs>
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
                tickFormatter={(value) => `${value / 1000000}M`}
                tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12 }}
              />
              <RechartsTooltip
                formatter={(value: any) => [formatCurrency(Number(value)), "Doanh thu"]}
                cursor={{ stroke: 'rgba(0, 0, 0, 0.2)', strokeWidth: 1, strokeDasharray: '4 4' }}
                contentStyle={{
                  backgroundColor: 'hsl(var(--popover))',
                  borderColor: 'hsl(var(--border))',
                  borderRadius: '8px',
                  boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)'
                }}
                labelStyle={{ color: 'hsl(var(--muted-foreground))', fontWeight: 'bold' }}
                itemStyle={{ color: 'hsl(var(--popover-foreground))' }}
              />
              <Area
                type="monotone"
                dataKey="revenue"
                stroke="hsl(var(--primary))"
                strokeWidth={3}
                fillOpacity={1}
                fill="url(#colorRevenue)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  )
}
