import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BulkActionsBar } from '@/features/files/BulkActionsBar';
import { useSelectionStore } from '@/stores/selection.store';
import { Breadcrumbs } from './Breadcrumbs';
import { NewFolderDialog } from './NewFolderDialog';
import { RenameDialog } from './RenameDialog';

function renderWithQuery(ui: React.ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

describe('Folders UI', () => {
  beforeEach(() => {
    useSelectionStore.getState().clearSelection();
  });

  it('renders breadcrumbs and navigates when clicked', () => {
    const onNavigate = vi.fn();
    render(
      <Breadcrumbs
        breadcrumbs={[
          { id: '11111111-1111-1111-1111-111111111111', name: 'Work' },
          { id: '22222222-2222-2222-2222-222222222222', name: 'Specs' },
        ]}
        onNavigate={onNavigate}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'My Drive' }));
    expect(onNavigate).toHaveBeenCalledWith(null);

    fireEvent.click(screen.getByRole('button', { name: 'Work' }));
    expect(onNavigate).toHaveBeenCalledWith('11111111-1111-1111-1111-111111111111');
  });

  it('validates folder name inline in NewFolderDialog', async () => {
    renderWithQuery(<NewFolderDialog open={true} onOpenChange={() => undefined} parentId={null} />);

    fireEvent.change(screen.getByLabelText('Folder name'), { target: { value: 'bad/name' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create folder' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Name cannot contain slashes');
  });

  it('pre-fills name and validates in RenameDialog', async () => {
    renderWithQuery(
      <RenameDialog
        target={{ type: 'file', id: 'f1', name: 'report.pdf' }}
        onClose={() => undefined}
      />,
    );

    const input = screen.getByLabelText('Name') as HTMLInputElement;
    expect(input.value).toBe('report.pdf');

    fireEvent.change(input, { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Name is required');
  });

  it('shows BulkActionsBar when items are selected and clears selection', () => {
    useSelectionStore.getState().selectAll(['file-1'], ['folder-1']);
    const onMoveSelected = vi.fn();

    render(<BulkActionsBar onMoveSelected={onMoveSelected} />);

    expect(screen.getByText('2 items selected')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Move to...' }));
    expect(onMoveSelected).toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Clear selection' }));
    expect(useSelectionStore.getState().selectedFileIds).toEqual([]);
    expect(useSelectionStore.getState().selectedFolderIds).toEqual([]);
  });
});
