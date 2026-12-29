import * as SecureStore from 'expo-secure-store';
import { useWorkoutStore } from '../../store/workoutStore';
import { API_BASE_URL } from '../../lib/api';
import * as ImageManipulator from 'expo-image-manipulator';
import * as FileSystem from 'expo-file-system/legacy';
import EditProfileModal, {
  UserProfile,
} from './EditProfileModal';
import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  Image,
  TouchableOpacity,
  Alert,
  TextInput,
  ScrollView,
} from 'react-native';

import * as ImagePicker from 'expo-image-picker';

import { colors, radii } from '../../theme';
import { apiRequest } from '../../lib/api';



type PersonalRecord = {
  id: string;
  weight: number;
  reps: number;
  achieved_at: string;
  exercise?: {
    name?: string;
  };
};

export default function ProfileScreen() {
  const currentUnit = useWorkoutStore(
    (state) => state.unitPreference
  );

  const formatPRWeight = (weight: number) => {
    const converted =
      currentUnit === 'lb'
        ? weight * 2.2046226218
        : weight;

    return converted.toFixed(1);
  };
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [workoutCount, setWorkoutCount] = useState(0);
  const [records, setRecords] = useState<PersonalRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

const [uploadingPhoto, setUploadingPhoto] = useState(false);
const [editVisible, setEditVisible] = useState(false);



const openEditProfile = () => {
  if (!profile) return;
  setEditVisible(true);
};

const chooseProfilePhoto = async () => {
  try {
    const permission =
      await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (!permission.granted) {
      Alert.alert(
        'Permission required',
        'Please allow ANODOS to access your photo library.',
      );
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });

    if (result.canceled || !result.assets[0]) return;

    setUploadingPhoto(true);

    const token = await SecureStore.getItemAsync('anodos_auth_token');

    if (!token) {
      throw new Error('Please log in again to upload your photo.');
    }

    const convertedImage = await ImageManipulator.manipulateAsync(
      result.assets[0].uri,
      [],
      {
        compress: 0.8,
        format: ImageManipulator.SaveFormat.JPEG,
      },
    );

    const uploadResult = await FileSystem.uploadAsync(
      `${API_BASE_URL}/api/auth/profile-photo`,
      convertedImage.uri,
      {
        httpMethod: 'POST',
        uploadType: FileSystem.FileSystemUploadType.MULTIPART,
        fieldName: 'photo',
        mimeType: 'image/jpeg',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      },
    );

    console.log('UPLOAD STATUS:', uploadResult.status);
    console.log('UPLOAD RESPONSE:', uploadResult.body);

    let data: any;

    try {
      data = JSON.parse(uploadResult.body);
    } catch {
      throw new Error(
        `Server returned invalid JSON (${uploadResult.status}): ${uploadResult.body.slice(0, 200)}`,
      );
    }

    if (uploadResult.status < 200 || uploadResult.status >= 300) {
      throw new Error(
        data?.error || data?.message || 'Photo upload failed.',
      );
    }

    if (!data.user?.profile_photo_url) {
      throw new Error('No profile photo URL was returned by the server.');
    }

    setProfile((previous) =>
      previous
        ? {
            ...previous,
            profile_photo_url: data.user.profile_photo_url,
          }
        : previous,
    );

    Alert.alert('Success', 'Your profile photo has been updated!');
  } catch (error) {
    console.error('PROFILE PHOTO ERROR:', error);

    Alert.alert(
      'Upload failed',
      error instanceof Error
        ? error.message
        : 'Unable to upload your profile photo.',
    );
  } finally {
    setUploadingPhoto(false);
  }
};


  useEffect(() => {
    let isMounted = true;

    const loadProfile = async () => {
      try {
        setLoading(true);
        setError('');

        const [profileResponse, historyResponse, recordsResponse] =
          await Promise.all([
            apiRequest('/api/auth/me'),
            apiRequest('/api/workouts/history'),
            apiRequest('/api/personal-records'),
          ]);

        if (!isMounted) return;

       const userProfile = profileResponse?.user ?? null;

setProfile(userProfile);

if (
  userProfile?.unit_preference === 'kg' ||
  userProfile?.unit_preference === 'lb'
) {
  useWorkoutStore
    .getState()
    .setUnitPreference(userProfile.unit_preference);
}

        const workouts = Array.isArray(historyResponse?.workouts)
          ? historyResponse.workouts
          : [];

        setWorkoutCount(workouts.length);

        const personalRecords = Array.isArray(recordsResponse?.records)
          ? recordsResponse.records
          : [];

        setRecords(personalRecords);
      } catch (err) {
        if (isMounted) {
          setError(
            err instanceof Error
              ? err.message
              : 'Unable to load your profile.'
          );
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    loadProfile();

    return () => {
      isMounted = false;
    };
  }, []);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.ember} />
        <Text style={styles.loadingText}>LOADING YOUR PROFILE</Text>
      </View>
    );
  }

  if (error || !profile) {
    return (
      <View style={styles.center}>
        <Text style={styles.errorTitle}>PROFILE UNAVAILABLE</Text>
        <Text style={styles.muted}>
          {error || 'We could not find your account information.'}
        </Text>
      </View>
    );
  }

  const displayName = profile.name?.trim() || profile.username;
  const initials = displayName.charAt(0).toUpperCase();

  return (
    <View style={styles.container}>
      {/* PROFILE HEADER */}
      <View style={styles.heading}>
  <View>
    <Text style={styles.eyebrow}>ANODOS / YOUR IDENTITY</Text>
    <Text style={styles.pageTitle}>MY PROFILE</Text>
  </View>

  <TouchableOpacity
    style={styles.editButton}
    onPress={openEditProfile}
    activeOpacity={0.8}
  >
    <Text style={styles.editButtonText}>EDIT PROFILE</Text>
  </TouchableOpacity>
</View>

      <View style={styles.profileCard}>
        <View style={styles.profileTop}>
        <TouchableOpacity
  style={styles.avatar}
  onPress={chooseProfilePhoto}
  activeOpacity={0.8}
  disabled={uploadingPhoto}
>
  {profile.profile_photo_url ? (
    <Image
      source={{ uri: profile.profile_photo_url }}
      style={styles.avatarImage}
    />
  ) : (
    <Text style={styles.avatarText}>{initials}</Text>
  )}

  <View style={styles.cameraBadge}>
  {uploadingPhoto ? (
    <ActivityIndicator size="small" color="#FFFFFF" />
  ) : (
    <Text style={styles.cameraBadgeText}>+</Text>
  )}
</View>
</TouchableOpacity>
          <View style={styles.identity}>
            <Text style={styles.name}>{displayName}</Text>
            <Text style={styles.username}>@{profile.username}</Text>
            <Text style={styles.memberLabel}>ANODOS MEMBER</Text>
          </View>
        </View>

        <View style={styles.idBox}>
          <Text style={styles.idLabel}>YOUR ANODOS ID</Text>
          <Text style={styles.idValue}>{profile.unique_id}</Text>
        </View>
      </View>

      {/* TRAINING STATS */}
      <Text style={styles.sectionTitle}>YOUR TRAINING</Text>

      <View style={styles.statsGrid}>
        <View style={styles.statCard}>
          <Text style={styles.statValue}>{workoutCount}</Text>
          <Text style={styles.statLabel}>TOTAL WORKOUTS</Text>
        </View>

        <View style={styles.statCard}>
          <Text style={styles.statValue}>{records.length}</Text>
          <Text style={styles.statLabel}>PERSONAL RECORDS</Text>
        </View>

        <View style={styles.statCard}>
          <Text style={styles.statValue}>
            {profile.weekly_workout_days}
          </Text>
          <Text style={styles.statLabel}>WEEKLY GOAL</Text>
        </View>

        <View style={styles.statCard}>
          <Text style={styles.statValue}>
            {profile.unit_preference?.toUpperCase() || 'KG'}
          </Text>
          <Text style={styles.statLabel}>WEIGHT UNIT</Text>
        </View>
      </View>

      {/* FITNESS INFORMATION */}
      <Text style={styles.sectionTitle}>FITNESS PROFILE</Text>

      <View style={styles.infoCard}>
        <Text style={styles.infoLabel}>EXPERIENCE LEVEL</Text>
        <Text style={styles.infoValue}>
          {profile.experience_level || 'Not specified'}
        </Text>

        <View style={styles.divider} />

        <Text style={styles.infoLabel}>FITNESS GOALS</Text>

        {profile.goals?.length ? (
          <View style={styles.goalList}>
            {profile.goals.map((goal, index) => (
              <View key={`${goal}-${index}`} style={styles.goalTag}>
                <Text style={styles.goalText}>{goal}</Text>
              </View>
            ))}
          </View>
        ) : (
          <Text style={styles.infoValue}>No goals added yet</Text>
        )}

        <View style={styles.divider} />

        <Text style={styles.infoLabel}>MEMBER SINCE</Text>
        <Text style={styles.infoValue}>
          {profile.created_at
            ? new Date(profile.created_at).toLocaleDateString('en-IN', {
                month: 'long',
                year: 'numeric',
              })
            : 'ANODOS member'}
        </Text>
      </View>

      {/* PERSONAL RECORDS */}
      <Text style={styles.sectionTitle}>PERSONAL RECORDS</Text>

      <View style={styles.infoCard}>
        {records.length === 0 ? (
          <Text style={styles.muted}>
            Your personal records will appear here as you complete workouts.
          </Text>
        ) : (
          records.slice(0, 5).map((record, index) => (
            <View
              key={record.id || `${record.exercise?.name}-${index}`}
              style={styles.recordRow}
            >
              <View style={styles.recordInfo}>
                <Text style={styles.recordName}>
                  {record.exercise?.name || 'Exercise'}
                </Text>
                <Text style={styles.recordDate}>
                  {record.achieved_at
                    ? new Date(record.achieved_at).toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })
                    : ''}
                </Text>
              </View>

              <Text style={styles.recordWeight}>
  {formatPRWeight(Number(record.weight))} {currentUnit}
</Text>
              <Text style={styles.recordReps}>× {record.reps}</Text>
            </View>
          ))
        )}
      </View>

      <EditProfileModal
  visible={editVisible}
  profile={profile}
  onClose={() => setEditVisible(false)}
 onSaved={(updatedProfile) => {
  setProfile(updatedProfile);

  if (
    updatedProfile.unit_preference === 'kg' ||
    updatedProfile.unit_preference === 'lb'
  ) {
    useWorkoutStore
      .getState()
      .setUnitPreference(updatedProfile.unit_preference);
  }
}}
/>
</View>
);
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    paddingTop: 12,
  },
  center: {
    minHeight: 300,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 25,
  },
  loadingText: {
    color: colors.textMuted,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.2,
    marginTop: 14,
  },
  errorTitle: {
    color: colors.ember,
    fontSize: 16,
    fontWeight: '900',
    marginBottom: 10,
  },
  heading: {
    marginBottom: 22,
  },
  eyebrow: {
    color: colors.textMuted,
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1.5,
  },
  pageTitle: {
    color: colors.textPrimary,
    fontSize: 29,
    fontWeight: '900',
    letterSpacing: 1,
    marginTop: 7,
  },
  profileCard: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radii.card,
    padding: 18,
    marginBottom: 28,
  },
  profileTop: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: '#29202A',
    borderWidth: 2,
    borderColor: colors.ember,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: colors.ember,
    fontSize: 28,
    fontWeight: '900',
  },
  identity: {
    flex: 1,
    marginLeft: 15,
  },
  name: {
    color: colors.textPrimary,
    fontSize: 20,
    fontWeight: '900',
  },
  username: {
    color: colors.textMuted,
    fontSize: 12,
    marginTop: 4,
  },
  memberLabel: {
    color: colors.ember,
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1,
    marginTop: 8,
  },
  idBox: {
    backgroundColor: colors.ground,
    borderRadius: 12,
    padding: 13,
    marginTop: 20,
  },
  idLabel: {
    color: colors.textMuted,
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1,
  },
  idValue: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 1,
    marginTop: 7,
  },
  sectionTitle: {
    color: colors.textPrimary,
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1.2,
    marginBottom: 13,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 28,
  },
  statCard: {
    width: '48%',
    minHeight: 105,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radii.card,
    padding: 16,
    justifyContent: 'center',
  },
  statValue: {
    color: colors.ember,
    fontSize: 27,
    fontWeight: '900',
  },
  statLabel: {
    color: colors.textMuted,
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.8,
    marginTop: 8,
  },
  infoCard: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radii.card,
    padding: 18,
    marginBottom: 28,
  },
  infoLabel: {
    color: colors.textMuted,
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1,
    marginBottom: 8,
  },
  infoValue: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: 17,
  },
  goalList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  goalTag: {
    backgroundColor: '#29202A',
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  goalText: {
    color: colors.ember,
    fontSize: 11,
    fontWeight: '800',
  },
  recordRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  recordInfo: {
    flex: 1,
  },
  recordName: {
    color: colors.textPrimary,
    fontSize: 12,
    fontWeight: '800',
  },
  recordDate: {
    color: colors.textMuted,
    fontSize: 9,
    marginTop: 4,
  },
  recordWeight: {
    color: colors.ember,
    fontSize: 13,
    fontWeight: '900',
  },
  recordReps: {
    color: colors.textMuted,
    fontSize: 11,
    marginLeft: 5,
  },
  muted: {
    color: colors.textMuted,
    fontSize: 12,
    lineHeight: 19,
  },
  footer: {
    color: colors.textMuted,
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1,
    textAlign: 'center',
    marginTop: 5,
    marginBottom: 20,
  },
  avatarImage: {
  width: '100%',
  height: '100%',
  borderRadius: 100,
},

cameraBadge: {
  position: 'absolute',
  bottom: 0,
  right: 0,
  width: 28,
  height: 28,
  borderRadius: 14,
  backgroundColor: colors.ember,
  alignItems: 'center',
  justifyContent: 'center',
  borderWidth: 2,
  borderColor: colors.ground,
},

cameraBadgeText: {
  color: '#FFFFFF',
  fontSize: 20,
  fontWeight: '900',
},

editButton: {
  backgroundColor: '#29202A',
  borderColor: colors.ember,
  borderWidth: 1,
  borderRadius: 12,
  paddingHorizontal: 14,
  paddingVertical: 10,
  marginTop: 12,
  alignSelf: 'flex-start',
},

editButtonText: {
  color: colors.ember,
  fontSize: 10,
  fontWeight: '900',
  letterSpacing: 1,
},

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
