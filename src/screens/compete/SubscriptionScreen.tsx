import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  AppState,
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { PurchasesPackage } from 'react-native-purchases';

import { apiRequest } from '../../lib/api';
import { billingPeriod, type CompeteStatus } from '../../lib/compete';
import type { RootStackParamList } from '../../navigation/RootNavigator';
import {
  buy,
  canPurchase,
  connectPurchases,
  getPlans,
  getRenewal,
  refreshCompete,
  restore,
  type Renewal,
} from '../../services/purchases';
import { colors, radii } from '../../theme';

type Props = NativeStackScreenProps<RootStackParamList, 'Subscription'>;

const PLAY_SUBSCRIPTIONS =
  'https://play.google.com/store/account/subscriptions';

const formatDate = (date: string) =>
  new Date(date).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

const messageOf = (error: unknown) =>
  error instanceof Error && error.message ? error.message : 'Please try again.';

export default function SubscriptionScreen({ navigation }: Props) {
  const [compete, setCompete] = useState<CompeteStatus | null>(null);
  const [plans, setPlans] = useState<PurchasesPackage[]>([]);
  const [renewal, setRenewal] = useState<Renewal | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  // Google's payment screen makes the app active again when it closes.
  const paying = useRef(false);

  const load = useCallback(async () => {
    try {
      setError('');
      const { user } = await apiRequest('/api/auth/me');
      let status: CompeteStatus = user.compete;
      // Without the store, subscribers still see their status.
      const known = canPurchase
        ? await connectPurchases(user.id)
            .then(getRenewal)
            .catch(() => null)
        : null;

      // Paid, but the news hasn't reached the server yet.
      if (known && status.source !== 'subscription') {
        status = await refreshCompete().catch(() => status);
      }
      if (canPurchase && status.source !== 'subscription') {
        setPlans(await getPlans());
      }

      setRenewal(known);
      setCompete(status);
    } catch (err) {
      setError(messageOf(err));
    }
  }, []);

  useEffect(() => {
    load();

    // Coming back from Google Play, where they may have cancelled.
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active' && !paying.current) load();
    });
    return () => subscription.remove();
  }, [load]);

  const run = async (action: () => Promise<void>, failure: string) => {
    paying.current = true;
    setBusy(true);

    try {
      await action();
    } catch (err) {
      Alert.alert(failure, messageOf(err));
    } finally {
      paying.current = false;
      setBusy(false);
      load();
    }
  };

  const unlock = async () => {
    // Paid by now, so a problem from here on must not look like a failed
    // payment. RevenueCat also tells the server by itself.
    const active = await refreshCompete()
      .then(({ source }) => source === 'subscription')
      .catch(() => false);

    if (active) {
      Alert.alert(
        'YOU HAVE ANODOS COMPETE',
        'Battles unlock with every friend who also has it.'
      );
    } else {
      Alert.alert(
        'Purchase received',
        'COMPETE unlocks in a few minutes. You don\'t need to pay again.'
      );
    }
  };

  const subscribe = (plan: PurchasesPackage) =>
    run(async () => {
      const result = await buy(plan);

      if (result === 'BOUGHT') await unlock();
      if (result === 'PENDING') {
        Alert.alert(
          'Payment pending',
          'COMPETE unlocks as soon as your payment goes through. You don\'t need to pay again.'
        );
      }
    }, 'Purchase not completed');

  const restorePurchase = () =>
    run(async () => {
      if (await restore()) await unlock();
      else {
        Alert.alert(
          'Nothing to restore',
          'This Google account has no active ANODOS COMPETE subscription.'
        );
      }
    }, 'Purchase not restored');

  const subscribed = compete?.source === 'subscription';

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backButton}
        >
          <Text style={styles.backText}>‹  BACK</Text>
        </TouchableOpacity>

        <Text style={styles.eyebrow}>ANODOS COMPETE</Text>
        <Text style={styles.title}>
          {subscribed ? 'YOUR SUBSCRIPTION' : 'CHOOSE YOUR PLAN'}
        </Text>
        <Text style={styles.subtitle}>
          PR battles, consistency battles, challenges and the leaderboard, with
          every friend who also has COMPETE. TRAIN is free and stays free, with
          or without a subscription.
        </Text>

        {!compete && !error && <ActivityIndicator color={colors.ember} />}

        {compete && subscribed && (
          <>
            <View style={styles.card}>
              <Text style={styles.cardLabel}>STATUS</Text>
              <Text style={styles.cardText}>ACTIVE</Text>
              {renewal?.date && (
                <Text style={styles.note}>
                  {renewal.renews
                    ? `Renews on ${formatDate(renewal.date)}.`
                    : `Cancelled. You keep COMPETE until ${formatDate(renewal.date)}.`}
                </Text>
              )}
            </View>

            <TouchableOpacity
              style={styles.primaryButton}
              onPress={() =>
                Linking.openURL(renewal?.managementUrl ?? PLAY_SUBSCRIPTIONS)
              }
            >
              <Text style={styles.primaryButtonText}>MANAGE OR CANCEL</Text>
            </TouchableOpacity>
          </>
        )}

        {compete && !subscribed && (
          <>
            {compete.trial_available && (
              <Text style={styles.notice}>
                You still have a free month. Start it on the COMPETE tab, no
                payment needed.
              </Text>
            )}
            {compete.source === 'trial' && compete.trial_ends_at && (
              <Text style={styles.notice}>
                Your free month runs until {formatDate(compete.trial_ends_at)}{' '}
                and ends by itself. If you subscribe before that, you pay from
                today.
              </Text>
            )}

            {plans.map((plan) => {
              const period = billingPeriod(plan.product.subscriptionPeriod);

              return (
                <TouchableOpacity
                  key={plan.identifier}
                  style={[styles.plan, busy && styles.disabled]}
                  disabled={busy}
                  onPress={() => subscribe(plan)}
                >
                  <View style={styles.planInfo}>
                    <Text style={styles.planPrice}>
                      {plan.product.priceString}
                    </Text>
                    {period && (
                      <Text style={styles.planPeriod}>every {period}</Text>
                    )}
                  </View>
                  <Text style={styles.planButton}>SUBSCRIBE →</Text>
                </TouchableOpacity>
              );
            })}

            {plans.length > 0 ? (
              <>
                <Text style={styles.note}>
                  The subscription renews automatically at this price until you
                  cancel. Cancel any time under Settings {'>'} Compete
                  Subscription or in Google Play. You keep COMPETE until the end
                  of the period you paid for.
                </Text>

                <TouchableOpacity
                  style={[styles.restoreButton, busy && styles.disabled]}
                  disabled={busy}
                  onPress={restorePurchase}
                >
                  <Text style={styles.restoreText}>RESTORE PURCHASE</Text>
                </TouchableOpacity>
              </>
            ) : (
              <Text style={styles.notice}>
                Subscriptions aren't available right now. Your workouts and
                records are safe.
              </Text>
            )}
          </>
        )}

        {error !== '' && (
          <>
            <Text style={styles.errorText}>{error}</Text>
            <TouchableOpacity style={styles.primaryButton} onPress={load}>
              <Text style={styles.primaryButtonText}>TRY AGAIN</Text>
            </TouchableOpacity>
          </>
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
  notice: {
    color: colors.textPrimary,
    fontSize: 13,
    lineHeight: 20,
    marginBottom: 20,
  },
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radii.card,
    padding: 18,
  },
  cardLabel: {
    color: colors.textMuted,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
    marginBottom: 6,
  },
  cardText: { color: colors.textPrimary, fontSize: 16, fontWeight: '900' },
  plan: {
    backgroundColor: colors.surface,
    borderColor: colors.ember,
    borderWidth: 1,
    borderRadius: radii.card,
    padding: 18,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
  },
  planInfo: { flex: 1 },
  planPrice: { color: colors.textPrimary, fontSize: 22, fontWeight: '900' },
  planPeriod: { color: colors.textMuted, fontSize: 13, marginTop: 3 },
  planButton: {
    color: colors.ember,
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1,
  },
  note: {
    color: colors.textMuted,
    fontSize: 12,
    lineHeight: 18,
    marginTop: 10,
  },
  restoreButton: { alignItems: 'center', paddingVertical: 17, marginTop: 12 },
  restoreText: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1,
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
