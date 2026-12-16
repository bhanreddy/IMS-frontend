import { APP_LABEL, APP_LANGUAGES, appLanguage, dateLocale, IS_REGIONAL } from './appVariant';
import { regionalText, kannada } from './regionalText';
import { getSchoolScope, setActiveSchool } from '../constants/school';

jest.mock('./brand.json', () => ({ mode: 'namma' }));
jest.mock('../Locale/regional.json', () => ({
  labels: { School: 'ಶಾಲೆ' },
  notifications: { UPDATE: 'ಮಾಹಿತಿ' },
}));

test('Namma starts in Kannada, keeps English selections, and drops stale Telugu preferences', () => {
  expect(APP_LABEL).toBe('Namma School');
  expect(IS_REGIONAL).toBe(true);
  expect(APP_LANGUAGES).toEqual(['en', 'kn']);
  expect(appLanguage(null)).toBe('kn');
  expect(appLanguage('kn-IN')).toBe('kn');
  expect(appLanguage('en_IN')).toBe('en');
  expect(appLanguage('te')).toBe('kn');
  expect(dateLocale('kn')).toBe('kn-IN');
  expect(regionalText('School', 'kn')).toBe('ಶಾಲೆ');
  expect(regionalText('Untranslated', 'kn')).toBe('Untranslated');
  expect(regionalText('Language (Telugu)', 'en')).toBe('Language (Kannada)');
  expect(kannada.notifications?.UPDATE).toBe('ಮಾಹಿತಿ');
});

test('Namma follows the verified account, without pinning a school on sign-out', () => {
  expect(getSchoolScope().schoolId).toBeNull();
  setActiveSchool({ schoolId: 16, userId: 'first' });
  expect(getSchoolScope().schoolId).toBe(16);
  setActiveSchool({ schoolId: 33, userId: 'second' });
  expect(getSchoolScope()).toMatchObject({ schoolId: 33, userId: 'second', profile: null });
  setActiveSchool(null);
  expect(getSchoolScope().schoolId).toBeNull();
});
