import { resolve } from 'node:path';

export interface ServerConfig {
  /** Network interface the HTTP/WebSocket server binds to. */
  host: string;
  /** Port the server listens on. */
  port: number;
  /**
   * Base URL advertised in shareable room links. When unset it is derived
   * per-request from the incoming Host header so local-network demos work
   * without configuration, while hosted deployments can pin a public URL.
   */
  baseUrl: string | null;
  /** Directory holding the built browser client (index.html and assets). */
  clientDir: string;
}

function parsePort(value: string | undefined, fallback: number): number {
  if (!value) return fallback;
  const port = Number.parseInt(value, 10);
  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    throw new Error(`Invalid PORT value: ${value}`);
  }
  return port;
}

function normalizeBaseUrl(value: string | undefined): string | null {
  if (!value) return null;
  return value.replace(/\/+$/, '');
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): ServerConfig {
  return {
    host: env.HOST ?? '0.0.0.0',
    port: parsePort(env.PORT, 3000),
    baseUrl: normalizeBaseUrl(env.BASE_URL),
    clientDir: env.CLIENT_DIR
      ? resolve(env.CLIENT_DIR)
      : resolve(process.cwd(), 'client/dist'),
  };
}

/**
 * Resolve the base URL used to build room links. A configured BASE_URL always
 * wins; otherwise the request's own protocol and Host header are used so links
 * point back at whatever address the player reached the server on.
 */
export function resolveBaseUrl(
  config: ServerConfig,
  forwardedProto: string | undefined,
  host: string | undefined,
): string {
  if (config.baseUrl) return config.baseUrl;
  const proto = forwardedProto?.split(',')[0]?.trim() || 'http';
  const resolvedHost = host || `localhost:${config.port}`;
  return `${proto}://${resolvedHost}`;
}

export function roomUrl(baseUrl: string, roomId: string): string {
  return `${baseUrl}/room/${roomId}`;
}
