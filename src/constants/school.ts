import type { SchoolProfile } from '../services/schoolService';

import { IS_REGIONAL, APP_LABEL, parseSchoolId } from '../config/appVariant';
import brand from '../config/brand.json';

export { parseSchoolId };
const fixedId = IS_REGIONAL ? null : parseSchoolId(process.env.EXPO_PUBLIC_SCHOOL_ID);
export const SCHOOL_CODE = IS_REGIONAL ? '' : process.env.EXPO_PUBLIC_SCHOOL_CODE ?? '';
export const APP_NAME = IS_REGIONAL ? APP_LABEL : process.env.EXPO_PUBLIC_SCHOOL_NAME ?? 'School';
export const APP_TAGLINE = (brand as { tagline?: string }).tagline ?? '';
export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? '';
export const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
export const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';

type SchoolScope = {
  schoolId: number | null;
  userId: string | null;
  profile: SchoolProfile | null;
};

let scope: SchoolScope = { schoolId: fixedId, userId: null, profile: null };
const listeners = new Set<() => void>();

// Live bindings for legacy utilities that run outside React. Never read these
// into module-level caches. Interactive branding subscribes to the same scope.
export let SCHOOL_ID = fixedId ?? 0;
export let SCHOOL_NAME = APP_NAME;
export let SCHOOL_LOGO = IS_REGIONAL ? '' : process.env.EXPO_PUBLIC_SCHOOL_LOGO ?? '';

export function getSchoolScope(): SchoolScope {
  return scope;
}

export function subscribeToSchoolScope(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

function publishScope(next: SchoolScope): void {
  scope = next;
  SCHOOL_ID = next.schoolId ?? 0;
  if (IS_REGIONAL) {
    SCHOOL_NAME = next.profile?.name?.trim() || (next.schoolId ? 'School' : APP_NAME);
    SCHOOL_LOGO = next.profile?.logo_url?.trim() || '';
  }
  for (const listener of listeners) listener();
}

export function setActiveSchool(user: { schoolId: number; userId: string } | null): void {
  const schoolId = IS_REGIONAL ? parseSchoolId(user?.schoolId) : fixedId;
  const userId = schoolId ? user?.userId ?? null : null;
  if (scope.schoolId === schoolId && scope.userId === userId) return;
  publishScope({
    schoolId,
    userId,
    profile: scope.schoolId === schoolId ? scope.profile : null,
  });
}

export function setSchoolProfile(schoolId: number, userId: string, profile: SchoolProfile): void {
  if (!IS_REGIONAL || scope.schoolId !== schoolId || scope.userId !== userId) return;
  publishScope({ ...scope, profile });
}

export function validateBuildConfig(): void {
  if (IS_REGIONAL) {
    const missing = Object.entries({
      EXPO_PUBLIC_API_URL: API_URL,
      EXPO_PUBLIC_SUPABASE_URL: SUPABASE_URL,
      EXPO_PUBLIC_SUPABASE_ANON_KEY: SUPABASE_ANON_KEY,
    }).filter(([, value]) => !value.trim()).map(([key]) => key);
    if (missing.length) throw new Error('Missing backend configuration: ' + missing.join(', '));
    return;
  }
  const errors: string[] = [];

  if (!SCHOOL_ID || isNaN(SCHOOL_ID) || SCHOOL_ID <= 0) {
    errors.push('EXPO_PUBLIC_SCHOOL_ID must be a valid positive number.');
  }
  if (!SCHOOL_CODE) {
    errors.push('EXPO_PUBLIC_SCHOOL_CODE is missing or empty.');
  }
  if (!API_URL) {
    errors.push('EXPO_PUBLIC_API_URL is missing or empty.');
  }
  if (!SUPABASE_URL) {
    errors.push('EXPO_PUBLIC_SUPABASE_URL is missing or empty.');
  }
  if (!SUPABASE_ANON_KEY) {
    errors.push('EXPO_PUBLIC_SUPABASE_ANON_KEY is missing or empty.');
  }
  if (!process.env.EXPO_PUBLIC_SCHOOL_NAME) {
    errors.push('EXPO_PUBLIC_SCHOOL_NAME is missing in .env. Add it before building for a real school.');
  }

  // ── DEV code guard: prevent placeholder SCHOOL_CODE leaking into production ──
  if (SCHOOL_CODE === 'DEV' && !__DEV__) {
    throw new Error(
      '[FATAL] SCHOOL_CODE is still "DEV". You must set a real school code before building for production.'
    );
  }

  if (errors.length > 0) {
    const errorMsg = `[Build Config Validation Failed]\n\nPlease check your .env file:\n` + errors.map(e => `- ${e}`).join('\n');
    
    // In dev, throw to crash the app immediately and alert developers
    if (__DEV__) {
      throw new Error(errorMsg);
    } else {
      // In production, log and attempt to limp along. Expo sometimes strips empty variables, so a strict crash might kill prod users unexpectedly.
      console.error(errorMsg);
    }
  }
}
