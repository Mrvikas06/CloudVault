import { FolderInput, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useSelectionStore } from '@/stores/selection.store';

interface BulkActionsBarProps {
  onMoveSelected: () => void;
}

export function BulkActionsBar({ onMoveSelected }: BulkActionsBarProps) {
  const selectedFileIds = useSelectionStore((s) => s.selectedFileIds);
  const selectedFolderIds = useSelectionStore((s) => s.selectedFolderIds);
  const clearSelection = useSelectionStore((s) => s.clearSelection);

  const count = selectedFileIds.length + selectedFolderIds.length;
  if (count === 0) return null;

  return (
    <div
      role="region"
      aria-label="Bulk actions"
      className="fixed bottom-4 left-1/2 z-30 flex -translate-x-1/2 items-center gap-3 rounded-lg border border-border bg-surface-elevated px-4 py-2 shadow-lg"
    >
      <span className="text-xs font-medium text-foreground">
        {count} {count === 1 ? 'item' : 'items'} selected
      </span>

      <Button type="button" size="sm" variant="outline" onClick={onMoveSelected}>
        <FolderInput className="h-3.5 w-3.5" />
        <span>Move to...</span>
      </Button>

      <Button
        type="button"
        size="icon"
        variant="ghost"
        onClick={clearSelection}
        aria-label="Clear selection"
        className="h-7 w-7 text-muted-foreground"
      >
        <X className="h-3.5 w-3.5" />
      </Button>
    </div>
  );
}
