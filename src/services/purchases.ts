import { Platform } from 'react-native';
import Purchases, {
  PURCHASES_ERROR_CODE,
  type CustomerInfo,
  type PurchasesPackage,
} from 'react-native-purchases';

import { apiRequest } from '../lib/api';
import type { CompeteStatus } from '../lib/compete';

const API_KEY =
  process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY?.trim() ?? '';

/**
 * False when this build can't sell anything. A Test Store key counts as well,
 * because RevenueCat deliberately crashes release builds that use one.
 */
export const canPurchase =
  Platform.OS === 'android' &&
  API_KEY !== '' &&
  (__DEV__ || !API_KEY.startsWith('test_'));

let connection: Promise<void> = Promise.resolve();

/**
 * Links purchases on this phone to the logged-in account. Runs at every start,
 * so a payment that was still pending is picked up when it goes through. There
 * is nothing to undo at logout: the next login switches the account.
 */
export function connectPurchases(userId: string): Promise<void> {
  if (!canPurchase) return Promise.resolve();

  // One after the other, so the last account always wins.
  connection = connection
    .catch(() => undefined)
    .then(async () => {
      if (!(await Purchases.isConfigured())) {
        Purchases.configure({ apiKey: API_KEY, appUserID: userId });
      } else if ((await Purchases.getAppUserID()) !== userId) {
        await Purchases.logIn(userId);
      }
    });

  return connection;
}

/** The plans set up on RevenueCat, with prices in the user's currency. */
export async function getPlans(): Promise<PurchasesPackage[]> {
  return (await Purchases.getOfferings()).current?.availablePackages ?? [];
}

export type Renewal = {
  renews: boolean;
  date: string | null;
  managementUrl: string | null;
};

const renewalFrom = (info: CustomerInfo): Renewal | null => {
  const entitlement = Object.values(info.entitlements.active)[0];

  return entitlement
    ? {
        renews: entitlement.willRenew,
        date: entitlement.expirationDate,
        managementUrl: info.managementURL,
      }
    : null;
};

export async function getRenewal(): Promise<Renewal | null> {
  // The user may just have cancelled in Google Play.
  await Purchases.invalidateCustomerInfoCache();
  return renewalFrom(await Purchases.getCustomerInfo());
}

export async function buy(
  plan: PurchasesPackage
): Promise<'BOUGHT' | 'CANCELLED' | 'PENDING'> {
  try {
    await Purchases.purchasePackage(plan);
    return 'BOUGHT';
  } catch (error: any) {
    if (error?.userCancelled) return 'CANCELLED';
    if (error?.code === PURCHASES_ERROR_CODE.PAYMENT_PENDING_ERROR) {
      return 'PENDING';
    }
    if (
      error?.code === PURCHASES_ERROR_CODE.PRODUCT_ALREADY_PURCHASED_ERROR ||
      error?.code === PURCHASES_ERROR_CODE.RECEIPT_ALREADY_IN_USE_ERROR
    ) {
      throw new Error(
        'This Google account already has a subscription. Tap RESTORE PURCHASE to use it here.'
      );
    }
    throw error;
  }
}

/** False if this Google account has no subscription. */
export async function restore(): Promise<boolean> {
  return renewalFrom(await Purchases.restorePurchases()) !== null;
}

/** The server decides who has Compete. It asks RevenueCat, not the app. */
export async function refreshCompete(): Promise<CompeteStatus> {
  return (await apiRequest('/api/compete/subscription/refresh', 'POST'))
    .compete;
}
