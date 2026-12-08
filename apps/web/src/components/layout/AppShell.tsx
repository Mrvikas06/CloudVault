import { type ReactNode, useEffect, useRef, useState } from 'react';
import { DriveWorkspace } from '@/features/files/DriveWorkspace';
import { CommandPalette } from '@/features/search/CommandPalette';
import { NAV_ITEMS, type NavSection, Sidebar } from './Sidebar';
import { TopBar, type ViewMode } from './TopBar';

interface AppShellProps {
  topBarActions?: ReactNode;
}

export function AppShell({ topBarActions }: AppShellProps) {
  const [activeSection, setActiveSection] = useState<NavSection>('drive');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [paletteOpen, setPaletteOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setPaletteOpen((prev) => !prev);
        return;
      }

      const target = event.target as HTMLElement | null;
      const isInput =
        target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA' || target?.isContentEditable;

      if (isInput) return;

      if (event.key === '/') {
        event.preventDefault();
        searchInputRef.current?.focus();
      } else if (event.key === '[') {
        event.preventDefault();
        setSidebarCollapsed((prev) => !prev);
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const currentNav = NAV_ITEMS.find((item) => item.id === activeSection);

  return (
    <div className="flex h-screen w-full overflow-hidden bg-background text-foreground">
      <Sidebar
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar
          title={currentNav?.label ?? 'My Drive'}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          searchInputRef={searchInputRef}
          viewMode={viewMode}
          onViewModeChange={setViewMode}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          actions={topBarActions}
        />

        <main className="flex flex-1 flex-col overflow-y-auto p-4 sm:p-6">
          <DriveWorkspace section={activeSection} searchQuery={searchQuery} viewMode={viewMode} />
        </main>
      </div>

      <CommandPalette
        open={paletteOpen}
        onOpenChange={setPaletteOpen}
        onNavigateSection={setActiveSection}
      />
    </div>
  );
}
