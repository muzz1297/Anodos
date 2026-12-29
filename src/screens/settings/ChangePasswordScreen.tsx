
import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, radii } from '../../theme';
import { apiRequest } from '../../lib/api';

type PasswordFieldProps = {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  visible: boolean;
  toggleVisibility: () => void;
  placeholder: string;
};

function PasswordField({
  label,
  value,
  onChangeText,
  visible,
  toggleVisibility,
  placeholder,
}: PasswordFieldProps) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>

      <View style={styles.passwordContainer}>
        <TextInput
          style={styles.passwordInput}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={colors.textMuted}
          secureTextEntry={!visible}
          autoCapitalize="none"
          autoCorrect={false}
        />

        <TouchableOpacity onPress={toggleVisibility}>
          <Text style={styles.showText}>
            {visible ? 'HIDE' : 'SHOW'}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}
export default function ChangePasswordScreen({ navigation }: any) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleChangePassword = async () => {
    if (!currentPassword || !newPassword || !confirmPassword) {
      Alert.alert('Missing information', 'Please complete all password fields.');
      return;
    }

    if (newPassword.length < 8 || newPassword.length > 72) {
      Alert.alert('Invalid password', 'Your new password must contain 8-72 characters.');
      return;
    }

    if (newPassword !== confirmPassword) {
      Alert.alert('Passwords do not match', 'Please confirm your new password correctly.');
      return;
    }

    if (currentPassword === newPassword) {
      Alert.alert('Invalid password', 'Your new password must be different from your current password.');
      return;
    }

    try {
      setLoading(true);

      await apiRequest('/api/auth/change-password', 'PATCH', {
        currentPassword,
        newPassword,
      });

      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');

      Alert.alert(
        'Password updated',
        'Your ANODOS password has been changed successfully.',
        [{ text: 'DONE', onPress: () => navigation.goBack() }]
      );
    } catch (error) {
      Alert.alert(
        'Unable to change password',
        error instanceof Error ? error.message : 'Please try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <Text style={styles.backText}>‹  BACK</Text>
        </TouchableOpacity>

        <View style={styles.heading}>
          <Text style={styles.eyebrow}>ACCOUNT SECURITY</Text>
          <Text style={styles.title}>CHANGE PASSWORD</Text>
          <Text style={styles.subtitle}>
            Keep your ANODOS account secure with a strong password.
          </Text>
        </View>

        <View style={styles.securityCard}>
          <Text style={styles.securityIcon}>🔐</Text>
          <View style={styles.securityContent}>
            <Text style={styles.securityTitle}>SECURE YOUR ACCOUNT</Text>
            <Text style={styles.securityDescription}>
              Your current password must be verified before a new one is saved.
            </Text>
          </View>
        </View>

        <PasswordField
          label="CURRENT PASSWORD"
          value={currentPassword}
          onChangeText={setCurrentPassword}
          visible={showCurrent}
          toggleVisibility={() => setShowCurrent(!showCurrent)}
          placeholder="Enter current password"
        />

        <PasswordField
          label="NEW PASSWORD"
          value={newPassword}
          onChangeText={setNewPassword}
          visible={showNew}
          toggleVisibility={() => setShowNew(!showNew)}
          placeholder="Enter new password"
        />

        <PasswordField
          label="CONFIRM NEW PASSWORD"
          value={confirmPassword}
          onChangeText={setConfirmPassword}
          visible={showConfirm}
          toggleVisibility={() => setShowConfirm(!showConfirm)}
          placeholder="Confirm new password"
        />

        <Text style={styles.hint}>
          Your new password must contain between 8 and 72 characters.
        </Text>

        <TouchableOpacity
          style={[
            styles.submitButton,
            loading && styles.disabledButton,
          ]}
          onPress={handleChangePassword}
          disabled={loading}
          activeOpacity={0.85}
        >
          {loading ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.submitText}>UPDATE PASSWORD</Text>
          )}
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.ground,
  },
  content: {
    flexGrow: 1,
    padding: 24,
    paddingBottom: 45,
  },
  backButton: {
    alignSelf: 'flex-start',
    paddingVertical: 10,
  },
  backText: {
    color: colors.textMuted,
    fontSize: 13,
    fontWeight: '800',
  },
  heading: {
    marginTop: 35,
    marginBottom: 28,
  },
  eyebrow: {
    color: colors.ember,
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 2,
    marginBottom: 10,
  },
  title: {
    color: colors.textPrimary,
    fontSize: 30,
    fontWeight: '900',
  },
  subtitle: {
    color: colors.textMuted,
    fontSize: 13,
    lineHeight: 21,
    marginTop: 12,
  },
  securityCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    padding: 16,
    marginBottom: 28,
  },
  securityIcon: {
    fontSize: 27,
    marginRight: 14,
  },
  securityContent: {
    flex: 1,
  },
  securityTitle: {
    color: colors.ember,
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1,
  },
  securityDescription: {
    color: colors.textMuted,
    fontSize: 11,
    lineHeight: 17,
    marginTop: 5,
  },
  field: {
    marginBottom: 22,
  },
  label: {
    color: colors.textPrimary,
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1,
    marginBottom: 10,
  },
  passwordContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.card,
    paddingHorizontal: 15,
  },
  passwordInput: {
    flex: 1,
    paddingVertical: 16,
    color: colors.textPrimary,
    fontSize: 14,
  },
  showText: {
    color: colors.ember,
    fontSize: 10,
    fontWeight: '900',
    paddingLeft: 10,
  },
  hint: {
    color: colors.textMuted,
    fontSize: 11,
    marginTop: -5,
    lineHeight: 17,
  },
  submitButton: {
    backgroundColor: colors.ember,
    paddingVertical: 18,
    borderRadius: radii.button,
    alignItems: 'center',
    marginTop: 28,
  },
  disabledButton: {
    opacity: 0.6,
  },
  submitText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1.5,
  },
});
