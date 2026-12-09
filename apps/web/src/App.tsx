import { LogOut } from 'lucide-react';
import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ThemeToggle } from '@/components/layout/ThemeToggle';
import { Button } from '@/components/ui/button';
import { ErrorBoundary } from '@/components/ui/ErrorBoundary';
import { ListSkeleton } from '@/components/ui/skeleton';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { logoutRequest } from '@/features/auth/auth.api';
import { NotificationBell } from '@/features/notifications/NotificationBell';
import { GuestRoute } from '@/features/auth/GuestRoute';
import { LoginPage } from '@/features/auth/LoginPage';
import { ProtectedRoute } from '@/features/auth/ProtectedRoute';
import { RegisterPage } from '@/features/auth/RegisterPage';
import { useAuthBootstrap } from '@/features/auth/useAuthBootstrap';
import { useAuthStore } from '@/stores/auth.store';

const AppShell = lazy(() =>
  import('@/components/layout/AppShell').then((mod) => ({ default: mod.AppShell })),
);
const PublicSharePage = lazy(() =>
  import('@/features/shares/PublicSharePage').then((mod) => ({ default: mod.PublicSharePage })),
);
const ForgotPasswordPage = lazy(() =>
  import('@/features/security/ForgotPasswordPage').then((mod) => ({
    default: mod.ForgotPasswordPage,
  })),
);
const ResetPasswordPage = lazy(() =>
  import('@/features/security/ResetPasswordPage').then((mod) => ({
    default: mod.ResetPasswordPage,
  })),
);

function TopBarActions() {
  const user = useAuthStore((s) => s.user);
  const clearAuth = useAuthStore((s) => s.clearAuth);

  async function handleLogout() {
    try {
      await logoutRequest();
    } finally {
      clearAuth();
    }
  }

  return (
    <div className="flex items-center gap-1">
      {user && <NotificationBell />}
      <ThemeToggle />
      {user && (
        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="ghost" size="icon" onClick={handleLogout} aria-label="Sign out">
              <LogOut className="h-4 w-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Sign out ({user.email})</TooltipContent>
        </Tooltip>
      )}
    </div>
  );
}

function AppRoutes() {
  useAuthBootstrap();

  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-4xl p-6">
          <ListSkeleton rows={4} label="Loading CloudVault" />
        </div>
      }
    >
      <Routes>
        <Route element={<GuestRoute />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
        </Route>

        <Route path="/share/:token" element={<PublicSharePage />} />

        <Route element={<ProtectedRoute />}>
          <Route path="/" element={<AppShell topBarActions={<TopBarActions />} />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}

export function App() {
  return (
    <TooltipProvider delayDuration={300}>
      <BrowserRouter>
        <ErrorBoundary fallbackTitle="Application error">
          <AppRoutes />
        </ErrorBoundary>
      </BrowserRouter>
    </TooltipProvider>
  );
}
