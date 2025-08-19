import AsyncStorage from '@react-native-async-storage/async-storage';

const STORAGE_KEY_PREFIX = 'hanoi_solution_';
const BATCH_SIZE = 500; // larger batches reduce key count and speed up writes
const MAX_STORED_SOLUTIONS = 10;

export class SolutionStorage {
  constructor() {
    this.currentSolutionId = null;
  }

  async appendMoves(solutionId, moves, onProgress) {
    try {
      if (!moves || moves.length === 0) return;
      const metaKey = `${STORAGE_KEY_PREFIX}meta_${solutionId}`;
      const metadataStr = await AsyncStorage.getItem(metaKey);
      if (!metadataStr) throw new Error('Metadata not found for append');
      const metadata = JSON.parse(metadataStr);

      const startBatchIndex = metadata.totalBatches;
      const batches = this.splitMovesIntoBatches(moves);
      const totalBatches = batches.length;
      const CHUNK_WRITE_SIZE = 50;

      for (let start = 0; start < totalBatches; start += CHUNK_WRITE_SIZE) {
        const end = Math.min(start + CHUNK_WRITE_SIZE, totalBatches);
        const pairs = [];
        for (let i = start; i < end; i++) {
          const batchIndex = startBatchIndex + i;
          pairs.push([
            `${STORAGE_KEY_PREFIX}batch_${solutionId}_${batchIndex}`,
            JSON.stringify(batches[i])
          ]);
        }
        await AsyncStorage.multiSet(pairs);
        if (onProgress) {
          const written = end;
          const percent = Math.round((written / totalBatches) * 100);
          onProgress({ type: 'storing', storedBatches: start + written, totalBatches, percent });
        }
        await new Promise(resolve => setTimeout(resolve, 0));
      }

      metadata.totalBatches += totalBatches;
      metadata.storedMoves += moves.length;
      await AsyncStorage.setItem(metaKey, JSON.stringify(metadata));
      console.log(`➕ Appended ${moves.length} moves to ${solutionId} (${totalBatches} batches)`);
    } catch (error) {
      console.error('❌ Error appending moves:', error);
      throw error;
    }
  }

  generateSolutionId(disks) {
    return `${disks}_${Date.now()}`;
  }

  async storeSolution(solution, onProgress) {
    try {
      const solutionId = this.generateSolutionId(solution.disks);
      this.currentSolutionId = solutionId;

      await this.cleanupOldSolutions();

      const metadata = {
        id: solutionId,
        disks: solution.disks,
        totalMoves: solution.totalMoves,
        initialState: solution.initialState,
        timestamp: new Date().toISOString(),
        totalBatches: Math.ceil(solution.moves.length / BATCH_SIZE),
        storedMoves: solution.moves.length
      };

      await AsyncStorage.setItem(
        `${STORAGE_KEY_PREFIX}meta_${solutionId}`,
        JSON.stringify(metadata)
      );

      const batches = this.splitMovesIntoBatches(solution.moves);
      const totalBatches = batches.length;
      const CHUNK_WRITE_SIZE = 50; // how many batches per multiSet
      for (let start = 0; start < totalBatches; start += CHUNK_WRITE_SIZE) {
        const end = Math.min(start + CHUNK_WRITE_SIZE, totalBatches);
        const pairs = [];
        for (let i = start; i < end; i++) {
          pairs.push([
            `${STORAGE_KEY_PREFIX}batch_${solutionId}_${i}`,
            JSON.stringify(batches[i])
          ]);
        }
        await AsyncStorage.multiSet(pairs);
        if (onProgress) {
          const written = end;
          const percent = Math.round((written / totalBatches) * 100);
          onProgress({ type: 'storing', storedBatches: written, totalBatches, percent });
        }
        // Yield to the event loop after each chunk
        await new Promise(resolve => setTimeout(resolve, 0));
      }

      await this.updateSolutionIndex(solutionId);

      console.log(`✅ Solution stored with ID: ${solutionId}, ${batches.length} batches`);
      return solutionId;
    } catch (error) {
      console.error('❌ Error storing solution:', error);
      throw error;
    }
  }

  splitMovesIntoBatches(moves) {
    const batches = [];
    for (let i = 0; i < moves.length; i += BATCH_SIZE) {
      batches.push(moves.slice(i, i + BATCH_SIZE));
    }
    return batches;
  }

  async getSolutionMetadata(solutionId) {
    try {
      const metadataStr = await AsyncStorage.getItem(`${STORAGE_KEY_PREFIX}meta_${solutionId}`);
      return metadataStr ? JSON.parse(metadataStr) : null;
    } catch (error) {
      console.error('❌ Error getting solution metadata:', error);
      return null;
    }
  }

  async getBatch(solutionId, batchIndex) {
    try {
      const batchStr = await AsyncStorage.getItem(
        `${STORAGE_KEY_PREFIX}batch_${solutionId}_${batchIndex}`
      );
      return batchStr ? JSON.parse(batchStr) : [];
    } catch (error) {
      console.error(`❌ Error getting batch ${batchIndex}:`, error);
      return [];
    }
  }

  async getMovesRange(solutionId, startIndex, endIndex) {
    try {
      const startBatch = Math.floor(startIndex / BATCH_SIZE);
      const endBatch = Math.floor(endIndex / BATCH_SIZE);
      
      let moves = [];
      
      for (let batchIndex = startBatch; batchIndex <= endBatch; batchIndex++) {
        const batch = await this.getBatch(solutionId, batchIndex);
        moves = moves.concat(batch);
      }
      
      const relativeStart = startIndex % BATCH_SIZE;
      const relativeEnd = relativeStart + (endIndex - startIndex);
      
      return moves.slice(relativeStart, relativeEnd + 1);
    } catch (error) {
      console.error('❌ Error getting moves range:', error);
      return [];
    }
  }

  async getStateAtStep(solutionId, stepIndex) {
    try {
      const metadata = await this.getSolutionMetadata(solutionId);
      if (!metadata) return null;

      if (stepIndex === 0) {
        return metadata.initialState;
      }

      const moves = await this.getMovesRange(solutionId, 0, stepIndex - 1);
      
      let state = {
        A: [...metadata.initialState.A],
        B: [...metadata.initialState.B],
        C: [...metadata.initialState.C]
      };

      for (const move of moves) {
        const diskIndex = state[move.from].indexOf(move.disk);
        if (diskIndex !== -1) {
          state[move.from].splice(diskIndex, 1);
          state[move.to].push(move.disk);
        }
      }

      return state;
    } catch (error) {
      console.error('❌ Error calculating state at step:', error);
      return null;
    }
  }

  async getMove(solutionId, moveIndex) {
    try {
      const batchIndex = Math.floor(moveIndex / BATCH_SIZE);
      const batch = await this.getBatch(solutionId, batchIndex);
      const indexInBatch = moveIndex % BATCH_SIZE;
      return batch[indexInBatch] || null;
    } catch (error) {
      console.error('❌ Error getting move:', error);
      return null;
    }
  }

  async getDisplayMoves(solutionId, page = 0, pageSize = 100) {
    try {
      const startIndex = page * pageSize;
      const endIndex = startIndex + pageSize - 1;
      return await this.getMovesRange(solutionId, startIndex, endIndex);
    } catch (error) {
      console.error('❌ Error getting display moves:', error);
      return [];
    }
  }

  async updateSolutionIndex(solutionId) {
    try {
      const indexStr = await AsyncStorage.getItem(`${STORAGE_KEY_PREFIX}index`);
      const index = indexStr ? JSON.parse(indexStr) : [];
      
      index.unshift(solutionId);
      
      if (index.length > MAX_STORED_SOLUTIONS) {
        const removedIds = index.splice(MAX_STORED_SOLUTIONS);
        for (const id of removedIds) {
          await this.deleteSolution(id);
        }
      }
      
      await AsyncStorage.setItem(`${STORAGE_KEY_PREFIX}index`, JSON.stringify(index));
    } catch (error) {
      console.error('❌ Error updating solution index:', error);
    }
  }

  async cleanupOldSolutions() {
    try {
      const indexStr = await AsyncStorage.getItem(`${STORAGE_KEY_PREFIX}index`);
      const index = indexStr ? JSON.parse(indexStr) : [];
      
      if (index.length >= MAX_STORED_SOLUTIONS) {
        const toRemove = index.splice(MAX_STORED_SOLUTIONS - 1);
        for (const id of toRemove) {
          await this.deleteSolution(id);
        }
        await AsyncStorage.setItem(`${STORAGE_KEY_PREFIX}index`, JSON.stringify(index));
      }
    } catch (error) {
      console.error('❌ Error cleaning up old solutions:', error);
    }
  }

  async deleteSolution(solutionId) {
    try {
      const metadata = await this.getSolutionMetadata(solutionId);
      if (metadata) {
        for (let i = 0; i < metadata.totalBatches; i++) {
          await AsyncStorage.removeItem(`${STORAGE_KEY_PREFIX}batch_${solutionId}_${i}`);
        }
      }
      await AsyncStorage.removeItem(`${STORAGE_KEY_PREFIX}meta_${solutionId}`);
      console.log(`🗑️ Deleted solution: ${solutionId}`);
    } catch (error) {
      console.error('❌ Error deleting solution:', error);
    }
  }

  async clearAllSolutions() {
    try {
      const keys = await AsyncStorage.getAllKeys();
      const solutionKeys = keys.filter(key => key.startsWith(STORAGE_KEY_PREFIX));
      await AsyncStorage.multiRemove(solutionKeys);
      console.log('🗑️ Cleared all stored solutions');
    } catch (error) {
      console.error('❌ Error clearing solutions:', error);
    }
  }

  getCurrentSolutionId() {
    return this.currentSolutionId;
  }

  setCurrentSolutionId(solutionId) {
    this.currentSolutionId = solutionId;
  }
}

export const solutionStorage = new SolutionStorage();