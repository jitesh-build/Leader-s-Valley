// client/src/Features/CWL/hooks/usePresence.ts
import { useEffect, useMemo, useRef, useState } from "react";
import { socket } from "../lib/socket";

/** One open browser tab of a signed-in clan member who is looking at this war. */
export interface PresenceUser {
  socketId: string;
  userId: string;
  name: string;
  color: string;
  /** The slot they have selected right now (null = none). */
  slotId: string | null;
}

export interface Presence {
  /** Everyone on this war except you (several tabs of one person count once). */
  others: PresenceUser[];
  /** slot id -> the other people who have that slot selected. */
  othersBySlot: ReadonlyMap<string, PresenceUser[]>;
}

/**
 * Shares "I'm working on this slot" with everyone else on the war board, and returns who else is where.
 * The server only lets members of the war's clan in, so this stays empty for anyone else.
 */
export function usePresence(warId: string | null, activeSlotId: string | null, myUserId: string | undefined): Presence {
  const [users, setUsers] = useState<PresenceUser[]>([]);
  const activeRef = useRef<string | null>(activeSlotId);
  activeRef.current = activeSlotId;

  useEffect(() => {
    if (!warId) {
      setUsers([]);
      return;
    }
    const onUpdate = (payload: { warId: string; users: PresenceUser[] }) => {
      if (payload.warId !== warId) return;
      setUsers(payload.users);
      // The server forgets our slot when we (re)join, so send it again if it doesn't match what we have selected.
      const mine = payload.users.find((u) => u.socketId === socket.id);
      if (mine && mine.slotId !== activeRef.current) socket.emit("presence:focus", { warId, slotId: activeRef.current });
    };
    socket.on("presence:update", onUpdate);
    return () => {
      socket.off("presence:update", onUpdate);
      setUsers([]);
    };
  }, [warId]);

  // Tell the others whenever our selected slot changes.
  useEffect(() => {
    if (warId) socket.emit("presence:focus", { warId, slotId: activeSlotId });
  }, [warId, activeSlotId]);

  return useMemo(() => {
    const seen = new Set<string>();
    const others: PresenceUser[] = [];
    const bySlot = new Map<string, PresenceUser[]>();
    for (const u of users) {
      if (u.userId === myUserId) continue;
      if (u.slotId) bySlot.set(u.slotId, [...(bySlot.get(u.slotId) ?? []), u]);
      if (seen.has(u.userId)) continue;
      seen.add(u.userId);
      others.push(u);
    }
    return { others, othersBySlot: bySlot };
  }, [users, myUserId]);
}