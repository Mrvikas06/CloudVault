import { useEffect } from 'react';
import { refreshAccessToken } from '@/lib/api-client';
import { useAuthStore } from '@/stores/auth.store';

export function useAuthBootstrap(): void {
  const isInitialized = useAuthStore((s) => s.isInitialized);

  useEffect(() => {
    if (!isInitialized) {
      void refreshAccessToken();
    }
  }, [isInitialized]);
}
