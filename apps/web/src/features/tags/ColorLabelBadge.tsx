import { cn } from '@/lib/utils';

const LABEL_COLORS: Record<string, string> = {
  slate: 'bg-slate-400',
  red: 'bg-rose-500',
  amber: 'bg-amber-500',
  emerald: 'bg-emerald-500',
  blue: 'bg-blue-500',
  violet: 'bg-violet-500',
};

export function ColorLabelBadge({ colorLabel }: { colorLabel?: string }) {
  if (!colorLabel || colorLabel === 'none') {
    return null;
  }

  const dotClass = LABEL_COLORS[colorLabel] ?? 'bg-slate-400';

  return (
    <span
      className={cn('inline-block h-2.5 w-2.5 shrink-0 rounded-full', dotClass)}
      title={`Label: ${colorLabel}`}
      aria-label={`Color label ${colorLabel}`}
    />
  );
}
