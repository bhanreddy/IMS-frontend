import { APP_LABEL, IS_NAMMA } from '../../config/appVariant';
import React from 'react';
import { Image, Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ManaEntryArt, ManaEntryBar } from '@/src/components/auth/ManaEntryChrome';
import { MANA_PALETTE as palette } from '@/src/constants/brandPalette';
import { APP_LOGO } from '@/src/config/appLogo';
import { useTheme } from '@/src/hooks/useTheme';

export default function WelcomeScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const { theme, isDark } = useTheme();
  const { width, height } = useWindowDimensions();
  const wide = width >= 900;
  const compact = !wide && height < 620;
  const colors = theme.colors;

  const loginButton = (
    <View>
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('manaEntry.signIn')}
      onPress={() => router.push('/login')}
      style={({ pressed }) => [styles.primary, wide && styles.primaryWide, pressed && styles.pressed]}
    >
      <Text style={styles.primaryLabel}>{t('manaEntry.signIn')}</Text>
      <View style={styles.buttonArrow}><Ionicons name="arrow-forward" size={22} color={palette.cream} /></View>
    </Pressable>
    <Pressable accessibilityRole="link" onPress={() => router.push('/admission/enquiry')}
      style={{ minHeight: 44, justifyContent: 'center', alignItems: 'center' }}>
      <Text style={{ color: colors.primary, fontWeight: '700' }}>{t('manaEntry.admissions')}</Text>
    </Pressable>
    </View>
  );

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <LinearGradient pointerEvents="none" colors={isDark ? [colors.background, '#182535'] : [palette.cream, palette.paper]} style={StyleSheet.absoluteFill} />
      <View style={[styles.page, wide && styles.widePage]}><ManaEntryBar /></View>
      <ScrollView contentContainerStyle={[styles.scroll, wide && styles.scrollWide]} showsVerticalScrollIndicator={false}>
        <View style={[styles.page, wide && styles.widePage]}>
          <View style={[styles.hero, wide && styles.heroWide, compact && styles.heroCompact]}>
            <View style={[styles.copy, wide && styles.copyWide]}>
              <View style={styles.eyebrow}>
                <View style={styles.eyebrowLine} />
                <Text style={[styles.kicker, { color: colors.primary }]}>{t('manaEntry.welcomeKicker')}</Text>
              </View>
              <Text accessibilityRole="header" style={[styles.title, compact && styles.titleCompact, wide && styles.titleWide, { color: colors.textStrong }]}>
                {t('manaEntry.welcomeTitle')}{'\n'}
                <Text style={[styles.titleAccent, { color: colors.primary }]}>{t('manaEntry.welcomeTitleAccent')}</Text>
              </Text>
              <Text style={[styles.description, { color: colors.textSecondary }]}>{t('manaEntry.welcomeDescription')}</Text>
              {wide && <View style={styles.desktopAction}>{loginButton}</View>}
              {!compact && (
                <View style={styles.features}>
                  {([
                    ['book-outline', 'learning'], ['people-outline', 'community'], ['notifications-outline', 'updates'],
                  ] as const).map(([icon, key]) => (
                    <View key={key} style={styles.feature}>
                      <Ionicons name={icon} size={15} color={colors.primary} />
                      <Text style={[styles.featureText, { color: colors.textSecondary }]}>{t(`manaEntry.${key}`)}</Text>
                    </View>
                  ))}
                </View>
              )}
            </View>

            <View accessible={false} importantForAccessibility="no-hide-descendants" style={[styles.art, wide && styles.artWide, compact && styles.artCompact]}>
              <LinearGradient colors={[palette.navy, '#243E55']} style={StyleSheet.absoluteFill} />
              <View style={[styles.artFrame, compact && styles.artFrameCompact]} />
              <View pointerEvents="none" style={[styles.illustration, IS_NAMMA && !wide && !compact && styles.nammaIllustration, compact && styles.illustrationCompact]}><ManaEntryArt /></View>
              {compact && <View style={styles.compactCaption}>
                <Ionicons name="sparkles-outline" size={18} color={palette.gold} />
                <Text style={styles.artCaption}>{t('manaEntry.artCaption')}</Text>
              </View>}
              {!compact && <>
                <View style={styles.artTop}>
                  <View style={styles.logoSeal}><Image source={APP_LOGO} style={styles.logo} resizeMode="contain" /></View>
                  <Text style={styles.artLabel}>{t('regional.appName', APP_LABEL).toUpperCase()}{ '\n' }<Text style={styles.artCredit}>{t('regional.tagline', 'FROM NEXSYRUS').toUpperCase()}</Text></Text>
                </View>
                <View style={styles.artBottom}>
                  <Text style={styles.artCaption}>{t('manaEntry.artCaption')}</Text>
                  <Ionicons name="sparkles-outline" size={22} color={palette.gold} />
                </View>
              </>}
            </View>
          </View>
        </View>
      </ScrollView>
      {!wide && <View style={[styles.dock, { backgroundColor: colors.background, borderColor: colors.border }]}>
        <View style={styles.page}>{loginButton}</View>
      </View>}
      {wide && <Text style={[styles.footer, { color: colors.textSecondary }]}>{t('manaEntry.footer')}</Text>}
    </SafeAreaView>
  );
}

const serif = Platform.OS === 'ios' ? 'Georgia' : 'serif';
const styles = StyleSheet.create({
  safe: { flex: 1 },
  page: { alignSelf: 'center', width: '100%', maxWidth: 1200, paddingHorizontal: 20 },
  widePage: { paddingHorizontal: 40 },
  scroll: { flexGrow: 1, justifyContent: 'center', paddingVertical: 22 },
  scrollWide: { paddingVertical: 32 },
  hero: { gap: 26 },
  heroCompact: { gap: 16 },
  heroWide: { flexDirection: 'row', alignItems: 'center', gap: 64 },
  copy: { gap: 14 },
  copyWide: { flex: 1, gap: 24 },
  eyebrow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  eyebrowLine: { width: 24, height: 2, backgroundColor: palette.brick },
  kicker: { fontWeight: '800', fontSize: 10, letterSpacing: 1.5, flexShrink: 1 },
  title: { fontFamily: serif, fontSize: 48, fontWeight: '400', letterSpacing: -1.6 },
  titleAccent: { fontStyle: 'italic' },
  titleCompact: { fontSize: 39 },
  titleWide: { fontSize: 72, letterSpacing: -2.5 },
  description: { fontSize: 15, lineHeight: 24, maxWidth: 370 },
  desktopAction: { paddingTop: 6 },
  features: { flexDirection: 'row', flexWrap: 'wrap', gap: 16, paddingTop: 3 },
  feature: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  featureText: { fontSize: 11, fontWeight: '600' },
  art: { height: 280, borderRadius: 28, backgroundColor: palette.navy, overflow: 'hidden' },
  artCompact: { height: 118, borderRadius: 20 },
  artWide: { flex: 1, height: 490, borderTopLeftRadius: 120, borderBottomRightRadius: 100 },
  artFrame: { position: 'absolute', top: 12, bottom: 12, left: 12, right: 12, borderWidth: 1, borderColor: '#FFFCF71A', borderRadius: 22, borderTopLeftRadius: 100, borderBottomRightRadius: 80 },
  artFrameCompact: { borderRadius: 12, top: 7, bottom: 7, left: 7, right: 7 },
  nammaIllustration: { height: '72%', bottom: 37 },
  illustration: { position: 'absolute', width: '100%', height: '86%', bottom: 15 },
  illustrationCompact: { height: '100%', width: '65%', right: 0, bottom: 0 },
  compactCaption: { position: 'absolute', top: 20, left: 20, width: '38%', gap: 8 },
  artTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', paddingTop: 24, paddingHorizontal: 28, gap: 10 },
  logoSeal: { width: 44, height: 44, borderRadius: 22, backgroundColor: palette.cream, alignItems: 'center', justifyContent: 'center' },
  logo: { width: 39, height: 39 },
  artLabel: { color: palette.cream, fontSize: 10, fontWeight: '700', letterSpacing: 1.5, lineHeight: 17 },
  artCredit: { fontSize: 8, color: palette.gold },
  artBottom: { position: 'absolute', bottom: 25, left: 28, right: 28, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  artCaption: { color: palette.cream, fontSize: 13, fontWeight: '500', flexShrink: 1 },
  dock: { paddingTop: 12, paddingBottom: 12, borderTopWidth: StyleSheet.hairlineWidth },
  primary: { minHeight: 58, borderRadius: 18, backgroundColor: palette.deepRed, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: 24, paddingRight: 10, gap: 12, shadowColor: palette.deepRed, shadowOpacity: 0.17, shadowRadius: 15, shadowOffset: { width: 0, height: 6 } },
  primaryWide: { width: '100%', maxWidth: 320 },
  primaryLabel: { color: palette.cream, fontWeight: '700', fontSize: 17 },
  buttonArrow: { width: 38, height: 38, borderRadius: 12, backgroundColor: '#FFFFFF14', alignItems: 'center', justifyContent: 'center' },
  footer: { textAlign: 'center', fontSize: 12, paddingBottom: 24, paddingTop: 8 },
  pressed: { opacity: 0.85, transform: [{ scale: 0.99 }] },
});
