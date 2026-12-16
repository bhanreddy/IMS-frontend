import { APP_LABEL, IS_REGIONAL, LOCAL_LANGUAGE, appLanguage, parseSchoolId, type AppLanguage } from '@/src/config/appVariant';
import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Pressable,
  Text,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StatusBar,
  Switch,
  TextInput,
  Modal,
  Image,
  ActivityIndicator,
  useWindowDimensions,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Animated, {
  FadeInDown,
  FadeInUp,
  useReducedMotion,
} from 'react-native-reanimated';
import { useTranslation } from 'react-i18next';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from '@/src/hooks/useAuth';
import { useTheme } from '@/src/hooks/useTheme';
import { showAlert } from '@/src/components/CustomAlert';
import { AccessControlService } from '@/src/services/accessControlService';
import * as accountVault from '@/src/services/accountVault';
import type { VaultAccount } from '@/src/services/accountVault';
import { removeVaultedAccount } from '@/src/services/pushFanout';
import {
  getHomeRouteForRole,
  getVaultAccountSubtitle,
} from '@/src/utils/portalRoutes';
import { isStudentRole, isStaffPortalRole } from '@/src/utils/roleHelpers';
import { APP_LOGO } from '@/src/config/appLogo';
import { ManaEntryArt, ManaEntryBar } from '@/src/components/auth/ManaEntryChrome';
import { MANA_PALETTE as palette } from '@/src/constants/brandPalette';
import { LinearGradient } from 'expo-linear-gradient';
import { SCHOOL_CONFIG } from '@/src/constants/schoolConfig';
import * as Haptics from '@/src/utils/haptics';
import {
  isFingerprintEnabledForAccount,
  issueFingerprintTicket,
  verifyFingerprintForAccount,
} from '@/src/services/biometricService';
import {
  describeFingerprintFailure,
  getFingerprintPromptCopy,
} from '@/src/services/fingerprintGate';
import type { ValidatedUser } from '@/src/types/auth';
import { LoginFormDoodle } from '@/src/components/doodles/LoginFormDoodle';
import type { LoginFocusedField } from '@/src/components/doodles/doodleTypes';
import { useLoginDoodleState } from '@/src/hooks/useLoginDoodleState';
import LogoLoader from '../src/components/LogoLoader';
import AdminHeaderCard from '@/src/components/AdminHeaderCard';
import LanguageToggle from '@/src/components/LanguageToggle';

import { useLoginTheme } from '@/src/hooks/useLoginTheme';
import {
  FloatingInput,
  LoginAmbientBackground,
  LoginCardHeader,
  SignInButton,
} from '@/src/components/auth/LoginShared';

const FALLBACK_AVATAR = 'https://cdn-icons-png.flaticon.com/512/2922/2922506.png';

// ─── Unified Login Screen ─────────────────────────────────────────────────────
//
// A single login screen for every role. After a successful authentication the
// user is routed to their preferred dashboard by getHomeRouteForRole() — there
// is NO per-portal gate. Previously-used logins persist in the multi-account
// vault and are offered as one-tap "Continue as" rows (seamless switch, no
// password re-entry). The Accounts-department out-of-hours restriction is
// preserved via the access-request modal.

const UnifiedLoginScreen: React.FC = () => {
  const C = useLoginTheme();
  const styles = getStyles(C);
  const router = useRouter();
  const { t, i18n } = useTranslation();
  const { toggleTheme, theme, isDark } = useTheme();
  const [formError, setFormError] = useState('');
  const [accessSchoolId, setAccessSchoolId] = useState('');
  const emailInput = useRef<TextInput>(null);
  const passwordInput = useRef<TextInput>(null);
  const { user, loading: authLoading, signIn, switchAccount } = useAuth();
  const isLocalLang = appLanguage(i18n.language) === LOCAL_LANGUAGE;

  const setLanguage = async (language: AppLanguage) => {
    if ((language === LOCAL_LANGUAGE) === isLocalLang) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    await Promise.all([
      i18n.changeLanguage(language),
      AsyncStorage.setItem('appLanguage', language),
    ]);
  };

  const [loading, setLoading] = useState(false);
  const [loginMethod, setLoginMethod] = useState<'email' | 'qr'>('email');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [emailError, setEmailError] = useState('');
  const [passwordError, setPasswordError] = useState('');

  // ── Saved logins (multi-account vault) ─────────────────────────────────────
  const [savedAccounts, setSavedAccounts] = useState<VaultAccount[]>([]);
  const [switchingId, setSwitchingId] = useState<string | null>(null);
  // userIds of saved accounts that have fingerprint enabled on THIS device.
  // Only those rows get the fingerprint action — never a global "last user".
  const [fingerprintAccountIds, setFingerprintAccountIds] = useState<Set<string>>(
    () => new Set()
  );

  // ── Form-reactive doodle state ──────────────────────────────────────────────
  const reduceMotion = useReducedMotion();
  const motionEnabled = !reduceMotion;
  const { width: winW, height } = useWindowDimensions();
  const doodleSize = Math.min(Math.max(Math.round(winW * 0.24), 88), 124);
  const [focusedField, setFocusedField] = useState<LoginFocusedField>(null);
  const [loginResult, setLoginResult] = useState<'success' | 'error' | null>(null);
  const errorResetTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (errorResetTimer.current) clearTimeout(errorResetTimer.current);
  }, []);

  /** Brief "concerned + head shake" reaction, then back to field-reactive state. */
  const flagLoginError = useCallback(() => {
    setLoginResult('error');
    if (errorResetTimer.current) clearTimeout(errorResetTimer.current);
    errorResetTimer.current = setTimeout(() => setLoginResult(null), 1800);
  }, []);

  const doodleState = useLoginDoodleState({
    focusedField,
    showPassword,
    isSubmitting: loading || !!switchingId,
    loginResult,
  });

  // ── Accounts-department out-of-hours access request ────────────────────────
  const [showAccessModal, setShowAccessModal] = useState(false);
  const [accessReason, setAccessReason] = useState('');
  const [requestingAccess, setRequestingAccess] = useState(false);
  const [restrictedUserId, setRestrictedUserId] = useState<string | null>(null);

  // ── Load saved logins from the vault ───────────────────────────────────────
  const loadSavedAccounts = useCallback(async () => {
    try {
      const accts = await accountVault.listAccounts();
      setSavedAccounts(accts);

      // isFingerprintEnabledForAccount re-checks platform and role, so an
      // ineligible saved login can never light up the fingerprint action.
      const enabled = await Promise.all(
        accts.map(async (acct) =>
          (await isFingerprintEnabledForAccount({
            schoolId: acct.validatedUser.schoolId,
            userId: acct.userId,
            roleCode: acct.validatedUser?.role?.code,
          }))
            ? acct.userId
            : null
        )
      );
      setFingerprintAccountIds(new Set(enabled.filter((id): id is string => !!id)));
    } catch {
      // Vault read failures must never block the login form.
      setSavedAccounts([]);
      setFingerprintAccountIds(new Set());
    }
  }, []);

  useEffect(() => {
    loadSavedAccounts();
  }, [loadSavedAccounts]);

  // If a session is already live (or being restored), never show the form —
  // useAuthGuard routes the user to their dashboard.
  const busy = loading || !!switchingId;
  if ((authLoading && !busy) || user) {
    return (
      <View style={styles.loadingScreen}>
        <LogoLoader size={56} color={C.accent} />
      </View>
    );
  }

  // ── Route an authenticated user to their landing screen ────────────────────
  // Mirrors app/index.tsx's resolveTarget so a profile-less student/staff lands
  // on /no-profile in one hop (no dashboard flash before useAuthGuard corrects).
  const goToDashboard = (validatedUser: ValidatedUser) => {
    const roleCode = validatedUser.role?.code;
    if (isStudentRole(roleCode) && validatedUser.has_student_profile === false) {
      router.replace('/no-profile');
      return;
    }
    if (isStaffPortalRole(roleCode) && validatedUser.has_staff_profile === false) {
      router.replace('/no-profile');
      return;
    }
    router.replace(getHomeRouteForRole(roleCode));
  };

  // ── Restore a saved login (seamless, no password) ──────────────────────────
  // switchAccount applies the fingerprint gate itself, so a protected account
  // tapped through the normal row is still challenged before it is restored.
  const restoreSavedAccount = async (acct: VaultAccount) => {
    try {
      const res = await switchAccount(acct.userId);
      if (res.error || !res.session) {
        flagLoginError();
        showAlert({
          type: 'error',
          title: 'Could not continue',
          message:
            res.error ||
            'This saved login could not be restored. Please sign in again below.',
        });
        return;
      }
      setLoginResult('success');
      goToDashboard(res.session.validatedUser);
    } catch (err: any) {
      flagLoginError();
      showAlert({
        type: 'error',
        title: 'Could not continue',
        message: err?.message || 'Please sign in again below.',
      });
    }
  };

  // ── One-tap continue with a saved login ────────────────────────────────────
  const handleContinueAs = async (acct: VaultAccount) => {
    if (switchingId || loading) return;
    setSwitchingId(acct.userId);
    try {
      await restoreSavedAccount(acct);
    } finally {
      setSwitchingId(null);
    }
  };

  // ── Fingerprint sign-in for one specific saved login ───────────────────────
  // Scoped entirely to `acct`: the scan is verified against that account's own
  // opt-in record, and success restores that account and no other.
  const handleFingerprintContinue = async (acct: VaultAccount) => {
    if (switchingId || loading) return;
    setSwitchingId(acct.userId);
    try {
      const result = await verifyFingerprintForAccount(
        {
          schoolId: acct.validatedUser.schoolId,
          userId: acct.userId,
          roleCode: acct.validatedUser?.role?.code,
        },
        getFingerprintPromptCopy()
      );
      if (!result.success) {
        flagLoginError();
        // A cancelled or failed scan changes nothing: the saved logins stay,
        // and the password form below remains available.
        showAlert({
          type: 'error',
          title: t('fingerprint.login'),
          message: describeFingerprintFailure(result.reason),
        });
        await loadSavedAccounts();
        return;
      }
      // Hand the gate inside switchAccount a single-use pass so the user is
      // not asked to scan twice for the same tap.
      issueFingerprintTicket(acct.userId);
      await restoreSavedAccount(acct);
    } finally {
      setSwitchingId(null);
    }
  };

  // ── Remove a saved login from this device ──────────────────────────────────
  const handleRemoveSaved = async (acct: VaultAccount) => {
    if (switchingId || loading) return;
    try {
      await removeVaultedAccount(acct.userId);
    } catch {
      // best-effort — reload the list regardless
    }
    await loadSavedAccounts();
  };

  // ── Out-of-hours access request (Accounts department) ──────────────────────
  const handleRequestAccess = async () => {
    if (!restrictedUserId) return;
    const schoolId = IS_REGIONAL ? parseSchoolId(accessSchoolId) : null;
    if (IS_REGIONAL && !schoolId) {
      showAlert({ type: 'error', title: 'School ID required', message: 'Enter the school ID provided by your administrator.' });
      return;
    }
    setRequestingAccess(true);
    try {
      await AccessControlService.requestOutOfHoursAccess(restrictedUserId, 'accounts', accessReason, schoolId ?? undefined);
      showAlert({ type: 'success', title: 'Request Sent', message: 'Your request has been sent to the Admin for approval.' });
      setShowAccessModal(false);
      setAccessReason('');
    } catch (error: any) {
      showAlert({ type: 'error', title: 'Error', message: error.message || 'Failed to submit request' });
    } finally {
      setRequestingAccess(false);
    }
  };

  // ── Validate & sign in (any role) ──────────────────────────────────────────
  const handleLogin = async () => {
    if (loading || switchingId) return;
    setFormError('');
    const missingEmail = !email.trim();
    const missingPassword = !password;
    setEmailError(missingEmail ? t('manaEntry.emailRequired') : '');
    setPasswordError(missingPassword ? t('manaEntry.passwordRequired') : '');
    if (missingEmail || missingPassword) {
      (missingEmail ? emailInput : passwordInput).current?.focus();
      return;
    }

    setLoading(true);
    try {
      const response = await signIn(email.trim(), password);

      if (response.error || !response.session) {
        flagLoginError();
        if (IS_REGIONAL) setFormError(response.error || 'Invalid credentials');
        else showAlert({ type: 'error', title: 'Login Failed', message: response.error || 'Invalid credentials' });
        return;
      }

      // Success — brief celebratory doodle, then route to the signed-in role's
      // dashboard immediately (never delay navigation for the animation).
      setLoginResult('success');
      goToDashboard(response.session.validatedUser);
    } catch (err: any) {
      // Accounts department outside school hours — offer the access-request flow.
      if (err?.code === 'OUT_OF_HOURS_NO_ACCESS' && err.userId) {
        setRestrictedUserId(err.userId);
        const saved = savedAccounts.find(account => account.userId === err.userId);
        setAccessSchoolId(saved ? String(saved.validatedUser.schoolId) : '');
        setShowAccessModal(true);
      } else {
        flagLoginError();
        if (IS_REGIONAL) setFormError(err?.message || 'Invalid credentials');
        else showAlert({ type: 'error', title: 'Login Failed', message: err?.message || 'Invalid credentials' });
      }
    } finally {
      setLoading(false);
    }
  };

  // ─────────────────────────────────────────────────────────────────────────

  if (IS_REGIONAL) {
    const colors = theme.colors;
    const compact = height < 620;
    const wide = winW >= 900;
    return (
      <SafeAreaView style={[manaStyles.safe, { backgroundColor: colors.background }]}>
        <LinearGradient pointerEvents="none" colors={isDark ? [colors.background, '#182535'] : [palette.cream, palette.paper]} style={StyleSheet.absoluteFill} />
        <KeyboardAvoidingView style={manaStyles.safe} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView contentContainerStyle={manaStyles.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            <View style={[manaStyles.page, wide && manaStyles.widePage]}>
              <ManaEntryBar onBack={() => router.replace('/welcome')} />

              <View style={[manaStyles.workspace, compact && manaStyles.workspaceCompact, wide && manaStyles.workspaceWide]}>
                <View style={[manaStyles.form, compact && manaStyles.formCompact, wide && manaStyles.formWide, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                  <View style={manaStyles.formAccent} />
                  <View style={manaStyles.formHeading}>
                    <View style={manaStyles.headingCopy}>
                      <Text style={[manaStyles.eyebrow, { color: colors.primary }]}>{t('manaEntry.welcomeBack')}</Text>
                      <Text accessibilityRole="header" style={[manaStyles.title, winW < 360 && manaStyles.titleSmall, { color: colors.textStrong }]}>{t('manaEntry.signIn')}</Text>
                    </View>
                    {winW >= 360 && <View style={[manaStyles.formSeal, { borderColor: colors.border }]}>
                      <Image source={APP_LOGO} style={manaStyles.formLogo} resizeMode="contain" />
                    </View>}
                  </View>
                  <Text style={[manaStyles.subhead, { color: colors.textSecondary }]}>{t('manaEntry.loginDescription')}</Text>

                  <View style={manaStyles.fields}>
                    <View style={manaStyles.field}>
                      <Text style={[manaStyles.fieldLabel, { color: colors.text }]}>{t('emailAddress')}</Text>
                      <View style={[manaStyles.fieldInput, { backgroundColor: colors.card, borderColor: emailError ? colors.danger : focusedField === 'email' ? colors.primary : colors.border }]}>
                        <Ionicons name="mail-outline" size={20} color={focusedField === 'email' ? colors.primary : colors.textSecondary} />
                        <TextInput
                          ref={emailInput}
                          accessibilityLabel={t('emailAddress')}
                          style={[manaStyles.input, { color: colors.text }]}
                          placeholder="you@example.com"
                          placeholderTextColor={colors.textMuted}
                          keyboardType="email-address"
                          autoCapitalize="none"
                          autoCorrect={false}
                          autoComplete="email"
                          textContentType="username"
                          returnKeyType="next"
                          editable={!busy}
                          value={email}
                          onFocus={() => setFocusedField('email')}
                          onBlur={() => setFocusedField(null)}
                          onChangeText={value => { setEmail(value); setEmailError(''); setFormError(''); }}
                          onSubmitEditing={() => passwordInput.current?.focus()}
                        />
                      </View>
                      {emailError ? <Text accessibilityLiveRegion="polite" style={[manaStyles.error, { color: colors.danger }]}>{emailError}</Text> : null}
                    </View>

                    <View style={manaStyles.field}>
                      <Text style={[manaStyles.fieldLabel, { color: colors.text }]}>{t('password')}</Text>
                      <View style={[manaStyles.fieldInput, { backgroundColor: colors.card, borderColor: passwordError ? colors.danger : focusedField === 'password' ? colors.primary : colors.border }]}>
                        <Ionicons name="lock-closed-outline" size={20} color={focusedField === 'password' ? colors.primary : colors.textSecondary} />
                        <TextInput
                          ref={passwordInput}
                          accessibilityLabel={t('password')}
                          style={[manaStyles.input, { color: colors.text }]}
                          placeholder="••••••••"
                          placeholderTextColor={colors.textMuted}
                          secureTextEntry={!showPassword}
                          autoCapitalize="none"
                          autoCorrect={false}
                          autoComplete="current-password"
                          textContentType="password"
                          returnKeyType="go"
                          editable={!busy}
                          value={password}
                          onFocus={() => setFocusedField('password')}
                          onBlur={() => setFocusedField(null)}
                          onChangeText={value => { setPassword(value); setPasswordError(''); setFormError(''); }}
                          onSubmitEditing={handleLogin}
                        />
                        <Pressable accessibilityRole="button" accessibilityLabel={t(showPassword ? 'manaEntry.hidePassword' : 'manaEntry.showPassword')} style={manaStyles.iconButton} onPress={() => setShowPassword(value => !value)}>
                          <Ionicons name={showPassword ? 'eye-off-outline' : 'eye-outline'} size={21} color={colors.textSecondary} />
                        </Pressable>
                      </View>
                      {passwordError ? <Text accessibilityLiveRegion="polite" style={[manaStyles.error, { color: colors.danger }]}>{passwordError}</Text> : null}
                    </View>
                  </View>

                  {formError ? (
                    <Text accessibilityRole="alert" style={[manaStyles.formError, { color: colors.danger, backgroundColor: colors.alertBgDanger }]}>{formError}</Text>
                  ) : null}

                  <Pressable accessibilityRole="button" accessibilityLabel={t('manaEntry.signIn')} accessibilityState={{ busy: loading, disabled: busy }} disabled={busy} onPress={handleLogin} style={({ pressed }) => [manaStyles.submit, (pressed || busy) && manaStyles.dimmed]}>
                    {loading ? <ActivityIndicator color={palette.cream} /> : (
                      <>
                        <Text style={manaStyles.submitLabel}>{t('manaEntry.signIn')}</Text>
                        <View style={manaStyles.submitArrow}><Ionicons name="arrow-forward" size={21} color={palette.cream} /></View>
                      </>
                    )}
                  </Pressable>

                  <Pressable accessibilityRole="button" accessibilityLabel={t('manaEntry.qrTitle')} disabled={busy} onPress={() => router.push('/qr-login')} style={({ pressed }) => [manaStyles.qr, { borderColor: colors.border }, (pressed || busy) && manaStyles.dimmed]}>
                    <View style={[manaStyles.qrIcon, { backgroundColor: colors.card }]}><Ionicons name="qr-code-outline" size={22} color={colors.navIconActive} /></View>
                    <View style={manaStyles.accountName}>
                      <Text style={[manaStyles.fieldLabel, { color: colors.text }]}>{t('manaEntry.qrTitle')}</Text>
                      <Text style={[manaStyles.qrDetail, { color: colors.textSecondary }]}>{t('manaEntry.qrDetail')}</Text>
                    </View>
                    <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
                  </Pressable>

                  <Pressable accessibilityRole="link" disabled={busy} onPress={() => router.push('/forgot-password')} style={manaStyles.helpLink}>
                    <Text style={[manaStyles.linkLabel, { color: colors.navIconActive }]}>{t('forgotPassword')}</Text>
                  </Pressable>

                  {savedAccounts.length > 0 && (
                    <View style={[manaStyles.saved, { borderColor: colors.border, backgroundColor: colors.card }]}>
                      <Text style={[manaStyles.fieldLabel, { color: colors.text }]}>{t('manaEntry.continueAs')}</Text>
                      {savedAccounts.map(acct => (
                        <View key={acct.userId} style={manaStyles.savedRow}>
                          <Pressable accessibilityRole="button" disabled={busy} onPress={() => handleContinueAs(acct)} style={manaStyles.account}>
                            {acct.photoUrl ? (
                              <Image source={{ uri: acct.photoUrl }} style={manaStyles.avatar} />
                            ) : (
                              <View style={[manaStyles.avatar, manaStyles.center, { backgroundColor: colors.navPill }]}>
                                <Text style={{ color: colors.navIconActive, fontWeight: '800' }}>{acct.displayName?.trim().charAt(0).toUpperCase() || 'M'}</Text>
                              </View>
                            )}
                            <View style={manaStyles.accountName}>
                              <Text numberOfLines={1} style={[manaStyles.fieldLabel, { color: colors.text }]}>{acct.displayName || t('manaEntry.account')}</Text>
                              <Text numberOfLines={1} style={{ color: colors.textSecondary, fontSize: 12 }}>{getVaultAccountSubtitle(acct)}</Text>
                            </View>
                          </Pressable>
                          {switchingId === acct.userId ? <ActivityIndicator color={colors.primary} /> : (
                            <>
                              {fingerprintAccountIds.has(acct.userId) && (
                                <Pressable accessibilityRole="button" accessibilityLabel={t('fingerprint.signInWith')} disabled={busy} style={manaStyles.iconButton} onPress={() => handleFingerprintContinue(acct)}>
                                  <Ionicons name="finger-print-outline" size={22} color={colors.primary} />
                                </Pressable>
                              )}
                              <Pressable accessibilityRole="button" accessibilityLabel={t('manaEntry.removeAccount')} disabled={busy} style={manaStyles.iconButton} onPress={() => handleRemoveSaved(acct)}>
                                <Ionicons name="close" size={19} color={colors.textSecondary} />
                              </Pressable>
                            </>
                          )}
                        </View>
                      ))}
                    </View>
                  )}
                </View>
                {wide && (
                  <View accessible={false} importantForAccessibility="no-hide-descendants" style={manaStyles.stage}>
                    <LinearGradient colors={[palette.navy, '#243E55']} style={StyleSheet.absoluteFill} />
                    <View style={manaStyles.stageFrame} />
                    <View style={manaStyles.stageCopy}>
                      <Text style={manaStyles.stageKicker}>{APP_LABEL.toUpperCase()} · NEXSYRUS</Text>
                      <Text style={manaStyles.stageTitle}>{t('manaEntry.loginStory')}</Text>
                      <Text style={manaStyles.stageDescription}>{t('manaEntry.loginStoryDetail')}</Text>
                    </View>
                    <View pointerEvents="none" style={manaStyles.stageIllustration}><ManaEntryArt /></View>
                  </View>
                )}
              </View>
              <View style={manaStyles.footer}>
                <View style={[manaStyles.footerLine, { backgroundColor: colors.border }]} />
                <Text style={[manaStyles.footerText, { color: colors.textSecondary }]}>{APP_LABEL.toUpperCase()} · NEXSYRUS</Text>
                <View style={[manaStyles.footerLine, { backgroundColor: colors.border }]} />
              </View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>

        <Modal transparent animationType="fade" visible={showAccessModal} onRequestClose={() => setShowAccessModal(false)}>
          <View style={manaStyles.scrim}>
            <View style={[manaStyles.accessCard, { backgroundColor: colors.surface }]}>
              <Text accessibilityRole="header" style={[manaStyles.accessTitle, { color: colors.text }]}>Request access</Text>
              <Text style={{ color: colors.textSecondary }}>Sign-in is restricted outside school hours. You can ask your administrator for temporary access.</Text>
              <TextInput accessibilityLabel="School ID" placeholder="School ID" placeholderTextColor={colors.textMuted} value={accessSchoolId} onChangeText={setAccessSchoolId} keyboardType="number-pad" style={[manaStyles.accessInput, { color: colors.text, borderColor: colors.border }]} />
              <TextInput accessibilityLabel="Reason for access" placeholder="Reason for access (optional)" placeholderTextColor={colors.textMuted} value={accessReason} onChangeText={setAccessReason} multiline style={[manaStyles.accessInput, { color: colors.text, borderColor: colors.border }]} />
              <Pressable accessibilityRole="button" disabled={requestingAccess} onPress={handleRequestAccess} style={manaStyles.submit}>
                {requestingAccess ? <ActivityIndicator color={palette.cream} /> : <Text style={manaStyles.submitLabel}>Request access</Text>}
              </Pressable>
              <Pressable accessibilityRole="button" onPress={() => setShowAccessModal(false)} style={manaStyles.inlineLink}>
                <Text style={[manaStyles.linkLabel, { color: colors.navIconActive }]}>{t('common.cancel', 'Cancel')}</Text>
              </Pressable>
            </View>
          </View>
        </Modal>
      </SafeAreaView>
    );
  }

  return (
    <View style={styles.root}>
      <LoginAmbientBackground />
      <StatusBar barStyle={C.isDark ? "light-content" : "dark-content"} />

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1, backgroundColor: 'transparent' }}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          bounces={false}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.shell}>
            <SafeAreaView edges={['top']} style={styles.topArea}>
              <View style={styles.topBar}>
                {/* Left — Te / En */}
                <LanguageToggle
                  language={isLocalLang ? LOCAL_LANGUAGE : 'en'}
                  onLanguageChange={setLanguage}
                  darkBackground={C.isDark}
                  trackColor={C.isDark ? 'rgba(116,101,184,0.24)' : 'rgba(124,107,184,0.12)'}
                  borderColor={C.isDark ? 'rgba(222,216,255,0.30)' : 'rgba(107,47,160,0.18)'}
                  activeBackgroundColor={C.accent}
                  activeLabelColor="#FFFFFF"
                  inactiveLabelColor={C.isDark ? '#E9E5FF' : C.inkSoft}
                />

                {/* Center — school brand */}
                <View style={styles.brandChip}>
                  <View style={styles.brandLogoWrap}>
                    <Image source={SCHOOL_CONFIG.logo} style={styles.brandLogo} />
                  </View>
                  <View style={styles.brandCopy}>
                    <Text style={styles.brandName} numberOfLines={1}>
                      {SCHOOL_CONFIG.name.split(/\s+/).slice(0, 2).join(' ')}
                    </Text>
                    <Text style={styles.brandTag} numberOfLines={1}>
                      {SCHOOL_CONFIG.tagline}
                    </Text>
                  </View>
                </View>

                {/* Right — theme */}
                <View style={styles.themeToggle}>
                  <Ionicons
                    name={C.isDark ? 'moon' : 'sunny'}
                    size={14}
                    color={C.accent}
                  />
                  <Switch
                    value={C.isDark}
                    onValueChange={toggleTheme}
                    thumbColor="#FFFFFF"
                    trackColor={{
                      false: 'rgba(107,47,160,0.22)',
                      true: C.accentDark,
                    }}
                    style={styles.themeSwitch}
                  />
                </View>
              </View>

              <View style={styles.headerWrap}>
                <AdminHeaderCard
                  variant="login"
                  portalBadge="SIGN IN"
                  tagline="One login for every portal"
                />
              </View>
            </SafeAreaView>

            {/* ── FORM BODY ────────────────────────────────────────────────── */}
            <View style={styles.body}>

            {/* Saved logins (multi-account) */}
            {savedAccounts.length > 0 && (
              <Animated.View
                entering={FadeInUp.delay(60).duration(500)}
                style={styles.savedCard}
              >
                <Text style={styles.savedTitle}>Continue as</Text>
                {savedAccounts.map((acct, idx) => {
                  const busy = switchingId === acct.userId;
                  return (
                    <View key={acct.userId}>
                      {idx > 0 && <View style={styles.savedDivider} />}
                      <TouchableOpacity
                        style={styles.savedRow}
                        activeOpacity={0.7}
                        disabled={!!switchingId || loading}
                        onPress={() => handleContinueAs(acct)}
                      >
                        <View style={styles.savedAvatarRing}>
                          <Image
                            source={{ uri: acct.photoUrl || FALLBACK_AVATAR }}
                            style={styles.savedAvatar}
                          />
                        </View>
                        <View style={styles.savedMeta}>
                          <Text style={styles.savedName} numberOfLines={1}>
                            {acct.displayName || 'Account'}
                          </Text>
                          <Text style={styles.savedSub} numberOfLines={1}>
                            {getVaultAccountSubtitle(acct)}
                          </Text>
                        </View>
                        {busy ? (
                          <ActivityIndicator size="small" color={C.accent} />
                        ) : (
                          <View style={styles.savedRight}>
                            {fingerprintAccountIds.has(acct.userId) && (
                              <TouchableOpacity
                                style={styles.savedFingerprintBtn}
                                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                                disabled={!!switchingId || loading}
                                onPress={() => handleFingerprintContinue(acct)}
                                accessibilityRole="button"
                                accessibilityLabel={t('fingerprint.signInWith')}
                              >
                                <Ionicons name="finger-print" size={17} color={C.accent} />
                              </TouchableOpacity>
                            )}
                            <Ionicons name="chevron-forward" size={18} color={C.inkGhost} />
                            <TouchableOpacity
                              style={styles.savedRemoveBtn}
                              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                              disabled={!!switchingId || loading}
                              onPress={() => handleRemoveSaved(acct)}
                            >
                              <Ionicons name="close" size={15} color={C.inkGhost} />
                            </TouchableOpacity>
                          </View>
                        )}
                      </TouchableOpacity>
                    </View>
                  );
                })}
              </Animated.View>
            )}

            {/* Form-reactive mascot — decorative, sits on the card's top edge.
                zIndex keeps its overlapping feet above the card; pointerEvents
                none means it can never block the form. No `entering` — must
                stay visible even where layout animations are unsupported. */}
            <View
              pointerEvents="none"
              style={{
                alignItems: 'center',
                zIndex: 2,
                marginBottom: -Math.round(doodleSize * 0.13),
              }}
            >
              <LoginFormDoodle
                state={doodleState}
                size={doodleSize}
                primaryColor={C.accent}
                primaryDarkColor={C.accentDark}
                motionEnabled={motionEnabled}
              />
            </View>

            {/* Form card */}
            <Animated.View
              entering={FadeInUp.delay(100).duration(600).springify()}
              style={styles.card}
            >
              <LoginCardHeader
                portalBadge="SECURE LOGIN"
                tagline="Login To your School"
                title={
                  savedAccounts.length > 0
                    ? 'Use another account'
                    : (t('welcomeBack') || 'Welcome back')
                }
                subtitle={
                  loginMethod === 'qr'
                    ? (t('qrLogin.subtitle', 'Scan your school-issued login card') as string)
                    : (t('signInToContinue') || 'Sign in to continue')
                }
                icon="shield-checkmark-outline"
              />

              <View style={styles.loginMethodRow}>
                <TouchableOpacity
                  accessibilityRole="tab"
                  accessibilityState={{ selected: loginMethod === 'email' }}
                  onPress={() => setLoginMethod('email')}
                  style={[styles.loginMethodTab, loginMethod === 'email' && styles.loginMethodTabActive]}
                >
                  <Text style={[styles.loginMethodText, loginMethod === 'email' && styles.loginMethodTextActive]}>
                    {t('qrLogin.emailLogin', 'Email Login')}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  accessibilityRole="tab"
                  accessibilityState={{ selected: loginMethod === 'qr' }}
                  disabled={loading || !!switchingId}
                  onPress={() => {
                    setLoginMethod('qr');
                    router.push('/qr-login' as never);
                  }}
                  style={[styles.loginMethodTab, loginMethod === 'qr' && styles.loginMethodTabActive]}
                >
                  <Text style={[styles.loginMethodText, loginMethod === 'qr' && styles.loginMethodTextActive]}>
                    {t('qrLogin.qrLogin', 'QR Login')}
                  </Text>
                </TouchableOpacity>
              </View>

              {loginMethod === 'email' ? <>
              {/* Email */}
              <View style={styles.fieldGap}>
                <FloatingInput
                  label={t('emailAddress') || 'Email Address'}
                  value={email}
                  onChangeText={(v) => { setEmail(v); setEmailError(''); }}
                  icon="mail-outline"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  textContentType="username"
                  autoComplete="email"
                  hasError={!!emailError}
                  errorText={emailError}
                  delay={200}
                  onFocus={() => setFocusedField('email')}
                  onBlur={() => setFocusedField((f) => (f === 'email' ? null : f))}
                />
              </View>

              {/* Password */}
              <View style={styles.fieldGap}>
                <FloatingInput
                  label={t('password') || 'Password'}
                  value={password}
                  onChangeText={(v) => { setPassword(v); setPasswordError(''); }}
                  icon="lock-closed-outline"
                  secureTextEntry={!showPassword}
                  textContentType="password"
                  autoComplete="current-password"
                  hasError={!!passwordError}
                  errorText={passwordError}
                  delay={280}
                  onFocus={() => setFocusedField('password')}
                  onBlur={() => setFocusedField((f) => (f === 'password' ? null : f))}
                  rightAction={
                    <TouchableOpacity
                      onPress={() => setShowPassword(!showPassword)}
                      hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                      accessibilityRole="button"
                      accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                    >
                      <Ionicons
                        name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                        size={19}
                        color={C.inkSoft}
                      />
                    </TouchableOpacity>
                  }
                />
              </View>

              {/* Forgot password */}
              <Animated.View
                entering={FadeInDown.delay(360).duration(500)}
                style={styles.forgotRow}
              >
                <TouchableOpacity
                  disabled={loading || !!switchingId}
                  onPress={() => router.push('/forgot-password')}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Text style={styles.forgotText}>
                    {t('forgotPassword') || 'Forgot password?'}
                  </Text>
                </TouchableOpacity>
              </Animated.View>

              {/* Sign in button */}
              <View style={styles.btnWrap}>
                <SignInButton
                  onPress={handleLogin}
                  loading={loading}
                  label={t('signIn') || 'Sign In'}
                />
              </View>

              <View style={styles.qrDividerRow}>
                <View style={styles.qrDivider} />
                <Text style={styles.qrDividerText}>{t('qrLogin.or', 'OR')}</Text>
                <View style={styles.qrDivider} />
              </View>
              </> : null}
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel={t('qrLogin.scanCta', 'Scan QR to Login')}
                disabled={loading || !!switchingId}
                onPress={() => router.push('/qr-login' as never)}
                style={styles.qrLoginButton}
              >
                <View style={styles.qrLoginIcon}><Ionicons name="scan-outline" size={21} color={C.accent} /></View>
                <View style={styles.qrLoginCopy}>
                  <Text style={styles.qrLoginTitle}>{t('qrLogin.scanCta', 'Scan QR to Login')}</Text>
                  <Text style={styles.qrLoginSubtitle}>{t('qrLogin.scanHint', 'Quick and secure access with your private school card')}</Text>
                </View>
                <Ionicons name="chevron-forward" size={19} color={C.inkSoft} />
              </TouchableOpacity>

              {/* Trust strip */}
              <Animated.View
                entering={FadeInUp.delay(600).duration(500)}
                style={styles.trustStrip}
              >
                <View style={styles.trustItem}>
                  <Ionicons name="lock-closed" size={12} color={C.accent} />
                  <Text style={styles.trustText}>256-bit encrypted</Text>
                </View>
                <View style={styles.trustItem}>
                  <Ionicons name="shield-outline" size={12} color={C.accent} />
                  <Text style={styles.trustText}>Secure login</Text>
                </View>
                <View style={styles.trustItem}>
                  <Ionicons name="server-outline" size={12} color={C.accent} />
                  <Text style={styles.trustText}>Data protected</Text>
                </View>
              </Animated.View>
            </Animated.View>

            {/* Help row */}
            <Animated.View
              entering={FadeInUp.delay(700).duration(500)}
              style={styles.helpRow}
            >
              <Ionicons name="help-circle-outline" size={14} color={C.inkGhost} />
              <Text style={styles.helpText}>
                Having trouble?{' '}
                <Text style={styles.helpLink}>Contact your school admin</Text>
              </Text>
            </Animated.View>

            {/* Footer */}
            <Animated.View
              entering={FadeInUp.delay(800).duration(400)}
              style={styles.footer}
            >
              <View style={styles.footerDivider} />
              <Text style={styles.footerText}>
                Powered by{' '}
                <Text style={styles.footerBrand}>NexSyrus</Text>
              </Text>
            </Animated.View>

            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Access Restricted Modal (Accounts department, out of hours) */}
      <Modal visible={showAccessModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <TouchableOpacity style={styles.modalBackdrop} onPress={() => setShowAccessModal(false)} activeOpacity={1} />
          <Animated.View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <View style={styles.iconCircle}>
                <Ionicons name="lock-closed" size={32} color={C.error} />
              </View>
              <Text style={styles.modalTitle}>Access Restricted</Text>
              <Text style={styles.modalSubtitle}>
                The Accounts portal is restricted to school hours. You need administrator approval to log in.
              </Text>
            </View>

            <View style={styles.modalBody}>
              <Text style={styles.inputLabel}>Reason for access (optional)</Text>
              <TextInput
                style={[styles.reasonInput, { color: C.ink }]}
                placeholder="Why do you need access outside hours?"
                placeholderTextColor={C.inkSoft}
                value={accessReason}
                onChangeText={setAccessReason}
                multiline
                numberOfLines={3}
                textAlignVertical="top"
              />
            </View>

            <View style={styles.modalFooter}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setShowAccessModal(false)}>
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <SignInButton
                onPress={handleRequestAccess}
                loading={requestingAccess}
                label="Request Access"
              />
            </View>
          </Animated.View>
        </View>
      </Modal>
    </View>
  );
};

export default UnifiedLoginScreen;

// ─── Stylesheet ───────────────────────────────────────────────────────────────

const getStyles = (C: ReturnType<typeof useLoginTheme>) => StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: C.bg,
  },
  loadingScreen: {
    flex: 1,
    backgroundColor: C.bg,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollContent: {
    flexGrow: 1,
    ...Platform.select({
      web: {
        justifyContent: 'center',
        minHeight: '100%',
        paddingVertical: 28,
      } as any,
    }),
  },
  shell: {
    flex: 1,
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingTop: Platform.OS === 'web' ? 8 : 12,
    paddingBottom: 36,
  },
  topArea: {
    width: '100%',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 10,
    paddingHorizontal: 2,
    minHeight: 40,
  },
  brandChip: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 999,
    backgroundColor: C.isDark ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.72)',
    borderWidth: 1,
    borderColor: C.isDark ? 'rgba(255,255,255,0.08)' : 'rgba(107,47,160,0.10)',
  },
  brandLogoWrap: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: C.isDark ? 'rgba(240,152,34,0.45)' : 'rgba(240,152,34,0.35)',
  },
  brandLogo: {
    width: 16,
    height: 16,
    resizeMode: 'contain',
  },
  brandCopy: {
    flexShrink: 1,
    minWidth: 0,
    gap: 1,
  },
  brandName: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.2,
    color: C.ink,
  },
  brandTag: {
    fontSize: 9,
    fontWeight: '600',
    color: C.accent,
    opacity: 0.9,
  },
  themeToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 34,
    paddingLeft: 8,
    paddingRight: 2,
    borderRadius: 999,
    backgroundColor: C.isDark ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.78)',
    borderWidth: 1,
    borderColor: C.isDark ? 'rgba(255,255,255,0.08)' : 'rgba(107,47,160,0.10)',
    flexShrink: 0,
  },
  themeSwitch: {
    transform: [{ scale: 0.72 }],
  },

  headerWrap: {
    paddingBottom: 12,
    width: '100%',
    ...Platform.select({
      web: { alignItems: 'center' } as any,
    }),
  },

  // ── Body ──────────────────────────────────────────────────────────────────
  body: {
    width: '100%',
    paddingBottom: 28,
  },

  // ── Saved logins card ─────────────────────────────────────────────────────
  savedCard: {
    backgroundColor: C.surface,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 8,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: C.isDark ? 'rgba(255,255,255,0.08)' : C.borderNeutral,
    ...C.shadow.md,
    shadowColor: C.isDark ? '#000000' : C.shadow.color,
    ...Platform.select({
      web: {
        boxShadow: C.isDark
          ? '0 16px 34px rgba(0,0,0,0.44)'
          : '0 12px 30px rgba(107,47,160,0.10)',
      } as any,
    }),
  },
  savedTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: C.inkSoft,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    marginTop: 8,
    marginBottom: 4,
  },
  savedDivider: {
    height: 1,
    backgroundColor: C.isDark ? 'rgba(255,255,255,0.06)' : C.borderNeutral,
    opacity: 0.7,
  },
  savedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
  },
  savedAvatarRing: {
    width: 46,
    height: 46,
    borderRadius: 23,
    marginRight: 12,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: C.surfaceAlt,
  },
  savedAvatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: C.borderNeutral,
  },
  savedMeta: {
    flex: 1,
  },
  savedName: {
    fontSize: 15,
    fontWeight: '700',
    color: C.ink,
  },
  savedSub: {
    fontSize: 12.5,
    color: C.inkSoft,
    fontWeight: '500',
    marginTop: 2,
  },
  savedRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  savedRemoveBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: C.isDark ? 'rgba(255,255,255,0.05)' : C.surfaceAlt,
  },
  savedFingerprintBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: C.isDark ? 'rgba(255,255,255,0.12)' : 'rgba(107,47,160,0.16)',
    backgroundColor: C.isDark ? 'rgba(255,255,255,0.05)' : C.surfaceAlt,
  },

  // ── Form Card ─────────────────────────────────────────────────────────────
  card: {
    backgroundColor: C.surface,
    borderRadius: 24,
    padding: 24,
    paddingTop: 20,
    borderWidth: 1,
    borderColor: C.isDark ? 'rgba(255,255,255,0.08)' : C.borderNeutral,
    overflow: 'hidden',
    ...C.shadow.lg,
    shadowColor: C.isDark ? '#000000' : C.shadow.color,
    ...Platform.select({
      web: {
        width: '100%',
        boxShadow: C.isDark
          ? '0 24px 52px rgba(0,0,0,0.48), 0 0 0 1px rgba(255,255,255,0.05)'
          : '0 18px 44px rgba(107,47,160,0.12)',
      } as any,
    }),
  },

  // ── Input ─────────────────────────────────────────────────────────────────
  fieldGap: {
    marginBottom: 16,
  },

  // ── Forgot row ────────────────────────────────────────────────────────────
  forgotRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    marginBottom: 28,
    marginTop: 4,
  },
  forgotText: {
    fontSize: 13,
    fontWeight: '600',
    color: C.accent,
  },

  // ── Sign In Button ────────────────────────────────────────────────────────
  btnWrap: {
    marginBottom: 16,
  },
  loginMethodRow: {
    flexDirection: 'row',
    backgroundColor: C.isDark ? 'rgba(255,255,255,0.06)' : 'rgba(107,47,160,0.06)',
    borderRadius: 14,
    padding: 4,
    marginBottom: 16,
  },
  loginMethodTab: {
    flex: 1,
    minHeight: 40,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loginMethodTabActive: {
    backgroundColor: C.isDark ? 'rgba(181,126,220,0.22)' : '#FFFFFF',
    ...Platform.select({
      ios: { shadowColor: '#5B21B6', shadowOpacity: 0.08, shadowRadius: 8, shadowOffset: { width: 0, height: 2 } },
      android: { elevation: 1 },
      default: {},
    }),
  },
  loginMethodText: {
    color: C.inkSoft,
    fontSize: 13,
    fontWeight: '700',
  },
  loginMethodTextActive: {
    color: C.ink,
    fontWeight: '800',
  },
  qrDividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 14,
  },
  qrDivider: {
    height: 1,
    flex: 1,
    backgroundColor: C.isDark ? 'rgba(255,255,255,0.09)' : C.borderNeutral,
  },
  qrDividerText: {
    color: C.inkSoft,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.5,
  },
  qrLoginButton: {
    minHeight: 58,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 13,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: C.isDark ? 'rgba(181,126,220,0.28)' : 'rgba(107,47,160,0.20)',
    backgroundColor: C.isDark ? 'rgba(181,126,220,0.08)' : 'rgba(107,47,160,0.045)',
    marginBottom: 18,
  },
  qrLoginIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.isDark ? 'rgba(181,126,220,0.15)' : 'rgba(107,47,160,0.10)',
  },
  qrLoginCopy: { flex: 1, marginLeft: 11 },
  qrLoginTitle: { color: C.ink, fontSize: 14, fontWeight: '800' },
  qrLoginSubtitle: { color: C.inkSoft, fontSize: 11, marginTop: 2 },

  // ── Trust strip ───────────────────────────────────────────────────────────
  trustStrip: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  trustItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: C.isDark ? 'rgba(255,255,255,0.07)' : 'rgba(107,47,160,0.10)',
    backgroundColor: C.isDark ? 'rgba(255,255,255,0.04)' : 'rgba(107,47,160,0.05)',
  },
  trustText: {
    fontSize: 11,
    color: C.inkSoft,
    fontWeight: '700',
    letterSpacing: 0.2,
  },

  // ── Help + Footer ─────────────────────────────────────────────────────────
  helpRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    marginTop: 20,
    marginBottom: 8,
  },
  helpText: {
    fontSize: 12,
    color: C.inkGhost,
    fontWeight: '400',
  },
  helpLink: {
    color: C.accent,
    fontWeight: '600',
  },
  footer: {
    alignItems: 'center',
    paddingTop: 8,
    paddingBottom: 4,
  },
  footerDivider: {
    width: 36,
    height: 1,
    backgroundColor: C.borderNeutral,
    marginBottom: 10,
  },
  footerText: {
    fontSize: 11,
    color: C.inkGhost,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    fontWeight: '400',
  },
  footerBrand: {
    fontWeight: '700',
    color: C.inkSoft,
    letterSpacing: 1.2,
  },

  // ── Access-restricted modal ───────────────────────────────────────────────
  modalOverlay: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.6)', justifyContent: 'flex-end' },
  modalBackdrop: { ...StyleSheet.absoluteFillObject },
  modalContent: { backgroundColor: C.surface, borderTopLeftRadius: 32, borderTopRightRadius: 32, padding: 24, paddingBottom: Platform.OS === 'ios' ? 40 : 24 },
  modalHeader: { alignItems: 'center', marginBottom: 24 },
  iconCircle: { width: 64, height: 64, borderRadius: 32, backgroundColor: 'rgba(217, 119, 6, 0.1)', justifyContent: 'center', alignItems: 'center', marginBottom: 16 },
  modalTitle: { fontSize: 22, fontWeight: '800', color: C.ink, marginBottom: 8 },
  modalSubtitle: { fontSize: 14, color: C.inkSoft, textAlign: 'center', lineHeight: 20, paddingHorizontal: 16 },
  modalBody: { marginBottom: 24 },
  inputLabel: { fontSize: 13, fontWeight: '600', color: C.inkMid, marginBottom: 8 },
  reasonInput: { backgroundColor: C.surfaceAlt, borderWidth: 1, borderColor: C.borderNeutral, borderRadius: 16, padding: 16, fontSize: 15, color: C.ink, minHeight: 100 },
  modalFooter: { flexDirection: 'row', alignItems: 'center' },
  cancelBtn: { flex: 1, paddingVertical: 16, borderRadius: 16, backgroundColor: C.surfaceAlt, alignItems: 'center', marginRight: 12 },
  cancelBtnText: { color: C.inkSoft, fontSize: 15, fontWeight: '600' },
});

const manaStyles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { flexGrow: 1 },
  page: { alignSelf: 'center', width: '100%', maxWidth: 520, paddingHorizontal: 16, paddingBottom: 24 },
  widePage: { maxWidth: 1140, paddingHorizontal: 36, paddingTop: 10 },
  loadingScreen: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  workspace: { marginTop: 24 },
  workspaceCompact: { marginTop: 4 },
  workspaceWide: { flexDirection: 'row', alignItems: 'stretch', gap: 24, marginTop: 38 },
  stage: { flex: 1, minHeight: 530, backgroundColor: palette.navy, borderRadius: 32, borderTopRightRadius: 100, overflow: 'hidden' },
  stageFrame: { position: 'absolute', top: 12, bottom: 12, left: 12, right: 12, borderWidth: 1, borderColor: '#FFFCF71A', borderRadius: 23, borderTopRightRadius: 90 },
  stageCopy: { paddingHorizontal: 36, paddingTop: 37, gap: 14 },
  stageKicker: { color: palette.gold, fontSize: 9, fontWeight: '700', letterSpacing: 1.8 },
  stageTitle: { color: palette.cream, fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif', fontSize: 44, letterSpacing: -1.2 },
  stageDescription: { color: '#D7E0E7', fontSize: 14 },
  stageIllustration: { position: 'absolute', bottom: 0, width: '100%', height: 340 },
  form: { borderWidth: 1, borderRadius: 28, paddingHorizontal: 24, paddingTop: 26, paddingBottom: 14, overflow: 'hidden', shadowColor: palette.navy, shadowOpacity: 0.05, shadowRadius: 30, shadowOffset: { width: 0, height: 12 } },
  formCompact: { paddingHorizontal: 18, paddingTop: 18 },
  formWide: { flex: 1, paddingHorizontal: 36, paddingTop: 32, paddingBottom: 20, borderRadius: 32 },
  formAccent: { position: 'absolute', top: 0, left: 28, width: 56, height: 3, backgroundColor: palette.brick, borderBottomLeftRadius: 3, borderBottomRightRadius: 3 },
  formHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  headingCopy: { flex: 1 },
  eyebrow: { fontSize: 9, letterSpacing: 1.6, fontWeight: '800', marginBottom: 6 },
  title: { fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif', fontSize: 38, fontWeight: '400', letterSpacing: -1.3 },
  titleSmall: { fontSize: 32, letterSpacing: -0.7 },
  formSeal: { width: 54, height: 54, borderRadius: 18, borderWidth: 1, backgroundColor: palette.cream, alignItems: 'center', justifyContent: 'center' },
  formLogo: { width: 48, height: 48 },
  subhead: { marginTop: 10, marginBottom: 17, lineHeight: 21, fontSize: 13 },
  fields: { gap: 14, marginTop: 2 },
  field: { gap: 5 },
  fieldLabel: { fontSize: 12, fontWeight: '700' },
  fieldInput: { minHeight: 51, borderWidth: 1, borderRadius: 14, paddingLeft: 13, flexDirection: 'row', alignItems: 'center', gap: 8 },
  input: { flex: 1, minWidth: 0, minHeight: 48, fontSize: 16, paddingRight: 9 },
  inlineLink: { minHeight: 32, justifyContent: 'center' },
  helpLink: { minHeight: 44, alignSelf: 'center', justifyContent: 'center', paddingHorizontal: 10 },
  linkLabel: { fontSize: 12, fontWeight: '800' },
  iconButton: { width: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  error: { fontSize: 12 },
  formError: { marginTop: 9, borderRadius: 9, padding: 10, fontSize: 13, lineHeight: 18 },
  submit: { minHeight: 58, marginTop: 20, borderRadius: 16, paddingLeft: 22, paddingRight: 10, backgroundColor: palette.deepRed, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 13 },
  submitArrow: { position: 'absolute', right: 10, width: 36, height: 36, borderRadius: 11, backgroundColor: '#FFFFFF14', alignItems: 'center', justifyContent: 'center' },
  submitLabel: { color: palette.cream, fontSize: 17, fontWeight: '700' },
  dimmed: { opacity: 0.74 },
  qr: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 18, paddingVertical: 12, borderTopWidth: 1 },
  qrIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 14, marginTop: 28, marginBottom: 10 },
  footerLine: { width: 24, height: 1 },
  footerText: { fontSize: 9, letterSpacing: 1.6, fontWeight: '600' },
  qrDetail: { fontSize: 12, lineHeight: 17, marginTop: 2 },
  saved: { padding: 10, borderWidth: 1, borderRadius: 14, gap: 5 },
  savedRow: { flexDirection: 'row', alignItems: 'center' },
  account: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 9, minHeight: 46 },
  accountName: { flex: 1, minWidth: 0 },
  avatar: { height: 33, width: 33, borderRadius: 17 },
  center: { alignItems: 'center', justifyContent: 'center' },
  scrim: { flex: 1, padding: 20, backgroundColor: '#111C2DA8', justifyContent: 'center' },
  accessCard: { width: '100%', maxWidth: 440, alignSelf: 'center', borderRadius: 23, padding: 20, gap: 10 },
  accessTitle: { fontSize: 23, fontWeight: '800' },
  accessInput: { minHeight: 48, borderRadius: 12, borderWidth: 1, paddingHorizontal: 12, fontSize: 16 },
});
