import express from 'express';
import cors from 'cors';
import { config } from './config.js';
import { mytimeRouter } from './routes/mytime.js';
import { qneRouter } from './routes/qne.js';

const app = express();

app.use(cors());
app.use(express.json({ limit: '2mb' }));

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'mytime-qne-middleware',
    timestamp: new Date().toISOString(),
  });
});

app.use('/api/mytime', mytimeRouter);
app.use('/api/qne', qneRouter);

app.listen(config.port, () => {
  console.log(`[middleware] API server listening on http://localhost:${config.port}`);
});
