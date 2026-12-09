import { type FileItem } from '@cloudvault/shared';
import { AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { formatBytes } from '@/lib/format';

interface DedupeWarningDialogProps {
  open: boolean;
  fileName: string;
  duplicates: FileItem[];
  onSkip: () => void;
  onUploadAnyway: () => void;
}

export function DedupeWarningDialog({
  open,
  fileName,
  duplicates,
  onSkip,
  onUploadAnyway,
}: DedupeWarningDialogProps) {
  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onSkip()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-amber-500" aria-hidden="true" />
            Duplicate file detected
          </DialogTitle>
          <DialogDescription>
            A file with the exact same SHA-256 content hash as{' '}
            <span className="font-medium text-foreground">{fileName}</span> already exists in your
            CloudVault drive.
          </DialogDescription>
        </DialogHeader>

        <ul className="max-h-40 space-y-1.5 overflow-y-auto rounded-lg border border-border bg-surface-subtle p-2.5 text-xs">
          {duplicates.map((dup) => (
            <li key={dup.id} className="flex items-center justify-between gap-2">
              <span className="truncate font-medium text-foreground">{dup.name}</span>
              <span className="shrink-0 font-mono text-muted-foreground">
                {formatBytes(dup.sizeBytes)}
              </span>
            </li>
          ))}
        </ul>

        <DialogFooter>
          <Button variant="outline" onClick={onSkip}>
            Skip upload
          </Button>
          <Button onClick={onUploadAnyway}>Upload anyway</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
