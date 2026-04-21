const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert');
const {
  createRoom, getRoom, getRoomByCode, canJoinRoom, joinRoom,
  getLobbyRooms, getRandomLobbyRoom, leaveRoom, setRoomPlaying,
  setRoomFinished, resetRoomForRematch, toRoomPublic, toRoomDetail,
} = require('../src/rooms');
const { Visibility, RoomStatus, Language } = require('../src/models');

describe('rooms', () => {
  beforeEach(() => {
    // Clear all rooms
    const { rooms } = require('../src/rooms');
    rooms.clear();
  });

  it('creates a room with host', () => {
    const { room, hostPlayer } = createRoom({ visibility: Visibility.PUBLIC, language: Language.ENGLISH, hostName: 'Alice' });
    assert.ok(room.id);
    assert.ok(room.code);
    assert.strictEqual(room.visibility, Visibility.PUBLIC);
    assert.strictEqual(room.language, Language.ENGLISH);
    assert.strictEqual(room.status, RoomStatus.WAITING);
    assert.strictEqual(room.players.length, 1);
    assert.strictEqual(room.players[0].name, 'Alice');
    assert.strictEqual(hostPlayer.name, 'Alice');
  });

  it('gets room by id', () => {
    const { room } = createRoom({ visibility: Visibility.PUBLIC, language: Language.DUTCH, hostName: 'Bob' });
    const found = getRoom(room.id);
    assert.strictEqual(found.id, room.id);
  });

  it('gets room by code', () => {
    const { room } = createRoom({ visibility: Visibility.PRIVATE, language: Language.ENGLISH, hostName: 'Charlie' });
    const found = getRoomByCode(room.code);
    assert.strictEqual(found.id, room.id);
  });

  it('canJoinRoom returns true for waiting public room with 1 player', () => {
    const { room } = createRoom({ visibility: Visibility.PUBLIC, language: Language.ENGLISH, hostName: 'Host' });
    assert.strictEqual(canJoinRoom(room), true);
  });

  it('canJoinRoom returns false for null', () => {
    assert.strictEqual(canJoinRoom(null), false);
  });

  it('joinRoom adds a second player', () => {
    const { room } = createRoom({ visibility: Visibility.PUBLIC, language: Language.ENGLISH, hostName: 'Host' });
    const result = joinRoom(room.id, 'Guest');
    assert.strictEqual(result.error, undefined);
    assert.strictEqual(result.room.players.length, 2);
    assert.strictEqual(result.player.name, 'Guest');
    assert.strictEqual(result.room.status, RoomStatus.PLAYING);
  });

  it('joinRoom rejects when room is full', () => {
    const { room } = createRoom({ visibility: Visibility.PUBLIC, language: Language.ENGLISH, hostName: 'Host' });
    joinRoom(room.id, 'Guest');
    const result = joinRoom(room.id, 'Third');
    assert.ok(result.error);
  });

  it('getLobbyRooms lists only public waiting rooms', () => {
    const { room: pub } = createRoom({ visibility: Visibility.PUBLIC, language: Language.ENGLISH, hostName: 'PubHost' });
    createRoom({ visibility: Visibility.PRIVATE, language: Language.ENGLISH, hostName: 'PrivHost' });
    joinRoom(pub.id, 'Guest');
    const lobby = getLobbyRooms();
    assert.strictEqual(lobby.length, 0);
  });

  it('getLobbyRooms includes public waiting room with one player', () => {
    createRoom({ visibility: Visibility.PUBLIC, language: Language.ENGLISH, hostName: 'Host' });
    const lobby = getLobbyRooms();
    assert.strictEqual(lobby.length, 1);
  });

  it('getRandomLobbyRoom returns a room or null', () => {
    createRoom({ visibility: Visibility.PUBLIC, language: Language.ENGLISH, hostName: 'Host' });
    const random = getRandomLobbyRoom();
    assert.ok(random);
    const { rooms } = require('../src/rooms');
    rooms.clear();
    assert.strictEqual(getRandomLobbyRoom(), null);
  });

  it('leaveRoom removes player and deletes room if empty', () => {
    const { room, hostPlayer } = createRoom({ visibility: Visibility.PUBLIC, language: Language.ENGLISH, hostName: 'Host' });
    const result = leaveRoom(room.id, hostPlayer.id);
    assert.strictEqual(result.removed, true);
    assert.strictEqual(getRoom(room.id), null);
  });

  it('leaveRoom keeps room if other players remain', () => {
    const { room, hostPlayer } = createRoom({ visibility: Visibility.PUBLIC, language: Language.ENGLISH, hostName: 'Host' });
    const { player: guest } = joinRoom(room.id, 'Guest');
    const result = leaveRoom(room.id, hostPlayer.id);
    assert.strictEqual(result.removed, false);
    assert.strictEqual(result.room.players.length, 1);
    assert.strictEqual(result.room.players[0].id, guest.id);
  });

  it('leaveRoom finishes game if playing player leaves', () => {
    const { room, hostPlayer } = createRoom({ visibility: Visibility.PUBLIC, language: Language.ENGLISH, hostName: 'Host' });
    joinRoom(room.id, 'Guest');
    setRoomPlaying(room);
    const result = leaveRoom(room.id, hostPlayer.id);
    assert.strictEqual(result.room.status, RoomStatus.FINISHED);
  });

  it('toRoomPublic strips player details', () => {
    const { room } = createRoom({ visibility: Visibility.PUBLIC, language: Language.ENGLISH, hostName: 'Host' });
    const pub = toRoomPublic(room);
    assert.strictEqual(pub.playerCount, 1);
    assert.strictEqual(pub.maxPlayers, 2);
    assert.strictEqual(pub.players, undefined);
  });

  it('toRoomDetail includes player info and host flag', () => {
    const { room, hostPlayer } = createRoom({ visibility: Visibility.PUBLIC, language: Language.ENGLISH, hostName: 'Host' });
    const detail = toRoomDetail(room, hostPlayer.id);
    assert.strictEqual(detail.isHost, true);
    assert.strictEqual(detail.myPlayerId, hostPlayer.id);
    assert.strictEqual(detail.players.length, 1);
  });

  it('setRoomPlaying and setRoomFinished update status', () => {
    const { room } = createRoom({ visibility: Visibility.PUBLIC, language: Language.ENGLISH, hostName: 'Host' });
    setRoomPlaying(room);
    assert.strictEqual(room.status, RoomStatus.PLAYING);
    setRoomFinished(room);
    assert.strictEqual(room.status, RoomStatus.FINISHED);
  });

  it('resetRoomForRematch resets state', () => {
    const { room } = createRoom({ visibility: Visibility.PUBLIC, language: Language.ENGLISH, hostName: 'Host' });
    setRoomFinished(room);
    room.currentRound = { word: 'test' };
    resetRoomForRematch(room);
    assert.strictEqual(room.status, RoomStatus.PLAYING);
    assert.strictEqual(room.currentRound, null);
  });
});
