import { APP_TAGLINE, getSchoolScope, SCHOOL_NAME } from '../constants/school';
import { resolveApiAssetUrl } from '../utils/toBase64Uri';
import { MANA_PALETTE as brand } from '../constants/brandPalette';

import { APP_LOGO } from './appLogo';

/**
 * Global School Configuration
 * The active school supplies identity and contact details. Mana School supplies the base visual theme.
 *
 * This configuration is used in:
 * - App Headers (Admin, Staff, Student)
 * - Login/Logout Screens
 * - Report Cards & Certificates
 * - PDF Generation
 * - App-wide theming (colors, typography, spacing, shapes)
 */

import type { SchoolTheme } from '../theme/types';
import { defaultDarkTheme, defaultLightTheme } from '../theme/types';

/**
 * Build `rgba(...)` from `#RRGGBB` / `#RGB` for ribbon overlays and dividers.
 *
 * Marked as a Reanimated worklet so it can be called from inside `useAnimatedStyle`
 * on the UI thread (the scroll-driven dashboard headers do this). Reanimated 4 throws
 * a hard "tried to synchronously call a non-worklet function on the UI thread" error
 * otherwise, which blanks every dashboard after login. It remains a normal function
 * when called from the JS thread (PDFs, welcome screen, ribbon, etc.).
 */
export function schoolColorWithAlpha(hex: string | undefined | null, alpha: number): string {
  'worklet';
  if (hex == null || typeof hex !== 'string') {
    return `rgba(246,215,122,${alpha})`;
  }
  let h = hex.trim().replace('#', '');
  if (h.length === 3) {
    h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
  }
  if (!/^[0-9a-fA-F]{6}$/.test(h)) {
    return `rgba(246,215,122,${alpha})`;
  }
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

/**
 * App-wide theme configuration.
 * This is the SINGLE SOURCE OF TRUTH for all visual styling.
 *
 * Both light and dark themes are defined here. The app respects user preference.
 */
export const schoolTheme: { light: SchoolTheme; dark: SchoolTheme } = {
  light: {
    ...defaultLightTheme,
    colors: {
      ...defaultLightTheme.colors,
      primary: brand.brick,
      primaryLight: '#CE5458',
      primaryDark: brand.deepRed,
      secondary: brand.navy,
      accent: brand.gold,
      background: brand.paper,
      surface: brand.cream,
      card: brand.cream,
      textPrimary: brand.navy,
      textStrong: brand.navy,
      textSecondary: '#4C5B70',
      textMuted: '#606B79',
      text: brand.navy,
      textTertiary: '#606B79',
      border: '#E5D9D1',
      borderLight: '#EFE5DE',
      danger: '#D32F2F',
      success: '#10B981',
      warning: '#F59E0B',
      info: brand.deepRed,
      notification: brand.brick,
      navPill: brand.peach,
      navIconActive: brand.deepRed,
      navIconInactive: '#606B79',
      headerBg: 'rgba(255,252,247,0.94)',
      footerBg: 'rgba(255,252,247,0.96)',
      alertBg: brand.peach,
      alertBorder: '#EDC6BF',
      alertIcon: brand.brick,
      alertText: brand.deepRed,
      alertBgDanger: '#FEF2F2',
      alertBorderDanger: '#FECACA',
      alertIconDanger: '#D32F2F',
      alertTextDanger: '#991B1B',
      alertBgInfo: brand.peach,
      alertBorderInfo: '#EDC6BF',
      alertIconInfo: brand.brick,
      alertTextInfo: brand.deepRed,
    },
  },
  dark: {
    ...defaultDarkTheme,
    colors: {
      ...defaultDarkTheme.colors,
      primary: '#FF9591',
      primaryLight: '#FFC2B9',
      primaryDark: brand.deepRed,
      secondary: brand.gold,
      accent: brand.gold,
      background: '#111C2D',
      surface: brand.navy,
      card: '#21334E',
      textPrimary: brand.cream,
      textStrong: brand.cream,
      textSecondary: '#D1D8E2',
      textMuted: '#A8B6C8',
      text: brand.cream,
      textTertiary: '#A8B6C8',
      border: '#3F5069',
      borderLight: '#30435E',
      danger: '#F87171',
      success: '#34D399',
      warning: '#FBBF24',
      info: '#FFAAA4',
      notification: '#FF9591',
      navPill: 'rgba(255,149,145,0.14)',
      navIconActive: '#FFAAA4',
      navIconInactive: '#A8B6C8',
      headerBg: 'rgba(17,28,45,0.94)',
      footerBg: 'rgba(17,28,45,0.96)',
      alertBg: 'rgba(255,149,145,0.10)',
      alertBorder: 'rgba(255,149,145,0.32)',
      alertIcon: '#FFAAA4',
      alertText: '#FFC2B9',
      alertBgDanger: 'rgba(248,113,113, 0.1)',
      alertBorderDanger: 'rgba(248,113,113, 0.2)',
      alertIconDanger: '#F87171',
      alertTextDanger: '#FECACA',
      alertBgInfo: 'rgba(255,149,145,0.10)',
      alertBorderInfo: 'rgba(255,149,145,0.32)',
      alertIconInfo: '#FFAAA4',
      alertTextInfo: '#FFC2B9',
    },
  },
};

export const SCHOOL_CONFIG = {
  get name() { return SCHOOL_NAME; },
  get tagline() { return getSchoolScope().schoolId ? '' : APP_TAGLINE; },
  motto: '',
  get logo() {
    const uri = resolveApiAssetUrl(getSchoolScope().profile?.logo_url);
    return uri ? { uri } : APP_LOGO;
  },
  get address() { return getSchoolScope().profile?.address?.trim() || ''; },
  get contact() { return getSchoolScope().profile?.phone?.trim() || ''; },
  get email() { return getSchoolScope().profile?.email?.trim() || ''; },
  get website() { return getSchoolScope().profile?.website?.trim() || ''; },

  websiteGallery: {
    enabled: true,
    unavailableTitle: 'Build Your School Website',
    unavailableMessage: 'You need to build a website first. Contact Nexsyrus to Build Your Own Website.',
    contactUrl: 'https://api.whatsapp.com/send?phone=917892654731&text=Hi%2C%20I%20want%20to%20build%20a%20website%20for%20my%20school.',
  },

  // CBSE Affiliation No (if applicable)
  get cbseAffiliationNo() { return getSchoolScope().profile?.affiliation?.trim() || ''; },

  // School Code (if applicable)
  schoolCode: "",

  /**
   * Full recognition / affiliation sentence for certificates & PDFs.
   * Leave blank to show only `recognitionNo` as "RC No. …", or both combined.
   */
  recognitionLine: "",

  /**
   * Optional RC / recognition number for bonafide & TC letterheads.
   * Example: "1234/DEO/VKB/2020". Leave empty to omit — never shown as "NA".
   */
  recognitionNo: "",

  /**
   * Colour theme for ribbon / letterhead chrome (SchoolRibbon, etc.).
   * SchoolIMS brick red with gold accents.
   */
  theme: {
    /** Gold dividers and trim */
    accent: brand.gold,
    /** Tagline text – warm gold */
    ribbonTagline: brand.gold,
    /** Four-stop diagonal ribbon – deep red to brick */
    ribbonGradient: [brand.deepRed, brand.deepRed, brand.brick, brand.brick] as const,
    /** Optional stops for expo-linear-gradient (length must match ribbonGradient) */
    ribbonGradientLocations: [0, 0.30, 0.65, 1] as const,
    /** Main title on the ribbon */
    ribbonTitle: '#FFFFFF',
    /** Scrolling marquee dot separator */
    marqueeSeparator: 'rgba(255,255,255,0.85)',
    /** Letterhead / info column body */
    ribbonBody: 'rgba(255,255,255,0.92)',
    ribbonBodyMuted: 'rgba(255,255,255,0.9)',
    /**
     * Icons over the ribbon / unsafe area (`expo-status-bar`).
     * Use `light` on dark gradients, `dark` if you switch to a light ribbon.
     */
    statusBarOnRibbon: 'light' as 'light' | 'dark',
  },
};

export const SCHOOL_RECOGNITION_LINE = '';
