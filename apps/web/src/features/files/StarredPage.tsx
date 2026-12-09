import { type FileItem } from '@cloudvault/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Star } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/EmptyState';
import { ListSkeleton } from '@/components/ui/skeleton';
import { formatBytes } from '@/lib/format';
import { DownloadButton } from './DownloadButton';
import { FileThumbnail } from './FileThumbnail';
import { listStarredFilesRequest, toggleStarFileRequest } from './files.api';

interface StarredPageProps {
  searchQuery?: string;
}

export function StarredPage({ searchQuery = '' }: StarredPageProps) {
  const queryClient = useQueryClient();
  const starredQuery = useQuery({
    queryKey: ['files', 'starred'],
    queryFn: listStarredFilesRequest,
  });

  const unstarMutation = useMutation({
    mutationFn: (fileId: string) => toggleStarFileRequest(fileId, false),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['files', 'starred'] });
      void queryClient.invalidateQueries({ queryKey: ['files'] });
    },
  });

  const q = searchQuery.trim().toLowerCase();
  const files = (starredQuery.data?.files ?? []).filter((file: FileItem) =>
    q ? file.name.toLowerCase().includes(q) : true,
  );

  return (
    <section aria-label="Starred files" className="space-y-4">
      <div>
        <h1 className="text-lg font-semibold text-foreground">Starred</h1>
        <p className="text-xs text-muted-foreground">Quick access to your important files</p>
      </div>

      {starredQuery.isLoading ? (
        <ListSkeleton rows={3} label="Loading starred files" />
      ) : starredQuery.isError ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          Failed to load starred files.
        </div>
      ) : files.length === 0 ? (
        <EmptyState
          icon={Star}
          title="No starred files"
          description={
            q
              ? 'No starred files match your current search.'
              : 'Star files from My Drive to keep them within easy reach.'
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {files.map((file) => (
            <article
              key={file.id}
              className="flex flex-col justify-between rounded-lg border border-border bg-surface-elevated p-4"
            >
              <div className="flex items-start gap-3">
                <FileThumbnail file={file} />
                <div className="min-w-0 flex-1">
                  <h2 className="truncate text-sm font-medium text-foreground">{file.name}</h2>
                  <p className="text-xs text-muted-foreground">{formatBytes(file.sizeBytes)}</p>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => unstarMutation.mutate(file.id)}
                  aria-label={`Unstar ${file.name}`}
                  className="h-7 w-7 text-amber-500"
                >
                  <Star className="h-4 w-4 fill-amber-400" />
                </Button>
              </div>
              <div className="mt-3 flex items-center justify-end border-t border-border pt-2">
                <DownloadButton file={file} />
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
