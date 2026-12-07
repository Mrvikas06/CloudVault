import { type FileItem } from '@cloudvault/shared';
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
  const clearSelection = useSelectionStore((s) => s.clearSelection);
  const [newFolderOpen, setNewFolderOpen] = useState(false);
  const [moveDialogOpen, setMoveDialogOpen] = useState(false);
  const [previewFile, setPreviewFile] = useState<FileItem | null>(null);

  useEffect(() => {
    clearSelection();
  }, [currentFolderId, clearSelection]);
  const [renameTarget, setRenameTarget] = useState<RenameTarget | null>(null);
  const [dragOverFolderId, setDragOverFolderId] = useState<string | null>(null);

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
      void getCurrentUserRequest()
        .then((res) => setUser(res.user))
        .catch(() => undefined);
    });
    return () => setOnFileCompleted(null);
  }, [queryClient, setOnFileCompleted, setUser]);

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['folders', 'contents', currentFolderId],
    queryFn: () => getFolderContentsRequest(currentFolderId),
    enabled: section === 'drive' && isAuthenticated,
  });

  if (section !== 'drive') {
    return <EmptyWorkspace section={section} searchQuery={searchQuery} />;
  }

  const allFolders = data?.folders ?? [];
  const allFiles = data?.files ?? [];
  const breadcrumbs = data?.breadcrumbs ?? [];
  const query = searchQuery.trim().toLowerCase();
  const filteredFolders = query
    ? allFolders.filter((f) => f.name.toLowerCase().includes(query))
    : allFolders;
  const filteredFiles = query
    ? allFiles.filter((f) => f.name.toLowerCase().includes(query))
    : allFiles;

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
          <span>{error instanceof Error ? error.message : 'Failed to load folder contents'}</span>
        </div>
      ) : filteredFolders.length === 0 && filteredFiles.length === 0 ? (
        <EmptyWorkspace section={section} searchQuery={searchQuery} />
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
                    onRename={() =>
                      setRenameTarget({ type: 'folder', id: folder.id, name: folder.name })
                    }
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
                onRename={(file) => setRenameTarget({ type: 'file', id: file.id, name: file.name })}
              />
            ) : (
              <FileListView
                files={filteredFiles}
                onPreview={setPreviewFile}
                onRename={(file) => setRenameTarget({ type: 'file', id: file.id, name: file.name })}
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
