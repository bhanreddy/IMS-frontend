import React from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import { useAuth } from '../../hooks/useAuth';
import { useTheme } from '../../hooks/useTheme';
import type { PrivacyIdentity } from '../../services/privacyService';
import { SettingsDesign } from '../../theme/themes';

export function usePrivacyIdentity(): PrivacyIdentity | null {
  const { session, portalContexts } = useAuth();
  const authUserId = session?.supabaseSession.user.id;
  const contextId = portalContexts?.activeContextId ?? null;
  return React.useMemo(() => authUserId ? { authUserId, contextId } : null, [authUserId, contextId]);
}

export function PrivacyWorkspace({ header, children }: React.PropsWithChildren<{ header: React.ReactNode }>) {
  const { theme } = useTheme();
  return (
    <View style={[styles.workspace, { backgroundColor: theme.colors.background }]}>
      {header}
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.scroll}>
        <View style={styles.content}>{children}</View>
      </ScrollView>
    </View>
  );
}

export function PrivacyPanel({ title, children }: React.PropsWithChildren<{ title: string }>) {
  const { theme } = useTheme();
  return (
    <View style={[styles.panel, { backgroundColor: theme.colors.card, borderColor: theme.colors.border }]}>
      <Text accessibilityRole="header" style={[styles.heading, { color: theme.colors.textStrong }]}>{title}</Text>
      {children}
    </View>
  );
}

export function PrivacyText({ children, tone = 'normal' }: React.PropsWithChildren<{ tone?: 'normal' | 'error' | 'status' }>) {
  const { theme } = useTheme();
  return (
    <Text accessibilityLiveRegion={tone === 'normal' ? 'none' : 'polite'} style={[styles.text, {
      color: tone === 'error' ? theme.colors.alertTextDanger : theme.colors.text,
    }]}>{children}</Text>
  );
}

export function PrivacyField({ label, ...props }: TextInputProps & { label: string }) {
  const { theme } = useTheme();
  return (
    <View style={styles.field}>
      <PrivacyText>{label}</PrivacyText>
      <TextInput {...props} accessibilityLabel={label} style={[styles.input, props.multiline && styles.multiline, {
        color: theme.colors.text,
        borderColor: theme.colors.border,
      }]} />
    </View>
  );
}

export function PrivacyButton({ label, onPress, disabled, selected }: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  selected?: boolean;
}) {
  const { theme } = useTheme();
  const emphasized = selected !== false;
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled, selected }} disabled={disabled} onPress={onPress}
      style={[styles.button, {
        backgroundColor: emphasized ? SettingsDesign.brand.primary : theme.colors.card,
        borderColor: emphasized ? SettingsDesign.brand.primary : theme.colors.border,
        opacity: disabled ? 0.48 : 1,
      }]}>
      <Text style={[styles.buttonText, { color: emphasized ? SettingsDesign.inverse : theme.colors.text }]}>{label}</Text>
    </Pressable>
  );
}

export function PrivacyActions({ children }: React.PropsWithChildren) {
  return <View style={styles.actions}>{children}</View>;
}

export function PrivacyLoading() {
  const { theme } = useTheme();
  return <ActivityIndicator color={theme.colors.primary} style={styles.loading} />;
}

const styles = StyleSheet.create({
  workspace: { flex: 1 },
  scroll: { padding: 16, paddingBottom: 36 },
  content: { alignSelf: 'center', width: '100%', maxWidth: 820, gap: 16 },
  panel: { borderWidth: 1, borderRadius: 16, padding: 16, gap: 12 },
  heading: { fontSize: 20, fontWeight: '700', lineHeight: 27 },
  text: { fontSize: 15, lineHeight: 22 },
  field: { gap: 5 },
  input: { borderWidth: 1, borderRadius: 9, minHeight: 46, fontSize: 16, padding: 10 },
  multiline: { minHeight: 85, textAlignVertical: 'top' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  button: { borderWidth: 1, borderRadius: 9, minHeight: 44, paddingHorizontal: 14, paddingVertical: 9, alignItems: 'center', justifyContent: 'center', flexShrink: 1 },
  buttonText: { fontSize: 15, fontWeight: '600', flexShrink: 1 },
  loading: { marginVertical: 12 },
});
