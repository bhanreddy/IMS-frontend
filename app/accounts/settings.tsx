import { APP_LABEL, IS_REGIONAL, LOCAL_LANGUAGE } from '@/src/config/appVariant';
import { regionalText } from '@/src/config/regionalText';
import { useSettingsPageStyles, SettingsGrid, SettingsPageHeading, SettingsMotionPreferences } from '../../src/components/SettingsPage';
import { TourTarget, TourScrollView } from '@/src/features/app-tour';
import React from 'react';
import {
  View, Text,
  StatusBar, Platform, Linking
} from
  'react-native';
import { alertCompat } from '../../src/utils/crossPlatformAlert';
import { Ionicons, MaterialIcons, FontAwesome5 } from '@expo/vector-icons';
import Animated, { FadeInDown, ReduceMotion } from 'react-native-reanimated';
import AdminHeader from '../../src/components/AdminHeader';
import { AvatarUploader } from '../../src/components/AvatarUploader';
import { useRouter } from 'expo-router';
import Constants from 'expo-constants';
import { useAuth } from '../../src/hooks/useAuth';
import { useTheme } from '../../src/hooks/useTheme';
import { useAccountsWebChrome } from '../../src/contexts/AccountsWebChromeContext';
import { SettingsDesign as D } from '../../src/theme/themes';
import { useTranslation } from 'react-i18next';
import {
  SWITCH_ACCOUNT_SETTINGS,
  SettingsAccountSwitcherSheet,
  useSettingsAccountSwitcher,
} from '../../src/components/SettingsAccountSwitcher';
import {
  SettingRow, SettingsAction, SettingsToggle,
  SettingsGroup as Group,
} from '../../src/components/SettingsSection';

/** Returns the first human-readable ID (not a UUID) from the user object */
function getHumanId(user: any): string {
  const candidates = [user?.staff_code, user?.admission_no];
  for (const c of candidates) {
    if (c && typeof c === 'string' && c.trim().length > 0) return c;
  }
  return 'N/A';
}

// ─── Main ─────────────────────────────────────────────────────────────────────

export default function AccountsSettings() {
  const { theme, isDark, toggleTheme } = useTheme();
  const { shellActive } = useAccountsWebChrome();
  const styles = useSettingsPageStyles();
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const { user, signOut } = useAuth();
  const { switcherOpen, openSwitcher, closeSwitcher } = useSettingsAccountSwitcher();

  const handlePress = (item: string) =>
    alertCompat(item, 'This feature will be available in the next update.');

  const chevron = <MaterialIcons name="chevron-right" size={18} color={D.text.tertiaryLight} />;
  const redChevron = <MaterialIcons name="chevron-right" size={18} color={D.semantic.danger} />;

  return (
    <TourTarget id="screen.accounts-settings.overview" native><View style={styles.container} {...(Platform.OS === 'web' ? { dataSet: { settingsPage: 'true' } } : {})}>
            <SettingsMotionPreferences />
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
      {!shellActive && <AdminHeader title={regionalText("Settings", i18n.language)} showBackButton={true} />}

      <TourTarget id="screen.accounts-settings.workspace" native><TourScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>

        <SettingsPageHeading title={regionalText("Settings", i18n.language)} />

                {/* ── Profile card ── */}
        <Animated.View entering={FadeInDown.duration(D.motion.entrance).reduceMotion(ReduceMotion.System)} style={styles.profileCard}>

          <View style={styles.profileTop}>
            <View style={styles.avatarWrap}>
              <AvatarUploader
                photoUrl={user?.photoUrl}
                name={user?.displayName || 'Accountant'}
                size={56}
                borderRadius={D.radii.md}
                ringColor={theme.colors.border}
                ringWidth={2}
                accentColor={D.brand.primary}
              />

              <View style={styles.onlineDot} />
            </View>

            <View style={styles.profileMeta}>
              <Text style={styles.profileName}>
                {user?.displayName || 'Accountant'}
              </Text>
              <View style={styles.idBadge}>
                <FontAwesome5 name="id-badge" size={9} color={D.brand.primary} />
                <Text style={styles.idText}>
                  {getHumanId(user)}
                </Text>
              </View>
            </View>

            <SettingsAction
              style={styles.editChip}
              onPress={() => handlePress('Edit Profile')}
              activeOpacity={0.7}>

              <Ionicons name="pencil" size={11} color={D.brand.primary} />
              <Text style={styles.editChipText}>Edit</Text>
            </SettingsAction>
          </View>
        </Animated.View>

        {/* ── Accounts ── */}
        <SettingsGrid>
            <Group appearance="polished" title={regionalText("Accounts", i18n.language)} delay={130} theme={theme}>
              <SettingRow
                icon={SWITCH_ACCOUNT_SETTINGS.icon}
                iconColor={SWITCH_ACCOUNT_SETTINGS.iconColor}
                iconBg={SWITCH_ACCOUNT_SETTINGS.iconBg}
                label={SWITCH_ACCOUNT_SETTINGS.label}
                sublabel={regionalText("Move between linked school profiles", i18n.language)}
                isLast
                onPress={openSwitcher}
                rightElement={chevron} />

            </Group>

            {/* ── General ── */}
            <Group appearance="polished" title={regionalText("General", i18n.language)} delay={170} theme={theme}>
              <SettingRow
                icon="moon" iconColor={D.brand.secondary} iconBg={D.brand.secondaryLight}
                label={regionalText("Dark Mode", i18n.language)}
                sublabel={isDark ? 'A softer low-light appearance is on' : 'Use a softer appearance in low light'}
                rightElement={
                  <SettingsToggle
                    trackColor={{ false: theme.colors.border, true: D.brand.primary }}
                    thumbColor={D.inverse}
                    onValueChange={() => toggleTheme()}
                    value={isDark} />

                } />

              <SettingRow
                icon="language" iconColor={D.semantic.info} iconBg={D.semantic.infoLight}
                label={t('settings.language_telugu', regionalText('Language (Telugu)', i18n.language))}
                sublabel={t('settings.language_hint', regionalText('Switch the app between English and Telugu', i18n.language))}
                isLast
                rightElement={
                  <SettingsToggle
                    trackColor={{ false: theme.colors.border, true: theme.colors.primary }}
                    thumbColor={D.inverse}
                    onValueChange={(val) => { i18n.changeLanguage(val ? LOCAL_LANGUAGE : 'en'); }}
                    value={i18n.language === LOCAL_LANGUAGE} />

                } />

            </Group>

            {/* ── Security ── */}
            <Group appearance="polished" title={regionalText("Security", i18n.language)} delay={250} theme={theme}>
              <SettingRow
                icon="lock-closed" iconColor={D.semantic.info} iconBg={D.semantic.infoLight}
                label={regionalText("Change Password", i18n.language)}
                sublabel={regionalText("Update your login credentials securely", i18n.language)}
                isLast
                onPress={() => router.push('/change-password')}
                rightElement={chevron} />

            </Group>

            {/* ── Support ── */}
            <Group appearance="polished" title={regionalText("Support", i18n.language)} delay={330} theme={theme}>
              <SettingRow
                icon="help-buoy" iconColor={D.brand.primary} iconBg={D.brand.primaryLight}
                label={regionalText("Help Center", i18n.language)}
                sublabel={regionalText("Get help from our support team", i18n.language)}
                onPress={() => Linking.openURL('https://api.whatsapp.com/send?phone=917892654731&text=Hey%2C%20I%20have%20a%20problem%20in%20the%20app')}
                rightElement={chevron} />

              <SettingRow
                icon="shield-checkmark" iconColor={D.semantic.info} iconBg={D.semantic.infoLight}
                label={regionalText("Privacy Policy", i18n.language)}
                sublabel={regionalText("Learn how your information is protected", i18n.language)}
                onPress={() => Linking.openURL('https://schoolims.nexsyrus.com/privacy')}
                rightElement={chevron} />

              <SettingRow
                icon="megaphone-outline" iconColor={D.semantic.warning} iconBg={D.semantic.warningLight}
                label={regionalText("Why do we show Ads", i18n.language)}
                sublabel={regionalText("Understand our transparent advertising model", i18n.language)}
                onPress={() => (router as any).push('/why-ads')}
                rightElement={chevron} />

              <SettingRow
                icon="logo-whatsapp" iconColor={D.semantic.success} iconBg={D.semantic.successLight}
                label={regionalText("Contact Us", i18n.language)}
                sublabel={regionalText("Start a conversation on WhatsApp", i18n.language)}
                onPress={() => Linking.openURL('https://api.whatsapp.com/send?phone=917892654731&text=Hi%20there...')}
                rightElement={chevron} />

              <SettingRow
                icon="code-slash" iconColor={D.brand.primary} iconBg={D.brand.primaryLight}
                label={regionalText("Dev Contact", i18n.language)}
                sublabel={regionalText("Product and technical information", i18n.language)}
                isLast
                onPress={() => Linking.openURL('https://bhanureddy.nexsyrus.com')}
                rightElement={chevron} />

            </Group>

            {/* ── Danger Zone ── */}
            <Group appearance="polished" title={regionalText("Danger Zone", i18n.language)} delay={410} borderColor={D.semantic.dangerBorder} theme={theme}>
              <SettingRow
                icon="trash-outline" iconColor={D.semantic.danger} iconBg={D.semantic.dangerLight}
                label={regionalText("Delete Account", i18n.language)}
                sublabel={regionalText("Permanently remove this account", i18n.language)}
                labelColor={D.semantic.danger}
                isLast
                onPress={() =>
                  alertCompat(
                    'Delete Account',
                    'This is permanent and cannot be undone. Continue?',
                    [
                      { text: 'Cancel', style: 'cancel' },
                      { text: 'Delete', style: 'destructive', onPress: () => Linking.openURL('https://example.com/delete-account') }]

                  )
                }
                rightElement={redChevron} />

            </Group>

        </SettingsGrid>

                {/* ── Logout ── */}
        <View>
          <SettingsAction
            style={styles.logoutBtn}
            activeOpacity={0.8}
            onPress={() =>
              alertCompat('Logout', 'Are you sure?', [
                { text: 'Cancel', style: 'cancel' },
                {
                  text: 'Logout', style: 'destructive', onPress: async () => {
                    const AsyncStorage = (await import('@react-native-async-storage/async-storage')).default;
                    await AsyncStorage.removeItem('accounts_auto_login');
                    await signOut();
                    router.replace('/welcome');
                  }
                }]
              )
            }>

            <View style={styles.logoutIconWrap}>
              <Ionicons name="log-out-outline" size={18} color={D.semantic.danger} />
            </View>
            <Text style={styles.logoutText}>Log Out</Text>
          </SettingsAction>
        </View>

        {/* ── Version footer ── */}
        <View style={styles.footer}>
          <View style={styles.footerDot} />
          <Text style={styles.footerText}>{IS_REGIONAL ? APP_LABEL : 'Nexsyrus SchoolIMS'} · v{Constants.expoConfig?.version || '1.0.0'}</Text>
          <View style={styles.footerDot} />
        </View>

      </TourScrollView></TourTarget>

      <SettingsAccountSwitcherSheet visible={switcherOpen} onClose={closeSwitcher} />
    </View></TourTarget>);

}
