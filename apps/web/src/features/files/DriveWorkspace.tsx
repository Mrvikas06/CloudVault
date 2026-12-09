import { type FileItem, type SearchFileType } from '@cloudvault/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, Folder, FolderPlus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { EmptyWorkspace } from '@/components/layout/EmptyWorkspace';
import { type NavSection } from '@/components/layout/Sidebar';
import { type ViewMode } from '@/components/layout/TopBar';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { getCurrentUserRequest } from '@/features/auth/auth.api';
import { Breadcrumbs } from '@/features/folders/Breadcrumbs';
import {
  type DraggedItem,
  getDragItem,
  hasCloudVaultDragItem,
  setDragItem,
} from '@/features/folders/drag-drop';
import { getFolderContentsRequest, moveItemsRequest } from '@/features/folders/folders.api';
import { MoveDialog } from '@/features/folders/MoveDialog';
import { NewFolderDialog } from '@/features/folders/NewFolderDialog';
import { RenameDialog, type RenameTarget } from '@/features/folders/RenameDialog';
import { PreviewModal } from '@/features/preview/PreviewModal';
import { searchItemsRequest } from '@/features/search/search.api';
import {
  type DatePreset,
  resolveDateFromPreset,
  SearchFiltersBar,
} from '@/features/search/SearchFiltersBar';
import { ActivityPage } from '@/features/activity/ActivityPage';
import { SharedWithMePage } from '@/features/collaboration/SharedWithMePage';
import { RecentPage } from '@/features/files/RecentPage';
import { StarredPage } from '@/features/files/StarredPage';
import { AnalyticsDashboard } from '@/features/quota/AnalyticsDashboard';
import { SecuritySettingsPage } from '@/features/security/SecuritySettingsPage';
import { ManageLinksPage } from '@/features/shares/ManageLinksPage';
import { ShareDialog, type ShareTarget } from '@/features/shares/ShareDialog';
import { softDeleteRequest } from '@/features/trash/trash.api';
import { TrashPage } from '@/features/trash/TrashPage';
import { useAuthStore } from '@/stores/auth.store';
import { useDriveStore } from '@/stores/drive.store';
import { useSelectionStore } from '@/stores/selection.store';
import { useUploadStore } from '@/stores/upload.store';
import { BulkActionsBar } from './BulkActionsBar';
import { Dropzone } from './Dropzone';
import { FileGridView } from './FileGridView';
import { FileListView } from './FileListView';
import { ItemContextMenu } from './ItemContextMenu';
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
  const currentFolderId = useDriveStore((s) => s.currentFolderId);
  const setCurrentFolderId = useDriveStore((s) => s.setCurrentFolderId);
  const selectedFileIds = useSelectionStore((s) => s.selectedFileIds);
  const selectedFolderIds = useSelectionStore((s) => s.selectedFolderIds);
  const toggleFolder = useSelectionStore((s) => s.toggleFolder);
  const selectAll = useSelectionStore((s) => s.selectAll);
  const clearSelection = useSelectionStore((s) => s.clearSelection);
  const [newFolderOpen, setNewFolderOpen] = useState(false);
  const [moveDialogOpen, setMoveDialogOpen] = useState(false);
  const [previewFile, setPreviewFile] = useState<FileItem | null>(null);
  const [shareTarget, setShareTarget] = useState<ShareTarget | null>(null);

  useEffect(() => {
    clearSelection();
  }, [currentFolderId, clearSelection]);
  const [renameTarget, setRenameTarget] = useState<RenameTarget | null>(null);
  const [dragOverFolderId, setDragOverFolderId] = useState<string | null>(null);
  const [typeFilter, setTypeFilter] = useState<SearchFileType>('all');
  const [datePreset, setDatePreset] = useState<DatePreset>('any');

  const isSearchActive =
    Boolean(searchQuery.trim()) || typeFilter !== 'all' || datePreset !== 'any';

  async function handleDropMove(item: DraggedItem, targetFolderId: string | null) {
    if (item.type === 'folder' && item.id === targetFolderId) return;
    await moveItemsRequest({
      fileIds: item.type === 'file' ? [item.id] : [],
      folderIds: item.type === 'folder' ? [item.id] : [],
      targetFolderId,
    });
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['folders', 'contents'] }),
      queryClient.invalidateQueries({ queryKey: ['folders', 'tree'] }),
    ]);
  }

  useEffect(() => {
    setOnFileCompleted(() => {
      void queryClient.invalidateQueries({ queryKey: ['folders', 'contents'] });
      void queryClient.invalidateQueries({ queryKey: ['folders', 'tree'] });
      void queryClient.invalidateQueries({ queryKey: ['quota'] });
      void getCurrentUserRequest()
        .then((res) => setUser(res.user))
        .catch(() => undefined);
    });
    return () => setOnFileCompleted(null);
  }, [queryClient, setOnFileCompleted, setUser]);

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['folders', 'contents', currentFolderId],
    queryFn: () => getFolderContentsRequest(currentFolderId),
    enabled: section === 'drive' && isAuthenticated && !isSearchActive,
  });

  const searchQueryResult = useQuery({
    queryKey: ['search', searchQuery, typeFilter, datePreset],
    queryFn: () =>
      searchItemsRequest({
        q: searchQuery,
        type: typeFilter,
        from: resolveDateFromPreset(datePreset),
      }),
    enabled: section === 'drive' && isAuthenticated && isSearchActive,
  });

  const activeData = isSearchActive ? searchQueryResult.data : data;
  const activeLoading = isSearchActive ? searchQueryResult.isLoading : isLoading;
  const activeError = isSearchActive ? searchQueryResult.isError : isError;
  const activeErrorObj = isSearchActive ? searchQueryResult.error : error;

  const filteredFolders = activeData?.folders ?? [];
  const filteredFiles = activeData?.files ?? [];
  const breadcrumbs = isSearchActive ? [] : (data?.breadcrumbs ?? []);

  useEffect(() => {
    if (section !== 'drive') return;

    function handleKeyDown(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      const isInput =
        target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA' || target?.isContentEditable;
      if (isInput || newFolderOpen || moveDialogOpen || renameTarget || previewFile) {
        return;
      }

      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'a') {
        event.preventDefault();
        selectAll(
          filteredFiles.map((f) => f.id),
          filteredFolders.map((f) => f.id),
        );
      } else if (event.key === 'Escape') {
        clearSelection();
      } else if (event.key === 'Backspace' && breadcrumbs.length > 0) {
        event.preventDefault();
        const parentCrumb = breadcrumbs.length >= 2 ? breadcrumbs[breadcrumbs.length - 2] : null;
        setCurrentFolderId(parentCrumb ? parentCrumb.id : null);
      } else if (event.key.toLowerCase() === 'n' && !event.metaKey && !event.ctrlKey) {
        event.preventDefault();
        setNewFolderOpen(true);
      } else if (event.key === 'F2') {
        if (selectedFileIds.length === 1 && selectedFolderIds.length === 0) {
          const file = filteredFiles.find((f) => f.id === selectedFileIds[0]);
          if (file) {
            event.preventDefault();
            setRenameTarget({ type: 'file', id: file.id, name: file.name });
          }
        } else if (selectedFolderIds.length === 1 && selectedFileIds.length === 0) {
          const folder = filteredFolders.find((f) => f.id === selectedFolderIds[0]);
          if (folder) {
            event.preventDefault();
            setRenameTarget({ type: 'folder', id: folder.id, name: folder.name });
          }
        }
      } else if (event.key === 'Enter') {
        if (selectedFileIds.length === 1 && selectedFolderIds.length === 0) {
          const file = filteredFiles.find((f) => f.id === selectedFileIds[0]);
          if (file) {
            event.preventDefault();
            setPreviewFile(file);
          }
        } else if (selectedFolderIds.length === 1 && selectedFileIds.length === 0) {
          const folder = filteredFolders.find((f) => f.id === selectedFolderIds[0]);
          if (folder) {
            event.preventDefault();
            setCurrentFolderId(folder.id);
          }
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    section,
    newFolderOpen,
    moveDialogOpen,
    renameTarget,
    previewFile,
    filteredFiles,
    filteredFolders,
    breadcrumbs,
    selectedFileIds,
    selectedFolderIds,
    selectAll,
    clearSelection,
    setCurrentFolderId,
  ]);

  async function handleSoftDelete(resourceType: 'file' | 'folder', id: string) {
    await softDeleteRequest({ resourceType, id });
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['folders', 'contents'] }),
      queryClient.invalidateQueries({ queryKey: ['folders', 'tree'] }),
      queryClient.invalidateQueries({ queryKey: ['trash'] }),
      queryClient.invalidateQueries({ queryKey: ['quota'] }),
    ]);
  }

  if (section === 'shared') {
    return <ManageLinksPage searchQuery={searchQuery} />;
  }

  if (section === 'shared-with-me') {
    return <SharedWithMePage />;
  }

  if (section === 'starred') {
    return <StarredPage searchQuery={searchQuery} />;
  }

  if (section === 'recent') {
    return <RecentPage searchQuery={searchQuery} />;
  }

  if (section === 'trash') {
    return <TrashPage searchQuery={searchQuery} />;
  }

  if (section === 'activity') {
    return <ActivityPage searchQuery={searchQuery} />;
  }

  if (section === 'analytics') {
    return <AnalyticsDashboard />;
  }

  if (section === 'security') {
    return <SecuritySettingsPage />;
  }

  if (section !== 'drive') {
    return <EmptyWorkspace section={section} searchQuery={searchQuery} />;
  }

  return (
    <div className="flex flex-1 flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Breadcrumbs
          breadcrumbs={breadcrumbs}
          onNavigate={setCurrentFolderId}
          onDropItem={(item, targetId) => void handleDropMove(item, targetId)}
        />
        <Button type="button" variant="outline" size="sm" onClick={() => setNewFolderOpen(true)}>
          <FolderPlus className="h-4 w-4" />
          <span>New folder</span>
        </Button>
      </div>

      <Dropzone onFilesSelected={(files) => enqueueFiles(files, currentFolderId)} />

      <SearchFiltersBar
        typeFilter={typeFilter}
        onTypeFilterChange={setTypeFilter}
        datePreset={datePreset}
        onDatePresetChange={setDatePreset}
        onClear={() => {
          setTypeFilter('all');
          setDatePreset('any');
        }}
      />

      {activeLoading ? (
        <div className="space-y-2">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      ) : activeError ? (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            {activeErrorObj instanceof Error
              ? activeErrorObj.message
              : 'Failed to load folder contents'}
          </span>
        </div>
      ) : filteredFolders.length === 0 && filteredFiles.length === 0 ? (
        <EmptyWorkspace
          section={section}
          searchQuery={searchQuery}
          onUploadFiles={(files) => enqueueFiles(files, currentFolderId)}
          onNewFolder={() => setNewFolderOpen(true)}
        />
      ) : (
        <div className="space-y-4">
          {filteredFolders.length > 0 && (
            <section
              aria-label="Folders"
              className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
            >
              {filteredFolders.map((folder) => {
                const isSelected = selectedFolderIds.includes(folder.id);
                return (
                  <ItemContextMenu
                    key={folder.id}
                    type="folder"
                    onOpen={() => setCurrentFolderId(folder.id)}
                    onShare={() =>
                      setShareTarget({ type: 'folder', id: folder.id, name: folder.name })
                    }
                    onRename={() =>
                      setRenameTarget({ type: 'folder', id: folder.id, name: folder.name })
                    }
                    onDelete={() => void handleSoftDelete('folder', folder.id)}
                  >
                    <button
                      type="button"
                      draggable
                      aria-selected={isSelected}
                      onDragStart={(e) => setDragItem(e, { type: 'folder', id: folder.id })}
                      onDragOver={(e) => {
                        if (hasCloudVaultDragItem(e)) {
                          e.preventDefault();
                          setDragOverFolderId(folder.id);
                        }
                      }}
                      onDragLeave={() => setDragOverFolderId(null)}
                      onDrop={(e) => {
                        e.preventDefault();
                        setDragOverFolderId(null);
                        const item = getDragItem(e);
                        if (item) void handleDropMove(item, folder.id);
                      }}
                      onDoubleClick={() => setCurrentFolderId(folder.id)}
                      onClick={(e) => {
                        if (e.ctrlKey || e.metaKey) {
                          toggleFolder(folder.id);
                        } else {
                          setCurrentFolderId(folder.id);
                        }
                      }}
                      className={`flex items-center gap-2.5 rounded-lg border bg-surface-elevated px-3.5 py-2.5 text-left text-sm font-medium text-foreground shadow-xs transition-colors hover:border-border-strong hover:bg-surface-hover/50 ${
                        dragOverFolderId === folder.id || isSelected
                          ? 'border-primary bg-primary/5 ring-1 ring-primary'
                          : 'border-border'
                      }`}
                    >
                      <Folder className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                      <span className="flex-1 truncate">{folder.name}</span>
                    </button>
                  </ItemContextMenu>
                );
              })}
            </section>
          )}

          {filteredFiles.length > 0 &&
            (viewMode === 'grid' ? (
              <FileGridView
                files={filteredFiles}
                onPreview={setPreviewFile}
                onShare={(file) => setShareTarget({ type: 'file', id: file.id, name: file.name })}
                onRename={(file) => setRenameTarget({ type: 'file', id: file.id, name: file.name })}
                onDelete={(file) => void handleSoftDelete('file', file.id)}
              />
            ) : (
              <FileListView
                files={filteredFiles}
                onPreview={setPreviewFile}
                onShare={(file) => setShareTarget({ type: 'file', id: file.id, name: file.name })}
                onRename={(file) => setRenameTarget({ type: 'file', id: file.id, name: file.name })}
                onDelete={(file) => void handleSoftDelete('file', file.id)}
              />
            ))}
        </div>
      )}

      <NewFolderDialog
        open={newFolderOpen}
        onOpenChange={setNewFolderOpen}
        parentId={currentFolderId}
      />

      <RenameDialog target={renameTarget} onClose={() => setRenameTarget(null)} />

      <PreviewModal file={previewFile} onClose={() => setPreviewFile(null)} />

      <ShareDialog target={shareTarget} onClose={() => setShareTarget(null)} />

      <MoveDialog
        open={moveDialogOpen}
        onOpenChange={setMoveDialogOpen}
        fileIds={selectedFileIds}
        folderIds={selectedFolderIds}
        onMoved={clearSelection}
      />

      <BulkActionsBar onMoveSelected={() => setMoveDialogOpen(true)} />

      <UploadQueue />
    </div>
  );
}
