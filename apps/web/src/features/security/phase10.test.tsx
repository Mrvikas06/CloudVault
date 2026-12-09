import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { LanguageSwitcher } from '@/components/layout/LanguageSwitcher';
import { AdminDashboardPage } from '@/features/admin/AdminDashboardPage';
import * as collabApi from '@/features/collaboration/collaboration.api';
import { FileCommentsPanel } from '@/features/collaboration/FileCommentsPanel';
import { RoleBadge } from '@/features/collaboration/RoleBadge';
import { SharedWithMePage } from '@/features/collaboration/SharedWithMePage';
import { NotificationBell } from '@/features/notifications/NotificationBell';
import * as notifApi from '@/features/notifications/notifications.api';
import { ForgotPasswordPage } from '@/features/security/ForgotPasswordPage';
import { ResetPasswordPage } from '@/features/security/ResetPasswordPage';
import * as secApi from '@/features/security/security.api';
import { SecuritySettingsPage } from '@/features/security/SecuritySettingsPage';
import * as apiClient from '@/lib/api-client';
import { useLocaleStore } from '@/lib/i18n';

function renderWithProviders(ui: React.ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('Phase 10 UI – Collaboration, Security, Notifications, Admin, and i18n', () => {
  it('renders ForgotPasswordPage, ResetPasswordPage, and SecuritySettingsPage', async () => {
    vi.spyOn(secApi, 'getTotpStatusRequest').mockResolvedValue({
      enabled: false,
      remainingRecoveryCodes: 0,
    });
    vi.spyOn(secApi, 'listSessionsRequest').mockResolvedValue({
      sessions: [
        {
          id: 'sess-12345678',
          familyId: 'fam-1',
          createdAt: '2026-01-01T00:00:00.000Z',
          expiresAt: '2026-01-08T00:00:00.000Z',
        },
      ],
    });

    renderWithProviders(<ForgotPasswordPage />);
    expect(screen.getByText('Reset password')).toBeInTheDocument();

    renderWithProviders(<ResetPasswordPage />);
    expect(screen.getByText('Choose a new password')).toBeInTheDocument();

    renderWithProviders(<SecuritySettingsPage />);
    expect(await screen.findByText('Session sess-123')).toBeInTheDocument();
  });

  it('renders SharedWithMePage, RoleBadge, FileCommentsPanel, NotificationBell, and AdminDashboardPage', async () => {
    vi.spyOn(collabApi, 'listSharedWithMeRequest').mockResolvedValue({
      items: [
        {
          id: 's1',
          ownerId: 'u1',
          recipientUserId: 'u2',
          resourceType: 'file',
          fileId: 'f1',
          folderId: null,
          role: 'editor',
          resourceName: 'roadmap.pdf',
          ownerEmail: 'owner@cloudvault.app',
          createdAt: '2026-01-01T00:00:00.000Z',
        },
      ],
    });
    vi.spyOn(collabApi, 'listFileCommentsRequest').mockResolvedValue({
      comments: [
        {
          id: 'c1',
          fileId: 'f1',
          authorId: 'u1',
          authorName: 'Alice',
          body: 'Ship it!',
          createdAt: '2026-01-01T00:00:00.000Z',
        },
      ],
    });
    vi.spyOn(notifApi, 'listNotificationsRequest').mockResolvedValue({
      notifications: [
        {
          id: 'n1',
          type: 'share',
          title: 'File shared',
          body: 'Alice shared roadmap.pdf',
          isRead: false,
          createdAt: '2026-01-01T00:00:00.000Z',
        },
      ],
    });
    vi.spyOn(apiClient, 'apiFetch').mockImplementation(async (path: string) => {
      if (path === '/admin/stats') {
        return { totalUsers: 5, totalFiles: 20, totalUsedBytes: 4096, quarantinedFiles: 1 };
      }
      if (path === '/admin/users') {
        return { users: [] };
      }
      return {};
    });

    renderWithProviders(<SharedWithMePage />);
    expect(await screen.findByText('roadmap.pdf')).toBeInTheDocument();

    render(<RoleBadge role="editor" />);
    expect(screen.getAllByText('editor').length).toBeGreaterThanOrEqual(1);

    renderWithProviders(<FileCommentsPanel fileId="f1" />);
    expect(await screen.findByText('Ship it!')).toBeInTheDocument();

    renderWithProviders(<NotificationBell />);
    expect(await screen.findByText('1')).toBeInTheDocument();

    renderWithProviders(<AdminDashboardPage />);
    expect(await screen.findByText('Admin Dashboard')).toBeInTheDocument();
  });

  it('toggles i18n locale in LanguageSwitcher', () => {
    useLocaleStore.setState({ locale: 'en' });
    render(<LanguageSwitcher />);
    const btn = screen.getByRole('button', { name: 'Switch language to ES' });
    fireEvent.click(btn);
    expect(useLocaleStore.getState().locale).toBe('es');
  });
});
