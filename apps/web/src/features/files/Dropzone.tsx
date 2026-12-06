import { UploadCloud } from 'lucide-react';
import { type DragEvent, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface DropzoneProps {
  onFilesSelected: (files: File[]) => void;
  disabled?: boolean;
  className?: string;
}

export function Dropzone({ onFilesSelected, disabled = false, className }: DropzoneProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  function handleFiles(fileList: FileList | null) {
    if (!fileList || fileList.length === 0 || disabled) return;
    onFilesSelected(Array.from(fileList));
  }

  function handleDragOver(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    if (!disabled) {
      setIsDragging(true);
    }
  }

  function handleDragLeave(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragging(false);
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragging(false);
    handleFiles(event.dataTransfer.files);
  }

  return (
    <div
      role="region"
      aria-label="File upload dropzone"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={cn(
        'flex flex-col items-center justify-center rounded-lg border border-dashed px-6 py-8 text-center transition-colors',
        isDragging
          ? 'border-primary bg-primary/5'
          : 'border-border bg-surface-subtle/40 hover:bg-surface-subtle/70',
        disabled && 'pointer-events-none opacity-60',
        className,
      )}
    >
      <input
        ref={inputRef}
        type="file"
        multiple
        className="sr-only"
        aria-label="Choose files to upload"
        onChange={(e) => {
          handleFiles(e.target.files);
          e.target.value = '';
        }}
      />

      <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-surface-elevated text-muted-foreground shadow-xs">
        <UploadCloud className="h-5 w-5" aria-hidden="true" />
      </div>

      <p className="text-sm font-medium text-foreground">
        {isDragging ? 'Drop files to upload' : 'Drag and drop files here'}
      </p>
      <p className="mt-1 text-xs text-muted-foreground">
        Direct encrypted upload to storage, up to 500 MB per file
      </p>

      <Button
        type="button"
        variant="outline"
        size="sm"
        className="mt-4"
        onClick={() => inputRef.current?.click()}
        disabled={disabled}
      >
        Browse files
      </Button>
    </div>
  );
}
