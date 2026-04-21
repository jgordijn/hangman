import type { WebSocketHandler } from 'svelte-adapter-bun';
import { hub } from '$lib/server/hub';
import type { Session } from '$lib/server/session-hub';
import {
	IncomingMessageSchema,
	type OutgoingMessage
} from '$lib/shared/messages';

export { hub };

interface SocketData {
	session: Session;
}

/**
 * WebSocket handler picked up by `svelte-adapter-bun`. The SvelteKit page
 * endpoints still go through the normal HTTP handler; only requests
 * whose path starts with `/ws` are upgraded to WebSocket.
 */
export const handleWebsocket: WebSocketHandler<SocketData> = {
	upgrade(request, upgrade) {
		const url = new URL(request.url);
		if (url.pathname.startsWith('/ws')) {
			return upgrade(request);
		}
		return false;
	},
	open(ws) {
		const session = hub.connect((msg: OutgoingMessage) => {
			ws.send(JSON.stringify(msg));
		});
		ws.data = { session };
	},
	message(ws, raw) {
		const text = typeof raw === 'string' ? raw : new TextDecoder().decode(raw);
		let parsed: unknown;
		try {
			parsed = JSON.parse(text);
		} catch {
			ws.send(
				JSON.stringify({
					type: 'error',
					code: 'bad-message',
					message: 'Invalid JSON'
				} satisfies OutgoingMessage)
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
				} satisfies OutgoingMessage)
			);
			return;
		}
		ws.data.session.handle(validated.data);
	},
	close(ws) {
		ws.data.session.disconnect();
	}
};
