import { useEffect, useState } from 'react';
import { useAuth } from '../../hooks/useAuth';

const nexCoinsPreview = process.env.EXPO_PUBLIC_NEX_COINS_PREVIEW === 'true';
export const nexCoinsEndpoint = '/admin/nex-coins';

export function useNexCoinsAvailabilityStatus() {
  const { session, portalContexts } = useAuth();
  const user = session?.supabaseSession?.user?.id;
  const context = portalContexts?.activeContextId ?? null;
  const identity = user ? JSON.stringify([user, context]) : null;
  const [result, setResult] = useState<{ identity: string; enabled: boolean } | null>(null);

  useEffect(() => {
    if (!nexCoinsPreview || !identity || !user) return;
    let ignore = false;
    void import('../../services/apiClient').then(({ api }) => api.get<{ enabled: boolean }>(`${nexCoinsEndpoint}/availability`, undefined, {
      silent: true,
      transportIdentity: { authUserId: user, contextId: context },
    })).then((availability) => {
      if (!ignore) setResult({ identity, enabled: availability.enabled });
    }).catch(() => {
      if (!ignore) setResult({ identity, enabled: false });
    });
    return () => { ignore = true; };
  }, [identity, user, context]);

  if (!nexCoinsPreview || !identity) return 'unavailable';
  if (result?.identity !== identity) return 'checking';
  return result.enabled ? 'available' : 'unavailable';
}

export function useNexCoinsAvailability() {
  return useNexCoinsAvailabilityStatus() === 'available';
}
