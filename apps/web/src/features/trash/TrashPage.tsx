import { type TrashResourceType } from '@cloudvault/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, Folder, RotateCcw, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { FileTypeIcon } from '@/features/files/FileTypeIcon';
import { formatBytes } from '@/lib/format';
import { useAuthStore } from '@/stores/auth.store';
import { EmptyTrashDialog } from './EmptyTrashDialog';
import {
  emptyTrashRequest,
  listTrashRequest,
  permanentDeleteRequest,
  restoreTrashRequest,
} from './trash.api';

interface TrashPageProps {
  searchQuery?: string;
}

export function TrashPage({ searchQuery = '' }: TrashPageProps) {
  const queryClient = useQueryClient();
  const isAuthenticated = useAuthStore((s) => Boolean(s.accessToken));
  const [emptyDialogOpen, setEmptyDialogOpen] = useState(false);
  const [isEmptying, setIsEmptying] = useState(false);

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['trash'],
    queryFn: listTrashRequest,
    enabled: isAuthenticated,
  });

  async function invalidateAfterTrashChange() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['trash'] }),
      queryClient.invalidateQueries({ queryKey: ['folders', 'contents'] }),
      queryClient.invalidateQueries({ queryKey: ['folders', 'tree'] }),
      queryClient.invalidateQueries({ queryKey: ['quota'] }),
    ]);
  }

  async function handleRestore(resourceType: TrashResourceType, id: string) {
    await restoreTrashRequest({ resourceType, id });
    await invalidateAfterTrashChange();
  }

  async function handlePermanentDelete(resourceType: TrashResourceType, id: string) {
    await permanentDeleteRequest(resourceType, id);
    await invalidateAfterTrashChange();
  }

  async function handleConfirmEmptyTrash() {
    setIsEmptying(true);
    try {
      await emptyTrashRequest();
      await invalidateAfterTrashChange();
      setEmptyDialogOpen(false);
    } finally {
      setIsEmptying(false);
    }
  }

  if (isLoading) {
    return (
      <div className="space-y-2">
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
      </div>
    );
  }

  if (isError) {
    return (
      <div
        role="alert"
        className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
      >
        <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{error instanceof Error ? error.message : 'Failed to load trash'}</span>
      </div>
    );
  }

  const query = searchQuery.trim().toLowerCase();
  const folders = (data?.folders ?? []).filter((f) =>
    query ? f.name.toLowerCase().includes(query) : true,
  );
  const files = (data?.files ?? []).filter((f) =>
    query ? f.name.toLowerCase().includes(query) : true,
  );

  if (folders.length === 0 && files.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center rounded-lg border border-dashed border-border bg-surface-subtle/40 px-6 py-16 text-center">
        <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-lg border border-border bg-surface-elevated text-muted-foreground shadow-xs">
          <Trash2 className="h-5 w-5" aria-hidden="true" />
        </div>
        <h2 className="text-base font-semibold text-foreground">
          {query ? `No trashed items matching "${searchQuery}"` : 'Trash is empty'}
        </h2>
        <p className="mt-1 max-w-sm text-sm text-muted-foreground">
          Deleted files and folders are kept for 30 days before permanent removal.
        </p>
      </div>
    );
  }

  const totalCount = folders.length + files.length;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">
          {totalCount} {totalCount === 1 ? 'item' : 'items'} in trash
        </p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setEmptyDialogOpen(true)}
          className="text-destructive hover:bg-destructive/10 hover:text-destructive"
        >
          <Trash2 className="h-3.5 w-3.5" />
          <span>Empty trash</span>
        </Button>
      </div>

      <div className="overflow-hidden rounded-lg border border-border bg-surface-elevated">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-border bg-surface-subtle text-xs font-medium text-muted-foreground">
              <th className="px-4 py-2.5">Name</th>
              <th className="hidden px-4 py-2.5 sm:table-cell">Size</th>
              <th className="hidden px-4 py-2.5 md:table-cell">Deleted</th>
              <th className="px-4 py-2.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {folders.map((folder) => (
              <tr key={folder.id} className="transition-colors hover:bg-surface-hover/50">
                <td className="px-4 py-2.5">
                  <div className="flex items-center gap-2.5">
                    <Folder className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                    <span className="truncate font-medium text-foreground">{folder.name}</span>
                  </div>
                </td>
                <td className="hidden px-4 py-2.5 text-xs text-muted-foreground sm:table-cell">
                  Folder
                </td>
                <td className="hidden px-4 py-2.5 text-xs text-muted-foreground md:table-cell">
                  {new Date(folder.deletedAt).toLocaleDateString()}
                </td>
                <td className="px-4 py-2.5 text-right">
                  <div className="inline-flex items-center gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => void handleRestore('folder', folder.id)}
                      className="h-7 gap-1 text-xs"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Restore</span>
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => void handlePermanentDelete('folder', folder.id)}
                      className="h-7 gap-1 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Delete forever</span>
                    </Button>
                  </div>
                </td>
              </tr>
            ))}

            {files.map((file) => (
              <tr key={file.id} className="transition-colors hover:bg-surface-hover/50">
                <td className="px-4 py-2.5">
                  <div className="flex items-center gap-2.5">
                    <FileTypeIcon
                      mimeType={file.mimeType}
                      fileName={file.name}
                      className="shrink-0"
                    />
                    <span className="truncate font-medium text-foreground">{file.name}</span>
                  </div>
                </td>
                <td className="hidden px-4 py-2.5 font-mono text-xs tabular-nums text-muted-foreground sm:table-cell">
                  {formatBytes(file.sizeBytes)}
                </td>
                <td className="hidden px-4 py-2.5 text-xs text-muted-foreground md:table-cell">
                  {new Date(file.deletedAt).toLocaleDateString()}
                </td>
                <td className="px-4 py-2.5 text-right">
                  <div className="inline-flex items-center gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => void handleRestore('file', file.id)}
                      className="h-7 gap-1 text-xs"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Restore</span>
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => void handlePermanentDelete('file', file.id)}
                      className="h-7 gap-1 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Delete forever</span>
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <EmptyTrashDialog
        open={emptyDialogOpen}
        itemCount={totalCount}
        isEmptying={isEmptying}
        onConfirm={() => void handleConfirmEmptyTrash()}
        onClose={() => setEmptyDialogOpen(false)}
      />
    </div>
  );
}
