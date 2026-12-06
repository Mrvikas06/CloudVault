import { type FileItem } from '@cloudvault/shared';
import { Download, Loader2 } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { presignDownloadRequest } from './files.api';

interface DownloadButtonProps {
  file: FileItem;
}

export function DownloadButton({ file }: DownloadButtonProps) {
  const [isDownloading, setIsDownloading] = useState(false);

  async function handleDownload() {
    setIsDownloading(true);
    try {
      const { url, fileName } = await presignDownloadRequest(file.id);
      const link = document.createElement('a');
      link.href = url;
      link.download = fileName;
      link.rel = 'noopener noreferrer';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } finally {
      setIsDownloading(false);
    }
  }

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      onClick={handleDownload}
      disabled={isDownloading}
      aria-label={`Download ${file.name}`}
      title={`Download ${file.name}`}
      className="h-7 w-7 text-muted-foreground hover:text-foreground"
    >
      {isDownloading ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
      ) : (
        <Download className="h-3.5 w-3.5" />
      )}
    </Button>
  );
}
