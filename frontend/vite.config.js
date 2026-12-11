import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  const apiUrl = env.VITE_API_URL || '/api';
  const configuredApiOrigin = /^https?:\/\//i.test(apiUrl)
    ? new URL(apiUrl).origin
    : 'http://localhost:3000';
  const backendTarget = process.env.DOCKER_BACKEND_URL || configuredApiOrigin;

  return {
    plugins: [react()],
    server: {
      proxy: {
        '/api': backendTarget,
        '/socket.io': { target: backendTarget, ws: true }
      }
    }
  };
});
