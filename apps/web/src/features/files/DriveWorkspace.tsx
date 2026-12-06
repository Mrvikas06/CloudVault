import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle } from 'lucide-react';
import { useEffect } from 'react';
import { EmptyWorkspace } from '@/components/layout/EmptyWorkspace';
import { type NavSection } from '@/components/layout/Sidebar';
import { type ViewMode } from '@/components/layout/TopBar';
import { Skeleton } from '@/components/ui/skeleton';
import { getCurrentUserRequest } from '@/features/auth/auth.api';
import { useAuthStore } from '@/stores/auth.store';
import { useUploadStore } from '@/stores/upload.store';
import { Dropzone } from './Dropzone';
import { FileGridView } from './FileGridView';
import { FileListView } from './FileListView';
import { listFilesRequest } from './files.api';
import { UploadQueue } from './UploadQueue';

interface DriveWorkspaceProps {
  section: NavSection;
  searchQuery: string;
  viewMode: ViewMode;
}

export function DriveWorkspace({ section, searchQuery, viewMode }: DriveWorkspaceProps) {
  const queryClient = useQueryClient();
  const enqueueFiles = useUploadStore((s) => s.enqueueFiles);
  const setOnFileCompleted = useUploadStore((s) => s.setOnFileCompleted);
  const setUser = useAuthStore((s) => s.setUser);
  const isAuthenticated = useAuthStore((s) => Boolean(s.accessToken));

  useEffect(() => {
    setOnFileCompleted(() => {
      void queryClient.invalidateQueries({ queryKey: ['files'] });
      void getCurrentUserRequest()
        .then((res) => setUser(res.user))
        .catch(() => undefined);
    });
    return () => setOnFileCompleted(null);
  }, [queryClient, setOnFileCompleted, setUser]);

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['files'],
    queryFn: listFilesRequest,
    enabled: section === 'drive' && isAuthenticated,
  });

  if (section !== 'drive') {
    return <EmptyWorkspace section={section} searchQuery={searchQuery} />;
  }

  const allFiles = data?.files ?? [];
  const query = searchQuery.trim().toLowerCase();
  const filteredFiles = query
    ? allFiles.filter((f) => f.name.toLowerCase().includes(query))
    : allFiles;

  return (
    <div className="flex flex-1 flex-col gap-5">
      <Dropzone onFilesSelected={enqueueFiles} />

      {isLoading ? (
        <div className="space-y-2">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      ) : isError ? (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error instanceof Error ? error.message : 'Failed to load files'}</span>
        </div>
      ) : filteredFiles.length === 0 ? (
        <EmptyWorkspace section={section} searchQuery={searchQuery} />
      ) : viewMode === 'grid' ? (
        <FileGridView files={filteredFiles} />
      ) : (
        <FileListView files={filteredFiles} />
      )}

      <UploadQueue />
    </div>
  );
}
