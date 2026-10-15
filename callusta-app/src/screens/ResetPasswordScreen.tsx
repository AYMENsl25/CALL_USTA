import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { RootStackParamList } from '../navigation/types';
import { Screen, TopBar, PrimaryButton, Muted } from '../components/ui';
import { colors, radii } from '../theme';
import { supabase } from '../lib/supabase';
import { useI18n } from '../i18n';

type Props = NativeStackScreenProps<RootStackParamList, 'ResetPassword'>;

// Only reached two ways: (1) the app's deep-link listener in App.tsx
// received the emailed reset link, called supabase.auth.setSession() with
// the tokens from it, and navigated here — there's already a real session
// by the time this renders; or (2) Settings' "Change password" row, from an
// already-logged-in user. Either way, updateUser({ password }) below just
// needs a live session, which both paths guarantee.
export default function ResetPasswordScreen({ navigation }: Props) {
  const { t, isRTL } = useI18n();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [status, setStatus] = useState<'idle' | 'saving' | 'done' | 'error'>('idle');
  const [error, setError] = useState<string | null>(null);
  const textAlign = isRTL ? ('right' as const) : ('left' as const);

  const submit = async () => {
    setError(null);
    if (password.length < 8) {
      setError(t('resetPassword.tooShortError'));
      return;
    }
    if (password !== confirm) {
      setError(t('resetPassword.mismatchError'));
      return;
    }
    setStatus('saving');
    const { error } = await supabase.auth.updateUser({ password });
    if (error) {
      setError(t('auth.genericError'));
      setStatus('error');
      return;
    }
    setStatus('done');
  };

  return (
    <Screen navigation={navigation}>
      <TopBar title={t('resetPassword.title')} onBack={() => navigation.goBack()} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.scroll}>
          {status === 'done' ? (
            <Muted center>{t('resetPassword.successMessage')}</Muted>
          ) : (
            <>
              <View>
                <Text style={[styles.label, { textAlign }]}>{t('resetPassword.newPassword')}</Text>
                <TextInput
                  style={[styles.input, { textAlign }]}
                  value={password}
                  onChangeText={setPassword}
                  placeholder="••••••••"
                  placeholderTextColor={colors.line}
                  secureTextEntry
                />
              </View>
              <View>
                <Text style={[styles.label, { textAlign }]}>{t('resetPassword.confirmPassword')}</Text>
                <TextInput
                  style={[styles.input, { textAlign }]}
                  value={confirm}
                  onChangeText={setConfirm}
                  placeholder="••••••••"
                  placeholderTextColor={colors.line}
                  secureTextEntry
                />
              </View>

              {error && <Text style={styles.error}>{error}</Text>}

              <PrimaryButton
                label={status === 'saving' ? '…' : t('resetPassword.saveBtn')}
                onPress={submit}
                disabled={status === 'saving'}
              />
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingHorizontal: 20, paddingBottom: 40, gap: 16, flexGrow: 1 },
  label: { fontSize: 12, color: colors.muted, fontWeight: '600', marginBottom: 6 },
  input: { height: 50, borderWidth: 2, borderColor: colors.panelLine, borderRadius: radii.md, backgroundColor: '#fff', paddingHorizontal: 14, color: colors.ink, fontSize: 14 },
  error: { color: '#c0392b', fontSize: 13 },
});
