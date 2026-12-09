import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { History, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { ListSkeleton } from '@/components/ui/skeleton';
import { formatBytes } from '@/lib/format';
import { listVersionsRequest, restoreVersionRequest } from './versions.api';

interface VersionHistoryPanelProps {
  open: boolean;
  fileId: string;
  fileName: string;
  onClose: () => void;
}

export function VersionHistoryPanel({ open, fileId, fileName, onClose }: VersionHistoryPanelProps) {
  const queryClient = useQueryClient();
  const versionsQuery = useQuery({
    queryKey: ['versions', fileId],
    queryFn: () => listVersionsRequest(fileId),
    enabled: open && Boolean(fileId),
  });

  const restoreMutation = useMutation({
    mutationFn: (versionId: string) => restoreVersionRequest(fileId, versionId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['versions', fileId] });
      void queryClient.invalidateQueries({ queryKey: ['files'] });
      void queryClient.invalidateQueries({ queryKey: ['quota'] });
    },
  });

  const versions = versionsQuery.data?.versions ?? [];

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <History className="h-4 w-4 text-primary" aria-hidden="true" />
            Version history
          </DialogTitle>
          <DialogDescription>
            Previous versions of <span className="font-medium text-foreground">{fileName}</span>
          </DialogDescription>
        </DialogHeader>

        {versionsQuery.isLoading ? (
          <ListSkeleton rows={3} label="Loading version history" />
        ) : versions.length === 0 ? (
          <p className="py-6 text-center text-xs text-muted-foreground">
            No previous versions recorded for this file yet.
          </p>
        ) : (
          <ul className="max-h-64 divide-y divide-border overflow-y-auto rounded-lg border border-border">
            {versions.map((ver) => (
              <li
                key={ver.id}
                className="flex items-center justify-between gap-3 px-3 py-2.5 text-xs"
              >
                <div>
                  <p className="font-medium text-foreground">Version {ver.versionNumber}</p>
                  <p className="text-muted-foreground">
                    {formatBytes(ver.sizeBytes)} • {new Date(ver.createdAt).toLocaleString()}
                  </p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={restoreMutation.isPending}
                  onClick={() => restoreMutation.mutate(ver.id)}
                >
                  <RotateCcw className="mr-1 h-3 w-3" />
                  Restore
                </Button>
              </li>
            ))}
          </ul>
        )}
      </DialogContent>
    </Dialog>
  );
}
