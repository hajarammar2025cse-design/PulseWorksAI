export const getAllowedClientOrigins = () => {
  const configured = process.env.CLIENT_ORIGIN?.split(',').map((origin) => origin.trim()).filter(Boolean) || [];
  if (configured.length) return [...new Set(configured)];
  return process.env.NODE_ENV === 'production' ? [] : ['http://localhost:5173'];
};

export const assertProductionSecurityConfig = () => {
  if (process.env.NODE_ENV !== 'production') return;
  const origins = getAllowedClientOrigins();
  if (!origins.length) throw new Error('CLIENT_ORIGIN must contain the exact HTTPS frontend origin in production.');
  for (const origin of origins) {
    let parsed;
    try { parsed = new URL(origin); } catch { throw new Error('CLIENT_ORIGIN must contain valid, exact HTTPS origins.'); }
    const dockerLocalHttp = process.env.PULSEWORKS_DOCKER_LOCAL === 'true' && parsed.protocol === 'http:' &&
      ['localhost', '127.0.0.1', '[::1]', '::1'].includes(parsed.hostname);
    if ((!dockerLocalHttp && parsed.protocol !== 'https:') || parsed.origin !== origin || origin === '*') {
      throw new Error('Production CLIENT_ORIGIN entries must be exact HTTPS origins without paths or wildcards.');
    }
  }
};

export const corsOptions = {
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  origin(origin, callback) {
    if (!origin) return callback(null, true);
    return callback(null, getAllowedClientOrigins().includes(origin));
  }
};
