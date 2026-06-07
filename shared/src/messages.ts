import type {
  Language,
  PublicRoomSummary,
  RoomView,
  Visibility,
} from './types.js';

/** Messages sent from the browser client to the server. */
export type ClientMessage =
  | { type: 'subscribeLobby' }
  | { type: 'createRoom'; visibility: Visibility; language: Language }
  | { type: 'joinRoom'; roomId: string }
  | { type: 'joinRandom' }
  | { type: 'guess'; letter: string }
  | { type: 'rematch' }
  | { type: 'leave' };

export type ErrorCode =
  | 'room_not_found'
  | 'room_full'
  | 'no_public_rooms'
  | 'not_your_turn'
  | 'invalid_guess'
  | 'not_in_room'
  | 'bad_request';

/** Messages sent from the server to the browser client. */
export type ServerMessage =
  | { type: 'lobby'; rooms: PublicRoomSummary[] }
  | { type: 'roomState'; room: RoomView }
  | { type: 'leftRoom' }
  | { type: 'error'; code: ErrorCode; message: string };
