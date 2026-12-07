import { type DragEvent } from 'react';

export const CLOUDVAULT_DRAG_MIME = 'application/x-cloudvault-item';

export interface DraggedItem {
  type: 'file' | 'folder';
  id: string;
}

export function setDragItem(event: DragEvent, item: DraggedItem): void {
  event.dataTransfer.setData(CLOUDVAULT_DRAG_MIME, JSON.stringify(item));
  event.dataTransfer.effectAllowed = 'move';
}

export function getDragItem(event: DragEvent): DraggedItem | null {
  const raw = event.dataTransfer.getData(CLOUDVAULT_DRAG_MIME);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<DraggedItem>;
    if ((parsed.type === 'file' || parsed.type === 'folder') && typeof parsed.id === 'string') {
      return { type: parsed.type, id: parsed.id };
    }
  } catch {
    return null;
  }
  return null;
}

export function hasCloudVaultDragItem(event: DragEvent): boolean {
  return Array.from(event.dataTransfer.types).includes(CLOUDVAULT_DRAG_MIME);
}
