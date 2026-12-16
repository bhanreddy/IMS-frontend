import { MANA_PALETTE as brand } from './brandPalette';
import { IS_REGIONAL } from '../config/appVariant';
export const Colors = {
    primary: IS_REGIONAL ? brand.brick : '#665990',
    primaryDark: IS_REGIONAL ? brand.deepRed : '#665990',
    secondary: IS_REGIONAL ? brand.gold : '#F57964',
    background: IS_REGIONAL ? brand.paper : '#F8FAFC',
    text: IS_REGIONAL ? brand.navy : '#1F2937',
    textStrong: IS_REGIONAL ? brand.navy : '#111827',
    textSecondary: '#6B7280',
    border: '#E5E7EB',
    white: '#FFFFFF',
    black: '#000000',
    muted: '#94A3B8',

    // Status Colors
    status: {
        present: '#16a34a',
        absent: '#dc2626',
        late: '#ca8a04',
        holiday: '#9333ea',
        leave: '#f59e0b',
    },
};
