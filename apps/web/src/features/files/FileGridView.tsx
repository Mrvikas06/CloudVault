import { type FileItem } from '@cloudvault/shared';
import { setDragItem } from '@/features/folders/drag-drop';
import { formatBytes } from '@/lib/format';
import { DownloadButton } from './DownloadButton';
import { FileTypeIcon } from './FileTypeIcon';

interface FileGridViewProps {
  files: FileItem[];
}

export function FileGridView({ files }: FileGridViewProps) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {files.map((file) => (
        <article
          key={file.id}
          draggable
          onDragStart={(e) => setDragItem(e, { type: 'file', id: file.id })}
          className="group flex cursor-grab flex-col justify-between rounded-lg border border-border bg-surface-elevated p-3.5 shadow-xs transition-colors hover:border-border-strong hover:bg-surface-hover/40 active:cursor-grabbing"
        >
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-border bg-surface-subtle">
              <FileTypeIcon mimeType={file.mimeType} fileName={file.name} />
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="truncate text-sm font-medium text-foreground" title={file.name}>
                {file.name}
              </h3>
              <p className="mt-0.5 truncate text-xs text-muted-foreground">{file.mimeType}</p>
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between border-t border-border pt-2.5 text-2xs text-muted-foreground">
            <span className="font-mono tabular-nums">{formatBytes(file.sizeBytes)}</span>
            <div className="flex items-center gap-1.5">
              <span>{new Date(file.createdAt).toLocaleDateString()}</span>
              <DownloadButton file={file} />
            </div>
          </div>
        </article>
      ))}
    </div>
  );
}
