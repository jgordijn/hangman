import type { Plugin } from 'vite';
import type { IncomingMessage as HttpIncomingMessage, Server as HttpServer } from 'node:http';
import type { Socket } from 'node:net';
import type { hub as Hub } from './hub';
import type { IncomingMessageSchema as Schema } from '../shared/messages';

/**
 * Vite dev-server plugin that wires the Bun adapter's WebSocket logic
 * into `vite dev` so `/ws` connections work the same way they do in a
 * production build. Without this, opening a table silently does nothing
 * in development because the `svelte-adapter-bun` WebSocket hook is
 * never invoked by Vite's Node-based HTTP server.
 *
 * The plugin reuses the process-wide `SessionHub` singleton from
 * `src/lib/server/hub.ts` and validates incoming frames with the same
 * schema the production adapter uses.
 */
export function devWebSocketPlugin(): Plugin {
	return {
		name: 'hangman-dev-ws',
		apply: 'serve',
		configureServer(server) {
			const httpServer = server.httpServer as HttpServer | null;
			if (!httpServer) return;

			// Loading server modules via Vite's SSR pipeline means `$lib`
			// aliases are resolved correctly. Loading `ws` via SSR would
			// fail (it's a CJS package with no ESM entry compatible with
			// Vite's SSR transform), so we resolve it through a plain
			// dynamic `import()` instead.
			const modulesPromise = Promise.all([
				server.ssrLoadModule('/src/lib/server/hub.ts') as Promise<{ hub: typeof Hub }>,
				server.ssrLoadModule('/src/lib/shared/messages.ts') as Promise<{
					IncomingMessageSchema: typeof Schema;
				}>,
				import('ws')
			]);

			httpServer.on(
				'upgrade',
				(request: HttpIncomingMessage, socket: Socket, head: Buffer) => {
					const url = new URL(request.url ?? '/', 'http://localhost');
					if (!url.pathname.startsWith('/ws')) return;

					// Vite's own HMR upgrade uses a different path; ignore
					// anything that isn't /ws so we don't interfere.
					modulesPromise
						.then(([{ hub }, { IncomingMessageSchema }, wsModule]) => {
							const { WebSocketServer } = wsModule;
							const wss = new WebSocketServer({ noServer: true });
							wss.handleUpgrade(request, socket, head, (ws) => {
								const session = hub.connect((msg) => {
									ws.send(JSON.stringify(msg));
								});

								ws.on('message', (raw: Buffer) => {
									const text = raw.toString('utf8');
									let parsed: unknown;
									try {
										parsed = JSON.parse(text);
									} catch {
										ws.send(
											JSON.stringify({
												type: 'error',
												code: 'bad-message',
												message: 'Invalid JSON'
											})
										);
										return;
									}
									const validated = IncomingMessageSchema.safeParse(parsed);
									if (!validated.success) {
										ws.send(
											JSON.stringify({
												type: 'error',
												code: 'bad-message',
												message: validated.error.message
											})
										);
										return;
									}
									session.handle(validated.data);
								});

								ws.on('close', () => session.disconnect());
							});
						})
						.catch((err) => {
							// Surface loader errors to the dev logger so the
							// developer sees a clear cause rather than a
							// silently hung WebSocket handshake.
							server.config.logger.error(
								`[hangman-dev-ws] failed to load server modules: ${err}`
							);
							socket.destroy();
						});
				}
			);
		}
	};
}
