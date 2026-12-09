import { type TagItem } from '@cloudvault/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Tag } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { createTagRequest, listTagsRequest } from './tags.api';

interface TagFilterBarProps {
  selectedTagId: string | null;
  onSelectTag: (tagId: string | null) => void;
}

export function TagFilterBar({ selectedTagId, onSelectTag }: TagFilterBarProps) {
  const queryClient = useQueryClient();
  const [newTagName, setNewTagName] = useState('');

  const tagsQuery = useQuery({
    queryKey: ['tags'],
    queryFn: listTagsRequest,
  });

  const createMutation = useMutation({
    mutationFn: (name: string) => createTagRequest({ name, color: 'blue' }),
    onSuccess: () => {
      setNewTagName('');
      void queryClient.invalidateQueries({ queryKey: ['tags'] });
    },
  });

  const tags: TagItem[] = tagsQuery.data?.tags ?? [];

  return (
    <div className="flex flex-wrap items-center gap-2" aria-label="Tag filters">
      <span className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground">
        <Tag className="h-3.5 w-3.5" aria-hidden="true" />
        Tags:
      </span>
      <Button
        variant={selectedTagId === null ? 'secondary' : 'ghost'}
        size="sm"
        className="h-7 px-2.5 text-xs"
        onClick={() => onSelectTag(null)}
      >
        All
      </Button>
      {tags.map((tag) => (
        <button
          key={tag.id}
          type="button"
          onClick={() => onSelectTag(selectedTagId === tag.id ? null : tag.id)}
          className={cn(
            'inline-flex h-7 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition-colors',
            selectedTagId === tag.id
              ? 'border-primary bg-accent text-accent-foreground'
              : 'border-border bg-surface-elevated text-foreground hover:bg-surface-hover',
          )}
        >
          {tag.name}
        </button>
      ))}
      <form
        className="flex items-center gap-1"
        onSubmit={(e) => {
          e.preventDefault();
          const trimmed = newTagName.trim();
          if (trimmed) {
            createMutation.mutate(trimmed);
          }
        }}
      >
        <Input
          value={newTagName}
          onChange={(e) => setNewTagName(e.target.value)}
          placeholder="New tag..."
          aria-label="New tag name"
          className="h-7 w-28 text-xs"
        />
        <Button
          type="submit"
          variant="outline"
          size="sm"
          className="h-7 px-2 text-xs"
          disabled={!newTagName.trim() || createMutation.isPending}
          aria-label="Create tag"
        >
          <Plus className="h-3.5 w-3.5" />
        </Button>
      </form>
    </div>
  );
}
