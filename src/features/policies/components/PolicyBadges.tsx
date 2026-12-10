import { Badge } from "@/components/ui/badge"

export function PolicyTypeBadge({ type }: { type?: string }) {
  switch (type) {
    case "PRIVACY": return <Badge variant="secondary" className="bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300">Quyền riêng tư</Badge>
    case "TERMS": return <Badge variant="secondary" className="bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300">Điều khoản sử dụng</Badge>
    case "REFUND": return <Badge variant="secondary" className="bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-300">Hoàn tiền</Badge>
    case "COOKIE": return <Badge variant="secondary" className="bg-teal-100 text-teal-800 dark:bg-teal-900/30 dark:text-teal-300">Cookies</Badge>
    default: return <Badge variant="secondary">Tổng quan</Badge>
  }
}

export function PolicyStatusBadge({ status }: { status?: string }) {
  switch (status) {
    case "PUBLISHED": return <Badge variant="secondary" className="bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300 font-semibold">Công khai</Badge>
    case "DRAFT": return <Badge variant="secondary" className="bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300 font-semibold">Bản nháp</Badge>
    case "ARCHIVED": return <Badge variant="secondary" className="bg-slate-100 text-slate-800 dark:bg-slate-900/30 dark:text-slate-300">Lưu trữ</Badge>
    default: return <Badge variant="secondary">{status}</Badge>
  }
}
