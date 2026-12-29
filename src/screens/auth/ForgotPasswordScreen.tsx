import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { apiRequest } from '../../lib/api';
import type { RootStackParamList } from '../../navigation/RootNavigator';
import { colors, radii } from '../../theme';

type Props = NativeStackScreenProps<RootStackParamList, 'ForgotPassword'>;

export default function ForgotPasswordScreen({ navigation, route }: Props) {
  const [email, setEmail] = useState(route.params.email);
  const [codeSent, setCodeSent] = useState(false);
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);

  const cleanEmail = email.trim().toLowerCase();

  const run = async (action: () => Promise<void>) => {
    try {
      setLoading(true);
      setError('');
      setNotice('');
      await action();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const sendCode = () =>
    run(async () => {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        throw new Error('Please enter a valid email address.');
      }

      await apiRequest('/api/auth/forgot-password', 'POST', {
        email: cleanEmail,
      });
      setCode('');
      setCodeSent(true);
      setNotice(
        `If ${cleanEmail} has an account, a code is on its way. It works for 30 minutes. Check your spam folder too.`
      );
    });

  const resetPassword = () =>
    run(async () => {
      if (!code.trim()) throw new Error('Enter the code from the email.');

      if (password.length < 8 || password.length > 72) {
        throw new Error('Password must contain 8-72 characters.');
      }

      await apiRequest('/api/auth/reset-password', 'POST', {
        email: cleanEmail,
        code,
        newPassword: password,
      });
      navigation.reset({
        index: 1,
        routes: [
          { name: 'Welcome' },
          {
            name: 'Login',
            params: {
              email: cleanEmail,
              notice: 'Password changed. Log in with your new password.',
            },
          },
        ],
      });
    });

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={styles.backButton}
          >
            <Text style={styles.backText}>‹  BACK</Text>
          </TouchableOpacity>

          <View style={styles.heading}>
            <Text style={styles.eyebrow}>ACCOUNT RECOVERY</Text>
            <Text style={styles.title}>NEW PASSWORD</Text>
            <Text style={styles.subtitle}>
              {codeSent
                ? 'Enter the code from the email and choose a new password.'
                : "We'll email you a code to choose a new password."}
            </Text>
          </View>

          {codeSent ? (
            <View style={styles.form}>
              {notice ? <Text style={styles.notice}>{notice}</Text> : null}

              <Text style={styles.label}>CODE</Text>
              <TextInput
                style={styles.input}
                placeholder="XXXX-XXXX"
                placeholderTextColor={colors.textMuted}
                value={code}
                onChangeText={setCode}
                autoCapitalize="characters"
                autoCorrect={false}
                autoComplete="one-time-code"
              />

              <Text style={[styles.label, styles.passwordLabel]}>
                NEW PASSWORD
              </Text>
              <View style={styles.passwordContainer}>
                <TextInput
                  style={styles.passwordInput}
                  placeholder="Minimum 8 characters"
                  placeholderTextColor={colors.textMuted}
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  autoComplete="new-password"
                />
                <TouchableOpacity
                  onPress={() => setShowPassword(!showPassword)}
                >
                  <Text style={styles.showText}>
                    {showPassword ? 'HIDE' : 'SHOW'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <View style={styles.form}>
              <Text style={styles.label}>EMAIL ADDRESS</Text>
              <TextInput
                style={styles.input}
                placeholder="you@example.com"
                placeholderTextColor={colors.textMuted}
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="email"
              />
            </View>
          )}

          {error ? <Text style={styles.errorText}>{error}</Text> : null}

          <TouchableOpacity
            style={[styles.primaryButton, loading && { opacity: 0.6 }]}
            onPress={codeSent ? resetPassword : sendCode}
            activeOpacity={0.85}
            disabled={loading}
          >
            <Text style={styles.primaryButtonText}>
              {loading
                ? 'PLEASE WAIT...'
                : codeSent
                  ? 'CHANGE PASSWORD'
                  : 'SEND CODE'}
            </Text>
          </TouchableOpacity>

          {codeSent && (
            <TouchableOpacity
              style={styles.resendButton}
              onPress={sendCode}
              disabled={loading}
            >
              <Text style={styles.backText}>SEND A NEW CODE</Text>
            </TouchableOpacity>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  notice: {
    color: '#45D483',
    fontSize: 13,
    lineHeight: 20,
    marginBottom: 25,
  },
  resendButton: {
    alignItems: 'center',
    paddingVertical: 20,
  },
  flex: {
    flex: 1,
  },
  container: {
    flex: 1,
    backgroundColor: colors.ground,
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: 26,
    paddingTop: 20,
    paddingBottom: 35,
  },
  backButton: {
    alignSelf: 'flex-start',
    paddingVertical: 10,
  },
  backText: {
    color: colors.textMuted,
    fontSize: 13,
    fontWeight: '700',
  },
  heading: {
    marginTop: 65,
    marginBottom: 45,
  },
  eyebrow: {
    color: colors.ember,
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 2,
    marginBottom: 12,
  },
  title: {
    color: colors.textPrimary,
    fontSize: 38,
    fontWeight: '900',
    letterSpacing: 2,
  },
  subtitle: {
    color: colors.textMuted,
    fontSize: 14,
    lineHeight: 22,
    marginTop: 14,
  },
  form: {
    width: '100%',
  },
  label: {
    color: colors.textPrimary,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
    marginBottom: 10,
  },
  input: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radii.card,
    paddingHorizontal: 16,
    paddingVertical: 16,
    color: colors.textPrimary,
    fontSize: 14,
  },
  passwordLabel: {
    marginTop: 25,
  },
  passwordContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radii.card,
    paddingHorizontal: 16,
  },
  passwordInput: {
    flex: 1,
    paddingVertical: 16,
    color: colors.textPrimary,
    fontSize: 14,
  },
  showText: {
    color: colors.ember,
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1,
    paddingLeft: 10,
  },
  errorText: {
    color: '#FF7777',
    fontSize: 12,
    marginTop: 14,
    lineHeight: 18,
  },
  primaryButton: {
    backgroundColor: colors.ember,
    paddingVertical: 17,
    borderRadius: radii.button,
    alignItems: 'center',
    marginTop: 30,
  },
  primaryButtonText: {
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 1.5,
  },
});
