
import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  StatusBar,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/RootNavigator';

type Props = NativeStackScreenProps<RootStackParamList, 'About'>;

export default function AboutScreen({ navigation }: Props) {
  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" />

      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <Text style={styles.backText}>‹</Text>
          </TouchableOpacity>

          <View>
            <Text style={styles.eyebrow}>ANODOS / INFORMATION</Text>
            <Text style={styles.heading}>ABOUT</Text>
          </View>
        </View>

        <View style={styles.brandSection}>
          <Image
  source={require('../../../assets/images/anodos-logo.webp')}
  style={styles.logoImage}
  resizeMode="contain"
/>

          <Text style={styles.appName}>ANODOS</Text>
          <Text style={styles.tagline}>
            BUILT BY DISCIPLINE.{'\n'}PROVEN BY CONSISTENCY.
          </Text>

          <View style={styles.versionBadge}>
            <Text style={styles.versionText}>VERSION 1.0</Text>
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>OUR PURPOSE</Text>
          <Text style={styles.description}>
            ANODOS is built for people who take their training seriously.
            Track your workouts, build consistency, record your personal
            records and compete with your friends.
          </Text>
          <Text style={styles.description}>
            Every workout counts. Every improvement matters.
          </Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>WHAT WE BELIEVE</Text>

          <View style={styles.valueRow}>
            <Text style={styles.valueIcon}>🔥</Text>
            <View style={styles.valueContent}>
              <Text style={styles.valueTitle}>Discipline</Text>
              <Text style={styles.valueDescription}>
                Show up even when motivation is missing.
              </Text>
            </View>
          </View>

          <View style={styles.valueRow}>
            <Text style={styles.valueIcon}>📈</Text>
            <View style={styles.valueContent}>
              <Text style={styles.valueTitle}>Progress</Text>
              <Text style={styles.valueDescription}>
                Improve yourself one session at a time.
              </Text>
            </View>
          </View>

          <View style={styles.valueRow}>
            <Text style={styles.valueIcon}>🤝</Text>
            <View style={styles.valueContent}>
              <Text style={styles.valueTitle}>Competition</Text>
              <Text style={styles.valueDescription}>
                Push each other to become stronger.
              </Text>
            </View>
          </View>
        </View>

        <Text style={styles.footer}>
          YOUR TRAINING. YOUR RECORD.
        </Text>

        <Text style={styles.copyright}>
          © {new Date().getFullYear()} ANODOS. ALL RIGHTS RESERVED.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0B0E14',
  },
  content: {
    padding: 24,
    paddingBottom: 50,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 18,
    marginTop: 25,
    marginBottom: 35,
  },
  backButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#171B25',
    borderWidth: 1,
    borderColor: '#303744',
    alignItems: 'center',
    justifyContent: 'center',
  },
  backText: {
    color: '#FFFFFF',
    fontSize: 34,
    lineHeight: 38,
  },
  eyebrow: {
    color: '#8B95A5',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 2,
  },
  heading: {
    color: '#FFFFFF',
    fontSize: 32,
    fontWeight: '900',
    marginTop: 5,
  },
  brandSection: {
    alignItems: 'center',
    marginBottom: 35,
  },
  logoImage: {
  width: 130,
  height: 130,
  marginBottom: 18,
},
  appName: {
    color: '#FFFFFF',
    fontSize: 30,
    fontWeight: '900',
    letterSpacing: 5,
  },
  tagline: {
    color: '#8993A3',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 2,
    textAlign: 'center',
    lineHeight: 20,
    marginTop: 12,
  },
  versionBadge: {
    borderWidth: 1,
    borderColor: '#FF7043',
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 7,
    marginTop: 18,
  },
  versionText: {
    color: '#FF7043',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1.5,
  },
  card: {
    backgroundColor: '#151923',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#2B303B',
    padding: 20,
    marginBottom: 20,
  },
  sectionTitle: {
    color: '#FF7043',
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 2,
    marginBottom: 16,
  },
  description: {
    color: '#A8B0BE',
    fontSize: 13,
    lineHeight: 22,
    marginBottom: 12,
  },
  valueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 14,
  },
  valueIcon: {
    fontSize: 23,
    marginRight: 14,
  },
  valueContent: {
    flex: 1,
  },
  valueTitle: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  valueDescription: {
    color: '#8993A3',
    fontSize: 11,
    marginTop: 4,
  },
  footer: {
    color: '#FF7043',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 2,
    textAlign: 'center',
    marginTop: 15,
  },
  copyright: {
    color: '#596273',
    fontSize: 10,
    textAlign: 'center',
    marginTop: 12,
  },
});
