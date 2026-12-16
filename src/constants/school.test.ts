jest.mock('../config/brand.json', () => ({ mode: 'mana' }));
import { APP_NAME, SCHOOL_ID, SCHOOL_LOGO, SCHOOL_NAME, setActiveSchool, setSchoolProfile } from './school';

const profile = (name: string, logo_url: string) => ({
  name, logo_url, address: null, phone: null, email: null, website: null, affiliation: null,
});

afterEach(() => setActiveSchool(null));

it('keeps branding scoped to the verified school and ignores a late update from the previous account', () => {
  setActiveSchool({ schoolId: 12, userId: 'first' });
  setSchoolProfile(12, 'first', profile('First School', 'https://example.test/first.png'));
  expect([SCHOOL_ID, SCHOOL_NAME, SCHOOL_LOGO]).toEqual([12, 'First School', 'https://example.test/first.png']);

  setActiveSchool({ schoolId: 29, userId: 'second' });
  setSchoolProfile(12, 'first', profile('First School', 'https://example.test/first.png'));
  expect([SCHOOL_ID, SCHOOL_NAME, SCHOOL_LOGO]).toEqual([29, 'School', '']);
  setSchoolProfile(29, 'second', profile('Second School', 'https://example.test/second.png'));
  expect([SCHOOL_ID, SCHOOL_NAME, SCHOOL_LOGO]).toEqual([29, 'Second School', 'https://example.test/second.png']);

  setActiveSchool(null);
  expect([SCHOOL_ID, SCHOOL_NAME, SCHOOL_LOGO]).toEqual([0, APP_NAME, '']);
});
