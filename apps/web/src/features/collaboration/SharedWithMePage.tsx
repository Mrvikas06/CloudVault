import { useQuery } from '@tanstack/react-query';
import { Users } from 'lucide-react';
import { EmptyState } from '@/components/ui/EmptyState';
import { ListSkeleton } from '@/components/ui/skeleton';
import { listSharedWithMeRequest } from './collaboration.api';

export function SharedWithMePage() {
  const sharedQuery = useQuery({
    queryKey: ['collaboration', 'shared-with-me'],
    queryFn: listSharedWithMeRequest,
  });

  const items = sharedQuery.data?.items ?? [];

  return (
    <section aria-label="Shared with me" className="space-y-4">
      <div>
        <h1 className="text-lg font-semibold text-foreground">Shared with me</h1>
        <p className="text-xs text-muted-foreground">
          Files and folders shared directly with your account
        </p>
      </div>

      {sharedQuery.isLoading ? (
        <ListSkeleton rows={3} label="Loading shared items" />
      ) : items.length === 0 ? (
        <EmptyState
          icon={Users}
          title="Nothing shared with you yet"
          description="Files and folders shared by teammates will appear here."
        />
      ) : (
        <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface-elevated">
          {items.map((item) => (
            <li key={item.id} className="flex items-center justify-between gap-4 px-4 py-3 text-xs">
              <div className="min-w-0">
                <p className="truncate font-medium text-foreground">
                  {item.resourceName ?? 'Shared item'}
                </p>
                <p className="text-muted-foreground">
                  Shared by {item.ownerEmail ?? 'teammate'} • {item.resourceType}
                </p>
              </div>
              <span className="rounded-full bg-surface-subtle px-2.5 py-0.5 font-medium capitalize text-foreground">
                {item.role}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
