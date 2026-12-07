import { type FolderBreadcrumb } from '@cloudvault/shared';
import { ChevronRight, HardDrive } from 'lucide-react';
import { useState } from 'react';
import { cn } from '@/lib/utils';
import { type DraggedItem, getDragItem, hasCloudVaultDragItem } from './drag-drop';

interface BreadcrumbsProps {
  breadcrumbs: FolderBreadcrumb[];
  onNavigate: (folderId: string | null) => void;
  onDropItem?: (item: DraggedItem, targetFolderId: string | null) => void;
}

export function Breadcrumbs({ breadcrumbs, onNavigate, onDropItem }: BreadcrumbsProps) {
  const isAtRoot = breadcrumbs.length === 0;
  const [dragOverId, setDragOverId] = useState<string | 'root' | null>(null);

  return (
    <nav aria-label="Folder breadcrumbs" className="flex flex-wrap items-center gap-1 text-sm">
      <button
        type="button"
        onClick={() => onNavigate(null)}
        onDragOver={(e) => {
          if (onDropItem && hasCloudVaultDragItem(e)) {
            e.preventDefault();
            setDragOverId('root');
          }
        }}
        onDragLeave={() => setDragOverId(null)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOverId(null);
          const item = getDragItem(e);
          if (item && onDropItem) onDropItem(item, null);
        }}
        aria-current={isAtRoot ? 'location' : undefined}
        className={cn(
          'inline-flex items-center gap-1.5 rounded-sm px-2 py-1 transition-colors',
          dragOverId === 'root' && 'bg-primary/10 ring-1 ring-primary',
          isAtRoot
            ? 'font-semibold text-foreground'
            : 'text-muted-foreground hover:bg-surface-hover hover:text-foreground',
        )}
      >
        <HardDrive className="h-3.5 w-3.5" aria-hidden="true" />
        <span>My Drive</span>
      </button>

      {breadcrumbs.map((crumb, index) => {
        const isLast = index === breadcrumbs.length - 1;
        return (
          <div key={crumb.id} className="flex items-center gap-1">
            <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
            <button
              type="button"
              onClick={() => onNavigate(crumb.id)}
              onDragOver={(e) => {
                if (onDropItem && hasCloudVaultDragItem(e)) {
                  e.preventDefault();
                  setDragOverId(crumb.id);
                }
              }}
              onDragLeave={() => setDragOverId(null)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOverId(null);
                const item = getDragItem(e);
                if (item && onDropItem) onDropItem(item, crumb.id);
              }}
              aria-current={isLast ? 'location' : undefined}
              className={cn(
                'max-w-[180px] truncate rounded-sm px-2 py-1 transition-colors',
                dragOverId === crumb.id && 'bg-primary/10 ring-1 ring-primary',
                isLast
                  ? 'font-semibold text-foreground'
                  : 'text-muted-foreground hover:bg-surface-hover hover:text-foreground',
              )}
            >
              {crumb.name}
            </button>
          </div>
        );
      })}
    </nav>
  );
}
