import axios from 'axios';
import { solutionStorage } from './solutionStorage';

const API_BASE_URL = 'http://localhost:3000/api';

// Fetch a range of Hanoi moves from the backend NDJSON endpoint without loading all moves in memory server-side
export const fetchHanoiRange = async ({
  disks,
  start = 0,
  limit = 10000,
  source = 'A',
  destination = 'C',
  auxiliary = 'B',
  onProgress = null,
} = {}) => {
  const url = `${API_BASE_URL}/hanoi/range?disks=${encodeURIComponent(disks)}&start=${encodeURIComponent(start)}&limit=${encodeURIComponent(limit)}&source=${encodeURIComponent(source)}&destination=${encodeURIComponent(destination)}&auxiliary=${encodeURIComponent(auxiliary)}`;
  try {
    const res = await fetch(url, { headers: { Accept: 'application/x-ndjson' } });
    if (!res.ok) {
      const errText = await res.text();
      try {
        const errJson = JSON.parse(errText);
        return errJson;
      } catch {
        return { success: false, error: 'HTTP_ERROR', message: errText || `HTTP ${res.status}` };
      }
    }

    const text = await res.text();
    const lines = text.split(/\r?\n/).filter(Boolean);
    let meta = null;
    const moves = [];
    for (const line of lines) {
      try {
        const obj = JSON.parse(line);
        if (obj.type === 'meta') {
          meta = obj;
          if (onProgress) {
            onProgress({ type: 'start', progress: 0, moveCount: 0, totalMoves: obj.totalMoves, disks });
          }
        } else if (obj.type === 'move') {
          moves.push({ disk: obj.disk, from: obj.from, to: obj.to });
          if (onProgress && meta && moves.length % 1000 === 0) {
            const pct = Math.round((moves.length / (meta.limit || limit)) * 100);
            onProgress({ type: 'progress', progress: Math.min(99, pct), moveCount: start + moves.length, totalMoves: meta.totalMoves, lastMove: { disk: obj.disk, from: obj.from, to: obj.to } });
          }
        } else if (obj.type === 'end') {
          // no-op here; handled after loop
        }
      } catch (e) {
        console.warn('Skipping non-JSON NDJSON line:', line);
      }
    }

    if (!meta) {
      return { success: false, error: 'PARSE_ERROR', message: 'No meta received from range endpoint.' };
    }

    const initialState = {
      A: Array.from({ length: disks }, (_, i) => disks - i),
      B: [],
      C: [],
    };

    if (onProgress) {
      onProgress({ type: 'complete', progress: 100, moveCount: start + moves.length, totalMoves: meta.totalMoves });
    }

    return {
      success: true,
      disks,
      totalMoves: meta.totalMoves,
      initialState,
      moves,
      start,
      limit: meta.limit,
    };
  } catch (error) {
    console.error('❌ fetchHanoiRange error:', error);
    return { success: false, error: 'NETWORK_ERROR', message: 'Failed to fetch range from backend' };
  }
};

// Orchestrate solving by fetching a first range and storing it in paged storage
export const solveHanoiByRange = async (disks, onProgress = null, options = {}) => {
  const pageSize = options.pageSize || 10000; // first page to fetch and store
  const totalMoves = Math.pow(2, disks) - 1;

  // Start
  if (onProgress) {
    onProgress({ type: 'start', progress: 0, moveCount: 0, totalMoves, disks });
  }

  // Fetch first page
  const range = await fetchHanoiRange({ disks, start: 0, limit: pageSize, onProgress });
  if (!range.success) return range;

  // Store fetched segment using existing storage format
  const toStore = {
    success: true,
    disks: range.disks,
    totalMoves: range.totalMoves, // full total
    initialState: range.initialState,
    moves: range.moves,
  };

  const solutionId = await solutionStorage.storeSolution(toStore, (p) => {
    if (onProgress) {
      onProgress({
        type: 'storing',
        progress: p.percent,
        storedBatches: p.storedBatches,
        totalBatches: p.totalBatches,
        totalMoves,
      });
    }
  });

  if (onProgress) {
    onProgress({ type: 'complete', progress: 100, moveCount: range.start + range.moves.length, totalMoves });
  }

  // Return minimized object with partial info
  return {
    success: true,
    disks,
    totalMoves,
    initialState: range.initialState,
    solutionId,
    isStored: true,
    isPartial: true,
    storedMoves: range.moves.length,
    nextStart: range.start + range.moves.length,
    pageSize,
  };
};

// Fetch a range and append to an existing stored solution
export const appendRangeToStorage = async ({ solutionId, disks, start, limit = 10000, onProgress = null }) => {
  const range = await fetchHanoiRange({ disks, start, limit, onProgress });
  if (!range.success) return range;
  await solutionStorage.appendMoves(solutionId, range.moves, (p) => {
    if (onProgress) {
      onProgress({ type: 'storing', progress: p.percent, storedBatches: p.storedBatches, totalBatches: p.totalBatches, totalMoves: range.totalMoves });
    }
  });
  return { success: true, nextStart: range.start + range.moves.length, produced: range.moves.length, totalMoves: range.totalMoves };
};

export const solveHanoi = async (disks, onProgress = null) => {
  const totalMoves = Math.pow(2, disks) - 1;
  
  // Check if we should use streaming upfront
  if (totalMoves > 1000) {
    console.log(`🔄 Large solution detected (${totalMoves} moves) - using range fetching`);
    return await solveHanoiByRange(disks, onProgress);
  }

  // For small solutions, use regular endpoint
  const requestPayload = {
    disks,
    source: 'A',
    destination: 'C',
    auxiliary: 'B',
    algorithm: 'recursive',
    clientId: 'react-native-app',
    timestamp: new Date().toISOString()
  };

  console.log('📤 Preparing API request to /api/hanoi/solve');
  console.log('Request payload:', JSON.stringify(requestPayload, null, 2));

  try {
    console.log('📡 Sending HTTP POST request...');
    const response = await axios.post(`${API_BASE_URL}/hanoi/solve`, requestPayload, {
      timeout: 10000,
      headers: {
        'Content-Type': 'application/json',
      },
    });
    
    console.log('📥 Received response from server:');
    console.log(JSON.stringify(response.data, null, 2));
    
    if (response.data.success && response.data.moves) {
      const solutionId = await solutionStorage.storeSolution(response.data, (p) => {
        if (onProgress) {
          onProgress({
            type: 'storing',
            progress: p.percent,
            storedBatches: p.storedBatches,
            totalBatches: p.totalBatches,
            totalMoves: response.data.totalMoves,
          });
        }
      });
      // Return a minimized object to avoid passing large arrays in navigation
      return {
        success: true,
        disks: response.data.disks,
        totalMoves: response.data.totalMoves,
        initialState: response.data.initialState,
        solutionId,
        isStored: true,
      };
    }
    
    return response.data;
  } catch (error) {
    console.error('❌ API Error:', error);
    
    if (error.response) {
      return error.response.data;
    } else if (error.request) {
      return {
        success: false,
        error: 'NETWORK_ERROR',
        message: 'Unable to connect to server. Please make sure the backend is running.'
      };
    } else {
      return {
        success: false,
        error: 'REQUEST_ERROR',
        message: 'Failed to make request to server'
      };
    }
  }
};

export const solveHanoiStreaming = async (disks, onProgress = null) => {
  const requestPayload = {
    disks,
    source: 'A',
    destination: 'C',
    auxiliary: 'B'
  };

  console.log('🔄 Starting streaming solution for', disks, 'disks');

  return new Promise((resolve, reject) => {
    const totalMoves = Math.pow(2, disks) - 1;
    let currentProgress = 0;
    let progressInterval = null;
    let apiCallPromise = null;
    let isResolved = false;
    let extendedTimeoutId = null;

    // Cleanup function to prevent memory leaks
    const cleanup = () => {
      if (progressInterval) {
        clearInterval(progressInterval);
        progressInterval = null;
      }
      if (extendedTimeoutId) {
        clearTimeout(extendedTimeoutId);
        extendedTimeoutId = null;
      }
    };

    // Safe resolve/reject to prevent double resolution
    const safeResolve = (result) => {
      if (!isResolved) {
        isResolved = true;
        cleanup();
        resolve(result);
      }
    };

    const safeReject = (error) => {
      if (!isResolved) {
        isResolved = true;
        cleanup();
        reject(error);
      }
    };

    // Send start event
    if (onProgress) {
      onProgress({
        type: 'start',
        progress: 0,
        moveCount: 0,
        totalMoves,
        disks,
        initialState: {
          A: Array.from({length: disks}, (_, i) => disks - i),
          B: [],
          C: []
        }
      });
    }

    // Start API call and handle completion
    apiCallPromise = axios.post(`${API_BASE_URL}/hanoi/solve-streaming`, requestPayload, {
      timeout: 30000,
      headers: {
        'Content-Type': 'application/json',
      },
    })
    .then(async response => {
      console.log('✅ API completed:', response.data.totalMoves, 'moves');
      // Stop artificial progress and any pending extended timeout before storage
      if (progressInterval) {
        clearInterval(progressInterval);
        progressInterval = null;
      }
      if (extendedTimeoutId) {
        clearTimeout(extendedTimeoutId);
        extendedTimeoutId = null;
      }
      // Store the solution and return a minimized object
      let resultData = response.data;
      if (response.data.success && response.data.moves) {
        const solutionId = await solutionStorage.storeSolution(response.data, (p) => {
          if (onProgress) {
            onProgress({
              type: 'storing',
              progress: p.percent,
              storedBatches: p.storedBatches,
              totalBatches: p.totalBatches,
              totalMoves,
            });
          }
        });
        resultData = {
          success: true,
          disks: response.data.disks,
          totalMoves: response.data.totalMoves,
          initialState: response.data.initialState,
          solutionId,
          isStored: true,
        };
      }
      // Now mark complete after storage has finished
      currentProgress = 100;
      if (onProgress && !isResolved) {
        onProgress({
          type: 'complete',
          progress: 100,
          moveCount: totalMoves,
          totalMoves
        });
      }
      
      cleanup();
      safeResolve(resultData);
      return resultData;
    })
    .catch(error => {
      console.error('❌ API Error:', error);
      cleanup();
      
      if (error.response) {
        safeReject(error.response.data);
      } else {
        safeReject({
          success: false,
          error: 'NETWORK_ERROR',
          message: 'Unable to connect to server for streaming solution.'
        });
      }
    });

    // Continuous progress animation that runs until API completes
    const updateInterval = 100; // Update every 100ms
    
    progressInterval = setInterval(() => {
      if (!isResolved && currentProgress < 98) {
        // Gradually slow down as we approach higher percentages
        let increment;
        if (currentProgress < 30) {
          increment = Math.random() * 4 + 3; // 3-7% when starting
        } else if (currentProgress < 60) {
          increment = Math.random() * 2 + 1.5; // 1.5-3.5% in middle
        } else if (currentProgress < 85) {
          increment = Math.random() * 1 + 0.5; // 0.5-1.5% getting closer
        } else {
          increment = Math.random() * 0.3 + 0.1; // 0.1-0.4% near end
        }
        
        currentProgress = Math.min(98, currentProgress + increment);
        
        if (onProgress) {
          onProgress({
            type: 'progress',
            progress: Math.round(currentProgress),
            moveCount: Math.round((currentProgress / 100) * totalMoves),
            totalMoves,
            lastMove: null
          });
        }
      }
      // Keep the interval running until API completes (handled in promise above)
    }, updateInterval);

    // Extended fallback timeout - longer than API timeout to prevent premature stopping
    extendedTimeoutId = setTimeout(() => {
      if (!isResolved) {
        console.warn('⚠️ Extended timeout reached, forcing completion...');
        // Force completion if API hasn't responded within extended time
        currentProgress = 100;
        if (onProgress) {
          onProgress({
            type: 'complete',
            progress: 100,
            moveCount: totalMoves,
            totalMoves
          });
        }
        safeReject({
          success: false,
          error: 'EXTENDED_TIMEOUT_ERROR',
          message: 'Request took too long to complete'
        });
      }
    }, 35000); // 35 second extended timeout (longer than API's 30s timeout)
  });
};