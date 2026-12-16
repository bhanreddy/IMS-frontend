import brand from './brand.json';

export const IS_NAMMA = brand.mode === 'namma';
export const IS_REGIONAL = brand.mode === 'mana' || IS_NAMMA;
export const APP_LABEL = IS_NAMMA ? 'Namma School' : IS_REGIONAL ? 'Mana School' : 'SchoolIMS';
// Preserve existing cache keys for Mana and fixed schools.
export const REGIONAL_KEY = IS_NAMMA ? 'namma' : 'mana';
export const LOCAL_LANGUAGE = IS_NAMMA ? 'kn' : 'te';
export const DEFAULT_LANGUAGE = IS_NAMMA ? 'kn' : 'en';
export const APP_LANGUAGES = ['en', LOCAL_LANGUAGE] as const;
export type AppLanguage = 'en' | 'te' | 'kn';

export function appLanguage(value?: string | null): AppLanguage {
  const code = value?.split(/[-_]/)[0]?.toLowerCase();
  return code === 'en' || code === LOCAL_LANGUAGE ? code : DEFAULT_LANGUAGE;
}

export function dateLocale(language?: string): string {
  const code = language?.split(/[-_]/)[0];
  return code === 'kn' ? 'kn-IN' : code === 'te' ? 'te-IN' : 'en-IN';
}

export function parseSchoolId(value: unknown): number | null {
  if (typeof value !== 'number' && (typeof value !== 'string' || !/^\d+$/.test(value.trim()))) return null;
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}
