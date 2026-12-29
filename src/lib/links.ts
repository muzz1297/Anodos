import { Alert, Linking } from 'react-native';

import { API_BASE_URL } from './api';

/** The same page as in the Play Store, so there is only one version of it. */
export const openPrivacyPolicy = () => {
  Linking.openURL(`${API_BASE_URL}/privacy`).catch(() =>
    Alert.alert('Unable to open the page', 'Please try again later.')
  );
};
