import { useQuery } from '@tanstack/react-query';
import { BarChart3, HardDrive } from 'lucide-react';
import { EmptyState } from '@/components/ui/EmptyState';
import { ListSkeleton } from '@/components/ui/skeleton';
import { formatBytes } from '@/lib/format';
import { getStorageAnalyticsRequest } from './quota.api';

export function AnalyticsDashboard() {
  const analyticsQuery = useQuery({
    queryKey: ['quota', 'analytics'],
    queryFn: getStorageAnalyticsRequest,
  });

  if (analyticsQuery.isLoading) {
    return <ListSkeleton rows={4} label="Loading storage analytics" />;
  }

  if (analyticsQuery.isError || !analyticsQuery.data) {
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
        Failed to load storage analytics.
      </div>
    );
  }

  const { byType, largestFiles, growthByMonth } = analyticsQuery.data;
  const totalBytes = byType.reduce((sum, item) => sum + item.bytes, 0);

  if (totalBytes === 0 && largestFiles.length === 0) {
    return (
      <EmptyState
        icon={BarChart3}
        title="No storage data yet"
        description="Upload files to view usage by type, largest files, and growth over time."
      />
    );
  }

  return (
    <section aria-label="Storage analytics" className="space-y-6">
      <div>
        <h1 className="text-lg font-semibold text-foreground">Storage Analytics</h1>
        <p className="text-xs text-muted-foreground">
          Breakdown by file type, largest files, and monthly growth
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-border bg-surface-elevated p-4">
          <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-foreground">
            <HardDrive className="h-4 w-4 text-primary" aria-hidden="true" />
            Usage by Type
          </h2>
          <div className="space-y-3">
            {byType.map((entry) => {
              const pct = totalBytes > 0 ? Math.round((entry.bytes / totalBytes) * 100) : 0;
              return (
                <div key={entry.category} className="space-y-1 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-medium capitalize text-foreground">
                      {entry.category} ({entry.count})
                    </span>
                    <span className="font-mono text-muted-foreground">
                      {formatBytes(entry.bytes)} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-surface-subtle">
                    <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-xl border border-border bg-surface-elevated p-4">
          <h2 className="mb-3 text-sm font-semibold text-foreground">Largest Files</h2>
          <ul className="divide-y divide-border text-xs">
            {largestFiles.map((file) => (
              <li key={file.id} className="flex items-center justify-between gap-2 py-2">
                <span className="truncate font-medium text-foreground">{file.name}</span>
                <span className="shrink-0 font-mono text-muted-foreground">
                  {formatBytes(file.sizeBytes)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {growthByMonth.length > 0 && (
        <div className="rounded-xl border border-border bg-surface-elevated p-4">
          <h2 className="mb-3 text-sm font-semibold text-foreground">Monthly Upload Growth</h2>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 md:grid-cols-6">
            {growthByMonth.map((row) => (
              <div
                key={row.month}
                className="rounded-lg border border-border bg-surface-subtle p-2.5 text-xs"
              >
                <p className="font-mono text-muted-foreground">{row.month}</p>
                <p className="mt-1 font-semibold text-foreground">{formatBytes(row.bytes)}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
