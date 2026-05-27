import React, { FormEvent, useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import type { Language, LobbyRoom, Player, Room, RoomVisibility } from "../shared/models";
import "./styles.css";

type View = "lobby" | "create" | "room";

interface Session {
  room: Room;
  player: Player;
}

interface ApiResult<T> {
  data: T | null;
  error: string | null;
}

const letters = "abcdefghijklmnopqrstuvwxyz".split("");

function App() {
  const [view, setView] = useState<View>("lobby");
  const [rooms, setRooms] = useState<LobbyRoom[]>([]);
  const [session, setSession] = useState<Session | null>(null);
  const [playerName, setPlayerName] = useState("Partner");
  const [message, setMessage] = useState("");
  const [lastEvent, setLastEvent] = useState("");

  const currentRoomId = useMemo(() => roomIdFromPath(), []);

  useEffect(() => {
    refreshLobby();
    if (currentRoomId) {
      setMessage("Direct room link ready. Enter your name and join the table.");
    }
  }, [currentRoomId]);

  useEffect(() => {
    if (!session) {
      return;
    }
    const socket = new WebSocket(`${window.location.protocol === "https:" ? "wss" : "ws"}://${window.location.host}/ws?roomId=${session.room.id}`);
    socket.addEventListener("message", (event) => {
      const payload = JSON.parse(event.data) as { type: string; room: Room };
      if (payload.type === "room") {
        setSession((current) => (current ? { ...current, room: payload.room } : current));
      }
    });
    return () => socket.close();
  }, [session?.room.id]);

  async function refreshLobby() {
    const result = await api<{ rooms: LobbyRoom[] }>("/api/lobby");
    if (result.data) {
      setRooms(result.data.rooms);
    }
  }

  async function createRoom(visibility: RoomVisibility, language: Language) {
    const result = await api<Session>("/api/rooms", { visibility, language, playerName });
    enterSession(result, "Room created. Share the wanted poster link.");
  }

  async function joinRoom(roomId: string) {
    const result = await api<Session>(`/api/rooms/${roomId}/join`, { playerName });
    enterSession(result, "Joined the table.");
  }

  async function joinRandom() {
    const result = await api<Session>("/api/rooms/random", { playerName });
    enterSession(result, "Found a public table.");
  }

  async function guess(letter: string) {
    if (!session) {
      return;
    }
    const result = await api<{ room: Room; event: string; message: string }>(`/api/rooms/${session.room.id}/guess`, {
      playerId: session.player.id,
      guess: letter
    });
    if (result.data) {
      setSession({ ...session, room: result.data.room });
      setLastEvent(result.data.event);
      setMessage(result.data.message);
    } else {
      setMessage(result.error ?? "Guess rejected.");
    }
  }

  async function rematch() {
    if (!session) {
      return;
    }
    const result = await api<{ room: Room }>(`/api/rooms/${session.room.id}/rematch`, {});
    if (result.data) {
      setSession({ ...session, room: result.data.room });
      setLastEvent("rematch");
      setMessage("Fresh round at the same table.");
    }
  }

  async function leaveTable() {
    if (session) {
      await api(`/api/rooms/${session.room.id}/leave`, { playerId: session.player.id });
    }
    window.history.pushState(null, "", "/");
    setSession(null);
    setView("lobby");
    setMessage("Back in the saloon.");
    refreshLobby();
  }

  function enterSession(result: ApiResult<Session>, success: string) {
    if (!result.data) {
      setMessage(result.error ?? "The table is unavailable.");
      return;
    }
    setSession(result.data);
    setView("room");
    window.history.pushState(null, "", `/room/${result.data.room.id}`);
    setMessage(success);
  }

  if (session) {
    return <RoomView session={session} message={message} lastEvent={lastEvent} onGuess={guess} onRematch={rematch} onLeave={leaveTable} />;
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <div>
          <p className="eyebrow">Hangman Saloon</p>
          <h1>Two-player western word showdown</h1>
        </div>
        <label className="name-field">
          <span>Player</span>
          <input value={playerName} onChange={(event) => setPlayerName(event.target.value)} maxLength={18} />
        </label>
      </header>

      {view === "create" ? (
        <CreateRoom onCreate={createRoom} onCancel={() => setView("lobby")} />
      ) : (
        <Lobby rooms={rooms} message={message} directRoomId={currentRoomId} onRefresh={refreshLobby} onCreate={() => setView("create")} onJoin={joinRoom} onJoinRandom={joinRandom} />
      )}
    </main>
  );
}

function Lobby(props: {
  rooms: LobbyRoom[];
  message: string;
  directRoomId: string | null;
  onRefresh: () => void;
  onCreate: () => void;
  onJoin: (roomId: string) => void;
  onJoinRandom: () => void;
}) {
  const [linkRoomId, setLinkRoomId] = useState(props.directRoomId ?? "");
  return (
    <section className="saloon-grid">
      <div className="action-panel">
        <Illustration status="waiting" wrong={0} eventName="" />
        <div className="button-row">
          <button className="primary" onClick={props.onCreate}>Create Room</button>
          <button onClick={props.onJoinRandom}>Join Random Room</button>
          <button onClick={props.onRefresh}>Refresh</button>
        </div>
        <form className="link-form" onSubmit={(event) => submit(event, () => props.onJoin(linkRoomId.replace(/^.*\/room\//, "")))}>
          <input value={linkRoomId} onChange={(event) => setLinkRoomId(event.target.value)} placeholder="Paste a room link or code" />
          <button type="submit">Join Link</button>
        </form>
        <p className="status-line">{props.message || "Public tables waiting for a second player appear on the board."}</p>
      </div>
      <div className="room-board">
        <h2>Wanted Tables</h2>
        <div className="room-list">
          {props.rooms.map((room) => (
            <button className="room-card" key={room.id} onClick={() => props.onJoin(room.id)}>
              <strong>{room.label}</strong>
              <span>{languageLabel(room.language)} - {room.players}/{room.capacity}</span>
            </button>
          ))}
          {props.rooms.length === 0 ? <p className="empty-state">No public tables are waiting.</p> : null}
        </div>
      </div>
    </section>
  );
}

function CreateRoom(props: { onCreate: (visibility: RoomVisibility, language: Language) => void; onCancel: () => void }) {
  const [visibility, setVisibility] = useState<RoomVisibility>("public");
  const [language, setLanguage] = useState<Language>("en");
  return (
    <section className="setup-panel">
      <h2>Set the Table</h2>
      <div className="segmented">
        <button className={visibility === "public" ? "selected" : ""} onClick={() => setVisibility("public")}>Public</button>
        <button className={visibility === "private" ? "selected" : ""} onClick={() => setVisibility("private")}>Private</button>
      </div>
      <div className="segmented">
        <button className={language === "en" ? "selected" : ""} onClick={() => setLanguage("en")}>English</button>
        <button className={language === "nl" ? "selected" : ""} onClick={() => setLanguage("nl")}>Dutch</button>
      </div>
      <div className="button-row">
        <button className="primary" onClick={() => props.onCreate(visibility, language)}>Open Table</button>
        <button onClick={props.onCancel}>Cancel</button>
      </div>
    </section>
  );
}

function RoomView(props: { session: Session; message: string; lastEvent: string; onGuess: (letter: string) => void; onRematch: () => void; onLeave: () => void }) {
  const { room, player } = props.session;
  const round = room.round;
  const isMyTurn = round?.activePlayerId === player.id;
  const ended = round?.status === "won" || round?.status === "lost";
  return (
    <main className="app-shell">
      <header className="topbar compact">
        <div>
          <p className="eyebrow">{room.label} - {languageLabel(room.language)}</p>
          <h1>{room.status === "waiting" ? "Waiting at the table" : "Shared hangman round"}</h1>
        </div>
        <button onClick={props.onLeave}>Leave Table</button>
      </header>
      <section className="game-grid">
        <Illustration status={round?.status ?? "waiting"} wrong={round?.wrongGuesses.length ?? 0} eventName={props.lastEvent} />
        <div className="game-panel">
          <p className="share-link">{room.shareUrl}</p>
          <p className="status-line">{room.players.length}/2 players - {props.message || turnText(room, player.id)}</p>
          {round ? (
            <>
              <div className={`puzzle ${props.lastEvent === "correct" ? "pop" : ""}`}>{round.revealed.map((letter, index) => <span key={`${letter}-${index}`}>{letter}</span>)}</div>
              <div className="letters">
                {letters.map((letter) => (
                  <button key={letter} disabled={!isMyTurn || round.guesses.includes(letter) || ended} onClick={() => props.onGuess(letter)}>
                    {letter}
                  </button>
                ))}
              </div>
              <p className="wrong-line">Wrong: {round.wrongGuesses.join(", ") || "none"} ({round.wrongGuesses.length}/{round.maxWrongGuesses})</p>
              {ended ? <button className="primary result-button" onClick={props.onRematch}>Rematch</button> : null}
            </>
          ) : (
            <p className="empty-state">Share the room link and wait for a partner to sit down.</p>
          )}
        </div>
      </section>
    </main>
  );
}

function Illustration(props: { status: string; wrong: number; eventName: string }) {
  return (
    <div className={`scene ${props.eventName} ${props.status}`}>
      <div className="sun" />
      <div className="dust one" />
      <div className="dust two" />
      <div className="gallows">
        <div className="beam" />
        <div className="rope" />
        <div className="outlaw" style={{ opacity: props.wrong > 0 || props.status !== "waiting" ? 1 : 0.25 }}>
          <div className="hat" />
          <div className="head" />
          <div className="shirt" />
          <div className="legs" />
        </div>
      </div>
      <div className="sign">Saloon Hangman</div>
    </div>
  );
}

async function api<T>(path: string, body?: unknown): Promise<ApiResult<T>> {
  const response = await fetch(path, body === undefined ? undefined : {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body)
  });
  const data = await response.json();
  if (!response.ok) {
    return { data: null, error: data.error ?? "Request failed" };
  }
  return { data, error: null };
}

function submit(event: FormEvent, action: () => void) {
  event.preventDefault();
  action();
}

function roomIdFromPath(): string | null {
  const match = window.location.pathname.match(/^\/room\/([^/]+)$/);
  return match ? match[1] : null;
}

function languageLabel(language: Language): string {
  return language === "nl" ? "Dutch" : "English";
}

function turnText(room: Room, playerId: string): string {
  if (room.status === "waiting") {
    return "Waiting for a second player.";
  }
  if (!room.round) {
    return "Round is being prepared.";
  }
  if (room.round.status === "won") {
    return "The word was saved.";
  }
  if (room.round.status === "lost") {
    return `The outlaw escaped with ${room.round.word}.`;
  }
  return room.round.activePlayerId === playerId ? "Your turn." : "Partner's turn.";
}

createRoot(document.getElementById("root")!).render(<App />);
