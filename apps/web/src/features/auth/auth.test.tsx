import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TooltipProvider } from '@/components/ui/tooltip';
import { useAuthStore } from '@/stores/auth.store';
import { LoginPage } from './LoginPage';
import { ProtectedRoute } from './ProtectedRoute';
import { RegisterPage } from './RegisterPage';

describe('Auth UI', () => {
  beforeEach(() => {
    useAuthStore.setState({ user: null, accessToken: null, isInitialized: true });
    vi.restoreAllMocks();
  });

  it('shows inline validation errors on invalid login submission', async () => {
    render(
      <TooltipProvider>
        <MemoryRouter initialEntries={['/login']}>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
          </Routes>
        </MemoryRouter>
      </TooltipProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByText('Please enter a valid email address')).toBeInTheDocument();
    expect(screen.getByText('Password is required')).toBeInTheDocument();
  });

  it('shows inline validation errors on mismatched passwords during registration', async () => {
    render(
      <TooltipProvider>
        <MemoryRouter initialEntries={['/register']}>
          <Routes>
            <Route path="/register" element={<RegisterPage />} />
          </Routes>
        </MemoryRouter>
      </TooltipProvider>,
    );

    fireEvent.change(screen.getByLabelText('Full name'), { target: { value: 'Alex Rivera' } });
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'alex@example.com' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'Password123' } });
    fireEvent.change(screen.getByLabelText('Confirm password'), {
      target: { value: 'Different123' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Create account' }));
    expect(await screen.findByText('Passwords do not match')).toBeInTheDocument();
  });

  it('redirects unauthenticated users from protected routes to /login', async () => {
    render(
      <TooltipProvider>
        <MemoryRouter initialEntries={['/']}>
          <Routes>
            <Route path="/login" element={<div>Login Screen</div>} />
            <Route element={<ProtectedRoute />}>
              <Route path="/" element={<div>Protected Vault</div>} />
            </Route>
          </Routes>
        </MemoryRouter>
      </TooltipProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText('Login Screen')).toBeInTheDocument();
    });
  });
});
