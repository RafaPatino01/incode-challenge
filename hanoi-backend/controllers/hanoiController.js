const MAX_SAFE_DISKS = 20; // Prevent server OOM by limiting exponential growth

const solveHanoiTower = (disks, source = 'A', destination = 'C', auxiliary = 'B') => {
  const moves = [];
  
  const hanoi = (n, from, to, aux) => {
    if (n === 1) {
      moves.push({ disk: 1, from, to });
    } else {
      hanoi(n - 1, from, aux, to);
      moves.push({ disk: n, from, to });
      hanoi(n - 1, aux, to, from);
    }
  };

  hanoi(disks, source, destination, auxiliary);
  
  // Create initial state
  const initialState = {
    A: [],
    B: [],
    C: []
  };
  
  // Fill source rod with disks (largest to smallest)
  for (let i = disks; i >= 1; i--) {
    initialState[source].push(i);
  }

  return {
    success: true,
    disks,
    totalMoves: moves.length,
    initialState,
    moves
  };
};

const solveHanoiStreaming = (disks, source, destination, auxiliary, res, progressCallback) => {
  const moves = [];
  let moveCount = 0;
  const totalMoves = Math.pow(2, disks) - 1;
  
  const hanoi = (n, from, to, aux) => {
    if (n === 1) {
      const move = { disk: 1, from, to };
      moves.push(move);
      moveCount++;
      
      // Send progress every 1000 moves or if it's the last move
      if (moveCount % 1000 === 0 || moveCount === totalMoves) {
        const progress = Math.round((moveCount / totalMoves) * 100);
        progressCallback(progress, moveCount, totalMoves, move);
      }
    } else {
      hanoi(n - 1, from, aux, to);
      const move = { disk: n, from, to };
      moves.push(move);
      moveCount++;
      
      if (moveCount % 1000 === 0 || moveCount === totalMoves) {
        const progress = Math.round((moveCount / totalMoves) * 100);
        progressCallback(progress, moveCount, totalMoves, move);
      }
      
      hanoi(n - 1, aux, to, from);
    }
  };

  hanoi(disks, source, destination, auxiliary);
  return moves;
};

const solve = (req, res) => {
  try {
    const { 
      disks, 
      source = 'A', 
      destination = 'C', 
      auxiliary = 'B',
      algorithm = 'recursive',
      clientId,
      timestamp
    } = req.body;

    // Validate input
    if (!disks || typeof disks !== 'number' || disks < 1) {
      return res.status(400).json({
        success: false,
        error: 'INVALID_INPUT',
        message: 'Number of disks must be a positive integer'
      });
    }

    if (disks > MAX_SAFE_DISKS) {
      return res.status(400).json({
        success: false,
        error: 'TOO_MANY_DISKS',
        message: `Requested ${disks} disks results in ${(Math.pow(2, disks) - 1).toLocaleString()} moves, which exceeds the server safety limit. Please use ${MAX_SAFE_DISKS} disks or fewer.`
      });
    }

    console.log(`🔍 Solving Hanoi for ${disks} disks (${source} → ${destination})`);
    console.log(`📝 Client: ${clientId}, Algorithm: ${algorithm}`);

    // Always solve directly - frontend handles the streaming decision
    const solution = solveHanoiTower(disks, source, destination, auxiliary);
    console.log(`✅ Solution generated: ${solution.totalMoves} moves`);
    
    res.json(solution);
  } catch (error) {
    console.error('❌ Error solving Hanoi:', error);
    res.status(500).json({
      success: false,
      error: 'SERVER_ERROR',
      message: 'Internal server error occurred while solving the puzzle'
    });
  }
};

const solveStreaming = (req, res) => {
  try {
    const { 
      disks, 
      source = 'A', 
      destination = 'C', 
      auxiliary = 'B'
    } = req.body;

    // Validate input
    if (!disks || typeof disks !== 'number' || disks < 1) {
      return res.status(400).json({
        success: false,
        error: 'INVALID_INPUT',
        message: 'Number of disks must be a positive integer'
      });
    }

    if (disks > MAX_SAFE_DISKS) {
      return res.status(400).json({
        success: false,
        error: 'TOO_MANY_DISKS',
        message: `Requested ${disks} disks results in ${(Math.pow(2, disks) - 1).toLocaleString()} moves, which exceeds the server safety limit. Please use ${MAX_SAFE_DISKS} disks or fewer.`
      });
    }

    console.log(`🔄 Starting streaming solution for ${disks} disks`);

    // For React Native compatibility, we'll just solve and return the complete solution
    // The mobile app will simulate progress on its end
    const solution = solveHanoiTower(disks, source, destination, auxiliary);
    
    console.log(`✅ Streaming solution completed: ${solution.totalMoves} moves`);
    
    res.json(solution);
    
  } catch (error) {
    console.error('❌ Error in streaming solve:', error);
    res.status(500).json({
      success: false,
      error: 'SERVER_ERROR',
      message: 'Internal server error occurred while solving the puzzle'
    });
  }
};

const streamRange = async (req, res) => {
  try {
    let {
      disks,
      start = 0,
      limit = 10000,
      source = 'A',
      destination = 'C',
      auxiliary = 'B',
    } = req.query;

    disks = Number(disks);
    start = Number(start);
    limit = Number(limit);

    if (!Number.isInteger(disks) || disks < 1) {
      console.warn(`⚠️ [range] Invalid disks: disks=${disks}`);
      res.status(400).json({ success: false, error: 'INVALID_INPUT', message: 'disks must be a positive integer' });
      return;
    }
    if (!Number.isInteger(start) || start < 0) {
      console.warn(`⚠️ [range] Invalid start: start=${start}`);
      res.status(400).json({ success: false, error: 'INVALID_INPUT', message: 'start must be a non-negative integer' });
      return;
    }
    if (!Number.isInteger(limit) || limit < 1) {
      console.warn(`⚠️ [range] Invalid limit: limit=${limit}`);
      res.status(400).json({ success: false, error: 'INVALID_INPUT', message: 'limit must be a positive integer' });
      return;
    }

    const totalMoves = Math.pow(2, disks) - 1;
    if (start >= totalMoves) {
      console.warn(`⚠️ [range] start out of bounds: start=${start} totalMoves=${totalMoves}`);
      res.status(416).json({ success: false, error: 'RANGE_OUT_OF_BOUNDS', message: 'start is beyond total moves', totalMoves });
      return;
    }

    const endExclusive = Math.min(start + limit, totalMoves);
    const rangeSize = endExclusive - start;
    const t0 = Date.now();
    console.log(`📥 [range] Start: disks=${disks} ${source}->${destination} start=${start} limit=${limit} endExclusive=${endExclusive} rangeSize=${rangeSize} totalMoves=${totalMoves}`);

    res.setHeader('Content-Type', 'application/x-ndjson');
    // Meta header
    res.write(JSON.stringify({ type: 'meta', disks, totalMoves, start, limit: endExclusive - start }) + '\n');
    console.log(`📝 [range] Meta sent for disks=${disks}, range=${start}-${endExclusive - 1} (${rangeSize} moves)`);

    // Iterative simulation of recursive Hanoi to generate moves without storing them
    const stack = [{ n: disks, from: source, to: destination, aux: auxiliary, stage: 0 }];
    let produced = 0; // total moves encountered so far
    let writtenInBatch = 0;

    const BATCH_FLUSH = 5000; // yield every this many moves

    const writeMove = async (moveIndex, move) => {
      // Backpressure handling
      if (!res.write(JSON.stringify({ type: 'move', i: moveIndex, ...move }) + '\n')) {
        await new Promise(resolve => res.once('drain', resolve));
      }
      writtenInBatch++;
      if (writtenInBatch >= BATCH_FLUSH) {
        writtenInBatch = 0;
        await new Promise(resolve => setImmediate(resolve));
      }
    };

    // Decile progress logging to avoid chatty output (~10 logs per request)
    const step = Math.max(1, Math.floor(rangeSize / 10));
    let nextLogProduced = start + step;
    const maybeLogProgress = () => {
      if (produced >= start && produced < endExclusive && produced >= nextLogProduced) {
        const done = produced - start;
        const pct = Math.round((done / rangeSize) * 100);
        console.log(`⏳ [range] Progress: ${done}/${rangeSize} (${pct}%) for disks=${disks}`);
        nextLogProduced += step;
      }
    };

    while (stack.length > 0 && produced < endExclusive) {
      const frame = stack.pop();
      const { n, from, to, aux, stage } = frame;
      if (n === 1) {
        // This is a move
        const move = { disk: 1, from, to };
        if (produced >= start && produced < endExclusive) {
          await writeMove(produced, move);
        }
        produced++;
        maybeLogProgress();
        continue;
      }

      if (stage === 0) {
        // Simulate recursion: hanoi(n-1, from, aux, to); move n; hanoi(n-1, aux, to, from)
        // Push in reverse order due to stack LIFO
        stack.push({ n: n - 1, from: aux, to, aux: from, stage: 0 }); // third call
        stack.push({ n, from, to, aux, stage: 1 }); // move of disk n marker
        stack.push({ n: n - 1, from, to: aux, aux: to, stage: 0 }); // first call
        continue;
      }

      if (stage === 1) {
        const move = { disk: n, from, to };
        if (produced >= start && produced < endExclusive) {
          await writeMove(produced, move);
        }
        produced++;
        maybeLogProgress();
        continue;
      }
    }

    const producedCount = endExclusive - start;
    const nextStart = Math.min(endExclusive, totalMoves);
    res.end(JSON.stringify({ type: 'end', produced: producedCount, nextStart }) + '\n');
    const ms = Date.now() - t0;
    console.log(`✅ [range] Complete: produced=${producedCount} nextStart=${nextStart} in ${ms}ms for disks=${disks}`);
  } catch (err) {
    console.error('❌ Error streaming range:', err);
    if (!res.headersSent) {
      res.status(500).json({ success: false, error: 'SERVER_ERROR', message: 'Failed to stream range' });
    } else {
      try { res.end(); } catch (_) {}
    }
  }
};

module.exports = {
  solve,
  solveStreaming,
  streamRange
};