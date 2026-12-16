import resources from '../Locale/regional.json';
import { IS_NAMMA } from './appVariant';

// The release overlay supplies Kannada content only for Namma. No app-specific
// assets or school data are required in the shared development checkout.
type Pack = {
  labels?: Record<string, string>;
  tours?: Record<string, string>;
  notifications?: Record<string, string>;
  diary?: string;
};
export const kannada: Pack = resources;

export function regionalText(value: string, language?: string): string {
  if (!IS_NAMMA) return value;
  const english = value.replace(/Telugu/g, 'Kannada').replace(/Mana School|SchoolIMS/g, 'Namma School');
  return language?.startsWith('kn') ? kannada.labels?.[english] || english : english;
}

export function localizedLabels<T extends Record<string, string>>(labels: T, language: string): T {
  if (!IS_NAMMA) return labels;
  return Object.fromEntries(Object.entries(labels).map(([key, text]) =>
    [key, regionalText(text, language)])) as T;
}
