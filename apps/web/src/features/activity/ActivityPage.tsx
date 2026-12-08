import { type ActivityAction, type ActivityItem } from '@cloudvault/shared';
import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  Download,
  FolderInput,
  FolderPlus,
  Link2,
  Link2Off,
  Pencil,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react';
import { type LucideIcon } from 'lucide-react';
import { QueueDashboard } from '@/features/jobs/QueueDashboard';
import { getActivityFeedRequest } from './activity.api';

interface ActionDisplay {
  label: string;
  icon: LucideIcon;
  badgeClass: string;
}

const ACTION_DISPLAY_MAP: Record<ActivityAction, ActionDisplay> = {
  upload: {
    label: 'Uploaded',
    icon: Upload,
    badgeClass: 'bg-emerald-50 text-emerald-700',
  },
  download: {
    label: 'Downloaded',
    icon: Download,
    badgeClass: 'bg-sky-50 text-sky-700',
  },
  share: {
    label: 'Shared',
    icon: Link2,
    badgeClass: 'bg-indigo-50 text-indigo-700',
  },
  revoke_share: {
    label: 'Revoked share for',
    icon: Link2Off,
    badgeClass: 'bg-amber-50 text-amber-700',
  },
  rename: {
    label: 'Renamed',
    icon: Pencil,
    badgeClass: 'bg-slate-100 text-slate-700',
  },
  delete: {
    label: 'Moved to trash',
    icon: Trash2,
    badgeClass: 'bg-rose-50 text-rose-700',
  },
  restore: {
    label: 'Restored',
    icon: RotateCcw,
    badgeClass: 'bg-teal-50 text-teal-700',
  },
  permanent_delete: {
    label: 'Permanently deleted',
    icon: Trash2,
    badgeClass: 'bg-red-50 text-red-700',
  },
  move: {
    label: 'Moved',
    icon: FolderInput,
    badgeClass: 'bg-violet-50 text-violet-700',
  },
  folder_create: {
    label: 'Created folder',
    icon: FolderPlus,
    badgeClass: 'bg-blue-50 text-blue-700',
  },
};

function formatActivityTimestamp(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) {
    return isoDate;
  }
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function getDisplayForAction(action: ActivityAction): ActionDisplay {
  return ACTION_DISPLAY_MAP[action];
}

export interface ActivityPageProps {
  searchQuery?: string;
}

export function ActivityPage({ searchQuery = '' }: ActivityPageProps) {
  const activityQuery = useQuery({
    queryKey: ['activity'],
    queryFn: () => getActivityFeedRequest(50),
  });

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const activities = (activityQuery.data?.activities ?? []).filter((item: ActivityItem) => {
    if (!normalizedQuery) {
      return true;
    }
    const actionLabel = getDisplayForAction(item.action).label.toLowerCase();
    return (
      item.resourceName.toLowerCase().includes(normalizedQuery) ||
      actionLabel.includes(normalizedQuery) ||
      item.resourceType.toLowerCase().includes(normalizedQuery)
    );
  });

  return (
    <section aria-label="Activity" className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-slate-900">Activity</h1>
          <p className="text-xs text-slate-500">
            Recent uploads, downloads, shares, renames, and deletions
          </p>
        </div>
      </div>

      <QueueDashboard />

      {activityQuery.isLoading ? (
        <div className="space-y-2" aria-label="Loading activity">
          {[1, 2, 3].map((row) => (
            <div
              key={row}
              className="h-14 animate-pulse rounded-xl border border-slate-200 bg-slate-100/70"
            />
          ))}
        </div>
      ) : activityQuery.isError ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          Failed to load activity feed. Please try again.
        </div>
      ) : activities.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-white px-6 py-14 text-center">
          <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-500">
            <Activity className="h-5 w-5" />
          </div>
          <h2 className="text-sm font-medium text-slate-900">No activity yet</h2>
          <p className="mt-1 max-w-sm text-xs text-slate-500">
            {normalizedQuery
              ? 'No activity events match your current filter.'
              : 'Actions you take across your files and folders will appear here.'}
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white">
          {activities.map((item) => {
            const display = getDisplayForAction(item.action);
            const Icon = display.icon;
            return (
              <li
                key={item.id}
                className="flex items-center justify-between gap-4 px-4 py-3 text-sm"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${display.badgeClass}`}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-slate-800">
                      <span className="font-medium">{display.label}</span>{' '}
                      <span className="font-semibold text-slate-900">{item.resourceName}</span>
                    </p>
                    <p className="text-xs capitalize text-slate-500">{item.resourceType}</p>
                  </div>
                </div>
                <time dateTime={item.createdAt} className="shrink-0 text-xs text-slate-400">
                  {formatActivityTimestamp(item.createdAt)}
                </time>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
