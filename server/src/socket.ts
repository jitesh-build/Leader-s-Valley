// server/src/socket.ts
import { Server as IOServer } from "socket.io";
import type { Server as HttpServer } from "http";
import { Types } from "mongoose";
import { verifySessionToken } from "./auth/tokens";
import { SESSION_COOKIE } from "./middleware/requireAuth";
import { ClanMembership } from "./models/ClanMembership";
import { User } from "./models/User";
import { War } from "./models/War";

let io: IOServer | null = null;

const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN ?? "http://localhost:5173";

/**
 * Room model:
 *  - `wars:list`   -> every connected client. Used to keep the war picker
 *                     (dropdown, create/delete) in sync across everyone.
 *  - `war:<warId>` -> signed-in members of the war's clan who are viewing that war's CWL board. Used to
 *                     sync slot assignments live and to show who is working where (presence).
 *
 * Call initSocket() once, from the persistent-server entrypoint (index.ts),
 * right after creating the http.Server and before it starts listening.
 */

// ---- who is on the socket -------------------------------------------------------------------------------------

interface SocketUser {
  id: string;
  name: string;
  color: string;
}

/** Colours people get on the board (same person = same colour every time). */
const PRESENCE_COLORS = ["#f97316", "#22c55e", "#3b82f6", "#e11d48", "#a855f7", "#14b8a6", "#eab308", "#ec4899"];

function colorFor(userId: string): string {
  let h = 0;
  for (let i = 0; i < userId.length; i++) h = (h * 31 + userId.charCodeAt(i)) >>> 0;
  return PRESENCE_COLORS[h % PRESENCE_COLORS.length] ?? "#f97316";
}

/** Reads one cookie out of the raw Cookie header of the websocket handshake. */
function readCookie(header: string | undefined, name: string): string | null {
  if (!header) return null;
  for (const part of header.split(";")) {
    const i = part.indexOf("=");
    if (i === -1) continue;
    if (part.slice(0, i).trim() === name) {
      try {
        return decodeURIComponent(part.slice(i + 1).trim());
      } catch {
        return null;
      }
    }
  }
  return null;
}

async function loadSocketUser(cookieHeader: string | undefined): Promise<SocketUser | null> {
  const token = readCookie(cookieHeader, SESSION_COOKIE);
  const userId = token ? verifySessionToken(token) : null;
  if (!userId || !Types.ObjectId.isValid(userId)) return null;
  const user = await User.findById(userId).select("username leaderName email").lean();
  if (!user) return null;
  const name = user.username?.trim() || user.leaderName?.trim() || user.email.split("@")[0] || "Member";
  return { id: userId, name, color: colorFor(userId) };
}

// ---- presence (kept in memory: it only matters while people are connected) -------------------------------------

interface PresenceEntry {
  socketId: string;
  userId: string;
  name: string;
  color: string;
  /** The slot this person has selected right now, or null. */
  slotId: string | null;
}

/** warId -> socketId -> entry */
const presence = new Map<string, Map<string, PresenceEntry>>();

function broadcastPresence(warId: string): void {
  const users = [...(presence.get(warId)?.values() ?? [])];
  io?.to(`war:${warId}`).emit("presence:update", { warId, users });
}

function removeFromWar(warId: string, socketId: string): void {
  const room = presence.get(warId);
  if (!room) return;
  room.delete(socketId);
  if (room.size === 0) presence.delete(warId);
  broadcastPresence(warId);
}

export function initSocket(httpServer: HttpServer): IOServer {
  io = new IOServer(httpServer, {
    // credentials: the browser has to send the session cookie with the websocket handshake
    cors: { origin: CLIENT_ORIGIN, credentials: true },
  });

  // Work out who is connecting. Not signed in = still connected (war list updates), but no war rooms / presence.
  io.use((socket, next) => {
    loadSocketUser(socket.handshake.headers.cookie)
      .then((user) => {
        socket.data.user = user;
        socket.data.warIds = new Set<string>();
        next();
      })
      .catch(() => {
        socket.data.user = null;
        socket.data.warIds = new Set<string>();
        next();
      });
  });

  io.on("connection", (socket) => {
    socket.join("wars:list");
    const me = socket.data.user as SocketUser | null;
    const joined = socket.data.warIds as Set<string>;

    socket.on("war:join", async (warId: unknown) => {
      if (typeof warId !== "string" || !Types.ObjectId.isValid(warId) || !me) return;
      try {
        // Only members of the clan that owns the war may listen in on it.
        const war = await War.findById(warId).select("clanTag").lean();
        if (!war) return;
        const membership = await ClanMembership.findOne({ userId: me.id, clanTag: war.clanTag }).select("playerName").lean();
        if (!membership) return;
        // Shown to the others as the person's in-game name (not their account username).
        const inGameName = membership.playerName?.trim() || me.name;
        await socket.join(`war:${warId}`);
        joined.add(warId);
        let room = presence.get(warId);
        if (!room) presence.set(warId, (room = new Map()));
        room.set(socket.id, { socketId: socket.id, userId: me.id, name: inGameName, color: me.color, slotId: null });
        broadcastPresence(warId);
      } catch {
        /* ignore: the client just doesn't get presence */
      }
    });

    socket.on("war:leave", (warId: unknown) => {
      if (typeof warId !== "string" || warId.length === 0) return;
      void socket.leave(`war:${warId}`);
      if (joined.delete(warId)) removeFromWar(warId, socket.id);
    });

    // "I'm working on this slot" (slotId = null: not on any slot)
    socket.on("presence:focus", (payload: unknown) => {
      if (typeof payload !== "object" || payload === null) return;
      const { warId, slotId } = payload as { warId?: unknown; slotId?: unknown };
      if (typeof warId !== "string" || !joined.has(warId)) return;
      if (slotId !== null && (typeof slotId !== "string" || !Types.ObjectId.isValid(slotId))) return;
      const entry = presence.get(warId)?.get(socket.id);
      if (!entry || entry.slotId === slotId) return;
      entry.slotId = slotId;
      broadcastPresence(warId);
    });

    socket.on("disconnect", () => {
      for (const warId of joined) removeFromWar(warId, socket.id);
      joined.clear();
    });
  });

  return io;
}

/**
 * Broadcasts to everyone currently viewing a given war's board.
 * No-ops if sockets were never initialized — e.g. when the app is served
 * through the serverless entrypoint (app.ts), which can't hold persistent
 * websocket connections. REST behavior is unaffected either way.
 */
export function emitToWar(warId: string, event: string, payload: unknown): void {
  io?.to(`war:${warId}`).emit(event, payload);
}

/** Broadcasts to everyone with the war picker mounted (war list changes). */
export function emitToWarsList(event: string, payload: unknown): void {
  io?.to("wars:list").emit(event, payload);
}