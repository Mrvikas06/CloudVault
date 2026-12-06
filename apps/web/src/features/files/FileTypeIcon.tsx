import {
  File,
  FileArchive,
  FileCode2,
  FileSpreadsheet,
  FileText,
  Image,
  Music,
  Video,
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface FileTypeIconProps {
  mimeType: string;
  fileName: string;
  className?: string;
}

export function FileTypeIcon({ mimeType, fileName, className }: FileTypeIconProps) {
  const mime = mimeType.toLowerCase();
  const ext = fileName.split('.').pop()?.toLowerCase() ?? '';

  if (mime.startsWith('image/')) {
    return <Image className={cn('h-4 w-4 text-primary', className)} aria-hidden="true" />;
  }
  if (mime.startsWith('video/')) {
    return <Video className={cn('h-4 w-4 text-warning', className)} aria-hidden="true" />;
  }
  if (mime.startsWith('audio/')) {
    return <Music className={cn('h-4 w-4 text-success', className)} aria-hidden="true" />;
  }
  if (mime.includes('spreadsheet') || mime.includes('excel') || ext === 'csv') {
    return <FileSpreadsheet className={cn('h-4 w-4 text-success', className)} aria-hidden="true" />;
  }
  if (
    mime.includes('zip') ||
    mime.includes('gzip') ||
    mime.includes('tar') ||
    ext === 'zip' ||
    ext === 'gz'
  ) {
    return <FileArchive className={cn('h-4 w-4 text-warning', className)} aria-hidden="true" />;
  }
  if (
    mime.includes('json') ||
    mime.includes('xml') ||
    ['ts', 'tsx', 'js', 'jsx', 'py', 'go', 'rs', 'md', 'html', 'css'].includes(ext)
  ) {
    return <FileCode2 className={cn('h-4 w-4 text-primary', className)} aria-hidden="true" />;
  }
  if (mime === 'application/pdf' || mime.startsWith('text/') || mime.includes('word')) {
    return <FileText className={cn('h-4 w-4 text-destructive', className)} aria-hidden="true" />;
  }

  return <File className={cn('h-4 w-4 text-muted-foreground', className)} aria-hidden="true" />;
}
