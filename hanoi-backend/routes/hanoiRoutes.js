const express = require('express');
const { solve, solveStreaming, streamRange } = require('../controllers/hanoiController');

const router = express.Router();

router.post('/solve', solve);
router.post('/solve-streaming', solveStreaming);
router.get('/range', streamRange);

module.exports = router;