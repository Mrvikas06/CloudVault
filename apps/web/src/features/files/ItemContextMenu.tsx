import { Download, Eye, FolderInput, FolderOpen, Pencil, Share2, Trash2 } from 'lucide-react';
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
  onShare?: () => void;
  onRename: () => void;
  onMove?: () => void;
  onDelete?: () => void;
  children: ReactNode;
}

export function ItemContextMenu({
  type,
  onOpen,
  onDownload,
  onShare,
  onRename,
  onMove,
  onDelete,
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

        {onShare && (
          <ContextMenuItem onSelect={onShare}>
            <Share2 className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
            <span>Share</span>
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

        {onDelete && (
          <>
            <ContextMenuSeparator />
            <ContextMenuItem
              onSelect={onDelete}
              className="text-destructive focus:bg-destructive/10 focus:text-destructive"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Move to trash</span>
            </ContextMenuItem>
          </>
        )}
      </ContextMenuContent>
    </ContextMenu>
  );
}
