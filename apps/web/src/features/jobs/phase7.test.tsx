import { type FileItem } from '@cloudvault/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { FileThumbnail } from '@/features/files/FileThumbnail';
import * as filesApi from '@/features/files/files.api';
import { ScanStatusBadge } from '@/features/files/ScanStatusBadge';
import * as jobsApi from '@/features/jobs/jobs.api';
import { QueueDashboard } from '@/features/jobs/QueueDashboard';

function renderWithQuery(ui: React.ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

describe('Phase 7 UI – Thumbnails, Scan Badges, and Queue Dashboard', () => {
  it('renders ScanStatusBadge states cleanly', () => {
    const { rerender } = render(<ScanStatusBadge scanStatus="clean" />);
    expect(screen.getByText('Clean')).toBeInTheDocument();

    rerender(<ScanStatusBadge scanStatus="infected" isQuarantined={true} />);
    expect(screen.getByText('Quarantined')).toBeInTheDocument();

    rerender(<ScanStatusBadge scanStatus="pending" />);
    expect(screen.getByText('Scanning')).toBeInTheDocument();
  });

  it('renders FileThumbnail image when thumbnail URL resolves', async () => {
    vi.spyOn(filesApi, 'getFileThumbnailRequest').mockResolvedValue({
      url: 'https://s3.local/thumb.webp',
    });

    const file: FileItem = {
      id: 'f1',
      ownerId: 'u1',
      folderId: null,
      name: 'photo.png',
      mimeType: 'image/png',
      sizeBytes: 1024,
      thumbnailKey: 'u1/photo.png.thumb.webp',
      status: 'ready',
      scanStatus: 'clean',
      isQuarantined: false,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    };

    renderWithQuery(<FileThumbnail file={file} />);

    const img = await screen.findByRole('img', { name: 'photo.png' });
    expect(img).toHaveAttribute('src', 'https://s3.local/thumb.webp');
  });

  it('renders QueueDashboard counts and dead-letter queue badge', async () => {
    vi.spyOn(jobsApi, 'getQueueDashboardRequest').mockResolvedValue({
      queues: [{ name: 'file-jobs', waiting: 2, active: 1, completed: 10, failed: 0, delayed: 0 }],
      deadLetterCount: 1,
    });

    renderWithQuery(<QueueDashboard />);

    expect(await screen.findByText('Background Queues')).toBeInTheDocument();
    expect(screen.getByText('file-jobs')).toBeInTheDocument();
    expect(screen.getByText('1 in dead-letter queue')).toBeInTheDocument();
  });
});
