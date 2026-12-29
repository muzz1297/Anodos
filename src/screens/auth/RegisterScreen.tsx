import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import * as Device from 'expo-device';

import { colors, radii } from '../../theme';
import type { RootStackParamList } from '../../navigation/RootNavigator';
import { apiRequest } from '../../lib/api';
import { startSession } from '../../services/session';
type Props = NativeStackScreenProps<RootStackParamList, 'Register'>;

const EXPERIENCE_LEVELS = ['Beginner', 'Intermediate', 'Advanced'];
const TRAINING_GOALS = ['Strength', 'Muscle Gain', 'Fat Loss', 'Endurance', 'General Fitness'];
const WEEKLY_WORKOUT_GOALS = [2, 3, 4, 5, 6];

export default function RegisterScreen({ navigation }: Props) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [experience, setExperience] = useState('Beginner');
  const [goals, setGoals] = useState<string[]>([]);
  const [weeklyWorkoutGoal, setWeeklyWorkoutGoal] = useState<number | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [loading, setLoading] = useState(false);

  const toggleGoal = (goal: string) => {
    setGoals((current) =>
      current.includes(goal)
        ? current.filter((item) => item !== goal)
        : [...current, goal]
    );
  };

const handleRegister = async () => {
  setError('');
  if (!termsAccepted) {
  setError('You must accept the Terms & Conditions to create an account.');
  return;
}

  if (!name.trim() || !email.trim() || !username.trim() || !password) {
    setError('Please complete all required fields.');
    return;
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    setError('Please enter a valid email address.');
    return;
  }

  if (!/^[a-z0-9_]{3,20}$/i.test(username.trim())) {
    setError('Username must be 3-20 characters and contain only letters, numbers or underscores.');
    return;
  }

  if (password.length < 8 || password.length > 72) {
    setError('Password must contain 8-72 characters.');
    return;
  }
if (weeklyWorkoutGoal === null) {
  setError('Please select your weekly workout goal.');
  return;
}
  if (goals.length === 0) {
    setError('Please select at least one training goal.');
    return;
  }

  try {
    setLoading(true);

const result = await apiRequest('/api/auth/register', 'POST', {
  name: name.trim(),
  email: email.trim().toLowerCase(),
  username: username.trim().toLowerCase(),
  password,
  experience_level: experience,
  goals,
  terms_accepted: true,
  terms_version: '1.0',
  weekly_workout_days: weeklyWorkoutGoal,
  deviceName:
    Device.deviceName ||
    Device.modelName ||
    (Platform.OS === 'ios' ? 'iPhone' : 'Android device'),
  deviceType: Platform.OS,
});

if (!result?.token) {
  throw new Error('Registration response did not contain an authentication token.');
}

await startSession(result.token, result.user.id);
navigation.reset({ index: 0, routes: [{ name: 'MainTabs' }] });
  } catch (err) {
    setError(
      err instanceof Error ? err.message : 'Unable to create your account.'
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
            <Text style={styles.eyebrow}>JOIN ANODOS</Text>
            <Text style={styles.title}>CREATE ACCOUNT</Text>
            <Text style={styles.subtitle}>
              Start building your training history.
              Your progress starts with consistency.
            </Text>
          </View>

          <Text style={styles.label}>FULL NAME *</Text>
          <TextInput
            style={styles.input}
            placeholder="Your name"
            placeholderTextColor={colors.textMuted}
            value={name}
            onChangeText={setName}
            autoCapitalize="words"
          />

          <Text style={styles.label}>EMAIL ADDRESS *</Text>
          <TextInput
            style={styles.input}
            placeholder="you@example.com"
            placeholderTextColor={colors.textMuted}
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
          />

          <Text style={styles.label}>USERNAME *</Text>
          <TextInput
            style={styles.input}
            placeholder="Choose a username"
            placeholderTextColor={colors.textMuted}
            value={username}
            onChangeText={setUsername}
            autoCapitalize="none"
            autoCorrect={false}
          />

          <Text style={styles.label}>PASSWORD *</Text>
          <View style={styles.passwordContainer}>
            <TextInput
              style={styles.passwordInput}
              placeholder="Minimum 8 characters"
              placeholderTextColor={colors.textMuted}
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!showPassword}
              autoCapitalize="none"
            />
            <TouchableOpacity onPress={() => setShowPassword(!showPassword)}>
              <Text style={styles.showText}>
                {showPassword ? 'HIDE' : 'SHOW'}
              </Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.label}>EXPERIENCE LEVEL</Text>
          <View style={styles.optionRow}>
            {EXPERIENCE_LEVELS.map((level) => (
              <TouchableOpacity
                key={level}
                style={[
                  styles.option,
                  experience === level && styles.selectedOption,
                ]}
                onPress={() => setExperience(level)}
              >
                <Text
                  style={[
                    styles.optionText,
                    experience === level && styles.selectedOptionText,
                  ]}
                >
                  {level}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={styles.label}>YOUR TRAINING GOALS *</Text>
          <Text style={styles.helper}>
            Select all that apply.
          </Text>

          <View style={styles.goalGrid}>
            {TRAINING_GOALS.map((goal) => {
              const selected = goals.includes(goal);

              return (
                <TouchableOpacity
                  key={goal}
                  style={[
                    styles.goalOption,
                    selected && styles.selectedOption,
                  ]}
                  onPress={() => toggleGoal(goal)}
                >
                  <Text
                    style={[
                      styles.optionText,
                      selected && styles.selectedOptionText,
                    ]}
                  >
                    {selected ? '✓  ' : '+  '}
                    {goal}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
<Text style={styles.label}>WEEKLY WORKOUT GOAL</Text>

<Text style={styles.helper}>
  How many days do you plan to train each week?
</Text>

<View style={styles.weeklyGoalGrid}>
  {WEEKLY_WORKOUT_GOALS.map((days) => {
    const selected = weeklyWorkoutGoal === days;

    return (
      <TouchableOpacity
        key={days}
        style={[
          styles.weeklyGoalOption,
          selected && styles.selectedOption,
        ]}
        onPress={() => setWeeklyWorkoutGoal(days)}
      >
        <Text
          style={[
            styles.optionText,
            selected && styles.selectedOptionText,
          ]}
        >
          {days} DAYS
        </Text>
      </TouchableOpacity>
    );
  })}
</View>
    
<View style={styles.termsContainer}>
  <TouchableOpacity
    activeOpacity={0.8}
    onPress={() => {
      setTermsAccepted((current) => !current);
      setError('');
    }}
  >
    <View
      style={[
        styles.termsCheckbox,
        termsAccepted && styles.termsCheckboxSelected,
      ]}
    >
      {termsAccepted && (
        <Text style={styles.termsCheckmark}>✓</Text>
      )}
    </View>
  </TouchableOpacity>

  <View style={{ flex: 1 }}>
    <Text style={styles.termsText}>
      I confirm that I am at least 18 years old, have read and agree to the
    </Text>

    <TouchableOpacity
      onPress={() => navigation.navigate('Terms')}
    >
      <Text
        style={[
          styles.termsText,
          { color: colors.ember, fontWeight: '900' },
        ]}
      >
        ANODOS Terms & Conditions.
      </Text>
    </TouchableOpacity>

    <Text style={styles.termsText}>
      This includes the Fitness Safety and Personal Responsibility
      Acknowledgment.
    </Text>
  </View>
</View>
          {error ? <Text style={styles.errorText}>{error}</Text> : null}

          <TouchableOpacity
            style={[styles.primaryButton, loading && { opacity: 0.6 }]}
            onPress={handleRegister}
            activeOpacity={0.85}
            disabled={loading}
          >
            <Text style={styles.primaryButtonText}>
              {loading ? 'CREATING ACCOUNT...' : 'CREATE MY ACCOUNT'}
            </Text>
          </TouchableOpacity>

          <View style={styles.footer}>
            <Text style={styles.footerText}>ALREADY A MEMBER?</Text>
            <TouchableOpacity onPress={() => navigation.navigate('Login')}>
              <Text style={styles.loginLink}>LOG IN</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { flex: 1, backgroundColor: colors.ground },
  content: { flexGrow: 1, paddingHorizontal: 24, paddingTop: 16, paddingBottom: 35 },
  backButton: { alignSelf: 'flex-start', paddingVertical: 10 },
  backText: { color: colors.textMuted, fontSize: 13, fontWeight: '700' },
  heading: { marginTop: 25, marginBottom: 30 },
  eyebrow: { color: colors.ember, fontSize: 11, fontWeight: '900', letterSpacing: 2, marginBottom: 10 },
  title: { color: colors.textPrimary, fontSize: 29, fontWeight: '900', letterSpacing: 1 },
  subtitle: { color: colors.textMuted, fontSize: 13, lineHeight: 21, marginTop: 12 },
  label: { color: colors.textPrimary, fontSize: 10, fontWeight: '800', letterSpacing: 1, marginTop: 21, marginBottom: 9 },
  input: { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radii.card, paddingHorizontal: 15, paddingVertical: 15, color: colors.textPrimary, fontSize: 14 },
  passwordContainer: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radii.card, paddingHorizontal: 15 },
  passwordInput: { flex: 1, paddingVertical: 15, color: colors.textPrimary, fontSize: 14 },
  showText: { color: colors.ember, fontSize: 10, fontWeight: '900', paddingLeft: 10 },
  optionRow: { flexDirection: 'row', gap: 8 },
  option: { flex: 1, paddingVertical: 12, paddingHorizontal: 5, borderWidth: 1, borderColor: colors.border, borderRadius: 9, alignItems: 'center', backgroundColor: colors.surface },
  selectedOption: { borderColor: colors.ember, backgroundColor: '#302018' },
  optionText: { color: colors.textMuted, fontSize: 11, fontWeight: '700' },
  selectedOptionText: { color: colors.ember },
  helper: { color: colors.textMuted, fontSize: 11, marginTop: -3, marginBottom: 12 },
  goalGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 9 },
  goalOption: { width: '48%', paddingVertical: 13, paddingHorizontal: 10, borderWidth: 1, borderColor: colors.border, borderRadius: 9, backgroundColor: colors.surface },
  errorText: { color: '#FF7777', fontSize: 12, lineHeight: 18, marginTop: 18 },
  primaryButton: { backgroundColor: colors.ember, paddingVertical: 17, borderRadius: radii.button, alignItems: 'center', marginTop: 30 },
  primaryButtonText: { color: colors.textPrimary, fontSize: 12, fontWeight: '900', letterSpacing: 1 },
  footer: { marginTop: 30, alignItems: 'center', gap: 10 },
  footerText: { color: colors.textMuted, fontSize: 10, letterSpacing: 1.5 },
  loginLink: { color: colors.ember, fontSize: 12, fontWeight: '900', letterSpacing: 1 },
  weeklyGoalGrid: {
  flexDirection: 'row',
  flexWrap: 'wrap',
  gap: 9,
},

weeklyGoalOption: {
  width: '30%',
  paddingVertical: 14,
  borderWidth: 1,
  borderColor: colors.border,
  borderRadius: 9,
  alignItems: 'center',
  backgroundColor: colors.surface,
},
termsContainer: {
  flexDirection: 'row',
  alignItems: 'flex-start',
  marginTop: 25,
  gap: 12,
},

termsCheckbox: {
  width: 22,
  height: 22,
  borderWidth: 1.5,
  borderColor: colors.textMuted,
  borderRadius: 5,
  alignItems: 'center',
  justifyContent: 'center',
  marginTop: 2,
},

termsCheckboxSelected: {
  backgroundColor: colors.ember,
  borderColor: colors.ember,
},

termsCheckmark: {
  color: '#FFFFFF',
  fontSize: 15,
  fontWeight: '900',
},

termsText: {
  flex: 1,
  color: colors.textMuted,
  fontSize: 11,
  lineHeight: 19,
},
});

