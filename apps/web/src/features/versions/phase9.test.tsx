import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { DedupeWarningDialog } from '@/features/files/DedupeWarningDialog';
import * as filesApi from '@/features/files/files.api';
import { RecentPage } from '@/features/files/RecentPage';
import { StarredPage } from '@/features/files/StarredPage';
import { AudioPreview } from '@/features/preview/AudioPreview';
import { VideoPreview } from '@/features/preview/VideoPreview';
import { AnalyticsDashboard } from '@/features/quota/AnalyticsDashboard';
import * as quotaApi from '@/features/quota/quota.api';
import { ColorLabelBadge } from '@/features/tags/ColorLabelBadge';
import { TagFilterBar } from '@/features/tags/TagFilterBar';
import * as tagsApi from '@/features/tags/tags.api';
import { VersionHistoryPanel } from '@/features/versions/VersionHistoryPanel';
import * as versionsApi from '@/features/versions/versions.api';

function renderWithQuery(ui: React.ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

describe('Phase 9 UI – Power Features', () => {
  it('renders StarredPage and RecentPage files', async () => {
    const sampleFile = {
      id: 'f1',
      ownerId: 'u1',
      folderId: null,
      name: 'starred-doc.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 2048,
      status: 'ready' as const,
      isStarred: true,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-02T00:00:00.000Z',
    };
    vi.spyOn(filesApi, 'listStarredFilesRequest').mockResolvedValue({ files: [sampleFile] });
    vi.spyOn(filesApi, 'listRecentFilesRequest').mockResolvedValue({ files: [sampleFile] });

    renderWithQuery(<StarredPage />);
    expect(await screen.findByText('starred-doc.pdf')).toBeInTheDocument();

    renderWithQuery(<RecentPage />);
    expect((await screen.findAllByText('starred-doc.pdf')).length).toBeGreaterThanOrEqual(1);
  });

  it('renders DedupeWarningDialog and VersionHistoryPanel', async () => {
    const onUploadAnyway = vi.fn();
    render(
      <DedupeWarningDialog
        open={true}
        fileName="dup.txt"
        duplicates={[
          {
            id: 'f1',
            ownerId: 'u1',
            folderId: null,
            name: 'existing-dup.txt',
            mimeType: 'text/plain',
            sizeBytes: 120,
            status: 'ready',
            createdAt: '2026-01-01T00:00:00.000Z',
            updatedAt: '2026-01-01T00:00:00.000Z',
          },
        ]}
        onSkip={() => undefined}
        onUploadAnyway={onUploadAnyway}
      />,
    );
    expect(screen.getByText('existing-dup.txt')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Upload anyway' }));
    expect(onUploadAnyway).toHaveBeenCalledTimes(1);

    vi.spyOn(versionsApi, 'listVersionsRequest').mockResolvedValue({
      versions: [
        {
          id: 'v1',
          fileId: 'f1',
          versionNumber: 2,
          mimeType: 'text/plain',
          sizeBytes: 512,
          contentHash: null,
          createdAt: '2026-01-03T00:00:00.000Z',
        },
      ],
    });
    renderWithQuery(
      <VersionHistoryPanel
        open={true}
        fileId="f1"
        fileName="notes.txt"
        onClose={() => undefined}
      />,
    );
    expect(await screen.findByText('Version 2')).toBeInTheDocument();
  });

  it('renders TagFilterBar, ColorLabelBadge, media players, and AnalyticsDashboard', async () => {
    vi.spyOn(tagsApi, 'listTagsRequest').mockResolvedValue({
      tags: [{ id: 't1', name: 'Work', color: 'blue', createdAt: '2026-01-01T00:00:00.000Z' }],
    });
    vi.spyOn(quotaApi, 'getStorageAnalyticsRequest').mockResolvedValue({
      byType: [{ category: 'images', bytes: 1024, count: 2 }],
      largestFiles: [{ id: 'f1', name: 'hero.png', mimeType: 'image/png', sizeBytes: 700 }],
      growthByMonth: [{ month: '2026-01', bytes: 1024 }],
    });

    const onSelectTag = vi.fn();
    renderWithQuery(<TagFilterBar selectedTagId={null} onSelectTag={onSelectTag} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Work' }));
    expect(onSelectTag).toHaveBeenCalledWith('t1');

    render(<ColorLabelBadge colorLabel="emerald" />);
    expect(screen.getByLabelText('Color label emerald')).toBeInTheDocument();

    render(<VideoPreview src="https://example.com/v.mp4" title="Demo video" />);
    expect(screen.getByLabelText('Demo video')).toBeInTheDocument();

    render(<AudioPreview src="https://example.com/a.mp3" title="Demo audio" />);
    expect(screen.getByLabelText('Demo audio')).toBeInTheDocument();

    renderWithQuery(<AnalyticsDashboard />);
    expect(await screen.findByText('hero.png')).toBeInTheDocument();
  });
});
