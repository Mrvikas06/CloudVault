import { folderNameSchema } from '@cloudvault/shared';
import { useQueryClient } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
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
import { renameFileRequest, renameFolderRequest } from './folders.api';

export interface RenameTarget {
  type: 'file' | 'folder';
  id: string;
  name: string;
}

interface RenameDialogProps {
  target: RenameTarget | null;
  onClose: () => void;
}

export function RenameDialog({ target, onClose }: RenameDialogProps) {
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (target) {
      setName(target.name);
      setError(null);
    }
  }, [target]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!target) return;

    const parsed = folderNameSchema.safeParse(name);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Invalid name');
      return;
    }

    if (parsed.data === target.name) {
      onClose();
      return;
    }

    setError(null);
    setIsSubmitting(true);
    try {
      if (target.type === 'folder') {
        await renameFolderRequest(target.id, parsed.data);
      } else {
        await renameFileRequest(target.id, parsed.data);
      }
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['folders', 'contents'] }),
        queryClient.invalidateQueries({ queryKey: ['folders', 'tree'] }),
      ]);
      onClose();
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : 'Failed to rename item');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Dialog open={Boolean(target)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Rename {target?.type === 'folder' ? 'folder' : 'file'}</DialogTitle>
          <DialogDescription>Enter a new name for this item.</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="rename-item-input">Name</Label>
            <Input
              id="rename-item-input"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError(null);
              }}
              aria-invalid={Boolean(error)}
              autoFocus
            />
            {error && (
              <p role="alert" className="text-xs text-destructive">
                {error}
              </p>
            )}
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                'Save'
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
