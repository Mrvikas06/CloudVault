export interface RelativeUploadFile {
  file: File;
  relativePath: string;
}

export function extractFolderPaths(files: RelativeUploadFile[]): string[] {
  const folderPaths = new Set<string>();
  for (const item of files) {
    const parts = item.relativePath.split('/').filter(Boolean);
    // All segments except the filename itself are folder names
    for (let i = 1; i < parts.length; i += 1) {
      folderPaths.add(parts.slice(0, i).join('/'));
    }
  }
  // Sort shallowest to deepest so parent folders are created before children
  return [...folderPaths].sort((a, b) => a.split('/').length - b.split('/').length);
}

export async function uploadFolderStructure(
  files: RelativeUploadFile[],
  rootParentId: string | null,
  createFolder: (name: string, parentId: string | null) => Promise<{ id: string }>,
  uploadFile: (file: File, targetFolderId: string | null) => Promise<void>,
): Promise<{ createdFolders: number; uploadedFiles: number }> {
  const folderMap = new Map<string, string>();
  const paths = extractFolderPaths(files);

  for (const fullPath of paths) {
    const segments = fullPath.split('/');
    const name = segments[segments.length - 1] ?? fullPath;
    const parentPath = segments.slice(0, -1).join('/');
    const parentId = parentPath ? (folderMap.get(parentPath) ?? rootParentId) : rootParentId;
    const created = await createFolder(name, parentId);
    folderMap.set(fullPath, created.id);
  }

  for (const item of files) {
    const segments = item.relativePath.split('/').filter(Boolean);
    const folderPath = segments.slice(0, -1).join('/');
    const targetFolderId = folderPath ? (folderMap.get(folderPath) ?? rootParentId) : rootParentId;
    await uploadFile(item.file, targetFolderId);
  }

  return {
    createdFolders: folderMap.size,
    uploadedFiles: files.length,
  };
}
