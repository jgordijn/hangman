export interface RuntimeConfig {
  host: string;
  port: number;
  baseUrl: string;
}

export function getRuntimeConfig(env: Record<string, string | undefined>): RuntimeConfig {
  const host = env.HOST ?? "0.0.0.0";
  const port = parsePort(env.PORT ?? "8787");
  const baseUrl = stripTrailingSlash(env.PUBLIC_BASE_URL ?? `http://localhost:${port}`);
  return { host, port, baseUrl };
}

function parsePort(value: string): number {
  const port = Number(value);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("PORT must be a number between 1 and 65535");
  }
  return port;
}

function stripTrailingSlash(value: string): string {
  return value.replace(/\/+$/, "");
}
