import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Folder, HardDrive, Loader2 } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { ApiRequestError } from '@/lib/api-client';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/stores/auth.store';
import { getFolderTreeRequest, moveItemsRequest } from './folders.api';

interface MoveDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  fileIds: string[];
  folderIds: string[];
  onMoved?: () => void;
}

export function MoveDialog({ open, onOpenChange, fileIds, folderIds, onMoved }: MoveDialogProps) {
  const queryClient = useQueryClient();
  const isAuthenticated = useAuthStore((s) => Boolean(s.accessToken));
  const [targetId, setTargetId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { data } = useQuery({
    queryKey: ['folders', 'tree'],
    queryFn: getFolderTreeRequest,
    enabled: open && isAuthenticated,
  });

  const folders = data?.folders ?? [];
  const totalCount = fileIds.length + folderIds.length;

  async function handleMove() {
    setError(null);
    setIsSubmitting(true);
    try {
      await moveItemsRequest({
        fileIds,
        folderIds,
        targetFolderId: targetId,
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['folders', 'contents'] }),
        queryClient.invalidateQueries({ queryKey: ['folders', 'tree'] }),
      ]);
      onMoved?.();
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : 'Failed to move items');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            Move {totalCount} {totalCount === 1 ? 'item' : 'items'}
          </DialogTitle>
          <DialogDescription>Select a destination folder.</DialogDescription>
        </DialogHeader>

        <div className="max-h-64 space-y-1 overflow-y-auto rounded-md border border-border bg-surface-subtle p-2">
          <button
            type="button"
            onClick={() => setTargetId(null)}
            className={cn(
              'flex w-full items-center gap-2 rounded-sm px-2.5 py-1.5 text-left text-xs transition-colors',
              targetId === null
                ? 'bg-primary text-primary-foreground'
                : 'text-foreground hover:bg-surface-hover',
            )}
          >
            <HardDrive className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>My Drive (Root)</span>
          </button>

          {folders.map((folder) => {
            const isSelf = folderIds.includes(folder.id);
            const isSelected = targetId === folder.id;
            return (
              <button
                key={folder.id}
                type="button"
                disabled={isSelf}
                onClick={() => setTargetId(folder.id)}
                className={cn(
                  'flex w-full items-center gap-2 rounded-sm px-2.5 py-1.5 text-left text-xs transition-colors disabled:cursor-not-allowed disabled:opacity-40',
                  isSelected
                    ? 'bg-primary text-primary-foreground'
                    : 'text-foreground hover:bg-surface-hover',
                )}
              >
                <Folder className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">{folder.name}</span>
              </button>
            );
          })}
        </div>

        {error && (
          <p role="alert" className="text-xs text-destructive">
            {error}
          </p>
        )}

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isSubmitting}
          >
            Cancel
          </Button>
          <Button type="button" onClick={handleMove} disabled={isSubmitting || totalCount === 0}>
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Moving...</span>
              </>
            ) : (
              'Move here'
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
