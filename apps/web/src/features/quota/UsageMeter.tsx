import { useQuery } from '@tanstack/react-query';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { formatBytes } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/stores/auth.store';
import { getStorageUsageRequest } from './quota.api';

interface UsageMeterProps {
  collapsed?: boolean;
}

export function UsageMeter({ collapsed = false }: UsageMeterProps) {
  const user = useAuthStore((s) => s.user);
  const isAuthenticated = useAuthStore((s) => Boolean(s.accessToken));

  const { data } = useQuery({
    queryKey: ['quota'],
    queryFn: getStorageUsageRequest,
    enabled: isAuthenticated,
  });

  const usedBytes = data?.usedBytes ?? user?.storageUsedBytes ?? 0;
  const quotaBytes = data?.quotaBytes ?? user?.storageQuotaBytes ?? 5 * 1024 * 1024 * 1024;
  const percentage =
    data?.percentage ??
    (quotaBytes > 0 ? Math.min(100, Math.round((usedBytes / quotaBytes) * 100)) : 0);
  const trashedBytes = data?.trashedBytes ?? 0;

  const barTone =
    percentage >= 95 ? 'bg-destructive' : percentage >= 80 ? 'bg-warning' : 'bg-primary';

  if (collapsed) {
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <div className="flex h-8 w-8 items-center justify-center rounded-md border border-border bg-surface-elevated text-2xs font-medium text-muted-foreground">
            {percentage}%
          </div>
        </TooltipTrigger>
        <TooltipContent side="right">
          {formatBytes(usedBytes)} of {formatBytes(quotaBytes)} used
        </TooltipContent>
      </Tooltip>
    );
  }

  return (
    <div className="rounded-md border border-border bg-surface-elevated p-2.5">
      <div className="mb-1.5 flex items-center justify-between text-xs">
        <span className="font-medium text-foreground">Storage</span>
        <span className="font-mono text-2xs tabular-nums text-muted-foreground">{percentage}%</span>
      </div>
      <div
        role="progressbar"
        aria-label="Storage quota usage"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percentage}
        className="h-1.5 w-full overflow-hidden rounded-full bg-muted"
      >
        <div
          className={cn('h-full rounded-full transition-all', barTone)}
          style={{ width: `${percentage}%` }}
        />
      </div>
      <p className="mt-1.5 text-2xs text-muted-foreground">
        {formatBytes(usedBytes)} of {formatBytes(quotaBytes)} used
      </p>
      {trashedBytes > 0 && (
        <p className="mt-0.5 text-2xs text-muted-foreground">
          Includes {formatBytes(trashedBytes)} in trash
        </p>
      )}
    </div>
  );
}
