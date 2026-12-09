import { FolderPlus, UploadCloud } from 'lucide-react';
import { useRef } from 'react';
import { Button } from '@/components/ui/button';
import { type NavSection } from './Sidebar';

const EMPTY_COPY: Record<NavSection, { title: string; description: string }> = {
  drive: {
    title: 'Your vault is empty',
    description: 'Upload files or create a folder to organize and share your work securely.',
  },
  shared: {
    title: 'No shared items yet',
    description: 'Files and folders shared with you will appear here.',
  },
  'shared-with-me': {
    title: 'Nothing shared with you yet',
    description: 'Items shared directly by teammates will appear here.',
  },
  starred: {
    title: 'No starred files yet',
    description: 'Star important files for quick access.',
  },
  recent: {
    title: 'No recent activity',
    description: 'Files you upload or preview will show up here for quick access.',
  },
  activity: {
    title: 'No activity recorded',
    description: 'Uploads, shares, and folder updates will appear in your audit log.',
  },
  analytics: {
    title: 'No analytics data yet',
    description: 'Upload files to view storage analytics.',
  },
  security: {
    title: 'Security settings',
    description: 'Configure two-factor authentication and active sessions.',
  },
  trash: {
    title: 'Trash is empty',
    description: 'Deleted files remain recoverable here before permanent removal.',
  },
};

interface EmptyWorkspaceProps {
  section: NavSection;
  searchQuery: string;
  onUploadFiles?: (files: File[]) => void;
  onNewFolder?: () => void;
}

export function EmptyWorkspace({
  section,
  searchQuery,
  onUploadFiles,
  onNewFolder,
}: EmptyWorkspaceProps) {
  const copy = EMPTY_COPY[section];
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  return (
    <div className="flex flex-1 flex-col items-center justify-center rounded-lg border border-dashed border-border bg-surface-subtle/40 px-6 py-16 text-center">
      <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-lg border border-border bg-surface-elevated text-muted-foreground shadow-xs">
        <UploadCloud className="h-5 w-5" aria-hidden="true" />
      </div>
      <h2 className="text-base font-semibold text-foreground">
        {searchQuery ? `No results for "${searchQuery}"` : copy.title}
      </h2>
      <p className="mt-1 max-w-sm text-sm text-muted-foreground">
        {searchQuery ? 'Try a different keyword or clear your search filter.' : copy.description}
      </p>
      {section === 'drive' && !searchQuery && (
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            multiple
            className="hidden"
            onChange={(e) => {
              const list = Array.from(e.target.files ?? []);
              if (list.length > 0) {
                onUploadFiles?.(list);
              }
              e.target.value = '';
            }}
          />
          <Button type="button" size="sm" onClick={() => fileInputRef.current?.click()}>
            <UploadCloud className="h-4 w-4" />
            <span>Upload files</span>
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={onNewFolder}>
            <FolderPlus className="h-4 w-4" />
            <span>New folder</span>
          </Button>
        </div>
      )}
    </div>
  );
}
