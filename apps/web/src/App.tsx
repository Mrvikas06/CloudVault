import { LogOut } from 'lucide-react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from '@/components/layout/AppShell';
import { ThemeToggle } from '@/components/layout/ThemeToggle';
import { Button } from '@/components/ui/button';
import { ErrorBoundary } from '@/components/ui/ErrorBoundary';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { logoutRequest } from '@/features/auth/auth.api';
import { GuestRoute } from '@/features/auth/GuestRoute';
import { LoginPage } from '@/features/auth/LoginPage';
import { ProtectedRoute } from '@/features/auth/ProtectedRoute';
import { RegisterPage } from '@/features/auth/RegisterPage';
import { useAuthBootstrap } from '@/features/auth/useAuthBootstrap';
import { PublicSharePage } from '@/features/shares/PublicSharePage';
import { useAuthStore } from '@/stores/auth.store';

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
    <Routes>
      <Route element={<GuestRoute />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
      </Route>

      <Route path="/share/:token" element={<PublicSharePage />} />

      <Route element={<ProtectedRoute />}>
        <Route path="/" element={<AppShell topBarActions={<TopBarActions />} />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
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
