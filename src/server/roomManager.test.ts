import { describe, expect, it } from "vitest";
import { RoomManager } from "./roomManager";

const baseUrl = "https://hangman.test";

describe("room lifecycle", () => {
  it("creates public and private rooms with language and share links", () => {
    const rooms = new RoomManager({ baseUrl, now: () => 1, random: () => 0 });
    const publicRoom = rooms.createRoom({ visibility: "public", language: "en", playerName: "Ada" });
    const privateRoom = rooms.createRoom({ visibility: "private", language: "nl", playerName: "Jeroen" });
    expect(publicRoom.language).toBe("en");
    expect(privateRoom.language).toBe("nl");
    expect(publicRoom.shareUrl).toBe(`${baseUrl}/room/${publicRoom.id}`);
    expect(rooms.listLobby()).toEqual([{ id: publicRoom.id, label: publicRoom.label, language: "en", players: 1, capacity: 2, shareUrl: publicRoom.shareUrl }]);
  });

  it("joins direct links, starts play at two players, and rejects full rooms", () => {
    const rooms = new RoomManager({ baseUrl, now: () => 1, random: () => 0 });
    const room = rooms.createRoom({ visibility: "private", language: "nl", playerName: "Ada" });
    const joined = rooms.joinRoom(room.id, "Jeroen");
    expect(joined.room.status).toBe("playing");
    expect(joined.room.round?.word).toBe("appel");
    expect(() => rooms.joinRoom(room.id, "Third")).toThrow("Room is unavailable for joining");
  });

  it("randomly joins only eligible public waiting rooms and handles no availability", () => {
    const rooms = new RoomManager({ baseUrl, now: () => 1, random: () => 0 });
    rooms.createRoom({ visibility: "private", language: "en", playerName: "Hidden" });
    expect(rooms.joinRandom("Guest")).toBeNull();
    const publicRoom = rooms.createRoom({ visibility: "public", language: "en", playerName: "Host" });
    expect(rooms.joinRandom("Guest")?.room.id).toBe(publicRoom.id);
    expect(rooms.listLobby()).toEqual([]);
  });

  it("syncs guesses, rematches in the same language, and lets players leave", () => {
    const rooms = new RoomManager({ baseUrl, now: () => 1, random: () => 0 });
    const host = rooms.createRoom({ visibility: "public", language: "en", playerName: "Ada" });
    const guest = rooms.joinRoom(host.id, "Jeroen");
    const firstPlayer = guest.player.id;
    expect(rooms.guess(host.id, firstPlayer, "p").event).toBe("correct");
    rooms.guess(host.id, host.players[0].id, "r");
    rooms.guess(host.id, firstPlayer, "a");
    rooms.guess(host.id, host.players[0].id, "i");
    rooms.guess(host.id, firstPlayer, "e");
    expect(rooms.getRoom(host.id)?.round?.status).toBe("won");
    const rematch = rooms.rematch(host.id);
    expect(rematch.round?.status).toBe("playing");
    expect(rematch.language).toBe("en");
    expect(rooms.leaveRoom(host.id, firstPlayer)?.players).toHaveLength(1);
  });

  it("handles inactive rooms, missing rooms, single-player rematches, empty player names, and empty leaves", () => {
    const rooms = new RoomManager({ baseUrl, now: () => 1, random: () => 0 });
    const room = rooms.createRoom({ visibility: "public", language: "en", playerName: "   " });
    expect(room.players[0].name).toBe("Stranger");
    expect(rooms.guess(room.id, room.players[0].id, "a").event).toBe("inactive");
    expect(() => rooms.rematch(room.id)).toThrow("A rematch needs two players");
    expect(() => rooms.getRoom("missing") ?? rooms.guess("missing", "player", "a")).toThrow("Room not found");
    expect(rooms.leaveRoom(room.id, room.players[0].id)).toBeNull();
    expect(rooms.getRoom(room.id)).toBeNull();
  });

  it("uses runtime defaults when test hooks are not supplied", () => {
    const rooms = new RoomManager({ baseUrl: `${baseUrl}/` });
    const room = rooms.createRoom({ visibility: "public", language: "en", playerName: "Ada" });
    expect(room.createdAt).toBeGreaterThan(0);
    expect(room.shareUrl).toBe(`${baseUrl}/room/${room.id}`);
  });
});
