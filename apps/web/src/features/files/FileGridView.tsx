import { type FileItem } from '@cloudvault/shared';
import { setDragItem } from '@/features/folders/drag-drop';
import { formatBytes } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useSelectionStore } from '@/stores/selection.store';
import { DownloadButton } from './DownloadButton';
import { FileThumbnail } from './FileThumbnail';
import { ItemContextMenu } from './ItemContextMenu';
import { ScanStatusBadge } from './ScanStatusBadge';

interface FileGridViewProps {
  files: FileItem[];
  onRename?: (file: FileItem) => void;
  onPreview?: (file: FileItem) => void;
  onMove?: (file: FileItem) => void;
  onShare?: (file: FileItem) => void;
  onDelete?: (file: FileItem) => void;
}

export function FileGridView({
  files,
  onRename,
  onPreview,
  onMove,
  onShare,
  onDelete,
}: FileGridViewProps) {
  const selectedFileIds = useSelectionStore((s) => s.selectedFileIds);
  const toggleFile = useSelectionStore((s) => s.toggleFile);
  const selectOnlyFile = useSelectionStore((s) => s.selectOnlyFile);

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {files.map((file) => {
        const isSelected = selectedFileIds.includes(file.id);
        return (
          <ItemContextMenu
            key={file.id}
            type="file"
            onOpen={() => onPreview?.(file)}
            onShare={onShare ? () => onShare(file) : undefined}
            onRename={() => onRename?.(file)}
            onMove={onMove ? () => onMove(file) : undefined}
            onDelete={onDelete ? () => onDelete(file) : undefined}
          >
            <article
              draggable
              aria-selected={isSelected}
              onDragStart={(e) => setDragItem(e, { type: 'file', id: file.id })}
              onClick={(e) => {
                if (e.ctrlKey || e.metaKey) {
                  toggleFile(file.id);
                } else {
                  selectOnlyFile(file.id);
                }
              }}
              onDoubleClick={() => onPreview?.(file)}
              className={cn(
                'group relative flex cursor-grab flex-col justify-between rounded-lg border p-3.5 shadow-xs transition-colors active:cursor-grabbing',
                isSelected
                  ? 'border-primary bg-accent/50 ring-1 ring-primary'
                  : 'border-border bg-surface-elevated hover:border-border-strong hover:bg-surface-hover/40',
              )}
            >
              <div className="flex items-start gap-3">
                <FileThumbnail file={file} />
                <div className="min-w-0 flex-1">
                  <h3 className="truncate text-sm font-medium text-foreground" title={file.name}>
                    {file.name}
                  </h3>
                  <div className="mt-0.5 flex items-center gap-1.5">
                    <p className="truncate text-xs text-muted-foreground">{file.mimeType}</p>
                    <ScanStatusBadge
                      scanStatus={file.scanStatus}
                      isQuarantined={file.isQuarantined}
                    />
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={isSelected}
                  onChange={() => toggleFile(file.id)}
                  onClick={(e) => e.stopPropagation()}
                  aria-label={`Select ${file.name}`}
                  className={cn(
                    'h-3.5 w-3.5 shrink-0 rounded-xs border-border accent-primary transition-opacity',
                    isSelected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100',
                  )}
                />
              </div>

              <div
                className="mt-4 flex items-center justify-between border-t border-border pt-2.5 text-2xs text-muted-foreground"
                onClick={(e) => e.stopPropagation()}
              >
                <span className="font-mono tabular-nums">{formatBytes(file.sizeBytes)}</span>
                <div className="flex items-center gap-1.5">
                  <span>{new Date(file.createdAt).toLocaleDateString()}</span>
                  <DownloadButton file={file} />
                </div>
              </div>
            </article>
          </ItemContextMenu>
        );
      })}
    </div>
  );
}
