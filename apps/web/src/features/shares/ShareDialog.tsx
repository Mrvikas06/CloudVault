import { type ShareResourceType } from '@cloudvault/shared';
import { useQueryClient } from '@tanstack/react-query';
import { Link2, Loader2, Lock } from 'lucide-react';
import { type FormEvent, useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ApiRequestError } from '@/lib/api-client';
import { CopyLinkButton } from './CopyLinkButton';
import { type ExpiryPreset, ExpiryPicker, resolveExpiryIso } from './ExpiryPicker';
import { createShareRequest } from './shares.api';

export interface ShareTarget {
  type: ShareResourceType;
  id: string;
  name: string;
}

interface ShareDialogProps {
  target: ShareTarget | null;
  onClose: () => void;
}

export function ShareDialog({ target, onClose }: ShareDialogProps) {
  const queryClient = useQueryClient();
  const [password, setPassword] = useState('');
  const [maxAccesses, setMaxAccesses] = useState('');
  const [expiryPreset, setExpiryPreset] = useState<ExpiryPreset>('7d');
  const [customExpiry, setCustomExpiry] = useState('');
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (target) {
      setPassword('');
      setMaxAccesses('');
      setExpiryPreset('7d');
      setCustomExpiry('');
      setShareUrl(null);
      setError(null);
    }
  }, [target]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!target) return;

    const parsedMax = maxAccesses.trim() ? Number(maxAccesses.trim()) : null;
    if (parsedMax !== null && (!Number.isInteger(parsedMax) || parsedMax <= 0)) {
      setError('Access limit must be a positive whole number');
      return;
    }

    if (password && password.length < 4) {
      setError('Password must be at least 4 characters');
      return;
    }

    const expiresAt = resolveExpiryIso(expiryPreset, customExpiry);
    if (expiryPreset === 'custom' && !expiresAt) {
      setError('Please select a valid future expiration date');
      return;
    }

    setError(null);
    setIsSubmitting(true);
    try {
      const res = await createShareRequest({
        resourceType: target.type,
        ...(target.type === 'file' ? { fileId: target.id } : { folderId: target.id }),
        expiresAt,
        password: password || undefined,
        maxAccesses: parsedMax,
      });

      const origin = typeof window !== 'undefined' ? window.location.origin : '';
      setShareUrl(`${origin}/share/${res.shareToken}`);
      await queryClient.invalidateQueries({ queryKey: ['shares'] });
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : 'Failed to create share link');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Dialog open={Boolean(target)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Link2 className="h-4 w-4 text-primary" aria-hidden="true" />
            <span className="truncate">Share &ldquo;{target?.name}&rdquo;</span>
          </DialogTitle>
          <DialogDescription>Anyone with this link gets viewer-only access.</DialogDescription>
        </DialogHeader>

        {shareUrl ? (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="generated-share-url">Share link</Label>
              <div className="flex items-center gap-2">
                <Input id="generated-share-url" value={shareUrl} readOnly />
                <CopyLinkButton url={shareUrl} />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" onClick={onClose}>
                Done
              </Button>
            </DialogFooter>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <ExpiryPicker
              preset={expiryPreset}
              onPresetChange={setExpiryPreset}
              customValue={customExpiry}
              onCustomValueChange={setCustomExpiry}
            />

            <div className="space-y-1.5">
              <Label htmlFor="share-password" className="flex items-center gap-1.5">
                <Lock className="h-3 w-3 text-muted-foreground" aria-hidden="true" />
                <span>Optional password</span>
              </Label>
              <Input
                id="share-password"
                type="password"
                placeholder="Leave blank for public link"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="share-max-accesses">Optional access limit</Label>
              <Input
                id="share-max-accesses"
                type="number"
                min={1}
                placeholder="Unlimited"
                value={maxAccesses}
                onChange={(e) => setMaxAccesses(e.target.value)}
              />
            </div>

            {error && (
              <p role="alert" className="text-xs text-destructive">
                {error}
              </p>
            )}

            <DialogFooter>
              <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting}>
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Creating...</span>
                  </>
                ) : (
                  'Create link'
                )}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
