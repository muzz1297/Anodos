import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import { colors, radii } from '../theme';

/** Fills the screen with an explanation and one button. */
export const Notice = (props: {
  title: string;
  text: string;
  button: string;
  onPress: () => void;
}) => (
  <View style={styles.notice}>
    <Text style={styles.title}>{props.title}</Text>
    <Text style={styles.text}>{props.text}</Text>
    <TouchableOpacity style={styles.button} onPress={props.onPress}>
      <Text style={styles.buttonText}>{props.button}</Text>
    </TouchableOpacity>
  </View>
);

const styles = StyleSheet.create({
  notice: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingBottom: 60,
    gap: 16,
  },
  title: {
    color: colors.textPrimary,
    fontSize: 24,
    fontWeight: '900',
  },
  text: {
    color: colors.textMuted,
    fontSize: 15,
    lineHeight: 22,
  },
  button: {
    backgroundColor: colors.ember,
    borderRadius: radii.button,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 8,
  },
  buttonText: {
    color: colors.ground,
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 1,
  },
});
