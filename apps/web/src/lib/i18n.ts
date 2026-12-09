import { create } from 'zustand';

export type SupportedLocale = 'en' | 'es';

const DICTIONARY = {
  en: {
    myDrive: 'My Drive',
    sharedLinks: 'Shared links',
    sharedWithMe: 'Shared with me',
    starred: 'Starred',
    recent: 'Recent',
    activity: 'Activity',
    analytics: 'Analytics',
    security: 'Security',
    trash: 'Trash',
    signOut: 'Sign out',
    notifications: 'Notifications',
    searchPlaceholder: 'Search files and folders...',
  },
  es: {
    myDrive: 'Mi unidad',
    sharedLinks: 'Enlaces compartidos',
    sharedWithMe: 'Compartido conmigo',
    starred: 'Destacados',
    recent: 'Recientes',
    activity: 'Actividad',
    analytics: 'Analíticas',
    security: 'Seguridad',
    trash: 'Papelera',
    signOut: 'Cerrar sesión',
    notifications: 'Notificaciones',
    searchPlaceholder: 'Buscar archivos y carpetas...',
  },
} as const;

export type TranslationKey = keyof (typeof DICTIONARY)['en'];

interface LocaleState {
  locale: SupportedLocale;
  setLocale: (locale: SupportedLocale) => void;
}

export const useLocaleStore = create<LocaleState>((set) => ({
  locale: 'en',
  setLocale: (locale) => set({ locale }),
}));

export function translate(locale: SupportedLocale, key: TranslationKey): string {
  return DICTIONARY[locale][key];
}

export function useI18n() {
  const locale = useLocaleStore((s) => s.locale);
  const setLocale = useLocaleStore((s) => s.setLocale);
  return {
    locale,
    setLocale,
    t: (key: TranslationKey) => translate(locale, key),
  };
}
