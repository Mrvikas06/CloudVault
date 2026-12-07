import { create } from 'zustand';

interface SelectionState {
  selectedFileIds: string[];
  selectedFolderIds: string[];
  toggleFile: (id: string) => void;
  toggleFolder: (id: string) => void;
  selectOnlyFile: (id: string) => void;
  selectOnlyFolder: (id: string) => void;
  selectAll: (fileIds: string[], folderIds: string[]) => void;
  clearSelection: () => void;
}

function toggleInArray(list: string[], id: string): string[] {
  return list.includes(id) ? list.filter((item) => item !== id) : [...list, id];
}

export const useSelectionStore = create<SelectionState>((set) => ({
  selectedFileIds: [],
  selectedFolderIds: [],
  toggleFile: (id) => set((s) => ({ selectedFileIds: toggleInArray(s.selectedFileIds, id) })),
  toggleFolder: (id) => set((s) => ({ selectedFolderIds: toggleInArray(s.selectedFolderIds, id) })),
  selectOnlyFile: (id) => set({ selectedFileIds: [id], selectedFolderIds: [] }),
  selectOnlyFolder: (id) => set({ selectedFileIds: [], selectedFolderIds: [id] }),
  selectAll: (fileIds, folderIds) =>
    set({ selectedFileIds: [...fileIds], selectedFolderIds: [...folderIds] }),
  clearSelection: () => set({ selectedFileIds: [], selectedFolderIds: [] }),
}));
