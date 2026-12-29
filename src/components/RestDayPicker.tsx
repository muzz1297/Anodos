import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import { MAX_REST_DAYS, WEEKDAYS } from '../lib/restDays';
import { colors } from '../theme';

type Props = { value: number[]; onChange: (days: number[]) => void };

export default function RestDayPicker({ value, onChange }: Props) {
  const trainingDays = 7 - value.length;

  return (
    <View>
      <View style={styles.row}>
        {WEEKDAYS.map((name, day) => {
          const selected = value.includes(day);
          const disabled = !selected && value.length >= MAX_REST_DAYS;

          return (
            <TouchableOpacity
              key={name}
              style={[
                styles.day,
                selected && styles.daySelected,
                disabled && styles.dayDisabled,
              ]}
              disabled={disabled}
              onPress={() =>
                onChange(
                  selected
                    ? value.filter((other) => other !== day)
                    : [...value, day].sort((a, b) => a - b)
                )
              }
              accessibilityRole="checkbox"
              accessibilityLabel={name}
              accessibilityState={{ checked: selected, disabled }}
            >
              <Text style={[styles.dayText, selected && styles.dayTextSelected]}>
                {name.slice(0, 3).toUpperCase()}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <Text style={styles.summary}>
        {value.length === 0
          ? 'Choose at least one rest day.'
          : `Your goal: ${trainingDays} training days a week.`}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: 6,
  },
  day: {
    flex: 1,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 9,
    alignItems: 'center',
    backgroundColor: colors.surface,
  },
  daySelected: {
    borderColor: colors.ember,
    backgroundColor: '#302018',
  },
  dayDisabled: {
    opacity: 0.4,
  },
  dayText: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: '700',
  },
  dayTextSelected: {
    color: colors.ember,
  },
  summary: {
    color: colors.textMuted,
    fontSize: 12,
    marginTop: 12,
  },
});
