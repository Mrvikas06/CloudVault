import { Ban, Clock, Link2Off, ShieldAlert } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';

interface ShareErrorScreenProps {
  code: string;
  message?: string | null;
}

const ERROR_COPY: Record<string, { title: string; description: string; icon: typeof Clock }> = {
  SHARE_EXPIRED: {
    title: 'This share link has expired',
    description: 'The link is no longer valid because its expiration time has passed.',
    icon: Clock,
  },
  SHARE_REVOKED: {
    title: 'This share link was revoked',
    description: 'The owner has revoked access to this shared item.',
    icon: Ban,
  },
  SHARE_LIMIT_REACHED: {
    title: 'Access limit reached',
    description: 'This share link has reached the maximum number of allowed views.',
    icon: ShieldAlert,
  },
  SHARE_NOT_FOUND: {
    title: 'Share link not found',
    description: 'The link may be invalid or the shared item was removed.',
    icon: Link2Off,
  },
};

export function ShareErrorScreen({ code, message }: ShareErrorScreenProps) {
  const config = ERROR_COPY[code] ?? {
    title: 'Share unavailable',
    description: message || 'This shared resource cannot be accessed.',
    icon: Link2Off,
  };
  const Icon = config.icon;

  return (
    <div
      role="alert"
      className="mx-auto flex w-full max-w-md flex-col items-center rounded-xl border border-border bg-surface-elevated p-8 text-center shadow-sm"
    >
      <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-lg border border-border bg-surface-subtle text-destructive">
        <Icon className="h-5 w-5" aria-hidden="true" />
      </div>
      <h1 className="text-lg font-semibold text-foreground">{config.title}</h1>
      <p className="mt-1.5 text-sm text-muted-foreground">{config.description}</p>
      <Button asChild variant="outline" size="sm" className="mt-6">
        <Link to="/login">Go to CloudVault</Link>
      </Button>
    </div>
  );
}
