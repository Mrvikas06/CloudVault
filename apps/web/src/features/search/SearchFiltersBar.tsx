import { type SearchFileType } from '@cloudvault/shared';
import { Calendar, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export type DatePreset = 'any' | 'today' | '7d' | '30d';

const TYPE_OPTIONS: Array<{ id: SearchFileType; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'image', label: 'Images' },
  { id: 'document', label: 'Documents' },
  { id: 'video', label: 'Videos' },
  { id: 'audio', label: 'Audio' },
  { id: 'archive', label: 'Archives' },
];

export function resolveDateFromPreset(preset: DatePreset): string | undefined {
  const now = new Date();
  switch (preset) {
    case 'any':
      return undefined;
    case 'today': {
      const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      return start.toISOString();
    }
    case '7d':
      return new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();
    case '30d':
      return new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString();
  }
}

interface SearchFiltersBarProps {
  typeFilter: SearchFileType;
  onTypeFilterChange: (type: SearchFileType) => void;
  datePreset: DatePreset;
  onDatePresetChange: (preset: DatePreset) => void;
  onClear?: () => void;
}

export function SearchFiltersBar({
  typeFilter,
  onTypeFilterChange,
  datePreset,
  onDatePresetChange,
  onClear,
}: SearchFiltersBarProps) {
  const hasFilters = typeFilter !== 'all' || datePreset !== 'any';

  return (
    <div
      role="region"
      aria-label="Search filters"
      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-surface-subtle/60 px-3 py-2"
    >
      <div className="flex flex-wrap items-center gap-1">
        {TYPE_OPTIONS.map((opt) => (
          <button
            key={opt.id}
            type="button"
            onClick={() => onTypeFilterChange(opt.id)}
            aria-pressed={typeFilter === opt.id}
            className={cn(
              'rounded-md px-2.5 py-1 text-xs font-medium transition-colors',
              typeFilter === opt.id
                ? 'bg-primary text-primary-foreground shadow-xs'
                : 'text-muted-foreground hover:bg-surface-hover hover:text-foreground',
            )}
          >
            {opt.label}
          </button>
        ))}
      </div>

      <div className="flex items-center gap-2">
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
          <select
            aria-label="Filter by date"
            value={datePreset}
            onChange={(e) => onDatePresetChange(e.target.value as DatePreset)}
            className="h-7 rounded-md border border-border bg-background px-2 text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <option value="any">Any time</option>
            <option value="today">Today</option>
            <option value="7d">Last 7 days</option>
            <option value="30d">Last 30 days</option>
          </select>
        </div>

        {hasFilters && onClear && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onClear}
            className="h-7 px-2 text-xs"
          >
            <X className="h-3 w-3" />
            <span>Reset</span>
          </Button>
        )}
      </div>
    </div>
  );
}
