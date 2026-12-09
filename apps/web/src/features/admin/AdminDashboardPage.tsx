import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ShieldAlert, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { apiFetch } from '@/lib/api-client';
import { formatBytes } from '@/lib/format';

export interface AdminStats {
  totalUsers: number;
  totalFiles: number;
  totalUsedBytes: number;
  quarantinedFiles: number;
}

export interface AdminUserItem {
  id: string;
  email: string;
  name: string;
  storageQuotaBytes: number;
  storageUsedBytes: number;
  isAdmin: boolean;
  isSuspended: boolean;
}

export function AdminDashboardPage() {
  const queryClient = useQueryClient();

  const statsQuery = useQuery({
    queryKey: ['admin', 'stats'],
    queryFn: () => apiFetch<AdminStats>('/admin/stats'),
    retry: false,
  });

  const usersQuery = useQuery({
    queryKey: ['admin', 'users'],
    queryFn: () => apiFetch<{ users: AdminUserItem[] }>('/admin/users'),
    retry: false,
  });

  const suspendMutation = useMutation({
    mutationFn: ({ id, suspended }: { id: string; suspended: boolean }) =>
      apiFetch(`/admin/users/${id}/suspend`, {
        method: 'POST',
        body: JSON.stringify({ suspended }),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
    },
  });

  if (statsQuery.isError) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-800">
        Administrator access is required to view platform statistics.
      </div>
    );
  }

  const stats = statsQuery.data;
  const users = usersQuery.data?.users ?? [];

  return (
    <section aria-label="Admin dashboard" className="space-y-6">
      <div>
        <h1 className="text-lg font-semibold text-foreground">Admin Dashboard</h1>
        <p className="text-xs text-muted-foreground">
          Platform metrics, user status, and storage quota controls
        </p>
      </div>

      {stats && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-border bg-surface-elevated p-3">
            <p className="text-2xs text-muted-foreground">Users</p>
            <p className="mt-1 text-lg font-semibold text-foreground">{stats.totalUsers}</p>
          </div>
          <div className="rounded-xl border border-border bg-surface-elevated p-3">
            <p className="text-2xs text-muted-foreground">Files</p>
            <p className="mt-1 text-lg font-semibold text-foreground">{stats.totalFiles}</p>
          </div>
          <div className="rounded-xl border border-border bg-surface-elevated p-3">
            <p className="text-2xs text-muted-foreground">Storage Used</p>
            <p className="mt-1 text-lg font-semibold text-foreground">
              {formatBytes(stats.totalUsedBytes)}
            </p>
          </div>
          <div className="rounded-xl border border-border bg-surface-elevated p-3">
            <p className="flex items-center gap-1 text-2xs text-muted-foreground">
              <ShieldAlert className="h-3 w-3 text-rose-500" />
              Quarantined
            </p>
            <p className="mt-1 text-lg font-semibold text-foreground">{stats.quarantinedFiles}</p>
          </div>
        </div>
      )}

      <div className="rounded-xl border border-border bg-surface-elevated p-4 space-y-3">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-foreground">
          <Users className="h-4 w-4 text-primary" aria-hidden="true" />
          Users ({users.length})
        </h2>
        <ul className="divide-y divide-border text-xs">
          {users.map((u) => (
            <li key={u.id} className="flex items-center justify-between gap-3 py-2.5">
              <div>
                <p className="font-medium text-foreground">
                  {u.name} ({u.email})
                </p>
                <p className="text-muted-foreground">
                  {formatBytes(u.storageUsedBytes)} / {formatBytes(u.storageQuotaBytes)}
                  {u.isSuspended ? ' • Suspended' : ''}
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => suspendMutation.mutate({ id: u.id, suspended: !u.isSuspended })}
              >
                {u.isSuspended ? 'Unsuspend' : 'Suspend'}
              </Button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
