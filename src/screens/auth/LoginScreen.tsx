
import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import * as Device from 'expo-device';
import { colors, radii } from '../../theme';
import type { RootStackParamList } from '../../navigation/RootNavigator';
import { apiRequest } from '../../lib/api';
import { startSession } from '../../services/session';

type Props = NativeStackScreenProps<RootStackParamList, 'Login'>;

export default function LoginScreen({ navigation, route }: Props) {
  const [email, setEmail] = useState(route.params?.email ?? '');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);


  const handleContinue = async () => {
    setError('');

    if (!email.trim() || !password) {
      setError('Please enter your email and password.');
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }

    try {
      setLoading(true);

      const result = await apiRequest('/api/auth/login', 'POST', {
  email: email.trim().toLowerCase(),
  password,
  deviceName:
    Device.deviceName ||
    Device.modelName ||
    (Platform.OS === 'ios' ? 'iPhone' : 'Android device'),
  deviceType: Platform.OS,
});
      if (!result?.token) {
        throw new Error('Login response did not contain an authentication token.');
      }

      await startSession(result.token, result.user.id);
      navigation.reset({ index: 0, routes: [{ name: 'MainTabs' }] });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
         : 'Unable to log in. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  };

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
            <Text style={styles.eyebrow}>WELCOME BACK</Text>
            <Text style={styles.title}>LOG IN</Text>
            <Text style={styles.subtitle}>
              Your discipline doesn't stop here.
              Pick up where you left off.
            </Text>
          </View>

          {route.params?.notice ? (
            <Text style={styles.notice}>{route.params.notice}</Text>
          ) : null}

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

            <Text style={[styles.label, styles.passwordLabel]}>
              PASSWORD
            </Text>

            <View style={styles.passwordContainer}>
              <TextInput
                style={styles.passwordInput}
                placeholder="Enter your password"
                placeholderTextColor={colors.textMuted}
                value={password}
                onChangeText={setPassword}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                autoComplete="current-password"
              />

              <TouchableOpacity
                onPress={() => setShowPassword(!showPassword)}
              >
                <Text style={styles.showText}>
                  {showPassword ? 'HIDE' : 'SHOW'}
                </Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={styles.forgotButton}
              onPress={() =>
                navigation.navigate('ForgotPassword', { email: email.trim() })
              }
            >
              <Text style={styles.forgotText}>FORGOT PASSWORD?</Text>
            </TouchableOpacity>

            {error ? (
              <Text style={styles.errorText}>{error}</Text>
            ) : null}

            <TouchableOpacity
              style={[
                styles.primaryButton,
                loading && { opacity: 0.6 },
              ]}
              onPress={handleContinue}
              activeOpacity={0.85}
              disabled={loading}
            >
              <Text style={styles.primaryButtonText}>
                {loading ? 'LOGGING IN...' : 'CONTINUE'}
              </Text>
            </TouchableOpacity>
          </View>

          <View style={styles.footer}>
            <Text style={styles.footerText}>NEW TO ANODOS?</Text>

            <TouchableOpacity
              onPress={() => navigation.navigate('Register')}
            >
              <Text style={styles.registerLink}>
                CREATE AN ACCOUNT
              </Text>
            </TouchableOpacity>
          </View>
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
  forgotButton: {
    alignSelf: 'flex-end',
    paddingVertical: 12,
  },
  forgotText: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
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
  footer: {
    marginTop: 'auto',
    paddingTop: 45,
    alignItems: 'center',
    gap: 12,
  },
  footerText: {
    color: colors.textMuted,
    fontSize: 10,
    letterSpacing: 1.5,
  },
  registerLink: {
    color: colors.ember,
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1,
  },
});
