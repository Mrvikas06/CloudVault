import { create } from 'zustand';

interface DriveState {
  currentFolderId: string | null;
  setCurrentFolderId: (folderId: string | null) => void;
}

export const useDriveStore = create<DriveState>((set) => ({
  currentFolderId: null,
  setCurrentFolderId: (currentFolderId) => set({ currentFolderId }),
}));
