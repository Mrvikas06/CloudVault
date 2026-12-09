import { type WorkspaceRole } from '@cloudvault/shared';
import { cn } from '@/lib/utils';

const ROLE_STYLES: Record<WorkspaceRole, string> = {
  owner: 'bg-indigo-50 text-indigo-700',
  editor: 'bg-emerald-50 text-emerald-700',
  viewer: 'bg-slate-100 text-slate-700',
};

export function RoleBadge({ role }: { role: WorkspaceRole }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2.5 py-0.5 text-2xs font-medium capitalize',
        ROLE_STYLES[role],
      )}
    >
      {role}
    </span>
  );
}
