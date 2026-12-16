import { MANA_PALETTE } from '../constants/brandPalette';
import { IS_REGIONAL } from '../config/appVariant';
import React from 'react';
import { View } from 'react-native';

/** Opaque privacy cover while local identity/biometric settings are read.
 * Native cold starts retain the system splash until the destination is ready.
 */
export default function AppStartupScreen({
  backgroundColor = IS_REGIONAL ? MANA_PALETTE.cream : '#FFFFFF',
  onLayout,
}: {
  backgroundColor?: string;
  color?: string;
  onLayout?: () => void;
}) {
  return <View style={{ flex: 1, alignSelf: 'stretch', backgroundColor }} onLayout={onLayout} />;
}
