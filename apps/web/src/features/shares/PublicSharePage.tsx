import { type PublicShareResponse } from '@cloudvault/shared';
import { AlertCircle, ArrowLeft, Cloud, Download, Eye, Folder, Loader2, Lock } from 'lucide-react';
import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { ThemeToggle } from '@/components/layout/ThemeToggle';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { FileTypeIcon } from '@/features/files/FileTypeIcon';
import { ApiRequestError } from '@/lib/api-client';
import { formatBytes } from '@/lib/format';
import {
  getPublicDownloadRequest,
  getPublicShareRequest,
  verifySharePasswordRequest,
} from './shares.api';

export function PublicSharePage() {
  const { token = '' } = useParams<{ token: string }>();
  const [data, setData] = useState<PublicShareResponse | null>(null);
  const [unlockToken, setUnlockToken] = useState<string | null>(null);
  const [folderHistory, setFolderHistory] = useState<string[]>([]);
  const [currentFolderId, setCurrentFolderId] = useState<string | null>(null);
  const [password, setPassword] = useState('');
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [isUnlocking, setIsUnlocking] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadShare = useCallback(
    async (passToken: string | null, folderId: string | null) => {
      if (!token) return;
      setIsLoading(true);
      setErrorCode(null);
      setErrorMessage(null);
      try {
        const res = await getPublicShareRequest(token, passToken, folderId);
        setData(res);
      } catch (err) {
        if (err instanceof ApiRequestError) {
          setErrorCode(err.code);
          setErrorMessage(err.message);
        } else {
          setErrorCode('REQUEST_FAILED');
          setErrorMessage('Unable to load shared item');
        }
      } finally {
        setIsLoading(false);
      }
    },
    [token],
  );

  useEffect(() => {
    void loadShare(unlockToken, currentFolderId);
  }, [loadShare, unlockToken, currentFolderId]);

  async function handleUnlock(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPasswordError(null);
    setIsUnlocking(true);
    try {
      const res = await verifySharePasswordRequest(token, password);
      setUnlockToken(res.unlockToken);
      setData(res.share);
    } catch (err) {
      setPasswordError(err instanceof ApiRequestError ? err.message : 'Incorrect password');
    } finally {
      setIsUnlocking(false);
    }
  }

  async function handleDownload(fileId?: string) {
    const res = await getPublicDownloadRequest(token, unlockToken, fileId);
    const link = document.createElement('a');
    link.href = res.url;
    link.download = res.fileName;
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  function openSubfolder(folderId: string) {
    if (data?.folder) {
      setFolderHistory((prev) => [...prev, data.folder!.id]);
    }
    setCurrentFolderId(folderId);
  }

  function goBackFolder() {
    setFolderHistory((prev) => {
      const next = [...prev];
      const previousId = next.pop() ?? null;
      setCurrentFolderId(previousId);
      return next;
    });
  }

  return (
    <div className="flex min-h-screen flex-col bg-surface-subtle">
      <header className="flex h-topbar items-center justify-between border-b border-border bg-background px-4 sm:px-6">
        <div className="flex items-center gap-2.5">
          <div className="flex h-7 w-7 items-center justify-center rounded-md bg-primary text-primary-foreground shadow-xs">
            <Cloud className="h-4 w-4" aria-hidden="true" />
          </div>
          <span className="text-sm font-semibold tracking-tight text-foreground">CloudVault</span>
          <span className="inline-flex items-center gap-1 rounded-full border border-border bg-surface-subtle px-2 py-0.5 text-2xs font-medium text-muted-foreground">
            <Eye className="h-3 w-3" aria-hidden="true" />
            Viewer
          </span>
        </div>
        <ThemeToggle />
      </header>

      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center px-4 py-10">
        {isLoading ? (
          <div className="space-y-3 rounded-xl border border-border bg-surface-elevated p-6">
            <Skeleton className="h-6 w-48" />
            <Skeleton className="h-24 w-full" />
          </div>
        ) : errorCode ? (
          <div
            role="alert"
            className="flex flex-col items-center rounded-xl border border-border bg-surface-elevated p-8 text-center shadow-sm"
          >
            <AlertCircle className="mb-3 h-8 w-8 text-destructive" aria-hidden="true" />
            <h1 className="text-lg font-semibold text-foreground">Share unavailable</h1>
            <p className="mt-1 text-sm text-muted-foreground">{errorMessage}</p>
          </div>
        ) : data?.requiresPassword ? (
          <div className="mx-auto w-full max-w-sm rounded-xl border border-border bg-surface-elevated p-6 shadow-sm">
            <div className="mb-4 flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-surface-subtle">
                <Lock className="h-4 w-4 text-primary" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h1 className="truncate text-base font-semibold text-foreground">
                  {data.resourceName}
                </h1>
                <p className="text-xs text-muted-foreground">Enter password to view this share</p>
              </div>
            </div>

            <form onSubmit={handleUnlock} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="public-share-password">Password</Label>
                <Input
                  id="public-share-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  autoFocus
                />
                {passwordError && (
                  <p role="alert" className="text-xs text-destructive">
                    {passwordError}
                  </p>
                )}
              </div>
              <Button type="submit" className="w-full" disabled={isUnlocking}>
                {isUnlocking ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Unlocking...</span>
                  </>
                ) : (
                  'Unlock share'
                )}
              </Button>
            </form>
          </div>
        ) : data?.resourceType === 'file' && data.file ? (
          <div className="rounded-xl border border-border bg-surface-elevated p-6 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-border bg-surface-subtle">
                  <FileTypeIcon mimeType={data.file.mimeType} fileName={data.file.name} />
                </div>
                <div className="min-w-0">
                  <h1 className="truncate text-lg font-semibold text-foreground">
                    {data.file.name}
                  </h1>
                  <p className="text-xs text-muted-foreground">
                    {data.file.mimeType} · {formatBytes(data.file.sizeBytes)}
                  </p>
                </div>
              </div>

              <Button type="button" onClick={() => void handleDownload()}>
                <Download className="h-4 w-4" />
                <span>Download</span>
              </Button>
            </div>
          </div>
        ) : data?.resourceType === 'folder' && data.folder ? (
          <div className="space-y-4 rounded-xl border border-border bg-surface-elevated p-6 shadow-sm">
            <div className="flex items-center justify-between gap-2 border-b border-border pb-3">
              <div className="flex min-w-0 items-center gap-2">
                {folderHistory.length > 0 && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={goBackFolder}
                    aria-label="Go back"
                    className="h-7 w-7"
                  >
                    <ArrowLeft className="h-4 w-4" />
                  </Button>
                )}
                <Folder className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                <h1 className="truncate text-base font-semibold text-foreground">
                  {data.folder.name}
                </h1>
              </div>
              {data.expiresAt && (
                <span className="text-2xs text-muted-foreground">
                  Expires {new Date(data.expiresAt).toLocaleDateString()}
                </span>
              )}
            </div>

            {data.folders.length === 0 && data.files.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                This shared folder is empty.
              </p>
            ) : (
              <div className="divide-y divide-border rounded-lg border border-border">
                {data.folders.map((folder) => (
                  <button
                    key={folder.id}
                    type="button"
                    onClick={() => openSubfolder(folder.id)}
                    className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-sm font-medium text-foreground transition-colors hover:bg-surface-hover/50"
                  >
                    <Folder className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                    <span className="truncate">{folder.name}</span>
                  </button>
                ))}

                {data.files.map((file) => (
                  <div
                    key={file.id}
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <FileTypeIcon
                        mimeType={file.mimeType}
                        fileName={file.name}
                        className="shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-foreground">{file.name}</p>
                        <p className="font-mono text-2xs text-muted-foreground">
                          {formatBytes(file.sizeBytes)}
                        </p>
                      </div>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => void handleDownload(file.id)}
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Download</span>
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : null}
      </main>
    </div>
  );
}
