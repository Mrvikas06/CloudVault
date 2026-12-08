import { cn } from '@/lib/utils';

interface SkeletonProps {
  className?: string;
}

export function Skeleton({ className }: SkeletonProps) {
  return <div className={cn('animate-pulse rounded-md bg-surface-subtle', className)} />;
}

export function ListSkeleton({ rows = 4, label = 'Loading' }: { rows?: number; label?: string }) {
  return (
    <div className="space-y-2" aria-label={label} role="status">
      {Array.from({ length: rows }).map((_, index) => (
        <Skeleton key={index} className="h-14 w-full rounded-xl border border-border" />
      ))}
    </div>
  );
}

export function CardGridSkeleton({
  cards = 6,
  label = 'Loading items',
}: {
  cards?: number;
  label?: string;
}) {
  return (
    <div
      className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
      aria-label={label}
      role="status"
    >
      {Array.from({ length: cards }).map((_, index) => (
        <Skeleton key={index} className="h-28 w-full rounded-lg border border-border" />
      ))}
    </div>
  );
}
