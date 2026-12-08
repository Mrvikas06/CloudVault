import { useQuery } from '@tanstack/react-query';
import { Activity, Folder, FolderOpen, Moon, Search, Share2, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { type NavSection } from '@/components/layout/Sidebar';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { FileTypeIcon } from '@/features/files/FileTypeIcon';
import { useAuthStore } from '@/stores/auth.store';
import { useDriveStore } from '@/stores/drive.store';
import { useThemeStore } from '@/stores/theme.store';
import { searchItemsRequest } from './search.api';

interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onNavigateSection: (section: NavSection) => void;
}

export function CommandPalette({ open, onOpenChange, onNavigateSection }: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const isAuthenticated = useAuthStore((s) => Boolean(s.accessToken));
  const setCurrentFolderId = useDriveStore((s) => s.setCurrentFolderId);
  const toggleTheme = useThemeStore((s) => s.toggleTheme);

  useEffect(() => {
    if (open) {
      setQuery('');
    }
  }, [open]);

  const { data } = useQuery({
    queryKey: ['command-palette-search', query],
    queryFn: () => searchItemsRequest({ q: query, limit: 8 }),
    enabled: open && isAuthenticated && query.trim().length > 0,
  });

  const folders = data?.folders ?? [];
  const files = data?.files ?? [];

  function runAction(fn: () => void) {
    fn();
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg gap-0 overflow-hidden p-0">
        <DialogHeader className="sr-only">
          <DialogTitle>Command palette</DialogTitle>
        </DialogHeader>

        <div className="flex items-center border-b border-border px-3">
          <Search className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search files, folders, or jump to a view..."
            aria-label="Command palette search"
            className="h-11 border-0 bg-transparent shadow-none focus-visible:ring-0"
            autoFocus
          />
        </div>

        <div className="max-h-80 overflow-y-auto p-2">
          {query.trim() && (folders.length > 0 || files.length > 0) && (
            <div className="mb-2 space-y-0.5">
              <p className="px-2 py-1 text-2xs font-medium uppercase tracking-wider text-muted-foreground">
                Results
              </p>
              {folders.map((folder) => (
                <button
                  key={folder.id}
                  type="button"
                  onClick={() =>
                    runAction(() => {
                      onNavigateSection('drive');
                      setCurrentFolderId(folder.id);
                    })
                  }
                  className="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left text-xs text-foreground hover:bg-surface-hover"
                >
                  <Folder className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                  <span className="truncate">{folder.name}</span>
                </button>
              ))}
              {files.map((file) => (
                <button
                  key={file.id}
                  type="button"
                  onClick={() =>
                    runAction(() => {
                      onNavigateSection('drive');
                      setCurrentFolderId(file.folderId);
                    })
                  }
                  className="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left text-xs text-foreground hover:bg-surface-hover"
                >
                  <FileTypeIcon mimeType={file.mimeType} fileName={file.name} />
                  <span className="truncate">{file.name}</span>
                </button>
              ))}
            </div>
          )}

          <div className="space-y-0.5">
            <p className="px-2 py-1 text-2xs font-medium uppercase tracking-wider text-muted-foreground">
              Navigation
            </p>
            <button
              type="button"
              onClick={() =>
                runAction(() => {
                  onNavigateSection('drive');
                  setCurrentFolderId(null);
                })
              }
              className="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left text-xs text-foreground hover:bg-surface-hover"
            >
              <FolderOpen className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
              <span>Go to My Drive</span>
            </button>
            <button
              type="button"
              onClick={() => runAction(() => onNavigateSection('shared'))}
              className="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left text-xs text-foreground hover:bg-surface-hover"
            >
              <Share2 className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
              <span>Go to Shared links</span>
            </button>
            <button
              type="button"
              onClick={() => runAction(() => onNavigateSection('activity'))}
              className="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left text-xs text-foreground hover:bg-surface-hover"
            >
              <Activity className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
              <span>Go to Activity</span>
            </button>
            <button
              type="button"
              onClick={() => runAction(() => onNavigateSection('trash'))}
              className="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left text-xs text-foreground hover:bg-surface-hover"
            >
              <Trash2 className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
              <span>Go to Trash</span>
            </button>
            <button
              type="button"
              onClick={() => runAction(toggleTheme)}
              className="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left text-xs text-foreground hover:bg-surface-hover"
            >
              <Moon className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
              <span>Toggle color theme</span>
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
