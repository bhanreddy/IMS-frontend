import brand from '../config/brand.json';

type Palette = Record<'brick' | 'deepRed' | 'navy' | 'cream' | 'paper' | 'gold' | 'peach' | 'mint', string>;
export const MANA_PALETTE = (brand as { palette?: Palette }).palette ?? {
  brick: '#B52E35',
  deepRed: '#94232D',
  navy: '#192B46',
  cream: '#FFFCF7',
  paper: '#F8F3EC',
  gold: '#F6D77A',
  peach: '#FFF3EE',
  mint: '#EDF3EB',
} as const;
