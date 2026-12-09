import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { KeyRound, Laptop, Mail, ShieldCheck, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  disableTotpRequest,
  enableTotpRequest,
  getTotpStatusRequest,
  listSessionsRequest,
  requestEmailVerification,
  revokeSessionRequest,
  setupTotpRequest,
} from './security.api';

export function SecuritySettingsPage() {
  const queryClient = useQueryClient();
  const [setupData, setSetupData] = useState<{ secret: string; otpauthUri: string } | null>(null);
  const [totpCode, setTotpCode] = useState('');
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);
  const [verificationSent, setVerificationSent] = useState(false);

  const totpQuery = useQuery({
    queryKey: ['security', 'totp'],
    queryFn: getTotpStatusRequest,
  });

  const sessionsQuery = useQuery({
    queryKey: ['security', 'sessions'],
    queryFn: listSessionsRequest,
  });

  const setupMutation = useMutation({
    mutationFn: setupTotpRequest,
    onSuccess: (data) => setSetupData(data),
  });

  const enableMutation = useMutation({
    mutationFn: (code: string) => enableTotpRequest(code),
    onSuccess: (data) => {
      setRecoveryCodes(data.recoveryCodes);
      setSetupData(null);
      setTotpCode('');
      void queryClient.invalidateQueries({ queryKey: ['security', 'totp'] });
    },
  });

  const disableMutation = useMutation({
    mutationFn: (code: string) => disableTotpRequest(code),
    onSuccess: () => {
      setRecoveryCodes(null);
      setTotpCode('');
      void queryClient.invalidateQueries({ queryKey: ['security', 'totp'] });
    },
  });

  const revokeMutation = useMutation({
    mutationFn: (id: string) => revokeSessionRequest(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['security', 'sessions'] });
    },
  });

  const sessions = sessionsQuery.data?.sessions ?? [];
  const totpEnabled = totpQuery.data?.enabled ?? false;

  return (
    <section aria-label="Security settings" className="space-y-6">
      <div>
        <h1 className="text-lg font-semibold text-foreground">Security Settings</h1>
        <p className="text-xs text-muted-foreground">
          Manage email verification, two-factor authentication, and active sessions
        </p>
      </div>

      {/* Email Verification */}
      <div className="rounded-xl border border-border bg-surface-elevated p-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Mail className="h-4 w-4 text-primary" aria-hidden="true" />
            <div>
              <h2 className="text-sm font-semibold text-foreground">Email verification</h2>
              <p className="text-xs text-muted-foreground">
                Verify your account email address for password resets and digests.
              </p>
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              void requestEmailVerification().then(() => setVerificationSent(true));
            }}
          >
            {verificationSent ? 'Verification sent' : 'Send verification'}
          </Button>
        </div>
      </div>

      {/* Two-Factor Authentication */}
      <div className="rounded-xl border border-border bg-surface-elevated p-4 space-y-3">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-4 w-4 text-primary" aria-hidden="true" />
            <div>
              <h2 className="text-sm font-semibold text-foreground">
                Two-factor authentication (TOTP)
              </h2>
              <p className="text-xs text-muted-foreground">
                {totpEnabled
                  ? `Enabled (${totpQuery.data?.remainingRecoveryCodes ?? 0} recovery codes left)`
                  : 'Protect your account with an authenticator app.'}
              </p>
            </div>
          </div>
          {!totpEnabled && !setupData && (
            <Button size="sm" onClick={() => setupMutation.mutate()}>
              <KeyRound className="mr-1.5 h-3.5 w-3.5" />
              Enable 2FA
            </Button>
          )}
        </div>

        {setupData && (
          <div className="space-y-2 rounded-lg border border-border bg-surface-subtle p-3 text-xs">
            <p className="font-medium text-foreground">
              Add this secret to your authenticator app:
            </p>
            <code className="block break-all rounded bg-background p-2 font-mono text-foreground">
              {setupData.secret}
            </code>
            <div className="flex items-center gap-2">
              <Input
                value={totpCode}
                onChange={(e) => setTotpCode(e.target.value)}
                placeholder="6-digit code"
                aria-label="Authenticator verification code"
                className="h-8 w-36 text-xs"
              />
              <Button
                size="sm"
                disabled={totpCode.trim().length < 6 || enableMutation.isPending}
                onClick={() => enableMutation.mutate(totpCode)}
              >
                Verify &amp; activate
              </Button>
            </div>
          </div>
        )}

        {totpEnabled && (
          <div className="flex items-center gap-2">
            <Input
              value={totpCode}
              onChange={(e) => setTotpCode(e.target.value)}
              placeholder="Enter TOTP code to disable"
              aria-label="Disable 2FA code"
              className="h-8 w-52 text-xs"
            />
            <Button
              variant="destructive"
              size="sm"
              disabled={totpCode.trim().length < 6 || disableMutation.isPending}
              onClick={() => disableMutation.mutate(totpCode)}
            >
              Disable 2FA
            </Button>
          </div>
        )}

        {recoveryCodes && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
            <p className="font-semibold">Save these recovery codes somewhere safe:</p>
            <div className="mt-2 grid grid-cols-2 gap-1 font-mono sm:grid-cols-4">
              {recoveryCodes.map((code) => (
                <span key={code}>{code}</span>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Active Sessions */}
      <div className="rounded-xl border border-border bg-surface-elevated p-4 space-y-3">
        <div className="flex items-center gap-2">
          <Laptop className="h-4 w-4 text-primary" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-foreground">Active Sessions</h2>
        </div>

        {sessions.length === 0 ? (
          <p className="text-xs text-muted-foreground">No active refresh sessions.</p>
        ) : (
          <ul className="divide-y divide-border text-xs">
            {sessions.map((session) => (
              <li key={session.id} className="flex items-center justify-between gap-4 py-2.5">
                <div>
                  <p className="font-mono font-medium text-foreground">
                    Session {session.id.slice(0, 8)}
                  </p>
                  <p className="text-muted-foreground">
                    Created {new Date(session.createdAt).toLocaleString()} • Expires{' '}
                    {new Date(session.expiresAt).toLocaleDateString()}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => revokeMutation.mutate(session.id)}
                  aria-label={`Revoke session ${session.id}`}
                >
                  <Trash2 className="mr-1 h-3.5 w-3.5 text-destructive" />
                  Revoke
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
