import { type FolderItem } from '@cloudvault/shared';
import { useQuery } from '@tanstack/react-query';
import { ChevronDown, ChevronRight, Folder, FolderOpen } from 'lucide-react';
import { useMemo, useState } from 'react';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/stores/auth.store';
import { useDriveStore } from '@/stores/drive.store';
import { getFolderTreeRequest } from './folders.api';

interface FolderTreeProps {
  onSelectFolder?: () => void;
}

export function FolderTree({ onSelectFolder }: FolderTreeProps) {
  const isAuthenticated = useAuthStore((s) => Boolean(s.accessToken));
  const currentFolderId = useDriveStore((s) => s.currentFolderId);
  const setCurrentFolderId = useDriveStore((s) => s.setCurrentFolderId);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());

  const { data } = useQuery({
    queryKey: ['folders', 'tree'],
    queryFn: getFolderTreeRequest,
    enabled: isAuthenticated,
  });

  const childrenByParent = useMemo(() => {
    const map = new Map<string | null, FolderItem[]>();
    for (const folder of data?.folders ?? []) {
      const parent = folder.parentId ?? null;
      const list = map.get(parent) ?? [];
      list.push(folder);
      map.set(parent, list);
    }
    return map;
  }, [data?.folders]);

  function toggleExpand(folderId: string) {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(folderId)) {
        next.delete(folderId);
      } else {
        next.add(folderId);
      }
      return next;
    });
  }

  function renderBranch(parentId: string | null, depth: number) {
    const nodes = childrenByParent.get(parentId) ?? [];
    if (nodes.length === 0) return null;

    return (
      <ul className="space-y-0.5">
        {nodes.map((node) => {
          const hasChildren = (childrenByParent.get(node.id)?.length ?? 0) > 0;
          const isExpanded = expandedIds.has(node.id);
          const isSelected = currentFolderId === node.id;

          return (
            <li key={node.id}>
              <div
                className={cn(
                  'flex items-center gap-1 rounded-sm py-1 pr-2 text-xs transition-colors',
                  isSelected
                    ? 'bg-surface-hover font-medium text-foreground'
                    : 'text-muted-foreground hover:bg-surface-hover/60 hover:text-foreground',
                )}
                style={{ paddingLeft: `${depth * 12 + 8}px` }}
              >
                {hasChildren ? (
                  <button
                    type="button"
                    onClick={() => toggleExpand(node.id)}
                    aria-label={isExpanded ? `Collapse ${node.name}` : `Expand ${node.name}`}
                    className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-xs hover:bg-surface-hover"
                  >
                    {isExpanded ? (
                      <ChevronDown className="h-3 w-3" />
                    ) : (
                      <ChevronRight className="h-3 w-3" />
                    )}
                  </button>
                ) : (
                  <span className="inline-block w-4 shrink-0" />
                )}

                <button
                  type="button"
                  onClick={() => {
                    setCurrentFolderId(node.id);
                    if (hasChildren && !isExpanded) {
                      toggleExpand(node.id);
                    }
                    onSelectFolder?.();
                  }}
                  className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
                >
                  {isSelected ? (
                    <FolderOpen className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                  ) : (
                    <Folder className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  )}
                  <span className="truncate">{node.name}</span>
                </button>
              </div>

              {hasChildren && isExpanded && renderBranch(node.id, depth + 1)}
            </li>
          );
        })}
      </ul>
    );
  }

  const rootFolders = childrenByParent.get(null) ?? [];
  if (rootFolders.length === 0) {
    return null;
  }

  return (
    <div aria-label="Folder tree" className="mt-1 pl-1">
      {renderBranch(null, 0)}
    </div>
  );
}
