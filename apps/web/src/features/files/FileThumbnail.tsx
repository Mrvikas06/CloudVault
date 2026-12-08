import { type FileItem } from '@cloudvault/shared';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { getFileThumbnailRequest } from './files.api';
import { FileTypeIcon } from './FileTypeIcon';

interface FileThumbnailProps {
  file: FileItem;
}

export function FileThumbnail({ file }: FileThumbnailProps) {
  const [failed, setFailed] = useState(false);
  const canLoadThumbnail = Boolean(file.thumbnailKey) && file.mimeType.startsWith('image/');

  const { data } = useQuery({
    queryKey: ['file-thumbnail', file.id, file.thumbnailKey],
    queryFn: () => getFileThumbnailRequest(file.id),
    enabled: canLoadThumbnail && !failed,
    staleTime: 5 * 60 * 1000,
  });

  if (data?.url && !failed) {
    return (
      <img
        src={data.url}
        alt={file.name}
        onError={() => setFailed(true)}
        className="h-9 w-9 shrink-0 rounded-md border border-border object-cover"
      />
    );
  }

  return (
    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-border bg-surface-subtle">
      <FileTypeIcon mimeType={file.mimeType} fileName={file.name} />
    </div>
  );
}
