import { type FileItem } from '@cloudvault/shared';
import { AlertCircle, Check, Copy, ZoomIn, ZoomOut } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { DownloadButton } from '@/features/files/DownloadButton';
import { presignPreviewRequest } from '@/features/files/files.api';
import { formatBytes } from '@/lib/format';
import { AudioPreview } from './AudioPreview';
import { VideoPreview } from './VideoPreview';

interface PreviewModalProps {
  file: FileItem | null;
  onClose: () => void;
}

const MAX_TEXT_PREVIEW_BYTES = 1024 * 1024;

export function isTextPreviewable(mimeType: string): boolean {
  const mime = mimeType.toLowerCase();
  return mime.startsWith('text/') || mime === 'application/json' || mime === 'application/xml';
}

export function PreviewModal({ file, onClose }: PreviewModalProps) {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [textContent, setTextContent] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [zoomed, setZoomed] = useState(false);
  const [copied, setCopied] = useState(false);

  const isImage = file?.mimeType.toLowerCase().startsWith('image/') ?? false;
  const isVideo = file?.mimeType.toLowerCase().startsWith('video/') ?? false;
  const isAudio = file?.mimeType.toLowerCase().startsWith('audio/') ?? false;
  const isPdf = file?.mimeType.toLowerCase() === 'application/pdf';
  const isText = file ? isTextPreviewable(file.mimeType) : false;

  useEffect(() => {
    if (!file) {
      setPreviewUrl(null);
      setTextContent(null);
      setError(null);
      setZoomed(false);
      setCopied(false);
      return;
    }

    let cancelled = false;
    setIsLoading(true);
    setError(null);
    setTextContent(null);

    presignPreviewRequest(file.id)
      .then(async (res) => {
        if (cancelled) return;
        setPreviewUrl(res.url);

        if (isTextPreviewable(file.mimeType) && file.sizeBytes <= MAX_TEXT_PREVIEW_BYTES) {
          const textRes = await fetch(res.url);
          if (!textRes.ok) {
            throw new Error('Failed to fetch text content');
          }
          const raw = await textRes.text();
          if (!cancelled) {
            setTextContent(raw);
          }
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to load preview');
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [file]);

  async function handleCopyText() {
    if (!textContent || !navigator.clipboard) return;
    await navigator.clipboard.writeText(textContent);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <Dialog open={Boolean(file)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-4xl">
        <DialogHeader className="pr-8">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <DialogTitle className="truncate">{file?.name}</DialogTitle>
              {file && (
                <DialogDescription className="mt-1">
                  {file.mimeType} · {formatBytes(file.sizeBytes)}
                </DialogDescription>
              )}
            </div>
            {file && (
              <div className="flex items-center gap-1">
                {isImage && previewUrl && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => setZoomed((z) => !z)}
                    aria-label={zoomed ? 'Fit image to view' : 'Zoom image'}
                    className="h-7 w-7 text-muted-foreground"
                  >
                    {zoomed ? (
                      <ZoomOut className="h-3.5 w-3.5" />
                    ) : (
                      <ZoomIn className="h-3.5 w-3.5" />
                    )}
                  </Button>
                )}
                {isText && textContent !== null && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={handleCopyText}
                    aria-label="Copy text content"
                    className="h-7 w-7 text-muted-foreground"
                  >
                    {copied ? (
                      <Check className="h-3.5 w-3.5 text-success" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                  </Button>
                )}
                <DownloadButton file={file} />
              </div>
            )}
          </div>
        </DialogHeader>

        <div className="flex min-h-[320px] max-h-[70vh] items-center justify-center overflow-auto rounded-lg border border-border bg-surface-subtle p-4">
          {isLoading ? (
            <Skeleton className="h-64 w-full" />
          ) : error ? (
            <div role="alert" className="flex items-center gap-2 text-sm text-destructive">
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          ) : isImage && previewUrl ? (
            <img
              src={previewUrl}
              alt={file?.name ?? 'Image preview'}
              className={
                zoomed
                  ? 'max-w-none cursor-zoom-out rounded-md'
                  : 'max-h-[62vh] max-w-full cursor-zoom-in rounded-md object-contain'
              }
              onClick={() => setZoomed((z) => !z)}
            />
          ) : isVideo && previewUrl ? (
            <VideoPreview src={previewUrl} title={file?.name ?? 'Video preview'} />
          ) : isAudio && previewUrl ? (
            <AudioPreview src={previewUrl} title={file?.name ?? 'Audio preview'} />
          ) : isPdf && previewUrl ? (
            <iframe
              src={previewUrl}
              title={file?.name ?? 'PDF preview'}
              className="h-[62vh] w-full rounded-md border border-border bg-background"
            />
          ) : isText && textContent !== null ? (
            <pre className="max-h-[62vh] w-full overflow-auto rounded-md border border-border bg-background p-4 font-mono text-xs leading-relaxed text-foreground">
              <code>{textContent}</code>
            </pre>
          ) : (
            <p className="text-sm text-muted-foreground">
              Preview is not available for this file type. Use download to view locally.
            </p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
