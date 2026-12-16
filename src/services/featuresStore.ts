import { REGIONAL_KEY } from '../config/appVariant';
/**
 * featuresStore — per-school STUDENT feature flags.
 *
 * The app has no zustand dependency, so this is a tiny module store exposed to
 * React via useSyncExternalStore (see hooks/useFeatures.ts). Same shape as a
 * zustand store (subscribe / getSnapshot / actions) without the extra package.
 *
 * Fail-safe: fetch failures keep the last-known-good cache, or registry
 * defaults. The app never blanks because flags didn't load.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppState } from 'react-native';
import { api } from './apiClient';
import { getSchoolScope, subscribeToSchoolScope } from '../constants/school';
import { FEATURE_DEFAULTS, FeatureMap } from '../config/featureFlags';

const CACHE_PREFIX = `${REGIONAL_KEY}-school:school-features:v2:`;
const TTL_MS = 5 * 60 * 1000; // short TTL; foreground/pull-to-refresh force a refetch

type State = {
  features: FeatureMap;
  loading: boolean;
  loaded: boolean;   // true once we have any value (cache, network, or defaults)
  fetchedAt: number;
  /** Prevents a late AsyncStorage hydrate from overwriting a fresher network fetch. */
  source: 'defaults' | 'cache' | 'network';
};

const initialState = (): State => ({
  features: { ...FEATURE_DEFAULTS },
  loading: false,
  loaded: false,
  fetchedAt: 0,
  source: 'defaults',
});
let state = initialState();

const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const setState = (patch: Partial<State>) => {
  state = { ...state, ...patch };
  emit();
};

/** Network wins over cache; never let a stale hydrate clobber a fresh fetch. */
const shouldApplyCache = (cachedAt: number) =>
  state.source !== 'network' && cachedAt >= state.fetchedAt;

export const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
export const getSnapshot = (): State => state;

let cacheKey: string | null = null;
let inflight: Promise<void> | null = null;
let revision = 0;

function syncScope() {
  const { schoolId, userId } = getSchoolScope();
  const nextKey = schoolId && userId ? `${CACHE_PREFIX}${schoolId}:${userId}` : null;
  if (cacheKey === nextKey) return;
  cacheKey = nextKey;
  const current = ++revision;
  inflight = null;
  state = initialState();
  emit();
  if (!nextKey) return;

  void fetchFeatures();
  void AsyncStorage.getItem(nextKey).then(raw => {
    if (!raw || revision !== current) return;
    const cached = JSON.parse(raw);
    if (cached?.features && shouldApplyCache(cached.fetchedAt || 0)) {
      setState({
        features: { ...FEATURE_DEFAULTS, ...cached.features },
        loaded: true,
        fetchedAt: cached.fetchedAt || 0,
        source: 'cache',
      });
    }
  }).catch(() => {});
}
subscribeToSchoolScope(syncScope);
syncScope();

/** Fetch effective flags for the active school and account. */
export async function fetchFeatures(opts?: { force?: boolean }): Promise<void> {
  if (!cacheKey) return;
  if (inflight) return inflight;
  if (!opts?.force && state.loaded && Date.now() - state.fetchedAt < TTL_MS) return;

  const key = cacheKey;
  const current = revision;
  setState({ loading: true });
  inflight = (async () => {
    try {
      const res = await api.get<{ features: FeatureMap }>('/me/features', undefined, { silent: true });
      if (current !== revision) return;
      const features = { ...FEATURE_DEFAULTS, ...(res?.features || {}) };
      const fetchedAt = Date.now();
      setState({ features, loading: false, loaded: true, fetchedAt, source: 'network' });
      void AsyncStorage.setItem(key, JSON.stringify({ features, fetchedAt })).catch(() => {});
    } catch {
      if (current === revision) setState({ loading: false, loaded: true });
    } finally {
      if (current === revision) inflight = null;
    }
  })();
  return inflight;
}

/** Manual refetch (pull-to-refresh). */
export const refresh = () => fetchFeatures({ force: true });

/** Clear on logout so the next user doesn't inherit these flags. */
export async function resetFeatures(): Promise<void> {
  revision += 1;
  inflight = null;
  state = initialState();
  emit();
  if (cacheKey) await AsyncStorage.removeItem(cacheKey).catch(() => {});
}

// Refetch when the app returns to the foreground (near-instant pickup of toggles).
AppState.addEventListener('change', (s) => {
  if (s === 'active') fetchFeatures({ force: true });
});
