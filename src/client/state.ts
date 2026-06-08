import type { LobbyRoomSummary, RoomView } from '../shared/models.js';
import type { ServerMessage } from '../shared/protocol.js';

export interface AppError {
  code: string;
  message: string;
}

export interface AppState {
  playerId: string | null;
  view: 'lobby' | 'room';
  rooms: LobbyRoomSummary[];
  room: RoomView | null;
  roomUrl: string | null;
  error: AppError | null;
}

export const initialState: AppState = {
  playerId: null,
  view: 'lobby',
  rooms: [],
  room: null,
  roomUrl: null,
  error: null,
};

/** Local UI action to clear the current error banner. */
export type LocalAction = { type: 'clear-error' };

export type AppAction = ServerMessage | LocalAction;

/**
 * Pure reducer mapping server pushes (and a couple of local UI actions) onto the
 * client view state. Keeping this pure makes the multiplayer flow testable
 * without a live socket.
 */
export function reduce(state: AppState, action: AppAction): AppState {
  switch (action.type) {
    case 'welcome':
      return { ...state, playerId: action.playerId };
    case 'lobby':
      return { ...state, rooms: action.rooms };
    case 'room':
      return {
        ...state,
        view: 'room',
        room: action.room,
        roomUrl: action.roomUrl,
        error: null,
      };
    case 'left':
      return { ...state, view: 'lobby', room: null, roomUrl: null };
    case 'error':
      return { ...state, error: { code: action.code, message: action.message } };
    case 'clear-error':
      return { ...state, error: null };
    default:
      return state;
  }
}
