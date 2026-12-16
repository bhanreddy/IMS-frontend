import { useTranslation } from 'react-i18next';
import { regionalText } from '../../config/regionalText';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { IS_REGIONAL, APP_LABEL, parseSchoolId } from '../../config/appVariant';
import { admissionService, type PublicFormConfigResponse } from '../../services/admissionService';
import { useTheme } from '../../hooks/useTheme';

type Props = { children: (schoolId?: number, config?: PublicFormConfigResponse) => React.ReactNode };

// A public enquiry can select a destination, never the authenticated school.
export default function AdmissionSchoolGate({ children }: Props) {
  const { school_id, schoolId } = useLocalSearchParams<{ school_id?: string; schoolId?: string }>();
  if (!IS_REGIONAL) return <>{children()}</>;
  const linkedId = parseSchoolId(school_id ?? schoolId);
  return <ChooseSchool key={linkedId ?? 'manual'} initial={linkedId}>{children}</ChooseSchool>;
}

function ChooseSchool({ initial, children }: Props & { initial: number | null }) {
  const { theme: { colors } } = useTheme();
  const router = useRouter();
  const { i18n } = useTranslation();
  const label = (text: string) => regionalText(text, i18n.language);
  const [input, setInput] = useState(initial ? String(initial) : '');
  const [lookup, setLookup] = useState(initial);
  const [school, setSchool] = useState<PublicFormConfigResponse | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!lookup) return;
    let active = true;
    admissionService.getPublicFormConfig(lookup).then(result => {
      if (active) setSchool(result);
    }).catch(() => {
      if (active) {
        setError('Could not verify this school. Check the school ID and try again.');
        setLookup(null);
      }
    });
    return () => { active = false; };
  }, [lookup]);

  if (confirmed && school && lookup) return <>{children(lookup, school)}</>;
  function findSchool() {
    const id = parseSchoolId(input);
    setError(id ? '' : 'Enter the numeric school ID provided by the school.');
    setLookup(id);
  }
  return (
    <ScrollView keyboardShouldPersistTaps="handled" style={{ backgroundColor: colors.background }}
      contentContainerStyle={styles.page}>
      <View style={[styles.panel, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Text style={[styles.label, { color: colors.primary }]}>{label(APP_LABEL)}  ·  {label('Admissions').toUpperCase()}</Text>
        <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>
          {school ? school.school.name : label('Find your school')}
        </Text>
        <Text style={[styles.text, { color: colors.textSecondary }]}>
          {school ? label('School ID') + ' ' + lookup + ' · ' + label('Confirm this is the school you want to apply to.')
            : label('Enter the school ID from your admissions invitation.')}
        </Text>
        {!school && <TextInput accessibilityLabel={label('School ID')} value={input} keyboardType="number-pad"
          placeholder={label('School ID')} placeholderTextColor={colors.textSecondary} maxLength={16}
          onChangeText={value => { setInput(value); setError(''); setLookup(null); }}
          onSubmitEditing={findSchool} style={[styles.field, { borderColor: colors.border, color: colors.text }]} />}
        {!!error && <Text accessibilityRole="alert" style={{ color: colors.danger }}>{label(error)}</Text>}
        {lookup && !school ? <ActivityIndicator color={colors.primary} /> :
          <Pressable accessibilityRole="button" onPress={school ? () => setConfirmed(true) : findSchool}
            style={[styles.action, { backgroundColor: colors.primary }]}>
            <Text style={[styles.label, { color: colors.background }]}>{school ? label('Confirm school') : label('Find school')}</Text>
          </Pressable>}
        <Pressable accessibilityRole="button" style={styles.action} onPress={() => {
          if (school) { setSchool(null); setLookup(null); setInput(''); }
          else router.replace('/welcome');
        }}>
          <Text style={[styles.label, { color: colors.primary }]}>{school ? label('Choose another school') : label('Back to welcome')}</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}
const styles = StyleSheet.create({
  page: { flexGrow: 1, padding: 22, justifyContent: 'center', alignItems: 'center' },
  panel: { width: '100%', maxWidth: 440, borderRadius: 24, borderWidth: 1, padding: 24, gap: 16 },
  title: { fontSize: 26, fontWeight: '800' },
  text: { fontSize: 16, lineHeight: 23 },
  label: { fontSize: 14, fontWeight: '700' },
  field: { borderWidth: 1, borderRadius: 12, padding: 14, fontSize: 18 },
  action: { borderRadius: 12, minHeight: 48, justifyContent: 'center', alignItems: 'center' },
});
