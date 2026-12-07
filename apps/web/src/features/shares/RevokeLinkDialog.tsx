import { type ShareItem } from '@cloudvault/shared';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

interface RevokeLinkDialogProps {
  share: ShareItem | null;
  isRevoking: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

export function RevokeLinkDialog({ share, isRevoking, onConfirm, onClose }: RevokeLinkDialogProps) {
  return (
    <Dialog open={Boolean(share)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Revoke share link?</DialogTitle>
          <DialogDescription>
            Anyone currently using this link for &ldquo;{share?.resourceName}&rdquo; will
            immediately lose access. This cannot be undone.
          </DialogDescription>
        </DialogHeader>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose} disabled={isRevoking}>
            Cancel
          </Button>
          <Button type="button" variant="destructive" onClick={onConfirm} disabled={isRevoking}>
            {isRevoking ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Revoking...</span>
              </>
            ) : (
              'Revoke link'
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
