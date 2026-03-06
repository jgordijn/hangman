const DEFAULT_PORT = 3000;
const DEFAULT_HOST = '0.0.0.0';
const DEFAULT_ROOM_TTL_MS = 1000 * 60 * 30;

function parseInteger(value, fallback) {
  const parsed = Number.parseInt(value ?? '', 10);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export function loadConfig(env = process.env) {
  return {
    host: env.HOST || DEFAULT_HOST,
    port: parseInteger(env.PORT, DEFAULT_PORT),
    baseUrl: (env.BASE_URL || '').trim().replace(/\/$/, ''),
    roomTtlMs: parseInteger(env.ROOM_TTL_MS, DEFAULT_ROOM_TTL_MS),
  };
}

export function resolveBaseUrl(config, req) {
  if (config.baseUrl) {
    return config.baseUrl;
  }

  if (!req) {
    return '';
  }

  return `${req.protocol}://${req.get('host')}`;
}
