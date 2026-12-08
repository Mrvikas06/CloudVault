import { LayoutGrid, List, Menu, Search } from 'lucide-react';
import { type ReactNode, type RefObject } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

export type ViewMode = 'grid' | 'list';

interface TopBarProps {
  title: string;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  searchInputRef: RefObject<HTMLInputElement | null>;
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
  onOpenMobileMenu: () => void;
  actions?: ReactNode;
}

export function TopBar({
  title,
  searchQuery,
  onSearchChange,
  searchInputRef,
  viewMode,
  onViewModeChange,
  onOpenMobileMenu,
  actions,
}: TopBarProps) {
  return (
    <header className="flex min-h-topbar shrink-0 flex-wrap items-center justify-between gap-2 border-b border-border bg-background/95 px-3 py-2 backdrop-blur-xs sm:flex-nowrap sm:gap-3 sm:px-4 sm:py-0">
      <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
        <Button
          variant="ghost"
          size="icon"
          onClick={onOpenMobileMenu}
          className="lg:hidden"
          aria-label="Open navigation menu"
        >
          <Menu className="h-4 w-4" />
        </Button>
        <h1 className="truncate text-base font-semibold tracking-tight text-foreground">{title}</h1>
      </div>

      <div className="flex flex-1 items-center justify-end gap-2">
        {/* Search bar */}
        <div className="relative w-full max-w-xs sm:max-w-sm">
          <Search
            className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            ref={searchInputRef}
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search files and folders..."
            aria-label="Search files and folders"
            className="h-8 bg-surface-subtle pl-8 pr-12 text-xs placeholder:text-muted-foreground"
          />
          <kbd className="pointer-events-none absolute right-2 top-1/2 hidden -translate-y-1/2 sm:inline-flex">
            /
          </kbd>
        </div>

        {/* View mode switch */}
        <div
          role="group"
          aria-label="Layout view"
          className="hidden items-center rounded-md border border-border bg-surface-subtle p-0.5 sm:flex"
        >
          <button
            type="button"
            onClick={() => onViewModeChange('grid')}
            aria-label="Grid view"
            aria-pressed={viewMode === 'grid'}
            className={cn(
              'inline-flex h-6 w-6 items-center justify-center rounded-xs transition-colors',
              viewMode === 'grid'
                ? 'bg-background text-foreground shadow-xs'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            <LayoutGrid className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onViewModeChange('list')}
            aria-label="List view"
            aria-pressed={viewMode === 'list'}
            className={cn(
              'inline-flex h-6 w-6 items-center justify-center rounded-xs transition-colors',
              viewMode === 'list'
                ? 'bg-background text-foreground shadow-xs'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            <List className="h-3.5 w-3.5" />
          </button>
        </div>

        {actions}
      </div>
    </header>
  );
}
