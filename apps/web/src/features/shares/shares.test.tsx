import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { CopyLinkButton } from './CopyLinkButton';
import { ExpiryPicker } from './ExpiryPicker';
import { RevokeLinkDialog } from './RevokeLinkDialog';
import { ShareDialog } from './ShareDialog';
import { ShareErrorScreen } from './ShareErrorScreen';

function renderWithProviders(ui: React.ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('Shares UI', () => {
  it('renders ShareDialog and validates invalid access limit', async () => {
    renderWithProviders(
      <ShareDialog
        target={{ type: 'file', id: 'f1', name: 'report.pdf' }}
        onClose={() => undefined}
      />,
    );

    fireEvent.change(screen.getByLabelText('Optional access limit'), { target: { value: '0' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create link' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Access limit must be a positive whole number',
    );
  });

  it('copies link to clipboard in CopyLinkButton', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });

    render(<CopyLinkButton url="https://cloudvault.app/share/abc123" />);
    fireEvent.click(screen.getByRole('button', { name: 'Copy link' }));

    expect(writeText).toHaveBeenCalledWith('https://cloudvault.app/share/abc123');
    expect(await screen.findByText('Copied')).toBeInTheDocument();
  });

  it('allows selecting expiry presets and custom date in ExpiryPicker', () => {
    const onPresetChange = vi.fn();
    render(
      <ExpiryPicker
        preset="custom"
        onPresetChange={onPresetChange}
        customValue=""
        onCustomValueChange={() => undefined}
      />,
    );

    expect(screen.getByLabelText('Custom expiration date')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '24 hours' }));
    expect(onPresetChange).toHaveBeenCalledWith('24h');
  });

  it('renders distinct expired and revoked screens', () => {
    const { rerender } = renderWithProviders(<ShareErrorScreen code="SHARE_EXPIRED" />);
    expect(screen.getByText('This share link has expired')).toBeInTheDocument();

    rerender(
      <MemoryRouter>
        <ShareErrorScreen code="SHARE_REVOKED" />
      </MemoryRouter>,
    );
    expect(screen.getByText('This share link was revoked')).toBeInTheDocument();
  });

  it('invokes onConfirm in RevokeLinkDialog', () => {
    const onConfirm = vi.fn();
    render(
      <RevokeLinkDialog
        share={{
          id: 's1',
          resourceType: 'file',
          fileId: 'f1',
          folderId: null,
          resourceName: 'report.pdf',
          tokenPrefix: 'abc12345',
          permission: 'viewer',
          hasPassword: false,
          expiresAt: null,
          maxAccesses: null,
          accessCount: 0,
          revokedAt: null,
          createdAt: '2026-12-07T00:00:00.000Z',
        }}
        isRevoking={false}
        onConfirm={onConfirm}
        onClose={() => undefined}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Revoke link' }));
    expect(onConfirm).toHaveBeenCalled();
  });
});
