import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { TooltipProvider } from '@/components/ui/tooltip';
import { AppShell } from './AppShell';

function renderShell() {
  return render(
    <TooltipProvider>
      <AppShell />
    </TooltipProvider>,
  );
}

describe('AppShell', () => {
  it('renders sidebar navigation, top bar, and empty state', () => {
    renderShell();
    expect(screen.getByText('CloudVault')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'My Drive' })).toBeInTheDocument();
    expect(screen.getByText('Your vault is empty')).toBeInTheDocument();
  });

  it('switches active section when a navigation item is clicked', () => {
    renderShell();
    fireEvent.click(screen.getByRole('button', { name: 'Trash' }));
    expect(screen.getByRole('heading', { name: 'Trash' })).toBeInTheDocument();
    expect(screen.getByText('Trash is empty')).toBeInTheDocument();
  });

  it('filters empty state message when typing in search', () => {
    renderShell();
    const search = screen.getByLabelText('Search files and folders');
    fireEvent.change(search, { target: { value: 'invoice.pdf' } });
    expect(screen.getByText('No results for "invoice.pdf"')).toBeInTheDocument();
  });
});
