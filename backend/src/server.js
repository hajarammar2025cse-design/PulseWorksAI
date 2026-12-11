import dotenv from 'dotenv';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import app from './app.js';
import connectDB from './config/db.js';
import { isCloudinaryConfigured } from './config/cloudinary.js';
import { initializeSockets } from './sockets/sockets.js';
import { assertProductionSecurityConfig } from './config/corsOptions.js';

dotenv.config({ path: resolve(dirname(fileURLToPath(import.meta.url)), '../.env') });

export const startServer = async () => {
  try {
    assertProductionSecurityConfig();
    await connectDB();
    if (!isCloudinaryConfigured()) console.warn('Attachment uploads disabled: Cloudinary credentials are missing from backend/.env');
    if (!process.env.GEMINI_API_KEY?.trim()) console.warn('AI features disabled: GEMINI_API_KEY is missing from backend/.env');
    const port = process.env.PORT || 3000;
    const server = app.listen(port, () => console.log(`API running at http://localhost:${port}`));
    initializeSockets(server);
    server.on('error', (error) => {
      if (error.code === 'EADDRINUSE') {
        console.error(`Port ${port} is already in use. The backend may already be running at http://localhost:${port}.`);
        process.exitCode = 1;
        return;
      }
      console.error('Could not start the API server:', error.message);
      process.exitCode = 1;
    });
    return server;
  } catch (error) {
    console.error('Could not connect to MongoDB:', error.message);
    process.exitCode = 1;
    throw error;
  }
};

startServer().catch(() => {});
