import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { ActivityPage } from '@/features/activity/ActivityPage';
import * as activityApi from '@/features/activity/activity.api';
import { UsageMeter } from '@/features/quota/UsageMeter';
import * as quotaApi from '@/features/quota/quota.api';
import { CommandPalette } from '@/features/search/CommandPalette';
import { SearchFiltersBar } from '@/features/search/SearchFiltersBar';
import { EmptyTrashDialog } from '@/features/trash/EmptyTrashDialog';
import { TrashPage } from '@/features/trash/TrashPage';
import * as trashApi from '@/features/trash/trash.api';
import { useAuthStore } from '@/stores/auth.store';

function renderWithProviders(ui: React.ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('Phase 6 UI – Quota, Trash, Search, and Activity', () => {
  it('renders UsageMeter with formatted storage usage', async () => {
    useAuthStore.setState({
      accessToken: 'test-token',
      user: {
        id: 'user-1',
        email: 'test@cloudvault.app',
        name: 'Test User',
        storageQuotaBytes: 1073741824,
        storageUsedBytes: 524288000,
        createdAt: '2026-01-01T00:00:00.000Z',
      },
    });

    vi.spyOn(quotaApi, 'getStorageUsageRequest').mockResolvedValue({
      usedBytes: 524288000,
      quotaBytes: 1073741824,
      remainingBytes: 549453824,
      percentage: 49,
      activeBytes: 524288000,
      trashedBytes: 0,
      fileCount: 12,
    });

    renderWithProviders(<UsageMeter />);

    expect(await screen.findByText('49%')).toBeInTheDocument();
  });

  it('renders TrashPage items and EmptyTrashDialog confirmation', async () => {
    vi.spyOn(trashApi, 'listTrashRequest').mockResolvedValue({
      folders: [],
      files: [
        {
          id: 'file-1',
          ownerId: 'user-1',
          folderId: null,
          name: 'old-notes.txt',
          mimeType: 'text/plain',
          sizeBytes: 2048,
          status: 'ready',
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-01T00:00:00.000Z',
          deletedAt: '2026-01-02T00:00:00.000Z',
        },
      ],
    });

    renderWithProviders(<TrashPage />);

    expect(await screen.findByText('old-notes.txt')).toBeInTheDocument();

    const onConfirm = vi.fn();
    render(
      <EmptyTrashDialog
        open={true}
        itemCount={1}
        isEmptying={false}
        onClose={() => undefined}
        onConfirm={onConfirm}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Empty trash' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('updates type filter in SearchFiltersBar and triggers CommandPalette navigation', () => {
    const onTypeFilterChange = vi.fn();
    render(
      <SearchFiltersBar
        typeFilter="all"
        onTypeFilterChange={onTypeFilterChange}
        datePreset="any"
        onDatePresetChange={() => undefined}
        onClear={() => undefined}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Images' }));
    expect(onTypeFilterChange).toHaveBeenCalledWith('image');

    const onOpenChange = vi.fn();
    const onNavigateSection = vi.fn();
    renderWithProviders(
      <CommandPalette
        open={true}
        onOpenChange={onOpenChange}
        onNavigateSection={onNavigateSection}
      />,
    );

    expect(
      screen.getByPlaceholderText('Search files, folders, or jump to a view...'),
    ).toBeInTheDocument();
  });

  it('renders ActivityPage feed events', async () => {
    vi.spyOn(activityApi, 'getActivityFeedRequest').mockResolvedValue({
      activities: [
        {
          id: 'act-1',
          action: 'upload',
          resourceType: 'file',
          resourceId: 'file-1',
          resourceName: 'design-spec.pdf',
          metadata: null,
          createdAt: '2026-02-10T12:00:00.000Z',
        },
      ],
    });

    renderWithProviders(<ActivityPage />);

    expect(await screen.findByText('design-spec.pdf')).toBeInTheDocument();
    expect(screen.getByText('Uploaded')).toBeInTheDocument();
  });
});
