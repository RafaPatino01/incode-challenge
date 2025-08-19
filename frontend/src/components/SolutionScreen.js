import React, { useState, useEffect, useMemo } from 'react';
import { View, Text, StyleSheet, SafeAreaView, ScrollView, ActivityIndicator } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import Button from './Button';
import { colors, spacing, fontSize } from '../theme/colors';
import { solutionStorage } from '../utils/solutionStorage';

const SolutionScreen = ({ route, navigation }) => {
  const { solution } = route.params;
  const [currentPage, setCurrentPage] = useState(0);
  const [displayMoves, setDisplayMoves] = useState([]);
  const [loading, setLoading] = useState(false);
  const [hasMorePages, setHasMorePages] = useState(false);
  
  const PAGE_SIZE = 100;
  const isLargeSolution = solution.totalMoves > PAGE_SIZE;
  const totalPages = Math.ceil(solution.totalMoves / PAGE_SIZE);
  
  useEffect(() => {
    loadMovesPage(0);
  }, []);
  
  const loadMovesPage = async (page) => {
    if (!solution.isStored) {
      // Fallback for non-stored solutions
      const start = page * PAGE_SIZE;
      const end = start + PAGE_SIZE;
      setDisplayMoves(solution.moves.slice(start, end));
      setHasMorePages(end < solution.moves.length);
      return;
    }
    
    setLoading(true);
    try {
      const moves = await solutionStorage.getDisplayMoves(solution.solutionId, page, PAGE_SIZE);
      setDisplayMoves(moves);
      setCurrentPage(page);
      setHasMorePages(page < totalPages - 1);
    } catch (error) {
      console.error('Error loading moves page:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleGoBack = () => {
    navigation.goBack();
  };

  const handleExecuteSolution = () => {
    navigation.navigate('ExecuteSolution', { solution });
  };
  
  const handlePreviousPage = () => {
    if (currentPage > 0) {
      loadMovesPage(currentPage - 1);
    }
  };
  
  const handleNextPage = () => {
    if (hasMorePages) {
      loadMovesPage(currentPage + 1);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="light" backgroundColor={colors.dark.bg.canvas} />
      
      <View style={styles.content}>
        <View style={styles.header}>
          <Text style={styles.title}>Solution Found! 🎉</Text>
          <Text style={styles.subtitle}>
            Tower of Hanoi with {solution.disks} disks
          </Text>
          <Text style={styles.statsText}>
            Total moves required: {solution.totalMoves}
          </Text>
        </View>

        <ScrollView style={styles.solutionContainer} showsVerticalScrollIndicator={false}>
          <View style={styles.stepsHeader}>
            <Text style={styles.stepsTitle}>Solution Steps:</Text>
            {isLargeSolution && (
              <Text style={styles.limitNotice}>
                Page {currentPage + 1} of {totalPages} ({solution.totalMoves} total moves)
              </Text>
            )}
          </View>
          
          {loading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color={colors.dark.accent.fg} />
              <Text style={styles.loadingText}>Loading moves...</Text>
            </View>
          ) : (
            displayMoves.map((move, index) => {
              const globalIndex = currentPage * PAGE_SIZE + index + 1;
              return (
                <View key={index} style={styles.stepItem}>
                  <Text style={styles.stepNumber}>{globalIndex}.</Text>
                  <Text style={styles.stepText}>Move disk {move.disk} from {move.from} to {move.to}</Text>
                </View>
              );
            })
          )}
          
          {isLargeSolution && !loading && (
            <View style={styles.paginationContainer}>
              <View style={styles.paginationControls}>
                <Button
                  title="Previous"
                  onPress={handlePreviousPage}
                  variant="secondary"
                  size="small"
                  disabled={currentPage === 0}
                  style={styles.paginationButton}
                />
                <Text style={styles.pageIndicator}>
                  {currentPage + 1} / {totalPages}
                </Text>
                <Button
                  title="Next"
                  onPress={handleNextPage}
                  variant="secondary"
                  size="small"
                  disabled={!hasMorePages}
                  style={styles.paginationButton}
                />
              </View>
              <Text style={styles.executeHint}>
                Use "Execute Solution" to see the animated step-by-step solution
              </Text>
            </View>
          )}
        </ScrollView>

        <View style={styles.footer}>
          <Button
            title="Execute Solution"
            onPress={handleExecuteSolution}
            variant="primary"
            size="large"
            style={styles.executeButton}
          />
          <Button
            title="Back to Puzzle"
            onPress={handleGoBack}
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
    marginBottom: spacing.lg,
    alignItems: 'center',
  },
  title: {
    fontSize: fontSize.xl,
    fontWeight: 'bold',
    color: colors.dark.success.fg,
    marginBottom: spacing.sm,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: fontSize.md,
    color: colors.dark.fg.default,
    marginBottom: spacing.xs,
    textAlign: 'center',
  },
  statsText: {
    fontSize: fontSize.sm,
    color: colors.dark.fg.muted,
    textAlign: 'center',
  },
  solutionContainer: {
    flex: 1,
    backgroundColor: colors.dark.bg.muted,
    borderRadius: 8,
    padding: spacing.md,
    marginBottom: spacing.lg,
  },
  stepsHeader: {
    marginBottom: spacing.md,
    paddingBottom: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.dark.border.default,
  },
  stepsTitle: {
    fontSize: fontSize.md,
    fontWeight: '600',
    color: colors.dark.fg.default,
  },
  limitNotice: {
    fontSize: fontSize.xs,
    color: colors.dark.fg.muted,
    fontStyle: 'italic',
    marginTop: spacing.xs,
  },
  stepItem: {
    flexDirection: 'row',
    marginBottom: spacing.sm,
    paddingVertical: spacing.xs,
  },
  stepNumber: {
    fontSize: fontSize.sm,
    color: colors.dark.accent.fg,
    fontWeight: '600',
    minWidth: 40,
  },
  stepText: {
    fontSize: fontSize.sm,
    color: colors.dark.fg.default,
    flex: 1,
    lineHeight: 20,
  },
  footer: {
    paddingBottom: spacing.md,
  },
  executeButton: {
    marginBottom: spacing.sm,
  },
  backButton: {
    marginTop: spacing.sm,
  },
  moreStepsNotice: {
    marginTop: spacing.lg,
    padding: spacing.md,
    backgroundColor: colors.dark.bg.canvas,
    borderRadius: 6,
    alignItems: 'center',
  },
  moreStepsText: {
    fontSize: fontSize.sm,
    color: colors.dark.fg.muted,
    fontWeight: '600',
    marginBottom: spacing.xs,
  },
  executeHint: {
    fontSize: fontSize.xs,
    color: colors.dark.accent.fg,
    textAlign: 'center',
    fontStyle: 'italic',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: spacing.xl,
  },
  loadingText: {
    fontSize: fontSize.sm,
    color: colors.dark.fg.muted,
    marginTop: spacing.sm,
  },
  paginationContainer: {
    marginTop: spacing.lg,
    padding: spacing.md,
    backgroundColor: colors.dark.bg.canvas,
    borderRadius: 6,
    alignItems: 'center',
  },
  paginationControls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    marginBottom: spacing.sm,
  },
  paginationButton: {
    minWidth: 80,
  },
  pageIndicator: {
    fontSize: fontSize.sm,
    color: colors.dark.fg.default,
    fontWeight: '600',
  },
});

export default SolutionScreen;