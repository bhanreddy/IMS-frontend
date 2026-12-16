import { IS_REGIONAL, REGIONAL_KEY } from '../config/appVariant';
import { getSchoolScope } from '../constants/school';

// Single-school releases keep their existing keys. Never migrate an unowned
// legacy device queue to the first account that happens to sign in to Mana.
export function offlineKey(key: string): string {
  if (!IS_REGIONAL) return key;
  const { schoolId, userId } = getSchoolScope();
  return `${REGIONAL_KEY}:${schoolId ?? 'none'}:${userId ?? 'none'}:${key}`;
}

// Capture before any await. An upload or write resumed under another account
// must leave the original owner's records pending.
export function captureOfflineOwner() {
  const owner = offlineKey('');
  return () => {
    if (owner !== offlineKey('')) throw new Error('Account changed during offline operation');
  };
}
