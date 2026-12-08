import { useQuery } from '@tanstack/react-query';
import { Server } from 'lucide-react';
import { getQueueDashboardRequest } from './jobs.api';

export function QueueDashboard() {
  const { data, isLoading } = useQuery({
    queryKey: ['queue-dashboard'],
    queryFn: getQueueDashboardRequest,
    refetchInterval: 15000,
  });

  if (isLoading || !data || data.unavailable || data.queues.length === 0) {
    return null;
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Server className="h-4 w-4 text-slate-500" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-slate-900">Background Queues</h2>
        </div>
        {data.deadLetterCount > 0 && (
          <span className="rounded-full bg-rose-50 px-2 py-0.5 text-2xs font-medium text-rose-700">
            {data.deadLetterCount} in dead-letter queue
          </span>
        )}
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        {data.queues.map((queue) => (
          <div
            key={queue.name}
            className="rounded-lg border border-slate-100 bg-slate-50/70 p-3 text-xs"
          >
            <p className="font-mono font-medium text-slate-800">{queue.name}</p>
            <div className="mt-2 grid grid-cols-2 gap-1 text-slate-500">
              <span>Waiting: {queue.waiting}</span>
              <span>Active: {queue.active}</span>
              <span>Done: {queue.completed}</span>
              <span>Failed: {queue.failed}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
