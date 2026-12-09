import { type WorkspaceRole } from '@cloudvault/shared';
import { AppError } from './error-handler.js';

const ROLE_RANK: Record<WorkspaceRole, number> = {
  viewer: 1,
  editor: 2,
  owner: 3,
};

export function hasRequiredRole(
  actualRole: WorkspaceRole | null | undefined,
  requiredRole: WorkspaceRole,
): boolean {
  if (!actualRole) {
    return false;
  }
  return ROLE_RANK[actualRole] >= ROLE_RANK[requiredRole];
}

export function assertRequiredRole(
  actualRole: WorkspaceRole | null | undefined,
  requiredRole: WorkspaceRole,
  message = `Requires ${requiredRole} role`,
): asserts actualRole is WorkspaceRole {
  if (!hasRequiredRole(actualRole, requiredRole)) {
    throw new AppError(403, 'INSUFFICIENT_ROLE', message);
  }
}

export function canEditWithRole(role: WorkspaceRole | null | undefined): boolean {
  return hasRequiredRole(role, 'editor');
}

export function canViewWithRole(role: WorkspaceRole | null | undefined): boolean {
  return hasRequiredRole(role, 'viewer');
}
