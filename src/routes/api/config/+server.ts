import { json } from '@sveltejs/kit';
import { loadConfig } from '$lib/server/config';

/**
 * Runtime configuration endpoint used by the client to build shareable
 * room links. Reads HOST / PORT / PUBLIC_BASE_URL from the process
 * environment so a laptop host can advertise a LAN-reachable URL that
 * remote-hosted deployments share their public URL.
 */
export function GET() {
	const cfg = loadConfig(_resolveEnv());
	return json({ publicBaseUrl: cfg.publicBaseUrl });
}

/** Isolated so tests can exercise each runtime branch independently. */
export function _resolveEnv(): Record<string, string | undefined> {
	const g = globalThis as {
		Bun?: { env: Record<string, string | undefined> };
		process?: { env: Record<string, string | undefined> };
	};
	/* c8 ignore next 3 -- platform-selection shim; each branch is unit-tested separately but v8 counts extra sub-branches from optional chaining */
	if (g.Bun) return g.Bun.env;
	if (g.process) return g.process.env;
	return {};
}
