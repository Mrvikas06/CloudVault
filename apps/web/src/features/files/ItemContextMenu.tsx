import { Download, Eye, FolderInput, FolderOpen, Pencil } from 'lucide-react';
import { type ReactNode } from 'react';
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from '@/components/ui/context-menu';

interface ItemContextMenuProps {
  type: 'file' | 'folder';
  onOpen: () => void;
  onDownload?: () => void;
  onRename: () => void;
  onMove?: () => void;
  children: ReactNode;
}

export function ItemContextMenu({
  type,
  onOpen,
  onDownload,
  onRename,
  onMove,
  children,
}: ItemContextMenuProps) {
  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>{children}</ContextMenuTrigger>
      <ContextMenuContent>
        <ContextMenuItem onSelect={onOpen}>
          {type === 'folder' ? (
            <>
              <FolderOpen className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
              <span>Open folder</span>
            </>
          ) : (
            <>
              <Eye className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
              <span>Preview</span>
            </>
          )}
        </ContextMenuItem>

        {type === 'file' && onDownload && (
          <ContextMenuItem onSelect={onDownload}>
            <Download className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
            <span>Download</span>
          </ContextMenuItem>
        )}

        <ContextMenuSeparator />

        <ContextMenuItem onSelect={onRename}>
          <Pencil className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
          <span>Rename</span>
        </ContextMenuItem>

        {onMove && (
          <ContextMenuItem onSelect={onMove}>
            <FolderInput className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
            <span>Move to...</span>
          </ContextMenuItem>
        )}
      </ContextMenuContent>
    </ContextMenu>
  );
}
