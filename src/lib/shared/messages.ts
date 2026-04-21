import { z } from 'zod';
import { LanguageSchema, RoomSchema, RoomSummarySchema, VisibilitySchema } from './models';

/**
 * Wire protocol for the Hangman Saloon WebSocket channel.
 *
 * Clients send `IncomingMessage`s to the server; the server replies with
 * `OutgoingMessage`s. Both sides validate with Zod so bad frames get a
 * structured `error` back instead of crashing the session.
 */

// ---- client → server ------------------------------------------------

export const IncomingMessageSchema = z.discriminatedUnion('type', [
	z.object({
		type: z.literal('create-room'),
		visibility: VisibilitySchema,
		language: LanguageSchema,
		playerName: z.string().min(1)
	}),
	z.object({
		type: z.literal('join-room'),
		roomId: z.string().min(1),
		playerName: z.string().min(1)
	}),
	z.object({
		type: z.literal('join-random'),
		playerName: z.string().min(1)
	}),
	z.object({
		type: z.literal('subscribe-room'),
		roomId: z.string().min(1),
		playerId: z.string().min(1)
	}),
	z.object({
		type: z.literal('guess'),
		letter: z.string().min(1).max(1)
	}),
	z.object({ type: z.literal('rematch') }),
	z.object({ type: z.literal('leave') })
]);
export type IncomingMessage = z.infer<typeof IncomingMessageSchema>;

// ---- server → client ------------------------------------------------

export const OutgoingMessageSchema = z.discriminatedUnion('type', [
	z.object({ type: z.literal('lobby'), rooms: z.array(RoomSummarySchema) }),
	z.object({ type: z.literal('joined'), room: RoomSchema, playerId: z.string() }),
	z.object({ type: z.literal('room-updated'), room: RoomSchema }),
	z.object({ type: z.literal('left-room'), roomId: z.string() }),
	z.object({ type: z.literal('no-rooms') }),
	z.object({
		type: z.literal('error'),
		code: z.string(),
		message: z.string()
	})
]);
export type OutgoingMessage = z.infer<typeof OutgoingMessageSchema>;
