import React from 'react';
import { Text } from 'react-native';
import { useRoute, type RouteProp } from '@react-navigation/native';

import {
  showScore,
  timeZoneQuery,
  type Consistency,
} from '../../lib/compete';
import type { RootStackParamList } from '../../navigation/RootNavigator';
import {
  BattleScreen,
  ComparisonCard,
  ScoreCard,
  styles,
} from './BattleScreen';

const CATEGORIES: {
  key: keyof Consistency;
  title: string;
  detail: string;
  unit: string;
}[] = [
  {
    key: 'days_this_week',
    title: 'This Week',
    detail: 'Training days since Monday',
    unit: 'day',
  },
  {
    key: 'days_last_30',
    title: 'Last 30 Days',
    detail: 'Training days',
    unit: 'day',
  },
  {
    key: 'streak_days',
    title: 'Streak',
    detail: 'Days trained without missing one. Rest days are fine.',
    unit: 'day',
  },
];

export default function ConsistencyBattleScreen() {
  const { params } =
    useRoute<RouteProp<RootStackParamList, 'ConsistencyBattle'>>();

  return (
    <BattleScreen<{ currentUser: Consistency; rival: Consistency }>
      title="CONSISTENCY"
      emoji="🔥"
      question="WHO SHOWS UP MORE?"
      description="Select someone from your gym circle to compare training days and streaks."
      chosenRival={params?.rival}
      endpoint={(rivalId) =>
        `/api/rivalry/${rivalId}/consistency?${timeZoneQuery()}`
      }
    >
      {({ currentUser, rival }, rivalName) => {
        const leads = CATEGORIES.map(
          ({ key }) => (currentUser[key] ?? 0) - (rival[key] ?? 0)
        );

        return (
          <>
            <ScoreCard
              label="CATEGORIES WON"
              note="Several workouts on one day count as one training day."
              mine={leads.filter((lead) => lead > 0).length}
              theirs={leads.filter((lead) => lead < 0).length}
              rivalName={rivalName}
            />

            <Text style={styles.sectionTitle}>HEAD TO HEAD</Text>

            {CATEGORIES.map(({ key, title, detail, unit }, index) => (
              <ComparisonCard
                key={key}
                title={title}
                detail={detail}
                lead={leads[index]}
                mine={{ label: 'YOU', value: showScore(currentUser[key], unit) }}
                theirs={{
                  label: rivalName.toUpperCase(),
                  value: showScore(rival[key], unit),
                }}
              />
            ))}
          </>
        );
      }}
    </BattleScreen>
  );
}
