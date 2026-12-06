import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Loader2,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { formatBytes } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useUploadStore } from '@/stores/upload.store';
import { UploadProgressBar } from './UploadProgressBar';

export function UploadQueue() {
  const items = useUploadStore((s) => s.items);
  const cancelUpload = useUploadStore((s) => s.cancelUpload);
  const retryUpload = useUploadStore((s) => s.retryUpload);
  const dismissUpload = useUploadStore((s) => s.dismissUpload);
  const clearCompleted = useUploadStore((s) => s.clearCompleted);
  const [collapsed, setCollapsed] = useState(false);

  if (items.length === 0) {
    return null;
  }

  const activeCount = items.filter(
    (i) => i.status === 'queued' || i.status === 'uploading' || i.status === 'confirming',
  ).length;
  const failedCount = items.filter((i) => i.status === 'error').length;
  const hasClearable = items.some((i) => i.status === 'completed' || i.status === 'cancelled');

  return (
    <section
      aria-label="Upload queue"
      className="fixed bottom-4 right-4 z-40 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-lg border border-border bg-surface-elevated shadow-lg"
    >
      <div className="flex items-center justify-between border-b border-border bg-surface-subtle px-3 py-2">
        <div className="flex items-center gap-2 text-xs font-medium text-foreground">
          {activeCount > 0 ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" aria-hidden="true" />
          ) : failedCount > 0 ? (
            <AlertCircle className="h-3.5 w-3.5 text-destructive" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="h-3.5 w-3.5 text-success" aria-hidden="true" />
          )}
          <span>
            {activeCount > 0
              ? `Uploading ${activeCount} ${activeCount === 1 ? 'file' : 'files'}`
              : failedCount > 0
                ? `${failedCount} ${failedCount === 1 ? 'upload' : 'uploads'} failed`
                : `${items.length} ${items.length === 1 ? 'upload' : 'uploads'} finished`}
          </span>
        </div>

        <div className="flex items-center gap-1">
          {hasClearable && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={clearCompleted}
              className="h-6 px-2 text-2xs text-muted-foreground"
            >
              Clear
            </Button>
          )}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => setCollapsed((prev) => !prev)}
            className="h-6 w-6 text-muted-foreground"
            aria-label={collapsed ? 'Expand upload queue' : 'Collapse upload queue'}
          >
            {collapsed ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </Button>
        </div>
      </div>

      {!collapsed && (
        <ul className="max-h-64 divide-y divide-border overflow-y-auto">
          {items.map((item) => (
            <li
              key={item.id}
              className={cn(
                'space-y-1.5 px-3 py-2.5',
                item.status === 'error' && 'bg-destructive/5',
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-xs font-medium text-foreground">
                  {item.fileName}
                </span>
                <span className="shrink-0 font-mono text-2xs tabular-nums text-muted-foreground">
                  {formatBytes(item.sizeBytes)}
                </span>
              </div>

              <UploadProgressBar
                progress={item.progress}
                status={item.status}
                fileName={item.fileName}
              />

              <div className="flex items-center justify-between gap-2 text-2xs">
                <span
                  role={item.status === 'error' ? 'alert' : undefined}
                  className={cn(
                    'truncate',
                    item.status === 'error'
                      ? 'font-medium text-destructive'
                      : 'text-muted-foreground',
                  )}
                >
                  {item.status === 'queued' && 'Queued'}
                  {item.status === 'uploading' && `${Math.round(item.progress)}%`}
                  {item.status === 'confirming' && 'Verifying...'}
                  {item.status === 'completed' && 'Uploaded'}
                  {item.status === 'cancelled' && 'Cancelled'}
                  {item.status === 'error' && (item.errorMessage ?? 'Upload failed')}
                </span>

                <div className="flex items-center gap-0.5">
                  {(item.status === 'queued' || item.status === 'uploading') && (
                    <button
                      type="button"
                      onClick={() => cancelUpload(item.id)}
                      aria-label={`Cancel upload for ${item.fileName}`}
                      className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-xs text-muted-foreground hover:bg-surface-hover hover:text-foreground"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}

                  {(item.status === 'error' || item.status === 'cancelled') && (
                    <>
                      <button
                        type="button"
                        onClick={() => retryUpload(item.id)}
                        aria-label={`Retry upload for ${item.fileName}`}
                        className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-xs text-muted-foreground hover:bg-surface-hover hover:text-foreground"
                      >
                        <RotateCcw className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => dismissUpload(item.id)}
                        aria-label={`Dismiss ${item.fileName}`}
                        className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-xs text-muted-foreground hover:bg-surface-hover hover:text-foreground"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
