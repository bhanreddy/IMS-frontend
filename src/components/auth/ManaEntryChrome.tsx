import { APP_LABEL } from '../../config/appVariant';
import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';
import { useTranslation } from 'react-i18next';
import { MANA_PALETTE as palette } from '../../constants/brandPalette';
import { APP_LOGO } from '../../config/appLogo';
import { useTheme } from '../../hooks/useTheme';
import LanguageToggle from '../LanguageToggle';

export function ManaEntryBar({ onBack }: { onBack?: () => void }) {
  const { theme, isDark, toggleTheme } = useTheme();
  const { t } = useTranslation();
  const colors = theme.colors;

  return (
    <View style={styles.bar}>
      <View style={styles.brand}>
        {onBack && (
          <Pressable accessibilityRole="button" accessibilityLabel={t('common.back', 'Back')} onPress={onBack} style={({ pressed }) => [styles.back, pressed && styles.pressed]}>
            <Ionicons name="arrow-back" size={19} color={colors.text} />
          </Pressable>
        )}
        {!onBack && <Image source={APP_LOGO} style={styles.barLogo} resizeMode="contain" accessibilityIgnoresInvertColors />}
        <View>
          <Text style={[styles.brandTitle, { color: colors.text }]}>{t('regional.appName', APP_LABEL)}</Text>
          <Text style={[styles.brandCredit, { color: colors.textSecondary }]}>{t('regional.tagline', 'From Nexsyrus')}</Text>
        </View>
      </View>
      <View style={styles.controls}>
        <LanguageToggle compact darkBackground={isDark} trackColor={colors.card} borderColor={colors.border} activeBackgroundColor={palette.brick} inactiveLabelColor={colors.textSecondary} />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={isDark ? t('manaEntry.lightMode') : t('manaEntry.darkMode')}
          onPress={toggleTheme}
          style={({ pressed }) => [styles.themeButton, { borderColor: colors.border, backgroundColor: colors.card }, pressed && styles.pressed]}
        >
          <Ionicons name={isDark ? 'sunny-outline' : 'moon-outline'} size={19} color={colors.text} />
        </Pressable>
      </View>
    </View>
  );
}

/** A little school growing out of an open book. Pure SVG keeps it crisp on every device. */
export function ManaEntryArt() {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 560 460" preserveAspectRatio="xMidYMid meet">
      <Circle cx="280" cy="235" r="197" stroke={palette.cream} strokeOpacity={0.10} fill="none" />
      <Circle cx="280" cy="235" r="165" stroke={palette.cream} strokeOpacity={0.10} fill="none" />
      <Circle cx="325" cy="174" r="101" fill={palette.gold} />
      <Path d="M224 175h202m-198 16h195m-188 16h180" stroke={palette.navy} strokeOpacity={0.12} />
      <G stroke={palette.gold} strokeWidth="2" strokeLinecap="round">
        <Path d="M103 128v20m-10-10h20m337 93v16m-8-8h16M415 83v12m-6-6h12" />
        <Path d="m153 85 9 5 9-5m222 52 9 5 9-5" fill="none" />
      </G>
      <Circle cx="118" cy="238" r="3" fill={palette.gold} />
      <Circle cx="431" cy="160" r="3" fill={palette.cream} />
      {/* Layered book pages form the school's foundation. */}
      <Path d="M65 340q111-39 215 9 104-48 215-9l-12 59q-108-21-203 23-95-44-203-23Z" fill={palette.brick} />
      <Path d="M74 328q108-35 206 11 98-46 206-11v58q-108-24-206 23-98-47-206-23Z" fill="#D8C8AC" />
      <Path d="M80 318q105-33 200 10 95-43 200-10v57q-105-25-200 22-95-47-200-22Z" fill={palette.cream} />
      <Path d="M280 330v65m-176-41q74-12 145 16m62 0q71-28 145-16m-352 11q74-12 145 16m62 0q71-28 145-16" stroke="#D8C8AC" strokeWidth="2" fill="none" />
      {/* Campus, clock tower, and doorway. */}
      <Rect x="145" y="228" width="270" height="103" rx="3" fill={palette.paper} />
      <Path d="m130 230 27-28h246l27 28Z" fill={palette.brick} />
      <Path d="M229 195h102v142H229Z" fill="#E9DAC1" />
      <Path d="m215 197 65-58 65 58Z" fill={palette.brick} />
      <Path d="m226 197 54-48 54 48" fill="none" stroke="#D86C65" strokeWidth="3" />
      <Circle cx="280" cy="213" r="19" fill={palette.cream} />
      <Circle cx="280" cy="213" r="15" stroke={palette.navy} strokeWidth="1" fill="none" />
      <Path d="M280 202v11l8 5" stroke={palette.navy} strokeWidth="2" strokeLinecap="round" fill="none" />
      <Path d="M259 337v-61a21 21 0 0 1 42 0v61Z" fill={palette.navy} />
      <Path d="M280 260v77m-18-52h36" stroke={palette.gold} strokeOpacity={0.5} />
      {[168, 197, 347, 376].map(x => (
        <G key={x}>
          <Rect x={x} y="248" width="17" height="23" rx="8.5" fill={palette.navy} />
          <Rect x={x} y="286" width="17" height="23" rx="2" fill={palette.navy} />
          <Path d={`M${x + 8.5} 250v19m0 19v19`} stroke={palette.gold} strokeOpacity={0.65} />
        </G>
      ))}
      <Path d="M248 337h64m-70 6h76M280 139V99" stroke={palette.cream} strokeWidth="3" strokeLinecap="round" />
      <Path d="M282 99h39l-10 12 10 12h-39Z" fill={palette.brick} />
      <Path d="M120 327v-38m320 38v-38" stroke={palette.gold} strokeWidth="3" />
      <Path d="M120 301c-40-2-30-48-6-54 23 4 43 48 6 54m320 0c-40-2-30-48-6-54 23 4 43 48 6 54" fill="#8FAD94" />
      <Path d="M120 301v-32m320 32v-32" stroke={palette.navy} strokeOpacity={0.35} strokeWidth="2" />
    </Svg>
  );
}

const styles = StyleSheet.create({
  bar: { minHeight: 64, width: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  back: { alignItems: 'center', justifyContent: 'center', width: 32, minHeight: 44 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 9, flexShrink: 1 },
  barLogo: { width: 43, height: 43, backgroundColor: palette.cream, borderRadius: 13 },
  brandTitle: { fontSize: 15, fontWeight: '800', letterSpacing: -0.25 },
  brandCredit: { fontSize: 11, fontWeight: '600' },
  controls: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 0 },
  themeButton: { width: 44, height: 44, borderWidth: 1, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.72 },
});
