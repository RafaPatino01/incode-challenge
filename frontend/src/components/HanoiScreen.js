import React, { useState } from 'react';
import { View, Text, StyleSheet, SafeAreaView, ScrollView } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import Button from './Button';
import Input from './Input';
import { colors, spacing, fontSize } from '../theme/colors';
import { solveHanoi } from '../utils/api';

const HanoiScreen = ({ navigation }) => {
  const [disks, setDisks] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [progress, setProgress] = useState(0);
  const [progressInfo, setProgressInfo] = useState(null);
  const [logs, setLogs] = useState([]);

  const addLog = (msg) => {
    setLogs(prev => {
      const next = [...prev, msg];
      // keep last 200 lines
      return next.length > 200 ? next.slice(next.length - 200) : next;
    });
  };

  const validateInput = (value) => {
    const num = parseInt(value);
    if (isNaN(num) || num < 1 || num > 50) {
      return 'Please enter a number between 1 and 50';
    }
    return '';
  };

  const handleInputChange = (value) => {
    setDisks(value);
    setError('');
  };

  const handleProgressUpdate = (progressData) => {
    setProgress(progressData.progress);
    setProgressInfo(progressData);
    // Log key phases
    if (progressData.type === 'start') {
      addLog(`Start: totalMoves=${progressData.totalMoves.toLocaleString()}`);
    } else if (progressData.type === 'progress') {
      addLog(`Fetching: ${progressData.progress}% (${(progressData.moveCount || 0).toLocaleString()} / ${(progressData.totalMoves || 0).toLocaleString()} moves)`);
    } else if (progressData.type === 'storing') {
      addLog(`Storing: ${progressData.progress}% (${(progressData.storedBatches || 0)} / ${(progressData.totalBatches || 0)} batches)`);
    } else if (progressData.type === 'complete') {
      addLog('Complete: initial page fetched and stored');
    }
  };

  const handleSolve = async () => {
    const validationError = validateInput(disks);
    if (validationError) {
      setError(validationError);
      return;
    }

    setLoading(true);
    setProgress(0);
    setProgressInfo(null);
    setLogs([]);
    addLog(`Solve requested for ${disks} disks`);
    
    try {
      const result = await solveHanoi(parseInt(disks), handleProgressUpdate);
      if (result.success) {
        addLog(`Navigation to Solution (stored=${!!result.solutionId}, partial=${!!result.isPartial})`);
        navigation.navigate('Solution', { solution: result });
      } else {
        addLog(`Error: ${result.error || 'UNKNOWN'} - ${result.message || ''}`);
        setError(result.message || 'Failed to solve the puzzle. Please try again.');
      }
    } catch (err) {
      addLog(`Exception: ${err?.message || err}`);
      setError('Failed to solve the puzzle. Please try again.');
    } finally {
      setLoading(false);
      setProgress(0);
      setProgressInfo(null);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="light" backgroundColor={colors.dark.bg.canvas} />
      
      <View style={styles.content}>
        <View style={styles.header}>
          <Text style={styles.title}>Hanoi</Text>
          <Text style={styles.subtitle}>
            Solve the Tower of Hanoi puzzle by entering the number of disks
          </Text>
        </View>

        <View style={styles.form}>
          <Input
            label="Number of Disks"
            value={disks}
            onChangeText={handleInputChange}
            placeholder="Enter number of disks (1-50)"
            keyboardType="numeric"
            error={error}
            style={styles.input}
          />

          <Button
            title="Solve"
            onPress={handleSolve}
            variant="primary"
            size="large"
            loading={loading}
            disabled={!disks.trim() || loading}
            style={styles.solveButton}
          />
        </View>

        {loading && progressInfo && (
          <View style={styles.progressContainer}>
            <Text style={styles.progressTitle}>
              {progressInfo.type === 'start' ? 'Starting solution...' :
               progressInfo.type === 'storing' ? 'Storing solution...' :
               progressInfo.type === 'complete' ? 'Solution complete! 🎉' :
               'Generating solution...'}
            </Text>
            <View style={styles.progressBarContainer}>
              <View style={[styles.progressBar, { width: `${progress}%` }]} />
              <View style={styles.progressBarBackground} />
            </View>
            <Text style={styles.progressText}>
              {progress}% - {progressInfo.type === 'storing'
                ? `${(progressInfo.storedBatches || 0).toLocaleString()} / ${(progressInfo.totalBatches || 0).toLocaleString()} batches`
                : `${(progressInfo.moveCount || 0).toLocaleString()} / ${(progressInfo.totalMoves || 0).toLocaleString()} moves`}
            </Text>
            {progressInfo.totalMoves > 1000 && (
              <Text style={styles.largeHint}>
                💡 Large solution - this may take a moment
              </Text>
            )}
            {progressInfo.lastMove && (
              <Text style={styles.lastMoveText}>
                Last: Move disk {progressInfo.lastMove.disk} from {progressInfo.lastMove.from} to {progressInfo.lastMove.to}
              </Text>
            )}
            {!!logs.length && (
              <View style={styles.logPanel}>
                <Text style={styles.logTitle}>Logs</Text>
                <ScrollView style={styles.logScroll}>
                  {logs.map((line, idx) => (
                    <Text key={idx} style={styles.logLine}>• {line}</Text>
                  ))}
                </ScrollView>
              </View>
            )}
          </View>
        )}

        <View style={styles.info}>
          <Text style={styles.infoText}>
            💡 The Tower of Hanoi is a classic puzzle where you move disks between three rods, 
            following the rule that no larger disk can be placed on top of a smaller one.
          </Text>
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
    marginBottom: spacing.xxl,
    alignItems: 'center',
  },
  title: {
    fontSize: fontSize.xxl,
    fontWeight: 'bold',
    color: colors.dark.fg.default,
    marginBottom: spacing.sm,
  },
  subtitle: {
    fontSize: fontSize.md,
    color: colors.dark.fg.muted,
    textAlign: 'center',
    lineHeight: 24,
  },
  form: {
    marginBottom: spacing.xxl,
  },
  input: {
    marginBottom: spacing.lg,
  },
  solveButton: {
    marginTop: spacing.md,
  },
  progressContainer: {
    backgroundColor: colors.dark.bg.muted,
    borderRadius: 8,
    padding: spacing.md,
    marginBottom: spacing.lg,
    borderLeftWidth: 4,
    borderLeftColor: colors.dark.accent.emphasis,
  },
  progressTitle: {
    fontSize: fontSize.md,
    fontWeight: '600',
    color: colors.dark.fg.default,
    marginBottom: spacing.sm,
    textAlign: 'center',
  },
  progressBarContainer: {
    height: 12,
    backgroundColor: colors.dark.border.default,
    borderRadius: 6,
    marginBottom: spacing.sm,
    overflow: 'hidden',
    position: 'relative',
  },
  progressBar: {
    height: '100%',
    backgroundColor: colors.dark.accent.emphasis,
    borderRadius: 6,
    position: 'absolute',
    left: 0,
    top: 0,
    minWidth: 2,
  },
  progressBarBackground: {
    position: 'absolute',
    width: '100%',
    height: '100%',
    backgroundColor: colors.dark.border.default,
    borderRadius: 6,
  },
  progressText: {
    fontSize: fontSize.sm,
    color: colors.dark.fg.default,
    textAlign: 'center',
    marginBottom: spacing.xs,
  },
  logPanel: {
    marginTop: spacing.md,
    backgroundColor: colors.dark.bg.canvas,
    borderRadius: 8,
    padding: spacing.sm,
    borderWidth: 1,
    borderColor: colors.dark.border.default,
    maxHeight: 160,
  },
  logTitle: {
    fontSize: fontSize.sm,
    color: colors.dark.fg.muted,
    marginBottom: spacing.xs,
    fontWeight: '600',
  },
  logScroll: {
    maxHeight: 120,
  },
  logLine: {
    fontSize: fontSize.xs,
    color: colors.dark.fg.muted,
    lineHeight: 16,
  },
  largeHint: {
    fontSize: fontSize.xs,
    color: colors.dark.accent.fg,
    textAlign: 'center',
    fontStyle: 'italic',
    marginBottom: spacing.xs,
  },
  lastMoveText: {
    fontSize: fontSize.xs,
    color: colors.dark.fg.muted,
    textAlign: 'center',
    fontStyle: 'italic',
  },
  info: {
    backgroundColor: colors.dark.bg.muted,
    borderRadius: 8,
    padding: spacing.md,
    borderLeftWidth: 4,
    borderLeftColor: colors.dark.accent.emphasis,
  },
  infoText: {
    fontSize: fontSize.sm,
    color: colors.dark.fg.muted,
    lineHeight: 20,
  },
});

export default HanoiScreen;