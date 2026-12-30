import React from 'react';
import { StyleSheet, Text, TouchableOpacity } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import type {
  Person,
  RootStackParamList,
} from '../navigation/RootNavigator';
import { colors } from '../theme';

/** Opens the page where someone can be removed, blocked or reported. */
export function PersonMenuButton({
  person,
  isFriend = false,
}: {
  person: Person;
  isFriend?: boolean;
}) {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { unique_id, username, name } = person;

  return (
    <TouchableOpacity
      style={styles.button}
      onPress={() =>
        navigation.navigate('Person', {
          person: { unique_id, username, name },
          isFriend,
        })
      }
      accessibilityRole="button"
      accessibilityLabel={`Remove, block or report ${name || username}`}
    >
      <Text style={styles.dots}>•••</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: {
    minWidth: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dots: { color: colors.textMuted, fontSize: 13, letterSpacing: 1 },
});
