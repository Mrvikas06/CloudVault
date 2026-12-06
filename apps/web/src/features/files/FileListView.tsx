import { type FileItem } from '@cloudvault/shared';
import { formatBytes } from '@/lib/format';
import { DownloadButton } from './DownloadButton';
import { FileTypeIcon } from './FileTypeIcon';

interface FileListViewProps {
  files: FileItem[];
}

export function FileListView({ files }: FileListViewProps) {
  return (
    <div className="overflow-hidden rounded-lg border border-border bg-surface-elevated">
      <table className="w-full border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-border bg-surface-subtle text-xs font-medium text-muted-foreground">
            <th className="px-4 py-2.5">Name</th>
            <th className="hidden px-4 py-2.5 sm:table-cell">Type</th>
            <th className="px-4 py-2.5">Size</th>
            <th className="hidden px-4 py-2.5 md:table-cell">Uploaded</th>
            <th className="w-12 px-4 py-2.5 text-right">
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {files.map((file) => (
            <tr key={file.id} className="transition-colors hover:bg-surface-hover/60">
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
              <td className="hidden px-4 py-2.5 text-xs text-muted-foreground sm:table-cell">
                {file.mimeType}
              </td>
              <td className="px-4 py-2.5 font-mono text-xs tabular-nums text-muted-foreground">
                {formatBytes(file.sizeBytes)}
              </td>
              <td className="hidden px-4 py-2.5 text-xs text-muted-foreground md:table-cell">
                {new Date(file.createdAt).toLocaleDateString()}
              </td>
              <td className="px-4 py-2.5 text-right">
                <DownloadButton file={file} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
