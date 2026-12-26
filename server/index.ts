import 'dotenv/config';
import path from 'node:path';
import express from 'express';
import { createApp } from './app.js';

const app = express();
const port = Number(process.env.PORT) || 3005;
app.use(createApp());

if (process.env.NODE_ENV === 'production') {
  const dist = path.resolve('dist');
  app.use(express.static(dist));
  app.use((_req, res) => res.sendFile(path.join(dist, 'index.html')));
}
const server = app.listen(port, () => console.log(`SAFAR on http://localhost:${port}`));
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.on(signal, () => server.close(() => process.exit(0)));
