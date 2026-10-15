import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import * as Linking from 'expo-linking';
import { RootStackParamList } from '../navigation/types';
import { Screen, TopBar, PrimaryButton, Muted } from '../components/ui';
import { colors, radii } from '../theme';
import { supabase } from '../lib/supabase';
import { useI18n } from '../i18n';

type Props = NativeStackScreenProps<RootStackParamList, 'ForgotPassword'>;

export default function ForgotPasswordScreen({ navigation }: Props) {
  const { t, isRTL } = useI18n();
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [error, setError] = useState<string | null>(null);
  const textAlign = isRTL ? ('right' as const) : ('left' as const);

  const submit = async () => {
    setStatus('sending');
    setError(null);
    // Linking.createURL builds the right scheme for however this build is
    // running (Expo Go's exp:// proxy in dev, callusta:// once standalone) —
    // see app.json's "scheme" and App.tsx's Linking listener, which is what
    // actually receives this link back and establishes the recovery session.
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: Linking.createURL('reset-password'),
    });
    if (error) {
      setError(t('auth.genericError'));
      setStatus('error');
      return;
    }
    setStatus('sent');
  };

  return (
    <Screen navigation={navigation}>
      <TopBar title={t('forgotPassword.title')} onBack={() => navigation.goBack()} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.scroll}>
          <Text style={[styles.subtitle, { textAlign }]}>{t('forgotPassword.subtitle')}</Text>

          {status === 'sent' ? (
            <Muted center>{t('forgotPassword.sentMessage')}</Muted>
          ) : (
            <>
              <View style={styles.fieldWrap}>
                <Text style={[styles.label, { textAlign }]}>{t('auth.email')}</Text>
                <TextInput
                  style={[styles.input, { textAlign }]}
                  value={email}
                  onChangeText={setEmail}
                  placeholder="you@example.com"
                  placeholderTextColor={colors.line}
                  autoCapitalize="none"
                  keyboardType="email-address"
                />
              </View>

              {error && <Text style={styles.error}>{error}</Text>}

              <PrimaryButton
                label={status === 'sending' ? '…' : t('forgotPassword.sendBtn')}
                onPress={submit}
                disabled={status === 'sending' || email.trim().length === 0}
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
  subtitle: { color: colors.muted, fontSize: 13 },
  fieldWrap: { gap: 6 },
  label: { fontSize: 12, color: colors.muted, fontWeight: '600' },
  input: { height: 50, borderWidth: 2, borderColor: colors.panelLine, borderRadius: radii.md, backgroundColor: '#fff', paddingHorizontal: 14, color: colors.ink, fontSize: 14 },
  error: { color: '#c0392b', fontSize: 13 },
});
