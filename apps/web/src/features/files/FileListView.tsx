import { type FileItem } from '@cloudvault/shared';
import { setDragItem } from '@/features/folders/drag-drop';
import { formatBytes } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useSelectionStore } from '@/stores/selection.store';
import { DownloadButton } from './DownloadButton';
import { FileTypeIcon } from './FileTypeIcon';
import { ItemContextMenu } from './ItemContextMenu';
import { ScanStatusBadge } from './ScanStatusBadge';

interface FileListViewProps {
  files: FileItem[];
  onRename?: (file: FileItem) => void;
  onPreview?: (file: FileItem) => void;
  onMove?: (file: FileItem) => void;
  onShare?: (file: FileItem) => void;
  onDelete?: (file: FileItem) => void;
}

export function FileListView({
  files,
  onRename,
  onPreview,
  onMove,
  onShare,
  onDelete,
}: FileListViewProps) {
  const selectedFileIds = useSelectionStore((s) => s.selectedFileIds);
  const toggleFile = useSelectionStore((s) => s.toggleFile);
  const selectOnlyFile = useSelectionStore((s) => s.selectOnlyFile);

  return (
    <div className="overflow-x-auto rounded-lg border border-border bg-surface-elevated">
      <table className="w-full min-w-[420px] border-collapse text-left text-sm" aria-label="Files">
        <thead>
          <tr className="border-b border-border bg-surface-subtle text-xs font-medium text-muted-foreground">
            <th scope="col" className="w-10 px-3 py-2.5">
              <span className="sr-only">Select</span>
            </th>
            <th scope="col" className="px-3 py-2.5">
              Name
            </th>
            <th scope="col" className="hidden px-4 py-2.5 sm:table-cell">
              Type
            </th>
            <th scope="col" className="px-4 py-2.5">
              Size
            </th>
            <th scope="col" className="hidden px-4 py-2.5 md:table-cell">
              Uploaded
            </th>
            <th scope="col" className="w-12 px-4 py-2.5 text-right">
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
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
                <tr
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
                    'cursor-grab transition-colors active:cursor-grabbing',
                    isSelected ? 'bg-accent/60' : 'hover:bg-surface-hover/60',
                  )}
                >
                  <td className="px-3 py-2.5" onClick={(e) => e.stopPropagation()}>
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => toggleFile(file.id)}
                      aria-label={`Select ${file.name}`}
                      className="h-3.5 w-3.5 rounded-xs border-border accent-primary"
                    />
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="flex items-center gap-2.5">
                      <FileTypeIcon
                        mimeType={file.mimeType}
                        fileName={file.name}
                        className="shrink-0"
                      />
                      <span className="truncate font-medium text-foreground">{file.name}</span>
                      <ScanStatusBadge
                        scanStatus={file.scanStatus}
                        isQuarantined={file.isQuarantined}
                      />
                    </div>
                  </td>
                  <td className="hidden px-4 py-2.5 text-xs text-muted-foreground sm:table-cell">
                    {file.mimeType}
                  </td>
                  <td className="px-4 py-2.5 font-mono text-xs tabular-nums text-muted-foreground">
                    {formatBytes(file.sizeBytes)}
                  </td>
                  <td className="hidden px-4 py-2.5 text-xs text-muted-foreground md:table-cell">
                    {new Date(file.createdAt).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-2.5 text-right" onClick={(e) => e.stopPropagation()}>
                    <DownloadButton file={file} />
                  </td>
                </tr>
              </ItemContextMenu>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
