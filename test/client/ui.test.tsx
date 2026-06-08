import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Lobby } from '../../src/client/Lobby.js';
import { Room } from '../../src/client/Room.js';
import { HangmanScene } from '../../src/client/HangmanScene.js';
import { parseRoomRef } from '../../src/client/components.js';
import { initialState, type AppState } from '../../src/client/state.js';
import type { GameClient } from '../../src/client/useGameClient.js';
import type { RoomView } from '../../src/shared/models.js';

function fakeClient(state: Partial<AppState>): GameClient {
  return {
    state: { ...initialState, ...state },
    createRoom: vi.fn(),
    joinRoom: vi.fn(),
    joinRandom: vi.fn(),
    refreshLobby: vi.fn(),
    guess: vi.fn(),
    rematch: vi.fn(),
    leave: vi.fn(),
    clearError: vi.fn(),
  };
}

describe('parseRoomRef', () => {
  it('extracts a code from a link or returns a bare code', () => {
    expect(parseRoomRef('http://x/room/ABC123')).toBe('ABC123');
    expect(parseRoomRef('  ABC123  ')).toBe('ABC123');
    expect(parseRoomRef('http://x/room/ABC123?foo=1')).toBe('ABC123');
  });
});

describe('Lobby', () => {
  it('lists public rooms and joins one on click', async () => {
    const client = fakeClient({
      rooms: [{ id: 'ROOM42', language: 'en', playerCount: 1 }],
    });
    render(<Lobby client={client} name="Slim" onName={() => {}} />);
    expect(screen.getByText('ROOM42')).toBeInTheDocument();
    await userEvent.click(screen.getByText('Sit down'));
    expect(client.joinRoom).toHaveBeenCalledWith('ROOM42', 'Slim');
  });

  it('joins a random room', async () => {
    const client = fakeClient({});
    render(<Lobby client={client} name="" onName={() => {}} />);
    await userEvent.click(screen.getByText(/Join Random Room/));
    expect(client.joinRandom).toHaveBeenCalled();
  });

  it('reveals the create form and creates a room', async () => {
    const client = fakeClient({});
    render(<Lobby client={client} name="Belle" onName={() => {}} />);
    await userEvent.click(screen.getByText(/Create Room/));
    await userEvent.click(screen.getByText(/Open the saloon doors/));
    expect(client.createRoom).toHaveBeenCalledWith({
      visibility: 'public',
      language: 'en',
      name: 'Belle',
    });
  });
});

const playingRoom: RoomView = {
  id: 'ROOM1',
  visibility: 'public',
  language: 'nl',
  status: 'playing',
  players: [
    { id: 'me', name: 'Me' },
    { id: 'you', name: 'You' },
  ],
  hostId: 'me',
  activePlayerId: 'me',
  game: {
    maskedWord: [null, 'A', null],
    guessedLetters: ['A'],
    wrongLetters: ['Z'],
    wrongCount: 1,
    maxWrong: 6,
    status: 'playing',
  },
};

describe('Room', () => {
  it('shows the waiting room with a share link', () => {
    const client = fakeClient({
      view: 'room',
      roomUrl: 'http://x/room/ROOM1',
      room: { ...playingRoom, status: 'waiting', game: null },
    });
    render(<Room client={client} playerId="me" />);
    expect(screen.getByText('http://x/room/ROOM1')).toBeInTheDocument();
    expect(screen.getByText(/Waiting for a second/)).toBeInTheDocument();
  });

  it('lets the active player guess', async () => {
    const client = fakeClient({ view: 'room', room: playingRoom });
    render(<Room client={client} playerId="me" />);
    expect(screen.getByText(/Your shot/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'B' }));
    expect(client.guess).toHaveBeenCalledWith('B');
  });

  it('disables the keyboard when it is not your turn', () => {
    const client = fakeClient({ view: 'room', room: playingRoom });
    render(<Room client={client} playerId="you" />);
    expect(screen.getByText(/Waiting for Me/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'B' })).toBeDisabled();
  });

  it('offers a rematch when the round is finished', async () => {
    const client = fakeClient({
      view: 'room',
      room: {
        ...playingRoom,
        status: 'finished',
        activePlayerId: null,
        game: { ...playingRoom.game!, maskedWord: ['C', 'A', 'T'], status: 'won' },
      },
    });
    render(<Room client={client} playerId="me" />);
    expect(screen.getByText(/Yeehaw/)).toBeInTheDocument();
    await userEvent.click(screen.getByText(/Deal again/));
    expect(client.rematch).toHaveBeenCalled();
  });

  it('renders nothing without a room', () => {
    const client = fakeClient({ view: 'room', room: null });
    const { container } = render(<Room client={client} playerId="me" />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe('HangmanScene', () => {
  it('renders the full outlaw after six misses', () => {
    render(<HangmanScene wrongCount={6} status="lost" />);
    expect(screen.getByRole('img')).toHaveAttribute(
      'aria-label',
      expect.stringContaining('6 of 6'),
    );
  });
});
