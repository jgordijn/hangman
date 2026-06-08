/**
 * Runtime configuration for the deployment.
 *
 * The same build runs on a laptop for demos and on a hosted server. Room links
 * must be valid in both modes, so the advertised base URL is configurable and
 * falls back to a reachable address derived from the bind host/port.
 */
export interface ServerConfig {
  /** Address the HTTP/WebSocket server binds to. */
  host: string;
  /** Port the server listens on. */
  port: number;
  /** Base URL advertised in shareable room links (no trailing slash). */
  baseUrl: string;
}

const DEFAULT_HOST = '0.0.0.0';
const DEFAULT_PORT = 3000;

function parsePort(raw: string | undefined): number {
  if (raw === undefined) {
    return DEFAULT_PORT;
  }
  const port = Number(raw);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`Invalid port: ${raw}`);
  }
  return port;
}

function resolveBaseUrl(
  explicit: string | undefined,
  host: string,
  port: number,
): string {
  if (explicit !== undefined && explicit !== '') {
    return explicit.replace(/\/+$/, '');
  }
  // A wildcard bind address is not directly reachable, so advertise localhost.
  const advertisedHost = host === '0.0.0.0' ? 'localhost' : host;
  const portSuffix = port === 80 || port === 443 ? '' : `:${port}`;
  return `http://${advertisedHost}${portSuffix}`;
}

export function loadConfig(
  env: Record<string, string | undefined> = process.env,
): ServerConfig {
  const host = env.HOST ?? DEFAULT_HOST;
  const port = parsePort(env.PORT);
  const baseUrl = resolveBaseUrl(env.BASE_URL, host, port);
  return { host, port, baseUrl };
}

/** Builds a shareable direct room link for the given room id. */
export function roomUrl(baseUrl: string, roomId: string): string {
  return `${baseUrl}/room/${roomId}`;
}
