import { cn } from '@/lib/utils';

export type UploadStatus =
  'queued' | 'uploading' | 'confirming' | 'completed' | 'cancelled' | 'error';

interface UploadProgressBarProps {
  progress: number;
  status: UploadStatus;
  fileName: string;
}

export function UploadProgressBar({ progress, status, fileName }: UploadProgressBarProps) {
  const clamped = Math.max(0, Math.min(100, Math.round(progress)));

  return (
    <div
      role="progressbar"
      aria-label={`Upload progress for ${fileName}`}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={clamped}
      className="h-1.5 w-full overflow-hidden rounded-full bg-muted"
    >
      <div
        className={cn(
          'h-full rounded-full transition-[width] duration-200',
          status === 'completed' && 'bg-success',
          status === 'error' && 'bg-destructive',
          status === 'cancelled' && 'bg-muted-foreground/50',
          (status === 'queued' || status === 'uploading' || status === 'confirming') &&
            'bg-primary',
        )}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}
