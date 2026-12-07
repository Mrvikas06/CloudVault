import { type ShareItem } from '@cloudvault/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, Ban, File, Folder, Link2, Lock } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/stores/auth.store';
import { RevokeLinkDialog } from './RevokeLinkDialog';
import { listSharesRequest, revokeShareRequest } from './shares.api';

export function getShareStatus(share: ShareItem): {
  label: string;
  tone: 'active' | 'muted' | 'danger';
  isRevocable: boolean;
} {
  if (share.revokedAt) {
    return { label: 'Revoked', tone: 'danger', isRevocable: false };
  }
  if (share.expiresAt && new Date(share.expiresAt) <= new Date()) {
    return { label: 'Expired', tone: 'muted', isRevocable: false };
  }
  if (share.maxAccesses !== null && share.accessCount >= share.maxAccesses) {
    return { label: 'Limit reached', tone: 'muted', isRevocable: false };
  }
  return { label: 'Active', tone: 'active', isRevocable: true };
}

interface ManageLinksPageProps {
  searchQuery?: string;
}

export function ManageLinksPage({ searchQuery = '' }: ManageLinksPageProps) {
  const queryClient = useQueryClient();
  const isAuthenticated = useAuthStore((s) => Boolean(s.accessToken));
  const [revokeTarget, setRevokeTarget] = useState<ShareItem | null>(null);
  const [isRevoking, setIsRevoking] = useState(false);

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['shares'],
    queryFn: listSharesRequest,
    enabled: isAuthenticated,
  });

  async function handleConfirmRevoke() {
    if (!revokeTarget) return;
    setIsRevoking(true);
    try {
      await revokeShareRequest(revokeTarget.id);
      await queryClient.invalidateQueries({ queryKey: ['shares'] });
      setRevokeTarget(null);
    } finally {
      setIsRevoking(false);
    }
  }

  const allShares = data?.shares ?? [];
  const query = searchQuery.trim().toLowerCase();
  const shares = query
    ? allShares.filter((s) => s.resourceName.toLowerCase().includes(query))
    : allShares;

  if (isLoading) {
    return (
      <div className="space-y-2">
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
      </div>
    );
  }

  if (isError) {
    return (
      <div
        role="alert"
        className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
      >
        <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{error instanceof Error ? error.message : 'Failed to load share links'}</span>
      </div>
    );
  }

  if (shares.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center rounded-lg border border-dashed border-border bg-surface-subtle/40 px-6 py-16 text-center">
        <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-lg border border-border bg-surface-elevated text-muted-foreground shadow-xs">
          <Link2 className="h-5 w-5" aria-hidden="true" />
        </div>
        <h2 className="text-base font-semibold text-foreground">
          {query ? `No links matching "${searchQuery}"` : 'No share links yet'}
        </h2>
        <p className="mt-1 max-w-sm text-sm text-muted-foreground">
          Right-click any file or folder in My Drive and choose Share to create a viewer link.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-lg border border-border bg-surface-elevated">
      <table className="w-full border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-border bg-surface-subtle text-xs font-medium text-muted-foreground">
            <th className="px-4 py-2.5">Item</th>
            <th className="px-4 py-2.5">Status</th>
            <th className="hidden px-4 py-2.5 sm:table-cell">Accesses</th>
            <th className="hidden px-4 py-2.5 md:table-cell">Expires</th>
            <th className="px-4 py-2.5 text-right">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {shares.map((share) => {
            const status = getShareStatus(share);
            return (
              <tr key={share.id} className="transition-colors hover:bg-surface-hover/50">
                <td className="px-4 py-2.5">
                  <div className="flex items-center gap-2.5">
                    {share.resourceType === 'folder' ? (
                      <Folder className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                    ) : (
                      <File className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                    )}
                    <div className="min-w-0">
                      <p className="truncate font-medium text-foreground">{share.resourceName}</p>
                      <p className="flex items-center gap-1.5 font-mono text-2xs text-muted-foreground">
                        <span>{share.tokenPrefix}…</span>
                        {share.hasPassword && (
                          <Lock
                            className="h-3 w-3 text-muted-foreground"
                            aria-label="Password protected"
                          />
                        )}
                      </p>
                    </div>
                  </div>
                </td>

                <td className="px-4 py-2.5">
                  <span
                    className={cn(
                      'inline-flex items-center rounded-full px-2 py-0.5 text-2xs font-medium',
                      status.tone === 'active' && 'bg-success/15 text-success',
                      status.tone === 'danger' && 'bg-destructive/15 text-destructive',
                      status.tone === 'muted' && 'bg-muted text-muted-foreground',
                    )}
                  >
                    {status.label}
                  </span>
                </td>

                <td className="hidden px-4 py-2.5 font-mono text-xs tabular-nums text-muted-foreground sm:table-cell">
                  {share.maxAccesses !== null
                    ? `${share.accessCount} / ${share.maxAccesses}`
                    : String(share.accessCount)}
                </td>

                <td className="hidden px-4 py-2.5 text-xs text-muted-foreground md:table-cell">
                  {share.expiresAt ? new Date(share.expiresAt).toLocaleDateString() : 'Never'}
                </td>

                <td className="px-4 py-2.5 text-right">
                  {status.isRevocable && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setRevokeTarget(share)}
                      className="h-7 gap-1.5 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
                    >
                      <Ban className="h-3.5 w-3.5" />
                      <span>Revoke</span>
                    </Button>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <RevokeLinkDialog
        share={revokeTarget}
        isRevoking={isRevoking}
        onConfirm={() => void handleConfirmRevoke()}
        onClose={() => setRevokeTarget(null)}
      />
    </div>
  );
}
