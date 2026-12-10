import type { ComponentType } from 'react'
import type { RouteObject } from 'react-router-dom'
import {
  AlertTriangle,
  Bell,
  Bird,
  BookOpen,
  Cpu,
  Filter,
  FlaskConical,
  HelpCircle,
  LayoutDashboard,
  MessageSquareWarning,
  Shield,
  Sparkles,
  Tags,
  TerminalSquare,
  Ticket,
  User,
  UserSquare2,
  Users,
  type LucideIcon,
} from 'lucide-react'

/** One screen of the admin: where it lives, how it loads, and its sidebar entry when it has one. */
export interface AdminRoute {
  /** Relative to `/`; absent for the dashboard, the index route. */
  path?: string
  /** Each screen is its own chunk, loaded on first visit. */
  load: () => Promise<ComponentType>
  /** Absent for a detail screen, which is reached from its list. */
  nav?: { name: string; icon: LucideIcon }
}

/**
 * Every protected screen, in sidebar order. The router and the sidebar are both built from this table, so a screen
 * cannot have a route without its menu entry or the reverse.
 */
export const ADMIN_ROUTES: AdminRoute[] = [
  { load: () => import('@/features/dashboard/pages/DashboardPage').then((m) => m.DashboardPage), nav: { name: 'Dashboard', icon: LayoutDashboard } },
  { path: 'courses', load: () => import('@/features/courses/pages/CoursesPage').then((m) => m.CoursesPage), nav: { name: 'Khóa học', icon: BookOpen } },
  { path: 'courses/:id', load: () => import('@/features/courses/pages/CourseDetailPage').then((m) => m.CourseDetailPage) },
  { path: 'lab-reviews', load: () => import('@/features/lab-reviews/pages/LabReviewsPage').then((m) => m.LabReviewsPage), nav: { name: 'Duyệt lab root', icon: TerminalSquare } },
  { path: 'lab-reviews/:releaseId', load: () => import('@/features/lab-reviews/pages/LabReviewDetailPage').then((m) => m.LabReviewDetailPage) },
  { path: 'categories', load: () => import('@/features/categories/pages/CategoriesPage').then((m) => m.CategoriesPage), nav: { name: 'Danh mục', icon: Tags } },
  { path: 'featured', load: () => import('@/features/featured/pages/FeaturedContentPage').then((m) => m.FeaturedContentPage), nav: { name: 'Nội dung nổi bật', icon: Sparkles } },
  { path: 'daily-quiz', load: () => import('@/features/daily-quiz/pages/DailyQuizPage').then((m) => m.DailyQuizPage), nav: { name: 'Câu đố mỗi ngày', icon: HelpCircle } },
  { path: 'owl-skins', load: () => import('@/features/owl-skins/pages/OwlSkinsPage').then((m) => m.OwlSkinsPage), nav: { name: 'Skin cú', icon: Bird } },
  { path: 'users', load: () => import('@/features/users/pages/UsersPage').then((m) => m.UsersPage), nav: { name: 'Người dùng', icon: Users } },
  { path: 'users/:id', load: () => import('@/features/users/pages/UserDetailPage').then((m) => m.UserDetailPage) },
  { path: 'instructors', load: () => import('@/features/instructors/pages/InstructorsPage').then((m) => m.InstructorsPage), nav: { name: 'Giảng viên', icon: UserSquare2 } },
  { path: 'instructors/:id', load: () => import('@/features/instructors/pages/InstructorDetailPage').then((m) => m.InstructorDetailPage) },
  { path: 'reports', load: () => import('@/features/reports/pages/ReportsPage').then((m) => m.ReportsPage), nav: { name: 'Báo cáo', icon: AlertTriangle } },
  { path: 'ai-reports', load: () => import('@/features/ai-reports/pages/AiReportsPage').then((m) => m.AiReportsPage), nav: { name: 'Báo sai từ AI', icon: MessageSquareWarning } },
  { path: 'ai-models', load: () => import('@/features/ai-models/pages/AiModelsPage').then((m) => m.AiModelsPage), nav: { name: 'Model AI', icon: Cpu } },
  { path: 'experiments', load: () => import('@/features/analytics/pages/ExperimentsPage').then((m) => m.ExperimentsPage), nav: { name: 'Thí nghiệm', icon: FlaskConical } },
  { path: 'funnels', load: () => import('@/features/analytics/pages/FunnelPage').then((m) => m.FunnelPage), nav: { name: 'Phễu', icon: Filter } },
  { path: 'coupons', load: () => import('@/features/vouchers/pages/CouponsPage').then((m) => m.CouponsPage), nav: { name: 'Mã giảm giá', icon: Ticket } },
  { path: 'notifications', load: () => import('@/features/notifications/pages/NotificationsPage').then((m) => m.NotificationsPage), nav: { name: 'Thông báo', icon: Bell } },
  { path: 'policies', load: () => import('@/features/policies/pages/PoliciesPage').then((m) => m.PoliciesPage), nav: { name: 'Chính sách', icon: Shield } },
  { path: 'profile', load: () => import('@/features/users/pages/ProfilePage').then((m) => m.ProfilePage), nav: { name: 'Cá nhân', icon: User } },
]

/** The table as React Router children of the layout route. */
export function adminRouteObjects(): RouteObject[] {
  return ADMIN_ROUTES.map(({ path, load }) => {
    const lazy = async () => ({ Component: await load() })
    return path ? { path, lazy } : { index: true, lazy }
  })
}

/** The sidebar's entries, in the table's order. */
export const ADMIN_NAVIGATION = ADMIN_ROUTES.filter((route) => route.nav).map((route) => ({
  name: route.nav!.name,
  icon: route.nav!.icon,
  href: route.path ? `/${route.path}` : '/',
}))
