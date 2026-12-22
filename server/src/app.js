import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import { clientOrigins } from './config.js';
import { requireFetchHeader } from './middleware.js';
import { HttpError } from './http.js';
import * as defaultGst from './gstPortal.js';
import authRoutes from './routes/auth.js';
import gstRoutes from './routes/gst.js';
import companyRoutes from './routes/companies.js';
import employeeRoutes from './routes/employees.js';
import taskRoutes from './routes/tasks.js';
import dashboardRoutes from './routes/dashboard.js';

export function createApp({ gst = defaultGst } = {}) {
  const app = express();
  const isProd = process.env.NODE_ENV === 'production';
  const isTest = process.env.NODE_ENV === 'test';

  if (process.env.TRUST_PROXY === 'true') {
    app.set('trust proxy', 1);
  }

  app.disable('x-powered-by');
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );

  const origins = clientOrigins();
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) return callback(null, true);
        if (origins.includes(origin)) return callback(null, true);
        return callback(new HttpError(403, 'Origin not allowed by CORS.', 'cors_blocked'));
      },
      credentials: true,
      methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'X-Taskflow-Request'],
    }),
  );

  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());

  const makeLimiter = (windowMs, max, message) =>
    rateLimit({
      windowMs,
      max: isTest ? 10000 : max,
      standardHeaders: true,
      legacyHeaders: false,
      message: { message, code: 'rate_limited' },
    });

  app.use((req, _res, next) => {
    req.gst = gst;
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'gst-taskflow-api', timestamp: new Date().toISOString() });
  });

  app.use('/api', requireFetchHeader);

  app.use(
    '/api/auth',
    makeLimiter(15 * 60 * 1000, 80, 'Too many authentication attempts. Try again in a few minutes.'),
    authRoutes,
  );
  app.use(
    '/api/gst',
    makeLimiter(15 * 60 * 1000, 40, 'Too many GST lookup attempts. Try again in a few minutes.'),
    gstRoutes,
  );
  app.use('/api/companies', companyRoutes);
  app.use('/api/employees', employeeRoutes);
  app.use('/api/tasks', taskRoutes);
  app.use('/api/dashboard', dashboardRoutes);

  app.use('/api', (_req, _res, next) => {
    next(new HttpError(404, 'API endpoint not found.', 'not_found'));
  });

  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    if (err instanceof SyntaxError && 'body' in err) {
      return res.status(400).json({ message: 'Invalid JSON request body.', code: 'invalid_json' });
    }
    if (err?.code === 11000) {
      return res.status(409).json({ message: 'A record with that value already exists.', code: 'duplicate' });
    }
    if (err?.name === 'CastError') {
      return res.status(400).json({ message: 'Invalid identifier provided.', code: 'invalid_id' });
    }
    if (err?.name === 'ValidationError') {
      return res.status(400).json({ message: 'Check the submitted fields and try again.', code: 'validation_error' });
    }
    const status = Number.isInteger(err?.status) ? err.status : 500;
    const code = err?.code || (status >= 500 ? 'server_error' : 'error');
    const message =
      status >= 500 && isProd && !(err instanceof HttpError)
        ? 'Something went wrong on the server. Please try again.'
        : err?.message || 'Something went wrong.';
    if (status >= 500 && !isTest) {
      console.error(`[api] ${status} ${code}:`, err?.message || err);
    }
    const payload = { message, code };
    if (err?.details) payload.details = err.details;
    return res.status(status).json(payload);
  });

  return app;
}

let databaseConnection;

async function connectDatabase() {
  if (mongoose.connection.readyState === 1) return;
  if (!process.env.MONGODB_URI) {
    throw new Error('MONGODB_URI must be set before the API can handle requests.');
  }
  if (!databaseConnection) {
    databaseConnection = mongoose.connect(process.env.MONGODB_URI).catch((error) => {
      databaseConnection = undefined;
      throw error;
    });
  }
  await databaseConnection;
}

const vercelApp = createApp();

export default async function handler(req, res) {
  await connectDatabase();
  return vercelApp(req, res);
}
