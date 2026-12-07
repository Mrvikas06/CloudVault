import { Clock } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

export type ExpiryPreset = 'never' | '1h' | '24h' | '7d' | '30d' | 'custom';

const PRESETS: Array<{ id: ExpiryPreset; label: string }> = [
  { id: 'never', label: 'Never' },
  { id: '1h', label: '1 hour' },
  { id: '24h', label: '24 hours' },
  { id: '7d', label: '7 days' },
  { id: '30d', label: '30 days' },
  { id: 'custom', label: 'Custom' },
];

export function resolveExpiryIso(preset: ExpiryPreset, customValue: string): string | null {
  const now = Date.now();
  switch (preset) {
    case 'never':
      return null;
    case '1h':
      return new Date(now + 60 * 60 * 1000).toISOString();
    case '24h':
      return new Date(now + 24 * 60 * 60 * 1000).toISOString();
    case '7d':
      return new Date(now + 7 * 24 * 60 * 60 * 1000).toISOString();
    case '30d':
      return new Date(now + 30 * 24 * 60 * 60 * 1000).toISOString();
    case 'custom': {
      if (!customValue) return null;
      const d = new Date(customValue);
      return Number.isNaN(d.getTime()) ? null : d.toISOString();
    }
  }
}

interface ExpiryPickerProps {
  preset: ExpiryPreset;
  onPresetChange: (preset: ExpiryPreset) => void;
  customValue: string;
  onCustomValueChange: (value: string) => void;
}

export function ExpiryPicker({
  preset,
  onPresetChange,
  customValue,
  onCustomValueChange,
}: ExpiryPickerProps) {
  return (
    <div className="space-y-2">
      <Label className="flex items-center gap-1.5">
        <Clock className="h-3 w-3 text-muted-foreground" aria-hidden="true" />
        <span>Link expiration</span>
      </Label>

      <div className="grid grid-cols-3 gap-1.5">
        {PRESETS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => onPresetChange(item.id)}
            aria-pressed={preset === item.id}
            className={cn(
              'rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors',
              preset === item.id
                ? 'border-primary bg-primary/10 text-primary'
                : 'border-border bg-surface-subtle text-muted-foreground hover:bg-surface-hover hover:text-foreground',
            )}
          >
            {item.label}
          </button>
        ))}
      </div>

      {preset === 'custom' && (
        <Input
          type="datetime-local"
          aria-label="Custom expiration date"
          value={customValue}
          onChange={(e) => onCustomValueChange(e.target.value)}
        />
      )}
    </div>
  );
}
