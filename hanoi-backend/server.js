const express = require('express');
const cors = require('cors');
const hanoiRoutes = require('./routes/hanoiRoutes');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

app.use('/api/hanoi', hanoiRoutes);

app.get('/health', (req, res) => {
  res.json({ status: 'OK', message: 'Hanoi Backend Server is running' });
});

app.listen(PORT, () => {
  console.log(`🚀 Hanoi Backend Server running on port ${PORT}`);
  console.log(`📍 Health check: http://localhost:${PORT}/health`);
  console.log(`🗼 Hanoi API: http://localhost:${PORT}/api/hanoi/solve`);
});