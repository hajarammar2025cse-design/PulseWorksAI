import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
const backendTarget = process.env.DOCKER_BACKEND_URL || 'http://localhost:3000';
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': backendTarget,
      '/socket.io': { target: backendTarget, ws: true }
    }
  }
});
