const express = require('express');
require('dotenv').config();

const authRoutes = require('./src/routes/auth');
const wargaRoutes = require('./src/routes/warga');
const { problemErrorHandler, sendProblem } = require('./src/http/problem-details');
const { getEncryptionKey } = require('./src/security/sensitive-data');

const app = express();
const PORT = process.env.PORT || 5000;

getEncryptionKey();
app.use(express.json());

app.get('/', (req, res) => {
  res.send('API Backend Surkem Berjalan!');
});

app.use('/api/auth', authRoutes);
app.use('/api/warga', wargaRoutes);
app.use('/api/v1', (req, res) => sendProblem(res, req, {
  status: 404,
  title: 'Not Found',
  detail: 'The requested API resource was not found.',
}));
app.use(problemErrorHandler);

app.listen(PORT, () => {
  console.log(`Server backend berjalan di http://localhost:${PORT}`);
});