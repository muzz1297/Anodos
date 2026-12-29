import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import RestDayPicker from '../../components/RestDayPicker';
import { apiRequest } from '../../lib/api';
import { timeZoneQuery } from '../../lib/compete';
import { listWeekdays, type RestDayStatus } from '../../lib/restDays';
import type { RootStackParamList } from '../../navigation/RootNavigator';
import { colors, radii } from '../../theme';

type Props = NativeStackScreenProps<RootStackParamList, 'RestDays'>;

export default function RestDaysScreen({ navigation }: Props) {
  const [status, setStatus] = useState<RestDayStatus | null>(null);
  const [days, setDays] = useState<number[]>([]);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      setError('');
      const { user } = await apiRequest(`/api/auth/me?${timeZoneQuery()}`);
      setStatus(user);
      setDays(user.next_rest_days?.days ?? user.rest_days ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Please try again.');
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const save = async () => {
    const isFirstChoice = !status?.rest_days;

    try {
      setSaving(true);
      setError('');
      const saved: RestDayStatus = await apiRequest(
        `/api/auth/rest-days?${timeZoneQuery()}`,
        'PATCH',
        { rest_days: days }
      );

      // A change only starts on Monday, so stay here and show that.
      if (isFirstChoice) navigation.goBack();
      else setStatus(saved);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const planned = status?.next_rest_days?.days ?? status?.rest_days;
  const unchanged = planned?.join() === days.join();

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backButton}
        >
          <Text style={styles.backText}>‹  BACK</Text>
        </TouchableOpacity>

        <Text style={styles.eyebrow}>YOUR STREAK</Text>
        <Text style={styles.title}>REST DAYS</Text>
        <Text style={styles.subtitle}>
          Which days do you rest each week? They never break your streak. Missing
          any other day does.
        </Text>

        {status ? (
          <>
            <RestDayPicker value={days} onChange={setDays} />

            {status.rest_days && (
              <View style={styles.card}>
                <Text style={styles.cardLabel}>THIS WEEK</Text>
                <Text style={styles.cardText}>
                  {listWeekdays(status.rest_days)}
                </Text>

                {status.next_rest_days && (
                  <>
                    <Text style={[styles.cardLabel, styles.nextLabel]}>
                      FROM NEXT MONDAY
                    </Text>
                    <Text style={styles.cardText}>
                      {listWeekdays(status.next_rest_days.days)}
                    </Text>
                  </>
                )}

                <Text style={styles.note}>
                  Changes start next Monday, so a missed day can't become a rest
                  day afterwards.
                </Text>
              </View>
            )}
          </>
        ) : (
          !error && <ActivityIndicator color={colors.ember} />
        )}

        {error ? <Text style={styles.errorText}>{error}</Text> : null}

        {status ? (
          <TouchableOpacity
            style={[
              styles.primaryButton,
              (saving || unchanged || days.length === 0) && styles.disabled,
            ]}
            onPress={save}
            disabled={saving || unchanged || days.length === 0}
          >
            <Text style={styles.primaryButtonText}>
              {saving ? 'SAVING...' : 'SAVE REST DAYS'}
            </Text>
          </TouchableOpacity>
        ) : (
          error !== '' && (
            <TouchableOpacity style={styles.primaryButton} onPress={load}>
              <Text style={styles.primaryButtonText}>TRY AGAIN</Text>
            </TouchableOpacity>
          )
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.ground },
  content: { flexGrow: 1, padding: 24 },
  backButton: { alignSelf: 'flex-start', paddingVertical: 10 },
  backText: { color: colors.textMuted, fontSize: 13, fontWeight: '700' },
  eyebrow: {
    color: colors.ember,
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 2,
    marginTop: 30,
    marginBottom: 10,
  },
  title: {
    color: colors.textPrimary,
    fontSize: 29,
    fontWeight: '900',
    letterSpacing: 1,
  },
  subtitle: {
    color: colors.textMuted,
    fontSize: 13,
    lineHeight: 21,
    marginTop: 12,
    marginBottom: 25,
  },
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radii.card,
    padding: 18,
    marginTop: 25,
  },
  cardLabel: {
    color: colors.textMuted,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
    marginBottom: 6,
  },
  nextLabel: { color: colors.ember, marginTop: 16 },
  cardText: { color: colors.textPrimary, fontSize: 14, fontWeight: '700' },
  note: {
    color: colors.textMuted,
    fontSize: 12,
    lineHeight: 18,
    marginTop: 16,
  },
  errorText: { color: '#FF7777', fontSize: 12, lineHeight: 18, marginTop: 18 },
  primaryButton: {
    backgroundColor: colors.ember,
    paddingVertical: 17,
    borderRadius: radii.button,
    alignItems: 'center',
    marginTop: 30,
  },
  disabled: { opacity: 0.5 },
  primaryButtonText: {
    color: colors.textPrimary,
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1,
  },
});
