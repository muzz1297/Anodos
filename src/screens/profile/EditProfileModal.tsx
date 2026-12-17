import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  Modal,
  ScrollView,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  StyleSheet,
} from 'react-native';

import { colors } from '../../theme';
import { apiRequest } from '../../lib/api';

export type UserProfile = {
  id: string;
  unique_id: string;
  name: string | null;
  username: string;
  email: string;
  experience_level: string | null;
  goals: string[];
  weekly_workout_days: number;
  unit_preference: string;
  created_at: string;
  profile_photo_url: string | null;
};

type Props = {
  visible: boolean;
  profile: UserProfile | null;
  onClose: () => void;
  onSaved: (updatedProfile: UserProfile) => void;
};

export default function EditProfileModal({
  visible,
  profile,
  onClose,
  onSaved,
}: Props) {
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [experience, setExperience] = useState('');
  const [goals, setGoals] = useState('');
  const [weeklyDays, setWeeklyDays] = useState('4');
  const [unit, setUnit] = useState<'kg' | 'lb'>('kg');

  useEffect(() => {
    if (!visible || !profile) return;

    setName(profile.name || '');
    setUsername(profile.username || '');
    setExperience(profile.experience_level || '');
    setGoals(profile.goals.join(', '));
    setWeeklyDays(String(profile.weekly_workout_days || 4));
    setUnit(profile.unit_preference === 'lb' ? 'lb' : 'kg');
  }, [visible, profile]);

  const saveProfile = async () => {
    const days = Number(weeklyDays);

    if (!name.trim()) {
      Alert.alert('Missing name', 'Please enter your name.');
      return;
    }

    if (!/^[a-zA-Z0-9_]{3,20}$/.test(username.trim())) {
      Alert.alert(
        'Invalid username',
        'Username must be 3-20 characters and contain only letters, numbers or underscores.',
      );
      return;
    }

    if (!Number.isInteger(days) || days < 2 || days > 6) {
      Alert.alert(
        'Invalid weekly goal',
        'Choose between 2 and 6 workout days.',
      );
      return;
    }

    try {
      setSaving(true);

      const response = await apiRequest('/api/auth/profile', 'PATCH', {
        name: name.trim(),
        username: username.trim().toLowerCase(),
        experience_level: experience.trim() || null,
        goals: goals.split(',').map(g => g.trim()).filter(Boolean),
        weekly_workout_days: days,
        unit_preference: unit,
      });

      if (!response?.user) {
        throw new Error('The server did not return updated profile information.');
      }

      onSaved(response.user);
      onClose();

      Alert.alert('Success', 'Your profile has been updated!');
    } catch (error) {
      Alert.alert(
        'Update failed',
        error instanceof Error
          ? error.message
          : 'Unable to update your profile.',
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalCard}>
          <ScrollView showsVerticalScrollIndicator={false}>
            <Text style={styles.modalTitle}>EDIT PROFILE</Text>
            <Text style={styles.modalSubtitle}>
              UPDATE YOUR ANODOS IDENTITY
            </Text>

            <Text style={styles.inputLabel}>FULL NAME</Text>
            <TextInput
              style={styles.editInput}
              value={name}
              onChangeText={setName}
              placeholder="Your name"
              placeholderTextColor={colors.textMuted}
            />

            <Text style={styles.inputLabel}>USERNAME</Text>
            <TextInput
              style={styles.editInput}
              value={username}
              onChangeText={setUsername}
              autoCapitalize="none"
              placeholder="username"
              placeholderTextColor={colors.textMuted}
            />

            <Text style={styles.inputLabel}>EXPERIENCE LEVEL</Text>
            <View style={styles.optionRow}>
              {['Beginner', 'Intermediate', 'Advanced'].map(level => (
                <TouchableOpacity
                  key={level}
                  style={[
                    styles.optionButton,
                    experience === level && styles.optionSelected,
                  ]}
                  onPress={() => setExperience(level)}
                >
                  <Text style={styles.optionText}>{level}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.inputLabel}>
              FITNESS GOALS (SEPARATE WITH COMMAS)
            </Text>
            <TextInput
              style={styles.editInput}
              value={goals}
              onChangeText={setGoals}
              placeholder="Build muscle, Lose fat, Strength"
              placeholderTextColor={colors.textMuted}
              multiline
            />

            <Text style={styles.inputLabel}>WEEKLY WORKOUT TARGET</Text>
            <View style={styles.optionRow}>
              {[2, 3, 4, 5, 6].map(days => (
                <TouchableOpacity
                  key={days}
                  style={[
                    styles.dayButton,
                    weeklyDays === String(days) && styles.optionSelected,
                  ]}
                  onPress={() => setWeeklyDays(String(days))}
                >
                  <Text style={styles.optionText}>{days}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.inputLabel}>WEIGHT UNIT</Text>
            <View style={styles.optionRow}>
              {(['kg', 'lb'] as const).map(value => (
                <TouchableOpacity
                  key={value}
                  style={[
                    styles.unitButton,
                    unit === value && styles.optionSelected,
                  ]}
                  onPress={() => setUnit(value)}
                >
                  <Text style={styles.optionText}>
                    {value.toUpperCase()}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <TouchableOpacity
              style={styles.saveButton}
              onPress={saveProfile}
              disabled={saving}
            >
              {saving ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.saveButtonText}>SAVE CHANGES</Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.cancelButton}
              onPress={onClose}
              disabled={saving}
            >
              <Text style={styles.cancelButtonText}>CANCEL</Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.85)',
    justifyContent: 'center',
    padding: 18,
  },
  modalCard: {
    backgroundColor: colors.surface,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 22,
    maxHeight: '90%',
  },
  modalTitle: {
    color: colors.textPrimary,
    fontSize: 24,
    fontWeight: '900',
  },
  modalSubtitle: {
    color: colors.textMuted,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
    marginTop: 6,
    marginBottom: 24,
  },
  inputLabel: {
    color: colors.textMuted,
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1,
    marginTop: 17,
    marginBottom: 9,
  },
  editInput: {
    backgroundColor: colors.ground,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
    color: colors.textPrimary,
    fontSize: 14,
  },
  optionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  optionButton: {
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: 10,
    backgroundColor: colors.ground,
    borderWidth: 1,
    borderColor: colors.border,
  },
  dayButton: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    backgroundColor: colors.ground,
    borderWidth: 1,
    borderColor: colors.border,
  },
  unitButton: {
    flex: 1,
    alignItems: 'center',
    padding: 13,
    backgroundColor: colors.ground,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
  },
  optionSelected: {
    backgroundColor: '#492719',
    borderColor: colors.ember,
  },
  optionText: {
    color: colors.textPrimary,
    fontSize: 11,
    fontWeight: '800',
  },
  saveButton: {
    backgroundColor: colors.ember,
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 28,
  },
  saveButtonText: {
    color: '#FFFFFF',
    fontWeight: '900',
    letterSpacing: 1,
  },
  cancelButton: {
    padding: 14,
    alignItems: 'center',
    marginTop: 8,
  },
  cancelButtonText: {
    color: colors.textMuted,
    fontWeight: '800',
  },
});