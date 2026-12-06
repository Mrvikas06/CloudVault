import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { TooltipProvider } from '@/components/ui/tooltip';
import { useThemeStore } from '@/stores/theme.store';
import { ThemeToggle } from './ThemeToggle';

describe('ThemeToggle', () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.classList.remove('dark');
    useThemeStore.getState().setTheme('light');
  });

  it('toggles between light and dark themes', () => {
    render(
      <TooltipProvider>
        <ThemeToggle />
      </TooltipProvider>,
    );

    const button = screen.getByRole('button', { name: 'Switch to dark mode' });
    fireEvent.click(button);

    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(window.localStorage.getItem('cloudvault-theme')).toBe('dark');
    expect(screen.getByRole('button', { name: 'Switch to light mode' })).toBeInTheDocument();
  });
});
