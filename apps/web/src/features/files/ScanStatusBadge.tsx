import { type FileScanStatus } from '@cloudvault/shared';
import { AlertTriangle, Clock, ShieldAlert, ShieldCheck } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ScanStatusBadgeProps {
  scanStatus?: FileScanStatus;
  isQuarantined?: boolean;
  className?: string;
}

export function ScanStatusBadge({ scanStatus, isQuarantined, className }: ScanStatusBadgeProps) {
  const effectiveStatus: FileScanStatus | undefined = isQuarantined ? 'infected' : scanStatus;
  if (!effectiveStatus) {
    return null;
  }

  if (effectiveStatus === 'infected') {
    return (
      <span
        className={cn(
          'inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 text-2xs font-medium text-rose-700',
          className,
        )}
        title="Quarantined: malware detected"
      >
        <ShieldAlert className="h-3 w-3" aria-hidden="true" />
        Quarantined
      </span>
    );
  }

  if (effectiveStatus === 'clean') {
    return (
      <span
        className={cn(
          'inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-2xs font-medium text-emerald-700',
          className,
        )}
        title="Verified clean"
      >
        <ShieldCheck className="h-3 w-3" aria-hidden="true" />
        Clean
      </span>
    );
  }

  if (effectiveStatus === 'error') {
    return (
      <span
        className={cn(
          'inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-2xs font-medium text-amber-700',
          className,
        )}
        title="Malware scan failed"
      >
        <AlertTriangle className="h-3 w-3" aria-hidden="true" />
        Scan error
      </span>
    );
  }

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-2xs font-medium text-slate-600',
        className,
      )}
      title="Scan pending"
    >
      <Clock className="h-3 w-3" aria-hidden="true" />
      Scanning
    </span>
  );
}
