import { createServer } from 'node:http';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';

import { MAX_PLAYERS, isSupportedLanguage, isSupportedVisibility } from '../shared/models.js';
import { createRoomStore } from './room-store.js';
import { renderLobbyPage, renderRoomPage, renderUnavailablePage } from './templates.js';

const STYLES_PATH = new URL('../../public/styles.css', import.meta.url);
const LIVE_RELOAD_PATH = new URL('../client/browser.js', import.meta.url);

function buildOrigin(address) {
  const host = address.address === '0.0.0.0' ? '127.0.0.1' : address.address;
  return `http://${host}:${address.port}`;
}

function buildRoomLocation(roomId, playerId, noticeCode) {
  const params = new URLSearchParams({ player: playerId });
  if (noticeCode) {
    params.set('notice', noticeCode);
  }

  return `/room/${roomId}?${params.toString()}`;
}

function redirect(response, location) {
  response.writeHead(303, { Location: location });
  response.end();
}

function sendHtml(response, statusCode, html) {
  response.writeHead(statusCode, {
    'content-type': 'text/html; charset=utf-8',
  });
  response.end(html);
}

function sendText(response, statusCode, body, contentType = 'text/plain; charset=utf-8') {
  response.writeHead(statusCode, {
    'content-type': contentType,
  });
  response.end(body);
}

async function parseFormBody(request) {
  let body = '';

  for await (const chunk of request) {
    body += chunk;
  }

  return new URLSearchParams(body);
}

function extractRoomId(value) {
  const rawValue = String(value ?? '').trim();
  if (!rawValue) {
    return null;
  }

  if (/^[\w-]+$/u.test(rawValue)) {
    return rawValue;
  }

  try {
    const url = new URL(rawValue);
    const segments = url.pathname.split('/').filter(Boolean);
    return segments[0] === 'room' && segments[1] ? segments[1] : null;
  } catch {
    return null;
  }
}

async function serveEventStream(request, response, subscribe) {
  response.writeHead(200, {
    'content-type': 'text/event-stream',
    'cache-control': 'no-cache',
    connection: 'keep-alive',
  });
  response.write(': connected\n\n');

  const unsubscribe = subscribe((event) => {
    response.write(`data: ${event.type}\n\n`);
  });

  request.on('close', () => {
    unsubscribe();
    response.end();
  });
}

function mapErrorToNotice(code) {
  return {
    room_unavailable: 'room_unavailable',
    no_public_rooms: 'no_public_rooms',
    invalid_guess: 'invalid_guess',
    duplicate_guess: 'duplicate_guess',
    out_of_turn: 'out_of_turn',
    round_not_active: 'round_not_active',
    rematch_unavailable: 'rematch_unavailable',
  }[code] ?? 'room_unavailable';
}

export function createAppServer({ config, roomStore = createRoomStore({ baseUrl: config.baseUrl }) }) {
  let origin = null;

  const server = createServer(async (request, response) => {
    const url = new URL(request.url, 'http://localhost');
    const pathSegments = url.pathname.split('/').filter(Boolean);

    if (request.method === 'GET' && url.pathname === '/') {
      sendHtml(
        response,
        200,
        renderLobbyPage({
          rooms: roomStore.listPublicRooms(),
          noticeCode: url.searchParams.get('notice'),
        }),
      );
      return;
    }

    if (request.method === 'GET' && url.pathname === '/assets/styles.css') {
      sendText(response, 200, await readFile(STYLES_PATH, 'utf8'), 'text/css; charset=utf-8');
      return;
    }

    if (request.method === 'GET' && url.pathname === '/assets/live-reload.js') {
      sendText(
        response,
        200,
        await readFile(LIVE_RELOAD_PATH, 'utf8'),
        'application/javascript; charset=utf-8',
      );
      return;
    }

    if (request.method === 'GET' && url.pathname === '/events/lobby') {
      await serveEventStream(request, response, (listener) => roomStore.subscribeLobby(listener));
      return;
    }

    if (request.method === 'GET' && pathSegments[0] === 'room' && pathSegments.length === 3 && pathSegments[2] === 'events') {
      const [_, roomId] = pathSegments;
      const playerId = url.searchParams.get('player');
      if (!playerId || !roomStore.isPlayerInRoom(roomId, playerId)) {
        sendText(response, 403, 'Forbidden');
        return;
      }

      await serveEventStream(request, response, (listener) => roomStore.subscribeRoom(roomId, listener));
      return;
    }

    if (request.method === 'GET' && pathSegments[0] === 'room' && pathSegments.length === 2) {
      const roomId = pathSegments[1];
      const room = roomStore.getRoom(roomId);
      if (!room) {
        sendHtml(response, 404, renderUnavailablePage({ reasonCode: 'room_not_found' }));
        return;
      }

      const playerId = url.searchParams.get('player');
      if (playerId && roomStore.isPlayerInRoom(roomId, playerId)) {
        sendHtml(
          response,
          200,
          renderRoomPage({
            room,
            currentPlayerId: playerId,
            noticeCode: url.searchParams.get('notice'),
          }),
        );
        return;
      }

      if (!playerId && room.status === 'waiting' && room.players.length < MAX_PLAYERS) {
        try {
          const joined = roomStore.joinRoom(roomId);
          redirect(response, buildRoomLocation(roomId, joined.playerId));
        } catch (error) {
          sendHtml(response, 409, renderUnavailablePage({ reasonCode: error.code }));
        }
        return;
      }

      sendHtml(response, 409, renderUnavailablePage({ reasonCode: 'room_unavailable' }));
      return;
    }

    if (request.method === 'POST' && url.pathname === '/rooms') {
      const form = await parseFormBody(request);
      const visibility = isSupportedVisibility(form.get('visibility')) ? form.get('visibility') : 'public';
      const language = isSupportedLanguage(form.get('language')) ? form.get('language') : 'english';
      const created = roomStore.createRoom({ visibility, language });
      redirect(response, buildRoomLocation(created.roomId, created.playerId));
      return;
    }

    if (request.method === 'POST' && url.pathname === '/join-random') {
      try {
        const joined = roomStore.joinRandomRoom();
        redirect(response, buildRoomLocation(joined.roomId, joined.playerId));
      } catch (error) {
        redirect(response, `/?notice=${mapErrorToNotice(error.code)}`);
      }
      return;
    }

    if (request.method === 'POST' && url.pathname === '/join-by-link') {
      const form = await parseFormBody(request);
      const roomId = extractRoomId(form.get('roomLink'));
      const location = roomId && roomStore.getRoom(roomId) ? `/room/${roomId}` : '/?notice=invalid_room_link';
      redirect(response, location);
      return;
    }

    if (request.method === 'POST' && pathSegments[0] === 'room' && pathSegments.length === 3) {
      const roomId = pathSegments[1];
      const action = pathSegments[2];
      const form = await parseFormBody(request);
      const playerId = form.get('playerId') ?? '';

      if (action === 'guess') {
        try {
          const result = roomStore.submitGuess({
            roomId,
            playerId,
            letter: form.get('letter'),
          });
          const noticeCode = result.outcome === 'won' ? 'round_won' : result.outcome === 'lost' ? 'round_lost' : null;
          redirect(response, buildRoomLocation(roomId, playerId, noticeCode));
        } catch (error) {
          redirect(response, buildRoomLocation(roomId, playerId, mapErrorToNotice(error.code)));
        }
        return;
      }

      if (action === 'rematch') {
        try {
          roomStore.startRematch({ roomId });
          redirect(response, buildRoomLocation(roomId, playerId));
        } catch (error) {
          redirect(response, buildRoomLocation(roomId, playerId, mapErrorToNotice(error.code)));
        }
        return;
      }

      if (action === 'leave') {
        roomStore.leaveRoom({ roomId, playerId });
        redirect(response, '/?notice=table_left');
        return;
      }
    }

    sendText(response, 404, 'Not Found');
  });

  return {
    get origin() {
      return origin;
    },
    get config() {
      return config;
    },
    async start() {
      server.listen(config.port, config.host);
      await once(server, 'listening');
      origin = buildOrigin(server.address());
      return this;
    },
    async close() {
      if (!server.listening) {
        return;
      }

      server.close();
      await once(server, 'close');
    },
  };
}
