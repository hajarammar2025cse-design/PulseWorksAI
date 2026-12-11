import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import mongoSanitize from 'express-mongo-sanitize';
import morgan from 'morgan';
import dotenv from 'dotenv';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import taskRouter from './routes/taskRoutes.js';
import aiRouter from './routes/aiRoutes.js';
import authRouter from './routes/auth.js';
import userRouter from './routes/userRoutes.js';
import workspaceRouter from './routes/workspaceRoutes.js';
import requiredAuth from './middlewares/auth.js';
import requireRole from './middlewares/requireRole.js';
import cookieCsrf from './middlewares/cookieCsrf.js';
import aiRateLimiter from './middlewares/rateLimit.js';
import { isCloudinaryConfigured } from './config/cloudinary.js';
import { corsOptions } from './config/corsOptions.js';
import logger from './config/logger.js';

dotenv.config({ path: resolve(dirname(fileURLToPath(import.meta.url)), '../.env') });

const app = express();
app.disable('x-powered-by');
app.use(helmet());
app.use(cors(corsOptions));
app.use(morgan('combined', { stream: { write: (message) => logger.http(message.trim()) } }));
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());
app.use(cookieCsrf);
app.use(mongoSanitize({
  onSanitize: ({ key }) => logger.warn('Removed prohibited MongoDB operator key from request', { key })
}));

app.get('/api/health', (req, res) => res.json({
  status: 'running',
  cloudinaryConfigured: isCloudinaryConfigured(),
  geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim())
}));
app.use('/api/tasks', requiredAuth, taskRouter);
app.use('/api/ai', requiredAuth, aiRateLimiter, aiRouter);
app.use('/api/auth', authRouter);
app.use('/api/users', requiredAuth, requireRole('admin'), userRouter);
app.use('/api/workspaces', requiredAuth, workspaceRouter);

app.use((req, res) => res.status(404).json({ message: 'API endpoint not found.', code: 'NOT_FOUND' }));

app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  logger.error('HTTP request failed', { method: req.method, path: req.path, status: error.status || 500, message: error.message });

  if (error.name === 'MulterError') {
    return res.status(400).json({
      message: error.code === 'LIMIT_FILE_SIZE' ? 'File must be 5 MB or smaller.' : error.message,
      code: 'INVALID_UPLOAD'
    });
  }
  if (error.type === 'entity.too.large') return res.status(413).json({ message: 'Request body is too large.', code: 'PAYLOAD_TOO_LARGE' });
  if (error instanceof SyntaxError && error.status === 400 && 'body' in error) {
    return res.status(400).json({ message: 'Request body must contain valid JSON.', code: 'INVALID_JSON' });
  }
  if (error.name === 'CastError') return res.status(400).json({ message: 'Invalid ID or field value.', code: 'INVALID_VALUE' });
  if (error.name === 'ValidationError') return res.status(400).json({ message: error.message, code: 'VALIDATION_ERROR' });
  if (error.code === 11000) return res.status(409).json({ message: 'A record with that name or email already exists.', code: 'DUPLICATE_RECORD' });
  if (error.publicMessage) return res.status(error.status || 502).json({ message: error.publicMessage, code: 'UPSTREAM_ERROR' });

  const status = Number.isInteger(error.status) && error.status >= 400 && error.status < 500 ? error.status : 500;
  return res.status(status).json({
    message: status === 500 ? 'Something went wrong.' : error.message,
    code: status === 500 ? 'INTERNAL_ERROR' : 'REQUEST_ERROR'
  });
});

export default app;
