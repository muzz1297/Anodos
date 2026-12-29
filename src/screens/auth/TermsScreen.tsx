
import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  StatusBar,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/RootNavigator';

type Props = NativeStackScreenProps<RootStackParamList, 'Terms'>;

const sections = [
  {
    title: '1. PURPOSE OF THE APPLICATION',
    body: `ANODOS provides a platform to record and monitor workouts, track personal fitness progress, share achievements, compare performance, and participate voluntarily in challenges and leaderboards.

ANODOS is a fitness tracking and motivational platform. It does not provide medical advice, professional fitness training or personalised exercise recommendations.`,
  },
  {
    title: '2. ACCEPTANCE OF TERMS',
    body: `By registering or using ANODOS, users confirm that they have read and understood these Terms, agree to comply with them, understand the limitations of the platform, and accept responsibility for their personal fitness activities.

Users who do not agree must not register or use the Application.`,
  },
  {
    title: '3. HEALTH AND FITNESS DISCLAIMER',
    body: `Physical activities involve inherent risks. Every individual has different physical capabilities, fitness levels and health conditions.

ANODOS does not assess users' medical conditions or physical fitness. Users should exercise responsibly, respect their limitations and seek professional guidance whenever necessary.

Never attempt an exercise or weight simply because another user has achieved it. Stop exercising if you experience pain, dizziness or unusual discomfort.`,
  },
  {
    title: '4. WORKOUT COMPARISONS AND PERFORMANCE TRACKING',
    body: `Workout comparisons are intended exclusively for informational and motivational purposes.

Fitness achievements displayed by other users are not recommended exercise targets. Users are not required or encouraged to match or exceed another person's performance.

Participation in competitive activities is voluntary. Users are responsible for assessing their own fitness levels before undertaking physical activities.`,
  },
  {
    title: '5. PERSONAL RESPONSIBILITY',
    body: `Users are responsible for ensuring that their activities are appropriate for their health conditions and physical capabilities.

Users should:
• Select exercises suitable for their fitness levels.
• Follow appropriate workout techniques.
• Avoid unnecessary physical exertion.
• Use suitable fitness equipment.
• Maintain adequate rest and recovery.
• Seek professional guidance when required.
• Stop activities when experiencing physical discomfort.`,
  },
  {
    title: '6. VOLUNTARY PARTICIPATION',
    body: `Workouts, challenges, rankings and performance comparisons are entirely voluntary.

Users may discontinue participation in any challenge at their discretion. Rankings and achievements are intended to encourage consistency, not competition beyond personal capabilities.

Personal health and well-being should always take priority over performance achievements.`,
  },
  {
    title: '7. ACCURACY OF WORKOUT INFORMATION',
    body: `Workout information may be entered directly by users. ANODOS does not guarantee the accuracy, completeness or authenticity of user-submitted workout records.

Achievements may not be independently verified. Other users' workout information must not be interpreted as professional exercise recommendations.`,
  },
  {
    title: '8. LIMITATION OF LIABILITY',
    body: `To the maximum extent permitted by applicable law, ANODOS and its associated representatives shall not be held liable for injuries or health complications arising solely from users' voluntary exercise decisions, exceeding their capabilities, attempting to match another user's performance, or relying on unverified workout information.

Nothing in these Terms excludes or restricts liability that cannot legally be excluded under applicable law.`,
  },
  {
    title: '9. USER ACKNOWLEDGMENT OF RISKS',
    body: `Users acknowledge that physical exercise involves inherent risks, fitness performance varies between individuals, workout comparisons are not professional guidance, and participation in challenges is voluntary.

Users accept responsibility for making informed decisions about their physical activities.`,
  },
  {
    title: '10. INDEMNIFICATION',
    body: `To the extent permitted by applicable law, users agree to indemnify and hold harmless the Application owner and associated representatives against reasonable third-party claims arising directly from violations of these Terms, deliberate misuse, fraudulent information, unlawful conduct or unauthorised use of another person's account or information.

This does not apply to liabilities arising from the Application provider's own unlawful conduct or liabilities that cannot legally be transferred.`,
  },
  {
    title: '11. USER CONDUCT AND COMMUNITY STANDARDS',
    body: `Users must use ANODOS responsibly and respectfully.

Users must not:
• Publish deliberately false workout achievements.
• Encourage unsafe physical activities.
• Harass, threaten, intimidate or body-shame others.
• Pressure other users through workout comparisons.
• Upload inappropriate or unlawful content.
• Impersonate another person.
• Misuse the platform for unauthorised commercial purposes.

ANODOS may restrict or suspend accounts that violate these conditions.`,
  },
  {
    title: '12. FRIENDS, CHALLENGES AND LEADERBOARDS',
    body: `Connecting with another user does not require accepting challenges or competing with that person.

Users may choose whether to participate in challenges and may stop participating voluntarily. Leaderboards are motivational features and do not establish medical fitness, athletic ability or personal health status.

Users must respect other members' individual limits and must never pressure another person to train through pain, injury or exhaustion.`,
  },
  {
    title: '13. PRIVACY AND DATA PROTECTION',
    body: `ANODOS may process information necessary to provide its services, including registration details, workout records, fitness achievements, activity history and profile information.

Personal information will be handled in accordance with the ANODOS Privacy Policy and applicable data protection laws.

Sharing of personal workout records should remain subject to the visibility and privacy controls provided by the Application.`,
  },
  {
    title: '14. ACCOUNT RESPONSIBILITY',
    body: `Users are responsible for protecting their login credentials and account access.

Accounts must not be shared, impersonated or used fraudulently. Users should notify ANODOS if they suspect unauthorised access to their accounts.`,
  },
  {
    title: '15. AGE ELIGIBILITY',
    body: `Users must be at least 18 years old to register and use ANODOS.

By creating an account, users confirm that they meet this minimum age requirement.`,
  },
  {
    title: '16. APPLICATION AVAILABILITY',
    body: `ANODOS will make reasonable efforts to maintain platform availability and functionality. However, uninterrupted or error-free operation cannot be guaranteed.

Temporary technical interruptions, maintenance, synchronisation delays and feature unavailability may occur.`,
  },
  {
    title: '17. INTELLECTUAL PROPERTY AND USER CONTENT',
    body: `ANODOS branding, software, design and original platform materials must not be copied or misused without permission.

Users retain ownership of content they create. By sharing content through ANODOS, users grant the Application permission to host, display and process that content as necessary to provide the service and according to their chosen sharing settings.`,
  },
  {
    title: '18. MODIFICATION OF TERMS',
    body: `ANODOS may update these Terms when necessary. Users will be informed of material changes through appropriate notifications.

Where renewed acceptance is required, users may be asked to review and accept the revised Terms before continuing to use affected services.`,
  },
  {
    title: '19. SUSPENSION OR TERMINATION',
    body: `ANODOS may suspend, restrict or terminate access in cases involving violations of these Terms, misuse of features, fraudulent activities, inappropriate behaviour or actions that compromise platform security or integrity.`,
  },
  {
    title: '20. GOVERNING LAW',
    body: `These Terms are governed by the applicable laws of India.

Subject to mandatory statutory rights and jurisdiction requirements, disputes arising from the use of ANODOS shall be subject to the jurisdiction of the competent courts in Mumbai, Maharashtra.`,
  },
  {
    title: '21. SEVERABILITY',
    body: `If any provision of these Terms is determined to be invalid or unenforceable, the remaining provisions shall continue to remain effective to the extent permitted by applicable law.`,
  },
];

export default function TermsScreen({ navigation }: Props) {
  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" />

      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <Text style={styles.backText}>‹</Text>
        </TouchableOpacity>

        <View>
          <Text style={styles.eyebrow}>ANODOS / LEGAL</Text>
          <Text style={styles.heading}>TERMS & CONDITIONS</Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.introCard}>
          <Text style={styles.introTitle}>YOUR TRAINING. YOUR RESPONSIBILITY.</Text>
          <Text style={styles.introText}>
            Please read these Terms carefully before creating your ANODOS account.
          </Text>
          <Text style={styles.version}>TERMS VERSION 1.0</Text>
        </View>

        {sections.map((section) => (
          <View key={section.title} style={styles.section}>
            <Text style={styles.sectionTitle}>{section.title}</Text>
            <Text style={styles.sectionBody}>{section.body}</Text>
          </View>
        ))}

        <View style={styles.safetyCard}>
          <Text style={styles.safetyEyebrow}>FITNESS SAFETY REMINDER</Text>
          <Text style={styles.safetyTitle}>
            Your Fitness. Your Pace. Your Responsibility.
          </Text>
          <Text style={styles.safetyBody}>
            Every individual's fitness journey is unique. Workout comparisons
            are intended to inspire and motivate, not to encourage exercising
            beyond personal capabilities.
            {'\n\n'}
            Please exercise responsibly, respect your physical limitations,
            and seek professional guidance whenever necessary.
            {'\n\n'}
            Personal progress matters more than competing with others.
          </Text>
        </View>

        <Text style={styles.footer}>
          BUILT BY DISCIPLINE. PROVEN BY CONSISTENCY.
        </Text>
        <Text style={styles.copyright}>
          © {new Date().getFullYear()} ANODOS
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 15,
    paddingHorizontal: 20,
    paddingVertical: 15,
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#171B25',
    borderWidth: 1,
    borderColor: '#303744',
    alignItems: 'center',
    justifyContent: 'center',
  },
  backText: {
    color: '#FFFFFF',
    fontSize: 32,
    lineHeight: 36,
  },
  eyebrow: {
    color: '#8B95A5',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 2,
  },
  heading: {
    color: '#FFFFFF',
    fontSize: 19,
    fontWeight: '900',
    marginTop: 5,
  },
  content: {
    padding: 22,
    paddingBottom: 45,
  },
  introCard: {
    backgroundColor: '#151923',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#2B303B',
    padding: 20,
    marginBottom: 25,
  },
  introTitle: {
    color: '#FF7043',
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 1,
  },
  introText: {
    color: '#A8B0BE',
    fontSize: 12,
    lineHeight: 20,
    marginTop: 12,
  },
  version: {
    color: '#8993A3',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.5,
    marginTop: 16,
  },
  section: {
    marginBottom: 25,
  },
  sectionTitle: {
    color: '#FF7043',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1.2,
    marginBottom: 10,
  },
  sectionBody: {
    color: '#B2BAC7',
    fontSize: 12,
    lineHeight: 21,
  },
  safetyCard: {
    backgroundColor: '#201B19',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#75412D',
    padding: 20,
    marginTop: 8,
  },
  safetyEyebrow: {
    color: '#FF7043',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1.5,
  },
  safetyTitle: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '900',
    lineHeight: 25,
    marginTop: 12,
  },
  safetyBody: {
    color: '#C5B9B2',
    fontSize: 12,
    lineHeight: 21,
    marginTop: 12,
  },
  footer: {
    color: '#FF7043',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1.5,
    textAlign: 'center',
    marginTop: 35,
  },
  copyright: {
    color: '#596273',
    fontSize: 10,
    textAlign: 'center',
    marginTop: 12,
  },
});
