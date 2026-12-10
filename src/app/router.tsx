import { createBrowserRouter, Outlet } from 'react-router-dom'
import { AdminLayout } from '@/layouts/AdminLayout'
import { ProtectedRoute } from '@/components/common/ProtectedRoute'
import { LoginPage } from '@/features/auth/pages/LoginPage'
import { MfaPage } from '@/features/auth/pages/MfaPage'
import { MfaSetupPage } from '@/features/auth/pages/MfaSetupPage'
import { AuthDialogs } from '@/features/auth/components/AuthDialogs'
import { adminRouteObjects } from './routes'

export const router = createBrowserRouter([
  {
    // the step-up and change-password dialogs open over any screen
    element: (
      <>
        <Outlet />
        <AuthDialogs />
      </>
    ),
    children: [
  // ─── Public routes ────────────────────────────────────────────────────────
  { path: '/login', element: <LoginPage /> },
  { path: '/login/mfa', element: <MfaPage /> },
  { path: '/login/mfa/setup', element: <MfaSetupPage /> },

  // ─── Protected routes (require auth) ─────────────────────────────────────
  {
    element: <ProtectedRoute />,
    children: [
      {
        path: '/',
        element: <AdminLayout />,
        children: adminRouteObjects(),
      },
    ],
  },
    ],
  },
])
