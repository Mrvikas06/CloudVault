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

interface EmptyTrashDialogProps {
  open: boolean;
  itemCount: number;
  isEmptying: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

export function EmptyTrashDialog({
  open,
  itemCount,
  isEmptying,
  onConfirm,
  onClose,
}: EmptyTrashDialogProps) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Empty trash?</DialogTitle>
          <DialogDescription>
            This will permanently delete {itemCount} {itemCount === 1 ? 'item' : 'items'} from
            storage and free up your quota. This action cannot be undone.
          </DialogDescription>
        </DialogHeader>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose} disabled={isEmptying}>
            Cancel
          </Button>
          <Button type="button" variant="destructive" onClick={onConfirm} disabled={isEmptying}>
            {isEmptying ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Emptying...</span>
              </>
            ) : (
              'Empty trash'
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
