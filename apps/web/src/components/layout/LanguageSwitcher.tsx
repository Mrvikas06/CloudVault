import { Globe } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useI18n } from '@/lib/i18n';

export function LanguageSwitcher() {
  const { locale, setLocale } = useI18n();
  const nextLocale = locale === 'en' ? 'es' : 'en';

  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={() => setLocale(nextLocale)}
      aria-label={`Switch language to ${nextLocale.toUpperCase()}`}
      className="h-8 gap-1 px-2 text-xs font-medium"
    >
      <Globe className="h-3.5 w-3.5" aria-hidden="true" />
      {locale.toUpperCase()}
    </Button>
  );
}
