export function loadConfig(env = process.env) {
  const port = env.PORT === undefined ? 3000 : Number.parseInt(env.PORT, 10);
  if (Number.isNaN(port)) {
    throw new Error(`PORT must be a number, got "${env.PORT}"`);
  }
  const host = env.HOST ?? '0.0.0.0';
  const baseUrl = (env.BASE_URL ?? `http://localhost:${port}`).replace(/\/+$/, '');
  return { host, port, baseUrl };
}
