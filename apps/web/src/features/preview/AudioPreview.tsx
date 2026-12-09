import { Music } from 'lucide-react';

interface AudioPreviewProps {
  src: string;
  title: string;
}

export function AudioPreview({ src, title }: AudioPreviewProps) {
  return (
    <div className="flex w-full max-w-md flex-col items-center gap-4 rounded-xl border border-border bg-surface-elevated p-6">
      <div className="flex h-14 w-14 items-center justify-center rounded-full bg-primary/10 text-primary">
        <Music className="h-7 w-7" aria-hidden="true" />
      </div>
      <p className="max-w-full truncate text-sm font-medium text-foreground">{title}</p>
      <audio src={src} controls preload="metadata" aria-label={title} className="w-full">
        Your browser does not support HTML5 audio playback.
      </audio>
    </div>
  );
}
