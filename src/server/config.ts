export interface ServerConfig {
  /** Address the HTTP/WS server binds to. */
  host: string;
  /** Port the server listens on. */
  port: number;
  /** Public base URL used to build shareable room links. */
  baseUrl: string;
}

const DEFAULT_HOST = "0.0.0.0";
const DEFAULT_PORT = 3000;

/**
 * Build the runtime configuration from environment variables, applying
 * sensible defaults for local laptop demos.
 */
export function loadConfig(env: Record<string, string | undefined>): ServerConfig {
  const host = env.HOST ?? DEFAULT_HOST;
  const parsedPort = Number(env.PORT);
  const port = Number.isInteger(parsedPort) && parsedPort > 0 ? parsedPort : DEFAULT_PORT;

  const baseUrl = env.BASE_URL
    ? stripTrailingSlash(env.BASE_URL)
    : deriveBaseUrl(host, port);

  return { host, port, baseUrl };
}

/** Build a shareable direct link for a room from the advertised base URL. */
export function roomUrl(baseUrl: string, roomId: string): string {
  return `${stripTrailingSlash(baseUrl)}/?room=${encodeURIComponent(roomId)}`;
}

function deriveBaseUrl(host: string, port: number): string {
  const reachableHost = host === "0.0.0.0" ? "localhost" : host;
  return `http://${reachableHost}:${port}`;
}

function stripTrailingSlash(value: string): string {
  return value.replace(/\/+$/, "");
}
