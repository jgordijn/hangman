/**
 * Runtime configuration for the Hangman Saloon server.
 *
 * Two deployment modes must work:
 *  - local laptop: `HOST=0.0.0.0 PORT=3000 PUBLIC_BASE_URL=http://<lan-ip>:3000`
 *  - hosted:       `PUBLIC_BASE_URL=https://hangman.example.com`
 *
 * `loadConfig` is pure (takes a plain env record) so it's easy to test and
 * can be driven either from `process.env` or `Bun.env` at the entry point.
 */
export interface Config {
	/** Interface address the HTTP/WebSocket server binds to. */
	host: string;
	/** TCP port the server listens on. */
	port: number;
	/**
	 * Absolute base URL used when generating shareable room links.
	 * Never has a trailing slash.
	 */
	publicBaseUrl: string;
}

const DEFAULT_HOST = '0.0.0.0';
const DEFAULT_PORT = 3000;

export function loadConfig(env: Record<string, string | undefined>): Config {
	const host = readHost(env.HOST);
	const port = readPort(env.PORT);
	const publicBaseUrl = readPublicBaseUrl(env.PUBLIC_BASE_URL, host, port);
	return { host, port, publicBaseUrl };
}

function readHost(raw: string | undefined): string {
	if (raw === undefined) return DEFAULT_HOST;
	if (raw.length === 0) {
		throw new Error('HOST must not be empty');
	}
	return raw;
}

function readPort(raw: string | undefined): number {
	if (raw === undefined) return DEFAULT_PORT;
	const port = Number(raw);
	if (!Number.isInteger(port) || port < 1 || port > 65535) {
		throw new Error(`PORT must be an integer between 1 and 65535 (got "${raw}")`);
	}
	return port;
}

function readPublicBaseUrl(
	raw: string | undefined,
	host: string,
	port: number
): string {
	if (raw === undefined) {
		const displayHost = host === '0.0.0.0' ? 'localhost' : host;
		return `http://${displayHost}:${port}`;
	}
	let trimmed = raw;
	while (trimmed.endsWith('/')) {
		trimmed = trimmed.slice(0, -1);
	}
	try {
		// eslint-disable-next-line no-new
		new URL(trimmed);
	} catch {
		throw new Error(`PUBLIC_BASE_URL must be a valid URL (got "${raw}")`);
	}
	return trimmed;
}

/** Build a shareable direct URL for a given room id. */
export function roomLink(config: Config, roomId: string): string {
	if (roomId.length === 0) {
		throw new Error('roomId must not be empty');
	}
	return `${config.publicBaseUrl}/room/${roomId}`;
}
