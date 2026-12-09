import { type FileItem } from '@cloudvault/shared';
import { useQuery } from '@tanstack/react-query';
import { Clock } from 'lucide-react';
import { EmptyState } from '@/components/ui/EmptyState';
import { ListSkeleton } from '@/components/ui/skeleton';
import { formatBytes } from '@/lib/format';
import { DownloadButton } from './DownloadButton';
import { FileThumbnail } from './FileThumbnail';
import { listRecentFilesRequest } from './files.api';

interface RecentPageProps {
  searchQuery?: string;
}

export function RecentPage({ searchQuery = '' }: RecentPageProps) {
  const recentQuery = useQuery({
    queryKey: ['files', 'recent'],
    queryFn: () => listRecentFilesRequest(30),
  });

  const q = searchQuery.trim().toLowerCase();
  const files = (recentQuery.data?.files ?? []).filter((file: FileItem) =>
    q ? file.name.toLowerCase().includes(q) : true,
  );

  return (
    <section aria-label="Recent files" className="space-y-4">
      <div>
        <h1 className="text-lg font-semibold text-foreground">Recent</h1>
        <p className="text-xs text-muted-foreground">Recently uploaded and modified files</p>
      </div>

      {recentQuery.isLoading ? (
        <ListSkeleton rows={4} label="Loading recent files" />
      ) : recentQuery.isError ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          Failed to load recent files.
        </div>
      ) : files.length === 0 ? (
        <EmptyState
          icon={Clock}
          title="No recent files"
          description={
            q
              ? 'No recent files match your current search.'
              : 'Files you upload or modify will show up here.'
          }
        />
      ) : (
        <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface-elevated">
          {files.map((file) => (
            <li key={file.id} className="flex items-center justify-between gap-4 px-4 py-3 text-sm">
              <div className="flex min-w-0 items-center gap-3">
                <FileThumbnail file={file} />
                <div className="min-w-0">
                  <p className="truncate font-medium text-foreground">{file.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {formatBytes(file.sizeBytes)} • {new Date(file.updatedAt).toLocaleDateString()}
                  </p>
                </div>
              </div>
              <DownloadButton file={file} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
