import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { apiRequest } from '../../lib/api';
import type {
  Person,
  RootStackParamList,
} from '../../navigation/RootNavigator';
import { colors, radii } from '../../theme';

type Props = NativeStackScreenProps<RootStackParamList, 'Blocked'>;

export default function BlockedScreen({ navigation }: Props) {
  const [people, setPeople] = useState<Person[] | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    setFailed(false);

    try {
      setPeople((await apiRequest('/api/blocks')).blocked);
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const unblock = async ({ unique_id }: Person) => {
    try {
      await apiRequest(`/api/blocks/${unique_id}`, 'DELETE');
      setPeople(
        (current) =>
          current?.filter((person) => person.unique_id !== unique_id) ?? null
      );
    } catch (error) {
      Alert.alert(
        'Not unblocked',
        error instanceof Error ? error.message : 'Please try again.'
      );
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <Text style={styles.backText}>‹  BACK</Text>
        </TouchableOpacity>

        <Text style={styles.eyebrow}>PRIVACY</Text>
        <Text style={styles.title}>BLOCKED PEOPLE</Text>
        <Text style={styles.text}>
          They can't find you, send you requests or see your training. Unblocking
          someone doesn't make you friends again.
        </Text>

        {failed ? (
          <>
            <Text style={styles.text}>The list couldn't be loaded.</Text>
            <TouchableOpacity style={styles.button} onPress={load}>
              <Text style={styles.buttonText}>TRY AGAIN</Text>
            </TouchableOpacity>
          </>
        ) : people === null ? (
          <ActivityIndicator color={colors.ember} />
        ) : people.length === 0 ? (
          <Text style={styles.empty}>You haven't blocked anyone.</Text>
        ) : (
          people.map((person) => (
            <View key={person.unique_id} style={styles.row}>
              <View style={styles.person}>
                <Text style={styles.name}>{person.name || person.username}</Text>
                <Text style={styles.username}>@{person.username}</Text>
              </View>
              <TouchableOpacity
                style={styles.button}
                onPress={() => unblock(person)}
                accessibilityLabel={`Unblock ${person.name || person.username}`}
              >
                <Text style={styles.buttonText}>UNBLOCK</Text>
              </TouchableOpacity>
            </View>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.ground },
  content: { flexGrow: 1, padding: 24, paddingBottom: 45 },
  backButton: { alignSelf: 'flex-start', paddingVertical: 10, marginBottom: 25 },
  backText: { color: colors.textMuted, fontSize: 13, fontWeight: '800' },
  eyebrow: {
    color: colors.ember,
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 2,
    marginBottom: 10,
  },
  title: { color: colors.textPrimary, fontSize: 30, fontWeight: '900' },
  text: {
    color: colors.textMuted,
    fontSize: 14,
    lineHeight: 21,
    marginVertical: 14,
  },
  empty: { color: colors.textPrimary, fontSize: 14, marginTop: 10 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  person: { flex: 1 },
  name: { color: colors.textPrimary, fontSize: 15, fontWeight: '800' },
  username: { color: colors.textMuted, fontSize: 13, marginTop: 4 },
  button: {
    borderWidth: 1,
    borderColor: colors.textMuted,
    borderRadius: radii.button,
    paddingVertical: 12,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  buttonText: { color: colors.textPrimary, fontSize: 12, fontWeight: '900' },
});
