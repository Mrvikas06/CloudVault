import { AppShell } from '@/components/layout/AppShell';
import { ThemeToggle } from '@/components/layout/ThemeToggle';
import { TooltipProvider } from '@/components/ui/tooltip';

export function App() {
  return (
    <TooltipProvider delayDuration={300}>
      <AppShell topBarActions={<ThemeToggle />} />
    </TooltipProvider>
  );
}
