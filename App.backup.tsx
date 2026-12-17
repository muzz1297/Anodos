import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, SafeAreaView, ScrollView, TextInput } from 'react-native';
import { colors, radii } from './src/theme';
import { AnodosLogo } from './src/components/AnodosLogo';
import { useWorkoutStore } from './src/store/workoutStore';
import { evaluateWorkoutPRs, CompletedSet, DetectedPR } from './src/services/prEngine';

export default function App() {
  const [tab, setTab] = useState<'TRAIN' | 'COMPETE'>('TRAIN');
  const [lastPRs, setLastPRs] = useState<DetectedPR[]>([]);
  const { workoutType, exercises, unitPreference, toggleUnit, addExercise, addSet, updateSet, finishWorkout } = useWorkoutStore();

  const handleFinish = () => {
    const setsByExercise = new Map<string, CompletedSet[]>();
    exercises.forEach((ex) => {
      const completed = ex.sets
        .filter((s) => (parseFloat(s.weight) > 0 || ex.isBodyweight) && parseInt(s.reps, 10) > 0)
        .map((s) => ({ exerciseId: ex.exerciseId, weight: parseFloat(s.weight) || 0, reps: parseInt(s.reps, 10) || 0, unit: unitPreference }));
      if (completed.length) setsByExercise.set(ex.exerciseId, completed);
    });

    const historicalBests = new Map();
    historicalBests.set('1', { maxWeight: 0, maxReps: 30, maxVolume: 0, maxE1RM: 0 });
    historicalBests.set('2', { maxWeight: 100, maxReps: 10, maxVolume: 3000, maxE1RM: 120 });

    const detected = evaluateWorkoutPRs(setsByExercise, historicalBests);
    setLastPRs(detected);
    finishWorkout();
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <View style={styles.logoRow}>
          <AnodosLogo size={36} />
          <Text style={styles.appTitle}>ANODOS</Text>
        </View>
        <TouchableOpacity style={styles.unitBtn} onPress={toggleUnit}>
          <Text style={styles.unitText}>{unitPreference.toUpperCase()}</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.tabNav}>
        <TouchableOpacity
          style={[styles.tabItem, tab === 'TRAIN' && styles.tabItemActiveEmber]}
          onPress={() => setTab('TRAIN')}
        >
          <Text style={[styles.tabLabel, tab === 'TRAIN' && { color: colors.ember }]}>TRAIN (FREE)</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tabItem, tab === 'COMPETE' && styles.tabItemActiveIndigo]}
          onPress={() => setTab('COMPETE')}
        >
          <Text style={[styles.tabLabel, tab === 'COMPETE' && { color: colors.indigo }]}>COMPETE (PAID)</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.body}>
        {tab === 'TRAIN' ? (
          <View>
            <Text style={styles.sectionTitle}>{workoutType} SESSION</Text>

            {lastPRs.length > 0 && (
              <View style={[styles.card, { borderColor: colors.ember }]}>
                <Text style={[styles.badgeIndigo, { color: colors.ember }]}>NEW PR UNLOCKED</Text>
                {lastPRs.map((pr, i) => (
                  <Text key={i} style={styles.rivalMeta}>{pr.kind}: {pr.previous} → {pr.newValue}</Text>
                ))}
              </View>
            )}

            {exercises.map((ex) => (
              <View key={ex.exerciseId} style={styles.card}>
                <Text style={styles.exerciseName}>{ex.name}{ex.supportsCamera ? '  📷' : ''}</Text>
                {ex.sets.map((set) => (
                  <View key={set.id} style={styles.setRow}>
                    <Text style={styles.setNumber}>#{set.setNumber}</Text>
                    <TextInput
                      style={styles.input}
                      placeholder="kg"
                      placeholderTextColor={colors.textMuted}
                      keyboardType="numeric"
                      value={set.weight}
                      onChangeText={(val) => updateSet(ex.exerciseId, set.id, { weight: val })}
                    />
                    <TextInput
                      style={styles.input}
                      placeholder="reps"
                      placeholderTextColor={colors.textMuted}
                      keyboardType="numeric"
                      value={set.reps}
                      onChangeText={(val) => updateSet(ex.exerciseId, set.id, { reps: val })}
                    />
                  </View>
                ))}
                <TouchableOpacity style={styles.addSetBtn} onPress={() => addSet(ex.exerciseId)}>
                  <Text style={styles.addSetText}>+ ADD SET</Text>
                </TouchableOpacity>
              </View>
            ))}

            <TouchableOpacity
              style={styles.actionBtn}
              onPress={() => addExercise({ id: '1', name: 'Barbell Bench Press', muscleGroup: 'CHEST', isBodyweight: false })}
            >
              <Text style={styles.actionBtnText}>+ ADD BENCH PRESS</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.actionBtn, { marginTop: 10, borderColor: colors.ember }]}
              onPress={() => addExercise({ id: '2', name: 'Push-Ups', muscleGroup: 'CHEST', isBodyweight: true })}
            >
              <Text style={[styles.actionBtnText, { color: colors.ember }]}>+ ADD PUSH-UPS (CAMERA READY)</Text>
            </TouchableOpacity>

            {exercises.length > 0 && (
              <TouchableOpacity style={[styles.actionBtn, { marginTop: 20, backgroundColor: colors.ember, borderWidth: 0 }]} onPress={handleFinish}>
                <Text style={[styles.actionBtnText, { color: colors.textPrimary }]}>FINISH WORKOUT</Text>
              </TouchableOpacity>
            )}
          </View>
        ) : (
          <View style={styles.card}>
            <Text style={styles.badgeIndigo}>MUTUAL RIVALRY</Text>
            <Text style={styles.rivalName}>Marcus Vance (@mvance)</Text>
            <Text style={styles.rivalMeta}>Trained yesterday • Connected</Text>

            <View style={styles.lockedBox}>
              <Text style={styles.lockIcon}>🔒</Text>
              <Text style={styles.lockTitle}>HEAD-TO-HEAD LOCKED</Text>
              <Text style={styles.lockDesc}>Start your 30-day free trial of Compete to view PR battles, consistency gap scores, and mutual leaderboards.</Text>
              <TouchableOpacity style={styles.trialBtn}>
                <Text style={styles.trialBtnText}>START FREE MONTH</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.ground },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 20 },
  logoRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  appTitle: { color: colors.textPrimary, fontSize: 24, fontWeight: '900', letterSpacing: 1 },
  unitBtn: { padding: 8, borderRadius: 8, borderWidth: 1, borderColor: colors.border },
  unitText: { color: colors.textPrimary, fontWeight: 'bold' },
  tabNav: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: colors.border },
  tabItem: { flex: 1, paddingVertical: 14, alignItems: 'center' },
  tabItemActiveEmber: { borderBottomWidth: 2, borderBottomColor: colors.ember },
  tabItemActiveIndigo: { borderBottomWidth: 2, borderBottomColor: colors.indigo },
  tabLabel: { color: colors.textMuted, fontWeight: 'bold', fontSize: 13, letterSpacing: 0.5 },
  body: { padding: 20 },
  sectionTitle: { color: colors.textPrimary, fontSize: 18, fontWeight: 'bold', marginBottom: 16 },
  card: { backgroundColor: colors.surface, borderRadius: radii.card, padding: 18, borderWidth: 1, borderColor: colors.border, marginBottom: 16 },
  exerciseName: { color: colors.textPrimary, fontSize: 16, fontWeight: 'bold', marginBottom: 12 },
  setRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 },
  setNumber: { color: colors.textMuted, width: 30 },
  input: { flex: 1, backgroundColor: colors.ground, color: colors.textPrimary, padding: 10, borderRadius: 8, borderWidth: 1, borderColor: colors.border, textAlign: 'center' },
  addSetBtn: { marginTop: 8, alignItems: 'center', padding: 6 },
  addSetText: { color: colors.textMuted, fontSize: 12, fontWeight: 'bold' },
  actionBtn: { borderWidth: 1, borderColor: colors.border, borderStyle: 'dashed', padding: 16, borderRadius: radii.card, alignItems: 'center' },
  actionBtnText: { color: colors.textPrimary, fontWeight: 'bold' },
  badgeIndigo: { color: colors.indigo, fontSize: 11, fontWeight: 'bold', letterSpacing: 1 },
  rivalName: { color: colors.textPrimary, fontSize: 20, fontWeight: 'bold', marginTop: 4 },
  rivalMeta: { color: colors.textMuted, fontSize: 12, marginBottom: 16 },
  lockedBox: { backgroundColor: colors.ground, borderRadius: 16, padding: 20, alignItems: 'center', borderWidth: 1, borderColor: colors.border },
  lockIcon: { fontSize: 28, marginBottom: 8 },
  lockTitle: { color: colors.textPrimary, fontSize: 16, fontWeight: 'bold' },
  lockDesc: { color: colors.textMuted, fontSize: 12, textAlign: 'center', marginVertical: 8, lineHeight: 18 },
  trialBtn: { backgroundColor: colors.indigo, paddingHorizontal: 20, paddingVertical: 12, borderRadius: radii.button, marginTop: 8 },
  trialBtnText: { color: colors.textPrimary, fontWeight: 'bold' }
});
