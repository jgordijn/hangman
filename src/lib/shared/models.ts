import { z } from 'zod';

/**
 * Shared domain models for rooms, players, rounds, and game state.
 *
 * These models are referenced by both the SvelteKit client and the Bun
 * server runtime. Runtime validation uses Zod so untrusted data crossing
 * the network boundary can be checked cheaply.
 */

/** Maximum number of wrong attempts allowed in a round before it is lost. */
export const MAX_WRONG_ATTEMPTS = 6;

/** Maximum number of players allowed in a single room. */
export const MAX_PLAYERS_PER_ROOM = 2;

export const LanguageSchema = z.enum(['en', 'nl']);
export type Language = z.infer<typeof LanguageSchema>;

export const VisibilitySchema = z.enum(['public', 'private']);
export type Visibility = z.infer<typeof VisibilitySchema>;

export const RoomStatusSchema = z.enum(['waiting', 'playing', 'finished']);
export type RoomStatus = z.infer<typeof RoomStatusSchema>;

export const RoundStatusSchema = z.enum(['active', 'won', 'lost']);
export type RoundStatus = z.infer<typeof RoundStatusSchema>;

export const PlayerSchema = z.object({
	id: z.string().min(1),
	name: z.string().min(1)
});
export type Player = z.infer<typeof PlayerSchema>;

/** A single lowercase ASCII letter a–z. */
const LetterSchema = z.string().regex(/^[a-z]$/);

/** A lowercase word made of ASCII letters only (no spaces or punctuation). */
const WordSchema = z.string().regex(/^[a-z]+$/);

export const RoundSchema = z.object({
	word: WordSchema,
	guessedLetters: z.array(LetterSchema),
	wrongAttempts: z.number().int().min(0).max(MAX_WRONG_ATTEMPTS),
	status: RoundStatusSchema,
	/** The player whose turn it currently is. */
	activePlayerId: z.string().min(1)
});
export type Round = z.infer<typeof RoundSchema>;

export const RoomSchema = z.object({
	id: z.string().min(1),
	visibility: VisibilitySchema,
	language: LanguageSchema,
	status: RoomStatusSchema,
	players: z.array(PlayerSchema).min(1).max(MAX_PLAYERS_PER_ROOM),
	round: RoundSchema.nullable(),
	/** Room creation time, epoch milliseconds. */
	createdAt: z.number().int().nonnegative()
});
export type Room = z.infer<typeof RoomSchema>;

/**
 * Public-facing projection of a room used in lobby listings.
 * Excludes the round content so guessed letters cannot be peeked.
 */
export const RoomSummarySchema = z.object({
	id: z.string().min(1),
	visibility: VisibilitySchema,
	language: LanguageSchema,
	status: RoomStatusSchema,
	playerCount: z.number().int().min(0).max(MAX_PLAYERS_PER_ROOM),
	createdAt: z.number().int().nonnegative()
});
export type RoomSummary = z.infer<typeof RoomSummarySchema>;
