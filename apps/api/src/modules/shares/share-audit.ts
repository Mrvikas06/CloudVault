export interface ShareAuditEvent {
  shareId: string;
  ownerId: string;
  resourceType: 'file' | 'folder';
  resourceId: string;
}

export interface ShareAuditHooks {
  onShareCreated?: (event: ShareAuditEvent) => void | Promise<void>;
  onShareRevoked?: (event: ShareAuditEvent) => void | Promise<void>;
  onShareAccessed?: (event: ShareAuditEvent) => void | Promise<void>;
  onShareDownloaded?: (event: ShareAuditEvent & { fileId: string }) => void | Promise<void>;
}

export const defaultShareAuditHooks: ShareAuditHooks = {
  onShareCreated: () => undefined,
  onShareRevoked: () => undefined,
  onShareAccessed: () => undefined,
  onShareDownloaded: () => undefined,
};
