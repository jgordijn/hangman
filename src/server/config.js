function normalizeBaseUrl(value) {
  return value.replace(/\/$/, '');
}

export function createRuntimeConfig(env = {}) {
  const host = env.HOST ?? '0.0.0.0';
  const port = Number.parseInt(env.PORT ?? '3000', 10);
  const configuredBaseUrl = env.BASE_URL?.trim();
  const derivedHost = host === '0.0.0.0' ? 'localhost' : host;
  const baseUrl = configuredBaseUrl
    ? normalizeBaseUrl(configuredBaseUrl)
    : `http://${derivedHost}:${port}`;

  return {
    host,
    port,
    baseUrl,
  };
}
