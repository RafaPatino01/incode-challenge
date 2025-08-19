import React, { useState } from 'react';
import { View, Text, StyleSheet, SafeAreaView, ActivityIndicator } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import Button from './Button';
import { colors, spacing, fontSize } from '../theme/colors';
import { solutionStorage } from '../utils/solutionStorage';
import { appendRangeToStorage } from '../utils/api';

const ExecuteSolutionScreen = ({ route, navigation }) => {
  const { solution } = route.params;
  const [currentStep, setCurrentStep] = useState(0);
  const [currentState, setCurrentState] = useState(solution.initialState);
  const [loading, setLoading] = useState(false);
  const [currentMove, setCurrentMove] = useState(null);
  const [logs, setLogs] = useState([]);

  const addLog = (msg) => {
    setLogs(prev => {
      const next = [...prev, msg];
      return next.length > 200 ? next.slice(next.length - 200) : next;
    });
  };

  const applyMove = (state, move) => {
    if (!move) return state;
    const next = {
      A: [...state.A],
      B: [...state.B],
      C: [...state.C],
    };
    const idx = next[move.from].indexOf(move.disk);
    if (idx !== -1) {
      next[move.from].splice(idx, 1);
      next[move.to].push(move.disk);
    }
    return next;
  };

  const applyInverseMove = (state, move) => {
    if (!move) return state;
    const next = {
      A: [...state.A],
      B: [...state.B],
      C: [...state.C],
    };
    const idx = next[move.to].indexOf(move.disk);
    if (idx !== -1) {
      next[move.to].splice(idx, 1);
      next[move.from].push(move.disk);
    }
    return next;
  };

  const fetchMove = async (moveIndex) => {
    if (moveIndex < 0) return null;
    if (!solution.isStored && solution.moves) {
      return solution.moves[moveIndex] || null;
    }
    // Try to get from storage
    let move = await solutionStorage.getMove(solution.solutionId, moveIndex);
    if (move) return move;

    // If not present, attempt to lazily fetch and append more moves
    try {
      const metadata = await solutionStorage.getSolutionMetadata(solution.solutionId);
      if (!metadata) return null;
      const storedMoves = metadata.storedMoves || 0;
      if (moveIndex < storedMoves) {
        // It should exist but didn't load; return null
        return null;
      }
      const remaining = Math.max(0, solution.totalMoves - storedMoves);
      if (remaining === 0) return null;
      const pageSize = 10000;
      const need = moveIndex - storedMoves + 1;
      const limit = Math.max(pageSize, need);
      addLog(`Lazy fetch: start=${storedMoves.toLocaleString()} limit=${limit.toLocaleString()}`);
      await appendRangeToStorage({
        solutionId: solution.solutionId,
        disks: solution.disks,
        start: storedMoves,
        limit,
      });
      addLog(`Lazy fetch completed: appended up to ${(storedMoves + limit).toLocaleString()}`);
      // Retry fetch
      move = await solutionStorage.getMove(solution.solutionId, moveIndex);
      return move || null;
    } catch (e) {
      console.error('Lazy fetch failed:', e);
      addLog(`Lazy fetch failed: ${e?.message || e}`);
      return null;
    }
  };

  const handleNext = async () => {
    if (loading) return;
    if (currentStep >= solution.totalMoves) return;
    try {
      setLoading(true);
      addLog(`Next step requested: ${currentStep}`);
      const move = await fetchMove(currentStep); // move index is currentStep
      const nextState = applyMove(currentState, move);
      setCurrentState(nextState);
      setCurrentStep(currentStep + 1);
      setCurrentMove(move);
      if (move) addLog(`Applied move: disk ${move.disk} ${move.from}->${move.to}`);
    } catch (e) {
      console.error('Error on next step:', e);
      addLog(`Error on next: ${e?.message || e}`);
    } finally {
      setLoading(false);
    }
  };

  const handlePrevious = async () => {
    if (loading) return;
    if (currentStep <= 0) return;
    try {
      setLoading(true);
      addLog(`Previous step requested: ${currentStep - 1}`);
      const prevMoveIndex = currentStep - 1;
      const moveToUndo = await fetchMove(prevMoveIndex);
      const prevState = applyInverseMove(currentState, moveToUndo);
      const newStep = currentStep - 1;
      setCurrentState(prevState);
      setCurrentStep(newStep);
      // Update currentMove to the move at newStep-1
      if (newStep - 1 >= 0) {
        const newCurrentMove = await fetchMove(newStep - 1);
        setCurrentMove(newCurrentMove);
        if (newCurrentMove) addLog(`Undid move, current now: disk ${newCurrentMove.disk} ${newCurrentMove.from}->${newCurrentMove.to}`);
      } else {
        setCurrentMove(null);
      }
    } catch (e) {
      console.error('Error on previous step:', e);
      addLog(`Error on previous: ${e?.message || e}`);
    } finally {
      setLoading(false);
    }
  };

  const handleBackToPuzzle = () => {
    navigation.navigate('Hanoi');
  };

  const renderTower = (towerName, disks) => {
    const maxDisks = solution.disks;
    const towerHeight = Math.max(maxDisks, 3);
    
    return (
      <View style={styles.tower}>
        <Text style={styles.towerLabel}>Tower {towerName}</Text>
        <View style={styles.towerContainer}>
          <View style={styles.rod} />
          {Array.from({ length: towerHeight }, (_, index) => {
            const diskIndex = towerHeight - 1 - index;
            const disk = disks[diskIndex];
            
            return (
              <View key={index} style={styles.diskSlot}>
                {disk && (
                  <View style={[
                    styles.disk,
                    { 
                      width: 40 + disk * 20,
                      backgroundColor: getDiskColor(disk)
                    }
                  ]}>
                    <Text style={styles.diskText}>{disk}</Text>
                  </View>
                )}
              </View>
            );
          })}
          <View style={styles.base} />
        </View>
      </View>
    );
  };

  const getDiskColor = (diskSize) => {
    const colors = [
      '#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4', '#FFEAA7', 
      '#DDA0DD', '#98D8C8', '#F7DC6F', '#BB8FCE', '#85C1E9'
    ];
    return colors[(diskSize - 1) % colors.length];
  };

  const getCurrentMove = () => {
    if (currentStep === 0) return "Initial state";
    if (currentStep > solution.totalMoves) return "Solution complete!";
    if (!currentMove) return `Step ${currentStep}: Loading...`;
    return `Step ${currentStep}: Move disk ${currentMove.disk} from ${currentMove.from} to ${currentMove.to}`;
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="light" backgroundColor={colors.dark.bg.canvas} />
      
      <View style={styles.content}>
        <View style={styles.header}>
          <Text style={styles.title}>Execute Solution</Text>
          <Text style={styles.subtitle}>
            Step {currentStep} of {solution.totalMoves}
          </Text>
        </View>

        <View style={styles.controls}>
          <Button
            title="Previous"
            onPress={handlePrevious}
            variant="secondary"
            size="medium"
            disabled={currentStep === 0 || loading}
            style={styles.controlButton}
          />
          <Button
            title="Next"
            onPress={handleNext}
            variant="primary"
            size="medium"
            disabled={currentStep >= solution.totalMoves || loading}
            style={styles.controlButton}
          />
        </View>

        <View style={styles.moveInfo}>
          <Text style={styles.moveText}>{getCurrentMove()}</Text>
        </View>

        <View style={styles.gameArea}>
          {loading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color={colors.dark.accent.fg} />
              <Text style={styles.loadingText}>Loading step...</Text>
            </View>
          ) : (
            <>
              {renderTower('A', currentState?.A || [])}
              {renderTower('B', currentState?.B || [])}
              {renderTower('C', currentState?.C || [])}
            </>
          )}
        </View>

        <View style={styles.footer}>
          <Button
            title="Back to Puzzle"
            onPress={handleBackToPuzzle}
            variant="secondary"
            size="large"
            style={styles.backButton}
          />
        </View>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.dark.bg.canvas,
  },
  content: {
    flex: 1,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xl,
  },
  header: {
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  title: {
    fontSize: fontSize.xl,
    fontWeight: 'bold',
    color: colors.dark.fg.default,
    marginBottom: spacing.xs,
  },
  subtitle: {
    fontSize: fontSize.md,
    color: colors.dark.fg.muted,
  },
  controls: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: spacing.lg,
    paddingHorizontal: spacing.lg,
  },
  controlButton: {
    flex: 1,
    marginHorizontal: spacing.xs,
  },
  moveInfo: {
    backgroundColor: colors.dark.bg.muted,
    borderRadius: 8,
    padding: spacing.md,
    marginBottom: spacing.lg,
    alignItems: 'center',
  },
  moveText: {
    fontSize: fontSize.sm,
    color: colors.dark.fg.default,
    fontWeight: '600',
  },
  gameArea: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'flex-end',
    paddingBottom: spacing.xl,
  },
  tower: {
    alignItems: 'center',
    flex: 1,
  },
  towerLabel: {
    fontSize: fontSize.md,
    fontWeight: '600',
    color: colors.dark.fg.default,
    marginBottom: spacing.sm,
  },
  towerContainer: {
    alignItems: 'center',
    position: 'relative',
    height: 300,
    justifyContent: 'flex-end',
  },
  rod: {
    position: 'absolute',
    width: 4,
    height: 280,
    backgroundColor: colors.dark.fg.muted,
    bottom: 20,
  },
  diskSlot: {
    height: 30,
    justifyContent: 'center',
    alignItems: 'center',
    width: '100%',
  },
  disk: {
    height: 25,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: colors.dark.border.default,
  },
  diskText: {
    color: colors.dark.fg.onEmphasis,
    fontSize: fontSize.xs,
    fontWeight: 'bold',
  },
  base: {
    width: 120,
    height: 8,
    backgroundColor: colors.dark.fg.muted,
    borderRadius: 4,
  },
  footer: {
    paddingBottom: spacing.md,
  },
  backButton: {
    marginTop: spacing.sm,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    fontSize: fontSize.sm,
    color: colors.dark.fg.muted,
    marginTop: spacing.sm,
  },
});

export default ExecuteSolutionScreen;