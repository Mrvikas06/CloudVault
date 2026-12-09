import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MessageSquare, Send } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { addFileCommentRequest, listFileCommentsRequest } from './collaboration.api';

interface FileCommentsPanelProps {
  fileId: string;
}

export function FileCommentsPanel({ fileId }: FileCommentsPanelProps) {
  const queryClient = useQueryClient();
  const [body, setBody] = useState('');

  const commentsQuery = useQuery({
    queryKey: ['collaboration', 'comments', fileId],
    queryFn: () => listFileCommentsRequest(fileId),
    enabled: Boolean(fileId),
  });

  const addMutation = useMutation({
    mutationFn: (text: string) => addFileCommentRequest(fileId, text),
    onSuccess: () => {
      setBody('');
      void queryClient.invalidateQueries({ queryKey: ['collaboration', 'comments', fileId] });
    },
  });

  const comments = commentsQuery.data?.comments ?? [];

  return (
    <div className="space-y-3 rounded-xl border border-border bg-surface-elevated p-4">
      <div className="flex items-center gap-2">
        <MessageSquare className="h-4 w-4 text-primary" aria-hidden="true" />
        <h3 className="text-sm font-semibold text-foreground">Comments ({comments.length})</h3>
      </div>

      <form
        className="flex items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          const trimmed = body.trim();
          if (trimmed) {
            addMutation.mutate(trimmed);
          }
        }}
      >
        <Input
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="Add a comment..."
          aria-label="Comment body"
          className="h-8 text-xs"
        />
        <Button
          type="submit"
          size="sm"
          disabled={!body.trim() || addMutation.isPending}
          aria-label="Post comment"
        >
          <Send className="h-3.5 w-3.5" />
        </Button>
      </form>

      {comments.length === 0 ? (
        <p className="text-xs text-muted-foreground">No comments yet.</p>
      ) : (
        <ul className="space-y-2 text-xs">
          {comments.map((c) => (
            <li key={c.id} className="rounded-lg border border-border bg-surface-subtle p-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-foreground">{c.authorName ?? 'Teammate'}</span>
                <span className="text-muted-foreground">
                  {new Date(c.createdAt).toLocaleString()}
                </span>
              </div>
              <p className="mt-1 text-foreground">{c.body}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
