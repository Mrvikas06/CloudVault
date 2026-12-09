import {
  Activity,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  Clock,
  Cloud,
  FolderOpen,
  Plus,
  Share2,
  Shield,
  Star,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { FolderTree } from '@/features/folders/FolderTree';
import { UsageMeter } from '@/features/quota/UsageMeter';
import { cn } from '@/lib/utils';
import { useDriveStore } from '@/stores/drive.store';
import { useUploadStore } from '@/stores/upload.store';

export type NavSection =
  | 'drive'
  | 'shared'
  | 'shared-with-me'
  | 'starred'
  | 'recent'
  | 'activity'
  | 'analytics'
  | 'security'
  | 'trash';

export const NAV_ITEMS: Array<{
  id: NavSection;
  label: string;
  icon: typeof FolderOpen;
}> = [
  { id: 'drive', label: 'My Drive', icon: FolderOpen },
  { id: 'shared', label: 'Shared links', icon: Share2 },
  { id: 'shared-with-me', label: 'Shared with me', icon: Users },
  { id: 'starred', label: 'Starred', icon: Star },
  { id: 'recent', label: 'Recent', icon: Clock },
  { id: 'activity', label: 'Activity', icon: Activity },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'security', label: 'Security', icon: Shield },
  { id: 'trash', label: 'Trash', icon: Trash2 },
];

interface SidebarProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({
  activeSection,
  onSelectSection,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const uploadInputRef = useRef<HTMLInputElement | null>(null);
  const enqueueFiles = useUploadStore((s) => s.enqueueFiles);
  const currentFolderId = useDriveStore((s) => s.currentFolderId);

  const renderNav = (isCollapsed: boolean) => (
    <div className="flex h-full flex-col bg-surface-subtle">
      {/* Brand header */}
      <div
        className={cn(
          'flex h-topbar items-center border-b border-border px-3',
          isCollapsed ? 'justify-center' : 'justify-between',
        )}
      >
        <div className="flex items-center gap-2.5 overflow-hidden">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground shadow-xs">
            <Cloud className="h-4 w-4" aria-hidden="true" />
          </div>
          {!isCollapsed && (
            <span className="truncate text-sm font-semibold tracking-tight text-foreground">
              CloudVault
            </span>
          )}
        </div>
        {!isCollapsed && (
          <Button
            variant="ghost"
            size="icon"
            onClick={onToggleCollapse}
            className="hidden h-7 w-7 text-muted-foreground lg:inline-flex"
            aria-label="Collapse sidebar"
            title="Collapse sidebar ([)"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
        )}
        <Button
          variant="ghost"
          size="icon"
          onClick={onCloseMobile}
          className="h-7 w-7 text-muted-foreground lg:hidden"
          aria-label="Close navigation menu"
        >
          <X className="h-4 w-4" />
        </Button>
      </div>

      {/* Primary CTA */}
      <div className="p-3">
        <input
          ref={uploadInputRef}
          type="file"
          multiple
          className="hidden"
          onChange={(e) => {
            const list = Array.from(e.target.files ?? []);
            if (list.length > 0) {
              onSelectSection('drive');
              enqueueFiles(list, currentFolderId);
              onCloseMobile();
            }
            e.target.value = '';
          }}
        />
        {isCollapsed ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                size="icon"
                className="w-full"
                aria-label="New upload"
                onClick={() => uploadInputRef.current?.click()}
              >
                <Plus className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right">New upload</TooltipContent>
          </Tooltip>
        ) : (
          <Button
            type="button"
            className="w-full justify-start gap-2 font-medium"
            onClick={() => uploadInputRef.current?.click()}
          >
            <Plus className="h-4 w-4" />
            <span>New upload</span>
          </Button>
        )}
      </div>

      {/* Navigation */}
      <nav aria-label="Primary navigation" className="flex-1 space-y-0.5 overflow-y-auto px-2">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeSection === item.id;
          const button = (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectSection(item.id);
                if (item.id === 'drive') {
                  useDriveStore.getState().setCurrentFolderId(null);
                }
                onCloseMobile();
              }}
              aria-current={isActive ? 'page' : undefined}
              className={cn(
                'flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-sm font-medium transition-colors',
                isCollapsed && 'justify-center px-0',
                isActive
                  ? 'bg-surface-hover text-foreground shadow-xs'
                  : 'text-muted-foreground hover:bg-surface-hover/70 hover:text-foreground',
              )}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              {!isCollapsed && <span className="truncate">{item.label}</span>}
            </button>
          );

          if (isCollapsed) {
            return (
              <Tooltip key={item.id}>
                <TooltipTrigger asChild>{button}</TooltipTrigger>
                <TooltipContent side="right">{item.label}</TooltipContent>
              </Tooltip>
            );
          }

          if (item.id === 'drive' && isActive) {
            return (
              <div key={item.id}>
                {button}
                <FolderTree onSelectFolder={onCloseMobile} />
              </div>
            );
          }

          return button;
        })}
      </nav>

      {/* Expand button when collapsed */}
      {isCollapsed && (
        <div className="hidden justify-center pb-2 lg:flex">
          <Button
            variant="ghost"
            size="icon"
            onClick={onToggleCollapse}
            className="h-7 w-7 text-muted-foreground"
            aria-label="Expand sidebar"
            title="Expand sidebar ([)"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      )}

      <Separator />

      {/* Storage quota meter */}
      <div className={cn('p-3', isCollapsed && 'flex justify-center px-2')}>
        <UsageMeter collapsed={isCollapsed} />
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside
        className={cn(
          'hidden shrink-0 border-r border-border transition-[width] duration-200 lg:block',
          collapsed ? 'w-sidebar-collapsed' : 'w-sidebar',
        )}
      >
        {renderNav(collapsed)}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-background/80 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-sidebar border-r border-border shadow-lg">
            {renderNav(false)}
          </aside>
        </div>
      )}
    </>
  );
}
