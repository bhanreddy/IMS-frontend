import { useFonts } from 'expo-font';
import { useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { isTelugu } from '../../utils/lang';
import { useTheme } from '../../hooks/useTheme';
import { SCHOOL_CONFIG } from '../../constants/schoolConfig';

const fonts = {
  CampusBody: require('../../../assets/fonts/entrance/CampusBody.ttf'),
  CampusBold: require('../../../assets/fonts/entrance/CampusBold.ttf'),
  CampusTitle: require('../../../assets/fonts/entrance/CampusTitle.ttf'),
  CampusGreeting: require('../../../assets/fonts/entrance/CampusGreeting.ttf'),
  CampusAccent: require('../../../assets/fonts/entrance/CampusAccent.ttf'),
  CampusMotto: require('../../../assets/fonts/entrance/CampusMotto.ttf'),
  CampusTelugu: require('../../../assets/fonts/entrance/CampusTelugu.ttf'),
};

const day = {
  base: '#fffcf8',
  paper: '#fff9f3',
  halo: '#fff4df',
  ink: '#2b1c39',
  title: '#301547',
  text: '#615670',
  link: '#6b2fa0',
  line: '#dfd8e7',
  field: '#fff',
  hint: '#74697d',
  focus: '#8e46ce1c',
  glass: 'rgba(255,254,249,.89)',
  glassLine: '#ffffffac',
  chrome: '#2e1d49',
  stamp: '#976023',
  foil: '#cd8e38',
  gilt: '#f3c57a',
  flourish: '#e7a139',
  bloom: ['#a373cb', '#7b40ae'],
  button: ['#8a49d2', '#7131b5', '#531792'],
  shade: '#6427a049',
  error: '#b32635',
  qr: ['#f4edff', '#faf6ff'],
  qrLine: '#e4d4f4',
  print: '#661fac09',
} as const;
const night = {
  base: '#141126',
  paper: '#1c1634',
  halo: '#3b245a',
  ink: '#fff9f4',
  title: '#fff1d5',
  text: '#cfc5de',
  link: '#d9b8ff',
  line: '#534768',
  field: '#282240',
  hint: '#bcb2ca',
  focus: '#cda1ff26',
  glass: '#17142dcc',
  glassLine: '#ffffff40',
  chrome: '#fff9f2',
  stamp: '#ffcb7d',
  foil: '#f1ba64',
  gilt: '#c08b42',
  flourish: '#ffbd61',
  bloom: ['#e1c5ff', '#bb84ee'],
  button: ['#9451e0', '#7434c5', '#6c2ac0'],
  shade: '#0605115e',
  error: '#ff99a4',
  qr: ['#30224a', '#261e40'],
  qrLine: '#594174',
  print: '#c096ff09',
} as const;

// The artwork is drawn on a 400 × 864 canvas. On short screens reduce the
// sky and the spaces between rows, keeping controls large and scrollable.
export function entranceMetrics(width: number, height: number, bottom: number) {
  const unit = Math.min(width / 400, 1.28, Math.max(0.92, height / 760));
  const delta = Math.min(68, Math.max(-184, (height - Math.max(0, bottom - 22 * unit)) / unit - 864));
  const trim = Math.max(0, -delta / 184);
  const shift = delta + 60 * trim;
  return { unit, trim, shift, sceneScale: 1 + Math.max(0, delta) / 450 };
}

export function schoolIdentity(name: string) {
  // School builds can change the entire name. Never substitute the base
  // campus name into a different school's release or an account-based app.
  const match = name
    .trim()
    .match(/^(.+?)\s+(High School|Public School|International School|School)(?:[\s,]+(.+))?$/i);
  if (!match) return { title: name, kind: '', location: '', full: name };
  const [, title, kind, location = ''] = match;
  return { title, kind, location, full: title + ' ' + kind + (location ? ', ' + location : '') };
}
export const school = schoolIdentity(SCHOOL_CONFIG.name);

export function useEntranceDesign() {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { isDark, toggleTheme } = useTheme();
  const { i18n } = useTranslation();
  const te = isTelugu(i18n.language);
  const [loaded, error] = useFonts(fonts);
  const metrics = entranceMetrics(width, height, insets.bottom);
  const { unit, trim } = metrics;
  const s = (size: number, reduce = 0) => (size - reduce * trim) * unit;
  const face = (key: keyof typeof fonts) => (loaded ? key : undefined);
  return {
    ...metrics,
    s,
    dark: isDark,
    toggleTheme,
    c: isDark ? night : day,
    ready: loaded || !!error,
    te,
    i18n,
    insets,
    label: face(te ? 'CampusTelugu' : 'CampusBold'),
    body: face(te ? 'CampusTelugu' : 'CampusBody'),
    bold: face('CampusBold'),
    roman: face('CampusBody'),
    title: face('CampusTitle'),
    greeting: face(te ? 'CampusTelugu' : 'CampusGreeting'),
    accent: face(te ? 'CampusTelugu' : 'CampusAccent'),
    motto: face(te ? 'CampusTelugu' : 'CampusMotto'),
  };
}

export type EntranceDesign = ReturnType<typeof useEntranceDesign>;
