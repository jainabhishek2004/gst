import mongoose from 'mongoose';
import './config.js';
import { createApp } from './app.js';

const PORT = Number(process.env.PORT || 5000);
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/gst_taskflow';

async function start() {
  if (process.env.NODE_ENV === 'production' && !process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET must be set in production.');
  }
  await mongoose.connect(MONGODB_URI);
  console.log('[api] Connected to MongoDB');

  const app = createApp();
  const server = app.listen(PORT, () => {
    console.log(`[api] taskflow API listening on http://localhost:${PORT}`);
  });

  const shutdown = async (signal) => {
    console.log(`[api] Received ${signal}, shutting down...`);
    server.close(async () => {
      await mongoose.disconnect();
      process.exit(0);
    });
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

start().catch((error) => {
  console.error('[api] Failed to start:', error.message);
  process.exit(1);
});
