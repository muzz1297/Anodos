
import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { AnodosLogo } from '../../components/AnodosLogo';
import { colors, radii } from '../../theme';
import type { RootStackParamList } from '../../navigation/RootNavigator';

type Props = NativeStackScreenProps<RootStackParamList, 'Welcome'>;

export default function WelcomeScreen({ navigation }: Props) {
  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        <View style={styles.brand}>
          <AnodosLogo size={76} />

          <Text style={styles.title}>ANODOS</Text>

          <Text style={styles.tagline}>
            BUILT BY DISCIPLINE.
            {'\n'}
            PROVEN BY CONSISTENCY.
          </Text>
        </View>

        <View style={styles.bottom}>
          <Text style={styles.description}>
            Train with purpose. Track your progress.
            {'\n'}
            Compete with the people who push you.
          </Text>

          <TouchableOpacity
            style={styles.primaryButton}
            onPress={() => navigation.navigate('Register')}
            activeOpacity={0.85}
          >
            <Text style={styles.primaryButtonText}>
              CREATE ACCOUNT
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.secondaryButton}
            onPress={() => navigation.navigate('Login')}
            activeOpacity={0.85}
          >
            <Text style={styles.secondaryButtonText}>
              ALREADY HAVE AN ACCOUNT? LOG IN
            </Text>
          </TouchableOpacity>

          <Text style={styles.footer}>
            YOUR WORK. YOUR PROGRESS. YOUR RIVALRY.
          </Text>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.ground,
  },
  content: {
    flex: 1,
    justifyContent: 'space-between',
    paddingHorizontal: 26,
    paddingVertical: 35,
  },
  brand: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: {
    color: colors.textPrimary,
    fontSize: 36,
    fontWeight: '900',
    letterSpacing: 6,
    marginTop: 20,
  },
  tagline: {
    color: colors.ember,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 2,
    lineHeight: 22,
    textAlign: 'center',
    marginTop: 16,
  },
  bottom: {
    width: '100%',
  },
  description: {
    color: colors.textMuted,
    fontSize: 14,
    lineHeight: 23,
    textAlign: 'center',
    marginBottom: 28,
  },
  primaryButton: {
    backgroundColor: colors.ember,
    paddingVertical: 17,
    borderRadius: radii.button,
    alignItems: 'center',
  },
  primaryButtonText: {
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 1.5,
  },
  secondaryButton: {
    paddingVertical: 19,
    alignItems: 'center',
  },
  secondaryButtonText: {
    color: colors.textPrimary,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  footer: {
    color: colors.textMuted,
    fontSize: 9,
    letterSpacing: 1.5,
    textAlign: 'center',
    marginTop: 12,
  },
});
